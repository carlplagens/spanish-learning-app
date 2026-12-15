import { listen } from "./wortlisten-daten.js";
import { konjugiere, PERSONEN } from "./konjugation.js";
import { plural } from "./plural.js";
import { steigere } from "./steigerung.js";
import { beispielsaetze } from "./beispielsaetze.js";
import { vorlesen } from "./sprache.js";
import { alleWoerter } from "./lernen/konto.js";

const bereich = document.getElementById("listen");
const suche = document.getElementById("suche");
const verdecken = document.getElementById("verdecken");
const nurApp = document.getElementById("nur-app");

// Kleinschreibung und ohne Akzente, damit „dia“ auch „día“ findet
function vereinfache(text) {
  return text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

// Zum Sortieren den Artikel weglassen: „la casa“ steht bei C, nicht bei L
function sortierWort(spanisch) {
  return spanisch.replace(/^(el|la|los|las) /, "");
}
for (const liste of listen) {
  if (liste.sortieren === false) continue; // z. B. Zahlen in Zahlenreihenfolge lassen
  liste.woerter.sort((a, b) => sortierWort(a[0]).localeCompare(sortierWort(b[0]), "es"));
}

// Gesamtzahl in der Unterzeile anzeigen
const gesamt = listen.reduce((summe, liste) => summe + liste.woerter.length, 0);
document.getElementById("gesamt").textContent = gesamt;

// Element mit Klasse und Text bauen (textContent, nie innerHTML)
function baue(tag, klasse, text) {
  const element = document.createElement(tag);
  if (klasse) element.className = klasse;
  if (text) element.textContent = text;
  return element;
}

// Was jede Liste aufklappen kann (die Bau-Funktionen stehen weiter unten)
const AUFKLAPPEN = {
  Nomen: { text: "Plural", baue: (wort, grammatik) => baueTabelle(plural(wort, grammatik)) },
  Verben: { text: "Formen", baue: (wort, grammatik) => baueKonjugation(konjugiere(wort, grammatik)) },
  Adjektive: { text: "Steigern", baue: (wort) => baueTabelle(steigere(wort)) },
};

// Anfangs nur 20 Wörter pro Liste zeigen; der Pfeil holt jeweils 20 weitere
const SCHRITT = 20;

// Alle Zeilen nur EINMAL bauen. Beim Suchen werden sie nur noch
// ein- und ausgeblendet; das Neubauen von ~500 Zeilen ließ die Seite ruckeln.
// Sprungleiste über den Listen: ein Link pro Wortart
const sprungleiste = baue("nav", "sprungleiste");
sprungleiste.setAttribute("aria-label", "Wortarten");
bereich.before(sprungleiste);
const kennung = (titel) => "liste-" + vereinfache(titel);

// Knopf am Anfang der Sprungleiste: alle Listen zu- bzw. aufklappen
const alleFalten = baue("button", "alle-falten");
alleFalten.type = "button";
sprungleiste.append(alleFalten);

const gebaut = listen.map((liste) => {
  const karte = baue("section", "liste");
  karte.id = kennung(liste.titel);
  const sprung = baue("a", "", `${liste.titel} (${liste.woerter.length})`);
  sprung.href = `#${karte.id}`;
  sprungleiste.append(sprung);

  // Überschrift ist ein Knopf: Klick klappt die Liste zu oder auf
  const kopf = baue("h2");
  const falten = baue("button", "falt-knopf", liste.titel);
  falten.type = "button";
  falten.setAttribute("aria-expanded", "true");
  falten.append(baue("span", "pfeil", "▴"));
  const anzahl = baue("span", "anzahl");
  kopf.append(falten, anzahl);
  karte.append(kopf);

  const ul = baue("ul");
  const zeilen = liste.woerter.map(([spanisch, deutsch, grammatik = "", thema = ""]) => {
    const zeile = baue("li");
    const links = baue("span", "es", spanisch);
    // 🔊 liest das Wort und einen Beispielsatz vor
    const sprechKnopf = baue("button", "sprech-knopf", "🔊");
    sprechKnopf.type = "button";
    sprechKnopf.title = "Wort und Beispielsatz vorlesen";
    sprechKnopf.setAttribute("aria-label", `${spanisch} mit Beispielsatz vorlesen`);
    sprechKnopf.dataset.liste = liste.titel;
    sprechKnopf.dataset.wort = spanisch;
    sprechKnopf.dataset.thema = thema;
    if (grammatik) links.append(baue("span", "zusatz", grammatik));
    if (thema) links.append(baue("span", "thema", thema));
    // Knopf zum Aufklappen: Plural, Konjugation oder Steigerung
    const aufklappen = AUFKLAPPEN[liste.titel];
    if (aufklappen) {
      const formenKnopf = baue("button", "formen-knopf", `${aufklappen.text} ▾`);
      formenKnopf.type = "button";
      formenKnopf.setAttribute("aria-expanded", "false");
      formenKnopf.dataset.liste = liste.titel;
      formenKnopf.dataset.wort = spanisch;
      formenKnopf.dataset.grammatik = grammatik;
      links.append(formenKnopf);
    }
    // Ein Knopf, damit man das verdeckte Wort antippen kann
    const rechts = baue("button", "de", deutsch);
    rechts.type = "button";
    zeile.append(sprechKnopf, links, rechts);
    ul.append(zeile);
    // Suchtext einmal vorbereiten statt bei jedem Tastendruck
    return { zeile, ausApp: Boolean(thema), suchtext: vereinfache(`${spanisch} ${deutsch} ${grammatik} ${thema}`) };
  });
  const keinTreffer = baue("li", "kein-treffer", "¡Nada! Kein Treffer.");
  ul.append(keinTreffer);

  // Zwei Knöpfe unter der Liste: 20 Wörter mehr zeigen bzw. 20 wieder einklappen
  const mehr = baue("button", "mehr");
  mehr.type = "button";
  const weniger = baue("button", "mehr weniger");
  weniger.type = "button";
  const knopfLeiste = baue("div", "mehr-leiste");
  knopfLeiste.append(weniger, mehr);

  karte.append(ul, knopfLeiste);
  bereich.append(karte);
  const eintrag = { gesamt: liste.woerter.length, anzahl, zeilen, keinTreffer, mehr, weniger, grenze: SCHRITT, karte, falten };
  falten.addEventListener("click", () => {
    const oeffnen = karte.classList.contains("zu");
    setzeOffen(eintrag, oeffnen);
    falten.focus(); // nach dem Umsortieren bleibt die Tastatur auf dem Knopf
    if (oeffnen) karte.scrollIntoView({ block: "start" }); // aufgeklappte Liste steht jetzt weiter unten
  });
  sprung.addEventListener("click", () => setzeOffen(eintrag, true)); // Springen klappt die Liste auf
  mehr.addEventListener("click", () => {
    eintrag.grenze += SCHRITT;
    zeigeListen();
  });
  weniger.addEventListener("click", () => {
    eintrag.grenze = eingeklappt(Math.min(eintrag.treffer, eintrag.grenze));
    zeigeListen();
    // Die Liste ist kürzer geworden: die Knöpfe wieder ins Bild holen
    knopfLeiste.scrollIntoView({ block: "nearest" });
    (weniger.hidden ? mehr : weniger).focus({ preventScroll: true });
  });
  return eintrag;
});

// Eine Liste auf- oder zuklappen
function setzeOffen(eintrag, offen) {
  eintrag.karte.classList.toggle("zu", !offen);
  eintrag.falten.setAttribute("aria-expanded", offen);
  eintrag.falten.querySelector(".pfeil").textContent = offen ? "▴" : "▾";
  ordneListen();
  beschrifteAlleFalten();
}

// Geschlossene Listen oben, offene darunter; innerhalb jeweils die feste Reihenfolge
function ordneListen() {
  const zu = gebaut.filter((eintrag) => eintrag.karte.classList.contains("zu"));
  const offen = gebaut.filter((eintrag) => !eintrag.karte.classList.contains("zu"));
  bereich.append(...[...zu, ...offen].map((eintrag) => eintrag.karte));
}

function beschrifteAlleFalten() {
  const alleZu = gebaut.every((eintrag) => eintrag.karte.classList.contains("zu"));
  alleFalten.textContent = alleZu ? "▾ Alle aufklappen" : "▴ Alle zuklappen";
}

alleFalten.addEventListener("click", () => {
  const alleZu = gebaut.every((eintrag) => eintrag.karte.classList.contains("zu"));
  for (const eintrag of gebaut) setzeOffen(eintrag, alleZu);
});
beschrifteAlleFalten();

function zeigeListen() {
  const suchtext = vereinfache(suche.value.trim());
  for (const eintrag of gebaut) {
    const { gesamt, anzahl, zeilen, keinTreffer, mehr, weniger, grenze } = eintrag;
    let treffer = 0;
    for (const { zeile, ausApp, suchtext: text } of zeilen) {
      const passt = (!nurApp.checked || ausApp) && text.includes(suchtext);
      // Nur die ersten „grenze“ Treffer zeigen
      zeile.hidden = !passt || treffer >= grenze;
      if (passt) treffer++;
    }
    eintrag.treffer = treffer;
    anzahl.textContent = `${treffer} von ${gesamt}`;
    keinTreffer.hidden = treffer > 0;

    const rest = treffer - grenze;
    mehr.hidden = rest <= 0;
    mehr.textContent = `↓ ${Math.min(rest, SCHRITT)} weitere (noch ${rest})`;
    // Einklappen geht, solange mehr als die ersten 20 sichtbar sind
    const sichtbar = Math.min(treffer, grenze);
    weniger.hidden = sichtbar <= SCHRITT;
    weniger.textContent = `↑ ${sichtbar - eingeklappt(sichtbar)} weniger`;
  }
}

// Einklappen in denselben Schritten wie beim Aufklappen: 85 → 80 → 60 → 40 → 20
const eingeklappt = (sichtbar) => Math.max(Math.ceil(sichtbar / SCHRITT) * SCHRITT - SCHRITT, SCHRITT);

// Neue Suche oder neuer Filter: wieder mit 20 Wörtern anfangen
function neueSuche() {
  for (const eintrag of gebaut) eintrag.grenze = SCHRITT;
  zeigeListen();
}

// Kasten mit den Formen eines Verbs bauen: ein Block pro Zeitform
function baueKonjugation({ notiz, zeiten }) {
  const kasten = baue("div", "formen");
  if (notiz) kasten.append(baue("p", "formen-notiz", notiz));
  for (const { name, hinweis, formen } of zeiten) {
    const block = baue("div", "zeit");
    const kopf = baue("h3", "", name);
    kopf.append(baue("small", "", hinweis));
    block.append(kopf);
    formen.forEach((form, i) => {
      const zeile = baue("div", "form");
      zeile.append(baue("span", "person", PERSONEN[i]), " ", form);
      block.append(zeile);
    });
    kasten.append(block);
  }
  return kasten;
}

// Kasten für Plural und Steigerung: Zeilen aus Beschriftung und Form
function baueTabelle({ notiz, zeilen }) {
  const kasten = baue("div", "formen tabelle");
  for (const [beschriftung, form] of zeilen) {
    kasten.append(baue("span", "person", beschriftung), baue("span", "form", form));
  }
  if (notiz) kasten.append(baue("p", "formen-notiz", notiz));
  return kasten;
}

// Formen auf- und zuklappen; gebaut wird erst beim ersten Öffnen
function schalteFormen(knopf) {
  const { liste, wort, grammatik } = knopf.dataset;
  const zeile = knopf.closest("li");
  let kasten = zeile.querySelector(".formen");
  if (kasten) {
    kasten.hidden = !kasten.hidden;
  } else {
    kasten = AUFKLAPPEN[liste].baue(wort, grammatik);
    zeile.append(kasten);
  }
  knopf.setAttribute("aria-expanded", !kasten.hidden);
  knopf.textContent = `${AUFKLAPPEN[liste].text} ${kasten.hidden ? "▾" : "▴"}`;
}

// --- Beispielsätze ---
// Wörter aus den Karten: Satz aus den Kartendaten (Thema und Niveau).
// Alle anderen: Satz aus beispielsaetze.js.
function findeBeispiel({ liste, wort, thema }) {
  if (thema) {
    const trenner = thema.lastIndexOf(" "); // „Auf dem Klo A1“ → „Auf dem Klo“ + „A1“
    const woerter = alleWoerter(thema.slice(trenner + 1), thema.slice(0, trenner));
    const treffer = woerter.find((eintrag) => [wort, zumSprechen(wort)].includes(eintrag.spanisch)); // „crudo, -a“ heißt in den Karten „crudo“
    if (treffer?.beispiel) return [treffer.beispiel, treffer.beispiel_deutsch];
  }
  return beispielsaetze[liste]?.[wort] ?? null;
}

// „pequeño, -a“ → „pequeño“, „ni … ni“ → „ni ni“: so klingt es beim Vorlesen richtig
const zumSprechen = (wort) => wort.replace(/, -\p{L}+$/u, "").replace(/…/g, " ");

async function sprichBeispiel(knopf) {
  const zeile = knopf.closest("li");
  let kasten = zeile.querySelector(".beispielsatz");
  if (!kasten) {
    kasten = baue("p", "beispielsatz");
    zeile.append(kasten);
  }
  const satz = findeBeispiel(knopf.dataset);
  if (satz) kasten.replaceChildren(baue("span", "satz-es", satz[0]), baue("span", "satz-de", satz[1]));
  else if (!kasten.firstChild) kasten.remove();

  const text = satz ? `${zumSprechen(knopf.dataset.wort)}. ${satz[0]}` : zumSprechen(knopf.dataset.wort);
  vorlesen(text, {
    knopf,
    beiFehler: (meldung) => {
      zeile.append(kasten);
      kasten.replaceChildren(baue("span", "satz-fehler", meldung));
    },
  });
}

bereich.addEventListener("click", (event) => {
  const formenKnopf = event.target.closest(".formen-knopf");
  if (formenKnopf) return schalteFormen(formenKnopf);
  const sprechKnopf = event.target.closest(".sprech-knopf");
  if (sprechKnopf) return sprichBeispiel(sprechKnopf);
  // Verdecktes Wort antippen: Lösung zeigen
  const knopf = event.target.closest(".de");
  if (knopf) knopf.classList.toggle("offen");
});

verdecken.addEventListener("click", () => {
  const an = bereich.classList.toggle("verdeckt");
  verdecken.setAttribute("aria-pressed", an);
  verdecken.textContent = an ? "Deutsch zeigen" : "Deutsch verdecken";
  // Aufgedeckte Wörter wieder zudecken
  for (const offen of bereich.querySelectorAll(".de.offen")) offen.classList.remove("offen");
});

// Nach einem Klick auf einen Knopf liegt der Fokus dort und Tippen ging ins Leere.
// Darum: Buchstaben und Ziffern landen immer in der Suche. Leertaste und Enter
// bedienen weiter die Knöpfe, Tastenkürzel wie Strg+C bleiben unberührt.
document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (!/^[\p{L}\p{N}]$/u.test(event.key)) return;
  const ziel = document.activeElement;
  if (ziel === suche || ziel?.matches?.("input:not([type=checkbox]), textarea")) return;
  suche.focus(); // der Buchstabe wird danach ins Suchfeld geschrieben
});

suche.addEventListener("input", neueSuche);
nurApp.addEventListener("change", neueSuche);
zeigeListen();
