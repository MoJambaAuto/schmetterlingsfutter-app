/* Schmetterlingsfutter – Themenreisen (LZTR, 3.81.0, Mo 24.12.2026: „Erst gratis testen“)
   Eine Themenreise sind 7 Tage zu einem Thema. Jeden Tag: ein Impuls aus der Forschung mit Quelle, eine Frage an euch beide
   und eine kleine Übung. Wie bei „Eure 2 Minuten“ geht die Antwort des Schatzes erst auf, wenn man selbst geantwortet hat.
   - Inhalte: js/themenreise-daten.js (D.themenreisen). Seite: #view-themenreise unter „Wir“; solange eine Reise läuft, dazu
     eine Karte auf „Heute“.
   - Tage: Tag 1 am Starttag, danach jeden Tag einer. Verpasste Tage lassen sich nachholen. Hat der Schatz einen Tag schon
     beantwortet (andere Zeitzone), ist er auch hier offen.
   - Verbindung: eigene Nachrichtenart „tr“ über die bekannten Wege (/msg/send, /msg/pull), Ende-zu-Ende verschlüsselt – der
     Dienst sieht nichts Neues. Jede Nachricht trägt alle eigenen Antworten der Reise mit (aw). Geht eine verloren, etwa weil der
     Schatz noch die alte Version hatte, holt die nächste sie nach. Dazu sagt jede Nachricht, welche Tage des anderen hier
     schon angekommen sind (hv); fehlt dort etwas, schickt die App ihren Stand still noch einmal – gebremst (abgleich), damit
     sich zwei Handys nie hochschaukeln. Ältere Apps zeigen „bitte aktualisieren“.
   - Antworten gehören zu der Verbindung, in der sie entstanden: Bei einer neuen Verbindung verschwinden die Antworten des
     früheren Gegenübers, und die eigenen gehen erst nach einem Tipp raus – nie von selbst (auch nicht nach dem Einspielen
     einer Sicherung). Dasselbe gilt für die Antwort auf die Frage am Ende. Auch der Starttag von früher bleibt hier: Die neue
     Verbindung erfährt nur den Tag, an dem die Reise zu ihr kam (seit).
   - Ohne Verbindung: „Handy weitergeben“. Antworten von vorher gehen nach dem Verbinden nur mit einem Tipp raus.
   - Am Ende fragt die App einmal, ob weitere Themenreisen Geld wert wären (Ja/Nein). Gezählt wird das nur mit „Anonym
     mithelfen“, als Tagessumme ohne Kennung. Texte der Reise werden nie gezählt. */
(function () {
  'use strict';
  const L = window.LZ, D = window.LUZIFER_DATA, P = window.LZP; if (!L || !D || !Array.isArray(D.themenreisen) || !D.themenreisen.length) return;
  const $ = (id) => document.getElementById(id), esc = L.esc, S = () => L.S;
  const C = (k) => { if (window.LZS) window.LZS.count(k); };
  const MAX_A = 400, PREIS = '19,99 €', RUHE_TAGE = 14, TAG = 864e5;
  const REISEN = {}; D.themenreisen.forEach((r) => { REISEN[r.id] = r; });
  const kennt = (id) => Object.prototype.hasOwnProperty.call(REISEN, id);
  const ERSTE = D.themenreisen[0].id;
  const WUNSCH = Array.isArray(D.themenWunsch) ? D.themenWunsch : [];
  const dayNo = (d) => Math.floor(Date.parse(d + 'T00:00:00Z') / TAG);
  const istTag = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(dayNo(d));
  const N = (id) => REISEN[id].tage.length;

  /* ---------- Speicher: S.tr = { r: { <reise>: { s: Starttag, pair, seit, d: { <tag>: { me, them, ex } }, end, off, zuletzt, fertigAm, ab } }, wunsch, flug } ---------- */
  function T() {
    const s = S(); if (!s.tr || typeof s.tr !== 'object') s.tr = {};
    const t = s.tr; if (!t.r || typeof t.r !== 'object') t.r = {}; if (!t.wunsch || typeof t.wunsch !== 'object') t.wunsch = {};
    return t;
  }
  function rec(id) {
    if (!kennt(id)) return null; const r = T().r[id];
    if (!r || typeof r !== 'object' || !istTag(String(r.s || ''))) return null;
    if (!r.d || typeof r.d !== 'object') r.d = {};
    return r;
  }
  const hat = (r, k) => (r.d[k] && typeof r.d[k] === 'object' ? r.d[k] : {});
  const tag = (r, k) => (r.d[k] && typeof r.d[k] === 'object' ? r.d[k] : (r.d[k] = {}));

  /* ---------- Verbindung ---------- */
  const pairId = () => { const p = P && P.P ? P.P().partner : null; return p && p.pair ? String(p.pair) : ''; };
  const linked = () => !!(P && P.paired && P.paired());
  /* Verbindung steht und ist auf diesem Handy bestätigt – vorher nimmt send() nichts an */
  const bereit = () => { const p = linked() && P.P().partner; return !!(p && p.joined && !p.check); };
  const them = () => (linked() ? P.partnerName() : S().receiver) || 'dein Schatz';
  /* Neue Verbindung: Was der frühere Schatz geantwortet hat, gehört nicht hierher. Eigene Antworten bleiben, gehen aber nur mit einem Tipp raus. */
  function paarCheck(r) {
    const jetzt = pairId();
    if (jetzt && r.pair && jetzt !== r.pair) {
      Object.keys(r.d).forEach((k) => { const x = r.d[k]; if (!x || typeof x !== 'object') return; if (x.them && !x.them.local) delete x.them; if (x.me) { x.me.local = true; x.me.sent = false; } });
      if (r.end && r.end.von === 'them') delete r.end; else if (r.end) { r.end.local = true; r.end.sent = false; delete r.end.n; }
      r.pair = jetzt; r.seit = L.todayKey(); L.save();
    } else if (jetzt && !r.pair) { r.pair = jetzt; L.save(); } /* ohne Verbindung begonnen: Die Antworten von vorher sind schon „nur hier“ */
  }

  /* Starttag, wie ihn der Schatz erfährt: Lief die Reise schon vor dieser Verbindung, zählt für ihn der Tag, an dem sie hierher kam */
  const startFuer = (r) => (r.seit && istTag(String(r.seit)) && dayNo(r.seit) > dayNo(r.s) ? r.seit : r.s);

  /* ---------- Welche Tage sind offen? ---------- */
  const frei = (id, r) => Math.max(1, Math.min(N(id), dayNo(L.todayKey()) - dayNo(r.s) + 1));
  const offen = (id, r, k) => k >= 1 && k <= N(id) && (k <= frei(id, r) || !!(hat(r, k).them && !hat(r, k).them.local));
  /* In wie vielen Tagen geht Tag k von selbst auf (nach der Uhr dieses Handys)? */
  const wann = (id, r, k) => { const bis = k - frei(id, r); return bis <= 1 ? 'morgen' : bis === 2 ? 'übermorgen' : 'in ' + bis + ' Tagen'; };
  function dran(id, r) { for (let k = 1; k <= N(id); k++) if (offen(id, r, k) && !hat(r, k).me) return k; return 0; }
  function fertig(id, r) { for (let k = 1; k <= N(id); k++) if (!hat(r, k).me) return false; return true; }
  const schoen = () => { try { if (window.LZWS && window.LZWS.moment) window.LZWS.moment(); } catch (e) { /* die Bitte um eine Bewertung darf nie etwas aufhalten */ } };

  /* ---------- Senden: immer der ganze eigene Stand der Reise, eins nach dem anderen ---------- */
  let kette = Promise.resolve();
  async function schicken(id, k, leise) {
    const r = rec(id); if (!r || !bereit()) return false;
    paarCheck(r);
    const aw = {}; for (let i = 1; i <= N(id); i++) { const m = hat(r, i).me; if (m && !m.local) aw[i] = m.a; }
    const hv = []; for (let i = 1; i <= N(id); i++) { const x = hat(r, i).them; if (x && !x.local) hv.push(i); } /* was von dir hier schon angekommen ist */
    const obj = { t: 'tr', r: id, s: startFuer(r), k: k || 0, aw, hv, title: k ? 'Tag ' + k : 'gestartet' };
    if (r.end && r.end.vote && !r.end.local) obj.v = r.end.vote;
    if (leise) obj.leise = true; /* stiller Abgleich: kein Anstupsen, keine Zeile unter „Post“ (js/partner.js send) */
    try { await P.send(obj); } catch (e) { return false; } /* später nochmal (nachholen) */
    Object.keys(aw).forEach((i) => { const m = hat(r, i).me; if (m && m.a === aw[i]) m.sent = true; });
    if (obj.v && r.end && r.end.von === 'me') r.end.sent = true;
    L.save(); return true;
  }
  const reihe = (fn) => { kette = kette.then(fn, fn); return kette; };
  function ausstehend(id, r) {
    let k = 0; for (let i = 1; i <= N(id); i++) { const m = hat(r, i).me; if (m && !m.local && !m.sent) k = i; }
    if (k) return { k, leise: false };
    if (r.end && r.end.vote && r.end.von === 'me' && !r.end.local && !r.end.sent) return { k: 0, leise: true };
    return null;
  }
  /* Dem Schatz fehlt etwas von mir (alte Version, eingespielte Sicherung, späterer eigener Start): meinen Stand still noch einmal schicken.
     Bremse: frühestens alle 5 Sekunden und höchstens AB_MAX-mal am Tag je Reise. Was auch immer zwei Handys einander melden,
     es schaukelt sich nie hoch (jede Nachricht zählt beim Dienst gegen die Tagesmenge des Paares). */
  const abgleichAm = {}, AB_MAX = 6;
  function abgleich(id) {
    const r = rec(id); if (!r || Date.now() - (abgleichAm[id] || 0) < 5000) return false;
    const heute = L.todayKey(); if (!r.ab || typeof r.ab !== 'object' || r.ab.d !== heute) r.ab = { d: heute, n: 0 };
    if (!(r.ab.n < AB_MAX)) return false;
    r.ab.n++; abgleichAm[id] = Date.now(); L.save(); reihe(() => schicken(id, 0, true)); return true;
  }
  const nachsenden = (id) => reihe(() => { const r = rec(id); if (!r || !bereit()) return false; paarCheck(r); const o = ausstehend(id, r); return o ? schicken(id, o.k, o.leise) : false; });
  function nachholen() { if (!bereit()) return; Object.keys(REISEN).forEach((id) => { const r = rec(id); if (!r) return; paarCheck(r); if (ausstehend(id, r)) nachsenden(id).then(alles); }); }

  /* ---------- Anonym mitzählen: Antwort auf die Plus-Frage und Wünsche – nur mit „Anonym mithelfen“, auch wenn das erst später eingeschaltet wird ---------- */
  const zaehlt = () => !!(window.LZS && window.LZS.ok && window.LZS.ok());
  function nachzaehlen() {
    if (!zaehlt()) return; const t = T(); let neu = false;
    Object.keys(REISEN).forEach((id) => { const r = rec(id), e = r && r.end; if (e && (e.vote === 'ja' || e.vote === 'nein') && e.von === 'me' && !e.g) { C('tr_plus:' + e.vote + ':' + id); e.g = 1; neu = true; } });
    WUNSCH.forEach((w) => { if (t.wunsch[w[0]] === 1) { C('tr_wunsch:' + w[0]); t.wunsch[w[0]] = 2; neu = true; } });
    if (neu) L.save();
  }

  /* ---------- Schritte ---------- */
  let sicht = { id: ERSTE, k: 0 }; /* k = 0: der Tag, der dran ist */
  function starten(id) {
    let r = rec(id);
    if (r && r.off) { delete r.off; r.zuletzt = Date.now(); L.save(); C('tr_wieder:' + id); }
    else if (!r) {
      r = T().r[id] = { s: L.todayKey(), pair: pairId(), d: {}, zuletzt: Date.now() }; L.save(); C('tr_start:' + id); L.haptic(15);
      if (bereit()) reihe(() => schicken(id, 0, false));
    }
    sicht.k = 0; alles(); window.scrollTo(0, 0);
  }
  function antworten(id, k) {
    const r = rec(id), ta = $('trA'); if (!r || r.off || !offen(id, r, k)) return;
    const a = ta ? ta.value.trim().slice(0, MAX_A) : '';
    if (a.length < 2) { L.toast('Schreib ein paar Worte – nur für euch zwei.'); if (ta) ta.focus(); return; }
    const x = tag(r, k); if (x.me) return;
    x.me = { a, at: Date.now(), local: !linked() }; r.zuletzt = Date.now(); L.save(); C('tr_tag:' + id + ':' + k); L.haptic(15);
    if (x.them) { L.spawnHearts(12); C('tr_beide:' + id + ':' + k); }
    if (fertig(id, r) && !r.fertigAm) { r.fertigAm = Date.now(); L.save(); C('tr_ende:' + id); L.spawnHearts(18); L.toast('🎉 Geschafft: ' + N(id) + ' Tage ' + REISEN[id].titel); }
    sicht.k = k; alles(); nachsenden(id).then(alles); if (x.them) schoen();
  }
  /* Antworten, die nur auf diesem Handy liegen (vor dem Verbinden gegeben oder aus einer früheren Verbindung), mit einem Tipp schicken */
  function nachreichen(id) {
    const r = rec(id); if (!r || !bereit()) return; paarCheck(r); let n = 0;
    for (let i = 1; i <= N(id); i++) { const m = hat(r, i).me; if (m && m.local) { m.local = false; m.sent = false; n++; } }
    if (!n) return; if (r.end && r.end.local) { delete r.end.local; r.end.sent = false; delete r.end.n; }
    L.save(); C('tr_nachgereicht:' + id); alles();
    nachsenden(id).then((ok) => { alles(); if (ok) L.toast('💌 An ' + them() + ' geschickt'); });
  }
  function weitergeben(id, k) {
    const r = rec(id), name = them(), t = REISEN[id].tage[k - 1]; if (!r || !t || !hat(r, k).me) return;
    L.openSheet('<h3>' + REISEN[id].icon + ' ' + esc(name) + ' ist dran</h3><p class="wi-big" style="font-size:20px">' + esc(t.f) + '</p>' +
      '<div class="field"><label for="trB">Antwort von ' + esc(name) + '</label><textarea id="trB" maxlength="' + MAX_A + '" rows="3"></textarea></div>' +
      '<div class="row wrap" style="justify-content:center"><button class="pill-btn primary" data-ok>Aufdecken</button><button class="pill-btn ghost" data-cancel>Abbrechen</button></div>', (sh) => {
      sh.querySelector('[data-cancel]').onclick = L.closeSheet;
      sh.querySelector('[data-ok]').onclick = () => {
        const a = sh.querySelector('#trB').value.trim().slice(0, MAX_A); if (a.length < 2) { L.toast('Ein paar Worte bitte.'); return; }
        const x = tag(r, k); if (x.them && !x.them.local) { L.closeSheet(); alles(); return; } /* inzwischen kam die echte Antwort an */
        x.them = { a, at: Date.now(), local: true }; r.zuletzt = Date.now(); L.save(); C('tr_weiter:' + id); C('tr_beide:' + id + ':' + k);
        L.closeSheet(); L.spawnHearts(12); alles(); schoen();
      };
    });
  }
  function uebung(id, k) { const r = rec(id); if (!r || !hat(r, k).me || hat(r, k).ex) return; tag(r, k).ex = Date.now(); r.zuletzt = Date.now(); L.save(); C('tr_ueb:' + id + ':' + k); L.spawnHearts(8); L.haptic(15); alles(); }
  function beenden(id) {
    const r = rec(id); if (!r || r.off) return;
    L.confirmSheet('Themenreise beenden?', 'Eure Antworten bleiben. Ihr könnt jederzeit weitermachen.', 'Beenden', () => {
      r.off = Date.now(); L.save(); C('tr_aus:' + id + ':' + (dran(id, r) || frei(id, r))); sicht.k = 0; alles(); window.scrollTo(0, 0); L.toast('Beendet. Weitermachen geht jederzeit.');
    });
  }
  function stimme(id, v) {
    const r = rec(id); if (!r || !fertig(id, r) || (r.end && r.end.vote)) return;
    r.end = { vote: v, von: 'me', at: Date.now() }; if (!linked()) r.end.local = true; /* wie die Antworten: von vor der Verbindung geht nichts von selbst raus */
    L.save(); L.haptic(15); nachzaehlen(); alles(); L.toast('Danke für eure Antwort 💛');
    nachsenden(id);
  }
  function wunsch(w) {
    const t = T(); if (!WUNSCH.some((x) => x[0] === w) || t.wunsch[w]) return;
    t.wunsch[w] = 1; L.save(); L.haptic(12); nachzaehlen(); alles(); L.toast('Danke, gemerkt 💛');
  }

  /* ---------- Eingang: Stand des Schatzes übernehmen ---------- */
  if (P && P.on) {
    P.on('tr', (obj, created) => {
      const id = String(obj.r || ''), jetzt = created || Date.now(), box = P.P();
      const eintrag = (extra) => box.inbox.push(Object.assign({ id: 'tr' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: jetzt, read: false }, extra));
      /* Reise, die diese Version noch nicht kennt: nicht verschlucken, sondern wie jede unbekannte Art anzeigen */
      if (!kennt(id)) { eintrag({ t: 'unknown', text: 'Neue Art von Nachricht – bitte die App aktualisieren (einmal schließen und neu öffnen).' }); return true; }
      const s = String(obj.s || ''), heute = dayNo(L.todayKey());
      if (!istTag(s) || dayNo(s) > heute + 1 || dayNo(s) < heute - 400) return false;
      let r = rec(id); const neuDabei = !r, R = REISEN[id], name = P.partnerName();
      if (!r) r = T().r[id] = { s, pair: pairId(), d: {}, zuletzt: Date.now() }; else paarCheck(r);
      let anders = neuDabei;
      if (dayNo(s) < dayNo(r.s)) { r.s = s; anders = true; } /* der frühere Start gilt auf beiden Handys */
      /* Lief die Reise hier schon vor dieser Verbindung und hat der Schatz in ihr früher begonnen, gilt sein Tag auch als der, den er
         von hier erfährt (es ist sein eigener). Sonst meldete er bei jeder Nachricht von Neuem, dass hier etwas fehlt. */
      if (r.seit && istTag(String(r.seit)) && dayNo(s) < dayNo(r.seit)) { r.seit = s; anders = true; }
      const aw = obj.aw && typeof obj.aw === 'object' ? obj.aw : {}, frisch = [];
      for (let k = 1; k <= N(id); k++) {
        const a = typeof aw[k] === 'string' ? aw[k].trim().slice(0, MAX_A) : ''; if (!a) continue;
        const x = tag(r, k); if (x.them && !x.them.local) continue; /* schon da */
        x.them = { a, at: jetzt }; frisch.push(k);
      }
      if (frisch.length) { anders = true; r.zuletzt = Date.now(); }
      const v = obj.v === 'ja' || obj.v === 'nein' ? obj.v : '';
      if (v && !(r.end && r.end.vote)) { r.end = { vote: v, von: 'them', at: jetzt }; anders = true; }
      const k = Math.floor(Number(obj.k)) || 0;
      if (obj.leise !== true && frisch.includes(k)) {
        const ich = !!hat(r, k).me;
        eintrag({ t: 'tr', r: id, k, text: 'Tag ' + k });
        L.toast(ich ? '✨ ' + name + ' hat Tag ' + k + ' auch beantwortet – Antworten ansehen' : R.icon + ' ' + name + ' hat Tag ' + k + ' der Themenreise beantwortet – du bist dran'); L.haptic(20);
        if (ich) setTimeout(schoen, 0);
      } else if (obj.leise !== true && neuDabei) {
        eintrag({ t: 'tr', r: id, k: 0, text: 'gestartet' });
        L.toast(R.icon + ' ' + name + ' hat die Themenreise „' + R.titel + '“ gestartet – mach mit'); L.haptic(20);
      }
      /* Fehlt dem Schatz etwas von mir? Späterer Start bei ihm, ein gesendeter Tag, der dort nicht ankam, oder meine Antwort auf die Frage am Ende */
      let fehlt = dayNo(s) > dayNo(startFuer(r));
      if (Array.isArray(obj.hv)) { const hv = obj.hv.map(Number); for (let i = 1; i <= N(id); i++) { const m = hat(r, i).me; if (m && !m.local && m.sent && !hv.includes(i)) fehlt = true; } }
      /* Die Antwort auf die Frage am Ende reicht die App höchstens zweimal nach: Hat der Schatz eine eigene, die nur bei ihm liegt, käme sie nie an */
      const stimmeFehlt = !!(r.end && r.end.vote && r.end.von === 'me' && r.end.sent && !v && (Number(r.end.n) || 0) < 2);
      if ((fehlt || stimmeFehlt) && bereit() && abgleich(id) && stimmeFehlt) { r.end.n = (Number(r.end.n) || 0) + 1; L.save(); }
      if (anders) { L.save(); setTimeout(alles, 0); }
      return anders;
    });
    P.inboxType('tr', { icon: '🌉', open: (m) => open(m && m.r, m && m.k) });
  }

  /* ---------- Seite ---------- */
  const seite = $('view-themenreise');
  /* Steht noch etwas aus, das nur mit „Anonym mithelfen“ gezählt wird? Dann ein Satz mit Knopf – höchstens einmal je Seite. */
  const wunschOffen = () => { const t = T(); return WUNSCH.some((w) => t.wunsch[w[0]] === 1); };
  const zaehlHinweis = (offen) => (!offen || zaehlt() ? '' : '<p class="tr-note">Mitgezählt wird das nur, wenn ihr anonym mithelft.</p><div class="row" style="justify-content:flex-start;margin-top:8px"><button type="button" class="pill-btn small" data-tr="info">Anonym mithelfen</button></div>');
  function wunschBlock() {
    if (!WUNSCH.length) return ''; const t = T();
    return '<div class="tr-ueb-h">Welches Thema wünscht ihr euch als Nächstes?</div><div class="chips big tr-chips" role="group" aria-label="Wunschthemen">' +
      WUNSCH.map((w) => { const an = !!t.wunsch[w[0]]; return '<button type="button" data-tr="wunsch" data-w="' + esc(w[0]) + '"' + (an ? ' class="on" aria-pressed="true" disabled' : ' aria-pressed="false"') + '>' + (an ? '✓ ' : w[1] + ' ') + esc(w[2]) + '</button>'; }).join('') + '</div>';
  }
  const HILFE = '<p class="tr-hilfe">Die Themenreise hilft beim Reden, sie ersetzt keine Paarberatung. Wenn du dich bedroht fühlst oder Angst vor deinem Partner oder deiner Partnerin hast: Hilfetelefon „Gewalt gegen Frauen“ 116 016, Hilfetelefon „Gewalt an Männern“ 0800 123 99 00 – kostenlos und vertraulich.</p>';
  function intro(id, r) {
    const R = REISEN[id];
    return '<div class="card tr-card"><div class="ri-q" style="margin-top:0">' + esc(R.kurz) + '</div><p class="tr-p">' + esc(R.intro) + '</p>' +
      '<ol class="tr-liste">' + R.tage.map((t) => '<li>' + esc(t.t) + '</li>').join('') + '</ol>' +
      '<div class="row" style="justify-content:flex-start;margin-top:16px"><button type="button" class="pill-btn primary" data-tr="start">' + (r && r.off ? 'Weitermachen' : 'Starten') + '</button></div></div>' +
      '<div class="card soft tr-card">' + wunschBlock() + zaehlHinweis(wunschOffen()) + '</div>' + HILFE;
  }
  function quelle(t, auf) {
    return '<details class="tr-src"' + (auf ? ' open' : '') + '><summary>Quelle</summary><p>' + esc(t.q[0]) + ' <a href="' + esc(t.q[1]) + '" target="_blank" rel="noopener">Studie ansehen</a></p>' +
      '<p>' + esc(t.g) + '</p><p>Die Übung ist unser Vorschlag. In dieser Form hat sie keine Studie geprüft.</p></details>';
  }
  function tagKarte(id, r, k, quelleAuf) {
    const R = REISEN[id], t = R.tage[k - 1], x = hat(r, k), name = esc(them()), n = N(id);
    const ich = x.me ? '<div class="ri-ans"><div class="ri-who">Du</div><div class="ri-txt">' + esc(x.me.a) + '</div></div>' : '';
    let lokal = 0; for (let i = 1; i <= n; i++) { const m = hat(r, i).me; if (m && m.local) lokal++; }
    const nach = x.me && x.me.local && bereit() ? '<div class="row wrap" style="justify-content:flex-start;margin-top:10px"><button type="button" class="pill-btn primary" data-tr="nach">' +
      (lokal > 1 ? 'Meine ' + lokal + ' Antworten an ' + name + ' schicken' : 'An ' + name + ' schicken') + '</button></div>' : '';
    let body;
    if (!x.me) {
      body = (x.them && !x.them.local ? '<p class="ri-lock">🔒 ' + name + ' hat schon geantwortet. Antworte, dann siehst du es.</p>' : '') +
        '<label class="sr-only" for="trA">Deine Antwort</label><textarea id="trA" class="ri-a" maxlength="' + MAX_A + '" rows="3" placeholder="Deine Antwort …"></textarea>' +
        '<div class="row" style="justify-content:flex-start;margin-top:10px"><button type="button" class="pill-btn primary" data-tr="send" data-k="' + k + '">' + (linked() ? 'Antworten' : 'Speichern') + '</button></div>';
    } else if (!x.them) {
      body = ich + (nach ? nach
        : !linked() ? '<div class="row wrap" style="justify-content:flex-start;margin-top:10px">' + (P && P.RELAY ? '<button type="button" class="pill-btn primary" data-tr="pair">Handys verbinden</button>' : '') +
          '<button type="button" class="pill-btn' + (P && P.RELAY ? ' ghost' : ' primary') + '" data-tr="pass" data-k="' + k + '">Handy weitergeben</button></div>'
        : x.me.local ? '' /* Antwort von vor der Verbindung: Der Knopf zum Schicken kommt, sobald die Verbindung bestätigt ist */
        : !bereit() ? '<p class="ri-lock">💌 Geht an ' + name + ', sobald ihr verbunden seid.</p>'
        : '<p class="ri-lock">🔒 Die Antwort von ' + name + ' erscheint hier, sobald ' + name + ' geantwortet hat.</p>' + (x.me.sent ? '' : '<p class="tr-note">Wird gesendet, sobald Netz da ist.</p>'));
    } else {
      body = ich + '<div class="ri-ans them"><div class="ri-who">' + name + '</div><div class="ri-txt">' + esc(x.them.a) + '</div></div>' + nach;
    }
    const ueb = x.me ? '<div class="tr-ueb"><div class="tr-ueb-h">🎯 Übung: ' + esc(t.u[0]) + '</div><p class="tr-p">' + esc(t.u[1]) + '</p>' +
      (x.ex ? '<div class="ri-done" style="margin:0">✓ Gemacht</div>' : '<button type="button" class="pill-btn small" data-tr="ueb" data-k="' + k + '">Gemacht ✓</button>') + '</div>' : '';
    let weiter = '';
    if (x.me && k < n) {
      weiter = offen(id, r, k + 1) ? (hat(r, k + 1).me ? '' : '<div class="row" style="justify-content:flex-start;margin-top:16px"><button type="button" class="pill-btn primary" data-tr="tag" data-k="' + (k + 1) + '">Weiter zu Tag ' + (k + 1) + '</button></div>')
        : '<p class="tr-morgen">Tag ' + (k + 1) + ' öffnet sich ' + wann(id, r, k + 1) + '.</p>';
    }
    return '<div class="card tr-card"><div class="eyebrow" style="margin:0">Tag ' + k + ' von ' + n + '</div><h3 class="tr-h">' + esc(t.t) + '</h3><p class="tr-p">' + esc(t.i) + '</p>' + quelle(t, quelleAuf) +
      '<div class="ri-q">' + esc(t.f) + '</div>' + body + ueb + weiter + '</div>';
  }
  function endKarte(id, r) {
    const R = REISEN[id], e = r.end || {}, name = esc(them());
    let h = '<div class="card tr-card tr-end"><div class="ri-q" style="margin-top:0">🎉 Geschafft: ' + N(id) + ' Tage ' + esc(R.titel) + '</div>';
    if (!e.vote) {
      /* Der Satz „ihr kauft nichts“ steht vor den Knöpfen, damit niemand aus Sorge vor einem Kauf zögert oder falsch tippt */
      h += '<p class="tr-p"><strong>Nur eine Frage, ihr kauft nichts.</strong> Wir überlegen, weitere Themenreisen zu bauen, zum Beispiel „Streiten ohne Verletzen“. Wären euch alle weiteren Themenreisen zusammen einmalig ' + PREIS + ' wert?</p>' +
        /* beide Knöpfe gleich gestaltet: Die Zählung soll zeigen, was Paare wirklich denken, kein Knopf schubst */
        '<div class="row wrap" style="justify-content:flex-start"><button type="button" class="pill-btn" data-tr="ja">Ja</button><button type="button" class="pill-btn" data-tr="nein">Nein</button></div>' +
        (zaehlt() ? '<p class="tr-note">Die Antwort wird anonym gezählt.</p>' : '');
    } else {
      h += '<p class="tr-p">' + (e.von === 'them' ? name + ' hat für euch geantwortet: ' : 'Eure Antwort: ') + (e.vote === 'ja' ? 'Ja' : 'Nein') + '. Danke!</p>';
    }
    return h + '<div style="margin-top:16px">' + wunschBlock() + '</div>' + zaehlHinweis((e.vote && e.von === 'me' && !e.g) || wunschOffen()) + '</div>';
  }
  function lauf(id, r, quelleAuf) {
    const n = N(id);
    let k = sicht.k; if (!k || !offen(id, r, k)) k = dran(id, r) || frei(id, r);
    sicht.k = k;
    let dots = '<div class="tr-dots" role="group" aria-label="Tage">';
    for (let i = 1; i <= n; i++) {
      const zu = !offen(id, r, i), da = !!hat(r, i).me;
      dots += '<button type="button" class="tr-dot' + (da ? ' done' : '') + (i === k ? ' sel' : '') + (zu ? ' zu' : '') + '" data-tr="tag" data-k="' + i + '"' + (zu ? ' aria-disabled="true"' : '') + (i === k ? ' aria-current="step"' : '') +
        ' aria-label="Tag ' + i + (da ? ', beantwortet' : zu ? ', noch zu' : ', offen') + '">' + (da ? '✓' : i) + '</button>';
    }
    dots += '</div>';
    return dots + tagKarte(id, r, k, quelleAuf) + (fertig(id, r) ? endKarte(id, r) : '') +
      '<div class="tr-fuss"><button type="button" class="tr-link" data-tr="aus">Themenreise beenden</button></div>' + HILFE;
  }
  /* Zeilen unter „Post“ gelten als gelesen, sobald die Seite den Tag zeigt (oder er längst beantwortet ist) */
  function gelesen(id, r) {
    if (!P || !P.P || !seite || !seite.classList.contains('active') || document.visibilityState !== 'visible') return;
    let neu = false;
    (P.P().inbox || []).forEach((m) => { if (m && m.t === 'tr' && m.r === id && !m.read && (!m.k || !r || m.k === sicht.k || hat(r, m.k).me)) { m.read = true; neu = true; } });
    if (neu) { L.save(); setTimeout(() => { if (P.renderAll) P.renderAll(); }, 0); }
  }
  let letztes = null;
  function render() {
    const box = $('trBody'); if (!box) return;
    const id = kennt(sicht.id) ? sicht.id : (sicht.id = ERSTE), R = REISEN[id], r = rec(id);
    if (r) paarCheck(r);
    nachzaehlen();
    const alteQ = box.querySelector('.tr-src'), quelleAuf = !!(alteQ && alteQ.open && box.dataset.k === String(sicht.k));
    const html = !r || r.off ? intro(id, r) : lauf(id, r, quelleAuf);
    gelesen(id, r && !r.off ? r : null);
    const titel = $('trTitle'); if (titel) titel.textContent = R.icon + ' ' + R.titel;
    if (html === letztes) return; letztes = html;
    const alt = $('trA'), entwurf = alt && box.dataset.k === String(sicht.k) ? alt.value : '', fokus = alt && document.activeElement === alt; /* Tippen nicht verlieren, wenn etwas ankommt */
    const marke = fokus ? [alt.selectionStart, alt.selectionEnd] : null;
    box.innerHTML = html; box.dataset.k = String(sicht.k);
    const neu = $('trA'); if (neu && entwurf) { neu.value = entwurf; if (fokus) { neu.focus(); try { neu.setSelectionRange(marke[0], marke[1]); } catch (e) { /* Schreibmarke steht dann am Ende */ } } }
  }

  /* ---------- Karte auf „Heute“ und Kachel unter „Wir“ ---------- */
  function lage(id, r) {
    const R = REISEN[id], n = N(id), d = dran(id, r);
    if (d) return { k: d, sub: 'Tag ' + d + ' von ' + n + ': ' + R.tage[d - 1].t, chip: 'Du bist dran', cls: 'turn' };
    if (fertig(id, r)) return { k: n, sub: 'Geschafft 🎉', chip: r.end && r.end.vote ? '' : 'Eine Frage noch', cls: 'ready' };
    /* alles Offene ist beantwortet: Wartet ein Tag auf den Schatz? Sonst sagen, wann es weitergeht */
    let w = 0; if (bereit()) for (let k = 1; k <= n; k++) { const x = hat(r, k); if (x.me && !x.me.local && !x.them) w = k; }
    if (w) return { k: w, sub: 'Tag ' + w + ' von ' + n + ': ' + R.tage[w - 1].t, chip: them() + ' ist dran', cls: 'wait' };
    let z = 1; while (z <= n && offen(id, r, z)) z++;
    return { k: Math.max(1, z - 1), sub: 'Tag ' + z + ' öffnet sich ' + wann(id, r, z), chip: '', cls: '' };
  }
  function aktiv(id) {
    const r = rec(id); if (!r || r.off) return null;
    if (fertig(id, r) && r.end && r.end.vote) return null;
    if (Date.now() - (Number(r.zuletzt) || 0) > RUHE_TAGE * TAG) return null;
    return r;
  }
  function heimKarte() {
    const id = ERSTE, r = aktiv(id); let c = $('trCard');
    if (!r) { if (c) c.remove(); return; }
    if (!c) {
      const home = $('view-home'); if (!home) return;
      c = document.createElement('button'); c.type = 'button'; c.id = 'trCard'; c.className = 'card tr-home';
      c.onclick = () => { C('tr_heute:' + id); const rr = aktiv(id); open(id, rr ? lage(id, rr).k : 0); };
      const nach = $('missionCard') || $('ritualCard') || $('fromPartner'); if (nach && nach.parentNode === home) nach.after(c); else home.prepend(c);
    }
    const R = REISEN[id], g = lage(id, r);
    const html = '<span class="tr-home-i" aria-hidden="true">' + R.icon + '</span><span class="tr-home-t"><b>' + esc(R.titel) + '</b><span>' + esc(g.sub) + '</span></span>' +
      (g.chip ? '<span class="chip-st ' + g.cls + '">' + esc(g.chip) + '</span>' : '');
    if (c.dataset.sig !== html) { c.dataset.sig = html; c.innerHTML = html; }
  }
  function kachel() {
    const t = $('trTile'); if (!t) return; const id = ERSTE, r = aktiv(id), g = r ? lage(id, r) : null;
    let chip = t.querySelector('.chip-st');
    if (!g || !g.chip) { if (chip) chip.remove(); return; }
    if (!chip) { chip = document.createElement('span'); t.appendChild(chip); }
    chip.className = 'chip-st ' + g.cls; chip.textContent = g.chip;
  }
  function alles() { try { render(); heimKarte(); kachel(); } catch (e) { /* die Reise darf nie etwas anderes aufhalten */ } }

  function open(id, k) {
    sicht = { id: kennt(id) ? id : ERSTE, k: Math.floor(Number(k)) || 0 };
    L.showView('themenreise'); alles(); C('tr_open:' + sicht.id);
  }

  /* ---------- Tippen auf der Seite ---------- */
  if (seite) {
    seite.addEventListener('click', (e) => {
      const su = e.target.closest && e.target.closest('.tr-src > summary'); if (su) { if (!su.parentNode.open) C('tr_quelle:' + sicht.id); return; }
      const b = e.target.closest && e.target.closest('[data-tr]'); if (!b || b.disabled) return;
      const a = b.dataset.tr, id = sicht.id, k = Math.floor(Number(b.dataset.k)) || 0;
      if (a === 'start') starten(id);
      else if (a === 'tag') {
        const r = rec(id); if (!r || k < 1 || k > N(id)) return;
        if (!offen(id, r, k)) { L.toast('Tag ' + k + ' öffnet sich ' + wann(id, r, k) + '.'); return; } /* ein Tipp auf einen Tag, der noch zu ist, sagt, wann er aufgeht */
        sicht.k = k; alles(); const c = seite.querySelector('.tr-dots'); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
      else if (a === 'send') antworten(id, k);
      else if (a === 'nach') nachreichen(id);
      else if (a === 'pair') { C('tr_verbinden:' + id); if (P && P.pairSheet) P.pairSheet(); }
      else if (a === 'pass') weitergeben(id, k);
      else if (a === 'ueb') uebung(id, k);
      else if (a === 'aus') beenden(id);
      else if (a === 'ja' || a === 'nein') stimme(id, a);
      else if (a === 'wunsch') wunsch(String(b.dataset.w || ''));
      else if (a === 'info') { if (window.LZS && window.LZS.infoSheet) { window.LZS.infoSheet(); const an = document.querySelector('#sheet [data-on]'); if (an) an.addEventListener('click', () => setTimeout(alles, 80)); } }
    });
  }

  /* Papillon fliegt vorbei (js/anreiz.js): macht höchstens dreimal auf die Reise aufmerksam, solange sie niemand begonnen hat */
  function flug() {
    const t = T(); if (rec(ERSTE) || (Number(t.flug) || 0) >= 3) return null; const R = REISEN[ERSTE];
    return { key: 'tr_' + ERSTE, text: 'Ihr seht euch selten? 7 Tage „' + R.titel + '“ ' + R.icon, go: 'Ansehen', run: () => open(ERSTE), shown: () => { const x = T(); x.flug = (Number(x.flug) || 0) + 1; L.save(); } };
  }

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { alles(); nachholen(); } });
  window.addEventListener('online', nachholen);
  setInterval(() => { if (document.visibilityState === 'visible') { alles(); nachholen(); } }, 60e3); /* Mitternacht: der nächste Tag geht auf */
  /* verbunden: js/partner.js confirmPartner – Antworten, die auf die Bestätigung gewartet haben, gehen jetzt raus */
  window.LZTR = { open, render: alles, flug, verbunden: () => { nachholen(); alles(); } };
  alles(); nachholen();
})();
