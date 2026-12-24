// Themenreise „Nah trotz Ferne“ (3.81.0) · zwei Browser-Handys (390 px) und ein nachgebauter Dienst im Speicher.
// Erfundene Namen, nichts geht nach außen: App-Dateien und Dienst beantwortet der Test selbst (kein Server, kein lokaler Relay nötig).
// Aufruf: node test/themenreise-e2e.mjs [Abschnitt]     (ohne Angabe alle; z. B. „C“ nur den Abschnitt C)
//   APP_ROOT=<Ordner> prüft eine andere Fassung. OLD_ROOT=<Ordner> = App ohne Themenreise für Abschnitt A
//   (ohne Angabe: 3.80.0 aus dem Repo, git archive 47fa048). SHOTS=<Ordner> schreibt Bilder des ganzen Wegs.
// Prüft: 1  ganzer Weg über 7 Tage (Start, verdeckte Antwort, beide sichtbar, Quelle, Übung, nächster Tag, Nachholen, Frage am Ende,
//           Wunschthemen, Karte auf „Heute“, Zeilen unter „Post“); gezählt werden nur feste Schlüssel, nie Texte; der Dienst sieht
//           keine neuen Wege und nur Verschlüsseltes.
//        A  Schatz hat noch die alte Version: Hinweis „bitte aktualisieren“, nach dem Update heilt der stille Abgleich, kein Hin und Her.
//        B  ohne Verbindung: „Speichern“, Handy weitergeben; nach dem Verbinden geht nichts von selbst raus, erst der Tipp schickt.
//        C  neue Verbindung: Antworten des früheren Gegenübers verschwinden, eigene bleiben hier; nichts von früher geht raus
//           (auch nicht Starttag und Antwort auf die Frage am Ende, auch nicht nach einer eingespielten Sicherung).
//        D  kein Netz: Antwort bleibt, wird genau einmal nachgeholt.   E  Schatz ist einen Tag voraus: der Tag geht auch hier auf.
//        F  Verbindung noch nicht bestätigt: vor dem Ja geht nichts raus.   G  „Anonym mithelfen“ erst später: es wird nachgezählt.
//        H  Beenden, Weitermachen, Zurück.   I  Link ?zeig=fernbeziehung, Suche, Papillon-Hinweis, unbekannte Reise, kaputte Nachrichten.
//        J  Bremse: der stille Abgleich geht höchstens 6-mal am Tag raus, was auch immer das andere Handy meldet.
//        K  Reise von früher trifft auf einen Schatz, der in dieser Verbindung schon begonnen hat: kein Abgleich in Schleife.
//        L  Antwort auf die Frage am Ende wird höchstens zweimal nachgereicht.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const NEU = process.env.APP_ROOT || path.resolve(import.meta.dirname, '..'), SHOTS = process.env.SHOTS || '', NUR = process.argv[2] || '';
const HOST = 'http://localhost:8000', DIENST = 'http://localhost:8787';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg' };
const PAIR = 'ABCDEF', SECRET = 'TESTSECRETTESTSECRETTEST12', DEV = { a: 'a'.repeat(32), b: 'b'.repeat(32) }, NAME = { a: 'Mia', b: 'Ben' };
const T0 = new Date('2027-01-11T09:00:00+01:00').getTime(), TAG = 24 * 3600e3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fail++; };

/* ---------- nachgebauter Dienst: legt Nachrichten ab wie der echte (/msg/send, /msg/pull, /msg/ack), sieht nur Verschlüsseltes ---------- */
function dienst() {
  const d = { msgs: [], log: [], stats: [], wege: new Set(), offline: {}, now: null }; let nr = 1;
  d.handle = async (route) => {
    const req = route.request(), url = new URL(req.url()), origin = req.headers()['origin'] || '*';
    const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', Vary: 'Origin' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) { /* leer */ }
    const json = (o, s = 200) => route.fulfill({ status: s, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
    const rolle = body.dev === DEV.a ? 'a' : body.dev === DEV.b ? 'b' : null, p = url.pathname; d.wege.add(p);
    if ((p === '/msg/send' || p === '/msg/pull') && d.offline[rolle]) return json({ error: 'offline' }, 503);
    if (p === '/msg/send') { const m = { id: nr++, to: rolle === 'a' ? DEV.b : DEV.a, from: rolle, body: body.body, created: d.now ? d.now() : Date.now(), quiet: body.quiet === true }; d.msgs.push(m); d.log.push(m); return json({ ok: true }); }
    if (p === '/msg/pull') return json({ joined: true, messages: d.msgs.filter((m) => m.to === body.dev).map(({ id, body: b, created }) => ({ id, body: b, created })) });
    if (p === '/msg/ack') { const ids = new Set(body.ids || []); for (let i = d.msgs.length - 1; i >= 0; i--) if (d.msgs[i].to === body.dev && ids.has(d.msgs[i].id)) d.msgs.splice(i, 1); return json({ ok: true }); }
    if (p === '/stats') { d.stats.push(body); return json({ ok: true }); }
    if (p === '/push/key') return json({ key: '' });
    return json({ ok: true });
  };
  return d;
}
/* Mitlesen wie das Paar selbst: Schlüssel aus dem Geheimnis der Verbindung (wie js/partner.js) */
const subtle = globalThis.crypto.subtle, enc = new TextEncoder(); let aes = null;
async function schluessel() {
  if (aes) return aes;
  const base = await subtle.importKey('raw', enc.encode(SECRET), 'HKDF', false, ['deriveKey']);
  aes = await subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('schmetterlingsfutter|' + PAIR), info: enc.encode('aes') }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return aes;
}
const unb64 = (s) => Uint8Array.from(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64'));
async function lesen(b) { const [iv, ct] = b.split('.'); return JSON.parse(new TextDecoder().decode(await subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await schluessel(), unb64(ct)))); }
/* alle Nachrichten der Themenreise, die je beim Dienst ankamen, entschlüsselt (mit Absender und „still“) */
async function reisePost(d) { const out = []; for (const m of d.log) { const o = await lesen(m.body); if (o.t === 'tr') out.push(Object.assign({ from: m.from, quiet: m.quiet }, o)); } return out; }

/* ---------- Handys ---------- */
const stand = (rolle, extra) => { const and = rolle === 'a' ? 'b' : 'a'; return Object.assign({ v: 2, onboarded: true, sender: NAME[rolle], receiver: NAME[and], deviceId: DEV[rolle], partner: { pair: PAIR, token: 'tok-' + rolle, secret: SECRET, role: rolle, joined: true, name: NAME[and], since: new Date(T0).toISOString() }, seenVersion: '9.9.9', statsOk: false, launches: 5, pushAsk: T0, g2help: { raupe: 1, wiese: 1, wuerfel: 1, beete: 1, wanderzug: 1, quiz: 1 } }, extra || {}); };
const standAllein = (extra) => Object.assign({ v: 2, onboarded: true, sender: 'Mia', receiver: 'Ben', seenVersion: '9.9.9', statsOk: false, launches: 5 }, extra || {});
function datei(route, root) {
  const u = new URL(route.request().url()); let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, path.normalize(p)); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: '' });
  return route.fulfill({ status: 200, headers: { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }, body: fs.readFileSync(f) });
}
const browser = await chromium.launch(); const fehler = [];
/* handy({ state, dienst, now, query, root }) – now = Uhr des Handys (läuft danach weiter); root darf eine Funktion sein (App-Update im laufenden Handy) */
async function handy(o) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', isMobile: true, hasTouch: true, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  await ctx.clock.install({ time: new Date(o.now || T0) });
  await ctx.addInitScript((st) => { window.__toasts = [];
    if (st && !localStorage.getItem('luzifer.v2')) localStorage.setItem('luzifer.v2', JSON.stringify(st));
    document.addEventListener('DOMContentLoaded', () => { const t = document.getElementById('toast'); if (t) new MutationObserver(() => window.__toasts.push(t.textContent)).observe(t, { childList: true, characterData: true, subtree: true }); }); }, o.state || null);
  const root = o.root || NEU;
  await ctx.route(HOST + '/**', (r) => datei(r, typeof root === 'function' ? root() : root));
  await ctx.route(DIENST + '/**', (r) => (o.dienst ? o.dienst.handle(r) : r.abort()));
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  const p = await ctx.newPage(); p.ctx = ctx;
  p.on('pageerror', (e) => fehler.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) fehler.push('console: ' + m.text()); });
  await p.goto(HOST + '/index.html' + (o.query || '')); await p.waitForFunction(() => window.LZ && window.LZP, null, { timeout: 15000 }); await sleep(400);
  return p;
}
const S = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('luzifer.v2')));
const holen = async (p) => { await p.evaluate(() => window.LZP.pull(true)); await sleep(300); };
const txt = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return e ? e.innerText : ''; }, sel);
/* ein offenes Fenster (etwa die Feier des gemeinsamen Schmetterlings nach dem Senden) schließen, bevor getippt wird */
const zu = async (p) => { if (await p.evaluate(() => { const m = document.getElementById('modal'); if (m && m.classList.contains('open')) { window.LZ.closeSheet(); return true; } return false; })) await sleep(350); };
const tipp = async (p, sel) => { await zu(p); await p.click(sel); await sleep(250); };
const antwort = async (p, t) => { await zu(p); await p.fill('#trA', t); await p.click('#view-themenreise [data-tr="send"]'); await sleep(400); };
const reise = async (p, k) => { await zu(p); await p.evaluate((k) => window.LZTR.open('fern', k), k || 0); await sleep(300); };
const starten = async (p) => { await reise(p); await tipp(p, '#view-themenreise [data-tr="start"]'); await sleep(250); };
const weiter = async (seiten, ms) => { for (const p of seiten) await p.ctx.clock.fastForward(ms); await sleep(300); };
/* Bilder nur mit SHOTS. Die kurze Meldung unten wird vorher weggetippt (ein Tipp schließt sie in der App sofort), außer sie gehört ins Bild. */
let bild = 0; const foto = async (p, name, lass) => { /* lass: 'meldung' = die kurze Meldung gehört ins Bild, 'fenster' = das offene Fenster gehört ins Bild */
  if (!SHOTS) return;
  if (lass !== 'meldung') await p.evaluate(() => { const t = document.getElementById('toast'); if (t && t.classList.contains('show')) t.click(); });
  await p.waitForFunction(() => !document.querySelector('.futter-pop'), null, { timeout: 4000 }).catch(() => {}); /* „🦋 +2“ nach dem Senden verschwindet von selbst */
  if (lass !== 'fenster') { await sleep(300); await zu(p); } /* die Feier des gemeinsamen Schmetterlings öffnet sich kurz nach dem Senden – erst danach schließen */
  await sleep(450); await p.screenshot({ path: path.join(SHOTS, String(++bild).padStart(2, '0') + '-' + name + '.png') });
};
const lauf = async (name, fn) => { if (NUR && !name.startsWith(NUR)) return; console.log('\n' + name); try { await fn(); } catch (e) { fail++; console.log('  ✗ ABBRUCH: ' + String(e && e.message).split('\n')[0]); } };
/* ein Handy meldet sich wie eine App, der etwas fehlt: rohe Nachricht über den echten Sendeweg */
const roh = (p, obj) => p.evaluate((o) => window.LZP.send(o), obj);

await lauf('1 Ganzer Weg: zwei Handys, sieben Tage', async () => {
  const d = dienst(); let uhr = T0; d.now = () => uhr;
  const A = await handy({ dienst: d, state: stand('a', { statsOk: true }) }), B = await handy({ dienst: d, state: stand('b') });
  await tipp(A, '#nav-us'); ok(await A.isVisible('#trTile'), 'Kachel unter „Wir“'); await foto(A, 'wir-kachel');
  await tipp(A, '#trTile'); ok(await A.isVisible('#view-themenreise') && (await txt(A, '#trTitle')) === '🌉 Nah trotz Ferne', 'Seite öffnet mit Titel'); await foto(A, 'einstieg');
  await tipp(A, '#view-themenreise [data-tr="start"]'); await sleep(300);
  let a = await S(A), post = await reisePost(d);
  ok(a.tr.r.fern.s === '2027-01-11' && post.length === 1 && post[0].k === 0 && post[0].s === '2027-01-11' && !post[0].quiet, 'Start gespeichert und dem Schatz gemeldet'); await foto(A, 'tag1-offen');
  await holen(B); let b = await S(B);
  ok(b.tr.r.fern.s === '2027-01-11' && b.inbox.some((m) => m.t === 'tr' && m.k === 0) && await B.isVisible('#trCard'), 'B macht mit: Start übernommen, Zeile unter „Post“, Karte auf „Heute“'); await foto(B, 'heute-karte');
  ok((await txt(B, '#trCard')).includes('Du bist dran'), 'Karte sagt: Du bist dran');
  await antwort(A, 'Unsere Anrufe am Sonntag. Und dass wir uns alles erzählen.');
  a = await S(A); post = await reisePost(d);
  ok(a.tr.r.fern.d[1].me.sent === true && !a.tr.r.fern.d[1].me.local && post[1].k === 1 && post[1].aw['1'].startsWith('Unsere Anrufe') && post[1].title === 'Tag 1', 'Antwort auf Tag 1 gespeichert und gesendet');
  ok((await txt(A, '#trBody')).includes('Tag 2 öffnet sich morgen') && !(await txt(A, '#trBody')).includes('Geschafft'), 'A: Tag 2 öffnet sich morgen, keine Endkarte'); await foto(A, 'tag1-wartet');
  await holen(B); await tipp(B, '#trCard'); let tb = await txt(B, '#trBody');
  ok(tb.includes('Mia hat schon geantwortet') && !tb.includes('Unsere Anrufe'), 'B: Antwort von Mia bleibt verdeckt, bis B selbst geantwortet hat'); await foto(B, 'tag1-verdeckt');
  await antwort(B, 'Dass du mir jeden Morgen schreibst.'); tb = await txt(B, '#trBody');
  ok(tb.includes('Unsere Anrufe') && tb.includes('Dass du mir jeden Morgen'), 'B sieht beide Antworten'); await foto(B, 'tag1-beide');
  await holen(A); ok((await txt(A, '#trBody')).includes('Dass du mir jeden Morgen'), 'A sieht die Antwort von Ben');
  await tipp(A, '#view-themenreise .tr-src summary');
  ok((await A.getAttribute('#view-themenreise .tr-src a', 'href')) === 'https://pubmed.ncbi.nlm.nih.gov/23763685/' && (await txt(A, '#view-themenreise .tr-src')).includes('keine Studie geprüft'), 'Quelle aufgeklappt: Link zur Studie und Hinweis zur Übung'); await foto(A, 'quelle-offen');
  await tipp(A, '#view-themenreise [data-tr="ueb"]'); ok((await txt(A, '#trBody')).includes('✓ Gemacht'), 'Übung abgehakt');
  uhr += TAG; await weiter([A, B], TAG);
  ok((await txt(A, '#trBody')).includes('Weiter zu Tag 2'), 'am nächsten Tag: „Weiter zu Tag 2“');
  await tipp(A, '#nav-home'); ok((await txt(A, '#trCard')).includes('Tag 2 von 7'), 'Karte auf „Heute“ zeigt Tag 2'); await foto(A, 'heute-karte-tag2');
  await tipp(A, '#trCard'); ok((await txt(A, '#trBody')).includes('Tag 2 von 7'), 'Karte öffnet Tag 2');
  for (let k = 2; k <= 7; k++) { /* B hängt hinterher und holt später alles nach */
    await antwort(A, 'Antwort A Tag ' + k);
    if (k < 7) { uhr += TAG; await weiter([A, B], TAG); await A.evaluate(() => window.LZTR.render()); const w = await A.$('#view-themenreise [data-tr="tag"][data-k="' + (k + 1) + '"]:not(.tr-dot)'); if (w) { await zu(A); await w.click(); await sleep(200); } }
  }
  a = await S(A); let ta = await txt(A, '#trBody');
  ok(Object.keys(a.tr.r.fern.d).length === 7 && !!a.tr.r.fern.fertigAm && ta.includes('Geschafft: 7 Tage Nah trotz Ferne') && ta.includes('19,99 €') && ta.includes('ihr kauft nichts'), 'A: alle 7 Tage beantwortet, Frage am Ende mit „ihr kauft nichts“');
  ok(await A.evaluate(() => { const e = document.querySelector('.tr-end'), p = e && e.querySelector('.tr-p'), b = e && e.querySelector('[data-tr="ja"]'); return !!p && !!b && /kauft nichts/.test(p.textContent) && (p.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) > 0; }), 'der Satz „ihr kauft nichts“ steht vor den Knöpfen, nicht erst darunter');
  ok(await A.evaluate(() => { const j = document.querySelector('.tr-end [data-tr="ja"]'), n = document.querySelector('.tr-end [data-tr="nein"]'); return !!j && !!n && j.className === n.className && getComputedStyle(j).backgroundColor === getComputedStyle(n).backgroundColor; }), '„Ja“ und „Nein“ sehen gleich aus, kein Knopf schubst');
  await A.evaluate(() => { const e = document.querySelector('.tr-end'); if (e) e.scrollIntoView({ block: 'start' }); }); await foto(A, 'ende-frage');
  await holen(B); b = await S(B); ok([2, 3, 4, 5, 6, 7].every((k) => b.tr.r.fern.d[k] && b.tr.r.fern.d[k].them), 'B hat alle Antworten von A (verdeckt)');
  await reise(B); for (let k = 2; k <= 7; k++) { await tipp(B, '#view-themenreise .tr-dot[data-k="' + k + '"]'); await antwort(B, 'Antwort B Tag ' + k); }
  b = await S(B); ok(!!b.tr.r.fern.fertigAm && Object.keys(b.tr.r.fern.d).every((k) => b.tr.r.fern.d[k].me.sent), 'B holt alle Tage nach, alles gesendet');
  await tipp(A, '#view-themenreise [data-tr="ja"]'); await sleep(300); a = await S(A); post = await reisePost(d); const letzte = post[post.length - 1];
  ok(a.tr.r.fern.end.vote === 'ja' && a.tr.r.fern.end.von === 'me' && a.tr.r.fern.end.g === 1 && letzte.v === 'ja' && letzte.leise === true && letzte.quiet === true, 'Ja gespeichert, einmal gezählt und still an den Schatz gemeldet');
  await holen(B); await B.evaluate(() => window.LZTR.render()); await sleep(200);
  ok((await txt(B, '#trBody')).includes('Mia hat für euch geantwortet: Ja') && !(await B.$('#view-themenreise [data-tr="ja"]')), 'B sieht die Antwort und wird nicht noch einmal gefragt');
  b = await S(B); ok(b.tr.r.fern.end.von === 'them' && !b.tr.r.fern.end.g, 'gezählt wird nur auf dem Handy, das geantwortet hat');
  await tipp(A, '#view-themenreise [data-tr="wunsch"][data-w="streit"]'); a = await S(A); ok(a.tr.wunsch.streit === 2, 'Wunschthema gemerkt und gezählt'); await foto(A, 'ende-danke');
  /* 24.12.2026: Abgeschlossene Tage schickt die App selbst an /stats und löscht sie danach auf dem Handy (js/stats.js, flush 6 s nach dem Start).
     Ist der Test schneller als 6 s beim ersten Tageswechsel, fehlt Tag 1 deshalb in a.stats. Gezählt ist, was noch hier liegt PLUS was beim Dienst ankam. */
  const tage = [...Object.values(a.stats.days), ...d.stats.flatMap((x) => x.days)], c = {}, roh1 = JSON.stringify([a.stats, d.stats]);
  tage.forEach((t) => Object.entries(t.c).forEach(([k, n]) => { c[k] = (c[k] || 0) + n; }));
  ok(['tr_open:fern', 'tr_start:fern', 'tr_tag:fern:1', 'tr_tag:fern:7', 'tr_ende:fern', 'tr_plus:ja:fern', 'tr_wunsch:streit', 'tr_quelle:fern', 'tr_ueb:fern:1'].every((k) => c[k] >= 1) && c['tr_plus:ja:fern'] === 1, 'gezählt: feste Schlüssel (Start, Tage, Ende, Ja, Wunsch, Quelle, Übung)');
  ok(Object.keys(c).every((k) => /^[a-z0-9_:.-]{1,64}$/.test(k)) && !/Anrufe|Antwort A|Sonntag/.test(roh1), 'in den Zählern steht kein Wort aus den Antworten');
  ok(!b.stats, 'ohne „Anonym mithelfen“ (B) wird nichts gezählt');
  await tipp(A, '#nav-home'); ok(!(await A.$('#trCard')) && await B.evaluate(() => !document.getElementById('trCard')), 'fertig und beantwortet: Karte auf „Heute“ ist weg');
  await tipp(B, '#nav-post'); await sleep(300); ok((await txt(B, '#view-post')).includes('Themenreise'), 'Zeilen unter „Post“ heißen „Themenreise“'); await foto(B, 'post');
  ok([...d.wege].every((w) => ['/msg/send', '/msg/pull', '/msg/ack', '/push/key', '/stats'].includes(w)), 'der Dienst sieht keine neuen Wege: ' + [...d.wege].join(' '));
  ok(d.log.length > 20 && d.log.every((m) => /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(m.body)), 'beim Dienst liegt nur Verschlüsseltes (' + d.log.length + ' Nachrichten)');
  await A.ctx.close(); await B.ctx.close();
});

await lauf('A Schatz hat noch die alte Version', async () => {
  let ALT = process.env.OLD_ROOT;
  if (!ALT) { ALT = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-alt-')); try { execSync('git -C "' + path.resolve(import.meta.dirname, '..') + '" archive 47fa048 | tar -x -C "' + ALT + '"', { stdio: 'ignore' }); } catch (e) { ALT = ''; } }
  if (!ALT || !fs.existsSync(path.join(ALT, 'index.html'))) { console.log('  (übersprungen: alte Fassung fehlt – OLD_ROOT=<Ordner mit 3.80.0> angeben)'); return; }
  const d = dienst(); let uhr = T0; d.now = () => uhr; let rootB = ALT;
  const A = await handy({ dienst: d, state: stand('a') }), B = await handy({ dienst: d, state: stand('b'), root: () => rootB });
  ok(await B.evaluate(() => !window.LZTR), 'B läuft mit der alten Version');
  await starten(A); await antwort(A, 'A Tag 1'); await holen(B); let b = await S(B);
  ok(b.inbox.some((m) => m.t === 'unknown' && /aktualisieren/.test(m.text)) && !b.tr, 'B (alt): Hinweis „bitte die App aktualisieren“, nichts gespeichert');
  rootB = NEU; await B.reload(); await B.waitForFunction(() => window.LZ && window.LZP && window.LZTR); await sleep(400);
  uhr += TAG; await weiter([A, B], TAG); await starten(B); b = await S(B); ok(b.tr.r.fern.s === '2027-01-12', 'B aktualisiert und startet selbst, einen Tag später');
  await holen(A); await sleep(600); let post = await reisePost(d); const ab = post[post.length - 1];
  ok(ab.from === 'a' && ab.leise === true && ab.quiet === true && ab.aw['1'] === 'A Tag 1' && ab.s === '2027-01-11', 'A schickt seinen Stand still nach (früherer Start, Antwort auf Tag 1)');
  await holen(B); b = await S(B);
  ok(b.tr.r.fern.s === '2027-01-11' && b.tr.r.fern.d[1].them.a === 'A Tag 1' && !b.inbox.some((m) => m.t === 'tr'), 'B hat jetzt Start und Antwort von A, ohne neue Zeile unter „Post“');
  await reise(B); await antwort(B, 'B Tag 1'); await holen(A); ok((await S(A)).tr.r.fern.d[1].them.a === 'B Tag 1', 'A hat die Antwort von B');
  const n = (await reisePost(d)).length; await holen(A); await holen(B); await weiter([A, B], 6000); await holen(A); await holen(B); await sleep(400);
  ok((await reisePost(d)).length === n, 'danach kein Hin und Her');
  await A.ctx.close(); await B.ctx.close();
});

await lauf('B Ohne Verbindung: Handy weitergeben, später verbinden', async () => {
  const d = dienst(); d.now = () => T0; const A = await handy({ dienst: d, state: standAllein() });
  await starten(A); ok((await reisePost(d)).length === 0 && (await txt(A, '#view-themenreise [data-tr="send"]')) === 'Speichern', 'ohne Verbindung: nichts geht raus, der Knopf heißt „Speichern“');
  await antwort(A, 'A allein Tag 1'); let a = await S(A), t = await txt(A, '#trBody');
  ok(a.tr.r.fern.d[1].me.local === true && t.includes('Handys verbinden') && t.includes('Handy weitergeben'), 'Antwort liegt nur hier; zwei Wege werden angeboten'); await foto(A, 'ohne-verbindung');
  await tipp(A, '#view-themenreise [data-tr="pass"]'); ok((await txt(A, '#sheet')).includes('Ben ist dran'), 'Fenster „Ben ist dran“'); await foto(A, 'handy-weitergeben', 'fenster');
  await A.fill('#trB', 'B am selben Handy'); await A.click('#sheet [data-ok]'); await sleep(400); a = await S(A);
  ok(a.tr.r.fern.d[1].them.local === true && (await txt(A, '#trBody')).includes('B am selben Handy'), 'Antwort am selben Handy gespeichert, beide sichtbar');
  await A.evaluate((p) => { const s = JSON.parse(localStorage.getItem('luzifer.v2')); s.deviceId = p.dev; s.partner = { pair: p.pair, token: 'tok-a', secret: p.secret, role: 'a', joined: true, name: 'Ben', since: new Date().toISOString() }; localStorage.setItem('luzifer.v2', JSON.stringify(s)); }, { pair: PAIR, dev: DEV.a, secret: SECRET });
  await A.reload(); await A.waitForFunction(() => window.LZTR); await sleep(600);
  ok((await reisePost(d)).length === 0, 'nach dem Verbinden geht von selbst nichts raus');
  await reise(A, 1); ok((await txt(A, '#view-themenreise [data-tr="nach"]')) === 'An Ben schicken', 'Knopf „An Ben schicken“'); if (SHOTS) await A.evaluate(() => { const b = document.querySelector('#view-themenreise [data-tr="nach"]'); if (b) b.scrollIntoView({ block: 'center' }); }); await foto(A, 'an-ben-schicken');
  await tipp(A, '#view-themenreise [data-tr="nach"]'); await sleep(400); const post = await reisePost(d); a = await S(A);
  ok(post.length === 1 && post[0].aw['1'] === 'A allein Tag 1' && !post[0].leise && a.tr.r.fern.d[1].me.sent === true && a.tr.r.fern.pair === PAIR, 'erst der Tipp schickt die Antwort');
  ok(!JSON.stringify(post).includes('B am selben Handy'), 'die am selben Handy getippte Antwort des Schatzes geht nie raus');
  await A.ctx.close();
});

await lauf('C Neue Verbindung: nichts von früher geht raus', async () => {
  const d = dienst(); d.now = () => T0;
  const frueher = { s: '2027-01-08', pair: 'ZZZZZZ', zuletzt: T0, d: { 1: { me: { a: 'meins 1', at: T0, sent: true }, them: { a: 'vom früheren Schatz', at: T0 } }, 2: { me: { a: 'meins 2', at: T0, sent: true } } }, end: { vote: 'ja', von: 'them', at: T0 } };
  const A = await handy({ dienst: d, state: stand('a', { tr: { r: { fern: frueher }, wunsch: {} } }) }); await sleep(400);
  let a = await S(A), r = a.tr.r.fern;
  ok(!r.d[1].them && r.d[1].me.local === true && r.d[1].me.sent === false && r.d[2].me.local === true && !r.end && r.pair === PAIR && r.seit === '2027-01-11', 'aufgeräumt: Antworten des früheren Gegenübers weg, eigene nur hier, Tag der neuen Verbindung vermerkt');
  await A.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('online')); }); await sleep(600);
  ok((await reisePost(d)).length === 0, 'von selbst geht nichts an die neue Verbindung');
  await reise(A, 1); const t = await txt(A, '#trBody'); ok(!t.includes('vom früheren Schatz') && t.includes('Meine 2 Antworten an Ben schicken'), 'Seite zeigt nur Eigenes und den Knopf zum Schicken');
  const B = await handy({ dienst: d, state: stand('b') }); await starten(B); await holen(A); await sleep(700); await holen(A);
  ok((await reisePost(d)).filter((o) => o.from === 'a').length === 0, 'auf den Start des neuen Schatzes antwortet A nicht von selbst');
  await reise(A, 3); await antwort(A, 'neu für Ben'); const vonA = (await reisePost(d)).filter((o) => o.from === 'a');
  ok(vonA.length === 1 && vonA[0].s === '2027-01-11' && JSON.stringify(vonA[0].aw) === '{"3":"neu für Ben"}' && !vonA[0].v, 'eine neue Antwort geht allein raus, mit dem Tag der neuen Verbindung als Start');
  ok(!/2027-01-08|meins/.test(JSON.stringify(vonA)), 'weder der Starttag noch eine Antwort von früher verlässt das Handy');
  await holen(B); const b = await S(B); ok(b.tr.r.fern.d[3].them.a === 'neu für Ben' && !b.tr.r.fern.d[1], 'B hat nur den neuen Tag'); await B.ctx.close();
  const sicherung = JSON.parse(JSON.stringify(frueher)); sicherung.end = { vote: 'nein', von: 'me', at: T0, sent: true, g: 1 }; const vorher = (await reisePost(d)).length;
  await A.evaluate((x) => { const s = JSON.parse(localStorage.getItem('luzifer.v2')); s.tr = { r: { fern: x }, wunsch: {} }; localStorage.setItem('luzifer.v2', JSON.stringify(s)); }, sicherung);
  await A.reload(); await A.waitForFunction(() => window.LZTR); await sleep(800);
  await A.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('online')); }); await sleep(600); a = await S(A);
  ok(!a.tr.r.fern.d[1].them && a.tr.r.fern.end.local === true && (await reisePost(d)).length === vorher, 'eingespielte Sicherung von früher: dieselbe Regel, auch für die Antwort auf die Frage am Ende');
  await A.ctx.close();
});

await lauf('D Kein Netz beim Antworten, später nachgeholt', async () => {
  const d = dienst(); d.now = () => T0; const A = await handy({ dienst: d, state: stand('a') });
  await starten(A); d.offline.a = true; await antwort(A, 'ohne Netz'); let a = await S(A);
  ok(a.tr.r.fern.d[1].me.sent !== true && (await txt(A, '#trBody')).includes('Wird gesendet, sobald Netz da ist.'), 'Antwort bleibt gespeichert, Hinweis sichtbar');
  d.offline.a = false; await A.evaluate(() => window.dispatchEvent(new Event('online'))); await sleep(800); a = await S(A); const post = await reisePost(d);
  ok(a.tr.r.fern.d[1].me.sent === true && post.filter((o) => o.k === 1).length === 1 && !(await txt(A, '#trBody')).includes('Wird gesendet'), 'genau einmal nachgeholt, Hinweis weg');
  await A.ctx.close();
});

await lauf('E Schatz ist einen Tag voraus (Zeitverschiebung)', async () => {
  const d = dienst(); d.now = () => T0;
  const A = await handy({ dienst: d, state: stand('a') }), B = await handy({ dienst: d, state: stand('b'), now: T0 + 16 * 3600e3 }); /* bei B ist schon der 12.01. */
  await starten(A); await antwort(A, 'A1'); await holen(B); ok((await S(B)).tr.r.fern.s === '2027-01-11', 'B übernimmt den Starttag von A');
  await reise(B, 1); await antwort(B, 'B1'); await tipp(B, '#view-themenreise [data-tr="tag"][data-k="2"]:not(.tr-dot)'); await antwort(B, 'B2');
  await holen(A); await reise(A);
  ok(await A.evaluate(() => { const x = document.querySelector('#view-themenreise .tr-dot[data-k="2"]'); return !!x && !x.classList.contains('zu'); }), 'bei A ist Tag 2 offen, obwohl dort noch der 11.01. ist');
  /* Der Knopf trägt aria-disabled: Playwright wartet bei click() darauf, dass er „frei“ wird. Ein Finger tut das nicht, deshalb hier der Tipp auf die Stelle selbst. */
  const gewaehlt = () => A.evaluate(() => { const x = document.querySelector('#view-themenreise .tr-dot.sel'); return x ? x.dataset.k : ''; });
  await zu(A); const vorher = await gewaehlt();
  { const box = await A.locator('#view-themenreise .tr-dot[data-k="4"]').boundingBox(); await A.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await sleep(250); }
  ok(await A.evaluate(() => window.__toasts.includes('Tag 4 öffnet sich in 3 Tagen.')) && !!vorher && (await gewaehlt()) === vorher && await A.evaluate(() => document.getElementById('view-themenreise').classList.contains('active')), 'Tipp auf einen Tag, der noch zu ist: sagt, wann er aufgeht, und bleibt, wo man war'); await foto(A, 'tag-noch-zu', 'meldung');
  await A.ctx.close(); await B.ctx.close();
});

await lauf('F Verbindung noch nicht bestätigt', async () => {
  const d = dienst(); d.now = () => T0; const s = stand('a'); s.partner.check = true; const A = await handy({ dienst: d, state: s });
  await starten(A); await antwort(A, 'vor dem Ja'); await zu(A);
  ok((await reisePost(d)).length === 0 && (await txt(A, '#trBody')).includes('Geht an Ben, sobald ihr verbunden seid.'), 'vor dem Ja geht nichts raus, die Seite sagt es');
  await A.evaluate(() => { const p = window.LZP.P().partner; delete p.check; window.LZ.save(); window.LZTR.verbunden(); }); await sleep(700);
  const post = await reisePost(d); ok(post.length >= 1 && post[post.length - 1].aw['1'] === 'vor dem Ja', 'nach dem Ja geht die Antwort raus');
  await A.ctx.close();
});

await lauf('G „Anonym mithelfen“ erst später', async () => {
  const d = dienst(); d.now = () => T0; const tage = {}; for (let k = 1; k <= 7; k++) tage[k] = { me: { a: 'x' + k, at: T0, sent: true } };
  const A = await handy({ dienst: d, state: stand('a', { tr: { r: { fern: { s: '2027-01-05', pair: PAIR, zuletzt: T0, d: tage, fertigAm: T0 } }, wunsch: {} } }) });
  await reise(A, 7); ok(!(await txt(A, '#trBody')).includes('anonym gezählt'), 'ohne Zustimmung steht an der Frage nichts vom Zählen');
  await tipp(A, '#view-themenreise [data-tr="nein"]'); let a = await S(A);
  ok(a.tr.r.fern.end.vote === 'nein' && !a.tr.r.fern.end.g && !a.stats && (await txt(A, '#trBody')).includes('Mitgezählt wird das nur, wenn ihr anonym mithelft.'), 'Nein gespeichert, nicht gezählt, ein Satz mit Knopf'); await A.evaluate(() => { const e = document.querySelector('.tr-end'); if (e) e.scrollIntoView({ block: 'start' }); }); await foto(A, 'ende-ohne-mithelfen');
  await tipp(A, '#view-themenreise [data-tr="wunsch"][data-w="reden"]'); await tipp(A, '#view-themenreise [data-tr="info"]');
  ok((await txt(A, '#sheet')).includes('Themenreise'), 'das Fenster „Anonym mithelfen“ nennt die Themenreise'); await A.click('#sheet [data-on]'); await sleep(500);
  a = await S(A); const c = a.stats && a.stats.days && Object.values(a.stats.days)[0].c;
  ok(a.statsOk === true && a.tr.r.fern.end.g === 1 && a.tr.wunsch.reden === 2 && c && c['tr_plus:nein:fern'] === 1 && c['tr_wunsch:reden'] === 1 && !(await txt(A, '#trBody')).includes('Mitgezählt wird'), 'nach dem Ja nachgezählt, je einmal; Hinweis weg');
  await A.reload(); await A.waitForFunction(() => window.LZTR); await sleep(400); await reise(A, 7);
  ok(Object.values((await S(A)).stats.days)[0].c['tr_plus:nein:fern'] === 1, 'auch nach einem Neustart nicht doppelt gezählt');
  await A.ctx.close();
});

await lauf('H Beenden, Weitermachen, Zurück', async () => {
  const d = dienst(); d.now = () => T0; const A = await handy({ dienst: d, state: stand('a') });
  await starten(A); await antwort(A, 'eins'); await sleep(1500); await tipp(A, '#view-themenreise [data-tr="aus"]');
  ok((await txt(A, '#sheet')).includes('Eure Antworten bleiben'), 'Rückfrage sagt: Eure Antworten bleiben'); await foto(A, 'beenden-rueckfrage', 'fenster'); await A.click('#sheet .pill-btn.primary, #sheet [data-ok]'); await sleep(400);
  let a = await S(A), t = await txt(A, '#trBody'); ok(!!a.tr.r.fern.off && t.includes('Weitermachen') && !t.includes('Tag 1 von 7'), 'beendet: Einstieg mit „Weitermachen“'); await foto(A, 'beendet-weitermachen');
  ok(await A.evaluate(() => { window.LZ.showView('home'); return !document.getElementById('trCard'); }), 'keine Karte auf „Heute“');
  await starten(A); a = await S(A); ok(!a.tr.r.fern.off && a.tr.r.fern.d[1].me.a === 'eins', 'weiter mit den alten Antworten');
  await tipp(A, '#view-themenreise .back-row'); ok(await A.evaluate(() => document.getElementById('view-us').classList.contains('active')), 'Zurück führt zu „Wir“');
  await A.ctx.close();
});

await lauf('I Link, Suche, Papillon, unbekannte Reise, kaputte Nachrichten', async () => {
  const d = dienst(); d.now = () => T0; const A = await handy({ dienst: d, state: stand('a'), query: '?zeig=fernbeziehung' }); await sleep(800);
  let a = await S(A); ok(await A.evaluate(() => document.getElementById('view-themenreise').classList.contains('active')) && !(a.tr && a.tr.r && a.tr.r.fern) && (await reisePost(d)).length === 0, 'Link ?zeig=fernbeziehung öffnet die Seite, startet und sendet nichts');
  ok(await A.evaluate(() => { const x = window.LZTR.flug(); return !!x && x.key === 'tr_fern'; }), 'Papillon weist auf die Reise hin');
  await A.evaluate(() => { for (let i = 0; i < 3; i++) window.LZTR.flug().shown(); }); ok(await A.evaluate(() => window.LZTR.flug() === null), 'höchstens dreimal');
  await zu(A); await A.evaluate(() => window.LZ.showView('home')); await tipp(A, '#fragBar'); await A.fill('#fragQ', 'Fernbeziehung'); await sleep(300);
  ok((await txt(A, '#fragOut .frag-row')).includes('Themenreise'), 'Suche „Fernbeziehung“ findet die Themenreise als ersten Treffer');
  await A.click('#fragOut .frag-row'); await sleep(400); ok(await A.evaluate(() => document.getElementById('view-themenreise').classList.contains('active')), 'der Treffer öffnet die Seite');
  ok(await A.evaluate(() => ['wochenendbeziehung', 'vermissen', 'themenreise'].every((q) => window.LZQ.search(q).some((x) => x.includes('Themenreise')))), 'auch „Wochenendbeziehung“, „vermissen“ und „Themenreise“ führen hin');
  const B = await handy({ dienst: d, state: stand('b') });
  await roh(B, { t: 'tr', r: 'zukunft', s: '2027-01-11', k: 1, aw: { 1: 'x' }, title: 'Tag 1' }); await sleep(300); await holen(A); a = await S(A);
  ok(a.inbox.some((m) => m.t === 'unknown') && !(a.tr && a.tr.r && a.tr.r.zukunft), 'Reise, die diese Version nicht kennt: Hinweis „bitte aktualisieren“, nichts gespeichert');
  await roh(B, { t: 'tr', r: 'fern', s: '2030-01-01', k: 1, aw: { 1: 'zukunft' }, title: 'x' }); await roh(B, { t: 'tr', r: 'fern', s: 'quatsch', k: 1, aw: { 1: 'y' }, title: 'x' });
  await roh(B, { t: 'tr', r: 'fern', s: '2027-01-11', k: 99, aw: { 99: 'z', 1: 5, 2: '<b>fett</b>' }, hv: 'x', v: 'vielleicht', title: 'x' }); await sleep(400); await holen(A); a = await S(A);
  const r = a.tr && a.tr.r && a.tr.r.fern; ok(!!r && r.s === '2027-01-11' && !r.d[1] && !r.d[99] && r.d[2].them.a === '<b>fett</b>' && !r.end, 'kaputte Angaben werden verworfen');
  await reise(A, 2); ok(await A.evaluate(() => !document.querySelector('#trBody b')), 'Text des Schatzes wird nie als HTML gesetzt');
  await A.ctx.close(); await B.ctx.close();
});

await lauf('J Bremse: stiller Abgleich höchstens 6-mal am Tag', async () => {
  const d = dienst(); let uhr = T0; d.now = () => uhr;
  const A = await handy({ dienst: d, state: stand('a') }), B = await handy({ dienst: d, state: stand('b') });
  await starten(A); await antwort(A, 'A Tag 1'); await holen(B);
  const still = async () => (await reisePost(d)).filter((o) => o.from === 'a' && o.leise === true).length;
  /* B meldet immer wieder, bei ihm sei von A nichts angekommen (hv leer) – so, als käme dort nie etwas an */
  for (let i = 0; i < 9; i++) { await roh(B, { t: 'tr', r: 'fern', s: '2027-01-11', k: 0, aw: {}, hv: [], leise: true, title: 'gestartet' }); await holen(A); await sleep(300); uhr += 6000; await weiter([A, B], 6000); }
  ok((await still()) === 6, 'neun Meldungen „mir fehlt etwas“: A gleicht sechsmal ab, dann nicht mehr (' + (await still()) + ')');
  await roh(B, { t: 'tr', r: 'fern', s: '2027-01-11', k: 0, aw: {}, hv: [], leise: true, title: 'gestartet' }); await roh(B, { t: 'tr', r: 'fern', s: '2027-01-11', k: 0, aw: {}, hv: [], leise: true, title: 'gestartet' }); await holen(A); await sleep(300);
  ok((await still()) === 6, 'zwei Meldungen kurz hintereinander lösen auch keinen weiteren aus');
  uhr += TAG; await weiter([A, B], TAG); await roh(B, { t: 'tr', r: 'fern', s: '2027-01-11', k: 0, aw: {}, hv: [], leise: true, title: 'gestartet' }); await holen(A); await sleep(400);
  ok((await still()) === 7, 'am nächsten Tag geht es wieder');
  await reise(A, 2); await antwort(A, 'A Tag 2'); const a = await S(A); ok(a.tr.r.fern.d[2].me.sent === true, 'Antworten selbst bremst das nicht');
  await A.ctx.close(); await B.ctx.close();
});

await lauf('K Reise von früher trifft auf einen Schatz, der in dieser Verbindung schon begonnen hat', async () => {
  const d = dienst(); let uhr = T0; d.now = () => uhr;
  const frueher = { s: '2027-01-01', pair: 'ZZZZZZ', zuletzt: T0, d: { 1: { me: { a: 'alt 1', at: T0, sent: true } } } };
  const A = await handy({ dienst: d, state: stand('a', { tr: { r: { fern: frueher }, wunsch: {} } }) });
  const B = await handy({ dienst: d, state: stand('b', { tr: { r: { fern: { s: '2027-01-09', pair: PAIR, zuletzt: T0, d: {} } }, wunsch: {} } }) });
  await sleep(300); ok((await S(A)).tr.r.fern.seit === '2027-01-11', 'A: Reise kam am 11.01. zur neuen Verbindung');
  await reise(B, 1); await antwort(B, 'B Tag 1'); await holen(A); await sleep(400);
  let a = await S(A); ok(a.tr.r.fern.seit === '2027-01-09' && a.tr.r.fern.s === '2027-01-01', 'A übernimmt den Starttag des Schatzes für diese Verbindung, der eigene von früher bleibt hier');
  await reise(A, 2); await antwort(A, 'A Tag 2 neu'); await holen(B); await sleep(400); uhr += 6000; await weiter([A, B], 6000); await holen(A); await holen(B); await sleep(300);
  const post = await reisePost(d), vonA = post.filter((o) => o.from === 'a');
  ok(vonA.length === 1 && vonA[0].s === '2027-01-09' && JSON.stringify(vonA[0].aw) === '{"2":"A Tag 2 neu"}' && !/2027-01-01|alt 1/.test(JSON.stringify(vonA)), 'A meldet den Starttag des Schatzes zurück, nichts von früher');
  ok(post.filter((o) => o.leise === true).length === 0, 'kein stiller Abgleich nötig, auf keiner Seite');
  await A.ctx.close(); await B.ctx.close();
});

await lauf('L Antwort auf die Frage am Ende wird höchstens zweimal nachgereicht', async () => {
  const d = dienst(); let uhr = T0; d.now = () => uhr; const tage = {}; for (let k = 1; k <= 7; k++) tage[k] = { me: { a: 'x' + k, at: T0, sent: true }, them: { a: 'y' + k, at: T0 } };
  const A = await handy({ dienst: d, state: stand('a', { tr: { r: { fern: { s: '2027-01-04', pair: PAIR, zuletzt: T0, d: tage, fertigAm: T0, end: { vote: 'ja', von: 'me', at: T0, sent: true, g: 1 } } }, wunsch: {} } }) });
  const B = await handy({ dienst: d, state: stand('b') });
  const still = async () => (await reisePost(d)).filter((o) => o.from === 'a' && o.leise === true).length;
  /* B hat alle Tage von A (hv voll), aber eine eigene Antwort auf die Frage am Ende, die nur bei ihm liegt: seine Nachrichten tragen nie ein v */
  for (let i = 0; i < 5; i++) { await roh(B, { t: 'tr', r: 'fern', s: '2027-01-04', k: 0, aw: {}, hv: [1, 2, 3, 4, 5, 6, 7], leise: true, title: 'gestartet' }); await holen(A); await sleep(300); uhr += 6000; await weiter([A, B], 6000); }
  ok((await still()) === 2 && (await S(A)).tr.r.fern.end.n === 2, 'fünf Nachrichten ohne die Antwort: A reicht sie zweimal nach, dann nicht mehr (' + (await still()) + ')');
  await A.ctx.close(); await B.ctx.close();
});

ok(fehler.length === 0, 'keine JS-Fehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
await browser.close();
console.log(fail ? '\n' + fail + ' Prüfung(en) fehlgeschlagen' : '\nAlles grün');
process.exit(fail ? 1 : 0);
