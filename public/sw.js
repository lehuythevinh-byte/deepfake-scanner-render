const VERSION = 'dfs-shell-v2';
const OFFLINE = VERSION + '-offline';
const STATIC = VERSION + '-static';
const STATIC_PATHS = new Set([
  '/site.webmanifest',
  '/favicon.svg',
  '/offline.html',
  '/icons/pwa-icon-192.png',
  '/icons/pwa-icon-512.png',
]);

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(OFFLINE)
      .then(cache => cache.add('/offline.html'))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key.startsWith('dfs-shell-') && ![OFFLINE, STATIC].includes(key))
          .map(key => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never cache APIs, authentication, scan history, reports, or uploaded media.
  if (url.pathname.startsWith('/api/') || req.headers.get('authorization')) return;

  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
    return;
  }

  const eligible = url.pathname.startsWith('/assets/') || STATIC_PATHS.has(url.pathname);
  if (!eligible) return;

  event.respondWith(caches.open(STATIC).then(async cache => {
    const cached = await cache.match(req);
    const update = fetch(req).then(response => {
      if (response.ok && response.type === 'basic') {
        void cache.put(req, response.clone());
      }
      return response;
    });
    return cached || update;
  }));
});
