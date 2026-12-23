// Mitteilung beim Beitritt (3.80.0) · zwei Handys gegen den lokalen Dienst, erfundene Namen, nichts geht nach außen.
// Vorher: relay/ in einen eigenen Ordner kopieren, .dev.vars mit Test-VAPID-Schlüsseln, PUSH_ALLOW_LOCAL=1 und PUSH_GAP_MS=1500,
// dann npx wrangler d1 migrations apply schmetterlingsfutter --local && npx wrangler dev --port 8787 --ip 127.0.0.1 --var DEV:1
// Aufruf: node test/beitritt-e2e.mjs   (SHOTS=<Ordner> schreibt Bilder, APP_B=<Ordner> gibt Handy B eine ältere App)
// Nachgebaut ist nur das Abo des Browsers (Adresse eines lokalen Empfängers); Dienst, Service Worker und Mitteilung sind echt.
import { createRequire } from 'node:module'; import http from 'node:http'; import { readFile } from 'node:fs/promises'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.env.APP_ROOT || path.resolve(import.meta.dirname, '..'), ROOT_B = process.env.APP_B || ROOT, PORT = +(process.env.PORT || 8051), EMPF = PORT + 2, SHOTS = process.env.SHOTS || '';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const serve = (root, port) => http.createServer(async (q, r) => { try { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html'; const d = await readFile(path.join(root, path.normalize(f))); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); } catch (e) { r.writeHead(404); r.end(); } }).listen(port);
serve(ROOT, PORT); serve(ROOT_B, PORT + 1);
const pushes = {}; http.createServer((q, r) => { q.on('data', () => {}); q.on('end', () => { pushes[q.url] = (pushes[q.url] || 0) + 1; r.writeHead(201); r.end(); }); }).listen(EMPF);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fail++; };
const browser = await chromium.launch(), errors = [];
async function phone(query, o = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'de-DE' }), url = 'http://localhost:' + (o.b ? PORT + 1 : PORT);
  if (o.frage !== 'nein') await ctx.grantPermissions(['notifications'], { origin: url });
  await ctx.addInitScript(({ ep, frage }) => { window.__share = []; window.__fragen = 0;
    Object.defineProperty(Navigator.prototype, 'share', { configurable: true, value: async (d) => { window.__share.push(d.text); } });
    let perm = frage ? 'default' : 'granted';
    Object.defineProperty(Notification, 'permission', { configurable: true, get: () => perm });
    Notification.requestPermission = async () => { window.__fragen++; perm = frage === 'nein' ? 'denied' : 'granted'; return perm; };
    const sub = { endpoint: ep, unsubscribe: async () => { localStorage.removeItem('__sub'); return true; } };
    PushManager.prototype.getSubscription = async () => (localStorage.getItem('__sub') ? sub : null);
    PushManager.prototype.subscribe = async () => { localStorage.setItem('__sub', '1'); return sub; }; }, { ep: 'http://127.0.0.1:' + EMPF + '/' + o.id, frage: o.frage || '' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(o.id + ': ' + e.message)); p.__url = url;
  await p.goto(url + '/index.html' + (query || '')); await p.waitForFunction(() => window.LZP && window.LZC && window.LZRI && window.LZN, null, { timeout: 15000 });
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await sleep(400); return p;
}
const until = async (f, ms = 8000) => { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await sleep(120); } };
const txt = (p, s) => p.evaluate((q) => { const e = document.querySelector(q); return e && e.getClientRects().length ? e.innerText : ''; }, s);
const S = (p) => p.evaluate(() => JSON.parse(JSON.stringify(LZ.S)));
const pull = async (p) => { await p.evaluate(() => LZP.pull(true)); await sleep(300); };
const next = (p) => p.click('.ob-step.active [data-next]');
const shot = async (p, l) => { if (SHOTS) { await sleep(400); await p.screenshot({ path: path.join(SHOTS, l + '.png') }); } };
async function einladen(p, a, b) { await p.fill('#obSender', a); await next(p); await p.fill('#obReceiver', b); await next(p); await next(p); await next(p); await sleep(100); await p.click('#obPairInvite'); await p.waitForSelector('#sheet [data-link]'); await p.click('#sheet [data-link]'); await until(() => p.evaluate(() => window.__share.length)); await sleep(500); return /\?pair=[A-Z0-9-]+/.exec(await p.evaluate(() => window.__share[0]))[0]; }
async function beitreten(link, id) { const B = await phone(link, { id, b: true }); await B.fill('#obSender', 'Ben'); await next(B); await B.fill('#obReceiver', 'Mia'); await next(B); await sleep(150); await B.click('#obPairJoin'); await until(async () => (await S(B)).partner); return B; }
const meta = (p) => p.evaluate(async () => { const r = await (await caches.open('sf-meta')).match('./__meta'); return r ? r.json() : null; });
// Echter Service Worker, echtes push-Ereignis. Der Testbrowser gilt immer als „vorn“, deshalb meldet matchAll hier: keine App offen.
async function meldung(p) {
  const w = p.context().serviceWorkers()[0];
  return w.evaluate(async () => {
    let t = ''; self.clients.matchAll = async () => []; self.registration.showNotification = async (_, o) => { t = o.body; };
    self.dispatchEvent(new PushEvent('push')); for (let i = 0; i < 40 && !t; i++) await new Promise((r) => setTimeout(r, 50)); return t;
  });
}
const faelle = {
  async haupt() {
    const A = await phone('', { id: 'a1', frage: 'ja' }), link = await einladen(A, 'Mia', 'Ben');
    ok(await A.evaluate(() => window.__fragen) === 0, 'Einladen fragt nicht von selbst nach Mitteilungen'); ok((await txt(A, '#sheet')).includes('Ja, Bescheid geben'), 'Knopf „Ja, Bescheid geben“ steht im Einladungs-Fenster'); await shot(A, '1-angebot');
    ok(!(await S(A)).pushEp, 'ohne Tipp kein Abo'); ok((await meta(A) || {}).offen === true, 'Merkzettel: Einladung offen');
    await A.click('#sheet [data-push]'); ok(await until(async () => (await txt(A, '#sheet')).includes('Du bekommst Bescheid, sobald Ben beitritt')), 'nach dem Tipp bestätigt'); await shot(A, '2-an');
    ok(await A.evaluate(() => window.__fragen) === 1 && !!(await S(A)).pushEp, 'einmal gefragt, Abo beim Dienst hinterlegt');
    ok(!pushes['/a1'], 'vor dem Beitritt kein Anstupser');
    await A.context().setOffline(true); // App ist zu
    const B = await beitreten(link, 'b1'); await until(() => pushes['/a1'], 5000); await sleep(1800);
    ok(pushes['/a1'] === 1, 'Beitritt: genau ein Anstupser (' + (pushes['/a1'] || 0) + ')');
    ok(await meldung(A) === 'Deine Einladung wurde angenommen 💞 Tippen und bestätigen', 'Mitteilung: „Deine Einladung wurde angenommen“, ohne Namen');
    await A.context().setOffline(false); await until(async () => { await pull(A); return (await txt(A, '#sheet')).includes('Ist das dein Schatz?'); });
    ok((await txt(A, '#sheet')).includes('Ist das dein Schatz?'), 'Sicherheitsfrage kommt wie bisher');
    await A.click('#sheet [data-yes]'); await until(async () => { await pull(B); return (await txt(B, '#sheet')).includes('Ist das dein Schatz?'); }); await B.click('#sheet [data-yes]'); await sleep(500);
    ok(await until(async () => { const m = await meta(A); return m && m.partner === 'Ben' && !m.offen; }), 'Merkzettel danach: Name statt „offen“');
    ok(await meldung(A) === 'Neues von Ben 💌', 'spätere Mitteilungen wie bisher: „Neues von Ben“');
    const v = pushes['/a1']; await sleep(1700); await pull(B); await B.evaluate(() => LZP.send({ t: 'msg', text: 'Hallo' })); await until(() => pushes['/a1'] > v, 4000); ok(pushes['/a1'] > v, 'Abo gilt nach dem Verbinden weiter (Botschaft stupst an)');
    await A.evaluate(() => LZP.pull(true)); const C = await S(A); ok(C.push === true, 'Schalter „Mitteilungen“ steht auf an');
  },
  async ohne() {
    const A = await phone('', { id: 'a2', frage: 'ja' }), link = await einladen(A, 'Mia', 'Ben'); await beitreten(link, 'b2'); await sleep(1500);
    ok(!pushes['/a2'], 'ohne Tipp auf den Knopf: kein Anstupser'); await until(async () => { await pull(A); return (await txt(A, '#sheet')).includes('Ist das dein Schatz?'); }); ok((await txt(A, '#sheet')).includes('Ist das dein Schatz?'), 'Beitritt klappt trotzdem wie bisher');
  },
  async nein() {
    const A = await phone('', { id: 'a3', frage: 'nein' }); await einladen(A, 'Mia', 'Ben'); await A.click('#sheet [data-push]');
    ok(await until(async () => (await txt(A, '#sheet')).includes('Ohne Mitteilung siehst du es beim nächsten Öffnen')), 'abgelehnt: ruhiger Satz statt Knopf'); ok(!(await S(A)).pushEp && !(await txt(A, '#sheet [data-push]')), 'kein Abo, Knopf weg');
    await A.click('#sheet [data-cancel]'); await sleep(300); await A.evaluate(() => LZP.pairSheet()); await sleep(600); ok((await txt(A, '#sheet')).includes('Du kannst die App inzwischen schließen') && !(await txt(A, '#sheet [data-push]')), 'erneut geöffnet: bisheriger Satz, keine zweite Frage');
  },
  async abgelaufen() {
    const A = await phone('', { id: 'a4', frage: 'ja' }); await einladen(A, 'Mia', 'Ben'); await A.click('#sheet [data-push]'); await until(async () => (await S(A)).pushEp);
    await A.evaluate(async () => { const x = LZP.P().partner; await fetch('http://localhost:8787/pair/leave', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pair: x.pair, dev: LZP.devId(), token: x.token }) }); }); /* beim Dienst weg wie nach 48 Stunden */
    await pull(A); const s = await until(async () => { const z = await S(A); return z.partner ? null : z; }, 4000);
    ok(s && !s.pushEp && !s.push, 'abgelaufene Einladung: Abo wird mit entfernt'); ok(!(await meta(A)), 'Merkzettel leer'); ok(await until(() => A.evaluate(() => !localStorage.getItem('__sub'))), 'Abo im Browser abgemeldet');
  },
};
const nur = process.argv[2]; for (const [k, f] of Object.entries(faelle)) if (!nur || nur === k) { console.log(k); try { await f(); } catch (e) { ok(false, k + ' abgebrochen: ' + e.message.split('\n')[0]); } }
ok(!errors.length, 'keine Skriptfehler ' + errors.join(' | '));
console.log(fail ? fail + ' FEHLER' : 'ALLES OK'); await browser.close(); process.exit(fail ? 1 : 0);
