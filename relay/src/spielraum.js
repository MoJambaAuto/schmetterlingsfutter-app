/* Spielraum (3.66.0): Echtzeit-Verbindung zweier Handys eines Paares – Durable Object je Paar, WebSocket (Hibernation).
   Der Dienst sieht nur verschlüsselte Blöcke. Zugang: gleiche Prüfung wie überall (Paar-ID + Gerät + Token gegen die Tabelle pairs).
   Nachrichten (JSON):
   Handy → Raum  hello {pair, dev, token}   anmelden → Antwort snap
                 live  {body}               nur an den Partner reichen (Würfel-Zwischenbilder), wird nicht gespeichert
                 msg   {body, gid?}          an den Partner reichen; mit gid zusätzlich als „letzter Stand dieses Spiels“ ablegen
                 ping                        Lebenszeichen (automatische Antwort pong, ohne Rechenzeit)
   Raum → Handy  snap {online, items[{gid, body, own}]}  · live {body} · msg {body} · presence {online}
   Aufräumen: Stand wird 30 Tage nach der letzten Ablage gelöscht; „Verbindung trennen“ löscht sofort (/wipe, nur intern). */
const MAX_KEEP = 8;          // letzte Stände (je Spiel einer)
const BODY_MAX = 24 * 1024;  // Zeichen je Block
const KEEP_DAYS = 30;
const RATE_PER_SEC = 120;    // Nachrichten je Sekunde und Verbindung (Würfelfall braucht ~60)
const KEEP_PER_MIN = 40;     // Ablagen je Minute und Verbindung (jede kostet Schreibzeilen)

function sameStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const okDev = (s) => typeof s === 'string' && /^[a-f0-9]{16,64}$/.test(s);
const okTok = (s) => typeof s === 'string' && /^[a-f0-9]{32,64}$/.test(s);
const okPair = (s) => typeof s === 'string' && /^[A-Z2-9]{6}$/.test(s);
const okGid = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(s);

/* Eingang im Worker: nur WebSocket, nur von den echten App-Adressen (WebSocket hat kein CORS – deshalb Herkunft hier prüfen).
   Die Paar-ID steckt nicht in der Adresse: sie kommt erst nach der Verbindung (hello), damit nichts im Protokoll landet. */
export function raumEingang(req, env) {
  if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
  const origin = req.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const dev = env.DEV === '1' && (origin === '' || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)); // nur `wrangler dev --var DEV:1`
  if (!allowed.includes(origin) && !dev) return new Response('origin', { status: 403 });
  /* Die Paar-ID in der Adresse öffnet nichts: danach braucht es hello mit Gerät + Token (Prüfung gegen pairs). */
  const p = new URL(req.url).searchParams.get('p');
  if (!okPair(p)) return new Response('input', { status: 400 });
  return env.RAUM.get(env.RAUM.idFromName(p)).fetch(req);
}
export async function raumLeeren(env, pairId) {
  try { await env.RAUM.get(env.RAUM.idFromName(pairId)).fetch('https://raum.intern/wipe', { method: 'POST' }); } catch (e) { /* Raum war nie belegt */ }
}

export class Spielraum {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS keep (gid TEXT PRIMARY KEY, dev TEXT NOT NULL, body TEXT NOT NULL, at INTEGER NOT NULL)');
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.hostname === 'raum.intern') { /* nur vom Worker aufgerufen (Trennen) */
      for (const s of this.ctx.getWebSockets()) { try { s.close(4001, 'getrennt'); } catch (e) {} }
      await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll();
      return new Response('ok');
    }
    const pair = new WebSocketPair(); const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ ok: false, p: url.searchParams.get('p'), win: 0, wn: 0, kmin: 0, kn: 0 });
    return new Response(null, { status: 101, webSocket: client });
  }
  online(ex) { return [...new Set(this.ctx.getWebSockets().filter((s) => s !== ex).map((s) => (s.deserializeAttachment() || {})).filter((a) => a.ok).map((a) => a.dev))]; }
  send(ws, o) { try { ws.send(JSON.stringify(o)); } catch (e) {} }
  others(ws, o, ex) { const t = JSON.stringify(o); const me = (ws.deserializeAttachment() || {}).dev; for (const s of this.ctx.getWebSockets()) { const a = s.deserializeAttachment() || {}; if (s !== ws && a.ok && a.dev !== me) { try { s.send(t); } catch (e) {} } } }
  async auth(m, p) {
    if (!okPair(m.pair) || m.pair !== p || !okDev(m.dev) || !okTok(m.token)) return false;
    const row = await this.env.DB.prepare('SELECT a_dev, a_tok, b_dev, b_tok FROM pairs WHERE id = ?').bind(m.pair).first();
    if (!row) return false;
    return (row.a_dev === m.dev && sameStr(row.a_tok, m.token)) || (!!row.b_dev && row.b_dev === m.dev && sameStr(row.b_tok, m.token));
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > BODY_MAX + 200) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    const at = ws.deserializeAttachment() || {};
    /* Bremse je Verbindung (Sekundenfenster) */
    const t = Date.now(), sec = Math.floor(t / 1000);
    if (at.win !== sec) { at.win = sec; at.wn = 0; } at.wn++;
    if (at.wn > RATE_PER_SEC) { ws.serializeAttachment(at); return; }
    if (m.t === 'hello') {
      if (at.ok) return;
      if (!(await this.auth(m, at.p))) return ws.close(4003, 'auth');
      at.ok = true; at.dev = m.dev; ws.serializeAttachment(at);
      /* altes Fenster/Tab desselben Geräts ablösen */
      for (const s of this.ctx.getWebSockets()) { if (s !== ws) { const a = s.deserializeAttachment() || {}; if (a.ok && a.dev === m.dev) { try { s.close(4002, 'ersetzt'); } catch (e) {} } } }
      const items = this.sql.exec('SELECT gid, dev, body FROM keep ORDER BY at DESC LIMIT ?', MAX_KEEP).toArray().map((r) => ({ gid: r.gid, body: r.body, own: r.dev === m.dev }));
      this.send(ws, { t: 'snap', online: this.online(), items });
      this.others(ws, { t: 'presence', online: this.online() });
      return;
    }
    if (!at.ok) return ws.close(4003, 'hello first');
    if (m.t === 'live') { if (typeof m.body === 'string' && m.body.length <= BODY_MAX) this.others(ws, { t: 'live', body: m.body }); ws.serializeAttachment(at); return; }
    if (m.t === 'msg') {
      if (typeof m.body !== 'string' || !m.body || m.body.length > BODY_MAX) return;
      this.others(ws, { t: 'msg', body: m.body });
      if (m.gid !== undefined && okGid(m.gid)) {
        const min = Math.floor(t / 60000); if (at.kmin !== min) { at.kmin = min; at.kn = 0; } at.kn++;
        ws.serializeAttachment(at);
        if (at.kn <= KEEP_PER_MIN) {
          this.sql.exec('INSERT INTO keep (gid, dev, body, at) VALUES (?, ?, ?, ?) ON CONFLICT(gid) DO UPDATE SET dev = excluded.dev, body = excluded.body, at = excluded.at', m.gid, at.dev, m.body, t);
          this.sql.exec('DELETE FROM keep WHERE gid NOT IN (SELECT gid FROM keep ORDER BY at DESC LIMIT ?)', MAX_KEEP);
          if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(t + KEEP_DAYS * 864e5);
        }
      } else ws.serializeAttachment(at);
      return;
    }
    ws.serializeAttachment(at);
  }
  async alarm() {
    const last = this.sql.exec('SELECT MAX(at) a FROM keep').toArray()[0].a || 0;
    if (Date.now() - last >= KEEP_DAYS * 864e5) await this.ctx.storage.deleteAll();
    else await this.ctx.storage.setAlarm(last + KEEP_DAYS * 864e5);
  }
  async webSocketClose(ws) { try { ws.close(); } catch (e) {} const a = ws.deserializeAttachment() || {}; if (a.ok) this.others(ws, { t: 'presence', online: this.online(ws) }); }
  async webSocketError(ws) { await this.webSocketClose(ws); }
}
