// Mengenbremsen (17.12.2026, Fachprüfung B2) gegen den lokalen Dienst mit herabgesetzten Grenzen:
//   cd relay && npx wrangler d1 migrations apply schmetterlingsfutter --local
//   npx wrangler dev --port 8787 --ip 127.0.0.1 --var DEV:1 --var LIM_MSG_IP_DAY:6 --var LIM_MSG_DAY:10 --var LIM_MAX_PAIR_CHARS:20000 \
//     --var LIM_MAX_DECKS:3 --var LIM_MATCH_IP_DAY:8 --var LIM_PUSH_IP_DAY:2 --var LIM_PER_MIN_read:15 --var LIM_PER_MIN_nauth:5
//   node relay/test/bremsen.test.mjs [http://localhost:8787]
// Zähler leeren (sonst greifen die Tagesgrenzen beim zweiten Lauf sofort):
//   npx wrangler d1 execute schmetterlingsfutter --local --command "DELETE FROM buehne_rate"
// Prüft: Nachrichten je Absender und insgesamt je Tag, Ablage je Paar nach Zeichen (älteste fallen raus), Decks je Gerät,
// Aufräumen alter Tages-Decks, Abgleich je Absender, Mitteilungs-Abo (gleiche Adresse schreibt nicht), Minutenbremse, Trennen nie gebremst,
// Fehlversuche ohne gültigen Zugang je Absender gebremst (Nachbesserung 3), berechtigte Anfragen derselben Adresse laufen weiter.
const BASE = process.argv[2] || 'http://localhost:8787';
const rnd = (n = 16) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => x.toString(16).padStart(2, '0')).join('');
let ipN = 0; const newIp = () => '10.77.' + Math.floor(Math.random() * 250) + '.' + (++ipN % 250);
const post = async (p, b, ip) => {
  const r = await fetch(BASE + p, { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip || newIp() }, body: JSON.stringify(b) });
  return [r.status, await r.json().catch(() => ({}))];
};
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };

async function newPair() {
  const jt = rnd(16), a = { dev: rnd(), ip: newIp() }, b = { dev: rnd(), ip: newIp() };
  let [s, r] = await post('/pair/new', { dev: a.dev, jt, ck: 1 }, a.ip); if (s !== 200) throw new Error('pair/new ' + s + ' ' + JSON.stringify(r));
  a.pair = b.pair = r.pair; a.token = r.token;
  [s, r] = await post('/pair/join', { pair: a.pair, dev: b.dev, jt, ck: 1 }, b.ip); if (s !== 200) throw new Error('pair/join ' + s);
  b.token = r.token;
  return [a, b];
}
const as = (d, extra) => Object.assign({ pair: d.pair, dev: d.dev, token: d.token }, extra || {});
const send = (d, body) => post('/msg/send', as(d, { body }), d.ip);

// 1) Ablage je Paar nach Zeichen: drei Nachrichten mit je 8.000 Zeichen bei 20.000 erlaubten → die älteste fällt raus
const [A, B] = await newPair();
const big = (c) => c.repeat(8000);
for (const c of ['x', 'y', 'z']) { const [s] = await send(A, big(c)); ok(s === 200, 'große Nachricht ' + c + ' angenommen'); }
let [s, r] = await post('/msg/pull', as(B), B.ip);
ok(s === 200 && r.messages.length === 2 && r.messages[0].body[0] === 'y' && r.messages[1].body[0] === 'z', 'Ablage je Paar begrenzt: älteste Nachricht entfernt, neueste bleiben (' + (r.messages || []).length + ')');

// 2) Nachrichten je Absender und Tag (6): drei schon verbraucht, drei weitere gehen, die siebte nicht
for (let i = 0; i < 3; i++) { [s] = await send(A, 'kurz' + i); ok(s === 200, 'Nachricht ' + (4 + i) + ' von derselben Adresse angenommen'); }
[s, r] = await send(A, 'zu viel');
ok(s === 429 && r.error === 'limit', '7. Nachricht am Tag von derselben Adresse gebremst');
// 3) Alle zusammen je Tag (10): von einer anderen Adresse gehen noch vier, dann ist Schluss
for (let i = 0; i < 4; i++) { [s] = await send(B, 'b' + i); ok(s === 200, 'andere Adresse: Nachricht ' + (i + 1) + ' angenommen'); }
[s, r] = await send(B, 'b5');
ok(s === 429 && r.error === 'later', 'Tagesgrenze für alle zusammen greift');
[s, r] = await post('/msg/pull', as(A), A.ip);
ok(s === 200 && r.messages.length === 4, 'abgelehnte Nachrichten wurden nicht abgelegt (' + (r.messages || []).length + ')');

// 4) Decks je Gerät (3 Familien) und Aufräumen alter Tages-Decks
const H = Array.from({ length: 5 }, () => rnd(12));
for (const d of ['aaa', 'bbb', 'ccc']) { [s] = await post('/match/put', as(A, { deck: d, hashes: H }), A.ip); ok(s === 200, 'Deck ' + d + ' abgelegt'); }
[s, r] = await post('/match/put', as(A, { deck: 'ddd', hashes: H }), A.ip);
ok(s === 429 && r.error === 'decks', '4. Deck-Familie desselben Geräts abgelehnt');
[s] = await post('/match/put', as(A, { deck: 'aaa', hashes: H }), A.ip);
ok(s === 200, 'vorhandenes Deck neu ablegen geht');
for (const d of ['bock_20261216', 'bock_20261217']) { [s] = await post('/match/put', as(B, { deck: d, hashes: H }), B.ip); ok(s === 200, 'Tages-Deck ' + d + ' abgelegt'); }
[s, r] = await post('/status', as(B), B.ip);
const decks = Object.keys(r.decks || {});
ok(s === 200 && decks.includes('bock_20261217') && !decks.includes('bock_20261216'), 'älteres Tages-Deck aufgeräumt (' + decks.join(', ') + ')');
// 5) Abgleich je Absender und Tag (8): A hat 4 durchgelassene Ablagen, vier weitere gehen, die neunte nicht
for (let i = 0; i < 4; i++) { [s] = await post('/match/put', as(A, { deck: 'bbb', hashes: H }), A.ip); ok(s === 200, 'Abgleich ' + (5 + i) + ' angenommen'); }
[s, r] = await post('/match/put', as(A, { deck: 'bbb', hashes: H }), A.ip);
ok(s === 429 && r.error === 'limit', '9. Abgleich am Tag von derselben Adresse gebremst');

// 6) Mitteilungs-Abo: gleiche Adresse zählt nicht, zwei neue je Tag
const ep = (n) => 'http://127.0.0.1:8799/ep' + n; /* lokal erlaubt (PUSH_ALLOW_LOCAL=1 in .dev.vars) */
[s] = await post('/push/sub', as(B, { endpoint: ep(1) }), B.ip); ok(s === 200, 'Abo 1 angelegt');
[s] = await post('/push/sub', as(B, { endpoint: ep(1) }), B.ip); ok(s === 200, 'gleiche Adresse nochmal: ok, ohne neu zu schreiben');
[s] = await post('/push/sub', as(B, { endpoint: ep(2) }), B.ip); ok(s === 200, 'neue Adresse: angenommen');
[s, r] = await post('/push/sub', as(B, { endpoint: ep(3) }), B.ip);
ok(s === 429 && r.error === 'limit', 'dritte neue Adresse am Tag gebremst');

// 7) Minutenbremse (15 Lesezugriffe je Gerät und Minute) – Trennen bleibt immer möglich
const [C] = await newPair();
/* 24.12.2026: Der Dienst zählt je Uhr-Minute. Springt sie mitten in der Messung um, beginnt der Zähler neu und der Test wurde ohne Fehler im Dienst rot. */
const ruhigeMinute = async () => { const rest = 60000 - (Date.now() % 60000); if (rest < 10000) await new Promise((w) => setTimeout(w, rest + 200)); };
await ruhigeMinute();
let slowAt = 0; for (let i = 1; i <= 20 && !slowAt; i++) { [s, r] = await post('/status', as(C), C.ip); if (s === 429) slowAt = i; }
ok(slowAt === 16 && r.error === 'slow', 'Minutenbremse greift beim 16. Abruf (' + slowAt + ')');
[s] = await post('/pair/leave', as(C), C.ip);
ok(s === 200, 'Trennen trotz Minutenbremse möglich');
[s, r] = await post('/status', as(C), C.ip);
ok(s === 401, 'danach ist das Paar weg');

// 8) Fehlversuche ohne gültigen Zugang (5 je Absender und Minute): unbekanntes Paar und falscher Zugang zählen gleich, die Antwort verrät nichts.
//    Berechtigte Anfragen derselben Adresse zählen nicht mit und laufen weiter, Trennen mit gültigem Zugang auch.
const [D] = await newPair(), X = newIp(), same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
const wrong = (i) => (i % 2 ? { pair: 'ZZZZZZ', dev: rnd(), token: rnd(16) } : { pair: D.pair, dev: D.dev, token: rnd(16) });
let first401 = null, all401same = true; slowAt = 0;
for (let i = 1; i <= 11 && !slowAt; i++) {
  [s, r] = await post(i % 3 ? '/pair/leave' : '/status', wrong(i), X);
  if (s === 429) slowAt = i; else if (s === 401) { if (!first401) first401 = r; else if (!same(r, first401)) all401same = false; } else all401same = false;
}
ok(all401same && first401 && first401.error === 'auth', 'Fehlversuche: unbekanntes Paar und falscher Zugang bekommen dieselbe Antwort (401 auth)');
ok(slowAt >= 6 && r.error === 'slow', 'Fehlversuche je Absender gebremst ab dem 6. in der Minute (' + slowAt + ')');
const [s1, r1] = await post('/pair/leave', wrong(1), X), [s2, r2] = await post('/pair/leave', wrong(2), X);
ok(s1 === 429 && s2 === 429 && same(r1, r2), 'gebremst: unbekanntes Paar und falscher Zugang weiter gleich (429 slow)');
[s, r] = await post('/pair/leave', wrong(1), newIp());
ok(s === 401, 'andere Adresse: nicht gebremst');
[s, r] = await post('/status', as(D), X);
ok(s === 200, 'berechtigte Abfrage von derselben Adresse läuft weiter');
[s, r] = await post('/pair/leave', as(D), X);
ok(s === 200 && r.ok === true, 'Trennen mit gültigem Zugang von derselben Adresse klappt');
[s, r] = await post('/status', as(D), newIp());
ok(s === 401, 'danach ist das Paar weg');

console.log(fail ? '\n' + fail + ' Prüfung(en) fehlgeschlagen' : '\nAlles grün');
process.exit(fail ? 1 : 0);
