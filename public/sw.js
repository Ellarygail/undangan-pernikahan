// Atelier Invite — Lightweight Service Worker for Weak Ballroom Signals (PRD §7)
const CACHE_NAME = "atelier-invite-v1";
const STATIC_ASSETS = [
  "/audio/atelier-ambient.wav",
  "/images/editorial/hero.jpg",
  "/images/editorial/gallery-1.jpg",
  "/images/editorial/gallery-2.jpg",
  "/images/editorial/gallery-3.jpg",
  "/images/editorial/gallery-4.jpg",
  "/images/editorial/gallery-5.jpg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache admin mutations or real-time streams
  if (url.pathname.startsWith("/api/admin") || url.pathname.startsWith("/admin")) {
    return;
  }

  // Static images & audio: cache-first
  if (
    url.pathname.startsWith("/images/") ||
    url.pathname.startsWith("/audio/") ||
    url.pathname.startsWith("/_next/static/")
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
      )
    );
    return;
  }

  // Guest invitation pages & invite read API: network-first with cache fallback
  if (url.pathname.startsWith("/u/") || url.pathname.startsWith("/api/invite/")) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && !url.pathname.endsWith("/calendar.ics")) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
  }
});
