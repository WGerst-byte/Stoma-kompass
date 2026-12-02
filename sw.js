/* StomaKompass Service Worker – offline-first App-Shell */
const VERSION = "stomakompass-v1.0.0";
const PRECACHE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./assets/css/styles.css",
  "./assets/js/app.js",
  "./assets/js/data/de.js",
  "./assets/js/data/en.js",
  "./assets/js/data/tr.js",
  "./assets/js/data/hr.js",
  "./assets/icons/icon.svg",
  "./assets/icons/icon-32.png",
  "./assets/icons/icon-maskable.svg",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-512.png",
  "./assets/icons/apple-touch-icon.png",
  "./assets/icons/flag-de.svg",
  "./assets/icons/flag-gb.svg",
  "./assets/icons/flag-tr.svg",
  "./assets/icons/flag-hr.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) =>
      Promise.all(
        PRECACHE.map((url) =>
          cache.add(new Request(url, { cache: "reload" })).catch(() => {
            /* Ein fehlendes Asset darf die Installation nicht blockieren. */
          })
        )
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put("./index.html", copy)).catch(() => {});
          return response;
        })
        .catch(() =>
          caches.match("./index.html").then((cached) =>
            cached || new Response("StomaKompass ist offline. Bitte die App einmal mit Internet öffnen.", {
              headers: { "Content-Type": "text/plain; charset=utf-8" }
            })
          )
        )
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      }).catch(() => new Response("", { status: 504 }));
    })
  );
});
