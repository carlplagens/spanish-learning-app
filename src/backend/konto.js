// Alles, was mit dem Lernkonto eines Benutzers passiert: neue Wörter, Karten bewerten,
// Tests, Übungsergebnisse, Statistik, Export/Import.
//
// Ohne Express und ohne Node-Module: server2.js benutzt diese Funktionen, und die
// GitHub-Pages-Version (pages/api-im-browser.js) benutzt GENAU DIESELBEN im Browser.
// Jede Funktion verändert das Benutzer-Objekt und gibt { status, inhalt } zurück;
// Speichern und Senden macht der Aufrufer.
import { woerter, NIVEAUS, THEMEN as GRUNDTHEMEN } from "./woerter.js";
import { woerterExtra } from "./woerter-extra.js";
import {
  bewerte, aktualisiereBox, bewerteKarte, waehleTestwoerter, fragetyp, baueFrage, erwarteteAntwort,
  istFaellig, faelligAm, tagVon, MIN_BOX, MAX_BOX,
} from "./lernlogik.js";

export { NIVEAUS };
// Themen aus woerter.js plus die zusätzlichen (z. B. Begrüßungen, Verabschiedungen)
export const THEMEN = [...new Set([...GRUNDTHEMEN, ...Object.keys(woerterExtra)])];

const FRAGEN_PRO_TEST = 8;
const TESTS_MERKEN = 20; // ältere Tests werden gelöscht, damit die Datei nicht endlos wächst
const STANDARD_ANZAHL = 3; // Karten pro Klick auf „¡Vamos!“
const MAX_ANZAHL = 10;
export const STANDARD_TAGESZIEL = 10;
const MAX_TAGESZIEL = 200;
const MAX_IMPORT = 5000; // so viele Wörter darf ein importierter Fortschritt haben

const ok = (inhalt, status = 200) => ({ status, inhalt });
const fehler = (status, text) => ({ status, inhalt: { fehler: text } });
const neueId = () => globalThis.crypto.randomUUID();

// Mischt eine Liste zufällig (Fisher-Yates), ohne das Original zu verändern
export function mischen(liste) {
  const kopie = [...liste];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie;
}

// Prüft Niveau und Thema; gibt eine Fehlermeldung zurück oder null, wenn alles passt
export function pruefeAuswahl(niveau, thema) {
  if (!niveau || !thema) return "Bitte 'niveau' und 'thema' angeben.";
  if (!NIVEAUS.includes(niveau)) return `Unbekanntes Niveau. Erlaubt: ${NIVEAUS.join(", ")}`;
  if (!THEMEN.includes(thema)) return `Unbekanntes Thema. Erlaubt: ${THEMEN.join(", ")}`;
  return null;
}

// Alle Wörter für Thema+Niveau: feste aus woerter.js + zusätzliche
export function alleWoerter(niveau, thema) {
  return [...(woerter[thema]?.[niveau] ?? []), ...(woerterExtra[thema]?.[niveau] ?? [])];
}

// --- Übungstage: für Tagesziel und Serie ---
function merkeUebung(benutzer, jetzt = new Date()) {
  const tag = tagVon(jetzt);
  benutzer.tage ??= {};
  benutzer.tage[tag] = (benutzer.tage[tag] ?? 0) + 1;
}

// Wie viele Tage am Stück geübt? Ist heute noch nichts passiert, zählt die Serie bis gestern
// (sonst stünde morgens immer „0 Tage“ da).
export function serie(benutzer, jetzt = new Date()) {
  const tage = benutzer.tage ?? {};
  const tag = new Date(jetzt);
  if (!tage[tagVon(tag)]) tag.setDate(tag.getDate() - 1);
  let anzahl = 0;
  while (tage[tagVon(tag)]) {
    anzahl++;
    tag.setDate(tag.getDate() - 1);
  }
  return anzahl;
}

// Was der Browser über den Benutzer erfährt (ohne die ganze Wörterliste)
export function profil(benutzer, jetzt = new Date()) {
  return {
    id: benutzer.id,
    name: benutzer.name,
    niveau: benutzer.niveau,
    anzahlWoerter: benutzer.woerter.length,
    faellig: benutzer.woerter.filter((wort) => istFaellig(wort, jetzt)).length,
    tagesziel: benutzer.tagesziel ?? STANDARD_TAGESZIEL,
    heute: benutzer.tage?.[tagVon(jetzt)] ?? 0,
    serie: serie(benutzer, jetzt),
  };
}

// --- Einstellungen: Niveau und Tagesziel ---
export function einstellungen(benutzer, { niveau, tagesziel } = {}) {
  if (niveau !== undefined) {
    if (!NIVEAUS.includes(niveau)) return fehler(400, `Unbekanntes Niveau. Erlaubt: ${NIVEAUS.join(", ")}`);
    benutzer.niveau = niveau;
  }
  if (tagesziel !== undefined) {
    if (!Number.isInteger(tagesziel) || tagesziel < 1 || tagesziel > MAX_TAGESZIEL) {
      return fehler(400, `Das Tagesziel muss eine ganze Zahl von 1 bis ${MAX_TAGESZIEL} sein.`);
    }
    benutzer.tagesziel = tagesziel;
  }
  return ok(profil(benutzer));
}

// --- Neue Wörter (Lernkarten) ---
// anzahl: 1 bis 10 · ausser: IDs, die gerade schon auf dem Tisch liegen („Mehr Karten“)
export function neueWoerter(benutzer, { thema, anzahl = STANDARD_ANZAHL, ausser = [] } = {}) {
  const niveau = benutzer.niveau;
  const problem = pruefeAuswahl(niveau, thema);
  if (problem) return fehler(400, problem);
  if (!Number.isInteger(anzahl) || anzahl < 1 || anzahl > MAX_ANZAHL) {
    return fehler(400, `'anzahl' muss eine ganze Zahl von 1 bis ${MAX_ANZAHL} sein.`);
  }
  const schonDa = new Set(Array.isArray(ausser) ? ausser.filter((id) => typeof id === "string").slice(0, 100) : []);

  // Zuerst Wörter, die der Benutzer noch nicht hat; reicht das nicht, bekannte dazu.
  // Wiedererkannt wird ein Wort an Thema + Spanisch. Die ID selbst ist zufällig,
  // sonst stünde die Lösung schon in der ID (z. B. „schule-la-mesa“).
  const schluessel = (wort) => `${wort.thema}|${wort.spanisch}`;
  const bekannt = new Map(benutzer.woerter.map((eintrag) => [schluessel(eintrag), eintrag]));
  const kandidaten = alleWoerter(niveau, thema)
    .map((wort) => ({ ...wort, thema }))
    .filter((wort) => !schonDa.has(bekannt.get(schluessel(wort))?.id));
  const unbekannt = mischen(kandidaten.filter((wort) => !bekannt.has(schluessel(wort))));
  const wiederholen = mischen(kandidaten.filter((wort) => bekannt.has(schluessel(wort))));
  const auswahl = [...unbekannt, ...wiederholen].slice(0, anzahl);

  // Beim Benutzer speichern: neue Wörter mit Box 0, Zählern und Zeitpunkt
  const jetzt = new Date().toISOString();
  for (const wort of auswahl) {
    const eintrag = bekannt.get(schluessel(wort));
    if (eintrag) {
      eintrag.gezeigt = (eintrag.gezeigt ?? 0) + 1;
      eintrag.zuletzt = jetzt;
      wort.id = eintrag.id;
    } else {
      wort.id = neueId();
      benutzer.woerter.push({
        id: wort.id, spanisch: wort.spanisch, deutsch: wort.deutsch, thema, niveau,
        box: 0, gezeigt: 1, richtig: 0, falsch: 0, hinzugefuegt: jetzt, zuletzt: jetzt,
      });
    }
  }
  return ok(auswahl);
}

// --- „✓ Gewusst“ / „↻ Nochmal“ auf einer Lernkarte ---
export function karteBewerten(benutzer, wortId, { bewertung } = {}) {
  if (bewertung !== "gewusst" && bewertung !== "nochmal") {
    return fehler(400, "'bewertung' muss „gewusst“ oder „nochmal“ sein.");
  }
  const wort = benutzer.woerter.find((eintrag) => eintrag.id === wortId);
  if (!wort) return fehler(404, "Das Wort gibt es nicht.");
  const alteBox = wort.box;
  bewerteKarte(wort, bewertung);
  merkeUebung(benutzer);
  return ok({ alteBox, box: wort.box, profil: profil(benutzer) });
}

// --- Vokabeltest mit Leitner-Boxen ---
// { thema } für ein Thema oder { faellig: true } für alle heute fälligen Wörter
export function testStarten(benutzer, { thema, faellig = false } = {}) {
  if (!faellig && !THEMEN.includes(thema)) return fehler(400, `Unbekanntes Thema. Erlaubt: ${THEMEN.join(", ")}`);

  const auswahl = faellig
    ? waehleTestwoerter(benutzer.woerter, null, FRAGEN_PRO_TEST, { nurFaellig: true })
    : waehleTestwoerter(benutzer.woerter, thema, FRAGEN_PRO_TEST);
  if (auswahl.length === 0) {
    return fehler(400, faellig
      ? "Heute ist nichts fällig. ¡Olé! Hol dir neue Karten mit ¡Vamos!"
      : `Zum Thema „${thema}“ hast du noch keine Wörter gesammelt (oder alle sind schon gelernt). Drück erst ein paarmal auf ¡Vamos!`);
  }

  const test = {
    id: neueId(),
    thema: faellig ? null : thema,
    faellig,
    gestartet: new Date().toISOString(),
    fragen: auswahl.map((wort) => ({ wortId: wort.id, typ: fragetyp(wort) })), // Typ merken: gilt für den ganzen Test
    antworten: [],
  };
  benutzer.tests = [...(benutzer.tests ?? []), test].slice(-TESTS_MERKEN);

  // Fragen OHNE Lösungen schicken
  const fragen = test.fragen.map(({ wortId, typ }) => ({
    ...baueFrage(typ, auswahl.find((wort) => wort.id === wortId)),
    thema: auswahl.find((wort) => wort.id === wortId).thema,
  }));
  return ok({ testId: test.id, thema: test.thema, faellig, fragen }, 201);
}

function antwortDaten(test, frage, wort, { ergebnis, hinweis, alteBox }) {
  return {
    ergebnis,
    hinweis,
    loesung: frage.typ === "erkennen" ? wort.deutsch : wort.spanisch,
    spanisch: wort.spanisch,
    alteBox,
    box: wort.box,
    beantwortet: test.antworten.length,
    richtig: test.antworten.filter((eintrag) => eintrag.ergebnis === "richtig").length,
    gesamt: test.fragen.length,
    fertig: test.antworten.length === test.fragen.length,
  };
}

function findeTestfrage(benutzer, testId, wortId) {
  const test = (benutzer.tests ?? []).find((eintrag) => eintrag.id === testId); // nur eigene Tests
  if (!test) return { problem: fehler(404, "Diesen Test gibt es nicht.") };
  const frage = test.fragen.find((eintrag) => eintrag.wortId === wortId);
  if (!frage) return { problem: fehler(400, "Diese Frage gehört nicht zu diesem Test.") };
  const wort = benutzer.woerter.find((eintrag) => eintrag.id === wortId);
  if (!wort) return { problem: fehler(404, "Das Wort gibt es nicht mehr.") };
  return { test, frage, wort };
}

// Antwort auf eine Frage: bewerten, Box anpassen, Ergebnis zurück
export function testAntwort(benutzer, testId, { wortId, antwort } = {}) {
  const { problem, test, frage, wort } = findeTestfrage(benutzer, testId, wortId);
  if (problem) return problem;
  if (typeof antwort !== "string" || antwort.length > 200) {
    return fehler(400, "Bitte eine Antwort mit höchstens 200 Zeichen schicken.");
  }
  if (test.antworten.some((eintrag) => eintrag.wortId === wortId)) {
    return fehler(409, "Diese Frage hast du schon beantwortet.");
  }

  const { ergebnis, hinweis } = bewerte(erwarteteAntwort(frage.typ, wort), antwort);
  const alteBox = wort.box ?? MIN_BOX;
  aktualisiereBox(wort, ergebnis);
  test.antworten.push({ wortId, antwort, ergebnis, alteBox, zeit: wort.geuebt });
  merkeUebung(benutzer);
  return ok(antwortDaten(test, frage, wort, { ergebnis, hinweis, alteBox }));
}

// „Ich hatte recht“: eine als falsch/fast bewertete Antwort nachträglich als richtig zählen
// (z. B. bei einem Synonym, das die Liste nicht kennt)
export function testKorrektur(benutzer, testId, { wortId } = {}) {
  const { problem, test, frage, wort } = findeTestfrage(benutzer, testId, wortId);
  if (problem) return problem;
  const eintrag = test.antworten.find((antwort) => antwort.wortId === wortId);
  if (!eintrag) return fehler(400, "Diese Frage ist noch nicht beantwortet.");
  if (eintrag.ergebnis === "richtig") return fehler(409, "Die Antwort zählt schon als richtig.");
  if (!Number.isInteger(eintrag.alteBox)) return fehler(409, "Diese Antwort lässt sich nicht mehr korrigieren.");

  // Erst die alte Bewertung zurücknehmen, dann als „richtig“ werten
  if (eintrag.ergebnis === "falsch") wort.falsch = Math.max((wort.falsch ?? 1) - 1, 0);
  wort.box = eintrag.alteBox;
  aktualisiereBox(wort, "richtig");
  eintrag.ergebnis = "richtig";
  eintrag.korrigiert = true;
  return ok(antwortDaten(test, frage, wort, {
    ergebnis: "richtig", hinweis: `Gezählt als richtig. Laut Liste: ${frage.typ === "erkennen" ? wort.deutsch : wort.spanisch}`,
    alteBox: eintrag.alteBox,
  }));
}

// --- Ergebnis aus der Seite „Übungen“ in die Boxen übernehmen ---
// art „auswahl“ (4 Antworten) zählt wie eine Lernkarte, Schreiben/Lücke/Hören wie ein Test.
export function uebungErgebnis(benutzer, { niveau, thema, spanisch, ergebnis, art } = {}) {
  const problem = pruefeAuswahl(niveau, thema);
  if (problem) return fehler(400, problem);
  if (!["richtig", "fast", "falsch"].includes(ergebnis)) return fehler(400, "'ergebnis' muss richtig, fast oder falsch sein.");
  const quelle = alleWoerter(niveau, thema).find((wort) => wort.spanisch === spanisch);
  if (!quelle) return fehler(400, "Dieses Wort gibt es in Thema und Niveau nicht.");

  let wort = benutzer.woerter.find((eintrag) => eintrag.thema === thema && eintrag.spanisch === spanisch);
  if (!wort) {
    const jetzt = new Date().toISOString();
    wort = {
      id: neueId(), spanisch, deutsch: quelle.deutsch, thema, niveau,
      box: 0, gezeigt: 1, richtig: 0, falsch: 0, hinzugefuegt: jetzt, zuletzt: jetzt,
    };
    benutzer.woerter.push(wort);
  }
  const alteBox = wort.box ?? MIN_BOX;
  if (art === "auswahl") {
    if (ergebnis !== "fast") bewerteKarte(wort, ergebnis === "richtig" ? "gewusst" : "nochmal");
  } else {
    aktualisiereBox(wort, ergebnis);
  }
  merkeUebung(benutzer);
  return ok({ alteBox, box: wort.box });
}

// --- Statistik ---
export function statistik(benutzer, jetzt = new Date()) {
  const boxen = Array.from({ length: MAX_BOX + 1 }, () => 0);
  const proThema = new Map();
  const inSiebenTagen = new Date(jetzt.getTime() + 7 * 24 * 60 * 60 * 1000);
  let baldFaellig = 0;

  for (const wort of benutzer.woerter) {
    const box = Number.isInteger(wort.box) ? wort.box : MIN_BOX;
    boxen[box]++;
    const eintrag = proThema.get(wort.thema) ?? { thema: wort.thema, gesammelt: 0, gelernt: 0, faellig: 0 };
    eintrag.gesammelt++;
    if (box === MAX_BOX) eintrag.gelernt++;
    if (istFaellig(wort, jetzt)) eintrag.faellig++;
    else if (faelligAm(wort) <= inSiebenTagen) baldFaellig++;
    proThema.set(wort.thema, eintrag);
  }

  // Die letzten 28 Tage, ältester zuerst
  const tage = [];
  for (let i = 27; i >= 0; i--) {
    const tag = new Date(jetzt);
    tag.setDate(tag.getDate() - i);
    const schluessel = tagVon(tag);
    tage.push({ tag: schluessel, anzahl: benutzer.tage?.[schluessel] ?? 0 });
  }

  // Schwierig: oft falsch, selten richtig
  const schwierig = benutzer.woerter
    .filter((wort) => (wort.falsch ?? 0) > 0)
    .toSorted((a, b) => (b.falsch - b.richtig / 2) - (a.falsch - a.richtig / 2) || b.falsch - a.falsch)
    .slice(0, 8)
    .map(({ spanisch, deutsch, thema, box, richtig = 0, falsch = 0 }) => ({ spanisch, deutsch, thema, box, richtig, falsch }));

  return ok({
    profil: profil(benutzer, jetzt),
    boxen,
    themen: [...proThema.values()].toSorted((a, b) => b.gesammelt - a.gesammelt),
    tage,
    baldFaellig,
    schwierig,
  });
}

// --- Export / Import des Fortschritts (Datensicherung, Gerätewechsel) ---
const FORMAT = "vamos-fortschritt";

export function exportiere(benutzer) {
  return ok({
    format: FORMAT,
    version: 1,
    exportiert: new Date().toISOString(),
    name: benutzer.name,
    niveau: benutzer.niveau,
    tagesziel: benutzer.tagesziel ?? STANDARD_TAGESZIEL,
    tage: benutzer.tage ?? {},
    woerter: benutzer.woerter,
  });
}

const istText = (wert, max = 200) => typeof wert === "string" && wert.length > 0 && wert.length <= max;
const istZaehler = (wert) => wert === undefined || (Number.isInteger(wert) && wert >= 0 && wert < 1e6);
const istDatum = (wert) => wert === undefined || (typeof wert === "string" && wert.length <= 40 && !Number.isNaN(Date.parse(wert)));
const UUID_MUSTER = /^[0-9a-f-]{36}$/i;

// Ersetzt den Fortschritt des angemeldeten Benutzers durch eine Sicherung.
// Alles wird geprüft und nur bekannte Felder werden übernommen.
export function importiere(benutzer, daten) {
  if (daten?.format !== FORMAT || daten.version !== 1) return fehler(400, "Das ist keine ¡Vamos!-Sicherung (Version 1).");
  if (!Array.isArray(daten.woerter) || daten.woerter.length > MAX_IMPORT) {
    return fehler(400, `Die Sicherung braucht eine Wörterliste mit höchstens ${MAX_IMPORT} Einträgen.`);
  }
  const gesehen = new Set();
  const neueWoerterListe = [];
  for (const [i, wort] of daten.woerter.entries()) {
    const gueltig =
      wort && istText(wort.spanisch) && istText(wort.deutsch) && THEMEN.includes(wort.thema) &&
      (wort.niveau === undefined || NIVEAUS.includes(wort.niveau)) &&
      Number.isInteger(wort.box) && wort.box >= MIN_BOX && wort.box <= MAX_BOX &&
      istZaehler(wort.gezeigt) && istZaehler(wort.richtig) && istZaehler(wort.falsch) &&
      istDatum(wort.hinzugefuegt) && istDatum(wort.zuletzt) && istDatum(wort.geuebt) &&
      (wort.letztesErgebnis === undefined || ["richtig", "fast", "falsch"].includes(wort.letztesErgebnis));
    if (!gueltig) return fehler(400, `Wort Nr. ${i + 1} in der Sicherung ist ungültig.`);
    const schluessel = `${wort.thema}|${wort.spanisch}`;
    if (gesehen.has(schluessel)) continue; // doppelt: nur das erste übernehmen
    gesehen.add(schluessel);
    const id = typeof wort.id === "string" && UUID_MUSTER.test(wort.id) ? wort.id : neueId();
    neueWoerterListe.push({
      id, spanisch: wort.spanisch, deutsch: wort.deutsch, thema: wort.thema, niveau: wort.niveau,
      box: wort.box, gezeigt: wort.gezeigt ?? 0, richtig: wort.richtig ?? 0, falsch: wort.falsch ?? 0,
      hinzugefuegt: wort.hinzugefuegt, zuletzt: wort.zuletzt, geuebt: wort.geuebt, letztesErgebnis: wort.letztesErgebnis,
    });
  }

  const tage = {};
  if (daten.tage !== undefined) {
    if (typeof daten.tage !== "object" || daten.tage === null || Array.isArray(daten.tage)) return fehler(400, "'tage' ist ungültig.");
    for (const [tag, anzahl] of Object.entries(daten.tage).slice(0, 5000)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(tag) && istZaehler(anzahl)) tage[tag] = anzahl;
    }
  }

  benutzer.woerter = neueWoerterListe;
  benutzer.tage = tage;
  benutzer.tests = []; // alte Tests verweisen auf alte Wörter
  if (NIVEAUS.includes(daten.niveau)) benutzer.niveau = daten.niveau;
  if (Number.isInteger(daten.tagesziel) && daten.tagesziel >= 1 && daten.tagesziel <= MAX_TAGESZIEL) {
    benutzer.tagesziel = daten.tagesziel;
  }
  return ok(profil(benutzer));
}
