// Weitersagen (3.77.0, 3.77.1) · Aufruf: node test/weitersagen-e2e.mjs (APP_ROOT=<alter Stand> zeigt, dass es die Knöpfe vorher nicht gab).
// Prüft im Handy-Format (390 px): Knöpfe in den Einstellungen, „Bei Google Play bewerten“ nur in der Play-App –
// seit 3.77.1 auch NICHT mehr in der Web-App auf einem Handy, das früher einmal die Play-App hatte (Merker sf.twa bleibt dort) –,
// Karte auf „Heute“ nach 7 Tagen Flugserie über den echten Weg (antworten, Handy weitergeben), „Später“, zweite Karte ab 30 Tagen,
// nie wieder nach einer Aktion, Verschwinden nach 7 Tagen. Teilen-Menü und Fenster-Öffnen sind nachgebaut: nichts geht nach außen.
// 3.78.0 (Abschnitt 6): Bitte um eine Bewertung nach einem schönen Moment – nur in der Play-App, erst am 3. Tag mit einem schönen
// Moment, danach frühestens nach 30, 90 und dann je 180 Tagen, nie zusammen mit der Weitersagen-Karte, nie wieder nach dem Antippen.
// Echte Wege an einem Handy: beide antworten, Spiel zu Ende, Wochenend-Mission. Zwei Handys (Antwort trifft ein, Zeitkapsel,
// Niederlage) prüft der Zwei-Handy-Test. Tage vergehen im Test, indem die gemerkten Zeitpunkte zurückgestellt werden.
import { createRequire } from 'node:module'; import http from 'node:http'; import { readFile } from 'node:fs/promises'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.env.APP_ROOT || path.resolve(import.meta.dirname, '..'), PORT = +(process.env.PORT || 8026);
const SHOTS = process.env.SHOTS || '';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer(async (q, r) => { try { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html'; const d = await readFile(path.join(ROOT, f)); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); } catch (e) { r.writeHead(404); r.end(); } });
await new Promise((res) => srv.listen(PORT, res));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PLAY = 'https://play.google.com/store/apps/details?id=de.mojamba.schmetterlingsfutter';
let fail = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fail++; };
const browser = await chromium.launch(); const errors = [];

async function open(query, opt) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', isMobile: true, hasTouch: true });
  /* 3.77.1: merker = Handy, auf dem früher die Play-App lief (sf.twa steht noch); herkunft = Start aus der Play-App (Chrome meldet dann android-app://…) */
  if (opt && opt.merker) await ctx.addInitScript(() => { try { localStorage.setItem('sf.twa', '1'); } catch (e) {} });
  if (opt && opt.herkunft) await ctx.addInitScript((h) => { Object.defineProperty(Document.prototype, 'referrer', { configurable: true, get: () => h }); }, opt.herkunft);
  /* Teilen-Menü und neue Fenster nachbauen, damit der Test nichts nach außen schickt */
  await ctx.addInitScript(() => {
    window.__share = []; window.__open = [];
    Object.defineProperty(Navigator.prototype, 'share', { configurable: true, value: async (d) => { window.__share.push(d); } });
    window.open = (u) => { window.__open.push(String(u)); return null; };
  });
  if (opt && opt.zeit) await ctx.clock.setFixedTime(new Date(opt.zeit)); /* 3.78.0: Wochenend-Mission gibt es nur Fr–So */
  const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
  await lade(page, query);
  return { ctx, page };
}
async function lade(page, query) {
  await page.goto('http://localhost:' + PORT + '/index.html' + (query || '')); await page.waitForFunction(() => window.LZ && window.LZRI && window.LZS, null, { timeout: 15000 });
  await page.evaluate(() => { const o = document.getElementById('onboarding'); if (o) o.classList.add('hidden'); LZ.S.onboarded = true; LZ.save(); });
  await sleep(1200); await page.evaluate(() => { if (LZ.closeSheet) LZ.closeSheet(); }); await sleep(300);
}
const zuWeitersagen = async (page) => { await page.evaluate(() => LZ.showView('settings')); await sleep(300); await page.locator('#weiterCard').scrollIntoViewIfNeeded(); await sleep(200); };
const card = (p) => p.evaluate(() => { const c = document.getElementById('weiterPromo'); if (!c) return null; const r = c.getBoundingClientRect(); return { knoepfe: [...c.querySelectorAll('button')].map((b) => b.dataset.ws), nach: (c.previousElementSibling || {}).id, links: Math.round(r.left), rechts: Math.round(r.right), breit: document.documentElement.scrollWidth,
  art: c.dataset.art || '', text: c.innerText, klein: Math.min(...[...c.querySelectorAll('.promo-title, button')].map((e) => parseFloat(getComputedStyle(e).fontSize))), hoch: Math.min(...[...c.querySelectorAll('button')].map((e) => Math.round(e.getBoundingClientRect().height))) }; });
const ws = (p) => p.evaluate(() => JSON.parse(JSON.stringify(LZ.S.ws || {})));
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
/* 3.78.0 – schöner Moment melden (ein alter Stand kennt das nicht: dann passiert nichts und die Prüfungen sind rot) */
const moment = (p) => p.evaluate(() => { if (window.LZWS && LZWS.moment) LZWS.moment(); });
/* n Tage vergehen: gemerkte Zeitpunkte zurückstellen, der nächste Moment zählt als neuer Tag, Karte neu zeichnen wie beim App-Start */
const vergehen = (p, n) => p.evaluate((n) => { const s = LZ.S; if (!s.ws || typeof s.ws !== 'object') s.ws = {}; const w = s.ws; ['karte', 'karteAt', 'sternAt', 'sternKarte'].forEach((k) => { if (w[k]) w[k] -= n * 864e5; }); if (w.tag) w.tag = 'frueher'; LZ.save(); LZWS.render(); }, n);
const zaehlen = (p) => p.evaluate(() => { window.__c = []; const o = LZS.count; LZS.count = function (k) { window.__c.push(k); return o.apply(LZS, arguments); }; });
const neu = await (async () => { const { ctx, page } = await open(); const v = await page.evaluate(() => !!window.LZWS); await ctx.close(); return v; })();
if (!neu) { console.log('Dieser Stand hat kein „Weitersagen“ (window.LZWS fehlt) – wie erwartet vor 3.77.0.'); await browser.close(); srv.close(); process.exit(1); }

console.log('1 · Einstellungen im Browser');
{
  const { ctx, page } = await open();
  await page.evaluate(() => LZ.showView('settings')); await sleep(300);
  await page.locator('#weiterCard').scrollIntoViewIfNeeded(); await sleep(200);
  ok(await page.locator('#weiterCard [data-go="empfehlen"]').isVisible(), '„App weiterempfehlen“ ist sichtbar');
  ok(!(await page.locator('#wsBewerten').isVisible()), '„Bei Google Play bewerten“ ist im Browser NICHT sichtbar');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'kein seitliches Scrollen bei 390 px');
  await shot(page, '1-einstellungen-browser');
  await page.tap('#weiterCard [data-go="empfehlen"]'); await sleep(300);
  const sh = await page.evaluate(() => window.__share);
  ok(sh.length === 1 && /Schmetterlingsfutter/.test(sh[0].text) && /https:\/\/schmetterlingsfutter\.de\/$/.test(sh[0].text), 'Teilen-Menü bekommt Text mit Link zur Website');
  ok(!/amazon|amzn/i.test(sh[0].text), 'kein Werbelink im Empfehlungstext');
  ok((await ws(page)).fertig === true, 'nach der Empfehlung kommt keine Karte mehr (fertig gemerkt)');
  await page.evaluate(() => LZWS.bewerten()); ok((await page.evaluate(() => window.__open)).length === 0, 'bewerten() tut im Browser nichts');
  await ctx.close();
}

console.log('2 · Einstellungen in der Play-App (Start über die alte Adresse aus der Play-App: ?twa=1&twan=1)');
{
  const { ctx, page } = await open('?twa=1&twan=1');
  await page.evaluate(() => LZ.showView('settings')); await sleep(300);
  await page.locator('#weiterCard').scrollIntoViewIfNeeded(); await sleep(200);
  ok(await page.locator('#wsBewerten').isVisible(), '„Bei Google Play bewerten“ ist sichtbar');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'kein seitliches Scrollen bei 390 px');
  await shot(page, '2-einstellungen-play-app');
  await page.tap('#wsBewerten'); await sleep(300);
  const op = await page.evaluate(() => window.__open);
  ok(op.length === 1 && op[0] === PLAY, 'öffnet genau die Store-Seite der App: ' + op[0]);
  { const w = await ws(page); ok(w.bewertet === true && w.fertig !== true, '3.78.0: merkt sich „bewertet“ (keine Bitte mehr), die Weitersagen-Karte bleibt möglich'); }
  await lade(page, ''); await zuWeitersagen(page);
  ok(await page.locator('#wsBewerten').isVisible(), 'bleibt sichtbar, wenn die Play-App mitten in der Sitzung neu lädt (ohne die Zusätze in der Adresse)');
  await ctx.close();
}

console.log('2b · Web-App auf einem Handy, das früher die Play-App hatte (Merker sf.twa steht noch, Start ohne ?twa=1) – Mo 22.12.2026');
{
  const { ctx, page } = await open('', { merker: true });
  ok((await page.evaluate(() => LZ.inTwa())) === true, 'der dauerhafte Merker gilt weiter (Amazon-Knöpfe gehen dort über die Website)');
  ok((await page.evaluate(() => !!(LZ.inTwaNow && LZ.inTwaNow()))) === false, 'dieser Start kommt nicht aus der Play-App');
  await zuWeitersagen(page);
  ok(await page.locator('#weiterCard [data-go="empfehlen"]').isVisible(), '„App weiterempfehlen“ ist sichtbar');
  ok(!(await page.locator('#wsBewerten').isVisible()), '„Bei Google Play bewerten“ ist NICHT sichtbar');
  await shot(page, '2b-einstellungen-web-app-alter-merker');
  await page.evaluate(() => LZWS.bewerten()); ok((await page.evaluate(() => window.__open)).length === 0, 'bewerten() tut dort nichts');
  await page.evaluate(() => LZWS.meile(7)); const c = await card(page);
  ok(c && c.knoepfe.join() === 'empfehlen,spaeter', 'Karte auf „Heute“ ohne Bewerten-Knopf: ' + (c && c.knoepfe.join()));
  await page.evaluate(() => { LZ.showView('home'); document.querySelector('#weiterPromo [data-ws="spaeter"]').click(); }); await sleep(200);
  for (let i = 0; i < 5; i++) { await vergehen(page, 10); await moment(page); }
  { const w = await ws(page); ok((await card(page)) === null && w.tage === undefined && w.stern === undefined, '3.78.0: schöne Momente lösen dort keine Bitte um Bewertung aus und zählen nichts'); }
  await ctx.close();
}

{
  const { ctx, page } = await open('?twa=1');
  ok((await page.evaluate(() => LZ.inTwa())) === true && (await page.evaluate(() => !!(LZ.inTwaNow && LZ.inTwaNow()))) === false, '?twa=1 allein setzt nur den dauerhaften Merker');
  await zuWeitersagen(page);
  ok(!(await page.locator('#wsBewerten').isVisible()), '„Bei Google Play bewerten“ ist mit ?twa=1 allein NICHT sichtbar');
  await ctx.close();
}

console.log('2c · Start aus der Play-App (Herkunft android-app://de.mojamba.schmetterlingsfutter)');
{
  const { ctx, page } = await open('', { herkunft: 'android-app://de.mojamba.schmetterlingsfutter/' });
  ok((await page.evaluate(() => !!(LZ.inTwaNow && LZ.inTwaNow()))) === true, 'dieser Start kommt aus der Play-App');
  await zuWeitersagen(page);
  ok(await page.locator('#wsBewerten').isVisible(), '„Bei Google Play bewerten“ ist sichtbar');
  await ctx.close();
}
{
  const { ctx, page } = await open('', { herkunft: 'android-app://com.beispiel.andere/' });
  await zuWeitersagen(page);
  ok(!(await page.locator('#wsBewerten').isVisible()), 'eine fremde App als Herkunft zählt nicht');
  await ctx.close();
}

console.log('2d · Umzug von der alten Adresse (hier localhost) zur neuen (hier 127.0.0.1): js/umzug.js sagt weiter, ob DIESER Start aus der Play-App kommt');
async function umzug(opt) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', isMobile: true, hasTouch: true });
  await ctx.addInitScript((o) => {
    window.__share = []; window.__open = []; window.open = (u) => { window.__open.push(String(u)); return null; };
    if (location.hostname !== 'localhost') return; /* nur die „alte Adresse“ vorbereiten */
    try { localStorage.setItem('sf.umzugTest', o.neu); if (o.merker) localStorage.setItem('sf.twa', '1'); } catch (e) {}
    if (o.herkunft) Object.defineProperty(Document.prototype, 'referrer', { configurable: true, get: () => o.herkunft });
  }, { neu: 'http://127.0.0.1:' + PORT + '/', merker: !!opt.merker, herkunft: opt.herkunft || '' });
  const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://localhost:' + PORT + '/index.html').catch(() => {});
  await page.waitForURL((u) => u.hostname === '127.0.0.1', { timeout: 15000 });
  await page.waitForFunction(() => window.LZ && window.LZRI && window.LZS, null, { timeout: 15000 });
  await page.evaluate(() => { const o = document.getElementById('onboarding'); if (o) o.classList.add('hidden'); LZ.S.onboarded = true; LZ.save(); });
  await sleep(1200); await page.evaluate(() => { if (LZ.closeSheet) LZ.closeSheet(); }); await sleep(300);
  return { ctx, page, suche: new URL(page.url()).search };
}
{
  const { ctx, page, suche } = await umzug({ merker: true });
  ok(/[?&]twa=1(&|$)/.test(suche) && !/twan=1/.test(suche), 'alte Adresse mit altem Merker, Start NICHT aus der Play-App: nur twa=1 kommt mit (' + suche + ')');
  ok((await page.evaluate(() => LZ.inTwa())) === true, 'der dauerhafte Merker kommt an der neuen Adresse an');
  await zuWeitersagen(page);
  ok(!(await page.locator('#wsBewerten').isVisible()), '„Bei Google Play bewerten“ ist dort NICHT sichtbar');
  await ctx.close();
}
{
  const { ctx, page, suche } = await umzug({ herkunft: 'android-app://de.mojamba.schmetterlingsfutter/' });
  ok(/[?&]twa=1(&|$)/.test(suche) && /[?&]twan=1(&|$)/.test(suche), 'Start aus der Play-App an der alten Adresse: twa=1 und twan=1 kommen mit (' + suche + ')');
  await zuWeitersagen(page);
  ok(await page.locator('#wsBewerten').isVisible(), '„Bei Google Play bewerten“ ist sichtbar');
  await ctx.close();
}
{
  const { ctx, page, suche } = await umzug({});
  ok(!/twa/.test(suche), 'alte Adresse ohne Merker: kein Zusatz (' + (suche || 'leer') + ')');
  await zuWeitersagen(page);
  ok(!(await page.locator('#wsBewerten').isVisible()), '„Bei Google Play bewerten“ ist NICHT sichtbar');
  await ctx.close();
}

console.log('3 · Karte auf „Heute“ nach 7 Tagen Flugserie (echter Weg: antworten, Handy weitergeben)');
{
  const { ctx, page } = await open();
  await page.evaluate(() => {
    const dayNo = (d) => Math.floor(Date.parse(d + 'T00:00:00Z') / 864e5), keyOf = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
    const s = LZ.S; s.ritual = s.ritual && typeof s.ritual === 'object' ? s.ritual : {}; s.ritual.days = {}; const t = dayNo(LZ.todayKey());
    for (let i = 1; i <= 6; i++) s.ritual.days[keyOf(t - i)] = { q: 'Testfrage', me: { a: 'ja', at: 1, local: true }, them: { a: 'auch', at: 1, local: true } };
    LZ.save(); const c = document.getElementById('ritualCard'); if (c) delete c.dataset.sig; LZRI.render();
  });
  ok((await page.evaluate(() => LZRI.serie())) === 6, 'Ausgang: 6 Tage Flugserie, heute noch offen');
  ok((await card(page)) === null, 'vorher keine Karte');
  await page.fill('#riA', 'Mein schönster Moment war der Kaffee mit dir.'); await page.tap('#riSend'); await sleep(300);
  await page.tap('#riPass'); await sleep(400); await page.fill('#riB', 'Bei mir war es der Spaziergang.'); await page.tap('#modal [data-ok]'); await sleep(600);
  ok((await page.evaluate(() => LZRI.serie())) === 7, '7 Tage Flugserie erreicht');
  const c1 = await card(page);
  ok(!!c1, 'Karte „Schmetterlingsfutter weitersagen“ erscheint');
  ok(c1 && c1.knoepfe.join() === 'empfehlen,spaeter', 'im Browser nur „App weiterempfehlen“ und „Später“: ' + (c1 && c1.knoepfe.join()));
  { const w = await ws(page); ok(w.tage === undefined && w.stern === undefined && w.sternKarte === undefined, '3.78.0: im Browser zählt der schöne Moment nichts (Speicher unverändert)'); }
  ok(c1 && (c1.nach === 'ritualCard' || c1.nach === 'missionCard'), 'steht direkt unter „Eure 2 Minuten“ bzw. der Wochenend-Mission (' + (c1 && c1.nach) + ')');
  ok(c1 && c1.links >= 0 && c1.rechts <= 390 && c1.breit <= 390, 'passt in 390 px (' + (c1 && c1.links + '–' + c1.rechts) + ')');
  await page.locator('#weiterPromo').scrollIntoViewIfNeeded(); if (SHOTS) { await page.evaluate(() => document.getElementById('toast').classList.remove('show')); await sleep(600); } /* fürs Bild den Glückwunsch-Hinweis wegräumen */
  await shot(page, '3-karte-heute-browser');
  await page.tap('#weiterPromo [data-ws="spaeter"]'); await sleep(200);
  ok((await card(page)) === null, '„Später“ räumt die Karte weg');
  await page.evaluate(() => LZWS.meile(14)); ok((await card(page)) === null, 'bei 14 Tagen keine neue Karte');
  await page.reload(); await page.waitForFunction(() => window.LZWS, null, { timeout: 15000 }); await sleep(500);
  ok((await card(page)) === null, 'nach Neustart bleibt sie weg');
  await page.evaluate(() => LZWS.meile(30)); const c2 = await card(page); ok(!!c2, 'bei 30 Tagen kommt sie ein zweites Mal');
  await page.reload(); await page.waitForFunction(() => window.LZWS, null, { timeout: 15000 }); await sleep(500);
  ok(!!(await card(page)), 'die offene Karte übersteht einen Neustart');
  await page.tap('#weiterPromo [data-ws="empfehlen"]'); await sleep(300);
  ok((await page.evaluate(() => window.__share)).length === 1, 'Karte öffnet das Teilen-Menü');
  ok((await card(page)) === null && (await ws(page)).fertig === true, 'danach ist die Karte für immer weg');
  await page.evaluate(() => { LZWS.meile(50); LZWS.meile(100); }); ok((await card(page)) === null, 'auch spätere Meilensteine zeigen sie nicht mehr');
  await ctx.close();
}

console.log('4 · Weitersagen-Karte in der Play-App, „Später“ zweimal, Ablauf nach 7 Tagen');
{
  const { ctx, page } = await open('?twa=1&twan=1');
  await page.evaluate(() => LZWS.meile(3)); ok((await card(page)) === null, 'bei 3 Tagen keine Karte');
  await page.evaluate(() => LZWS.meile(21)); const c1 = await card(page);
  ok(c1 && c1.knoepfe.join() === 'empfehlen,spaeter' && c1.art === 'weiter', '3.78.0: auch in der Play-App nur „App weiterempfehlen“ und „Später“ – um die Bewertung bittet die eigene Karte (Abschnitt 6): ' + (c1 && c1.knoepfe.join()));
  ok(c1 && c1.rechts <= 390 && c1.breit <= 390, 'passt in 390 px');
  await page.locator('#weiterPromo').scrollIntoViewIfNeeded(); await sleep(400); await shot(page, '4-karte-heute-play-app');
  await page.evaluate(() => { LZ.S.ws.karte = Date.now() - 8 * 864e5; LZWS.render(); });
  ok((await card(page)) === null, 'nach 7 Tagen verschwindet die Karte von selbst');
  await page.evaluate(() => LZWS.meile(30)); ok(!!(await card(page)), 'zweite Karte ab 30 Tagen');
  await page.tap('#weiterPromo [data-ws="spaeter"]'); await sleep(200);
  await page.evaluate(() => { LZWS.meile(50); LZWS.meile(365); }); ok((await card(page)) === null, 'nach zweimal „Später“ kommt keine dritte Karte');
  await ctx.close();
}

const kennt6 = await (async () => { const { ctx, page } = await open(); const v = await page.evaluate(() => !!(window.LZWS && LZWS.moment)); await ctx.close(); return v; })();
if (!kennt6) ok(false, 'dieser Stand kennt die Bitte um eine Bewertung nicht (LZWS.moment fehlt, also vor 3.78.0) – Abschnitt 6 entfällt');
else {
console.log('6 · Bitte um eine Bewertung nach einem schönen Moment (3.78.0, Mo 23.12.2026) – Play-App');
{
  const { ctx, page } = await open('?twa=1&twan=1'); await zaehlen(page);
  await moment(page); let w = await ws(page);
  ok((await card(page)) === null && w.tage === 1, '1. Tag mit schönem Moment: keine Karte');
  await moment(page); await moment(page); ok((await ws(page)).tage === 1, 'mehrere Momente an einem Tag zählen als ein Tag');
  await vergehen(page, 1); await moment(page); ok((await card(page)) === null && (await ws(page)).tage === 2, '2. Tag: keine Karte');
  await vergehen(page, 1); await moment(page); const c1 = await card(page); w = await ws(page);
  ok(!!c1 && c1.art === 'stern' && w.tage === 3 && w.stern === 1, '3. Tag: die Bitte erscheint');
  ok(c1 && c1.knoepfe.join() === 'bewerten,spaeter', 'genau zwei Knöpfe, „Bei Google Play bewerten“ und „Später“: ' + (c1 && c1.knoepfe.join()));
  ok(c1 && /Bewertung/.test(c1.text) && /Google Play/.test(c1.text) && !/\?/.test(c1.text), 'ein Satz und klar, wohin es geht – keine Frage davor: ' + (c1 && JSON.stringify(c1.text.split('\n')[0])));
  ok(c1 && !/geschenk|gewinn|gutschein|belohn|punkte|5 sterne|fünf sterne/i.test(c1.text), 'keine Belohnung und keine Vorgabe, wie zu bewerten ist');
  ok(c1 && (c1.nach === 'ritualCard' || c1.nach === 'missionCard'), 'steht unter „Eure 2 Minuten“ bzw. der Wochenend-Mission (' + (c1 && c1.nach) + '), kein Fenster: ' + !(await page.evaluate(() => document.getElementById('modal').classList.contains('open'))));
  ok(c1 && c1.links >= 0 && c1.rechts <= 390 && c1.breit <= 390, 'passt in 390 px (' + (c1 && c1.links + '–' + c1.rechts) + ')');
  ok(c1 && c1.klein >= 16 && c1.hoch >= 44, 'Schrift mindestens 16 px (' + (c1 && c1.klein) + '), Knöpfe mindestens 44 px hoch (' + (c1 && c1.hoch) + ')');
  await page.locator('#weiterPromo').scrollIntoViewIfNeeded(); await sleep(400); await shot(page, '6-bitte-um-bewertung-play-app');
  await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300); await shot(page, '6b-heute-mit-bitte-play-app');
  await lade(page, ''); ok(((await card(page)) || {}).art === 'stern', 'die offene Bitte übersteht einen Neustart'); await zaehlen(page);
  await page.tap('#weiterPromo [data-ws="spaeter"]'); await sleep(200);
  ok((await card(page)) === null && (await ws(page)).sternKarte === undefined, '„Später“ räumt sie weg');
  await moment(page); ok((await card(page)) === null, 'am selben Tag kommt sie nicht wieder');
  await vergehen(page, 1); await moment(page); ok((await card(page)) === null, 'am nächsten Tag auch nicht');
  await vergehen(page, 28); await moment(page); ok((await card(page)) === null, 'nach 29 Tagen noch nicht');
  await vergehen(page, 2); await moment(page); w = await ws(page);
  ok(((await card(page)) || {}).art === 'stern' && w.stern === 2, 'nach 31 Tagen die zweite Bitte');
  await vergehen(page, 4); ok((await card(page)) === null, 'ohne Antippen verschwindet sie nach 3 Tagen von selbst');
  await vergehen(page, 27); await moment(page); ok((await card(page)) === null, '31 Tage nach der zweiten: nichts (jetzt gelten 90 Tage)');
  await vergehen(page, 58); await moment(page); ok((await card(page)) === null, 'nach 89 Tagen noch nicht');
  await vergehen(page, 2); await moment(page); w = await ws(page);
  ok(((await card(page)) || {}).art === 'stern' && w.stern === 3, 'nach 91 Tagen die dritte Bitte');
  await page.tap('#weiterPromo [data-ws="spaeter"]'); await sleep(200);
  await vergehen(page, 91); await moment(page); ok((await card(page)) === null, '91 Tage nach der dritten: nichts (jetzt gelten 180 Tage)');
  await vergehen(page, 88); await moment(page); ok((await card(page)) === null, 'nach 179 Tagen noch nicht');
  await vergehen(page, 2); await moment(page); ok(((await card(page)) || {}).art === 'stern' && (await ws(page)).stern === 4, 'nach 181 Tagen die vierte Bitte');
  await page.tap('#weiterPromo [data-ws="spaeter"]'); await sleep(200);
  await vergehen(page, 179); await moment(page); ok((await card(page)) === null, 'danach bleibt es bei 180 Tagen: nach 179 nichts');
  await vergehen(page, 2); await moment(page); ok(((await card(page)) || {}).art === 'stern' && (await ws(page)).stern === 5, 'nach 181 Tagen die fünfte Bitte');
  await page.tap('#weiterPromo [data-ws="bewerten"]'); await sleep(300);
  const op = await page.evaluate(() => window.__open); w = await ws(page);
  ok(op.length === 1 && op[0] === PLAY, '„Bei Google Play bewerten“ öffnet genau die Store-Seite der App: ' + op[0]);
  ok((await card(page)) === null && w.bewertet === true && w.fertig !== true, 'danach ist die Bitte weg und gemerkt (bewertet)');
  for (let i = 0; i < 4; i++) { await vergehen(page, 200); await moment(page); }
  ok((await card(page)) === null && (await ws(page)).stern === 5, 'nie wieder eine Bitte, auch nach 800 Tagen nicht');
  const z = await page.evaluate(() => window.__c.filter((k) => /^ws_/.test(k)).join());
  ok(z === 'ws_stern_spaeter,ws_stern,ws_stern,ws_stern_spaeter,ws_stern,ws_stern_spaeter,ws_stern,ws_stern_bewerten', 'anonyme Zählung nur über „Anonym mithelfen“ (LZS.count): ' + z);
  await ctx.close();
}

console.log('6b · Bitte und Weitersagen-Karte kommen sich nicht in die Quere');
{
  const { ctx, page } = await open('?twa=1&twan=1');
  await moment(page); await vergehen(page, 1); await moment(page); await vergehen(page, 1);
  await page.evaluate(() => LZWS.meile(7)); ok(((await card(page)) || {}).art === 'weiter', 'Ausgang: Weitersagen-Karte steht (7 Tage Flugserie), zwei Tage mit schönem Moment sind gezählt');
  await moment(page); let w = await ws(page);
  ok(((await card(page)) || {}).art === 'weiter' && w.tage === 3 && w.stern === undefined, 'schöner Moment am 3. Tag: die Weitersagen-Karte bleibt, keine Bitte dazu');
  await page.tap('#weiterPromo [data-ws="spaeter"]'); await sleep(200);
  await moment(page); ok((await card(page)) === null, 'direkt nach „Später“ auf der Weitersagen-Karte: keine Bitte');
  await vergehen(page, 6); await moment(page); ok((await card(page)) === null, '6 Tage nach der Weitersagen-Karte: noch keine Bitte');
  await vergehen(page, 2); await moment(page); ok(((await card(page)) || {}).art === 'stern', '8 Tage danach: die Bitte erscheint');
  await page.evaluate(() => LZWS.meile(30)); w = await ws(page);
  ok(((await card(page)) || {}).art === 'stern' && w.zweite === undefined, 'Meilenstein, während die Bitte steht: keine Weitersagen-Karte, sie verfällt nicht');
  await page.tap('#weiterPromo [data-ws="spaeter"]'); await sleep(200);
  await vergehen(page, 6); await page.evaluate(() => LZWS.meile(50)); ok((await card(page)) === null && (await ws(page)).zweite === undefined, '6 Tage nach der Bitte: Meilenstein zeigt noch keine Weitersagen-Karte');
  await vergehen(page, 2); await page.evaluate(() => LZWS.meile(75)); w = await ws(page);
  ok(((await card(page)) || {}).art === 'weiter' && w.zweite === 75, '8 Tage nach der Bitte: der nächste Meilenstein holt die Weitersagen-Karte nach');
  await page.tap('#weiterPromo [data-ws="empfehlen"]'); await sleep(300);
  await vergehen(page, 40); await moment(page);
  ok(((await card(page)) || {}).art === 'stern', 'wer weiterempfohlen hat, wird trotzdem noch um eine Bewertung gebeten (zwei verschiedene Bitten)');
  await ctx.close();
}
{
  const { ctx, page } = await open('?twa=1&twan=1');
  await moment(page); await vergehen(page, 1); await moment(page); await vergehen(page, 1); await moment(page);
  ok(((await card(page)) || {}).art === 'stern', 'Ausgang: Bitte steht am 3. Tag');
  await page.evaluate(() => LZWS.meile(7)); let w = await ws(page);
  ok(((await card(page)) || {}).art === 'stern' && w.erste === undefined, 'erster Meilenstein (7 Tage), während die Bitte steht: keine Weitersagen-Karte, sie verfällt nicht');
  await vergehen(page, 8); await page.evaluate(() => LZWS.meile(14)); w = await ws(page);
  ok(((await card(page)) || {}).art === 'weiter' && w.erste === 14, 'beim nächsten Meilenstein (14 Tage) kommt sie');
  await ctx.close();
}
{
  const { ctx, page } = await open('?twa=1&twan=1');
  await moment(page); await vergehen(page, 1); await moment(page); await vergehen(page, 1);
  await zuWeitersagen(page); await page.tap('#wsBewerten'); await sleep(300);
  await moment(page); await page.evaluate(() => LZ.showView('home'));
  ok((await card(page)) === null && (await ws(page)).bewertet === true, 'wer unter ⚙️ schon auf „Bei Google Play bewerten“ getippt hat, bekommt keine Bitte');
  await ctx.close();
}
{
  const { ctx, page } = await open('?twa=1&twan=1');
  await moment(page); await vergehen(page, 1); await moment(page); await vergehen(page, 1); await moment(page);
  ok(((await card(page)) || {}).art === 'stern', 'Ausgang: Bitte steht in der Play-App');
  const web = await ctx.newPage(); web.on('pageerror', (e) => errors.push(e.message)); await lade(web, '');
  ok((await web.evaluate(() => !!(LZ.inTwaNow && LZ.inTwaNow()))) === false && (await ws(web)).sternKarte > 0 && (await card(web)) === null, 'dasselbe Handy in der Web-App (gleicher Speicher, Bitte ist dort gemerkt): sie zeigt sich dort nicht');
  await moment(web); await web.evaluate(() => LZWS.bewerten()); ok((await web.evaluate(() => window.__open)).length === 0 && (await ws(web)).bewertet === undefined, 'und in der Web-App lässt sich nichts davon auslösen');
  await ctx.close();
}

console.log('6c · Echte Wege in der Play-App: beide antworten, Spiel zu Ende, Wochenend-Mission');
const vorTag3 = (page) => page.evaluate(() => { LZ.S.ws = { tage: 2, tag: 'frueher' }; LZ.S.g2help = Object.assign({}, LZ.S.g2help, { raupe: 1 }); LZ.save(); });
{
  const { ctx, page } = await open('?twa=1&twan=1'); await vorTag3(page);
  await page.fill('#riA', 'Mein schönster Moment war der Kaffee mit dir.'); await page.tap('#riSend'); await sleep(300);
  ok((await card(page)) === null && (await ws(page)).tage === 2, 'nur eine Antwort: noch kein schöner Moment');
  await page.tap('#riPass'); await sleep(400); await page.fill('#riB', 'Bei mir war es der Spaziergang.'); await page.tap('#modal [data-ok]'); await sleep(600);
  const c = await card(page);
  ok(!!c && c.art === 'stern' && (await ws(page)).tage === 3, 'beide haben geantwortet (Handy weitergeben): die Bitte erscheint');
  await page.locator('#weiterPromo').scrollIntoViewIfNeeded(); await sleep(900); await shot(page, '6c-nach-beiden-antworten-play-app');
  await ctx.close();
}
{
  const { ctx, page } = await open('?twa=1&twan=1'); await vorTag3(page);
  await page.evaluate(() => LZ.showView('play')); await sleep(300);
  await page.evaluate(() => document.querySelector('[data-g2="raupe"]').click()); await sleep(400);
  await page.evaluate(() => { const m = document.querySelector('#g2Mode [data-m="pass"]'); if (m) m.click(); document.querySelector('#sheet [data-go]').click(); }); await sleep(500);
  await page.fill('#rpWord', 'OMA'); await page.evaluate(() => document.querySelector('#g2Screen .g2-body [data-ok]').click()); await sleep(400);
  await page.evaluate(() => document.querySelectorAll('#g2Screen .g2-hand button').forEach((b) => b.click())); await sleep(300);
  for (const k of ['O', 'M']) { await page.evaluate((k) => document.querySelector('#g2Screen [data-k="' + k + '"]').click(), k); await sleep(150); }
  ok((await ws(page)).tage === 2, 'Spiel läuft noch: kein schöner Moment');
  await page.evaluate(() => document.querySelector('#g2Screen [data-k="A"]').click()); await sleep(1100);
  ok(await page.evaluate(() => !!document.querySelector('#g2Screen .g2-end')), 'Raupe rät an einem Handy ist zu Ende (Siegerfenster)');
  ok(await page.evaluate(() => !!document.querySelector('#g2Screen .g2-end [data-close]') && !!document.querySelector('#g2Screen .g2-end [data-again]')), 'Siegerfenster hat wie bisher „Fertig“ und „Revanche“');
  await page.evaluate(() => document.querySelector('#g2Screen .g2-end [data-again]').click()); await sleep(500);
  ok(await page.evaluate(() => !document.getElementById('g2Screen') && document.getElementById('modal').classList.contains('open') && !!document.querySelector('#sheet #g2Mode')), '„Revanche“ öffnet wie bisher den Start eines neuen Spiels');
  await page.evaluate(() => { LZ.closeSheet(); LZ.showView('home'); }); await sleep(300);
  ok(((await card(page)) || {}).art === 'stern' && (await ws(page)).tage === 3, 'Spiel zu zweit zu Ende: die Bitte steht danach auf „Heute“');
  await ctx.close();
}
{
  const { ctx, page } = await open('?twa=1&twan=1', { zeit: '2026-12-26T10:00:00' }); await vorTag3(page); /* ein Samstag */
  ok(await page.evaluate(() => !!document.querySelector('#missionCard [data-md]')), 'Samstag: Wochenend-Mission mit „Erledigt ✓“ steht auf „Heute“');
  await page.evaluate(() => document.querySelector('#missionCard [data-md]').click()); await sleep(400);
  const c = await card(page);
  ok(!!c && c.art === 'stern' && c.nach === 'missionCard', 'Mission geschafft: die Bitte erscheint direkt darunter');
  await page.locator('#weiterPromo').scrollIntoViewIfNeeded(); await sleep(900); await shot(page, '6c-nach-mission-play-app');
  await ctx.close();
}
} /* Ende Abschnitt 6 */

console.log('5 · Suche „Frag Papillon“ und Vorschau-Angaben');
{
  const { ctx, page } = await open();
  const og = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('meta[property^="og:"]')].map((m) => [m.getAttribute('property'), m.content])));
  ok(og['og:title'] && og['og:description'] && og['og:image'] === 'https://schmetterlingsfutter.de/og-image.jpg' && og['og:url'] === 'https://app.schmetterlingsfutter.de/', 'Titel, Beschreibung, Bild und Adresse für die Link-Vorschau gesetzt');
  ok(await page.evaluate(() => !!(window.LZQ)), 'Suche geladen');
  ok(await page.evaluate(async () => (await (await fetch('js/frag.js')).text()).includes("spot('settings', 'weiterCard')")), 'Suche führt zu „Weitersagen“');
  await ctx.close();
}

ok(errors.length === 0, 'keine JS-Fehler' + (errors.length ? ': ' + errors.join(' | ') : ''));
await browser.close(); srv.close();
console.log(fail ? '\n' + fail + ' Prüfung(en) fehlgeschlagen' : '\nAlles grün');
process.exit(fail ? 1 : 0);
