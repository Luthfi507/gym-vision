const CACHE_VERSION = 'v2-dev';
const SHELL_CACHE = `gymvision-shell-${CACHE_VERSION}`;
const STATIC_CACHE = `gymvision-static-${CACHE_VERSION}`;
const RSC_CACHE = `gymvision-rsc-${CACHE_VERSION}`;
const MEDIAPIPE_CACHE = 'gymvision-mediapipe-v1';
const MODELS_CACHE = 'gymvision-models-v1';
const MAX_MODEL_CACHE_ENTRIES = 6;

const ACTIVE_CACHES = new Set([
  SHELL_CACHE,
  STATIC_CACHE,
  RSC_CACHE,
  MEDIAPIPE_CACHE,
  MODELS_CACHE,
]);

// Core shell + lightweight top-level routes safe to precache on install (~80 KB total).
// Dynamic exercise/monitor/muscle routes (40+ pages) are cached on first visit to avoid
// bloating install time and storage with unused pages.
const PRECACHE_PATHS = [
  './',
  './history/',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
];

function resolveScopedUrl(relativePath) {
  return new URL(relativePath, self.registration.scope).toString();
}

function isRscRequest(request, url) {
  return (
    request.headers.get('rsc') === '1' ||
    url.searchParams.has('_rsc') ||
    (url.pathname.endsWith('/index.txt') &&
      (request.headers.has('next-router-state-tree') ||
        request.headers.get('accept')?.includes('text/x-component')))
  );
}

function is3dAssetRequest(url) {
  return (
    url.pathname.includes('/models/') &&
    /\.(vrm|vrma|glb|gltf)$/i.test(url.pathname)
  );
}

async function trimCacheEntries(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  const excess = keys.length - maxEntries;
  await Promise.all(keys.slice(0, excess).map((req) => cache.delete(req)));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_PATHS.map(resolveScopedUrl)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !ACTIVE_CACHES.has(key))
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 1. Cache-first for /mediapipe/** (WASM runtime & pose model)
  if (url.pathname.includes('/mediapipe/')) {
    event.respondWith(
      caches.open(MEDIAPIPE_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;

        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.status === 200) {
          cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      })
    );
    return;
  }

  // 2. Cache-first with bounded LRU eviction for 3D VRM/VRMA/GLB assets (/models/**)
  if (is3dAssetRequest(url)) {
    event.respondWith(
      caches.open(MODELS_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;

        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.status === 200) {
          await cache.put(request, networkResponse.clone());
          await trimCacheEntries(MODELS_CACHE, MAX_MODEL_CACHE_ENTRIES);
        }
        return networkResponse;
      })
    );
    return;
  }

  // 3. Network-first with cache fallback for Next.js client-side navigation (RSC / _rsc)
  if (isRscRequest(request, url)) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(RSC_CACHE).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cache = await caches.open(RSC_CACHE);
          const exact = await cache.match(request);
          if (exact) return exact;
          const byPathname = await cache.match(request, { ignoreSearch: true });
          if (byPathname) return byPathname;
          return new Response('', {
            status: 503,
            statusText: 'Offline RSC payload unavailable',
          });
        })
    );
    return;
  }

  // 4. Network-first with cache fallback for HTML page navigations
  const isNavigation =
    request.mode === 'navigate' ||
    (request.headers.get('accept') || '').includes('text/html');

  if (isNavigation) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cache = await caches.open(SHELL_CACHE);
          const cachedPage = await cache.match(request);
          if (cachedPage) return cachedPage;
          const shell = await cache.match(resolveScopedUrl('./'));
          if (shell) return shell;
          return new Response('Offline — halaman belum tersedia di cache.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        })
    );
    return;
  }

  // 5. Cache-first for hashed Next.js static assets (/_next/static/**) in versioned STATIC_CACHE
  //    so old build chunks are purged automatically when CACHE_VERSION changes.
  if (url.pathname.includes('/_next/static/')) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;

        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.status === 200) {
          cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      })
    );
    return;
  }

  // 6. Cache-first with network fallback for remaining precached shell/static assets
  event.respondWith(
    caches.open(SHELL_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const networkResponse = await fetch(request);
      if (
        networkResponse &&
        networkResponse.status === 200 &&
        (url.pathname.endsWith('.png') ||
          url.pathname.endsWith('.svg') ||
          url.pathname.endsWith('.json'))
      ) {
        cache.put(request, networkResponse.clone());
      }
      return networkResponse;
    })
  );
});
