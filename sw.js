const CACHE_NAME = 'Sat-asystent-v5.0.1';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './notatki.js',
  './main.js',
  './ustawienia.js',
  './tools-src/dvbt.html',
  './tools-src/dvbt.js',
  './tools-src/dvbt-import.js',
  './baza-dvbt.json',
  './tools-src/dvbt.css',
  './tools-src/sat.html',
  './tools-src/sat.js',
  './tools-src/sat.css',
  './tools-src/jednostki.html',
  './tools-src/jednostki.js',
  './tools-src/internet.html',
  './tools-src/internet.js',
  './tools-src/monitoring.html',
  './tools-src/monitoring.js',
  './vendor/leaflet.js',
  './vendor/leaflet.css',
  './vendor/images/layers.png',
  './vendor/images/layers-2x.png',
  './vendor/images/marker-icon.png',
  './vendor/images/marker-icon-2x.png',
  './vendor/images/marker-shadow.png',
  './tools-src/zapisz-wynik.js',
  './tools-src/maszty.html',
  './tools-src/maszty.js',
  './tools-src/maszty-import.js',
  './baza-masztow.json',
  './pomiary.js',
  './tools-src/kompas-status.js',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE.map(u => new Request(u, { cache: 'reload' })));
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key.startsWith('Sat-asystent-') && key !== CACHE_NAME) return caches.delete(key);
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (!event.data) return;

  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data.type === 'CLEAR_ALL_CACHES') {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
        .then(() => self.clients.claim())
    );
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || event.request.cache === 'no-store') {
    return;
  }

  if (/\/baza-(masztow|dvbt)\.json$/.test(event.request.url)) {
    event.respondWith(fetch(event.request).then(res => {
      if (!res.ok) throw new Error(res.status);
      const kopia = res.clone();
      caches.open(CACHE_NAME).then(c => c.put(event.request, kopia));
      return res;
    }).catch(() => caches.match(event.request)));
    return;
  }

  event.respondWith(
    caches.match(event.request, { ignoreSearch: event.request.mode === 'navigate' }).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache).catch(() => {});
            }).catch(() => {});
          }
          return networkResponse;
        })
        .catch(() => {
          if (event.request.headers.get('accept')?.includes('text/html')) {
            return caches.match('./index.html');
          }
        });
    })
  );
});
