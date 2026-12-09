// Zweiter Server: gleiche API wie server.js, aber mit der verspielten
// Oberfläche aus src/frontend-witzig. Läuft auf Port 3001,
// damit beide Server gleichzeitig laufen können.
// Dazu: Anmeldung per Cookie und dauerhafter Speicher (daten/fortschritt.json).
import express from "express";
import cookieParser from "cookie-parser";
import path from "node:path";
import { woerter, NIVEAUS, THEMEN } from "./woerter.js";
import { woerterExtra } from "./woerter-extra.js";
import { hole, holeOderLegeAn, sichern } from "./speicher.js";

const app = express();
const PORT = process.env.PORT ?? 3001; // z. B. PORT=3002 für einen zweiten Testserver
const PRO_RUNDE = 3; // so viele Karten pro Klick auf „¡Vamos!“
const COOKIE = "benutzer";
const COOKIE_OPTIONEN = { httpOnly: true, sameSite: "strict", path: "/" };
const DREISSIG_TAGE = 30 * 24 * 60 * 60 * 1000;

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
  return [...woerter[thema][niveau], ...(woerterExtra[thema]?.[niveau] ?? [])];
}

// --- Neue Wörter: nur angemeldet, Niveau kommt aus dem Profil ---
app.post("/api/woerter", angemeldet, async (req, res) => {
  const benutzer = req.benutzer;
  const { thema } = req.body ?? {};
  const niveau = benutzer.niveau;
  const fehler = pruefeAuswahl(niveau, thema);
  if (fehler) return res.status(400).json({ fehler });

  // Zuerst Wörter, die der Benutzer noch nicht hat; reicht das nicht, bekannte dazu
  const bekannt = new Map(benutzer.woerter.map((eintrag) => [eintrag.id, eintrag]));
  const mitId = alleWoerter(niveau, thema).map((wort) => ({ ...wort, id: idAus(`${thema}-${wort.spanisch}`) }));
  const unbekannt = mischen(mitId.filter((wort) => !bekannt.has(wort.id)));
  const wiederholen = mischen(mitId.filter((wort) => bekannt.has(wort.id)));
  const auswahl = [...unbekannt, ...wiederholen].slice(0, PRO_RUNDE);

  // Beim Benutzer speichern: neue Wörter mit Box 0, Zählern und Zeitpunkt
  const jetzt = new Date().toISOString();
  for (const wort of auswahl) {
    const eintrag = bekannt.get(wort.id);
    if (eintrag) {
      eintrag.gezeigt++;
      eintrag.zuletzt = jetzt;
    } else {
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

app.listen(PORT, () => {
  console.log(`¡Olé! Witziger Server läuft auf http://localhost:${PORT}`);
});
