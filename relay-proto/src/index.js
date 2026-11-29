/* PROTOTYP Spielraum: ein Durable Object je Paar, WebSocket (Hibernation), Server sieht nur verschlüsselte Blöcke.
   Nachrichten (JSON):
   Client → Raum  hello {dev, token, lastSeq}      anmelden, verpasste Ereignisse + Spielstand zurückholen
                  live  {body}                     nur weiterreichen (Würfel-Zwischenstände), wird NICHT gespeichert
                  ev    {id, body}                 gespeichertes Ereignis, bekommt Folgenummer seq, Ack an Absender
                  state {baseN, body}              Spielstand ersetzen, nur wenn baseN == aktuelles n (sonst reject mit aktuellem Stand)
                  stats {}                         Zähler (Tests)
   Raum → Client  snap {n, body, seq, events[], online[]} · live · ev · ack {id, seq} · state {n, body} · reject {n, body} · presence {online[]} */
const MAX_EVENTS = 200;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/test') return new Response(TESTSEITE, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
    const m = /^\/raum\/([A-Za-z0-9]{8,40})$/.exec(url.pathname);
    if (!m) return new Response('not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
    const stub = env.RAUM.get(env.RAUM.idFromName(m[1]));
    return stub.fetch(req);
  }
};

async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join(''); }

export class Spielraum {
  constructor(ctx, env) {
    this.ctx = ctx; this.sql = ctx.storage.sql; this.writes = 0; this.msgs = 0;
    this.sql.exec('CREATE TABLE IF NOT EXISTS devs (dev TEXT PRIMARY KEY, th TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY AUTOINCREMENT, dev TEXT NOT NULL, body TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS state (k INTEGER PRIMARY KEY CHECK (k = 1), n INTEGER NOT NULL, body TEXT NOT NULL)');
  }
  w(cur) { this.writes += cur.rowsWritten || 0; return cur; }
  async fetch() {
    const pair = new WebSocketPair(); const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }
  online(ex) { return [...new Set(this.ctx.getWebSockets().filter((s) => s !== ex).map((s) => (s.deserializeAttachment() || {}).dev).filter(Boolean))]; }
  send(ws, o) { try { ws.send(JSON.stringify(o)); } catch (e) {} }
  others(ws, o) { const t = JSON.stringify(o); for (const s of this.ctx.getWebSockets()) if (s !== ws && (s.deserializeAttachment() || {}).dev) { try { s.send(t); } catch (e) {} } }
  state() { const r = this.sql.exec('SELECT n, body FROM state WHERE k = 1').toArray()[0]; return r || { n: 0, body: null }; }
  async webSocketMessage(ws, raw) {
    this.msgs++;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    const at = ws.deserializeAttachment() || {};
    if (m.t === 'hello') {
      if (typeof m.dev !== 'string' || typeof m.token !== 'string' || m.dev.length > 64) return ws.close(1008, 'input');
      const th = await sha(m.token); const row = this.sql.exec('SELECT th FROM devs WHERE dev = ?', m.dev).toArray()[0];
      if (row) { if (row.th !== th) return ws.close(1008, 'auth'); }
      else {
        if (this.sql.exec('SELECT COUNT(*) c FROM devs').toArray()[0].c >= 2) return ws.close(1008, 'full');
        this.w(this.sql.exec('INSERT INTO devs (dev, th) VALUES (?, ?)', m.dev, th));
      }
      ws.serializeAttachment({ dev: m.dev });
      const st = this.state(); const last = Number(m.lastSeq) || 0;
      const events = this.sql.exec('SELECT seq, dev, body FROM events WHERE seq > ? AND dev != ? ORDER BY seq LIMIT 100', last, m.dev).toArray();
      const seq = (this.sql.exec('SELECT MAX(seq) s FROM events').toArray()[0].s) || 0;
      this.send(ws, { t: 'snap', n: st.n, body: st.body, seq, events, online: this.online() });
      this.others(ws, { t: 'presence', online: this.online() });
      return;
    }
    if (!at.dev) return ws.close(1008, 'hello first');
    if (m.t === 'live') { if (typeof m.body === 'string' && m.body.length < 20000) this.others(ws, { t: 'live', body: m.body }); return; }
    if (m.t === 'ev') {
      if (typeof m.body !== 'string' || m.body.length > 20000) return;
      const seq = this.w(this.sql.exec('INSERT INTO events (dev, body) VALUES (?, ?)', at.dev, m.body)) && this.sql.exec('SELECT MAX(seq) s FROM events').toArray()[0].s;
      this.w(this.sql.exec('DELETE FROM events WHERE seq <= ?', seq - MAX_EVENTS));
      this.send(ws, { t: 'ack', id: m.id, seq });
      this.others(ws, { t: 'ev', seq, body: m.body });
      return;
    }
    if (m.t === 'state') {
      if (typeof m.body !== 'string' || m.body.length > 60000) return;
      const st = this.state();
      if ((Number(m.baseN) || 0) !== st.n) return this.send(ws, { t: 'reject', n: st.n, body: st.body });
      const n = st.n + 1;
      this.w(this.sql.exec('INSERT INTO state (k, n, body) VALUES (1, ?, ?) ON CONFLICT(k) DO UPDATE SET n = excluded.n, body = excluded.body', n, m.body));
      this.send(ws, { t: 'state', n, body: m.body, mine: true });
      this.others(ws, { t: 'state', n, body: m.body });
      return;
    }
    if (m.t === 'stats') return this.send(ws, { t: 'stats', writes: this.writes, msgs: this.msgs });
  }
  async webSocketClose(ws) { try { ws.close(); } catch (e) {} this.others(ws, { t: "presence", online: this.online(ws) }); }
  async webSocketError(ws) { await this.webSocketClose(ws); }
}

/* Messseite: auf zwei Geräten mit gleichem Code öffnen. Gerät A misst die Hin- und Rückzeit über den Raum (A → Raum → B → Raum → A). */
const TESTSEITE = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Spielraum-Messung</title>
<body style="font:20px system-ui;margin:16px;max-width:560px"><h2>Spielraum-Messung</h2>
<p>Code: <input id=c size=10 value="test0001"> Rolle: <button id=a>A: messen</button> <button id=b>B: antworten</button></p><pre id=o style="font-size:18px;white-space:pre-wrap">bereit</pre>
<script>
const o=document.getElementById('o'),log=t=>o.textContent=t;
function conn(role){const code=document.getElementById('c').value.replace(/[^A-Za-z0-9]/g,'')+'xxxxxxxx';
const ws=new WebSocket(location.origin.replace('http','ws')+'/raum/'+code.slice(0,16));const dev='d'+role,tok='t'+code;
ws.onopen=()=>ws.send(JSON.stringify({t:'hello',dev,token:tok,lastSeq:0}));return ws}
document.getElementById('b').onclick=()=>{const ws=conn('B');log('B wartet … (Seite offen lassen)');
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.t==='live'&&m.body.startsWith('p:'))ws.send(JSON.stringify({t:'live',body:'r'+m.body.slice(1)}))}};
document.getElementById('a').onclick=()=>{const ws=conn('A');const rt=[];let n=0;
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.t==='snap')log('A verbunden, warte auf B …');
if(m.t==='presence'&&m.online.includes('dB')&&!n){n=1;send()}
if(m.t==='live'&&m.body.startsWith('r:')){rt.push(performance.now()-parseFloat(m.body.slice(2)));if(rt.length<100)setTimeout(send,50);else done()}};
function send(){ws.send(JSON.stringify({t:'live',body:'p:'+performance.now()}))}
function done(){const s=[...rt].sort((x,y)=>x-y),q=p=>s[Math.floor(p*(s.length-1))].toFixed(0);log('Hin+Rück über den Raum, 100 Messungen (ms)\nMedian '+q(.5)+'\np95 '+q(.95)+'\nmax '+q(1)+'\nEinzelweg ca. '+(q(.5)/2).toFixed(0)+' ms')}};
</script>`;
