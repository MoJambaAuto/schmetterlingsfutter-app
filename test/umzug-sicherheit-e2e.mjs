// Umzug-Link absichern (Prüfung 17.12.2026): node test/umzug-sicherheit-e2e.mjs
// Kein Relay nötig: die Abrufe an localhost:8787 beantwortet der Test selbst.
// Prüft: fremder Link fragt erst nach und spielt nichts still ein; nur Schlüssel dieser App werden übernommen;
// der echte Umzug (kommt von der alten Adresse, hier localhost) läuft weiter ohne Rückfrage.
import { createRequire } from 'node:module'; import http from 'node:http'; import { readFile } from 'node:fs/promises'; import path from 'node:path';
import { webcrypto as crypto } from 'node:crypto';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.env.APP_ROOT || path.resolve(import.meta.dirname, '..'), PORT = 8003;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = http.createServer(async (q, r) => {
  try { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html'; const d = await readFile(path.join(ROOT, f)); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }
  catch (e) { r.writeHead(404); r.end(); }
}).listen(PORT, '127.0.0.1');
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const b64u = (b) => Buffer.from(b).toString('base64url');

/* Ein Umzugspaket, wie es jeder beim Relay hochladen kann: mit fremder Verbindung und Fremdschlüsseln */
const NAME = '<img src=x onerror=alert(1)>Mallory';
const store = { onboarded: true, sender: 'Opfer', partner: { pair: 'ABCDEF', token: 'f'.repeat(32), secret: 'a'.repeat(26), role: 'a', joined: true, name: NAME } };
const ls = { 'luzifer.v2': JSON.stringify(store), 'kreis.an': '1', 'evil.key': '1', 'sf.pfade.cache.x': '1|9', 'anderes-projekt.daten': 'x' };
const keyRaw = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12));
const key = await crypto.subtle.importKey('raw', keyRaw, 'AES-GCM', false, ['encrypt']);
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify({ v: 1, from: 'x', at: Date.now(), ls }))));
const blob = Buffer.concat([Buffer.from([0]), Buffer.from(iv), Buffer.from(ct)]);
const ID = 'c'.repeat(32), LINK = `http://127.0.0.1:${PORT}/umzug.html#${ID}.${b64u(keyRaw)}.`;

const browser = await chromium.launch(); const errors = [];
async function fall(referer) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' }); const page = await ctx.newPage(); const seen = { done: 0 };
  page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => { errors.push('dialog: ' + d.message()); d.dismiss(); });
  await ctx.route('http://localhost:8787/**', (rt) => rt.fulfill({ status: 404, body: '' })); /* zuerst: spätere Regeln gehen vor */
  await ctx.route('http://localhost:8787/umzug/get*', (rt) => rt.fulfill({ status: 200, contentType: 'application/octet-stream', body: blob }));
  await ctx.route('http://localhost:8787/umzug/done*', (rt) => { seen.done++; rt.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await page.goto(LINK, referer ? { referer } : {});
  return { ctx, page, seen, ls: () => page.evaluate(() => ({ store: localStorage.getItem('luzifer.v2'), kreis: localStorage.getItem('kreis.an'), evil: localStorage.getItem('evil.key'), cache: localStorage.getItem('sf.pfade.cache.x'), fremd: localStorage.getItem('anderes-projekt.daten') })) };
}

/* 1) Fremder Link, abgelehnt */
let f = await fall(null);
await f.page.waitForSelector('h1', { timeout: 8000 }); await f.page.waitForFunction(() => /übernehmen\?/.test(document.querySelector('h1').textContent), null, { timeout: 8000 });
const p1 = await f.page.textContent('main p');
ok(/Mallory/.test(p1) && /<img/.test(p1), 'fremder Link: fragt nach und zeigt den Namen als Text (nicht als HTML)');
ok((await f.page.$$('main img')).length === 0, 'kein eingeschleustes Bild im Hinweis');
ok((await f.ls()).store === null, 'vor der Antwort nichts eingespielt');
await f.page.click('button:text-is("Nicht übernehmen")'); await f.page.waitForTimeout(400);
ok(f.seen.done === 1, 'abgelehnt: Paket beim Relay als erledigt gemeldet');
await f.ctx.close();

/* 2) Fremder Link, bewusst übernommen: nur Schlüssel dieser App */
f = await fall(null);
await f.page.waitForFunction(() => /übernehmen\?/.test((document.querySelector('h1') || {}).textContent || ''), null, { timeout: 8000 });
await f.page.click('button:text-is("Übernehmen")'); await f.page.waitForFunction(() => /Geschafft/.test((document.querySelector('h1') || {}).textContent || ''), null, { timeout: 8000 });
let v = await f.ls();
ok(v.store && v.kreis === '1', 'übernommen: App-Speicher und Kreis-Schalter da');
ok(v.evil === null && v.cache === null && v.fremd === null, 'Fremdschlüssel, Cache-Marken und Daten anderer Projekte nicht übernommen');
await f.ctx.close();

/* 3) Echter Umzug von der alten Adresse (Test: localhost) läuft ohne Rückfrage */
f = await fall('http://localhost:8000/');
await f.page.waitForFunction(() => /Geschafft|übernehmen\?/.test((document.querySelector('h1') || {}).textContent || ''), null, { timeout: 8000 });
ok(/Geschafft/.test(await f.page.textContent('h1')), 'echter Umzug: keine Rückfrage');
v = await f.ls();
ok(v.store && v.evil === null, 'echter Umzug: App-Speicher da, Fremdschlüssel nicht');
await f.ctx.close();

ok(errors.length === 0, 'keine Seitenfehler' + (errors.length ? ': ' + errors.join(' | ') : ''));
await browser.close(); srv.close();
console.log(fail ? `${fail} Fehler` : 'alles ok'); process.exit(fail ? 1 : 0);
