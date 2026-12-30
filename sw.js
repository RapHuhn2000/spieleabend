// Macht die Seite installierbar und lässt sie ohne Netz starten.
// Immer zuerst aus dem Netz, damit Updates sofort ankommen; der Speicher ist nur der Ersatz.
const CACHE = 'spieleabend-1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const library = ['cdn.tailwindcss.com', 'unpkg.com'].includes(url.hostname);
  if (request.method !== 'GET' || (url.origin !== location.origin && !library)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
      return response;
    } catch (error) {
      const stored = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
      if (stored) return stored;
      throw error;
    }
  })());
});
