/* Schmetterlingsfutter – Echtzeit-Verbindung (LZEZ, 3.66.0)
   Während ein Spiel zu zweit offen ist, hält die App eine WebSocket-Verbindung zum Spielraum des Paares (Relay, Durable Object).
   Züge und Würfelfall kommen dadurch sofort beim Schatz an statt erst beim nächsten Abfragen (vorher alle 2,5 s).
   Alles bleibt Ende-zu-Ende verschlüsselt (gleiche Schlüssel wie die Nachrichten). Der alte Weg (Abfragen) läuft unverändert weiter:
   fällt die Verbindung aus oder ist die App des Schatzes älter, merkt man nichts außer der Verzögerung von früher.
   Der Spielraum legt je Spiel den letzten Stand (verschlüsselt) ab – ein Handy, das seine Daten verloren hat, bekommt ihn zurück. */
(function () {
  'use strict';
  const L = window.LZ; if (!L) return;
  const P = () => window.LZP;
  let ws = null, want = false, wantGame = false, probing = false, ready = false, partnerOn = false, retry = 0, retryT = 0, pingT = 0, pongT = 0, chain = Promise.resolve();
  const handlers = [], readyCbs = [];

  /* Nachbesserung 4 (eigene Gegenprobe, 18.12.2026): Den Spielraum öffnet die App erst nach dem eigenen „Ja“ auf „Ist das dein Schatz?“.
     Vorher ging über ihn ein Spielstand (keep) am Sendefilter vorbei (js/partner.js send(): vor dem Ja nur das Hallo). */
  const confirmed = () => !!(P() && P().P && P().P().partner && !P().P().partner.check);
  const usable = () => !!(P() && P().paired && P().paired() && P().joined && P().joined() && confirmed() && P().RELAY && window.WebSocket && navigator.onLine !== false && document.visibilityState !== 'hidden');
  const me = () => P().devId();
  function clearTimers() { clearInterval(pingT); clearTimeout(pongT); clearTimeout(retryT); pingT = pongT = retryT = 0; }
  function drop(code) { clearTimers(); const w = ws; ws = null; ready = false; partnerOn = false; if (w) { w.onclose = w.onmessage = w.onerror = null; try { w.close(code || 1000); } catch (e) {} } }

  function connect() {
    if (ws || !want || !usable()) return;
    const part = P().P().partner; let w;
    try { w = new WebSocket(P().RELAY.replace(/^http/, 'ws') + '/raum?p=' + encodeURIComponent(part.pair)); } catch (e) { return later(); }
    ws = w;
    w.onopen = () => { try { w.send(JSON.stringify({ t: 'hello', pair: part.pair, dev: me(), token: part.token })); } catch (e) {} };
    w.onmessage = async (ev) => {
      if (ws !== w) return;
      if (ev.data === 'pong') { clearTimeout(pongT); return; }
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.t === 'snap') {
        ready = true; retry = 0; partnerOn = (m.online || []).some((d) => d !== me());
        pingT = setInterval(() => { try { w.send('ping'); } catch (e) {} clearTimeout(pongT); pongT = setTimeout(() => { if (ws === w) { drop(); later(true); } }, 6000); }, 10000); /* 3.71.3: alle 10 s statt 25 s prüfen – eine still abgerissene Verbindung (Funkzelle gewechselt) fällt nach höchstens 16 s auf statt nach 35 s */
        for (const it of m.items || []) { const obj = await P().dec(it.body); if (obj) emit(obj, { snap: true, own: !!it.own }); }
        readyCbs.forEach((f) => { try { f(); } catch (e) {} });
      } else if (m.t === 'presence') { partnerOn = (m.online || []).some((d) => d !== me()); }
      else if ((m.t === 'live' || m.t === 'msg') && typeof m.body === 'string') { const obj = await P().dec(m.body); if (obj) emit(obj, { snap: false }); }
    };
    w.onclose = (e) => {
      if (ws !== w) return; ws = null; const was = ready; ready = false; partnerOn = false; clearTimers();
      if (e.code === 4001 || e.code === 4002 || e.code === 4003) { want = false; return; } /* getrennt / anderes Fenster / Zugang ungültig: nicht dagegen anrennen */
      if (want) later(was);
    };
    w.onerror = () => {};
  }
  function later(quick) { clearTimeout(retryT); if (!want) return; const ms = quick ? 300 : Math.min(15000, 1000 * Math.pow(2, retry++)); retryT = setTimeout(connect, ms); }
  function emit(obj, meta) { handlers.forEach((f) => { try { f(obj, meta); } catch (e) {} }); }

  function start() { wantGame = true; want = true; connect(); }
  function stop() { wantGame = false; if (!probing) { want = false; drop(); } }
  /* Kurz anklopfen: nur den letzten Stand der Spiele abholen (z. B. nach neuem Handy oder gelöschten App-Daten), dann wieder zu.
     Läuft beim App-Start einmal und beim Antippen einer Spiele-Kachel; ein offenes Spiel behält die Verbindung. */
  function probe() {
    if (probing || ready || !usable()) return Promise.resolve(false);
    return new Promise((res) => {
      probing = true; want = true; let done = false;
      const fin = (ok) => { if (done) return; done = true; probing = false; if (!wantGame) { want = false; drop(); } res(ok); };
      readyCbs.push(() => setTimeout(() => fin(true), 250)); setTimeout(() => fin(false), 4000);
      connect();
    });
  }
  async function pack(obj) { return P().enc(Object.assign({ at: Date.now() }, obj)); }
  /* Zwischenbild (Würfel fällt …): nur durchreichen, nichts wird abgelegt */
  function live(obj) { if (!ready || !confirmed()) return false; const w = ws; chain = chain.then(async () => { const body = await pack(obj); if (ws === w && ready) w.send(JSON.stringify({ t: 'live', body })); }).catch(() => {}); return true; }
  /* Zug/Stand: sofort an den Schatz und als letzter Stand dieses Spiels ablegen */
  function keep(gid, obj) { if (!ready || !confirmed()) return false; const w = ws; chain = chain.then(async () => { const body = await pack(obj); if (ws === w && ready) w.send(JSON.stringify({ t: 'msg', gid, body })); }).catch(() => {}); return true; }

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { drop(); } else if (want) { retry = 0; connect(); } });
  /* beim App-Start einmal nachsehen, ob der Raum einen Spielstand hat, den dieses Handy nicht kennt */
  setTimeout(() => { if (usable()) probe(); }, 5000);
  window.addEventListener('online', () => { if (want) { retry = 0; connect(); } });
  window.addEventListener('offline', () => { drop(); });
  window.LZEZ = { start, stop, probe, live, keep, ready: () => ready, partnerOnline: () => ready && partnerOn, onMsg: (f) => handlers.push(f), onReady: (f) => readyCbs.push(f) };
})();
