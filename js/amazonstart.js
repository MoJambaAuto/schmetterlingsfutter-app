/* Schmetterlingsfutter – Amazon-Start (LZA, 3.61.0; ab 3.63.0 „Love-Cockpit“, Mo 29.11.2026: „Amazon Start klingt extrem kühl“)
   Mo 28.11.2026: Die App soll Startplattform für ALLE Amazon-Einkäufe sein, nicht nur für Geschenke – dezent, nicht aufdringlich.
   Regeln (Amazon-Partnerprogramm, partnernet.amazon.de/help/operating/policies, 28.11.2026):
   - Pflichthinweis „Als Amazon-Partner verdiene ich an qualifizierten Verkäufen“ steht sichtbar bei den Links.
   - Keine Belohnung (Punkte, Rabatte, Abzeichen) fürs Kaufen über die App. Kein Aufruf, Links als Lesezeichen zu speichern.
   - Keine Produkte, keine Preise, keine Nachbildung der Amazon-App: nur Startknöpfe und eine Suche.
   Google Play (Ads-Richtlinie): Hinweis ist als Werbung erkennbar, leicht wegzuschicken, nur über den Knopf klickbar.
   3.62.0: Karte steht ganz oben auf „Heute“ (Mo 29.11.2026).
   Zähler: amz_start_open:<ort>, amz_start_go:<kategorie|suche>, amz_hide, fly_*:amz_fly (über Papillon). */
(function () {
  'use strict';
  const D = window.LUZIFER_DATA, L = window.LZ; if (!D || !L) return;
  const S = () => L.S, esc = L.esc, $ = (id) => document.getElementById(id);
  const C = (k) => window.LZS && window.LZS.count(k);
  const DAY = 864e5;
  /* Eigene Kennung für den Start (im PartnerNet anlegen, dann hier eintragen). Leer = Standardkennung. */
  if (D.affiliateTagStart == null) D.affiliateTagStart = '';
  const CATS = [
    ['klein', '🎁', 'Kleine Geschenke', 'Kleine Geschenke für Paare'], ['verwoehnen', '💗', 'Zum Verwöhnen', 'Verwöhnset Geschenk Partner'],
    ['haushalt', '🏠', 'Haushalt', 'Haushalt'], ['drogerie', '🧴', 'Drogerie', 'Drogerie'], ['technik', '🔌', 'Technik', 'Elektronik'], ['buecher', '📚', 'Bücher', 'Bücher'],
    ['tier', '🐾', 'Tierbedarf', 'Tierbedarf'], ['spielzeug', '🧸', 'Spielzeug', 'Spielzeug'], ['essen', '🍫', 'Lebensmittel', 'Lebensmittel'], ['garten', '🌿', 'Garten', 'Garten']
  ];
  const NOTE = 'Werbung · Als Amazon-Partner verdiene ich an qualifizierten Verkäufen.';
  const hidden = () => S().amzHide === true;

  function url(q) {
    const P = window.LZP, tag = (D.affiliateTagStart || '').trim();
    if (P && P.amazonUrl) return P.amazonUrl(q, false, true, { plain: true, tag: tag || undefined });
    return 'https://www.amazon.de/s?k=' + encodeURIComponent(q) + '&tag=' + encodeURIComponent(tag || D.affiliateTag || '');
  }
  function go(q, what) { C('amz_start_go:' + what); window.open(url(q), '_blank', 'noopener'); }

  function sheet(where) {
    C('amz_start_open:' + (where || 'sonst'));
    const html = '<h3>🦋 Love-Cockpit</h3>' +
      '<p class="about" style="font-size:18px;margin-bottom:10px">Papillon fliegt los, mitten ins Herz. <b>Kleine Geschenke sind greifbare Liebe.</b> Such etwas Schönes für euch zwei – oder was ihr gerade braucht.</p>' +
      '<form class="own-search amz-search" role="search"><input type="search" enterkeyhint="search" maxlength="80" placeholder="Was soll es sein?" aria-label="Bei Amazon suchen"><button type="submit" class="pill-btn small" aria-label="Bei Amazon suchen">🔍</button></form>' +
      '<div class="amz-grid">' + CATS.map((c) => '<button type="button" class="amz-cat" data-c="' + c[0] + '"><span>' + c[1] + '</span> ' + esc(c[2]) + '</button>').join('') + '</div>' +
      '<p class="about amz-note" style="font-size:16px;margin:12px 0 0"><span class="ad-note">Werbung</span> Als Amazon-Partner verdiene ich an qualifizierten Verkäufen. Für dich ändert sich der Preis nicht. Die Links öffnen Amazon im Browser oder in der Amazon-App.</p>' +
      '<div class="row wrap" style="margin-top:12px"><button class="pill-btn ghost" data-cancel>Schließen</button></div>';
    L.openSheet(html, (sh) => {
      sh.querySelector('[data-cancel]').onclick = L.closeSheet;
      sh.querySelectorAll('.amz-cat').forEach((b) => b.onclick = () => { const c = CATS.find((x) => x[0] === b.dataset.c); if (c) go(c[3], c[0]); });
      sh.querySelector('form').onsubmit = (e) => { e.preventDefault(); const i = sh.querySelector('input'), q = i.value.trim(); if (!q) { i.focus(); return; } window.LZS && window.LZS.term && window.LZS.term('shop', q); go(q, 'suche'); };
    });
  }

  /* Karte auf „Heute“ (klein) und Kachel unter „Wir“ */
  function render() {
    const c = $('amazonStart');
    if (c) {
      c.classList.toggle('hidden', !S().onboarded);
      if (!c.dataset.on) { c.dataset.on = '1'; c.setAttribute('aria-label', 'Love-Cockpit öffnen, Werbung'); c.innerHTML = '<span class="amz-e" aria-hidden="true">🦋</span><span class="amz-t"><b>Love-Cockpit</b> <span class="ad-note">Werbung</span><br>Kleine Geschenke sind greifbare Liebe</span><span class="amz-go" aria-hidden="true">›</span>'; c.onclick = () => sheet('heute'); }
    }
    if (!$('amzTile')) { const g = document.querySelector('.tile[data-go="gift"]'); if (g) { const t = document.createElement('button'); t.type = 'button'; t.className = 'tile'; t.id = 'amzTile'; t.innerHTML = '<span class="tile-i">🦋</span><span class="tile-t">Love-Cockpit</span>'; t.onclick = () => sheet('wir'); g.after(t); } }
  }

  /* Papillon-Hinweis (Papillon, 3.61.0): höchstens alle 7 Tage, nach „Später“ 14 Tage Ruhe, nie wenn die Karte ausgeblendet ist */
  const LINES = [
    'Kleine Geschenke sind greifbare Liebe. Ich fliege los, wenn du magst (Amazon) · Werbung',
    'Eine kleine Überraschung für deinen Schatz? Mein Love-Cockpit hilft (Amazon) · Werbung',
    'Schönes und Nützliches für euch zwei, von hier aus bei Amazon · Werbung'
  ];
  function flySuggestion() {
    if (hidden()) return null;
    const a = S().amzFly || (S().amzFly = { last: 0, snooze: 0, n: 0 }), now = Date.now();
    if (now - a.last < 7 * DAY || a.snooze > now) return null;
    const text = LINES[(a.n || 0) % LINES.length];
    return { key: 'amz_fly', ad: true, text, go: 'Love-Cockpit', run: () => sheet('papillon'),
      shown: () => { const s = S().amzFly; s.last = Date.now(); s.n = (s.n || 0) + 1; L.save(); },
      later: () => { S().amzFly.snooze = Date.now() + 14 * DAY; L.save(); } };
  }

  const css = document.createElement('style');
  css.textContent = '.amz-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}' +
    '.amz-cat{min-height:56px;font:inherit;font-size:18px;font-weight:700;text-align:left;padding:8px 12px;border-radius:16px;border:1px solid var(--line);background:var(--glass-2);color:var(--text);cursor:pointer}' +
    '.amz-cat span{font-size:24px;margin-right:4px}' +
    '.amz-row{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;margin:0 0 12px;padding:6px 14px;border-radius:16px;border:1px solid var(--line);background:var(--glass-2);color:var(--text);font:inherit;font-size:16px;line-height:1.25;text-align:left;cursor:pointer}' +
    '.amz-row.hidden{display:none}.amz-row .amz-e{font-size:24px}.amz-row .amz-t{flex:1;min-width:0}.amz-row b{font-size:18px}.amz-row .amz-go{font-size:24px;color:var(--accent-2,#ff5c93)}';
  document.head.appendChild(css);
  render();
  window.LZA = { sheet, render, flySuggestion, url };
})();
