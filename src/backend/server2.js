// Zweiter Server: gleiche API wie server.js, aber mit der verspielten
// Oberfläche aus src/frontend-witzig. Läuft auf Port 3001,
// damit beide Server gleichzeitig laufen können.
// Dazu: Anmeldung per Cookie und dauerhafter Speicher (daten/fortschritt.json).
//
// Die eigentliche Lernlogik (Karten, Tests, Statistik …) steckt in konto.js –
// dieselbe Datei benutzt auch die GitHub-Pages-Version im Browser.
import express from "express";
import cookieParser from "cookie-parser";
import fs from "node:fs";
import path from "node:path";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { hole, holeOderLegeAn, sichern, ORDNER } from "./speicher.js";
import * as konto from "./konto.js";

const { NIVEAUS, THEMEN } = konto;
const app = express();
const PORT = process.env.PORT ?? 3001; // z. B. PORT=3002 für einen zweiten Testserver
const COOKIE = "benutzer";
const COOKIE_OPTIONEN = { httpOnly: true, sameSite: "strict", path: "/", signed: true };
const DREISSIG_TAGE = 30 * 24 * 60 * 60 * 1000;

// Gäste heißen „Gast abc123…“ (Name kommt aus dem Browser) und brauchen keine PIN.
// Wer sich mit Namen anmeldet, schützt sein Profil mit einer PIN (4–8 Ziffern).
const GAST_MUSTER = /^Gast [a-z0-9]{6,24}$/;
const PIN_MUSTER = /^\d{4,8}$/;
const MAX_FEHLVERSUCHE = 5;
const SPERRE_MS = 10 * 60 * 1000;

// --- Geheimnis zum Signieren der Cookies ---
// Ohne Signatur könnte jeder sein Cookie einfach auf „carl“ setzen.
// Aus SITZUNGS_GEHEIMNIS oder einmalig erzeugt und im Datenordner gespeichert,
// damit Anmeldungen einen Neustart überstehen.
function sitzungsGeheimnis() {
  if (process.env.SITZUNGS_GEHEIMNIS) return process.env.SITZUNGS_GEHEIMNIS;
  const datei = path.join(ORDNER, "sitzungs-geheimnis.txt");
  try {
    return fs.readFileSync(datei, "utf8").trim();
  } catch {
    const neu = randomBytes(32).toString("hex");
    fs.mkdirSync(ORDNER, { recursive: true });
    fs.writeFileSync(datei, neu, { mode: 0o600 });
    return neu;
  }
}

// --- PIN: nie im Klartext speichern ---
function pinHash(pin) {
  const salz = randomBytes(16).toString("hex");
  return `${salz}:${scryptSync(pin, salz, 32).toString("hex")}`;
}
function pinPasst(pin, gespeichert) {
  const [salz, hash] = String(gespeichert).split(":");
  if (!salz || !hash) return false;
  const soll = Buffer.from(hash, "hex");
  const ist = scryptSync(pin, salz, soll.length);
  return soll.length === ist.length && timingSafeEqual(soll, ist);
}

// Fehlversuche pro Profil: nach 5 falschen PINs 10 Minuten Pause (gegen Durchprobieren)
const fehlversuche = new Map(); // id → { anzahl, gesperrtBis }
function gesperrt(id) {
  const eintrag = fehlversuche.get(id);
  return eintrag?.gesperrtBis > Date.now();
}
function merkeFehlversuch(id) {
  const eintrag = fehlversuche.get(id) ?? { anzahl: 0, gesperrtBis: 0 };
  eintrag.anzahl++;
  if (eintrag.anzahl >= MAX_FEHLVERSUCHE) {
    eintrag.anzahl = 0;
    eintrag.gesperrtBis = Date.now() + SPERRE_MS;
  }
  fehlversuche.set(id, eintrag);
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

// Ergebnis aus konto.js senden; nur bei Erfolg speichern
async function sende(res, { status, inhalt }) {
  if (status < 400) await sichern();
  res.status(status).json(inhalt);
}

// JSON-Körper: normal höchstens 100 KB, nur der Import darf größer sein
const jsonKlein = express.json();
const jsonGross = express.json({ limit: "5mb" });
app.use((req, res, next) => (req.path === "/api/import" ? jsonGross : jsonKlein)(req, res, next));
app.use(cookieParser(sitzungsGeheimnis()));

const frontendOrdner = path.join(import.meta.dirname, "..", "frontend-witzig");
app.use(express.static(frontendOrdner));
// Die Antwort-Prüfung (Akzente, Artikel …) teilt sich die Seite „Übungen“ mit dem Server.
// Auf GitHub Pages liegt die Datei am selben Pfad.
app.get("/backend/lernlogik.js", (req, res) => res.sendFile(path.join(import.meta.dirname, "lernlogik.js")));

// --- Middleware: nur weiter, wenn das signierte Cookie zu einem gespeicherten Benutzer gehört ---
function angemeldet(req, res, next) {
  const id = req.signedCookies?.[COOKIE];
  const benutzer = typeof id === "string" && ID_MUSTER.test(id) ? hole(id) : undefined;
  if (!benutzer) return res.status(401).json({ fehler: "Bitte zuerst anmelden." });
  req.benutzer = benutzer;
  next();
}

app.get("/api/gesundheit", (req, res) => {
  res.json({ status: "ok", zeit: new Date().toISOString() });
});

// pinNoetig: auf GitHub Pages (nur dieser Browser) gibt es keine PIN
app.get("/api/themen", (req, res) => {
  res.json({ niveaus: NIVEAUS, themen: THEMEN, pinNoetig: true });
});

// --- Anmelden, Abmelden, Wer bin ich? ---
app.post("/api/login", async (req, res) => {
  const { name, niveau, pin, gast = false } = req.body ?? {};
  if (typeof name !== "string" || !name.trim() || name.trim().length > 40) {
    return res.status(400).json({ fehler: "Bitte einen Namen mit 1 bis 40 Zeichen angeben." });
  }
  if (!NIVEAUS.includes(niveau)) {
    return res.status(400).json({ fehler: `Unbekanntes Niveau. Erlaubt: ${NIVEAUS.join(", ")}` });
  }
  const id = idAus(name);
  if (!id) return res.status(400).json({ fehler: "Der Name braucht mindestens einen Buchstaben oder eine Ziffer." });

  if (gast === true) {
    if (!GAST_MUSTER.test(name.trim())) return res.status(400).json({ fehler: "Ungültiger Gastname." });
  } else {
    if (id === "gast" || id.startsWith("gast-")) { // „Gastón“ ist erlaubt
      return res.status(400).json({ fehler: "Namen, die mit „Gast“ anfangen, sind für Gäste reserviert." });
    }
    if (typeof pin !== "string" || !PIN_MUSTER.test(pin)) {
      return res.status(400).json({ fehler: "Bitte eine PIN mit 4 bis 8 Ziffern angeben." });
    }
    if (gesperrt(id)) {
      return res.status(429).json({ fehler: "Zu viele falsche PINs. Bitte in 10 Minuten nochmal versuchen." });
    }
    const vorhanden = hole(id);
    if (vorhanden?.pin && !pinPasst(pin, vorhanden.pin)) {
      merkeFehlversuch(id);
      return res.status(401).json({ fehler: "Name oder PIN stimmt nicht." });
    }
    fehlversuche.delete(id);
  }

  const benutzer = holeOderLegeAn(id, name.trim());
  // Neues Profil oder altes Profil aus der Zeit vor den PINs: PIN jetzt festlegen
  const pinNeu = gast !== true && !benutzer.pin;
  if (pinNeu) benutzer.pin = pinHash(pin);
  benutzer.niveau = niveau; // bei jeder Anmeldung kann man das Niveau neu wählen
  await sichern();

  res.cookie(COOKIE, id, { ...COOKIE_OPTIONEN, maxAge: DREISSIG_TAGE });
  res.json({ ...konto.profil(benutzer), pinNeu });
});

app.post("/api/logout", (req, res) => {
  res.clearCookie(COOKIE, COOKIE_OPTIONEN);
  res.json({ abgemeldet: true });
});

app.get("/api/ich", angemeldet, (req, res) => {
  res.json(konto.profil(req.benutzer));
});

// Einstellungen ändern: { niveau?, tagesziel? }
app.patch("/api/ich", angemeldet, async (req, res) => {
  await sende(res, konto.einstellungen(req.benutzer, req.body));
});

// --- Lernkarten ---
// Neue Wörter: { thema, anzahl?, ausser? } – das Niveau kommt aus dem Profil
app.post("/api/woerter", angemeldet, async (req, res) => {
  await sende(res, konto.neueWoerter(req.benutzer, req.body));
});

// „Gewusst“ / „Nochmal“: { bewertung }
app.post("/api/wort/:wortId/bewertung", angemeldet, async (req, res) => {
  await sende(res, konto.karteBewerten(req.benutzer, req.params.wortId, req.body));
});

// --- Vokabeltest mit Leitner-Boxen ---
// { thema } oder { faellig: true }
app.post("/api/test/start", angemeldet, async (req, res) => {
  await sende(res, konto.testStarten(req.benutzer, req.body));
});

app.post("/api/test/:testId/antwort", angemeldet, async (req, res) => {
  await sende(res, konto.testAntwort(req.benutzer, req.params.testId, req.body));
});

// „Ich hatte recht“: { wortId }
app.post("/api/test/:testId/korrektur", angemeldet, async (req, res) => {
  await sende(res, konto.testKorrektur(req.benutzer, req.params.testId, req.body));
});

// --- Seite „Übungen“ ---
// ALLE Wörter zu Thema+Niveau, z. B. /api/uebung?niveau=A1&thema=Schule (ohne Anmeldung)
app.get("/api/uebung", (req, res) => {
  const { niveau, thema } = req.query;
  const fehler = konto.pruefeAuswahl(niveau, thema);
  if (fehler) return res.status(400).json({ fehler });
  res.json(konto.alleWoerter(niveau, thema));
});

// Ergebnis einer Übungsfrage in die Leitner-Boxen übernehmen
app.post("/api/uebung/ergebnis", angemeldet, async (req, res) => {
  await sende(res, konto.uebungErgebnis(req.benutzer, req.body));
});

// --- Statistik, Export, Import ---
app.get("/api/statistik", angemeldet, (req, res) => {
  const { status, inhalt } = konto.statistik(req.benutzer);
  res.status(status).json(inhalt);
});

app.get("/api/export", angemeldet, (req, res) => {
  const { status, inhalt } = konto.exportiere(req.benutzer);
  res.attachment(`vamos-fortschritt-${req.benutzer.id}.json`);
  res.status(status).json(inhalt);
});

app.post("/api/import", angemeldet, async (req, res) => {
  await sende(res, konto.importiere(req.benutzer, req.body));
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
  console.log(`¡Olé! Witziger Server läuft auf http://localhost:${server.address().port}`);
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
