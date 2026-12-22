/**
 * TutorPilot Root Service Worker
 * Enables standalone WebAPK home screen installation with the custom TutorPilot icon
 * while keeping Clerk authentication, D1 APIs, AI calls, Stripe billing, and R2 media strictly network-live.
 */
const CACHE_NAME = 'tutorpilot-pwa-v17';
const PRECACHE_ASSETS = [
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/icons/favicon-32.png',
  '/icons/favicon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(
        PRECACHE_ASSETS.map((assetUrl) => cache.add(assetUrl).catch(() => {}))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (err) {
    return;
  }

  // Never intercept cross-origin requests (Clerk, Stripe, Tailwind, Google Fonts), APIs, or auth/Clerk routes
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/__clerk') ||
    url.pathname.startsWith('/v1/') ||
    url.pathname.includes('clerk') ||
    url.pathname.includes('oauth') ||
    url.search.includes('__clerk') ||
    url.search.includes('sso_callback') ||
    url.search.includes('activate=')
  ) {
    return;
  }

  // Always load HTML navigations directly from network so standalone PWA never boots stale auth/HTML
  const acceptHeader = (req.headers && typeof req.headers.get === 'function') ? (req.headers.get('accept') || '') : '';
  if (req.mode === 'navigate' || acceptHeader.includes('text/html')) {
    return;
  }

  // Only cache static PWA assets (icons, manifest, generated stylesheet)
  const isCacheableStatic =
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.json' ||
    url.pathname.startsWith('/src/tailwind.generated.css');
  if (!isCacheableStatic) return;

  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        if (networkRes && networkRes.ok && (networkRes.type === 'basic' || networkRes.type === 'default')) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return networkRes;
      })
      .catch(() => caches.match(req).then((cached) => cached || Response.error()))
  );
});
