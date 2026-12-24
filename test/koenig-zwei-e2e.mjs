// Ende-zu-Ende-Test (3.71.3): Königsflug auf zwei Browser-Handys über den lokalen Relay – mit Störungen wie auf echten Handys.
// Vorher: cd relay && npx wrangler d1 migrations apply schmetterlingsfutter --local && npx wrangler dev --port 8787 --ip 127.0.0.1 --var DEV:1
// Start:  node test/koenig-zwei-e2e.mjs alle      (oder ein Szenario: basis, langsam, einseitig, wsweg, wsstumm, alt, hintergrund,
//         neuladen, gleichzeitig, zu, funkloch, keinzug, startverlust, bild; oder teil:1/4 bis teil:4/4)   APP_ROOT=<Ordner> testet eine andere Fassung (alte zum Vergleich),
//         PORT=<n> anderer Port, TURNS=<n> Aktionen je Spiel, V=1 zeigt auch bestandene Prüfungen.
// Der lokale Relay erlaubt nur wenige neue Paare je Tag: bei „limit“ in relay/  npx wrangler d1 execute schmetterlingsfutter --local --command "DELETE FROM buehne_rate"
// Bekannte Grenze: wsstumm verliert bis zu einen Live-Wurf, solange die still abgerissene Verbindung noch nicht bemerkt ist (höchstens 16 s). Der Zug selbst kommt an.
//      (braucht: playwright global, Node 22)
import { createRequire } from 'node:module'; import http from 'node:http'; import { readFile } from 'node:fs/promises'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.env.APP_ROOT || path.resolve(import.meta.dirname, '..'), PORT = +(process.env.PORT || 8000), URL0 = 'http://localhost:' + PORT + '/index.html';
const SC = process.argv[2] || 'basis', TURNS = +(process.env.TURNS || 30), LISTE = ['basis', 'langsam', 'einseitig', 'wsweg', 'alt', 'hintergrund', 'neuladen', 'gleichzeitig', 'zu', 'funkloch', 'keinzug', 'startverlust'];
/* 24.12.2026: teil:1/4 … teil:4/4 = jedes vierte Szenario, damit der Test vor der Veröffentlichung auf mehreren Rechnern gleichzeitig läuft */
const TEIL = /^teil:(\d+)\/(\d+)$/.exec(SC), WAHL = SC === 'alle' ? LISTE : TEIL ? LISTE.filter((x, i) => i % TEIL[2] === TEIL[1] - 1) : [SC];
if (!WAHL.length) { console.log('Kein Szenario für „' + SC + '“'); process.exit(1); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
/* APP_ROOT_B=<Ordner>: Handy B bekommt eine andere Fassung (z. B. die alte) – prüft, ob neu und alt zusammen spielen können */
const ROOT_B = process.env.APP_ROOT_B || '', URLB = ROOT_B ? 'http://localhost:' + (PORT + 100) + '/index.html' : URL0;
const serve = (root) => http.createServer(async (q, r) => { try { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html'; const d = await readFile(path.join(root, f)); r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d); } catch (e) { r.writeHead(404); r.end(); } });
const srv = serve(ROOT).listen(PORT), srvB = ROOT_B ? serve(ROOT_B).listen(PORT + 100) : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0; const probs = []; const ok = (c, m) => { if (!c) { fail++; probs.push(m); console.log('✗ ' + m); } else if (process.env.V) console.log('✓ ' + m); };
const errors = [];
const browser = await chromium.launch();

async function phone(name, opts = {}) {
  const ctx = opts.ctx || await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', isMobile: true });
  const page = await ctx.newPage();
  const net = opts.net || { httpDelay: 0, wsDelay: 0, wsDead: false, socks: [] };
  if (opts.noWs) await page.addInitScript(() => { delete window.WebSocket; });
  await page.addInitScript(() => { let v = 'visible'; Object.defineProperty(document, 'visibilityState', { get: () => v }); window.__setVis = (x) => { v = x; document.dispatchEvent(new Event('visibilitychange')); };
    window.__log = []; const mo = new MutationObserver(() => { const s = !!document.getElementById('g2Screen'); if (window.__scr && !s) window.__log.push('ZU ' + Date.now()); window.__scr = s; }); document.addEventListener('DOMContentLoaded', () => mo.observe(document.body, { childList: true })); });
  await page.route('http://localhost:8787/**', async (route) => { if (net.httpDead) return route.abort(); if (net.sendFail > 0 && route.request().url().endsWith('/msg/send')) { net.sendFail--; return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }); } if (net.httpDelay) await sleep(net.httpDelay * (0.5 + Math.random())); route.continue().catch(() => {}); });
  await page.routeWebSocket(/8787/, (ws) => {
    if (net.wsDead) { ws.close({ code: 1006 }); return; }
    const server = ws.connectToServer(); const s = { ws, server }; net.socks.push(s);
    let q1 = Promise.resolve(), q2 = Promise.resolve();
    ws.onMessage((m) => { q1 = q1.then(async () => { if (net.wsDelay) await sleep(net.wsDelay); if (!net.wsMute) try { server.send(m); } catch (e) {} }); });
    server.onMessage((m) => { q2 = q2.then(async () => { if (net.wsDelay) await sleep(net.wsDelay); if (!net.wsMute) try { ws.send(m); } catch (e) {} }); });
  });
  page.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  await page.goto(name === 'B' ? URLB : URL0); await page.waitForFunction(() => window.LZP && window.LZG2 && window.LZE, null, { timeout: 15000 });
  await page.evaluate(() => { const o = document.getElementById('onboarding'); if (o) o.classList.add('hidden'); const t = LZ.toast; LZ.toast = function (x) { window.__log.push('TOAST ' + x); return t.apply(this, arguments); }; if (LZ.S.g2help === undefined) LZ.S.g2help = {}; LZ.S.g2help.koenig = 1; });
  return { name, ctx, page, net };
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
  await ev(A, () => LZP.pull(true)); await sleep(300); await ev(B, () => LZP.pull(true)); await sleep(300); await ev(A, () => LZP.pull(true)); return okJ && await bestaetigen(A, B);
}
async function start(A) {
  await ev(A, () => LZG2.newGame('koenig')); await sleep(200);
  await ev(A, () => { const p = document.getElementById('pairParty'); if (p) p.remove(); document.querySelector('#g2Mode [data-m="relay"]').click(); document.querySelector('#modal [data-go]').click(); });
  await A.page.waitForSelector('#g2Screen .g2-body', { timeout: 8000 });
}
const st = (P) => ev(P, () => { const g = Object.values(LZG2.games()).filter((x) => x.kind === 'koenig' && x.mode === 'relay' && !x.ab).sort((a, b) => (a.id > b.id ? -1 : 1))[0]; const sc = document.getElementById('g2Screen');
  if (!g) return { none: true, open: !!sc };
  const dice = sc ? [...sc.querySelectorAll('.kf-dice .kf-die')].map((d) => (d.classList.contains('off') ? 0 : 1)) : null;
  return { id: g.id, n: g.n, turn: g.turn, me: g.me, seq: g.st.seq, phase: g.st.phase, roll: g.st.roll, pos: g.st.pos, open: !!sc && sc.dataset.gid === g.id, canRoll: !!(sc && sc.querySelector('[data-roll]')), mv: sc ? sc.querySelectorAll('.kf-tg[data-mv]').length : 0,
    dice, diceOld: sc ? !!sc.querySelector('.kf-dice.old') : null, num: sc ? (sc.querySelector('.kf-num b') || {}).textContent : null, wait: sc ? (sc.querySelector('.g2-wait') || {}).textContent : null, msg: sc ? (sc.querySelector('.kf-msg') || {}).textContent : null,
    names: sc ? [...sc.querySelectorAll('.g2-pl')].map((e) => e.className.replace('g2-pl ', '') + ':' + e.querySelector('.g2-pn').textContent) : null, unsent: !!g.unsent, pend: !!g.kfPending, ws: !!(window.LZEZ && LZEZ.ready()), pon: !!(window.LZEZ && LZEZ.partnerOnline()) }; });
const J = JSON.stringify;
const logs = async (P) => { const l = await ev(P, () => window.__log.splice(0)); return l; };

/* Ein Spiel durchspielen. hook(i, mover, watcher) erlaubt Störungen. */
async function spielen(A, B, turns, hook, kurz) {
  let acts = 0, lastAct = Date.now(), liveRolls = 0, rolls = 0, lat = [];
  while (acts < turns) {
    const a = await st(A), b = await st(B);
    if ((a.none && A.expectLive === false) || (b.none && B.expectLive === false)) { if (a.none) Object.assign(a, { canRoll: false, mv: 0 }); else Object.assign(b, { canRoll: false, mv: 0 }); } else if (a.none || b.none) { ok(false, 'Spiel fehlt: A ' + J(a) + ' B ' + J(b)); break; }
    if (a.turn === 'done' || b.turn === 'done') break;
    const M = a.canRoll || a.mv ? A : b.canRoll || b.mv ? B : null; const W = M === A ? B : A, m = M === A ? a : b, w = M === A ? b : a;
    if (a.canRoll + !!a.mv && b.canRoll + !!b.mv) ok(false, 'BEIDE können gleichzeitig handeln: A ' + J({ t: a.turn, n: a.n, r: a.canRoll, mv: a.mv }) + ' B ' + J({ t: b.turn, n: b.n, r: b.canRoll, mv: b.mv }));
    if (!M) { if (kurz && Date.now() - lastAct > 3000) break; if (Date.now() - lastAct > (+process.env.HANG || 25000)) { ok(false, 'HÄNGT: niemand kann handeln seit ' + Math.round((Date.now() - lastAct) / 1000) + ' s. A ' + J({ me: a.me, turn: a.turn, n: a.n, phase: a.phase, open: a.open, unsent: a.unsent, pend: a.pend, ws: a.ws, wait: a.wait, msg: a.msg }) + ' B ' + J({ me: b.me, turn: b.turn, n: b.n, phase: b.phase, open: b.open, unsent: b.unsent, pend: b.pend, ws: b.ws, wait: b.wait, msg: b.msg })); break; } await sleep(250); continue; }
    /* 24.12.2026: Ein weggelegtes Handy würfelt und zieht nicht (Szenario hintergrund): erst weiter, wenn es wieder an ist. Vorher tippte der Test
       auch dort; der Wurf fiel dann genau in die Rückkehr und kam erst mit der nächsten Abfrage an – rot, obwohl kein Mensch so spielen kann. */
    if (await ev(M, () => document.visibilityState === 'hidden')) { lastAct = Date.now(); await sleep(200); continue; }
    if (hook) await hook(acts, M, W);
    acts++; lastAct = Date.now();
    if (m.canRoll) {
      /* Ob der Wurf live ankommen muss, zählt im Moment des Wurfs: Ist der Schatz gerade weg (Szenario hintergrund), sieht er ihn erst 5 bis 7,5 s nach
         der Rückkehr. Bis 24.12.2026 wurde erst nach dem Warten gefragt; kam er währenddessen zurück, war der Test ohne neuen Fehler rot. */
      const liveNoetig = W.expectLive !== false;
      const m0 = await st(M);
      rolls++; const t0 = Date.now(); await ev(M, () => document.querySelector('[data-roll]').click());
      const m2 = await st(M);
      // Sieht der Schatz den Wurf live (gleiche Würfel sichtbar, bevor der Zug weitergeht)?
      let seen = false; const want = J(m2.roll);
      /* 24.12.2026: Mit Echtzeit auf beiden Handys 4 s. Ohne fragt die App nur alle 2,5 s nach (js/spiele2.js, liveStart), dazu kommt knapp 1 s Würfeln:
         normal sind bis 3,5 s. Erwischt eine Abfrage den Wurf knapp nicht, kommt er mit der nächsten, also bis gut 6 s – dafür 8 s. */
      /* Kam die Echtzeit erst während des Wurfs zurück (vorher weg, danach da), ging er noch über das Postfach; abgefragt wird dann nur alle 7,5 s: 10 s. */
      const frist = !liveNoetig || (m0.ws && m0.pon && m2.ws && m2.pon) ? 4 : m2.ws && m2.pon ? 10 : 8;
      for (let k = 0; k < frist * 10 && !seen; k++) { const w2 = await st(W); if (w2.open && w2.seq >= m2.seq && (w2.seq > m2.seq || (J(w2.roll) === want && J(w2.dice) === want))) seen = true; else await sleep(100); }
      if (seen) { liveRolls++; lat.push(Date.now() - t0); } else if (liveNoetig) ok(false, 'Wurf #' + rolls + ' von ' + M.name + ' kam beim Schatz nicht innerhalb ' + frist + ' s an (W: ' + J(await st(W).then((x) => ({ seq: x.seq, n: x.n, open: x.open, ws: x.ws, pon: x.pon, dice: x.dice }))) + ', M: seq ' + m2.seq + ' ws ' + m2.ws + ' pon ' + m2.pon + ')');
      await sleep(900);
    } else {
      await ev(M, () => { const t = document.querySelectorAll('.kf-tg[data-mv]'); t[Math.floor(Math.random() * t.length)].dispatchEvent(new MouseEvent('click', { bubbles: true })); });
      await sleep(300);
    }
  }
  return { acts, rolls, liveRolls, lat };
}
async function gleich(A, B, label, wait = 12000) {
  const t0 = Date.now(); let a, b;
  while (Date.now() - t0 < wait) { a = await st(A); b = await st(B); if (!a.none && !b.none && a.id === b.id && a.n === b.n && a.turn === b.turn && J(a.pos) === J(b.pos) && !a.pend && !b.pend) break; await sleep(300); }
  ok(!a.none && !b.none && a.id === b.id, label + ': beide im selben Spiel');
  if (a.none || b.none) return;
  ok(a.n === b.n && a.turn === b.turn, label + ': Zugnummer/Reihe gleich (A n=' + a.n + ' turn=' + a.turn + ' · B n=' + b.n + ' turn=' + b.turn + ')');
  ok(J(a.pos) === J(b.pos), label + ': Brett gleich' + (J(a.pos) === J(b.pos) ? '' : ' A ' + J(a.pos) + ' B ' + J(b.pos)));
  ok(a.me !== b.me, label + ': Rollen verschieden (A=' + a.me + ', B=' + b.me + ')');
  ok(a.open && b.open, label + ': Spiel auf beiden offen (A ' + a.open + ', B ' + b.open + ')');
  return { a, b };
}
async function paar(optsA = {}, optsB = {}) { const A = await phone('A', optsA), B = await phone('B', optsB); if (!(await koppeln(A, B))) throw new Error('koppeln'); return { A, B }; }
/* 3.75.0 (Zweitprüfung Runde 7, 18.12.2026): B öffnet das Spiel erst, wenn es angekommen ist. Auf dem Handy kommt dafür eine Push-Meldung,
   danach holt die App ab; im Test ist der Service Worker gesperrt, also holt B wie nach einer Meldung selbst ab, bis das Spiel da ist
   (höchstens 20 s). Vorher öffnete der Test nach fester Wartezeit: Kam das eine Abholen bei „langsam“ (HTTP 1–3 s) vor dem Spielstand beim
   Dienst an, fehlte das Spiel bis zum nächsten Abholen im 45-s-Takt – „Spiel fehlt“ oder „HÄNGT“, bei 3.74.1 wie bei 3.75.0 (je 4 von 5). */
async function beideOffen(A, B) {
  await start(A); const t0 = Date.now(); await sleep(800);
  const da = () => ev(B, () => Object.values(LZG2.games()).some((g) => g.kind === 'koenig' && g.mode === 'relay' && !g.ab));
  let ok2 = false;
  while (!(ok2 = await da()) && Date.now() - t0 < 20000) { await ev(B, () => LZP.pull(true).catch(() => {})); await sleep(300); }
  ok(ok2, 'Spiel kam beim Schatz an (' + (Date.now() - t0) + ' ms, Grenze 20 s)');
  if (process.env.V && ok2) console.log('  Spiel beim Schatz nach ' + (Date.now() - t0) + ' ms');
  await ev(B, () => { const g = Object.values(LZG2.games())[0]; if (g) LZG2.open(g.id); }); await sleep(1200);
}
const report = async (A, B, r) => { console.log('  Aktionen ' + r.acts + ', Würfe ' + r.rolls + ', live gesehen ' + r.liveRolls + (r.lat.length ? ', Verzögerung ms: ' + Math.min(...r.lat) + '–' + Math.max(...r.lat) : '')); const la = await logs(A), lb = await logs(B); const f = (l) => l.filter((x) => !/ist dran$|du bist dran$/.test(x)); if (f(la).length) console.log('  A-Log:', f(la).slice(0, 12)); if (f(lb).length) console.log('  B-Log:', f(lb).slice(0, 12)); };

const S = {
  async basis() { const { A, B } = await paar(); await beideOffen(A, B); const r = await spielen(A, B, TURNS); await gleich(A, B, 'basis'); await report(A, B, r); },
  /* langsames Mobilnetz: HTTP 1–3 s, WebSocket 300 ms */
  async langsam() { const { A, B } = await paar(); A.net.httpDelay = B.net.httpDelay = 2000; A.net.wsDelay = B.net.wsDelay = 300; await beideOffen(A, B); const r = await spielen(A, B, TURNS); await gleich(A, B, 'langsam'); await report(A, B, r); },
  /* Echtzeit fällt bei A aus (WebSocket stumm), nur noch der Postfach-Weg */
  async wsweg() { const { A, B } = await paar(); await beideOffen(A, B); const r = await spielen(A, B, TURNS, async (i) => { if (i === 6) { A.net.wsDead = true; A.net.socks.forEach((s) => { try { s.ws.close({ code: 1006 }); } catch (e) {} try { s.server.close(); } catch (e) {} }); await sleep(500); } }); await gleich(A, B, 'wsweg', 30000); await report(A, B, r); },
  /* WebSocket hängt still (Funkzelle gewechselt): Verbindung sieht offen aus, es kommt aber nichts durch */
  async wsstumm() { const { A, B } = await paar(); await beideOffen(A, B); const r = await spielen(A, B, TURNS, async (i) => { if (i === 6) A.net.wsMute = true; }); await gleich(A, B, 'wsstumm', 30000); await report(A, B, r); },
  /* ohne Echtzeit auf beiden (alter Weg) */
  async alt() { const { A, B } = await paar({ noWs: true }, { noWs: true }); await beideOffen(A, B); const r = await spielen(A, B, TURNS); await gleich(A, B, 'alt', 20000); await report(A, B, r); },
  /* 3.81.1: ohne Echtzeit, und genau die Ankündigung des neuen Spiels geht verloren. Vorher sah A dann bis zu 30 s lang keine Würfe des Schatzes
     (das „schaue zu“ kam vor dem Spiel an). Zufällig aufgefallen im Lauf vom 24.12.2026, hier fest nachgestellt. */
  async startverlust() { const { A, B } = await paar({ noWs: true }, { noWs: true }); A.net.sendFail = 1; await beideOffen(A, B); ok(A.net.sendFail === 0, 'startverlust: eine Sendung ging verloren'); const r = await spielen(A, B, 10); await gleich(A, B, 'startverlust', 20000); await report(A, B, r); },
  /* Zuschauer legt das Handy kurz weg / wechselt die App (Bildschirm aus), kommt nach 5 s zurück */
  async hintergrund() { const { A, B } = await paar(); await beideOffen(A, B); const r = await spielen(A, B, TURNS, async (i, M, W) => { if (i % 5 === 3 && W.expectLive !== false) { await ev(W, () => __setVis('hidden')); W.expectLive = false; setTimeout(async () => { await ev(W, () => __setVis('visible')).catch(() => {}); await sleep(1500); W.expectLive = true; }, 5000); } }); await sleep(6000); await gleich(A, B, 'hintergrund', 30000); await report(A, B, r); },
  /* Handy lädt die App mitten im Spiel neu (Android räumt die App aus dem Speicher) */
  async neuladen() { let { A, B } = await paar(); await beideOffen(A, B); let cnt = 0;
    for (let round = 0; round < 4; round++) { const r = await spielen(A, B, 7); cnt += r.acts; await sleep(600);
      const who = round % 2 ? 'A' : 'B'; const X = who === 'A' ? A : B; await X.page.close(); const N = await phone(who, { ctx: X.ctx, net: X.net }); if (who === 'A') A = N; else B = N;
      await sleep(800); await ev(N, () => { const g = Object.values(LZG2.games()).filter((x) => !x.ab)[0]; if (g) LZG2.open(g.id); }); await sleep(1500); }
    const r = await spielen(A, B, 8); await gleich(A, B, 'neuladen', 30000); await report(A, B, r); },
  /* beide tippen gleichzeitig auf „Los geht's": keiner darf ohne Spiel dastehen */
  async gleichzeitig() { const { A, B } = await paar(); A.net.httpDelay = B.net.httpDelay = 1500; /* Mobilnetz: Postfach langsamer als Echtzeit */ await Promise.all([start(A), start(B)]); await sleep(6000); const x = await gleich(A, B, 'gleichzeitig-start', 15000); console.log('  nach Start:', J(await st(A).then((s) => ({ id: s.id, me: s.me, names: s.names }))), J(await st(B).then((s) => ({ id: s.id, me: s.me, names: s.names })))); const r = await spielen(A, B, 12); await gleich(A, B, 'gleichzeitig'); await report(A, B, r); },
  /* B hat das Spiel nicht offen, während A zieht; öffnet später */
  async zu() { const { A, B } = await paar(); await start(A); await sleep(1000); B.expectLive = false; await spielen(A, B, 6, null, true); /* A spielt allein, solange A dran ist */ await sleep(500); await ev(B, () => LZP.pull(true)); await sleep(800); await ev(B, () => { const g = Object.values(LZG2.games())[0]; if (g) LZG2.open(g.id); }); await sleep(1500); B.expectLive = true; const r = await spielen(A, B, 16); await gleich(A, B, 'zu', 20000); await report(A, B, r); },
  /* Wackeliges Mobilnetz beim Ziehenden: genau beim Abschicken eines Zugs geht nichts durch; das Handy meldet aber weiter „online" (kein online-Ereignis).
     Das Netz kommt zurück, sobald der Zug als „nicht gesendet" gemerkt ist (spätestens nach 15 s). */
  async funkloch() { const { A, B } = await paar(); await beideOffen(A, B); let cuts = 0; A.expectLive = B.expectLive = false; /* im Funkloch kann nichts live ankommen – geprüft wird, dass kein Zug verloren geht */
    const r = await spielen(A, B, TURNS, async (i, M, W) => { const m = await st(M); if (i >= 2 && m.mv && !A.net.httpDead && !B.net.httpDead && cuts < 3 && i - (M.cutAt || -9) >= 4 && i - (W.cutAt || -9) >= 4) { cuts++; M.cutAt = i; M.net.httpDead = true; M.net.wsMute = true; 
      (async () => { for (let k = 0; k < 60; k++) { await sleep(250); if ((await st(M).catch(() => ({}))).unsent) break; } await sleep(500); M.net.httpDead = false; M.net.wsMute = false; })(); } });
    ok(cuts > 0, 'funkloch: mindestens ein Zug fiel ins Funkloch (' + cuts + ')'); await sleep(3000); await gleich(A, B, 'funkloch', 40000); await report(A, B, r); },
  /* Echtzeit geht nur bei A (bei B blockiert das Netz WebSockets) */
  async einseitig() { const { A, B } = await paar({}, { noWs: true }); await beideOffen(A, B); const r = await spielen(A, B, TURNS); await gleich(A, B, 'einseitig', 30000); await report(A, B, r); },
  /* Bildschirmfotos: Grund-Zeile auf beiden Handys */
  async bild() { const { A, B } = await paar(); await beideOffen(A, B); const got = {}; const dir = process.env.OUT || '.';
    await spielen(A, B, 60, async (i, M, W) => { for (const X of [A, B]) { const x = await st(X); const t = x.msg || ''; const k = /Blüte –/.test(t) ? 'bluete-zuschauer' : /Blüte!/.test(t) ? 'bluete-ziehender' : /konnte nicht ziehen/.test(t) ? 'keinzug-naechster' : /Kein Zug möglich/.test(t) ? 'keinzug-selbst' : null; if (k && !got[k]) { got[k] = t; await sleep(900); await X.page.screenshot({ path: dir + '/' + k + '-390px.png', scale: 'css' }); } } });
    console.log('  Texte:', J(got)); const a = await st(A), b = await st(B); console.log('  Namen A:', J(a.names), ' Namen B:', J(b.names)); await gleich(A, B, 'bild'); },
  /* Kein Zug möglich (alle Flügel zu): Zug geht von selbst weiter, beide Handys sagen warum */
  async keinzug() { const { A, B } = await paar(); await beideOffen(A, B); const a = await st(A); const M = a.turn === a.me ? A : B, W = M === A ? B : A;
    await ev(M, () => { const g = Object.values(LZG2.games())[0]; g.st.roll = [0, 0, 0, 0]; g.st.phase = 'move'; g.st.last = { k: 'roll', pl: g.turn, r: g.st.roll }; g.st.seq++; LZ.save(); LZG2.open(g.id); });
    await sleep(4500); const m = await st(M), w = await st(W);
    ok(m.turn !== m.me && w.turn === w.me && w.canRoll, 'keinzug: Zug ging von selbst an den Schatz (' + m.turn + '/' + w.turn + ')');
    ok(/Kein Zug möglich/.test(m.msg || ''), 'keinzug: Grund beim Ausgesetzten: ' + m.msg); ok(/konnte nicht ziehen/.test(w.msg || ''), 'keinzug: Grund beim Nächsten: ' + w.msg);
    if (process.env.OUT) { await M.page.screenshot({ path: process.env.OUT + '/keinzug-selbst-390px.png', scale: 'css' }); await W.page.screenshot({ path: process.env.OUT + '/keinzug-naechster-390px.png', scale: 'css' }); } },
};
for (const sc of WAHL) { const f0 = fail; try { console.log('== ' + sc + ' (' + ROOT + ')'); await S[sc](); } catch (e) { fail++; console.log('✗ ABBRUCH ' + (e.stack || e)); } console.log(fail === f0 ? '→ ' + sc + ': ohne Befund' : '→ ' + sc + ': ' + (fail - f0) + ' Problem(e)'); for (const c of browser.contexts()) await c.close(); }
ok(errors.length === 0, 'JS-Fehler: ' + errors.slice(0, 3).join(' | '));
console.log(fail ? '\n' + fail + ' FEHLER' : '\nAlles bestanden');
await browser.close(); srv.close(); if (srvB) srvB.close(); process.exit(fail ? 1 : 0);
