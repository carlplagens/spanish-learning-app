// Ersatz für server2 auf GitHub Pages: Dort gibt es keinen Node-Server, nur
// statische Dateien. Dieses Modul fängt alle fetch-Aufrufe an /api/… ab und
// beantwortet sie direkt im Browser – mit derselben Lernlogik und denselben
// Wortlisten wie server2. Der Fortschritt liegt in localStorage statt in
// daten/fortschritt.json; die „Anmeldung“ gilt also nur in diesem Browser.
//
// Wird von scripts/pages-bauen.js vor app.js/woerter.js/uebungen.js eingebunden.
import { woerter, NIVEAUS, THEMEN as GRUNDTHEMEN } from "./backend/woerter.js";
import { woerterExtra } from "./backend/woerter-extra.js";
import { bewerte, aktualisiereBox, waehleTestwoerter, fragetyp, baueFrage, erwarteteAntwort } from "./backend/lernlogik.js";

const THEMEN = [...new Set([...GRUNDTHEMEN, ...Object.keys(woerterExtra)])];
const PRO_RUNDE = 3;
const FRAGEN_PRO_TEST = 8;
const TESTS_MERKEN = 20;
const SPEICHER_SCHLUESSEL = "spanisch-fortschritt";
const ANGEMELDET_SCHLUESSEL = "spanisch-benutzer";

// --- Speicher: gleicher Aufbau wie fortschritt.json ---
function lade() {
  try {
    const daten = JSON.parse(localStorage.getItem(SPEICHER_SCHLUESSEL) ?? "null");
    if (daten && typeof daten.benutzer === "object" && daten.benutzer !== null) return daten;
  } catch {
    // kaputter Eintrag: neu anfangen
  }
  return { benutzer: {} };
}
const daten = lade();
const sichern = () => localStorage.setItem(SPEICHER_SCHLUESSEL, JSON.stringify(daten));
const hole = (id) => (Object.hasOwn(daten.benutzer, id) ? daten.benutzer[id] : undefined);

function holeOderLegeAn(id, name) {
  const vorhanden = hole(id);
  if (vorhanden) return vorhanden;
  const neu = { id, name, niveau: "A1", angelegt: new Date().toISOString(), woerter: [] };
  Object.defineProperty(daten.benutzer, id, { value: neu, enumerable: true, writable: true, configurable: true });
  return neu;
}

// --- Hilfsfunktionen wie in server2.js ---
function mischen(liste) {
  const kopie = [...liste];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie;
}

function idAus(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

const profil = (b) => ({ id: b.id, name: b.name, niveau: b.niveau, anzahlWoerter: b.woerter.length });

function pruefeAuswahl(niveau, thema) {
  if (!niveau || !thema) return "Bitte 'niveau' und 'thema' angeben.";
  if (!NIVEAUS.includes(niveau)) return `Unbekanntes Niveau. Erlaubt: ${NIVEAUS.join(", ")}`;
  if (!THEMEN.includes(thema)) return `Unbekanntes Thema. Erlaubt: ${THEMEN.join(", ")}`;
  return null;
}

const alleWoerter = (niveau, thema) => [...(woerter[thema]?.[niveau] ?? []), ...(woerterExtra[thema]?.[niveau] ?? [])];

const json = (status, inhalt) =>
  new Response(JSON.stringify(inhalt), { status, headers: { "Content-Type": "application/json" } });
const fehler = (status, text) => json(status, { fehler: text });

function angemeldeterBenutzer() {
  const id = localStorage.getItem(ANGEMELDET_SCHLUESSEL);
  return id ? hole(id) : undefined;
}

// --- Die Routen ---
function login({ name, niveau } = {}) {
  if (typeof name !== "string" || !name.trim() || name.trim().length > 40) {
    return fehler(400, "Bitte einen Namen mit 1 bis 40 Zeichen angeben.");
  }
  if (!NIVEAUS.includes(niveau)) return fehler(400, `Unbekanntes Niveau. Erlaubt: ${NIVEAUS.join(", ")}`);
  const id = idAus(name);
  if (!id) return fehler(400, "Der Name braucht mindestens einen Buchstaben oder eine Ziffer.");
  const benutzer = holeOderLegeAn(id, name.trim());
  benutzer.niveau = niveau;
  sichern();
  localStorage.setItem(ANGEMELDET_SCHLUESSEL, id);
  return json(200, profil(benutzer));
}

function neueWoerter(benutzer, { thema } = {}) {
  const niveau = benutzer.niveau;
  const problem = pruefeAuswahl(niveau, thema);
  if (problem) return fehler(400, problem);

  const schluessel = (wort) => `${wort.thema}|${wort.spanisch}`;
  const bekannt = new Map(benutzer.woerter.map((eintrag) => [schluessel(eintrag), eintrag]));
  const kandidaten = alleWoerter(niveau, thema).map((wort) => ({ ...wort, thema }));
  const unbekannt = mischen(kandidaten.filter((wort) => !bekannt.has(schluessel(wort))));
  const wiederholen = mischen(kandidaten.filter((wort) => bekannt.has(schluessel(wort))));
  const auswahl = [...unbekannt, ...wiederholen].slice(0, PRO_RUNDE);

  const jetzt = new Date().toISOString();
  for (const wort of auswahl) {
    const eintrag = bekannt.get(schluessel(wort));
    if (eintrag) {
      eintrag.gezeigt++;
      eintrag.zuletzt = jetzt;
      wort.id = eintrag.id;
    } else {
      wort.id = crypto.randomUUID();
      benutzer.woerter.push({
        id: wort.id, spanisch: wort.spanisch, deutsch: wort.deutsch, thema, niveau,
        box: 0, gezeigt: 1, richtig: 0, falsch: 0, hinzugefuegt: jetzt, zuletzt: jetzt,
      });
    }
  }
  sichern();
  return json(200, auswahl);
}

function testStarten(benutzer, { thema } = {}) {
  if (!THEMEN.includes(thema)) return fehler(400, `Unbekanntes Thema. Erlaubt: ${THEMEN.join(", ")}`);
  const auswahl = waehleTestwoerter(benutzer.woerter, thema, FRAGEN_PRO_TEST);
  if (auswahl.length === 0) {
    return fehler(400, `Zum Thema „${thema}“ hast du noch keine Wörter gesammelt (oder alle sind schon gelernt). Drück erst ein paarmal auf ¡Vamos!`);
  }
  const test = {
    id: crypto.randomUUID(),
    thema,
    gestartet: new Date().toISOString(),
    fragen: auswahl.map((wort) => ({ wortId: wort.id, typ: fragetyp(wort) })),
    antworten: [],
  };
  benutzer.tests = [...(benutzer.tests ?? []), test].slice(-TESTS_MERKEN);
  sichern();
  const fragen = test.fragen.map(({ wortId, typ }) => baueFrage(typ, auswahl.find((wort) => wort.id === wortId)));
  return json(201, { testId: test.id, thema, fragen });
}

function testAntwort(benutzer, testId, { wortId, antwort } = {}) {
  const test = (benutzer.tests ?? []).find((eintrag) => eintrag.id === testId);
  if (!test) return fehler(404, "Diesen Test gibt es nicht.");
  const frage = test.fragen.find((eintrag) => eintrag.wortId === wortId);
  if (!frage) return fehler(400, "Diese Frage gehört nicht zu diesem Test.");
  if (typeof antwort !== "string" || antwort.length > 200) {
    return fehler(400, "Bitte eine Antwort mit höchstens 200 Zeichen schicken.");
  }
  if (test.antworten.some((eintrag) => eintrag.wortId === wortId)) return fehler(409, "Diese Frage hast du schon beantwortet.");
  const wort = benutzer.woerter.find((eintrag) => eintrag.id === wortId);
  if (!wort) return fehler(404, "Das Wort gibt es nicht mehr.");

  const { ergebnis, hinweis } = bewerte(erwarteteAntwort(frage.typ, wort), antwort);
  const alteBox = wort.box;
  aktualisiereBox(wort, ergebnis);
  test.antworten.push({ wortId, antwort, ergebnis, zeit: wort.geuebt });
  sichern();
  return json(200, {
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
  });
}

function beantworte(methode, pfad, suche, koerper) {
  if (methode === "GET" && pfad === "/api/gesundheit") return json(200, { status: "ok", zeit: new Date().toISOString() });
  if (methode === "GET" && pfad === "/api/themen") return json(200, { niveaus: NIVEAUS, themen: THEMEN });
  if (methode === "GET" && pfad === "/api/uebung") {
    const niveau = suche.get("niveau");
    const thema = suche.get("thema");
    const problem = pruefeAuswahl(niveau, thema);
    return problem ? fehler(400, problem) : json(200, alleWoerter(niveau, thema));
  }
  if (methode === "POST" && pfad === "/api/login") return login(koerper);
  if (methode === "POST" && pfad === "/api/logout") {
    localStorage.removeItem(ANGEMELDET_SCHLUESSEL);
    return json(200, { abgemeldet: true });
  }

  // Ab hier nur angemeldet
  const benutzer = angemeldeterBenutzer();
  const istGeschuetzt =
    (methode === "GET" && pfad === "/api/ich") ||
    (methode === "POST" && (pfad === "/api/woerter" || pfad === "/api/test/start" || /^\/api\/test\/[^/]+\/antwort$/.test(pfad)));
  if (!istGeschuetzt) return fehler(404, "Pfad nicht gefunden");
  if (!benutzer) return fehler(401, "Bitte zuerst anmelden.");

  if (pfad === "/api/ich") return json(200, profil(benutzer));
  if (pfad === "/api/woerter") return neueWoerter(benutzer, koerper);
  if (pfad === "/api/test/start") return testStarten(benutzer, koerper);
  const testId = decodeURIComponent(pfad.split("/")[3]);
  return testAntwort(benutzer, testId, koerper);
}

// --- fetch abfangen: nur /api/…, alles andere geht ganz normal ins Netz ---
const echtesFetch = window.fetch.bind(window);

window.fetch = async (eingabe, optionen = {}) => {
  const anfrage = eingabe instanceof Request ? eingabe : null;
  const url = new URL(anfrage ? anfrage.url : String(eingabe), location.href);
  // "/api/…" landet auf Pages bei https://<name>.github.io/api/… – also am Pfadende suchen
  const treffer = url.origin === location.origin ? url.pathname.match(/\/api(\/.*)?$/) : null;
  if (!treffer) return echtesFetch(eingabe, optionen);

  const methode = (optionen.method ?? anfrage?.method ?? "GET").toUpperCase();
  let koerper;
  const text = optionen.body ?? (anfrage ? await anfrage.text() : undefined);
  if (typeof text === "string" && text) {
    try {
      koerper = JSON.parse(text);
    } catch {
      return fehler(400, "Ungültiges JSON");
    }
  }
  try {
    return beantworte(methode, `/api${treffer[1] ?? ""}`, url.searchParams, koerper);
  } catch (problem) {
    console.error("API im Browser:", problem);
    return fehler(500, "Interner Fehler");
  }
};
