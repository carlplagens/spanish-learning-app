// Zweiter Server: gleiche API wie server.js, aber mit der verspielten
// Oberfläche aus src/frontend-witzig. Läuft auf Port 3001,
// damit beide Server gleichzeitig laufen können.
import express from "express";
import path from "node:path";
import { woerter, NIVEAUS, THEMEN } from "./woerter.js";

const app = express();
const PORT = 3001;

app.use(express.json());

const frontendOrdner = path.join(import.meta.dirname, "..", "frontend-witzig");
app.use(express.static(frontendOrdner));

app.get("/api/gesundheit", (req, res) => {
  res.json({ status: "ok", zeit: new Date().toISOString() });
});

app.get("/api/themen", (req, res) => {
  res.json({ niveaus: NIVEAUS, themen: THEMEN });
});

app.post("/api/woerter", (req, res) => {
  const { niveau, thema } = req.body ?? {};

  if (!niveau || !thema) {
    return res.status(400).json({ fehler: "Bitte 'niveau' und 'thema' angeben." });
  }
  if (!NIVEAUS.includes(niveau)) {
    return res.status(400).json({ fehler: `Unbekanntes Niveau. Erlaubt: ${NIVEAUS.join(", ")}` });
  }
  if (!THEMEN.includes(thema)) {
    return res.status(400).json({ fehler: `Unbekanntes Thema. Erlaubt: ${THEMEN.join(", ")}` });
  }

  res.json(woerter[thema][niveau]);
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
