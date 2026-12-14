// Service Worker: macht die App installierbar und startet sie auch offline.
// Strategie: erst Netz (damit Änderungen sofort ankommen), bei Funkloch der Cache.
// /api/… wird nie gecacht – auf dem Server sind das Live-Daten.
const CACHE = "vamos-v1";
const GRUNDDATEIEN = [
  "./", "index.html", "woerter.html", "uebungen.html", "impressum.html", "style.css",
  "app.js", "woerter.js", "uebungen.js", "sprache.js", "konjugation.js", "plural.js",
  "steigerung.js", "beispielsaetze.js", "wortlisten-daten.js", "manifest.webmanifest",
  "icons/logo.svg", "icons/icon-192.png", "icons/icon-512.png",
  // nur in der GitHub-Pages-Version vorhanden; fehlende Dateien werden übersprungen
  "api-im-browser.js", "backend/woerter.js", "backend/woerter-extra.js", "backend/lernlogik.js",
];

self.addEventListener("install", (ereignis) => {
  ereignis.waitUntil(
    caches.open(CACHE).then((cache) => Promise.allSettled(GRUNDDATEIEN.map((datei) => cache.add(datei)))),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (ereignis) => {
  ereignis.waitUntil(
    caches.keys().then((namen) => Promise.all(namen.filter((n) => n !== CACHE).map((n) => caches.delete(n)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (ereignis) => {
  const url = new URL(ereignis.request.url);
  if (ereignis.request.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/")) return;
  ereignis.respondWith(
    fetch(ereignis.request)
      .then((antwort) => {
        if (antwort.ok) {
          const kopie = antwort.clone();
          caches.open(CACHE).then((cache) => cache.put(ereignis.request, kopie));
        }
        return antwort;
      })
      .catch(() => caches.match(ereignis.request, { ignoreSearch: true })),
  );
});
