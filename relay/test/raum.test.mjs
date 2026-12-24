// Test Spielraum im Live-Relay (3.66.0): node relay/test/raum.test.mjs [http://localhost:8787]
// Vorher: cd relay && npx wrangler d1 migrations apply schmetterlingsfutter --local && npx wrangler dev --port 8787 --ip 127.0.0.1 --var DEV:1
const BASE = process.argv[2] || 'http://localhost:8787', WS = BASE.replace(/^http/, 'ws');
const rnd = (n = 16) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => x.toString(16).padStart(2, '0')).join('');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
let ipN = 0; const post = async (p, b) => { const r = await fetch(BASE + p, { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.7.' + Math.floor(Math.random() * 250) + '.' + (++ipN % 250) }, body: JSON.stringify(b) }); return [r.status, await r.json().catch(() => ({}))]; };
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))]; };

async function paar() {
  const jt = rnd(); const da = rnd(), db = rnd();
  let [, r] = await post('/pair/new', { dev: da, jt, ck: 1 }); const pair = r.pair, ta = r.token;
  [, r] = await post('/pair/join', { pair, dev: db, jt, ck: 1 }); return { pair, a: { dev: da, token: ta }, b: { dev: db, token: r.token } };
}
function client(pair, who, creds) {
  const c = { got: [], waiters: [] };
  c.open = () => new Promise((res, rej) => {
    const ws = new WebSocket(WS + '/raum?p=' + pair); c.ws = ws;
    ws.onmessage = (e) => { if (e.data === 'pong') return; const m = JSON.parse(e.data); c.got.push(m); if (m.t === 'snap') c.snap = m; c.waiters = c.waiters.filter((w) => !w(m)); };
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', pair, dev: creds.dev, token: creds.token }));
    ws.onclose = (e) => { c.closed = e.code; rej(new Error('close ' + e.code)); };
    c.waiters.push((m) => { if (m.t === 'snap') { res(c); return true; } return false; });
  });
  c.send = (o) => c.ws.send(JSON.stringify(o));
  c.wait = (t, ms = 3000) => new Promise((res, rej) => { const to = setTimeout(() => rej(new Error('timeout ' + t)), ms); c.waiters.push((m) => { if (m.t === t) { clearTimeout(to); res(m); return true; } return false; }); });
  return c;
}

const P = await paar();
const A = client(P.pair, 'a', P.a), B = client(P.pair, 'b', P.b);
await A.open(); await B.open(); await sleep(150);
ok(A.got.some((m) => m.t === 'presence' && m.online.length === 2), 'beide online (Anwesenheit)');

// Zugang: falsches Token, fremde Paar-ID, ohne hello
const bad = client(P.pair, 'x', { dev: P.b.dev, token: rnd() }); let e = ''; try { await bad.open(); } catch (x) { e = x.message; }
ok(e === 'close 4003', 'falsches Token abgewiesen');
const P2 = await paar(); const bad2 = client(P2.pair, 'x', P.a); e = ''; try { await bad2.open(); } catch (x) { e = x.message; }
ok(e === 'close 4003', 'Zugang eines anderen Paares abgewiesen');
const noHello = new WebSocket(WS + '/raum?p=' + P.pair); const nh = await new Promise((r) => { noHello.onopen = () => noHello.send(JSON.stringify({ t: 'live', body: 'x' })); noHello.onclose = (x) => r(x.code); setTimeout(() => r('offen'), 2000); });
ok(nh === 4003, 'Nachricht ohne Anmeldung beendet die Verbindung');
const badP = new WebSocket(WS + '/raum?p=abc'); const bp = await new Promise((r) => { badP.onerror = () => r('fehler'); badP.onclose = () => r('zu'); badP.onopen = () => r('offen'); setTimeout(() => r('zeit'), 2000); });
ok(bp !== 'offen', 'ungültige Paar-ID abgewiesen');

// Latenz und Vollständigkeit: 300 Frames mit 60/s
const lat = []; B.ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.t === 'live') { const [i, t0] = m.body.split(':'); lat[+i] = performance.now() - +t0; } });
for (let i = 0; i < 300; i++) { A.send({ t: 'live', body: i + ':' + performance.now() }); await sleep(16); }
/* 24.12.2026: Geprüft wird, dass nichts verloren geht, nicht wie schnell der Rechner ist: bis zu 10 s auf die letzten Frames warten (vorher fest 0,3 s,
   auf GitHub bei 1 s Rückstand rot: 287 von 300). Die Verzögerung steht in der Zeile darunter. */
for (let k = 0; k < 100 && lat.filter((x) => x !== undefined).length < 300; k++) await sleep(100);
const l = lat.filter((x) => x !== undefined);
ok(l.length === 300, 'alle 300 Live-Frames angekommen (' + l.length + ')');
console.log('  lokal ms: Median ' + pct(l, .5).toFixed(2) + ' · p95 ' + pct(l, .95).toFixed(2) + ' · max ' + pct(l, 1).toFixed(2));
ok(!A.got.some((m) => m.t === 'live'), 'Live-Frames kommen nicht zum Absender zurück');

// Stand ablegen, Gegenstelle bekommt sofort, später Anmeldung liefert ihn
A.send({ t: 'msg', gid: 'g1', body: 'zug-A-1' }); const m1 = await B.wait('msg'); ok(m1.body === 'zug-A-1', 'Zug kommt sofort beim Partner an');
B.send({ t: 'msg', gid: 'g1', body: 'zug-B-2' }); await A.wait('msg');
A.send({ t: 'msg', gid: 'g2', body: 'anderes-spiel' }); await B.wait('msg');
B.ws.onclose = null; B.ws.close(); await sleep(200);
const B2 = client(P.pair, 'b', P.b); await B2.open();
const it = Object.fromEntries(B2.snap.items.map((x) => [x.gid, x]));
ok(it.g1 && it.g1.body === 'zug-B-2' && it.g1.own === true, 'Neu angemeldet: letzter Stand g1 zurück (own=true, neuester gewinnt)');
ok(it.g2 && it.g2.body === 'anderes-spiel' && it.g2.own === false, 'Neu angemeldet: Stand g2 vom Partner zurück (own=false)');
// Gerät ersetzt altes Fenster
const B3 = client(P.pair, 'b', P.b); await B3.open(); await sleep(200);
ok(B2.closed === 4002, 'zweites Fenster desselben Handys ersetzt das erste');
// gid-Ablage begrenzt
for (let i = 0; i < 12; i++) { A.send({ t: 'msg', gid: 'x' + i, body: 'b' + i }); await sleep(20); }
await sleep(300); const B4 = client(P.pair, 'b', P.b); await B4.open(); ok(B4.snap.items.length <= 8, 'höchstens 8 Stände abgelegt (' + B4.snap.items.length + ')');
// Zu große Nachricht wird ignoriert
A.send({ t: 'msg', gid: 'big', body: 'x'.repeat(30000) }); await sleep(300);
const B5 = client(P.pair, 'b', P.b); await B5.open(); ok(!B5.snap.items.some((x) => x.gid === 'big'), 'zu große Nachricht nicht abgelegt');
// Ping: automatische Antwort
const pong = await new Promise((r) => { A.ws.addEventListener('message', (ev) => { if (ev.data === 'pong') r(true); }); A.ws.send('ping'); setTimeout(() => r(false), 2000); });
ok(pong, 'ping → pong');
// Trennen löscht Raum und schließt Verbindungen
const [s] = await post('/pair/leave', { pair: P.pair, dev: P.a.dev, token: P.a.token }); await sleep(500);
ok(s === 200 && A.ws.readyState === 3, 'Verbindung trennen schließt den Raum (' + A.ws.readyState + ')');
console.log(fail ? '\n' + fail + ' FEHLER' : '\nAlles bestanden'); process.exit(fail ? 1 : 0);
