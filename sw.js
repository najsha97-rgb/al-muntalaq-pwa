const CACHE_NAME = 'almuntalaq-v104-pbi-pbi-buku-infaq-v2';
const ASSETS_TO_CACHE = [
  './images/qr-infaq-duitnow.jpg',
  './',
  './index.html',
  './css/style.css?v=20261218_v104_pbi',
  './js/app.js?v=20261218_v103_uiv2r2',
  './data/almuntalaq_quotes.js?v=20261212_v98_translit',
  './data/almuntalaq_quotes.json',
  './data/almuntalaq_data.js?v=20261218_v101_smooth1',
  './data/almuntalaq_quiz.js?v=20261212_v98_translit',
  './data/almuntalaq_extras.js?v=20261212_v98_translit',
  './data/almuntalaq_data.json',
  './almuntalaq_islamic_icon.jpg',
  './manifest.json',
  './images/hero-bg.jpg',
  './images/hero-bg-dark.jpg',
  './images/infografik-01.svg',
  './images/infografik-02.svg',
  './images/infografik-03.svg',
  './images/infografik-04.svg',
  './images/infografik-05.svg',
  './images/infografik-06.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/favicon.png',
  './js/baqarah-player.js?v=1',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[ServiceWorker] Caching app shell v3');
      return cache.addAll(ASSETS_TO_CACHE);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keyList) => {
      return Promise.all(keyList.map((key) => {
        if (key !== CACHE_NAME) {
          console.log('[ServiceWorker] Removing old cache', key);
          return caches.delete(key);
        }
      }));
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.headers.has('range') || /\.mp3(\?|$)/i.test(e.request.url)) return;
  // Hanya proses request kaedah GET
  if (e.request.method !== 'GET') return;

  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  // Strategi Network-First untuk Navigasi (HTML), Data JS/JSON, dan App JS
  const isHtml = e.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/') || url.search.includes('v=');
  const isDynamicContent = url.pathname.includes('/data/') || url.pathname.includes('/js/');

  if (isHtml || isDynamicContent) {
    e.respondWith(
      fetch(e.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(e.request, responseClone));
          }
          return networkResponse;
        })
        .catch(() => {
          // Bila tiada internet (offline), gunakan cache
          return caches.match(e.request).then((cachedResponse) => {
            return cachedResponse || (isHtml ? caches.match('./index.html') : null);
          });
        })
    );
    return;
  }

  // Cache-First untuk aset statik (imej, ikon, css, pdf)
  e.respondWith(
    caches.match(e.request).then((response) => {
      return response || fetch(e.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && e.request.url.startsWith('http')) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, responseClone));
        }
        return networkResponse;
      });
    })
  );
});
