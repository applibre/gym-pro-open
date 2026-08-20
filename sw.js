/* Service worker GYM PRO Open — la app queda disponible sin internet */
const CACHE = 'gympro-open-v1';
const FILES = [
  './', './index.html', './styles.css', './app.js', './motor.js', './manifest.json',
  './icon-192.png', './icon-512.png', './maskable-192.png', './maskable-512.png', './apple-touch-180.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* red primero (para recibir actualizaciones), cache como respaldo offline */
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
