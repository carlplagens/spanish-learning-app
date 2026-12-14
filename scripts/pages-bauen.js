// Baut die Web-App für GitHub Pages nach _site/:
//   - kopiert src/app
//   - bindet optional den Besucherzähler (GoatCounter) ein
//   - setzt die Version im Service Worker
//
// Aufruf: npm run pages
// Mit Besucherzähler: GOATCOUNTER_CODE=meincode npm run pages
//   (im GitHub-Workflow kommt der Code aus der Repository-Variable GOATCOUNTER_CODE)
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const wurzel = path.join(import.meta.dirname, "..");
const ziel = path.join(wurzel, "_site");

fs.rmSync(ziel, { recursive: true, force: true });
fs.cpSync(path.join(wurzel, "src", "app"), ziel, { recursive: true });

// --- Besucherzähler: nur wenn ein GoatCounter-Code gesetzt ist ---
// Das Zählskript liegt im Repo (vendor/, ISC-Lizenz) und wird mit ausgeliefert:
// Es wird kein fremder Code nachgeladen, nur der Zählaufruf geht an GoatCounter.
const code = process.env.GOATCOUNTER_CODE?.trim();
if (code) {
  if (!/^[a-z0-9-]{2,50}$/.test(code)) throw new Error(`GOATCOUNTER_CODE „${code}“ ist ungültig (nur a–z, 0–9, -).`);
  fs.copyFileSync(path.join(wurzel, "vendor", "goatcounter-count.v5.js"), path.join(ziel, "zaehler.js"));
  const zaehler = `<script data-goatcounter="https://${code}.goatcounter.com/count" async src="zaehler.js"></script>`;
  for (const datei of fs.readdirSync(ziel).filter((name) => name.endsWith(".html"))) {
    const pfad = path.join(ziel, datei);
    fs.writeFileSync(pfad, fs.readFileSync(pfad, "utf8").replace("</head>", `  ${zaehler}\n</head>`));
  }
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

console.log(`Web-App gebaut: ${path.relative(wurzel, ziel)}/ (Version ${version}, Besucherzähler ${code ? `an: ${code}` : "aus"})`);
