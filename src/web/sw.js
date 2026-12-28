/* Sakura service worker: keeps the installed web app usable with no network.
   __BUILD_ID__ is stamped by build.py, so every deploy activates a fresh cache and old ones are dropped. */
const CACHE = 'sakura-__BUILD_ID__';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png', './library/manifest.js', './library/search.js'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function sameOrigin(url) { return url.origin === self.location.origin; }

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (!sameOrigin(url)) return;

  // App shell: fresh copy when online, cached shell when offline. Keep the SW alive until the cache is updated.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            event.waitUntil(caches.open(CACHE).then(cache => cache.put('./index.html', copy)).catch(() => {}));
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then(hit => hit || caches.match('./')))
    );
    return;
  }

  // Library assets: serve cache instantly, refresh it in the background (stale-while-revalidate).
  event.respondWith(
    caches.match(req).then(hit => {
      const refresh = fetch(req).then(res => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          event.waitUntil(caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {}));
        }
        return res;
      });
      if (hit) { event.waitUntil(refresh.catch(() => {})); return hit; }
      return refresh.catch(() => caches.match('./index.html'));
    })
  );
});
