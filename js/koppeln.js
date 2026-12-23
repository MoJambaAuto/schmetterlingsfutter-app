/* Schmetterlingsfutter – Handys koppeln komplett in der App (3.23.0)
   - Einrichtung: eigener Schritt „Verbindet eure Handys“ mit zwei großen Wegen (Code scannen / Code zeigen)
   - Scanner mit der Handykamera direkt in der App (eingebaute Erkennung, sonst jsQR), auch aus einem Bild
   - Feier mit fliegenden Schmetterlingen, sobald die Verbindung steht (auf beiden Handys) */
(function () {
  'use strict';
  const D = window.LUZIFER_DATA, L = window.LZ; if (!D || !L) return;
  const S = () => L.S, P = () => window.LZP;
  const $ = (id) => document.getElementById(id), esc = L.esc;
  const HUES = [0, 40, 95, 150, 200, 260, 310];
  const calm = () => S().motion === false || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const C = (k) => window.LZS && window.LZS.count(k);

  /* ---------- Feier: Schmetterlinge fliegen auseinander ---------- */
  function celebrate(name) {
    if ($('pairParty')) return;
    const el = document.createElement('div'); el.id = 'pairParty'; el.className = 'party'; el.setAttribute('role', 'status');
    /* 3.79.0: Nach dem Verbinden geht es gleich weiter – zur Frage des Tages, solange sie hier noch offen ist */
    const frage = !!(window.LZRI && window.LZRI.offen && window.LZRI.offen());
    const who = name || (P() && P().partnerName()) || S().receiver;
    el.innerHTML = '<div class="party-card"><div class="party-big">💞</div><h2>Verbunden!</h2><p>Du und ' + esc(who) + ' – ab jetzt landet alles direkt beim anderen.</p>' +
      (frage ? '<button type="button" class="pill-btn primary" data-frage>Eure erste Frage ›</button><button type="button" class="pill-btn ghost" data-ok style="margin-top:10px">Später</button>' : '<button type="button" class="pill-btn primary" data-ok>Wie schön ✨</button>') + '</div>';
    document.body.appendChild(el); L.haptic(30);
    const close = () => { el.classList.add('gone'); setTimeout(() => el.remove(), 400); };
    const fr = el.querySelector('[data-frage]'); if (fr) fr.onclick = () => { close(); C('pair_frage'); window.LZRI.zeigen(); };
    el.querySelector('[data-ok]').onclick = close; el.onclick = (e) => { if (e.target === el) close(); };
    if (!calm()) {
      for (let i = 0; i < 26; i++) {
        const b = document.createElement('span'); b.className = 'party-b'; b.textContent = i % 5 === 4 ? '💗' : '🦋';
        b.style.filter = 'hue-rotate(' + HUES[i % HUES.length] + 'deg) saturate(1.4)'; el.appendChild(b);
        const ang = Math.random() * 6.283, dist = 160 + Math.random() * 260, dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist - 80;
        b.animate([{ transform: 'translate(-50%,-50%) scale(.3) rotate(0)', opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(' + (0.8 + Math.random() * 0.8) + ') rotate(' + ((Math.random() - 0.5) * 70) + 'deg)', opacity: 0 }],
          { duration: 1800 + Math.random() * 1400, delay: Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
      }
    }
    if (L.spawnHearts) L.spawnHearts(16);
    setTimeout(() => { if (document.body.contains(el)) close(); }, frage ? 15000 : 6500);
    C('pair_done');
  }

  /* ---------- Auswahl: scannen oder zeigen ---------- */
  /* 3.79.0: Wer mit „Erst mal reinschauen“ gestartet ist, heißt noch „Hase“ und „Darling“. Vor dem Verbinden nach den Namen fragen –
     sonst fragt das andere Handy „Verbunden mit Hase. Ist das dein Schatz?“. */
  const namenFehlen = () => S().sender === 'Hase' && S().receiver === 'Darling' && !S().namenOk; /* namenOk: einmal gefragt – wer wirklich so heißt, kommt weiter */
  function namen(weiter) {
    if (!namenFehlen()) { weiter(); return; }
    L.openSheet('<h3>💞 Wie heißt ihr zwei?</h3><div class="field"><label for="nmS">Dein Name</label><input id="nmS" maxlength="18" autocomplete="off"></div><div class="field"><label for="nmR">Name deines Schatzes</label><input id="nmR" maxlength="18" autocomplete="off"></div>' +
      '<div class="row"><button class="pill-btn ghost" data-cancel>Später</button><button class="pill-btn primary" data-ok>Weiter</button></div>', (sh) => {
      sh.querySelector('[data-cancel]').onclick = L.closeSheet;
      sh.querySelector('[data-ok]').onclick = () => {
        const a = sh.querySelector('#nmS').value.trim(), b = sh.querySelector('#nmR').value.trim(); if (!a || !b) { L.toast('Bitte beide Namen eintragen'); return; }
        S().sender = a; S().receiver = b; S().namenOk = 1; L.save(); L.renderHeader(); L.closeSheet(); P().renderAll(); weiter();
      };
    });
  }
  function chooser() {
    if (namenFehlen()) { namen(chooser); return; }
    const name = esc(S().receiver);
    L.openSheet('<h3>💞 Handys verbinden</h3><p class="about" style="font-size:17px;margin-bottom:12px">Ohne Konto, verschlüsselt.</p>' +
      '<button type="button" class="pair-choice" data-invite><span class="pc-i">💌</span><span class="pc-b"><b>Einladung schicken</b><small>Per Link, z. B. in WhatsApp. ' + name + ' braucht die App noch nicht</small></span></button>' +
      '<button type="button" class="pair-choice" data-scan><span class="pc-i">📷</span><span class="pc-b"><b>Code scannen</b><small>' + name + ' zeigt den Code in der App</small></span></button>' +
      '<button type="button" class="pair-choice" data-show><span class="pc-i">✨</span><span class="pc-b"><b>Meinen Code zeigen</b><small>Ihr sitzt gerade nebeneinander</small></span></button>' +
      '<details class="pair-manual"><summary>Code oder Link eingeben</summary><div class="field" style="margin-top:10px"><input id="pf-code" maxlength="200" placeholder="ABCDEF-GHJKL-MNPQR-STUVW-XYZ234-…" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Code"></div><button class="pill-btn" data-join>Beitreten</button></details>' +
      '<div class="row" style="margin-top:12px"><button class="pill-btn ghost" data-cancel>Später</button></div>', (sh) => {
      sh.querySelector('[data-cancel]').onclick = L.closeSheet;
      sh.querySelector('[data-scan]').onclick = () => { L.closeSheet(); scan(); };
      sh.querySelector('[data-invite]').onclick = (e) => show(e.currentTarget, 'link');
      sh.querySelector('[data-show]').onclick = (e) => show(e.currentTarget);
      sh.querySelector('[data-join]').onclick = (e) => { const v = sh.querySelector('#pf-code').value; P().doJoin(v, e.currentTarget); };
    });
  }
  async function show(btn, art) { /* art 'link' (3.79.0): Einladung zum Verschicken, sonst QR-Code für nebeneinander */
    if (btn) { btn.disabled = true; }
    try { await P().createPair(); L.closeSheet(); P().renderAll(); P().pairSheet(art === 'link' ? 'link' : 'qr'); C(art === 'link' ? 'pair_invite' : 'pair_show'); }
    catch (e) { if (btn) btn.disabled = false; L.toast('Keine Verbindung zum Dienst – ' + (navigator.onLine ? 'später nochmal' : 'du bist offline')); }
  }

  /* ---------- Scanner ---------- */
  let root = null, stream = null, raf = 0, detector = null, busy = false, last = 0, done = false;
  async function getDetector() {
    if (detector) return detector;
    try {
      if ('BarcodeDetector' in window) {
        const f = window.BarcodeDetector.getSupportedFormats ? await window.BarcodeDetector.getSupportedFormats() : ['qr_code'];
        if (f.includes('qr_code')) { const bd = new window.BarcodeDetector({ formats: ['qr_code'] }); detector = async (src) => { const r = await bd.detect(src); return r && r[0] ? r[0].rawValue : ''; }; return detector; }
      }
    } catch (e) { /* weiter mit jsQR */ }
    if (!window.jsQR) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'js/vendor/jsqr.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    const cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true });
    detector = async (src) => {
      const w0 = src.videoWidth || src.naturalWidth || src.width, h0 = src.videoHeight || src.naturalHeight || src.height; if (!w0 || !h0) return '';
      const k = Math.min(1, 720 / Math.max(w0, h0)); cv.width = Math.round(w0 * k); cv.height = Math.round(h0 * k); x.drawImage(src, 0, 0, cv.width, cv.height);
      const img = x.getImageData(0, 0, cv.width, cv.height); const r = window.jsQR(img.data, cv.width, cv.height, { inversionAttempts: 'attemptBoth' });
      return r ? r.data : '';
    };
    return detector;
  }
  function codeFrom(text) {
    const t = String(text || '').trim(); const m = /[?&]pair=([^&#\s]+)/.exec(t); const raw = m ? decodeURIComponent(m[1]) : t;
    const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    /* 3.71.2: Codes haben 18, 26 oder 32 Zeichen (seit 3.48.1 meist 32) – vorher nur 18, daher wurde jeder neue QR-Code abgelehnt */
    return [18, 26, 32].includes(clean.length) && /^[A-Z0-9]+$/.test(clean) ? raw : '';
  }
  async function found(text) {
    const code = codeFrom(text);
    if (!code) { const now = Date.now(); if (now - last > 3000) { last = now; L.toast('Das ist kein Schmetterlingsfutter-Code 🦋'); } return false; }
    done = true; L.haptic(25);
    const fr = root && root.querySelector('.scan-frame'); if (fr) fr.classList.add('hit');
    await new Promise((r) => setTimeout(r, 450)); close(); C('pair_scan_ok');
    const ok = await P().doJoin(code); return ok;
  }
  async function loop() {
    if (!root || done) return; raf = requestAnimationFrame(loop);
    const v = root.querySelector('video'); if (busy || !v || v.readyState < 2) return;
    busy = true;
    try { const det = await getDetector(); const txt = await det(v); if (txt && !done) await found(txt); } catch (e) { /* nächster Versuch */ }
    finally { setTimeout(() => { busy = false; }, 160); }
  }
  async function scan() {
    if (root) return; done = false; C('pair_scan');
    if (P() && P().paired && P().paired() && !P().joined()) await P().leavePair(true); // eigener, noch unbenutzter Code wird ersetzt
    root = document.createElement('div'); root.className = 'cam scan'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Code scannen');
    root.innerHTML = '<div class="cam-top"><button type="button" class="icon-btn" data-x aria-label="Scanner schließen">✕</button><span class="cam-title">📷 Code scannen</span><span style="width:44px"></span></div>' +
      '<div class="cam-stage"><video playsinline muted autoplay></video><div class="scan-frame"><i></i><i></i><i></i><i></i>' +
      ['', '', '', '', '', ''].map((_, i) => '<span class="scan-b" style="--d:' + (i * -1.1) + 's;filter:hue-rotate(' + HUES[i] + 'deg) saturate(1.4)">🦋</span>').join('') + '</div>' +
      '<div class="scan-hint">Halte die Kamera auf den Code im Handy von ' + esc(S().receiver) + '</div><div class="cam-msg hidden"></div></div>' +
      '<div class="scan-bar"><button type="button" class="pill-btn small" data-pick>🖼️ Bild vom Code</button><button type="button" class="pill-btn small" data-type>⌨️ Code eintippen</button></div>' +
      '<input type="file" accept="image/*" class="hidden" id="scanFile">';
    document.body.appendChild(root); document.documentElement.classList.add('cam-open');
    root.querySelector('[data-x]').onclick = close;
    root.querySelector('[data-type]').onclick = () => { close(); typeSheet(); };
    root.querySelector('[data-pick]').onclick = () => root.querySelector('#scanFile').click();
    root.querySelector('#scanFile').addEventListener('change', async (e) => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      const url = URL.createObjectURL(f); const img = new Image();
      img.onload = async () => { try { const det = await getDetector(); const txt = await det(img); URL.revokeObjectURL(url); if (!txt) { L.toast('Im Bild ist kein Code zu erkennen'); return; } await found(txt); } catch (err) { L.toast('Bild nicht lesbar'); } };
      img.src = url;
    });
    getDetector().catch(() => {});
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { noCam('Die Kamera lässt sich hier nicht öffnen.'); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
      if (!root) { stream.getTracks().forEach((t) => t.stop()); return; }
      const v = root.querySelector('video'); v.srcObject = stream; await v.play().catch(() => {}); loop();
    } catch (e) { noCam(e && e.name === 'NotAllowedError' ? 'Die Kamera ist nicht erlaubt. Erlaube sie in den Browser-Einstellungen für diese App.' : 'Keine Kamera gefunden.'); }
  }
  function noCam(text) {
    C('pair_scan_nocam'); const m = root && root.querySelector('.cam-msg'); if (!m) return; m.classList.remove('hidden');
    m.innerHTML = '<p>' + esc(text) + ' Du kannst ein Bild vom Code wählen (z. B. ein Bildschirmfoto) oder den Code eintippen.</p><div class="row wrap"><button class="pill-btn primary" data-pick2>🖼️ Bild vom Code</button><button class="pill-btn" data-type2>⌨️ Eintippen</button></div>';
    m.querySelector('[data-pick2]').onclick = () => root.querySelector('#scanFile').click();
    m.querySelector('[data-type2]').onclick = () => { close(); typeSheet(); };
  }
  function close() {
    cancelAnimationFrame(raf); if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    if (root) { root.remove(); root = null; } document.documentElement.classList.remove('cam-open');
  }
  function typeSheet() {
    L.openSheet('<h3>⌨️ Code eintippen</h3><div class="field"><label for="pf-code2">Code von ' + esc(S().receiver) + '</label><input id="pf-code2" maxlength="200" placeholder="ABCDEF-GHJKL-MNPQR-STUVW-XYZ234-…" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>' +
      '<div class="row"><button class="pill-btn ghost" data-cancel>Abbrechen</button><button class="pill-btn primary" data-join>Beitreten</button></div>', (sh) => {
      sh.querySelector('[data-cancel]').onclick = L.closeSheet;
      sh.querySelector('[data-join]').onclick = (e) => P().doJoin(sh.querySelector('#pf-code2').value, e.currentTarget);
    });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && root) close(); });

  /* ---------- Einrichtung: Schritt „Verbindet eure Handys“ ---------- */
  function obStep() {
    const step = document.querySelector('.ob-step[data-step="4"]'); if (!step) return;
    const pending = S().pendingPair;
    const body = step.querySelector('.ob-pair-body');
    /* 3.79.0: Name aus dem Eingabefeld (vorher stand hier der Vorgabename „Darling“) und gleich hier verbinden statt in einem weiteren Fenster.
       Der Link kann von jedem stammen (3.75.0, B9): Wir behaupten nicht, er komme vom Schatz. „Ist das dein Schatz?“ kommt danach wie bisher. */
    if (pending) {
      const nm = esc(($('obReceiver') && $('obReceiver').value.trim()) || 'dein Schatz');
      body.innerHTML = '<p class="about" style="font-size:18px;margin-bottom:14px">Du hast einen Verbindungs-Link geöffnet. Verbinde nur, wenn ihn dir <b>' + nm + '</b> geschickt hat.</p><button type="button" class="pill-btn primary" id="obPairJoin" style="width:100%;margin-bottom:14px">Verbinden und starten ❤</button>';
      $('obPairJoin').onclick = () => { const code = S().pendingPair; S().pendingPair = null; L.save(); $('obFinish').click(); C('pair_ob_join'); setTimeout(() => P().doJoin(code), 300); };
    }
    const fin = $('obFinish'); if (fin) fin.textContent = pending ? 'Ohne Verbinden starten' : 'Später verbinden';
  }
  /* 3.79.0: Wer über eine Einladung kommt, sieht das sofort und richtet nur das Nötigste ein (Namen, verbinden) */
  function obEingeladen() {
    const ob = $('onboarding'), step = document.querySelector('.ob-step[data-step="0"]'); if (!ob || !step || S().onboarded || !S().pendingPair || $('obInvite')) return;
    ob.classList.add('ob-invited');
    const ios = P().iosBrowser && P().iosBrowser(), box = document.createElement('div'); box.id = 'obInvite'; box.className = 'ob-invite';
    box.innerHTML = '<b>💌 Du bist eingeladen</b><p>Nur noch eure zwei Namen, dann verbindet ihr eure Handys.</p>' +
      (ios ? '<p class="ob-ios">📱 <b>iPhone:</b> Am besten zuerst in Safari auf Teilen, dann „Zum Home-Bildschirm“. Die App dort öffnen und den Code eingeben. Oder einfach hier weitermachen.</p><button type="button" class="pill-btn small" data-copy>Code kopieren</button>' : '');
    const cp = box.querySelector('[data-copy]'); if (cp) cp.onclick = async () => { const c = S().pendingPair; try { await navigator.clipboard.writeText(c); L.toast('Code kopiert 📋'); } catch (e) { L.toast(c); } };
    step.insertBefore(box, step.firstChild); C('pair_ob_invited');
  }
  obEingeladen();
  /* „Ohne Verbinden starten“: Einladung hier nicht noch einmal als Fenster anbieten (der Link gilt weiter). Läuft vor dem Klick-Handler von app.js. */
  const of = $('obFinish'); if (of) of.addEventListener('click', () => { if (!S().onboarded && S().pendingPair) { S().pendingPair = null; L.save(); } }, true);
  const ps = $('obPairScan'), pw = $('obPairShow'), pi = $('obPairInvite');
  if (pi) pi.onclick = () => { S().obPairChoice = 'link'; $('obFinish').click(); setTimeout(() => show(null, 'link'), 450); };
  if (ps) ps.onclick = () => { S().obPairChoice = 'scan'; $('obFinish').click(); setTimeout(scan, 450); };
  if (pw) pw.onclick = () => { S().obPairChoice = 'show'; $('obFinish').click(); setTimeout(() => show(), 450); };
  document.querySelectorAll('#onboarding [data-next]').forEach((b) => b.addEventListener('click', () => setTimeout(obStep, 30)));

  window.LZC = { celebrate, namen, namenFehlen, chooser, scan, show, codeFrom, closeScan: close };
})();
