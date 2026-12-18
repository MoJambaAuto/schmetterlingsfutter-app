// Zurück-Taste (3.75.2) · Aufruf: node test/zurueck-e2e.mjs (APP_ROOT=<alter Stand> zeigt den alten Fehler).
// Zurück-Taste (3.75.2): Verlauf nach Chromes Regeln nachgebaut (navigation_controller_impl.cc):
// pushState ohne (Aktivierung seit letztem Browser-Zurück) → alle Einträge überspringbar; Antippen hebt das auf;
// Browser-Zurück überspringt überspringbare Einträge, findet es keinen → App zu.
import { createRequire } from 'node:module'; import http from 'node:http'; import { readFile } from 'node:fs/promises'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.env.APP_ROOT || path.resolve(import.meta.dirname, '..'), PORT = +(process.env.PORT || 8020);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer(async (q, r) => { try { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html'; const d = await readFile(path.join(ROOT, f)); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); } catch (e) { r.writeHead(404); r.end(); } }).listen(PORT);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MODEL = () => {
  const E = [{ state: null, skip: false }]; let idx = 0, sticky = false, honor = true;
  const H = window.__H = { closed: false, log: [], E: () => E.map((e, i) => (i === idx ? '*' : '') + (e.state && e.state.i != null ? e.state.i : '-') + (e.skip ? 's' : '')).join(' ') };
  const act = () => { sticky = true; honor = true; E.forEach((e) => { e.skip = false; }); };
  window.addEventListener('pointerdown', (e) => { if (e.isTrusted && e.pointerType === 'mouse') act(); }, true);
  window.addEventListener('pointerup', (e) => { if (e.isTrusted && e.pointerType !== 'mouse') act(); }, true);
  window.addEventListener('touchend', (e) => { if (e.isTrusted) act(); }, true);
  window.addEventListener('keydown', (e) => { if (e.isTrusted && e.key !== 'Escape') act(); }, true);
  const fire = () => setTimeout(() => window.dispatchEvent(new PopStateEvent('popstate', { state: E[idx].state })), 0);
  History.prototype.pushState = function (s) { if (!(sticky && honor)) { E.forEach((e) => { e.skip = true; }); H.log.push('MARK'); } E.length = idx + 1; E.push({ state: s, skip: false }); idx++; };
  History.prototype.replaceState = function (s) { E[idx].state = s; };
  Object.defineProperty(History.prototype, 'state', { get() { return E[idx].state; }, configurable: true });
  Object.defineProperty(History.prototype, 'length', { get() { return E.length; }, configurable: true });
  History.prototype.go = function (n) { const t = idx + (n || 0); if (t < 0 || t >= E.length || !n) return; idx = t; fire(); };
  History.prototype.back = function () { this.go(-1); };
  /* Android-Zurück geht zuerst an einen offenen CloseWatcher (3.75.3) */
  const CW = window.CloseWatcher; const watchers = [];
  if (CW) { window.CloseWatcher = function (o) { const w = new CW(o); const rec = { w, on: true }; watchers.push(rec); const d = w.destroy.bind(w), c = w.close.bind(w); w.destroy = () => { rec.on = false; d(); }; w.close = () => { rec.on = false; c(); }; return w; }; }
  H.watchers = () => watchers.filter((r) => r.on).length;
  H.browserBack = () => { if (H.closed) return 'zu'; const ow = watchers.filter((r) => r.on).pop(); if (ow) { ow.w.close(); return 'watcher'; } let t = idx - 1; while (t >= 0 && E[t].skip) t--; if (t < 0) { H.closed = true; return 'zu'; } idx = t; honor = false; fire(); return 'ok'; };
};
let fail = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fail++; };
const browser = await chromium.launch(); const errors = [];
async function open() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', isMobile: true, hasTouch: true });
  await ctx.addInitScript(MODEL);
  const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://localhost:' + PORT + '/index.html'); await page.waitForFunction(() => window.LZ && window.LZG, null, { timeout: 15000 });
  await page.evaluate(() => { const o = document.getElementById('onboarding'); if (o) o.classList.add('hidden'); window.__T = []; });
  await sleep(1500); await page.evaluate(() => { if (LZ.closeSheet) LZ.closeSheet(); const t = LZ.toast; LZ.toast = (m) => { window.__T.push(m); return t(m); }; }); await sleep(400);
  const m = await page.evaluate(() => document.getElementById('modal').classList.contains('open')); if (m) console.log('  (Fenster noch offen)');
  return { ctx, page };
}
const st = (p) => p.evaluate(() => ({ closed: __H.closed, home: document.getElementById('view-home').classList.contains('active'), view: document.documentElement.getAttribute('data-view'), sub: (document.querySelector('#view-play > .sub.active') || {}).id, toasts: __T.filter((x) => /Beenden/.test(x)).length, E: __H.E(), marks: __H.log.filter((x) => x === 'MARK').length }));
const back = async (p) => { const r = await p.evaluate(() => __H.browserBack()); await sleep(250); return r; };
const tapPlay = async (p) => { await p.tap('.nav button[data-view="play"]'); await sleep(300); };
const tapTile = async (p, name) => { const t = p.locator('#view-play button.deck:visible', { hasText: name }).first(); await t.scrollIntoViewIfNeeded(); await t.tap(); await sleep(500); };
const closeExtra = async (p) => {};
const CARDS = ['Gleichklang', 'Bühne', 'Musik', 'Gänseblümchen-Orakel', 'Papillon in der Heide', 'Klartext'];
for (const card of CARDS) {
  console.log('Spielen → ' + card + ' → Zurück, Zurück, Zurück, Zurück');
  const { ctx, page } = await open();
  await tapPlay(page); await tapTile(page, card);
  const s0 = await st(page);
  await back(page); const s1 = await st(page);
  await back(page); const s2 = await st(page);
  await back(page); const s3 = await st(page);
  ok(!s1.closed && !s1.home, '1. Zurück: Karte zu, noch in Spielen (' + s1.view + '/' + s1.sub + ')');
  ok(!s2.closed && (s2.home || s2.sub === 'sub-spiele'), '2. Zurück: App offen' + (s2.closed ? ' – NEIN, App zu' : '') + ' (' + (s2.home ? 'Heute' : s2.view + '/' + s2.sub) + ') ' + s2.E);
  const fin = s2.home ? s3 : (await back(page), await st(page));
  ok(!fin.closed && fin.home && fin.toasts === 1, 'auf Heute: genau ein Beenden-Hinweis, App noch offen ' + fin.E);
  await back(page); const s4 = await st(page);
  ok(s4.closed, 'nächster Druck schließt die App');
  ok(s4.marks === 0, 'kein Verlaufseintrag ohne Antippen (MARK=' + s4.marks + ')');
  await ctx.close();
}
console.log('Heute nach etwas Nutzung: Hinweis nur einmal');
{ const { ctx, page } = await open();
  for (let k = 0; k < 3; k++) { await tapPlay(page); await tapTile(page, 'Musik'); await back(page); await back(page); await page.tap('.nav button[data-view="home"]'); await sleep(200); }
  await page.tap('.nav button[data-view="send"]'); await sleep(200); await page.tap('.nav button[data-view="home"]'); await sleep(200);
  const a = await st(page); await back(page); const b = await st(page); await back(page); const c = await st(page);
  ok(b.home && b.toasts === 1 && !b.closed, '1. Zurück auf Heute: Hinweis ' + b.E);
  ok(c.closed && c.toasts === 1, '2. Zurück schließt, kein zweiter Hinweis');
  await ctx.close(); }
console.log('Hinweis verstrichen (3 s): wieder Hinweis statt sofort zu');
{ const { ctx, page } = await open();
  await tapPlay(page); await page.tap('.nav button[data-view="home"]'); await sleep(200);
  await back(page); await sleep(3000); const a = await st(page); await back(page); const b = await st(page); await back(page); const c = await st(page);
  ok(!a.closed && !b.closed && b.toasts === 2, 'nach Ablauf: zweiter Hinweis statt Schließen ' + b.E);
  ok(c.closed, 'danach schließt der nächste Druck');
  await ctx.close(); }
console.log('3.75.3: Zurück direkt nach dem Öffnen, ohne Antippen');
{ const { ctx, page } = await open();
  const w0 = await page.evaluate(() => __H.watchers());
  await back(page); const a = await st(page); await back(page); const b = await st(page);
  ok(w0 === 1, 'beim Start wartet genau ein CloseWatcher');
  ok(!a.closed && a.toasts === 1, '1. Zurück: Hinweis, App bleibt offen');
  ok(b.closed && b.toasts === 1, '2. Zurück schließt, kein zweiter Hinweis');
  await ctx.close(); }
{ const { ctx, page } = await open();
  await back(page); await sleep(3000); await back(page); const a = await st(page);
  ok(!a.closed && a.toasts === 2, 'Hinweis verstrichen (3 s): wieder Hinweis statt sofort zu');
  await ctx.close(); }
{ const { ctx, page } = await open();
  await tapPlay(page); const w = await page.evaluate(() => __H.watchers());
  ok(w === 0, 'nach dem ersten Antippen übernimmt der Verlauf (CloseWatcher weg)');
  await back(page); const a = await st(page); await back(page); const b = await st(page); await back(page); const c = await st(page);
  ok(a.home && !a.closed && a.toasts === 0 && b.toasts === 1 && !b.closed && c.closed, 'Spielen → Zurück Heute → Hinweis → zu');
  await ctx.close(); }
{ const { ctx, page } = await open();
  await page.evaluate(() => LZ.openSheet('<h3>Test</h3><button data-close>x</button>'));
  await back(page); const a = await page.evaluate(() => document.getElementById('modal').classList.contains('open')); const s1 = await st(page);
  await back(page); const s2 = await st(page);
  ok(!a && !s1.closed && s1.toasts === 0, 'beim Start offenes Fenster: 1. Zurück schließt nur das Fenster');
  ok(!s2.closed && s2.toasts === 1, 'danach Hinweis statt sofort zu');
  await ctx.close(); }
console.log('Geschenk suchen');
{ const { ctx, page } = await open();
  await page.tap('.nav button[data-view="us"]'); await sleep(300); const t = page.locator('.tile[data-go="gift"]:visible'); await t.scrollIntoViewIfNeeded(); await t.tap(); await sleep(500);
  const f = await page.evaluate(() => ({ open: document.getElementById('modal').classList.contains('open'), focus: document.activeElement && document.activeElement.tagName }));
  ok(f.open && f.focus !== 'INPUT', 'Fenster offen, Eingabefeld ohne Fokus (keine Tastatur) – Fokus: ' + f.focus);
  await back(page); const s = await st(page); const m = await page.evaluate(() => document.getElementById('modal').classList.contains('open'));
  ok(!m && !s.closed, '1× Zurück schließt das Fenster, App offen');
  await ctx.close(); }
ok(errors.length === 0, 'keine JS-Fehler' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close(); srv.close(); console.log(fail ? fail + ' FEHLER' : 'Alles bestanden'); process.exit(fail ? 1 : 0);
