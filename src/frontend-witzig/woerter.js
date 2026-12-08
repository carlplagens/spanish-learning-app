import { listen } from "./wortlisten-daten.js";
import { konjugiere, PERSONEN } from "./konjugation.js";
import { plural } from "./plural.js";
import { steigere } from "./steigerung.js";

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
const gebaut = listen.map((liste) => {
  const karte = baue("section", "liste");
  const kopf = baue("h2", "", liste.titel);
  const anzahl = baue("span", "anzahl");
  kopf.append(anzahl);
  karte.append(kopf);

  const ul = baue("ul");
  const zeilen = liste.woerter.map(([spanisch, deutsch, grammatik = "", thema = ""]) => {
    const zeile = baue("li");
    const links = baue("span", "es", spanisch);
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
    zeile.append(links, rechts);
    ul.append(zeile);
    // Suchtext einmal vorbereiten statt bei jedem Tastendruck
    return { zeile, ausApp: Boolean(thema), suchtext: vereinfache(`${spanisch} ${deutsch} ${grammatik} ${thema}`) };
  });
  const keinTreffer = baue("li", "kein-treffer", "¡Nada! Kein Treffer.");
  ul.append(keinTreffer);

  // Pfeil unter der Liste: zeigt 20 Wörter mehr
  const mehr = baue("button", "mehr");
  mehr.type = "button";

  karte.append(ul, mehr);
  bereich.append(karte);
  const eintrag = { gesamt: liste.woerter.length, anzahl, zeilen, keinTreffer, mehr, grenze: SCHRITT };
  mehr.addEventListener("click", () => {
    eintrag.grenze += SCHRITT;
    zeigeListen();
  });
  return eintrag;
});

function zeigeListen() {
  const suchtext = vereinfache(suche.value.trim());
  for (const { gesamt, anzahl, zeilen, keinTreffer, mehr, grenze } of gebaut) {
    let treffer = 0;
    for (const { zeile, ausApp, suchtext: text } of zeilen) {
      const passt = (!nurApp.checked || ausApp) && text.includes(suchtext);
      // Nur die ersten „grenze“ Treffer zeigen
      zeile.hidden = !passt || treffer >= grenze;
      if (passt) treffer++;
    }
    anzahl.textContent = `${treffer} von ${gesamt}`;
    keinTreffer.hidden = treffer > 0;

    const rest = treffer - grenze;
    mehr.hidden = rest <= 0;
    mehr.textContent = `↓ ${Math.min(rest, SCHRITT)} weitere (noch ${rest})`;
  }
}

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

bereich.addEventListener("click", (event) => {
  const formenKnopf = event.target.closest(".formen-knopf");
  if (formenKnopf) return schalteFormen(formenKnopf);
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

suche.addEventListener("input", neueSuche);
nurApp.addEventListener("change", neueSuche);
zeigeListen();
