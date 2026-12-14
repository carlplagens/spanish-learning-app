// Meldet den Service Worker an (installierbare App, Offline-Start)
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch((fehler) => console.warn("Service Worker:", fehler));
}
