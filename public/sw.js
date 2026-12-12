const CACHE_NAME = 'helm-almanac-shell-v6';
const APP_SHELL = '/';

function addAsset(assets, value) {
  if (typeof value !== 'string') return;
  try {
    const url = new URL(value, self.location.origin);
    if (url.origin === self.location.origin) assets.add(url.href);
  } catch {
    // Ignore malformed or unsupported manifest asset paths.
  }
}

function isCacheableStaticRequest(request, url) {
  if (['script', 'style', 'image', 'font'].includes(request.destination)) return true;
  if (!url.pathname.startsWith('/assets/')) return false;
  return /\.(?:js|mjs|css|svg|png|jpe?g|webp|avif|ico|woff2?|ttf|otf)$/i.test(url.pathname);
}

function findEntryKey(manifest) {
  return Object.keys(manifest).find(key => manifest[key]?.isEntry)
    || (manifest['index.html'] ? 'index.html' : null);
}

function collectStaticAssets(key, manifest, requiredAssets, optionalAssets, visited) {
  if (!key || visited.has(key)) return;
  visited.add(key);
  const entry = manifest[key];
  if (!entry) return;

  addAsset(requiredAssets, entry.file);
  (entry.css || []).forEach(value => addAsset(requiredAssets, value));
  (entry.assets || []).forEach(value => addAsset(optionalAssets, value));
  (entry.imports || []).forEach(importKey =>
    collectStaticAssets(importKey, manifest, requiredAssets, optionalAssets, visited)
  );
}

function collectDynamicAssets(key, manifest, assets, visitedDynamic, visitedStatic) {
  if (!key || visitedDynamic.has(key)) return;
  visitedDynamic.add(key);
  const entry = manifest[key];
  if (!entry) return;

  for (const dynamicKey of entry.dynamicImports || []) {
    collectStaticAssets(dynamicKey, manifest, assets, assets, visitedStatic);
    collectDynamicAssets(dynamicKey, manifest, assets, visitedDynamic, visitedStatic);
  }
  // A static dependency may itself declare dynamic imports.
  for (const importKey of entry.imports || []) {
    collectDynamicAssets(importKey, manifest, assets, visitedDynamic, visitedStatic);
  }
}

async function readBuildManifest() {
  try {
    const response = await fetch('/manifest.json', { cache: 'reload' });
    if (!response.ok) throw new Error(`Manifest responded ${response.status}`);
    return await response.json();
  } catch (error) {
    console.warn('[Offline] Could not read the build manifest:', error);
    return null;
  }
}

async function precacheApplicationShell() {
  const cache = await caches.open(CACHE_NAME);
  const shellResponse = await fetch(APP_SHELL, { cache: 'reload' });
  if (!shellResponse.ok) throw new Error(`Shell responded ${shellResponse.status}`);
  const html = await shellResponse.clone().text();
  await cache.put(APP_SHELL, shellResponse);

  const requiredAssets = new Set();
  const optionalAssets = new Set();
  const manifest = await readBuildManifest();
  if (!manifest) throw new Error('Build manifest is required to cache the offline application core.');

  const entryKey = findEntryKey(manifest);
  if (!entryKey) throw new Error('Build manifest does not contain an application entry.');
  collectStaticAssets(entryKey, manifest, requiredAssets, optionalAssets, new Set());

  // The Almanac is the core offline feature; cache it on the first visit.
  // Other lazy features remain deferred unless a faster connection opts into prefetch.
  const almanacKey = Object.keys(manifest).find(key =>
    key === 'AlmanacTab.tsx' || key.endsWith('/AlmanacTab.tsx')
  );
  if (!almanacKey) throw new Error('Build manifest does not contain the core Almanac feature.');
  collectStaticAssets(almanacKey, manifest, requiredAssets, optionalAssets, new Set());
  if (!requiredAssets.size) throw new Error('Build manifest did not resolve any required offline assets.');

  // Cache executable shell assets and icons, not canonical URLs or guide links.
  const htmlAssets = new Set();
  for (const match of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)) {
    addAsset(htmlAssets, match[1]);
  }
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    if (!/\brel=["'](?:stylesheet|icon|shortcut icon|manifest|modulepreload)["']/i.test(tag)) continue;
    const href = tag.match(/\bhref=["']([^"']+)["']/i)?.[1];
    addAsset(htmlAssets, href);
  }

  // Entry scripts, styles and the core Almanac graph are required for offline use.
  await Promise.all([...requiredAssets].map(url => cache.add(url)));
  const optional = new Set([...optionalAssets, ...htmlAssets]);
  await Promise.all([...optional].filter(url => !requiredAssets.has(url)).map(url => cache.add(url).catch(error => {
    console.warn('[Offline] Could not cache optional shell asset:', url, error);
  })));
}

async function prefetchFeatureAssets() {
  const manifest = await readBuildManifest();
  if (!manifest) return;
  const entryKey = findEntryKey(manifest);
  if (!entryKey) return;

  const assets = new Set();
  collectDynamicAssets(entryKey, manifest, assets, new Set(), new Set());
  const cache = await caches.open(CACHE_NAME);
  await Promise.all([...assets].map(async url => {
    if (await cache.match(url)) return;
    try {
      await cache.add(url);
    } catch (error) {
      console.warn('[Offline] Could not prefetch feature asset:', url, error);
    }
  }));
}

self.addEventListener('install', event => {
  event.waitUntil(precacheApplicationShell().catch(error => {
    // Keep the previous worker and its cache active if the replacement shell is incomplete.
    console.warn('[Offline] Shell precache failed; retaining the previous worker:', error);
    throw error;
  }));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('helm-almanac-') && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data?.type !== 'PREFETCH_FEATURES') return;
  event.waitUntil(prefetchFeatureAssets());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // The application is a single-page app. Cache only its root document;
    // do not turn public guide pages or arbitrary routes into stale app shells.
    if (url.pathname !== '/' && url.pathname !== '/index.html') return;
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(APP_SHELL, response.clone());
        return response;
      } catch {
        return (await cache.match(APP_SHELL));
      }
    })());
    return;
  }

  // Runtime caching is limited to immutable/static application resources.
  // Do not cache API responses, JSON, HTML, or other dynamic same-origin GETs.
  if (!isCacheableStaticRequest(request, url)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Precache requests originate in the worker and may not carry the page's Origin header.
    // Vite preview responds with Vary: Origin, so ignore Vary for same-origin static assets.
    const cached = await cache.match(request, { ignoreVary: true });
    if (cached) return cached;

    const response = await fetch(request);
    if (response.ok && response.type === 'basic') {
      await cache.put(request, response.clone());
    }
    return response;
  })());
});
