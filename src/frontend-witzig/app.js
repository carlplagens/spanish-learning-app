// Startseite „Karten üben“: Lernkarten, Tagesziel, fällige Wörter und Vokabeltest.
import { vorlesen, gemerktesTempo, tempoSpeicher } from "./sprache.js";
import { bewerte as bewerteAntwort, erwarteteAntwort } from "./backend/lernlogik.js";
import {
  NIVEAU_SPRUECHE, LOB, themaMitEmoji, zufall, element, knopfMit, baueChips, waehleChip,
  gemerkt, merke, api, fehlerAus, fehlerText, zeigeMeldung, gastName, alsGast, holeProfil, konfetti,
} from "./gemeinsam.js";

const LADE_SPRUECHE = [
  "Paella wird umgerührt …",
  "Der Stier sucht die Wörter …",
  "Rollt das R … rrrrr …",
  "Kurze Siesta, gleich geht's weiter …",
  "Fragt die Oma in Sevilla …",
];
const ANZAHLEN = [3, 5, 10];

const $ = (id) => document.getElementById(id);
const formular = $("formular");
const knopf = $("knopf");
const karten = $("karten");
const meldung = $("meldung");
const leer = $("leer");
const anmeldung = $("anmeldung");
const lernbereich = $("lernbereich");
const lernkarten = $("lernkarten");
const testBereich = $("test");

const zeigeFehler = (text, nochmal) => zeigeMeldung(meldung, text, { art: "fehler", nochmal });
const leereMeldung = () => zeigeMeldung(meldung, "");

// Ab dem zweiten Besuch ist der Kopf klein (siehe Skript im <head>)
merke("vamos-besucht", "1");

// --- Server-Status ---
async function pruefeServer() {
  const anzeige = $("status");
  try {
    await fetch("/api/gesundheit");
    anzeige.textContent = "Server ist wach und motiviert";
    anzeige.className = "status ok";
  } catch {
    anzeige.textContent = "Server macht Siesta (nicht erreichbar)";
    anzeige.className = "status aus";
  }
}

// --- Niveaus, Themen und Anzahl als Chips ---
async function ladeAuswahl() {
  try {
    const { ok, status, daten } = await api("GET", "/api/themen");
    if (!ok) throw fehlerAus({ status, daten });
    const niveaus = daten.niveaus.map((n) => [n, n, NIVEAU_SPRUECHE[n] ?? ""]);
    baueChips($("niveaus"), "niveau", niveaus, profil?.niveau);
    baueChips($("niveau-wahl"), "niveau", niveaus, profil?.niveau);
    baueChips($("themen"), "thema", daten.themen.map((t) => [t, themaMitEmoji(t), ""]), gemerkt("vamos-thema") ?? undefined);
    // Auf GitHub Pages bleibt alles in diesem Browser: dort gibt es keine PIN
    if (daten.pinNoetig === false) {
      $("pin-feld").hidden = true;
      $("pin").disabled = true;
    }
  } catch (fehler) {
    zeigeFehler(fehler instanceof TypeError ? "Die Themen sind nicht angekommen. Keine Verbindung zum Server." : fehlerText(fehler), ladeAuswahl);
  }
}
baueChips($("anzahl-wahl"), "anzahl", ANZAHLEN.map((n) => [n, `${n} Karten`, ""]), gemerkt("vamos-anzahl", "3"));
$("anzahl-wahl").addEventListener("change", (event) => merke("vamos-anzahl", event.target.value));
$("themen").addEventListener("change", (event) => merke("vamos-thema", event.target.value));
const gewaehlteAnzahl = () => Number($("anzahl-wahl").querySelector("input:checked")?.value) || 3;

// --- Profil (Gast oder mit Namen) ---
let profil = null;
const istGast = () => profil?.name === gastName();

function zeigeAnmeldung() {
  anmeldung.hidden = false;
  lernbereich.hidden = true;
  lernkarten.hidden = true;
  testBereich.hidden = true;
  karten.replaceChildren();
  waehleChip($("niveaus"), profil?.niveau);
  $("name").focus();
}

function zeigeLernbereich(neuesProfil) {
  profil = neuesProfil;
  anmeldung.hidden = true;
  lernbereich.hidden = false;
  lernkarten.hidden = !testBereich.hidden; // während eines Tests bleiben die Karten weg
  $("begruessung-name-teil").hidden = istGast();
  $("begruessung-name").textContent = profil.name;
  $("mit-namen").hidden = !istGast();
  $("abmelden").hidden = istGast();
  waehleChip($("niveau-wahl"), profil.niveau);
  aktualisiereProfilAnzeige(profil);
}

// Begrüßung, Tagesziel und fällige Wörter
function aktualisiereProfilAnzeige(neu) {
  profil = { ...profil, ...neu };
  $("begruessung-niveau").textContent = profil.niveau;
  $("begruessung-woerter").textContent = profil.anzahlWoerter;
  $("begruessung-serie").textContent = profil.serie > 0 ? ` · 🔥 ${profil.serie} ${profil.serie === 1 ? "Tag" : "Tage"} am Stück` : "";

  const { heute = 0, tagesziel = 10, faellig = 0 } = profil;
  $("ziel-text").textContent = heute >= tagesziel
    ? `${heute} von ${tagesziel} – geschafft! ${zufall(LOB)}`
    : `${heute} von ${tagesziel} Übungen heute`;
  $("ziel-balken").style.width = `${Math.min(heute / tagesziel, 1) * 100}%`;
  if (document.activeElement !== $("tagesziel")) $("tagesziel").value = tagesziel;

  $("faellig-text").textContent = faellig > 0
    ? `📅 Heute fällig: ${faellig} ${faellig === 1 ? "Wort" : "Wörter"}`
    : "✅ Nichts fällig. Alles wiederholt!";
  $("faellig-start").hidden = faellig === 0;
}

// POST /api/login – mit Namen und PIN
async function login(name, niveau, pin) {
  const antwort = await api("POST", "/api/login", { name, niveau, pin });
  if (!antwort.ok) throw fehlerAus(antwort);
  return antwort.daten;
}

async function alsGastStarten() {
  try {
    zeigeLernbereich(await alsGast(profil?.niveau ?? "A1"));
  } catch (fehler) {
    zeigeFehler(fehlerText(fehler), alsGastStarten);
  }
}

// Beim Laden: Gibt es schon ein Profil? Sonst direkt als Gast los.
// (Das Cookie selbst kann JavaScript nicht lesen, es ist httpOnly.)
async function pruefeAnmeldung() {
  try {
    zeigeLernbereich(await holeProfil());
  } catch (fehler) {
    zeigeFehler(fehlerText(fehler), pruefeAnmeldung);
  }
}

// Nur die Zahlen oben auffrischen (ohne die Ansicht umzubauen)
async function frischeProfilAuf() {
  try {
    const antwort = await api("GET", "/api/ich");
    if (antwort.ok) aktualisiereProfilAnzeige(antwort.daten);
  } catch {
    // nicht schlimm: beim nächsten Mal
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
  const knopfAnmelden = $("anmelde-knopf");
  knopfAnmelden.disabled = true;
  try {
    const neuesProfil = await login($("name").value, daten.get("niveau"), $("pin").value);
    $("pin").value = "";
    leer.hidden = false;
    zeigeLernbereich(neuesProfil);
    zeigeMeldung(meldung, neuesProfil.pinNeu ? "🔐 PIN gespeichert. Merk sie dir gut – ohne sie kommst du nicht mehr an deinen Fortschritt." : "");
  } catch (fehler) {
    zeigeFehler(fehlerText(fehler));
  } finally {
    knopfAnmelden.disabled = false;
  }
}

async function abmelden() {
  await fetch("/api/logout", { method: "POST" }).catch(() => {});
  $("fortschritt").hidden = true;
  $("mehr-bereich").hidden = true;
  karten.replaceChildren();
  leer.hidden = false;
  leereMeldung();
  await alsGastStarten(); // abmelden = weiter als Gast
}

// --- Einstellungen: Niveau und Tagesziel ---
async function speichereEinstellung(aenderung, zuruecksetzen) {
  try {
    const antwort = await api("PATCH", "/api/ich", aenderung);
    if (antwort.status === 401) return nachAbgelaufenerSitzung();
    if (!antwort.ok) throw fehlerAus(antwort);
    aktualisiereProfilAnzeige(antwort.daten);
  } catch (fehler) {
    zeigeFehler(fehlerText(fehler));
    zuruecksetzen?.();
  }
}

$("niveau-zeigen").addEventListener("click", () => {
  const feld = $("niveau-feld");
  feld.hidden = !feld.hidden;
  $("niveau-zeigen").setAttribute("aria-expanded", String(!feld.hidden));
  if (!feld.hidden) feld.querySelector("input:checked")?.focus();
});

$("niveau-wahl").addEventListener("change", (event) => {
  if (event.target.name !== "niveau" || !profil) return;
  speichereEinstellung({ niveau: event.target.value }, () => waehleChip($("niveau-wahl"), profil.niveau));
});

$("tagesziel").addEventListener("change", (event) => {
  const ziel = Number(event.target.value);
  if (!Number.isInteger(ziel) || ziel < 1 || ziel > 200) {
    event.target.value = profil?.tagesziel ?? 10;
    return zeigeFehler("Das Tagesziel muss zwischen 1 und 200 liegen.");
  }
  speichereEinstellung({ tagesziel: ziel });
});

// --- Lernkarten holen: POST /api/woerter ---
// mehr = true: Karten dazulegen statt die alten wegzuräumen
async function holeWoerter(event, { mehr = false } = {}) {
  event?.preventDefault();
  const thema = new FormData(formular).get("thema");
  const ausser = mehr ? [...karten.children].map((li) => li.dataset.id) : [];

  knopf.disabled = true;
  $("mehr").disabled = true;
  zeigeMeldung(meldung, zufall(LADE_SPRUECHE), { art: "laedt" });
  if (!mehr) {
    karten.replaceChildren();
    $("fortschritt").hidden = true;
    $("mehr-bereich").hidden = true;
    allesGewusstVorher = false;
  }
  leer.hidden = true;
  testBereich.hidden = true; // ¡Vamos! beendet die Testansicht
  lernkarten.hidden = false;

  try {
    const antwort = await api("POST", "/api/woerter", { thema, anzahl: gewaehlteAnzahl(), ausser });
    if (antwort.status === 401) return nachAbgelaufenerSitzung();
    if (!antwort.ok) throw fehlerAus(antwort);

    const start = karten.children.length;
    antwort.daten.forEach((wort, i) => karten.append(baueKarte(wort, start + i)));
    if (mehr && antwort.daten.length === 0) zeigeMeldung(meldung, "Mehr Wörter gibt es zu diesem Thema und Niveau nicht. ¡Qué crack!");
    else leereMeldung();
    $("mehr-bereich").hidden = karten.children.length === 0;
    aktualisiereFortschritt();
    frischeProfilAuf(); // neue Anzahl gesammelter Wörter
    if (mehr) karten.children[start]?.querySelector(".drehen")?.focus();
  } catch (fehler) {
    zeigeFehler(fehlerText(fehler), () => holeWoerter(null, { mehr }));
    leer.hidden = karten.children.length > 0;
  } finally {
    knopf.disabled = false;
    $("mehr").disabled = false;
  }
}

// --- Eine Lernkarte: vorne Spanisch, hinten Deutsch + Beispiel ---
const Spracherkennung = window.SpeechRecognition ?? window.webkitSpeechRecognition;

function baueKarte(wort, index) {
  const li = element("li", "", "karte");
  li.dataset.id = wort.id;
  li.style.setProperty("--neigung", `${[-1.5, 1, -0.5, 1.5][index % 4]}deg`);
  li.style.setProperty("--verzoegerung", `${(index % 10) * 80}ms`);

  // Der ganze Kartenkörper ist ein Knopf zum Umdrehen
  const drehen = element("button", "", "drehen");
  drehen.type = "button";
  drehen.setAttribute("aria-label", `Karte „${wort.spanisch}“ umdrehen`);

  const vorne = element("span", "", "seite vorne");
  vorne.append(element("span", wort.spanisch, "wort"), element("span", "Tippen zum Umdrehen ↻", "hinweis"));

  // Rückseite: spanisches Wort groß, darunter Übersetzung, Beispielsatz und dessen Übersetzung
  const hinten = element("span", "", "seite hinten");
  hinten.append(
    element("span", wort.spanisch, "wort"),
    element("span", wort.deutsch, "deutsch"),
    element("span", wort.beispiel, "beispiel"),
    element("span", wort.beispiel_deutsch, "beispiel-de"),
  );

  drehen.append(vorne, hinten);
  drehen.addEventListener("click", () => {
    if (li.dataset.gewischt) return void delete li.dataset.gewischt; // Wischen ist kein Tippen
    li.classList.toggle("umgedreht");
  });
  erlaubeWischen(li, drehen);

  // Leiste unter der Karte
  const leiste = element("div", "", "leiste");
  const sprechen = knopfMit("🔊", "Wort und Beispielsatz vorlesen", "sprechen");
  sprechen.addEventListener("click", () => vorlesen(`${wort.spanisch}. ${wort.beispiel ?? ""}`, { knopf: sprechen, tempo: Number(tempo.value), beiFehler: zeigeFehler }));
  leiste.append(sprechen);

  const rueckmeldung = element("p", "", "aussprache");
  rueckmeldung.setAttribute("aria-live", "polite");
  if (Spracherkennung) {
    const mikro = knopfMit("🎤", "Aussprache prüfen: Wort ins Mikrofon sprechen", "sprechen mikro");
    mikro.addEventListener("click", () => pruefeAussprache(wort, mikro, rueckmeldung));
    leiste.append(mikro);
  }

  const gewusst = knopfMit("✓ Gewusst", "Gewusst", "gewusst-knopf");
  gewusst.addEventListener("click", () => bewerte(li, "gewusst"));
  const nochmal = knopfMit("↻ Nochmal", "Nochmal üben", "nochmal-knopf");
  nochmal.addEventListener("click", () => bewerte(li, "nochmal"));
  leiste.append(gewusst, nochmal);

  li.append(drehen, leiste, rueckmeldung);
  return li;
}

// Wischen auf dem Handy: nach rechts = gewusst, nach links = nochmal
function erlaubeWischen(li, flaeche) {
  let start = null;
  flaeche.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse") start = { x: event.clientX, y: event.clientY };
  });
  flaeche.addEventListener("pointermove", (event) => {
    if (!start) return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) > 10) li.style.translate = `${dx * 0.6}px 0`;
  });
  const ende = (event) => {
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    start = null;
    li.style.translate = "";
    if (event.type === "pointerup" && Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) {
      li.dataset.gewischt = "1";
      setTimeout(() => delete li.dataset.gewischt, 400); // falls kein click folgt
      bewerte(li, dx > 0 ? "gewusst" : "nochmal");
    }
  };
  flaeche.addEventListener("pointerup", ende);
  flaeche.addEventListener("pointercancel", ende);
}

// „Gewusst“ / „Nochmal“: anzeigen und an den Server schicken (Leitner-Box)
async function bewerte(li, status) {
  if (li.classList.contains(status)) return; // zweimal dasselbe zählt nicht doppelt
  li.classList.remove("gewusst", "nochmal", "umgedreht");
  li.classList.add(status);
  aktualisiereFortschritt();
  try {
    const antwort = await api("POST", `/api/wort/${encodeURIComponent(li.dataset.id)}/bewertung`, { bewertung: status });
    if (antwort.status === 401) return nachAbgelaufenerSitzung();
    if (!antwort.ok) throw fehlerAus(antwort);
    aktualisiereProfilAnzeige(antwort.daten.profil);
  } catch (fehler) {
    zeigeFehler(`Die Bewertung wurde nicht gespeichert. ${fehlerText(fehler)}`, () => {
      li.classList.remove(status);
      bewerte(li, status);
    });
  }
}

let allesGewusstVorher = false; // Konfetti nur einmal, wenn alle Karten gewusst sind
function aktualisiereFortschritt() {
  const alle = karten.children.length;
  const gewusst = karten.querySelectorAll(".gewusst").length;
  const box = $("fortschritt");
  box.hidden = alle === 0;
  if (alle === 0) return;

  $("balken-fuellung").style.width = `${(gewusst / alle) * 100}%`;
  const text = $("fortschritt-text");
  const allesGewusst = gewusst === alle;
  if (allesGewusst) {
    text.textContent = `${zufall(LOB)} Alle ${alle} gewusst. Du bist offiziell ein bisschen spanisch.`;
    if (!allesGewusstVorher) konfetti();
  } else if (gewusst === 0) {
    text.textContent = `0 von ${alle} gewusst. Noch. Dreh die Karten um!`;
  } else {
    text.textContent = `${gewusst} von ${alle} gewusst. ¡Sigue así! (Weiter so!)`;
  }
  allesGewusstVorher = allesGewusst;
}

// --- Aussprache prüfen (Spracherkennung des Browsers) ---
let laufendeErkennung = null;
function pruefeAussprache(wort, mikro, ausgabe) {
  laufendeErkennung?.abort();
  const erkennung = new Spracherkennung();
  laufendeErkennung = erkennung;
  erkennung.lang = "es-ES";
  erkennung.maxAlternatives = 5;
  erkennung.interimResults = false;
  mikro.classList.add("spricht");
  ausgabe.className = "aussprache";
  ausgabe.textContent = "🎤 Ich höre zu … sprich das Wort.";

  erkennung.onresult = (event) => {
    const gehoert = [...event.results[0]].map((alternative) => alternative.transcript);
    const erwartet = erwarteteAntwort("schreiben", wort);
    const rang = { richtig: 2, fast: 1, falsch: 0 };
    const beste = gehoert
      .map((text) => ({ text, ...bewerteAntwort(erwartet, text) }))
      .reduce((a, b) => (rang[b.ergebnis] > rang[a.ergebnis] ? b : a));
    ausgabe.className = `aussprache ${beste.ergebnis}`;
    ausgabe.textContent = beste.ergebnis === "falsch"
      ? `Verstanden habe ich „${gehoert[0]}“. Hör dir das Wort an (🔊) und versuch es nochmal.`
      : `${zufall(LOB)} Klingt nach „${beste.text}“.`;
  };
  erkennung.onerror = (event) => {
    ausgabe.className = "aussprache falsch";
    ausgabe.textContent = {
      "not-allowed": "Das Mikrofon ist nicht erlaubt. Erlaube es in den Browser-Einstellungen.",
      "no-speech": "Ich habe nichts gehört. Nochmal?",
      network: "Die Spracherkennung braucht Internet.",
      aborted: "",
    }[event.error] ?? `Die Spracherkennung hat nicht geklappt (${event.error}).`;
  };
  erkennung.onend = () => {
    mikro.classList.remove("spricht");
    if (laufendeErkennung === erkennung) laufendeErkennung = null;
  };
  erkennung.start();
}

// --- Tastatur: Leertaste dreht um, → gewusst, ← nochmal ---
// Gemeint ist die Karte mit dem Fokus, sonst die erste noch nicht bewertete.
document.addEventListener("keydown", (event) => {
  if (lernkarten.hidden || event.altKey || event.ctrlKey || event.metaKey) return;
  const ziel = event.target instanceof Element ? event.target : document.body;
  if (ziel.closest("input, textarea, select, summary, [contenteditable]")) return;
  if (ziel.closest("button") && !ziel.closest(".drehen")) return; // Knöpfe behalten ihre Tasten
  if (![" ", "ArrowRight", "ArrowLeft"].includes(event.key)) return;

  const offene = [...karten.children].filter((li) => !li.classList.contains("gewusst") && !li.classList.contains("nochmal"));
  const karte = ziel.closest(".karte") ?? offene[0];
  if (!karte) return;
  event.preventDefault();
  if (event.key === " ") return karte.classList.toggle("umgedreht");

  bewerte(karte, event.key === "ArrowRight" ? "gewusst" : "nochmal");
  const naechste = offene.find((li) => li !== karte);
  naechste?.querySelector(".drehen").focus();
});

// --- Sprechtempo (0,5 bis 1,2), wird im Browser gemerkt ---
const tempo = $("tempo");
const tempoAnzeige = $("tempo-wert");
tempo.value = gemerktesTempo();
function zeigeTempo() {
  tempoAnzeige.textContent = `${Number(tempo.value).toFixed(2).replace(".", ",")}×`;
}
tempo.addEventListener("input", () => {
  merke(tempoSpeicher, tempo.value);
  zeigeTempo();
});
zeigeTempo();

// --- Vokabeltest mit Leitner-Boxen ---
// Ablauf: POST /api/test/start → je Frage POST /api/test/:id/antwort → Ergebnis
const testTeile = Object.fromEntries(
  ["frage", "ende", "stand", "thema", "balken", "aufgabe", "wort", "vorlesen", "formular", "antwort", "pruefen",
    "rueckmeldung", "urteil", "hinweis", "box", "weiter", "korrektur", "ergebnis", "zusatz", "wiederholen", "zurueck", "start"]
    .map((teil) => [teil, $(`test-${teil}`)]),
);
let laufenderTest = null; // { testId, anfrage, fragen, nr, richtig, fast, letztesErgebnis }

const URTEILE = {
  richtig: { text: "✓ ¡Correcto!", klasse: "gut" },
  fast: { text: "≈ ¡Casi! Fast richtig", klasse: "mittel" },
  falsch: { text: "✗ Leider falsch", klasse: "schlecht" },
};

// anfrage: { thema } oder { faellig: true }
async function starteTest(anfrage) {
  testTeile.start.disabled = true;
  testTeile.wiederholen.disabled = true;
  $("faellig-start").disabled = true;
  leereMeldung();
  try {
    const antwort = await api("POST", "/api/test/start", anfrage);
    if (antwort.status === 401) return nachAbgelaufenerSitzung();
    if (!antwort.ok) throw fehlerAus(antwort);

    laufenderTest = { ...antwort.daten, anfrage, nr: 0, richtig: 0, fast: 0 };
    lernkarten.hidden = true;
    testBereich.hidden = false;
    testTeile.frage.hidden = false;
    testTeile.ende.hidden = true;
    zeigeTestfrage();
    testBereich.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (fehler) {
    zeigeFehler(fehlerText(fehler), fehler instanceof TypeError ? () => starteTest(anfrage) : undefined);
  } finally {
    testTeile.start.disabled = false;
    testTeile.wiederholen.disabled = false;
    $("faellig-start").disabled = false;
  }
}

function zeigeTestfrage() {
  const { fragen, nr, faellig } = laufenderTest;
  const frage = fragen[nr];
  testTeile.stand.textContent = `Frage ${nr + 1} von ${fragen.length}`;
  testTeile.thema.textContent = faellig ? `📅 Fällig · ${themaMitEmoji(frage.thema)}` : themaMitEmoji(laufenderTest.thema);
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
  const wiederErlauben = () => {
    testTeile.pruefen.disabled = false;
    testTeile.antwort.disabled = false;
  };
  try {
    const antwort = await api("POST", `/api/test/${encodeURIComponent(laufenderTest.testId)}/antwort`, {
      wortId: frage.wortId, antwort: testTeile.antwort.value,
    });
    if (antwort.status === 401) return nachAbgelaufenerSitzung();
    // 409: schon beantwortet (z. B. doppelt geklickt) → einfach weitermachen
    if (antwort.status === 409) return zeigeWeiter(laufenderTest.nr + 1 === laufenderTest.fragen.length);
    if (!antwort.ok) {
      zeigeFehler(fehlerText(fehlerAus(antwort)));
      return wiederErlauben();
    }
    zeigeTestrueckmeldung(antwort.daten);
  } catch (fehler) {
    zeigeFehler(fehlerText(fehler));
    wiederErlauben();
  }
}

function zeigeTestrueckmeldung(ergebnis) {
  const urteil = URTEILE[ergebnis.ergebnis];
  const frage = laufenderTest.fragen[laufenderTest.nr];
  laufenderTest.richtig = ergebnis.richtig;
  laufenderTest.letztesErgebnis = ergebnis.ergebnis;
  if (ergebnis.ergebnis === "fast") laufenderTest.fast++;
  testTeile.antwort.className = ergebnis.ergebnis;
  testTeile.rueckmeldung.className = `rueckmeldung ${urteil.klasse}`;
  testTeile.urteil.textContent = urteil.text;
  testTeile.hinweis.textContent = ergebnis.hinweis ?? `${ergebnis.spanisch} = ${frage.typ === "erkennen" ? ergebnis.loesung : testTeile.wort.textContent}`;
  const pfeil = ergebnis.box > ergebnis.alteBox ? "↑" : ergebnis.box < ergebnis.alteBox ? "↓" : "→";
  testTeile.box.textContent =
    ergebnis.box === 5 && ergebnis.alteBox < 5 ? "📦 Box 5: gelernt! 🎉" : `📦 Box ${ergebnis.alteBox} ${pfeil} ${ergebnis.box}`;
  testTeile.balken.style.width = `${(ergebnis.beantwortet / ergebnis.gesamt) * 100}%`;
  testTeile.korrektur.hidden = ergebnis.ergebnis === "richtig";
  zeigeWeiter(ergebnis.fertig);
}

// „Ich hatte recht“: z. B. ein Synonym, das die Liste nicht kennt
async function korrigiereTestantwort() {
  const frage = laufenderTest.fragen[laufenderTest.nr];
  testTeile.korrektur.disabled = true;
  try {
    const antwort = await api("POST", `/api/test/${encodeURIComponent(laufenderTest.testId)}/korrektur`, { wortId: frage.wortId });
    if (antwort.status === 401) return nachAbgelaufenerSitzung();
    if (!antwort.ok) throw fehlerAus(antwort);
    if (laufenderTest.letztesErgebnis === "fast") laufenderTest.fast--;
    zeigeTestrueckmeldung(antwort.daten);
  } catch (fehler) {
    zeigeFehler(fehlerText(fehler));
  } finally {
    testTeile.korrektur.disabled = false;
  }
}

function zeigeWeiter(fertig) {
  testTeile.pruefen.hidden = true;
  testTeile.rueckmeldung.hidden = false;
  testTeile.weiter.firstChild.textContent = fertig ? "Zum Ergebnis " : "Weiter ";
  testTeile.weiter.focus({ preventScroll: true });
}

function naechsteTestfrage() {
  laufenderTest.nr++;
  leereMeldung();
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
  frischeProfilAuf();
}

function beendeTest() {
  laufenderTest = null;
  testBereich.hidden = true;
  lernkarten.hidden = false;
}

testTeile.start.addEventListener("click", () => starteTest({ thema: new FormData(formular).get("thema") }));
testTeile.wiederholen.addEventListener("click", () => starteTest(laufenderTest.anfrage));
testTeile.zurueck.addEventListener("click", beendeTest);
testTeile.formular.addEventListener("submit", pruefeTestantwort);
testTeile.weiter.addEventListener("click", naechsteTestfrage);
testTeile.korrektur.addEventListener("click", korrigiereTestantwort);
testTeile.vorlesen.addEventListener("click", sprichTestwort);
$("faellig-start").addEventListener("click", () => starteTest({ faellig: true }));

formular.addEventListener("submit", holeWoerter);
$("mehr").addEventListener("click", () => holeWoerter(null, { mehr: true }));
anmeldung.addEventListener("submit", anmelden);
$("abmelden").addEventListener("click", abmelden);
$("mit-namen").addEventListener("click", zeigeAnmeldung);
$("als-gast").addEventListener("click", alsGastStarten);
pruefeServer();
ladeAuswahl();
pruefeAnmeldung();
