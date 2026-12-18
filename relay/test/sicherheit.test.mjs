// Sicherheitstest (3.48.0) gegen den lokalen Dienst: node relay/test/sicherheit.test.mjs [http://localhost:8787]
// Vorher: npx wrangler d1 migrations apply schmetterlingsfutter --local --config relay/wrangler.jsonc
//         npx wrangler dev --config relay/wrangler.jsonc --port 8787 --ip 127.0.0.1 --var DEV:1
// Prüft: Beitritt nur mit Nachweis und nur mit einer App, die erst fragt (3.75.0), neue Kopplung nur zu Einladungen aus einer App, die erst fragt
// (Nachbesserung 2), bestehende Paare weiter gültig, ohne Zugang überall dieselbe Antwort (Nachbesserung 3), beim Beitritt vor gültigem Nachweis
// immer dieselbe Antwort (Nachbesserung 4), Bremsen bei Paar-Anlage, Beitritt
// und Umzug, keine internen Fehlertexte,
// CORS nur für erlaubte Adressen. Für „bestehende Paare“ legt der Test ein altes, verbundenes Paar direkt in der lokalen Datenbank an:
// D1_CMD (Vorgabe: npx wrangler d1 execute schmetterlingsfutter --local, im Ordner relay/ ausführen).
import { execSync } from 'node:child_process';
const D1_CMD = process.env.D1_CMD || 'npx wrangler d1 execute schmetterlingsfutter --local';
const BASE = process.argv[2] || 'http://localhost:8787';
const rnd = (n = 16) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => x.toString(16).padStart(2, '0')).join('');
let ipN = 0; const ip = () => '10.9.' + Math.floor(Math.random() * 250) + '.' + (++ipN % 250);
const post = async (p, b, from) => {
  const r = await fetch(BASE + p, { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': from || ip() }, body: JSON.stringify(b) });
  return [r.status, await r.json().catch(() => ({}))];
};
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };

// 1) Neues Paar mit Nachweis: Beitritt ohne / mit falschem / mit richtigem Nachweis
const jt = rnd(16);
let [s, r] = await post('/pair/new', { dev: rnd(), jt, ck: 1 });
ok(s === 200 && r.pair, 'Paar mit Nachweis angelegt');
const pair = r.pair;
/* Nachbesserung 4 (Zweitprüfung Runde 4, 18.12.2026): vor gültigem Nachweis immer dieselbe Antwort wie für eine unbekannte Kennung */
let rNone; [s, rNone] = await post('/pair/join', { pair: 'ZZZZZZ', dev: rnd(), jt: rnd(16), ck: 1 });
ok(s === 404 && rNone.error === 'unknown', 'Beitritt zu unbekannter Kennung: 404 unknown');
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
[s, r] = await post('/pair/join', { pair, dev: rnd(), ck: 1 });
ok(s === 404 && same(r, rNone), 'Beitritt ohne Nachweis abgelehnt – dieselbe Antwort wie bei unbekannter Kennung (vorher 426 update)');
[s, r] = await post('/pair/join', { pair, dev: rnd(), jt: 'kaputt', ck: 1 });
ok(s === 404 && same(r, rNone), 'Beitritt mit kaputtem Nachweis: dieselbe Antwort');
[s, r] = await post('/pair/join', { pair, dev: rnd(), jt: rnd(16), ck: 1 });
ok(s === 404 && same(r, rNone), 'Beitritt mit falschem Nachweis abgelehnt (verrät nicht, dass es das Paar gibt)');
[s, r] = await post('/pair/join', { pair, dev: rnd(), jt });
ok(s === 426 && /aktualisiere zuerst deine App/.test(r.error), 'Beitritt mit älterer App (ohne „Ist das dein Schatz?“) abgelehnt, Hinweis zum Aktualisieren');
[s, r] = await post('/pair/join', { pair: 'ZZZZZZ', dev: rnd(), jt });
ok(s === 426 && /aktualisiere zuerst deine App/.test(r.error), '… ohne zu verraten, ob es das Paar gibt');
[s, r] = await post('/pair/join', { pair, dev: rnd(), jt, ck: 1 });
ok(s === 200 && r.token, 'Beitritt mit richtigem Nachweis klappt');
[s, r] = await post('/pair/new', { dev: rnd(), jt: 'kaputt' });
ok(s === 400, 'kaputter Nachweis beim Anlegen abgelehnt');
[s, r] = await post('/pair/new', { dev: rnd(), ck: 1 });
ok(s === 400, 'Kennzeichen ohne Nachweis abgelehnt');
[s, r] = await post('/pair/new', { dev: rnd(), jt: rnd(16), ck: 2 });
ok(s === 400, 'unbekanntes Kennzeichen abgelehnt');

// 2) Nachbesserung 2: Einladung aus einer älteren App (ohne Kennzeichen) nimmt niemand mehr an
const jtOld = rnd(16), devA = rnd();
[s, r] = await post('/pair/new', { dev: devA, jt: jtOld });
ok(s === 200 && r.pair, 'ältere App kann weiter einen Code anlegen (sie zeigt ihn an)');
const oldPair = r.pair, oldTok = r.token;
[s, r] = await post('/pair/join', { pair: oldPair, dev: rnd(), jt: rnd(16), ck: 1 });
ok(s === 404 && r.error === 'unknown', 'falscher Nachweis: nichts verraten (404 wie immer)');
[s, r] = await post('/pair/join', { pair: oldPair, dev: rnd(), jt: jtOld, ck: 1 });
ok(s === 426 && r.error === 'inviter', 'Beitritt zu Einladung aus älterer App abgelehnt (inviter)');
[s, r] = await post('/msg/pull', { pair: oldPair, dev: devA, token: oldTok });
ok(s === 200 && r.old === true && r.joined === false, 'einladende App erfährt beim Abholen: Code stammt aus älterer App (old)');
// Nachweise sind 32 Hex-Zeichen: jeder 16. einer älteren App beginnt mit „c“ – darf nicht als Kennzeichen gelten
const jtOldC = 'c' + rnd(16).slice(1), devAC = rnd();
[s, r] = await post('/pair/new', { dev: devAC, jt: jtOldC });
const oldPairC = r.pair, oldTokC = r.token;
[s, r] = await post('/pair/join', { pair: oldPairC, dev: rnd(), jt: jtOldC, ck: 1 });
ok(s === 426 && r.error === 'inviter', 'ältere Einladung mit Nachweis „c…“: ebenso inviter (nicht mit Kennzeichen verwechselt)');
[s, r] = await post('/msg/pull', { pair: oldPairC, dev: devAC, token: oldTokC });
ok(s === 200 && r.old === true, '… und die einladende App erfährt old (holt neuen Code)');
[s, r] = await post('/pair/new', { dev: rnd() });
const oldest = r.pair;
[s, r] = await post('/pair/join', { pair: oldest, dev: rnd(), ck: 1 });
ok(s === 404 && same(r, rNone), 'Einladung ganz ohne Nachweis (vor 3.48.0) ebenso abgelehnt – dieselbe Antwort wie unbekannt (vorher 426 inviter)');
[s, r] = await post('/pair/join', { pair: oldest, dev: rnd(), jt: rnd(16), ck: 1 });
ok(s === 404 && same(r, rNone), '… auch mit irgendeinem Nachweis');
[s, r] = await post('/msg/pull', { pair, dev: rnd(), token: rnd() });
ok(s === 401, 'Abholen mit falschem Zugang weiter 401');

// 3) Gekennzeichnete Einladung: kein old, nach dem Beitritt verbunden
const jtNew = rnd(16), devN = rnd();
[s, r] = await post('/pair/new', { dev: devN, jt: jtNew, ck: 1 });
const newPair = r.pair, newTok = r.token;
[s, r] = await post('/msg/pull', { pair: newPair, dev: devN, token: newTok });
ok(s === 200 && !r.old && r.joined === false, 'neue Einladung: kein old, noch nicht verbunden');
const devB = rnd();
[s, r] = await post('/pair/join', { pair: newPair, dev: devB, jt: jtNew, ck: 1 });
ok(s === 200 && r.token, 'Beitritt zu neuer Einladung klappt');
[s, r] = await post('/pair/join', { pair: newPair, dev: devB, jt: jtNew, ck: 1 });
ok(s === 200 && r.token, 'dasselbe Handy kann erneut beitreten (z. B. Antwort ging verloren)');
const bTok = r.token; /* der neue Zugang gilt, der alte nicht mehr */
[s, r] = await post('/msg/pull', { pair: newPair, dev: devN, token: newTok });
ok(s === 200 && r.joined === true && !r.old, 'einladende App sieht: verbunden');

// 4) Bestehende Paare aus der Zeit vor dem Update (ohne Kennzeichen, schon verbunden) laufen weiter
const lp = 'L' + Array.from(crypto.getRandomValues(new Uint8Array(5)), (x) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[x % 31]).join('');
const la = rnd(), lat = rnd(16), lb = rnd(), lbt = rnd(16), ljt = rnd(16);
execSync(D1_CMD + ' --command "INSERT INTO pairs (id, created, a_dev, a_tok, b_dev, b_tok, last_seen, jt) VALUES (\'' + lp + '\', ' + Date.now() + ', \'' + la + '\', \'' + lat + '\', \'' + lb + '\', \'' + lbt + '\', ' + Date.now() + ', \'' + ljt + '\')"', { stdio: 'ignore' });
[s, r] = await post('/msg/send', { pair: lp, dev: la, token: lat, body: 'eA.eA' });
ok(s === 200, 'bestehendes Paar (ohne Kennzeichen): Senden klappt');
[s, r] = await post('/msg/pull', { pair: lp, dev: lb, token: lbt });
ok(s === 200 && r.joined === true && !r.old && (r.messages || []).length === 1, 'bestehendes Paar: Abholen klappt, kein old');
[s, r] = await post('/pair/join', { pair: lp, dev: lb, jt: ljt, ck: 1 });
ok(s === 200 && r.token, 'bestehendes Paar: dasselbe Handy darf erneut beitreten');
[s, r] = await post('/pair/join', { pair: lp, dev: rnd(), jt: ljt, ck: 1 });
ok(s === 409 && r.error === 'full', 'bestehendes Paar: drittes Handy mit dem Code bleibt draußen');
[s, r] = await post('/pair/join', { pair: lp, dev: rnd(), jt: rnd(16), ck: 1 });
ok(s === 404 && same(r, rNone), 'bestehendes Paar: ohne den Code nur „unbekannt“ – kein „full“, das die Kennung verrät');
/* Paar aus der Zeit vor 3.48.0 (ohne Nachweis), schon verbunden: vorher 409 full für jeden, der die Kennung rät */
const lq = 'N' + lp.slice(1), lqa = rnd(), lqat = rnd(16);
execSync(D1_CMD + ' --command "INSERT INTO pairs (id, created, a_dev, a_tok, b_dev, b_tok, last_seen, jt) VALUES (\'' + lq + '\', ' + Date.now() + ', \'' + lqa + '\', \'' + lqat + '\', \'' + rnd() + '\', \'' + rnd(16) + '\', ' + Date.now() + ', NULL)"', { stdio: 'ignore' });
[s, r] = await post('/pair/join', { pair: lq, dev: rnd(), jt: rnd(16), ck: 1 });
ok(s === 404 && same(r, rNone), 'verbundenes Paar ohne Nachweis (vor 3.48.0): Beitritt sagt nur „unbekannt“ (vorher full)');
[s, r] = await post('/msg/send', { pair: lq, dev: lqa, token: lqat, body: 'eA.eA' });
ok(s === 200, '… und läuft weiter (Senden klappt)');

const lpC = 'M' + lp.slice(1), lbC = rnd(), ljtC = 'c' + rnd(16).slice(1);
execSync(D1_CMD + ' --command "INSERT INTO pairs (id, created, a_dev, a_tok, b_dev, b_tok, last_seen, jt) VALUES (\'' + lpC + '\', ' + Date.now() + ', \'' + rnd() + '\', \'' + rnd(16) + '\', \'' + lbC + '\', \'' + rnd(16) + '\', ' + Date.now() + ', \'' + ljtC + '\')"', { stdio: 'ignore' });
[s, r] = await post('/pair/join', { pair: lpC, dev: lbC, jt: ljtC, ck: 1 });
ok(s === 200 && r.token, 'bestehendes Paar mit Nachweis „c…“: dasselbe Handy darf erneut beitreten');

// 5) Ohne gültigen Zugang überall dieselbe Antwort (Nachbesserung 3): falscher Zugang, unbekanntes oder schon getrenntes Paar → 401 auth.
//    Vorher (Nachbesserung 2) hieß „Paar weg“ beim Trennen 200 gone – daran ließ sich ohne Zugang erkennen, welche Kennungen vergeben sind.
let r401; [s, r401] = await post('/pair/leave', { pair: newPair, dev: devB, token: rnd(16) });
ok(s === 401 && r401.error === 'auth', 'Trennen mit falschem Zugang: 401, Paar bleibt');
[s, r] = await post('/msg/pull', { pair: newPair, dev: devN, token: newTok });
ok(s === 200, '… Paar besteht weiter');
[s, r] = await post('/pair/leave', { pair: 'ZZZZZZ', dev: devB, token: bTok });
ok(s === 401 && same(r, r401), 'Trennen eines unbekannten Paars: genau dieselbe Antwort wie bei falschem Zugang');
[s, r] = await post('/status', { pair: 'ZZZZZZ', dev: devB, token: bTok });
ok(s === 401 && same(r, r401), 'Abfrage eines unbekannten Paars: dieselbe Antwort');
[s, r] = await post('/pair/leave', { pair: newPair, dev: devB, token: bTok });
ok(s === 200 && r.ok === true && !('gone' in r), 'Trennen mit richtigem Zugang: gelöscht');
[s, r] = await post('/pair/leave', { pair: newPair, dev: devN, token: newTok });
ok(s === 401 && same(r, r401), 'zweites Trennen (Schatz war schneller): kein Erfolg, dieselbe Antwort wie bei falschem Zugang');
[s, r] = await post('/msg/pull', { pair: newPair, dev: devN, token: newTok });
ok(s === 401 && same(r, r401), 'danach: Abholen 401 (die App zeigt „getrennt“)');

// 6) Bremsen je Absender
const me = ip();
let last = 0; for (let i = 0; i < 21; i++) { [last] = await post('/pair/new', { dev: rnd() }, me); }
ok(last === 429, 'Paar-Anlage: 21. Versuch am Tag von derselben Adresse gebremst');
const me2 = ip();
for (let i = 0; i < 31; i++) { [last] = await post('/pair/join', { pair: 'ZZZZZZ', dev: rnd(), ck: 1 }, me2); }
ok(last === 429, 'Beitritt: 31. Versuch am Tag von derselben Adresse gebremst (Raten unmöglich)');

// 7) Umzug: Bremse je Absender
const me3 = ip(); const blob = new Uint8Array(1000);
const put = async () => (await fetch(BASE + '/umzug/put', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'CF-Connecting-IP': me3 }, body: blob })).status;
for (let i = 0; i < 11; i++) last = await put();
ok(last === 429, 'Umzug: 11. Ablage am Tag von derselben Adresse gebremst');

// 8) Keine internen Fehlertexte, CORS
[s, r] = await post('/status', { pair: 'ABCDEF', dev: rnd(), token: rnd() });
ok(s === 401 && !('detail' in r), 'Fehlerantwort ohne interne Details');
const h = await fetch(BASE + '/health', { headers: { Origin: 'https://boese.example' } });
ok(h.headers.get('access-control-allow-origin') !== 'https://boese.example', 'fremde Webseite bekommt keine CORS-Freigabe');
const h2 = await fetch(BASE + '/health', { headers: { Origin: 'https://app.schmetterlingsfutter.de' } });
ok(h2.headers.get('access-control-allow-origin') === 'https://app.schmetterlingsfutter.de', 'App-Adresse bekommt CORS-Freigabe');

console.log(fail ? '\n' + fail + ' Fehler' : '\nAlles gut');
process.exit(fail ? 1 : 0);
