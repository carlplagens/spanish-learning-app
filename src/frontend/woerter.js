// Die drei Wortlisten: [spanisch, deutsch, Zusatz (optional)]
const listen = [
  {
    titel: "Nomen",
    woerter: [
      ["la casa", "das Haus"],
      ["el perro", "der Hund"],
      ["el gato", "die Katze"],
      ["el libro", "das Buch"],
      ["la mesa", "der Tisch"],
      ["la ciudad", "die Stadt"],
      ["el amigo", "der Freund"],
      ["la familia", "die Familie"],
      ["el trabajo", "die Arbeit"],
      ["la cuenta", "die Rechnung"],
      ["el día", "der Tag"],
      ["la noche", "die Nacht"],
    ],
  },
  {
    titel: "Verben",
    woerter: [
      ["hablar", "sprechen", "-ar"],
      ["trabajar", "arbeiten", "-ar"],
      ["estudiar", "lernen, studieren", "-ar"],
      ["comer", "essen", "-er"],
      ["beber", "trinken", "-er"],
      ["leer", "lesen", "-er"],
      ["aprender", "lernen", "-er"],
      ["vivir", "wohnen, leben", "-ir"],
      ["escribir", "schreiben", "-ir"],
      ["ser", "sein (dauerhaft)", "unregelmäßig"],
      ["estar", "sein (Zustand, Ort)", "unregelmäßig"],
      ["tener", "haben", "unregelmäßig"],
    ],
  },
  {
    titel: "Adjektive",
    woerter: [
      ["grande", "groß"],
      ["pequeño, -a", "klein"],
      ["bueno, -a", "gut"],
      ["malo, -a", "schlecht"],
      ["nuevo, -a", "neu"],
      ["viejo, -a", "alt"],
      ["bonito, -a", "schön"],
      ["caro, -a", "teuer"],
      ["barato, -a", "billig"],
      ["rápido, -a", "schnell"],
      ["cansado, -a", "müde"],
      ["fácil", "leicht, einfach"],
    ],
  },
];

const bereich = document.getElementById("listen");
const suche = document.getElementById("suche");
const verdecken = document.getElementById("verdecken");

// Kleinschreibung und ohne Akzente, damit „dia“ auch „día“ findet
function vereinfache(text) {
  return text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

// Kleine Hilfe: Element mit Klasse und Text bauen (textContent, nie innerHTML)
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
    const treffer = liste.woerter.filter(([spanisch, deutsch]) =>
      vereinfache(`${spanisch} ${deutsch}`).includes(suchtext)
    );

    const karte = baue("section", "liste");
    const kopf = baue("h2", "", liste.titel);
    kopf.append(baue("span", "anzahl", `${treffer.length} von ${liste.woerter.length}`));
    karte.append(kopf);

    const ul = baue("ul");
    for (const [spanisch, deutsch, zusatz] of treffer) {
      const zeile = baue("li");
      const links = baue("span", "spanisch", spanisch);
      if (zusatz) links.append(baue("span", "zusatz", zusatz));
      // Ein Knopf, damit man das verdeckte Wort antippen kann
      const rechts = baue("button", "deutsch", deutsch);
      rechts.type = "button";
      zeile.append(links, rechts);
      ul.append(zeile);
    }
    if (treffer.length === 0) ul.append(baue("li", "leer", "Kein Treffer"));

    karte.append(ul);
    bereich.append(karte);
  }
}

// Verdecktes Wort antippen: Lösung zeigen
bereich.addEventListener("click", (event) => {
  const knopf = event.target.closest(".deutsch");
  if (knopf) knopf.classList.toggle("offen");
});

verdecken.addEventListener("click", () => {
  const an = bereich.classList.toggle("verdeckt");
  verdecken.setAttribute("aria-pressed", an);
  verdecken.textContent = an ? "Deutsch zeigen" : "Deutsch verdecken";
  zeigeListen(); // neu bauen, damit alle Wörter wieder verdeckt sind
});

suche.addEventListener("input", zeigeListen);
zeigeListen();
