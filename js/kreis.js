/* Einkreisen & Teilen (1.0) – Werbe-Werkzeug für die eigenen Apps: Bereich mit dem Finger einkreisen, als Bild mit Link teilen.
   Bewusst ohne Abhängigkeit von einer bestimmten App, damit alle Web-Apps (Schmetterlingsfutter, DaloFuerte, MoJamba Heute …) dieselbe Datei nutzen.
   Einbau: 1. diese Datei und modern-screenshot.js (MIT) kopieren, 2. vor dem Start window.KREIS_CFG setzen, 3. diese Datei nur laden, wenn das Werkzeug eingeschaltet ist.
   KREIS_CFG = {
     app: 'Name',  link: 'https://…' (Startadresse),  kurz: 'app.beispiel.de' (steht unten im Bild),
     lib: 'js/vendor/modern-screenshot.js',  farben: ['#oben', '#unten'],  schrift: 'Schriftname',
     text: (ziel) => Vorschlag für den Beitrag,
     namen: () => [[echt, ersatz], …]  werden im Bild ersetzt, damit nichts Privates öffentlich wird,
     ziele: [{ id, titel, url }],  ziel: ({ els, text }) => id der eingekreisten Funktion (oder null)
   }
   Nichts wird hochgeladen: Das Bild entsteht im Gerät, erst der Teilen-Knopf gibt es an die gewählte App. */
(function () {
  'use strict';
  const CFG = window.KREIS_CFG; if (!CFG || window.KREIS) return;
  const host = document.createElement('div'); host.id = 'kreisHost'; host.setAttribute('data-kreis', '');
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none';
  const root = host.attachShadow({ mode: 'open' }); document.body.appendChild(host);
  root.innerHTML = '<style>' +
    '*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
    '.fab{position:absolute;width:52px;height:52px;border-radius:50%;border:2px solid #fff;background:#7a3cff;color:#fff;font-size:26px;line-height:1;pointer-events:auto;touch-action:none;box-shadow:0 4px 14px rgba(0,0,0,.45);display:grid;place-items:center;padding:0;opacity:.9}' +
    '.ov{position:absolute;inset:0;background:#000;pointer-events:auto;overflow:hidden;touch-action:none}.ov canvas{position:absolute;inset:0;width:100%;height:100%}' +
    '.tip{position:absolute;left:12px;right:12px;top:calc(10px + env(safe-area-inset-top));background:rgba(20,12,40,.92);color:#fff;border-radius:16px;padding:12px 14px;font-size:17px;line-height:1.35;text-align:center;pointer-events:none}' +
    '.bar{position:absolute;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));display:flex;gap:10px;flex-wrap:wrap}' +
    'button.b,label.b{flex:1 1 auto;min-height:50px;border-radius:25px;border:1px solid rgba(255,255,255,.35);background:rgba(20,12,40,.92);color:#fff;font-size:17px;padding:10px 16px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}' +
    'button.p{background:#7a3cff;border-color:#7a3cff;font-weight:700;width:100%}button.on{background:#fff;color:#24104d;font-weight:700}' +
    '.ed{position:absolute;inset:0;background:#17102b;color:#fff;pointer-events:auto;overflow:auto;padding:calc(10px + env(safe-area-inset-top)) 14px calc(20px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px}' +
    '.ed .top{display:flex;align-items:center;justify-content:space-between;font-size:20px;font-weight:700}.ed .x{width:46px;height:46px;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:none;color:#fff;font-size:20px}' +
    '.pv{position:relative;align-self:center;max-width:100%;touch-action:none}.pv img{display:block;max-width:100%;max-height:44vh;border-radius:14px;margin:0 auto}' +
    '.row{display:flex;gap:10px;flex-wrap:wrap}label.f{display:block;font-size:15px;opacity:.85;margin-bottom:4px}select,textarea{width:100%;font-size:17px;border-radius:14px;border:1px solid rgba(255,255,255,.35);background:#24183f;color:#fff;padding:11px 12px}textarea{min-height:104px;resize:vertical;line-height:1.4}' +
    '.hint{font-size:15px;line-height:1.4;color:#ffd9a0;margin:0}.msg{position:absolute;left:50%;top:40%;transform:translateX(-50%);background:rgba(20,12,40,.95);color:#fff;padding:14px 20px;border-radius:18px;font-size:18px;text-align:center;max-width:86%}' +
    '[hidden]{display:none!important}</style><button class="fab" type="button" aria-label="Einkreisen und teilen">◎</button>';
  const $ = (s) => root.querySelector(s), fab = $('.fab');
  const mk = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html || ''; root.appendChild(d); return d; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let ov = null, ed = null, busy = false, shot = null, rect = null, masks = [], echt = false, rahmen = true, zielId = '', blob = null, spots = [], runde = 0;

  /* ---------- Knopf: antippen = einkreisen, ziehen = verschieben ---------- */
  const pos = (() => { try { return JSON.parse(localStorage.getItem('kreis.pos') || 'null'); } catch (e) { return null; } })() || { r: 8, b: 150 };
  const place = () => { fab.style.right = Math.max(0, Math.min(innerWidth - 52, pos.r)) + 'px'; fab.style.bottom = Math.max(0, Math.min(innerHeight - 52, pos.b)) + 'px'; }; place(); addEventListener('resize', place);
  let drag = null;
  fab.addEventListener('pointerdown', (e) => { e.stopPropagation(); drag = { x: e.clientX, y: e.clientY, r: pos.r, b: pos.b, m: false }; try { fab.setPointerCapture(e.pointerId); } catch (x) {} });
  fab.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 8) drag.m = true; if (drag.m) { pos.r = drag.r - dx; pos.b = drag.b - dy; place(); } });
  fab.addEventListener('pointerup', () => { const d = drag; drag = null; if (!d) return; if (d.m) { try { localStorage.setItem('kreis.pos', JSON.stringify(pos)); } catch (e) {} } else start(); });
  fab.addEventListener('click', (e) => { if (e.detail === 0) start(); }); // Tastatur

  /* ---------- Bild der Oberfläche ---------- */
  let libP = null;
  const lib = () => libP || (libP = new Promise((ok, no) => { if (window.modernScreenshot) return ok(window.modernScreenshot); const s = document.createElement('script'); s.src = CFG.lib; s.onload = () => ok(window.modernScreenshot); s.onerror = () => { libP = null; no(new Error('lib')); }; document.head.appendChild(s); }));
  async function capture() {
    const ms = await lib(), vw = document.documentElement.clientWidth, vh = innerHeight, marked = [];
    const mark = (el, k, v) => { el.setAttribute(k, v); marked.push([el, k]); };
    /* Gescrollte Bereiche: Beim Kopieren geht die Scrollstellung verloren – ihre Kinder werden um dieselbe Strecke verschoben */
    const scroll = (el, x, y) => { if (!x && !y) return; for (const c of el.children) { const p = getComputedStyle(c).position; if (p !== 'fixed') mark(c, 'data-kr-s', x + ',' + y); } };
    document.body.querySelectorAll('*').forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || (el.tagName === 'VIDEO' && !el.videoWidth)) { mark(el, 'data-kr-x', '1'); return; }
      if (el.scrollTop > 0 || el.scrollLeft > 0) scroll(el, el.scrollLeft, el.scrollTop);
    });
    scroll(document.body, scrollX, scrollY);
    const names = echt ? [] : (CFG.namen ? CFG.namen() : []).filter((n) => n[0] && n[0].length > 1);
    const bg = [document.body, document.documentElement].map((e) => getComputedStyle(e).backgroundColor).find((c) => c && !/^rgba\(0, 0, 0, 0\)$|transparent/.test(c)) || '#ffffff';
    try {
      return await ms.domToCanvas(document.body, {
        width: vw, height: vh, scale: 3, backgroundColor: bg, timeout: 8000,
        style: { margin: '0', overflow: 'hidden' },
        filter: (n) => !(n.nodeType === 1 && (n.id === 'kreisHost' || n.hasAttribute('data-kr-x') || n.tagName === 'SCRIPT' || n.tagName === 'IFRAME')),
        onCloneNode: (c) => {
          c.querySelectorAll('[data-kr-s]').forEach((e) => {
            const [x, y] = e.getAttribute('data-kr-s').split(',').map(Number), p = e.style.position || getComputedStyle(e).position;
            if (p !== 'absolute') e.style.position = 'relative';
            e.style.top = ((parseFloat(e.style.top) || 0) - y) + 'px'; e.style.left = ((parseFloat(e.style.left) || 0) - x) + 'px'; e.style.bottom = 'auto'; e.style.right = 'auto';
          });
          if (!names.length) return;
          const res = names.map(([a, b]) => [new RegExp('(^|[^\\p{L}])' + a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=s?(?:[^\\p{L}]|$))', 'gu'), b]);
          const tw = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let n;
          while ((n = tw.nextNode())) { if (n.parentNode && n.parentNode.nodeName === 'STYLE') continue; let t = n.nodeValue; res.forEach(([r, b]) => { t = t.replace(r, (m, v) => v + b); }); if (t !== n.nodeValue) n.nodeValue = t; }
          c.querySelectorAll('input,textarea').forEach((i) => names.forEach(([a, b]) => { if (i.value === a) { i.value = b; i.setAttribute('value', b); } }));
        }
      });
    } finally { marked.forEach(([el, k]) => el.removeAttribute(k)); }
  }
  /* Rückfall und Weg für alles, was sich nicht abbilden lässt (Kamera, 3D): ein eigenes Bildschirmfoto wählen */
  async function ausDatei(f) {
    const im = await createImageBitmap(f), c = document.createElement('canvas'), k = Math.min(1, 1600 / im.width); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c;
  }
  function msg(t) { const m = mk('msg', esc(t)); return () => m.remove(); }

  async function start() {
    if (busy || ov || ed) return; busy = true; fab.hidden = true; const weg = msg('Einen Moment …'); await wait(60);
    masks = []; zielId = '';
    try { shot = await capture(); } catch (e) { shot = null; }
    weg(); busy = false;
    if (!shot) { const m = msg('Diese Ansicht lässt sich nicht abbilden. Mach ein Bildschirmfoto und wähle es unten aus.'); setTimeout(m, 4500); shot = document.createElement('canvas'); shot.width = innerWidth; shot.height = innerHeight; }
    kreisen();
  }
  const anzeige = (c) => { const k = Math.min(innerWidth / c.width, innerHeight / c.height); return { k, x: (innerWidth - c.width * k) / 2, y: (innerHeight - c.height * k) / 2 }; };

  /* ---------- Einkreisen ---------- */
  function kreisen() {
    const dpr = Math.min(2, devicePixelRatio || 1), a = anzeige(shot);
    ov = mk('ov', '<canvas></canvas><div class="tip">Mit dem Finger einkreisen, was du teilen willst – oder ein Feld antippen</div><div class="bar"><button class="b" data-all>Ganzer Bildschirm</button><label class="b">📷 Bild wählen<input type="file" accept="image/*" hidden></label><button class="b" data-x>Abbrechen</button></div>');
    const cv = ov.querySelector('canvas'), g = cv.getContext('2d'); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; g.scale(dpr, dpr);
    let pts = null;
    const draw = () => {
      g.clearRect(0, 0, innerWidth, innerHeight); g.drawImage(shot, a.x, a.y, shot.width * a.k, shot.height * a.k); g.fillStyle = 'rgba(20,8,50,.28)'; g.fillRect(0, 0, innerWidth, innerHeight);
      if (pts && pts.length > 1) { g.lineCap = g.lineJoin = 'round'; [['rgba(122,60,255,.55)', 14], ['#fff', 5]].forEach(([c, w]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); }); }
    }; draw();
    cv.addEventListener('pointerdown', (e) => { pts = [[e.clientX, e.clientY]]; ov.querySelector('.tip').hidden = true; ov.querySelector('.bar').hidden = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
    cv.addEventListener('pointermove', (e) => { if (!pts) return; pts.push([e.clientX, e.clientY]); draw(); });
    const up = () => {
      if (!pts) return; const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); let r = { l: Math.min(...xs), t: Math.min(...ys), r: Math.max(...xs), b: Math.max(...ys) };
      if (r.r - r.l < 26 && r.b - r.t < 26) r = feld(r.l, r.t) || { l: 0, t: 0, r: innerWidth, b: innerHeight }; else r = einrasten(r) || { l: r.l - 8, t: r.t - 8, r: r.r + 8, b: r.b + 8 };
      pts = null; fertig(r);
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    const fertig = (r, frei) => {
      spots = frei ? [] : unter(r); rect = { x: Math.max(0, (r.l - a.x) / a.k), y: Math.max(0, (r.t - a.y) / a.k) };
      rect.w = Math.max(20, Math.min(shot.width - rect.x, (r.r - a.x) / a.k - rect.x)); rect.h = Math.max(20, Math.min(shot.height - rect.y, (r.b - a.y) / a.k - rect.y));
      ov.remove(); ov = null;
      zielId = (CFG.ziel && CFG.ziel({ els: spots, text: spots.map((e) => (e.textContent || '').trim()).filter((t) => t && t.length < 160).join(' | ') })) || '';
      editor();
    };
    ov.querySelector('[data-all]').onclick = () => fertig({ l: 0, t: 0, r: innerWidth, b: innerHeight });
    ov.querySelector('[data-x]').onclick = close;
    ov.querySelector('input').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { shot = await ausDatei(f); } catch (x) { return; } ov.remove(); ov = null; kreisen(); };
  }
  const am = (x, y) => { host.style.visibility = 'hidden'; const l = document.elementsFromPoint(x, y); host.style.visibility = ''; return l.filter((e) => e !== host); };
  /* Antippen: das kleinste sinnvolle Feld unter dem Finger */
  function feld(x, y) {
    const A = innerWidth * innerHeight;
    for (const e of am(x, y)) { const q = e.getBoundingClientRect(), f = q.width * q.height; if (q.width > innerWidth * 0.42 && q.height > 54 && f < A * 0.85) return { l: q.left - 8, t: q.top - 8, r: q.right + 8, b: q.bottom + 8 }; }
    return null;
  }
  /* Grob eingekreist reicht: Passt der Kreis ungefähr auf ein Feld der App, wird genau dieses Feld genommen */
  function einrasten(r) {
    let best = null, bv = 0.5; const A = (r.r - r.l) * (r.b - r.t);
    unter(r).forEach((e) => { const q = e.getBoundingClientRect(); if (q.width < 60 || q.height < 40) return; const w = Math.min(r.r, q.right) - Math.max(r.l, q.left), h = Math.min(r.b, q.bottom) - Math.max(r.t, q.top); if (w <= 0 || h <= 0) return; const v = w * h / (A + q.width * q.height - w * h); if (v > bv + 0.01) { bv = v; best = q; } });
    return best && { l: best.left - 8, t: best.top - 8, r: best.right + 8, b: best.bottom + 8 };
  }
  function unter(r) {
    const set = new Set(); host.style.visibility = 'hidden';
    for (let i = 1; i < 6; i++) for (let j = 1; j < 10; j++) document.elementsFromPoint(Math.max(1, Math.min(innerWidth - 2, r.l + (r.r - r.l) * i / 6)), Math.max(1, Math.min(innerHeight - 2, r.t + (r.b - r.t) * j / 10))).forEach((e) => set.add(e));
    host.style.visibility = ''; set.delete(host); return [...set].filter((e) => e !== document.body && e !== document.documentElement);
  }

  /* ---------- Bild zusammensetzen ---------- */
  function ausschnitt() {
    const c = document.createElement('canvas'); c.width = Math.round(rect.w); c.height = Math.round(rect.h); const g = c.getContext('2d'); g.drawImage(shot, rect.x, rect.y, rect.w, rect.h, 0, 0, c.width, c.height);
    /* Verdecken: wirklich unkenntlich – auf wenige Farbfelder gemittelt, nicht nur weichgezeichnet */
    masks.forEach((m) => { const x = Math.round(m.x * c.width), y = Math.round(m.y * c.height), w = Math.round(m.w * c.width), h = Math.round(m.h * c.height); if (w < 4 || h < 4) return; const t = document.createElement('canvas'); t.width = Math.max(1, Math.min(6, Math.round(w / 50))); t.height = Math.max(1, Math.min(3, Math.round(h / 50))); const tg = t.getContext('2d'); tg.imageSmoothingQuality = 'high'; tg.drawImage(c, x, y, w, h, 0, 0, t.width, t.height); g.imageSmoothingEnabled = true; g.drawImage(t, 0, 0, t.width, t.height, x, y, w, h); });
    return c;
  }
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const zielVon = () => (CFG.ziele || []).find((z) => z.id === zielId) || null;
  const linkVon = () => (zielVon() || {}).url || CFG.link;
  function bild() {
    const s = ausschnitt(); if (!rahmen) return s;
    const W = 1080, P = 60, z = zielVon(), titel = z ? z.titel : CFG.app, c = document.createElement('canvas'), g = c.getContext('2d'), F = CFG.schrift || 'Georgia';
    g.font = '600 58px "' + F + '", Georgia, serif'; const zeilen = []; let l = '';
    titel.split(' ').forEach((w) => { const t = l ? l + ' ' + w : w; if (g.measureText(t).width > W - 2 * P && l) { zeilen.push(l); l = w; } else l = t; }); zeilen.push(l);
    const k = Math.min((W - 2 * P) / s.width, 1150 / s.height, 1.6), iw = s.width * k, ih = s.height * k, kopf = 70 + zeilen.length * 70, fuss = 130, H = Math.max(1080, Math.round(kopf + 30 + ih + fuss));
    c.width = W; c.height = H; const gr = g.createLinearGradient(0, 0, W * 0.4, H); gr.addColorStop(0, CFG.farben[0]); gr.addColorStop(1, CFG.farben[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '600 58px "' + F + '", Georgia, serif'; zeilen.forEach((t, i) => g.fillText(t, W / 2, 104 + i * 70));
    const x = (W - iw) / 2, y = kopf + 15 + (H - fuss - kopf - 30 - ih) / 2; g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 40; g.shadowOffsetY = 12; g.fillStyle = '#000'; rr(g, x, y, iw, ih, 34); g.fill(); g.restore(); g.save(); rr(g, x, y, iw, ih, 34); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(s, x, y, iw, ih); g.restore();
    g.fillStyle = '#fff'; g.font = '700 38px system-ui, sans-serif'; g.fillText(CFG.app, W / 2, H - 76); g.globalAlpha = 0.85; g.font = '30px system-ui, sans-serif'; g.fillText(CFG.kurz, W / 2, H - 34);
    return c;
  }

  /* ---------- Prüfen und teilen ---------- */
  function editor() {
    const ziele = CFG.ziele || [];
    ed = mk('ed', '<div class="top"><span>Teilen</span><button class="x" type="button" aria-label="Schließen">✕</button></div><div class="pv"><img alt="Vorschau"></div>' +
      '<div class="row"><button class="b" data-mask type="button">🖍️ Verdecken</button><button class="b" data-rahmen type="button">🖼️ Rahmen</button>' + (CFG.namen ? '<button class="b" data-namen type="button">👤 Namen</button>' : '') + '<button class="b" data-neu type="button">◎ Neu einkreisen</button></div><p class="hint"></p>' +
      (ziele.length ? '<div><label class="f">Wohin führt der Link?</label><select><option value="">Startseite der App</option>' + ziele.map((z) => '<option value="' + esc(z.id) + '">' + esc(z.titel) + '</option>').join('') + '</select></div>' : '') +
      '<div><label class="f">Text für den Beitrag</label><textarea></textarea></div><button class="b p" data-teilen type="button">Teilen …</button><div class="row"><button class="b" data-copy type="button">Text kopieren</button><button class="b" data-save type="button">Bild speichern</button></div>');
    const E = (s) => ed.querySelector(s), img = E('img'), ta = E('textarea'), sel = E('select'); let maskAn = false, url = null, von = null;
    const text = () => { ta.value = CFG.text ? CFG.text(zielVon(), linkVon()) : linkVon(); };
    const neu = async () => {
      const id = ++runde; blob = null; E('[data-teilen]').disabled = true; const c = maskAn ? ausschnitt() : bild();
      const b = await new Promise((r) => c.toBlob(r, 'image/png')); if (id !== runde || !ed) return;
      blob = b; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); img.src = url; E('[data-teilen]').disabled = maskAn;
      E('[data-mask]').classList.toggle('on', maskAn); E('[data-mask]').textContent = maskAn ? '✓ Verdecken fertig' : '🖍️ Verdecken' + (masks.length ? ' (' + masks.length + ')' : '');
      E('[data-rahmen]').classList.toggle('on', rahmen); const nb = E('[data-namen]'); if (nb) nb.textContent = echt ? '👤 Echte Namen' : '👤 Namen ersetzt';
      E('.hint').textContent = maskAn ? 'Zieh mit dem Finger über alles, was niemand sehen soll.' : 'Kurz prüfen: Sind im Bild private Nachrichten, Fotos oder Orte zu sehen?';
    };
    if (sel) { sel.value = zielId; sel.onchange = () => { zielId = sel.value; text(); neu(); }; }
    E('.x').onclick = close; text(); neu();
    E('[data-rahmen]').onclick = () => { rahmen = !rahmen; neu(); };
    E('[data-neu]').onclick = () => { ed.remove(); ed = null; masks = []; kreisen(); };
    const nb = E('[data-namen]'); if (nb) nb.onclick = async () => { echt = !echt; nb.disabled = true; const alt = { w: shot.width, h: shot.height }; try { const s = await wieder(); if (s && s.width === alt.w && s.height === alt.h) shot = s; else echt = !echt; } catch (e) { echt = !echt; } nb.disabled = false; neu(); };
    E('[data-mask]').onclick = () => { maskAn = !maskAn; neu(); };
    const pv = E('.pv'), frac = (e) => { const q = img.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - q.left) / q.width)), Math.max(0, Math.min(1, (e.clientY - q.top) / q.height))]; };
    pv.style.touchAction = 'pan-y';
    img.draggable = false;
    img.addEventListener('pointerdown', (e) => { if (!maskAn) return; e.preventDefault(); von = frac(e); try { img.setPointerCapture(e.pointerId); } catch (x) {} });
    img.addEventListener('touchmove', (e) => { if (maskAn) e.preventDefault(); }, { passive: false });
    img.addEventListener('pointerup', (e) => { if (!maskAn || !von) return; const b = frac(e), m = { x: Math.min(von[0], b[0]), y: Math.min(von[1], b[1]), w: Math.abs(von[0] - b[0]), h: Math.abs(von[1] - b[1]) }; von = null; /* ein gerader Strich verdeckt eine ganze Zeile */ const pad = 0.018; if (m.w < 0.02 && m.h < 0.02) return; m.x = Math.max(0, m.x - pad); m.y = Math.max(0, m.y - pad); m.w = Math.min(1 - m.x, m.w + 2 * pad); m.h = Math.min(1 - m.y, m.h + 2 * pad); masks.push(m); neu(); });
    const name = () => CFG.app.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + (zielId || 'bild') + '.png';
    const kopie = async () => { try { await navigator.clipboard.writeText(ta.value); return true; } catch (e) { ta.focus(); ta.select(); try { return document.execCommand('copy'); } catch (x) { return false; } } };
    const kurz = (t) => { const w = msg(t); setTimeout(w, 2600); };
    const save = () => { const a = document.createElement('a'); a.href = url; a.download = name(); a.click(); };
    E('[data-copy]').onclick = async () => kurz((await kopie()) ? 'Text kopiert' : 'Kopieren ging nicht');
    E('[data-save]').onclick = () => { if (blob) { save(); kurz('Bild gespeichert'); } };
    E('[data-teilen]').onclick = () => {
      if (!blob) return; const f = new File([blob], name(), { type: 'image/png' }); const k = kopie(); /* Facebook übernimmt bei Bildern keinen Text – darum liegt er in der Zwischenablage */
      if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], text: ta.value }).catch((e) => { if (e && e.name !== 'AbortError') { save(); kurz('Bild gespeichert – bitte von Hand hochladen'); } });
      else { save(); k.then(() => kurz('Bild gespeichert, Text kopiert')); }
    };
  }
  /* Namen umschalten: gleiche Ansicht noch einmal abbilden */
  const wieder = () => capture();
  function close() { runde++; if (ov) ov.remove(); if (ed) ed.remove(); ov = ed = null; fab.hidden = false; }
  window.KREIS = { start, close, offen: () => !!(ov || ed), aus: () => { close(); host.remove(); delete window.KREIS; }, _capture: capture };
})();
