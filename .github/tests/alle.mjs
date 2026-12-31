// Alle Tests von App und Dienst (24.12.2026, Claude) – läuft vor jeder Veröffentlichung in .github/workflows/neue-adresse.yml.
// Einmal vorher:  npm ci --prefix .github/tests && npx --prefix .github/tests playwright install chromium
// Aufruf:         node .github/tests/alle.mjs              alle Gruppen nacheinander
//                 node .github/tests/alle.mjs <Gruppe>     nur eine (Namen siehe GRUPPEN)
//                 node .github/tests/alle.mjs --liste      prüft nur, ob jede Testdatei und jede Gruppe eingetragen ist
// Neue Testdatei: unten in eine Gruppe eintragen, sonst wird die Veröffentlichung rot. Kein Test wird still ausgelassen.
// Der Dienst läuft dafür nur lokal (Port 8787) in einer Kopie von relay/ mit leerer Datenbank und frisch erzeugtem Test-Schlüssel;
// der echte Dienst und echte Paare werden nie berührt. Je Gruppe ein eigener Dienst, weil manche Tests andere Grenzen brauchen.
import { spawn, execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const HIER = import.meta.dirname, WURZEL = path.resolve(HIER, '..', '..'), MODULE = path.join(HIER, 'node_modules');
const WRANGLER = path.join(MODULE, 'wrangler', 'bin', 'wrangler.js'), DIENST = 'http://127.0.0.1:8787', MAX_MIN = 8;

/* dienst: false = keiner nötig, sonst Zusatzangaben für wrangler dev. push: Test-Schlüssel für Mitteilungen.
   alt: ältere App-Version, gegen die der Test mitprüft (OLD_ROOT). args: Angaben für die Datei. */
const GRUPPEN = {
  'app-einzeln': { dienst: false, dateien: ['test/umzug-sicherheit-e2e.mjs', 'test/wuerfelwiese-e2e.mjs', 'test/weitersagen-e2e.mjs', 'test/zurueck-e2e.mjs', 'test/heute-breite-e2e.mjs'] },
  'app-themenreise': { dienst: false, dateien: ['test/themenreise-e2e.mjs'], alt: '3.80.0' },
  'app-zu-zweit': { dienst: [], dateien: ['test/einstieg-e2e.mjs', 'test/spielraum-e2e.mjs', 'test/koenig-e2e.mjs', 'test/wuerfelwiese-zwei-e2e.mjs'] },
  /* 11 Szenarien mit je gut einer Minute: vier Teile gleichzeitig */
  ...Object.fromEntries([1, 2, 3, 4].map((n) => ['app-koenigsflug-' + n, { dienst: [], dateien: ['test/koenig-zwei-e2e.mjs'], args: [`teil:${n}/4`] }])),
  'app-sicherheit': { dienst: [], dateien: ['test/sicherheit-e2e.mjs'], alt: '3.74.1' },
  'mitteilungen': { dienst: [], push: true, dateien: ['relay/test/push.test.mjs', 'test/beitritt-e2e.mjs'] },
  'dienst': { dienst: ['--test-scheduled'], dateien: ['relay/test/buehne.test.mjs', 'relay/test/raum.test.mjs', 'relay/test/sicherheit.test.mjs', 'relay/test/einsendungen.test.mjs'] },
  'dienst-bremsen': { push: true, dienst: ['LIM_MSG_IP_DAY:6', 'LIM_MSG_DAY:10', 'LIM_MAX_PAIR_CHARS:20000', 'LIM_MAX_DECKS:3', 'LIM_MATCH_IP_DAY:8', 'LIM_PUSH_IP_DAY:2', 'LIM_PER_MIN_read:15', 'LIM_PER_MIN_nauth:5'].flatMap((v) => ['--var', v]), dateien: ['relay/test/bremsen.test.mjs'] },
  /* braucht die öffentlichen Tages-Dateien im Netz; hält deshalb die Veröffentlichung nicht auf (siehe Workflow) */
  'assistenten': { dienst: false, dateien: ['relay/test/mcp.test.mjs'] }
};

/* 1) Liste vollständig? Jede Testdatei eingetragen, nichts doppelt, jede Gruppe im Workflow. */
function listePruefen() {
  const da = [...readdirSync(path.join(WURZEL, 'test')).map((f) => 'test/' + f), ...readdirSync(path.join(WURZEL, 'relay/test')).map((f) => 'relay/test/' + f)].filter((f) => f.endsWith('.mjs'));
  const laeufe = Object.values(GRUPPEN).flatMap((g) => g.dateien.map((f) => [f, ...(g.args || [])].join(' '))), drin = [...new Set(laeufe.map((l) => l.split(' ')[0]))], ablauf = readFileSync(path.join(WURZEL, '.github/workflows/neue-adresse.yml'), 'utf8');
  const fehler = [
    ...da.filter((f) => !drin.includes(f)).map((f) => f + ' steht in keiner Gruppe'),
    ...drin.filter((f) => !da.includes(f)).map((f) => f + ' ist eingetragen, fehlt aber im Ordner'),
    ...laeufe.filter((l, i) => laeufe.indexOf(l) !== i).map((l) => l + ' ist doppelt eingetragen'),
    ...Object.keys(GRUPPEN).filter((g) => !new RegExp('(^|[\\s,\\[])' + g + '(?=[\\s,\\]]|$)', 'm').test(ablauf)).map((g) => 'Gruppe ' + g + ' fehlt in neue-adresse.yml')
  ];
  if (fehler.length) { console.error('Testliste unvollständig (.github/tests/alle.mjs):\n- ' + fehler.join('\n- ')); process.exit(1); }
  console.log(`Testliste vollständig: ${da.length} Dateien in ${Object.keys(GRUPPEN).length} Gruppen.`);
}

const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const umgebung = (mehr) => ({ ...process.env, NODE_PATH: [MODULE, process.env.NODE_PATH].filter(Boolean).join(path.delimiter), WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true', CI: '1', ...mehr });
/* Eigene Prozessgruppe, damit beim Beenden auch die Helfer (workerd, Chromium) mitgehen */
const beende = (p) => { try { process.kill(-p.pid, 'SIGKILL'); } catch (e) { /* schon weg */ } };
const laeuft = async () => { try { await fetch(DIENST + '/'); return true; } catch (e) { return false; } };

/* 2) Dienst in einer Kopie starten: nichts landet im Repo, jede Gruppe beginnt mit leerer Datenbank */
async function dienstStarten(g) {
  if (await laeuft()) throw new Error('Auf Port 8787 läuft schon ein Dienst – erst beenden, sonst prüfen die Tests den falschen.');
  const ordner = mkdtempSync(path.join(tmpdir(), 'sf-dienst-')), relay = path.join(ordner, 'relay');
  cpSync(path.join(WURZEL, 'relay'), relay, { recursive: true, filter: (f) => !/[\\/](node_modules|\.wrangler|\.dev\.vars)$/.test(f) });
  symlinkSync(MODULE, path.join(relay, 'node_modules'), 'dir');
  if (g.push) execFileSync(process.execPath, ['test/push.test.mjs', '--setup'], { cwd: relay, stdio: 'inherit' });
  execFileSync(process.execPath, [WRANGLER, 'd1', 'migrations', 'apply', 'schmetterlingsfutter', '--local'], { cwd: relay, env: umgebung(), stdio: ['ignore', 'ignore', 'inherit'] });
  const p = spawn(process.execPath, [WRANGLER, 'dev', '--port', '8787', '--ip', '127.0.0.1', '--var', 'DEV:1', ...g.dienst], { cwd: relay, env: umgebung(), detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { log = (log + d).slice(-6000); });
  const zu = () => { beende(p); rmSync(ordner, { recursive: true, force: true }); };
  for (let i = 0; i < 120; i++) { if (await laeuft()) return { relay, zu }; if (p.exitCode !== null) break; await warte(500); }
  zu(); throw new Error('Der lokale Dienst startet nicht:\n' + log);
}

/* Ältere App-Version aus der Versionsgeschichte holen. Gesucht wird nach der Versionsnummer, weil die Kennungen der Uploads in den
   beiden Repos verschieden sind. Fehlt sie, wird der Test rot statt den Abschnitt still zu überspringen. */
function alteApp(version) {
  const git = (...a) => execFileSync('git', ['-C', WURZEL, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const id = git('log', '--reverse', '--format=%H', `-SD.version = '${version}'`, '--', 'js/data2.js').split('\n')[0];
  if (!id) throw new Error(`App-Version ${version} fehlt in der Versionsgeschichte (Checkout mit fetch-depth: 0?)`);
  const ordner = mkdtempSync(path.join(tmpdir(), 'sf-alt-'));
  execFileSync('tar', ['-x', '-C', ordner], { input: execFileSync('git', ['-C', WURZEL, 'archive', id], { maxBuffer: 1 << 30 }) });
  return ordner;
}

function datei(f, g, relay, alt) {
  const cwd = relay && f.startsWith('relay/') ? relay : WURZEL, ziel = relay && f.startsWith('relay/') ? f.slice(6) : f;
  const env = umgebung({ ...(alt && { OLD_ROOT: alt }), ...(relay ? { RELAY_DIR: relay, D1_CMD: `"${process.execPath}" "${WRANGLER}" d1 execute schmetterlingsfutter --local` } : {}) });
  return new Promise((fertig) => {
    const start = Date.now(), p = spawn(process.execPath, [ziel, ...(g.args || [])], { cwd, env, detached: true, stdio: 'inherit' });
    let grund = ''; const uhr = setTimeout(() => { grund = `nach ${MAX_MIN} Minuten abgebrochen`; beende(p); }, MAX_MIN * 60e3);
    p.on('exit', (code) => { clearTimeout(uhr); beende(p); fertig({ f, gut: code === 0, grund: grund || (code === 0 ? '' : 'Prüfung fehlgeschlagen'), s: Math.round((Date.now() - start) / 1000) }); });
  });
}

listePruefen();
const wahl = process.argv[2];
if (wahl !== '--liste') {
  if (wahl && !GRUPPEN[wahl]) { console.error(`Gruppe „${wahl}“ gibt es nicht. Vorhanden: ${Object.keys(GRUPPEN).join(', ')}`); process.exit(1); }
  if (!existsSync(WRANGLER)) { console.error('Werkzeuge fehlen: npm ci --prefix .github/tests'); process.exit(1); }
  const ergebnis = [];
  for (const name of wahl ? [wahl] : Object.keys(GRUPPEN)) {
    const g = GRUPPEN[name]; let d = null, alt = null;
    try {
      if (g.alt) alt = alteApp(g.alt);
      if (g.dienst) d = await dienstStarten(g);
      for (const f of g.dateien) { console.log(`\n===== ${f} =====`); ergebnis.push(await datei(f, g, d && d.relay, alt)); }
    } catch (e) { console.error(e.message); ergebnis.push({ f: name, gut: false, grund: e.message.split('\n')[0], s: 0 }); }
    finally { if (alt) rmSync(alt, { recursive: true, force: true }); if (d) { d.zu(); await warte(500); } }
  }
  console.log('\n===== Ergebnis =====');
  for (const r of ergebnis) console.log(`${r.gut ? '✓' : '✗'} ${r.f} (${r.s} s)${r.grund ? ' – ' + r.grund : ''}`);
  if (ergebnis.some((r) => !r.gut)) { console.error('\nMindestens ein Test ist rot – so geht nichts live.'); process.exit(1); }
  console.log('\nAlles grün.');
}
