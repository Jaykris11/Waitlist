// Lets the installed app open without a signal. Always tries the network first, so an update is never stuck behind an old copy.
const CACHE = 'komyut-app';
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/app', '/app/map', '/app/app.css', '/app/app.js', '/app/leaflet.css', '/app/leaflet.js', '/app/routes.json'])).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.status === 200) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request).then((r) => r || Response.error())));
});
