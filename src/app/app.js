// Startseite „Karten üben“: Lernkarten, Tagesziel, fällige Wörter und Vokabeltest.
// Alles läuft im Browser; der Fortschritt liegt im Lernkonto (localStorage).
import { vorlesen, gemerktesTempo, tempoSpeicher } from "./sprache.js";
import { bewerte as bewerteAntwort, erwarteteAntwort } from "./lernen/lernlogik.js";
import * as lernkonto from "./lernen/lernkonto.js";
import {
  NIVEAU_SPRUECHE, LOB, themaMitEmoji, zufall, element, knopfMit, baueChips, waehleChip,
  gemerkt, merke, fehlerText, zeigeMeldung, konfetti,
} from "./gemeinsam.js";

const ANZAHLEN = [3, 5, 10];

const $ = (id) => document.getElementById(id);
const formular = $("formular");
const karten = $("karten");
const meldung = $("meldung");
const leer = $("leer");
const lernkarten = $("lernkarten");
const testBereich = $("test");

const zeigeFehler = (text) => zeigeMeldung(meldung, text, { art: "fehler" });
const leereMeldung = () => zeigeMeldung(meldung, "");

// Führt eine Aktion aus; ein Fehler (z. B. „noch keine Wörter“) wird als Meldung gezeigt
function versuche(aktion) {
  try {
    return aktion();
  } catch (fehler) {
    zeigeFehler(fehlerText(fehler));
    return undefined;
  }
}

// Ab dem zweiten Besuch ist der Kopf klein (siehe Skript im <head>)
merke("vamos-besucht", "1");

// --- Niveaus, Themen und Anzahl als Chips ---
const niveaus = lernkonto.NIVEAUS.map((n) => [n, n, NIVEAU_SPRUECHE[n] ?? ""]);
baueChips($("niveau-wahl"), "niveau", niveaus, lernkonto.profil().niveau);
baueChips($("themen"), "thema", lernkonto.THEMEN.map((t) => [t, themaMitEmoji(t), ""]), gemerkt("vamos-thema") ?? undefined);
baueChips($("anzahl-wahl"), "anzahl", ANZAHLEN.map((n) => [n, `${n} Karten`, ""]), gemerkt("vamos-anzahl", "3"));
$("themen").addEventListener("change", (event) => merke("vamos-thema", event.target.value));
$("anzahl-wahl").addEventListener("change", (event) => merke("vamos-anzahl", event.target.value));
const gewaehltesThema = () => new FormData(formular).get("thema");
const gewaehlteAnzahl = () => Number($("anzahl-wahl").querySelector("input:checked")?.value) || 3;

// --- Begrüßung, Tagesziel und fällige Wörter ---
function zeigeProfil(profil = lernkonto.profil()) {
  $("begruessung-niveau").textContent = profil.niveau;
  $("begruessung-woerter").textContent = profil.anzahlWoerter;
  $("begruessung-serie").textContent = profil.serie > 0 ? ` · 🔥 ${profil.serie} ${profil.serie === 1 ? "Tag" : "Tage"} am Stück` : "";

  const { heute, tagesziel, faellig } = profil;
  $("ziel-text").textContent = heute >= tagesziel
    ? `${heute} von ${tagesziel} – geschafft! ${zufall(LOB)}`
    : `${heute} von ${tagesziel} Übungen heute`;
  $("ziel-balken").style.width = `${Math.min(heute / tagesziel, 1) * 100}%`;
  if (document.activeElement !== $("tagesziel")) $("tagesziel").value = tagesziel;

  $("faellig-text").textContent = faellig > 0
    ? `📅 Heute fällig: ${faellig} ${faellig === 1 ? "Wort" : "Wörter"}`
    : "✅ Nichts fällig. Alles wiederholt!";
  $("faellig-start").hidden = faellig === 0;
  $("sicherung-hinweis").hidden = !lernkonto.sicherungEmpfohlen();
}

// --- Einstellungen: Niveau und Tagesziel ---
$("niveau-zeigen").addEventListener("click", () => {
  const feld = $("niveau-feld");
  feld.hidden = !feld.hidden;
  $("niveau-zeigen").setAttribute("aria-expanded", String(!feld.hidden));
  if (!feld.hidden) feld.querySelector("input:checked")?.focus();
});

$("niveau-wahl").addEventListener("change", (event) => {
  if (event.target.name !== "niveau") return;
  const profil = versuche(() => lernkonto.einstellungen({ niveau: event.target.value }));
  zeigeProfil(profil);
});

$("tagesziel").addEventListener("change", (event) => {
  const profil = versuche(() => lernkonto.einstellungen({ tagesziel: Number(event.target.value) }));
  if (!profil) event.target.value = lernkonto.profil().tagesziel;
  zeigeProfil(profil);
});

// --- Lernkarten holen ---
// mehr = true: Karten dazulegen statt die alten wegzuräumen
function holeWoerter(event, { mehr = false } = {}) {
  event?.preventDefault();
  const ausser = mehr ? [...karten.children].map((li) => li.dataset.id) : [];
  const woerter = versuche(() => lernkonto.neueWoerter({ thema: gewaehltesThema(), anzahl: gewaehlteAnzahl(), ausser }));
  if (!woerter) return;

  leereMeldung();
  if (!mehr) {
    karten.replaceChildren();
    allesGewusstVorher = false;
  }
  leer.hidden = true;
  testBereich.hidden = true; // ¡Vamos! beendet die Testansicht
  lernkarten.hidden = false;

  const start = karten.children.length;
  woerter.forEach((wort, i) => karten.append(baueKarte(wort, start + i)));
  if (mehr && woerter.length === 0) zeigeMeldung(meldung, "Mehr Wörter gibt es zu diesem Thema und Niveau nicht. ¡Qué crack!");
  $("mehr-bereich").hidden = karten.children.length === 0;
  aktualisiereFortschritt();
  zeigeProfil(); // neue Anzahl gesammelter Wörter
  if (mehr) karten.children[start]?.querySelector(".drehen")?.focus();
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

// „Gewusst“ / „Nochmal“: anzeigen und im Lernkonto speichern (Leitner-Box)
function bewerte(li, status) {
  if (li.classList.contains(status)) return; // zweimal dasselbe zählt nicht doppelt
  const ergebnis = versuche(() => lernkonto.karteBewerten(li.dataset.id, status));
  if (!ergebnis) return;
  li.classList.remove("gewusst", "nochmal", "umgedreht");
  li.classList.add(status);
  aktualisiereFortschritt();
  zeigeProfil(ergebnis.profil);
}

let allesGewusstVorher = false; // Konfetti nur einmal, wenn alle Karten gewusst sind
function aktualisiereFortschritt() {
  const alle = karten.children.length;
  const gewusst = karten.querySelectorAll(".gewusst").length;
  $("fortschritt").hidden = alle === 0;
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
  offene.find((li) => li !== karte)?.querySelector(".drehen").focus();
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
function starteTest(anfrage) {
  leereMeldung();
  const test = versuche(() => lernkonto.testStarten(anfrage));
  if (!test) return;
  laufenderTest = { ...test, anfrage, nr: 0, richtig: 0, fast: 0 };
  lernkarten.hidden = true;
  testBereich.hidden = false;
  testTeile.frage.hidden = false;
  testTeile.ende.hidden = true;
  zeigeTestfrage();
  testBereich.scrollIntoView({ behavior: "smooth", block: "start" });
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
  testTeile.pruefen.hidden = false;
  testTeile.rueckmeldung.hidden = true;
  testTeile.antwort.focus({ preventScroll: true });
  if (frage.typ === "erkennen") sprichTestwort();
}

function sprichTestwort() {
  vorlesen(testTeile.wort.textContent, { knopf: testTeile.vorlesen, tempo: Number(tempo.value), beiFehler: zeigeFehler });
}

function pruefeTestantwort(event) {
  event.preventDefault();
  if (!testTeile.rueckmeldung.hidden) return; // schon beantwortet (z. B. doppelt Enter)
  const frage = laufenderTest.fragen[laufenderTest.nr];
  const ergebnis = versuche(() => lernkonto.testAntwort(laufenderTest.testId, frage.wortId, testTeile.antwort.value));
  if (ergebnis) zeigeTestrueckmeldung(ergebnis);
}

function zeigeTestrueckmeldung(ergebnis) {
  const urteil = URTEILE[ergebnis.ergebnis];
  const frage = laufenderTest.fragen[laufenderTest.nr];
  laufenderTest.richtig = ergebnis.richtig;
  laufenderTest.letztesErgebnis = ergebnis.ergebnis;
  if (ergebnis.ergebnis === "fast") laufenderTest.fast++;
  testTeile.antwort.className = ergebnis.ergebnis;
  testTeile.antwort.disabled = true;
  testTeile.rueckmeldung.className = `rueckmeldung ${urteil.klasse}`;
  testTeile.urteil.textContent = urteil.text;
  testTeile.hinweis.textContent = ergebnis.hinweis ?? `${ergebnis.spanisch} = ${frage.typ === "erkennen" ? ergebnis.loesung : testTeile.wort.textContent}`;
  const pfeil = ergebnis.box > ergebnis.alteBox ? "↑" : ergebnis.box < ergebnis.alteBox ? "↓" : "→";
  testTeile.box.textContent =
    ergebnis.box === 5 && ergebnis.alteBox < 5 ? "📦 Box 5: gelernt! 🎉" : `📦 Box ${ergebnis.alteBox} ${pfeil} ${ergebnis.box}`;
  testTeile.balken.style.width = `${(ergebnis.beantwortet / ergebnis.gesamt) * 100}%`;
  testTeile.korrektur.hidden = ergebnis.ergebnis === "richtig";
  testTeile.pruefen.hidden = true;
  testTeile.rueckmeldung.hidden = false;
  testTeile.weiter.firstChild.textContent = ergebnis.fertig ? "Zum Ergebnis " : "Weiter ";
  testTeile.weiter.focus({ preventScroll: true });
}

// „Ich hatte recht“: z. B. ein Synonym, das die Liste nicht kennt
function korrigiereTestantwort() {
  const frage = laufenderTest.fragen[laufenderTest.nr];
  const vorher = laufenderTest.letztesErgebnis;
  const ergebnis = versuche(() => lernkonto.testKorrektur(laufenderTest.testId, frage.wortId));
  if (!ergebnis) return;
  if (vorher === "fast") laufenderTest.fast--;
  zeigeTestrueckmeldung(ergebnis);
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
  zeigeProfil();
}

function beendeTest() {
  laufenderTest = null;
  testBereich.hidden = true;
  lernkarten.hidden = false;
}

testTeile.start.addEventListener("click", () => starteTest({ thema: gewaehltesThema() }));
testTeile.wiederholen.addEventListener("click", () => starteTest(laufenderTest.anfrage));
testTeile.zurueck.addEventListener("click", beendeTest);
testTeile.formular.addEventListener("submit", pruefeTestantwort);
testTeile.weiter.addEventListener("click", naechsteTestfrage);
testTeile.korrektur.addEventListener("click", korrigiereTestantwort);
testTeile.vorlesen.addEventListener("click", sprichTestwort);
$("faellig-start").addEventListener("click", () => starteTest({ faellig: true }));

formular.addEventListener("submit", holeWoerter);
$("mehr").addEventListener("click", () => holeWoerter(null, { mehr: true }));
// Anderer Tab hat etwas geändert: Zahlen auffrischen
addEventListener("storage", (event) => {
  if (event.key === "vamos-konto") zeigeProfil();
});
zeigeProfil();
