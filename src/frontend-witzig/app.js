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
const anmeldung = document.getElementById("anmeldung");
const lernbereich = document.getElementById("lernbereich");
const lernkarten = document.getElementById("lernkarten");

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

// --- Anmeldung: Anmeldebereich ODER Begrüßung + Lernbereich zeigen ---
function zeigeAnmeldung() {
  anmeldung.hidden = false;
  lernbereich.hidden = true;
  lernkarten.hidden = true;
  karten.replaceChildren();
  document.getElementById("name").focus();
}

function zeigeLernbereich(profil) {
  anmeldung.hidden = true;
  lernbereich.hidden = false;
  lernkarten.hidden = false;
  document.getElementById("begruessung-name").textContent = profil.name;
  document.getElementById("begruessung-niveau").textContent = profil.niveau;
  document.getElementById("begruessung-woerter").textContent = profil.anzahlWoerter;
}

// Beim Laden: Bin ich noch angemeldet? (Das Cookie selbst kann JavaScript nicht lesen, es ist httpOnly.)
async function pruefeAnmeldung() {
  try {
    const antwort = await fetch("/api/ich");
    if (antwort.ok) zeigeLernbereich(await antwort.json());
    else zeigeAnmeldung(); // 401: nicht angemeldet
  } catch {
    zeigeFehler("Der Server macht wohl Siesta. Läuft er? (npm run start2)");
  }
}

async function anmelden(event) {
  event.preventDefault();
  const daten = new FormData(anmeldung);
  const knopfAnmelden = document.getElementById("anmelde-knopf");
  knopfAnmelden.disabled = true;
  try {
    const antwort = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: document.getElementById("name").value, niveau: daten.get("niveau") }),
    });
    const ergebnis = await antwort.json();
    if (!antwort.ok) return zeigeFehler(`¡Ay, caramba! ${ergebnis.fehler ?? `Fehler ${antwort.status}`}`);
    meldung.textContent = "";
    meldung.className = "meldung";
    leer.hidden = false;
    zeigeLernbereich(ergebnis);
  } catch {
    zeigeFehler("Der Server macht wohl Siesta. Läuft er? (npm run start2)");
  } finally {
    knopfAnmelden.disabled = false;
  }
}

async function abmelden() {
  await fetch("/api/logout", { method: "POST" }).catch(() => {});
  document.getElementById("fortschritt").hidden = true;
  meldung.textContent = "";
  meldung.className = "meldung";
  zeigeAnmeldung();
}

// --- POST /api/woerter (nur angemeldet; das Niveau kommt aus dem Profil) ---
async function holeWoerter(event) {
  event.preventDefault();

  const daten = new FormData(formular);
  const anfrage = { thema: daten.get("thema") };

  knopf.disabled = true;
  meldung.className = "meldung laedt";
  meldung.textContent = zufall(LADE_SPRUECHE);
  karten.replaceChildren(); // leeren ohne innerHTML
  leer.hidden = true;
  document.getElementById("fortschritt").hidden = true;

  try {
    const antwort = await fetch("/api/woerter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(anfrage),
    });
    const ergebnis = await antwort.json();

    if (antwort.status === 401) {
      // Cookie weg oder ungültig: wieder zur Anmeldung
      zeigeAnmeldung();
      zeigeFehler("Bitte melde dich (wieder) an.");
      return;
    }
    if (!antwort.ok) {
      zeigeFehler(`¡Ay, caramba! ${ergebnis.fehler ?? `Fehler ${antwort.status}`}`);
      leer.hidden = false;
      return;
    }

    ergebnis.forEach((wort, i) => karten.append(baueKarte(wort, i)));
    meldung.textContent = "";
    meldung.className = "meldung";
    aktualisiereFortschritt();
    pruefeAnmeldung(); // Begrüßung aktualisieren: neue Anzahl gesammelter Wörter
  } catch {
    zeigeFehler("Der Server macht wohl Siesta. Läuft er? (npm run start2)");
    leer.hidden = false;
  } finally {
    knopf.disabled = false;
  }
}

// --- Eine Lernkarte: vorne Spanisch, hinten Deutsch + Beispiel ---
function baueKarte(wort, index) {
  const li = element("li", "", "karte");
  li.style.setProperty("--neigung", `${[-1.5, 1, -0.5, 1.5][index % 4]}deg`);
  li.style.setProperty("--verzoegerung", `${index * 80}ms`);

  // Der ganze Kartenkörper ist ein Knopf zum Umdrehen
  const drehen = element("button", "", "drehen");
  drehen.type = "button";
  drehen.setAttribute("aria-label", `Karte „${wort.spanisch}“ umdrehen`);

  const vorne = element("span", "", "seite vorne");
  vorne.append(
    element("span", wort.spanisch, "wort"),
    element("span", "Tippen zum Umdrehen ↻", "hinweis"),
  );

  // Rückseite: spanisches Wort groß, darunter Übersetzung, Beispielsatz und dessen Übersetzung
  const hinten = element("span", "", "seite hinten");
  hinten.append(
    element("span", wort.spanisch, "wort"),
    element("span", wort.deutsch, "deutsch"),
    element("span", wort.beispiel, "beispiel"),
    element("span", wort.beispiel_deutsch, "beispiel-de"),
  );

  drehen.append(vorne, hinten);
  drehen.addEventListener("click", () => li.classList.toggle("umgedreht"));

  // Leiste unter der Karte
  const leiste = element("div", "", "leiste");

  // 🔊 liest erst das Wort, dann den Beispielsatz
  const sprechen = knopfMit("🔊", "Wort und Beispielsatz vorlesen", "sprechen");
  sprechen.addEventListener("click", () => vorlesen(`${wort.spanisch}. ${wort.beispiel ?? ""}`, sprechen));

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

// --- Vorlesen mit der Web Speech API (Sprachausgabe des Browsers) ---
// Spanische Stimme suchen: zuerst es-ES (Spanien), sonst irgendeine spanische
function spanischeStimme() {
  const stimmen = speechSynthesis.getVoices();
  return stimmen.find((s) => s.lang === "es-ES") ?? stimmen.find((s) => s.lang.startsWith("es")) ?? null;
}
// Chrome lädt die Stimmen erst nach und nach: einmal anstoßen
if ("speechSynthesis" in window) speechSynthesis.getVoices();

// --- Bonus: Schieberegler für das Sprechtempo (0,5 bis 1,2), wird im Browser gemerkt ---
const tempo = document.getElementById("tempo");
const tempoAnzeige = document.getElementById("tempo-wert");
tempo.value = localStorage.getItem("sprechtempo") ?? "0.85"; // Standard: etwas langsamer als normal
function zeigeTempo() {
  tempoAnzeige.textContent = `${Number(tempo.value).toFixed(2).replace(".", ",")}×`;
}
tempo.addEventListener("input", () => {
  localStorage.setItem("sprechtempo", tempo.value);
  zeigeTempo();
});
zeigeTempo();

let aktuellerSatz = null; // Verweis behalten, sonst räumt Chrome den Satz manchmal zu früh weg

// knopf (optional): der 🔊-Knopf, er leuchtet, solange gesprochen wird
function vorlesen(text, knopf, ohneStimme = false) {
  if (!("speechSynthesis" in window)) {
    zeigeFehler("Dein Browser ist leider stumm wie ein Fisch. 🐟");
    return;
  }
  speechSynthesis.cancel(); // was gerade läuft, abbrechen
  speechSynthesis.resume(); // Chrome bleibt sonst manchmal in „Pause“ hängen

  const satz = new SpeechSynthesisUtterance(text);
  satz.lang = "es-ES";
  satz.rate = Number(tempo.value); // vom Schieberegler, 1 = normal
  const stimme = ohneStimme ? null : spanischeStimme();
  if (stimme) satz.voice = stimme;
  aktuellerSatz = satz;

  let gestartet = false;
  satz.onstart = () => {
    gestartet = true;
    knopf?.classList.add("spricht");
  };
  satz.onend = () => knopf?.classList.remove("spricht");
  satz.onerror = (event) => {
    knopf?.classList.remove("spricht");
    if (event.error === "canceled" || event.error === "interrupted") return; // neuer Klick, kein Fehler
    // Online-Stimme (z. B. „Google español“) kaputt? Einmal mit der Standardstimme versuchen
    if (stimme && !stimme.localService) return vorlesen(text, knopf, true);
    zeigeFehler(`Die Sprachausgabe hat nicht geklappt (${event.error}). Bist du online? Die spanischen Stimmen von Chrome brauchen Internet.`);
  };
  // Startet nach 4 Sekunden nichts, Bescheid geben statt still zu bleiben
  setTimeout(() => {
    if (!gestartet && aktuellerSatz === satz) {
      zeigeFehler("Die Sprachausgabe startet nicht. Lade die Seite neu und versuch es noch einmal.");
    }
  }, 4000);

  speechSynthesis.speak(satz);
}

// --- Konfetti, wenn alles gewusst ist ---
function konfetti() {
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

// --- Kleine Helfer ---
// element(tag, text, klasse): baut ein Element, Text IMMER über textContent.
// So wird z. B. "<img src=x onerror=…>" nur angezeigt und nie als HTML ausgeführt (Schutz vor XSS).
function element(tag, text = "", klasse = "") {
  const el = document.createElement(tag);
  el.textContent = text ?? "";
  if (klasse) el.className = klasse;
  return el;
}

function knopfMit(text, label, klasse) {
  const b = element("button", text, klasse);
  b.type = "button";
  b.setAttribute("aria-label", label);
  return b;
}

function zeigeFehler(text) {
  meldung.className = "meldung fehler";
  meldung.textContent = text;
}

formular.addEventListener("submit", holeWoerter);
anmeldung.addEventListener("submit", anmelden);
document.getElementById("abmelden").addEventListener("click", abmelden);
pruefeServer();
ladeAuswahl();
pruefeAnmeldung();
