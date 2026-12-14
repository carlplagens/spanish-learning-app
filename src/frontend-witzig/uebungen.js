// Seite „Übungen“: eine Runde mit allen Wörtern zu Thema und Niveau.
// Drei Übungsarten: Auswahl (4 Antworten), Schreiben (Deutsch → Spanisch), Lückensatz.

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
  Begrüßungen: "👋",
  Verabschiedungen: "🚪",
};
const ARTEN = [
  ["mix", "🎲 Mischung", "von allem etwas"],
  ["auswahl", "☑️ Auswahl", "4 Antworten"],
  ["schreiben", "✍️ Schreiben", "Deutsch → Spanisch"],
  ["luecke", "🕳️ Lückensatz", "Wort im Satz ergänzen"],
];
const LOB = ["¡Olé!", "¡Muy bien!", "¡Perfecto!", "¡Qué crack!", "¡Eso es!"];
const TROST = ["¡Casi!", "¡Ay, no!", "¡Uy!", "Knapp daneben."];

const formular = document.getElementById("formular");
const knopf = document.getElementById("knopf");
const meldung = document.getElementById("meldung");
const aufgabe = document.getElementById("aufgabe");

const zufall = (liste) => liste[Math.floor(Math.random() * liste.length)];

// Mischt eine Liste (Fisher-Yates), ohne das Original zu verändern
function mischen(liste) {
  const kopie = [...liste];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie;
}

// element(tag, text, klasse): Text immer über textContent (Schutz vor XSS)
function element(tag, text = "", klasse = "") {
  const el = document.createElement(tag);
  el.textContent = text ?? "";
  if (klasse) el.className = klasse;
  return el;
}

// Für den Vergleich: klein, ohne Akzente, ohne Satzzeichen, ohne doppelte Leerzeichen
function vereinfache(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[¿?¡!.,;:]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
const ohneArtikel = (text) => text.replace(/^(el|la|los|las|un|una) /i, "");
const regexSicher = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// --- Auswahl: Niveau, Thema, Übungsart als Chips (Radio-Buttons) ---
function baueChips(containerId, name, eintraege) {
  const container = document.getElementById(containerId);
  eintraege.forEach(([wert, titel, untertitel], i) => {
    const label = element("label", "", "chip");
    const radio = element("input");
    radio.type = "radio";
    radio.name = name;
    radio.value = wert;
    radio.checked = i === 0;
    label.append(radio, element("span", titel, "chip-titel"));
    if (untertitel) label.append(element("small", untertitel));
    container.append(label);
  });
}

async function ladeAuswahl() {
  baueChips("arten", "art", ARTEN);
  try {
    const daten = await (await fetch("/api/themen")).json();
    baueChips("niveaus", "niveau", daten.niveaus.map((n) => [n, n, NIVEAU_SPRUECHE[n] ?? ""]));
    baueChips("themen", "thema", daten.themen.map((t) => [t, `${THEMEN_EMOJIS[t] ?? "✨"} ${t}`, ""]));
  } catch {
    zeigeMeldung("¡Ay, caramba! Die Themen sind nicht angekommen. Läuft der Server? (npm run start2)", true);
  }
}

function zeigeMeldung(text, fehler = false) {
  meldung.className = fehler ? "meldung fehler" : "meldung";
  meldung.textContent = text;
}

// --- Eine Runde ---
let runde = null; // { einstellungen, fragen, index, richtig, falsche }

async function starteRunde(event) {
  event?.preventDefault();
  const daten = new FormData(formular);
  const einstellungen = { niveau: daten.get("niveau"), thema: daten.get("thema"), art: daten.get("art") };

  knopf.disabled = true;
  meldung.className = "meldung laedt";
  meldung.textContent = "Die Fragen werden gemischt …";
  try {
    const antwort = await fetch(`/api/uebung?${new URLSearchParams(einstellungen)}`);
    const ergebnis = await antwort.json();
    if (!antwort.ok) throw new Error(ergebnis.fehler ?? `Fehler ${antwort.status}`);
    zeigeMeldung("");
    beginne(einstellungen, ergebnis, ergebnis);
  } catch (fehler) {
    zeigeMeldung(`¡Ay, caramba! ${fehler.message}`, true);
  } finally {
    knopf.disabled = false;
  }
}

// woerter: die abgefragt werden; alle: für falsche Antwortmöglichkeiten
function beginne(einstellungen, woerter, alle) {
  const fragen = mischen(woerter).map((wort) => baueFrage(wort, einstellungen.art, alle));
  runde = { einstellungen, alle, fragen, index: 0, richtig: 0, falsche: [] };
  zeigeFrage();
  aufgabe.scrollIntoView({ block: "start", behavior: "smooth" });
}

// Wort aus dem Beispielsatz heraussuchen (ohne Artikel): „La cuenta, por favor.“ → „cuenta“
function findeLuecke(wort) {
  const kern = ohneArtikel(wort.spanisch);
  const treffer = wort.beispiel?.match(new RegExp(`(?<![\\p{L}])${regexSicher(kern)}(?![\\p{L}])`, "iu"));
  return treffer ? { loesung: treffer[0], start: treffer.index } : null;
}

function baueFrage(wort, art, alle) {
  if (art === "mix") art = zufall(["auswahl", "schreiben", "luecke"]);
  if (art === "luecke") {
    const luecke = findeLuecke(wort);
    if (luecke) return { art, wort, ...luecke };
    art = "schreiben"; // Wort steht nicht wörtlich im Satz (z. B. „rico“ → „rica“)
  }
  if (art === "auswahl") {
    const andere = mischen(alle.filter((w) => w.deutsch !== wort.deutsch)).slice(0, 3);
    return { art, wort, optionen: mischen([wort.deutsch, ...andere.map((w) => w.deutsch)]) };
  }
  return { art, wort };
}

function aktualisiereFortschritt() {
  const { fragen, index, richtig } = runde;
  document.getElementById("fortschritt").hidden = false;
  document.getElementById("balken-fuellung").style.width = `${(index / fragen.length) * 100}%`;
  document.getElementById("fortschritt-text").textContent =
    index < fragen.length ? `Frage ${index + 1} von ${fragen.length} · ${richtig} richtig` : `Fertig: ${richtig} von ${fragen.length} richtig`;
}

function zeigeFrage() {
  const frage = runde.fragen[runde.index];
  aktualisiereFortschritt();
  aufgabe.hidden = false;
  aufgabe.replaceChildren();

  const { art, wort } = frage;
  if (art === "auswahl") {
    aufgabe.append(element("p", "Was heißt das auf Deutsch?", "frage-hinweis"), element("p", wort.spanisch, "frage-wort"));
    const optionen = element("div", "", "optionen");
    for (const option of frage.optionen) {
      const b = element("button", option, "option");
      b.type = "button";
      b.addEventListener("click", () => pruefe(option, b));
      optionen.append(b);
    }
    aufgabe.append(optionen);
    optionen.querySelector("button").focus();
    return;
  }

  // Schreiben und Lückensatz: Eingabefeld, Enter prüft
  const form = element("form", "", "eingabe");
  const feld = element("input");
  feld.type = "text";
  feld.autocomplete = "off";
  feld.spellcheck = false;
  feld.setAttribute("autocapitalize", "off");
  feld.setAttribute("aria-label", "Deine Antwort auf Spanisch");
  const pruefKnopf = element("button", "Prüfen", "los klein");
  pruefKnopf.type = "submit";
  form.append(feld, pruefKnopf);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (feld.value.trim()) pruefe(feld.value, feld);
  });

  if (art === "schreiben") {
    aufgabe.append(element("p", "Wie heißt das auf Spanisch?", "frage-hinweis"), element("p", wort.deutsch, "frage-wort"));
    feld.placeholder = "z. B. la casa";
  } else {
    // Lückensatz: Satz mit Lücke, deutscher Satz als Hilfe
    const satz = element("p", "", "frage-satz");
    satz.append(
      wort.beispiel.slice(0, frage.start),
      element("span", "_____", "luecke"),
      wort.beispiel.slice(frage.start + frage.loesung.length),
    );
    aufgabe.append(element("p", "Welches Wort fehlt?", "frage-hinweis"), satz, element("p", wort.beispiel_deutsch, "frage-uebersetzung"));
    feld.placeholder = "fehlendes Wort";
  }
  aufgabe.append(form, element("p", "Akzente (á, ñ …) sind keine Pflicht, aber gut fürs Karma.", "frage-tipp"));
  feld.focus();
}

// Antwort prüfen; ziel ist der geklickte Knopf bzw. das Eingabefeld
function pruefe(antwort, ziel) {
  const frage = runde.fragen[runde.index];
  const { art, wort } = frage;
  const loesung = art === "auswahl" ? wort.deutsch : art === "luecke" ? frage.loesung : wort.spanisch;

  let richtig;
  let akzentHinweis = false;
  if (art === "auswahl") {
    richtig = antwort === loesung;
  } else {
    const varianten = [loesung, ohneArtikel(loesung)]; // Artikel darf fehlen
    const genau = varianten.some((v) => antwort.trim().toLowerCase() === v.toLowerCase());
    richtig = genau || varianten.some((v) => vereinfache(antwort) === vereinfache(v));
    akzentHinweis = richtig && !genau;
  }

  if (richtig) runde.richtig++;
  else runde.falsche.push(wort);

  // Eingaben sperren und markieren
  for (const el of aufgabe.querySelectorAll("button, input")) el.disabled = true;
  if (art === "auswahl") {
    for (const b of aufgabe.querySelectorAll(".option")) {
      if (b.textContent === loesung) b.classList.add("richtig");
    }
    if (!richtig) ziel.classList.add("falsch");
  } else {
    ziel.classList.add(richtig ? "richtig" : "falsch");
  }

  // Rückmeldung
  const rueck = element("div", "", `rueckmeldung ${richtig ? "gut" : "schlecht"}`);
  rueck.append(element("strong", richtig ? zufall(LOB) : zufall(TROST)));
  if (akzentHinweis) rueck.append(element("p", `Richtig! Achte noch auf die Schreibweise: ${loesung}`));
  else if (!richtig) rueck.append(element("p", `Richtig wäre: ${loesung}`));
  rueck.append(element("p", `${wort.spanisch} = ${wort.deutsch} · ${wort.beispiel}`, "rueck-beispiel"));

  const weiter = element("button", runde.index + 1 < runde.fragen.length ? "Weiter →" : "Ergebnis zeigen →", "los klein");
  weiter.type = "button";
  weiter.addEventListener("click", naechsteFrage);
  rueck.append(weiter);
  aufgabe.append(rueck);
  weiter.focus();
}

function naechsteFrage() {
  runde.index++;
  if (runde.index < runde.fragen.length) zeigeFrage();
  else zeigeErgebnis();
}

function zeigeErgebnis() {
  const { fragen, richtig, falsche, einstellungen, alle } = runde;
  aktualisiereFortschritt();
  aufgabe.replaceChildren();

  const anteil = richtig / fragen.length;
  const spruch =
    anteil === 1 ? "¡Perfecto! Alles richtig. Du bist offiziell ein bisschen spanisch. 🎉"
    : anteil >= 0.7 ? "¡Muy bien! Fast alles gewusst. 💃"
    : anteil >= 0.4 ? "¡Sigue así! (Weiter so!) Noch eine Runde, dann sitzt es. 🌶️"
    : "No pasa nada. Jeder fängt mal an. Probier die Karten-Seite zum Lernen. 🌵";

  aufgabe.append(element("p", `${richtig} von ${fragen.length} richtig`, "frage-wort"), element("p", spruch, "frage-hinweis"));

  if (falsche.length) {
    aufgabe.append(element("h2", "Diese Wörter üben wir noch:", "ergebnis-titel"));
    const liste = element("ul", "", "falsche-liste");
    for (const wort of falsche) {
      const li = element("li");
      li.append(element("strong", wort.spanisch), ` = ${wort.deutsch}`);
      liste.append(li);
    }
    aufgabe.append(liste);
  }

  const knoepfe = element("div", "", "ergebnis-knoepfe");
  const nochmal = element("button", "↻ Neue Runde", "los klein");
  nochmal.type = "button";
  nochmal.addEventListener("click", () => beginne(einstellungen, alle, alle));
  knoepfe.append(nochmal);
  if (falsche.length) {
    const nurFalsche = element("button", `Nur die ${falsche.length} falschen üben`, "los klein zweit");
    nurFalsche.type = "button";
    nurFalsche.addEventListener("click", () => beginne(einstellungen, falsche, alle));
    knoepfe.append(nurFalsche);
  }
  aufgabe.append(knoepfe);
  nochmal.focus();
}

formular.addEventListener("submit", starteRunde);
ladeAuswahl();
