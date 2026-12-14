// Tests für das Lernkonto (konto.js + Speicher im Browser).
// localStorage wird durch einen kleinen Ersatz im Speicher simuliert. Starten mit: npm test
import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";
import * as lernkonto from "../src/app/lernen/lernkonto.js";

// Ersatz für localStorage
function neuerSpeicher(start = {}) {
  const daten = new Map(Object.entries(start));
  return {
    getItem: (schluessel) => (daten.has(schluessel) ? daten.get(schluessel) : null),
    setItem: (schluessel, wert) => daten.set(schluessel, String(wert)),
    removeItem: (schluessel) => daten.delete(schluessel),
    schluessel: () => [...daten.keys()],
  };
}

describe("Lernen", () => {
  beforeEach(() => lernkonto.setzeSpeicher(neuerSpeicher()));

  test("neues Konto: A1, keine Wörter, Tagesziel 10", () => {
    const profil = lernkonto.profil();
    assert.equal(profil.niveau, "A1");
    assert.equal(profil.anzahlWoerter, 0);
    assert.equal(profil.tagesziel, 10);
  });

  test("Karten holen: Anzahl wählbar, „ausser“ verhindert Doppelte, wird gespeichert", () => {
    const erste = lernkonto.neueWoerter({ thema: "Schule", anzahl: 2 });
    assert.equal(erste.length, 2);
    const ids = erste.map((wort) => wort.id);
    const mehr = lernkonto.neueWoerter({ thema: "Schule", anzahl: 2, ausser: ids });
    assert.ok(mehr.every((wort) => !ids.includes(wort.id)));
    assert.equal(lernkonto.profil().anzahlWoerter, 4);
    assert.throws(() => lernkonto.neueWoerter({ thema: "Schule", anzahl: 50 }), /anzahl/);
    assert.throws(() => lernkonto.neueWoerter({ thema: "Mond" }), /Unbekanntes Thema/);
  });

  test("Karte bewerten ändert die Box und zählt fürs Tagesziel", () => {
    const [wort] = lernkonto.neueWoerter({ thema: "Restaurant", anzahl: 1 });
    const ergebnis = lernkonto.karteBewerten(wort.id, "gewusst");
    assert.equal(ergebnis.box, 1);
    assert.equal(ergebnis.profil.heute, 1);
    assert.equal(ergebnis.profil.serie, 1);
    assert.throws(() => lernkonto.karteBewerten(wort.id, "egal"));
  });

  test("Test: antworten, doppelte Antwort, „Ich hatte recht“", () => {
    lernkonto.neueWoerter({ thema: "Schule", anzahl: 3 });
    const test = lernkonto.testStarten({ thema: "Schule" });
    const frage = test.fragen[0];
    assert.equal(frage.loesung, undefined); // Lösung wird nicht verraten

    const falsch = lernkonto.testAntwort(test.testId, frage.wortId, "quatsch");
    assert.equal(falsch.ergebnis, "falsch");
    assert.throws(() => lernkonto.testAntwort(test.testId, frage.wortId, "x"), /schon beantwortet/);

    const korrigiert = lernkonto.testKorrektur(test.testId, frage.wortId);
    assert.equal(korrigiert.ergebnis, "richtig");
    assert.equal(korrigiert.box, falsch.alteBox + 1);
    assert.throws(() => lernkonto.testKorrektur(test.testId, frage.wortId), /schon als richtig/);
  });

  test("Test ohne Wörter: verständliche Meldung", () => {
    assert.throws(() => lernkonto.testStarten({ thema: "Arbeit" }), /noch keine Wörter/);
    assert.throws(() => lernkonto.testStarten({ faellig: true }), /nichts fällig/);
  });

  test("Test mit allen fälligen Wörtern über alle Themen", () => {
    lernkonto.neueWoerter({ thema: "Schule", anzahl: 1 });
    lernkonto.neueWoerter({ thema: "Arbeit", anzahl: 1 });
    const test = lernkonto.testStarten({ faellig: true });
    assert.equal(test.faellig, true);
    assert.deepEqual(new Set(test.fragen.map((frage) => frage.thema)), new Set(["Schule", "Arbeit"]));
  });

  test("Übungsergebnis landet in den Boxen", () => {
    const [wort] = lernkonto.alleWoerter("A1", "Einkaufen");
    const ergebnis = lernkonto.uebungErgebnis({ niveau: "A1", thema: "Einkaufen", spanisch: wort.spanisch, ergebnis: "richtig", art: "schreiben" });
    assert.equal(ergebnis.box, 1);
    assert.equal(lernkonto.profil().anzahlWoerter, 1);
  });

  test("Einstellungen: Niveau und Tagesziel", () => {
    const profil = lernkonto.einstellungen({ niveau: "B1", tagesziel: 25 });
    assert.equal(profil.niveau, "B1");
    assert.equal(profil.tagesziel, 25);
    assert.throws(() => lernkonto.einstellungen({ tagesziel: 0 }), /Tagesziel/);
    assert.equal(lernkonto.profil().tagesziel, 25); // Fehler ändert nichts
  });

  test("Statistik", () => {
    const [wort] = lernkonto.neueWoerter({ thema: "Schule", anzahl: 1 });
    lernkonto.karteBewerten(wort.id, "nochmal");
    const statistik = lernkonto.statistik();
    assert.equal(statistik.boxen.length, 6);
    assert.equal(statistik.tage.length, 28);
    assert.equal(statistik.schwierig[0].spanisch, wort.spanisch);
  });

  test("Export und Import, Erinnerung an die Sicherung", () => {
    lernkonto.neueWoerter({ thema: "Schule", anzahl: 5 });
    const sicherung = lernkonto.exportiere();
    assert.equal(sicherung.format, "vamos-fortschritt");

    lernkonto.setzeSpeicher(neuerSpeicher()); // anderes Gerät
    assert.equal(lernkonto.importiere(sicherung).anzahlWoerter, 5);
    assert.throws(() => lernkonto.importiere({ format: "etwas anderes" }), /keine ¡Vamos!-Sicherung/);

    // Ab 20 Wörtern und 30 Tagen ohne Sicherung
    lernkonto.neueWoerter({ thema: "Restaurant", anzahl: 10 });
    lernkonto.neueWoerter({ thema: "Arbeit", anzahl: 10 });
    const inZweiMonaten = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
    assert.equal(lernkonto.sicherungEmpfohlen(), false);
    assert.equal(lernkonto.sicherungEmpfohlen(inZweiMonaten), true);
    lernkonto.exportiere();
    assert.equal(lernkonto.sicherungEmpfohlen(), false);
  });
});

describe("Speicher", () => {
  test("übernimmt den Fortschritt aus der alten Version mit Anmeldung", () => {
    const alt = {
      benutzer: {
        "gast-abc": { id: "gast-abc", name: "Gast abc", niveau: "A2", woerter: [{ id: "1", spanisch: "la mesa", deutsch: "der Tisch", thema: "Restaurant", box: 3 }] },
        anna: { id: "anna", name: "Anna", niveau: "B1", woerter: [] },
      },
    };
    const speicher = neuerSpeicher({ "spanisch-fortschritt": JSON.stringify(alt), "spanisch-benutzer": "gast-abc" });
    lernkonto.setzeSpeicher(speicher);
    const profil = lernkonto.profil();
    assert.equal(profil.niveau, "A2");
    assert.equal(profil.anzahlWoerter, 1);
    assert.ok(speicher.getItem("vamos-konto")); // gleich im neuen Format gespeichert
    assert.ok(speicher.getItem("spanisch-fortschritt")); // alter Eintrag bleibt als Reserve
  });

  test("ohne angemeldetes Profil: das mit den meisten Wörtern", () => {
    const alt = { benutzer: { a: { niveau: "A1", woerter: [] }, b: { niveau: "C1", woerter: [{}, {}] } } };
    lernkonto.setzeSpeicher(neuerSpeicher({ "spanisch-fortschritt": JSON.stringify(alt) }));
    assert.equal(lernkonto.profil().niveau, "C1");
  });

  test("kaputter Eintrag wird aufgehoben statt still überschrieben", () => {
    const speicher = neuerSpeicher({ "vamos-konto": "{kaputt" });
    lernkonto.setzeSpeicher(speicher);
    lernkonto.einstellungen({ niveau: "B2" });
    assert.equal(lernkonto.profil().niveau, "B2");
    assert.ok(speicher.schluessel().some((schluessel) => schluessel.startsWith("vamos-konto-kaputt-")));
  });

  test("voller Speicher: verständliche Fehlermeldung", () => {
    lernkonto.setzeSpeicher({ getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); } });
    assert.throws(() => lernkonto.einstellungen({ niveau: "B2" }), /Speicher des Browsers ist voll/);
  });
});
