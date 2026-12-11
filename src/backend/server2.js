// Zweiter Server: gleiche API wie server.js, aber mit der verspielten
// Oberfläche aus src/frontend-witzig. Läuft auf Port 3001,
// damit beide Server gleichzeitig laufen können.
// Dazu: Anmeldung per Cookie und dauerhafter Speicher (daten/fortschritt.json).
import express from "express";
import cookieParser from "cookie-parser";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { woerter, NIVEAUS, THEMEN as GRUNDTHEMEN } from "./woerter.js";
import { woerterExtra } from "./woerter-extra.js";

// Themen aus woerter.js plus die nur für server2 (z. B. Begrüßungen, Verabschiedungen)
const THEMEN = [...new Set([...GRUNDTHEMEN, ...Object.keys(woerterExtra)])];
import { hole, holeOderLegeAn, sichern } from "./speicher.js";
import { bewerte, aktualisiereBox, waehleTestwoerter, fragetyp, baueFrage, erwarteteAntwort } from "./lernlogik.js";

const app = express();
const PORT = process.env.PORT ?? 3001; // z. B. PORT=3002 für einen zweiten Testserver
const PRO_RUNDE = 3; // so viele Karten pro Klick auf „¡Vamos!“
const COOKIE = "benutzer";
const COOKIE_OPTIONEN = { httpOnly: true, sameSite: "strict", path: "/" };
const DREISSIG_TAGE = 30 * 24 * 60 * 60 * 1000;
const FRAGEN_PRO_TEST = 8;
const TESTS_MERKEN = 20; // ältere Tests werden gelöscht, damit die Datei nicht endlos wächst

// Mischt eine Liste zufällig (Fisher-Yates), ohne das Original zu verändern
function mischen(liste) {
  const kopie = [...liste];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie;
}

// Aus einem Namen eine ID machen: Kleinbuchstaben, nur Buchstaben, Ziffern und -
// „José María“ → „jose-maria“, „__proto__“ → „proto“
function idAus(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // Akzente weg: é → e, ñ → n
    .replace(/[^a-z0-9]+/g, "-") // alles andere wird zu „-“
    .replace(/^-+|-+$/g, "") // kein „-“ am Anfang oder Ende
    .slice(0, 40);
}
const ID_MUSTER = /^[a-z0-9-]{1,40}$/;

// Was der Browser über den Benutzer erfährt (ohne die ganze Wörterliste)
function profil(benutzer) {
  return { id: benutzer.id, name: benutzer.name, niveau: benutzer.niveau, anzahlWoerter: benutzer.woerter.length };
}

app.use(express.json());
app.use(cookieParser());

const frontendOrdner = path.join(import.meta.dirname, "..", "frontend-witzig");
app.use(express.static(frontendOrdner));

// --- Middleware: nur weiter, wenn das Cookie zu einem gespeicherten Benutzer gehört ---
function angemeldet(req, res, next) {
  const id = req.cookies?.[COOKIE];
  const benutzer = typeof id === "string" && ID_MUSTER.test(id) ? hole(id) : undefined;
  if (!benutzer) return res.status(401).json({ fehler: "Bitte zuerst anmelden." });
  req.benutzer = benutzer;
  next();
}

app.get("/api/gesundheit", (req, res) => {
  res.json({ status: "ok", zeit: new Date().toISOString() });
});

app.get("/api/themen", (req, res) => {
  res.json({ niveaus: NIVEAUS, themen: THEMEN });
});

// --- Anmelden, Abmelden, Wer bin ich? ---
app.post("/api/login", async (req, res) => {
  const { name, niveau } = req.body ?? {};
  if (typeof name !== "string" || !name.trim() || name.trim().length > 40) {
    return res.status(400).json({ fehler: "Bitte einen Namen mit 1 bis 40 Zeichen angeben." });
  }
  if (!NIVEAUS.includes(niveau)) {
    return res.status(400).json({ fehler: `Unbekanntes Niveau. Erlaubt: ${NIVEAUS.join(", ")}` });
  }
  const id = idAus(name);
  if (!id) return res.status(400).json({ fehler: "Der Name braucht mindestens einen Buchstaben oder eine Ziffer." });

  const benutzer = holeOderLegeAn(id, name.trim());
  benutzer.niveau = niveau; // bei jeder Anmeldung kann man das Niveau neu wählen
  await sichern();

  res.cookie(COOKIE, id, { ...COOKIE_OPTIONEN, maxAge: DREISSIG_TAGE });
  res.json(profil(benutzer));
});

app.post("/api/logout", (req, res) => {
  res.clearCookie(COOKIE, COOKIE_OPTIONEN);
  res.json({ abgemeldet: true });
});

app.get("/api/ich", angemeldet, (req, res) => {
  res.json(profil(req.benutzer));
});

// Prüft Niveau und Thema; gibt eine Fehlermeldung zurück oder null, wenn alles passt
function pruefeAuswahl(niveau, thema) {
  if (!niveau || !thema) return "Bitte 'niveau' und 'thema' angeben.";
  if (!NIVEAUS.includes(niveau)) return `Unbekanntes Niveau. Erlaubt: ${NIVEAUS.join(", ")}`;
  if (!THEMEN.includes(thema)) return `Unbekanntes Thema. Erlaubt: ${THEMEN.join(", ")}`;
  return null;
}

// Alle Wörter für Thema+Niveau: feste aus woerter.js + zusätzliche
function alleWoerter(niveau, thema) {
  return [...(woerter[thema]?.[niveau] ?? []), ...(woerterExtra[thema]?.[niveau] ?? [])];
}

// --- Neue Wörter: nur angemeldet, Niveau kommt aus dem Profil ---
app.post("/api/woerter", angemeldet, async (req, res) => {
  const benutzer = req.benutzer;
  const { thema } = req.body ?? {};
  const niveau = benutzer.niveau;
  const fehler = pruefeAuswahl(niveau, thema);
  if (fehler) return res.status(400).json({ fehler });

  // Zuerst Wörter, die der Benutzer noch nicht hat; reicht das nicht, bekannte dazu.
  // Wiedererkannt wird ein Wort an Thema + Spanisch. Die ID selbst ist zufällig,
  // sonst stünde die Lösung schon in der ID (z. B. „schule-la-mesa“).
  const schluessel = (wort) => `${wort.thema}|${wort.spanisch}`;
  const bekannt = new Map(benutzer.woerter.map((eintrag) => [schluessel(eintrag), eintrag]));
  const kandidaten = alleWoerter(niveau, thema).map((wort) => ({ ...wort, thema }));
  const unbekannt = mischen(kandidaten.filter((wort) => !bekannt.has(schluessel(wort))));
  const wiederholen = mischen(kandidaten.filter((wort) => bekannt.has(schluessel(wort))));
  const auswahl = [...unbekannt, ...wiederholen].slice(0, PRO_RUNDE);

  // Beim Benutzer speichern: neue Wörter mit Box 0, Zählern und Zeitpunkt
  const jetzt = new Date().toISOString();
  for (const wort of auswahl) {
    const eintrag = bekannt.get(schluessel(wort));
    if (eintrag) {
      eintrag.gezeigt++;
      eintrag.zuletzt = jetzt;
      wort.id = eintrag.id;
    } else {
      wort.id = randomUUID();
      benutzer.woerter.push({
        id: wort.id,
        spanisch: wort.spanisch,
        deutsch: wort.deutsch,
        thema,
        niveau,
        box: 0,
        gezeigt: 1,
        richtig: 0,
        falsch: 0,
        hinzugefuegt: jetzt,
        zuletzt: jetzt,
      });
    }
  }
  await sichern();
  res.json(auswahl);
});

// --- Vokabeltest mit Leitner-Boxen ---
// Neuer Test: Wörter auswählen, Test beim Benutzer speichern, Fragen OHNE Lösungen schicken
app.post("/api/test/start", angemeldet, async (req, res) => {
  const benutzer = req.benutzer;
  const { thema } = req.body ?? {};
  if (!THEMEN.includes(thema)) return res.status(400).json({ fehler: `Unbekanntes Thema. Erlaubt: ${THEMEN.join(", ")}` });

  const auswahl = waehleTestwoerter(benutzer.woerter, thema, FRAGEN_PRO_TEST);
  if (auswahl.length === 0) {
    return res.status(400).json({
      fehler: `Zum Thema „${thema}“ hast du noch keine Wörter gesammelt (oder alle sind schon gelernt). Drück erst ein paarmal auf ¡Vamos!`,
    });
  }

  const test = {
    id: randomUUID(),
    thema,
    gestartet: new Date().toISOString(),
    fragen: auswahl.map((wort) => ({ wortId: wort.id, typ: fragetyp(wort) })), // Typ merken: gilt für den ganzen Test
    antworten: [],
  };
  benutzer.tests = [...(benutzer.tests ?? []), test].slice(-TESTS_MERKEN);
  await sichern();

  const fragen = test.fragen.map(({ wortId, typ }) => baueFrage(typ, auswahl.find((wort) => wort.id === wortId)));
  res.status(201).json({ testId: test.id, thema, fragen });
});

// Antwort auf eine Frage: bewerten, Box anpassen, Ergebnis zurück
app.post("/api/test/:testId/antwort", angemeldet, async (req, res) => {
  const benutzer = req.benutzer;
  const test = (benutzer.tests ?? []).find((eintrag) => eintrag.id === req.params.testId); // nur eigene Tests
  if (!test) return res.status(404).json({ fehler: "Diesen Test gibt es nicht." });

  const { wortId, antwort } = req.body ?? {};
  const frage = test.fragen.find((eintrag) => eintrag.wortId === wortId);
  if (!frage) return res.status(400).json({ fehler: "Diese Frage gehört nicht zu diesem Test." });
  if (typeof antwort !== "string" || antwort.length > 200) {
    return res.status(400).json({ fehler: "Bitte eine Antwort mit höchstens 200 Zeichen schicken." });
  }
  if (test.antworten.some((eintrag) => eintrag.wortId === wortId)) {
    return res.status(409).json({ fehler: "Diese Frage hast du schon beantwortet." });
  }
  const wort = benutzer.woerter.find((eintrag) => eintrag.id === wortId);
  if (!wort) return res.status(404).json({ fehler: "Das Wort gibt es nicht mehr." });

  const { ergebnis, hinweis } = bewerte(erwarteteAntwort(frage.typ, wort), antwort);
  const alteBox = wort.box;
  aktualisiereBox(wort, ergebnis);
  test.antworten.push({ wortId, antwort, ergebnis, zeit: wort.geuebt });
  await sichern();

  res.json({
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
});

// Für die Seite „Übungen“: ALLE Wörter zu Thema+Niveau, z. B. /api/uebung?niveau=A1&thema=Schule
app.get("/api/uebung", (req, res) => {
  const { niveau, thema } = req.query;
  const fehler = pruefeAuswahl(niveau, thema);
  if (fehler) return res.status(400).json({ fehler });
  res.json(alleWoerter(niveau, thema));
});

// --- Zentrale Fehlerbehandlung: immer JSON { "fehler": "…" } ---
app.use((req, res) => {
  res.status(404).json({ fehler: "Pfad nicht gefunden" });
});

// Feste, harmlose Texte für Fehler, die durch die Anfrage entstehen (4xx)
const ANFRAGE_FEHLER = {
  "entity.parse.failed": "Ungültiges JSON",
  "entity.too.large": "Die Anfrage ist zu groß",
  "encoding.unsupported": "Diese Zeichenkodierung wird nicht unterstützt",
};

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err); // Antwort läuft schon: Express soll abbrechen
  const status = Number(err.status ?? err.statusCode) || 500;
  if (status >= 400 && status < 500) {
    return res.status(status).json({ fehler: ANFRAGE_FEHLER[err.type] ?? "Ungültige Anfrage" });
  }
  // Interner Fehler: Details nur ins Server-Log, der Browser erfährt nichts darüber
  console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}:`, err);
  res.status(500).json({ fehler: "Interner Serverfehler" });
});

const server = app.listen(PORT, () => {
  console.log(`¡Olé! Witziger Server läuft auf http://localhost:${PORT}`);
});

// Sauber beenden (z. B. bei „docker stop“ oder im Kubernetes-Pod): keine neuen
// Anfragen mehr annehmen, laufende Speichervorgänge abwarten, dann aussteigen.
// Ohne diesen Handler ignoriert Node als PID 1 im Container das SIGTERM.
function beenden(signal) {
  console.log(`${signal} empfangen – Server fährt herunter …`);
  server.close();
  server.closeIdleConnections();
  sichern()
    .then(() => process.exit(0))
    .catch((fehler) => {
      console.error("Speichern beim Beenden fehlgeschlagen:", fehler);
      process.exit(1);
    });
}
process.on("SIGTERM", beenden);
process.on("SIGINT", beenden);
