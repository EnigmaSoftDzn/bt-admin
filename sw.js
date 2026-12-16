const CACHE_NAME = 'pwa-v19';  // ← subido
const ASSETS = [
  './',
  './index.html',
  './inventario.html',
  './pantallas.html',
  './pantallas.js',     // ← NUEVO
  './ventas.html',
  './ventas.js',
  './styles.css',
  './app.js',
  './manifest.json'
];
// ============================================
// INSTALL: precachear assets
// ============================================
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

// ============================================
// ACTIVATE: limpiar cachés viejas + avisar a las pestañas
// ============================================
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(
          keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then(clientsList => {
        clientsList.forEach(client => {
          client.postMessage({ type: 'SW_UPDATED', cache: CACHE_NAME });
        });
      })
  );
});

// ============================================
// FETCH: network-first con fallback a caché
// ============================================
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;

  const url = new URL(e.request.url);

  // ⚠️ NO interceptar Firebase, gstatic ni SheetJS CDN
  if (
    url.hostname.includes('firebase') ||
    url.hostname.includes('googleapis') ||
    url.hostname.includes('gstatic') ||
    url.hostname.includes('sheetjs')
  ) {
    return;
  }

  e.respondWith(
    fetch(e.request)
      .then((networkResponse) => {
        const responseClone = networkResponse.clone();
        caches.open(CACHE_NAME).then(cache => {
          cache.put(e.request, responseClone);
        });
        return networkResponse;
      })
      .catch(() => {
        return caches.match(e.request).then((cachedResponse) => {
          if (!cachedResponse) return cachedResponse;

          if (cachedResponse.redirected) {
            return new Response(cachedResponse.body, {
              headers: cachedResponse.headers,
              status: cachedResponse.status,
              statusText: cachedResponse.statusText
            });
          }
          return cachedResponse;
        });
      })
  );
});