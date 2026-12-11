/* Schmetterlingsfutter – 3.74.0 Feinschliff (Lehren aus Spitzen-Apps)
   1. Erststart: „Erst mal reinschauen“ – sofort die erste Botschaft, Namen später.
   2. Hoher Kontrast: Schalter unter „Aussehen“; folgt zuerst der Handy-Einstellung (prefers-contrast).
   3. „Euer Jahr“: Rückblick zum Teilen (nur Zahlen, keine Namen, keine Nachrichten).
   Nichts davon sendet etwas; alles bleibt auf dem Gerät, bis jemand auf „Teilen“ tippt. */
(function () {
  'use strict';
  const L = window.LZ; if (!L) return;
  const $ = (id) => document.getElementById(id);
  const S = () => L.S;

  /* ---- 2. Hoher Kontrast ---- */
  const sys = () => { try { return window.matchMedia('(prefers-contrast: more)').matches; } catch (e) { return false; } };
  const contrastOn = () => (S().contrast === undefined ? sys() : !!S().contrast);
  function applyContrast() {
    if (contrastOn()) document.documentElement.setAttribute('data-contrast', 'hoch');
    else document.documentElement.removeAttribute('data-contrast');
    const t = $('togContrast'); if (t) L.setToggle('togContrast', contrastOn());
  }
  function addContrastToggle() {
    const mo = $('togMotion'); if (!mo || $('togContrast')) return;
    const row = document.createElement('div'); row.className = 'switch';
    row.innerHTML = '<div>Hoher Kontrast<small>Kräftigere Schrift und Rahmen</small></div><button class="toggle" id="togContrast" role="switch" aria-checked="false" aria-label="Hoher Kontrast"></button>';
    mo.parentNode.insertAdjacentElement('afterend', row);
    $('togContrast').onclick = () => { S().contrast = !contrastOn(); L.save(); applyContrast(); if (L.haptic) L.haptic(20); };
    applyContrast();
  }

  /* ---- 1. Erststart ---- */
  function addPeek() {
    const st = document.querySelector('#onboarding .ob-step[data-step="0"]'); if (!st || $('obPeek')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pill-btn ghost'; b.id = 'obPeek'; b.style.cssText = 'width:100%;margin-bottom:14px'; b.textContent = '👀 Erst mal reinschauen';
    b.onclick = () => { const f = $('obFinish'); if (f) { f.click(); setTimeout(() => L.toast('Namen und Symbole änderst du jederzeit unter ⚙️'), 1800); } };
    st.insertBefore(b, st.firstChild);
  }

  /* ---- 3. Euer Jahr ---- */
  const yearOf = (iso) => { const d = new Date(iso); return isNaN(d) ? 0 : d.getFullYear(); };
  function numbers() {
    const s = S(), y = new Date().getFullYear();
    let days = null;
    if (s.anniversary) { const a = L.parseISODate(s.anniversary); if (a) days = Math.max(0, Math.round((L.atMidnight(new Date()) - L.atMidnight(a)) / 86400000)); }
    return {
      y, days,
      taps: s.taps || 0,
      thanks: (s.thanks || []).filter((t) => yearOf(t.date) === y).length,
      coupons: (s.coupons || []).filter((c) => c.used && yearOf(c.used) === y).length,
      wishes: (s.wishes || []).filter((w) => w.done && yearOf(w.done) === y).length,
      favs: (s.favorites || []).length
    };
  }
  function lines(n) {
    const a = [];
    if (n.days !== null) a.push(['💞', n.days + ' Tage zusammen']);
    if (n.taps) a.push(['🦋', n.taps + ' × Liebe abgeholt']);
    if (n.thanks) a.push(['🙏', n.thanks + ' × Danke gesagt']);
    if (n.coupons) a.push(['🎁', n.coupons + ' Gutscheine eingelöst']);
    if (n.wishes) a.push(['⭐', n.wishes + ' Wünsche erfüllt']);
    if (n.favs) a.push(['🤍', n.favs + ' Lieblings-Botschaften']);
    return a;
  }
  function shareTextOf(n) {
    const l = lines(n);
    return 'Unser ' + n.y + ' mit Schmetterlingsfutter 🦋❤\n' + (l.length ? l.map((x) => x[0] + ' ' + x[1]).join('\n') : 'Wir fangen gerade erst an 🦋') +
      '\n\nAus Handy-Zeit wird Zweisamkeit! https://app.schmetterlingsfutter.de/';
  }
  function openYear() {
    const n = numbers(), l = lines(n);
    const body = l.length ? l.map((x) => '<div class="yr-row"><span class="yr-i">' + x[0] + '</span><span class="yr-t">' + L.esc(x[1]) + '</span></div>').join('') : '<p class="about">Noch wenig zu zeigen. Hol dir täglich deine Botschaft ab, dann füllt sich euer Jahr.</p>';
    L.openSheet('<h3>Euer ' + n.y + ' 🦋</h3><div class="yr-list">' + body + '</div><p class="about" style="margin:10px 0 14px">Geteilt werden nur diese Zahlen, keine Namen und keine Nachrichten.</p>' +
      '<div class="row wrap"><button class="pill-btn primary" id="yrShare">Teilen</button><button class="pill-btn ghost" id="yrClose">Schließen</button></div>', (sh) => {
      sh.querySelector('#yrShare').onclick = () => { L.shareText(shareTextOf(n)); };
      sh.querySelector('#yrClose').onclick = () => L.closeSheet();
    });
  }
  function addYearCard() {
    const v = $('view-settings'); if (!v || $('yearCard')) return;
    const cards = v.querySelectorAll('.set-card'); const last = cards[cards.length - 1]; if (!last) return;
    const c = document.createElement('div'); c.className = 'card set-card'; c.id = 'yearCard';
    c.innerHTML = '<div class="eyebrow">Euer Jahr</div><p class="about" style="margin-bottom:12px">Eure Zahlen als Karte zum Teilen.</p><button class="pill-btn primary" id="btnYear">🦋 Rückblick ansehen</button>';
    last.parentNode.insertBefore(c, last);
    $('btnYear').onclick = openYear;
  }

  applyContrast(); addContrastToggle(); addPeek(); addYearCard();
  window.LZFS = { numbers, shareTextOf, applyContrast };
})();
