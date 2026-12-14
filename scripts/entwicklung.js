// Kleiner Entwicklungs-Webserver: liefert src/app als statische Dateien aus.
// Nur zum Ausprobieren auf dem eigenen Rechner – veröffentlicht wird über GitHub Pages.
//
// Aufruf: npm start   (Port ändern: PORT=8080 npm start)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const ORDNER = path.join(import.meta.dirname, "..", "src", "app");
const PORT = Number(process.env.PORT ?? 3001);
const TYPEN = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

const server = http.createServer((anfrage, antwort) => {
  let pfad = decodeURIComponent(new URL(anfrage.url, "http://x").pathname);
  if (pfad.endsWith("/")) pfad += "index.html";
  const datei = path.join(ORDNER, path.normalize(pfad));
  // Nur Dateien innerhalb von src/app (kein „../“)
  if (!datei.startsWith(ORDNER + path.sep) || !fs.existsSync(datei) || !fs.statSync(datei).isFile()) {
    antwort.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Nicht gefunden");
    return;
  }
  antwort.writeHead(200, { "Content-Type": TYPEN[path.extname(datei)] ?? "application/octet-stream", "Cache-Control": "no-store" });
  fs.createReadStream(datei).pipe(antwort);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`¡Olé! Die Web-App läuft auf http://localhost:${server.address().port}`);
});
