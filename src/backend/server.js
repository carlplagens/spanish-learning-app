import express from "express";
import path from "node:path";

const app = express();
const PORT = 3000;

// Eingehende Anfragen mit JSON-Body automatisch in req.body umwandeln
app.use(express.json());

// Alle Dateien aus src/frontend ausliefern (z. B. index.html, CSS, JS)
const frontendOrdner = path.join(import.meta.dirname, "..", "frontend");
app.use(express.static(frontendOrdner));

// Gesundheitscheck: Läuft der Server?
app.get("/api/gesundheit", (req, res) => {
  res.json({ status: "ok", zeit: new Date().toISOString() });
});

// Wörter für ein Niveau und Thema liefern (vorerst fest eingetragen)
app.post("/api/woerter", (req, res) => {
  const { niveau, thema } = req.body ?? {};

  if (!niveau || !thema) {
    return res
      .status(400)
      .json({ fehler: "Bitte 'niveau' und 'thema' angeben." });
  }

  const woerter = [
    {
      spanisch: "la cuenta",
      deutsch: "die teure Rechnung",
      beispiel: "La cuenta, por favor.",
      beispiel_deutsch: "Die teure Rechnung, bitte.",
    },
    {
      spanisch: "el camarero",
      deutsch: "der Kellner",
      beispiel: "El camarero trae el menú.",
      beispiel_deutsch: "Der Kellner bringt die Speisekarte.",
    },
    {
      spanisch: "la mesa",
      deutsch: "der Tisch",
      beispiel: "Una mesa para dos, por favor.",
      beispiel_deutsch: "Einen Tisch für zwei, bitte.",
    },
  ];

  res.json(woerter);
});

// Unbekannter Pfad: keine der Routen oben hat gepasst
app.use((req, res) => {
  res.status(404).json({ fehler: "Pfad nicht gefunden" });
});

// Fehlerbehandlung: Express erkennt sie an den 4 Parametern (err, req, res, next)
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ fehler: "Ungültiges JSON" });
  }
  console.error(err);
  res.status(500).json({ fehler: "Interner Serverfehler" });
});

app.listen(PORT, () => {
  console.log(`Server läuft auf http://localhost:${PORT}`);
});
