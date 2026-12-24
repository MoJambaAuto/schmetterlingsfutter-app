// Königsflug-Start auf zwei Handys (3.71.1). APP_ROOT=<Ordner>; Relay lokal auf 8787 nötig.
import { createRequire } from 'node:module'; import http from 'node:http'; import { readFile } from 'node:fs/promises'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.env.APP_ROOT || path.resolve(import.meta.dirname, '..'), PORT = 8000, URL0 = 'http://localhost:' + PORT + '/index.html';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer(async (q, r) => { try { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html'; const d = await readFile(path.join(ROOT, f)); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); } catch (e) { r.writeHead(404); r.end(); } }).listen(PORT);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const errors = []; const browser = await chromium.launch();
async function phone(name) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', isMobile: true });
  const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  await page.goto(URL0); await page.waitForFunction(() => window.LZP && window.LZG2, null, { timeout: 15000 });
  await page.evaluate(() => { const o = document.getElementById('onboarding'); if (o) o.classList.add('hidden'); });
  return { name, ctx, page };
}
const ev = (p, fn, arg) => p.page.evaluate(fn, arg);
const A = await phone('A'), B = await phone('B');
const code = await ev(A, async () => { await LZP.createPair(); return LZP.pairLink().split('pair=')[1]; });
await ev(B, async (c) => LZP.doJoin(decodeURIComponent(c)), code); await sleep(800);
await ev(A, () => LZP.pull(true)); await ev(B, () => LZP.pull(true)); await sleep(500);
const st = async (P) => ev(P, () => { LZG2.newGame('koenig'); const pp = document.getElementById('pairParty'); if (pp) pp.remove(); document.querySelector('#g2Mode [data-m="relay"]').click(); const go = document.querySelector('#modal [data-go]'); return { dis: go.disabled, hint: document.getElementById('g2ModeHint').textContent }; });
const s1 = await st(A); console.log('  A direkt nach Koppeln:', JSON.stringify(s1));
ok(!s1.dis, 'Start-Button bei A frei (direkt nach Koppeln)');
await ev(A, () => LZ.closeSheet && LZ.closeSheet());
// Wirklichkeit: Partner-Wissen über Spielarten fehlt (z. B. Kopplung vor 3.69.0 gemacht)
await ev(A, () => { delete LZP.P().partner.g2k; LZ.save(); });
await sleep(300);
const s2 = await st(A); console.log('  A ohne bekannte Spielarten:', JSON.stringify(s2));
// Antwort abwarten: B holt ab (beantwortet Frage), A holt Antwort. 24.12.2026: bis zu 10-mal, denn ein Abruf tut nichts, solange schon
// einer läuft (pulling in js/partner.js), und die Frage kann beim ersten Abruf noch unterwegs sein. Die App selbst holt auch laufend ab.
const lage = () => ev(A, () => { const go = document.querySelector('#modal [data-go]'); return go ? { dis: go.disabled, hint: document.getElementById('g2ModeHint').textContent } : null; });
let s3 = null; for (let i = 0; i < 10 && !(s3 && !s3.dis); i++) { await ev(B, () => LZP.pull(true)); await sleep(500); await ev(A, () => LZP.pull(true)); await sleep(500); s3 = await lage(); }
console.log('  A nach Antwort des Partners (Fenster offen):', JSON.stringify(s3));
ok(s3 && !s3.dis, 'Start-Button wird frei, sobald der Partner antwortet (ohne Fenster neu zu öffnen)');
// Regression: wirklich alter Schatz (kennt Königsflug nicht) bleibt gesperrt, mit klarer Meldung
await ev(A, () => LZ.closeSheet && LZ.closeSheet());
await ev(A, () => { LZP.P().partner.g2k = ['raupe']; LZ.save(); });
const s4 = await st(A); ok(s4.dis && /kennt dieses Spiel noch nicht/.test(s4.hint), 'Alter Schatz (ohne Königsflug): Button bleibt grau mit Hinweis');
ok(errors.length === 0, 'keine JS-Fehler' + (errors.length ? ': ' + errors[0] : ''));
await browser.close(); srv.close(); console.log(fail ? fail + ' FEHLER' : 'Alles bestanden'); process.exit(fail ? 1 : 0);
