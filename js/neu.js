/* Schmetterlingsfutter – Neue Versionen zuverlässig laden + „Neu in dieser Version“ (LZU, 3.38.0)
   Problem: Die App lädt zuerst die gespeicherte Fassung (schnell, auch offline) und holt die neue im Hintergrund.
   Wird sie aus dem Hintergrund fortgesetzt statt neu gestartet, blieb die alte Fassung teils tagelang aktiv
   (Auswertung 13.11.2026: ein Gerät noch auf 3.27.0).
   Lösung: Beim Zurückkehren in die App nach Updates fragen (höchstens alle 20 Minuten). Ist eine neue Fassung aktiv,
   wird neu geladen – aber nur in einem ruhigen Moment (kein offenes Fenster, Spiel, Kamera, Eingabe). Sonst ein Hinweis zum Antippen.
   Nach dem Update zeigt ein kurzes Fenster, was neu ist (D.news). */
(function () {
  'use strict';
  const D = window.LUZIFER_DATA, L = window.LZ; if (!D || !L) return;
  const esc = L.esc, C = (k) => window.LZS && window.LZS.count(k);

  /* Was ist neu – kurz, in Alltagssprache. Neueste zuerst. */
  D.news = [
    { v: '3.81.3', items: ['📐 „Mehr für euch“ auf „Heute“ passt wieder in die Bildschirmbreite'] },
    { v: '3.81.0', items: ['🌉 Neu unter „Wir“: Themenreise „Nah trotz Ferne“ – 7 Tage mit Impuls, Frage und Übung für eure Fernbeziehung'] },
    { v: '3.80.0', items: ['🔔 Auf Wunsch sagt dir die App Bescheid, sobald dein Schatz deine Einladung annimmt'] },
    { v: '3.79.0', items: ['💌 Neu beim Verbinden: Einladung per Link schicken – dein Schatz braucht die App vorher nicht'] },
    { v: '3.77.0', items: ['💌 Neu unter ⚙️ → „Weitersagen“: Empfehlt Schmetterlingsfutter mit einem Tipp weiter', '⭐ In der Play-App: Schmetterlingsfutter bei Google Play bewerten'] },
    { v: '3.76.0', items: ['⏱️ Neu ganz oben: „Eure 2 Minuten“ – eine Frage am Tag. Die Antwort deines Schatzes siehst du erst, wenn du selbst geantwortet hast', '🦋 Flugserie: Wie viele Tage seid ihr beide dabei? Ein Aussetzer pro Woche ist erlaubt', '⏳ Zeitkapsel unter Schicken: Botschaft, die sich erst später öffnet', '🎁 Freitag bis Sonntag: eine Wochenend-Mission für euch zwei', '🧹 Heute ist aufgeräumt – alles Weitere unter „Mehr für euch“'] },
    { v: '3.75.3', items: ['↩️ Auch direkt nach dem Öffnen kommt beim Zurück erst der Hinweis, bevor die App schließt'] },
    { v: '3.75.2', items: ['↩️ Die Zurück-Taste führt zuverlässig Schritt für Schritt zur Startseite – die App schließt erst nach dem Hinweis'] },
    { v: '3.75.0', items: ['🔒 Sicherheits-Update: Umzug, Verbinden und Spiele zu zweit sind besser geschützt', '💞 Neu verbunden? Beide Handys fragen einmal, ob das wirklich der Schatz ist – erst dann teilen sie Jahrestage, Geburtstag und Vorlieben und erst dann gehen Botschaften raus', '📲 Neu verbinden geht nur, wenn beide Handys aktualisiert sind', '✂️ Trennen klappt auch ohne Netz: Die App zeigt an, bis der Dienst das Löschen bestätigt hat'] },
    { v: '3.74.1', items: ['▶️ Neu unter ⚙️ „Papillon folgen“: der YouTube-Kanal'] },
    { v: '3.74.0', items: ['👀 Neu starten: „Erst mal reinschauen“ – sofort deine erste Botschaft, Namen später', '🔆 Neu unter ⚙️ Aussehen: Hoher Kontrast für bessere Lesbarkeit', '🦋 Neu unter ⚙️: „Euer Jahr“ – eure Zahlen als Rückblick zum Teilen'] },
    { v: '3.73.0', items: ['🙋 Neues Spiel: „Wer würde eher …?“ – seid ihr euch einig?', '🧠 Neues Duell: „Wie gut kennst du mich?“'] },
    { v: '3.71.3', items: ['👑 Königsflug auf zwei Handys: Züge kommen auch bei wackeligem Netz an, Würfe des Schatzes erscheinen zuverlässiger', '🌸 Beide sehen jetzt, warum jemand noch einmal würfelt'] },
    { v: '3.71.2', items: ['📷 Handys verbinden per Code-Scan funktioniert wieder'] },
    { v: '3.71.1', items: ['👑 Königsflug lässt sich auf zwei Handys wieder starten – der Start-Knopf wird frei, sobald euer Schatz antwortet'] },
    { v: '3.71.0', items: ['💭 Neu: „Weißt du noch …?“ – jeden Tag eine Erinnerungsfrage', '📅 Neu: Date-Idee der Woche', '🦋 Mehr Falter-Wissen und Quiz'] },
    { v: '3.70.0', items: ['✨ Viel mehr Abwechslung: Fragen, Flügelschläge, Falter-Wissen und Quiz wiederholen sich viel später – dazu mehr Küsse, Umarmungen, Danke-Sätze und Erlebnis-Ideen'] },
    { v: '3.69.3', items: ['🦋 Echte Falter in der Heide und im Schmetterlingsbuch – aus einem Naturkunde-Buch von 1895', '🌸 Heide und „Falter zu Besuch“ stehen jetzt unter „Falterwelt“'] },
    { v: '3.69.0', items: ['👑 Neues Duell: Königsflug – das älteste Brettspiel der Welt, mit echten Faltern aus einem Naturkunde-Buch von 1895'] },
    { v: '3.68.0', items: ['🎧 Neu unter „Papillon folgen“: Musik vom Macher der App auf Spotify'] },
    { v: '3.67.0', items: ['🦋 Neuer Leitsatz: „Aus Handy-Zeit wird Zweisamkeit!“'] },
    { v: '3.66.0', items: ['⚡ Spiele zu zweit in Echtzeit: Züge und Würfel kommen sofort beim Schatz an – und der Spielstand geht nicht mehr verloren'] },
    { v: '3.65.0', items: ['💎 Neu unter „Empfehlungen“: Geschenkdiamant – ein echter Diamant mit eurer Botschaft (Werbung)'] },
    { v: '3.64.0', items: ['🎨 Neu unter „Empfehlungen“: MyHappyMoments – aus euren Fotos werden Kunstportraits auf Postern und Tassen (Werbung)'] },
    { v: '3.63.0', items: ['🦋 Aus dem „Amazon-Start“ wird das Love-Cockpit: kleine Geschenke für euch zwei, von Papillon gebracht (Werbung). Eine schmale Zeile steht ganz oben auf „Heute“, außerdem über „Frag Papillon“ und unter „Wir“'] },
    { v: '3.62.0', items: ['🛒 Der Amazon-Start steht jetzt ganz oben auf „Heute“ (Werbung, jederzeit ausblendbar)'] },
    { v: '3.61.0', items: ['🛒 Neu: Amazon-Start – von hier aus lässt sich alles bei Amazon bestellen, nicht nur Geschenke (Werbung, Karte auf „Heute“ und unter „Wir“)', '⭐ Wünsche aus der Love Map: „Bei Amazon suchen“ gleich in der Liste'] },
    { v: '3.60.0', items: ['💬 Papillons Fund jeden Tag aufs Handy: WhatsApp- und Telegram-Kanal direkt auf „Heute“', '⚙️ In den Einstellungen: Papillon folgen – alle Kanäle an einer Stelle'] },
    { v: '3.59.0', items: ['🛒 Viele Geschenk-Vorschläge öffnen jetzt direkt das Produkt bei Amazon statt einer Suchliste'] },
    { v: '3.58.2', items: ['✏️ „Eigene Botschaft“: Der Hinweis mit den Klammern über dem Textfeld ist weg'] },
    { v: '3.58.1', items: ['🎁 Neu in den Empfehlungen: Blume Ideal (Blumen) und monDesire (persönliche Geschenke) – als Werbung gekennzeichnet'] },
    { v: '3.58.0', items: ['🎫 Neu: das Reiselos – seltenes Glück im Spiel, und wer es hat, bestimmt euer nächstes Ziel (höchstens eines im Monat)', '🧭 „Gemeinsam erleben“ ist jetzt nach Flugweiten geordnet: vor der Haustür, übers Wochenende, großer Flug', '🎁 Geschenk-Radar: „Erlebnis statt Ding“ – eine Idee aus euren Traumzielen'] },
    { v: '3.57.0', items: ['🐛 Raupenzeit für Patchwork: Kinder aus früheren Beziehungen zählen mit – und zusätzlich lässt sich „Wir wünschen uns noch eins“ oder „Baby unterwegs“ angeben (⚙️ → Kinder)', '🛒 Unter den Raupenzeit-Aufgaben stehen jetzt zwei passende Tipps für euch als Paar', '👔 Vatertag steht bei den Anlässen'] },
    { v: '3.56.0', items: ['🏝️ Neu: die Paar-Insel – legt einen festen Tag nur für euch zwei fest (Wir → Unsere Daten), die App erinnert daran', '🐛 Raupenzeit: Die Geburtsjahre eurer Kinder stehen jetzt in beiden Apps. Kinderwunsch oder „Baby unterwegs“ sieht dein Schatz nur, wenn du es teilst.'] },
    { v: '3.55.0', items: ['🧭 Neu: Gemeinsam erleben – die dritte Sorte Futter neben Gesten und Spielen (auf „Heute“)', '🎴 Neues Spiel in „Gemeinsam“: Traumziele – wohin zieht es euch beide?', '🏆 Neuer Einsatz bei Spielen zu zweit: Wer gewinnt, bestimmt euren nächsten Ausflug'] },
    { v: '3.54.0', items: ['🐛 Neu: Raupenzeit. Sag der App, ob Kinder bei euch ein Thema sind (⚙️ Einstellungen → Kinder) – dann gibt es Flügelschläge, Gutscheine und Fragen, die in euren Alltag passen. Bleibt auf deinem Handy.'] },
    /* 3.52.0 (Liebespfade) hat noch keine Zeile: das Reiseziel ist bis zur Freigabe unsichtbar. Beim Freischalten hier ergänzen. */
    { v: '3.53.0', items: ['💬 Neu auf „Heute“: jeden Tag eine Frage für euch zwei und ein Falter-Quiz – dazu täglich neues Falter-Wissen und neue Flügelschläge, passend zu Advent, Weihnachten & Co.'] },
    { v: '3.51.0', items: ['☀️ Guten Morgen und Gute Nacht: jetzt 30 statt 4 Grüße – und keiner kommt doppelt, bevor alle dran waren'] },
    { v: '3.50.0', items: ['🔍 Neu auf „Heute“: Papillons Fund des Tages – jeden Tag ein kurioses Geschenk, das es wirklich gibt'] },
    { v: '3.49.0', items: ['💞 Neu: der Falterspaziergang – geht zusammen raus, alle paar Minuten kommt ein Falter zum Fangen, danach eine Frage für euch zwei. Ohne Karte, ohne Suchen.'] },
    { v: '3.48.4', items: ['🕸️ Falterjagd draußen: der nächste Falter fliegt dir jetzt entgegen – kein Suchen mehr nach unerreichbaren Stellen'] },
    { v: '3.48.3', items: ['🎲 Spiele zu zweit: pro Spiel läuft nur noch eine Partie – auch wenn ihr gleichzeitig startet'] },
    { v: '3.48.1', items: ['🔒 Verbindungs-Codes noch sicherer – am einfachsten per QR-Code oder Link koppeln'] },
    { v: '3.48.0', items: ['🔒 Mehr Sicherheit: neue Verbindungs-Codes sind länger und lassen sich nicht mehr erraten – bestehende Verbindungen bleiben, wie sie sind'] },
    { v: '3.45.0', items: ['🎵 Eure Lieder vom Liebeslied-Pad als MP3 oder WAV herunterladen (⬇ neben jedem Lied)', '🎹 Das Pad ist kompakter: alle Töne und die Aufnahme passen auf einen Bildschirm'] },
    { v: '3.44.0', items: ['❤️ 😂 🥹 Schnell reagieren: unter jeder Nachricht vom Schatz – dein Schatz sieht deine Reaktion in „Post“'] },
    { v: '3.43.0', items: ['🧭 Neue Leiste unten: Heute · Post · Schicken · Spielen · Wir – jede Funktion hat ihren festen Platz', '📬 Post zeigt alles zwischen euch: was du geschickt hast, was angekommen ist, und ob es gesehen wurde', '⚙️ Einstellungen oben rechts am Zahnrad – dort stehen jetzt nur noch Einstellungen'] },
    { v: '3.42.0', items: ['🏡 Neue Adresse: app.schmetterlingsfutter.de – deine Daten sind mitgekommen', '🔔 Mitteilungen bitte einmal neu einschalten (die neue Adresse fragt neu)'] },
    { v: '3.41.0', items: ['🦋 Neu auf der Startseite: jeden Tag ein Stück Falter-Wissen, passend zur Jahreszeit', '🗓️ Steckbriefe im Schmetterlingsbuch: wann jede Art fliegt und was ihre Raupe frisst', '🧐 Neues Spiel zu zweit: „Wahr oder Falter?“ – echt oder erfunden?', '🌱 Echten Faltern helfen: mitzählen oder spenden, direkt bei den Vereinen'] },
    { v: '3.40.1', items: ['🛍️ Neu: der Schmetterlingsfutter-Poesie-Shop – Goethe, Heine und Rilke fertig auf Tasse, Shirt und Hoodie (unter Bühne → Klassiker → 🎁 Geschenk)'] },
    { v: '3.40.0', items: ['🎤 Neu unter Spielen: die Bühne – Liebesgedichte von euch lesen, applaudieren, Flügel geben und selbst vortragen', '🎁 Aus jedem Gedicht ein Geschenk machen: Tasse, Karte, Poster, Shirt und mehr – mit Vorschau', '🏆 Jede Woche wird das beliebteste Gedicht zum „Gedicht der Woche“'] },
    { v: '3.39.2', items: ['🪂 Neu in den Empfehlungen: Jochen Schweizer Arena – Erlebnisse zu zweit bei München'] },
    { v: '3.39.1', items: ['🦋 Falter in 3D startet und beendet sich zuverlässiger – auch mit der Zurück-Taste'] },
    { v: '3.39.0', items: ['🎁 Papillon bringt ab und zu ein kleines Geschenk vorbei – neue Empfehlungen unserer Partner (als Werbung gekennzeichnet, ganz selten)', '🛠️ Mehrere Verbesserungen an der Falterjagd in 3D'] },
    { v: '3.38.1', items: ['👑 Schmetterlinge fangen: Legt einen Liebesdienst als Wochen-Einsatz fest – wer am Sonntag hinten liegt, schenkt ihn'] },
    { v: '3.38.0', items: [
      '🔥 Neuer Partner Orion: Ideen im Bereich „Zweisamkeit“ (18+) führen jetzt zu einem passenden Erotik-Shop',
      '🔄 Neue Versionen kommen zuverlässig an – die App frischt sich in einem ruhigen Moment selbst auf',
      '✨ „Neu in dieser Version“ – dieses Fenster' ] },
    { v: '3.37.0', items: ['🎁 Empfehlungen unter „Mehr“: ausgesuchte Partner für Erlebnisse, Blumen und Tickets (erscheinen nach und nach)'] },
    { v: '3.36.1', items: ['📳 Die Vibration ist jetzt deutlich spürbar'] },
    { v: '3.36.0', items: ['🦋 Neues Logo auf der Startseite: ein Schmetterling aus Herzen'] },
    { v: '3.35.0', items: [
      '📷 Die Falterjagd startet jetzt im Kamerabild – mit Kompass und Radar zu den Faltern in deiner Nähe',
      '🦋 „Falter in 3D“: echte 3D-Falter um dich herum (auf geeigneten Android-Handys)',
      '💞 Falterspaziergang zu zweit: drei Falter zusammen finden, danach ein Moment nur für euch',
      '✨ Falter zu Besuch: jeden Tag drei Falter bei euch im Zimmer' ] },
    { v: '3.34.0', items: ['🎲 Spiele zu zweit: über „⋯“ neu starten oder beenden'] }
  ];
  const num = (v) => String(v || '0').split('.').map((x) => Number(x) || 0).reduce((a, x) => a * 1000 + x, 0);

  function whatsNew() {
    const S = L.S; let seen = S.seenVersion; S.seenVersion = D.version;
    if (!seen && S.onboarded) seen = '3.33.0'; /* bestehende Nutzer von vor 3.38.0: Neuigkeiten seit der Falterjagd zeigen */
    if (!seen) { L.save(); return; } /* Erststart: nichts zeigen */
    if (num(seen) >= num(D.version)) return;
    L.save();
    const items = []; D.news.filter((n) => num(n.v) > num(seen) && num(n.v) <= num(D.version)).forEach((n) => n.items.forEach((t) => items.push(t)));
    if (!items.length) return;
    C('news_show');
    setTimeout(() => {
      if (document.querySelector('#modal.open') || busy()) return; /* nicht in etwas hineinplatzen */
      L.openSheet('<h3>✨ Neu in Version ' + esc(D.version) + '</h3><ul class="nw-list">' + items.slice(0, 8).map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' +
        '<div class="row" style="margin-top:12px"><button class="pill-btn primary" data-ok>Schön!</button></div>', (sh) => { sh.querySelector('[data-ok]').onclick = L.closeSheet; });
    }, 1200);
  }

  /* ---------- Updates ---------- */
  const busy = () => !!(document.querySelector('#modal.open, #g2Screen, .jagd, .jagd-fang, .heide, .raum-ov, .cam, .fang, #matchScreen:not(.hidden)') ||
    (document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)));
  let lastCheck = 0, pending = false;
  const hadController = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
  function check() {
    if (!navigator.serviceWorker || Date.now() - lastCheck < 20 * 60e3) return; lastCheck = Date.now();
    navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {});
  }
  function bar() {
    if (document.getElementById('nwBar')) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'nwBar'; b.className = 'nw-bar'; b.textContent = '✨ Neue Version bereit – zum Laden antippen';
    b.onclick = () => { C('news_reload_tap'); location.reload(); }; document.body.appendChild(b);
  }
  function tryReload() { if (!pending) return; if (busy()) { bar(); return; } C('news_reload_auto'); location.reload(); }
  if (navigator.serviceWorker) {
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hadController) return; pending = true; tryReload(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { check(); setTimeout(tryReload, 400); } });
    lastCheck = Date.now(); /* beim Start prüft der Browser selbst */
    setInterval(() => { if (pending && !busy()) tryReload(); }, 15000);
  }

  const css = document.createElement('style');
  css.textContent = '.nw-list{margin:8px 0 4px 0;padding-left:0;list-style:none;display:flex;flex-direction:column;gap:10px}.nw-list li{font-size:17px;line-height:1.45;background:var(--glass,rgba(255,255,255,.05));border-radius:14px;padding:10px 12px}' +
    '.nw-bar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));z-index:9700;border:0;border-radius:22px;padding:12px 18px;min-height:46px;font:700 16px Lato,sans-serif;color:#fff;background:linear-gradient(135deg,#e8467c,#b04fd0);box-shadow:0 6px 20px rgba(0,0,0,.35)}';
  document.head.appendChild(css);
  /* „Was ist neu?“ zum Nachlesen (Kachel unter Wir → Mitmachen und Frag Papillon, 3.43.0) */
  function newsSheet() {
    L.openSheet('<h3>✨ Neu in Version ' + esc(D.version) + '</h3><ul class="nw-list">' + (D.news || []).slice(0, 3).map((n) => n.items.map((t) => '<li>' + esc(t) + '</li>').join('')).join('') + '</ul><div class="row" style="margin-top:12px"><button class="pill-btn primary" data-ok>Schön!</button></div>', (sh) => { sh.querySelector('[data-ok]').onclick = L.closeSheet; });
  }
  whatsNew();
  window.LZU = { whatsNew, check, busy, newsSheet };
})();
