// KI-Anbindung: erzeugt Vokabeln mit Claude (Anthropic).
// Ohne KI_API_KEY läuft alles im Mock-Modus mit festen Beispielwörtern –
// so geht es auch ohne Internet und ohne Kosten.

import path from "node:path";
import { woerter } from "./woerter.js";

// .env aus dem Projektordner laden (falls vorhanden), damit KI_API_KEY da ist
try {
  process.loadEnvFile(path.join(import.meta.dirname, "..", "..", ".env"));
} catch {
  // keine .env-Datei → kein Problem, dann eben Mock-Modus
}

const MODELL = process.env.KI_MODELL ?? "claude-opus-5-5";

export const istMockModus = () => !process.env.KI_API_KEY;

// ---------------------------------------------------------------------------
// System-Prompt: legt Format und Regeln fest
// ---------------------------------------------------------------------------

export const SYSTEM_PROMPT = `Du bist ein Vokabel-Generator für Deutschsprachige, die Spanisch lernen.

Antworte AUSSCHLIESSLICH mit gültigem JSON in genau diesem Format – ohne Erklärungen, ohne Markdown, ohne Codeblock:
{"woerter":[{"spanisch":"…","deutsch":"…","beispiel":"…","beispiel_deutsch":"…"}]}

Regeln:
1. Nomen immer mit bestimmtem Artikel angeben, auf Spanisch UND auf Deutsch (z. B. "la mesa" → "der Tisch"). Verben im Infinitiv, Adjektive in der männlichen Grundform.
2. "beispiel" ist ein natürlicher spanischer Satz, der das Wort enthält. "beispiel_deutsch" ist seine sinngemäße deutsche Übersetzung.
3. Satzlänge und Schwierigkeit passen zum GER-Niveau:
   - A1: 3–6 Wörter, nur Präsens, Alltagswortschatz
   - A2: 5–8 Wörter, einfache Vergangenheit erlaubt
   - B1: 7–12 Wörter, einfache Nebensätze
   - B2: 10–15 Wörter, auch Subjuntivo
   - C1/C2: bis 20 Wörter, idiomatische Wendungen und gehobener Stil
4. Die Wörter passen zum angegebenen Thema und zum Niveau.
5. Liefere genau die verlangte Anzahl. Keine Wörter aus der Liste "bekannt", keine Wiederholungen.
6. Korrekte spanische Rechtschreibung mit Akzenten und ¿ ¡.
7. Die Beispielsätze sind abwechslungsreich: verschiedene Satzarten (Aussage, Frage, Verneinung, Ausruf), verschiedene Personen (yo, tú, él/ella, nosotros …) und verschiedene Situationen. Keine zwei Sätze beginnen gleich.
8. Nutze die "Variante" aus der Anfrage, um bei jeder Anfrage neue Sätze zu bilden – nie dieselben Standardsätze.`;

// ---------------------------------------------------------------------------
// Allgemeiner KI-Aufruf
// ---------------------------------------------------------------------------

let client; // wird beim ersten Aufruf erzeugt

/**
 * Ruft die KI auf und gibt die Antwort als JS-Objekt (geparstes JSON) zurück.
 */
export async function frageKi(systemPrompt, nutzerPrompt) {
  if (!client) {
    // erst hier laden: im Mock-Modus wird das Paket gar nicht gebraucht
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    client = new Anthropic({ apiKey: process.env.KI_API_KEY });
  }

  const antwort = await client.messages.create({
    model: MODELL,
    max_tokens: 16000,
    output_config: { effort: "low" }, // einfache Aufgabe → schnell und günstig
    system: systemPrompt,
    messages: [{ role: "user", content: nutzerPrompt }],
  });

  if (antwort.stop_reason === "refusal") {
    throw new Error("Die KI hat die Anfrage abgelehnt.");
  }

  const text = antwort.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");

  // Sicherheitsnetz: falls doch ```json … ``` drumherum steht, entfernen
  const ohneCodeblock = text.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "");

  try {
    return JSON.parse(ohneCodeblock);
  } catch {
    throw new Error(`KI-Antwort ist kein gültiges JSON: ${text.slice(0, 200)}`);
  }
}

// ---------------------------------------------------------------------------
// Vokabeln erzeugen
// ---------------------------------------------------------------------------

/**
 * Liefert eine Liste von Wörtern {spanisch, deutsch, beispiel, beispiel_deutsch}.
 * @param {string} niveau   z. B. "A1"
 * @param {string} thema    z. B. "Restaurant"
 * @param {number} anzahl   wie viele Wörter
 * @param {string[]} bekannt  spanische Wörter, die schon bekannt sind
 */
export async function erzeugeVokabeln(niveau, thema, anzahl = 5, bekannt = []) {
  if (istMockModus()) {
    return mockVokabeln(niveau, thema, anzahl, bekannt);
  }

  const nutzerPrompt = `Niveau: ${niveau}
Thema: ${thema}
Anzahl: ${anzahl}
Bekannt (nicht verwenden): ${bekannt.length ? bekannt.join(", ") : "–"}
Variante: ${Math.floor(Math.random() * 1_000_000)}`; // Zufallszahl → jedes Mal andere Sätze

  const daten = await frageKi(SYSTEM_PROMPT, nutzerPrompt);

  if (!Array.isArray(daten?.woerter)) {
    throw new Error("KI-Antwort hat kein Feld 'woerter'.");
  }
  return daten.woerter;
}

// ---------------------------------------------------------------------------
// Mock-Modus: feste Beispielwörter
// ---------------------------------------------------------------------------

const ERSATZ_WOERTER = [
  { spanisch: "el agua", deutsch: "das Wasser", beispiel: "Bebo agua.", beispiel_deutsch: "Ich trinke Wasser." },
  { spanisch: "la casa", deutsch: "das Haus", beispiel: "La casa es grande.", beispiel_deutsch: "Das Haus ist groß." },
  { spanisch: "hablar", deutsch: "sprechen", beispiel: "Hablo español.", beispiel_deutsch: "Ich spreche Spanisch." },
  { spanisch: "el amigo", deutsch: "der Freund", beispiel: "Mi amigo es simpático.", beispiel_deutsch: "Mein Freund ist nett." },
  { spanisch: "comer", deutsch: "essen", beispiel: "Como pan.", beispiel_deutsch: "Ich esse Brot." },
];

function mockVokabeln(niveau, thema, anzahl, bekannt) {
  // Wenn es für Thema/Niveau schon feste Wörter gibt, die nehmen
  const liste = woerter[thema]?.[niveau] ?? ERSATZ_WOERTER;
  const unbekannt = liste.filter((w) => !bekannt.includes(w.spanisch));
  return mischen(unbekannt).slice(0, anzahl); // zufällige Auswahl und Reihenfolge
}

// Mischt eine Liste zufällig (Fisher-Yates), ohne das Original zu verändern
function mischen(liste) {
  const kopie = [...liste];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie;
}
