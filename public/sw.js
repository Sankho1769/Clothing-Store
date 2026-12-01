/**
 * Zequee Service Worker
 * Progressive Web App Caching & Offline Fallback Subsystem
 * Follows OWASP Safe Storage Directives:
 * - CACHES: Public static shell, stylesheets, icons, fonts, public catalogue pages
 * - NEVER CACHES: /api/*, /checkout*, /account*, /bag*, /wishlist*, /admin*, non-GET mutations
 */

const CACHE_NAME = "zequee-cache-v2";
const OFFLINE_URL = "/offline";

const PRECACHE_ASSETS = [
  "/",
  "/offline",
  "/manifest.webmanifest",
  "/icons/icon-512.svg",
  "/women",
  "/men",
  "/kids",
];

const SENSITIVE_PATH_PREFIXES = [
  "/api/",
  "/checkout",
  "/account",
  "/bag",
  "/wishlist",
  "/admin",
];

function isSensitivePath(pathname) {
  return SENSITIVE_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

// 1. Install Event: Pre-cache Public App Shell & Offline Page
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS);
    })
  );
  self.skipWaiting();
});

// 2. Activate Event: Clean up outdated caches (including legacy pklm-cache-v1)
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// 3. Fetch Event: Network-only for sensitive routes & APIs; safe public asset caching
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  if (
    isSensitivePath(url.pathname) ||
    event.request.method !== "GET" ||
    event.request.headers.has("authorization")
  ) {
    return;
  }

  // Navigation requests (public HTML documents only)
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const cacheControl = response.headers.get("cache-control") || "";
          if (
            response &&
            response.status === 200 &&
            !cacheControl.includes("no-store") &&
            !cacheControl.includes("private")
          ) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => {
          return caches.match(event.request).then((cached) => {
            return cached || caches.match(OFFLINE_URL);
          });
        })
    );
    return;
  }

  // Static public assets (CSS, JS, Fonts, Images)
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.endsWith(".svg") ||
    url.pathname.endsWith(".png")
  ) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          fetch(event.request)
            .then((networkResponse) => {
              if (networkResponse && networkResponse.status === 200) {
                caches.open(CACHE_NAME).then((cache) => cache.put(event.request, networkResponse));
              }
            })
            .catch(() => {});
          return cachedResponse;
        }

        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return networkResponse;
        });
      })
    );
  }
});
