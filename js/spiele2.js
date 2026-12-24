/* Schmetterlingsfutter – Spiele zu zweit, Welle 1b (3.25.0, neue Gestaltung 3.27.0)
   Raupe rät (Wortraten) · Wiese durchsuchen (Verstecken & Suchen auf 8×8) · Würfelwiese (5 Würfel, 13 Kombinationen)
   Blumenbeete (Zäune ziehen, Beete schließen) · Wanderzug (Backgammon mit Raupen und Schmetterlingen)
   Königsflug (3.69.0): das Königliche Spiel von Ur mit Faltern aus alten Naturkunde-Tafeln
   Jedes Spiel: „an einem Handy“ (zusammen, Handy wandert hin und her) oder „zwei Handys“ (Zug um Zug über die Verbindung),
   dazu ein Liebesdienst als Einsatz: Wer verliert, schickt ihn als Gutschein. Nachrichtenart „spiel“ (eigene, damit
   die Spiele aus spiele.js unberührt bleiben). */
(function () {
  'use strict';
  const D = window.LUZIFER_DATA, L = window.LZ; if (!D || !L) return;
  const S = () => L.S, P = () => window.LZP, G = () => window.LZG;
  const $ = (id) => document.getElementById(id), esc = L.esc;
  const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const C = (k) => window.LZS && window.LZS.count(k);
  const on = () => !!(P() && P().paired() && P().joined());
  const you = () => (P() ? P().partnerName() : S().receiver);
  /* 3.47.2: Zufall aus dem Betriebssystem (crypto.getRandomValues), ohne Verzerrung: Werte oberhalb des letzten vollen Vielfachen von n werden neu gezogen */
  const rbuf = new Uint32Array(1);
  const rnd = (n) => { if (!(window.crypto && crypto.getRandomValues)) return Math.floor(Math.random() * n); const lim = 4294967296 - (4294967296 % n); let x; do { crypto.getRandomValues(rbuf); x = rbuf[0]; } while (x >= lim); return x % n; };
  const clone = (o) => JSON.parse(JSON.stringify(o));

  const KINDS = {
    koenig: { icon: '👑', title: 'Königsflug', sub: 'Das älteste Brettspiel der Welt – 4.500 Jahre alt', modes: ['relay', 'pass'], def: 'relay' },
    raupe: { icon: '🐛', title: 'Raupe rät', sub: 'Wort erraten, bevor die Raupe einschläft', modes: ['relay', 'pass'], def: 'relay' },
    wiese: { icon: '🌼', title: 'Wiese durchsuchen', sub: 'Schmetterlinge verstecken und finden', modes: ['relay', 'pass'], def: 'relay' },
    wuerfel: { icon: '🎲', title: 'Würfelwiese', sub: '5 Würfel, 13 Kombinationen', modes: ['relay', 'pass'], def: 'relay' },
    beete: { icon: '🌸', title: 'Blumenbeete', sub: 'Zäune ziehen, Beete schließen', modes: ['pass', 'relay'], def: 'pass' },
    wanderzug: { icon: '🦋', title: 'Wanderzug', sub: 'Backgammon mit Raupen und Schmetterlingen', modes: ['relay', 'pass'], def: 'relay' },
    quiz: { icon: '🧐', title: 'Wahr oder Falter?', sub: 'Echt oder erfunden? Schmetterlings-Wissen im Duell', modes: ['pass', 'relay'], def: 'pass' },
    kenn: { icon: '🧠', title: 'Wie gut kennst du mich?', sub: 'Fünf Fragen über dich, fünf über deinen Schatz', modes: ['relay', 'pass'], def: 'relay' },
    wer: { icon: '🙋', title: 'Wer würde eher …?', sub: 'Heimlich tippen und schauen, wie einig ihr euch seid', modes: ['relay', 'pass'], def: 'relay', coop: true }
  };
  const PRIZES = ['10 Minuten Nackenmassage', 'Frühstück ans Bett', 'Lieblingsessen kochen', 'Heute den Abwasch übernehmen', 'Füße massieren', 'Den Film für heute Abend aussuchen', 'Einen kleinen Liebesbrief schreiben', 'Ein Lied vorsingen', 'Ein Bad mit Kerzen vorbereiten', '15 Minuten kuscheln, Handys weg', 'Haare kraulen', 'Morgen Kaffee oder Tee ans Bett', 'Gewinner wählt den Spaziergang', 'Ein Tänzchen in der Küche', 'Eis holen gehen', 'Gewinner bestimmt das Abendprogramm'];
  const NUDGES = ['Jetzt mal 10 Minuten Handys weg: Erzählt euch den schönsten Moment eurer Woche.', 'Handys umdrehen und eine Runde Umarmung – mindestens 20 Sekunden.', 'Kurze Pause vom Bildschirm: Macht euch zusammen einen Tee.', 'Legt die Handys weg und plant euer nächstes Date – nur mit Stift und Zettel.', 'Handys aus der Hand: Wer schafft es, den anderen zuerst zum Lachen zu bringen?'];

  function store() { const s = S(); if (!s.games2) s.games2 = {}; return s.games2; }
  /* 3.48.3: Je Spielart läuft höchstens EIN Spiel über zwei Handys. Bis 3.48.2 legte die Kachel ein zweites an, während der Schatz
     dran war, und wer gleichzeitig startete, hatte zwei parallel. Jetzt öffnet die Kachel das laufende Spiel. Treffen trotzdem zwei
     aufeinander (gleichzeitig gestartet, alte Version), gewinnt auf beiden Handys dasselbe – das neuere (höhere Kennung) –, das
     andere endet still, ohne Mitteilung. */
  const live2 = (g) => g.mode === 'relay' && g.turn !== 'done' && !g.ab;
  const newer = (a, b) => (a.id > b.id ? -1 : a.id < b.id ? 1 : 0);
  const relayRun = (kind) => (on() ? Object.values(store()).filter((x) => x.kind === kind && live2(x)).sort(newer)[0] || null : null);
  const markRead = (id) => (S().inbox || []).forEach((m) => { if (m.t === 'spiel' && m.gid === id) m.read = true; });
  function retire(g) {
    markRead(g.id);
    if (g.mine && !g.annc && !g.n) { delete store()[g.id]; return; } // kennt der Schatz noch nicht
    const tell = on() && ours(g); /* Nachbesserung 5: nur an die Verbindung, zu der das Spiel gehört */
    g.ab = true; g.dup = 1; g.finished = true; g.turn = 'done'; g.winner = null; g.n += 100; g.updated = Date.now();
    if (tell) sendGame(g, { t: 'spiel', k: g.kind, id: g.id, n: g.n, st: g.st, turn: 'done', prize: g.prize, winner: null, op: 'move', ab: 1, dup: 1, live: true }).catch(() => {});
  }
  function dedupe(kind) {
    const rs = Object.values(store()).filter((x) => x.kind === kind && live2(x)).sort(newer);
    const old = rs.slice(1); old.forEach(retire); if (old.length) L.save();
    return { keep: rs[0] || null, retired: old };
  }
  const nameOf = (g, p) => g.mode === 'pass' ? (p === 'a' ? (g.mine ? S().sender : you()) : (g.mine ? you() : S().sender)) : (p === g.me ? 'Du' : you());
  const myTurn = (g) => g.turn !== 'done' && (g.mode === 'pass' || g.turn === g.me);
  const other = (p) => (p === 'a' ? 'b' : 'a');

  /* ---------- Gestaltung (3.27.0): ein gemeinsamer Satz Grafiken für alle Spiele ----------
     Spieler a = Rosé, Spieler b = Gold – in jedem Spiel gleich. Holz, Filz und Erde entstehen aus SVG-Rauschen (keine Bilddateien). */
  const PC = { a: { name: 'Rosé', main: '#e8467c', deep: '#8f0f3c', light: '#ffc2d6' }, b: { name: 'Gold', main: '#f2c14e', deep: '#a8700f', light: '#fff0bf' } };
  function ensureDefs() {
    if (document.getElementById('g2defs')) return;
    const d = document.createElement('div'); d.id = 'g2defs'; d.setAttribute('aria-hidden', 'true');
    d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    d.innerHTML = '<svg width="0" height="0"><defs>' +
      '<filter id="g2wood" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.32" numOctaves="3" seed="7"/><feColorMatrix type="matrix" values="0.55 0 0 0 0.30  0.34 0 0 0 0.16  0.18 0 0 0 0.07  0 0 0 0 1"/><feComposite in2="SourceGraphic" operator="in"/></filter>' +
      '<filter id="g2felt" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3"/><feColorMatrix type="matrix" values="0.07 0 0 0 0.03  0.12 0 0 0 0.19  0.10 0 0 0 0.15  0 0 0 0 1"/><feComposite in2="SourceGraphic" operator="in"/></filter>' +
      '<filter id="g2soil" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="3" seed="11"/><feColorMatrix type="matrix" values="0.30 0 0 0 0.20  0.20 0 0 0 0.12  0.12 0 0 0 0.07  0 0 0 0 1"/><feComposite in2="SourceGraphic" operator="in"/></filter>' +
      '<filter id="g2glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '<filter id="g2shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.3" flood-color="#000" flood-opacity=".55"/></filter>' +
      '<radialGradient id="g2chkA" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ff9fbf"/><stop offset=".45" stop-color="#e8467c"/><stop offset="1" stop-color="#7d0c34"/></radialGradient>' +
      '<radialGradient id="g2chkB" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff6d6"/><stop offset=".45" stop-color="#f2c14e"/><stop offset="1" stop-color="#9a6409"/></radialGradient>' +
      '<radialGradient id="g2stone" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#f4f1ea"/><stop offset=".6" stop-color="#b9b2a6"/><stop offset="1" stop-color="#6e675d"/></radialGradient>' +
      '<linearGradient id="g2ptI" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3e9d4"/><stop offset="1" stop-color="#d9c7a3"/></linearGradient>' +
      '<linearGradient id="g2ptR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a83456"/><stop offset="1" stop-color="#6d1630"/></linearGradient>' +
      '<linearGradient id="g2wA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd3e2"/><stop offset=".35" stop-color="#ff6f9f"/><stop offset="1" stop-color="#8f0f3c"/></linearGradient>' +
      '<linearGradient id="g2wB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4c9"/><stop offset=".35" stop-color="#f7b733"/><stop offset="1" stop-color="#9a5b05"/></linearGradient>' +
      '<linearGradient id="g2wC" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d7f0ff"/><stop offset=".4" stop-color="#4fa3e0"/><stop offset="1" stop-color="#173f73"/></linearGradient>' +
      '<linearGradient id="g2fence" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9a066"/><stop offset=".5" stop-color="#9c6431"/><stop offset="1" stop-color="#6a3e18"/></linearGradient>' +
      '<radialGradient id="g2grass" cx="50%" cy="40%" r="70%"><stop offset="0" stop-color="#7cc25a"/><stop offset="1" stop-color="#3f8a35"/></radialGradient>' +
      '<symbol id="g2bf" viewBox="-50 -42 100 84"><path d="M-2 -4 C-14 -34 -44 -40 -47 -18 C-49 -4 -30 4 -2 2Z" style="fill:var(--w,url(#g2wA))"/><path d="M2 -4 C14 -34 44 -40 47 -18 C49 -4 30 4 2 2Z" style="fill:var(--w,url(#g2wA))"/>' +
        '<path d="M-2 3 C-20 6 -38 14 -32 30 C-26 41 -9 30 -2 9Z" style="fill:var(--w,url(#g2wA))" opacity=".92"/><path d="M2 3 C20 6 38 14 32 30 C26 41 9 30 2 9Z" style="fill:var(--w,url(#g2wA))" opacity=".92"/>' +
        '<circle cx="-30" cy="-18" r="5.5" fill="#fff" opacity=".55"/><circle cx="30" cy="-18" r="5.5" fill="#fff" opacity=".55"/><circle cx="-30" cy="-18" r="2.6" fill="#2a0f1c" opacity=".7"/><circle cx="30" cy="-18" r="2.6" fill="#2a0f1c" opacity=".7"/>' +
        '<path d="M-2 -4 C-14 -34 -44 -40 -47 -18 C-49 -4 -30 4 -2 2Z M2 -4 C14 -34 44 -40 47 -18 C49 -4 30 4 2 2Z" fill="none" stroke="#2a0f1c" stroke-opacity=".45" stroke-width="1.6"/>' +
        '<ellipse cx="0" cy="2" rx="3.2" ry="17" fill="#2a1a22"/><path d="M-1 -14 C-6 -26 -10 -30 -14 -32 M1 -14 C6 -26 10 -30 14 -32" stroke="#2a1a22" stroke-width="1.6" fill="none" stroke-linecap="round"/></symbol>' +
      '<symbol id="g2sil" viewBox="-50 -42 100 84"><path d="M-2 -4 C-14 -34 -44 -40 -47 -18 C-49 -4 -30 4 -2 2Z M2 -4 C14 -34 44 -40 47 -18 C49 -4 30 4 2 2Z M-2 3 C-20 6 -38 14 -32 30 C-26 41 -9 30 -2 9Z M2 3 C20 6 38 14 32 30 C26 41 9 30 2 9Z"/><ellipse cx="0" cy="2" rx="3.4" ry="16"/></symbol>' +
      '</defs></svg>';
    document.body.appendChild(d);
  }
  const bfly = (who, size, extra) => '<svg class="g2-bf ' + (extra || '') + '" viewBox="-50 -42 100 84" width="' + size + '" height="' + Math.round(size * 0.84) + '" style="--w:url(#g2w' + (who === 'b' ? 'B' : who === 'c' ? 'C' : 'A') + ')" aria-hidden="true"><use href="#g2bf" x="-50" y="-42" width="100" height="84"/></svg>';
  /* Spieler-Kopf: beide Namen, Farbe, Punktestand, wer dran ist */
  function playersHtml(g, score, cur) {
    const one = (p) => '<div class="g2-pl p' + p + (cur === p ? ' cur' : '') + '"><span class="g2-dot" style="background:' + PC[p].main + '"></span><span class="g2-pn">' + esc(nameOf(g, p)) + '</span>' + (score ? '<b>' + score(p) + '</b>' : '') + (cur === p ? '<span class="g2-now">ist dran</span>' : '') + '</div>';
    return '<div class="g2-pls">' + one('a') + one('b') + '</div>';
  }
  /* 3D-Würfel (CSS): Wert v, rollt beim ersten Zeichnen nach einem Wurf */
  const FACE = { 1: [-14, 18], 2: [-104, 18], 3: [-14, -72], 4: [-14, 108], 5: [76, 18], 6: [-14, 198] };
  const PIPS9 = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const faceHtml = (v) => '<div class="d3-f f' + v + '">' + Array.from({ length: 9 }, (_, k) => '<i' + (PIPS9[v].includes(k) ? ' class="on"' : '') + '></i>').join('') + '</div>';
  function die3d(v, opt) {
    opt = opt || {}; const [x, y] = FACE[v] || FACE[1];
    const tr = 'rotateX(' + x + 'deg) rotateY(' + y + 'deg)';
    const from = opt.roll ? 'rotateX(' + (x - 720 - Math.round(Math.random() * 180)) + 'deg) rotateY(' + (y + 540 + Math.round(Math.random() * 180)) + 'deg)' : tr;
    return '<' + (opt.btn ? 'button type="button"' : 'div') + ' class="d3' + (opt.cls ? ' ' + opt.cls : '') + '"' + (opt.attr || '') + '><div class="d3-c" style="transform:' + from + '" data-to="' + tr + '">' + [1, 2, 3, 4, 5, 6].map(faceHtml).join('') + '</div>' + (opt.label ? '<span class="d3-l">' + opt.label + '</span>' : '') + '</' + (opt.btn ? 'button' : 'div') + '>';
  }
  function spinDice(root) { const cs = root.querySelectorAll('.d3-c'); requestAnimationFrame(() => requestAnimationFrame(() => cs.forEach((c) => { c.style.transform = c.dataset.to; }))); }
  let rolledAt = 0; const justRolled = () => Date.now() - rolledAt < 500;

  /* So geht's – erscheint beim ersten Spiel jeder Art von selbst, später über „?“ */
  const HELP = {
    koenig: ['👑 Königsflug', '<div class="kf-help"><p class="kf-h-lead"><b>Ziel:</b> Bring alle <b>7 Falter</b> einmal über das Brett und zurück in dein Nest. Wer das zuerst schafft, gewinnt.</p><h3>1 · Dein Weg</h3><div class="kf-weg">%KFWEG%<div class="kf-weg-t"><p>Deine Falter starten im <b>blauen Nest</b> und fliegen</p><ol class="kf-steps"><li><b>4 Felder</b> auf deiner Seite nach oben,</li><li><b>8 Felder</b> durch die Mitte nach unten,</li><li><b>2 Felder</b> auf deiner Seite zurück</li><li>und dann <b>heim ins Nest</b>.</li></ol><p>Dein Schatz fliegt genauso auf der anderen Seite. <b>Die Mitte teilt ihr euch</b> – dort begegnet ihr euch.</p><p><span class=\"kf-w-dot\"></span> = Blüte (Felder 4, 8 und 14)</p></div></div><h3>2 · So geht ein Zug</h3><ol class="kf-steps"><li><b>Würfeln.</b> Vier Falter flattern los. Jeder, der danach die <b>Flügel offen</b> hat, zählt 1 Feld – also 0 bis 4 Felder.</li><li><b>Einen leuchtenden Falter antippen.</b> Er fliegt genau so viele Felder. Du kannst einen neuen Falter aus dem Nest starten oder einen auf dem Brett weiterziehen. Das goldene Feld zeigt, wo er landet.</li><li><b>Dann ist dein Schatz dran.</b> Bei einer 0 oder wenn kein Falter ziehen kann, geht es sofort weiter.</li></ol><h3>3 · Was auf dem Brett passiert</h3><ul class="kf-rules"><li><span class="kf-ico">✿</span><span><b>Blüte:</b> Landest du auf einer der fünf Blüten, darfst du <b>noch einmal würfeln</b>. Die Blüte in der Mitte ist außerdem ein <b>sicherer Platz</b>.</span></li><li><span class="kf-ico">💥</span><span><b>Schlagen:</b> Landest du in der Mitte genau auf einem Falter deines Schatzes, muss er <b>zurück ins Nest</b> und neu starten. Dir kann das auch passieren.</span></li><li><span class="kf-ico">🏡</span><span><b>Heimkehren:</b> Ins Nest geht es nur mit der <b>genau passenden Zahl</b>. Ein Feld kann immer nur ein eigener Falter besetzen.</span></li></ul><p class="kf-tip">💡 <b>Keine Sorge:</b> Die App lässt nur erlaubte Züge zu. <b>Tipp:</b> Halte mehrere Falter im Spiel, setz dich auf die Mittelblüte und flieg nicht direkt vor einen fremden Falter.</p><p class="kf-credit">Das Original stammt aus Ur in Mesopotamien, um 2500 v. Chr., und steht heute im British Museum. Regeln nach Irving Finkel. Falter: Dr. F. Nemos, 1895.</p></div>'],
    raupe: ['🐛 Raupe rät', '<ol><li>Eine Person denkt sich ein Wort aus (oder nimmt eins aus der App).</li><li>Die andere tippt Buchstaben an. Richtige erscheinen im Wort.</li><li>Jeder falsche Buchstabe macht die Raupe müder. Nach 8 Fehlern schläft sie ein – dann gewinnt, wer das Wort ausgedacht hat.</li><li>Wird das Wort vorher erraten, schlüpft ein Schmetterling: gewonnen!</li></ol>'],
    wiese: ['🌼 Wiese durchsuchen', '<ol><li>Jede Person versteckt 6 Schmetterlings-Schwärme (Größen 4, 3, 3, 2, 2, 2) auf der eigenen Wiese. „Neu verteilen“ würfelt die Verstecke.</li><li>Abwechselnd tippt ihr ein Feld auf der Wiese der anderen Person an.</li><li>Flattert ein Schmetterling auf, darfst du gleich nochmal. Nur Gras: Die andere Person ist dran.</li><li>Wer zuerst alle Schmetterlinge gefunden hat, gewinnt.</li></ol>'],
    wuerfel: ['🎲 Würfelwiese', '<ol><li>Wer dran ist, würfelt bis zu dreimal. Würfel antippen, um sie zu behalten.</li><li>Danach eine freie Zeile im Block wählen – die Zahl zeigt, wie viele Punkte sie bringt.</li><li>Oben zählen gleiche Augen (63 Punkte oben bringen 35 Bonus). Unten: Pasch, Full House (3+2), Straßen, Schwarm (5 gleiche) und Chance (Summe).</li><li>Passt nichts, eine Zeile mit 0 streichen. Am Ende gewinnt die höhere Summe.</li></ol>'],
    beete: ['🌸 Blumenbeete', '<ol><li>Zwischen den Steinen liegen 16 Beete. Abwechselnd setzt ihr je <b>ein Zaunstück</b>.</li><li><b>Tippe zwischen zwei benachbarte Steine.</b> Das Zaunstück leuchtet auf – zum Setzen nochmal tippen oder „Zaun setzen“.</li><li>Setzt du das vierte Zaunstück um ein Beet, wächst dort deine Blume und <b>du bist gleich nochmal dran</b>.</li><li>Sind alle Beete eingezäunt, gewinnt, wer mehr Blumen hat.</li></ol><p class="g2-tip">Tipp: Setze nie das dritte Zaunstück um ein Beet – sonst schließt die andere Person es.</p>'],
    quiz: ['🧐 Wahr oder Falter?', '<ol><li>Abwechselnd bekommt ihr eine Behauptung über echte Schmetterlinge.</li><li>Tippt <b>Wahr</b> oder <b>Erfunden</b>. Danach zeigt Papillon, was stimmt – und warum.</li><li>Jede richtige Antwort bringt einen Punkt. Nach 10 Fragen gewinnt, wer mehr Punkte hat.</li></ol>'],
    kenn: ['🧠 Wie gut kennst du mich?', '<ol><li>Die erste Person tippt bei 5 Fragen an, was auf sie zutrifft.</li><li>Die zweite rät diese 5 Antworten – und beantwortet dann 5 Fragen über sich.</li><li>Zum Schluss rät die erste Person. Wer öfter richtig lag, gewinnt.</li></ol>'],
    wer: ['🙋 Wer würde eher …?', '<ol><li>Erst tippt eine Person bei 10 Fragen heimlich: ich oder du?</li><li>Dann die andere – und sieht sofort, ob ihr euch einig seid.</li><li>Am Ende steht da, wie oft ihr dasselbe gedacht habt. Verlieren kann niemand.</li></ol>'],
    wanderzug: ['🦋 Wanderzug (Backgammon)', '<ol><li>Rosé zieht gegen den Uhrzeigersinn nach unten rechts, Gold in die Gegenrichtung. Ziel: alle 15 Steine ins eigene Viertel bringen und dann vom Brett nehmen („Heimfliegen“).</li><li>„Würfeln“, dann einen leuchtenden Stein antippen und eines der markierten Ziele wählen. Jeder Würfel ist ein Zug; ein Pasch zählt doppelt.</li><li>Auf Felder mit 2 oder mehr fremden Steinen darf man nicht. Steht dort genau 1 fremder Stein, wird er geschlagen und muss von der Mitte neu einsteigen.</li><li>Die App zeigt nur erlaubte Züge an.</li></ol>']
  };
  function helpShow(kind) {
    const el = $('g2Screen'); if (!el || !HELP[kind]) return; const h = HELP[kind];
    const ov = document.createElement('div'); ov.className = 'g2-hand g2-help';
    const body = kind === 'koenig' ? h[1].replace('%KFWEG%', kfWegSvg()) : h[1]; /* 3.69.2: Bild des Wegs */
    ov.innerHTML = '<div class="g2-help-card' + (kind === 'koenig' ? ' kf-hcard' : '') + '"><h2>' + h[0] + '</h2><div class="g2-help-b">' + body + '</div><button type="button" class="pill-btn primary">Verstanden</button></div>';
    el.appendChild(ov); ov.querySelector('button').onclick = () => ov.remove();
    const s = S(); if (!s.g2help) s.g2help = {}; if (!s.g2help[kind]) { s.g2help[kind] = 1; L.save(); }
  }

  /* ---------- Start: Spielweise und Einsatz wählen ---------- */
  function newGame(kind, again) {
    const K = KINDS[kind];
    /* 3.48.3: Läuft schon ein Spiel über zwei Handys, geht es dort weiter (selbst dran: spielen, sonst live zuschauen) – kein zweites daneben */
    if (on() && E()) E().probe(); /* 3.66.0: Stand aus dem Spielraum holen, falls dieses Handy ihn nicht kennt */
    const r = relayRun(kind); if (r) { open(r.id); if (again && !r.mine) L.toast(K.icon + ' ' + you() + ' hat schon ein neues Spiel gestartet'); return; }
    let mode = on() && partnerKnows(kind) ? K.def : 'pass'; let prize = '';
    askKinds(); /* 3.71.1: fragt nach, solange unbekannt; Antwort schaltet das offene Fenster frei (g2kGot) */
    /* 3.46.0: ein Spiel an einem Handy blockiert keinen Start über zwei Handys – 3.48.3: ein neues Spiel ersetzt es aber */
    const run = Object.values(store()).filter((x) => x.kind === kind && x.mode === 'pass' && x.turn !== 'done').sort((a, b) => b.updated - a.updated);
    const runHtml = run.length ? '<div class="field"><label>Laufendes Spiel</label><div class="g2-run"><button type="button" class="pill-btn" data-run="' + esc(run[0].id) + '">▶ Weiterspielen · an einem Handy</button></div></div><label class="g2-newh">Neues Spiel – das laufende endet</label>' : '';
    L.openSheet('<h3>' + K.icon + ' ' + esc(K.title) + '</h3><p class="about" style="font-size:17px;margin-bottom:10px">' + esc(K.sub) + '.</p>' + runHtml +
      '<div class="field"><label>Wie spielt ihr?</label><div class="chips" id="g2Mode">' +
      '<button type="button" data-m="relay">📱📱 Zwei Handys</button><button type="button" data-m="pass">📱 An einem Handy</button></div><small class="g2-hint" id="g2ModeHint"></small><button type="button" class="pill-btn small hidden" id="g2Pair">💞 Jetzt verbinden</button></div>' +
      (K.coop ? '' : '<div class="field"><label>Einsatz: Wer verliert, schenkt …</label><div class="chips" id="g2Prize"><button type="button" data-p="" class="on">Ohne Einsatz</button>' + (window.LZRE ? '<button type="button" data-p="' + esc(window.LZRE.AUSFLUG) + '">🧭 Gewinner bestimmt den nächsten Ausflug</button>' : '') + /* 3.55.0 */ shuffle(PRIZES).slice(0, 5).map((p) => '<button type="button" data-p="' + esc(p) + '">' + esc(p) + '</button>').join('') + '<button type="button" data-own>✏️ Eigener</button></div><input id="g2Own" class="hidden" maxlength="60" placeholder="z. B. Pizza ausgeben" autocomplete="off"></div>') +
      '<div class="row" style="margin-top:6px"><button class="pill-btn ghost" data-cancel>Abbrechen</button><button class="pill-btn primary" data-go>Los geht’s</button></div>', (sh) => {
      const go = sh.querySelector('[data-go]'), pair = sh.querySelector('#g2Pair');
      const setMode = (m) => {
        mode = m; const wait = m === 'relay' && on() && !g2kKnown(); const old = m === 'relay' && on() && !wait && !partnerKnows(kind); const off = (m === 'relay' && !on()) || old || wait; if (wait) askKinds(); /* 3.71.1: unbekannt ≠ zu alt */
        sh.querySelectorAll('#g2Mode button').forEach((b) => b.classList.toggle('on', b.dataset.m === m));
        sh.querySelector('#g2ModeHint').textContent = m === 'pass' ? 'Setzt euch zusammen und reicht das Handy hin und her.' : wait ? 'Ich frage bei ' + you() + ' nach … das geht los, sobald dessen App offen und neu geladen ist.' : old ? 'Die App von ' + you() + ' kennt dieses Spiel noch nicht – erst die neueste Version laden. An einem Handy geht es sofort.' : off ? 'Dafür verbindet ihr zuerst eure Apps – danach spielt jeder auf dem eigenen Handy, auch von unterwegs.' : 'Jeder spielt auf dem eigenen Handy, Zug um Zug – auch über Entfernung.';
        pair.classList.toggle('hidden', !off || old); go.disabled = off;
      };
      setMode(mode); sheetMode = () => { if (go.isConnected) setMode(mode); };
      sh.querySelectorAll('#g2Mode button').forEach((b) => b.onclick = () => setMode(b.dataset.m));
      pair.onclick = () => { L.closeSheet(); if (window.LZC) window.LZC.chooser(); };
      sh.querySelectorAll('[data-run]').forEach((b) => b.onclick = () => { L.closeSheet(); open(b.dataset.run); });
      const own = sh.querySelector('#g2Own');
      sh.querySelectorAll('#g2Prize button').forEach((b) => b.onclick = () => {
        sh.querySelectorAll('#g2Prize button').forEach((x) => x.classList.toggle('on', x === b));
        if (b.hasAttribute('data-own')) { own.classList.remove('hidden'); own.focus(); prize = null; } else { own.classList.add('hidden'); prize = b.dataset.p; }
      });
      sh.querySelector('[data-cancel]').onclick = L.closeSheet;
      sh.querySelector('[data-go]').onclick = async () => {
        const pz = prize === null ? own.value.trim() : prize;
        if (mode === 'relay') {
          /* 3.48.3: kurz abholen – hat der Schatz gerade selbst eins gestartet, spielt ihr das */
          go.disabled = true;
          try { await Promise.race([Promise.all([P().pull(true, true), E() ? E().probe() : null]), new Promise((res) => setTimeout(res, 2500))]); } catch (e) {}
          if (!go.isConnected) return; // Fenster inzwischen geschlossen
          const r2 = relayRun(kind); if (r2) { L.closeSheet(); open(r2.id); L.toast(K.icon + ' ' + you() + ' hat schon ein neues Spiel gestartet'); return; }
        }
        Object.values(store()).forEach((x) => { if (x.kind === kind && x.mode === 'pass' && x.turn !== 'done') delete store()[x.id]; });
        const g = { id: uid('s'), kind, mode, mine: true, me: 'a', turn: 'a', n: 0, prize: pz || '', created: Date.now(), updated: Date.now(), st: null };
        if (mode === 'relay') g.pair = curPair(); /* Nachbesserung 5: Kennung der Verbindung */
        INIT[kind](g); store()[g.id] = g; L.save(); L.closeSheet(); C('g2_new:' + kind + ':' + mode + (pz ? ':prize' : ''));
        open(g.id);
        /* Beginnt der Schatz (Wanderzug-Los), muss das Spiel sofort rüber – sonst still ankündigen (3.48.3) */
        if (g.mode === 'relay') { if (g.turn !== g.me) commit(g, { toast: KINDS[kind].icon + ' ' + you() + ' beginnt' }); else announce(g); }
      };
    });
  }
  /* 3.69.0: Neue Spielarten erst über zwei Handys anbieten, wenn die App des Schatzes sie kennt (Begrüßung hello.g2k). Ältere Spiele kennt jede Version. */
  let sheetMode = null;
  const g2kKnown = () => !!(P() && P().P && Array.isArray((P().P().partner || {}).g2k));
  /* 3.71.1: Kopplungen aus der Zeit vor 3.69.0 kennen die Spielarten des Schatzes nicht – Frage höchstens alle 20 s, Antwort schaltet das offene Startfenster frei */
  function askKinds() { if (on() && !g2kKnown() && Date.now() - askedAt > 20000) { askedAt = Date.now(); P().send({ t: 'hello', name: S().sender, pron: S().pron || '', g2ask: 1 }).catch(() => {}); } }
  function g2kGot() { if (sheetMode) sheetMode(); }
  const KF_OLD = ['raupe', 'wiese', 'wuerfel', 'beete', 'wanderzug', 'quiz']; let askedAt = 0;
  const partnerKnows = (kind) => KF_OLD.includes(kind) || !!(P() && P().P && Array.isArray((P().P().partner || {}).g2k) && P().P().partner.g2k.includes(kind));
  function shuffle(a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; }

  /* 3.66.0: Schnellspur. Jeder Zug geht weiter auf dem sicheren Weg (Postfach im Relay) und ZUSÄTZLICH sofort über die Echtzeit-Verbindung,
     die zugleich den letzten Stand ablegt (Wiederherstellung). „by“ = Rolle des Absenders (a/b); ältere Apps ignorieren das Feld.
     Kommt ein Zug zweimal an (Echtzeit + Postfach), gilt er einmal: ältere oder gleiche Zugnummer wird verworfen. */
  const E = () => window.LZEZ;
  function sendGame(g, o) {
    o.by = g.me;
    if (E() && E().ready()) E().keep(g.id, o);
    return P().send(o);
  }
  function liveObj(g, op, ev) { const o = { t: 'spiel', k: g.kind, id: g.id, n: g.n, st: op === 'live' ? JSON.parse(JSON.stringify(g.st)) : {}, turn: g.turn, op, live: true }; if (ev) o.ev = ev; return o; }
  /* Verlorene/neue Handys: letzten Stand aus dem Spielraum zurückholen (nur laufende Spiele mit bekannter Rolle, nie beendete) */
  function recoverGame(obj, own) {
    if (!msgOk(obj)) return; /* 3.75.0: dieselbe strenge Prüfung wie received() */
    if (obj.by !== 'a' && obj.by !== 'b') return;
    if (obj.ab || obj.dup || obj.turn === 'done' || !['a', 'b'].includes(obj.turn)) return;
    const gs = store(); if (gs[obj.id] || !on() || relayRun(obj.k)) return;
    const me = own ? obj.by : (obj.by === 'a' ? 'b' : 'a');
    gs[obj.id] = { id: obj.id, kind: obj.k, mode: 'relay', pair: curPair(), mine: me === 'a', me, turn: obj.turn, n: obj.n, prize: String(obj.prize || '').slice(0, 60), created: Date.now(), updated: Date.now(), st: obj.st, winner: null, annc: 1 };
    L.save(); if (G()) G().renderHub(); if (P()) P().renderAll(); L.toast(KINDS[obj.k].icon + ' ' + KINDS[obj.k].title + ': Spielstand wiederhergestellt');
  }
  /* Nicht gesendete Züge (Funkloch) gehen von selbst raus, sobald wieder Verbindung da ist – nicht erst beim erneuten Öffnen */
  let retrying = false;
  async function retryUnsent() {
    /* Nachbesserung 2 (Zweitprüfung Runde 2, 17.12.2026): Vor „Ist das dein Schatz? – Ja“ geht kein Zug raus. Nicht im Takt nachfragen,
       sonst öffnet jeder Versuch die Frage erneut – nach dem Ja holt der nächste Versuch den Zug nach. */
    if (retrying || !on() || (P().online && !P().online()) || (P().P().partner && P().P().partner.check)) return; retrying = true;
    /* Nachbesserung 5: nur Spiele der bestehenden Verbindung – ein liegengebliebener Zug einer anderen geht nicht raus, auch kein Schlusszug */
    try { for (const g of Object.values(store())) { if (g.unsent && g.mode === 'relay' && !g.ab) { if (!ours(g)) { endHere(g); L.save(); continue; } g.n--; g.unsent = false; await commit(g, { retry: 1 }); } } } finally { retrying = false; }
  }
  /* 3.71.3: Bei wackeligem Mobilnetz meldet das Handy weiter „online“ – es kommt kein online-Ereignis, und der Zug blieb liegen, bis man das
     Spiel schloss und neu öffnete (für beide sah das aus wie „hängt“). Jetzt versucht die App es von selbst erneut: nach 3 s, dann langsamer, höchstens alle 30 s. */
  let unsentT = 0, unsentWait = 3000;
  const anyUnsent = () => Object.values(store()).some((g) => g.unsent && g.mode === 'relay' && !g.ab);
  function unsentLater() {
    if (unsentT) return;
    unsentT = setTimeout(async () => { unsentT = 0; try { await retryUnsent(); } catch (e) {} if (anyUnsent()) { unsentWait = Math.min(30000, Math.round(unsentWait * 1.6)); unsentLater(); } else unsentWait = 3000; }, unsentWait);
  }
  setTimeout(() => { if (anyUnsent()) unsentLater(); }, 4000);
  window.addEventListener('online', () => setTimeout(retryUnsent, 800));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(retryUnsent, 800); });
  /* Nachbesserung 4 (eigene Gegenprobe, 18.12.2026): Ein Spiel über zwei Handys gehört zu der Verbindung, in der es begann. Bisher legte die
     App beim Öffnen des Spielraums jedes laufende Spiel dort ab (onReady unten), auch eines aus einer früheren Verbindung – die App eines
     neuen Gegenübers stellte es als „Spielstand wiederhergestellt“ her, samt Einsatz, schon vor „Ist das dein Schatz?“. Ein liegengebliebener
     Zug (unsent) ging nach dem Ja von selbst an die neue Verbindung. Jetzt enden laufende Spiele über zwei Handys auf diesem Handy, sobald
     die Verbindung endet oder eine neue beginnt (Aufruf aus partner.js forgetPairBound) – ohne etwas zu senden; der Verlauf bleibt. */
  const endHere = (g) => { if (live2(g)) { g.ab = true; g.finished = true; g.turn = 'done'; g.winner = null; g.updated = Date.now(); } g.unsent = false; delete g.kfPending; };
  function pairEnded() {
    const ended = Object.values(store()).filter((g) => g && g.mode === 'relay' && (live2(g) || g.unsent));
    if (!ended.length) return 0;
    ended.forEach(endHere); L.save(); if (curId) render(); refreshOutside();
    return ended.length;
  }
  /* Nachbesserung 5 (Zweitprüfung Runde 5, 18.12.2026): Jedes Spiel über zwei Handys trägt die Kennung seiner Verbindung (g.pair), gesetzt
     beim Anlegen, Empfangen und Wiederherstellen. Gesendet wird – Zug, Nachsenden, Spielraum, Beenden, Live – nur, wenn sie zur bestehenden
     Verbindung passt (ours). Vorher endeten beim Start nur Spiele, die mehr als 10 Minuten vor der Verbindung begannen: Ein Spiel aus diesen
     10 Minuten und ein beendetes Spiel mit wartendem Schlusszug gingen samt Einsatz an die neue Verbindung.
     Nachbesserung 6 (Zweitprüfung Runde 6): Ältere Versionen kannten keine Kennung, und Uhrzeiten sind kein Nachweis – ging die Geräteuhr
     beim alten Spiel vor und wurde später korrigiert, sah ein Spiel der früheren Verbindung jünger aus als die bestehende. Darum endet jedes
     Spiel ohne Kennung mit offenem Stand oder wartendem Zug hier, ohne dass etwas gesendet wird – einmalig nach dem Update; der Verlauf bleibt,
     „Neu starten“ legt ein Spiel mit Kennung an. */
  function curPair() { const p = P() && P().P().partner; return (p && p.pair) || ''; }
  function adopt(g) {
    if (!g || g.mode !== 'relay' || g.pair || !(live2(g) || g.unsent || g.kfPending)) return false;
    const p = P() && P().P().partner; if (!p || !p.pair) return false;
    endHere(g);
    return true;
  }
  function ours(g) { if (adopt(g)) L.save(); const c = curPair(); return !!c && !!g && g.pair === c; }
  (function adoptAll() {
    const c = curPair(); if (!c) return;
    let ch = 0;
    Object.values(store()).forEach((g) => {
      if (!g || g.mode !== 'relay') return;
      if (adopt(g)) ch++;
      else if (g.pair && g.pair !== c && (live2(g) || g.unsent || g.kfPending)) { endHere(g); ch++; }
    });
    if (ch) L.save();
  })();

  /* ---------- Zug abschließen ---------- */
  async function commit(g, opts) {
    if (g.mode === 'relay' && !ours(g)) { endHere(g); L.save(); render(); refreshOutside(); return; } /* Nachbesserung 5: nichts senden */
    g.n++; g.updated = Date.now(); L.save(); livePending = null; /* echter Zug ersetzt wartende Live-Stände */
    if (g.mode === 'relay') {
      /* 3.48.3: eigenes Spiel geht als 'new', bis eine Sendung angekommen ist – sonst legt die App des Schatzes es nie an */
      const spaet = opts && opts.retry && g.mine && !g.annc; /* 3.81.1: Ankündigung kam erst jetzt durch */
      try { await sendGame(g, { t: 'spiel', k: g.kind, id: g.id, n: g.n, st: g.st, turn: g.turn, prize: g.prize, winner: g.winner || null, op: g.n === 1 || (g.mine && !g.annc) ? 'new' : 'move' }); g.annc = 1; g.unsent = false; L.save();
        if (spaet && curId === g.id && live2(g)) sendQuiet(g, 'watch'); /* 3.81.1: das erste „schaue zu“ kannte der Schatz noch keinem Spiel zuzuordnen */ }
      catch (e) { if (!(opts && opts.retry)) L.toast('📡 Kein Netz – dein Zug wird gesendet, sobald es wieder geht'); g.unsent = true; L.save(); unsentLater(); }
    }
    if (g.turn === 'done') finish(g);
    render(); refreshOutside();
    if (opts && opts.toast && g.mode === 'relay' && g.turn !== 'done') L.toast(opts.toast);
  }
  /* 3.48.3: Neues Spiel über zwei Handys sofort ankündigen (still, ohne Anstupsen) – der Schatz sieht es gleich und startet kein zweites */
  const annP = {};
  async function announce(g) {
    if (g.mode !== 'relay' || !on() || g.n || !ours(g)) return;
    g.n = 1; g.updated = Date.now(); annP[g.id] = 1; L.save();
    try { await sendGame(g, { t: 'spiel', k: g.kind, id: g.id, n: g.n, st: clone(g.st), turn: g.turn, prize: g.prize, winner: null, op: 'new', live: true }); g.annc = 1; }
    catch (e) { g.unsent = true; unsentLater(); }
    delete annP[g.id]; L.save();
    if (g.annc && curId === g.id && live2(g)) sendQuiet(g, 'watch'); // erst jetzt kennt der Schatz das Spiel
  }
  function refreshOutside() { if (G()) G().renderHub(); if (P()) P().renderAll(); }

  /* ---------- Ende: Sieger, Einsatz, Anstoß ohne Handy ---------- */
  /* 3.78.0: schöner Moment (Mo 23.12.2026) – js/weitersagen.js bittet danach hier und da um eine Bewertung, nur in der Play-App */
  const schoen = () => { try { if (window.LZWS && window.LZWS.moment) window.LZWS.moment(); } catch (e) { /* die Bitte darf nie etwas anderes aufhalten */ } };
  function finish(g) {
    if (g.kind === 'wer') { if (!g.finished) { g.finished = true; C('g2_done:wer'); L.save(); schoen(); } return; } // kein Sieger: Das Ergebnis steht schon auf dem Bildschirm
    if ((g.kind === 'quiz' || g.kind === 'kenn') && !qzEnd[g.id]) return; // erst nach der letzten Auflösung
    C('g2_done:' + g.kind); if (g.finished) return; g.finished = true; L.save();
    if (!(g.mode === 'relay' && g.winner && g.winner !== 'draw' && g.winner !== g.me)) schoen(); /* nicht nach einer Niederlage über zwei Handys */
    setTimeout(() => {
      if (!$('g2Screen')) return;
      const w = g.winner; const draw = !w || w === 'draw';
      const wn = draw ? '' : nameOf(g, w); const iWon = !draw && g.mode === 'relay' && w === g.me; const iLost = !draw && g.mode === 'relay' && w !== g.me;
      const trip = !!(window.LZRE && window.LZRE.isAusflug(g.prize)); /* 3.55.0: Einsatz „bestimmt den nächsten Ausflug“ – wer gewinnt, sucht aus */
      const box = document.createElement('div'); box.className = 'g2-end';
      box.innerHTML = '<div class="g2-end-card"><div class="g2-big">' + (draw ? '🤝' : '🏆') + '</div><h2>' + (draw ? 'Unentschieden!' : (g.mode === 'relay' ? (iWon ? 'Du gewinnst!' : esc(you()) + ' gewinnt!') : esc(wn) + ' gewinnt!')) + '</h2>' +
        (trip && !draw ? '<p class="g2-prize">🧭 <b>' + esc(g.prize) + '</b></p>' + (iWon || g.mode === 'pass' ? '<button type="button" class="pill-btn primary" data-trip>🧭 Ausflug aussuchen</button>' : '<p class="about">' + esc(you()) + ' sucht jetzt den Ausflug aus.</p>') : g.prize && !draw ? '<p class="g2-prize">🎁 Einsatz: <b>' + esc(g.prize) + '</b></p>' + (iLost || g.mode === 'pass' ? '<button type="button" class="pill-btn primary" data-coupon>🎟️ Als Gutschein ' + (g.mode === 'pass' ? 'festhalten' : 'an ' + esc(you()) + ' schicken') + '</button>' : (iWon ? '<p class="about">Den schuldet dir ' + esc(you()) + ' jetzt. 😉</p>' : '')) : '') +
        (Math.random() < 0.4 ? '<p class="g2-nudge">📵 ' + esc(NUDGES[rnd(NUDGES.length)]) + '</p>' : '') +
        (g.kind === 'quiz' && window.LZWI ? window.LZWI.hint() : '') +
        '<div class="row" style="margin-top:12px"><button class="pill-btn ghost" data-close>Fertig</button><button class="pill-btn" data-again>Revanche</button></div></div>';
      $('g2Screen').appendChild(box); if (!draw) L.spawnHearts(14);
      const tp = box.querySelector('[data-trip]'); if (tp) tp.onclick = () => window.LZRE.pick({ winner: g.mode === 'pass' ? wn : 'Du', game: KINDS[g.kind].title, send: true }, (t) => { tp.disabled = true; tp.textContent = '✓ ' + t; });
      const cp = box.querySelector('[data-coupon]'); if (cp) cp.onclick = async () => {
        const c = { icon: '🏆', title: g.prize, desc: 'Gewonnen bei ' + KINDS[g.kind].title };
        if (g.mode === 'relay') { await P().sendCoupon(c); }
        else { /* an einem Handy: Wer gewonnen hat, bekommt den Gutschein. War das der Schatz, geht er rüber; sonst liegt er hier. */
          const winnerIsPartner = w === 'b'; // an einem Handy ist „a“ immer die Person, der das Handy gehört
          if (winnerIsPartner && on()) await P().sendCoupon(c);
          else if (winnerIsPartner) L.toast('🎁 ' + you() + ' hat ' + g.prize + ' gut 😉');
          else { S().coupons.push(Object.assign({ id: uid('c'), used: null, from: you() }, c)); L.save(); L.toast('🎟️ Gutschein liegt unter Wir → Gutscheine'); }
        }
        cp.disabled = true; cp.textContent = '✓ Erledigt';
      };
      box.querySelector('[data-close]').onclick = close;
      box.querySelector('[data-again]').onclick = () => { close(); newGame(g.kind, true); };
    }, 700);
  }

  /* ======================= Raupe rät ======================= */
  const WORDS = ['SCHMETTERLING', 'SONNENBLUME', 'KUSCHELDECKE', 'PICKNICK', 'LIEBESBRIEF', 'REGENBOGEN', 'ERDBEERE', 'KERZENSCHEIN', 'STERNSCHNUPPE', 'HÄNGEMATTE', 'GÄNSEBLÜMCHEN', 'SANDBURG', 'TANZSCHUHE', 'POPCORN', 'WALDSPAZIERGANG', 'MONDSCHEIN', 'HEISSLUFTBALLON', 'SCHOKOLADE', 'LAGERFEUER', 'KÜCHENTANZ', 'SEIFENBLASE', 'NACHTISCH', 'KOFFER', 'FERNWEH', 'BLUMENWIESE', 'MARMELADE', 'KISSENSCHLACHT', 'FAHRRADTOUR', 'SCHNEEMANN', 'HONIGBIENE'];
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ'.split('');
  const RAUPE_MAX = 8;
  const INIT = {
    koenig: (g) => { g.st = kfStart(); g.turn = rnd(2) ? 'a' : 'b'; },
    raupe: (g) => { g.st = { word: '', guessed: [], wrong: 0, phase: 'set' }; g.turn = 'a'; },
    wiese: (g) => { g.st = { fleet: { a: null, b: null }, shots: { a: [], b: [] }, phase: 'place' }; g.turn = 'a'; },
    wuerfel: (g) => { g.st = { card: { a: {}, b: {} }, dice: [1, 1, 1, 1, 1], held: [false, false, false, false, false], rolls: 0 }; g.turn = 'a'; },
    beete: (g) => { g.st = { h: Array(20).fill(0), v: Array(20).fill(0), box: Array(16).fill(0) }; g.turn = 'a'; },
    wanderzug: (g) => { g.st = bgStart(); g.turn = Math.random() < 0.5 ? 'a' : 'b'; },
    quiz: (g) => { g.st = { qs: shuffle(Array.from({ length: QZ().length }, (_, k) => k)).slice(0, QZ_N), i: 0, pts: { a: 0, b: 0 }, last: null }; g.turn = 'a'; },
    wer: (g) => { g.st = { qs: kePick('wer'), a: [], b: [], rev: false }; g.turn = 'a'; },
    kenn: (g) => { g.st = { qs: kePick('kenn'), own: { a: [], b: [] }, gs: { a: [], b: [] }, rev: false }; g.turn = 'a'; }
  };
  const KEYROWS = ['QWERTZUIOPÜ', 'ASDFGHJKLÖÄ', 'YXCVBNM'];
  function raupeSvg(wrong, done, won) {
    const segs = RAUPE_MAX, w = 330, cy = 62; let s = '<svg class="rp-svg" viewBox="0 0 ' + w + ' 120" role="img" aria-label="Raupe">';
    s += '<path d="M6 104 Q 80 92 165 100 T 324 98" stroke="#5b8f3c" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M40 100 q 8 -16 18 -2 M250 98 q 9 -15 18 -1" stroke="#76b04e" stroke-width="4" fill="none"/>';
    if (done && won) { s += '<g transform="translate(165 58)">' + '<use href="#g2bf" x="-48" y="-40" width="96" height="80" style="--w:url(#g2wA)" class="rp-fly"/></g></svg>'; return s; }
    for (let i = 0; i < segs; i++) {
      const x = 30 + i * 30, y = cy + Math.sin(i * 0.9) * 6, asleep = i < wrong;
      s += '<g class="rp-seg' + (asleep ? ' zz' : '') + '"><line x1="' + (x - 6) + '" y1="' + (y + 16) + '" x2="' + (x - 8) + '" y2="' + (y + 26) + '" stroke="#2f5d22" stroke-width="3" stroke-linecap="round"/><line x1="' + (x + 6) + '" y1="' + (y + 16) + '" x2="' + (x + 8) + '" y2="' + (y + 26) + '" stroke="#2f5d22" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="' + x + '" cy="' + y + '" r="19" fill="' + (asleep ? '#7d86a8' : '#7ccf55') + '"/><circle cx="' + (x - 5) + '" cy="' + (y - 6) + '" r="9" fill="#fff" opacity=".22"/><circle cx="' + x + '" cy="' + (y + 4) + '" r="4" fill="' + (asleep ? '#5a6385' : '#4e9a35') + '"/></g>';
      if (asleep && i === wrong - 1) s += '<text x="' + (x + 2) + '" y="' + (y - 26) + '" class="rp-z">z</text>';
    }
    const hx = 30 + segs * 30, hy = cy - 4, sleepy = wrong >= segs - 2, lid = Math.min(1, wrong / segs);
    s += '<g class="rp-head"><path d="M' + (hx - 6) + ' ' + (hy - 20) + ' q -6 -18 -16 -20 M' + (hx + 8) + ' ' + (hy - 20) + ' q 8 -18 18 -18" stroke="#2f5d22" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="' + (hx - 22) + '" cy="' + (hy - 40) + '" r="4" fill="#f2c14e"/><circle cx="' + (hx + 26) + '" cy="' + (hy - 38) + '" r="4" fill="#f2c14e"/>' +
      '<circle cx="' + hx + '" cy="' + hy + '" r="25" fill="#8ee05f"/><circle cx="' + (hx - 7) + '" cy="' + (hy - 9) + '" r="11" fill="#fff" opacity=".25"/>';
    [[-9, -4], [9, -4]].forEach(([dx, dy]) => { s += '<ellipse cx="' + (hx + dx) + '" cy="' + (hy + dy) + '" rx="5.5" ry="' + Math.max(0.8, 6.5 * (1 - lid)) + '" fill="#1d2a16"/>' + (lid < 0.7 ? '<circle cx="' + (hx + dx + 1.5) + '" cy="' + (hy + dy - 2) + '" r="1.6" fill="#fff"/>' : ''); });
    s += '<path d="M' + (hx - 7) + ' ' + (hy + 11) + ' q 7 ' + (sleepy ? 2 : 6) + ' 14 0" stroke="#1d2a16" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="' + (hx - 15) + '" cy="' + (hy + 6) + '" r="4" fill="#ff8fab" opacity=".55"/><circle cx="' + (hx + 15) + '" cy="' + (hy + 6) + '" r="4" fill="#ff8fab" opacity=".55"/></g>';
    return s + '</svg>';
  }
  function raupeRender(g, el) {
    const st = g.st;
    if (st.phase === 'set') {
      const setter = 'a';
      if (!myTurn(g)) { el.innerHTML = waitHtml(g); return; }
      el.innerHTML = playersHtml(g, null, 'a') + raupeSvg(0, false, false) + '<p class="g2-p">' + (g.mode === 'pass' ? '<b>' + esc(nameOf(g, setter)) + '</b>, denk dir ein Wort aus – ' + esc(nameOf(g, 'b')) + ' schaut weg!' : 'Denk dir ein Wort aus, ' + esc(you()) + ' muss es erraten.') + '</p>' +
        '<div class="field"><input id="rpWord" type="password" maxlength="18" autocomplete="off" autocapitalize="characters" placeholder="Dein Wort (nur Buchstaben)"></div>' +
        '<div class="row wrap"><button class="pill-btn ghost" data-rand>🎲 Wort aus der App</button><button class="pill-btn primary" data-ok>' + (g.mode === 'pass' ? 'Handy weitergeben' : 'Wort schicken') + '</button></div>';
      el.querySelector('[data-rand]').onclick = () => { el.querySelector('#rpWord').value = WORDS[rnd(WORDS.length)]; };
      el.querySelector('[data-ok]').onclick = () => {
        const w = el.querySelector('#rpWord').value.toUpperCase().replace(/ß/g, 'SS').replace(/[^A-ZÄÖÜ]/g, '');
        if (w.length < 3) { L.toast('Mindestens 3 Buchstaben'); return; }
        st.word = w; st.phase = 'guess'; g.turn = 'b'; commit(g, { toast: '🐛 Wort ist bei ' + you() });
        if (g.mode === 'pass') handover(g, 'b');
      };
      return;
    }
    const word = st.word, done = g.turn === 'done';
    const shown = word.split('').map((c) => (st.guessed.includes(c) || done) ? c : '');
    el.innerHTML = playersHtml(g, null, done ? null : 'b') + raupeSvg(st.wrong, done, g.winner === 'b') +
      '<div class="rp-word">' + shown.map((c, i) => '<span class="' + (c ? 'got' : '') + (done && !st.guessed.includes(word[i]) ? ' miss' : '') + '">' + c + '</span>').join('') + '</div>' +
      '<p class="g2-p" style="text-align:center">' + (done ? (g.winner === 'b' ? 'Geschlüpft! Das Wort war <b>' + esc(word) + '</b>.' : 'Eingeschlafen … das Wort war <b>' + esc(word) + '</b>.') : (myTurn(g) ? 'Noch <b>' + (RAUPE_MAX - st.wrong) + '</b> Fehler, bevor die Raupe einschläft.' : '')) + '</p>' +
      (done ? '' : myTurn(g) ? '<div class="rp-keys">' + KEYROWS.map((r) => '<div>' + r.split('').map((c) => '<button type="button" data-k="' + c + '"' + (st.guessed.includes(c) ? ' disabled class="' + (word.includes(c) ? 'hit' : 'miss') + '"' : '') + '>' + c + '</button>').join('') + '</div>').join('') + '</div>' : waitHtml(g));
    el.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => {
      const c = b.dataset.k; if (st.guessed.includes(c)) return; st.guessed.push(c);
      if (!word.includes(c)) { st.wrong++; L.haptic(25); } else L.haptic(8);
      const solved = word.split('').every((x) => st.guessed.includes(x));
      if (solved || st.wrong >= RAUPE_MAX) { g.turn = 'done'; g.winner = solved ? 'b' : 'a'; commit(g); }
      else { g.updated = Date.now(); L.save(); render(); }
    });
  }

  /* ======================= Wiese durchsuchen ======================= */
  const N8 = 8, FLEET = [4, 3, 3, 2, 2, 2];
  function placeFleet() {
    for (let tries = 0; tries < 500; tries++) {
      const taken = new Set(), ships = []; let ok = true;
      for (const len of FLEET) {
        let placed = false;
        for (let k = 0; k < 200 && !placed; k++) {
          const hor = Math.random() < 0.5, r = rnd(hor ? N8 : N8 - len + 1), c = rnd(hor ? N8 - len + 1 : N8);
          const cells = Array.from({ length: len }, (_, i) => (hor ? r * N8 + c + i : (r + i) * N8 + c));
          /* nicht berühren lassen, auch nicht diagonal */
          const near = cells.some((x) => { const xr = Math.floor(x / N8), xc = x % N8; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = xr + dr, cc = xc + dc; if (rr >= 0 && rr < N8 && cc >= 0 && cc < N8 && taken.has(rr * N8 + cc)) return true; } return false; });
          if (!near) { cells.forEach((x) => taken.add(x)); ships.push(cells); placed = true; }
        }
        if (!placed) { ok = false; break; }
      }
      if (ok) return ships;
    }
    return null;
  }
  function wieseRender(g, el) {
    const st = g.st;
    if (st.phase === 'place') {
      const who = !st.fleet.a ? 'a' : 'b';
      if (!myTurn(g) || (g.mode === 'relay' && who !== g.me)) { el.innerHTML = waitHtml(g); return; }
      if (!g.draft) g.draft = placeFleet();
      el.innerHTML = playersHtml(g, null, who) + '<p class="g2-p">' + (g.mode === 'pass' ? '<b>' + esc(nameOf(g, who)) + '</b>, versteck deine Schmetterlinge – die andere Person schaut weg!' : 'Versteck deine Schmetterlinge auf der Wiese.') + '</p>' + gridHtml(g.draft, [], true, false, false, who) +
        '<div class="row wrap"><button class="pill-btn ghost" data-mix>🔀 Neu verteilen</button><button class="pill-btn primary" data-ok>Versteckt ✓</button></div>';
      el.querySelector('[data-mix]').onclick = () => { g.draft = placeFleet(); render(); };
      el.querySelector('[data-ok]').onclick = () => {
        st.fleet[who] = g.draft; g.draft = null;
        if (st.fleet.a && st.fleet.b) { st.phase = 'play'; g.turn = 'a'; } else g.turn = other(who);
        commit(g, { toast: '🌼 ' + you() + ' ist dran' }); if (g.mode === 'pass') handover(g, g.turn);
      };
      return;
    }
    const shooter = g.mode === 'pass' ? g.turn === 'done' ? 'a' : g.turn : g.me; const target = other(shooter);
    const myShots = st.shots[shooter], theirShots = st.shots[target];
    const found = (fleet, shots) => fleet.filter((sh) => sh.every((c) => shots.includes(c))).length;
    el.innerHTML = playersHtml(g, (p) => found(st.fleet[other(p)], st.shots[p]) + '/' + FLEET.length, g.turn === 'done' ? null : g.turn) +
      '<div class="ws-head"><span>' + (g.mode === 'pass' ? esc(nameOf(g, shooter)) + ' sucht auf der Wiese von ' + esc(nameOf(g, target)) : 'Wiese von ' + esc(you())) + '</span></div>' +
      gridHtml(st.fleet[target], myShots, g.turn === 'done', myTurn(g), false, target) +
      (g.mode === 'relay' || g.turn === 'done' ? '<div class="ws-head small"><span>Deine Wiese</span></div>' + gridHtml(st.fleet[shooter], theirShots, true, false, true, shooter) : '') +
      (!myTurn(g) && g.turn !== 'done' ? waitHtml(g) : '');
    const tCells = st.fleet[target].flat();
    el.querySelectorAll('.ws-grid.live button').forEach((b) => b.onclick = () => {
      const i = Number(b.dataset.i); if (myShots.includes(i)) return; myShots.push(i);
      const hit = tCells.includes(i); L.haptic(hit ? 25 : 6);
      if (tCells.every((c) => myShots.includes(c))) { g.turn = 'done'; g.winner = shooter; }
      else if (!hit) g.turn = target;
      g.lastShot = i;
      commit(g, { toast: hit ? '🦋 Aufgeflattert! Du darfst nochmal' : '🌿 Nur Gras – ' + you() + ' ist dran' });
      if (g.mode === 'pass' && !hit && g.turn !== 'done') handover(g, g.turn);
    });
  }
  /* fleet: Liste von Schwärmen (Zellenlisten); owner bestimmt die Farbe der Schmetterlinge */
  function gridHtml(fleet, shots, reveal, live, small, owner) {
    const cells = fleet.flat(); const sunk = new Set(); fleet.forEach((sh) => { if (sh.every((c) => shots.includes(c))) sh.forEach((c) => sunk.add(c)); });
    let h = '<div class="ws-grid' + (live ? ' live' : '') + (small ? ' small' : '') + '">';
    for (let i = 0; i < N8 * N8; i++) {
      const s = cells.includes(i), sh = shots.includes(i);
      const cls = sh ? (s ? 'hit' + (sunk.has(i) ? ' sunk' : '') : 'miss') : (reveal && s ? 'own' : '');
      const inner = sh ? (s ? bfly(owner, small ? 22 : 30, 'ws-bf') : '<span class="ws-tuft"></span>') : (reveal && s ? bfly(owner, small ? 20 : 26, 'ws-bf ghost') : '');
      h += '<button type="button" data-i="' + i + '" class="' + cls + '"' + (live && !sh ? ' aria-label="Feld ' + (i + 1) + '"' : ' tabindex="-1"') + '>' + inner + '</button>';
    }
    return h + '</div>';
  }

  /* ======================= Würfelwiese ======================= */
  const CATS = [['1', 'Einser 🌼', 'up'], ['2', 'Zweier 🌼', 'up'], ['3', 'Dreier 🌼', 'up'], ['4', 'Vierer 🌼', 'up'], ['5', 'Fünfer 🌼', 'up'], ['6', 'Sechser 🌼', 'up'],
    ['3k', 'Dreierpasch'], ['4k', 'Viererpasch'], ['fh', 'Blumenstrauß (3+2)'], ['ss', 'Kleiner Blütenkranz (4 in Folge)'], ['ls', 'Großer Blütenkranz (5 in Folge)'], ['sw', 'Schwarm (5 Gleiche)'], ['ch', 'Wiesenglück (Summe)']];
  function catScore(cat, d) {
    const cnt = [0, 0, 0, 0, 0, 0, 0]; d.forEach((x) => cnt[x]++); const sum = d.reduce((a, b) => a + b, 0); const mx = Math.max(...cnt);
    const has = (arr) => arr.every((x) => cnt[x] > 0);
    if (/^[1-6]$/.test(cat)) return cnt[+cat] * +cat;
    if (cat === '3k') return mx >= 3 ? sum : 0; if (cat === '4k') return mx >= 4 ? sum : 0;
    if (cat === 'fh') return (cnt.includes(3) && cnt.includes(2)) || mx === 5 ? 25 : 0;
    if (cat === 'ss') return has([1, 2, 3, 4]) || has([2, 3, 4, 5]) || has([3, 4, 5, 6]) ? 30 : 0;
    if (cat === 'ls') return has([1, 2, 3, 4, 5]) || has([2, 3, 4, 5, 6]) ? 40 : 0;
    if (cat === 'sw') return mx === 5 ? 50 : 0; if (cat === 'ch') return sum; return 0;
  }
  function total(card) { const up = CATS.slice(0, 6).reduce((a, c) => a + (card[c[0]] || 0), 0); const bonus = up >= 63 ? 35 : 0; return { up, bonus, all: up + bonus + CATS.slice(6).reduce((a, c) => a + (card[c[0]] || 0), 0) }; }
  const CATN = { '1': 'Einser', '2': 'Zweier', '3': 'Dreier', '4': 'Vierer', '5': 'Fünfer', '6': 'Sechser', '3k': 'Dreierpasch', '4k': 'Viererpasch', fh: 'Full House', ss: 'Kleine Straße', ls: 'Große Straße', sw: 'Schwarm', ch: 'Chance' };
  const CATH = { '1': 'nur Einser zählen', '2': 'nur Zweier zählen', '3': 'nur Dreier zählen', '4': 'nur Vierer zählen', '5': 'nur Fünfer zählen', '6': 'nur Sechser zählen', '3k': '3 gleiche · Summe aller', '4k': '4 gleiche · Summe aller', fh: '3 + 2 gleiche · 25', ss: '4 in Folge · 30', ls: '5 in Folge · 40', sw: '5 gleiche · 50', ch: 'Summe aller' };
  function wuerfelRender(g, el) {
    const st = g.st, cur = g.turn === 'done' ? null : g.turn, live = myTurn(g);
    const ta = total(st.card.a), tb = total(st.card.b);
    const canHold = live && st.rolls > 0 && st.rolls < 3, roll = justRolled();
    const best = live && cur && st.rolls > 0 ? CATS.map(([k]) => k).filter((k) => st.card[cur][k] == null).reduce((bk, k) => (catScore(k, st.dice) > (bk ? catScore(bk, st.dice) : -1) ? k : bk), null) : null;
    el.innerHTML = playersHtml(g, (p) => total(st.card[p]).all, cur) +
      '<div class="wf-tray">' + (st.rolls ? '<div class="wf-dice">' + st.dice.map((v, i) => die3d(v, { btn: true, roll: roll && !st.held[i], cls: st.held[i] ? 'held' : '', attr: ' data-d="' + i + '"' + (canHold ? '' : ' disabled') + ' aria-label="Würfel ' + v + (st.held[i] ? ', gehalten' : '') + '"', label: st.held[i] ? 'behalten' : '' })).join('') + '</div>' : '<div class="wf-empty">' + (live ? 'Bereit? Bis zu dreimal würfeln.' : '') + '</div>') +
      (live ? '<div class="wf-act"><span class="wf-n">' + (st.rolls ? 'Wurf ' + st.rolls + ' von 3' : '') + '</span><button class="pill-btn primary" data-roll' + (st.rolls >= 3 ? ' disabled' : '') + '>🎲 ' + (st.rolls ? 'Nochmal' : 'Würfeln') + '</button></div>' + (canHold ? '<p class="wf-hint">Tippe Würfel an, die du behalten willst – oder wähle unten eine Zeile.</p>' : (st.rolls >= 3 ? '<p class="wf-hint">Jetzt unten eine Zeile wählen.</p>' : '')) : (cur ? waitHtml(g) : '')) + '</div>' +
      '<div class="wf-card"><div class="wf-row wf-th"><span></span><span class="pa">' + esc(nameOf(g, 'a')) + '</span><span class="pb">' + esc(nameOf(g, 'b')) + '</span></div>' +
      CATS.map(([k], i) => {
        const cell = (p) => { const v = st.card[p][k]; if (v != null) return '<span class="v' + (v === 0 ? ' z' : '') + '">' + (v === 0 ? '–' : v) + '</span>'; if (live && p === cur && st.rolls > 0) { const sc = catScore(k, st.dice); return '<span><button type="button" class="opt' + (k === best ? ' best' : '') + (sc ? '' : ' zero') + '" data-c="' + k + '">' + (sc || 'streichen') + '</button></span>'; } return '<span class="e"></span>'; };
        return (i === 6 ? '<div class="wf-row wf-sum"><span>Bonus <small>ab 63 oben: ' + ta.up + ' / ' + tb.up + '</small></span><span>' + ta.bonus + '</span><span>' + tb.bonus + '</span></div>' : '') + '<div class="wf-row"><span class="wf-cat"><b>' + CATN[k] + '</b><small>' + CATH[k] + '</small></span>' + cell('a') + cell('b') + '</div>';
      }).join('') + '<div class="wf-row wf-sum big"><span>Gesamt</span><span>' + ta.all + '</span><span>' + tb.all + '</span></div></div>';
    spinDice(el);
    const rb = el.querySelector('[data-roll]'); if (rb) rb.onclick = () => {
      st.dice = st.dice.map((v, i) => (st.held[i] && st.rolls > 0 ? v : 1 + rnd(6))); st.rolls++; L.haptic(12); rolledAt = Date.now();
      g.updated = Date.now(); L.save(); render(); liveSend(g, 'roll');
    };
    el.querySelectorAll('.d3[data-d]:not([disabled])').forEach((b) => b.onclick = () => { const i = Number(b.dataset.d); st.held[i] = !st.held[i]; L.haptic(6); L.save(); render(); liveSend(g, 'hold'); });
    el.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => {
      st.card[cur][b.dataset.c] = catScore(b.dataset.c, st.dice); st.rolls = 0; st.held = [false, false, false, false, false];
      if (b.dataset.c === 'sw' && st.card[cur].sw === 50 && window.LZRE) window.LZRE.los({ who: nameOf(g, cur), why: 'Schwarm in der Würfelwiese' }); /* 3.58.0: Reiselos */
      const full = (p) => CATS.every(([k]) => st.card[p][k] != null);
      if (full('a') && full('b')) { g.turn = 'done'; const A = total(st.card.a).all, B = total(st.card.b).all; g.winner = A === B ? 'draw' : A > B ? 'a' : 'b'; }
      else g.turn = other(cur);
      commit(g, { toast: '🎲 ' + you() + ' ist dran' }); if (g.mode === 'pass' && g.turn !== 'done') handover(g, g.turn, true);
    });
  }

  /* ======================= Blumenbeete ======================= */
  /* 5×5 Punkte → 4×4 Beete. h[r*4+c] (r 0..4, c 0..3), v[r*5+c] (r 0..3, c 0..4); box[r*4+c] = 0 | 1 (a) | 2 (b) */
  function flowerSvg(p, cx, cy, sz) {
    if (p === 1) { /* Tulpe in Rosé */
      return '<g class="bt-fl" transform="translate(' + cx + ' ' + cy + ') scale(' + sz + ')"><path d="M0 22 C1 10 -1 2 0 -4" stroke="#3f8a35" stroke-width="3" fill="none"/><path d="M0 16 C-10 10 -14 4 -16 -2 C-8 0 -3 6 0 12Z" fill="#5fae45"/><path d="M0 14 C9 9 13 4 15 -1 C8 1 3 6 0 10Z" fill="#4e9a35"/>' +
        '<path d="M-11 -6 C-13 -20 -6 -28 0 -24 C6 -28 13 -20 11 -6 C8 2 -8 2 -11 -6Z" fill="url(#g2wA)"/><path d="M-4 -24 C-2 -14 2 -14 4 -24 C2 -20 -2 -20 -4 -24Z" fill="#ffd3e2" opacity=".7"/></g>';
    }
    let petals = ''; for (let k = 0; k < 12; k++) petals += '<ellipse cx="0" cy="-13" rx="4.2" ry="9" transform="rotate(' + (k * 30) + ')" fill="url(#g2wB)"/>';
    return '<g class="bt-fl" transform="translate(' + cx + ' ' + cy + ') scale(' + sz + ')"><path d="M0 26 L0 6" stroke="#3f8a35" stroke-width="3"/><path d="M0 20 C-9 16 -12 12 -13 8 C-6 9 -2 13 0 16Z" fill="#5fae45"/>' + petals + '<circle r="8.5" fill="#6b3a12"/><circle r="8.5" fill="none" stroke="#3d1f08" stroke-dasharray="1.5 2.5" stroke-width="3"/></g>';
  }
  function beeteRender(g, el) {
    const st = g.st, live = myTurn(g), cur = g.turn === 'done' ? null : g.turn, cnt = (p) => st.box.filter((x) => x === p).length;
    const S0 = 72, O = 24, W = O * 2 + S0 * 4; const pend = g.pend || null;
    let svg = '<svg class="bt-svg" viewBox="0 0 ' + W + ' ' + W + '" role="img" aria-label="Spielfeld Blumenbeete">' +
      '<rect x="2" y="2" width="' + (W - 4) + '" height="' + (W - 4) + '" rx="22" fill="#3f8a35"/><rect x="2" y="2" width="' + (W - 4) + '" height="' + (W - 4) + '" rx="22" filter="url(#g2felt)" opacity=".55"/>' +
      '<rect x="' + (O - 8) + '" y="' + (O - 8) + '" width="' + (S0 * 4 + 16) + '" height="' + (S0 * 4 + 16) + '" rx="14" fill="#5a3a1f"/><rect x="' + (O - 8) + '" y="' + (O - 8) + '" width="' + (S0 * 4 + 16) + '" height="' + (S0 * 4 + 16) + '" rx="14" filter="url(#g2soil)"/>';
    st.box.forEach((o, i) => { if (!o) return; const r = Math.floor(i / 4), c = i % 4; svg += '<rect x="' + (O + c * S0 + 5) + '" y="' + (O + r * S0 + 5) + '" width="' + (S0 - 10) + '" height="' + (S0 - 10) + '" rx="10" fill="' + (o === 1 ? 'rgba(232,70,124,.28)' : 'rgba(242,193,78,.28)') + '"/>' + flowerSvg(o, O + c * S0 + S0 / 2, O + r * S0 + S0 / 2 + 2, 1.15); });
    const fence = (x1, y1, x2, y2, key) => { const last = g.lastEdge === key; return '<g class="bt-fence' + (last ? ' last' : '') + '"><line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#3b2210" stroke-width="12" stroke-linecap="round" opacity=".6"/><line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="url(#g2fence)" stroke-width="8.5" stroke-linecap="round"/><line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#f0c48f" stroke-width="1.5" stroke-linecap="round" opacity=".7"/></g>'; };
    const ghost = (x1, y1, x2, y2, key) => { const p = pend === key; return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="bt-gap' + (p ? ' pend p' + (cur === 'a' ? 1 : 2) : '') + '"/>'; };
    let hits = '';
    for (let r = 0; r <= 4; r++) for (let c = 0; c < 4; c++) { const i = r * 4 + c, x1 = O + c * S0, y = O + r * S0, k = 'h' + i; svg += st.h[i] ? fence(x1 + 7, y, x1 + S0 - 7, y, k) : ghost(x1 + 10, y, x1 + S0 - 10, y, k); if (!st.h[i] && live) hits += '<path data-e="' + k + '" class="bt-hit" d="M' + (x1 + 6) + ' ' + y + ' L' + (x1 + S0 / 2) + ' ' + (y - S0 / 2 + 6) + ' L' + (x1 + S0 - 6) + ' ' + y + ' L' + (x1 + S0 / 2) + ' ' + (y + S0 / 2 - 6) + 'Z"/>'; }
    for (let r = 0; r < 4; r++) for (let c = 0; c <= 4; c++) { const i = r * 5 + c, x = O + c * S0, y1 = O + r * S0, k = 'v' + i; svg += st.v[i] ? fence(x, y1 + 7, x, y1 + S0 - 7, k) : ghost(x, y1 + 10, x, y1 + S0 - 10, k); if (!st.v[i] && live) hits += '<path data-e="' + k + '" class="bt-hit" d="M' + x + ' ' + (y1 + 6) + ' L' + (x + S0 / 2 - 6) + ' ' + (y1 + S0 / 2) + ' L' + x + ' ' + (y1 + S0 - 6) + ' L' + (x - S0 / 2 + 6) + ' ' + (y1 + S0 / 2) + 'Z"/>'; }
    for (let r = 0; r <= 4; r++) for (let c = 0; c <= 4; c++) svg += '<circle cx="' + (O + c * S0) + '" cy="' + (O + r * S0 + 1.5) + '" r="8" fill="#000" opacity=".35"/><circle cx="' + (O + c * S0) + '" cy="' + (O + r * S0) + '" r="7.5" fill="url(#g2stone)"/>';
    svg += hits + '</svg>';
    const first = st.h.every((x) => !x) && st.v.every((x) => !x);
    el.innerHTML = playersHtml(g, (p) => '🌸 ' + cnt(p === 'a' ? 1 : 2), cur) +
      '<p class="g2-p bt-say">' + (cur ? (live ? (pend ? 'Nochmal tippen oder „Zaun setzen“ – oder ein anderes Stück wählen.' : (first ? '👉 Tippe <b>zwischen zwei Steine</b>, um ein Zaunstück zu setzen.' : '<b>' + esc(nameOf(g, cur)) + '</b>: ein Zaunstück setzen.')) : '') : '') + '</p>' +
      '<div class="bt-wrap' + (live && first && !pend ? ' intro' : '') + '">' + svg + '</div>' +
      (live && pend ? '<div class="row" style="margin-top:8px"><button class="pill-btn ghost" data-undo>Abbrechen</button><button class="pill-btn primary" data-set>Zaun setzen ✓</button></div>' : '') +
      (!live && cur ? waitHtml(g) : '');
    const pl = cur === 'a' ? 1 : 2;
    const boxDone = (b) => { const r = Math.floor(b / 4), c = b % 4; return st.h[r * 4 + c] && st.h[(r + 1) * 4 + c] && st.v[r * 5 + c] && st.v[r * 5 + c + 1]; };
    const play = (key) => {
      const type = key[0], i = Number(key.slice(1));
      if (type === 'h') st.h[i] = pl; else st.v[i] = pl; L.haptic(8); g.pend = null; g.lastEdge = key;
      let closed = 0; for (let b = 0; b < 16; b++) if (!st.box[b] && boxDone(b)) { st.box[b] = pl; closed++; }
      if (st.box.every((x) => x)) { g.turn = 'done'; const A = cnt(1), B = cnt(2); g.winner = A === B ? 'draw' : A > B ? 'a' : 'b'; }
      else if (!closed) g.turn = other(cur);
      if (closed) L.haptic(25);
      commit(g, { toast: closed ? '🌸 Beet geschlossen – du bist nochmal dran' : '🌸 ' + you() + ' ist dran' });
    };
    el.querySelectorAll('[data-e]').forEach((r) => r.addEventListener('click', () => { const k = r.dataset.e; if (g.pend === k) return play(k); g.pend = k; L.haptic(4); render(); }));
    const sb = el.querySelector('[data-set]'); if (sb) sb.onclick = () => play(g.pend);
    const ub = el.querySelector('[data-undo]'); if (ub) ub.onclick = () => { g.pend = null; render(); };
  }

  /* ======================= Wanderzug (Backgammon) ======================= */
  /* pts[1..24]: >0 Steine von a (Raupen, ziehen 24 → 1, Heimat 1–6), <0 Steine von b (Schmetterlinge, ziehen 1 → 24, Heimat 19–24) */
  function bgStart() { const p = Array(25).fill(0); p[24] = 2; p[13] = 5; p[8] = 3; p[6] = 5; p[1] = -2; p[12] = -5; p[17] = -3; p[19] = -5; return { pts: p, bar: { a: 0, b: 0 }, off: { a: 0, b: 0 }, dice: [], left: [] }; }
  const sgn = (pl) => (pl === 'a' ? 1 : -1);
  const ownAt = (st, pl, i) => st.pts[i] * sgn(pl) > 0;
  const oppAt = (st, pl, i) => -st.pts[i] * sgn(pl);
  function allHome(st, pl) {
    if (st.bar[pl]) return false;
    for (let i = 1; i <= 24; i++) if (ownAt(st, pl, i) && (pl === 'a' ? i > 6 : i < 19)) return false;
    return true;
  }
  function movesFor(st, pl, d) {
    const out = [];
    if (st.bar[pl]) { const t = pl === 'a' ? 25 - d : d; if (oppAt(st, pl, t) < 2) out.push({ from: 'bar', to: t, d }); return out; }
    const home = allHome(st, pl);
    for (let i = 1; i <= 24; i++) {
      if (!ownAt(st, pl, i)) continue;
      const t = pl === 'a' ? i - d : i + d;
      if (t >= 1 && t <= 24) { if (oppAt(st, pl, t) < 2) out.push({ from: i, to: t, d }); continue; }
      if (!home) continue;
      if (t === 0 || t === 25) { out.push({ from: i, to: 'off', d }); continue; }
      /* höherer Würfel: nur wenn auf weiter entfernten Heimatfeldern nichts mehr steht */
      let further = false; if (pl === 'a') { for (let k = i + 1; k <= 6; k++) if (ownAt(st, pl, k)) further = true; } else { for (let k = 19; k < i; k++) if (ownAt(st, pl, k)) further = true; }
      if (!further) out.push({ from: i, to: 'off', d });
    }
    return out;
  }
  function apply(st, pl, m) {
    const s = { pts: st.pts.slice(), bar: Object.assign({}, st.bar), off: Object.assign({}, st.off), dice: st.dice, left: st.left.slice() };
    if (m.from === 'bar') s.bar[pl]--; else s.pts[m.from] -= sgn(pl);
    if (m.to === 'off') s.off[pl]++;
    else { if (oppAt(s, pl, m.to) === 1) { s.pts[m.to] = 0; s.bar[other(pl)]++; } s.pts[m.to] += sgn(pl); }
    s.left.splice(s.left.indexOf(m.d), 1); return s;
  }
  /* Regel: so viele Würfel wie möglich nutzen; geht nur einer von zwei verschiedenen, dann wenn möglich den höheren */
  function legal(st, pl) {
    let best = 0; const firsts = new Map();
    function rec(s, depth, first) {
      let any = false; const tried = new Set();
      for (const d of s.left) {
        if (tried.has(d)) continue; tried.add(d);
        for (const m of movesFor(s, pl, d)) { any = true; rec(apply(s, pl, m), depth + 1, first || m); }
      }
      if (!any && first) { if (depth > best) { best = depth; firsts.clear(); } if (depth === best) firsts.set(first.from + '>' + first.to + ':' + first.d, first); }
    }
    rec(st, 0, null);
    let list = Array.from(firsts.values());
    if (best === 1 && st.left.length === 2 && st.left[0] !== st.left[1]) { const hi = Math.max(...st.left); const hiList = list.filter((m) => m.d === hi); if (hiList.length) list = hiList; }
    return list;
  }
  function wanderRender(g, el) {
    const st = g.st, cur = g.turn === 'done' ? null : g.turn, live = myTurn(g);
    const opts = live && st.left.length ? legal(st, cur) : [];
    const sel = g.sel;
    const targets = sel != null ? opts.filter((m) => String(m.from) === String(sel)) : [];
    const srcSet = new Set(opts.map((m) => String(m.from)));
    const tgtSet = new Set(targets.map((m) => String(m.to)));
    /* Brett 350×330: Rahmen 12, Mitte (Leiste) 22 breit, je Hälfte 6 Spitzen */
    const W = 350, H = 330, F = 12, BAR = 22, half = (W - 2 * F - BAR) / 2, pw = half / 6, r = 11.4, ph = 128;
    const colX = (i) => { const top = i >= 13; let k = top ? i - 13 : 12 - i; return F + k * pw + (k >= 6 ? BAR : 0) + pw / 2; };
    const isTop = (i) => i >= 13;
    let s = '<svg class="wz-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Wanderzug-Brett">' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="16" fill="#6a3d1c"/><rect x="0" y="0" width="' + W + '" height="' + H + '" rx="16" filter="url(#g2wood)"/>' +
      '<rect x="' + (F - 2) + '" y="' + (F - 2) + '" width="' + (W - 2 * F + 4) + '" height="' + (H - 2 * F + 4) + '" rx="6" fill="#2a1608" opacity=".55"/>' +
      '<rect x="' + F + '" y="' + F + '" width="' + (W - 2 * F) + '" height="' + (H - 2 * F) + '" rx="4" fill="#0f3a33"/><rect x="' + F + '" y="' + F + '" width="' + (W - 2 * F) + '" height="' + (H - 2 * F) + '" rx="4" filter="url(#g2felt)"/>' +
      '<rect x="' + (F + half) + '" y="' + (F - 2) + '" width="' + BAR + '" height="' + (H - 2 * F + 4) + '" fill="#6a3d1c"/><rect x="' + (F + half) + '" y="' + (F - 2) + '" width="' + BAR + '" height="' + (H - 2 * F + 4) + '" filter="url(#g2wood)"/>';
    for (let i = 1; i <= 24; i++) {
      const cx = colX(i), top = isTop(i), y0 = top ? F : H - F, y1 = top ? F + ph : H - F - ph;
      const fill = (i % 2) ? 'url(#g2ptR)' : 'url(#g2ptI)';
      s += '<path d="M' + (cx - pw / 2 + 1.5) + ' ' + y0 + ' L' + (cx + pw / 2 - 1.5) + ' ' + y0 + ' L' + cx + ' ' + y1 + 'Z" fill="' + fill + '"' + (tgtSet.has(String(i)) ? ' class="wz-tg"' : '') + '/>';
    }
    const disc = (cx, cy, pl, ring, label) => '<g filter="url(#g2shadow)"><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="url(#g2chk' + (pl === 'a' ? 'A' : 'B') + ')"/><circle cx="' + cx + '" cy="' + cy + '" r="' + (r - 3) + '" fill="none" stroke="' + (pl === 'a' ? '#ffc2d6' : '#fff6d6') + '" stroke-opacity=".55" stroke-width="1"/>' +
      '<use href="#g2sil" x="' + (cx - 6.5) + '" y="' + (cy - 5.5) + '" width="13" height="11" fill="' + (pl === 'a' ? '#5d0726' : '#7a4a05') + '" opacity=".55"/>' + (label ? '<text x="' + cx + '" y="' + (cy + 4) + '" class="wz-cnt">' + label + '</text>' : '') + '</g>' + (ring ? '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 2.5) + '" class="wz-ring' + (ring === 'sel' ? ' sel' : '') + '"/>' : '');
    for (let i = 1; i <= 24; i++) {
      const v = st.pts[i], n = Math.abs(v), pl = v > 0 ? 'a' : 'b', cx = colX(i), top = isTop(i);
      const shown = Math.min(n, 5);
      for (let k = 0; k < shown; k++) {
        const cy = top ? F + r + 1 + k * (2 * r - 1) : H - F - r - 1 - k * (2 * r - 1);
        const last = k === shown - 1;
        s += disc(cx, cy, pl, last ? (String(sel) === String(i) ? 'sel' : srcSet.has(String(i)) ? 'src' : '') : '', last && n > 5 ? n : '');
      }
      if (tgtSet.has(String(i))) { const k = (v * (cur === 'a' ? 1 : -1) > 0) ? Math.min(n, 4) : (n === 1 ? 0 : 0); const cy = top ? F + r + 1 + k * (2 * r - 1) : H - F - r - 1 - k * (2 * r - 1); s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" class="wz-ghost"/>'; }
    }
    /* Leiste: geschlagene Steine */
    const bx = F + half + BAR / 2;
    ['b', 'a'].forEach((pl) => { const n = st.bar[pl]; if (!n) return; const cy = pl === 'b' ? H / 2 - 30 : H / 2 + 30; s += disc(bx, cy, pl, srcSet.has('bar') && cur === pl ? (sel === 'bar' ? 'sel' : 'src') : '', n > 1 ? n : ''); });
    /* Trefferflächen */
    for (let i = 1; i <= 24; i++) { const cx = colX(i), top = isTop(i); s += '<rect data-pt="' + i + '" class="wz-hit" x="' + (cx - pw / 2) + '" y="' + (top ? F : H / 2) + '" width="' + pw + '" height="' + (H / 2 - F) + '"/>'; }
    if (st.bar.a || st.bar.b) s += '<rect data-bar="1" class="wz-hit" x="' + (F + half) + '" y="' + F + '" width="' + BAR + '" height="' + (H - 2 * F) + '"/>';
    s += '</svg>';
    const pv = (p) => esc(nameOf(g, p));
    const roll = justRolled();
    const dice = st.dice.length ? '<div class="wz-dice">' + st.dice.map((d, k) => { const usedN = st.dice.slice(0, k + 1).filter((x) => x === d).length; const leftN = st.left.filter((x) => x === d).length; const used = usedN <= (st.dice.filter((x) => x === d).length - leftN); return die3d(d, { roll, cls: used ? 'used' : '' }); }).join('') + '</div>' : '';
    const offT = live && st.left.length && targets.some((m) => m.to === 'off');
    el.innerHTML = playersHtml(g, (p) => '🏡 ' + st.off[p] + '/15', cur) +
      '<div class="wz-wrap">' + s + '<div class="wz-mid">' + dice + (live && !st.left.length ? '<button class="pill-btn primary wz-roll" data-roll>🎲 Würfeln</button>' : '') + '</div></div>' +
      '<div class="wz-ctl">' + (offT ? '<button class="pill-btn primary" data-off>🦋 Heimfliegen</button>' : '') + '</div>' +
      (live && st.left.length && !opts.length ? '<p class="g2-p" style="text-align:center">Kein Zug möglich.</p><div class="row"><button class="pill-btn" data-pass>Weiter</button></div>' : '') +
      (live && st.left.length && opts.length ? '<p class="wz-help">' + (sel == null ? 'Tippe einen leuchtenden Stein an.' : 'Jetzt ein markiertes Ziel antippen.') + '</p>' : '') +
      (!live && cur ? waitHtml(g) : '');
    spinDice(el);
    const endTurn = () => { st.dice = []; st.left = []; g.sel = null; g.turn = other(cur); commit(g, { toast: '🦋 ' + you() + ' ist dran' }); if (g.mode === 'pass') handover(g, g.turn, true); };
    const doMove = (m) => {
      const hit = m.to !== 'off' && oppAt(st, cur, m.to) === 1;
      const ns = apply(st, cur, m); Object.assign(st, ns); g.sel = null; L.haptic(hit ? 30 : 8);
      if (st.off[cur] >= 15) { g.turn = 'done'; g.winner = cur; st.left = []; if (st.off[other(cur)] === 0 && window.LZRE) window.LZRE.los({ who: nameOf(g, cur), why: 'Hoher Sieg im Wanderzug' }); /* 3.58.0: Reiselos */ commit(g); return; }
      if (!st.left.length || !legal(st, cur).length) { if (!st.left.length) return endTurn(); }
      g.updated = Date.now(); L.save(); render(); liveSend(g, hit ? 'hit' : 'move'); if (hit) L.toast('💥 Geschlagen – zurück in die Mitte!');
    };
    const rb = el.querySelector('[data-roll]'); if (rb) rb.onclick = () => { const a = 1 + rnd(6), b = 1 + rnd(6); st.dice = a === b ? [a, a, a, a] : [a, b]; st.left = st.dice.slice(); L.haptic(12); rolledAt = Date.now(); g.updated = Date.now(); L.save(); render(); liveSend(g, 'roll'); };
    const ps = el.querySelector('[data-pass]'); if (ps) ps.onclick = endTurn;
    const of = el.querySelector('[data-off]'); if (of) of.onclick = () => { const m = targets.filter((x) => x.to === 'off').sort((a, b) => a.d - b.d)[0]; if (m) doMove(m); };
    el.querySelectorAll('[data-pt]').forEach((b) => b.addEventListener('click', () => {
      const i = b.dataset.pt;
      if (tgtSet.has(i)) { const m = targets.filter((x) => String(x.to) === i).sort((a, b2) => a.d - b2.d)[0]; return doMove(m); }
      if (srcSet.has(i)) { g.sel = i; L.haptic(4); render(); }
    }));
    el.querySelectorAll('[data-bar]').forEach((b) => b.addEventListener('click', () => { if (srcSet.has('bar')) { g.sel = 'bar'; render(); } }));
  }

  /* ======================= Wahr oder Falter? (3.41.0) =======================
     Fragen in wissen.js (LZWI.QUIZ, nur hinten ergänzen). Über zwei Handys wandern nur die Nummern der Fragen. */
  const QZ = () => (window.LZWI && window.LZWI.QUIZ) || [];
  const QZ_N = 10, qzSeen = {}, qzEnd = {};
  function quizRender(g, el) {
    const st = g.st, Q = QZ(), score = (p) => st.pts[p];
    if (st.last && qzSeen[g.id] !== st.i && Q[st.last.q]) {
      const q = Q[st.last.q], me = g.mode === 'relay' && st.last.p === g.me, done = g.turn === 'done';
      el.innerHTML = playersHtml(g, score, null) + '<div class="qz-card ' + (st.last.ok ? 'ok' : 'no') + '"><div class="qz-res">' + (st.last.ok ? '✓ Richtig' : '✗ Daneben') + '</div>' +
        '<p class="qz-who">' + esc(nameOf(g, st.last.p)) + (me ? ' hast' : ' hat') + ' „' + (st.last.pick ? 'Wahr' : 'Erfunden') + '“ getippt</p><p class="qz-st">„' + esc(q.s) + '“</p>' +
        '<p class="qz-ans">Das ist <b>' + (q.w ? 'wahr' : 'erfunden') + '</b>. ' + esc(q.x) + '</p></div>' +
        '<div class="row" style="justify-content:center"><button class="pill-btn primary" data-next>' + (done ? '🏁 Zum Ergebnis' : 'Weiter') + '</button></div>';
      el.querySelector('[data-next]').onclick = () => {
        qzSeen[g.id] = st.i;
        if (done) { qzEnd[g.id] = 1; render(); finish(g); return; }
        render(); if (g.mode === 'pass') handover(g, g.turn, true);
      };
      return;
    }
    if (g.turn === 'done') { el.innerHTML = playersHtml(g, score, null) + '<div class="g2-wait">🏁 Alle ' + QZ_N + ' Fragen gespielt.</div>'; return; }
    if (!myTurn(g)) { el.innerHTML = playersHtml(g, score, g.turn) + waitHtml(g); return; }
    const q = Q[st.qs[st.i]];
    if (!q) { el.innerHTML = '<div class="g2-wait">Diese Frage kennt deine App noch nicht – bitte die App einmal schließen und neu öffnen.</div>'; return; }
    el.innerHTML = playersHtml(g, score, g.turn) + '<p class="qz-n">Frage ' + (st.i + 1) + ' von ' + QZ_N + (g.mode === 'pass' ? ' · <b>' + esc(nameOf(g, g.turn)) + '</b> ist dran' : '') + '</p>' +
      '<div class="qz-card"><div class="qz-big" aria-hidden="true">🧐</div><p class="qz-st">„' + esc(q.s) + '“</p></div>' +
      '<div class="qz-btns"><button type="button" class="pill-btn primary" data-a="1">✓ Wahr</button><button type="button" class="pill-btn" data-a="0">✗ Erfunden</button></div>';
    el.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => {
      if (g.turn === 'done' || !myTurn(g)) return;
      const pick = b.dataset.a === '1' ? 1 : 0, ok = pick === q.w, p = g.turn;
      if (ok) st.pts[p]++;
      st.last = { q: st.qs[st.i], p, pick, ok }; st.i++;
      if (st.i >= QZ_N) { g.turn = 'done'; g.winner = st.pts.a > st.pts.b ? 'a' : st.pts.b > st.pts.a ? 'b' : 'draw'; } else g.turn = other(p);
      L.haptic(ok ? 15 : 30);
      commit(g, { toast: '🧐 ' + you() + ' ist dran' });
    });
  }

  /* ======================= Wer würde eher …? · Wie gut kennst du mich? (3.73.0) =======================
     Fragen in kennen.js (LZKE.WER / LZKE.KENN, nur hinten ergänzen). Über zwei Handys wandern nur Nummern: st.qs = Fragen, Antworten als 'a'/'b' bzw. 0–3.
     Jede Person beantwortet ihren ganzen Teil am Stück, damit das Spiel nicht zehnmal hin- und herwandert.
     wer:  a tippt alle 10 → b tippt alle 10 und sieht sofort, ob ihr euch einig seid → Ende. Kein Sieger, kein Einsatz (K.coop).
     kenn: a tippt 5 über sich → b rät 5, tippt 5 über sich → a rät 5 → Ende. */
  const KE_N = 10, KE_H = 5, keArr = (x) => (Array.isArray(x) ? x : []);
  const keQ = (kind) => (window.LZKE && (kind === 'wer' ? window.LZKE.WER : window.LZKE.KENN)) || [];
  let keTap = 0; const keOk = () => { const t = Date.now(); if (t - keTap < 350) return false; keTap = t; return true; }; // Doppeltipp darf nicht schon die nächste Frage beantworten
  function keSeen(kind, qs) { const s = S(); if (!s.keSeen) s.keSeen = {}; const l = keArr(s.keSeen[kind]); const neu = qs.filter((q) => !l.includes(q)); if (neu.length) { s.keSeen[kind] = l.concat(neu); L.save(); } }
  /* Erst Fragen, die ihr noch nicht hattet; sind zu wenige übrig, geht es von vorn los */
  function kePick(kind) {
    const all = Array.from({ length: keQ(kind).length }, (_, k) => k), seen = keArr((S().keSeen || {})[kind]);
    let frei = shuffle(all.filter((k) => !seen.includes(k)));
    if (frei.length < KE_N) { frei = frei.concat(shuffle(all.filter((k) => !frei.includes(k)))); if (S().keSeen) S().keSeen[kind] = []; }
    const qs = frei.slice(0, KE_N); keSeen(kind, qs); return qs;
  }
  /* „du meinst dich“, „Ben meint dich“, „Mia meint sich“ – wer (x) auf wen (y) tippt */
  const keMeint = (g, x, y) => { const ich = (p) => g.mode === 'relay' && p === g.me; return (ich(x) ? 'du meinst ' : esc(nameOf(g, x)) + ' meint ') + '<b>' + (ich(y) ? 'dich' : x === y ? 'sich' : esc(nameOf(g, y))) + '</b>'; };
  const keWen = (g, y) => (g.mode === 'relay' && y === g.me ? 'dich' : esc(nameOf(g, y))); const gross = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const keWait = (g) => (g.unsent ? waitHtml(g) : '<div class="g2-wait">⏳ ' + esc(you()) + ' ist dran. Du bekommst Bescheid.</div>');
  const KE_ALT = '<div class="g2-wait">Diese Frage kennt deine App noch nicht – bitte die App einmal schließen und neu öffnen.</div>';
  const keAgain = (g, el) => { const b = el.querySelector('[data-again]'); if (b) b.onclick = () => { close(); newGame(g.kind, true); }; };
  function keTurn(g, p) { g.turn = p; commit(g, { toast: KINDS[g.kind].icon + ' ' + you() + ' ist dran' }); if (g.mode === 'pass' && p !== 'done') handover(g, p); }

  function werRender(g, el) {
    const st = g.st, Q = keQ('wer'), qs = keArr(st.qs), A = keArr(st.a), B = keArr(st.b), frage = (i) => Q[qs[i]] || ['❔', '…'];
    keSeen('wer', qs);
    if (g.turn === 'done') {
      const n = qs.filter((_, i) => A[i] === B[i]).length;
      el.innerHTML = playersHtml(g, null, null) + '<div class="ke-sum">' + n + ' von ' + qs.length + ' einig</div><p class="ke-sub">' + (n >= 9 ? 'Ihr denkt ja wie eine Person!' : n >= 6 ? 'Ihr kennt euch richtig gut.' : n >= 4 ? 'Genug Stoff für einen lustigen Abend.' : 'Herrlich verschieden – da gibt es viel zu erzählen.') + '</p>' +
        '<ul class="ke-list">' + qs.map((_, i) => '<li><span>' + frage(i)[0] + '</span><span>Wer würde eher ' + esc(frage(i)[1]) + '?<small>' + (A[i] === B[i] ? '<span class="y">✓ Einig: ' + esc(nameOf(g, A[i])) + '</span>' : gross(keMeint(g, 'a', A[i])) + ', ' + keMeint(g, 'b', B[i])) + '</small></span></li>').join('') + '</ul>' +
        '<div class="row" style="justify-content:center"><button class="pill-btn primary" data-again>Nochmal spielen</button></div>';
      keAgain(g, el); return;
    }
    if (!myTurn(g)) { el.innerHTML = playersHtml(g, null, g.turn) + keWait(g); return; }
    const p = g.turn, mine = p === 'a' ? A : B;
    if (p === 'b' && st.rev && B.length) {
      const i = B.length - 1, same = A[i] === B[i], last = B.length >= qs.length;
      el.innerHTML = playersHtml(g, null, p) + '<p class="qz-n">Frage ' + (i + 1) + ' von ' + qs.length + '</p><div class="qz-card' + (same ? ' ok' : '') + '"><div class="qz-res">' + (same ? '💞 Einig!' : '😄 Verschieden!') + '</div><p class="qz-st">Wer würde eher ' + esc(frage(i)[1]) + '?</p>' +
        '<p class="qz-ans">' + (same ? 'Ihr meint beide <b>' + keWen(g, B[i]) + '</b>.' : gross(keMeint(g, 'a', A[i])) + ', ' + keMeint(g, 'b', B[i]) + '. Erzählt mal!') + '</p></div>' +
        '<div class="row" style="justify-content:center"><button class="pill-btn primary" data-next>' + (last ? '🏁 Zum Ergebnis' : 'Weiter') + '</button></div>';
      el.querySelector('[data-next]').onclick = () => { if (!keOk()) return; st.rev = false; if (last) { g.winner = 'draw'; L.spawnHearts(14); keTurn(g, 'done'); } else { L.save(); render(); } };
      return;
    }
    const i = mine.length; if (!Q[qs[i]]) { el.innerHTML = KE_ALT; return; }
    const wer = (x) => (g.mode === 'relay' && x === g.me ? 'Ich' : nameOf(g, x));
    el.innerHTML = playersHtml(g, null, p) + '<p class="qz-n">Frage ' + (i + 1) + ' von ' + qs.length + '</p><div class="qz-card"><div class="qz-big" aria-hidden="true">' + frage(i)[0] + '</div><p class="qz-st">Wer würde eher ' + esc(frage(i)[1]) + '?</p></div>' +
      '<div class="ke-opts ke-two"><button type="button" class="pill-btn" data-a="' + p + '">' + esc(wer(p)) + '</button><button type="button" class="pill-btn" data-a="' + other(p) + '">' + esc(wer(other(p))) + '</button></div>';
    el.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => {
      if (g.turn !== p || !myTurn(g) || !keOk()) return;
      mine.push(b.dataset.a); st[p] = mine; L.haptic(10);
      if (p === 'a') { if (mine.length >= qs.length) return keTurn(g, 'b'); } else st.rev = true;
      L.save(); render();
    });
  }

  function kennRender(g, el) {
    const st = g.st, Q = keQ('kenn'), qs = keArr(st.qs), own = st.own || {}, gs = st.gs || {}, oth = other;
    const meins = (p, i) => qs[(p === 'a' ? 0 : KE_H) + i], selbst = (p) => keArr(own[p]), tipp = (p) => keArr(gs[p]);
    const treffer = (p) => tipp(p).filter((x, i) => x === selbst(oth(p))[i]).length;
    const antw = (q, k) => esc((q && q[2][k]) || '…');
    keSeen('kenn', qs);
    if (g.turn === 'done') {
      const block = (p) => '<p class="ke-h">' + (g.mode === 'relay' && p === g.me ? 'Du über ' + esc(you()) : esc(nameOf(g, p)) + ' über ' + (g.mode === 'relay' ? 'dich' : esc(nameOf(g, oth(p))))) + ': ' + treffer(p) + ' von ' + KE_H + '</p><ul class="ke-list">' + tipp(p).map((x, i) => { const q = Q[meins(oth(p), i)], r = selbst(oth(p))[i], ok = x === r; return q ? '<li><span>' + q[0] + '</span><span>' + esc(q[1]) + ': <b>' + antw(q, r) + '</b><small>' + (ok ? '<span class="y">✓ gewusst</span>' : '<span class="n">geraten: ' + antw(q, x) + '</span>') + '</small></span></li>' : ''; }).join('') + '</ul>';
      el.innerHTML = playersHtml(g, treffer, null) + block('a') + block('b') + '<div class="row" style="justify-content:center">' + (g.finished ? '<button class="pill-btn primary" data-again>Nochmal spielen</button>' : '<button class="pill-btn primary" data-end>🏁 Zum Ergebnis</button>') + '</div>';
      keAgain(g, el); const e = el.querySelector('[data-end]'); if (e) e.onclick = () => { qzEnd[g.id] = 1; finish(g); }; return;
    }
    if (!myTurn(g)) { el.innerHTML = playersHtml(g, treffer, g.turn) + keWait(g); return; }
    const p = g.turn, o = oth(p), mussRaten = p === 'b' || selbst('a').length >= KE_H, T = tipp(p);
    const knoepfe = (q) => '<div class="ke-opts">' + q[2].map((t, k) => '<button type="button" class="pill-btn" data-a="' + k + '">' + esc(t) + '</button>').join('') + '</div>';
    const kopf = (n, txt) => playersHtml(g, treffer, p) + '<p class="qz-n">Frage ' + n + ' von ' + KE_H + '</p><div class="qz-card"><p class="ke-tag">' + txt + '</p>';
    if (mussRaten && st.rev && T.length) {
      const i = T.length - 1, q = Q[meins(o, i)], r = selbst(o)[i], ok = T[i] === r; if (!q) { el.innerHTML = KE_ALT; return; }
      el.innerHTML = playersHtml(g, treffer, p) + '<p class="qz-n">Frage ' + (i + 1) + ' von ' + KE_H + '</p><div class="qz-card ' + (ok ? 'ok' : 'no') + '"><div class="qz-res">' + (ok ? '💞 Richtig!' : '😮 Überraschung!') + '</div><p class="qz-st">' + esc(q[1]) + '</p><p class="qz-ans">' + esc(nameOf(g, o)) + ' hat getippt: <b>' + antw(q, r) + '</b>' + (ok ? '' : '<br>Dein Tipp: ' + antw(q, T[i])) + '</p></div><div class="row" style="justify-content:center"><button class="pill-btn primary" data-next>' + (p === 'a' && T.length >= KE_H ? '🏁 Fertig' : 'Weiter') + '</button></div>';
      el.querySelector('[data-next]').onclick = () => {
        if (!keOk()) return; st.rev = false;
        if (p === 'a' && T.length >= KE_H) { const x = treffer('a'), y = treffer('b'); g.winner = x > y ? 'a' : y > x ? 'b' : 'draw'; keTurn(g, 'done'); } else { L.save(); render(); }
      };
      return;
    }
    const raten = mussRaten && T.length < KE_H, i = raten ? T.length : selbst(p).length, q = Q[meins(raten ? o : p, i)];
    if (!q) { el.innerHTML = KE_ALT; return; }
    el.innerHTML = kopf(i + 1, raten ? 'Was hat <b>' + esc(nameOf(g, o)) + '</b> getippt?' : g.mode === 'pass' ? '<b>' + esc(nameOf(g, p)) + '</b>, was trifft auf dich zu?' : 'Was trifft auf <b>dich</b> zu?') + '<div class="qz-big" aria-hidden="true">' + q[0] + '</div><p class="qz-st">' + esc(q[1]) + '</p></div>' + knoepfe(q);
    el.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => {
      if (g.turn !== p || !myTurn(g) || !keOk()) return; const k = Number(b.dataset.a); L.haptic(10);
      if (raten) { T.push(k); gs[p] = T; st.gs = gs; st.rev = true; }
      else { const s = selbst(p); s.push(k); own[p] = s; st.own = own; if (s.length >= KE_H) return keTurn(g, o); }
      L.save(); render();
    });
  }

  /* ======================= Königsflug – das Königliche Spiel von Ur (3.69.0) =======================
     Regeln nach Irving Finkel (British Museum): je 7 Falter, 4 Falter-Würfel (offene Flügel = 1 Feld), Weg 1–14, 15 = heim (nur genau).
     Blüten (Rosetten) auf 4, 8 und 14: noch einmal würfeln. 5–12 ist die gemeinsame Mitte – dort wird geschlagen, außer auf der Mittelblüte 8.
     Regelkern = reine Funktionen (kfMoves, kfApply). Jede Handlung zählt st.seq hoch: Daran erkennt das Zeichnen genau EINEN neuen Schritt
     und spielt ihn als Animation ab – beim Ziehenden wie beim Zuschauen auf dem anderen Handy. Das Brett hat feste Hochkant-Maße. */
  const KF_N = 7, KF_HOME = 15, KF_ROS = [4, 8, 14];
  const kfStart = () => ({ pos: { a: Array(KF_N).fill(0), b: Array(KF_N).fill(0) }, roll: null, phase: 'roll', last: null, seq: 0 });
  const kfSum = (r) => (Array.isArray(r) ? r.reduce((s, x) => s + (x ? 1 : 0), 0) : 0);
  const kfRoll = () => [rnd(2), rnd(2), rnd(2), rnd(2)];
  /* Alle erlaubten Züge bei Wurf r. Steine im Nest (0) sind gleichwertig: nur einer davon wird angeboten. */
  function kfMoves(st, pl, r) {
    if (!r) return [];
    const own = st.pos[pl], opp = st.pos[other(pl)], out = [], seen = new Set();
    own.forEach((p, i) => {
      if (p >= KF_HOME || seen.has(p)) return;
      const t = p + r; if (t > KF_HOME) return; // heim nur mit genauem Wurf
      if (t < KF_HOME && own.includes(t)) return; // eigenes Feld belegt
      let hit = -1;
      if (t >= 5 && t <= 12) { hit = opp.indexOf(t); if (hit >= 0 && t === 8) return; } // Mittelblüte schützt
      seen.add(p); out.push({ i, from: p, to: t, hit });
    });
    return out;
  }
  function kfApply(st, pl, m) {
    const n = clone(st); n.pos[pl][m.i] = m.to; if (m.hit >= 0) n.pos[other(pl)][m.hit] = 0;
    const again = KF_ROS.includes(m.to), won = n.pos[pl].every((p) => p === KF_HOME);
    n.last = { k: 'move', pl, i: m.i, from: m.from, to: m.to, hit: m.hit, again, r: st.roll };
    n.roll = null; n.phase = 'roll'; n.seq = (st.seq || 0) + 1;
    return { st: n, again: again && !won, won };
  }
  const kfHome = (st, pl) => st.pos[pl].filter((p) => p === KF_HOME).length;

  /* ---- Geometrie: 3 Bahnen × 8 Reihen; Außenbahnen ohne Reihe 4/5 (dort liegt das Nest) ---- */
  const KC = 86, KF = 22, KX = KF + 8, KW = 3 * KC + 2 * (KF + 8), KH = 8 * KC + 2 * (KF + 8);
  const kLane = (pl) => (pl === 'a' ? 0 : 2);
  const kCell = (pl, f) => (f <= 4 ? [kLane(pl), 4 - f] : f <= 12 ? [1, f - 5] : f === 13 ? [kLane(pl), 7] : [kLane(pl), 6]);
  const kXY = (lane, row) => [KX + lane * KC + KC / 2, KX + row * KC + KC / 2];
  const kAt = (pl, f) => kXY(...kCell(pl, f));
  /* Nest (Lücke): oben warten, unten sind die Heimgekehrten – zusammen nie mehr als 7, passt in 2 × 4 Plätze */
  const kSlot = (pl, k, home) => { const row = home ? 3 - Math.floor(k / 2) : Math.floor(k / 2); return [KX + kLane(pl) * KC + KC / 2 + (k % 2 ? 18 : -18), KX + 4 * KC + 24 + row * 41]; };
  const KF_PAT = { '0,1': 'eyes', '2,1': 'eyes', '0,2': 'five', '2,2': 'five', '0,3': 'eyes', '2,3': 'eyes', '0,7': 'five', '2,7': 'five', '1,0': 'five', '1,1': 'rings', '1,2': 'eyes', '1,4': 'five', '1,5': 'rings', '1,6': 'tris', '1,7': 'rings' };
  const KF_ROSC = new Set(['0,0', '2,0', '1,3', '0,6', '2,6']);
  const kfMotion = () => L.S.motion !== false && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* Einmalige Bibliothek: Muster der Originalplatten, Perlmutt, Lapis, Gold, die zwei Falter (Dr. F. Nemos, 1895, gemeinfrei) */
  function kfDefs() {
    if ($('kfDefs')) return;
    const d = document.createElement('div'); d.id = 'kfDefs'; d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    const petal = '<path d="M0 -6 C6 -14 6 -26 0 -31 C-6 -26 -6 -14 0 -6 Z" fill="url(#kfLap)" stroke="#0e1640" stroke-width=".8"/><path d="M0 -10 C3 -15 3 -23 0 -26 C-3 -23 -3 -15 0 -10 Z" fill="#f5ecd8" opacity=".9"/>';
    d.innerHTML = '<svg width="0" height="0" aria-hidden="true"><defs>' +
      '<filter id="kfShell" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9 .25" numOctaves="3" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .98  0 0 0 0 .94  0 0 0 0 .86  0 0 0 -.9 .62" result="g"/><feComposite in="g" in2="SourceGraphic" operator="in"/></filter>' +
      '<filter id="kfWoodF" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .22" numOctaves="4" seed="3" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .20  0 0 0 0 .10  0 0 0 0 .04  0 0 0 -1.4 .9" result="g"/><feComposite in="g" in2="SourceGraphic" operator="in"/></filter>' +
      '<filter id="kfShadow" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="3" stdDeviation="2.4" flood-color="#000" flood-opacity=".55"/></filter>' +
      '<linearGradient id="kfShellG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf4e4"/><stop offset=".55" stop-color="#eadcc0"/><stop offset="1" stop-color="#cdb893"/></linearGradient>' +
      '<linearGradient id="kfLap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f4fb5"/><stop offset="1" stop-color="#16266e"/></linearGradient>' +
      '<radialGradient id="kfLapV" cx=".35" cy=".25" r="1"><stop offset="0" stop-color="#3a5fcf"/><stop offset=".55" stop-color="#1f348a"/><stop offset="1" stop-color="#101b52"/></radialGradient>' +
      '<linearGradient id="kfRed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c8553a"/><stop offset="1" stop-color="#8e2c1c"/></linearGradient>' +
      '<linearGradient id="kfGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".4" stop-color="#e2b45a"/><stop offset="1" stop-color="#8f6420"/></linearGradient>' +
      '<linearGradient id="kfWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a3418"/><stop offset=".5" stop-color="#7b4a24"/><stop offset="1" stop-color="#4b2a12"/></linearGradient>' +
      '<radialGradient id="kfLight" cx=".25" cy=".08" r="1.05"><stop offset="0" stop-color="#fff2d2" stop-opacity=".38"/><stop offset=".5" stop-color="#fff2d2" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient>' +
      '<radialGradient id="kfShd" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".7" stop-color="#000" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="kfBloom" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe7a6" stop-opacity=".95"/><stop offset="1" stop-color="#ffcf6a" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="kfCL"><rect x="-51" y="-51" width="51.4" height="102"/></clipPath><clipPath id="kfCR"><rect x="-0.4" y="-51" width="51.4" height="102"/></clipPath>' +
      '<image id="kfIa" href="img/koenig-io.webp" x="-50" y="-50" width="100" height="100"/><image id="kfIb" href="img/koenig-ma.webp" x="-50" y="-50" width="100" height="100"/>' +
      '<g id="kfPetals">' + petal + '</g>' +
      '<g id="kfP-ros"><circle r="31" fill="url(#kfRed)" opacity=".18"/><g class="kf-bloom">' + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => '<use href="#kfPetals" transform="rotate(' + a + ')"/>').join('') + '<circle r="8" fill="url(#kfRed)" stroke="#5c1a10" stroke-width=".8"/><circle r="4" fill="url(#kfGold)"/></g></g>' +
      '<g id="kfEye"><circle cx="-14" cy="-14" r="9" fill="url(#kfRed)" stroke="#5c1a10" stroke-width=".7"/><circle cx="-14" cy="-14" r="5" fill="#f5ecd8"/><circle cx="-14" cy="-14" r="2.6" fill="url(#kfLap)"/></g>' +
      '<g id="kfP-eyes"><use href="#kfEye"/><use href="#kfEye" transform="translate(28 0)"/><use href="#kfEye" transform="translate(0 28)"/><use href="#kfEye" transform="translate(28 28)"/><circle r="4.5" fill="url(#kfLap)"/></g>' +
      '<g id="kfDot"><circle r="6" fill="url(#kfLap)" stroke="#0e1640" stroke-width=".6"/><circle r="2.2" fill="#f5ecd8"/></g>' +
      '<g id="kfP-five"><use href="#kfDot"/><use href="#kfDot" x="-17" y="-17"/><use href="#kfDot" x="17" y="-17"/><use href="#kfDot" x="-17" y="17"/><use href="#kfDot" x="17" y="17"/></g>' +
      '<g id="kfRing"><circle r="7" fill="none" stroke="url(#kfRed)" stroke-width="3"/><circle r="2.4" fill="url(#kfLap)"/></g>' +
      '<g id="kfP-rings"><use href="#kfRing" x="-15" y="-15"/><use href="#kfRing" x="15" y="-15"/><use href="#kfRing" x="-15" y="15"/><use href="#kfRing" x="15" y="15"/><use href="#kfRing" transform="scale(1.25)"/></g>' +
      '<g id="kfTri"><path d="M-24 -6 L-16 -18 L-8 -6 Z M-8 -6 L0 -18 L8 -6 Z M8 -6 L16 -18 L24 -6 Z" fill="url(#kfLap)"/><path d="M-16 -6 L-8 6 L0 -6 Z M0 -6 L8 6 L16 -6 Z" fill="url(#kfRed)"/></g>' +
      '<g id="kfP-tris"><use href="#kfTri"/><use href="#kfTri" y="12"/><circle r="3" fill="url(#kfGold)"/></g>' +
      '</defs></svg>';
    document.body.appendChild(d);
  }
  /* Ein Falter als Stein: zwei Flügelhälften, die um die Körperachse klappen */
  const kfFly = (pl, cls, x, y, s, rot, attr) => '<g class="kf-p ' + (cls || '') + '" transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + (rot || 0) + ') scale(' + s + ')"' + (attr || '') + '>' +
    '<circle class="kf-halo2" r="50" fill="url(#kfBloom)"/><ellipse class="kf-shd" cx="6" cy="8" rx="44" ry="34" fill="url(#kfShd)"/>' +
    '<g class="kf-wl"><use href="#kfI' + pl + '" clip-path="url(#kfCL)"/></g><g class="kf-wr"><use href="#kfI' + pl + '" clip-path="url(#kfCR)"/></g></g>';
  const kfRot = (pl, f) => (f >= 5 && f <= 12 ? 180 : 0) + (pl === 'a' ? -6 : 6); // in der Mitte fliegen beide abwärts
  /* Das Brett (ohne Steine) einmal als Text bauen und merken */
  let kfBoardSvg = '';
  function kfBoard() {
    if (kfBoardSvg) return kfBoardSvg;
    let s = '<rect x="4" y="4" width="' + (KW - 8) + '" height="' + (KH - 8) + '" rx="18" fill="url(#kfWood)"/><rect x="4" y="4" width="' + (KW - 8) + '" height="' + (KH - 8) + '" rx="18" fill="#7b4a24" filter="url(#kfWoodF)"/>' +
      '<rect x="4.5" y="4.5" width="' + (KW - 9) + '" height="' + (KH - 9) + '" rx="17.5" fill="none" stroke="url(#kfGold)" stroke-width="1.4" opacity=".85"/>';
    const tri = (x, y, r, f) => '<path d="M-5 3 L0 -5 L5 3 Z" fill="' + f + '" transform="translate(' + x + ' ' + y + ') rotate(' + r + ')"/>';
    for (let x = 20, i = 0; x < KW - 14; x += 11, i++) s += tri(x, 13, 0, i % 2 ? 'url(#kfLap)' : '#efe3c8') + tri(x, KH - 13, 180, i % 2 ? 'url(#kfLap)' : '#efe3c8');
    for (let y = 26, i = 0; y < KH - 20; y += 11, i++) s += tri(13, y, -90, i % 2 ? '#efe3c8' : 'url(#kfLap)') + tri(KW - 13, y, 90, i % 2 ? '#efe3c8' : 'url(#kfLap)');
    for (let row = 0; row < 8; row++) for (let lane = 0; lane < 3; lane++) {
      if (lane !== 1 && (row === 4 || row === 5)) continue;
      const k = lane + ',' + row, x = KX + lane * KC, y = KX + row * KC, cx = x + KC / 2, cy = y + KC / 2;
      s += '<rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="' + (KC - 2) + '" height="' + (KC - 2) + '" rx="3" fill="#140c08"/>' +
        '<rect x="' + (x + 4) + '" y="' + (y + 4) + '" width="' + (KC - 8) + '" height="' + (KC - 8) + '" rx="4" fill="url(#kfShellG)"/>' +
        '<rect x="' + (x + 4) + '" y="' + (y + 4) + '" width="' + (KC - 8) + '" height="' + (KC - 8) + '" rx="4" fill="#fff" filter="url(#kfShell)" opacity=".55"/>' +
        '<path d="M' + (x + 5) + ' ' + (y + KC - 6) + ' V' + (y + 6) + ' a1 1 0 0 1 1 -1 H' + (x + KC - 6) + '" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.4"/>' +
        '<path d="M' + (x + KC - 5) + ' ' + (y + 6) + ' V' + (y + KC - 6) + ' a1 1 0 0 1 -1 1 H' + (x + 6) + '" fill="none" stroke="#5b4425" stroke-opacity=".55" stroke-width="1.6"/>';
      if (KF_ROSC.has(k)) s += '<circle class="kf-glow" cx="' + cx + '" cy="' + cy + '" r="36" fill="url(#kfBloom)"/><g transform="translate(' + cx + ' ' + cy + ')"><use href="#kfP-ros" class="kf-ros" data-ros="' + k + '"/></g>';
      else s += '<g transform="translate(' + cx + ' ' + cy + ')"><use href="#kfP-' + (KF_PAT[k] || 'rings') + '"/></g>';
    }
    [0, 2].forEach((lane) => {
      const x = KX + lane * KC, y = KX + 4 * KC;
      s += '<rect x="' + (x + 6) + '" y="' + (y + 6) + '" width="' + (KC - 12) + '" height="' + (2 * KC - 12) + '" rx="10" fill="url(#kfLapV)"/>';
      for (let i = 0; i < 26; i++) { const r = (i * 9301 + lane * 49297) % 233280 / 233280, q = (i * 7919 + lane * 104729) % 1000 / 1000; s += '<circle cx="' + (x + 12 + r * (KC - 24)).toFixed(1) + '" cy="' + (y + 12 + q * (2 * KC - 24)).toFixed(1) + '" r="' + (0.5 + (i % 3) * 0.45) + '" fill="#f3d27a" opacity="' + (0.35 + (i % 4) * 0.15) + '"/>'; }
      s += '<path d="M' + (x + 10) + ' ' + (y + 40) + ' C' + (x + 30) + ' ' + (y + 60) + ' ' + (x + 50) + ' ' + (y + 30) + ' ' + (x + KC - 10) + ' ' + (y + 70) + '" stroke="#7fa0ff" stroke-width=".7" fill="none" opacity=".35"/>' +
        '<rect x="' + (x + 9) + '" y="' + (y + 9) + '" width="' + (KC - 18) + '" height="' + (2 * KC - 18) + '" rx="8" fill="none" stroke="url(#kfGold)" stroke-width="1" opacity=".8"/>' +
        '<line x1="' + (x + 16) + '" x2="' + (x + KC - 16) + '" y1="' + (y + KC) + '" y2="' + (y + KC) + '" stroke="url(#kfGold)" stroke-width=".8" stroke-dasharray="2 3" opacity=".6"/>';
    });
    s += '<rect x="4" y="4" width="' + (KW - 8) + '" height="' + (KH - 8) + '" rx="18" fill="url(#kfLight)" pointer-events="none"/>';
    kfBoardSvg = s; return s;
  }
  /* Wo steht Stein i von pl? (Nest oben, Brett, Nest unten = heim) */
  function kfPlace(st, pl) {
    const out = [], pos = st.pos[pl]; let w = 0, h = 0;
    pos.forEach((p, i) => { if (p === 0) out[i] = { xy: kSlot(pl, w++, false), s: 0.34, rot: pl === 'a' ? -12 : 12, nest: 1 }; else if (p === KF_HOME) out[i] = { xy: kSlot(pl, h++, true), s: 0.34, rot: 0, home: 1 }; else out[i] = { xy: kAt(pl, p), s: 0.62, rot: kfRot(pl, p) }; });
    return out;
  }
  /* 3.69.2: Wegskizze für „So geht’s“ – Rosé-Weg nummeriert (1–14), Mitte geteilt, Blüten ✿, Nest blau */
  function kfWegSvg() {
    const c = 27, p = 6, W = 3 * c + 2 * p, H = 8 * c + 2 * p, X = (l) => p + l * c + c / 2, Y = (r) => p + r * c + c / 2;
    const cellOf = (f) => (f <= 4 ? [0, 4 - f] : f <= 12 ? [1, f - 5] : f === 13 ? [0, 7] : [0, 6]);
    const ros = new Set(['0,0', '2,0', '1,3', '0,6', '2,6']), num = {};
    for (let f = 1; f <= 14; f++) num[cellOf(f).join(',')] = f;
    let s = '<svg class="kf-weg-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Weg eines Falters: 4 Felder hoch, 8 durch die Mitte runter, 2 zurück, heim ins Nest">' +
      '<defs><marker id="kfArr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto"><path d="M1 1 L9 5 L1 9 Z" fill="#e8467c"/></marker></defs>' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="8" fill="#5a3418"/>';
    for (let r = 0; r < 8; r++) for (let l = 0; l < 3; l++) {
      const k = l + ',' + r, x = p + l * c, y = p + r * c;
      if (l !== 1 && (r === 4 || r === 5)) continue;
      const fill = l === 0 ? '#f3d3dc' : l === 1 ? '#efe3c8' : '#ece3cf';
      s += '<rect x="' + (x + 1.5) + '" y="' + (y + 1.5) + '" width="' + (c - 3) + '" height="' + (c - 3) + '" rx="3" fill="' + fill + '"' + (l === 2 ? ' opacity=".55"' : '') + '/>';
      if (ros.has(k)) s += '<text x="' + X(l) + '" y="' + (Y(r) + 7.5) + '" class="kf-w-ros">✿</text>';
    }
    [0, 2].forEach((l) => { s += '<rect x="' + (p + l * c + 2) + '" y="' + (p + 4 * c + 2) + '" width="' + (c - 4) + '" height="' + (2 * c - 4) + '" rx="5" fill="#22378f"' + (l === 2 ? ' opacity=".55"' : '') + '/>'; });
    s += '<text x="' + X(0) + '" y="' + (Y(4) + 18) + '" class="kf-w-nest">Nest</text>';
    /* Weg als Linie durch die Feldmitten, kleine Pfeile zwischen den Feldern zeigen die Richtung; Zahlen obenauf */
    const pts = [[X(0), Y(4) + 4]]; for (let f = 1; f <= 14; f++) { const [l, r] = cellOf(f); pts.push([X(l), Y(r)]); } pts.push([X(0), Y(5) + 12]);
    s += '<polyline points="' + pts.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ') + '" fill="none" stroke="#e8467c" stroke-width="2" stroke-linejoin="round" opacity=".45"/>';
    for (let k = 0; k < pts.length - 1; k++) { const [x1, y1] = pts[k], [x2, y2] = pts[k + 1]; if (Math.hypot(x2 - x1, y2 - y1) < 20) continue; const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; s += '<path d="M' + (x1 + (x2 - x1) * 0.44).toFixed(1) + ' ' + (y1 + (y2 - y1) * 0.44).toFixed(1) + ' L' + mx.toFixed(1) + ' ' + my.toFixed(1) + '" stroke="none" marker-end="url(#kfArr)"/>'; }
    for (let f = 1; f <= 14; f++) { const [l, r] = cellOf(f), b = ros.has(l + ',' + r); s += '<circle cx="' + X(l) + '" cy="' + Y(r) + '" r="' + (b ? 8.4 : 7.2) + '" fill="' + (b ? '#2f4fb5' : '#fff8ee') + '" stroke="' + (b ? '#ffd76a' : '#e8467c') + '" stroke-width="' + (b ? 1.6 : 1) + '"/><text x="' + X(l) + '" y="' + (Y(r) + 3.3) + '" class="kf-w-n' + (b ? ' b' : '') + '">' + f + '</text>'; }
    return s + '</svg>';
  }
  const kfShown = {}; let kfBusy = null, kfTimer = null, kfFx = null; /* 3.70.1: kfBusy = Kennung des Spiels, dessen Zug gerade animiert */
  /* Falter-Würfel: offen = zählt. „spin“ = flattert noch (Wurf läuft) */
  const kfDie = (pl, up, cls) => '<svg class="kf-die' + (up ? '' : ' off') + (cls ? ' ' + cls : '') + '" viewBox="-50 -50 100 100" aria-hidden="true"><circle class="kf-halo" r="44" fill="url(#kfBloom)" opacity=".55"/>' +
    '<g class="kf-wl"><use href="#kfI' + pl + '" clip-path="url(#kfCL)"/></g><g class="kf-wr"><use href="#kfI' + pl + '" clip-path="url(#kfCR)"/></g></svg>';

  function koenigRender(g, el) {
    kfDefs(); clearTimeout(kfTimer);
    const st = g.st, cur = g.turn === 'done' ? null : g.turn, live = myTurn(g) && kfBusy !== g.id;
    /* 3.70.1: Zug wurde gespeichert, aber die App ging während der Animation zu → jetzt nachsenden */
    if (g.kfPending && kfBusy !== g.id && !g.ab) { delete g.kfPending; L.save(); setTimeout(() => commit(g, g.turn !== 'done' && g.mode === 'relay' ? { toast: '👑 ' + you() + ' ist dran' } : null), 0); }
    const prev = kfShown[g.id]; kfShown[g.id] = st.seq;
    const step = prev !== undefined && st.seq === prev + 1 && kfMotion() ? st.last : null; // genau ein neuer Schritt → animieren
    const r = st.phase === 'move' ? kfSum(st.roll) : null;
    const moves = st.phase === 'move' && cur ? kfMoves(st, cur, r) : [];
    const pa = kfPlace(st, 'a'), pb = kfPlace(st, 'b');
    let pcs = '';
    const mv = new Map(moves.map((m) => [m.i, m]));
    [['a', pa], ['b', pb]].forEach(([pl, arr]) => arr.forEach((p, i) => {
      const can = live && pl === cur && mv.has(i);
      pcs += kfFly(pl, (p.nest || p.home ? 'small ' : '') + (p.home ? 'home ' : '') + (can ? 'can' : ''), p.xy[0], p.xy[1], p.s, p.rot, ' style="--d:-' + ((i * 0.77 + (pl === 'b' ? 0.4 : 0)) % 5.5).toFixed(2) + 's" data-pl="' + pl + '" data-i="' + i + '"' + (can ? ' data-mv="' + i + '"' : ''));
    }));
    let tg = '';
    if (live) moves.forEach((m) => {
      const [x, y] = m.to === KF_HOME ? kSlot(cur, kfHome(st, cur), true) : kAt(cur, m.to), sz = m.to === KF_HOME ? 34 : KC - 12;
      if (m.from === 0) { const nx = KX + kLane(cur) * KC; tg += '<rect class="kf-nesthit" data-mv="' + m.i + '" x="' + (nx + 6) + '" y="' + (KX + 4 * KC + 6) + '" width="' + (KC - 12) + '" height="' + (2 * KC - 12) + '" rx="10"/>'; }
      tg += '<g class="kf-tg' + (m.hit >= 0 ? ' hit' : '') + (KF_ROS.includes(m.to) ? ' ros' : '') + '" data-mv="' + m.i + '"><rect x="' + (x - sz / 2) + '" y="' + (y - sz / 2) + '" width="' + sz + '" height="' + sz + '" rx="9"/>' + (m.to === KF_HOME ? '' : '<text x="' + x + '" y="' + (y + 30) + '">' + (m.hit >= 0 ? 'schlagen' : KF_ROS.includes(m.to) ? 'Blüte' : '') + '</text>') + '</g>';
    });
    const svg = '<svg class="kf-svg" viewBox="0 0 ' + KW + ' ' + KH + '" role="img" aria-label="Spielbrett Königsflug">' + kfBoard() + '<g class="kf-tgs">' + tg + '</g><g class="kf-pcs">' + pcs + '</g></svg>';
    /* Würfelleiste */
    const dp = st.phase === 'roll' && st.last && st.last.r ? st.last.pl : cur || (st.last && st.last.pl) || 'a';
    const shownRoll = st.phase === 'move' ? st.roll : st.last && st.last.r ? st.last.r : null;
    const rolling = step && step.k === 'roll';
    const dice = '<div class="kf-dice' + (st.phase === 'move' ? '' : ' old') + '">' + [0, 1, 2, 3].map((k) => kfDie(dp, rolling ? 1 : shownRoll ? shownRoll[k] : 1, rolling ? 'spin' : shownRoll ? '' : 'idle')).join('') + '</div>';
    const num = shownRoll ? kfSum(shownRoll) : '';
    let msg = '';
    if (cur && live) {
      if (st.phase === 'roll') msg = st.last && st.last.k === 'move' && st.last.again && st.last.pl === cur ? '🌸 Blüte! Du würfelst noch einmal.' : 'Tippe auf „Würfeln“.';
      else if (!moves.length) msg = r === 0 ? 'Alle Flügel zu – diesmal kein Flug.' : 'Kein Feld frei – diesmal kein Flug.';
      else msg = moves.length === 1 ? 'Tippe den leuchtenden Falter an.' : 'Tippe einen leuchtenden Falter an.';
    }
    /* 3.71.3: Der Grund steht jetzt auf BEIDEN Handys – vorher sah nur, wer dran war, warum nochmal gewürfelt wird oder der Zug ausfiel */
    const lst = st.last || {};
    if (cur && live && st.phase === 'roll' && lst.k === 'none' && lst.pl !== cur && g.mode === 'relay') msg = esc(you()) + ' konnte nicht ziehen – du würfelst.';
    if (cur && g.mode === 'relay' && !myTurn(g)) {
      if (st.phase === 'roll' && lst.k === 'move' && lst.again && lst.pl === cur) msg = '🌸 Blüte – ' + esc(you()) + ' würfelt noch einmal.';
      else if (st.phase === 'roll' && lst.k === 'none' && lst.pl === g.me) msg = 'Kein Zug möglich – ' + esc(you()) + ' würfelt.';
      else if (st.phase === 'move' && !moves.length) msg = r === 0 ? 'Alle Flügel zu – kein Flug für ' + esc(you()) + '.' : 'Kein Feld frei – kein Flug für ' + esc(you()) + '.';
    }
    const nameNow = cur ? nameOf(g, cur) : '';
    el.innerHTML = playersHtml(g, (p) => '🏡 ' + kfHome(st, p) + '/7', cur) +
      '<div class="kf-stage"><canvas class="kf-fx"></canvas>' + svg + '<div class="kf-toast" aria-live="polite"></div></div>' +
      '<div class="kf-tray">' + dice + '<div class="kf-num' + (rolling ? ' wait' : '') + '"><b>' + num + '</b><small>' + (shownRoll ? (num === 1 ? 'Feld' : 'Felder') : '') + '</small></div>' +
      (live && st.phase === 'roll' ? '<button type="button" class="kf-roll" data-roll>Würfeln</button>' : '<div class="kf-roll ghost"></div>') + '</div>' +
      '<p class="kf-leg">offene Flügel = Felder</p>' +
      (msg ? '<p class="kf-msg">' + (g.mode === 'pass' && nameNow ? '<b>' + esc(nameNow) + ':</b> ' : '') + msg + '</p>' : '') +
      (!myTurn(g) && cur ? waitHtml(g) : '');
    const stage = el.querySelector('.kf-stage'), sv = el.querySelector('.kf-svg');
    kfFxStart(stage);
    /* Bedienung */
    const rb = el.querySelector('[data-roll]'); if (rb) rb.onclick = () => kfDoRoll(g);
    const dz = el.querySelector('.kf-dice'); if (live && st.phase === 'roll') { dz.classList.add('tap'); dz.onclick = () => kfDoRoll(g); }
    if (live) el.querySelectorAll('[data-mv]').forEach((n) => n.addEventListener('click', () => { const m = mv.get(+n.dataset.mv); if (m) kfDoMove(g, m); }));
    /* Animation des neuen Schritts, danach ggf. automatisch weiter */
    const after = () => { if (myTurn(g) && kfBusy !== g.id && st.phase === 'move' && !moves.length && g.turn !== 'done') kfTimer = setTimeout(() => kfNoMove(g), 1500); };
    if (step && step.k === 'roll') kfAnimRoll(el, st.roll, after);
    else if (step && step.k === 'move') { kfAnimMove(sv, stage, st, step); after(); }
    else if (step && step.k === 'none') { kfToast(stage, step.r && kfSum(step.r) === 0 ? 'Flügel zu …' : 'Kein Zug', 'soft'); after(); }
    else after();
  }
  function kfDoRoll(g) {
    const st = g.st; if (!myTurn(g) || kfBusy === g.id || g.kfPending || st.phase !== 'roll') return;
    st.roll = kfRoll(); st.phase = 'move'; st.last = { k: 'roll', pl: g.turn, r: st.roll }; st.seq = (st.seq || 0) + 1;
    L.haptic(12); g.updated = Date.now(); L.save(); C('kf_roll'); render(); liveSend(g, 'roll');
  }
  async function kfDoMove(g, m) {
    if (!myTurn(g) || kfBusy === g.id || g.kfPending) return; const cur = g.turn;
    const res = kfApply(g.st, cur, m); g.st = res.st;
    /* 3.70.1 (Codex-Prüfung): Zugwechsel bzw. Sieg sofort mit speichern – geht die App mitten in der Animation zu, ist nichts verloren.
       g.kfPending = Zug liegt nur hier; gesendet wird nach der Animation oder beim nächsten Öffnen. */
    if (res.won) { g.turn = 'done'; g.winner = cur; } else if (!res.again) g.turn = other(cur);
    g.kfPending = 1; g.updated = Date.now(); L.save();
    L.haptic(m.hit >= 0 ? 30 : res.again ? 18 : 8);
    kfBusy = g.id; render(); liveSend(g, m.hit >= 0 ? 'hit' : 'move');
    await new Promise((ok) => setTimeout(ok, kfMotion() ? kfDur(m) : 60));
    if (kfBusy === g.id) kfBusy = null;
    if (!g.kfPending || g.ab || store()[g.id] !== g) { delete g.kfPending; L.save(); return; } /* beendet, neu gestartet oder schon nachgesendet */
    delete g.kfPending;
    if (res.won) {
      if (kfHome(g.st, other(cur)) === 0 && window.LZRE) window.LZRE.los({ who: nameOf(g, cur), why: 'Hoher Sieg im Königsflug' }); /* wie beim Wanderzug: Reiselos */
      commit(g); return;
    }
    if (res.again) { /* Blüte: gleicher Spieler würfelt noch einmal – Stand still im Spielraum ablegen, ohne den Schatz anzustupsen */
      g.updated = Date.now(); L.save();
      if (g.mode === 'relay' && ours(g) && E() && E().ready()) E().keep(g.id, { t: 'spiel', k: g.kind, id: g.id, n: g.n, st: clone(g.st), turn: g.turn, prize: g.prize, winner: null, op: 'move', by: g.me });
      if (curId === g.id) render(); return;
    }
    commit(g, { toast: '👑 ' + you() + ' ist dran' });
  }
  function kfNoMove(g) {
    const st = g.st; if (!myTurn(g) || kfBusy === g.id || g.ab || st.phase !== 'move' || store()[g.id] !== g || curId !== g.id) return;
    st.last = { k: 'none', pl: g.turn, r: st.roll }; st.roll = null; st.phase = 'roll'; st.seq = (st.seq || 0) + 1;
    g.turn = other(g.turn); commit(g, { toast: '👑 ' + you() + ' ist dran' });
  }
  const kfHop = 270, kfDur = (m) => Math.max(1, m.to - m.from) * kfHop + (m.hit >= 0 ? 760 : 0) + 260;
  const kfEase = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  /* Würfel: alle flattern, dann landen sie nacheinander auf dem schon feststehenden Ergebnis */
  function kfAnimRoll(el, roll, done) {
    const ds = el.querySelectorAll('.kf-die'), num = el.querySelector('.kf-num b'), lab = el.querySelector('.kf-num small');
    const box = el.closest('.g2-body'); if (box) box.classList.add('kf-pre');
    if (num) num.textContent = '·'; if (lab) lab.textContent = '';
    setTimeout(() => {
      ds.forEach((d, k) => setTimeout(() => { d.classList.remove('spin'); d.classList.toggle('off', !roll[k]); if (roll[k]) L.haptic(4); }, k * 150));
      setTimeout(() => {
        const n = kfSum(roll); if (num) { num.textContent = String(n); num.animate && num.animate([{ transform: 'scale(1.7)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.3,1.8,.5,1)' }); }
        if (lab) lab.textContent = n === 1 ? 'Feld' : 'Felder'; if (box) box.classList.remove('kf-pre'); if (done) done();
      }, 4 * 150 + 120);
    }, 560);
  }
  /* Flug Feld für Feld; geschlagener Falter taumelt danach ins Nest; Blüte blüht auf; heim = goldener Staub */
  function kfAnimMove(sv, stage, st, m) {
    const pl = m.pl, node = sv.querySelector('.kf-p[data-pl="' + pl + '"][data-i="' + m.i + '"]'); if (!node) return;
    const end = kfPlace(st, pl)[m.i], pts = [];
    pts.push(m.from === 0 ? kSlot(pl, 0, false) : kAt(pl, m.from));
    for (let f = m.from + 1; f < m.to; f++) pts.push(kAt(pl, f));
    pts.push(end.xy);
    const s0 = m.from === 0 ? 0.34 : 0.62, s1 = end.s, r0 = m.from === 0 ? (pl === 'a' ? -12 : 12) : kfRot(pl, m.from), r1 = end.rot;
    let hitNode = null, hitEnd = null, hitFrom = null;
    if (m.hit >= 0) { const op = other(pl); hitNode = sv.querySelector('.kf-p[data-pl="' + op + '"][data-i="' + m.hit + '"]'); hitEnd = kfPlace(st, op)[m.hit]; hitFrom = kAt(pl, m.to); if (hitNode) hitNode.setAttribute('transform', 'translate(' + hitFrom[0] + ' ' + hitFrom[1] + ') rotate(' + kfRot(op, m.to) + ') scale(.62)'); }
    node.parentNode.appendChild(node); node.classList.add('fly');
    const segs = pts.length - 1, total = segs * kfHop; let t0 = null;
    const put = (x, y, s, r) => node.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + r.toFixed(1) + ') scale(' + s.toFixed(3) + ')');
    put(pts[0][0], pts[0][1], s0, r0);
    let fin = false;
    const land = () => { if (fin) return; fin = true; put(end.xy[0], end.xy[1], s1, r1); node.classList.remove('fly'); };
    setTimeout(() => { if (!fin && node.isConnected) { land(); if (hitNode) kfTumble(hitNode, hitFrom, hitEnd, stage, sv); } }, total + 400); /* Bildtakt gedrosselt: trotzdem sauber ankommen */
    const frame = (now) => {
      if (!node.isConnected || fin) return;
      if (t0 === null) t0 = now; const tt = Math.min(1, (now - t0) / total);
      const seg = Math.min(segs - 1, Math.floor(tt * segs)), lt = kfEase(tt * segs - seg), [x1, y1] = pts[seg], [x2, y2] = pts[seg + 1];
      const arc = Math.sin(lt * Math.PI), dir = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI + 90;
      const base = r0 + (r1 - r0) * tt, d = ((dir - base) % 360 + 540) % 360 - 180;
      put(x1 + (x2 - x1) * lt, y1 + (y2 - y1) * lt - arc * 16, s0 + (s1 - s0) * tt + arc * 0.12, base + d * 0.3 * arc);
      if (tt < 1) return requestAnimationFrame(frame);
      land();
      if (m.to === KF_HOME) { kfBurst(stage, sv, end.xy, 'gold'); kfToast(stage, 'Heimgekehrt!'); }
      else if (KF_ROS.includes(m.to)) { kfBloomAt(sv, kCell(pl, m.to)); kfBurst(stage, sv, end.xy); kfToast(stage, m.again ? 'Noch einmal!' : 'Blüte!'); }
      if (hitNode) kfTumble(hitNode, hitFrom, hitEnd, stage, sv);
    };
    requestAnimationFrame(frame);
  }
  function kfTumble(node, from, end, stage, sv) {
    kfBurst(stage, sv, from, 'red'); kfToast(stage, 'Zurück ins Nest!', 'soft');
    node.parentNode.appendChild(node); node.classList.add('fly');
    const dur = 700; let t0 = null, fin = false;
    const land = () => { fin = true; node.classList.remove('fly'); node.setAttribute('transform', 'translate(' + end.xy[0] + ' ' + end.xy[1] + ') rotate(' + end.rot + ') scale(' + end.s + ')'); };
    setTimeout(() => { if (!fin) land(); }, dur + 400);
    const frame = (now) => {
      if (!node.isConnected || fin) return; if (t0 === null) t0 = now; const t = Math.min(1, (now - t0) / dur), e = kfEase(t);
      const x = from[0] + (end.xy[0] - from[0]) * e + Math.sin(t * 9) * 7 * (1 - t), y = from[1] + (end.xy[1] - from[1]) * e - Math.sin(t * Math.PI) * 30;
      node.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + (t * 540 + end.rot * t).toFixed(0) + ') scale(' + (0.62 + (end.s - 0.62) * e).toFixed(3) + ')');
      if (t < 1) requestAnimationFrame(frame); else land();
    };
    requestAnimationFrame(frame);
  }
  function kfBloomAt(sv, cell) {
    const u = sv.querySelector('[data-ros="' + cell[0] + ',' + cell[1] + '"]'); if (!u || !u.animate) return;
    u.animate([{ transform: 'scale(1) rotate(0deg)' }, { transform: 'scale(1.3) rotate(22deg)', offset: 0.35 }, { transform: 'scale(1) rotate(45deg)' }], { duration: 1100, easing: 'cubic-bezier(.2,1.4,.4,1)' });
  }
  function kfToast(stage, t, soft) {
    const e = stage && stage.querySelector('.kf-toast'); if (!e) return;
    e.textContent = t; e.classList.toggle('soft', !!soft); e.classList.remove('show'); void e.offsetWidth; e.classList.add('show');
    clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('show'), 1400);
  }
  /* Blütenstaub: ruhig schwebende Lichtpunkte + Aufstieben bei Landung. Läuft nur, solange das Brett sichtbar ist. */
  function kfFxStart(stage) {
    const cv = stage.querySelector('.kf-fx'); if (!cv) return;
    const fx = { cv, ctx: cv.getContext('2d'), dots: [], sparks: [], w: 0, h: 0 };
    const fit = () => { const r = stage.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); fx.w = r.width; fx.h = r.height; cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); fx.ctx.setTransform(d, 0, 0, d, 0, 0); };
    fit();
    const old = kfFx; if (old) { fx.dots = old.dots; } // Staub bleibt beim Neuzeichnen, wo er war
    if (!fx.dots.length) for (let i = 0; i < 26; i++) fx.dots.push({ x: Math.random() * fx.w, y: Math.random() * fx.h, r: 0.6 + Math.random() * 1.6, v: 0.06 + Math.random() * 0.2, p: Math.random() * 6.28 });
    kfFx = fx; if (!kfMotion()) return;
    const draw = () => {
      if (kfFx !== fx || !cv.isConnected) return;
      const c = fx.ctx; c.clearRect(0, 0, fx.w, fx.h);
      for (const d of fx.dots) { d.p += 0.01; d.y -= d.v; d.x += Math.sin(d.p) * 0.25; if (d.y < -4) { d.y = fx.h + 4; d.x = Math.random() * fx.w; } c.beginPath(); c.arc(d.x, d.y, d.r, 0, 6.28); c.fillStyle = 'rgba(255,220,150,' + (0.14 + 0.2 * Math.pow(Math.sin(d.p * 2), 2)).toFixed(3) + ')'; c.fill(); }
      fx.sparks = fx.sparks.filter((s) => s.life > 0);
      for (const s of fx.sparks) { s.x += s.vx; s.y += s.vy; s.vy += 0.05; s.vx *= 0.985; s.life -= 0.018; c.beginPath(); c.arc(s.x, s.y, s.r * s.life + 0.3, 0, 6.28); c.fillStyle = 'rgba(' + s.c + ',' + s.life.toFixed(3) + ')'; c.fill(); }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }
  function kfBurst(stage, sv, xy, tone) {
    const fx = kfFx; if (!fx || !kfMotion()) return; const m = sv.getScreenCTM(), sr = stage.getBoundingClientRect(); if (!m) return;
    const x = m.a * xy[0] + m.e - sr.left, y = m.d * xy[1] + m.f - sr.top, col = tone === 'red' ? '255,140,110' : tone === 'gold' ? '255,215,120' : '255,226,150';
    for (let i = 0; i < 34; i++) { const a = Math.random() * 6.28, sp = 1 + Math.random() * 3.2; fx.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2, life: 1, r: 1 + Math.random() * 2.2, c: col }); }
  }

  /* ---------- Bildschirm ---------- */
  const RENDER = { koenig: koenigRender, raupe: raupeRender, wiese: wieseRender, wuerfel: wuerfelRender, beete: beeteRender, wanderzug: wanderRender, quiz: quizRender, wer: werRender, kenn: kennRender };
  let curId = null, wantOpen = null;
  function waitHtml(g) { if (g.unsent) return '<div class="g2-wait">📡 Dein Zug wird gesendet …</div>'; /* 3.71.3 */ return Date.now() - (liveSeen[g.id] || 0) < 120000 ? '<div class="g2-wait g2-live"><span class="g2-livedot"></span>' + esc(you()) + ' spielt gerade – du schaust live zu</div>' : '<div class="g2-wait">⏳ ' + esc(you()) + ' ist dran. Du bekommst Bescheid.</div>'; }
  function open(id) {
    const g = store()[id]; if (!g) return;
    if (g.ab) { const r = g.dup && relayRun(g.kind); if (r) return open(r.id); L.toast(KINDS[g.kind].icon + ' Dieses Spiel wurde beendet'); return; } /* 3.48.3: altes Doppel → laufendes Spiel */
    curId = id;
    (S().inbox || []).forEach((m) => { if (m.t === 'spiel' && m.gid === id) m.read = true; }); L.save();
    let el = $('g2Screen');
    if (!el) { el = document.createElement('div'); el.id = 'g2Screen'; el.className = 'g2'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.appendChild(el); document.documentElement.classList.add('cam-open'); }
    if (g.unsent && g.mode === 'relay') { g.n--; g.unsent = false; commit(g); }
    render(); if (P()) P().renderAll();
    liveStart(g);
  }
  function render() {
    const el = $('g2Screen'); if (!el) return; const g = store()[curId]; if (!g) return close();
    const K = KINDS[g.kind]; ensureDefs(); el.dataset.gid = g.id;
    el.innerHTML = '<div class="g2-top"><button type="button" class="icon-btn" data-x aria-label="Schließen – später weiterspielen" title="Schließen – später weiterspielen">✕</button><span class="g2-title">' + esc(K.title) + '</span><button type="button" class="icon-btn" data-menu aria-label="Spiel-Menü: So geht’s, neu starten, beenden" title="Spiel-Menü">⋯</button></div>' +
      (g.prize ? '<div class="g2-prizebar">🎁 Einsatz: ' + esc(g.prize) + '</div>' : '') + '<div class="g2-body g2-' + g.kind + '"></div>';
    el.querySelector('[data-x]').onclick = close;
    el.querySelector('[data-menu]').onclick = () => menu(g);
    RENDER[g.kind](g, el.querySelector('.g2-body'));
    if (!(S().g2help || {})[g.kind] && !el.querySelector('.g2-hand')) helpShow(g.kind);
  }
  function close() { const g = store()[curId]; liveStop(g); clearTimeout(kfTimer); const el = $('g2Screen'); if (el) el.remove(); document.documentElement.classList.remove('cam-open'); curId = null; refreshOutside(); }

  /* ---------- Live zuschauen (3.47.0) ----------
     Wer ein Spiel über zwei Handys offen hat, meldet das still an (op 'watch', alle 60 s erneuert, beim Schließen 'unwatch').
     Solange der Schatz zuschaut, geht jeder Wurf und jeder Einzelzug als stille Nachricht (op 'live') hinterher.
     Bei offenem Spiel holt die App alle 2,5 s ab. Live-Nachrichten tragen die alte Zugnummer n – ältere Versionen verwerfen sie still. */
  const liveSeen = {}; let liveChain = Promise.resolve(), pollT = null, watchT = null, liveQ = [], liveBusy = false;
  function sendQuiet(g, op, ev) { if (g.mode !== 'relay' || !on() || !ours(g)) return; const pr = g.pair; const o = { t: 'spiel', k: g.kind, id: g.id, n: g.n, st: op === 'live' ? JSON.parse(JSON.stringify(g.st)) : {}, turn: g.turn, op, live: true }; /* 3.47.1: Kopie – sonst tragen alle wartenden Nachrichten schon den Endstand */ if (ev) o.ev = ev;
    /* Nachbesserung 6: Eine wartende Sendung bleibt an die Verbindung gebunden, für die sie entstand – wechselt die Verbindung, bevor sie
       an der Reihe ist, fällt sie weg (geprüft unmittelbar vor dem Senden) */
    if (op !== 'live') { liveChain = liveChain.then(() => { if (curPair() === pr) return P().send(o); }).catch(() => {
      /* 3.81.1: Ging „schaue zu“ verloren, sah man ohne Echtzeit bis zur nächsten Meldung (30 s) keine Würfe – nach 3 s einmal nachholen */
      if (op === 'watch' && !ev) setTimeout(() => { if (curId === g.id && live2(g) && document.visibilityState === 'visible') sendQuiet(g, 'watch', 1); }, 3000); }); return; }
    livePending = { o, pr }; livePump(); }
  /* 3.47.1: Live-Stände nie stapeln – höchstens einer unterwegs, einer wartet (der neueste); bei langsamem Netz entfallen Zwischenstände statt nachzuhängen */
  let livePending = null, liveSending = false;
  async function livePump() { if (liveSending || !livePending) return; liveSending = true; const x = livePending; livePending = null; if (curPair() === x.pr) { try { await P().send(x.o); } catch (e) {} } liveSending = false; livePump(); }
  function liveSend(g, ev) {
    if (!g || g.mode !== 'relay' || g.turn === 'done' || !ours(g)) return;
    if (E() && E().partnerOnline()) { E().live(liveObj(g, 'live', ev)); return; } /* 3.66.0: Schnellspur – kommt sofort an, ohne „Zuschauen“-Meldung */
    if (g.watchUntil > Date.now()) sendQuiet(g, 'live', ev);
  }
  function liveStart(g) {
    liveStop(null); if (!g || g.mode !== 'relay' || g.turn === 'done' || !on()) return;
    if (E()) E().start(); /* 3.66.0 */
    if (!annP[g.id]) sendQuiet(g, 'watch'); /* 3.48.3: läuft die Ankündigung noch, meldet announce() das Zuschauen danach */ watchT = setInterval(() => { const x = store()[curId]; if (x && x.turn !== 'done' && document.visibilityState === 'visible') sendQuiet(x, 'watch'); }, 30000); /* 3.71.3: alle 30 s statt 60 s – geht eine Meldung verloren, reißt das Live-Zuschauen nicht ab */
    let tick = 0; pollT = setInterval(() => { const x = store()[curId]; if (!x || x.turn === 'done') return; if (E() && E().partnerOnline() && (++tick % 3)) return; /* 3.66.0: mit Echtzeit seltener – 3.71.3: nur wenn BEIDE Handys in Echtzeit verbunden sind, und dann alle 7,5 s statt 20 s. Vorher holte ein Handy mit eigener Echtzeit nur alle 20 s ab, auch wenn die Echtzeit des Schatzes ausgefallen war: Würfe kamen nicht, der Zugwechsel bis zu 20 s zu spät */ if (document.visibilityState === 'visible') P().pull(true, true); }, 2500);
    P().pull(true, true);
  }
  function liveStop(g) { if (E() && g !== null) E().stop(); if (pollT) clearInterval(pollT); if (watchT) clearInterval(watchT); pollT = watchT = null; if (g && g.mode === 'relay' && g.turn !== 'done') sendQuiet(g, 'unwatch'); }
  document.addEventListener('visibilitychange', () => { const g = store()[curId]; if (!g || g.mode !== 'relay' || g.turn === 'done') return; sendQuiet(g, document.visibilityState === 'visible' ? 'watch' : 'unwatch'); if (document.visibilityState === 'visible') P().pull(true, true); });
  async function liveGot(obj) {
    const g = store()[obj.id]; if (!g || g.mode !== 'relay' || g.kind !== obj.k) return false;
    if (obj.op === 'watch') { g.watchUntil = Date.now() + 95000; if (curId === g.id && myTurn(g)) liveSend(g, 'sync'); return false; }
    if (obj.op === 'unwatch') { g.watchUntil = 0; return false; }
    /* op 'live': nur Vorschau des laufenden Zugs, nur bei offenem Spiel, nie während man selbst dran ist */
    if (obj.n !== g.n || curId !== g.id || myTurn(g) || g.turn === 'done') return false;
    liveSeen[g.id] = Date.now(); liveQ.push({ id: g.id, n: obj.n, st: obj.st, ev: obj.ev });
    if (liveQ.length > 3) liveQ.splice(0, liveQ.length - 3); /* hängt die Anzeige hinterher: ältere Zwischenschritte überspringen */
    livePlay(); return false;
  }
  /* 3.47.1: Zwischenschritte nacheinander zeigen, ohne das Abholen aufzuhalten (der echte Zugwechsel kommt sofort durch) */
  function livePlay() {
    if (liveBusy) return; const it = liveQ.shift(); if (!it) return;
    const g = store()[it.id];
    if (!g || it.n !== g.n || curId !== g.id || myTurn(g) || g.turn === 'done') return livePlay();
    liveBusy = true; g.st = it.st; if (it.ev === 'roll') rolledAt = Date.now();
    render(); if (it.ev === 'roll' || it.ev === 'hit') L.haptic(it.ev === 'hit' ? 20 : 6);
    setTimeout(() => { liveBusy = false; livePlay(); }, it.ev === 'roll' ? 700 : 400);
  }
  /* Spiel-Menü: So geht’s · Neu starten · Spiel beenden (3.34.0) */
  function menu(g) {
    const el = $('g2Screen'); if (!el) return; const K = KINDS[g.kind], done = g.turn === 'done';
    const ov = document.createElement('div'); ov.className = 'g2-hand g2-menu';
    const relay = g.mode === 'relay' && g.n > 0 && !done;
    const main = () => {
      ov.innerHTML = '<div class="g2-help-card"><h2>' + K.icon + ' ' + esc(K.title) + '</h2><div class="g2-mlist">' +
        '<button type="button" class="pill-btn" data-m="help">❓ So geht’s</button>' +
        '<button type="button" class="pill-btn" data-m="new">🔄 ' + (done ? 'Neues Spiel' : 'Neu starten') + '</button>' +
        (done ? '' : '<button type="button" class="pill-btn" data-m="end">🏳️ Spiel beenden</button>') +
        '<button type="button" class="pill-btn ghost" data-m="back">Weiterspielen</button></div>' +
        '<p class="g2-mhint">✕ oben links schließt nur – das Spiel wartet dann auf euch.</p></div>';
      ov.querySelector('[data-m="help"]').onclick = () => { ov.remove(); helpShow(g.kind); };
      ov.querySelector('[data-m="back"]').onclick = () => ov.remove();
      ov.querySelector('[data-m="new"]').onclick = () => done ? (ov.remove(), restart(g)) : ask('new');
      const e = ov.querySelector('[data-m="end"]'); if (e) e.onclick = () => ask('end');
    };
    const ask = (what) => {
      const isNew = what === 'new';
      ov.innerHTML = '<div class="g2-help-card"><div class="g2-big">' + (isNew ? '🔄' : '🏳️') + '</div><h2>' + (isNew ? 'Neu starten?' : 'Spiel beenden?') + '</h2>' +
        '<p>Der jetzige Spielstand geht verloren' + (g.prize ? ', der Einsatz verfällt' : '') + '.' + (relay ? ' ' + esc(you()) + ' bekommt Bescheid.' : '') + '</p>' +
        '<div class="g2-mlist"><button type="button" class="pill-btn primary" data-yes>' + (isNew ? 'Ja, neu starten' : 'Ja, beenden') + '</button><button type="button" class="pill-btn ghost" data-no>Zurück</button></div></div>';
      ov.querySelector('[data-no]').onclick = main;
      ov.querySelector('[data-yes]').onclick = () => { ov.remove(); abort(g, isNew ? () => restart(g) : null); };
    };
    main(); el.appendChild(ov);
  }
  /* Beenden: an einem Handy einfach weg; über zwei Handys bekommt der Schatz ein „beendet“ (Zugnummer weit vorn, damit es sicher ankommt) */
  async function abort(g, then) {
    const sendIt = g.mode === 'relay' && g.n > 0 && g.turn !== 'done', tell = sendIt && ours(g); /* Nachbesserung 5 */
    C('g2_abort:' + g.kind + ':' + g.mode);
    if (sendIt) {
      g.ab = true; g.finished = true; g.turn = 'done'; g.winner = null; g.n += 100; g.updated = Date.now(); L.save();
      if (tell) {
        try { await sendGame(g, { t: 'spiel', k: g.kind, id: g.id, n: g.n, st: g.st, turn: 'done', prize: g.prize, winner: null, op: 'move', ab: 1 }); }
        catch (e) { L.toast('Konnte ' + you() + ' nicht Bescheid geben – bei dir ist das Spiel beendet'); }
      }
    } else delete store()[g.id];
    (S().inbox || []).forEach((m) => { if (m.t === 'spiel' && m.gid === g.id) m.read = true; });
    L.save(); close();
    if (then) then(); else L.toast(KINDS[g.kind].icon + ' Spiel beendet');
  }
  /* Neu starten: gleiche Spielweise und gleicher Einsatz, ohne erneutes Auswählen */
  function restart(g) {
    const mode = g.mode === 'relay' && !on() ? 'pass' : g.mode;
    /* 3.48.3: hat der Schatz schon neu gestartet, spielt ihr das – kein zweites */
    const r = mode === 'relay' ? relayRun(g.kind) : null; if (r && r.id !== g.id) { open(r.id); L.toast(KINDS[g.kind].icon + ' ' + you() + ' hat schon ein neues Spiel gestartet'); return; }
    const n = { id: uid('s'), kind: g.kind, mode, mine: true, me: 'a', turn: 'a', n: 0, prize: g.prize || '', created: Date.now(), updated: Date.now(), st: null };
    if (mode === 'relay') n.pair = curPair(); /* Nachbesserung 5 */
    INIT[g.kind](n); store()[n.id] = n; L.save(); C('g2_new:' + g.kind + ':' + mode + ':restart');
    if (g.turn === 'done' && g.mode === 'pass') delete store()[g.id];
    open(n.id);
    if (n.mode === 'relay') { if (n.turn !== n.me) commit(n, { toast: KINDS[g.kind].icon + ' ' + you() + ' beginnt' }); else announce(n); }
  }
  /* An einem Handy: Übergabe-Hinweis, damit die andere Person nicht ins Versteck schaut */
  function handover(g, p, soft) {
    const el = $('g2Screen'); if (!el) return;
    const ov = document.createElement('div'); ov.className = 'g2-hand';
    ov.innerHTML = '<div class="g2-help-card"><div class="g2-hand-who"><span class="g2-dot big" style="background:' + PC[p].main + '"></span></div><h2>' + esc(nameOf(g, p)) + ' ist dran</h2><p>' + (soft ? 'Handy rüberreichen.' : 'Handy rüberreichen – und nicht spicken!') + '</p><button type="button" class="pill-btn primary">Bin bereit</button></div>';
    el.appendChild(ov); ov.querySelector('button').onclick = () => ov.remove();
  }

  /* ---------- Nachrichten vom Schatz ---------- */
  /* 3.75.0 (Fachprüfung 17.12.2026, B5): Spielstände des Schatzes werden angezeigt, teils direkt als HTML. Echte Spielstände
     bestehen nur aus Zahlen, Ja/Nein, Listen, Objekten und kurzen Wörtern (Raupe: nur Buchstaben). Eine Nachricht mit Zeichen,
     aus denen sich HTML bauen ließe, mit fremder Spielart oder ungewöhnlicher Kennung wird verworfen statt angezeigt. */
  const BAD_KEY = /^(__proto__|constructor|prototype)$/, BAD_STR = /[<>"'`&\\]/, GID_RE = /^[A-Za-z0-9_-]{1,40}$/;
  function stOk(v, depth, cnt) {
    if (v === null || typeof v === 'boolean') return true;
    if (typeof v === 'number') return Number.isFinite(v);
    if (typeof v === 'string') return v.length <= 64 && !BAD_STR.test(v);
    if (typeof v !== 'object' || depth > 8 || ++cnt.n > 4000) return false;
    if (Array.isArray(v)) return v.length <= 400 && v.every((x) => stOk(x, depth + 1, cnt));
    if (Object.getPrototypeOf(v) !== Object.prototype) return false;
    return Object.keys(v).every((k) => k.length <= 32 && !BAD_KEY.test(k) && !BAD_STR.test(k) && stOk(v[k], depth + 1, cnt));
  }
  function msgOk(obj) {
    return !!obj && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(KINDS, obj.k) && typeof obj.id === 'string' && GID_RE.test(obj.id) &&
      Number.isInteger(obj.n) && obj.n >= 0 && obj.n < 1e7 && !!obj.st && typeof obj.st === 'object' && !Array.isArray(obj.st) && stOk(obj.st, 0, { n: 0 });
  }
  function received(obj, created) {
    if (!msgOk(obj)) return false;
    const g0 = store()[obj.id]; if (g0 && g0.mode === 'relay' && !ours(g0)) return false; /* Nachbesserung 5: Spiel einer anderen Verbindung */
    if (obj.op === 'watch' || obj.op === 'unwatch' || obj.op === 'live') return liveGot(obj);
    if (store()[obj.id]) liveSeen[obj.id] = 0;
    liveQ = liveQ.filter((x) => x.id !== obj.id);
    const gs = store(); let g = gs[obj.id];
    if (g && g.kind !== obj.k) return false; /* 3.75.0: fremde Spielart unter bekannter Kennung */
    /* 3.48.3: Der Schatz hat ein doppeltes Spiel aufgeräumt – hier ebenfalls still beenden (fertige Spiele behalten ihr Ergebnis) */
    if (obj.dup) {
      if (g && live2(g)) {
        g.ab = true; g.dup = 1; g.finished = true; g.turn = 'done'; g.winner = null; g.n = Math.max(g.n, obj.n); g.updated = Date.now(); markRead(g.id); L.save();
        if (curId === g.id) { close(); const k = relayRun(g.kind);
          /* 3.71.3: Kam die Aufräum-Meldung (Echtzeit) vor dem neuen Spiel (Postfach) an, stand man ohne Spiel da. Jetzt: sofort abholen und das gemeinsame Spiel öffnen, sobald es da ist. */
          if (k) open(k.id); else { const wo = wantOpen = { kind: g.kind, until: Date.now() + 30000 }; if (P()) P().pull(true, true);
            const iv = setInterval(() => { if (wantOpen !== wo || Date.now() > wo.until) return clearInterval(iv); const k2 = relayRun(wo.kind); if (k2) { clearInterval(iv); wantOpen = null; if (!curId) open(k2.id); return; } if (P()) P().pull(true, true); }, 2000); }
          L.toast(KINDS[g.kind].icon + ' ' + you() + ' hat gleichzeitig gestartet – ihr spielt zusammen in einem Spiel'); }
        if (G()) G().renderHub();
      }
      return false;
    }
    const fresh = !g;
    /* 3.71.3 Königsflug: Zwischenstand im selben Zug (Blüte → noch einmal würfeln) übernehmen, auch wenn er nicht live ankam – z. B. nach Bildschirm aus und wieder an */
    if (g && obj.n === g.n && g.kind === 'koenig' && live2(g) && !myTurn(g) && !g.kfPending && !obj.ab && obj.turn === g.turn && obj.st && Number.isInteger(obj.st.seq) && obj.st.seq > ((g.st && g.st.seq) || 0)) {
      g.st = obj.st; g.updated = Date.now(); L.save(); if (curId === g.id) render(); return false;
    }
    if (!g) { if (obj.op !== 'new') return false; g = gs[obj.id] = { id: obj.id, kind: obj.k, mode: 'relay', pair: curPair(), mine: false, me: 'b', turn: 'a', n: 0, prize: String(obj.prize || '').slice(0, 60), created: created || Date.now(), updated: Date.now(), st: null }; }
    if (obj.n <= g.n) return false; // schon bekannt
    g.st = obj.st; g.n = obj.n; g.turn = ['a', 'b', 'done'].includes(obj.turn) ? obj.turn : g.turn; g.winner = ['a', 'b', 'draw'].includes(obj.winner) ? obj.winner : null; /* 3.75.0: nur bekannte Werte */ g.updated = Date.now();
    if (obj.ab) { g.ab = true; g.finished = true; g.turn = 'done'; g.winner = null; }
    g.unsent = false; /* 3.71.3: der Schatz ist schon weiter – ein liegengebliebener eigener Zug ist angekommen (Echtzeit) */
    /* 3.48.3: Gleichzeitig gestartet? Auf beiden Handys gewinnt das neuere Spiel. Ist das eingehende das ältere, endet es hier still. */
    let swap = false;
    if (fresh && live2(g)) {
      const d = dedupe(g.kind);
      if (d.keep && d.keep.id !== g.id) { if (G()) G().renderHub(); return true; }
      swap = d.retired.some((x) => x.id === curId);
    }
    const K = KINDS[g.kind], name = you();
    const text = g.ab ? K.icon + ' ' + name + ' hat ' + K.title + ' beendet' : g.turn === 'done' ? K.icon + ' ' + K.title + ': Spiel vorbei' : swap ? K.icon + ' ' + name + ' hat gleichzeitig gestartet – ihr spielt jetzt dieses Spiel' : g.turn === g.me ? K.icon + ' ' + name + ': ' + K.title + ' – du bist dran' : fresh ? K.icon + ' ' + name + ' hat ' + K.title + ' gestartet' : K.icon + ' ' + K.title + ': ' + name + ' hat gezogen';
    const s = S(); if (!s.inbox) s.inbox = []; s.inbox = s.inbox.filter((m) => !(m.t === 'spiel' && m.gid === g.id));
    s.inbox.push({ id: uid('m'), t: 'spiel', gid: g.id, text, at: created || Date.now(), read: false });
    L.toast(text); L.save();
    const want = fresh && wantOpen && wantOpen.kind === g.kind && Date.now() < wantOpen.until && live2(g) && !curId; if (fresh && wantOpen && wantOpen.kind === g.kind) wantOpen = null;
    if (swap || want) open(g.id);
    else if (curId === g.id) { if (g.ab) close(); else { render(); if (g.turn === 'done') finish(g); } }
    if (G()) G().renderHub();
    return true;
  }

  /* ---------- Einbindung in die Sammlung und den Status ---------- */
  function activity() {
    if (!on()) return [];
    return Object.values(store()).filter((g) => g.mode === 'relay' && g.turn === g.me && Date.now() - g.updated < 21 * 864e5).map((g) => ({ kind: 'turn', game: true, id: g.id, icon: KINDS[g.kind].icon, title: KINDS[g.kind].title, open: () => open(g.id) }));
  }
  function tileFor(kind) {
    const K = KINDS[kind]; const gs = Object.values(store()).filter((g) => g.kind === kind && g.turn !== 'done').sort((a, b) => b.updated - a.updated);
    const turn = gs.find((g) => g.mode === 'relay' && g.turn === g.me), wait = gs.find((g) => g.mode === 'relay' && g.turn !== g.me), pass = gs.find((g) => g.mode === 'pass');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'deck' + (turn ? ' st-turn' : '');
    const chip = turn ? '<span class="chip-st turn">Du bist dran</span>' : wait ? '<span class="chip-st wait">' + esc(you()) + ' ist dran</span>' : ''; /* 3.43.0: überall dieselben drei Zustände */
    b.innerHTML = '<span class="d-ico">' + K.icon + '</span><div class="d-body"><div class="d-title">' + esc(K.title) + '</div>' + (chip || '<div class="d-sub">' + esc(K.sub) + '</div>') + '</div><span class="d-go">›</span>';
    b.onclick = () => newGame(kind); /* 3.48.3: newGame öffnet ein laufendes Spiel über zwei Handys (dran oder zuschauen), sonst die Auswahl */
    return b;
  }
  function addTiles() {
    const box = $('spieleList'); if (!box || box.querySelector('[data-g2]')) return;
    const heads = Array.from(box.querySelectorAll('.hub-h')); const h = heads.find((x) => /Duell|Gegeneinander/.test(x.textContent)); if (!h) return;
    const next = heads[heads.indexOf(h) + 1] || null;
    const frag = document.createDocumentFragment(); ['koenig', 'wanderzug', 'kenn', 'quiz', 'wiese', 'raupe', 'wuerfel', 'beete'].forEach((k) => { const t = tileFor(k); t.setAttribute('data-g2', k); frag.appendChild(t); });
    box.insertBefore(frag, next);
    const w = tileFor('wer'); w.setAttribute('data-g2', 'wer'); box.insertBefore(w, next ? next.nextSibling : null); /* 3.73.0: erstes Spiel unter „Miteinander“ */
  }
  function hook() {
    const g = G(); if (!g || g.__g2) return; g.__g2 = true;
    const act = g.activity, hub = g.renderHub;
    g.activity = () => act().concat(activity());
    g.renderHub = () => { hub(); addTiles(); };
    /* spiele.js zeichnet die Sammlung auch intern neu – danach die neuen Kacheln wieder einsetzen */
    const box = $('spieleList'); if (box && window.MutationObserver) new MutationObserver(() => { if (!box.querySelector('[data-g2]')) addTiles(); }).observe(box, { childList: true });
    g.renderHub();
  }
  if (P()) {
    P().on('spiel', received);
    P().inboxType('spiel', { icon: '🎲', meta: 'Spiel – antippen', open: (m) => open(m.gid) });
  }
  /* 3.66.0: Nachrichten aus der Echtzeit-Verbindung laufen durch dieselbe Prüfung wie die aus dem Postfach */
  const snapN = {};
  if (E()) {
    E().onMsg((obj, meta) => {
      if (!obj || obj.t !== 'spiel') return;
      const known = !!store()[obj.id];
      if (meta.snap) { snapN[obj.id] = Math.max(snapN[obj.id] || 0, obj.n || 0); if (!known) recoverGame(obj, meta.own); else if (!meta.own) received(obj); return; }
      received(obj);
    });
    /* Der Raum kennt von einem Spiel nichts oder nur einen älteren Stand (Zug fiel in ein Funkloch): eigenen Stand nachlegen – nie einen älteren darüber */
    E().onReady(() => {
      Object.values(store()).forEach((g) => { if (g.mode === 'relay' && ours(g) && live2(g) && g.n > 0 && !g.unsent && (snapN[g.id] || 0) < g.n) E().keep(g.id, { t: 'spiel', k: g.kind, id: g.id, n: g.n, st: clone(g.st), turn: g.turn, prize: g.prize, winner: g.winner || null, op: 'move', by: g.me }); });
      Object.keys(snapN).forEach((k) => delete snapN[k]); retryUnsent();
    });
  }
  /* 3.48.3: beim Start aufräumen, was ältere Versionen doppelt angelegt haben: je Spielart bleibt das neueste Spiel über zwei Handys
     (auf beiden Handys dasselbe) und das zuletzt gespielte an einem Handy */
  (function tidy() {
    try {
      let ch = false;
      Object.keys(KINDS).forEach((k) => {
        if (on() && dedupe(k).retired.length) ch = true;
        Object.values(store()).filter((x) => x.kind === k && x.mode === 'pass' && x.turn !== 'done').sort((a, b) => b.updated - a.updated).slice(1).forEach((x) => { delete store()[x.id]; ch = true; });
      });
      if (ch) L.save();
    } catch (e) {}
  })();
  const style = document.createElement('style'); style.textContent = CSS(); document.head.appendChild(style);
  hook();
  window.LZG2 = { g2kGot, askKinds, helpShow, die3d, bfly, PC, newGame, open, games: store, received, pairEnded, legal, movesFor, apply, bgStart, catScore, KINDS, PRIZES,
    kf: { start: kfStart, roll: kfRoll, moves: kfMoves, apply: kfApply, sum: kfSum, home: kfHome } /* 3.69.0: Testhilfe Königsflug */ };

  function CSS() { return `
.g2 { position:fixed; inset:0; z-index:84; background:radial-gradient(120% 80% at 50% 0%, #2a1230 0%, var(--bg0, #1a0a1e) 60%); color:var(--text); overflow-y:auto; padding:calc(8px + env(safe-area-inset-top)) 12px calc(24px + env(safe-area-inset-bottom)); }
.g2-top { display:flex; align-items:center; justify-content:space-between; gap:8px; margin:0 auto 8px; max-width:520px; }
.g2-top .icon-btn { width:44px; height:44px; font-size:18px; }
.g2-title { font-family:var(--serif); font-size:22px; letter-spacing:.2px; }
.g2-prizebar { text-align:center; font-size:15px; font-weight:700; color:#ffe2a8; background:linear-gradient(90deg, rgba(242,193,78,.12), rgba(232,70,124,.12)); border:1px solid rgba(242,193,78,.35); border-radius:14px; padding:6px 10px; margin:0 auto 10px; max-width:420px; }
.g2-body { max-width:520px; margin:0 auto; }
.g2-p { font-size:17px; line-height:1.45; margin:6px 0 10px; color:var(--text-soft); }
.g2-wait { text-align:center; font-size:17px; font-weight:700; color:var(--accent-2); margin:14px 0; }
.g2-live { display:flex; align-items:center; justify-content:center; gap:8px; }
.g2-livedot { width:10px; height:10px; border-radius:50%; background:#ff4d6d; box-shadow:0 0 0 0 rgba(255,77,109,.6); animation:g2pulse 1.4s infinite; flex:none; }
@keyframes g2pulse { 0% { box-shadow:0 0 0 0 rgba(255,77,109,.6); } 70% { box-shadow:0 0 0 9px rgba(255,77,109,0); } 100% { box-shadow:0 0 0 0 rgba(255,77,109,0); } }
@media (prefers-reduced-motion: reduce) { .g2-livedot { animation:none; } }
.g2-hint { display:block; font-size:15px; color:var(--text-muted); margin-top:4px; }
#g2Pair { margin-top:8px; }
.g2-run { display:flex; flex-direction:column; gap:8px; }
.g2-run .pill-btn { width:100%; justify-content:flex-start; text-align:left; }
.g2-newh { display:block; font-weight:700; margin:4px 0 6px; }
.g2-pls { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin:2px 0 12px; }
.g2-pl { display:flex; align-items:center; gap:8px; padding:9px 12px; border-radius:16px; background:rgba(255,255,255,.05); border:1px solid rgba(255,255,255,.08); min-width:0; position:relative; transition:all .25s; }
.g2-pl.cur { background:rgba(255,255,255,.1); }
.g2-pl.pa.cur, .g2-pl.cur.pa { border-color:#e8467c; box-shadow:0 0 0 1px #e8467c inset, 0 6px 18px rgba(232,70,124,.25); }
.g2-pl.pb.cur, .g2-pl.cur.pb { border-color:#f2c14e; box-shadow:0 0 0 1px #f2c14e inset, 0 6px 18px rgba(242,193,78,.2); }
.g2-pl.pa, .g2-pl.pb { }
.g2-pls .g2-pl:first-child.cur { border-color:#e8467c; box-shadow:0 0 0 1px #e8467c inset, 0 6px 18px rgba(232,70,124,.25); }
.g2-pls .g2-pl:last-child.cur { border-color:#f2c14e; box-shadow:0 0 0 1px #f2c14e inset, 0 6px 18px rgba(242,193,78,.2); }
.g2-dot { flex:none; width:14px; height:14px; border-radius:50%; box-shadow:0 0 0 3px rgba(255,255,255,.08), inset -2px -2px 3px rgba(0,0,0,.25); }
.g2-dot.big { width:40px; height:40px; display:inline-block; }
.g2-pn { flex:1; min-width:0; font-size:16px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.g2-pl b { margin-left:auto; font-size:16px; white-space:nowrap; flex:none; }
.g2-now { position:absolute; right:10px; top:-9px; font-size:11px; font-weight:800; letter-spacing:.4px; text-transform:uppercase; background:var(--bg0,#1a0a1e); padding:1px 6px; border-radius:8px; color:#fff; }
.g2-hand, .g2-end { position:fixed; inset:0; z-index:86; display:flex; background:rgba(11,4,16,.88); backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); text-align:center; padding:calc(16px + env(safe-area-inset-top)) 16px calc(16px + env(safe-area-inset-bottom)); overflow-y:auto; overscroll-behavior:contain; -webkit-overflow-scrolling:touch; }
.g2-hand > *, .g2-end > * { margin:auto; } /* 3.69.1: zu hohe Karten wurden oben abgeschnitten (mittig per align-items) – jetzt scrollbar */
.g2-hand h2, .g2-end h2 { font-family:var(--serif); font-size:28px; font-weight:400; margin:8px 0; }
.g2-hand p { font-size:17px; color:var(--text-soft); margin-bottom:16px; }
.g2-help-card, .g2-end-card { background:linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.03)), var(--bg1); border:1px solid rgba(255,255,255,.14); border-radius:24px; padding:22px 20px; max-width:380px; width:100%; box-shadow:0 20px 60px rgba(0,0,0,.5); }
.g2-help-b { text-align:left; font-size:16px; line-height:1.5; color:var(--text-soft); margin:6px 0 16px; }
.g2-help-b ol { padding-left:20px; margin:0; } .g2-help-b li { margin:0 0 8px; }
.g2-tip { font-size:15px; background:rgba(242,193,78,.12); border-radius:12px; padding:8px 10px; margin:6px 0 0; }
.g2-big { font-size:54px; }
.g2-mlist { display:flex; flex-direction:column; gap:10px; margin:12px 0 4px; }
.g2-mlist .pill-btn { min-height:50px; font-size:17px; justify-content:center; width:100%; }
.g2-mhint { font-size:14px !important; color:var(--text-muted) !important; margin:10px 0 0 !important; }
.g2-prize { font-size:17px; margin:8px 0 12px; }
.g2-nudge { font-size:16px; color:var(--text-soft); background:var(--glass); border-radius:14px; padding:10px; margin-top:12px; }
/* Raupe */
.rp-svg { width:100%; max-width:420px; display:block; margin:0 auto; }
.rp-seg circle { transition:fill .5s; }
.rp-z { font:700 18px var(--serif, serif); fill:#c9d2f2; animation:rpZ 2.4s ease-in-out infinite; }
@keyframes rpZ { 0% { opacity:0; transform:translateY(6px); } 50% { opacity:1; } 100% { opacity:0; transform:translateY(-10px); } }
.rp-fly { animation:rpFly 2.2s ease-in-out infinite; transform-origin:center; }
@keyframes rpFly { 50% { transform:translateY(-6px) scaleX(.86); } }
.rp-word { display:flex; flex-wrap:wrap; justify-content:center; gap:6px; margin:10px 0 6px; }
.rp-word span { width:28px; height:38px; display:flex; align-items:center; justify-content:center; font-family:var(--serif); font-size:24px; border-radius:8px; background:rgba(255,255,255,.06); border-bottom:3px solid rgba(255,255,255,.25); }
.rp-word span.got { background:rgba(126,207,85,.18); border-bottom-color:#7ccf55; animation:rpPop .3s ease; }
.rp-word span.miss { color:#ff9ec4; }
@keyframes rpPop { 50% { transform:scale(1.15); } }
.rp-keys { display:flex; flex-direction:column; gap:6px; margin-top:8px; }
.rp-keys > div { display:flex; justify-content:center; gap:4px; }
.rp-keys button { flex:1; max-width:34px; height:46px; font-size:17px; font-weight:700; border-radius:9px; border:0; background:linear-gradient(180deg, rgba(255,255,255,.16), rgba(255,255,255,.07)); color:var(--text); box-shadow:0 2px 0 rgba(0,0,0,.35); padding:0; }
.rp-keys button:active { transform:translateY(2px); box-shadow:none; }
.rp-keys button.hit { background:#4e9a35; color:#fff; }
.rp-keys button.miss { opacity:.25; }
/* Wiese */
.ws-head { display:flex; justify-content:space-between; font-size:15px; font-weight:700; margin:8px 2px; color:var(--text-soft); }
.ws-grid { display:grid; grid-template-columns:repeat(8, 1fr); gap:3px; padding:6px; border-radius:16px; background:linear-gradient(160deg, #2f6b27, #1f4a1b); box-shadow:inset 0 2px 8px rgba(0,0,0,.4), 0 8px 24px rgba(0,0,0,.3); }
.ws-grid button { aspect-ratio:1; border:0; border-radius:7px; padding:0; position:relative; overflow:hidden; display:flex; align-items:center; justify-content:center;
  background:radial-gradient(circle at 30% 20%, rgba(255,255,255,.18), transparent 45%), repeating-linear-gradient(100deg, #5fae45 0 3px, #56a33f 3px 6px); box-shadow:inset 0 -3px 0 rgba(0,0,0,.18); }
.ws-grid.live button:not(.hit):not(.miss):active { filter:brightness(1.2); }
.ws-grid button.miss { background:repeating-linear-gradient(100deg, #3c7a2e 0 3px, #367029 3px 6px); box-shadow:inset 0 2px 5px rgba(0,0,0,.35); }
.ws-tuft { width:42%; height:42%; border-radius:50%; border:2px solid rgba(220,255,200,.35); }
.ws-grid button.hit { background:radial-gradient(circle, #fff6fb 0%, #ffd9ea 60%, #f5a9c9 100%); }
.ws-grid button.hit.sunk { background:radial-gradient(circle, #ffffff 0%, #eef9e6 70%, #cfeec0 100%); box-shadow:inset 0 0 0 2px #f2c14e, 0 0 10px rgba(242,193,78,.5); }
.ws-grid button.hit .ws-bf { animation:wsUp .6s ease; filter:drop-shadow(0 2px 2px rgba(0,0,0,.35)); }
@keyframes wsUp { 0% { transform:translateY(10px) scale(.4); opacity:0; } 70% { transform:translateY(-3px) scale(1.1); } }
.ws-bf.ghost { opacity:.55; }
.ws-grid.small { width:72%; margin:0 auto; border-radius:12px; padding:4px; gap:2px; }
/* Würfel */
.d3 { --s:52px; width:var(--s); height:var(--s); perspective:420px; border:0; background:transparent; padding:0; position:relative; flex:none; }
.d3-c { position:absolute; inset:0; transform-style:preserve-3d; transition:transform 1.05s cubic-bezier(.17,.84,.32,1.08); }
.d3-f { position:absolute; inset:0; border-radius:20%; display:grid; grid-template:repeat(3,1fr)/repeat(3,1fr); padding:15%;
  background:radial-gradient(circle at 30% 25%, #ffffff, #f4ede3 55%, #ddd1c0); box-shadow:inset 0 0 0 1px rgba(0,0,0,.06), inset -3px -5px 9px rgba(0,0,0,.14), inset 2px 2px 4px rgba(255,255,255,.9); backface-visibility:hidden; }
.d3-f i { width:68%; height:68%; margin:auto; border-radius:50%; }
.d3-f i.on { background:radial-gradient(circle at 35% 30%, #5a2333, #1d0710 70%); box-shadow:inset 0 1px 1px rgba(0,0,0,.6), 0 1px 0 rgba(255,255,255,.7); }
.d3-f.f1 i.on { background:radial-gradient(circle at 35% 30%, #ff6f9f, #9b0f45 75%); width:84%; height:84%; }
.d3-f.f1 { transform:translateZ(calc(var(--s) / 2)); } .d3-f.f6 { transform:rotateY(180deg) translateZ(calc(var(--s) / 2)); }
.d3-f.f3 { transform:rotateY(90deg) translateZ(calc(var(--s) / 2)); } .d3-f.f4 { transform:rotateY(-90deg) translateZ(calc(var(--s) / 2)); }
.d3-f.f2 { transform:rotateX(90deg) translateZ(calc(var(--s) / 2)); } .d3-f.f5 { transform:rotateX(-90deg) translateZ(calc(var(--s) / 2)); }
.d3::after { content:''; position:absolute; left:8%; right:8%; bottom:-8px; height:8px; border-radius:50%; background:rgba(0,0,0,.35); filter:blur(3px); z-index:-1; }
.d3.held .d3-c { transform-origin:center; }
.d3.held { transform:translateY(-8px); }
.d3.held::before { content:''; position:absolute; inset:-5px; border-radius:16px; box-shadow:0 0 0 2.5px #f2c14e, 0 0 18px rgba(242,193,78,.6); }
.d3-l { position:absolute; left:50%; bottom:-24px; transform:translateX(-50%); font-size:11px; font-weight:800; letter-spacing:.3px; color:#f2c14e; text-transform:uppercase; white-space:nowrap; }
.d3.used { opacity:.35; filter:grayscale(.6); }
.wf-tray { border-radius:22px; padding:18px 10px 12px; margin-bottom:12px; background:radial-gradient(120% 90% at 50% 0%, #1f5a4c, #0d332b 70%); box-shadow:inset 0 3px 12px rgba(0,0,0,.55), inset 0 0 0 6px #5a3417, inset 0 0 0 8px #2b170a, 0 10px 28px rgba(0,0,0,.35); }
.wf-dice { display:flex; justify-content:center; gap:12px; min-height:80px; align-items:center; padding:4px 0 18px; }
.wf-dice .d3 { --s:46px; }
.wf-empty { min-height:70px; display:flex; align-items:center; justify-content:center; color:#cfe9df; font-size:16px; }
.wf-act { display:flex; align-items:center; justify-content:center; gap:12px; }
.wf-n { font-size:14px; font-weight:700; color:#cfe9df; }
.wf-hint { text-align:center; font-size:14px; color:#cfe9df; margin:8px 0 0; }
.wf-card { border-radius:18px; background:#fbf6ec; color:#3a2a22; padding:6px 10px 8px; box-shadow:0 10px 30px rgba(0,0,0,.35); }
.wf-row { display:grid; grid-template-columns:1fr 74px 74px; align-items:center; min-height:44px; border-bottom:1px solid #eadfcd; }
.wf-row > span:not(:first-child) { text-align:center; font-weight:700; font-size:17px; }
.wf-th { min-height:36px; font-size:14px; } .wf-th .pa { color:#c2185b; } .wf-th .pb { color:#a8700f; }
.wf-cat b { display:block; font-size:16px; } .wf-cat small { display:block; font-size:12px; color:#8a7666; }
.wf-row .v.z { color:#b8a898; }
.wf-row .e { opacity:.2; }
.wf-row .opt { min-width:62px; height:36px; border-radius:12px; border:1.5px solid #d8c7ad; background:#fff; color:#3a2a22; font-weight:800; font-size:16px; }
.wf-row .opt.best { border-color:#e8467c; background:#ffe3ee; color:#9b0f45; box-shadow:0 0 0 3px rgba(232,70,124,.18); }
.wf-row .opt.zero { font-size:12px; font-weight:700; color:#8a7666; }
.wf-sum { background:#f3ead9; margin:0 -10px; padding:0 10px; } .wf-sum small { display:block; font-size:12px; color:#8a7666; font-weight:400; }
.wf-sum.big { border-bottom:0; border-radius:0 0 14px 14px; font-size:18px; } .wf-sum.big span { font-weight:800; }
/* Blumenbeete */
.bt-wrap { position:relative; }
.bt-svg { width:100%; max-width:440px; display:block; margin:0 auto; touch-action:manipulation; filter:drop-shadow(0 10px 24px rgba(0,0,0,.35)); }
.bt-gap { stroke:rgba(255,236,200,.5); stroke-width:3.5; stroke-dasharray:2 7; stroke-linecap:round; }
.bt-wrap.intro .bt-gap { animation:btHint 1.6s ease-in-out 3; }
@keyframes btHint { 50% { stroke:rgba(255,236,200,.95); stroke-width:5; } }
.bt-gap.pend { stroke-dasharray:none; stroke-width:9; animation:btPend 1s ease-in-out infinite; }
.bt-gap.pend.p1 { stroke:#e8467c; } .bt-gap.pend.p2 { stroke:#f2c14e; }
@keyframes btPend { 50% { opacity:.45; } }
.bt-fence.last line:nth-child(2) { filter:url(#g2glow); }
.bt-hit { fill:transparent; cursor:pointer; }
.bt-hit:hover { fill:rgba(255,255,255,.06); }
.bt-fl { animation:btGrow .55s cubic-bezier(.2,1.4,.4,1); transform-box:fill-box; transform-origin:center bottom; }
@keyframes btGrow { from { opacity:0; } }
.bt-say { text-align:center; min-height:24px; }
/* Wanderzug */
.wz-wrap { position:relative; }
.wz-svg { width:100%; display:block; filter:drop-shadow(0 12px 26px rgba(0,0,0,.45)); touch-action:manipulation; }
.wz-hit { fill:transparent; cursor:pointer; }
.wz-cnt { font:800 11px system-ui, sans-serif; text-anchor:middle; fill:#fff; paint-order:stroke; stroke:rgba(0,0,0,.6); stroke-width:2.5px; }
.wz-ring { fill:none; stroke:#ffe27a; stroke-width:2.5; filter:url(#g2glow); animation:btPend 1.2s ease-in-out infinite; }
.wz-ring.sel { stroke:#fff; stroke-width:3.2; animation:none; }
.wz-ghost { fill:rgba(255,255,255,.22); stroke:#fff; stroke-width:2; stroke-dasharray:4 3; animation:btPend 1s ease-in-out infinite; }
.wz-tg { filter:brightness(1.35) saturate(1.2); }
.wz-mid { position:absolute; left:52%; right:3.5%; top:50%; transform:translateY(-50%); display:flex; align-items:center; justify-content:center; gap:10px; pointer-events:none; }
.wz-mid .pill-btn { pointer-events:auto; }
.wz-dice { display:flex; gap:7px; } .wz-dice .d3 { --s:34px; } .wz-dice .d3::after { bottom:-6px; }
.wz-ctl { display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:10px; margin:12px 0 2px; min-height:4px; }
.wz-help { text-align:center; font-size:15px; color:var(--text-muted); margin:4px 0; }
@media (prefers-reduced-motion: reduce) { .d3-c { transition:none; } .bt-gap, .wz-ring, .wz-ghost, .rp-z, .rp-fly { animation:none !important; } }
/* ===== Königsflug (3.69.0) ===== */
#g2Screen:has(.g2-koenig) { background:radial-gradient(120% 70% at 22% 6%, rgba(255,196,120,.18), transparent 60%), radial-gradient(90% 60% at 85% 100%, rgba(80,120,255,.14), transparent 65%), radial-gradient(140% 100% at 50% 50%, #1a1838 0%, #0d0f22 55%, #06070f 100%); }
.g2-koenig { display:flex; flex-direction:column; align-items:center; gap:6px; }
.g2-koenig .g2-pls { width:100%; }
.kf-stage { position:relative; width:100%; display:flex; justify-content:center; }
.kf-fx { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; z-index:2; }
.kf-svg { display:block; height:calc(100dvh - 300px); max-height:660px; min-height:380px; width:auto; max-width:100%; border-radius:16px; box-shadow:0 22px 36px rgba(0,0,0,.55), 0 4px 8px rgba(0,0,0,.45); touch-action:manipulation; -webkit-user-select:none; user-select:none; -webkit-tap-highlight-color:transparent; }
.kf-wl, .kf-wr { transform-origin:0 0; }
.kf-halo2 { opacity:0; transition:opacity .3s; }
.kf-p.can .kf-halo2 { opacity:.85; animation:kfHint 1.3s ease-in-out infinite; }
.kf-p.home .kf-halo2 { opacity:.5; }
.kf-p.fly .kf-shd { opacity:.5; }
.kf-p .kf-wl, .kf-p .kf-wr { animation:kfBreathe 5.5s ease-in-out infinite; animation-delay:var(--d, 0s); }
.kf-p.can { cursor:pointer; }
.kf-p.can .kf-wl, .kf-p.can .kf-wr { animation:kfWiggle 1.15s ease-in-out infinite; }
.kf-p.fly .kf-wl, .kf-p.fly .kf-wr { animation:kfFlap .19s ease-in-out infinite alternate; }
@keyframes kfBreathe { 0%, 82%, 100% { transform:scaleX(1); } 88% { transform:scaleX(.42); } 94% { transform:scaleX(.95); } }
@keyframes kfWiggle { 0%, 55%, 100% { transform:scaleX(1); } 68% { transform:scaleX(.5); } 80% { transform:scaleX(1); } 90% { transform:scaleX(.72); } }
@keyframes kfFlap { from { transform:scaleX(1); } to { transform:scaleX(.18); } }
.kf-glow { animation:kfGlow 4.8s ease-in-out infinite; }
@keyframes kfGlow { 0%, 100% { opacity:.22; } 50% { opacity:.55; } }
.kf-ros { transform-box:fill-box; transform-origin:center; }
.kf-tg { cursor:pointer; }
.kf-tg rect { fill:rgba(255,224,138,.22); stroke:#ffd76a; stroke-width:4; animation:kfHint 1.3s ease-in-out infinite; }
.kf-tg.ros rect { stroke:#fff3c4; fill:rgba(255,240,190,.16); }
.kf-tg.hit rect { stroke:#ff9a86; fill:rgba(255,120,100,.14); }
.kf-tg text { font:700 11px system-ui, sans-serif; fill:#fff4d6; text-anchor:middle; paint-order:stroke; stroke:rgba(0,0,0,.6); stroke-width:3px; pointer-events:none; }
.kf-nesthit { fill:rgba(255,224,138,.10); stroke:#ffd76a; stroke-width:3; cursor:pointer; animation:kfHint 1.3s ease-in-out infinite; }
@keyframes kfHint { 0%, 100% { opacity:.6; } 50% { opacity:1; } }
.kf-pre .kf-tg, .kf-pre .kf-msg, .kf-pre .kf-nesthit { opacity:0; }
.kf-pre .kf-tg, .kf-pre .kf-nesthit, .kf-pre .kf-p { pointer-events:none; }
.kf-msg, .kf-nesthit { transition:opacity .3s; }
.kf-tgs { transition:opacity .3s; }
.kf-pre .kf-p.can .kf-halo2 { opacity:0; animation:none; }
.kf-pre .kf-p.can .kf-wl, .kf-pre .kf-p.can .kf-wr { animation:kfBreathe 5.5s ease-in-out infinite; }
.kf-tray { width:100%; max-width:420px; display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:2px; }
.kf-dice { display:flex; gap:2px; border-radius:16px; padding:2px; transition:opacity .3s; }
.kf-dice.tap { cursor:pointer; } .kf-dice.old { opacity:.5; }
.kf-die { width:40px; height:40px; overflow:visible; }
.kf-die .kf-wl, .kf-die .kf-wr { transition:transform .42s cubic-bezier(.3,1.5,.5,1); }
.kf-die.off .kf-wl, .kf-die.off .kf-wr { transform:scaleX(.3); }
.kf-die .kf-halo { transition:opacity .4s; } .kf-die.off .kf-halo, .kf-die.idle .kf-halo { opacity:0; }
.kf-die.off use { filter:saturate(.35) brightness(.75); }
.kf-die.spin .kf-wl, .kf-die.spin .kf-wr { animation:kfFlap .16s ease-in-out infinite alternate; transition:none; }
.kf-num { min-width:44px; text-align:center; }
.kf-num b { display:block; font-family:var(--serif); font-size:32px; line-height:1.05; color:#f2c14e; text-shadow:0 0 16px rgba(242,193,78,.45); min-height:34px; }
.kf-num small { font-size:12px; letter-spacing:.1em; text-transform:uppercase; color:var(--text-muted); }
.kf-roll { flex:0 0 auto; min-width:104px; min-height:50px; font:700 18px/1 var(--serif); letter-spacing:.03em; color:#2a1606; padding:0 16px; border-radius:30px; border:0; cursor:pointer; background:linear-gradient(180deg, #f7d98f, #d9a441 55%, #b98226); box-shadow:0 1px 0 rgba(255,255,255,.6) inset, 0 -2px 0 rgba(0,0,0,.18) inset, 0 8px 18px rgba(0,0,0,.45); transition:transform .15s cubic-bezier(.3,1.6,.5,1); animation:kfPulse 2.4s ease-in-out infinite; }
.kf-roll:active { transform:scale(.94); } .kf-roll.ghost { visibility:hidden; animation:none; }
@keyframes kfPulse { 0%, 100% { box-shadow:0 1px 0 rgba(255,255,255,.6) inset, 0 -2px 0 rgba(0,0,0,.18) inset, 0 8px 18px rgba(0,0,0,.45); } 50% { box-shadow:0 1px 0 rgba(255,255,255,.6) inset, 0 -2px 0 rgba(0,0,0,.18) inset, 0 8px 18px rgba(0,0,0,.45), 0 0 0 6px rgba(242,193,78,.18); } }
.kf-leg { font-size:12.5px; color:var(--text-muted); margin:-2px 0 0; letter-spacing:.02em; }
.kf-msg { font-size:18px; font-weight:700; text-align:center; color:var(--text); margin:4px 0 0; min-height:24px; }
.kf-toast { position:absolute; left:50%; top:46%; transform:translate(-50%, -50%) scale(.8); opacity:0; pointer-events:none; font-family:var(--serif); font-size:34px; font-style:italic; font-weight:700; color:#fff4d6; text-shadow:0 2px 0 rgba(0,0,0,.4), 0 0 30px rgba(255,200,110,.9); transition:opacity .35s, transform .5s cubic-bezier(.2,1.5,.4,1); white-space:nowrap; z-index:3; }
.kf-toast.show { opacity:1; transform:translate(-50%, -50%) scale(1); } .kf-toast.soft { font-size:26px; }
.kf-credit { font-size:14px; color:var(--text-muted); margin-top:10px; line-height:1.4; }
.kf-hcard { max-width:420px; }
.kf-help { text-align:left; }
.kf-help h3 { font-family:var(--serif); font-size:19px; font-weight:400; color:#f2c14e; margin:16px 0 6px; }
.kf-h-lead { font-size:17px; margin:0 0 4px; color:var(--text); }
.kf-weg { display:flex; gap:12px; align-items:flex-start; }
.kf-weg-svg { flex:0 0 104px; width:104px; height:auto; border-radius:8px; box-shadow:0 6px 14px rgba(0,0,0,.4); }
.kf-weg-t { flex:1; min-width:0; } .kf-weg-t p { margin:0 0 6px; }
.kf-w-n { font:700 8.5px system-ui, sans-serif; fill:#8a2348; text-anchor:middle; } .kf-w-n.b { fill:#fff; }
.kf-w-dot { display:inline-block; width:15px; height:15px; border-radius:50%; background:#2f4fb5; border:1.5px solid #ffd76a; vertical-align:-2px; }
.kf-w-ros { font-size:22px; fill:#2f4fb5; opacity:.35; text-anchor:middle; }
.kf-w-nest { font:700 7px system-ui, sans-serif; fill:#cfe0ff; text-anchor:middle; letter-spacing:.04em; }
.kf-steps { padding-left:20px; margin:0 0 4px; } .kf-steps li { margin:0 0 6px; }
.kf-rules { list-style:none; padding:0; margin:0; } .kf-rules li { display:flex; gap:10px; margin:0 0 10px; }
.kf-ico { flex:0 0 26px; height:26px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:rgba(255,255,255,.08); font-size:15px; color:#9fb6ff; }
.kf-tip { background:rgba(242,193,78,.10); border:1px solid rgba(242,193,78,.3); border-radius:14px; padding:10px 12px; margin:12px 0 0; }

@media (prefers-reduced-motion: reduce) { .kf-p .kf-wl, .kf-p .kf-wr, .kf-glow, .kf-tg rect, .kf-roll, .kf-die.spin .kf-wl, .kf-die.spin .kf-wr { animation:none !important; } }
`; }
})();
