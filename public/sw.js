/**
 * Zequee Service Worker
 * Progressive Web App Caching & Offline Fallback Subsystem
 * Follows OWASP Safe Storage Directives:
 * - CACHES: Same-origin public static shell, stylesheets, icons, fonts, public pages
 * - NEVER CACHES: cross-origin fetches, RSC private prefetches, /api/*, /checkout*,
 *   /account*, /bag*, /wishlist*, /admin*, responses with Set-Cookie/private/no-store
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

function isCacheablePublicResponse(response) {
  if (!response || response.status !== 200 || response.type !== "basic") return false;
  const cacheControl = (response.headers.get("cache-control") || "").toLowerCase();
  if (
    cacheControl.includes("no-store") ||
    cacheControl.includes("private") ||
    response.headers.has("set-cookie") ||
    response.headers.has("x-zequee-private")
  ) {
    return false;
  }
  return true;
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

// 3. Explicit Logout / Shared-Device Cache Clear Message
self.addEventListener("message", (event) => {
  if (event.data && (event.data.type === "CLEAR_PRIVATE_CACHES" || event.data.type === "LOGOUT")) {
    event.waitUntil(
      caches.open(CACHE_NAME).then(async (cache) => {
        const requests = await cache.keys();
        await Promise.all(
          requests
            .filter((req) => !PRECACHE_ASSETS.includes(new URL(req.url).pathname))
            .map((req) => cache.delete(req))
        );
      })
    );
  }
});

// 4. Fetch Event: Strict exclusion of sensitive/authenticated/cross-origin/RSC payloads
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  if (
    url.origin !== self.location.origin ||
    url.searchParams.has("_rsc") ||
    isSensitivePath(url.pathname) ||
    event.request.method !== "GET" ||
    event.request.headers.has("authorization") ||
    event.request.headers.has("rsc")
  ) {
    return;
  }

  // Navigation requests (public HTML documents only)
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (isCacheablePublicResponse(response)) {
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
              if (isCacheablePublicResponse(networkResponse)) {
                caches.open(CACHE_NAME).then((cache) => cache.put(event.request, networkResponse));
              }
            })
            .catch(() => {});
          return cachedResponse;
        }

        return fetch(event.request).then((networkResponse) => {
          if (isCacheablePublicResponse(networkResponse)) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
          }
          return networkResponse;
        });
      })
    );
  }
});
