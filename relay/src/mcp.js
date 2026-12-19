/* Schmetterlingsfutter – MCP-Zugang für ChatGPT und Claude (und andere KI-Assistenten), seit 29.11.2026.
   Nur lesen, keine Anmeldung, keine Datenbank, Anfrageinhalte werden nicht gespeichert: Die Werkzeuge geben nur öffentliche Inhalte aus,
   die ohnehin auf schmetterlingsfutter.de bzw. im Tagesfeed der App stehen.
   Protokoll: Model Context Protocol, „Streamable HTTP“ ohne Sitzung (jede POST-Anfrage für sich, Antwort als JSON).
   Adresse: https://schmetterlingsfutter-relay.mojamba-automation.workers.dev/mcp (ChatGPT-App)
            dieselbe Adresse mit ?quelle=claude (Claude-Konnektor, seit 18.12.2026)
   Test: node relay/test/mcp.test.mjs */

const FEED_TAGE = 'https://mojambaauto.github.io/amazon-engine/feed/inhalte/naechste-tage.json';
const FEED_FUNDE = 'https://mojambaauto.github.io/amazon-engine/feed/funde.json';
/* 18.12.2026: Links tragen die Herkunft des Assistenten. Nur bekannte Werte; alles andere zählt wie bisher als ChatGPT. */
const QUELLEN = ['chatgpt', 'claude'];
const appLink = (quelle) => `https://app.schmetterlingsfutter.de/?utm_source=${QUELLEN.includes(quelle) ? quelle : 'chatgpt'}&utm_medium=app`;
const VERSIONEN = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const MAX = 64 * 1024;
/* Domain-Nachweis für das OpenAI-Plugin-Portal (öffentlicher Wert, kein Geheimnis), 30.11.2026 */
export const OPENAI_CHALLENGE = 'TbJE8Tujs9yMhxJVoS7YVl9VAz-U8mtoehqxREtzKF4';

/* Spiele der App (Titel/Kurztext wie in js/spiele2.js bzw. js/spiele.js) */
const SPIELE = [
  { t: 'Raupe rät', s: 'Eine Person denkt sich ein Wort aus, die andere rät Buchstabe für Buchstabe. Beim achten Fehler schläft die Raupe ein.' },
  { t: 'Wiese durchsuchen', s: 'Schmetterlinge auf einer Wiese verstecken – und die des anderen finden.' },
  { t: 'Würfelwiese', s: 'Fünf Würfel, 13 Kombinationen – wer holt mehr Punkte?' },
  { t: 'Blumenbeete', s: 'Abwechselnd Zäune ziehen und Beete schließen.' },
  { t: 'Wanderzug', s: 'Backgammon mit Raupen und Schmetterlingen.' },
  { t: 'Wahr oder Falter?', s: 'Echt oder erfunden? Schmetterlings-Wissen im Duell.' },
  { t: 'Zwei Wahrheiten, eine Lüge', s: 'Drei Aussagen über dich – welche davon ist geflunkert?' },
  { t: 'Satz für Satz', s: 'Ihr schreibt abwechselnd eine gemeinsame Geschichte, immer ein Satz pro Zug.' },
  { t: 'Schnitzeljagd', s: 'Eine kleine Überraschung verstecken und mit Hinweisen zum Suchen schicken.' }
];

/* 19.12.2026: Titel zusätzlich in annotations.title – das Anthropic-Verzeichnis verlangt ihn dort (Portal: „Missing title annotation“). */
const TOOLS = [
  {
    name: 'paarfrage_heute',
    title: 'Paarfrage des Tages',
    description: 'Gibt die heutige Gesprächsfrage für Paare aus der App Schmetterlingsfutter zurück (eine Frage pro Tag, für beide Partner gleich). Nutzen, wenn jemand eine Frage für ein Gespräch mit dem Partner oder der Partnerin sucht.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { title: 'Paarfrage des Tages', readOnlyHint: true, openWorldHint: false, destructiveHint: false, idempotentHint: true }
  },
  {
    name: 'spielidee',
    title: 'Spielidee für zwei',
    description: 'Schlägt ein Spiel für Paare aus der App Schmetterlingsfutter vor (an einem Handy oder mit zwei gekoppelten Handys spielbar). Ohne Eingabe: das Spiel des Tages. Mit zufall=true: ein beliebiges.',
    inputSchema: { type: 'object', properties: { zufall: { type: 'boolean', description: 'true = zufälliges Spiel statt Spiel des Tages' } }, additionalProperties: false },
    annotations: { title: 'Spielidee für zwei', readOnlyHint: true, openWorldHint: false, destructiveHint: false, idempotentHint: false }
  },
  {
    name: 'fund_des_tages',
    title: 'Papillons Fund des Tages',
    description: 'Gibt den neuesten „Fund des Tages“ von schmetterlingsfutter.de zurück: ein kurioses, witziges Geschenk (z. B. zum Wichteln) mit Beschreibung und Link zur Fund-Seite auf schmetterlingsfutter.de (dort führt ein Amazon-Partnerlink zum Produkt).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { title: 'Papillons Fund des Tages', readOnlyHint: true, openWorldHint: true, destructiveHint: false, idempotentHint: true }
  }
];

/* 18.12.2026: Eingaben nach dem Schema prüfen (Anthropic-Prüfliste: „Validate inputs and return actionable error messages
   rather than silently accepting invalid data“). Fehler gehen als Werkzeugfehler (isError) zurück, damit der Assistent
   sie sieht und den Aufruf korrigieren kann (MCP SEP-1303); ein unbekanntes Werkzeug bleibt ein Protokollfehler. */
const kurz = (x, n = 40) => { const t = typeof x === 'string' ? x : JSON.stringify(x); return t === undefined ? String(x) : (t.length > n ? t.slice(0, n) + '…' : t); };
export function eingabeFehler(tool, args) {
  /* Runde 3 (18.12.2026): Nur Weglassen ist erlaubt. null ist kein Objekt (MCP-Schema: arguments?: object) und wird wie jede andere
     Nicht-Objekt-Eingabe als Werkzeugfehler gemeldet. */
  if (args === undefined) return null;
  if (args === null || typeof args !== 'object' || Array.isArray(args)) return `Ungültige Eingabe für ${tool.name}: arguments muss ein Objekt sein oder ganz fehlen.`;
  const props = tool.inputSchema.properties || {};
  const erlaubt = Object.keys(props);
  for (const [k, v] of Object.entries(args)) {
    if (!erlaubt.includes(k)) {
      return `Unbekanntes Feld „${kurz(k)}“ für ${tool.name}. ` +
        (erlaubt.length ? `Erlaubt: ${erlaubt.map((e) => `${e} (${props[e].type})`).join(', ')}.` : 'Dieses Werkzeug braucht keine Eingabe.');
    }
    if (props[k].type === 'boolean' && typeof v !== 'boolean') {
      return `Ungültiger Wert für ${k} bei ${tool.name}: erwartet true oder false ohne Anführungszeichen, erhalten ${kurz(v)}.`;
    }
  }
  return null;
}

const heuteBerlin = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const tagNr = (d) => Math.floor(Date.parse(d + 'T00:00:00Z') / 86400000);

async function holeJson(url, fetcher) {
  const r = await fetcher(url, { cf: { cacheTtl: 600, cacheEverything: true } });
  if (!r.ok) throw new Error('feed ' + r.status);
  return r.json();
}

const text = (t, extra) => ({ content: [{ type: 'text', text: t }], ...(extra ? { structuredContent: extra } : {}) });

export async function werkzeug(name, args, fetcher = fetch, datum = heuteBerlin(), quelle = 'chatgpt') {
  const APP = appLink(quelle);
  if (name === 'paarfrage_heute') {
    const d = await holeJson(FEED_TAGE, fetcher);
    const tage = Array.isArray(d && d.tage) ? d.tage : [];
    const tag = tage.find((x) => x.datum === datum) || tage.filter((x) => x.datum <= datum).pop() || tage[0];
    if (!tag || !tag.frage || !tag.frage.t) throw new Error('keine frage');
    return text(`Paarfrage für heute (${tag.datum}): ${tag.frage.t}\n\nJeden Tag eine neue Frage gibt es in der App Schmetterlingsfutter: ${APP}`,
      { datum: tag.datum, frage: tag.frage.t, app: APP });
  }
  if (name === 'spielidee') {
    const i = args && args.zufall === true ? Math.floor(Math.random() * SPIELE.length) : ((tagNr(datum) % SPIELE.length) + SPIELE.length) % SPIELE.length;
    const s = SPIELE[i];
    return text(`Spielidee für zwei: „${s.t}“ – ${s.s}\n\nSpielbar in der App Schmetterlingsfutter (Menü „Spielen“): ${APP}`,
      { spiel: s.t, beschreibung: s.s, app: APP });
  }
  if (name === 'fund_des_tages') {
    const d = await holeJson(FEED_FUNDE, fetcher);
    const liste = (Array.isArray(d) ? d : []).filter((f) => f && f.datum && f.datum <= datum && f.titel && /^f-\d{4}-[a-z0-9-]+$/.test(f.slug || '')).sort((a, b) => (a.datum < b.datum ? 1 : -1));
    const f = liste[0];
    if (!f) throw new Error('kein fund');
    const seite = `https://schmetterlingsfutter.de/funde/${f.slug}/`;
    /* Prüfung 17.12.2026: kein direkter Amazon-Partnerlink in ChatGPT (Amazon: Links nur auf eigenen, angemeldeten Seiten;
       OpenAI 5.4: keine Werbung). Die Fund-Seite trägt Kennzeichnung und Partnerlink. */
    const beschreibung = String(f.text_p || '').replace(/\s*Der Knopf führt[^.]*\.\s*$/, '');
    return text(`Papillons Fund des Tages (${f.datum}): ${f.titel}\n${beschreibung}\n\nZum Fund: ${seite}`,
      { datum: f.datum, titel: f.titel, beschreibung, seite });
  }
  return null;
}

const antwort = (obj, status = 200) => new Response(obj === null ? null : JSON.stringify(obj), {
  status, headers: obj === null ? {} : { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});
const fehler = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

async function eine(m, fetcher, quelle) {
  if (!m || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return fehler(m && m.id, -32600, 'Invalid Request');
  const istNotiz = m.id === undefined || m.id === null;
  if (istNotiz) return null; /* notifications/initialized u. a.: nichts zurück */
  const p = m.params || {};
  switch (m.method) {
    case 'initialize': {
      const v = VERSIONEN.includes(p.protocolVersion) ? p.protocolVersion : VERSIONEN[1];
      return { jsonrpc: '2.0', id: m.id, result: {
        protocolVersion: v,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'schmetterlingsfutter', title: 'Schmetterlingsfutter', version: '1.0.0' },
        instructions: 'Schmetterlingsfutter ist eine App für Paare. Die Werkzeuge liefern die Paarfrage des Tages, eine Spielidee für zwei und den Fund des Tages (Geschenkidee). Nur lesen.'
      } };
    }
    case 'ping': return { jsonrpc: '2.0', id: m.id, result: {} };
    case 'tools/list': return { jsonrpc: '2.0', id: m.id, result: { tools: TOOLS } };
    case 'tools/call': {
      const tool = TOOLS.find((t) => t.name === p.name);
      if (!tool) return fehler(m.id, -32602, `Unknown tool. Available: ${TOOLS.map((t) => t.name).join(', ')}`);
      const ungueltig = eingabeFehler(tool, p.arguments);
      if (ungueltig) return { jsonrpc: '2.0', id: m.id, result: { ...text(ungueltig), isError: true } };
      try { return { jsonrpc: '2.0', id: m.id, result: await werkzeug(p.name, p.arguments || {}, fetcher, undefined, quelle) }; }
      catch (e) { return { jsonrpc: '2.0', id: m.id, result: { ...text('Inhalt gerade nicht abrufbar. Bitte später erneut versuchen.'), isError: true } }; }
    }
    case 'resources/list': return { jsonrpc: '2.0', id: m.id, result: { resources: [] } };
    case 'prompts/list': return { jsonrpc: '2.0', id: m.id, result: { prompts: [] } };
    default: return fehler(m.id, -32601, 'Method not found');
  }
}

export async function mcp(req, fetcher = fetch) {
  if (req.method === 'GET') return new Response('Schmetterlingsfutter MCP – POST JSON-RPC an diese Adresse.', { status: 405, headers: { Allow: 'POST', 'Content-Type': 'text/plain; charset=utf-8' } });
  if (req.method === 'DELETE') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  let body;
  try { const t = await req.text(); if (t.length > MAX) return antwort(fehler(null, -32600, 'Too large'), 413); body = JSON.parse(t); }
  catch (e) { return antwort(fehler(null, -32700, 'Parse error'), 400); }
  const quelle = new URL(req.url).searchParams.get('quelle');
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map((m) => eine(m, fetcher, quelle)))).filter(Boolean);
    return out.length ? antwort(out) : antwort(null, 202);
  }
  const r = await eine(body, fetcher, quelle);
  return r ? antwort(r) : antwort(null, 202);
}
