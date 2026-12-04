// Witzige Sprüche für Niveaus und Themen
const NIVEAU_SPRUECHE = {
  A1: "Hola-Anfänger",
  A2: "Tapas-Tourist",
  B1: "Siesta-Profi",
  B2: "Flamenco-Fan",
  C1: "Fast Einheimisch",
  C2: "Más español que la paella",
};

const THEMEN_EMOJIS = {
  Restaurant: "🥘",
  Schule: "🎒",
  Arbeit: "💼",
  Freizeit: "🏖️",
  "Auf dem Klo": "🧻",
  Einkaufen: "🛍️",
};

const LADE_SPRUECHE = [
  "Paella wird umgerührt …",
  "Der Stier sucht die Wörter …",
  "Rollt das R … rrrrr …",
  "Kurze Siesta, gleich geht's weiter …",
  "Fragt die Oma in Sevilla …",
];

const LOB = ["¡Olé!", "¡Increíble!", "¡Qué crack!", "¡Fenomenal!", "¡Toma ya!"];

const formular = document.getElementById("formular");
const knopf = document.getElementById("knopf");
const karten = document.getElementById("karten");
const meldung = document.getElementById("meldung");
const leer = document.getElementById("leer");

const zufall = (liste) => liste[Math.floor(Math.random() * liste.length)];

// --- Server-Status ---
async function pruefeServer() {
  const anzeige = document.getElementById("status");
  try {
    await fetch("/api/gesundheit");
    anzeige.textContent = "Server ist wach und motiviert";
    anzeige.classList.add("ok");
  } catch {
    anzeige.textContent = "Server macht Siesta (nicht erreichbar)";
    anzeige.classList.add("aus");
  }
}

// --- Niveaus und Themen als anklickbare Chips ---
async function ladeAuswahl() {
  try {
    const antwort = await fetch("/api/themen");
    const daten = await antwort.json();
    baueChips("niveaus", "niveau", daten.niveaus, (n) => [n, NIVEAU_SPRUECHE[n] ?? ""]);
    baueChips("themen", "thema", daten.themen, (t) => [`${THEMEN_EMOJIS[t] ?? "✨"} ${t}`, ""]);
  } catch {
    zeigeFehler("¡Ay, caramba! Die Themen sind beim Stierlauf verloren gegangen.");
  }
}

// Radio-Buttons, die wie Chips aussehen: so funktioniert auch die Tastatur.
function baueChips(containerId, name, werte, beschriftung) {
  const container = document.getElementById(containerId);
  werte.forEach((wert, i) => {
    const [titel, untertitel] = beschriftung(wert);
    const label = document.createElement("label");
    label.className = "chip";

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = name;
    radio.value = wert;
    radio.checked = i === 0;

    const text = document.createElement("span");
    text.className = "chip-titel";
    text.textContent = titel;
    label.append(radio, text);

    if (untertitel) {
      const klein = document.createElement("small");
      klein.textContent = untertitel;
      label.append(klein);
    }
    container.append(label);
  });
}

// --- POST /api/woerter ---
async function holeWoerter(event) {
  event.preventDefault();

  const daten = new FormData(formular);
  const anfrage = { niveau: daten.get("niveau"), thema: daten.get("thema") };

  knopf.disabled = true;
  meldung.className = "meldung laedt";
  meldung.textContent = zufall(LADE_SPRUECHE);
  karten.innerHTML = "";
  leer.hidden = true;
  document.getElementById("fortschritt").hidden = true;

  try {
    const antwort = await fetch("/api/woerter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(anfrage),
    });
    const ergebnis = await antwort.json();

    if (!antwort.ok) {
      zeigeFehler(`¡Ay, caramba! ${ergebnis.fehler ?? `Fehler ${antwort.status}`}`);
      leer.hidden = false;
      return;
    }

    ergebnis.forEach((wort, i) => karten.append(baueKarte(wort, i)));
    meldung.textContent = "";
    meldung.className = "meldung";
    aktualisiereFortschritt();
  } catch {
    zeigeFehler("Der Server macht wohl Siesta. Läuft er? (npm run start2)");
    leer.hidden = false;
  } finally {
    knopf.disabled = false;
  }
}

// --- Eine Lernkarte: vorne Spanisch, hinten Deutsch + Beispiel ---
function baueKarte(wort, index) {
  const li = document.createElement("li");
  li.className = "karte";
  li.style.setProperty("--neigung", `${[-1.5, 1, -0.5, 1.5][index % 4]}deg`);
  li.style.setProperty("--verzoegerung", `${index * 80}ms`);

  // Der ganze Kartenkörper ist ein Knopf zum Umdrehen
  const drehen = document.createElement("button");
  drehen.type = "button";
  drehen.className = "drehen";
  drehen.setAttribute("aria-label", `Karte „${wort.spanisch}“ umdrehen`);

  const vorne = element("span", "seite vorne");
  vorne.append(
    element("span", "wort", wort.spanisch),
    element("span", "hinweis", "Tippen zum Umdrehen ↻"),
  );

  const hinten = element("span", "seite hinten");
  hinten.append(
    element("span", "deutsch", wort.deutsch),
    element("span", "beispiel", wort.beispiel),
    element("span", "beispiel-de", wort.beispiel_deutsch),
  );

  drehen.append(vorne, hinten);
  drehen.addEventListener("click", () => li.classList.toggle("umgedreht"));

  // Leiste unter der Karte
  const leiste = element("div", "leiste");

  const sprechen = knopfMit("🔊", "Vorlesen", "sprechen");
  sprechen.addEventListener("click", () => vorlesen(wort.spanisch));

  const gewusst = knopfMit("✓ Gewusst", "Gewusst", "gewusst-knopf");
  gewusst.addEventListener("click", () => bewerte(li, "gewusst"));

  const nochmal = knopfMit("↻ Nochmal", "Nochmal üben", "nochmal-knopf");
  nochmal.addEventListener("click", () => bewerte(li, "nochmal"));

  leiste.append(sprechen, gewusst, nochmal);
  li.append(drehen, leiste);
  return li;
}

function bewerte(li, status) {
  li.classList.remove("gewusst", "nochmal", "umgedreht");
  li.classList.add(status);
  aktualisiereFortschritt();
}

function aktualisiereFortschritt() {
  const alle = karten.children.length;
  const gewusst = karten.querySelectorAll(".gewusst").length;
  const box = document.getElementById("fortschritt");
  box.hidden = alle === 0;

  document.getElementById("balken-fuellung").style.width = `${(gewusst / alle) * 100}%`;
  const text = document.getElementById("fortschritt-text");

  if (gewusst === alle) {
    text.textContent = `${zufall(LOB)} Alle ${alle} gewusst. Du bist offiziell ein bisschen spanisch.`;
    konfetti();
  } else if (gewusst === 0) {
    text.textContent = `0 von ${alle} gewusst. Noch. Dreh die Karten um!`;
  } else {
    text.textContent = `${gewusst} von ${alle} gewusst. ¡Sigue así! (Weiter so!)`;
  }
}

// --- Vorlesen mit der eingebauten Sprachausgabe des Browsers ---
function vorlesen(text) {
  if (!("speechSynthesis" in window)) {
    zeigeFehler("Dein Browser ist leider stumm wie ein Fisch. 🐟");
    return;
  }
  speechSynthesis.cancel();
  const satz = new SpeechSynthesisUtterance(text);
  satz.lang = "es-ES";
  satz.rate = 0.9;
  speechSynthesis.speak(satz);
}

// --- Konfetti, wenn alles gewusst ist ---
function konfetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const teile = ["🎉", "💃", "🌶️", "🍊", "⭐", "🥳"];
  for (let i = 0; i < 40; i++) {
    const stueck = element("span", "konfetti", zufall(teile));
    stueck.style.left = `${Math.random() * 100}vw`;
    stueck.style.animationDelay = `${Math.random() * 0.6}s`;
    stueck.style.animationDuration = `${1.8 + Math.random() * 1.4}s`;
    document.body.append(stueck);
    stueck.addEventListener("animationend", () => stueck.remove());
  }
}

// --- Kleine Helfer ---
// textContent statt innerHTML, damit Text vom Server nie als HTML ausgeführt wird.
function element(tag, klasse, text) {
  const el = document.createElement(tag);
  el.className = klasse;
  if (text !== undefined) el.textContent = text;
  return el;
}

function knopfMit(text, label, klasse) {
  const b = element("button", klasse, text);
  b.type = "button";
  b.setAttribute("aria-label", label);
  return b;
}

function zeigeFehler(text) {
  meldung.className = "meldung fehler";
  meldung.textContent = text;
}

formular.addEventListener("submit", holeWoerter);
pruefeServer();
ladeAuswahl();
