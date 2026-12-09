const CACHE_NAME = 'helm-almanac-shell-v2';
const APP_SHELL = '/';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const shellResponse = await fetch(APP_SHELL, { cache: 'reload' });
    if (!shellResponse.ok) throw new Error('Could not cache the application shell.');
    const html = await shellResponse.clone().text();
    await cache.put(APP_SHELL, shellResponse);

    const assets = new Set();
    const addAsset = value => {
      if (typeof value !== 'string') return;
      const url = new URL(value, self.location.origin);
      if (url.origin === self.location.origin) assets.add(url.href);
    };

    // The Vite manifest includes lazy-loaded chunks as well as the entry bundle.
    try {
      const manifestResponse = await fetch('/.vite/manifest.json', { cache: 'reload' });
      if (manifestResponse.ok) {
        const manifest = await manifestResponse.json();
        for (const entry of Object.values(manifest)) {
          addAsset(entry.file);
          (entry.css || []).forEach(addAsset);
          (entry.assets || []).forEach(addAsset);
        }
      }
    } catch {
      // The HTML asset list below still provides a usable shell if no manifest is served.
    }

    // Also cache same-origin assets directly referenced by index.html.
    for (const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)) addAsset(match[1]);
    await Promise.all([...assets].map(url => cache.add(url).catch(error => {
      console.warn('[Offline] Could not cache asset:', url, error);
    })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('helm-almanac-') && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            const cacheKey = url.pathname === '/' || url.pathname === '/index.html' ? APP_SHELL : request;
            caches.open(CACHE_NAME).then(cache => cache.put(cacheKey, copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match(APP_SHELL)))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
