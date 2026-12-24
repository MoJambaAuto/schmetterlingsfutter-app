/* Schmetterlingsfutter – Links direkt zu einer Funktion (?zeig=…) und das Werbe-Werkzeug „Einkreisen & Teilen“ (3.73.0)
   1. ?zeig=<id> öffnet genau eine Funktion aus ZIELE (feste Liste). Ein Link darf nie etwas abschicken oder ändern –
      darum stehen hier nur Ansichten und Startfenster, nie Knöpfe wie „Kuss senden“.
   2. Einkreisen (js/kreis.js) lädt nur, wenn es auf diesem Gerät eingeschaltet ist: einmal ?kreis=an öffnen oder in
      „Frag Papillon“ „einkreisen an“ eintippen (aus: ?kreis=aus bzw. „einkreisen aus“). Wer es nicht einschaltet, lädt die Datei nie. */
(function () {
  'use strict';
  const L = window.LZ; if (!L) return;
  const BASIS = 'https://app.schmetterlingsfutter.de/';
  const view = (v, sub) => () => { L.showView(v); if (sub) L.showSub(v, sub); window.scrollTo(0, 0); };
  const spiel = (k) => () => { view('play')(); if (window.LZG2) window.LZG2.newGame(k); };
  const ruf = (o, f, a) => () => { if (window[o] && window[o][f]) window[o][f](a); };
  /* id: [Titel für Beitrag und Auswahl, Wörter zum Erkennen, Sprung] */
  const ZIELE = {
    wer: ['Wer würde eher …?', 'wer würde eher', spiel('wer')], kenn: ['Wie gut kennst du mich?', 'wie gut kennst du mich', spiel('kenn')],
    koenig: ['Königsflug', 'königsflug', spiel('koenig')], wanderzug: ['Wanderzug – Backgammon mit Schmetterlingen', 'wanderzug', spiel('wanderzug')], quiz: ['Wahr oder Falter?', 'wahr oder falter', spiel('quiz')],
    wiese: ['Wiese durchsuchen', 'wiese durchsuchen', spiel('wiese')], raupe: ['Raupe rät', 'raupe rät', spiel('raupe')], wuerfel: ['Würfelwiese', 'würfelwiese', spiel('wuerfel')], beete: ['Blumenbeete', 'blumenbeete', spiel('beete')],
    luege: ['Zwei Wahrheiten, eine Lüge', 'zwei wahrheiten', view('play')], fang: ['Schmetterlinge fangen', 'schmetterlinge fangen', view('play')], story: ['Satz für Satz', 'satz für satz', view('play')], jagd: ['Schnitzeljagd', 'schnitzeljagd', view('play')],
    gleichklang: ['Gleichklang', 'gleichklang', view('play', 'match')], gemeinsam: ['Gemeinsam – was mögt ihr beide?', 'gemeinsam', view('play', 'gemeinsam')], klartext: ['Klartext', 'klartext', view('play', 'klartext')],
    heide: ['Papillon in der Heide', 'papillon in der heide', view('play')], spaziergang: ['Falterspaziergang', 'falterspaziergang', view('play')], buehne: ['Bühne für Liebesgedichte', 'bühne', ruf('LZBU', 'open')], musik: ['Eure Liebeslieder', 'liebeslied', view('play', 'music')], orakel: ['Gänseblümchen-Orakel', 'orakel', view('play', 'oracle')],
    erleben: ['Gemeinsam erleben', 'gemeinsam erleben', ruf('LZRE', 'erleben')], wissen: ['Falter-Wissen', 'falter-wissen', ruf('LZWI', 'sheet')], helfen: ['Echten Faltern helfen', 'faltern helfen', ruf('LZWI', 'hilfe')], buch: ['Schmetterlingsbuch', 'schmetterlingsbuch', ruf('LZX', 'book')],
    gutscheine: ['Liebes-Gutscheine', 'gutschein', view('wishes', 'coupons')], lovemap: ['Love Map', 'love map', view('wishes', 'wishlist')], zeit: ['Unsere Zeit', 'unsere zeit', view('time', 'days')],
    fernbeziehung: ['Themenreise „Nah trotz Ferne“ für Fernbeziehungen', 'nah trotz ferne', ruf('LZTR', 'open', 'fern')], /* 3.81.0 */
    spielen: ['Spiele für Paare', '', view('play')], schicken: ['Liebe Botschaften schicken', '', view('send')], wir: ['Alles für uns zwei', '', view('us')], heute: ['Schmetterlingsfutter', '', view('home')]
  };
  const q = (() => { try { return new URLSearchParams(location.search); } catch (e) { return new URLSearchParams(''); } })();

  /* ---------- 1. Link zur Funktion ---------- */
  const zeig = q.get('zeig');
  if (zeig && Object.prototype.hasOwnProperty.call(ZIELE, zeig)) {
    const lauf = () => setTimeout(() => { try { ZIELE[zeig][2](); } catch (e) {} if (window.LZS) window.LZS.count('zeig:' + zeig); }, 350);
    const ob = document.getElementById('onboarding'), zu = () => !ob || ob.classList.contains('hidden');
    /* Neue Leute richten erst die App ein, danach öffnet sich die Funktion aus dem Link */
    if (zu()) lauf(); else { const mo = new MutationObserver(() => { if (zu()) { mo.disconnect(); lauf(); } }); mo.observe(ob, { attributes: true, attributeFilter: ['class'] }); }
  }
  const kr = q.get('kreis'); 
  if (zeig || kr) { q.delete('zeig'); q.delete('kreis'); const r = q.toString(); try { history.replaceState(history.state, '', location.pathname + (r ? '?' + r : '') + location.hash); } catch (e) {} }

  /* ---------- 2. Einkreisen & Teilen ---------- */
  function an() { try { return localStorage.getItem('kreis.an') === '1'; } catch (e) { return false; } }
  function schalten(ein) { try { if (ein) localStorage.setItem('kreis.an', '1'); else localStorage.removeItem('kreis.an'); } catch (e) {} if (ein) laden(); else if (window.KREIS) window.KREIS.aus(); L.toast(ein ? '◎ Einkreisen ist an' : 'Einkreisen ist aus'); }
  const norm = (s) => String(s).toLowerCase();
  const url = (id) => BASIS + (id === 'heute' ? '' : '?zeig=' + id);
  function ziel(o) {
    const els = o.els || [], G = window.LZG2;
    const sp = els.map((e) => e.closest && e.closest('#g2Screen')).find(Boolean); if (sp && G) { const g = G.games()[sp.dataset.gid]; if (g && ZIELE[g.kind]) return g.kind; }
    const t = norm(o.text || ''); let best = '', len = 0;
    Object.keys(ZIELE).forEach((id) => { const w = ZIELE[id][1]; if (w && w.length > len && t.includes(w)) { best = id; len = w.length; } });
    if (best) return best;
    const v = document.documentElement.getAttribute('data-view') || 'home', sub = (document.querySelector('#view-play > .sub.active') || {}).id;
    if (v === 'play') return { 'sub-match': 'gleichklang', 'sub-gemeinsam': 'gemeinsam', 'sub-klartext': 'klartext', 'sub-music': 'musik', 'sub-oracle': 'orakel' }[sub] || 'spielen';
    return { send: 'schicken', us: 'wir', time: 'zeit', wishes: 'lovemap', themenreise: 'fernbeziehung' }[v] || 'heute';
  }
  function laden() {
    if (window.KREIS || document.querySelector('script[data-kreis]')) return;
    window.KREIS_CFG = {
      app: 'Schmetterlingsfutter', link: BASIS, kurz: 'app.schmetterlingsfutter.de · kostenlos für Paare', lib: 'js/vendor/modern-screenshot.js', farben: ['#5b1650', '#1a0a1e'], schrift: 'Playfair Display',
      ziele: Object.keys(ZIELE).map((id) => ({ id, titel: ZIELE[id][0], url: url(id) })), ziel,
      text: (z, link) => (z && z.id !== 'heute' ? '„' + z.titel + '“' + (/^(spielen|schicken|wir|zeit)$/.test(z.id) ? '' : ' 🦋') + ' – gibt es kostenlos in Schmetterlingsfutter, der App für Paare.' : 'Schmetterlingsfutter 🦋 – die kostenlose App für Paare.') + '\n\n👉 ' + link,
      namen: () => { const s = L.S, o = []; if (s.sender) o.push([s.sender, 'Mia']); [s.receiver, window.LZP && window.LZP.partnerName && window.LZP.partnerName()].forEach((n) => { if (n && n !== s.sender && !o.some((x) => x[0] === n)) o.push([n, 'Ben']); }); return o; }
    };
    const s = document.createElement('script'); s.src = 'js/kreis.js'; s.setAttribute('data-kreis', ''); s.onerror = () => s.remove(); document.head.appendChild(s);
  }
  document.addEventListener('input', (e) => { const i = e.target; if (!i || i.id !== 'fragQ') return; const m = /^einkreisen (an|aus)$/i.exec(i.value.trim()); if (!m) return; L.closeSheet(); schalten(m[1].toLowerCase() === 'an'); });
  if (kr === 'an' || kr === 'aus') schalten(kr === 'an'); else if (an()) laden();
  window.LZZ = { ziele: Object.keys(ZIELE), ziel, url, schalten };
})();
