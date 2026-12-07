// Keeps the app opening offline. The page is always fetched fresh first, so updates arrive on reload.
const C = 'rota-v3';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C && k !== 'rota-tiles').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname.includes('osrm') || u.hostname.includes('nominatim') || u.pathname.endsWith('version.json')) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then((r) => { const c = r.clone(); caches.open(C).then((x) => x.put('./', c)); return r; }).catch(() => caches.match('./')));
    return;
  }
  if (u.hostname.includes('tile.openstreetmap.org')) {
    e.respondWith(caches.open('rota-tiles').then((c) => c.match(e.request).then((m) => m || fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  // app files have hashed names, so cache-first is safe
  e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then((r) => {
    if (r.ok && (u.origin === location.origin || u.hostname.includes('fonts.g'))) { const c = r.clone(); caches.open(C).then((x) => x.put(e.request, c)); }
    return r;
  })));
});
