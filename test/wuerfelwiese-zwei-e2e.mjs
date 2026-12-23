/* Würfelwiese als eigene Seite: zwei Browser-Handys über den lokalen Relay (Start wie in test/spielraum-e2e.mjs beschrieben).
   Aufruf: node test/wuerfelwiese-zwei-e2e.mjs [Ordner für Bilder] */
import { createRequire } from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.argv[2];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'; if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(fs.readFileSync(p)); });
await new Promise((res) => srv.listen(0, res));
const URL0 = 'http://localhost:' + srv.address().port + '/wuerfelwiese/';
let bad = 0; const ok = (n, c) => { console.log((c ? '✓ ' : '✗ ') + n); if (!c) bad++; };
const b = await chromium.launch(), errs = [];
async function phone(n) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, bypassCSP: true }); // CSP erlaubt nur den echten Dienst
  const p = await ctx.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => errs.push(n + ': ' + e.message));
  await p.addInitScript(() => { window.WW_RELAY = 'http://localhost:8787'; window.__t = null; Object.defineProperty(navigator, 'share', { configurable: true, value: async (x) => { window.__t = x; } }); });
  return p;
}
const shot = async (p, n) => { if (OUT) await p.screenshot({ path: path.join(OUT, n + '.png') }); };
const game = (p) => p.evaluate(() => { const g = Object.values(LZG2.games()).filter((x) => x.mode === 'relay').sort((a, b) => b.updated - a.updated)[0]; return g && { id: g.id, n: g.n, turn: g.turn, me: g.me, rolls: g.st.rolls, dice: g.st.dice.join(''), held: g.st.held.map(Number).join(''), card: JSON.stringify(g.st.card), winner: g.winner, prize: g.prize, ab: !!g.ab }; });
async function until(f, ms = 12000) { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise((r) => setTimeout(r, 60)); } return false; }
const help = async (p) => { const h = p.locator('.g2-help button'); if (await h.count()) await h.click(); };

const A = await phone('A'), B = await phone('B');
await A.goto(URL0); await A.fill('#wwA', 'Mia'); const prize = await A.locator('#wwPrize [data-p]').nth(1).textContent(); await A.locator('#wwPrize [data-p]').nth(1).click();
await A.click('#wwZwei'); await A.click('[data-link]'); const inv = await A.evaluate(() => window.__t); await shot(A, 'zwei-einladung');
ok('Einladung nennt Name und Einsatz, Code hinter #', inv.text.includes('Mia') && inv.text.includes(prize) && /\/wuerfelwiese\/#c=[A-Z2-9]{26}$/.test(inv.url));
await B.goto(URL0 + '#' + inv.url.split('#')[1]); ok('Link zeigt die Einladung', await B.isVisible('[data-mit]')); await shot(B, 'zwei-eingeladen');
await B.fill('#wwN', 'Ben'); await B.click('[data-mit]');
await A.waitForSelector('#g2Screen'); await B.waitForSelector('#g2Screen'); ok('Spiel öffnet sich auf beiden Handys von selbst', true); await help(A); await help(B);
const g1 = await game(A), g2 = await game(B); ok('Gleiches Spiel, verschiedene Rollen, gleicher Einsatz', g1.id === g2.id && g1.me === 'a' && g2.me === 'b' && g2.prize === prize);
ok('Namen angekommen', (await until(async () => (await A.textContent('.g2-pls')).includes('Ben'))) && (await B.textContent('.g2-pls')).includes('Mia'));
ok('Echtzeit steht auf beiden', await until(async () => (await A.evaluate(() => LZEZ.partnerOnline())) && (await B.evaluate(() => LZEZ.partnerOnline()))));
await B.evaluate(() => { window.__roll = new Set(); const f = () => { const c = document.querySelector('#g2Screen .d3-c'); if (c) window.__roll.add(getComputedStyle(c).transform); requestAnimationFrame(f); }; f(); });
await A.click('[data-roll]'); const t0 = Date.now(); await until(() => B.evaluate(() => window.__roll.size > 0), 3000); const nach = Date.now() - t0; const rolling = await until(() => B.evaluate(() => window.__roll.size > 5), 3000);
ok('Würfel rollen beim anderen (sichtbar nach ' + nach + ' ms)', rolling); ok('Gleiche Augen', await until(async () => (await game(A)).dice === (await game(B)).dice));
await A.locator('.d3[data-d]').nth(2).click(); ok('Behaltener Würfel sofort beim anderen', await until(async () => (await game(B)).held === '00100', 3000)); await B.waitForTimeout(1200); await shot(B, 'zwei-zuschauen');
ok('Zuschauer kann nicht würfeln', !(await B.locator('[data-roll]').count()));
async function zug(p) { await p.waitForSelector('[data-roll]:not([disabled])'); if (!(await p.locator('[data-c]').count())) await p.click('[data-roll]'); const x = p.locator('.opt.best'); await ((await x.count()) ? x : p.locator('[data-c]')).first().click(); }
await zug(A); await zug(B); ok('Zug hin und zurück', await until(async () => (await game(A)).turn === 'a' && (await game(A)).card === (await game(B)).card));
await A.context().setOffline(true); await A.click('[data-roll]'); await A.locator('[data-c]').first().click(); await A.waitForTimeout(1500); await A.context().setOffline(false);
ok('Zug im Funkloch wird nachgesendet', await until(async () => (await game(B)).turn === 'b', 20000));
await B.reload(); await B.click('[data-spiel]'); ok('Nach Neuladen geht es weiter', await until(async () => (await game(B)).turn === 'b' && !!(await B.locator('[data-roll]').count())));
for (let i = 0; i < 26 && (await game(A)).turn !== 'done'; i++) { const w = (await game(A)).turn === 'a' ? A : B; const n = (await game(w)).n; await zug(w); await until(async () => (await game(A)).n > n && (await game(B)).n > n); }
await A.waitForSelector('.g2-end-card'); await B.waitForSelector('.g2-end-card'); const e1 = await game(A), e2 = await game(B); ok('Ganzes Spiel, gleicher Sieger auf beiden', e1.card === e2.card && e1.winner === e2.winner);
await A.click('[data-teilen]'); await B.click('[data-teilen]'); ok('Beide teilen dasselbe Ergebnis', (await A.evaluate(() => window.__t.text)) === (await B.evaluate(() => window.__t.text))); await A.waitForTimeout(3500); await shot(A, 'zwei-ende');
await A.click('[data-again]'); await A.waitForSelector('[data-roll]'); const r1 = await game(A); ok('Revanche kommt beim anderen an', r1.id !== e1.id && r1.prize === prize && await until(async () => (await game(B)).id === r1.id));
await B.click('.g2-end [data-close]').catch(() => {}); await B.click('[data-spiel]'); ok('Der andere spielt die Revanche mit', await until(async () => !!(await B.locator('.g2-live, .g2-wait').count())));
await B.click('#g2Screen [data-x]'); await B.click('[data-weg]'); ok('Trennen: B wieder auf dem Startbild', await until(() => B.isVisible('#wwForm') && B.isVisible('#wwZwei')));
await A.click('#g2Screen [data-x]').catch(() => {}); ok('Trennen kommt bei A an', await until(async () => (await A.isVisible('#wwZwei')) && !(await A.evaluate(() => LZP.paired())), 20000));
const C = await phone('C'); await C.goto(URL0 + '#' + inv.url.split('#')[1]); await C.click('[data-mit]'); ok('Alte Einladung gilt nicht mehr', await until(async () => (await C.textContent('#toast')).includes('gilt nicht mehr')));
ok('Keine JS-Fehler ' + errs.join(' | '), !errs.length);
await b.close(); srv.close(); console.log(bad ? bad + ' Fehler' : 'alles grün'); process.exit(bad ? 1 : 0);
