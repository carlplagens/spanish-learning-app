// Service Worker: macht die App installierbar, startet sie offline und
// sorgt für geordnete Updates.
//
// VERSION wird von scripts/pages-bauen.js durch eine Prüfsumme über alle
// Dateien ersetzt. Ändert sich eine Datei, ändert sich sw.js – der Browser
// installiert die neue Version im Hintergrund, und pwa.js bietet „Jetzt laden“ an.
//
// Zwei Betriebsarten:
//   - gebaut (GitHub Pages): erst Cache, dann Netz. Schnell und offline-fest;
//     neue Dateien kommen erst mit der nächsten Version.
//   - Entwicklung (server2, VERSION nicht ersetzt): erst Netz, damit jede
//     Änderung sofort sichtbar ist.
// /api/… wird nie gecacht – auf dem Server sind das Live-Daten.
const VERSION = "__VERSION__";
const ENTWICKLUNG = VERSION.startsWith("__");
const CACHE = `vamos-${VERSION}`;
const GRUNDDATEIEN = [
  "./", "index.html", "woerter.html", "uebungen.html", "impressum.html", "style.css",
  "pwa.js", "app.js", "woerter.js", "uebungen.js", "sprache.js", "konjugation.js", "plural.js",
  "steigerung.js", "beispielsaetze.js", "wortlisten-daten.js", "manifest.webmanifest",
  "gemeinsam.js", "statistik.html", "statistik.js", "fonts/bricolage-latin.woff2", "fonts/bricolage-latin-ext.woff2",
  "icons/logo.svg", "icons/icon-192.png", "backend/lernlogik.js",
  // nur in der GitHub-Pages-Version vorhanden; fehlende Dateien werden übersprungen
  "api-im-browser.js", "backend/woerter.js", "backend/woerter-extra.js", "backend/konto.js",
];

self.addEventListener("install", (ereignis) => {
  ereignis.waitUntil(
    caches.open(CACHE).then((cache) =>
      // "reload": am HTTP-Cache vorbei, sonst landen evtl. alte Dateien in der neuen Version
      Promise.allSettled(GRUNDDATEIEN.map((datei) => cache.add(new Request(datei, { cache: "reload" })))),
    ),
  );
  // In der Entwicklung sofort übernehmen. Sonst wartet die neue Version,
  // bis man in der App auf „Jetzt laden“ tippt (Nachricht unten).
  if (ENTWICKLUNG) self.skipWaiting();
});

self.addEventListener("message", (ereignis) => {
  if (ereignis.data === "update-laden") self.skipWaiting();
  if (ereignis.data === "version") ereignis.ports[0]?.postMessage(VERSION);
});

self.addEventListener("activate", (ereignis) => {
  ereignis.waitUntil(
    caches.keys()
      .then((namen) => Promise.all(namen.filter((n) => n.startsWith("vamos-") && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

// Nur im eigenen Cache suchen: Während eine neue Version wartet, liegen
// zwei Caches nebeneinander, und die alte Version darf keine neuen Dateien ausliefern.
const ausCache = (anfrage) => caches.open(CACHE).then((cache) => cache.match(anfrage, { ignoreSearch: true }));

const ausNetz = async (anfrage) => {
  const antwort = await fetch(anfrage);
  if (antwort.ok) {
    const kopie = antwort.clone();
    caches.open(CACHE).then((cache) => cache.put(anfrage, kopie));
  }
  return antwort;
};

self.addEventListener("fetch", (ereignis) => {
  const anfrage = ereignis.request;
  const url = new URL(anfrage.url);
  if (anfrage.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/")) return;

  if (ENTWICKLUNG) {
    ereignis.respondWith(ausNetz(anfrage).catch(() => ausCache(anfrage)));
    return;
  }
  ereignis.respondWith(ausCache(anfrage).then((treffer) => treffer ?? ausNetz(anfrage)));
});
