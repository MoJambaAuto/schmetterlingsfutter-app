/* Schmetterlingsfutter – Eure 2 Minuten (3.76.0, Mo 20.12.2026: „die App verliert ihren Reiz“)
   Vier Bausteine, damit es jeden Tag einen Grund gibt, die App zu öffnen:
   1. „Eure 2 Minuten“ ganz oben auf Heute: eine Frage am Tag, jeder antwortet für sich. Die Antwort des Schatzes
      geht erst auf, wenn man selbst geantwortet hat. Die Nachricht ist Ende-zu-Ende verschlüsselt wie jede Botschaft
      und stupst den Schatz an (Push wie bisher, ohne Inhalt). Ohne Verbindung: „Handy weitergeben“.
   2. Flugserie: Tage, an denen ihr beide geantwortet habt. Ein Aussetzer je Woche (Mo–So) bricht sie nicht.
   3. Zeitkapsel: eine Botschaft, die sich erst zu einer gewählten Zeit öffnet (eigene Nachrichtenart „kapsel“ –
      ältere Apps zeigen nur „bitte aktualisieren“, verraten also nichts zu früh).
   4. Wochenend-Mission: Freitag bis Sonntag eine kleine Aufgabe für zwei, für beide Handys dieselbe.
   Frage: aus der Futter-Engine (LZT, beide Handys gleich), sonst aus dem eingebauten Vorrat nach Datum.
   Der Dienst sieht nichts Neues: dieselben Wege /msg/send und /msg/pull, keine neuen Felder dort. */
(function () {
  'use strict';
  const L = window.LZ, D = window.LUZIFER_DATA, P = window.LZP; if (!L || !D) return;
  const $ = (id) => document.getElementById(id), esc = L.esc, S = () => L.S;
  const C = (k) => { if (window.LZS) window.LZS.count(k); };
  const MAX_A = 300, KEEP_DAYS = 120;

  /* Eingebauter Vorrat: leicht, offen, in 2 Minuten zu beantworten */
  const FRAGEN = [
    'Was war heute dein schönster Moment – auch wenn er klein war?',
    'Wofür bist du mir gerade dankbar?',
    'Welches Lied passt zu uns, und warum?',
    'Wohin würdest du morgen mit mir verreisen, wenn Geld egal wäre?',
    'Was hast du an mir zuerst bemerkt?',
    'Welche Kleinigkeit von mir macht dich jedes Mal glücklich?',
    'Was sollten wir unbedingt wieder einmal zusammen machen?',
    'Welches Essen verbindest du mit uns?',
    'Was hat dich diese Woche zum Lachen gebracht?',
    'Was wünschst du dir für unser nächstes Wochenende?',
    'Welche Erinnerung an uns würdest du in ein Glas stecken und aufbewahren?',
    'Wenn unser Tag heute ein Wetter wäre – welches?',
    'Was kann ich diese Woche für dich tun, damit es dir leichter fällt?',
    'Welche drei Wörter beschreiben uns als Paar?',
    'Was möchtest du noch von mir lernen?',
    'Was war unser lustigster Streit?',
    'Welches Tier wären wir zwei zusammen?',
    'Was hat dich an mir zuletzt überrascht?',
    'Wie sieht ein perfekter Sonntagmorgen mit mir aus?',
    'Welcher Film könnte unsere Geschichte erzählen?',
    'Was wolltest du mir schon lange sagen?',
    'Wofür bewunderst du mich insgeheim?',
    'Welche Gewohnheit von uns möchtest du nie verlieren?',
    'Was würdest du heute gern mit mir machen, wenn wir beide frei hätten?',
    'Welcher Ort auf der Welt gehört für dich zu uns?',
    'Was macht dich gerade glücklich, wenn du an uns denkst?',
    'Was war das schönste Geschenk, das du je bekommen hast – von wem auch immer?',
    'Welche Superkraft hätte ich, wenn ich eine hätte?',
    'Welches Abenteuer sollten wir in diesem Jahr noch erleben?',
    'Was beruhigt dich, wenn du gestresst bist?',
    'Welcher Duft erinnert dich an mich?',
    'Was würdest du gern wieder so machen wie am Anfang?',
    'Woran merkst du, dass ich dich liebe – ohne dass ich es sage?',
    'Was ist dein liebstes Foto von uns, und warum?',
    'Was sollten wir als Nächstes gemeinsam ausprobieren?',
    'Welches Kompliment von mir hast du dir gemerkt?',
    'Was würdest du unserem Ich von vor einem Jahr sagen?',
    'Was ist für dich echte Zweisamkeit?',
    'Welche kleine Überraschung würde dich diese Woche freuen?',
    'Wenn wir zusammen ein Café eröffnen würden – wie hieße es?'
  ];
  const dayNo = (d) => Math.floor(Date.parse(d + 'T00:00:00Z') / 864e5);
  const keyOf = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
  function frageHeute() {
    const f = window.LZT && window.LZT.heute ? window.LZT.heute('frage') : null;
    if (f && f.t) return { id: f.id, t: L.fmt(f.t) };
    const n = dayNo(L.todayKey()); return { id: 'rf' + (n % FRAGEN.length), t: FRAGEN[n % FRAGEN.length] };
  }

  function R() { const s = S(); if (!s.ritual || typeof s.ritual !== 'object') s.ritual = {}; const r = s.ritual; if (!r.days || typeof r.days !== 'object') r.days = {}; if (!Array.isArray(r.kapsel)) r.kapsel = []; return r; }
  function day(d) { const r = R(); if (!r.days[d]) r.days[d] = {}; return r.days[d]; }
  function tidy() { const r = R(), min = dayNo(L.todayKey()) - KEEP_DAYS; Object.keys(r.days).forEach((d) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || dayNo(d) < min) delete r.days[d]; }); }
  const linked = () => !!(P && P.paired && P.paired());
  /* 3.79.0: Verbindung steht und ist auf diesem Handy bestätigt – vorher nimmt send() nichts an */
  const bereit = () => { const p = linked() && P.P().partner; return !!(p && p.joined && !p.check); };
  const them = () => (P && P.paired && P.paired() ? P.partnerName() : S().receiver) || 'dein Schatz';
  const done = (d) => { const x = R().days[d]; return !!(x && x.me && x.them); };

  /* ---------- Flugserie: Tage, an denen beide geantwortet haben; ein Aussetzer je Woche (Mo–So) ist erlaubt ---------- */
  function serie() {
    const today = dayNo(L.todayKey()); let n = done(keyOf(today)) ? today : today - 1;
    let count = 0; const used = {};
    for (let i = 0; i < 400; i++, n--) {
      if (done(keyOf(n))) { count++; continue; }
      const wk = Math.floor((n + 3) / 7); /* Wochen beginnen montags */
      if (!used[wk] && done(keyOf(n - 1))) { used[wk] = 1; continue; } /* ein Aussetzer je Woche */
      break;
    }
    return count;
  }
  const MEILEN = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365];
  function feiern(n) {
    const r = R(); if (!MEILEN.includes(n) || r.gefeiert === n) return;
    r.gefeiert = n; L.save(); L.spawnHearts(18); L.haptic(30);
    L.toast('🦋 ' + n + ' Tage Flugserie! Ihr zwei seid ein eingespieltes Team.'); C('ri_meile_' + n);
    if (window.LZWS) window.LZWS.meile(n); /* 3.77.0: Weitersagen-Karte, höchstens zweimal (js/weitersagen.js) */
  }
  /* 3.78.0: schöner Moment (Mo 23.12.2026) – js/weitersagen.js bittet danach hier und da um eine Bewertung, nur in der Play-App */
  const schoen = () => { try { if (window.LZWS && window.LZWS.moment) window.LZWS.moment(); } catch (e) { /* die Bitte darf nie etwas anderes aufhalten */ } };

  /* ---------- Senden (mit Nachholen, falls gerade kein Netz oder noch nicht bestätigt) ---------- */
  async function sendeMeine(d) {
    const x = R().days[d]; if (!x || !x.me || x.me.sent || x.me.local || !bereit()) return;
    try { await P.send({ t: 'ritual', d, q: x.q || '', a: x.me.a }); x.me.sent = true; L.save(); } catch (e) { /* später nochmal */ }
  }
  function nachholen() { if (!linked()) return; Object.keys(R().days).forEach((d) => { if (dayNo(d) >= dayNo(L.todayKey()) - 2) sendeMeine(d).then(render); }); }
  /* 3.79.0: Wer vor dem Verbinden geantwortet hat (Antwort nur auf diesem Handy), schickt sie mit einem Tipp. Von selbst geht sie nicht raus. */
  const lokal = (x) => !!(bereit() && x.me && x.me.local && !(x.them && x.them.local));
  function nachreichen() { const d = L.todayKey(), x = R().days[d]; if (!x || !lokal(x)) return; x.me.local = false; L.save(); C('ri_nachgereicht'); render(); sendeMeine(d).then(render); }

  /* ---------- Karte auf Heute ---------- */
  function card() {
    let c = $('ritualCard');
    if (!c) {
      const home = $('view-home'); if (!home) return null;
      c = document.createElement('div'); c.id = 'ritualCard'; c.className = 'card ritual-card';
      const after = $('fromPartner'); if (after && after.parentNode === home) after.after(c); else home.prepend(c);
    }
    return c;
  }
  function render() {
    const c = card(); if (!c) return;
    tidy();
    const d = L.todayKey(), x = R().days[d] || {}, f = x.q ? { t: x.q } : frageHeute(), name = esc(them());
    const n = serie(), s = n ? '<span class="ri-serie" aria-label="Flugserie ' + n + ' Tage">🦋 ' + n + (n === 1 ? ' Tag' : ' Tage') + '</span>' : '';
    let body;
    if (!x.me) {
      body = (x.them ? '<p class="ri-lock">🔒 ' + name + ' hat schon geantwortet. Antworte, dann siehst du es.</p>' : '') +
        '<label class="sr-only" for="riA">Deine Antwort</label><textarea id="riA" class="ri-a" maxlength="' + MAX_A + '" rows="3" placeholder="Deine Antwort …"></textarea>' +
        '<div class="row" style="justify-content:flex-start;margin-top:10px"><button type="button" class="pill-btn primary" id="riSend">' + (linked() ? 'Antworten' : 'Speichern') + '</button></div>';
    } else if (!x.them) {
      body = '<div class="ri-ans"><div class="ri-who">Du</div><div class="ri-txt">' + esc(x.me.a) + '</div></div>' +
        (lokal(x) ? '<div class="row wrap" style="justify-content:flex-start;margin-top:10px"><button type="button" class="pill-btn primary" id="riNach">An ' + name + ' schicken</button></div>'
          : linked() && !bereit() && !x.me.local ? '<p class="ri-lock">💌 Geht an ' + name + ', sobald ihr verbunden seid.</p>'
          : linked() && !(x.me.local && !bereit()) ? '<p class="ri-lock">🔒 Die Antwort von ' + name + ' erscheint hier, sobald ' + name + ' geantwortet hat.</p>' +
          (x.me.sent ? '' : '<p class="hint" style="margin:6px 0 0">Wird gesendet, sobald Netz da ist.</p>')
          : '<div class="row wrap" style="justify-content:flex-start;margin-top:10px"><button type="button" class="pill-btn primary" id="riPass">Jetzt antwortet ' + name + ' (Handy weitergeben)</button></div>');
    } else {
      const andere = x.them.q && x.them.q !== x.q ? '<div class="ri-q2">' + name + ' hatte die Frage: „' + esc(x.them.q) + '“</div>' : '';
      body = '<div class="ri-ans"><div class="ri-who">Du</div><div class="ri-txt">' + esc(x.me.a) + '</div></div>' +
        '<div class="ri-ans them"><div class="ri-who">' + name + '</div>' + andere + '<div class="ri-txt">' + esc(x.them.a) + '</div></div>' +
        (lokal(x) ? '<div class="row wrap" style="justify-content:flex-start;margin-top:10px"><button type="button" class="pill-btn primary" id="riNach">Meine Antwort an ' + name + ' schicken</button></div>' : '') +
        '<p class="ri-done">✨ Geschafft für heute. Redet heute Abend kurz darüber.</p>';
    }
    const sig = JSON.stringify([d, f.t, !!x.me, !!x.them, x.me && x.me.sent, n, linked(), bereit(), x.me && x.me.local, name]);
    if (c.dataset.sig === sig) return; c.dataset.sig = sig;
    const alt = $('riA'), entwurf = alt ? alt.value : '', fokus = alt && document.activeElement === alt; /* Tippen nicht verlieren, wenn etwas ankommt */
    c.innerHTML = '<div class="row between"><div class="eyebrow" style="margin:0">⏱️ Eure 2 Minuten</div>' + s + '</div>' +
      '<div class="ri-q">' + esc(f.t) + '</div>' + body;
    const neu = $('riA'); if (neu && entwurf) { neu.value = entwurf; if (fokus) neu.focus(); }
    const b = c.querySelector('#riSend'); if (b) b.onclick = () => antworten(f);
    const na = c.querySelector('#riNach'); if (na) na.onclick = nachreichen;
    const p = c.querySelector('#riPass'); if (p) p.onclick = weitergeben;
  }
  function antworten(f) {
    const ta = $('riA'), a = ta ? ta.value.trim().slice(0, MAX_A) : '';
    if (a.length < 2) { L.toast('Schreib ein paar Worte – nur für euch zwei.'); if (ta) ta.focus(); return; }
    const d = L.todayKey(), x = day(d); if (x.me) return;
    x.q = f.t; x.me = { a, at: Date.now(), local: !linked() }; L.save(); C('ri_antwort');
    L.haptic(15);
    if (x.them) { L.spawnHearts(12); C('ri_beide'); }
    render(); sendeMeine(d).then(render); feiern(serie()); if (x.them) schoen();
  }
  function weitergeben() {
    const name = them(), d = L.todayKey(), x = R().days[d]; if (!x || !x.me) return;
    L.openSheet('<h3>⏱️ ' + esc(name) + ' ist dran</h3><p class="wi-big" style="font-size:20px">' + esc(x.q || '') + '</p>' +
      '<div class="field"><label for="riB">Antwort von ' + esc(name) + '</label><textarea id="riB" maxlength="' + MAX_A + '" rows="3"></textarea></div>' +
      '<div class="row wrap" style="justify-content:center"><button class="pill-btn primary" data-ok>Aufdecken</button><button class="pill-btn ghost" data-cancel>Abbrechen</button></div>', (sh) => {
      sh.querySelector('[data-cancel]').onclick = L.closeSheet;
      sh.querySelector('[data-ok]').onclick = () => {
        const a = sh.querySelector('#riB').value.trim().slice(0, MAX_A); if (a.length < 2) { L.toast('Ein paar Worte bitte.'); return; }
        x.them = { a, at: Date.now(), q: x.q, local: true }; L.save(); C('ri_weiter'); L.closeSheet(); L.spawnHearts(12); render(); feiern(serie()); schoen();
      };
    });
  }

  /* Eingang: Antwort des Schatzes */
  if (P && P.on) {
    P.on('ritual', (obj, created) => {
      const d = String(obj.d || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Math.abs(dayNo(d) - dayNo(L.todayKey())) > 3) return false;
      const a = String(obj.a || '').trim().slice(0, MAX_A); if (!a) return false;
      const x = day(d); if (x.them && !x.them.local) return false; /* schon da (doppelt abgeholt) */
      x.them = { a, q: String(obj.q || '').slice(0, 300), at: created || Date.now() }; if (!x.q) x.q = x.them.q;
      const s = P.P(); s.inbox.push({ id: 'ri' + d + Math.random().toString(36).slice(2, 6), t: 'ritual', d, text: x.me ? 'Antwort ansehen' : 'beantwortet – du bist dran', at: created || Date.now(), read: false });
      L.toast(x.me ? '✨ ' + P.partnerName() + ' hat auch geantwortet – Antworten ansehen' : '⏱️ ' + P.partnerName() + ' hat die Frage des Tages beantwortet – du bist dran'); L.haptic(20);
      L.save(); setTimeout(() => { render(); if (x.me) { feiern(serie()); schoen(); } }, 0); return true;
    });
    P.inboxType('ritual', { icon: '⏱️', open: () => { L.showView('home'); render(); setTimeout(() => { const c = $('ritualCard'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' }); const ta = $('riA'); if (ta) ta.focus(); }, 80); } });
  }

  /* ---------- Zeitkapsel ---------- */
  const fmtAuf = (ts) => { const t = new Date(ts), heute = L.todayKey(), d = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
    const zeit = t.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    return d === heute ? 'heute um ' + zeit : dayNo(d) - dayNo(heute) === 1 ? 'morgen um ' + zeit : t.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) + ' um ' + zeit; };
  function zeiten() {
    const at = (tage, h) => { const t = new Date(); t.setDate(t.getDate() + tage); t.setHours(h, 0, 0, 0); return t.getTime(); };
    const now = Date.now(), abend = at(0, 20) - now > 30 * 60e3 ? at(0, 20) : at(1, 20);
    return [['abend', abend], ['frueh', at(1, 7)], ['drei', at(3, 19)], ['woche', at(7, 19)]];
  }
  function kapselSheet() {
    if (!linked()) { L.toast('Für die Zeitkapsel verbindet ihr zuerst eure Handys (Wir › Verbinden).'); C('ka_ohne'); return; }
    const z = zeiten(); let wahl = z[0][1];
    L.openSheet('<h3>⏳ Zeitkapsel für ' + esc(them()) + '</h3><p class="hint" style="margin:0 0 10px">Kommt sofort an, öffnet sich aber erst zur gewählten Zeit.</p>' +
      '<div class="field"><label for="kaT">Deine Botschaft</label><textarea id="kaT" maxlength="400" rows="4" placeholder="Für später …"></textarea></div>' +
      '<div class="chips big" role="group" aria-label="Öffnet sich">' + z.map((x, i) => '<button type="button" data-z="' + x[1] + '"' + (i === 0 ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + esc(fmtAuf(x[1])) + '</button>').join('') + '</div>' +
      '<div class="row wrap" style="justify-content:center"><button class="pill-btn primary" data-ok>Verschließen &amp; senden</button><button class="pill-btn ghost" data-cancel>Abbrechen</button></div>', (sh) => {
      sh.querySelectorAll('[data-z]').forEach((b) => { b.onclick = () => { wahl = +b.dataset.z; sh.querySelectorAll('[data-z]').forEach((o) => { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); }); }; });
      sh.querySelector('[data-cancel]').onclick = L.closeSheet;
      sh.querySelector('[data-ok]').onclick = async () => {
        const x = sh.querySelector('#kaT').value.trim().slice(0, 400); if (x.length < 2) { L.toast('Schreib zuerst deine Botschaft.'); return; }
        const btn = sh.querySelector('[data-ok]'); btn.disabled = true;
        try { await P.send({ t: 'kapsel', x, auf: wahl, title: 'öffnet ' + fmtAuf(wahl) }); C('ka_send'); L.closeSheet(); L.spawnHearts(8); L.toast('⏳ Verschlossen – öffnet sich ' + fmtAuf(wahl)); }
        catch (e) { btn.disabled = false; if (e && e.code !== 'check') L.toast('Gerade kein Netz – bitte gleich nochmal.'); }
      };
    });
  }
  function kapselOffen(m) { return !m.auf || Date.now() >= m.auf; }
  function kapselOeffnen(m) {
    if (!kapselOffen(m)) { L.toast('🔒 Noch verschlossen – öffnet sich ' + fmtAuf(m.auf)); return; }
    L.showView('home'); L.showMessage({ text: m.x || '', own: true, incoming: true, mid: m.id }, '⏳ Zeitkapsel von ' + them()); L.spawnHearts(14); C('ka_open'); schoen();
  }
  if (P && P.on) {
    P.on('kapsel', (obj, created) => {
      const x = String(obj.x || '').slice(0, 400), auf = Number(obj.auf) || 0; if (!x) return false;
      const s = P.P(); const m = { id: 'ka' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), t: 'kapsel', x, auf: Math.min(auf, Date.now() + 40 * 864e5), at: created || Date.now(), read: false };
      m.text = kapselOffen(m) ? 'offen – antippen' : 'öffnet sich ' + fmtAuf(m.auf);
      s.inbox.push(m); L.toast('⏳ ' + P.partnerName() + ' hat dir eine Zeitkapsel geschickt – sie öffnet sich ' + (kapselOffen(m) ? 'jetzt' : fmtAuf(m.auf))); L.haptic(20);
      return true;
    });
    P.inboxType('kapsel', { icon: '⏳', open: kapselOeffnen });
  }
  /* Wird eine Kapsel fällig, sagt die App es beim nächsten Öffnen */
  function kapselCheck() {
    if (!P || !P.P) return; const s = P.P(); let neu = 0;
    (s.inbox || []).forEach((m) => { if (m.t === 'kapsel' && m.auf && !m.offenGemeldet && kapselOffen(m)) { m.offenGemeldet = true; m.text = 'offen – antippen'; m.read = false; neu++; } });
    if (neu) { L.save(); L.toast('⏳ Eine Zeitkapsel von ' + them() + ' ist jetzt offen – unter Post'); if (P.renderAll) P.renderAll(); }
  }

  /* ---------- Wochenend-Mission (Fr–So, beide Handys dieselbe) ---------- */
  const go = (fn) => () => { C('wm_go'); fn(); };
  const play = (sel) => go(() => { L.showView('play'); setTimeout(() => { const b = document.querySelector(sel); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } }, 120); });
  const sub = (name) => go(() => { L.showView('play'); if (L.showSub) L.showSub('play', name); });
  const proxy = (id) => go(() => { const b = $(id); if (b) b.click(); });
  const MISSIONEN = [
    ['👑', 'Königsflug-Duell: Wer verliert, macht das Frühstück.', play('[data-g2="koenig"]')],
    ['🎨', 'Kritzelt euch gegenseitig – ohne zu verraten, was es ist. Der andere rät.', proxy('btnKritzel')],
    ['⏳', 'Schreibt euch eine Zeitkapsel für nächsten Freitag.', go(kapselSheet)],
    ['🧠', '„Wie gut kennst du mich?“ – wer mehr richtig hat, wünscht sich den Film.', play('[data-g2="kenn"]')],
    ['🙋', '„Wer würde eher …?“ spielen und danach über die größte Überraschung reden.', play('[data-g2="wer"]')],
    ['📸', 'Macht ein Foto mit der Schmetterlings-Kamera an einem Ort, an dem ihr noch nie zusammen wart.', proxy('btnKamera')],
    ['🎯', '„Worauf habt ihr heute Bock?“ – und dann das machen, was bei beiden ja ist.', sub('match')],
    ['🎶', 'Schickt euch je einen Jingle, der zu eurer Woche passt.', proxy('btnJingle')],
    ['🌹', 'Schreibt jeder drei Gründe, warum ihr euch liebt – und tauscht sie beim Essen.', proxy('btnReasons')],
    ['🧭', 'Sucht euch ein Erlebnis aus und plant es für nächste Woche fest ein.', go(() => { const g = (window.LZ && document.querySelector('[data-go="erleben"]')); if (g) g.click(); })],
    ['🎟️', 'Verschenkt euch gegenseitig einen Gutschein, der bis Sonntag eingelöst wird.', go(() => { L.showView('wishes'); if (L.showSub) L.showSub('wishes', 'coupons'); })],
    ['🔮', 'Fragt das Orakel, was euer Wochenende bringt – und macht es wahr.', sub('oracle')],
    ['💬', 'Klartext: Jeder sagt eine Sache, die diese Woche richtig gut war.', sub('klartext')],
    ['🌸', 'Würfelwiese zu zweit – Gewinner bestimmt den Spaziergang.', play('[data-g2="wuerfel"]')],
    ['🦋', 'Wahr oder Falter: Wer mehr weiß, darf sich eine Massage wünschen.', play('[data-g2="quiz"]')],
    ['📡', '„Nah dran“: Schickt euch ein Zeichen, wenn ihr an den anderen denkt – ohne Worte.', proxy('btnNah')]
  ];
  function missionCard() {
    const wd = new Date().getDay(), on = wd === 5 || wd === 6 || wd === 0;
    let c = $('missionCard');
    if (!on) { if (c) c.remove(); return; }
    const wk = Math.floor((dayNo(L.todayKey()) + 3) / 7), m = MISSIONEN[wk % MISSIONEN.length];
    if (!c) { c = document.createElement('div'); c.id = 'missionCard'; c.className = 'card soft mission-card'; const r = $('ritualCard'); if (r) r.after(c); else return; }
    const sig = wk + '|' + R().missionDone; if (c.dataset.sig === sig) return; c.dataset.sig = sig;
    const erledigt = R().missionDone === wk;
    c.innerHTML = '<div class="eyebrow" style="margin:0 0 6px">🎁 Wochenend-Mission</div><div class="ri-q" style="font-size:19px">' + m[0] + ' ' + esc(m[1]) + '</div>' +
      '<div class="row wrap" style="justify-content:flex-start;margin-top:10px">' + (erledigt ? '<span class="ri-done" style="margin:0">✓ Geschafft – schön!</span>' : '<button type="button" class="pill-btn small primary" data-m>Los geht’s</button><button type="button" class="pill-btn small ghost" data-md>Erledigt ✓</button>') + '</div>';
    const b = c.querySelector('[data-m]'); if (b) b.onclick = m[2];
    const e = c.querySelector('[data-md]'); if (e) e.onclick = () => { R().missionDone = wk; L.save(); C('wm_done'); L.spawnHearts(10); missionCard(); schoen(); };
  }

  /* ---------- Kachel „Zeitkapsel“ in Schicken ---------- */
  const kb = $('btnKapsel'); if (kb) kb.addEventListener('click', () => { C('ka_tile'); kapselSheet(); });

  function alles() { render(); missionCard(); kapselCheck(); nachholen(); }
  document.addEventListener('lzt-neu', () => { const c = $('ritualCard'); if (c) delete c.dataset.sig; render(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') alles(); });
  setInterval(() => { if (document.visibilityState === 'visible') { render(); missionCard(); kapselCheck(); } }, 60e3); /* Mitternacht, fällige Kapseln */
  /* 3.79.0: für die Feier nach dem Verbinden (js/koppeln.js) und confirmPartner (js/partner.js) */
  const offen = () => { const x = R().days[L.todayKey()]; return !(x && x.me); };
  const zeigen = () => { L.showView('home'); render(); setTimeout(() => { const c = $('ritualCard'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 80); };
  const verbunden = () => { nachholen(); render(); };
  window.LZRI = { offen, zeigen, verbunden, render, serie, kapselSheet, missionCard, frageHeute };
  alles();
})();
