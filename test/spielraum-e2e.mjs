// Ende-zu-Ende-Test (3.66.0): zwei Browser-Handys spielen die Würfelwiese über den lokalen Relay.
// Vorher: cd relay && npx wrangler d1 migrations apply schmetterlingsfutter --local && npx wrangler dev --port 8787 --ip 127.0.0.1 --var DEV:1
// Start:  node test/spielraum-e2e.mjs   (APP_ROOT=<Ordner> testet eine andere Fassung, z. B. die alte zum Vergleich)
//      (braucht: playwright global, Node 22)
import { createRequire } from 'node:module'; import http from 'node:http'; import { readFile } from 'node:fs/promises'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.env.APP_ROOT || path.resolve(import.meta.dirname, '..'), PORT = 8000, URL0 = 'http://localhost:' + PORT + '/index.html';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer(async (q, r) => { try { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html'; const d = await readFile(path.join(ROOT, f)); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d); } catch (e) { r.writeHead(404); r.end(); } }).listen(PORT);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))]; };
const errors = [];
const browser = await chromium.launch();

async function phone(name, opts = {}) {
  const ctx = opts.ctx || await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', isMobile: true });
  const page = await ctx.newPage();
  if (opts.noWs) await page.addInitScript(() => { delete window.WebSocket; });
  page.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  await page.goto(URL0); await page.waitForFunction(() => window.LZP && window.LZG2 && window.LZE, null, { timeout: 15000 });
  await page.evaluate(() => { const o = document.getElementById('onboarding'); if (o) o.classList.add('hidden'); });
  return { name, ctx, page };
}
const ev = (p, fn, arg) => p.page.evaluate(fn, arg);
/* 3.75.0 (Fachprüfung B9, Zweitprüfung 17.12.2026): Nach dem Koppeln fragen beide Apps „Ist das dein Schatz?“ – erst nach „Ja“ sendet
   eine App Spielzüge und Botschaften. Die Frage kommt nur nach der Einführung; die ist hier ausgeblendet und gilt als erledigt. */
async function bestaetigen(A, B) {
  for (let i = 0; i < 80; i++) {
    let offen = 0;
    for (const P of [A, B]) {
      const s = await ev(P, () => { const p = LZP.P().partner; if (!p || !p.check) return 'fertig';
        const b = document.querySelector('#modal.open #sheet [data-chk]') && document.querySelector('#modal.open #sheet [data-yes]'); if (b) { b.click(); return 'ja'; }
        LZP.pull(true).catch(() => {}); LZP.send({ t: 'x' }).catch(() => {}); return 'warte'; }); /* Senden vor dem Ja öffnet die Frage */
      if (s !== 'fertig') offen++;
    }
    if (!offen) return true;
    await sleep(250);
  }
  return false;
}
async function koppeln(A, B) {
  for (const P of [A, B]) await ev(P, () => { LZ.S.onboarded = true; LZ.save(); });
  const code = await ev(A, async () => { await LZP.createPair(); return LZP.pairLink().split('pair=')[1]; });
  const okJ = await ev(B, async (c) => LZP.doJoin(decodeURIComponent(c)), code); await sleep(500);
  await ev(A, () => LZP.pull(true)); return okJ && await bestaetigen(A, B);
}
async function spielStarten(A, B) {
  await ev(A, () => LZG2.newGame('wuerfel'));
  await ev(A, () => { const p = document.getElementById('pairParty'); if (p) p.remove(); document.querySelector('#g2Mode [data-m="relay"]').click(); document.querySelector('#modal [data-go]').click(); });
  await A.page.waitForSelector('#g2Screen .g2-body'); await sleep(500);
  await ev(B, () => LZP.pull(true)); await sleep(300);
  const id = await ev(B, () => Object.keys(LZG2.games())[0]); await ev(B, (i) => LZG2.open(i), id);
  await sleep(1200); return id;
}
const stateOf = (P, id) => ev(P, (i) => { const g = LZG2.games()[i]; return g ? { n: g.n, turn: g.turn, me: g.me, rolls: g.st && g.st.rolls, dice: g.st && g.st.dice } : null; }, id);

async function messen(noWs) {
  const A = await phone('A', { noWs }), B = await phone('B', { noWs });
  ok(await koppeln(A, B), (noWs ? '[alter Weg] ' : '[Echtzeit] ') + 'Handys gekoppelt');
  const id = await spielStarten(A, B);
  const wsA = await ev(A, () => !!(window.LZEZ && LZEZ.ready())), wsB = await ev(B, () => !!(window.LZEZ && LZEZ.ready()));
  if (!noWs) ok(wsA && wsB, 'Echtzeit-Verbindung steht auf beiden Handys');
  await ev(B, () => { window.__seen = {}; setInterval(() => { const g = LZG2.games(); const k = Object.keys(g)[0]; const r = g[k] && g[k].st && g[k].st.rolls; if (r && !window.__seen[r]) window.__seen[r] = Date.now(); }, 2); });
  const lat = [];
  for (let r = 1; r <= 3; r++) {
    const t0 = await ev(A, () => { const t = Date.now(); document.querySelector('[data-roll]').click(); return t; });
    await sleep(noWs ? 3500 : 700);
    const seen = await ev(B, (r) => window.__seen[r], r); if (seen) lat.push(seen - t0);
    await sleep(600);
  }
  console.log('  ' + (noWs ? 'alter Weg' : 'Echtzeit') + ': Würfelwurf bis zum Schatz (ms): ' + lat.join(', '));
  return { A, B, id, lat };
}

// 1) alter Weg als Vergleich und Notlösung (kein WebSocket vorhanden)
const alt = await messen(true);
ok(alt.lat.length === 3, 'Notlösung: ohne WebSocket kommen alle 3 Würfe trotzdem an (alter Weg funktioniert)');
await alt.A.ctx.close(); await alt.B.ctx.close();

// 2) Echtzeit
const neu = await messen(false); const { A, B, id } = neu;
ok(neu.lat.length === 3 && Math.max(...neu.lat) < 300, 'Echtzeit: alle Würfe unter 300 ms (' + neu.lat.join(', ') + ' ms)');
ok(alt.lat.length === 3 && neu.lat.length === 3 && Math.min(...alt.lat) > Math.max(...neu.lat), 'Vergleich: alter Weg ' + alt.lat.join('/') + ' ms gegen Echtzeit ' + neu.lat.join('/') + ' ms');
const sA = await stateOf(A, id), sB = await stateOf(B, id);
ok(sA.rolls === 3 && sB.rolls === 3 && JSON.stringify(sA.dice) === JSON.stringify(sB.dice), 'Beide Handys zeigen dieselben Würfel: ' + JSON.stringify(sA.dice));

// 3) Zug abschließen → Zugwechsel sofort
const t1 = await ev(A, () => { const t = Date.now(); document.querySelector('[data-c]').click(); return t; });
await B.page.waitForFunction((i) => LZG2.games()[i].turn === 'b', id, { timeout: 5000 }); const dt = Date.now() - t1;
ok(dt < 400, 'Zugwechsel beim Schatz nach ' + dt + ' ms (vorher bis 2,5 s)');
const mB = await stateOf(B, id); ok(mB.turn === 'b' && mB.n === (await stateOf(A, id)).n, 'Zugnummer gleich auf beiden Handys (n=' + mB.n + ')');

// 4) Funkloch: B zieht offline, Zug geht nach Rückkehr von selbst raus (ohne das Spiel neu zu öffnen)
await B.ctx.setOffline(true); await sleep(300);
await ev(B, () => { document.querySelector('[data-roll]').click(); }); await sleep(300);
await ev(B, () => { const b = document.querySelector('[data-c]'); if (b) b.click(); }); await sleep(800);
const off = await stateOf(B, id); const unsent = await ev(B, (i) => !!LZG2.games()[i].unsent, id);
ok(unsent, 'Offline-Zug als „nicht gesendet“ gemerkt (n=' + off.n + ')');
await B.ctx.setOffline(false); await B.page.evaluate(() => window.dispatchEvent(new Event('online')));
await A.page.waitForFunction((i) => LZG2.games()[i].turn === 'a' && LZG2.games()[i].n >= 3, id, { timeout: 15000 }).catch(() => {});
const aAfter = await stateOf(A, id); ok(aAfter.turn === 'a' && aAfter.n === off.n, 'Zug nach Funkloch ist von selbst beim Schatz angekommen (n=' + aAfter.n + ')');

// 5) Spielstand weg: B verliert seine Spieldaten, startet neu → Stand kommt aus dem Spielraum zurück
const before = await stateOf(A, id);
await ev(B, () => { LZ.S.games2 = {}; LZ.save(); });
await B.page.close(); const B2 = await phone('B2', { ctx: B.ctx });
await B2.page.waitForFunction(() => Object.keys(LZG2.games()).length > 0, null, { timeout: 15000 }).catch(() => {});
const rec = await ev(B2, () => { const g = Object.values(LZG2.games())[0]; return g ? { id: g.id, n: g.n, me: g.me, turn: g.turn, rolls: g.st.rolls } : null; });
ok(rec && rec.id === id && rec.me === 'b' && rec.n === before.n, 'Spielstand-Wiederherstellung: Spiel zurück, Rolle b, Zugnummer ' + (rec && rec.n));

// 6) Alle anderen Spiele zu zweit: starten, beim Schatz ankommen, Echtzeit-Verbindung steht, nichts bricht
for (const kind of ['raupe', 'wiese', 'beete', 'wanderzug', 'quiz']) {
  await ev(A, () => { const e = document.getElementById('g2Screen'); if (e) e.querySelector('[data-x]').click(); });
  await ev(A, (k) => LZG2.newGame(k), kind);
  await ev(A, () => { const p = document.getElementById('pairParty'); if (p) p.remove(); const m = document.querySelector('#g2Mode [data-m="relay"]'); if (m) m.click(); const go = document.querySelector('#modal [data-go]'); if (go) go.click(); });
  await sleep(1500); await ev(B2, () => LZP.pull(true)); await sleep(500);
  const got = await ev(B2, (k) => Object.values(LZG2.games()).some((g) => g.kind === k && g.mode === 'relay'), kind);
  const rdy = await ev(A, () => !!(window.LZEZ && LZEZ.ready()));
  ok(got && rdy, 'Spiel „' + kind + '“: gestartet, beim Schatz angekommen, Echtzeit-Verbindung steht');
}

// 7) Ende: keine JS-Fehler
ok(errors.length === 0, 'keine JavaScript-Fehler auf den Handys' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close(); srv.close();
console.log(fail ? '\n' + fail + ' FEHLER' : '\nAlles bestanden'); process.exit(fail ? 1 : 0);
