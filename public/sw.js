// Lets the installed app open without a signal. Tries the network first so an update is never stuck, but stops waiting after 3 seconds if there is a saved copy.
const CACHE = 'komyut-app-2';
const FILES = ['/app', '/app/map', '/offline-data.json', '/app/app.webmanifest',
  ...['app.css', 'app.js', 'guide.js', 'leaflet.css', 'leaflet.js', 'routes.json', 'map_jeepney.webp', 'map_tricycle.webp', 'map_bus.webp', 'icon-180.png', 'komyut_mark.svg', 'ic_search.svg', 'ic_traffic_on.svg', 'ic_locate.svg', 'ic_close.svg', 'ic_pin.svg'].map((f) => '/app/' + f),
  ...['Gabarito-ExtraBold', 'Barlow-Medium', 'Barlow-SemiBold', 'Barlow-Bold'].map((f) => `/fonts/${f}.woff2`), ...['jeepney', 'tricycle', 'bus'].map((f) => `/media/${f}.webp`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  const fresh = fetch(e.request).then((r) => { if (r.status === 200) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); } return r; });
  const saved = () => caches.match(e.request, { ignoreSearch: true });
  const late = new Promise((ok) => setTimeout(ok, 3000)).then(saved).then((r) => r || fresh);
  e.respondWith(Promise.race([fresh, late]).catch(() => saved().then((r) => r || Response.error())));
});
