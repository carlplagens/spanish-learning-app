// Dauerhafter Speicher für die Benutzer und ihren Lernfortschritt.
// Lädt beim Start daten/fortschritt.json und schreibt Änderungen mit sichern() zurück.
//
// Aufbau der Datei:
// { "benutzer": { "carl": { "id": "carl", "name": "Carl", "niveau": "A1",
//                           "angelegt": "2026-…", "woerter": [ … ] } } }
import fs from "node:fs";
import path from "node:path";

// DATEN_ORDNER=/irgendwo für Testserver, damit sie nicht in die echten Daten schreiben
export const ORDNER = process.env.DATEN_ORDNER ?? path.join(import.meta.dirname, "..", "..", "daten");
const DATEI = path.join(ORDNER, "fortschritt.json");
const ZWISCHENDATEI = `${DATEI}.tmp`;

// --- Beim Start laden ---
function lade() {
  if (!fs.existsSync(DATEI)) return { benutzer: {} }; // erster Start: noch keine Datei
  const text = fs.readFileSync(DATEI, "utf8");
  try {
    const daten = JSON.parse(text);
    if (typeof daten?.benutzer !== "object" || daten.benutzer === null) throw new Error("Feld „benutzer“ fehlt");
    return daten;
  } catch (fehler) {
    // Lieber abbrechen als eine kaputte Datei beim nächsten sichern() zu überschreiben
    throw new Error(`${DATEI} ist kein gültiges JSON (${fehler.message}). Bitte Datei prüfen oder umbenennen.`);
  }
}

const daten = lade();

// Nur echte, selbst gespeicherte Benutzer zurückgeben. Object.hasOwn verhindert,
// dass z. B. hole("__proto__") oder hole("constructor") etwas Geerbtes liefert.
export function hole(id) {
  return Object.hasOwn(daten.benutzer, id) ? daten.benutzer[id] : undefined;
}

export function holeOderLegeAn(id, name) {
  const vorhanden = hole(id);
  if (vorhanden) return vorhanden;
  const neu = { id, name, niveau: "A1", angelegt: new Date().toISOString(), woerter: [] };
  // defineProperty statt daten.benutzer[id] = …, damit auch ein Name wie „__proto__“ nur ein normaler Eintrag wäre
  Object.defineProperty(daten.benutzer, id, { value: neu, enumerable: true, writable: true, configurable: true });
  return neu;
}

// --- Sichern: erst in eine Zwischendatei schreiben, dann umbenennen ---
// rename ist ein einziger Schritt: Stürzt der Server beim Schreiben ab, bleibt die
// alte fortschritt.json heil. Mehrere Aufrufe laufen nacheinander, nie gleichzeitig.
let warteschlange = Promise.resolve();

export function sichern() {
  const schreibe = async () => {
    await fs.promises.mkdir(ORDNER, { recursive: true });
    await fs.promises.writeFile(ZWISCHENDATEI, JSON.stringify(daten, null, 2), "utf8");
    await fs.promises.rename(ZWISCHENDATEI, DATEI);
  };
  warteschlange = warteschlange.then(schreibe, schreibe);
  return warteschlange;
}
