/* Schmetterlingsfutter – Weitersagen (LZWS, 3.77.0)
   Mo 22.12.2026: Die App soll bekannter werden, ohne Geld. Zwei Wege, die nur echte Nutzer gehen können:
   1. „App weiterempfehlen“ öffnet das Teilen-Menü des Handys mit kurzem Text und Link zur Website.
      Die Nachricht schickt der Mensch selbst. Die App verschickt nichts und merkt sich keinen Empfänger.
   2. „Bei Google Play bewerten“ gibt es nur in der Play-App und führt zur Store-Seite. Seit 3.77.1 zählt dafür, ob die
      App JETZT aus der Play-App läuft (L.inTwaNow), nicht der dauerhafte Merker (L.inTwa): Bewerten kann bei Google nur,
      wer die App aus dem Play Store installiert hat (support.google.com/googleplay/answer/4346705). Ohne Belohnung und
      ohne Vorfrage: Google lässt Bewertungen gegen Gegenleistung nicht zu
      (support.google.com/googleplay/android-developer/answer/9898684). Googles eingebaute Bewertungsabfrage gibt es nur
      für Kotlin/Java, C++, Unity und Unreal, nicht für Web-Apps; für einen Knopf nennt Google den Weg zum Store
      (developer.android.com/guide/playcore/in-app-review).
   Beides steht fest unter ⚙️ → „Weitersagen“. Dazu eine kleine Karte auf „Heute“, höchstens zweimal: beim ersten
   Meilenstein der Flugserie ab 7 Tagen und noch einmal ab 30 Tagen. Wer einen der Knöpfe nutzt, sieht sie nie wieder,
   „Später“ räumt sie weg, nach 7 Tagen verschwindet sie von selbst.
   Kein Zähler, über welchen Link jemand zur App kam: Das müsste die App vor der Zustimmung zu „Anonym mithelfen“
   auf dem Gerät merken, und dafür bräuchte es selbst eine Einwilligung (§ 25 TDDDG). */
(function () {
  'use strict';
  const D = window.LUZIFER_DATA, L = window.LZ; if (!D || !L) return;
  const S = () => L.S;
  const $ = (id) => document.getElementById(id);
  const C = (k) => window.LZS && window.LZS.count(k);
  const PLAY = 'https://play.google.com/store/apps/details?id=de.mojamba.schmetterlingsfutter';
  const WEB = 'https://schmetterlingsfutter.de/'; /* wie in js/extra.js: Teilen an Dritte führt auf die Website (mit Knopf zur App) */
  const TEXT = 'Tipp für euch zwei: Schmetterlingsfutter 🦋\nEine kostenlose App für Paare: jeden Tag eine Frage für beide, Spiele zu zweit und Liebesbotschaften. Ohne Konto, ohne Abo.\n' + WEB;
  const ERSTE = 7, ZWEITE = 30, SICHTBAR = 7 * 864e5;
  const playApp = () => !!(L.inTwaNow && L.inTwaNow());
  const W = () => { const s = S(); if (!s.ws || typeof s.ws !== 'object') s.ws = {}; return s.ws; };

  function fertig() { const w = W(); w.fertig = true; delete w.karte; L.save(); render(); }
  function empfehlen() { fertig(); return L.shareText(TEXT); }
  function bewerten() { if (!playApp()) return; fertig(); window.open(PLAY, '_blank', 'noopener'); }

  /* Karte auf „Heute“: js/ritual.js meldet jeden gefeierten Meilenstein der Flugserie */
  function meile(n) {
    const w = W(); if (w.fertig || !(n >= ERSTE)) return;
    if (!w.erste) w.erste = n;
    else if (!w.zweite && n >= ZWEITE && n > w.erste) w.zweite = n;
    else return;
    w.karte = Date.now(); L.save(); C('ws_karte'); render();
  }
  function render() {
    const w = W(); let c = $('weiterPromo');
    if (!w.karte || w.fertig || Date.now() - w.karte >= SICHTBAR) { if (c) c.remove(); return; }
    if (!c) {
      const nach = $('missionCard') || $('ritualCard'); if (!nach) return;
      c = document.createElement('div'); c.id = 'weiterPromo'; c.className = 'card soft mission-card'; nach.after(c);
    }
    c.innerHTML = '<div class="promo-title">🦋 Schmetterlingsfutter weitersagen</div>' +
      '<div class="row wrap" style="justify-content:flex-start">' +
      '<button type="button" class="pill-btn small primary" data-ws="empfehlen">💌 App weiterempfehlen</button>' +
      (playApp() ? '<button type="button" class="pill-btn small" data-ws="bewerten">⭐ Bei Google Play bewerten</button>' : '') +
      '<button type="button" class="pill-btn small ghost" data-ws="spaeter">Später</button></div>';
    c.querySelector('[data-ws="empfehlen"]').onclick = () => { C('ws_karte_empfehlen'); empfehlen(); };
    const b = c.querySelector('[data-ws="bewerten"]'); if (b) b.onclick = () => { C('ws_karte_bewerten'); bewerten(); };
    c.querySelector('[data-ws="spaeter"]').onclick = () => { delete W().karte; L.save(); C('ws_spaeter'); render(); };
  }

  /* Einstellungen: der Bewerten-Knopf zeigt sich nur in der Play-App */
  const pb = $('wsBewerten'); if (pb && playApp()) pb.classList.remove('hidden');
  render();
  window.LZWS = { empfehlen, bewerten, meile, render, playApp, TEXT, PLAY };
})();
