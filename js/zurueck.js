/* Schmetterlingsfutter – Zurück-Taste des Handys (LZB, 3.31.0)
   Mo: „Der Zurück-Button soll erst innerhalb der App zurück, z. B. aus den Spielen raus, bis zur Startseite.
   Erst danach und nach einem weiteren Tippen soll sich die App schließen.“
   Technik: ein zusätzlicher Verlaufseintrag fängt die Zurück-Taste ab. Jeder Druck schließt das oberste offene Fenster
   (Spiel, Kamera, Fenster von unten …), danach geht es zur Startseite. Auf der Startseite erscheint „Nochmal Zurück
   zum Beenden“ – nur ein zweiter Druck innerhalb von 2,5 s schließt die App. */
(function () {
  'use strict';
  const L = window.LZ; if (!L || !window.history || !history.pushState) return;
  const $ = (id) => document.getElementById(id);
  const vis = (el) => !!el && el.isConnected && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden';
  const z = (el) => { let e = el, v = 0; while (e && e !== document.body) { const n = parseInt(getComputedStyle(e).zIndex, 10); if (!isNaN(n)) { v = Math.max(v, n); } e = e.parentElement; } return v; };
  const click = (el) => { if (el) { el.click(); return true; } return false; };

  /* Was gerade offen ist – jeweils mit „schließen“ */
  function layers() {
    const out = [];
    const add = (el, close, bonus) => { if (vis(el)) out.push({ el, close, z: z(el) + (bonus || 0) }); };
    document.querySelectorAll('.raum-ov').forEach((el) => add(el, () => click(el.querySelector('.ra-x')), 2));
    document.querySelectorAll('.jagd-fang').forEach((el) => add(el, () => click(el.querySelector('.jf-x')), 1));
    document.querySelectorAll('.jagd').forEach((el) => add(el, () => click(el.querySelector(el.classList.contains('show-map') ? '.jg-camback' : '.jg-x'))));
    document.querySelectorAll('.pfade').forEach((el) => add(el, () => click(el.querySelector('.pf-back')))); /* 3.52.0: Liebespfade – eine Ebene zurück */
    document.querySelectorAll('.heide').forEach((el) => add(el, () => click(el.querySelector('.hd-x'))));
    document.querySelectorAll('#g2Screen .g2-hand, #g2Screen .g2-end').forEach((el) => add(el, () => { if (!click(el.querySelector('[data-close]'))) el.remove(); }, 1));
    add($('g2Screen'), () => click($('g2Screen').querySelector('[data-x]')));
    document.querySelectorAll('.fang').forEach((el) => add(el, () => click(el.querySelector('.fg-x'))));
    document.querySelectorAll('.cam').forEach((el) => add(el, () => { if (el.classList.contains('scan') && window.LZC && window.LZC.closeScan) window.LZC.closeScan(); else if (window.LZK && window.LZK.close) window.LZK.close(); else el.remove(); }));
    if (window.KREIS && window.KREIS.offen()) out.push({ el: document.body, close: () => window.KREIS.close(), z: 2147483000 }); /* 3.73.0: Einkreisen & Teilen */
    const m = $('modal'); if (m && m.classList.contains('open')) add(m, () => L.closeSheet());
    const ms = $('matchScreen'); if (ms && !ms.classList.contains('hidden')) add(ms, () => { if (window.LZP && window.LZP.closeMatch) window.LZP.closeMatch(); else ms.classList.add('hidden'); });
    return out.sort((a, b) => b.z - a.z);
  }
  const homeActive = () => { const h = $('view-home'); return !h || h.classList.contains('active'); };
  /* 3.43.0: erst eine Ebene innerhalb des Reiters zurück – Spiel-Unterseite → Katalog, Zeit/Wünsche → Wir */
  const act = (id) => { const v = $(id); return !!v && v.classList.contains('active'); };
  function backInside() {
    if (act('view-play')) {
      const sub = document.querySelector('#view-play > .sub.active');
      if (sub && sub.id !== 'sub-spiele') { L.showSub('play', 'spiele'); if (window.LZG) window.LZG.renderHub(); window.scrollTo(0, 0); return true; }
    }
    if (act('view-time') || act('view-wishes') || act('view-themenreise') /* 3.81.0 */) { L.showView('us'); return true; }
    if (act('view-settings')) { L.showView('home'); return true; }
    return false;
  }

  /* 3.75.2: Zurück-Taste neu (Maestro-Test 18.12.2026: Spielen → Karte → 2× Zurück schloss die App ohne Warnung;
     „Nochmal Zurück drücken zum Beenden“ kam teils doppelt).
     Ursache (Chrome-Quellcode, navigation_controller_impl.cc): Ein Verlaufseintrag, der nach einem Zurück ohne neues
     Antippen entsteht, macht ALLE Einträge der App „überspringbar“ – der nächste Zurück-Druck springt über alle hinweg
     und schließt die App. Ein Antippen hebt das wieder auf, darum fiel es nur beim schnellen Zurück auf.
     Lösung: Einträge nur noch direkt beim Antippen anlegen (dann zählen sie sicher) und gleich einen Vorrat von PUFFER
     Stück. Nach einem Zurück wird nie mehr nachgelegt. Jeder Eintrag kennt seine Nummer (state.i); beim Beenden-Hinweis
     springt die App auf Eintrag 0, damit der zweite Druck sicher schließt, und nach 2,5 s wieder vor. */
  const PUFFER = 6;
  let cur = 0, top = 0, jump = null, exitTimer = null;
  const mark = (i) => ({ sfGuard: 1, i });
  try { history.replaceState(mark(0), '', location.href); } catch (e) {}
  const activ = () => !navigator.userActivation || navigator.userActivation.isActive;
  function topUp(e) {
    if (e && e.isTrusted === false) return;
    if (jump !== null || !activ()) return;
    if (exitTimer) { clearTimeout(exitTimer); exitTimer = null; }
    try { while (cur < PUFFER) { cur++; history.pushState(mark(cur), '', location.href); } } catch (err) {}
    top = cur;
    if (cur > 0 && watcher) { const w = watcher; watcher = null; try { w.destroy(); } catch (err) {} } /* ab jetzt trägt der Verlauf */
  }
  const arm = () => topUp();
  ['pointerup', 'click', 'touchend'].forEach((t) => window.addEventListener(t, topUp, true));
  function go(target) { if (target === cur) return; jump = target; try { history.go(target - cur); } catch (e) { jump = null; } setTimeout(() => { jump = null; }, 1200); }
  /* Ein Zurück-Druck: oberstes Fenster zu, eine Ebene zurück, zur Startseite – sonst true = „App würde jetzt schließen“ */
  function step() {
    const top1 = layers()[0];
    if (top1) { try { top1.close(); } catch (err) {} return false; }
    if (backInside()) return false;
    if (!homeActive()) { L.showView('home'); window.scrollTo(0, 0); return false; }
    return true;
  }
  window.addEventListener('popstate', (e) => {
    const s = e.state, prev = cur;
    cur = s && s.sfGuard ? s.i : Math.max(0, cur - 1);
    if (jump !== null) { if (cur === jump) jump = null; return; } /* eigener Sprung, keine Taste */
    if (cur >= prev) return;
    if (!step()) return;
    /* Startseite: einmal warnen, der nächste Druck schließt die App */
    L.toast('Nochmal Zurück drücken zum Beenden');
    if (exitTimer) clearTimeout(exitTimer);
    go(0);
    exitTimer = setTimeout(() => { exitTimer = null; if (jump === null && cur === 0 && top > 0) go(top); }, 2500);
  });

  /* 3.75.3: Direkt nach dem Start (noch nichts angetippt) erlaubt Chrome keinen haltbaren Verlaufseintrag – der erste
     Zurück-Druck schloss die App ohne Hinweis (Handy-Test 18.12.2026). Chrome gibt jeder Seite aber genau einen
     „CloseWatcher“ ohne Antippen frei (Regel: Zurück-Drücke zum Verlassen ≤ Berührungen + 2). Der fängt diesen ersten
     Druck ab; beim ersten Antippen übernimmt wieder der Verlauf. Ältere Browser ohne CloseWatcher: wie bisher. */
  let watcher = null;
  function watch() {
    if (watcher || cur > 0 || typeof window.CloseWatcher !== 'function') return;
    try { watcher = new window.CloseWatcher(); } catch (e) { watcher = null; return; }
    watcher.onclose = () => {
      watcher = null;
      if (!step()) { watch(); return; } /* z. B. ein beim Start offenes Fenster geschlossen – weiter abfangen */
      L.toast('Nochmal Zurück drücken zum Beenden');
      if (exitTimer) clearTimeout(exitTimer);
      exitTimer = setTimeout(() => { exitTimer = null; watch(); }, 2500); /* Zeit verstrichen: wieder abfangen, falls Chrome es erlaubt */
    };
  }
  watch();
  window.LZB = { layers, arm };
})();
