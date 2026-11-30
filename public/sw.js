const CACHE_NAME = 'sisain-v6';
const STATIC_ASSETS = [
  '/',
  '/manifest.json',
  '/sisain.png',
  '/sisa_in_lew_logo.png',
  '/logo_sisa.in_512x512.png',
  '/sisa.in_financial_illustration_transparent.png',
  '/icon-192.png',
  '/icon-512.png',
  '/pics/boy.png',
  '/pics/girl.png',
  '/qr_pembayaran.jpg',
  '/category/makan_minum.png',
  '/category/kopi.png',
  '/category/transport.png',
  '/category/belanja.png',
  '/category/kosan.png',
  '/category/hiburan.png',
  '/category/tak_terduga.png',
  '/category/gaji.png',
  '/category/side_husle.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Hanya cache GET request dan abaikan request ke API / Supabase
  if (event.request.method !== 'GET' || event.request.url.includes('/api/')) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        // Return cached, sambil update cache di background (stale-while-revalidate)
        fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, networkResponse));
            }
          })
          .catch(() => {});
        return cachedResponse;
      }

      return fetch(event.request)
        .then((networkResponse) => {
          if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
            return networkResponse;
          }
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseToCache));
          return networkResponse;
        })
        .catch(() => {
          // Fallback offline bila request halaman
          if (event.request.mode === 'navigate') {
            return caches.match('/');
          }
        });
    })
  );
});

