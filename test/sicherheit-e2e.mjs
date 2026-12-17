// Sicherheits-Update 3.75.0 (Fachprüfung 17.12.2026): zwei Browser-Handys gegen den lokalen Relay, erfundene Paare.
// Vorher: cd relay && npx wrangler d1 migrations apply schmetterlingsfutter --local && npx wrangler dev --port 8787 --ip 127.0.0.1 --var DEV:1
// Start:  node test/sicherheit-e2e.mjs        APP_ROOT=<Ordner> prüft eine andere Fassung (z. B. die alte zum Vergleich).
// Prüft:  B9  Kopplungs-Link mit neutralem Text; persönliche Daten erst nach „Ist das dein Schatz?“; „Nein“ trennt;
//             Spielarten-Frage wird vorher schon beantwortet (ohne Daten).
//         MV-04 Trennen ohne Netz: Auftrag gemerkt (ohne Geheimnis), online nachgeholt – per online-Ereignis und beim Neustart.
//         B5  Spielstände mit HTML, fremder Spielart oder Kennung werden verworfen; ein echter Spielstand kommt weiter an.
import { createRequire } from 'node:module'; import http from 'node:http'; import { readFile } from 'node:fs/promises'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.env.APP_ROOT || path.resolve(import.meta.dirname, '..'), PORT = +(process.env.PORT || 8010), RELAY = 'http://localhost:8787';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };
const srv = http.createServer(async (q, r) => { try { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html'; const d = await readFile(path.join(ROOT, f)); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d); } catch (e) { r.writeHead(404); r.end(); } }).listen(PORT);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const errors = [];
const browser = await chromium.launch();

/* Handy mit fertig eingerichteter App (keine Einführung, kein „Neu“-Fenster). host: localhost oder 127.0.0.1 = getrennte Speicher */
async function phone(name, host, seed, query) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', isMobile: true });
  const page = await ctx.newPage();
  await page.addInitScript((s) => { if (!localStorage.getItem('luzifer.v2')) localStorage.setItem('luzifer.v2', JSON.stringify(s));
    window.__toasts = []; document.addEventListener('DOMContentLoaded', () => { const t = document.getElementById('toast'); if (t) new MutationObserver(() => window.__toasts.push(t.textContent)).observe(t, { childList: true, characterData: true, subtree: true }); }); },
  Object.assign({ v: 2, onboarded: true, seenVersion: '9.9.9', g2help: { koenig: 1, wuerfel: 1, raupe: 1 } }, seed));
  page.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  page.on('dialog', (d) => { errors.push(name + ' Dialog: ' + d.message()); d.dismiss(); });
  await page.goto('http://' + host + ':' + PORT + '/index.html' + (query || ''));
  await page.waitForFunction(() => window.LZP && window.LZG2 && window.LZ, null, { timeout: 15000 });
  return { name, ctx, page };
}
const ev = (p, fn, arg) => p.page.evaluate(fn, arg);
const sheetText = (p) => ev(p, () => { const m = document.getElementById('modal'); return m && m.classList.contains('open') ? document.getElementById('sheet').innerText : ''; });
const click = (p, sel) => ev(p, (s) => { const b = document.querySelector(s); if (b) b.click(); return !!b; }, sel);
const state = (p) => ev(p, () => JSON.parse(localStorage.getItem('luzifer.v2') || '{}'));
const pull = async (p) => { await ev(p, () => LZP.pull(true)); await sleep(350); };
const relayStatus = async (part, dev) => (await fetch(RELAY + '/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pair: part.pair, dev, token: part.token }) })).status;
const devOf = (p) => ev(p, () => LZP.devId());
async function code(A) { return ev(A, async () => { await LZP.createPair(); return decodeURIComponent(LZP.pairLink().split('pair=')[1]); }); }

/* ---------- B9: Kopplungs-Link ---------- */
const A = await phone('A', 'localhost', { sender: 'Alex', receiver: 'Bea', emojiS: '🐰', emojiR: '🌸' });
const c1 = await code(A);
const B = await phone('B', '127.0.0.1', { sender: 'Bea', receiver: 'Alex', anniversary: '2020-05-17', myBirthday: '1991-03-03' }, '?pair=' + encodeURIComponent(c1));
await sleep(900);
const offer = await sheetText(B);
ok(/Verbindungs-Code geöffnet/.test(offer) && /Verbinde nur, wenn ihn Alex/.test(offer), 'Link-Angebot neutral: „Verbinde nur, wenn ihn Alex dir geschickt hat“');
ok(!/hat dir einen Verbindungs-Code geschickt/.test(offer), 'Link-Angebot behauptet nicht mehr, der Code komme vom Schatz');
await click(B, '#sheet [data-ok]'); await sleep(1200);
ok((await state(B)).partner && (await state(B)).partner.check === 1, 'nach dem Beitritt: Bestätigung offen');
await pull(A); await sleep(600);
let sa = await state(A);
ok(sa.partner && sa.partner.name === 'Bea', 'A kennt den Namen (Hallo beim Beitritt)');
ok(!sa.anniversary, 'A hat B\'s Jahrestag noch NICHT bekommen');
await pull(B); await sleep(700);
let sb = await state(B);
const ask = await sheetText(B);
ok(/Ist das dein Schatz\?/.test(ask) && /Verbunden mit Alex/.test(ask), 'B fragt nach dem ersten Hallo: „Ist das dein Schatz?“ mit dem Namen');
ok(sb.partner.held && sb.partner.held.name === 'Alex' && sb.receiver === 'Alex', 'Angaben von A nur vorgemerkt');
await ev(B, () => window.LZP.announce()); await sleep(400); /* Hallo mit Pronomen – darf jetzt nur ohne Pronomen und Daten raus */
await pull(A); sa = await state(A);
ok(!sa.anniversary && !(sa.dates && Object.keys(sa.dates).length && sa.dates.bd), 'auch spätere Hallos vor der Bestätigung tragen keine Daten');
/* Spielarten-Frage (Königsflug-Start) wird auch vor der Bestätigung beantwortet – ohne Daten */
await ev(A, () => { delete LZP.P().partner.g2k; LZ.save(); LZG2.askKinds(); }); await sleep(400); await pull(B); await sleep(500); await pull(A);
sa = await state(A);
ok(Array.isArray(sa.partner.g2k) && sa.partner.g2k.includes('koenig') && !sa.anniversary, 'Spielarten-Frage vor der Bestätigung beantwortet, ohne Daten');
await click(B, '#sheet [data-yes]'); await sleep(1200);
sb = await state(B);
ok(!sb.partner.check && !sb.partner.held, 'nach „Ja“: Bestätigung erledigt');
await pull(A); await sleep(500); sa = await state(A);
ok(sa.anniversary === '2020-05-17', 'nach „Ja“ bekommt A den Jahrestag (' + sa.anniversary + ')');

/* „Nein, trennen“ */
const C = await phone('C', 'localhost', { sender: 'Chris', receiver: 'Dana' }, '');
await ev(C, () => { localStorage.setItem('luzifer.v2', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('luzifer.v2')), {}))); });
/* C und A teilen sich localhost: C braucht einen eigenen Speicher → eigener Kontext reicht, Port gleich ist egal */
const c2 = await code(C);
const D = await phone('D', '127.0.0.1', { sender: 'Dana', receiver: 'Chris', anniversary: '2019-01-01' }, '');
await ev(D, (c) => LZP.doJoin(c), c2); await sleep(600);
await pull(C); await sleep(500); await pull(D); await sleep(700);
ok(/Ist das dein Schatz\?/.test(await sheetText(D)), 'D wird gefragt');
await click(D, '#sheet [data-no]'); await sleep(1200);
ok(!(await state(D)).partner, '„Nein, trennen“: D ist getrennt');
const cpart = (await state(C)).partner;
ok(await relayStatus(cpart, await devOf(C)) === 401, 'beim Dienst gelöscht');
ok(!(await state(C)).anniversary, 'C hat D\'s Daten nie bekommen');

/* ---------- MV-04: Trennen ohne Netz ---------- */
const bpart = (await state(B)).partner, bdev = await devOf(B);
await B.ctx.setOffline(true); await sleep(200);
await ev(B, () => LZP.leavePair()); await sleep(500);
const q = await ev(B, () => JSON.parse(localStorage.getItem('sf.leave') || '[]'));
ok(q.length === 1 && q[0].pair === bpart.pair && q[0].token === bpart.token && !('secret' in q[0]), 'offline getrennt: Löschauftrag gemerkt (ohne Geheimnis)');
ok((await ev(B, () => window.__toasts.join(' | '))).includes('sobald du wieder online bist'), 'ehrlicher Hinweis „sobald du wieder online bist“');
ok(await relayStatus(bpart, bdev) === 200, 'Dienst kennt das Paar noch (vorher wäre es hier liegen geblieben)');
await B.ctx.setOffline(false); await ev(B, () => window.dispatchEvent(new Event('online'))); await sleep(1500);
ok((await ev(B, () => localStorage.getItem('sf.leave'))) === null, 'wieder online: Auftrag erledigt');
ok(await relayStatus(bpart, bdev) === 401, 'beim Dienst gelöscht');
await pull(A); await sleep(300);
ok(!(await state(A)).partner, 'A merkt die Trennung');

/* Neustart statt online-Ereignis */
const E = await phone('E', 'localhost', { sender: 'Eli', receiver: 'Fin' }, '');
const c3 = await code(E);
const F = await phone('F', '127.0.0.1', { sender: 'Fin', receiver: 'Eli' }, '');
await ev(F, (c) => LZP.doJoin(c), c3); await sleep(500);
const fpart = (await state(F)).partner, fdev = await devOf(F);
await F.ctx.setOffline(true); await ev(F, () => LZP.leavePair(true)); await sleep(300);
await F.ctx.setOffline(false); await F.page.reload(); await F.page.waitForFunction(() => window.LZP, null, { timeout: 15000 }); await sleep(1500);
ok((await ev(F, () => localStorage.getItem('sf.leave'))) === null && await relayStatus(fpart, fdev) === 401, 'nach Neustart nachgeholt');

/* ---------- B5: Spielstände prüfen ---------- */
const G = await phone('G', 'localhost', { sender: 'Gil', receiver: 'Hel' }, '');
const c4 = await code(G);
const H = await phone('H', '127.0.0.1', { sender: 'Hel', receiver: 'Gil' }, '');
await ev(H, (c) => LZP.doJoin(c), c4); await sleep(500); await pull(G); await pull(H); await sleep(500);
await click(H, '#sheet [data-yes]'); await sleep(800); await pull(G);
const bad = [
  ['HTML in Würfeln', { t: 'spiel', k: 'wuerfel', id: 'sxss1', n: 1, op: 'new', turn: 'b', st: { card: { a: {}, b: {} }, dice: ['"><img src=x onerror="window.__xss=1">', 1, 1, 1, 1], held: [false, false, false, false, false], rolls: 1 } }],
  ['HTML in Zugzahl (Quiz)', { t: 'spiel', k: 'quiz', id: 'sxss2', n: 1, op: 'new', turn: 'b', st: { qs: [0, 1, 2], i: '<img src=x onerror="window.__xss=2">', pts: { a: 0, b: 0 }, last: null } }],
  ['Schlüssel __proto__', { t: 'spiel', k: 'beete', id: 'sxss3', n: 1, op: 'new', turn: 'b', st: JSON.parse('{"h":[0],"v":[0],"box":[0],"__proto__":{"x":1}}') }],
  ['fremde Spielart', { t: 'spiel', k: 'constructor', id: 'sxss4', n: 1, op: 'new', turn: 'b', st: {} }],
  ['Kennung mit HTML', { t: 'spiel', k: 'wuerfel', id: '"><b>x', n: 1, op: 'new', turn: 'b', st: { card: { a: {}, b: {} }, dice: [1, 1, 1, 1, 1], held: [false, false, false, false, false], rolls: 0 } }]
];
/* als Text übergeben: Playwright würde einen eigenen Schlüssel __proto__ beim Übergeben verlieren */
for (const [, m] of bad) await ev(G, (s) => LZP.send(JSON.parse(s)), JSON.stringify(m));
await ev(G, (o) => LZP.send(o), { t: 'spiel', k: 'wuerfel', id: 'sgood1', n: 1, op: 'new', turn: 'b', prize: '', st: { card: { a: {}, b: {} }, dice: [3, 4, 5, 6, 1], held: [false, false, false, false, false], rolls: 0 } });
await sleep(300); await pull(H); await sleep(500);
const games = await ev(H, () => Object.keys(LZG2.games()));
for (const [label, m] of bad) ok(!games.includes(m.id), 'verworfen: ' + label);
ok(games.includes('sgood1'), 'echter Spielstand kommt weiter an');
for (const id of ['sxss1', 'sxss2']) { await ev(H, (i) => { try { LZG2.open(i); } catch (e) {} }, id); await sleep(300); }
await ev(H, () => { try { LZG2.open('sgood1'); } catch (e) {} }); await sleep(600);
ok(await ev(H, () => window.__xss === undefined && !document.querySelector('img[src="x"]')), 'kein eingeschleuster Code ausgeführt');
ok(await ev(H, () => !!document.querySelector('#g2Screen .wf-card')), 'echtes Spiel öffnet und zeigt die Würfelkarte');

await browser.close(); srv.close();
const errs = errors.filter((e) => !/Failed to fetch|NetworkError|net::ERR_INTERNET_DISCONNECTED|Load failed/i.test(e));
ok(errs.length === 0, 'keine JS-Fehler' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
console.log(fail ? '\n' + fail + ' Prüfung(en) fehlgeschlagen' : '\nAlles grün');
process.exit(fail ? 1 : 0);
