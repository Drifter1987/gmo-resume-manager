/*
 * The offline copy of the app.
 *
 * A service worker is what lets Chrome and Edge offer to install the page, and it is
 * what lets an installed copy open with no network at all. The trade is freshness, so
 * the split is deliberate: a page load always asks the network first and only falls
 * back to the cache, which means a new build is picked up the moment the browser is
 * online; the built assets carry a content hash in their names, so they never change
 * under a cached copy and are safe to serve from the cache first.
 *
 * Bump CACHE when this file changes in a way that must not mix with an older cache.
 */
const CACHE = 'gmo-resume-manager-v1';
const SHELL = './index.html';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

async function keep(request, response) {
  if (response && response.ok && response.type === 'basic') {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

async function fresh(request) {
  return keep(request, await fetch(request));
}

async function kept(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;
  /* A page the cache has no copy of still gets the app, not the browser's offline page. */
  const shell = await cache.match(SHELL, { ignoreSearch: true });
  return shell || Response.error();
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (error) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(fresh(request).catch(() => kept(request)));
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(request);
      if (hit) return hit;
      try {
        return await keep(request, await fetch(request));
      } catch (error) {
        return Response.error();
      }
    })()
  );
});
