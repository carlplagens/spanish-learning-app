// Gemeinsame Bausteine für alle Seiten: Texte, kleine Helfer und Meldungen.
// Benutzt von app.js, uebungen.js und statistik.js.
import { dauerhaftSpeichern } from "./lernen/lernkonto.js";

// Den Browser bitten, den Lernfortschritt nicht von selbst zu löschen
dauerhaftSpeichern();

export const NIVEAU_SPRUECHE = {
  A1: "Hola-Anfänger",
  A2: "Tapas-Tourist",
  B1: "Siesta-Profi",
  B2: "Flamenco-Fan",
  C1: "Fast Einheimisch",
  C2: "Más español que la paella",
};

export const THEMEN_EMOJIS = {
  Restaurant: "🥘",
  Schule: "🎒",
  Arbeit: "💼",
  Freizeit: "🏖️",
  "Auf dem Klo": "🧻",
  Einkaufen: "🛍️",
  Begrüßungen: "👋",
  Verabschiedungen: "🚪",
  Reisen: "✈️",
  Familie: "👨‍👩‍👧",
  Wetter: "🌦️",
  Gesundheit: "🩺",
  Wohnen: "🏠",
  Gefühle: "😊",
  Tiere: "🐾",
  Kleidung: "👕",
  Sport: "⚽",
  Natur: "🌳",
  Verkehr: "🚦",
  Körper: "🫀",
  Kochen: "🍳",
  Stadt: "🏙️",
  Zeit: "⏰",
  Technik: "💻",
  Farben: "🎨",
  Kultur: "🎭",
  Berufe: "👷",
  Feste: "🎉",
};
export const themaMitEmoji = (thema) => `${THEMEN_EMOJIS[thema] ?? "✨"} ${thema}`;

export const LOB = ["¡Olé!", "¡Increíble!", "¡Qué crack!", "¡Fenomenal!", "¡Toma ya!", "¡Muy bien!", "¡Perfecto!"];
export const TROST = ["¡Casi!", "¡Ay, no!", "¡Uy!", "Knapp daneben."];

export const zufall = (liste) => liste[Math.floor(Math.random() * liste.length)];

export { mischen } from "./lernen/konto.js"; // Fisher-Yates, ohne das Original zu verändern

// element(tag, text, klasse): baut ein Element, Text IMMER über textContent.
// So wird z. B. "<img src=x onerror=…>" nur angezeigt und nie als HTML ausgeführt (Schutz vor XSS).
export function element(tag, text = "", klasse = "") {
  const el = document.createElement(tag);
  el.textContent = text ?? "";
  if (klasse) el.className = klasse;
  return el;
}

export function knopfMit(text, label, klasse) {
  const knopf = element("button", text, klasse);
  knopf.type = "button";
  if (label) knopf.setAttribute("aria-label", label);
  return knopf;
}

// Radio-Buttons, die wie Chips aussehen: so funktioniert auch die Tastatur.
// eintraege: [[wert, titel, untertitel], …]
export function baueChips(container, name, eintraege, gewaehlt) {
  container.replaceChildren();
  eintraege.forEach(([wert, titel, untertitel], i) => {
    const label = element("label", "", "chip");
    const radio = element("input");
    radio.type = "radio";
    radio.name = name;
    radio.value = wert;
    radio.checked = gewaehlt === undefined ? i === 0 : String(wert) === String(gewaehlt);
    label.append(radio, element("span", titel, "chip-titel"));
    if (untertitel) label.append(element("small", untertitel));
    container.append(label);
  });
  const erster = container.querySelector("input");
  if (erster && !container.querySelector("input:checked")) erster.checked = true;
}

// Den Chip mit diesem Wert auswählen (falls es ihn gibt)
export function waehleChip(container, wert) {
  const radio = wert != null && container.querySelector(`input[value="${CSS.escape(String(wert))}"]`);
  if (radio) radio.checked = true;
}

// --- Im Browser merken (klappt auch, wenn localStorage gesperrt ist) ---
export function gemerkt(schluessel, standard = null) {
  try {
    return localStorage.getItem(schluessel) ?? standard;
  } catch {
    return standard;
  }
}
export function merke(schluessel, wert) {
  try {
    localStorage.setItem(schluessel, wert);
  } catch {
    // privates Fenster: dann eben nicht
  }
}

// Fehler in einen Satz für Menschen verwandeln
export const fehlerText = (fehler) => `¡Ay, caramba! ${fehler.message}`;

// --- Meldungen: optional mit „Erneut versuchen“ ---
// art: "" | "laedt" | "fehler"
export function zeigeMeldung(ziel, text, { art = "", nochmal } = {}) {
  ziel.className = `meldung ${art}`.trim();
  ziel.replaceChildren(text);
  if (nochmal) {
    const knopf = knopfMit("↻ Erneut versuchen", "", "los klein zweit meldung-knopf");
    knopf.addEventListener("click", () => {
      zeigeMeldung(ziel, "");
      nochmal();
    });
    ziel.append(" ", knopf);
  }
}

// --- Konfetti ---
export function konfetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const teile = ["🎉", "💃", "🌶️", "🍊", "⭐", "🥳"];
  for (let i = 0; i < 40; i++) {
    const stueck = element("span", zufall(teile), "konfetti");
    stueck.style.left = `${Math.random() * 100}vw`;
    stueck.style.animationDelay = `${Math.random() * 0.6}s`;
    stueck.style.animationDuration = `${1.8 + Math.random() * 1.4}s`;
    document.body.append(stueck);
    stueck.addEventListener("animationend", () => stueck.remove());
  }
}
