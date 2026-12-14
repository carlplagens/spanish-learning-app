// Tests für die API von server2. Startet einen echten Server auf einem freien Port
// mit einem leeren, temporären Datenordner. Starten mit: npm test
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let server;
let basis;
let ordner;

before(async () => {
  ordner = fs.mkdtempSync(path.join(os.tmpdir(), "vamos-test-"));
  server = spawn(process.execPath, [path.join(import.meta.dirname, "server2.js")], {
    env: { ...process.env, PORT: "0", DATEN_ORDNER: ordner },
    stdio: ["ignore", "pipe", "inherit"],
  });
  basis = await new Promise((fertig, abbruch) => {
    server.stdout.on("data", (text) => {
      const treffer = String(text).match(/http:\/\/localhost:(\d+)/);
      if (treffer) fertig(`http://localhost:${treffer[1]}`);
    });
    server.on("exit", (code) => abbruch(new Error(`Server beendet (${code})`)));
  });
});

after(() => {
  server?.kill("SIGTERM");
  fs.rmSync(ordner, { recursive: true, force: true });
});

// Kleiner Browser: merkt sich das Cookie
function neuerBrowser() {
  let cookie = "";
  return async function anfrage(methode, pfad, koerper) {
    const antwort = await fetch(basis + pfad, {
      method: methode,
      headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
      body: koerper === undefined ? undefined : JSON.stringify(koerper),
    });
    const gesetzt = antwort.headers.get("set-cookie");
    if (gesetzt) cookie = gesetzt.split(";")[0];
    return { status: antwort.status, daten: await antwort.json(), cookie };
  };
}

describe("Anmeldung", () => {
  test("Gast ohne PIN", async () => {
    const anfrage = neuerBrowser();
    const { status, daten } = await anfrage("POST", "/api/login", { name: "Gast abc123", niveau: "A1", gast: true });
    assert.equal(status, 200);
    assert.equal(daten.name, "Gast abc123");
    assert.equal((await anfrage("GET", "/api/ich")).status, 200);
  });

  test("mit Namen nur mit PIN; falsche PIN wird abgelehnt", async () => {
    const carl = neuerBrowser();
    assert.equal((await carl("POST", "/api/login", { name: "Carla", niveau: "A1" })).status, 400);
    const erste = await carl("POST", "/api/login", { name: "Carla", niveau: "A1", pin: "1234" });
    assert.equal(erste.status, 200);
    assert.equal(erste.daten.pinNeu, true);

    const fremd = neuerBrowser();
    assert.equal((await fremd("POST", "/api/login", { name: "carla", niveau: "A1", pin: "9999" })).status, 401);
    const richtig = await fremd("POST", "/api/login", { name: "carla", niveau: "A2", pin: "1234" });
    assert.equal(richtig.status, 200);
    assert.equal(richtig.daten.pinNeu, false);
  });

  test("nach 5 falschen PINs gesperrt", async () => {
    const anfrage = neuerBrowser();
    await anfrage("POST", "/api/login", { name: "Sperrtest", niveau: "A1", pin: "1111" });
    for (let i = 0; i < 5; i++) await anfrage("POST", "/api/login", { name: "Sperrtest", niveau: "A1", pin: "0000" });
    assert.equal((await anfrage("POST", "/api/login", { name: "Sperrtest", niveau: "A1", pin: "1111" })).status, 429);
  });

  test("Gastnamen sind für Gäste reserviert", async () => {
    const anfrage = neuerBrowser();
    const { status } = await anfrage("POST", "/api/login", { name: "Gast abc123", niveau: "A1", pin: "1234" });
    assert.equal(status, 400);
  });

  test("gefälschtes Cookie wird nicht angenommen", async () => {
    const antwort = await fetch(`${basis}/api/ich`, { headers: { Cookie: "benutzer=carla" } });
    assert.equal(antwort.status, 401);
  });
});

describe("Lernen", () => {
  const anfrage = neuerBrowser();

  before(async () => {
    await anfrage("POST", "/api/login", { name: "Gast lerner1", niveau: "A1", gast: true });
  });

  test("Karten holen: Anzahl wählbar, „ausser“ verhindert Doppelte", async () => {
    const erste = await anfrage("POST", "/api/woerter", { thema: "Schule", anzahl: 2 });
    assert.equal(erste.status, 200);
    assert.equal(erste.daten.length, 2);
    const ids = erste.daten.map((wort) => wort.id);
    const mehr = await anfrage("POST", "/api/woerter", { thema: "Schule", anzahl: 2, ausser: ids });
    assert.ok(mehr.daten.every((wort) => !ids.includes(wort.id)));
    assert.equal((await anfrage("POST", "/api/woerter", { thema: "Schule", anzahl: 50 })).status, 400);
  });

  test("Karte bewerten ändert die Box und zählt fürs Tagesziel", async () => {
    const [wort] = (await anfrage("POST", "/api/woerter", { thema: "Restaurant", anzahl: 1 })).daten;
    const { status, daten } = await anfrage("POST", `/api/wort/${wort.id}/bewertung`, { bewertung: "gewusst" });
    assert.equal(status, 200);
    assert.equal(daten.box, 1);
    assert.ok(daten.profil.heute >= 1);
    assert.equal((await anfrage("POST", `/api/wort/${wort.id}/bewertung`, { bewertung: "egal" })).status, 400);
  });

  test("Test: antworten, doppelte Antwort 409, „Ich hatte recht“", async () => {
    const start = await anfrage("POST", "/api/test/start", { thema: "Schule" });
    assert.equal(start.status, 201);
    const frage = start.daten.fragen[0];
    assert.equal(frage.loesung, undefined); // Lösung wird nicht verraten

    const pfad = `/api/test/${start.daten.testId}`;
    const falsch = await anfrage("POST", `${pfad}/antwort`, { wortId: frage.wortId, antwort: "quatsch" });
    assert.equal(falsch.daten.ergebnis, "falsch");
    assert.equal((await anfrage("POST", `${pfad}/antwort`, { wortId: frage.wortId, antwort: "x" })).status, 409);

    const korrigiert = await anfrage("POST", `${pfad}/korrektur`, { wortId: frage.wortId });
    assert.equal(korrigiert.status, 200);
    assert.equal(korrigiert.daten.ergebnis, "richtig");
    assert.equal(korrigiert.daten.box, falsch.daten.alteBox + 1);
    assert.equal((await anfrage("POST", `${pfad}/korrektur`, { wortId: frage.wortId })).status, 409);
  });

  test("Test mit allen fälligen Wörtern", async () => {
    const { status, daten } = await anfrage("POST", "/api/test/start", { faellig: true });
    assert.equal(status, 201);
    assert.equal(daten.faellig, true);
    assert.ok(daten.fragen.every((frage) => typeof frage.thema === "string"));
  });

  test("Übungsergebnis landet in den Boxen", async () => {
    const [wort] = (await anfrage("GET", "/api/uebung?niveau=A1&thema=Einkaufen")).daten;
    const { status, daten } = await anfrage("POST", "/api/uebung/ergebnis", {
      niveau: "A1", thema: "Einkaufen", spanisch: wort.spanisch, ergebnis: "richtig", art: "schreiben",
    });
    assert.equal(status, 200);
    assert.equal(daten.box, 1);
  });

  test("Einstellungen: Niveau und Tagesziel", async () => {
    const { daten } = await anfrage("PATCH", "/api/ich", { niveau: "B1", tagesziel: 25 });
    assert.equal(daten.niveau, "B1");
    assert.equal(daten.tagesziel, 25);
    assert.equal((await anfrage("PATCH", "/api/ich", { tagesziel: 0 })).status, 400);
  });

  test("Statistik", async () => {
    const { status, daten } = await anfrage("GET", "/api/statistik");
    assert.equal(status, 200);
    assert.equal(daten.boxen.length, 6);
    assert.equal(daten.tage.length, 28);
    assert.ok(daten.profil.serie >= 1);
    assert.ok(daten.schwierig.length >= 0);
  });

  test("Export und Import", async () => {
    const sicherung = (await anfrage("GET", "/api/export")).daten;
    assert.equal(sicherung.format, "vamos-fortschritt");
    assert.equal(sicherung.pin, undefined);

    const anderer = neuerBrowser();
    await anderer("POST", "/api/login", { name: "Gast import1", niveau: "A1", gast: true });
    const { status, daten } = await anderer("POST", "/api/import", sicherung);
    assert.equal(status, 200);
    assert.equal(daten.anzahlWoerter, sicherung.woerter.length);
    assert.equal((await anderer("POST", "/api/import", { format: "etwas anderes" })).status, 400);
  });
});
