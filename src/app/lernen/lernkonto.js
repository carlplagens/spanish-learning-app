// Das Lernkonto im Browser: ein Konto pro Browser, gespeichert in localStorage.
// Jede Aktion lädt den aktuellen Stand, ruft die passende Funktion aus konto.js auf
// und speichert danach. So bleiben auch zwei offene Tabs im Gleichklang.
//
// Fehler (z. B. „Unbekanntes Thema“) kommen als Error mit einem Satz für Menschen.
import * as konto from "./konto.js";

export const { NIVEAUS, THEMEN, alleWoerter, pruefeAuswahl } = konto;

const SCHLUESSEL = "vamos-konto";
// Aus der früheren Version mit Anmeldung (mehrere Profile in einem Eintrag)
const ALT_SPEICHER = "spanisch-fortschritt";
const ALT_ANGEMELDET = "spanisch-benutzer";
const TAG_MS = 24 * 60 * 60 * 1000;
const SICHERUNG_NACH_TAGEN = 30;
const SICHERUNG_AB_WOERTERN = 20;

let speicher = globalThis.localStorage; // in Tests austauschbar
export function setzeSpeicher(neuerSpeicher) {
  speicher = neuerSpeicher;
}

const neuesKonto = () => ({ id: "ich", name: "Ich", niveau: "A1", angelegt: new Date().toISOString(), woerter: [] });

// Fortschritt aus der alten Version übernehmen: das zuletzt angemeldete Profil,
// sonst das mit den meisten Wörtern. Die alten Einträge bleiben als Reserve liegen.
function ausAlterVersion() {
  try {
    const alt = JSON.parse(speicher.getItem(ALT_SPEICHER) ?? "null");
    const profile = alt?.benutzer && typeof alt.benutzer === "object" ? alt.benutzer : {};
    const angemeldet = speicher.getItem(ALT_ANGEMELDET);
    const gewaehlt = (angemeldet && Object.hasOwn(profile, angemeldet) ? profile[angemeldet] : null)
      ?? Object.values(profile).filter((p) => Array.isArray(p?.woerter)).toSorted((a, b) => b.woerter.length - a.woerter.length)[0];
    return gewaehlt && Array.isArray(gewaehlt.woerter) ? { ...gewaehlt, id: "ich", name: "Ich" } : null;
  } catch {
    return null;
  }
}

function lade() {
  const text = speicher.getItem(SCHLUESSEL);
  if (text !== null) {
    try {
      const daten = JSON.parse(text);
      if (Array.isArray(daten?.woerter)) return daten;
    } catch {
      // unten weiter
    }
    // Kaputter Eintrag: aufheben statt still überschreiben
    speicher.setItem(`${SCHLUESSEL}-kaputt-${Date.now()}`, text);
  }
  const uebernommen = ausAlterVersion();
  if (uebernommen) {
    sichere(uebernommen);
    return uebernommen;
  }
  return neuesKonto();
}

function sichere(daten) {
  try {
    speicher.setItem(SCHLUESSEL, JSON.stringify(daten));
  } catch {
    throw new Error("Speichern hat nicht geklappt: Der Speicher des Browsers ist voll oder gesperrt (privates Fenster?).");
  }
}

// Führt eine Funktion aus konto.js aus; bei Erfolg wird gespeichert
function mit(aktion, { speichern = true } = {}) {
  const daten = lade();
  const { status, inhalt } = aktion(daten);
  if (status >= 400) throw new Error(inhalt.fehler);
  if (speichern) sichere(daten);
  return inhalt;
}

export const profil = () => konto.profil(lade());
export const einstellungen = (aenderung) => mit((k) => konto.einstellungen(k, aenderung));
export const neueWoerter = (anfrage) => mit((k) => konto.neueWoerter(k, anfrage));
export const karteBewerten = (wortId, bewertung) => mit((k) => konto.karteBewerten(k, wortId, { bewertung }));
export const testStarten = (anfrage) => mit((k) => konto.testStarten(k, anfrage));
export const testAntwort = (testId, wortId, antwort) => mit((k) => konto.testAntwort(k, testId, { wortId, antwort }));
export const testKorrektur = (testId, wortId) => mit((k) => konto.testKorrektur(k, testId, { wortId }));
export const uebungErgebnis = (eintrag) => mit((k) => konto.uebungErgebnis(k, eintrag));
export const statistik = () => mit((k) => konto.statistik(k), { speichern: false });
export const importiere = (sicherung) => mit((k) => konto.importiere(k, sicherung));

// Export merkt sich das Datum, damit die App an die nächste Sicherung erinnern kann
export function exportiere() {
  return mit((k) => {
    k.letzteSicherung = new Date().toISOString();
    return konto.exportiere(k);
  });
}

// Lohnt sich eine Sicherung? Ab 20 Wörtern, wenn die letzte über 30 Tage her ist
export function sicherungEmpfohlen(jetzt = new Date()) {
  const daten = lade();
  if (daten.woerter.length < SICHERUNG_AB_WOERTERN) return false;
  const seit = new Date(daten.letzteSicherung ?? daten.angelegt ?? 0);
  return jetzt - seit > SICHERUNG_NACH_TAGEN * TAG_MS;
}

// Den Browser bitten, die Daten nicht von selbst zu löschen (z. B. Safari nach 7 Tagen).
// Klappt nicht überall; installierte Apps bekommen es am ehesten.
export async function dauerhaftSpeichern() {
  try {
    if (await navigator.storage?.persisted?.()) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
