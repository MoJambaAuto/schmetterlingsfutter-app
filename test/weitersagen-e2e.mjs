// Weitersagen (3.77.0, 3.77.1) · Aufruf: node test/weitersagen-e2e.mjs (APP_ROOT=<alter Stand> zeigt, dass es die Knöpfe vorher nicht gab).
// Prüft im Handy-Format (390 px): Knöpfe in den Einstellungen, „Bei Google Play bewerten“ nur in der Play-App –
// seit 3.77.1 auch NICHT mehr in der Web-App auf einem Handy, das früher einmal die Play-App hatte (Merker sf.twa bleibt dort) –,
// Karte auf „Heute“ nach 7 Tagen Flugserie über den echten Weg (antworten, Handy weitergeben), „Später“, zweite Karte ab 30 Tagen,
// nie wieder nach einer Aktion, Verschwinden nach 7 Tagen. Teilen-Menü und Fenster-Öffnen sind nachgebaut: nichts geht nach außen.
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
const card = (p) => p.evaluate(() => { const c = document.getElementById('weiterPromo'); if (!c) return null; const r = c.getBoundingClientRect(); return { knoepfe: [...c.querySelectorAll('button')].map((b) => b.dataset.ws), nach: (c.previousElementSibling || {}).id, links: Math.round(r.left), rechts: Math.round(r.right), breit: document.documentElement.scrollWidth }; });
const ws = (p) => p.evaluate(() => JSON.parse(JSON.stringify(LZ.S.ws || {})));
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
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

console.log('4 · Karte in der Play-App, „Später“ zweimal, Ablauf nach 7 Tagen');
{
  const { ctx, page } = await open('?twa=1&twan=1');
  await page.evaluate(() => LZWS.meile(3)); ok((await card(page)) === null, 'bei 3 Tagen keine Karte');
  await page.evaluate(() => LZWS.meile(21)); const c1 = await card(page);
  ok(c1 && c1.knoepfe.join() === 'empfehlen,bewerten,spaeter', 'in der Play-App mit „Bei Google Play bewerten“: ' + (c1 && c1.knoepfe.join()));
  ok(c1 && c1.rechts <= 390 && c1.breit <= 390, 'passt in 390 px');
  await page.locator('#weiterPromo').scrollIntoViewIfNeeded(); await sleep(400); await shot(page, '4-karte-heute-play-app');
  await page.evaluate(() => { LZ.S.ws.karte = Date.now() - 8 * 864e5; LZWS.render(); });
  ok((await card(page)) === null, 'nach 7 Tagen verschwindet die Karte von selbst');
  await page.evaluate(() => LZWS.meile(30)); ok(!!(await card(page)), 'zweite Karte ab 30 Tagen');
  await page.tap('#weiterPromo [data-ws="spaeter"]'); await sleep(200);
  await page.evaluate(() => { LZWS.meile(50); LZWS.meile(365); }); ok((await card(page)) === null, 'nach zweimal „Später“ kommt keine dritte Karte');
  await page.evaluate(() => { delete LZ.S.ws; LZWS.meile(7); }); await page.tap('#weiterPromo [data-ws="bewerten"]'); await sleep(300);
  const op = await page.evaluate(() => window.__open);
  ok(op.length === 1 && op[0] === PLAY, 'Bewerten-Knopf der Karte öffnet die Store-Seite');
  ok((await card(page)) === null && (await ws(page)).fertig === true, 'danach ist die Karte für immer weg');
  await ctx.close();
}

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
