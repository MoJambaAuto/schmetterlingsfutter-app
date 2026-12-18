// MCP-Zugang (29.11.2026): node relay/test/mcp.test.mjs [https://…/mcp]
// Ohne Adresse: prüft src/mcp.js direkt (Feeds live von GitHub Pages). Mit Adresse: gegen den laufenden Dienst.
import { mcp } from '../src/mcp.js';
const ZIEL = process.argv[2];
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const rufe = async (body) => {
  const init = { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: JSON.stringify(body) };
  const r = ZIEL ? await fetch(ZIEL, init) : await mcp(new Request('https://x/mcp', init), (u) => fetch(u));
  const t = await r.text();
  return [r.status, t ? JSON.parse(t) : null];
};

let [s, r] = await rufe({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } });
ok(s === 200 && r.result.protocolVersion === '2025-06-18' && r.result.capabilities.tools, 'initialize');
[s, r] = await rufe({ jsonrpc: '2.0', method: 'notifications/initialized' });
ok(s === 202 && r === null, 'Notiz → 202 ohne Inhalt');
[s, r] = await rufe({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
ok(s === 200 && r.result.tools.length === 3 && r.result.tools.every((t) => t.annotations.readOnlyHint), 'tools/list: 3 Werkzeuge, alle nur lesend');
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
console.log(fail ? `${fail} Fehler` : 'alles ok'); process.exit(fail ? 1 : 0);
