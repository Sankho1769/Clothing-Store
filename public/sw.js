/**
 * Zequee Service Worker
 * Progressive Web App Caching & Offline Fallback Subsystem
 * Follows OWASP Safe Storage Directives:
 * - CACHES: Same-origin public static shell, stylesheets, icons, fonts, public pages,
 *   and verified public hero campaign media (.webp/.png/.jpg/.svg)
 * - NEVER CACHES: cross-origin fetches, RSC private prefetches, /api/*, /checkout*,
 *   /account*, /bag*, /wishlist*, /admin*, non-200 errors, MIME-mismatched responses,
 *   or responses with Set-Cookie/private/no-store headers
 */

const CACHE_NAME = "zequee-cache-v3";
const OFFLINE_URL = "/offline";

const PRECACHE_ASSETS = [
  "/",
  "/offline",
  "/manifest.webmanifest",
  "/icons/icon-512.svg",
  "/women",
  "/men",
  "/kids",
  "/campaigns/campaign-01-partywear.webp",
  "/campaigns/environments/env-01-partywear.webp",
];

const SENSITIVE_PATH_PREFIXES = [
  "/api/",
  "/checkout",
  "/account",
  "/bag",
  "/wishlist",
  "/admin",
];

const IMAGE_EXTENSIONS = [".svg", ".png", ".webp", ".jpg", ".jpeg", ".ico"];

function isSensitivePath(pathname) {
  return SENSITIVE_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isImagePath(pathname) {
  const lower = pathname.toLowerCase();
  return IMAGE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function isStaticPublicAsset(pathname) {
  const lower = pathname.toLowerCase();
  return (
    lower.startsWith("/_next/static/") ||
    lower.startsWith("/icons/") ||
    lower.startsWith("/campaigns/") ||
    lower.endsWith(".woff2") ||
    isImagePath(lower)
  );
}

function isCacheablePublicResponse(response, pathname) {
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
  // Never poison image cache entries with HTML 404/error documents
  if (isImagePath(pathname)) {
    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    if (!contentType.startsWith("image/")) {
      return false;
    }
  }
  return true;
}

// 1. Install Event: Pre-cache Public App Shell & Offline Page
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.all(
        PRECACHE_ASSETS.map((assetUrl) =>
          cache.add(assetUrl).catch(() => {
            // Do not fail entire SW install if a non-critical shell asset temporarily fails
          })
        )
      );
    })
  );
  self.skipWaiting();
});

// 2. Activate Event: Clean up outdated caches (v1, v2)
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
          if (isCacheablePublicResponse(response, url.pathname)) {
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

  // Static public assets (CSS, JS, Fonts, Hero & Storefront Images)
  if (isStaticPublicAsset(url.pathname)) {
    const cacheKey = new Request(url.origin + url.pathname, { method: "GET" });
    event.respondWith(
      caches.match(cacheKey).then((cachedResponse) => {
        if (cachedResponse) {
          fetch(event.request)
            .then((networkResponse) => {
              if (isCacheablePublicResponse(networkResponse, url.pathname)) {
                caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, networkResponse));
              }
            })
            .catch(() => {});
          return cachedResponse;
        }

        return fetch(event.request)
          .then((networkResponse) => {
            if (isCacheablePublicResponse(networkResponse, url.pathname)) {
              const responseClone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, responseClone));
            }
            return networkResponse;
          })
          .catch(() => new Response(null, { status: 504, statusText: "Asset unavailable offline" }));
      })
    );
  }
});
