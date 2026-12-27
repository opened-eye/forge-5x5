/* FORGE 5×5 service worker — offline-first app shell */
const VERSION = 'forge-5x5-v1.0.0';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/app.js',
  './js/program.js',
  './js/store.js',
  './js/icons.js',
  './js/ui.js',
  './js/views/onboarding.js',
  './js/views/today.js',
  './js/views/workout.js',
  './js/views/plan.js',
  './js/views/progress.js',
  './js/views/settings.js',
  './js/views/overlays.js',
  './assets/fonts/barlow-condensed-500.woff2',
  './assets/fonts/barlow-condensed-600.woff2',
  './assets/fonts/barlow-condensed-700.woff2',
  './assets/fonts/barlow-condensed-800.woff2',
  './assets/fonts/barlow-condensed-900.woff2',
  './assets/fonts/inter-var.woff2',
  './assets/icons/favicon-32.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/splash/splash-1290x2796.png',
  './assets/splash/splash-1179x2556.png',
  './assets/splash/splash-1206x2622.png',
  './assets/splash/splash-1284x2778.png',
  './assets/splash/splash-1170x2532.png',
  './assets/splash/splash-1125x2436.png',
  './assets/splash/splash-1242x2688.png',
  './assets/splash/splash-828x1792.png',
  './assets/splash/splash-750x1334.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(CORE.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // App navigations: network first so updates arrive, offline falls back to cached shell.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((cache) => cache.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html').then((hit) => hit || caches.match('./')))
    );
    return;
  }

  // Static assets: cache first, refresh quietly in the background.
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
