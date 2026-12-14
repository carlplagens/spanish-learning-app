// Baut die statische Version der App für GitHub Pages nach _site/:
//   - die verspielte Oberfläche aus src/frontend-witzig
//   - die reinen Logik-Module des Backends (Wortlisten, Leitner-Logik)
//   - pages/api-im-browser.js, das die /api/…-Aufrufe im Browser beantwortet
//
// Aufruf: npm run pages   (danach z. B. „npx serve _site“ zum Ausprobieren)
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const wurzel = path.join(import.meta.dirname, "..");
const ziel = path.join(wurzel, "_site");
const API_SKRIPT = '<script type="module" src="api-im-browser.js"></script>';

fs.rmSync(ziel, { recursive: true, force: true });
fs.cpSync(path.join(wurzel, "src", "frontend-witzig"), ziel, { recursive: true });

fs.mkdirSync(path.join(ziel, "backend"));
for (const datei of ["woerter.js", "woerter-extra.js", "lernlogik.js"]) {
  fs.copyFileSync(path.join(wurzel, "src", "backend", datei), path.join(ziel, "backend", datei));
}
fs.copyFileSync(path.join(wurzel, "pages", "api-im-browser.js"), path.join(ziel, "api-im-browser.js"));

// In jede Seite mit eigenem Skript die Browser-API VOR dem ersten Modul einbinden.
// Module laufen in der Reihenfolge, in der sie im HTML stehen.
for (const datei of fs.readdirSync(ziel).filter((name) => name.endsWith(".html"))) {
  const pfad = path.join(ziel, datei);
  const html = fs.readFileSync(pfad, "utf8");
  if (!html.includes('<script type="module"')) continue;
  fs.writeFileSync(pfad, html.replace('<script type="module"', `${API_SKRIPT}\n  <script type="module"`));
}

// Version = Prüfsumme über alle Dateien. Ändert sich irgendetwas, ändert sich
// damit auch sw.js, und installierte Apps bekommen den Update-Hinweis.
// Gleicher Inhalt ergibt dieselbe Version – kein Hinweis ohne echte Änderung.
const VERSION_PLATZHALTER = "__VERSION__";
const alleDateien = fs.readdirSync(ziel, { recursive: true })
  .filter((name) => fs.statSync(path.join(ziel, name)).isFile())
  .sort();
const pruefsumme = crypto.createHash("sha256");
for (const name of alleDateien) pruefsumme.update(name).update(fs.readFileSync(path.join(ziel, name)));
const version = pruefsumme.digest("hex").slice(0, 8);
const swPfad = path.join(ziel, "sw.js");
fs.writeFileSync(swPfad, fs.readFileSync(swPfad, "utf8").replace(`"${VERSION_PLATZHALTER}"`, `"${version}"`));

// Ohne diese Datei würde GitHub Pages Jekyll laufen lassen
fs.writeFileSync(path.join(ziel, ".nojekyll"), "");

console.log(`Statische Seite gebaut: ${path.relative(wurzel, ziel)}/ (Version ${version})`);
