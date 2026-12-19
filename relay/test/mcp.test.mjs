// MCP-Zugang (29.11.2026): node relay/test/mcp.test.mjs [https://…/mcp]
// Ohne Adresse: prüft src/mcp.js direkt (Feeds live von GitHub Pages). Mit Adresse: gegen den laufenden Dienst.
import { mcp } from '../src/mcp.js';
const ZIEL = process.argv[2];
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const rufe = async (body, quelle) => {
  const init = { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: JSON.stringify(body) };
  const adresse = (ZIEL || 'https://x/mcp') + (quelle ? `?quelle=${encodeURIComponent(quelle)}` : '');
  const r = ZIEL ? await fetch(adresse, init) : await mcp(new Request(adresse, init), (u) => fetch(u));
  const t = await r.text();
  return [r.status, t ? JSON.parse(t) : null];
};

let [s, r] = await rufe({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } });
ok(s === 200 && r.result.protocolVersion === '2025-06-18' && r.result.capabilities.tools, 'initialize');
[s, r] = await rufe({ jsonrpc: '2.0', method: 'notifications/initialized' });
ok(s === 202 && r === null, 'Notiz → 202 ohne Inhalt');
[s, r] = await rufe({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
ok(s === 200 && r.result.tools.length === 3 && r.result.tools.every((t) => t.annotations.readOnlyHint), 'tools/list: 3 Werkzeuge, alle nur lesend');
ok(r.result.tools.every((t) => t.title && t.annotations.title === t.title), 'tools/list: Titel auch in annotations.title (Anthropic-Verzeichnis)');
for (const name of ['paarfrage_heute', 'spielidee', 'fund_des_tages']) {
  [s, r] = await rufe({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name, arguments: {} } });
  const t = r.result && r.result.content && r.result.content[0].text;
  ok(s === 200 && !r.result.isError && t && t.length > 20, `${name}: ${t ? t.split('\n')[0] : '—'}`);
}
[s, r] = await rufe({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'fund_des_tages', arguments: {} } });
{ const t = r.result.content[0].text, sc = r.result.structuredContent || {};
  ok(!/amazon\./i.test(t) && !sc.link && /^https:\/\/schmetterlingsfutter\.de\/funde\/f-\d{4}-[a-z0-9-]+\/$/.test(sc.seite || ''), 'fund_des_tages: nur eigene Fund-Seite, kein direkter Amazon-Link'); }
[s, r] = await rufe({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'spielidee', arguments: { zufall: true } } });
ok(s === 200 && !r.result.isError, 'spielidee zufall');
[s, r] = await rufe({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'gibtsnicht' } });
ok(r.error && r.error.code === -32602, 'unbekanntes Werkzeug → Fehler');
[s, r] = await rufe({ jsonrpc: '2.0', id: 6, method: 'gibtsnicht' });
ok(r.error && r.error.code === -32601, 'unbekannte Methode → Fehler');
/* 18.12.2026: Herkunft der Links je Assistent (ChatGPT ohne Zusatz, Claude mit ?quelle=claude) */
[s, r] = await rufe({ jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'paarfrage_heute', arguments: {} } });
ok(/utm_source=chatgpt&/.test(r.result.content[0].text) && /utm_source=chatgpt&/.test(r.result.structuredContent.app), 'ohne quelle: Links mit utm_source=chatgpt (ChatGPT-App unverändert)');
[s, r] = await rufe({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'spielidee', arguments: {} } }, 'claude');
ok(/utm_source=claude&/.test(r.result.content[0].text) && /utm_source=claude&/.test(r.result.structuredContent.app), 'quelle=claude: Links mit utm_source=claude');
[s, r] = await rufe({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'paarfrage_heute', arguments: {} } }, 'x"><b>');
ok(/utm_source=chatgpt&/.test(r.result.content[0].text) && !/<b>/.test(r.result.content[0].text), 'unbekannte quelle: kein fremder Wert im Link');
[s, r] = await rufe([{ jsonrpc: '2.0', id: 11, method: 'tools/call', params: { name: 'paarfrage_heute', arguments: {} } }], 'claude');
ok(Array.isArray(r) && /utm_source=claude&/.test(r[0].result.content[0].text), 'Stapel-Anfrage mit quelle=claude');
[s, r] = await rufe({ jsonrpc: '2.0', id: 12, method: 'tools/call', params: { name: 'gibtsnicht' } }, 'claude');
ok(r.error && /paarfrage_heute, spielidee, fund_des_tages/.test(r.error.message), 'unbekanntes Werkzeug nennt die vorhandenen');
/* 18.12.2026: Eingaben werden geprüft, Fehler kommen als Werkzeugfehler mit verständlichem Text zurück */
const werkzeugFehler = (r) => r && r.result && r.result.isError === true && !r.error ? r.result.content[0].text : '';
[s, r] = await rufe({ jsonrpc: '2.0', id: 13, method: 'tools/call', params: { name: 'spielidee', arguments: { zufall: 'false' } } });
ok(s === 200 && /zufall/.test(werkzeugFehler(r)) && /true oder false/.test(werkzeugFehler(r)), 'spielidee mit zufall als Text → Werkzeugfehler mit Hinweis');
[s, r] = await rufe({ jsonrpc: '2.0', id: 14, method: 'tools/call', params: { name: 'paarfrage_heute', arguments: { datum: '2026-12-24' } } });
ok(/Unbekanntes Feld „datum“/.test(werkzeugFehler(r)) && /keine Eingabe/.test(werkzeugFehler(r)), 'paarfrage_heute mit fremdem Feld → Werkzeugfehler');
[s, r] = await rufe({ jsonrpc: '2.0', id: 15, method: 'tools/call', params: { name: 'spielidee', arguments: { zufall: true, farbe: 'blau' } } });
ok(/Unbekanntes Feld „farbe“/.test(werkzeugFehler(r)) && /zufall \(boolean\)/.test(werkzeugFehler(r)), 'spielidee mit fremdem Feld → nennt das erlaubte');
[s, r] = await rufe({ jsonrpc: '2.0', id: 16, method: 'tools/call', params: { name: 'fund_des_tages', arguments: ['x'] } });
ok(/muss ein Objekt sein/.test(werkzeugFehler(r)), 'arguments als Liste → Werkzeugfehler');
[s, r] = await rufe({ jsonrpc: '2.0', id: 17, method: 'tools/call', params: { name: 'spielidee', arguments: { zufall: false } } });
ok(s === 200 && !r.result.isError && /Spielidee/.test(r.result.content[0].text), 'spielidee mit zufall=false → Spiel des Tages');
[s, r] = await rufe({ jsonrpc: '2.0', id: 18, method: 'tools/call', params: { name: 'paarfrage_heute' } });
ok(s === 200 && !r.result.isError, 'ohne arguments → normale Antwort');
[s, r] = await rufe({ jsonrpc: '2.0', id: 19, method: 'tools/call', params: { name: 'spielidee', arguments: { ['x'.repeat(500)]: 1 } } });
ok(werkzeugFehler(r) !== '' && werkzeugFehler(r).length < 200, 'langes fremdes Feld → Werkzeugfehler, Text gekürzt');
/* Runde 3 (18.12.2026): fehlende arguments und {} sind erlaubt, null nicht – für alle drei Werkzeuge */
let nr = 30;
for (const name of ['paarfrage_heute', 'spielidee', 'fund_des_tages']) {
  [s, r] = await rufe({ jsonrpc: '2.0', id: nr++, method: 'tools/call', params: { name } });
  ok(s === 200 && r.result && !r.result.isError, `${name} ohne arguments → normale Antwort`);
  [s, r] = await rufe({ jsonrpc: '2.0', id: nr++, method: 'tools/call', params: { name, arguments: {} } });
  ok(s === 200 && r.result && !r.result.isError, `${name} mit {} → normale Antwort`);
  [s, r] = await rufe({ jsonrpc: '2.0', id: nr++, method: 'tools/call', params: { name, arguments: null } });
  ok(s === 200 && /muss ein Objekt sein oder ganz fehlen/.test(werkzeugFehler(r)), `${name} mit arguments: null → Werkzeugfehler`);
}
[s, r] = await rufe({ jsonrpc: '2.0', id: nr++, method: 'tools/call', params: { name: 'spielidee', arguments: { zufall: null } } });
ok(/true oder false/.test(werkzeugFehler(r)), 'spielidee mit zufall: null → Werkzeugfehler');
console.log(fail ? `${fail} Fehler` : 'alles ok'); process.exit(fail ? 1 : 0);
