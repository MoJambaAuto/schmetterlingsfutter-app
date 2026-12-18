// Sicherheits-Update 3.75.0 (Fachprüfung und Zweitprüfung 17.12.2026): Browser-Handys gegen den lokalen Relay, erfundene Paare.
// Dienst: braucht die Änderungen vom 17.12.2026 (Beitritt nur mit ck: 1), Patch im Projektordner schmetterlingsfutter/pruefung-2026-12-17.
// Vorher: cd relay && npx wrangler d1 migrations apply schmetterlingsfutter --local && npx wrangler dev --port 8787 --ip 127.0.0.1 --var DEV:1
//         Zähler leeren (lokal höchstens 20 neue Paare je Tag): npx wrangler d1 execute schmetterlingsfutter --local --command "DELETE FROM buehne_rate"
// Start:  RELAY_DIR=<Ordner relay/> node test/sicherheit-e2e.mjs   APP_ROOT=<Ordner> prüft eine andere Fassung. OLD_ROOT=<Ordner> = alte App für die Mischpaare
//         (ohne Angabe: 3.74.1 aus dem Repo, git archive c497063). Die alte App läuft unter /old/ auf demselben Server.
// Prüft:  B9  Kopplungs-Link neutral; beide Handys fragen „Ist das dein Schatz?“ (Text je nach Rolle) und teilen erst danach Daten,
//             Geburtstag, Vorlieben, Pronomen, Futterstand; „Nein“ auf jeder Seite trennt; weggetippte Frage über die Startseite;
//             alte App darf nicht mehr beitreten (Dienst verlangt das Update); Einladung aus der alten App nimmt niemand an, nach dem Update
//             holt die App von selbst einen neuen Code (Nachbesserung 2); offener Code aus der alten App ebenso; vor dem Ja keine Botschaft und
//             kein Gleichklang über zwei Handys; bestehende Paare nach dem Update ohne Frage (auch wenn nur einer aktualisiert);
//             Spielarten-Frage vorher beantwortet; schon benutzter Code sagt, was zu tun ist.
//         Nachbesserung 3: vor dem eigenen Ja verlässt ein Hallo das Handy nur mit Vorname, Antwort-Kennzeichen und Spielarten;
//             Lesebestätigungen und Reaktionen gehen erst nach dem eigenen Ja raus (beide Rollen, Neustart dazwischen), bei „Nein“
//             verwirft die App sie, eine neue Verbindung (als Einladende und als Beitretende) bekommt nichts davon.
//         MV-04 Trennen ohne Netz: Auftrag gemerkt (ohne Geheimnis), Hinweis auf der Startseite, online nachgeholt (online-Ereignis, Neustart);
//             Dienst gestört (503) und ungeklärte Ablehnung (403): nicht als gelöscht gemeldet; Schatz war schneller: kein „gelöscht“,
//             sondern „Der Dienst kennt diese Verbindung nicht mehr“ (Nachbesserung 3, sofort und beim Nachholen);
//             Speicher voll: Verbindung bleibt + ehrliche Meldung; „Alles löschen“ legt den Auftrag danach ab; Speicher dauerhaft gesperrt:
//             ehrliche Meldung statt still neu laden, nachgeholt sobald online; danach neu koppeln. Nachbesserung 3: verweigert der
//             Browser das Entfernen, sagt „Alles löschen“ das, statt „gelöscht“ zu melden.
//         Nachbesserung 4: eine Sicherung trägt keine offenen Lesebestätigungen und Reaktionen mit, beim Einspielen (auch einer älteren)
//             verwirft die App sie – die bestehende Verbindung bekommt nichts davon; trennt der Schatz (401 beim Abholen), verwirft die App
//             die offenen, eine neue Verbindung bekommt nichts; „Alles löschen“ lädt nur bei bestätigtem Löschen still neu – kennt der
//             Dienst die Verbindung nicht mehr oder steht die Bestätigung aus, sagt die App das (neutral: kein „gelöscht“).
//             Eigene Gegenprobe: Spiele über zwei Handys gehören zu ihrer Verbindung – vor dem eigenen Ja bleibt der Spielraum zu, beim
//             Trennen enden laufende Spiele hier (kein liegengebliebener Zug geht an eine neue Verbindung), eine neue Verbindung bekommt
//             weder per Postfach noch per Spielraum ein Spiel der früheren; Sicherungen nur mit beendeten Spielen; ältere Versionen: beim Start
//             enden Spiele, die vor der bestehenden Verbindung begannen.
//         Nachbesserung 5: Spielstände älterer Versionen ohne Kennung der Verbindung – Spiele, die 5, 10 oder 11 Minuten vor der Verbindung,
//             ohne Beginnzeit oder in den ersten 10 Minuten danach begannen, enden beim Start hier; ein beendetes Spiel einer früheren
//             Verbindung mit wartendem Schlusszug geht nicht raus; ein Spiel mit fremder Kennung endet, ein Zug dazu ändert nichts; nichts
//             davon geht per Postfach oder Spielraum raus, kein Einsatz verlässt das Handy. Unveränderte Verbindung: ein Spiel mit ihrer
//             Kennung läuft weiter (Spielraum, wartender Schlusszug geht raus); neue Spiele tragen die Kennung (Anlegen und Empfangen); fehlt
//             die Zeit der Verbindung, gilt kein Altbestand als eindeutig – auch nicht, wenn er erst während des Laufs auftaucht.
//         Nachbesserung 6: Uhrzeiten sind kein Nachweis – auch ein Spiel ohne Kennung, das nach der Uhr eindeutig nach Beginn der
//             Verbindung begann (Geräteuhr ging beim alten Spiel vor und wurde korrigiert), endet beim Start hier, sein wartender
//             Schlusszug geht nicht raus. Wartende Sendungen bleiben an ihre Verbindung gebunden: wechselt die Verbindung, während ein
//             Live-Stand oder eine Zuschauen-Meldung noch wartet, geht nichts davon an die neue; bei unveränderter Verbindung gehen sie raus.
//         B5  Spielstände mit HTML, fremder Spielart oder Kennung werden verworfen; ein echter Spielstand kommt weiter an.
import { createRequire } from 'node:module'; import http from 'node:http'; import { readFile, mkdtemp } from 'node:fs/promises'; import path from 'node:path';
import os from 'node:os'; import { execSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.env.APP_ROOT || path.resolve(import.meta.dirname, '..'), PORT = +(process.env.PORT || 8010), RELAY = 'http://localhost:8787';
let OLD_ROOT = process.env.OLD_ROOT;
if (!OLD_ROOT) { OLD_ROOT = await mkdtemp(path.join(os.tmpdir(), 'sf-alt-')); execSync('git -C "' + path.resolve(import.meta.dirname, '..') + '" archive c497063 | tar -x -C "' + OLD_ROOT + '"'); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };
const srv = http.createServer(async (q, r) => {
  try {
    let f = decodeURIComponent(q.url.split('?')[0]), base = ROOT;
    if (f.startsWith('/old/')) { base = OLD_ROOT; f = f.slice(4); }
    if (f === '/') f = '/index.html';
    const d = await readFile(path.join(base, path.normalize(f)));
    r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d);
  } catch (e) { r.writeHead(404); r.end(); }
}).listen(PORT);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* Der Dienst lässt je Adresse höchstens 20 neue Paare und 30 Beitritte am Tag zu; alle Test-Handys kommen von derselben Adresse.
   Mit RELAY_DIR (Ordner relay/ mit der lokalen Datenbank) leert der Test den Zähler zwischen den Abschnitten selbst. */
const RELAY_DIR = process.env.RELAY_DIR;
const resetRate = () => { if (RELAY_DIR) execSync((process.env.D1_CMD || 'npx wrangler d1 execute schmetterlingsfutter --local') + ' --command "DELETE FROM buehne_rate"', { cwd: RELAY_DIR, stdio: 'ignore' }); };
if (!RELAY_DIR) console.log('Hinweis: ohne RELAY_DIR greift nach 20 Kopplungen die Tagesbremse des Dienstes.');
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const errors = [];
const browser = await chromium.launch();

/* Handy mit fertig eingerichteter App (keine Einführung, kein „Neu“-Fenster). Jeder Kontext hat seinen eigenen Speicher. */
async function phone(name, host, seed, o = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', isMobile: true });
  const page = await ctx.newPage();
  await page.addInitScript((s) => { if (!localStorage.getItem('luzifer.v2')) localStorage.setItem('luzifer.v2', JSON.stringify(s));
    window.__toasts = []; document.addEventListener('DOMContentLoaded', () => { const t = document.getElementById('toast'); if (t) new MutationObserver(() => window.__toasts.push(t.textContent)).observe(t, { childList: true, characterData: true, subtree: true }); }); },
  Object.assign({ v: 2, onboarded: true, seenVersion: '9.9.9', g2help: { koenig: 1, wuerfel: 1, raupe: 1 } }, seed));
  page.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  page.on('dialog', (d) => { errors.push(name + ' Dialog: ' + d.message()); d.dismiss(); });
  const P = { name, host, ctx, page };
  await open(P, o.old, o.query);
  return P;
}
async function open(p, old, query) {
  await p.page.goto('http://' + p.host + ':' + PORT + (old ? '/old' : '') + '/index.html' + (query || ''));
  await p.page.waitForFunction(() => window.LZP && window.LZG2 && window.LZ, null, { timeout: 15000 });
}
const ev = (p, fn, arg) => p.page.evaluate(fn, arg);
const sheetText = (p) => ev(p, () => { const m = document.getElementById('modal'); return m && m.classList.contains('open') ? document.getElementById('sheet').innerText : ''; });
const click = (p, sel) => ev(p, (s) => { const b = document.querySelector(s); if (b) b.click(); return !!b; }, sel);
const state = (p) => ev(p, () => JSON.parse(localStorage.getItem('luzifer.v2') || '{}'));
const toasts = (p) => ev(p, () => window.__toasts.join(' | '));
const pull = async (p) => { await ev(p, () => LZP.pull(true)); await sleep(350); };
async function until(f, ms = 4000) { const t = Date.now(); for (;;) { const v = await f(); if (v || Date.now() - t > ms) return v; await sleep(150); } }
const asked = (p) => until(async () => /Ist das dein Schatz\?/.test(await sheetText(p)) && sheetText(p), 3000);
const relayStatus = async (part, dev) => (await fetch(RELAY + '/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pair: part.pair, dev, token: part.token }) })).status;
const devOf = (p) => ev(p, () => LZP.devId());
async function code(X) { return ev(X, async () => { await LZP.createPair(); return decodeURIComponent(LZP.pairLink().split('pair=')[1]); }); }
/* Koppeln und – wo die App fragt – auf beiden Seiten bestätigen */
async function pairUp(X, Y) {
  const c = await code(X);
  await ev(Y, (k) => LZP.doJoin(k), c); await sleep(600);
  await pull(X); await sleep(400); await pull(Y); await sleep(500);
  for (const Z of [X, Y]) if (await asked(Z)) { await click(Z, '#sheet [data-yes]'); await sleep(900); }
  await pull(X); await pull(Y); await sleep(300);
}
const noData = (s) => !s.anniversary && !s.partnerBirthday && !(s.partnerLikes || []).length;

/* ---------- B9: neu ↔ neu, beide bestätigen ---------- */
const A = await phone('A', 'localhost', { sender: 'Alex', receiver: 'Bea', emojiS: '🐰', emojiR: '🌸', myBirthday: '1990-02-02', myLikes: ['kochen', 'kaffee'] });
const c1 = await code(A);
ok((await state(A)).partner.check === 1, 'wer den Code erzeugt, muss später auch bestätigen');
const B = await phone('B', '127.0.0.1', { sender: 'Bea', receiver: 'Alex', anniversary: '2020-05-17', myBirthday: '1991-03-03', myLikes: ['sport'] }, { query: '?pair=' + encodeURIComponent(c1) });
await sleep(900);
const offer = await sheetText(B);
ok(/Verbindungs-Code geöffnet/.test(offer) && /Verbinde nur, wenn ihn Alex/.test(offer), 'Link-Angebot neutral: „Verbinde nur, wenn ihn Alex dir geschickt hat“');
await click(B, '#sheet [data-ok]'); await sleep(1200);
ok((await state(B)).partner && (await state(B)).partner.check === 1, 'nach dem Beitritt: Bestätigung offen');
await pull(A);
let sa = await state(A);
ok(sa.partner.name === 'Bea' && noData(sa), 'A kennt nur den Namen, nichts von B übernommen');
let qa = await asked(A);
ok(qa && /Verbunden mit Bea/.test(qa) && /wenn dein Schatz den Code gerade geöffnet hat/.test(qa), 'A (hat den Code verschickt) wird gefragt, Text passend zur Rolle');
ok(await ev(A, () => LZP.send({ t: 'hello', name: 'Alex', reply: true, food: 5 }).then(() => 'raus', (e) => e.code)) === 'check', 'vor dem Ja: Futterstand wird zurückgehalten');
/* Nachbesserung 2: vor dem eigenen Ja geht auch keine Botschaft raus – stattdessen kommt die Frage */
await ev(A, () => LZ.closeSheet());
ok(await ev(A, () => LZP.send({ t: 'msg', text: 'Geheimnis vor dem Ja' }).then(() => 'raus', (e) => e.code)) === 'check' && !!(await asked(A)), 'vor dem Ja: Botschaft bleibt hier, die App fragt „Ist das dein Schatz?“');
ok(await ev(A, () => LZP.send({ t: 'game', g: 'story', id: 'x1', op: 'add', n: 0, text: 'Es war einmal' }).then(() => 'raus', (e) => e.code)) === 'check', 'vor dem Ja: auch kein Spielzug');
await ev(A, () => LZ.closeSheet());
const deckId = await ev(A, () => LUZIFER_DATA.decks.find((d) => !d.adult && !d.local && !d.common).id);
await ev(A, (d) => LZP.playDeck(d), deckId); await sleep(400);
ok(await ev(A, () => !document.querySelector('[data-mode="relay"]') && /Erst du, dann/.test(document.body.innerText)), 'vor dem Ja: Gleichklang nur an einem Handy, keine Antworten an den Dienst');
await ev(A, () => { try { LZP.closeMatch(); } catch (e) {} }); await sleep(200);
await pull(B);
let sb = await state(B);
const h = sb.partner.held || {};
ok(h.name === 'Alex' && !h.dates && !h.likes && !('pron' in h) && !('food' in h), 'Antwort von A trägt nur Namen und Spielarten (keine Daten, Vorlieben, Pronomen)');
let qb = await asked(B);
ok(qb && /Verbunden mit Alex/.test(qb) && /wenn der Code von deinem Schatz kommt/.test(qb), 'B (hat den Code geöffnet) wird gefragt, Text passend zur Rolle');
/* Frage weggetippt: Startseite bietet sie wieder an */
await ev(A, () => { LZ.closeSheet(); LZP.renderAll(); });
const card = await ev(A, () => { const c = document.getElementById('partnerCard'); return c ? c.innerText : ''; });
ok(/Fast verbunden – ist Bea dein Schatz\?/.test(card), 'Startseite: „Fast verbunden – ist Bea dein Schatz?“');
await click(A, '#partnerCard [data-confirm]');
ok(!!(await asked(A)), '„Bestätigen“ öffnet die Frage wieder');
await ev(B, () => window.LZP.announce()); await sleep(400); /* Hallo mit Pronomen – darf vor der Bestätigung nur ohne Pronomen und Daten raus */
await pull(A); sa = await state(A);
ok(noData(sa) && !sa.partner.held.dates && !('pron' in sa.partner.held), 'auch spätere Hallos vor der Bestätigung tragen keine Daten');
/* Spielarten-Frage (Königsflug-Start) wird auch vor der Bestätigung beantwortet – ohne Daten */
await ev(A, () => { delete LZP.P().partner.g2k; LZ.save(); LZG2.askKinds(); }); await sleep(400); await pull(B); await sleep(500); await pull(A);
sa = await state(A);
ok(Array.isArray(sa.partner.g2k) && sa.partner.g2k.includes('koenig') && noData(sa), 'Spielarten-Frage vor der Bestätigung beantwortet, ohne Daten');
/* B bestätigt zuerst: B teilt, A übernimmt noch nichts und teilt selbst noch nichts */
await click(B, '#sheet [data-yes]'); await sleep(1200);
sb = await state(B);
ok(!sb.partner.check && !sb.partner.held, 'B: nach „Ja“ Bestätigung erledigt');
await pull(A); sa = await state(A);
ok(sa.partner.check === 1 && noData(sa), 'A hat noch nicht bestätigt: nichts von B übernommen');
await pull(B); sb = await state(B);
ok(!sb.partnerBirthday && !(sb.partnerLikes || []).length, 'B bekommt von A nichts, solange A nicht bestätigt hat');
/* schon benutzter Code: Hinweis, was zu tun ist */
const Z = await phone('Z', 'localhost', { sender: 'Zoe', receiver: 'Alex' });
await ev(Z, (k) => LZP.doJoin(k), c1); await sleep(400);
ok(/schon mit einem anderen Gerät verbunden.*neuen schicken/.test(await toasts(Z)), 'schon benutzter Code: „… sollte dein Schatz trennen und dir einen neuen schicken“');
await Z.ctx.close();
/* A bestätigt: beide Seiten übernehmen */
await click(A, '#sheet [data-yes]'); await sleep(1200);
sa = await state(A);
ok(!sa.partner.check && sa.anniversary === '2020-05-17' && sa.partnerBirthday === '1991-03-03' && (sa.partnerLikes || []).includes('sport'), 'A nach „Ja“: Jahrestag, Geburtstag und Vorlieben von B übernommen');
await pull(B); sb = await state(B);
ok(sb.partnerBirthday === '1990-02-02' && (sb.partnerLikes || []).join() === 'kochen,kaffee', 'B bekommt erst jetzt Geburtstag und Vorlieben von A');
ok(!JSON.stringify(sb).includes('Geheimnis vor dem Ja') && !JSON.stringify(sb).includes('Es war einmal'), 'die Botschaft und der Spielzug von vor dem Ja sind nie angekommen');
await ev(A, () => LZP.send({ t: 'msg', text: 'Jetzt darf ich' })); await sleep(300); await pull(B);
ok(JSON.stringify(await state(B)).includes('Jetzt darf ich'), 'nach dem Ja gehen Botschaften raus');
ok(!!(await until(async () => /noch nicht raus – bitte jetzt nochmal senden/.test(await toasts(A)), 4000)), 'nach dem Ja: Hinweis, dass die Botschaft von vorher nicht raus ist');
await ev(A, (d) => LZP.playDeck(d), deckId); await sleep(400);
ok(await ev(A, () => !!document.querySelector('[data-mode="relay"]')), 'nach dem Ja: Gleichklang über zwei Handys wieder möglich');
await ev(A, () => { try { LZP.closeMatch(); } catch (e) {} }); await sleep(200);

/* ---------- B9: „Nein“ auf der Seite, die den Code verschickt hat ---------- */
const C = await phone('C', 'localhost', { sender: 'Chris', receiver: 'Dana', myBirthday: '1985-05-05' });
const c2 = await code(C);
const D = await phone('D', '127.0.0.1', { sender: 'Dana', receiver: 'Chris', anniversary: '2019-01-01' });
await ev(D, (k) => LZP.doJoin(k), c2); await sleep(600);
await pull(C); await pull(D);
if (await asked(D)) { await click(D, '#sheet [data-yes]'); await sleep(1000); } /* D vertraut dem Code */
await pull(C);
ok(!!(await asked(C)), 'C wird gefragt');
const cpart = (await state(C)).partner, cdev = await devOf(C);
await click(C, '#sheet [data-no]'); await sleep(1200);
ok(!(await state(C)).partner && !JSON.stringify(await state(C)).includes('2019-01-01'), 'C sagt „Nein“: getrennt, Vorgemerktes von D verworfen');
ok(await relayStatus(cpart, cdev) === 401, 'beim Dienst gelöscht');
await pull(D);
const sd = await state(D);
ok(!sd.partner && !sd.partnerBirthday, 'D merkt die Trennung und hat von C nie etwas bekommen');

/* ---------- B9: „Nein“ auf der Seite, die den Code geöffnet hat ---------- */
const E = await phone('E', 'localhost', { sender: 'Eda', receiver: 'Fil', myBirthday: '1986-06-06' });
const c3 = await code(E);
const F = await phone('F', '127.0.0.1', { sender: 'Fil', receiver: 'Eda', anniversary: '2013-03-13' });
await ev(F, (k) => LZP.doJoin(k), c3); await sleep(600);
await pull(E); await pull(F);
ok(!!(await asked(F)), 'F wird gefragt');
const epart = (await state(E)).partner;
await click(F, '#sheet [data-no]'); await sleep(1200);
ok(!(await state(F)).partner, '„Nein, trennen“: F ist getrennt');
ok(await relayStatus(epart, await devOf(E)) === 401, 'beim Dienst gelöscht');
await pull(E);
ok(!(await state(E)).partner && noData(await state(E)) && !(await state(F)).partnerBirthday, 'keiner hat Daten des anderen bekommen');
for (const X of [C, D, E, F, Z]) await X.ctx.close().catch(() => {});

/* ---------- Nachbesserung 3: vor dem eigenen Ja nur erlaubte Hallo-Felder, Lesebestätigungen und Reaktionen erst danach ---------- */
resetRate();
/* Mitschnitt aller Sendungen eines Handys; entschlüsselt wird im Handy selbst (LZP.dec), solange die Verbindung besteht. */
const sentLog = (X) => { const bs = []; X.ctx.on('request', (q) => { if (q.method() === 'POST' && q.url().endsWith('/msg/send')) { try { bs.push(JSON.parse(q.postData() || '{}').body); } catch (e) {} } }); return bs; };
const opened = (X, bs) => ev(X, async (list) => { const r = []; for (const b of list) r.push(await LZP.dec(b)); return r; }, bs.splice(0));
const receiptsIn = (objs) => objs.filter((o) => o && ((Array.isArray(o.seen) && o.seen.length) || (Array.isArray(o.react) && o.react.length)));
const HELLO_OK = ['at', 't', 'name', 'reply', 'g2ask', 'g2k'];
/* Gekoppelt, beide gefragt; „first“ bestätigt und schreibt, „late“ (Rolle a = hat den Code verschickt, b = hat ihn geöffnet) noch nicht */
async function halfConfirmed(tag, roleLate, text) {
  const K = await phone('K' + tag, 'localhost', { sender: 'Kai', receiver: 'Lia', myBirthday: '1987-07-07', pron: 'er' });
  const L = await phone('L' + tag, '127.0.0.1', { sender: 'Lia', receiver: 'Kai', myBirthday: '1989-09-09' });
  const kc = await code(K);
  await ev(L, (k) => LZP.doJoin(k), kc); await sleep(600);
  await pull(K); await sleep(300); await pull(L); await sleep(300);
  const [first, late] = roleLate === 'a' ? [L, K] : [K, L];
  const log = sentLog(late);
  await asked(first); await click(first, '#sheet [data-yes]'); await sleep(900);
  await ev(late, () => LZ.closeSheet());
  const sent = await ev(first, (t) => LZP.send({ t: 'msg', text: t }).then(() => 'raus', (e) => e.code), text);
  await pull(late); await sleep(300);
  const got = await ev(late, (t) => { const m = LZP.P().inbox.find((x) => x.t === 'msg' && x.text === t); if (!m) return null; LZP.react(m, '❤️'); return { sat: !!m.sat, read: !!m.read }; }, text);
  await sleep(2500); /* flushSeen wartet 1,5 s */
  return { K, L, first, late, log, sent, got };
}
const outFor = async (X, text) => ((await state(X)).outbox || []).find((o) => o.text === text) || {};
const inFor = async (X, text) => ((await state(X)).inbox || []).find((m) => m.text === text) || {};
for (const roleLate of ['a', 'b']) {
  const who = roleLate === 'a' ? 'wer den Code verschickt hat' : 'wer den Code geöffnet hat';
  const text = 'Liest du das? (' + roleLate + ')';
  const { K, L, first, late, log, sent, got } = await halfConfirmed('r' + roleLate, roleLate, text);
  ok(sent === 'raus' && got && got.sat && got.read, who + ', noch ohne eigenes Ja: Botschaft des Gegenübers gelesen und mit ❤️ beantwortet');
  /* weitere Hallos vor dem Ja: nur erlaubte Felder, auch wenn ein Modul mehr mitgibt */
  await ev(late, () => { LZP.announce(); return LZP.send({ t: 'hello', name: 'Kai', pron: 'er', likes: ['kochen'], neu: 'irgendwas', re: { t: 'msg', text: 'x' } }).catch(() => {}); }); await sleep(600);
  ok(await ev(late, () => LZP.send({ t: 'hello', name: 'Kai', seen: [1] }).then(() => 'raus', (e) => e.code)) === 'check' && await ev(late, () => LZP.send({ t: 'hello', name: 'Kai', react: [[1, '❤️']] }).then(() => 'raus', (e) => e.code)) === 'check', who + ': Hallo mit Lesebestätigung oder Reaktion wird vor dem Ja abgewiesen');
  let objs = await opened(late, log);
  ok(objs.length >= 1 && objs.every((o) => o && Object.keys(o).every((k) => HELLO_OK.includes(k))), who + ': vor dem Ja nur Vorname, Antwort-Kennzeichen und Spielarten gesendet (' + objs.map((o) => o ? Object.keys(o).join('+') : 'nicht lesbar').join(' | ') + ')');
  ok(receiptsIn(objs).length === 0, who + ': vor dem Ja weder Lesebestätigung noch Reaktion gesendet');
  let mi = await inFor(late, text);
  ok(!mi.acked && mi.reactAcked === false, who + ': Lesebestätigung und Reaktion bleiben offen, nicht als zugestellt vermerkt');
  await pull(first); let mo = await outFor(first, text);
  ok(!mo.seen && !mo.react, 'Gegenüber sieht weder „gesehen“ noch ❤️');
  /* Neustart vor dem Ja: weiterhin nichts */
  await open(late); await sleep(2500);
  objs = await opened(late, log);
  ok(receiptsIn(objs).length === 0 && !!(await asked(late)), who + ': nach Neustart weiterhin nichts gesendet, Frage kommt wieder');
  await pull(first); mo = await outFor(first, text);
  ok(!mo.seen && !mo.react, '… Gegenüber sieht weiterhin nichts');
  /* eigenes Ja: jetzt gehen beide raus */
  await click(late, '#sheet [data-yes]'); await sleep(2800);
  objs = await opened(late, log);
  const rc = receiptsIn(objs);
  ok(rc.length >= 1 && rc.some((o) => (o.seen || []).length) && rc.some((o) => (o.react || []).some((x) => x[1] === '❤️')), who + ': nach dem eigenen Ja gehen Lesebestätigung und Reaktion raus');
  mi = await inFor(late, text);
  ok(mi.acked === true && mi.reactAcked === true, '… und gelten erst jetzt als zugestellt');
  await pull(first); await sleep(300); mo = await outFor(first, text);
  ok(mo.seen === true && mo.react === '❤️', 'Gegenüber sieht jetzt „gesehen“ und ❤️');
  await K.ctx.close().catch(() => {}); await L.ctx.close().catch(() => {});
}
/* „Nein“: offene Lesebestätigung und Reaktion verworfen, eine neue Verbindung bekommt nichts davon (als Einladende und als Beitretende) */
for (const roleLate of ['a', 'b']) {
  const who = roleLate === 'a' ? 'wer den Code verschickt hat' : 'wer den Code geöffnet hat';
  const text = 'Nur für dich (' + roleLate + ')';
  const { K, L, first, late, log, sent, got } = await halfConfirmed('n' + roleLate, roleLate, text);
  ok(sent === 'raus' && got && got.sat, who + ': Botschaft vor dem eigenen Ja gelesen und beantwortet');
  ok(receiptsIn(await opened(late, log)).length === 0, '… nichts davon gesendet');
  if (!(await asked(late))) { await ev(late, () => { LZ.closeSheet(); LZP.renderAll(); }); await click(late, '#partnerCard [data-confirm]'); }
  ok(!!(await asked(late)), who + ' wird gefragt');
  await click(late, '#sheet [data-no]'); await sleep(1200);
  const sl = await state(late);
  ok(!sl.partner && (sl.inbox || []).every((m) => !m.sat), who + ' sagt „Nein“: getrennt, offene Lesebestätigung und Reaktion verworfen (Verlauf bleibt)');
  ok(log.length === 0, '… beim „Nein“ ging keine Nachricht mehr raus');
  await pull(first); const mo = await outFor(first, text);
  ok(!(await state(first)).partner && !mo.seen && !mo.react, 'Gegenüber ist getrennt und hat weder „gesehen“ noch ❤️ bekommen');
  /* neue Verbindung mit einem dritten Handy – einmal lädt late ein, einmal tritt late bei */
  const M = await phone('M' + roleLate, '127.0.0.1', { sender: 'Mia', receiver: 'Kai' });
  if (roleLate === 'a') await pairUp(late, M); else await pairUp(M, late);
  await sleep(2500);
  const objs = await opened(late, log);
  ok(!!(await state(late)).partner && !(await state(late)).partner.check && receiptsIn(objs).length === 0, 'neue Verbindung (' + (roleLate === 'a' ? 'als Einladende' : 'als Beitretende') + ', beide bestätigt): keine alte Lesebestätigung oder Reaktion gesendet');
  ok(await ev(late, () => LZP.P().inbox.filter((m) => m.sat && (!m.acked || m.reactAcked === false)).length) === 0, '… und keine mehr offen');
  for (const X of [K, L, M]) await X.ctx.close().catch(() => {});
}

/* ---------- Nachbesserung 4 (Zweitprüfung Runde 4): Sicherungen und Trennen durch den Schatz ---------- */
resetRate();
{
  const G = await phone('G4', 'localhost', { sender: 'Gil', receiver: 'Hana' }), H = await phone('H4', '127.0.0.1', { sender: 'Hana', receiver: 'Gil' });
  await pairUp(G, H);
  const log = sentLog(G);
  /* ältere Sicherung (vor Nachbesserung 4, aus einer früheren Verbindung): Posteingang mit offener Lesebestätigung und offener Reaktion */
  const t0 = Date.now();
  const backup = Object.assign({}, await state(G), { inbox: [
    { id: 'alt1', t: 'msg', text: 'Von früher', at: t0 - 864e5, read: true, sat: t0 - 864e5 - 5000, acked: false },
    { id: 'alt2', t: 'msg', text: 'Auch von früher', at: t0 - 8e7, read: true, sat: t0 - 8e7 - 5000, acked: true, react: '❤️', reactAcked: false }],
    /* dazu ein Spiel über zwei Handys aus jener Verbindung: nie angekündigt, Zug liegengeblieben (ginge als neues Spiel samt Einsatz raus) */
    games2: { simp4: { id: 'simp4', kind: 'wuerfel', mode: 'relay', mine: true, me: 'a', turn: 'b', n: 1, prize: 'Einsatz aus der Sicherung', created: t0 - 864e5, updated: t0 - 864e5,
      st: { card: { a: {}, b: {} }, dice: [3, 4, 5, 6, 1], held: [false, false, false, false, false], rolls: 0 }, unsent: true } } });
  delete backup.partner; delete backup.deviceId; delete backup.pendingPair;
  await G.page.setInputFiles('#fileImport', { name: 'sicherung.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await until(async () => /Sicherung einspielen/.test(await sheetText(G)), 3000);
  await Promise.all([G.page.waitForEvent('load', { timeout: 15000 }), click(G, '#sheet [data-ok]')]);
  await G.page.waitForFunction(() => window.LZP, null, { timeout: 15000 }); await sleep(2800);
  const sg = await state(G);
  ok(!!sg.partner && !sg.partner.check && sg.inbox.some((m) => m.text === 'Von früher') && sg.inbox.some((m) => m.react === '❤️') && sg.inbox.every((m) => !m.sat), 'ältere Sicherung eingespielt: Verbindung bleibt, Verlauf und eigene Reaktion bleiben, offene Lesebestätigung und Reaktion verworfen');
  const gi = (sg.games2 || {}).simp4 || {};
  ok(gi.ab && gi.turn === 'done' && !gi.unsent && gi.prize === 'Einsatz aus der Sicherung', '… laufendes Spiel über zwei Handys aus der Sicherung: hier beendet, nichts wartet aufs Senden');
  await ev(G, () => LZP.renderAll()); await sleep(2500);
  await ev(G, () => window.LZEZ && LZEZ.probe()); await sleep(1500); await pull(H); await ev(H, () => window.LZEZ && LZEZ.probe()); await sleep(1500);
  const sentG = await opened(G, log);
  ok(receiptsIn(sentG).length === 0, '… an die bestehende Verbindung geht keine alte Lesebestätigung oder Reaktion');
  ok(!sentG.some((o) => o && o.t === 'spiel') && !(await ev(H, () => !!LZG2.games().simp4)), '… und kein Spiel aus der Sicherung (weder Postfach noch Spielraum)');
  /* Sicherung erstellen, während eine Lesebestätigung offen ist: Sie kommt nicht mit */
  await ev(H, () => LZP.send({ t: 'msg', text: 'Noch ungelesen' })); await pull(G);
  ok(!!(await inFor(G, 'Noch ungelesen')).sat, 'neue Botschaft: Lesebestätigung offen (sat)');
  await ev(G, () => { LZG2.games().sexp4 = { id: 'sexp4', kind: 'wuerfel', mode: 'relay', mine: true, me: 'a', turn: 'b', n: 2, prize: '', created: Date.now(), updated: Date.now(), annc: 1,
    st: { card: { a: {}, b: {} }, dice: [2, 2, 3, 4, 6], held: [false, false, false, false, false], rolls: 0 } }; LZ.save(); });
  const [dl] = await Promise.all([G.page.waitForEvent('download', { timeout: 10000 }), click(G, '#btnExport')]);
  const exp = JSON.parse(await readFile(await dl.path(), 'utf8'));
  const eg = (exp.games2 || {}).sexp4 || {};
  ok(eg.ab && eg.turn === 'done' && !('unsent' in eg) && !(await ev(G, () => LZG2.games().sexp4.ab)), 'Sicherung erstellen: laufendes Spiel über zwei Handys darin nur beendet, auf dem Handy läuft es weiter');
  ok(Array.isArray(exp.inbox) && exp.inbox.some((m) => m.text === 'Noch ungelesen') && exp.inbox.every((m) => !('sat' in m)) && !('partner' in exp) && !('deviceId' in exp), 'Sicherung erstellen: Verlauf drin, aber weder Verbindung noch offene Lesebestätigungen');
  ok(!!(await inFor(G, 'Noch ungelesen')).sat, '… auf dem Handy selbst bleibt die offene Lesebestätigung (für die bestehende Verbindung)');

  /* Restrisiko 4: Trennt der Schatz, verwirft die App beim nächsten Abholen (401) die offenen – eine spätere Verbindung bekommt nichts */
  const J = await phone('J4', 'localhost', { sender: 'Jo', receiver: 'Ida' }), I = await phone('I4', '127.0.0.1', { sender: 'Ida', receiver: 'Jo' });
  await pairUp(J, I);
  const logJ = sentLog(J);
  await J.ctx.route('**/msg/send', (r) => r.abort()); /* Senden klappt gerade nicht: Lesebestätigung und Reaktion bleiben offen */
  await ev(I, () => LZP.send({ t: 'msg', text: 'Liest du das? (401)' })); await pull(J);
  await ev(J, () => { const m = LZP.P().inbox.find((x) => x.text === 'Liest du das? (401)'); if (m) LZP.react(m, '😂'); }); await sleep(2500);
  let mj = await inFor(J, 'Liest du das? (401)');
  ok(!!mj.sat && mj.read && !mj.acked && mj.reactAcked === false, 'Lesebestätigung und Reaktion offen (Senden schlug fehl)');
  await ev(I, () => LZP.leavePair()); await sleep(300);
  await J.ctx.unroute('**/msg/send');
  await pull(J); await sleep(500);
  const sj = await state(J); mj = (sj.inbox || []).find((m) => m.text === 'Liest du das? (401)') || {};
  ok(!sj.partner && mj.text && !mj.sat && mj.react === '😂', 'Schatz trennt (Dienst antwortet 401): hier getrennt, offene Lesebestätigung und Reaktion verworfen, Verlauf bleibt');
  logJ.splice(0);
  const N = await phone('N4', '127.0.0.1', { sender: 'Nea', receiver: 'Jo' });
  await pairUp(J, N); await sleep(2500);
  ok(!!(await state(J)).partner && !(await state(J)).partner.check && receiptsIn(await opened(J, logJ)).length === 0, '… eine neue Verbindung bekommt nichts davon');
  for (const X of [G, H, J, I, N]) await X.ctx.close().catch(() => {});
}

/* ---------- Nachbesserung 4 (eigene Gegenprobe): Spiele über zwei Handys gehören zu ihrer Verbindung ----------
   Vorher legte die App beim Öffnen des Spielraums jedes laufende Spiel dort ab – auch eines aus einer früheren Verbindung –, und die App
   eines neuen Gegenübers stellte es her („Spielstand wiederhergestellt“, samt Einsatz), schon vor „Ist das dein Schatz?“. */
resetRate();
{
  const wuerfel = (d) => ({ card: { a: {}, b: {} }, dice: d, held: [false, false, false, false, false], rolls: 0 });
  const K = await phone('K5', 'localhost', { sender: 'Kai', receiver: 'Lou' }), Lq = await phone('L5', '127.0.0.1', { sender: 'Lou', receiver: 'Kai' });
  await pairUp(K, Lq);
  /* laufendes Spiel mit L (im Spielraum abgelegt) und ein zweites, dessen Zug im Funkloch liegenblieb (nie angekündigt) */
  await K.ctx.route('**/msg/send', (r) => r.abort());
  await ev(K, (st) => { const gs = LZG2.games(), t = Date.now();
    gs.salt5 = { id: 'salt5', kind: 'wuerfel', mode: 'relay', mine: true, me: 'a', turn: 'b', n: 2, prize: 'Einsatz von früher', created: t, updated: t, st: st[0], annc: 1 };
    gs.sun5 = { id: 'sun5', kind: 'wuerfel', mode: 'relay', mine: true, me: 'a', turn: 'b', n: 1, prize: 'Liegengeblieben', created: t, updated: t, st: st[1], unsent: true };
    LZ.save(); }, [wuerfel([3, 4, 5, 6, 1]), wuerfel([1, 1, 2, 2, 6])]);
  await ev(K, () => LZP.leavePair()); await sleep(500); await K.ctx.unroute('**/msg/send');
  const gk = await ev(K, () => LZG2.games());
  ok(!(await state(K)).partner && gk.salt5.ab && gk.salt5.turn === 'done' && gk.sun5.ab && !gk.sun5.unsent, 'Trennen: laufende Spiele über zwei Handys enden hier, liegengebliebener Zug wird nicht mehr gesendet');
  /* neue Verbindung K ↔ M, noch niemand hat „Ja“ gesagt */
  const M = await phone('M5', '127.0.0.1', { sender: 'Mia', receiver: 'Kai' });
  const frames = []; K.page.on('websocket', (w) => { frames.push('open'); w.on('framesent', (f) => frames.push(String(f.payload).slice(0, 40))); });
  const logK = sentLog(K);
  const cM = await code(K); await ev(M, (k) => LZP.doJoin(k), cM); await sleep(800); await pull(K); await sleep(400);
  ok((await state(K)).partner.check && (await state(M)).partner.check, 'K und M gekoppelt, beide noch unbestätigt');
  await ev(K, () => window.LZEZ && LZEZ.probe()); await sleep(1500); await ev(M, () => window.LZEZ && LZEZ.probe()); await sleep(1500);
  ok(frames.length === 0, 'vor dem eigenen Ja öffnet die App den Spielraum nicht');
  ok(!(await ev(M, () => Object.keys(LZG2.games()).some((k) => k === 'salt5' || k === 'sun5'))), 'neue Verbindung (unbestätigt) bekommt kein Spiel der früheren');
  for (const Z of [K, M]) if (await asked(Z)) { await click(Z, '#sheet [data-yes]'); await sleep(900); }
  await pull(K); await pull(M); await sleep(300);
  ok(!(await state(K)).partner.check && !(await state(M)).partner.check, 'K und M haben beide bestätigt');
  await ev(K, () => window.LZEZ && LZEZ.probe()); await sleep(2000); await pull(M); await ev(M, () => window.LZEZ && LZEZ.probe()); await sleep(1500);
  const sentK = await opened(K, logK);
  ok(frames.includes('open') && !sentK.some((o) => o && o.t === 'spiel') && !(await ev(M, () => Object.keys(LZG2.games()).some((k) => k === 'salt5' || k === 'sun5'))), 'nach dem Ja: Spielraum offen, die neue Verbindung bekommt trotzdem kein Spiel der früheren (weder Postfach noch Spielraum)');
  /* ältere Versionen ließen Spiele einer früheren Verbindung laufen: Beim Start enden sie hier. Nachbesserung 6: Ein Spiel ohne Kennung
     endet immer (Uhrzeiten sind kein Nachweis; Nachbesserung 5 hatte eindeutig spätere noch übernommen) – das laufende Spiel der
     bestehenden Verbindung trägt darum ihre Kennung, wie jedes Spiel, das diese Version anlegt. */
  const since = Date.now() - 72e5, pairK = (await state(K)).partner.pair;
  await ev(K, (a) => { const gs = LZG2.games(); LZ.S.partner.since = new Date(a.since).toISOString();
    gs.sleg5 = { id: 'sleg5', kind: 'wuerfel', mode: 'relay', mine: true, me: 'a', turn: 'b', n: 3, prize: 'Aus älterer Version', created: a.since - 864e5, updated: a.since - 864e5, st: a.st[0], annc: 1 };
    gs.snow5 = { id: 'snow5', kind: 'wuerfel', mode: 'relay', mine: true, me: 'a', turn: 'b', n: 2, prize: '', created: a.since + 36e5, updated: Date.now(), st: a.st[1], annc: 1, pair: a.pair };
    LZ.save(); }, { since, pair: pairK, st: [wuerfel([6, 6, 5, 4, 3]), wuerfel([2, 3, 4, 5, 6])] });
  await K.page.reload(); await K.page.waitForFunction(() => window.LZP && window.LZG2, null, { timeout: 15000 }); await sleep(800);
  const gk2 = await ev(K, () => LZG2.games());
  ok(gk2.sleg5.ab && gk2.sleg5.turn === 'done' && !gk2.snow5.ab && gk2.snow5.turn === 'b', 'Neustart: Spiel aus älterer Version (ohne Kennung) endet hier, Spiel mit der Kennung der bestehenden Verbindung läuft weiter');
  await ev(K, () => window.LZEZ && LZEZ.probe()); await sleep(2000); await ev(M, () => window.LZEZ && LZEZ.probe()); await sleep(1500);
  const gm = await ev(M, () => LZG2.games());
  ok(!!gm.snow5 && !gm.sleg5, '… M stellt nur das Spiel der bestehenden Verbindung aus dem Spielraum her (Spielraum funktioniert)');
  for (const X of [K, Lq, M]) await X.ctx.close().catch(() => {});
}

/* ---------- Nachbesserung 5 (Zweitprüfung Runde 5): Spielstände älterer Versionen ----------
   Ältere Versionen kannten am Spiel keine Kennung der Verbindung. Nachbesserung 4 beendete beim Start nur Spiele, die mehr als 10 Minuten
   vor der bestehenden Verbindung begannen: Ein Spiel aus diesen 10 Minuten kam samt Einsatz in den Spielraum, ein beendetes Spiel mit
   wartendem Schlusszug ging per Postfach raus – an eine womöglich neue Verbindung. Jetzt gehört ein Spiel ohne Kennung nur zur bestehenden
   Verbindung, wenn es eindeutig danach begann (Beginn und letzte Änderung mindestens 10 Minuten nach partner.since); alles andere endet
   hier, ohne dass etwas gesendet wird, der Verlauf bleibt. Nachbesserung 6 (Zweitprüfung Runde 6): Uhrzeiten sind kein Nachweis – jedes
   Spiel ohne Kennung mit offenem Stand oder wartendem Zug endet beim Start; weiter läuft nur, was die Kennung der Verbindung trägt. */
resetRate();
{
  const wuerfel = (d) => ({ card: { a: {}, b: {} }, dice: d, held: [false, false, false, false, false], rolls: 0 });
  const R = await phone('R6', 'localhost', { sender: 'Ria', receiver: 'Sam' }), Sq = await phone('S6', '127.0.0.1', { sender: 'Sam', receiver: 'Ria' });
  await pairUp(R, Sq);
  ok(!(await state(R)).partner.check && !(await state(Sq)).partner.check, 'R und S gekoppelt, beide bestätigt');
  const pairR = (await state(R)).partner.pair, pairS = (await state(Sq)).partner.pair, since = Date.now() - 72e5, MIN = 6e4;
  /* Stand nach dem Update aus einer älteren Version: Verbindung seit zwei Stunden, Spiele ohne Kennung */
  await ev(R, (a) => { const gs = LZG2.games(); LZ.S.partner.since = new Date(a.since).toISOString();
    const mk = (id, created, x) => { gs[id] = Object.assign({ id, kind: 'wuerfel', mode: 'relay', mine: true, me: 'a', turn: 'b', n: 2, prize: 'Einsatz ' + id, created, updated: created, st: a.st, annc: 1 }, x || {}); };
    mk('fvor5', a.since - 5 * a.M); mk('fvor10', a.since - 10 * a.M); mk('fvor11', a.since - 11 * a.M); mk('fohne'); mk('fnach5', a.since + 5 * a.M);
    mk('fschluss', a.since - 5 * a.M, { turn: 'done', winner: 'a', finished: true, unsent: true, n: 5 });
    mk('ffremd', Date.now() - 30 * a.M, { pair: 'Fremde-Verbindung' });
    mk('fjetzt', a.since + 60 * a.M, { updated: Date.now() - 5 * a.M });
    mk('fjetztS', a.since + 70 * a.M, { turn: 'done', winner: 'a', finished: true, unsent: true, n: 4, updated: Date.now() - 4 * a.M });
    /* Nachbesserung 6: Die Geräteuhr ging beim Spiel einer früheren Verbindung vor und wurde danach korrigiert – das Spiel sieht 15 Minuten
       jünger aus als die bestehende Verbindung (Beispiel der Zweitprüfung Runde 6) */
    mk('fuhr', a.since + 15 * a.M, { updated: a.since + 17 * a.M });
    /* Spiele dieser Version tragen die Kennung der Verbindung */
    mk('gjetzt', a.since + 60 * a.M, { updated: Date.now() - 5 * a.M, pair: a.pr });
    mk('gjetztS', a.since + 70 * a.M, { turn: 'done', winner: 'a', finished: true, unsent: true, n: 4, updated: Date.now() - 4 * a.M, pair: a.pr });
    LZ.save(); }, { since, M: MIN, pr: pairR, st: wuerfel([6, 6, 5, 4, 3]) });
  const logR = sentLog(R);
  await R.page.reload(); await R.page.waitForFunction(() => window.LZP && window.LZG2, null, { timeout: 15000 }); await sleep(800);
  await ev(R, () => window.dispatchEvent(new Event('online'))); await sleep(1500);
  await ev(R, () => window.LZEZ && LZEZ.probe()); await sleep(2000); await pull(Sq); await ev(Sq, () => window.LZEZ && LZEZ.probe()); await sleep(1500);
  const gr = await ev(R, () => LZG2.games()), sent = await opened(R, logR), gs6 = await ev(Sq, () => LZG2.games());
  const ended = (g) => !!g && !!g.ab && g.turn === 'done' && !g.unsent;
  const out = (id) => !sent.some((o) => o && o.t === 'spiel' && o.id === id) && !gs6[id];
  ok(ended(gr.fvor5) && out('fvor5'), 'Spiel 5 Minuten vor der Verbindung: endet hier, weder Postfach noch Spielraum (vorher samt Einsatz im Spielraum)');
  ok(ended(gr.fvor10) && out('fvor10'), '… 10 Minuten vor der Verbindung: ebenso');
  ok(ended(gr.fvor11) && out('fvor11'), '… 11 Minuten vor der Verbindung: ebenso');
  ok(ended(gr.fohne) && out('fohne'), 'Spiel ohne Beginnzeit: endet hier, nichts gesendet');
  ok(ended(gr.fnach5) && out('fnach5'), 'Spiel 5 Minuten nach Beginn der Verbindung (nicht eindeutig): endet hier, nichts gesendet');
  ok(!!gr.fschluss && !gr.fschluss.unsent && gr.fschluss.winner === 'a' && out('fschluss'), 'beendetes Spiel einer früheren Verbindung mit wartendem Schlusszug: Zug verworfen, Ergebnis bleibt, nichts gesendet (vorher per Postfach)');
  ok(ended(gr.ffremd) && out('ffremd'), 'Spiel mit der Kennung einer anderen Verbindung: endet hier, nichts gesendet');
  ok(ended(gr.fjetzt) && out('fjetzt'), 'Nachbesserung 6: Spiel ohne Kennung, das nach der Uhr eindeutig nach der Verbindung begann: endet hier, nichts gesendet (vorher übernommen)');
  ok(!!gr.fjetztS && !gr.fjetztS.unsent && gr.fjetztS.winner === 'a' && out('fjetztS'), '… sein wartender Schlusszug geht nicht raus, das Ergebnis bleibt (vorher per Postfach)');
  ok(ended(gr.fuhr) && out('fuhr'), '… Uhr korrigiert (Spiel einer früheren Verbindung sieht 15 Minuten jünger aus als die bestehende): endet hier, nichts gesendet (vorher übernommen)');
  ok(!sent.some((o) => /Einsatz f(vor|ohne|nach|schluss|fremd|jetzt|uhr)/.test(JSON.stringify(o))), 'kein Einsatz dieser Spiele hat das Handy verlassen');
  ok(!!gr.gjetzt && !gr.gjetzt.ab && gr.gjetzt.turn === 'b' && gr.gjetzt.pair === pairR, 'unveränderte Verbindung: Spiel mit ihrer Kennung läuft weiter');
  ok(!!gs6.gjetzt && gs6.gjetzt.pair === pairS && !gs6.gjetzt.ab, '… S stellt es aus dem Spielraum her (Spielraum funktioniert), mit der Kennung der Verbindung');
  ok(!!gr.gjetztS && !gr.gjetztS.unsent && gr.gjetztS.pair === pairR && sent.some((o) => o && o.t === 'spiel' && o.id === 'gjetztS' && o.turn === 'done'), '… wartender Schlusszug eines Spiels dieser Verbindung geht raus (Nachsenden nach Funkloch bleibt)');
  /* ein Zug zu einem Spiel einer anderen Verbindung ändert hier nichts */
  await ev(Sq, (st) => LZP.send({ t: 'spiel', k: 'wuerfel', id: 'ffremd', n: 500, st, turn: 'a', prize: '', winner: null, op: 'move', by: 'b' }), wuerfel([1, 2, 3, 4, 5])); await sleep(500); await pull(R);
  ok((await ev(R, () => LZG2.games().ffremd.n)) === 2, 'Zug zu einem Spiel einer anderen Verbindung wird nicht übernommen');
  /* neue Spiele tragen die Kennung: beim Anlegen und beim Empfangen */
  await ev(R, () => LZG2.newGame('beete'));
  await ev(R, () => { const p = document.getElementById('pairParty'); if (p) p.remove(); document.querySelector('#g2Mode [data-m="relay"]').click(); document.querySelector('#modal [data-go]').click(); });
  await R.page.waitForSelector('#g2Screen .g2-body', { timeout: 8000 }).catch(() => {}); await sleep(800); await pull(Sq);
  const nid = await ev(R, () => (Object.values(LZG2.games()).find((g) => g.kind === 'beete' && g.mode === 'relay') || {}).id);
  ok(!!nid && (await ev(R, (i) => LZG2.games()[i].pair, nid)) === pairR && (await ev(Sq, (i) => (LZG2.games()[i] || {}).pair, nid)) === pairS, 'neues Spiel trägt die Kennung der Verbindung – beim Anlegen und beim Empfangen');
  /* fehlt die Zeit der Verbindung, ist kein Altbestand eindeutig – beim Start und während des Laufs (z. B. nach einem Umzug) */
  await ev(R, (a) => { const gs = LZG2.games(); delete LZ.S.partner.since;
    gs.fzeit = { id: 'fzeit', kind: 'wuerfel', mode: 'relay', mine: true, me: 'a', turn: 'b', n: 2, prize: 'Einsatz fzeit', created: Date.now() - 30 * a.M, updated: Date.now() - a.M, st: a.st, annc: 1 };
    LZ.save(); }, { M: MIN, st: wuerfel([2, 2, 3, 3, 4]) });
  await R.page.reload(); await R.page.waitForFunction(() => window.LZP && window.LZG2, null, { timeout: 15000 }); await sleep(800);
  await ev(R, (a) => { LZG2.games().flauf = { id: 'flauf', kind: 'wuerfel', mode: 'relay', mine: true, me: 'a', turn: 'done', winner: 'a', finished: true, unsent: true, n: 6, prize: 'Einsatz flauf', created: Date.now() - 20 * a.M, updated: Date.now() - a.M, st: a.st, annc: 1 };
    LZ.save(); window.dispatchEvent(new Event('online')); }, { M: MIN, st: wuerfel([5, 5, 5, 1, 2]) }); await sleep(1500);
  await ev(R, () => window.LZEZ && LZEZ.probe()); await sleep(2000); await pull(Sq); await ev(Sq, () => window.LZEZ && LZEZ.probe()); await sleep(1500);
  const gr2 = await ev(R, () => LZG2.games()), sent2 = await opened(R, logR), gs7 = await ev(Sq, () => LZG2.games());
  ok(ended(gr2.fzeit) && !sent2.some((o) => o && o.id === 'fzeit') && !gs7.fzeit, 'Verbindung ohne Zeitangabe: Spiel ohne Kennung endet beim Start, nichts gesendet');
  ok(!!gr2.flauf && !gr2.flauf.unsent && !sent2.some((o) => o && o.id === 'flauf') && !gs7.flauf, '… auch ein erst während des Laufs auftauchender Altbestand mit wartendem Zug geht nicht raus');
  for (const X of [R, Sq]) await X.ctx.close().catch(() => {});
}

/* ---------- Nachbesserung 6 (Zweitprüfung Runde 6): wartende Sendungen bleiben an ihre Verbindung gebunden ----------
   Live-Stände (Wurf, gehaltener Würfel) und Zuschauen-Meldungen gehen nacheinander raus: einer ist unterwegs, der nächste wartet. Vorher
   prüfte die App die Verbindung nur beim Einreihen – wechselte sie, bevor ein wartender Stand an der Reihe war, ging er an die neue.
   Nachgestellt im Handy: Eine Sendung ist unterwegs und ihre Antwort bleibt aus (langsames Netz), dahinter warten weitere; währenddessen
   trennt R und koppelt sich neu, dann kommt die Antwort. Der Mitschnitt reicht nur Sendungen an die erste Verbindung an den Dienst weiter –
   die neue bekommt auch mit der alten Fassung nichts, der Mitschnitt zeigt nur, was die App senden wollte. */
resetRate();
{
  const R = await phone('R7', 'localhost', { sender: 'Ria', receiver: 'Sam' }), Sq = await phone('S7', '127.0.0.1', { sender: 'Sam', receiver: 'Ria' });
  await pairUp(R, Sq);
  const pairR = (await state(R)).partner.pair;
  ok(!!pairR && !(await state(R)).partner.check && !(await state(Sq)).partner.check, 'R und S gekoppelt, beide bestätigt');
  /* laufendes Würfelspiel dieser Verbindung: R ist dran und hat einmal gewürfelt */
  await ev(R, (pr) => { const t = Date.now();
    LZG2.games().wq6 = { id: 'wq6', kind: 'wuerfel', mode: 'relay', mine: true, me: 'a', turn: 'a', n: 2, prize: '', created: t - 6e4, updated: t - 3e4, pair: pr, annc: 1,
      st: { card: { a: {}, b: {} }, dice: [2, 3, 4, 5, 6], held: [false, false, false, false, false], rolls: 1 } };
    LZ.save(); LZG2.open('wq6'); }, pairR);
  await sleep(1500);
  ok(await ev(R, () => document.querySelectorAll('#g2Screen .d3[data-d]:not([disabled])').length) === 5, 'Würfelspiel offen, R kann Würfel halten');
  /* Mitschnitt jeder Spiel-Sendung mit der Kennung, die beim Aufruf gilt; die Sendung beginnt sofort, ihre Antwort lässt sich anhalten;
     ohne Echtzeit (Postfach-Weg) */
  await ev(R, (real) => {
    window.__rec = []; window.__rel = []; window.__hold = false; window.__orig = LZP.send; window.__pe = LZEZ.partnerOnline;
    LZP.send = async (o) => { const pr = (LZ.S.partner || {}).pair;
      if (o && o.t === 'spiel') window.__rec.push({ op: o.op, ev: o.ev || '', id: o.id, pair: pr });
      if (pr !== real) return {};
      const r = window.__orig(o); r.catch(() => {});
      if (window.__hold) await new Promise((res) => window.__rel.push(res));
      return r; };
    LZEZ.partnerOnline = () => false;
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__vis || 'visible' });
  }, pairR);
  /* Würfel halten (Live-Stand unterwegs, angehalten), zweiten Würfel halten (wartet), App kurz in den Hintergrund (Abmeldung unterwegs,
     angehalten) und zurück (Zuschauen-Meldung wartet) */
  const queue = () => ev(R, async () => {
    const w = (ms) => new Promise((r) => setTimeout(r, ms));
    window.__rec = []; LZG2.games().wq6.watchUntil = Date.now() + 6e4; window.__hold = true;
    document.querySelector('#g2Screen .d3[data-d="0"]').click(); await w(150);
    document.querySelector('#g2Screen .d3[data-d="1"]').click(); await w(150);
    window.__vis = 'hidden'; document.dispatchEvent(new Event('visibilitychange')); await w(150);
    window.__vis = 'visible'; document.dispatchEvent(new Event('visibilitychange')); await w(150);
    return window.__rec.filter((x) => x.id === 'wq6').map((x) => x.op + (x.ev ? ':' + x.ev : '')).join(',');
  });
  const release = async () => { await ev(R, () => { window.__hold = false; window.__rel.splice(0).forEach((r) => r()); }); await sleep(1500);
    return ev(R, () => window.__rec.filter((x) => x.id === 'wq6')); };
  const opsOf = (rs) => rs.map((x) => x.op + (x.ev ? ':' + x.ev : '')).join(',');
  /* Gegenprobe: Verbindung unverändert – die wartenden Sendungen gehen raus */
  let pre = await queue();
  ok(pre === 'live:hold,unwatch', 'angehalten: ein Live-Stand und die Abmeldung unterwegs, zweiter Live-Stand und Zuschauen-Meldung warten (' + pre + ')');
  let rec = await release();
  ok(rec.length === 4 && rec.slice(2).map((x) => x.op).sort().join(',') === 'live,watch' && rec.every((x) => x.pair === pairR), 'unveränderte Verbindung: wartender Live-Stand und Zuschauen-Meldung gehen raus (' + opsOf(rec) + ')');
  /* Die Verbindung wechselt, während beides wartet: R trennt, koppelt sich mit T, beide bestätigen – erst dann kommt die Antwort */
  pre = await queue();
  ok(pre === 'live:hold,unwatch', 'zweiter Durchgang: wieder ein Live-Stand und die Abmeldung unterwegs (' + pre + ')');
  await ev(R, () => LZP.leavePair()); await sleep(800);
  const T = await phone('T7', '127.0.0.1', { sender: 'Tom', receiver: 'Ria' });
  await pairUp(R, T);
  const pairRT = (await state(R)).partner && (await state(R)).partner.pair;
  ok(!!pairRT && pairRT !== pairR && !(await state(R)).partner.check && !(await state(T)).partner.check && (await ev(R, () => window.__rel.length)) >= 2, 'neue Verbindung R ↔ T, beide bestätigt – die Antworten stehen noch aus');
  rec = await release();
  const fremd = rec.filter((x) => x.pair !== pairR);
  ok(fremd.length === 0, 'Verbindung gewechselt, während Live-Stand und Zuschauen-Meldung warteten: nichts davon geht an die neue (' + (opsOf(fremd) || 'nichts') + ')');
  await ev(R, () => { LZP.send = window.__orig; LZEZ.partnerOnline = window.__pe; delete document.visibilityState; window.__vis = ''; });
  ok(await ev(R, () => document.visibilityState === 'visible' && LZP.send !== undefined && !window.__rel.length), 'Testhilfen zurückgenommen');
  for (const X of [R, Sq, T]) await X.ctx.close().catch(() => {});
}

/* ---------- Mischpaar: neue App verschickt den Code, alte App öffnet ihn → Dienst verlangt das Update ---------- */
const N1 = await phone('N1 neu', 'localhost', { sender: 'Ina', receiver: 'Jo', myBirthday: '1988-08-08', myLikes: ['kochen'] });
const O1 = await phone('O1 alt', '127.0.0.1', { sender: 'Jo', receiver: 'Ina', anniversary: '2018-03-03' }, { old: true });
ok(await ev(O1, () => LZ.S && !window.LZP.leaveRemember), 'alte App (3.74.1) läuft unter /old/');
const c5 = await code(N1);
await ev(O1, (k) => LZP.doJoin(k), c5); await sleep(700);
ok(!(await state(O1)).partner && /aktualisiere zuerst deine App/.test(await toasts(O1)), 'alte App darf nicht beitreten: „Bitte aktualisiere zuerst deine App …“');
await pull(N1);
ok(!(await state(N1)).partner.joined && noData(await state(N1)), 'neue App wartet weiter, hat nichts bekommen');
/* … nach dem Update klappt es mit Frage auf beiden Seiten */
await open(O1); await ev(O1, (k) => LZP.doJoin(k), c5); await sleep(700);
await pull(N1); await pull(O1);
ok(!!(await asked(N1)) && !!(await asked(O1)) && noData(await state(N1)) && !(await state(O1)).partnerBirthday, 'nach dem Update: beide werden gefragt, vorher nichts geteilt');

/* ---------- Mischpaar: alte App verschickt den Code, neue App öffnet ihn → Dienst lehnt ab (Nachbesserung 2) ---------- */
/* Die alte App schickte Jahrestag, Geburtstag und Vorlieben, sobald jemand beitrat – vor jeder Frage. Darum nimmt der Dienst ihre Einladungen nicht mehr an. */
const O2 = await phone('O2 alt', 'localhost', { sender: 'Kim', receiver: 'Lou', anniversary: '2015-01-15', myBirthday: '1980-01-01' }, { old: true });
const N2 = await phone('N2 neu', '127.0.0.1', { sender: 'Lou', receiver: 'Kim', myBirthday: '1982-02-02' });
const c6 = await code(O2);
await ev(N2, (k) => LZP.doJoin(k), c6); await sleep(700);
ok(!(await state(N2)).partner && /älteren App-Version und gilt nicht mehr/.test(await toasts(N2)), 'Einladung aus der alten App: Beitritt abgelehnt, Hinweis „… älteren App-Version …“');
await pull(O2); await sleep(300);
ok(!(await state(O2)).partner.joined && !(await state(O2)).partnerBirthday && noData(await state(N2)), 'keiner bekommt etwas vom anderen');
/* Die alte App wird aktualisiert: Sie holt von selbst einen neuen Code, der alte ist beim Dienst gelöscht */
const o2old = (await state(O2)).partner, o2dev = await devOf(O2);
await open(O2); await pull(O2); await sleep(1500);
const o2new = (await state(O2)).partner;
ok(o2new && o2new.pair !== o2old.pair && o2new.check === 1 && /Neuer Verbindungscode/.test(await toasts(O2)), 'nach dem Update: neuer Code von selbst, Hinweis „Neuer Verbindungscode …“');
ok(await relayStatus(o2old, o2dev) === 401, 'alter Code beim Dienst gelöscht');
const c6b = await ev(O2, () => decodeURIComponent(LZP.pairLink().split('pair=')[1]));
await ev(N2, (k) => LZP.doJoin(k), c6b); await sleep(700);
await pull(O2); await sleep(300); await pull(N2);
ok(!!(await asked(N2)) && !!(await asked(O2)) && noData(await state(N2)) && !(await state(O2)).partnerBirthday, 'mit dem neuen Code: beide werden gefragt, vorher nichts geteilt');
await click(N2, '#sheet [data-yes]'); await sleep(900); await click(O2, '#sheet [data-yes]'); await sleep(1200);
await pull(N2); await pull(O2); await pull(N2);
ok((await state(N2)).partnerBirthday === '1980-01-01' && (await state(O2)).partnerBirthday === '1982-02-02', 'nach beiden „Ja“: Geburtstage ausgetauscht');

/* ---------- Code noch mit der alten App erzeugt, dann Update: auch dieser Code fragt erst ---------- */
const O5 = await phone('O5', 'localhost', { sender: 'Pia', receiver: 'Ole', myBirthday: '1984-04-04' }, { old: true });
const c8 = await code(O5), o5old = (await state(O5)).partner, o5dev = await devOf(O5);
ok(o5old.check === undefined, 'alte App: Code ohne Bestätigung erzeugt');
/* Nach dem Update holt die App beim ersten Abholen sofort einen neuen Code (Dienst meldet old) – der alte ist dann schon gelöscht.
   Das erste Abholen startet erst nach dem load-Ereignis; der Test holt deshalb selbst ab (wie bei O2), statt auf die Ladezeit zu warten. */
await open(O5); await pull(O5);
const o5new = await until(async () => { const p = (await state(O5)).partner; return p && p.pair !== o5old.pair && await relayStatus(o5old, o5dev) === 401 && p; }, 6000);
ok(o5new && o5new.check === 1, 'nach dem Update: neuer Code von selbst (mit Bestätigung), alter beim Dienst gelöscht');
const N5 = await phone('N5', '127.0.0.1', { sender: 'Ole', receiver: 'Pia', anniversary: '2012-12-12' });
await ev(N5, (k) => LZP.doJoin(k), c8); await sleep(600);
ok(!(await state(N5)).partner && /unbekannt oder abgelaufen.*neuen Code|älteren App-Version/.test(await toasts(N5)), 'Code aus der alten Version gilt nicht mehr, Hinweis: neuen Code holen');
const c8b = await ev(O5, () => decodeURIComponent(LZP.pairLink().split('pair=')[1]));
ok(c8b !== c8, 'aktualisierte App zeigt den neuen Code');
await ev(N5, (k) => LZP.doJoin(k), c8b); await sleep(600); await pull(O5); await pull(N5);
ok(!!(await asked(O5)) && !(await state(N5)).partnerBirthday && noData(await state(O5)), 'neuer Code: beide werden gefragt, vorher nichts geteilt');

/* ---------- Bestehendes Paar (alte App auf beiden Handys), dann Update ---------- */
const O3 = await phone('O3', 'localhost', { sender: 'Max', receiver: 'Nia' }, { old: true });
const O4 = await phone('O4', '127.0.0.1', { sender: 'Nia', receiver: 'Max', anniversary: '2014-04-04' });
/* So gekoppelt, wie es vor dem Update des Dienstes ging: Die alte App legt die Einladung an (hier mit Kennzeichen nachgeholt,
   weil der neue Dienst sonst niemanden beitreten lässt). Für ein schon verbundenes Paar spielt das Kennzeichen keine Rolle
   (Dienst-Test: bestehendes Paar ohne Kennzeichen). */
await O3.ctx.route('**/pair/new', (r) => { if (r.request().method() !== 'POST') return r.continue(); const b = JSON.parse(r.request().postData() || '{}'); b.ck = 1; return r.continue({ postData: JSON.stringify(b) }); });
const c7 = await code(O3);
await O3.ctx.unroute('**/pair/new');
await ev(O4, (k) => LZP.doJoin(k), c7); await sleep(700); await pull(O3); await pull(O4);
if (await asked(O4)) { await click(O4, '#sheet [data-yes]'); await sleep(900); }
await open(O4, true); await sleep(300); await pull(O3); await pull(O4); await pull(O3); /* O4 zurück auf die alte App: jetzt ein altes Paar */
await ev(O4, () => LZP.send({ t: 'msg', text: 'Hallo von alt' })); await sleep(300); await pull(O3);
ok((await state(O3)).anniversary === '2014-04-04' && JSON.stringify(await state(O3)).includes('Hallo von alt'), 'altes Paar verbunden und abgeglichen');
await open(O3); await open(O4); await sleep(600); await pull(O3); await pull(O4);
ok(!/Ist das dein Schatz/.test((await sheetText(O3)) + (await sheetText(O4))) && !(await state(O3)).partner.check && !(await state(O4)).partner.check, 'nach dem Update: keine Frage (nur „Neu in 3.75.0“), Paar bleibt wie es ist');
ok(!/Fast verbunden/.test(await ev(O3, () => document.getElementById('partnerCard').innerText)), 'Startseite zeigt die normale Verbindung');
const r7 = await ev(O3, () => { LZ.S.myBirthday = '1979-09-09'; LZ.save(); return LZP.send({ t: 'hello', name: LZ.S.sender, dates: LZD.payload() }).then(() => 'raus', (e) => e.code || e.message); });
await ev(O3, () => LZP.send({ t: 'msg', text: 'Hallo nach dem Update' })); await sleep(300); await pull(O4);
const so4 = await state(O4);
ok(r7 === 'raus' && so4.partnerBirthday === '1979-09-09' && JSON.stringify(so4).includes('Hallo nach dem Update'), 'Daten und Botschaften laufen nach dem Update weiter');
/* nur einer aktualisiert: neu ↔ alt im bestehenden Paar */
await open(O4, true); await sleep(300);
await ev(O4, () => LZP.send({ t: 'msg', text: 'Gruß von der alten App' })); await sleep(300); await pull(O3);
await ev(O3, () => LZP.send({ t: 'msg', text: 'Gruß von der neuen App' })); await sleep(300); await pull(O4);
ok(JSON.stringify(await state(O3)).includes('Gruß von der alten App') && JSON.stringify(await state(O4)).includes('Gruß von der neuen App'), 'bestehendes Paar, nur einer aktualisiert: Botschaften laufen in beide Richtungen');
for (const X of [N1, O1, O2, N2, O3, O4, O5, N5]) await X.ctx.close().catch(() => {});

/* ---------- MV-04: Trennen ohne Netz ---------- */
resetRate();
const bpart = (await state(B)).partner, bdev = await devOf(B);
await B.ctx.setOffline(true); await sleep(200);
ok(await ev(B, () => LZP.leavePair().then((r) => r.state)) === 'later', 'offline getrennt: „später“');
const q = await ev(B, () => JSON.parse(localStorage.getItem('sf.leave') || '[]'));
ok(q.length === 1 && q[0].pair === bpart.pair && q[0].token === bpart.token && !('secret' in q[0]), 'Löschauftrag gemerkt (ohne Geheimnis)');
ok((await toasts(B)).includes('sobald du wieder online bist'), 'ehrlicher Hinweis „sobald du wieder online bist“');
ok(await ev(B, () => !!document.querySelector('#partnerCard [data-leavewait]')), 'Startseite: „Das Trennen wird beim Dienst noch nachgeholt“');
ok(await relayStatus(bpart, bdev) === 200, 'Dienst kennt das Paar noch (vorher wäre es hier liegen geblieben)');
await B.ctx.setOffline(false); await ev(B, () => window.dispatchEvent(new Event('online'))); await sleep(1500);
ok((await ev(B, () => localStorage.getItem('sf.leave'))) === null && await relayStatus(bpart, bdev) === 401 && (await toasts(B)).includes('Trennen beim Dienst bestätigt'), 'wieder online: beim Dienst gelöscht, Hinweis „Trennen beim Dienst bestätigt“');
ok(await ev(B, () => !document.querySelector('[data-leavewait]')), 'Hinweis verschwindet');
await pull(A);
ok(!(await state(A)).partner, 'A merkt die Trennung');

/* Dienst gestört (503) */
const T = await phone('T', 'localhost', { sender: 'Tom', receiver: 'Uma' }), U = await phone('U', '127.0.0.1', { sender: 'Uma', receiver: 'Tom' });
await pairUp(T, U);
const tpart = (await state(T)).partner, tdev = await devOf(T);
await T.ctx.route('**/pair/leave', (r) => r.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' }, body: '{"error":"busy"}' }));
ok(await ev(T, () => LZP.leavePair().then((r) => r.state)) === 'later' && (await toasts(T)).includes('noch nicht bestätigt'), 'Dienst gestört: gemerkt, Hinweis „noch nicht bestätigt – die App versucht es weiter“');
await T.ctx.unroute('**/pair/leave'); await ev(T, () => window.dispatchEvent(new Event('online'))); await sleep(1200);
ok((await ev(T, () => localStorage.getItem('sf.leave'))) === null && await relayStatus(tpart, tdev) === 401, 'später nachgeholt');
/* Nachbesserung 2: ungeklärte Ablehnung (403) zählt nicht als gelöscht */
const T2 = await phone('T2', 'localhost', { sender: 'Tia', receiver: 'Udo' }), U2 = await phone('U2', '127.0.0.1', { sender: 'Udo', receiver: 'Tia' });
await pairUp(T2, U2);
const t2part = (await state(T2)).partner, t2dev = await devOf(T2);
await T2.ctx.route('**/pair/leave', (r) => r.request().method() !== 'POST' ? r.continue() : r.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' }, body: '{"error":"forbidden"}' }));
ok(await ev(T2, () => LZP.leavePair().then((r) => r.state)) === 'later' && (await toasts(T2)).includes('noch nicht bestätigt'), 'ungeklärte Ablehnung (403): nicht als gelöscht gemeldet, Auftrag bleibt');
ok(await ev(T2, () => !!document.querySelector('#partnerCard [data-leavewait]')) && await relayStatus(t2part, t2dev) === 200, 'Startseite: „noch nicht bestätigt“, Paar beim Dienst noch da');
await T2.ctx.unroute('**/pair/leave'); await ev(T2, () => window.dispatchEvent(new Event('online'))); await sleep(1200);
ok((await ev(T2, () => localStorage.getItem('sf.leave'))) === null && await relayStatus(t2part, t2dev) === 401, 'später bestätigt gelöscht');
/* Schatz war schneller: Paar beim Dienst schon weg. Nachbesserung 3: Der Dienst sagt ohne gültigen Zugang nicht mehr, ob es ein Paar gibt
   (überall 401) – die App meldet dann „Der Dienst kennt diese Verbindung nicht mehr“, nie „gelöscht“. */
await pull(U2); /* U2 merkt die Trennung */
const X1 = await phone('X1', 'localhost', { sender: 'Xia', receiver: 'Yan' }), Y1 = await phone('Y1', '127.0.0.1', { sender: 'Yan', receiver: 'Xia' });
await pairUp(X1, Y1);
await ev(Y1, () => LZP.leavePair()); await sleep(300);
const x1st = await ev(X1, () => LZP.leavePair().then((r) => r.state)), x1t = await toasts(X1);
ok(x1st === 'unknown' && x1t.includes('Der Dienst kennt diese Verbindung nicht mehr') && x1t.includes('nicht bestätigt') && !/Verbindung getrennt|gelöscht/.test(x1t) && !(await state(X1)).partner, 'Schatz hat schon getrennt: hier getrennt, „Der Dienst kennt diese Verbindung nicht mehr – ein Löschen hat er damit nicht bestätigt“ (kein „gelöscht“)');
ok((await ev(X1, () => localStorage.getItem('sf.leave'))) === null, '… kein Auftrag offen');
/* dasselbe beim Nachholen: offline getrennt, der Schatz trennt inzwischen, wieder online */
const X2 = await phone('X2', 'localhost', { sender: 'Xen', receiver: 'Yva' }), Y2 = await phone('Y2', '127.0.0.1', { sender: 'Yva', receiver: 'Xen' });
await pairUp(X2, Y2);
await X2.ctx.setOffline(true); await sleep(200);
ok(await ev(X2, () => LZP.leavePair().then((r) => r.state)) === 'later', 'offline getrennt: Auftrag gemerkt');
await ev(Y2, () => LZP.leavePair()); await sleep(300);
await X2.ctx.setOffline(false); await ev(X2, () => window.dispatchEvent(new Event('online'))); await sleep(1500);
const x2t = await toasts(X2);
ok((await ev(X2, () => localStorage.getItem('sf.leave'))) === null && x2t.includes('Der Dienst kennt die Verbindung nicht mehr') && x2t.includes('nicht bestätigt') && !x2t.includes('bestätigt ✓') && !x2t.includes('abgeschlossen'), 'beim Nachholen: „Der Dienst kennt die Verbindung nicht mehr – ein Löschen hat er damit nicht bestätigt“ (neutral, kein „bestätigt ✓“, kein „abgeschlossen“)');

/* Speicher voll und offline: nicht still trennen */
const V = await phone('V', 'localhost', { sender: 'Vic', receiver: 'Wim' }), W = await phone('W', '127.0.0.1', { sender: 'Wim', receiver: 'Vic' });
await pairUp(V, W);
const vpart = (await state(V)).partner, vdev = await devOf(V);
await ev(V, () => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'sf.leave') throw new DOMException('voll', 'QuotaExceededError'); return set.call(this, k, v); }; });
await V.ctx.setOffline(true); await sleep(200);
ok(await ev(V, () => LZP.leavePair().then((r) => r.state)) === 'lost', 'Speicher voll, offline: Ergebnis „nicht geklappt“');
ok(!!(await state(V)).partner && (await toasts(V)).includes('Trennen hat nicht geklappt'), 'Verbindung bleibt, ehrliche Meldung');
ok(await relayStatus(vpart, vdev) === 200, 'Dienst unverändert');
await V.ctx.setOffline(false); await sleep(200);
ok(await ev(V, () => LZP.leavePair().then((r) => r.state)) === 'ok' && !(await state(V)).partner && await relayStatus(vpart, vdev) === 401, 'mit Netz: direkt beim Dienst gelöscht, auch ohne Speicher');
await pull(W); ok(!(await state(W)).partner, 'W merkt die Trennung');

/* „Alles löschen“ ohne Dienst und mit vollem Speicher: Auftrag wird nach dem Löschen abgelegt und nachgeholt */
const R = await phone('R', 'localhost', { sender: 'Rio', receiver: 'Sam' }), S = await phone('S', '127.0.0.1', { sender: 'Sam', receiver: 'Rio' });
await pairUp(R, S);
const rpart = (await state(R)).partner, rdev = await devOf(R);
await R.ctx.route('**/pair/leave', (r) => r.abort());
await ev(R, () => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'sf.leave' && localStorage.getItem('luzifer.v2')) throw new DOMException('voll', 'QuotaExceededError'); return set.call(this, k, v); }; });
let reloadedR = false; R.page.once('load', () => { reloadedR = true; });
await click(R, '#btnReset'); await sleep(300); await click(R, '#sheet [data-ok]'); await sleep(1500);
const wr = await sheetText(R);
ok(!reloadedR && /Beim Dienst noch nicht gelöscht/.test(wr) && /Auf diesem Handy ist alles gelöscht/.test(wr) && /noch nicht bestätigt/.test(wr) && /versucht es weiter/.test(wr), '„Alles löschen“, Dienst nicht erreichbar: sagt „noch nicht bestätigt“, statt still neu zu laden (Nachbesserung 4)');
/* Ältere Fassungen laden still neu (dann ist kein Hinweis offen) – der Test meldet das oben als Fehler und läuft weiter */
if (wr) await Promise.all([R.page.waitForEvent('load', { timeout: 15000 }), click(R, '#sheet [data-close]')]);
await R.page.waitForFunction(() => window.LZP, null, { timeout: 15000 }); await sleep(800);
const rq = await ev(R, () => JSON.parse(localStorage.getItem('sf.leave') || '[]'));
ok(rq.length === 1 && rq[0].pair === rpart.pair && !(await state(R)).partner, '„Alles löschen“: Auftrag danach abgelegt, Paar hier weg');
ok(await ev(R, () => !!document.querySelector('#partnerCard [data-leavewait]')), 'Startseite zeigt: wird nachgeholt');
await R.ctx.unroute('**/pair/leave'); await ev(R, () => window.dispatchEvent(new Event('online'))); await sleep(1200);
ok((await ev(R, () => localStorage.getItem('sf.leave'))) === null && await relayStatus(rpart, rdev) === 401, 'nachgeholt, beim Dienst gelöscht');
await pull(S); ok(!(await state(S)).partner, 'S merkt die Trennung');
await pairUp(R, S);
ok((await state(R)).partner && !(await state(R)).partner.check && (await state(S)).partner && !(await state(S)).partner.check, 'nach „Alles löschen“: neu gekoppelt und beide bestätigt');

/* Nachbesserung 2: „Alles löschen“, Speicher dauerhaft gesperrt und kein Dienst – nicht still neu laden */
const R2 = await phone('R2', 'localhost', { sender: 'Ria', receiver: 'Sol' }), S2 = await phone('S2', '127.0.0.1', { sender: 'Sol', receiver: 'Ria' });
await pairUp(R2, S2);
const r2part = (await state(R2)).partner, r2dev = await devOf(R2);
await R2.ctx.route('**/pair/leave', (r) => r.abort());
await ev(R2, () => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'sf.leave') throw new DOMException('gesperrt', 'SecurityError'); return set.call(this, k, v); }; });
let reloaded = false; R2.page.once('load', () => { reloaded = true; });
await click(R2, '#btnReset'); await sleep(300); await click(R2, '#sheet [data-ok]'); await sleep(1500);
const warn = await sheetText(R2);
ok(!reloaded && /Beim Dienst noch nicht gelöscht/.test(warn) && /deinen Schatz/.test(warn), '„Alles löschen“ ohne Speicher und Dienst: ehrliche Meldung statt still neu laden');
ok(await ev(R2, () => !(JSON.parse(localStorage.getItem('luzifer.v2') || '{}').partner)) && await relayStatus(r2part, r2dev) === 200, 'hier ist die Verbindung weg, beim Dienst besteht das Paar noch');
ok(await ev(R2, () => { LZ.save(); const s = JSON.parse(localStorage.getItem('luzifer.v2') || '{}'); return s.sender !== 'Ria' && !s.partner; }), 'Warnung offen: ein späteres Speichern schreibt die gelöschten Daten nicht zurück');
await R2.ctx.unroute('**/pair/leave');
await Promise.all([R2.page.waitForEvent('load', { timeout: 15000 }), ev(R2, () => window.dispatchEvent(new Event('online')))]);
ok(await relayStatus(r2part, r2dev) === 401, 'wieder online, App noch offen: beim Dienst gelöscht, dann neu geladen');
await pull(S2); ok(!(await state(S2)).partner, 'S2 merkt die Trennung');

/* Nachbesserung 3: „Alles löschen“, der Browser verweigert das Entfernen – ehrlich sagen, nicht „gelöscht“ melden */
resetRate();
const R3 = await phone('R3', 'localhost', { sender: 'Rea', receiver: 'Sid' }), S3 = await phone('S3', '127.0.0.1', { sender: 'Sid', receiver: 'Rea' });
await pairUp(R3, S3);
const r3part = (await state(R3)).partner, r3dev = await devOf(R3);
await ev(R3, () => { const rm = Storage.prototype.removeItem; Storage.prototype.removeItem = function (k) { if (k === 'luzifer.v2') throw new DOMException('gesperrt', 'SecurityError'); return rm.call(this, k); }; });
let reloaded3 = false; R3.page.once('load', () => { reloaded3 = true; });
await click(R3, '#btnReset'); await sleep(300); await click(R3, '#sheet [data-ok]'); await sleep(1500);
const w3 = await sheetText(R3);
ok(!reloaded3 && /Nicht alles gelöscht/.test(w3) && /konnte die App ihre Daten nicht löschen/.test(w3) && !/ist alles gelöscht/.test(w3), '„Alles löschen“, Browser verweigert das Entfernen: ehrliche Meldung statt „gelöscht“');
ok(/Verbindung ist beim Dienst gelöscht/.test(w3) && await relayStatus(r3part, r3dev) === 401, '… und getrennt davon: beim Dienst gelöscht');
ok(await ev(R3, () => localStorage.getItem('luzifer.v2') !== null), 'die Daten stehen wirklich noch im Speicher – die Meldung stimmt');
await Promise.all([R3.page.waitForEvent('load', { timeout: 15000 }), click(R3, '#sheet [data-close]')]);
await pull(S3); ok(!(await state(S3)).partner, 'S3 merkt die Trennung');

/* Nachbesserung 4: „Alles löschen“, der Schatz hat schon getrennt – vorher lud die App still neu, obwohl der Datenschutzhinweis die Auskunft zusagt */
const R4 = await phone('R4', 'localhost', { sender: 'Rob', receiver: 'Sue' }), S4 = await phone('S4', '127.0.0.1', { sender: 'Sue', receiver: 'Rob' });
await pairUp(R4, S4);
await ev(S4, () => LZP.leavePair()); await sleep(300);
let reloaded4 = false; R4.page.once('load', () => { reloaded4 = true; });
await click(R4, '#btnReset'); await sleep(300); await click(R4, '#sheet [data-ok]'); await sleep(1500);
const w4 = await sheetText(R4);
ok(!reloaded4 && /Auf diesem Handy gelöscht/.test(w4) && /Auf diesem Handy ist alles gelöscht/.test(w4) && /Der Dienst kennt eure Verbindung nicht mehr/.test(w4) && /nicht bestätigt/.test(w4) && !/beim Dienst gelöscht/i.test(w4), '„Alles löschen“, Schatz hatte schon getrennt: „Der Dienst kennt eure Verbindung nicht mehr … nicht bestätigt“, statt still neu zu laden');
ok(await ev(R4, () => { const s = JSON.parse(localStorage.getItem('luzifer.v2') || '{}'); return s.sender !== 'Rob' && !s.partner && localStorage.getItem('sf.leave') === null; }), '… Daten hier gelöscht, kein Auftrag offen');
if (w4) await Promise.all([R4.page.waitForEvent('load', { timeout: 15000 }), click(R4, '#sheet [data-close]')]);

/* Neustart statt online-Ereignis */
const E2 = await phone('E2', 'localhost', { sender: 'Eli', receiver: 'Fin' }), F2 = await phone('F2', '127.0.0.1', { sender: 'Fin', receiver: 'Eli' });
await pairUp(E2, F2);
const fpart = (await state(F2)).partner, fdev = await devOf(F2);
await F2.ctx.setOffline(true); await ev(F2, () => LZP.leavePair(true)); await sleep(300);
await F2.ctx.setOffline(false); await F2.page.reload(); await F2.page.waitForFunction(() => window.LZP, null, { timeout: 15000 }); await sleep(1500);
ok((await ev(F2, () => localStorage.getItem('sf.leave'))) === null && await relayStatus(fpart, fdev) === 401, 'nach Neustart nachgeholt');
for (const X of [T, U, T2, U2, X1, Y1, X2, Y2, V, W, R, S, R2, S2, R3, S3, R4, S4, E2, F2]) await X.ctx.close().catch(() => {});

/* ---------- B5: Spielstände prüfen ---------- */
resetRate();
const G = await phone('G', 'localhost', { sender: 'Gil', receiver: 'Hel' }), H = await phone('H', '127.0.0.1', { sender: 'Hel', receiver: 'Gil' });
await pairUp(G, H);
ok(!(await state(G)).partner.check && !(await state(H)).partner.check, 'G und H haben beide bestätigt');
const bad = [
  ['HTML in Würfeln', { t: 'spiel', k: 'wuerfel', id: 'sxss1', n: 1, op: 'new', turn: 'b', st: { card: { a: {}, b: {} }, dice: ['"><img src=x onerror="window.__xss=1">', 1, 1, 1, 1], held: [false, false, false, false, false], rolls: 1 } }],
  ['HTML in Zugzahl (Quiz)', { t: 'spiel', k: 'quiz', id: 'sxss2', n: 1, op: 'new', turn: 'b', st: { qs: [0, 1, 2], i: '<img src=x onerror="window.__xss=2">', pts: { a: 0, b: 0 }, last: null } }],
  ['Schlüssel __proto__', { t: 'spiel', k: 'beete', id: 'sxss3', n: 1, op: 'new', turn: 'b', st: JSON.parse('{"h":[0],"v":[0],"box":[0],"__proto__":{"x":1}}') }],
  ['fremde Spielart', { t: 'spiel', k: 'constructor', id: 'sxss4', n: 1, op: 'new', turn: 'b', st: {} }],
  ['Kennung mit HTML', { t: 'spiel', k: 'wuerfel', id: '"><b>x', n: 1, op: 'new', turn: 'b', st: { card: { a: {}, b: {} }, dice: [1, 1, 1, 1, 1], held: [false, false, false, false, false], rolls: 0 } }]
];
/* als Text übergeben: Playwright würde einen eigenen Schlüssel __proto__ beim Übergeben verlieren */
for (const [, m] of bad) await ev(G, (s) => LZP.send(JSON.parse(s)), JSON.stringify(m));
await ev(G, (o) => LZP.send(o), { t: 'spiel', k: 'wuerfel', id: 'sgood1', n: 1, op: 'new', turn: 'b', prize: '', st: { card: { a: {}, b: {} }, dice: [3, 4, 5, 6, 1], held: [false, false, false, false, false], rolls: 0 } });
await sleep(300); await pull(H); await sleep(500);
const games = await ev(H, () => Object.keys(LZG2.games()));
for (const [label, m] of bad) ok(!games.includes(m.id), 'verworfen: ' + label);
ok(games.includes('sgood1'), 'echter Spielstand kommt weiter an');
for (const id of ['sxss1', 'sxss2']) { await ev(H, (i) => { try { LZG2.open(i); } catch (e) {} }, id); await sleep(300); }
await ev(H, () => { try { LZG2.open('sgood1'); } catch (e) {} }); await sleep(600);
ok(await ev(H, () => window.__xss === undefined && !document.querySelector('img[src="x"]')), 'kein eingeschleuster Code ausgeführt');
ok(await ev(H, () => !!document.querySelector('#g2Screen .wf-card')), 'echtes Spiel öffnet und zeigt die Würfelkarte');

await browser.close(); srv.close();
const errs = errors.filter((e) => !/Failed to fetch|NetworkError|net::ERR_INTERNET_DISCONNECTED|net::ERR_FAILED|Load failed/i.test(e));
ok(errs.length === 0, 'keine JS-Fehler' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
console.log(fail ? '\n' + fail + ' Prüfung(en) fehlgeschlagen' : '\nAlles grün');
process.exit(fail ? 1 : 0);
