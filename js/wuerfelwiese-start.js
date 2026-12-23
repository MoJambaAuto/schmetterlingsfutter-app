/* Würfelwiese als eigene Seite: Startbild, Einsatz, Weiterspielen, Hinweis auf die Haupt-App (siehe js/wuerfelwiese.js) */
(function () {
  'use strict';
  const L = window.LZ, G2 = window.LZG2; if (!L || !G2) return;
  const S = L.S, $ = (id) => document.getElementById(id), esc = L.esc;
  const URL_SPIEL = 'https://app.schmetterlingsfutter.de/wuerfelwiese/';
  const URL_APP = 'https://schmetterlingsfutter.de/?utm_source=wuerfelwiese';
  const rnd = (n) => Math.floor(Math.random() * n);
  const running = () => Object.values(G2.games()).find((g) => g.turn !== 'done') || null;
  let prize = '';

  function start(again) {
    const games = G2.games(), last = Object.values(games)[0];
    if (again && last) prize = last.prize; // Revanche: gleicher Einsatz, auch nach einem Neuladen der Seite Object.keys(games).forEach((k) => delete games[k]); // es gibt immer nur ein Spiel
    const now = Date.now();
    const g = { id: 's' + now.toString(36), kind: 'wuerfel', mode: 'pass', mine: true, me: 'a', turn: 'a', n: 0, prize, created: now, updated: now,
      st: { card: { a: {}, b: {} }, dice: [1, 1, 1, 1, 1], held: [false, false, false, false, false], rolls: 0 } };
    games[g.id] = g; L.save(); show(g.id);
  }
  /* Zurück-Taste des Handys schließt das Spiel, statt die Seite zu verlassen */
  function show(id) { if (!(history.state && history.state.ww)) history.pushState({ ww: 1 }, ''); G2.open(id); }
  window.addEventListener('popstate', () => { const x = document.querySelector('#g2Screen [data-x]'); if (x) x.click(); });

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
  function home() {
    const run = running();
    $('wwResume').classList.toggle('hidden', !run);
    $('wwStart').textContent = run ? '🎲 Neues Spiel' : '🎲 Los geht’s'; $('wwStart').classList.toggle('primary', !run);
  }
  /* spiele2.js meldet sich hier nach jedem Zug und beim Schließen. Erst danach prüfen, denn eine Revanche öffnet sofort das nächste Spiel. */
  window.LZG = { renderHub: () => setTimeout(() => { if ($('g2Screen')) return; home(); if (history.state && history.state.ww) history.back(); }, 0) };

  /* Spielende: Ergebnis teilen (bringt neue Mitspieler) und eine Paarfrage als Kostprobe der Haupt-App. Nie während des Spiels. */
  const FRAGEN = ['Wann warst du zuletzt stolz auf uns?', 'Was würdest du gern öfter von mir hören?', 'Wann fühlst du dich mir am nächsten?', 'Was wünschst du dir für uns in einem Jahr?',
    'Was ist ein Traum von dir, bei dem ich mitmachen soll?', 'Was macht dir bei uns gerade am meisten Freude?', 'Was war das Mutigste, das du je für uns getan hast?', 'Wofür habe ich mich nie richtig bei dir bedankt?'];
  function ergebnis(g) {
    const sum = (p) => { const c = g.st.card[p], up = [1, 2, 3, 4, 5, 6].reduce((n, k) => n + (c[k] || 0), 0); return Object.values(c).reduce((n, v) => n + v, 0) + (up >= 63 ? 35 : 0); };
    const a = sum('a'), b = sum('b');
    if (g.winner === 'draw') return S.sender + ' und ' + S.receiver + ': Unentschieden, ' + a + ' zu ' + b + '! 🎲';
    const w = g.winner === 'a' ? S.sender : S.receiver, v = g.winner === 'a' ? S.receiver : S.sender;
    return '🏆 ' + w + ' gewinnt ' + Math.max(a, b) + ' zu ' + Math.min(a, b) + ' gegen ' + v + '!' + (g.prize ? '\n🎁 ' + v + ' schuldet: ' + g.prize : '') + '\nUnd ihr zwei? 🎲🦋';
  }
  new MutationObserver(() => {
    const card = document.querySelector('.g2-end-card'); if (!card || card.querySelector('.ww-app')) return;
    const g = Object.values(G2.games()).find((x) => x.turn === 'done');
    S.frage = ((S.frage || 0) + 1) % FRAGEN.length; L.save(); // jedes Mal die nächste
    card.insertAdjacentHTML('beforeend', (g ? '<button type="button" class="pill-btn ww-go" data-teilen>📣 Ergebnis teilen</button>' : '') +
      '<a class="ww-app ww-frage" href="' + URL_APP + '" target="_blank" rel="noopener"><span>💬 <b>' + esc(FRAGEN[S.frage]) + '</b>Jeden Tag eine neue Frage für euch zwei: <u>Schmetterlingsfutter</u></span><i aria-hidden="true">›</i></a>');
    const t = card.querySelector('[data-teilen]'); if (t) t.onclick = () => teilen(ergebnis(g));
  }).observe(document.body, { childList: true, subtree: true });

  async function teilen(text) {
    if (navigator.share) { try { await navigator.share({ title: 'Würfelwiese', text, url: URL_SPIEL }); } catch (e) { /* abgebrochen */ } return; }
    try { await navigator.clipboard.writeText(text + '\n' + URL_SPIEL); L.toast('Link kopiert'); } catch (e) { L.toast(URL_SPIEL); }
  }

  $('wwA').value = S.sender; $('wwB').value = S.receiver;
  $('wwForm').addEventListener('submit', (e) => {
    e.preventDefault();
    S.sender = $('wwA').value.trim() || 'Rosé'; S.receiver = $('wwB').value.trim() || 'Gold';
    if (S.sender === S.receiver) S.receiver += ' 2';
    start();
  });
  $('wwResume').onclick = () => { const g = running(); if (g) show(g.id); };
  $('wwShare').onclick = () => teilen('Spielst du eine Runde Würfelwiese mit mir? 🎲🦋'); $('wwDice').onclick = rollDice;
  window.WW = { start };
  if (history.state && history.state.ww) history.replaceState(null, ''); // Seite während des Spiels neu geladen
  { const g = running(); if (g) prize = g.prize; }
  prizes(); home(); rollDice();
})();
