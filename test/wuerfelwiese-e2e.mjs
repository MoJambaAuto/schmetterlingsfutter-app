/* Würfelwiese als eigene Seite: ganzes Spiel im Browser durchspielen.
   Aufruf: node test/wuerfelwiese-e2e.mjs [Ordner für Bilder] */
import { createRequire } from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.argv[2];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'; if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(fs.readFileSync(p)); });
await new Promise((res) => srv.listen(0, res));
const URL0 = 'http://localhost:' + srv.address().port + '/wuerfelwiese/';
let bad = 0; const ok = (n, c) => { console.log((c ? '✓ ' : '✗ ') + n); if (!c) bad++; };
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
const shot = async (n, full) => { if (OUT) { await p.waitForTimeout(1300); await p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: !!full }); } };
const wide = () => p.evaluate(() => { const e = document.querySelector('#g2Screen') || document.documentElement; return e.scrollWidth <= e.clientWidth; });
const small = () => p.evaluate(() => { const out = new Set(); const w = document.createTreeWalker(document.querySelector('#g2Screen') || document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const e = w.currentNode.parentElement; if (w.currentNode.nodeValue.trim() && e.getClientRects().length && !e.closest('svg') && parseFloat(getComputedStyle(e).fontSize) < 16) out.add(e.className || e.tagName); } return [...out]; });

{ const q = await ctx.newPage(), art = () => q.evaluate(() => ['#wwApp', '.ww-foot a'].map((s) => getComputedStyle(document.querySelector(s)).pointerEvents).join());
  await q.route('**/js/wuerfelwiese-start.js', (r) => r.abort()); await q.goto(URL0); const vor = await art();
  await q.unroute('**/js/wuerfelwiese-start.js'); await q.reload(); ok('Links nach draußen erst antippbar, wenn alles geladen ist', vor === 'none,none' && (await art()) === 'auto,auto'); await q.close(); }
await p.goto(URL0); await p.evaluate(() => localStorage.setItem('luzifer_fremd', 'x'));
await shot('start', true); ok('Startseite ohne seitliches Scrollen', await wide()); ok('Startseite: keine Schrift unter 16 px ' + (await small()), !(await small()).length);
await p.fill('#wwA', '<b>Mia</b>'); await p.fill('#wwB', 'Ben');
const prize = await p.locator('#wwPrize [data-p]').nth(1).textContent(); await p.locator('#wwPrize [data-p]').nth(1).click();
await p.click('#wwStart'); ok('Anleitung erscheint beim ersten Spiel', await p.isVisible('.g2-help')); await p.click('.g2-help button');
ok('Name wird als Text angezeigt, nicht als Code', (await p.locator('.g2-pn').first().textContent()) === '<b>Mia</b>');
ok('Einsatz steht im Spiel', (await p.textContent('.g2-prizebar')).includes(prize));
await p.click('[data-roll]'); await p.locator('.d3[data-d]').nth(1).click(); const held = await p.locator('.d3[data-d]').nth(1).getAttribute('aria-label');
await shot('spiel'); ok('Spielfeld ohne seitliches Scrollen', await wide()); ok('Spielfeld: keine Schrift unter 16 px ' + (await small()), !(await small()).length);
await p.click('[data-roll]'); ok('Behaltener Würfel bleibt', (await p.locator('.d3[data-d]').nth(1).getAttribute('aria-label')) === held);
await p.goBack(); ok('Zurück-Taste schließt nur das Spiel', !(await p.isVisible('#g2Screen')) && p.url() === URL0);
await p.reload(); ok('Nach Neuladen: Weiterspielen da', await p.isVisible('#wwResume')); await p.click('#wwResume');
ok('Spielstand erhalten', (await p.locator('.d3[data-d]').nth(1).getAttribute('aria-label')) === held);
for (let i = 0; i < 26; i++) { if (!(await p.locator('[data-c]').count())) await p.click('[data-roll]'); const best = p.locator('.opt.best'); await ((await best.count()) ? best : p.locator('[data-c]')).first().click(); const h = p.locator('.g2-hand button'); if (i < 25) await h.click(); }
await p.waitForSelector('.g2-end-card'); const sum = await p.evaluate(() => { const g = Object.values(LZG2.games())[0], t = (c) => { let u = 0, l = 0; for (const [k, v] of Object.entries(c)) /^[1-6]$/.test(k) ? (u += v) : (l += v); return u + (u >= 63 ? 35 : 0) + l; }; const a = t(g.st.card.a), c = t(g.st.card.b); return g.winner === (a === c ? 'draw' : a > c ? 'a' : 'b'); });
ok('Sieger stimmt mit nachgerechneter Summe', sum); ok('Hinweis auf Haupt-App einmal am Spielende', (await p.locator('.g2-end-card .ww-app').count()) === 1); ok('Kein Gutschein-Knopf', !(await p.isVisible('[data-coupon]')));
await p.evaluate(() => { window.__t = null; Object.defineProperty(navigator, 'share', { configurable: true, value: async (x) => { window.__t = x; } }); });
await p.click('[data-teilen]'); const t = await p.evaluate(() => window.__t); const pts = (await p.locator('.wf-sum.big span').allTextContents()).slice(1).map(Number).sort((x, y) => y - x);
ok('Geteiltes Ergebnis: Punkte, Einsatz, Link', t.text.includes(pts.join(' zu ')) && (pts[0] === pts[1] || t.text.includes('schuldet: ' + prize)) && t.url.endsWith('/wuerfelwiese/'));
await shot('ende');
await p.click('[data-again]'); await p.waitForTimeout(300); ok('Revanche startet sofort mit gleichem Einsatz', (await p.textContent('.g2-prizebar')).includes(prize) && (await p.textContent('.wf-sum.big')).replace(/\D/g, '') === '00');
await p.click('[data-menu]'); await p.click('[data-m="new"]'); await p.click('[data-yes]'); ok('Neu starten über das Menü', await p.isVisible('[data-roll]'));
await p.click('[data-menu]'); await p.click('[data-m="end"]'); await p.click('[data-yes]'); await p.waitForTimeout(300); ok('Beenden führt zur Startseite', !(await p.isVisible('#g2Screen')) && !(await p.isVisible('#wwResume')));
ok('Fremder Speicher unberührt', (await p.evaluate(() => Object.keys(localStorage).sort().join())) === 'luzifer_fremd,wuerfelwiese.v1');
await p.setViewportSize({ width: 320, height: 640 }); ok('320 px ohne seitliches Scrollen', await wide());
ok('Keine JS-Fehler ' + errs.join(' | '), !errs.length);
await b.close(); srv.close(); console.log(bad ? bad + ' Fehler' : 'alles grün'); process.exit(bad ? 1 : 0);
