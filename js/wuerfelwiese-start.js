/* Würfelwiese als eigene Seite: Startbild, Einsatz, Einladung aufs zweite Handy, Hinweis auf die Haupt-App (siehe js/wuerfelwiese.js) */
(async function () {
  'use strict';
  const L = window.LZ, G2 = window.LZG2, P = window.LZP; if (!L || !G2 || !P) return;
  const S = L.S, $ = (id) => document.getElementById(id), esc = L.esc;
  const plugin = (n) => window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[n];
  const URL_SPIEL = 'https://app.schmetterlingsfutter.de/wuerfelwiese/';
  /* Android: direkt in den Play Store. Der Zusatz „referrer“ zeigt in der Play Console, wie viele Installationen von hier kommen. */
  const URL_APP = /Android/i.test(navigator.userAgent) ? 'https://play.google.com/store/apps/details?id=de.mojamba.schmetterlingsfutter&referrer=utm_source%3Dwuerfelwiese%26utm_medium%3Dspiel' : 'https://schmetterlingsfutter.de/?utm_source=wuerfelwiese';
  const rnd = (n) => Math.floor(Math.random() * n);
  const list = () => Object.values(G2.games()).sort((a, b) => b.updated - a.updated);
  const running = (mode) => list().find((g) => g.turn !== 'done' && !g.ab && g.mode === mode) || null;
  let prize = '', modus = 'pass', warte = false, einladung = P.parse(location.hash.slice(0, 3) === '#c=' ? location.hash : '');
  window.WW = { modus: () => modus, wahl: () => ({ modus, einsatz: prize }) };

  /* In der Android-App gilt der sicher abgelegte Stand; Namen aus Fassung 1.0 werden übernommen */
  const prefs = plugin('Preferences');
  if (prefs) {
    try {
      const v = (await prefs.get({ key: 'wuerfelwiese.v1' })).value; if (v) Object.assign(S, JSON.parse(v));
      else { const a = JSON.parse((await prefs.get({ key: 'wuerfelwiese_v1' })).value || '{}'); S.sender = String((a.names || [])[0] || a.name || ''); S.receiver = String((a.names || [])[1] || ''); L.save(); }
    } catch (e) { /* unlesbar: frisch beginnen */ }
  }

  function start(mode) {
    modus = mode; const games = G2.games(), alt = list().filter((g) => g.turn === 'done' || g.ab).slice(1); alt.forEach((g) => delete games[g.id]);
    G2.newGame('wuerfel');
  }
  function show(g) { modus = g.mode; if (g.prize) prize = g.prize; G2.open(g.id); }
  function names() {
    S.sender = $('wwA').value.trim() || 'Rosé'; S.receiver = $('wwB').value.trim() || 'Gold';
    if (S.sender === S.receiver) S.receiver += ' 2'; L.save();
  }

  /* Zurück-Taste des Handys schließt das Spiel, statt die Seite zu verlassen */
  const App = plugin('App'); let pushed = false, offen = false;
  const zu = () => { const x = document.querySelector('#g2Screen .g2-help button, #g2Screen .g2-menu [data-no], #g2Screen .g2-menu [data-m="back"]') || document.querySelector('#g2Screen [data-x]'); if (x) x.click(); return !!x; };
  if (App) App.addListener('backButton', () => { if (!zu()) App.exitApp(); });
  else window.addEventListener('popstate', () => { if (!pushed) return; pushed = false; const x = document.querySelector('#g2Screen [data-x]'); if (x) x.click(); });
  if (history.state && history.state.ww) history.replaceState(null, ''); // Seite während des Spiels neu geladen
  function screen() {
    const da = !!$('g2Screen'); if (da === offen) return; offen = da;
    if (da) { warte = false; if (!App && !pushed) { pushed = true; history.pushState({ ww: 1 }, ''); } }
    else { home(); if (pushed) { pushed = false; history.back(); } }
  }

  /* ---------- Startbild ---------- */
  function prizes() {
    const pool = G2.PRIZES.filter((p) => p !== prize), pick = prize ? [prize] : [];
    while (pick.length < 3) pick.push(pool.splice(rnd(pool.length), 1)[0]);
    $('wwPrize').innerHTML = '<button type="button" data-p="">Nichts</button>' + pick.map((p) => '<button type="button" data-p="' + esc(p) + '">' + esc(p) + '</button>').join('') +
      '<button type="button" data-neu aria-label="Andere Vorschläge">🔄 Andere</button>';
    mark();
    $('wwPrize').querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { prize = b.dataset.p; mark(); }; });
    $('wwPrize').querySelector('[data-neu]').onclick = () => { prize = ''; prizes(); };
  }
  function mark() { $('wwPrize').querySelectorAll('[data-p]').forEach((b) => { const on = b.dataset.p === prize; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }
  function rollDice() {
    const box = $('wwDice'); box.innerHTML = [0, 1, 2, 3, 4].map(() => G2.die3d(1 + rnd(6), { roll: true })).join('');
    requestAnimationFrame(() => requestAnimationFrame(() => box.querySelectorAll('.d3-c').forEach((c) => { c.style.transform = c.dataset.to; })));
  }

  /* ---------- Zwei Handys ---------- */
  const fehler = (e) => (e.status === 400 || e.status === 404 ? 'Diese Einladung gilt nicht mehr' : e.status === 409 ? (e.message === 'full' ? 'Hier spielen schon zwei' : 'Öffne den Link auf dem anderen Handy') : e.status === 429 ? 'Gerade zu viele Versuche, später wieder' : 'Kein Netz');
  async function tu(btn, f) { btn.disabled = true; try { await f(); } catch (e) { L.toast(fehler(e)); } if (btn.isConnected) btn.disabled = false; home(); }
  const trennen = '<button type="button" class="ww-link" data-weg>Verbindung trennen</button>';
  let gemalt = '';
  function home() {
    if ($('g2Screen')) return;
    const box = $('wwPaar'), part = P.P().partner, lauf = running('relay'), run = running('pass');
    let art = '', html = '';
    if (einladung) { art = 'ein'; html = '<h2>Du bist eingeladen! 🎲</h2><label class="ww-ein">Dein Name<input id="wwN" maxlength="14" enterkeyhint="go" autocomplete="off" value="' + esc(S.sender) + '"></label><button type="button" class="pill-btn primary ww-go" data-mit>Mitspielen</button>'; }
    else if (part && !part.joined) { art = 'link'; html = '<h2>Lade dein Gegenüber ein</h2><button type="button" class="pill-btn primary ww-go" data-link>📨 Link schicken</button><p class="ww-warte"><span class="g2-livedot"></span>Das Spiel startet, sobald der Link geöffnet wird.</p><button type="button" class="ww-link" data-weg>Abbrechen</button>'; }
    else if (part) {
      const n = esc(part.name || 'Schatz'); art = 'da' + n + (lauf ? lauf.turn === lauf.me : '-') + warte;
      html = '<h2>📱📱 Du und ' + n + '</h2>' + (warte && !lauf ? '<p class="ww-warte"><span class="g2-livedot"></span>Gleich geht’s los …</p>' : '<button type="button" class="pill-btn primary ww-go" data-spiel>' + (lauf ? (lauf.turn === lauf.me ? '▶ Du bist dran' : '▶ Weiterspielen') : '🎲 Neues Spiel') + '</button>') + trennen;
    }
    if (art !== gemalt) {
      gemalt = art; box.innerHTML = html;
      const q = (s, f) => { const b = box.querySelector(s); if (b) b.onclick = () => f(b); };
      q('[data-mit]', (b) => tu(b, async () => { S.sender = $('wwN').value.trim() || 'Gold'; L.save(); $('wwA').value = S.sender; const e = einladung; await P.join(e.pair + e.secret); einladung = null; warte = true; history.replaceState(null, '', location.pathname); }));
      q('[data-link]', () => teilen((S.sender ? S.sender + ' fordert dich' : 'Ich fordere dich') + ' zur Würfelwiese heraus! 🎲🦋' + (prize ? '\n🎁 Wer verliert, schenkt: ' + prize : ''), URL_SPIEL + '#c=' + P.code()));
      q('[data-spiel]', () => { const g = running('relay'); if (g) show(g); else start('relay'); });
      q('[data-weg]', (b) => tu(b, async () => { warte = false; await P.leave(); }));
    }
    box.classList.toggle('hidden', !art); $('wwForm').classList.toggle('hidden', art === 'ein' || art === 'link');
    $('wwResume').classList.toggle('hidden', !run); $('wwZwei').classList.toggle('hidden', !!part || !P.moeglich());
    takt();
  }
  /* Auf dem Startbild nachsehen, ob jemand beigetreten ist oder gezogen hat; im Spiel übernimmt das spiele2.js */
  let t = 0, seit = Date.now();
  function takt() { clearTimeout(t); if (!P.paired() || $('g2Screen') || document.visibilityState === 'hidden') return; const part = P.P().partner; t = setTimeout(async () => { await P.pull(); weiter(); takt(); }, (warte || !part.joined) && Date.now() - seit < 6e5 ? 2500 : 15000); }
  function weiter() {
    if ($('g2Screen')) return; const part = P.P().partner, g = running('relay');
    if (warte && g) return show(g);
    if (warte && part && part.joined && part.role === 'a') { warte = false; return start('relay'); } // wer einlädt, legt das Spiel an
    home();
  }
  P.onChange((was) => { if (was === 'getrennt') L.toast('Die Verbindung wurde getrennt'); if (!P.paired()) warte = false; home(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && P.paired()) { seit = Date.now(); P.pull().then(weiter); } });
  window.LZG = { renderHub: () => setTimeout(weiter, 0) };

  /* ---------- Spielende: Ergebnis teilen (bringt neue Mitspieler) und eine Paarfrage als Kostprobe der Haupt-App. Nie während des Spiels. ---------- */
  const FRAGEN = ['Wann warst du zuletzt stolz auf uns?', 'Was würdest du gern öfter von mir hören?', 'Wann fühlst du dich mir am nächsten?', 'Was wünschst du dir für uns in einem Jahr?',
    'Was ist ein Traum von dir, bei dem ich mitmachen soll?', 'Was macht dir bei uns gerade am meisten Freude?', 'Was war das Mutigste, das du je für uns getan hast?', 'Wofür habe ich mich nie richtig bei dir bedankt?'];
  function ergebnis(g) {
    const sum = (p) => { const c = g.st.card[p], up = [1, 2, 3, 4, 5, 6].reduce((n, k) => n + (c[k] || 0), 0); return Object.values(c).reduce((n, v) => n + v, 0) + (up >= 63 ? 35 : 0); };
    const name = (p) => (p === g.me ? S.sender : P.partnerName()), a = sum('a'), b = sum('b');
    if (g.winner === 'draw') return name('a') + ' und ' + name('b') + ': Unentschieden, ' + a + ' zu ' + b + '! 🎲';
    const w = name(g.winner), v = name(g.winner === 'a' ? 'b' : 'a');
    return '🏆 ' + w + ' gewinnt ' + Math.max(a, b) + ' zu ' + Math.min(a, b) + ' gegen ' + v + '!' + (g.prize ? '\n🎁 ' + v + ' schuldet: ' + g.prize : '') + '\nUnd ihr zwei? 🎲🦋';
  }
  new MutationObserver(() => {
    screen();
    const card = document.querySelector('.g2-end-card'); if (!card || card.querySelector('.ww-app')) return;
    const g = G2.games()[$('g2Screen').dataset.gid];
    S.frage = ((S.frage || 0) + 1) % FRAGEN.length; L.save(); // jedes Mal die nächste
    card.insertAdjacentHTML('beforeend', (g ? '<button type="button" class="pill-btn ww-go" data-teilen>📣 Ergebnis teilen</button>' : '') +
      '<a class="ww-app ww-frage" href="' + esc(URL_APP) + '" target="_blank" rel="noopener"><span>💬 <b>' + esc(FRAGEN[S.frage]) + '</b>Jeden Tag eine neue Frage für euch zwei: <u>Schmetterlingsfutter</u></span><i aria-hidden="true">›</i></a>');
    const b = card.querySelector('[data-teilen]'); if (b) b.onclick = () => teilen(ergebnis(g), URL_SPIEL);
  }).observe(document.body, { childList: true, subtree: true });

  async function teilen(text, url) {
    const teil = plugin('Share');
    if (teil) { try { await teil.share({ title: 'Würfelwiese', text, url }); } catch (e) { /* abgebrochen */ } return; }
    if (navigator.share) { try { await navigator.share({ title: 'Würfelwiese', text, url }); } catch (e) { /* abgebrochen */ } return; }
    try { await navigator.clipboard.writeText(text + '\n' + url); L.toast('Link kopiert'); } catch (e) { L.toast(url); }
  }

  $('wwA').value = S.sender; $('wwB').value = S.receiver; $('wwApp').href = URL_APP;
  $('wwForm').addEventListener('submit', (e) => { e.preventDefault(); names(); start('pass'); });
  $('wwZwei').onclick = () => { names(); tu($('wwZwei'), async () => { seit = Date.now(); warte = true; try { await P.create(); } catch (e) { warte = false; throw e; } }); };
  $('wwResume').onclick = () => { const g = running('pass'); if (g) show(g); };
  $('wwShare').onclick = () => teilen('Spielst du eine Runde Würfelwiese mit mir? 🎲🦋', URL_SPIEL); $('wwDice').onclick = rollDice;
  { const g = running('pass') || running('relay'); if (g) prize = g.prize || ''; if (P.P().partner && !P.joined()) warte = true; }
  prizes(); home(); rollDice();
  document.body.classList.add('ww-bereit'); // erst jetzt sind die Links nach draußen antippbar: Ein früher Tipp bricht in der Android-App das Laden ab
  if (P.paired()) P.pull().then(weiter);
})();
