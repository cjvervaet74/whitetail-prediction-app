// public/sw.js
const SHELL_CACHE = 'whitetail-shell-v5';
const DATA_CACHE = 'whitetail-data-v3';

const APP_SHELL_URLS = [
  '/',
  '/guide',
  '/privacy',
  '/manifest.webmanifest',
  '/favicon.ico',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
];

const OFFLINE_FALLBACK_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="theme-color" content="#059669" />
  <title>Offline — MI Whitetails</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #0c0a09;
      color: #f5f5f4;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      padding: 24px;
      box-sizing: border-box;
    }
    .card {
      max-width: 420px;
      width: 100%;
      background: #1c1917;
      border: 1px solid #292524;
      border-radius: 16px;
      padding: 28px 24px;
      text-align: center;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
    }
    .badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 9999px;
      font-size: 12px;
      font-weight: 700;
      color: #6ee7b7;
      background: rgba(5, 150, 105, 0.18);
      border: 1px solid rgba(16, 185, 129, 0.4);
      margin-bottom: 14px;
    }
    h1 {
      margin: 0 0 10px;
      font-size: 20px;
      line-height: 1.3;
    }
    p {
      margin: 0 0 22px;
      font-size: 14px;
      line-height: 1.55;
      color: #a8a29e;
    }
    button {
      width: 100%;
      min-height: 44px;
      border: none;
      border-radius: 10px;
      background: #059669;
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
    }
    button:hover { background: #10b981; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">MI Whitetails • Offline Blind Mode</div>
    <h1>No Signal Right Now</h1>
    <p>
      This page isn&rsquo;t cached offline yet. Once your phone regains cell service or Wi-Fi,
      tap below to refresh live Michigan whitetail forecasts and maps.
    </p>
    <button type="button" onclick="window.location.reload()">Retry Connection</button>
  </div>
</body>
</html>`;

function createOfflineNavigationResponse() {
  return new Response(OFFLINE_FALLBACK_HTML, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(APP_SHELL_URLS.map((url) => cache.add(url)))
      )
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
            .filter((key) => key !== SHELL_CACHE && key !== DATA_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Network-first for Open-Meteo weather & geocoding API calls so forecast stays fresh,
  // falling back cleanly to cached response (or JSON 503) when offline in a blind.
  if (
    url.hostname === 'api.open-meteo.com' ||
    url.hostname === 'geocoding-api.open-meteo.com'
  ) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(DATA_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then(
            (hit) =>
              hit ||
              new Response(
                JSON.stringify({ error: 'Offline: no cached weather data available yet.' }),
                {
                  status: 503,
                  headers: { 'Content-Type': 'application/json; charset=utf-8' },
                }
              )
          )
        )
    );
    return;
  }

  // Same-origin app shell & static assets (never cache authenticated /api/* routes)
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/api/')) {
      return;
    }

    // Navigation requests: network-first -> exact cached page -> cached '/' -> offline HTML screen
    if (request.mode === 'navigate') {
      event.respondWith(
        fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() =>
            caches
              .match(request)
              .then((hit) => hit || caches.match('/'))
              .then((fallback) => fallback || createOfflineNavigationResponse())
          )
      );
      return;
    }

    // Static assets (JS/CSS/icons/fonts): stale-while-revalidate
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached || new Response('', { status: 504 }));

        return cached || networkFetch;
      })
    );
  }
});
