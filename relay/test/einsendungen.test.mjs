// Einsendungen (3.75.4): Was „Idee spenden“ speichert und wann die tägliche Bereinigung es löscht.
// Vorher (im Ordner relay/): npx wrangler d1 migrations apply schmetterlingsfutter --local
//         npx wrangler dev --port 8787 --ip 127.0.0.1 --var DEV:1 --test-scheduled
// Aufruf: node test/einsendungen.test.mjs [http://localhost:8787]
// D1_CMD (Vorgabe: npx wrangler d1 execute schmetterlingsfutter --local, im Ordner relay/ ausführen).
import { execSync } from 'node:child_process';
const D1_CMD = process.env.D1_CMD || 'npx wrangler d1 execute schmetterlingsfutter --local';
const BASE = process.argv[2] || 'http://localhost:8787';
const sql = (q) => JSON.parse(execSync(D1_CMD + ' --json --command "' + q.replace(/"/g, '\\"') + '"', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))[0].results;
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const tag = (d) => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
const mark = 'TEST-' + Math.random().toString(36).slice(2, 8);

// 1) Was gespeichert wird: Art, Text, Zweisamkeit-Markierung, App-Version (gekürzt), Eingangsdatum vom Dienst
const r = await fetch(BASE + '/idea', { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.7.7.' + Math.floor(Math.random() * 250) },
  body: JSON.stringify({ kind: 'date', text: mark + ' Picknick im Regen', adult: true, app: '3.75.4-sehr-lange-version', day: '2001-01-01' }) });
ok(r.status === 200, '/idea angenommen');
let row = sql("SELECT day, kind, text, adult, app FROM ideas WHERE text LIKE '" + mark + "%'")[0] || {};
ok(row.kind === 'date' && row.adult === 1, 'Art und Zweisamkeit-Markierung gespeichert');
ok(row.day === tag(0), 'Eingangsdatum setzt der Dienst (UTC-Tag, ohne Uhrzeit), nicht die App');
ok(row.app === '3.75.4-sehr-', 'App-Version auf 12 Zeichen gekürzt');

// 2) Bereinigung: Texte genau ab einem Jahr weg, jüngere bleiben; Prüfsummen vom Vortag weg, von heute bleiben
const alt = [366, 365, 364, 1];
for (const d of alt) sql("INSERT INTO ideas (day, kind, text) VALUES ('" + tag(d) + "', 'frage', '" + mark + "-alt-" + d + "')");
sql("INSERT INTO idea_rate (day, who, n) VALUES ('" + tag(1) + "', '" + mark + "-gestern', 1)");
sql("INSERT INTO idea_rate (day, who, n) VALUES ('" + tag(0) + "', '" + mark + "-heute', 1)");
const s = await fetch(BASE + '/__scheduled?cron=' + encodeURIComponent('20 4 * * *'));
ok(s.status === 200, 'Bereinigung ausgelöst');
await new Promise((res) => setTimeout(res, 1500));
const rest = sql("SELECT text FROM ideas WHERE text LIKE '" + mark + "%'").map((x) => x.text);
ok(!rest.includes(mark + '-alt-366') && !rest.includes(mark + '-alt-365'), 'Texte ab einem Jahr gelöscht');
ok(rest.includes(mark + '-alt-364') && rest.includes(mark + '-alt-1') && rest.some((x) => x.endsWith('Picknick im Regen')), 'Jüngere Texte bleiben');
const rate = sql("SELECT who FROM idea_rate WHERE who LIKE '" + mark + "%'").map((x) => x.who);
ok(!rate.includes(mark + '-gestern') && rate.includes(mark + '-heute'), 'Prüfsumme vom Vortag gelöscht, von heute bleibt');

sql("DELETE FROM ideas WHERE text LIKE '" + mark + "%'"); sql("DELETE FROM idea_rate WHERE who LIKE '" + mark + "%'");
console.log(fail ? fail + ' Fehler' : 'alles ok'); process.exit(fail ? 1 : 0);
