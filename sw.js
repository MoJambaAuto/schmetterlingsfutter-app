/* Schmetterlingsfutter Service Worker – App-Shell offline verfügbar machen. */
const CACHE = 'schmetterlingsfutter-v3.81.1';
const ASSETS = [
  './', './index.html', './privacy.html', './manifest.webmanifest',
  './css/app.css', './css/klar.css', './js/umzug.js', './js/data.js', './js/data2.js', './js/vendor/qrcode.js', './js/app.js', './js/tagesfutter.js', './js/features.js', './js/antwort.js', './js/geschenk.js', './js/zurueck.js', './js/jagd.js', './js/raum.js', './js/empfehlung.js', './js/amazonstart.js', './js/buehne.js', './js/neu.js', './js/feinschliff.js', './img/falter.webp', './img/koenig-io.webp', './img/koenig-ma.webp', './js/partner.js', './js/naehe.js', './js/ritual.js', './js/themenreise-daten.js', './js/themenreise.js', './js/extra.js', './js/pfade.js', './js/reisen.js', './pfade/fuerteventura-sued/fuerteventura-sued.json', './js/wissen.js', './js/frag.js', './js/anreiz.js', './js/kamera.js', './js/daten.js', './js/familie-daten.js', './js/familie.js', './js/koppeln.js', './js/spiele.js', './js/echtzeit.js', './js/kennen.js', './js/spiele2.js', './js/stats.js', './js/weitersagen.js', './js/zeig.js',
  './fonts/PlayfairDisplay-400.woff2', './fonts/PlayfairDisplay-400i.woff2',
  './fonts/Lato-300.woff2', './fonts/Lato-400.woff2', './fonts/Lato-700.woff2',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'
];
const META = 'sf-meta'; // kleiner Merkzettel der App für den Service Worker (Name des Schatzes), bleibt über Versionen erhalten
self.addEventListener('install', (e) => {
  // cache:'reload' = am Browser-Zwischenspeicher vorbei laden, damit eine neue Version nie alte Dateien einsammelt
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== META && k.indexOf('sf-pfade-') !== 0).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).pathname.includes('/hoerprobe/')) return; // Hörprobe immer frisch aus dem Netz
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
      /* 3.52.0: Reise-Fotos der Liebespfade liegen in einem eigenen Speicher (sf-pfade-…), der Updates übersteht – hier nicht doppelt ablegen */
      if (res.ok && new URL(e.request.url).origin === location.origin && !(e.request.url.indexOf('/pfade/') > 0 && e.request.url.indexOf('/bilder/') > 0)) {
        const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});

/* ---------- Mitteilungen aufs Handy ----------
   Der Vermittlungsdienst stupst nur an (Push ohne Inhalt). Ist die App gerade offen und vorn, meldet sie sich selbst. */
async function merkzettel() {
  try { const c = await caches.open(META); const r = await c.match('./__meta'); if (r) return (await r.json()) || {}; } catch (e) {}
  return {};
}
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const front = wins.filter((w) => w.visibilityState === 'visible' && w.focused);
    if (front.length) { front.forEach((w) => w.postMessage({ t: 'push' })); return; }
    const m = await merkzettel(), name = m.partner;
    await self.registration.showNotification('Schmetterlingsfutter', {
      /* 3.80.0: Einladung war noch offen. Bewusst ohne „dein Schatz“ – ob es stimmt, fragt die App („Ist das dein Schatz?“). */
      body: m.offen ? 'Deine Einladung wurde angenommen 💞 Tippen und bestätigen' : 'Neues von ' + (name || 'deinem Schatz') + ' 💌', icon: './icons/icon-192.png', tag: 'sf-neu', renotify: true, data: { url: './?postfach=1' }
    });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) { if ('focus' in w) { try { await w.focus(); } catch (err) {} w.postMessage({ t: 'postfach' }); return; } }
    await self.clients.openWindow('./?postfach=1');
  })());
});
