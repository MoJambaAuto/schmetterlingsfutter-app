// Einstieg neuer Paare (3.79.0) · zwei Handys gegen den lokalen Dienst, erfundene Namen, nichts geht nach außen.
// Vorher: cd relay && npx wrangler d1 migrations apply schmetterlingsfutter --local && npx wrangler dev --port 8787 --ip 127.0.0.1 --var DEV:1
// Aufruf: node test/einstieg-e2e.mjs   (SHOTS=<Ordner> schreibt Bilder)
// Prüft: Einladung per Link aus der Einrichtung, kurzer Weg für Eingeladene, Frage „Ist das dein Schatz?“ auf beiden Handys wie bisher,
// Antwort auf die Frage des Tages vor dem Verbinden (wartet bzw. nur nach eigenem Tipp), abgelaufene Einladung, „Erst mal reinschauen“,
// iPhone-Hinweis, kein Netz beim Beitreten, abgeschnittener Link, ganzer Link im Eingabefeld, „Ohne Verbinden starten“.
import { createRequire } from 'node:module'; import http from 'node:http'; import { readFile } from 'node:fs/promises'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.env.APP_ROOT || path.resolve(import.meta.dirname, '..'), PORT = +(process.env.PORT || 8041), SHOTS = process.env.SHOTS || '', RELAY = 'http://localhost:8787';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer(async (q, r) => { try { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html'; const d = await readFile(path.join(ROOT, path.normalize(f))); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); } catch (e) { r.writeHead(404); r.end(); } }).listen(PORT);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0, n = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fail++; };
const browser = await chromium.launch(), errors = [];
async function phone(query = '', o = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', isMobile: true, hasTouch: true, locale: 'de-DE' });
  await ctx.addInitScript((ios) => { window.__share = []; window.__toasts = [];
    if (ios) sessionStorage.setItem('sfIos', '1');
    Object.defineProperty(Navigator.prototype, 'share', { configurable: true, value: async (d) => { window.__share.push(d.text); } });
    document.addEventListener('DOMContentLoaded', () => { const t = document.getElementById('toast'); if (t) new MutationObserver(() => window.__toasts.push(t.textContent)).observe(t, { childList: true, characterData: true, subtree: true }); }); }, !!o.ios);
  const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('http://localhost:' + PORT + '/index.html' + query); await p.waitForFunction(() => window.LZP && window.LZC && window.LZRI && window.LZN, null, { timeout: 15000 }); await sleep(500); return p;
}
const until = async (f, ms = 8000) => { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await sleep(120); } };
const shot = async (p, l) => { if (SHOTS) { await sleep(500); await p.screenshot({ path: path.join(SHOTS, String(++n).padStart(2, '0') + '-' + l + '.png') }); } };
const txt = (p, s) => p.evaluate((q) => { const e = document.querySelector(q); return e && e.getClientRects().length ? e.innerText : ''; }, s);
const has = (p, s, w) => until(async () => (await txt(p, s)).includes(w));
const S = (p) => p.evaluate(() => JSON.parse(JSON.stringify(LZ.S)));
const pull = async (p) => { await p.evaluate(() => LZP.pull(true)); await sleep(300); };
const toast = (p, w) => until(() => p.evaluate((x) => window.__toasts.some((t) => t.includes(x)), w));
const step = (p) => p.evaluate(() => document.querySelector('.ob-step.active').dataset.step);
const next = (p) => p.click('.ob-step.active [data-next]');
async function einrichten(p, a, b) { await p.fill('#obSender', a); await next(p); await p.fill('#obReceiver', b); await next(p); await next(p); await next(p); await sleep(100); }
const linkAus = (t) => (/\?pair=[A-Z0-9-]+/.exec(t || '') || [''])[0];
async function einladen(p) { await p.click('#obPairInvite'); await p.waitForSelector('#sheet [data-link]'); await p.click('#sheet [data-link]'); await until(() => p.evaluate(() => window.__share.length)); return p.evaluate(() => window.__share[0]); }

async function haupt() {
  console.log('1) Einladen, beitreten, erster gemeinsamer Moment');
  const A = await phone(); ok(!(await txt(A, '#obInvite')), 'ohne Einladung kein Einladungs-Hinweis');
  await einrichten(A, 'Mia', 'Ben'); ok(await step(A) === '4', 'Einrichtung ohne Einladung unverändert (5 Schritte)'); await shot(A, 'neu-A-verbinden');
  const t = await einladen(A), link = linkAus(t); await shot(A, 'neu-A-einladen');
  ok(link && t.split('http').length === 2 && t.includes('48 Stunden'), 'Nachricht: genau ein Link, 48 Stunden');
  ok(await A.evaluate(() => { const b = document.querySelector('#sheet [data-link]').getBoundingClientRect(); return b.bottom < innerHeight; }), 'Link schicken ohne Scrollen sichtbar');
  await A.click('#sheet [data-cancel]'); await sleep(300);
  await A.fill('#riA', 'Unser Strandtag 4711'); await A.click('#riSend'); await sleep(300);
  ok(await has(A, '#ritualCard', 'Geht an Ben, sobald ihr verbunden seid'), 'Antwort vor dem Verbinden: Karte sagt, wann sie rausgeht');
  ok(!(await A.evaluate(() => window.__toasts.some((x) => x.includes('Erst bestätigen')))), 'keine verfrühte Meldung „Erst bestätigen“');
  const B = await phone(link); await shot(B, 'neu-B-start');
  ok((await txt(B, '#obInvite')).includes('Du bist eingeladen') && !(await txt(B, '#obPeek')), 'Eingeladene sehen die Einladung, kein „Erst mal reinschauen“');
  await B.fill('#obSender', 'Ben'); await next(B); await B.fill('#obReceiver', 'Mia'); await next(B); await sleep(150);
  ok(await step(B) === '4', 'nach zwei Namen direkt zum Verbinden'); await shot(B, 'neu-B-verbinden');
  const pt = await txt(B, '.ob-pair-body'); ok(pt.includes('Mia') && !pt.includes('Darling') && pt.includes('nur, wenn'), 'richtiger Name und Hinweis „nur, wenn …“');
  await B.click('.ob-step.active [data-prev]'); ok(await step(B) === '1', 'Zurück führt zu den Namen'); await next(B); await sleep(150);
  await B.click('#obPairJoin'); await until(async () => (await S(B)).partner);
  await until(async () => { await pull(A); return (await txt(A, '#sheet')).includes('Ist das dein Schatz?'); });
  ok((await txt(A, '#sheet')).includes('Ben'), 'A wird gefragt: „Ist das dein Schatz?“ mit Ben');
  await pull(B); ok(!JSON.stringify(await S(B)).includes('4711'), 'vor dem eigenen Ja verlässt die Antwort das Handy von A nicht');
  await A.click('#sheet [data-yes]');
  ok(await until(async () => { await pull(B); return (await txt(B, '#sheet')).includes('Ist das dein Schatz?'); }), 'B wird ebenfalls gefragt');
  await B.click('#sheet [data-yes]'); await has(B, '#pairParty', 'Verbunden!'); await shot(B, 'neu-B-feier');
  ok((await txt(B, '#pairParty')).includes('Eure erste Frage'), 'Feier führt B zur ersten gemeinsamen Frage');
  ok(!(await txt(A, '#pairParty')).includes('Eure erste Frage'), 'A hat schon geantwortet: Feier ohne diesen Knopf');
  await B.click('[data-frage]'); await until(async () => { await pull(B); return (await txt(B, '#ritualCard')).includes('schon geantwortet'); }); await sleep(900); await shot(B, 'neu-B-frage');
  ok((await txt(B, '#ritualCard')).includes('Mia hat schon geantwortet') && !(await txt(B, '#ritualCard')).includes('4711'), 'Antwort von A ist da, bleibt aber verdeckt');
  ok((await txt(B, '#riSend')) === 'Antworten', 'Knopf heißt „Antworten“ statt „Speichern“');
  await B.fill('#riA', 'Der erste Kaffee'); await B.click('#riSend');
  ok(await has(B, '#ritualCard', 'Unser Strandtag 4711'), 'B sieht beide Antworten');
  ok(await until(async () => { await pull(A); return (await txt(A, '#ritualCard')).includes('Der erste Kaffee'); }), 'A sieht beide Antworten'); await shot(A, 'neu-A-beide');
}
async function rest() {
  console.log('2) Antwort nur auf dem Handy gespeichert, danach verbunden (QR-Weg)');
  const A = await phone(); await einrichten(A, 'Mia', 'Ben'); await A.click('#obFinish'); await sleep(500);
  await A.fill('#riA', 'Nur gespeichert'); await A.click('#riSend');
  ok(await has(A, '#ritualCard', 'Handy weitergeben'), 'ohne Verbindung wie bisher: Handy weitergeben');
  await A.evaluate(() => LZP.pairSheet()); await A.click('#sheet [data-show]'); await A.waitForSelector('#sheet [data-qr] svg'); await shot(A, 'neu-A-code');
  ok(await has(A, '#ritualCard', 'Handy weitergeben'), 'offene Einladung nimmt „Handy weitergeben“ nicht weg');
  const link = linkAus(await A.getAttribute('#sheet [data-qr]', 'data-qr'));
  const B = await phone(); await einrichten(B, 'Ben', 'Mia'); await B.click('#obFinish'); await sleep(400);
  await B.evaluate(() => LZP.pairSheet()); await B.click('#sheet summary'); await B.fill('#pf-code', 'https://app.schmetterlingsfutter.de/' + link); await B.click('#sheet [data-join]');
  ok(await until(async () => (await S(B)).partner), 'ganzer Link im Eingabefeld verbindet');
  await until(async () => { await pull(A); return (await txt(A, '#sheet')).includes('Ist das'); }); await A.click('#sheet [data-yes]');
  await until(async () => { await pull(B); return (await txt(B, '#sheet')).includes('Ist das'); }); await B.click('#sheet [data-yes]'); await sleep(600);
  await pull(B); ok(!(await txt(B, '#ritualCard')).includes('schon geantwortet'), 'gespeicherte Antwort geht nicht von selbst raus');
  await A.evaluate(() => { const p = document.getElementById('pairParty'); if (p) p.remove(); });
  ok((await txt(A, '#riNach')) === 'An Ben schicken', 'A kann sie mit einem Tipp schicken'); await A.click('#riNach'); await sleep(500);
  ok(await until(async () => { await pull(B); return (await txt(B, '#ritualCard')).includes('schon geantwortet'); }), 'danach kommt sie bei B an');
}
async function rand() {
  console.log('3) Abgelaufen, reinschauen, iPhone, Netz, Link kaputt');
  const A = await phone(); await einrichten(A, 'Mia', 'Ben'); const link = linkAus(await einladen(A));
  const p = (await S(A)).partner, dev = (await S(A)).deviceId;
  await A.evaluate(() => LZ.closeSheet());
  await fetch(RELAY + '/pair/leave', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:' + PORT }, body: JSON.stringify({ pair: p.pair, dev, token: p.token }) }); /* wie das Aufräumen nach 48 h */
  await pull(A); ok(await toast(A, 'gilt nicht mehr'), 'abgelaufene Einladung: klare Meldung');
  ok(!(await A.evaluate(() => window.__toasts.some((x) => x.includes('getrennt')))), 'nicht mehr „… hat die Verbindung getrennt“');
  ok((await txt(A, '#pairPromo')).includes('Einladung abgelaufen'), 'Startseite bietet eine neue an'); await A.evaluate(() => scrollTo(0, 0)); await shot(A, 'neu-A-abgelaufen');
  const X = await phone(link); await X.fill('#obSender', 'Ben'); await next(X); await X.fill('#obReceiver', 'Mia'); await next(X); await sleep(150); await X.click('#obPairJoin');
  ok(await toast(X, 'unbekannt oder abgelaufen'), 'Eingeladene mit altem Link erfahren es'); ok(!(await S(X)).partner && !(await S(X)).pendingPair, 'und bleiben unverbunden, ohne Dauer-Nachfrage');
  const G = await phone(); await G.click('#obPeek'); await sleep(400); await G.evaluate(() => LZP.pairSheet());
  ok((await txt(G, '#sheet')).includes('Wie heißt ihr zwei?'), '„Reinschauen“ ohne Namen: erst Namen, dann verbinden'); await shot(G, 'neu-namen');
  await G.fill('#nmS', 'Hase'); await G.fill('#nmR', 'Darling'); await G.click('#sheet [data-ok]'); await sleep(200);
  ok((await txt(G, '#sheet')).includes('Handys verbinden'), 'wer wirklich so heißt, kommt weiter'); await shot(G, 'neu-auswahl');
  const I = await phone('?pair=ABCDEF-GHJKL-MNPQR-STUVW-XYZ23-ABCDEF', { ios: true });
  ok((await txt(I, '#obInvite')).includes('Home-Bildschirm'), 'iPhone: Hinweis vor der Einrichtung'); await shot(I, 'neu-iphone');
  ok(await I.evaluate(() => { const i = document.getElementById('obSender').getBoundingClientRect(); return i.width > 100; }), 'iPhone: hier weitermachen geht auch');
  const N = await phone('?pair=ABCDEF-GHJKL-MNPQR-STUVW-XYZ23-ABCDEF'); await N.fill('#obSender', 'Ben'); await next(N); await N.fill('#obReceiver', 'Mia'); await next(N); await sleep(150);
  await N.route(RELAY + '/**', (r) => r.abort()); await N.click('#obPairJoin'); ok(await toast(N, 'Gerade kein Netz'), 'kein Netz: ehrliche Meldung');
  await N.unroute(RELAY + '/**'); ok((await S(N)).pendingPair, 'Einladung bleibt gemerkt'); await N.reload(); ok(await has(N, '#sheet', 'Apps verbinden?'), 'und kommt beim nächsten Öffnen wieder');
  const K = await phone('?pair=ABCDEF-GHJ'); ok(!(await txt(K, '#obInvite')) && !(await S(K)).pendingPair, 'abgeschnittener Link gilt nicht als Einladung');
  const O = await phone('?pair=ABCDEF-GHJKL-MNPQR-STUVW-XYZ23-ABCDEF'); await O.fill('#obSender', 'Ben'); await next(O); await O.fill('#obReceiver', 'Mia'); await next(O); await sleep(150); await O.click('#obFinish'); await sleep(700);
  ok(!(await txt(O, '#sheet')) && !(await S(O)).partner, '„Ohne Verbinden starten“ fragt nicht noch einmal');
}
/* die drei Teile haben eigene Handys und laufen gleichzeitig */
for (const r of await Promise.allSettled([haupt(), rest(), rand()])) if (r.status === 'rejected') { fail++; console.log('  ✗ Abbruch: ' + r.reason.message.slice(0, 400)); }
ok(!errors.length, 'keine Skriptfehler' + (errors.length ? ': ' + errors.join(' | ') : ''));
await browser.close(); srv.close(); console.log(fail ? fail + ' Fehler' : 'ALLES OK'); process.exit(fail ? 1 : 0);
