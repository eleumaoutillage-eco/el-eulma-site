const STATIC_CACHE = 'brico-static-v19';
const IMG_CACHE = 'brico-img-v5';
const MAX_IMGS = 160;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== STATIC_CACHE && k !== IMG_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
    );
  }
});

async function trimCache(name, maxItems) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  if (keys.length > maxItems) {
    await Promise.all(keys.slice(0, keys.length - maxItems).map((k) => cache.delete(k)));
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Never intercept API, Supabase REST/Auth/Realtime, or admin routes
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.includes('/rest/v1/') ||
    url.pathname.includes('/auth/v1/') ||
    url.pathname.includes('/realtime/v1/')
  ) {
    return;
  }

  // Supabase public Storage images & wsrv.nl WebP CDN images (instant repeat loads)
  const isStorageImg =
    url.pathname.includes('/storage/v1/object/public/') ||
    url.hostname === 'wsrv.nl';
  if (isStorageImg) {
    event.respondWith(
      caches.open(IMG_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const net = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              cache.put(req, res.clone());
              trimCache(IMG_CACHE, MAX_IMGS);
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    );
    return;
  }

  // Never cache mutable config, i18n, or root HTML
  if (
    url.origin === self.location.origin &&
    (url.pathname === '/store-config.js' || url.pathname === '/brico-i18n.js' || url.pathname === '/sw.js')
  ) {
    return;
  }

  // Same-origin JS/CSS assets (Cache-First when versioned with ?v=, Network-First otherwise)
  if (url.origin === self.location.origin && url.pathname.startsWith('/assets/')) {
    const isVersioned = url.searchParams.has('v');
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        if (isVersioned) {
          const cached = await cache.match(req);
          if (cached) return cached;
          const res = await fetch(req);
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        }
        try {
          const res = await fetch(req, { cache: 'no-cache' });
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        } catch {
          const cached = await cache.match(req);
          if (cached) return cached;
          return new Response('', { status: 504 });
        }
      })
    );
    return;
  }

  // Same-origin fonts, images & icons (Cache-First)
  if (
    url.origin === self.location.origin &&
    (
      url.pathname.startsWith('/fonts/') ||
      url.pathname.startsWith('/images/') ||
      url.pathname.startsWith('/icon/')
    )
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      })
    );
  }
});
