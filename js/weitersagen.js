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
   Meilenstein der Flugserie ab 7 Tagen und noch einmal ab 30 Tagen. Wer „App weiterempfehlen“ nutzt, sieht sie nie
   wieder, „Später“ räumt sie weg, nach 7 Tagen verschwindet sie von selbst.
   Kein Zähler, über welchen Link jemand zur App kam: Das müsste die App vor der Zustimmung zu „Anonym mithelfen“
   auf dem Gerät merken, und dafür bräuchte es selbst eine Einwilligung (§ 25 TDDDG).

   3.78.0 – Mo 23.12.2026: „Die App sollte nach einem schönen Moment, hier und da einmal um eine Bewertung im Store
   bitten.“ Schöne Momente melden js/ritual.js (beide haben die Frage des Tages beantwortet, Zeitkapsel geöffnet,
   Wochenend-Mission geschafft), js/partner.js (Liebesbotschaft des Schatzes geöffnet) und js/spiele2.js (Spiel zu
   zweit zu Ende, außer nach einer Niederlage über zwei Handys). Die Bitte ist eine eigene kleine Karte an derselben
   Stelle auf „Heute“, nie ein Fenster:
   - nur in der Play-App, denn nur dort kann man bewerten; in der Web-App ändert sich nichts, auch nichts im Speicher
   - erst am 3. Tag mit einem schönen Moment (Google: erst fragen, wenn jemand die App gut genug kennt)
   - selten: nach der ersten Bitte frühestens 30 Tage später, dann 90, danach nur noch alle 180 Tage
     (Google: nicht übermäßig oft fragen; Googles eigenes Bewertungsfenster erscheint laut Anleitung womöglich nicht,
     wenn es in weniger als einem Monat mehrmals aufgerufen wird)
   - nie zusammen mit der Weitersagen-Karte und nie in den 7 Tagen nach ihr; umgekehrt wartet die Weitersagen-Karte
     7 Tage nach einer Bitte und kommt dann beim nächsten Meilenstein
   - ein Satz statt einer Frage, keine Belohnung, „Später“ räumt sie weg, nach 3 Tagen geht sie von selbst
   - wer „Bei Google Play bewerten“ antippt (hier oder unter ⚙️), wird nie wieder gebeten
   Der Bewerten-Knopf auf der Weitersagen-Karte entfällt dafür: eine Karte, eine Bitte. */
(function () {
  'use strict';
  const D = window.LUZIFER_DATA, L = window.LZ; if (!D || !L) return;
  const S = () => L.S;
  const $ = (id) => document.getElementById(id);
  const C = (k) => window.LZS && window.LZS.count(k);
  const PLAY = 'https://play.google.com/store/apps/details?id=de.mojamba.schmetterlingsfutter';
  const WEB = 'https://schmetterlingsfutter.de/'; /* wie in js/extra.js: Teilen an Dritte führt auf die Website (mit Knopf zur App) */
  const TEXT = 'Tipp für euch zwei: Schmetterlingsfutter 🦋\nEine kostenlose App für Paare: jeden Tag eine Frage für beide, Spiele zu zweit und Liebesbotschaften. Ohne Konto, ohne Abo.\n' + WEB;
  const TAG = 864e5;
  const ERSTE = 7, ZWEITE = 30, SICHTBAR = 7 * TAG;
  /* 3.78.0: Bitte um eine Bewertung – alle Zahlen an einer Stelle */
  const STERN_AB = 3;                 /* erst am 3. Tag mit einem schönen Moment */
  const STERN_PAUSEN = [30, 90, 180]; /* Tage bis zur nächsten Bitte: nach der ersten, nach der zweiten, danach immer */
  const STERN_SICHTBAR = 3 * TAG;     /* so lange steht die Karte, wenn niemand tippt */
  const RUHE = 7 * TAG;               /* Abstand zwischen Weitersagen-Karte und Bitte, in beide Richtungen */
  const playApp = () => !!(L.inTwaNow && L.inTwaNow());
  const W = () => { const s = S(); if (!s.ws || typeof s.ws !== 'object') s.ws = {}; return s.ws; };
  const karteAn = (w, now) => !!(w.karte && !w.fertig && now - w.karte < SICHTBAR);
  const sternAn = (w, now) => !!(w.sternKarte && !w.bewertet && now - w.sternKarte < STERN_SICHTBAR);
  const ruhe = (t, now) => !!(t && now - t < RUHE);

  function fertig() { const w = W(); w.fertig = true; delete w.karte; L.save(); render(); }
  function empfehlen() { fertig(); return L.shareText(TEXT); }
  function bewerten() {
    if (!playApp()) return;
    const w = W(); w.bewertet = true; delete w.sternKarte; L.save(); render();
    window.open(PLAY, '_blank', 'noopener');
  }

  /* Weitersagen-Karte: js/ritual.js meldet jeden gefeierten Meilenstein der Flugserie */
  function meile(n) {
    const w = W(), now = Date.now(); if (w.fertig || !(n >= ERSTE)) return;
    if (ruhe(w.sternAt, now)) return; /* 3.78.0: nicht kurz nach einer Bitte um Bewertung – der nächste Meilenstein holt es nach */
    if (!w.erste) w.erste = n;
    else if (!w.zweite && n >= ZWEITE && n > w.erste) w.zweite = n;
    else return;
    w.karte = w.karteAt = now; L.save(); C('ws_karte'); render();
  }
  /* 3.78.0: schöner Moment. Zählt Tage, nicht Momente – mehrere an einem Tag sind ein Tag. */
  function moment() {
    if (!playApp()) return;
    const w = W(), now = Date.now(), t = L.todayKey(); if (w.bewertet) return;
    if (w.tag !== t) { w.tag = t; w.tage = (w.tage || 0) + 1; L.save(); }
    if (w.tage < STERN_AB || karteAn(w, now) || ruhe(w.karteAt, now)) return;
    if (w.stern && now - w.sternAt < STERN_PAUSEN[Math.min(w.stern, STERN_PAUSEN.length) - 1] * TAG) return;
    w.stern = (w.stern || 0) + 1; w.sternAt = w.sternKarte = now; L.save(); C('ws_stern'); render();
  }
  function render() {
    const w = W(), now = Date.now(); let c = $('weiterPromo');
    const weiter = karteAn(w, now), stern = !weiter && playApp() && sternAn(w, now);
    if (!weiter && !stern) { if (c) c.remove(); return; }
    if (!c) {
      const nach = $('missionCard') || $('ritualCard'); if (!nach) return;
      c = document.createElement('div'); c.id = 'weiterPromo'; c.className = 'card soft mission-card'; nach.after(c);
    }
    c.dataset.art = stern ? 'stern' : 'weiter';
    if (stern) {
      c.innerHTML = '<div class="promo-title">⭐ Deine ehrliche Bewertung hilft uns sehr</div>' +
        '<div class="row wrap" style="justify-content:flex-start">' +
        '<button type="button" class="pill-btn small primary" data-ws="bewerten">Bei Google Play bewerten</button>' + /* ohne Stern: so passen beide Knöpfe ab 390 px Breite in eine Zeile */
        '<button type="button" class="pill-btn small ghost" data-ws="spaeter">Später</button></div>';
      c.querySelector('[data-ws="bewerten"]').onclick = () => { C('ws_stern_bewerten'); bewerten(); };
      c.querySelector('[data-ws="spaeter"]').onclick = () => { delete W().sternKarte; L.save(); C('ws_stern_spaeter'); render(); };
      return;
    }
    c.innerHTML = '<div class="promo-title">🦋 Schmetterlingsfutter weitersagen</div>' +
      '<div class="row wrap" style="justify-content:flex-start">' +
      '<button type="button" class="pill-btn small primary" data-ws="empfehlen">💌 App weiterempfehlen</button>' +
      '<button type="button" class="pill-btn small ghost" data-ws="spaeter">Später</button></div>';
    c.querySelector('[data-ws="empfehlen"]').onclick = () => { C('ws_karte_empfehlen'); empfehlen(); };
    c.querySelector('[data-ws="spaeter"]').onclick = () => { delete W().karte; L.save(); C('ws_spaeter'); render(); };
  }

  /* Einstellungen: der Bewerten-Knopf zeigt sich nur in der Play-App */
  const pb = $('wsBewerten'); if (pb && playApp()) pb.classList.remove('hidden');
  render();
  window.LZWS = { empfehlen, bewerten, meile, moment, render, playApp, TEXT, PLAY };
})();
