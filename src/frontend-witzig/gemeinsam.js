// Gemeinsame Bausteine für alle Seiten: Texte, kleine Helfer, API-Aufrufe,
// Gast-Profil und Meldungen. Benutzt von app.js, uebungen.js und statistik.js.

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
};
export const themaMitEmoji = (thema) => `${THEMEN_EMOJIS[thema] ?? "✨"} ${thema}`;

export const LOB = ["¡Olé!", "¡Increíble!", "¡Qué crack!", "¡Fenomenal!", "¡Toma ya!", "¡Muy bien!", "¡Perfecto!"];
export const TROST = ["¡Casi!", "¡Ay, no!", "¡Uy!", "Knapp daneben."];

export const zufall = (liste) => liste[Math.floor(Math.random() * liste.length)];

// Mischt eine Liste (Fisher-Yates), ohne das Original zu verändern
export function mischen(liste) {
  const kopie = [...liste];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie;
}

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

// --- API ---
// Gibt { status, ok, daten } zurück. Netzwerkfehler werfen einen TypeError.
export async function api(methode, pfad, koerper) {
  const antwort = await fetch(pfad, {
    method: methode,
    headers: koerper === undefined ? {} : { "Content-Type": "application/json" },
    body: koerper === undefined ? undefined : JSON.stringify(koerper),
  });
  let daten = {};
  try {
    daten = await antwort.json();
  } catch {
    // keine JSON-Antwort
  }
  return { status: antwort.status, ok: antwort.ok, daten };
}

export const VERBINDUNGSFEHLER = "Keine Verbindung zum Server. Bitte gleich nochmal versuchen.";

// Fehler (aus api() oder einem throw) in einen Satz für Menschen verwandeln
export function fehlerText(fehler) {
  return fehler instanceof TypeError ? VERBINDUNGSFEHLER : `¡Ay, caramba! ${fehler.message}`;
}

export const fehlerAus = ({ status, daten }) => new Error(daten?.fehler ?? `Fehler ${status}`);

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

// --- Gast-Profil ---
// Ohne Namen lernt man als Gast. Der Gast bekommt einen zufälligen Namen, der
// auf diesem Gerät gespeichert bleibt – so bleibt auch sein Fortschritt erhalten.
const GAST_SCHLUESSEL = "vamos-gast";
let gastNameFluechtig; // falls localStorage gesperrt ist (privates Fenster)
const neuerGastName = () => `Gast ${crypto.getRandomValues(new Uint32Array(3)).reduce((text, zahl) => text + zahl.toString(36), "").slice(0, 16)}`;
export function gastName() {
  try {
    let name = localStorage.getItem(GAST_SCHLUESSEL);
    if (!name) {
      name = neuerGastName();
      localStorage.setItem(GAST_SCHLUESSEL, name);
    }
    return name;
  } catch {
    return (gastNameFluechtig ??= neuerGastName());
  }
}

export async function alsGast(niveau = "A1") {
  const antwort = await api("POST", "/api/login", { name: gastName(), niveau, gast: true });
  if (!antwort.ok) throw fehlerAus(antwort);
  return antwort.daten;
}

// Angemeldetes Profil holen – oder still als Gast weitermachen
export async function holeProfil(niveau = "A1") {
  const antwort = await api("GET", "/api/ich");
  if (antwort.ok) return antwort.daten;
  if (antwort.status !== 401) throw fehlerAus(antwort);
  return alsGast(niveau);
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
