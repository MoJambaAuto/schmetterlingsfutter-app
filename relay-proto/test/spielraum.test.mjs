// Test Prototyp Spielraum: node relay-proto/test/spielraum.test.mjs [ws://127.0.0.1:8788]
// Vorher: cd relay-proto && npx wrangler dev --port 8788 --ip 127.0.0.1
const BASE = process.argv[2] || 'ws://127.0.0.1:8788';
const rnd = (n = 12) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => x.toString(16).padStart(2, '0')).join('');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))]; };

function client(room, dev, token, lastSeq = 0) {
  const c = { got: [], waiters: [], dev };
  c.open = () => new Promise((res, rej) => {
    const ws = new WebSocket(BASE + '/raum/' + room); c.ws = ws;
    ws.onmessage = (e) => { const m = JSON.parse(e.data); c.got.push(m); if (m.t === 'snap') c.snap = m; c.waiters = c.waiters.filter((w) => !w(m)); };
    ws.onopen = () => { ws.send(JSON.stringify({ t: 'hello', dev, token, lastSeq })); };
    ws.onclose = (e) => { c.closed = e.reason || 'closed'; rej(new Error(c.closed)); };
    c.waiters.push((m) => { if (m.t === 'snap') { res(c); return true; } return false; });
  });
  c.send = (o) => c.ws.send(JSON.stringify(o));
  c.wait = (t, ms = 3000) => new Promise((res, rej) => { const to = setTimeout(() => rej(new Error('timeout ' + t)), ms); c.waiters.push((m) => { if (m.t === t) { clearTimeout(to); res(m); return true; } return false; }); });
  return c;
}

const room = rnd(10), tokA = rnd(), tokB = rnd();
const A = client(room, 'devA', tokA), B = client(room, 'devB', tokB);
await A.open(); await B.open(); await sleep(100);
ok(B.got.some((m) => m.t === 'presence') || A.got.some((m) => m.t === 'presence' && m.online.length === 2), 'beide online (Anwesenheit)');

// 1) Latenz: A schickt 300 Live-Frames (Würfelfall), B misst Ankunft
const lat = []; B.ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.t === 'live') { const [i, t0] = m.body.split(':'); lat[+i] = performance.now() - +t0; } });
for (let i = 0; i < 300; i++) { A.send({ t: 'live', body: i + ':' + performance.now() }); await sleep(16); }
await sleep(300);
const l = lat.filter((x) => x !== undefined);
ok(l.length === 300, 'alle 300 Live-Frames (60 Bilder/s) kamen an: ' + l.length);
console.log('  Latenz lokal (ohne Netz) ms: Median ' + pct(l, .5).toFixed(2) + ' · p95 ' + pct(l, .95).toFixed(2) + ' · max ' + pct(l, 1).toFixed(2));

// 2) Spielstand ersetzen + Konflikt
A.send({ t: 'state', baseN: 0, body: 'zug1' }); const s1 = await A.wait('state'); ok(s1.n === 1, 'Zug 1 angenommen (n=1)');
await sleep(100); const gotB = B.got.filter((m) => m.t === 'state').pop(); ok(gotB && gotB.body === 'zug1', 'Partner sieht Zug 1 sofort');
A.send({ t: 'state', baseN: 1, body: 'A-zug2' }); B.send({ t: 'state', baseN: 1, body: 'B-zug2' });
await sleep(300);
const accepted = [A, B].filter((c) => c.got.some((m) => m.t === 'state' && m.mine && m.n === 2));
const rejected = [A, B].filter((c) => c.got.some((m) => m.t === 'reject'));
ok(accepted.length === 1 && rejected.length === 1, 'Gleichzeitige Züge: einer angenommen, einer bekommt den aktuellen Stand zurück (nichts still verworfen)');

// 3) Verbindungsabbruch + Wiederaufnahme: B weg, A schickt Ereignisse und Zug, B kommt zurück
const seqB = B.got.filter((m) => m.t === 'ev').map((m) => m.seq).pop() || 0;
B.ws.onclose = null; B.ws.close(); await sleep(150);
A.send({ t: 'ev', id: 'e1', body: 'gruss1' }); A.send({ t: 'ev', id: 'e2', body: 'gruss2' });
await A.wait('ack'); await sleep(100);
const cur = [A, B].map((c) => c.got.filter((m) => m.t === 'state' && m.mine).pop()).filter(Boolean).sort((a, b) => b.n - a.n)[0];
const B2 = client(room, 'devB', tokB, seqB); await B2.open();
ok(B2.snap.events.length === 2 && B2.snap.events[0].body === 'gruss1', 'Nach Abbruch: 2 verpasste Ereignisse nachgeliefert');
ok(B2.snap.n === 2 && B2.snap.body === cur.body, 'Nach Abbruch: Spielstand stimmt (n=2, ' + B2.snap.body + ')');

// 4) Neues Handy/verlorene App-Daten: gleicher Zugang, lastSeq 0 → kompletter Stand zurück
const B3 = client(room, 'devB', tokB, 0); await B3.open();
ok(B3.snap.n === 2 && B3.snap.body === B2.snap.body, 'Spielstand-Wiederherstellung ohne lokale Daten');

// 5) Sicherheit: falscher Token, dritter Teilnehmer
const bad = client(room, 'devB', 'falsch'); let e1 = ''; try { await bad.open(); } catch (e) { e1 = e.message; }
ok(e1 === 'auth', 'falscher Zugangscode abgewiesen');
const third = client(room, 'devC', rnd()); let e2 = ''; try { await third.open(); } catch (e) { e2 = e.message; }
ok(e2 === 'full', 'dritte Person abgewiesen');

// 6) Schreibzeilen (Kostenfaktor)
A.send({ t: 'stats' }); const st = await A.wait('stats');
console.log('  Raum-Statistik: Nachrichten ' + st.msgs + ', geschriebene Zeilen ' + st.writes + ' (300 Live-Frames schreiben nichts)');
ok(st.writes < 20, 'Live-Frames belasten die Schreib-Grenze nicht');
console.log(fail ? '\n' + fail + ' FEHLER' : '\nAlles bestanden');
process.exit(fail ? 1 : 0);
