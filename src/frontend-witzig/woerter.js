import { listen } from "./wortlisten-daten.js";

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

function zeigeListen() {
  const suchtext = vereinfache(suche.value.trim());
  bereich.replaceChildren();

  for (const liste of listen) {
    const treffer = liste.woerter.filter(([spanisch, deutsch, grammatik = "", thema = ""]) => {
      if (nurApp.checked && !thema) return false;
      return vereinfache(`${spanisch} ${deutsch} ${grammatik} ${thema}`).includes(suchtext);
    });

    const karte = baue("section", "liste");
    const kopf = baue("h2", "", liste.titel);
    kopf.append(baue("span", "anzahl", `${treffer.length} von ${liste.woerter.length}`));
    karte.append(kopf);

    const ul = baue("ul");
    for (const [spanisch, deutsch, grammatik, thema] of treffer) {
      const zeile = baue("li");
      const links = baue("span", "es", spanisch);
      if (grammatik) links.append(baue("span", "zusatz", grammatik));
      if (thema) links.append(baue("span", "thema", thema));
      // Ein Knopf, damit man das verdeckte Wort antippen kann
      const rechts = baue("button", "de", deutsch);
      rechts.type = "button";
      zeile.append(links, rechts);
      ul.append(zeile);
    }
    if (treffer.length === 0) ul.append(baue("li", "kein-treffer", "¡Nada! Kein Treffer."));

    karte.append(ul);
    bereich.append(karte);
  }
}

// Verdecktes Wort antippen: Lösung zeigen
bereich.addEventListener("click", (event) => {
  const knopf = event.target.closest(".de");
  if (knopf) knopf.classList.toggle("offen");
});

verdecken.addEventListener("click", () => {
  const an = bereich.classList.toggle("verdeckt");
  verdecken.setAttribute("aria-pressed", an);
  verdecken.textContent = an ? "Deutsch zeigen" : "Deutsch verdecken";
  zeigeListen(); // neu bauen, damit alle Wörter wieder verdeckt sind
});

suche.addEventListener("input", zeigeListen);
nurApp.addEventListener("change", zeigeListen);
zeigeListen();
