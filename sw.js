// Offline support for «دسته‌بندی محصولات»
// Caches the page itself so it opens without internet and can show the
// last synced catalog (stored on the device by the page).
// GitHub API requests are never cached: sync always uses the network.
const CACHE = 'product-catalog-v1';
const PAGE_URLS = ['./', './index.html'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PAGE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Never cache GitHub API (sync) or non-GET requests.
  if (event.request.method !== 'GET' || url.hostname === 'api.github.com') return;
  // Only handle our own origin (the page and its assets).
  if (url.origin !== self.location.origin) return;

  // Stale-while-revalidate: serve the cached page instantly (works
  // offline), and refresh the cache in the background when online.
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(event.request, { ignoreSearch: true })
        || await cache.match('./index.html');
      const network = fetch(event.request)
        .then((response) => {
          if (response && response.ok) cache.put(event.request, response.clone());
          return response;
        })
        .catch(() => null);
      if (cached) {
        event.waitUntil(network);
        return cached;
      }
      const fresh = await network;
      if (fresh) return fresh;
      // Offline and nothing cached yet.
      return new Response('آفلاین هستی و صفحه هنوز روی این دستگاه ذخیره نشده است.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    })
  );
});
