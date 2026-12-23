/* Würfelwiese als eigene Seite: Verbindung zweier Handys (23.12.2026)
   Stellt spiele2.js und echtzeit.js dieselbe Schnittstelle bereit wie js/partner.js in der Haupt-App (window.LZP), nur ohne alles,
   was dort zum Paar gehört. So laufen Züge, rollende Würfel und Nachsenden bei Funkloch über denselben Code wie in der Haupt-App.
   Dienst: der vorhandene Relay, unverändert. Ende-zu-Ende verschlüsselt (AES-GCM) mit eigenem Salz „wuerfelwiese|…“, damit ein Code
   nie in der Haupt-App gilt und umgekehrt. Übertragen werden nur Name und Spielzüge.
   Einladung: Link mit dem Code hinter „#“ – dieser Teil einer Adresse wird nicht an den Server übertragen. */
(function () {
  'use strict';
  const L = window.LZ; if (!L) return;
  const S = L.S, RELAY = window.WW_RELAY || 'https://schmetterlingsfutter-relay.mojamba-automation.workers.dev';
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', SECRET = 20, FASSUNG = 2;
  const N = () => { if (!S.net || typeof S.net !== 'object') S.net = {}; return S.net; };
  const part = () => N().part || null;
  const enc8 = new TextEncoder(), dec8 = new TextDecoder(), subtle = window.crypto && crypto.subtle;
  const bytes = (n) => crypto.getRandomValues(new Uint8Array(n));
  const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const devId = () => { if (!N().dev) { N().dev = hex(bytes(16)); L.save(); } return N().dev; };
  const handlers = {}; let onChange = () => {};

  const hkdf = (secret, use) => subtle.importKey('raw', enc8.encode(secret), 'HKDF', false, [use]);
  async function proof(secret) { return hex(new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: enc8.encode('wuerfelwiese|join'), info: enc8.encode('join') }, await hkdf(secret, 'deriveBits'), 128))); }
  let key = null, keyFor = '';
  async function aes() {
    const p = part(); if (!p) throw new Error('getrennt'); const id = p.pair + '|' + p.secret; if (key && keyFor === id) return key;
    const k = await subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc8.encode('wuerfelwiese|' + p.pair), info: enc8.encode('aes') }, await hkdf(p.secret, 'deriveKey'), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    key = k; keyFor = id; return k;
  }
  async function enc(obj) { const iv = bytes(12); return b64(iv) + '.' + b64(await subtle.encrypt({ name: 'AES-GCM', iv }, await aes(), enc8.encode(JSON.stringify(Object.assign({}, obj, { name: S.sender, v: FASSUNG }))))); }
  async function dec(body) {
    try {
      const k = await aes(), [iv, ct] = body.split('.'), o = JSON.parse(dec8.decode(await subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, k, unb64(ct))));
      const p = part(); if (!o || typeof o !== 'object' || !p) return null;
      if (!o.v && !p.alt) { p.alt = 1; L.save(); L.toast('Das andere Handy braucht die neueste Würfelwiese'); } // Android-Fassung 1.0 spricht eine andere Sprache
      if (o.v && p.alt) { delete p.alt; L.save(); }
      const n = typeof o.name === 'string' ? o.name.trim().slice(0, 14) : ''; if (n && n !== p.name) { p.name = n; L.save(); }
      return o;
    } catch (e) { return null; }
  }

  async function post(path, body, anon) {
    const p = part() || {}, ctrl = new AbortController(), to = setTimeout(() => ctrl.abort(), 12000);
    let res;
    try { res = await fetch(RELAY + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal, body: JSON.stringify(Object.assign(anon ? {} : { pair: p.pair, dev: devId(), token: p.token }, body)) }); } finally { clearTimeout(to); }
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(d.error || 'HTTP ' + res.status); e.status = res.status; if (res.status === 401 && !anon && part() === p) forget(true); throw e; }
    return d;
  }

  function set(pair, token, secret, role) { N().part = { pair, token, secret, role, joined: role === 'b', name: '', g2k: ['wuerfel'], hallo: role === 'b' }; L.save(); }
  function forget(fremd) {
    if (window.LZEZ) window.LZEZ.stop(); delete N().part; key = null; L.save();
    if (window.LZG2) window.LZG2.pairEnded(); // laufende Spiele dieser Verbindung enden hier
    onChange(fremd ? 'getrennt' : '');
  }
  async function create() { if (part()) await leave(); const secret = Array.from(bytes(SECRET), (x) => ABC[x % ABC.length]).join(''); const r = await post('/pair/new', { dev: devId(), jt: await proof(secret), ck: 1 }, true); set(r.pair, r.token, secret, 'a'); }
  function parse(raw) { const c = String(raw || '').split('#c=').pop().toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 6 + SECRET && /^[A-Z2-9]+$/.test(c) ? { pair: c.slice(0, 6), secret: c.slice(6) } : null; }
  async function join(raw) {
    const c = parse(raw); if (!c) { const e = new Error('code'); e.status = 400; throw e; }
    if (part() && part().pair === c.pair) return; if (part()) await leave();
    const r = await post('/pair/join', { pair: c.pair, dev: devId(), jt: await proof(c.secret), ck: 1 }, true);
    set(c.pair, r.token, c.secret, 'b'); await pull();
  }
  async function leave() { try { await post('/pair/leave', {}); } catch (e) { if (e.status !== 401) throw e; } if (part()) forget(false); }

  const send = async (o) => { const p = part(); if (!p) throw new Error('getrennt'); const body = await enc(Object.assign({ at: Date.now() }, o)); if (part() !== p) throw new Error('getrennt'); return post('/msg/send', { body, quiet: true }); };
  let pulling = null;
  function pull() { if (!pulling) pulling = doPull().finally(() => { pulling = null; }); return pulling; }
  async function doPull() {
    const p = part(); if (!p) return;
    try {
      const r = await post('/msg/pull', {}); if (part() !== p) return;
      const neu = r.joined && !p.joined; if (neu) { p.joined = true; p.hallo = true; L.save(); }
      const ids = [];
      for (const m of r.messages || []) { const o = await dec(m.body); if (part() !== p) return; ids.push(m.id); if (o && handlers[o.t]) handlers[o.t](o, m.created); }
      if (ids.length) await post('/msg/ack', { ids });
      if (p.hallo && p.joined) { await send({ t: 'hello' }); p.hallo = false; L.save(); }
      if (neu || ids.length) onChange('');
    } catch (e) { /* Funkloch: der nächste Abruf holt es nach; 401 ist in post() behandelt */ }
  }

  window.LZP = {
    RELAY, devId, enc, dec, send, pull, create, join, leave, parse,
    P: () => ({ partner: part() }), paired: () => !!part(), joined: () => !!(part() && part().joined), online: () => navigator.onLine !== false,
    /* An einem Handy heißt die zweite Person so, wie auf dem Startbild eingetragen */
    partnerName: () => (window.WW && window.WW.modus() === 'relay' && part() ? part().name || 'Schatz' : S.receiver || 'Schatz'),
    code: () => (part() ? part().pair + part().secret : ''), moeglich: () => !!(subtle && window.WebSocket && window.fetch),
    on: (t, f) => { handlers[t] = f; }, onChange: (f) => { onChange = f; }, inboxType: () => {}, renderAll: () => {}, sendCoupon: async () => {}
  };
})();
