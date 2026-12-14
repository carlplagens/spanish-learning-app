import { vorlesen, gemerktesTempo, tempoSpeicher } from "./sprache.js";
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
  Begrüßungen: "👋",
  Verabschiedungen: "🚪",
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
const testBereich = document.getElementById("test");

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
    baueChips("niveau-wahl", "niveau", daten.niveaus, (n) => [n, NIVEAU_SPRUECHE[n] ?? ""]);
    waehleChip("niveau-wahl", profil?.niveau); // falls das Profil schneller da war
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

// --- Anmeldung ist freiwillig ---
// Ohne Namen lernt man als Gast. Der Gast bekommt einen zufälligen Namen, der
// auf diesem Gerät gespeichert bleibt – so bleibt auch sein Fortschritt erhalten.
// Wer will, meldet sich mit Namen an (z. B. wenn mehrere ein Gerät teilen).
const GAST_SCHLUESSEL = "vamos-gast";
let gastNameFluechtig; // falls localStorage gesperrt ist (privates Fenster)
function gastName() {
  try {
    let name = localStorage.getItem(GAST_SCHLUESSEL);
    if (!name) {
      name = `Gast ${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(GAST_SCHLUESSEL, name);
    }
    return name;
  } catch {
    return (gastNameFluechtig ??= `Gast ${Math.random().toString(36).slice(2, 8)}`);
  }
}

let profil = null; // das aktuelle Profil (Gast oder mit Namen)
const istGast = () => profil?.name === gastName();

function zeigeAnmeldung() {
  anmeldung.hidden = false;
  lernbereich.hidden = true;
  lernkarten.hidden = true;
  testBereich.hidden = true;
  karten.replaceChildren();
  waehleChip("niveaus", profil?.niveau);
  document.getElementById("name").focus();
}

function zeigeLernbereich(neuesProfil) {
  profil = neuesProfil;
  anmeldung.hidden = true;
  lernbereich.hidden = false;
  lernkarten.hidden = !testBereich.hidden; // während eines Tests bleiben die Karten weg
  document.getElementById("begruessung-name-teil").hidden = istGast();
  document.getElementById("begruessung-name").textContent = profil.name;
  document.getElementById("begruessung-niveau").textContent = profil.niveau;
  document.getElementById("begruessung-woerter").textContent = profil.anzahlWoerter;
  document.getElementById("mit-namen").hidden = !istGast();
  document.getElementById("abmelden").hidden = istGast();
  waehleChip("niveau-wahl", profil.niveau);
}

// Den Chip mit diesem Wert auswählen (die Chips kommen evtl. erst später vom Server)
function waehleChip(containerId, wert) {
  const radio = wert && document.querySelector(`#${containerId} input[value="${CSS.escape(wert)}"]`);
  if (radio) radio.checked = true;
}

// POST /api/login – mit Namen oder als Gast; auch zum Wechseln des Niveaus
async function login(name, niveau) {
  const antwort = await fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, niveau }),
  });
  const ergebnis = await antwort.json();
  if (!antwort.ok) throw new Error(ergebnis.fehler ?? `Fehler ${antwort.status}`);
  return ergebnis;
}

async function alsGastStarten() {
  try {
    zeigeLernbereich(await login(gastName(), profil?.niveau ?? "A1"));
  } catch (fehler) {
    zeigeFehler(fehler instanceof TypeError
      ? "Der Server macht wohl Siesta. Läuft er? (npm run start2)"
      : `¡Ay, caramba! ${fehler.message}`);
  }
}

// Beim Laden: Gibt es schon ein Profil? Sonst direkt als Gast los.
// (Das Cookie selbst kann JavaScript nicht lesen, es ist httpOnly.)
async function pruefeAnmeldung() {
  try {
    const antwort = await fetch("/api/ich");
    if (antwort.ok) zeigeLernbereich(await antwort.json());
    else await alsGastStarten(); // 401: noch kein Profil
  } catch {
    zeigeFehler("Der Server macht wohl Siesta. Läuft er? (npm run start2)");
  }
}

// Cookie abgelaufen oder ungültig: still als Gast weitermachen
async function nachAbgelaufenerSitzung() {
  await alsGastStarten();
  zeigeFehler("Die Sitzung war abgelaufen – bitte tipp nochmal.");
}

async function anmelden(event) {
  event.preventDefault();
  const daten = new FormData(anmeldung);
  const knopfAnmelden = document.getElementById("anmelde-knopf");
  knopfAnmelden.disabled = true;
  try {
    const neuesProfil = await login(document.getElementById("name").value, daten.get("niveau"));
    meldung.textContent = "";
    meldung.className = "meldung";
    leer.hidden = false;
    zeigeLernbereich(neuesProfil);
  } catch (fehler) {
    zeigeFehler(fehler instanceof TypeError
      ? "Der Server macht wohl Siesta. Läuft er? (npm run start2)"
      : `¡Ay, caramba! ${fehler.message}`);
  } finally {
    knopfAnmelden.disabled = false;
  }
}

async function abmelden() {
  await fetch("/api/logout", { method: "POST" }).catch(() => {});
  document.getElementById("fortschritt").hidden = true;
  karten.replaceChildren();
  leer.hidden = false;
  meldung.textContent = "";
  meldung.className = "meldung";
  await alsGastStarten(); // abmelden = weiter als Gast
}

// Niveau direkt im Lernbereich wechseln
async function wechsleNiveau(event) {
  if (event.target.name !== "niveau" || !profil) return;
  try {
    zeigeLernbereich(await login(profil.name, event.target.value));
  } catch (fehler) {
    zeigeFehler(`¡Ay, caramba! ${fehler.message}`);
    waehleChip("niveau-wahl", profil.niveau);
  }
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
  testBereich.hidden = true; // ¡Vamos! beendet die Testansicht
  lernkarten.hidden = false;
  document.getElementById("fortschritt").hidden = true;

  try {
    const antwort = await fetch("/api/woerter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(anfrage),
    });
    const ergebnis = await antwort.json();

    if (antwort.status === 401) return nachAbgelaufenerSitzung();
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
  sprechen.addEventListener("click", () => vorlesen(`${wort.spanisch}. ${wort.beispiel ?? ""}`, { knopf: sprechen, tempo: Number(tempo.value), beiFehler: zeigeFehler }));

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

// --- Vorlesen: die Sprachausgabe steckt in sprache.js ---
// --- Bonus: Schieberegler für das Sprechtempo (0,5 bis 1,2), wird im Browser gemerkt ---
const tempo = document.getElementById("tempo");
const tempoAnzeige = document.getElementById("tempo-wert");
tempo.value = gemerktesTempo();
function zeigeTempo() {
  tempoAnzeige.textContent = `${Number(tempo.value).toFixed(2).replace(".", ",")}×`;
}
tempo.addEventListener("input", () => {
  localStorage.setItem(tempoSpeicher, tempo.value);
  zeigeTempo();
});
zeigeTempo();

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

// --- Vokabeltest mit Leitner-Boxen ---
// Ablauf: POST /api/test/start → je Frage POST /api/test/:id/antwort → Ergebnis
const testTeile = Object.fromEntries(
  ["frage", "ende", "stand", "thema", "balken", "aufgabe", "wort", "vorlesen", "formular", "antwort", "pruefen",
    "rueckmeldung", "urteil", "hinweis", "box", "weiter", "ergebnis", "zusatz", "wiederholen", "zurueck", "start"]
    .map((teil) => [teil, document.getElementById(`test-${teil}`)]),
);
let laufenderTest = null; // { testId, thema, fragen, nr, richtig, fast }

const URTEILE = {
  richtig: { text: "✓ ¡Correcto!", klasse: "gut" },
  fast: { text: "≈ ¡Casi! Fast richtig", klasse: "mittel" },
  falsch: { text: "✗ Leider falsch", klasse: "schlecht" },
};

async function starteTest(thema) {
  testTeile.start.disabled = true;
  testTeile.wiederholen.disabled = true;
  meldung.textContent = "";
  meldung.className = "meldung";
  try {
    const antwort = await fetch("/api/test/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ thema }),
    });
    const ergebnis = await antwort.json();
    if (antwort.status === 401) return nachAbgelaufenerSitzung();
    if (!antwort.ok) return zeigeFehler(`¡Ay, caramba! ${ergebnis.fehler ?? `Fehler ${antwort.status}`}`);

    laufenderTest = { ...ergebnis, nr: 0, richtig: 0, fast: 0 };
    lernkarten.hidden = true;
    testBereich.hidden = false;
    testTeile.frage.hidden = false;
    testTeile.ende.hidden = true;
    testTeile.thema.textContent = `${THEMEN_EMOJIS[thema] ?? "✨"} ${thema}`;
    zeigeTestfrage();
    testBereich.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch {
    zeigeFehler("Der Server macht wohl Siesta. Läuft er? (npm run start2)");
  } finally {
    testTeile.start.disabled = false;
    testTeile.wiederholen.disabled = false;
  }
}

function zeigeTestfrage() {
  const { fragen, nr } = laufenderTest;
  const frage = fragen[nr];
  testTeile.stand.textContent = `Frage ${nr + 1} von ${fragen.length}`;
  testTeile.balken.style.width = `${(nr / fragen.length) * 100}%`;
  testTeile.aufgabe.textContent = frage.aufgabe;
  testTeile.wort.textContent = frage.wort;
  testTeile.wort.lang = frage.sprache;
  // Erkennen: Spanisch sehen UND hören. Schreiben: nur Deutsch, sonst wäre es zu leicht.
  testTeile.vorlesen.hidden = frage.typ !== "erkennen";
  testTeile.antwort.value = "";
  testTeile.antwort.className = "";
  testTeile.antwort.disabled = false;
  testTeile.antwort.placeholder = frage.typ === "erkennen" ? "auf Deutsch …" : "auf Spanisch …";
  testTeile.antwort.lang = frage.typ === "erkennen" ? "de" : "es";
  testTeile.pruefen.disabled = false;
  testTeile.pruefen.hidden = false;
  testTeile.rueckmeldung.hidden = true;
  testTeile.antwort.focus({ preventScroll: true });
  if (frage.typ === "erkennen") sprichTestwort();
}

function sprichTestwort() {
  vorlesen(testTeile.wort.textContent, { knopf: testTeile.vorlesen, tempo: Number(tempo.value), beiFehler: zeigeFehler });
}

async function pruefeTestantwort(event) {
  event.preventDefault();
  const frage = laufenderTest.fragen[laufenderTest.nr];
  testTeile.pruefen.disabled = true;
  testTeile.antwort.disabled = true;
  try {
    const antwort = await fetch(`/api/test/${encodeURIComponent(laufenderTest.testId)}/antwort`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wortId: frage.wortId, antwort: testTeile.antwort.value }),
    });
    const ergebnis = await antwort.json();
    if (antwort.status === 401) return nachAbgelaufenerSitzung();
    if (!antwort.ok) {
      // 409: schon beantwortet (z. B. doppelt geklickt) → einfach weitermachen
      zeigeFehler(`¡Ay, caramba! ${ergebnis.fehler ?? `Fehler ${antwort.status}`}`);
      if (antwort.status === 409) return zeigeWeiter(laufenderTest.nr + 1 === laufenderTest.fragen.length);
      testTeile.pruefen.disabled = false;
      testTeile.antwort.disabled = false;
      return;
    }
    zeigeTestrueckmeldung(ergebnis);
  } catch {
    zeigeFehler("Der Server macht wohl Siesta. Läuft er? (npm run start2)");
    testTeile.pruefen.disabled = false;
    testTeile.antwort.disabled = false;
  }
}

function zeigeTestrueckmeldung(ergebnis) {
  const urteil = URTEILE[ergebnis.ergebnis];
  laufenderTest.richtig = ergebnis.richtig;
  if (ergebnis.ergebnis === "fast") laufenderTest.fast++;
  testTeile.antwort.className = ergebnis.ergebnis;
  testTeile.rueckmeldung.className = `rueckmeldung ${urteil.klasse}`;
  testTeile.urteil.textContent = urteil.text;
  testTeile.hinweis.textContent = ergebnis.hinweis ?? `${ergebnis.spanisch} = ${laufenderTest.fragen[laufenderTest.nr].typ === "erkennen" ? ergebnis.loesung : testTeile.wort.textContent}`;
  const pfeil = ergebnis.box > ergebnis.alteBox ? "↑" : ergebnis.box < ergebnis.alteBox ? "↓" : "→";
  testTeile.box.textContent =
    ergebnis.box === 5 && ergebnis.alteBox < 5 ? "📦 Box 5: gelernt! 🎉" : `📦 Box ${ergebnis.alteBox} ${pfeil} ${ergebnis.box}`;
  testTeile.balken.style.width = `${(ergebnis.beantwortet / ergebnis.gesamt) * 100}%`;
  zeigeWeiter(ergebnis.fertig);
}

function zeigeWeiter(fertig) {
  testTeile.pruefen.hidden = true;
  testTeile.rueckmeldung.hidden = false;
  testTeile.weiter.firstChild.textContent = fertig ? "Zum Ergebnis " : "Weiter ";
  testTeile.weiter.focus({ preventScroll: true });
}

function naechsteTestfrage() {
  laufenderTest.nr++;
  meldung.textContent = "";
  meldung.className = "meldung";
  if (laufenderTest.nr < laufenderTest.fragen.length) return zeigeTestfrage();

  // Ende: „6 von 8 richtig (75 %)“
  const { richtig, fast, fragen } = laufenderTest;
  const prozent = Math.round((richtig / fragen.length) * 100);
  testTeile.frage.hidden = true;
  testTeile.ende.hidden = false;
  testTeile.ergebnis.textContent = `${richtig} von ${fragen.length} richtig (${prozent} %)`;
  testTeile.zusatz.textContent = [
    fast ? `Dazu ${fast}× fast richtig.` : "",
    prozent === 100 ? `${zufall(LOB)} Alles gewusst!` : "Falsche Wörter kommen im nächsten Test zuerst dran.",
  ].filter(Boolean).join(" ");
  if (prozent === 100) konfetti();
  testTeile.wiederholen.focus({ preventScroll: true });
  pruefeAnmeldung(); // Begrüßung aktualisieren
}

function beendeTest() {
  laufenderTest = null;
  testBereich.hidden = true;
  lernkarten.hidden = false;
}

testTeile.start.addEventListener("click", () => starteTest(new FormData(formular).get("thema")));
testTeile.wiederholen.addEventListener("click", () => starteTest(laufenderTest.thema)); // gleiches Thema nochmal
testTeile.zurueck.addEventListener("click", beendeTest);
testTeile.formular.addEventListener("submit", pruefeTestantwort);
testTeile.weiter.addEventListener("click", naechsteTestfrage);
testTeile.vorlesen.addEventListener("click", sprichTestwort);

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
document.getElementById("mit-namen").addEventListener("click", zeigeAnmeldung);
document.getElementById("als-gast").addEventListener("click", alsGastStarten);
document.getElementById("niveau-wahl").addEventListener("change", wechsleNiveau);
pruefeServer();
ladeAuswahl();
pruefeAnmeldung();
