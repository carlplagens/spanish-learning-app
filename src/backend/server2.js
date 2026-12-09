// Zweiter Server: gleiche API wie server.js, aber mit der verspielten
// Oberfläche aus src/frontend-witzig. Läuft auf Port 3001,
// damit beide Server gleichzeitig laufen können.
import express from "express";
import path from "node:path";
import { woerter, NIVEAUS, THEMEN } from "./woerter.js";
import { woerterExtra } from "./woerter-extra.js";

const app = express();
const PORT = process.env.PORT ?? 3001; // z. B. PORT=3002 für einen zweiten Testserver
const PRO_RUNDE = 3; // so viele Karten pro Klick auf „¡Vamos!“

// Merkt sich pro Thema+Niveau, welche Wörter zuletzt gezeigt wurden
const letzteRunde = new Map();

// Mischt eine Liste zufällig (Fisher-Yates), ohne das Original zu verändern
function mischen(liste) {
  const kopie = [...liste];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie;
}

app.use(express.json());

const frontendOrdner = path.join(import.meta.dirname, "..", "frontend-witzig");
app.use(express.static(frontendOrdner));

app.get("/api/gesundheit", (req, res) => {
  res.json({ status: "ok", zeit: new Date().toISOString() });
});

app.get("/api/themen", (req, res) => {
  res.json({ niveaus: NIVEAUS, themen: THEMEN });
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

app.post("/api/woerter", (req, res) => {
  const { niveau, thema } = req.body ?? {};
  const fehler = pruefeAuswahl(niveau, thema);
  if (fehler) return res.status(400).json({ fehler });

  const alle = alleWoerter(niveau, thema);

  // Möglichst keine Wörter von der letzten Runde wiederholen
  const schluessel = `${thema}|${niveau}`;
  const zuletzt = letzteRunde.get(schluessel) ?? [];
  const neu = mischen(alle.filter((w) => !zuletzt.includes(w.spanisch)));
  const alt = mischen(alle.filter((w) => zuletzt.includes(w.spanisch)));
  const auswahl = [...neu, ...alt].slice(0, PRO_RUNDE);

  letzteRunde.set(schluessel, auswahl.map((w) => w.spanisch));
  res.json(auswahl);
});

// Für die Seite „Übungen“: ALLE Wörter zu Thema+Niveau, z. B. /api/uebung?niveau=A1&thema=Schule
app.get("/api/uebung", (req, res) => {
  const { niveau, thema } = req.query;
  const fehler = pruefeAuswahl(niveau, thema);
  if (fehler) return res.status(400).json({ fehler });
  res.json(alleWoerter(niveau, thema));
});

app.use((req, res) => {
  res.status(404).json({ fehler: "Pfad nicht gefunden" });
});

app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ fehler: "Ungültiges JSON" });
  }
  console.error(err);
  res.status(500).json({ fehler: "Interner Serverfehler" });
});

app.listen(PORT, () => {
  console.log(`¡Olé! Witziger Server läuft auf http://localhost:${PORT}`);
});
