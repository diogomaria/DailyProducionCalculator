const CACHE_NAME = "kitchen-calc-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./manifest.json",
  "./Primary_IngredientList_CLEAN.json"
];

// optional icons if present
const ICONS = [
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      const items = ASSETS.concat(ICONS);
      return cache.addAll(items).catch(err => {
        // ignore missing optional icons
        console.warn("Cache addAll error (some files may not exist):", err);
        return Promise.resolve();
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.map(k => { if (k !== CACHE_NAME) return caches.delete(k); }))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  // Cache-first strategy for app shell and json
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(resp => {
        // optionally cache GET responses for same-origin requests
        if (!e.request.url.startsWith(self.location.origin)) return resp;
        if (resp && resp.status === 200 && e.request.method === "GET") {
          const respClone = resp.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(e.request, respClone));
        }
        return resp;
      }).catch(() => {
        // fallback for navigation requests
        if (e.request.mode === "navigate") {
          return caches.match("./index.html");
        }
      });
    })
  );
});