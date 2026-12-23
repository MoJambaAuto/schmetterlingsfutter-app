/* Würfelwiese als eigene Seite (/wuerfelwiese/, 23.12.2026)
   Mo 13.12.2026: das Spiel „einfach wie ein Modul aus der App“ nehmen, „ohne irgendwas doppelt zu bauen“.
   Das Spiel selbst (Regeln, Würfel, Gestaltung) kommt unverändert aus js/spiele2.js. Diese Datei stellt nur bereit, was
   spiele2.js sonst von js/app.js bekommt. Sie muss VOR spiele2.js geladen werden, js/wuerfelwiese-start.js danach.
   Eigener Speicherplatz „wuerfelwiese.v1“: Die Daten der Haupt-App auf derselben Adresse bleiben unberührt. */
(function () {
  'use strict';
  const KEY = 'wuerfelwiese.v1';
  const $ = (id) => document.getElementById(id);
  let S = {};
  try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { S = {}; }
  if (typeof S !== 'object' || Array.isArray(S)) S = {};
  S.sender = String(S.sender || ''); S.receiver = String(S.receiver || '');
  S.inbox = []; S.coupons = [];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* privater Modus: Spiel läuft, nur ohne Merken */ } };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const still = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  let toastT = 0;
  function toast(msg) { const el = $('toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2600); }
  function haptic(ms) { if (navigator.vibrate) { try { navigator.vibrate(Math.min(70, Math.max(28, Math.round((ms || 12) * 2.5)))); } catch (e) { /* manche Browser verbieten Vibration */ } } }
  function spawnHearts(n) {
    if (still()) return;
    for (let i = 0; i < n; i++) {
      const h = document.createElement('span'); h.className = 'ww-heart'; h.textContent = i % 3 ? '💗' : '🦋';
      h.style.left = Math.random() * 100 + '%'; h.style.animationDelay = Math.random() * 0.8 + 's';
      document.body.appendChild(h); setTimeout(() => h.remove(), 4200);
    }
  }
  window.LUZIFER_DATA = {};
  window.LZ = {
    S, save, esc, toast, haptic, spawnHearts,
    /* spiele2.js öffnet nur für ein neues Spiel ein Fenster (Revanche). Hier geht es ohne Rückfrage mit denselben Namen und demselben Einsatz weiter. */
    openSheet: () => window.WW.start(true), closeSheet: () => {}
  };
})();
