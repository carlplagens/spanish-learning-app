// Elemente der Seite, die wir öfter brauchen
const formular = document.getElementById("formular");
const knopf = document.getElementById("knopf");
const karten = document.getElementById("karten");
const meldung = document.getElementById("meldung");

// --- GET /api/gesundheit: Läuft der Server? ---
async function pruefeServer() {
  const anzeige = document.getElementById("status");
  try {
    const antwort = await fetch("/api/gesundheit");
    const daten = await antwort.json();
    const uhrzeit = new Date(daten.zeit).toLocaleTimeString("de-DE");
    anzeige.textContent = `Server läuft (Stand ${uhrzeit})`;
    anzeige.className = "status ok";
  } catch {
    anzeige.textContent = "Server nicht erreichbar";
    anzeige.className = "status aus";
  }
}

// --- GET /api/themen: Vorschläge für das Thema-Eingabefeld ---
async function ladeThemenVorschlaege() {
  try {
    const antwort = await fetch("/api/themen");
    const daten = await antwort.json();
    const vorschlaege = document.getElementById("themen-vorschlaege");
    for (const thema of daten.themen) {
      vorschlaege.append(new Option(thema));
    }
  } catch {
    // Ohne Vorschläge kann man trotzdem tippen – also nichts tun.
  }
}

// --- POST /api/woerter: Wörter holen, wenn das Formular abgeschickt wird ---
async function holeWoerter(event) {
  // 1. Neuladen der Seite verhindern
  event.preventDefault();

  const anfrage = {
    niveau: document.getElementById("niveau").value,
    thema: document.getElementById("thema").value.trim(),
  };

  // Bonus: „Lade …“ anzeigen und Knopf sperren
  meldung.textContent = "Lade …";
  meldung.className = "meldung";
  knopf.disabled = true;
  karten.innerHTML = "";

  try {
    // 2. POST /api/woerter mit fetch aufrufen
    const antwort = await fetch("/api/woerter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(anfrage),
    });
    const daten = await antwort.json();
    zeigeProtokoll(anfrage, antwort.status, daten);

    // 4. Bei Fehlern (z. B. 400) die Meldung anzeigen
    if (!antwort.ok) {
      zeigeFehler(daten.fehler ?? `Fehler ${antwort.status}`);
      return;
    }

    // 3. Jedes Wort als Listeneintrag anzeigen
    for (const wort of daten) {
      karten.append(baueKarte(wort));
    }
    meldung.textContent = "";
  } catch {
    zeigeFehler("Der Server ist nicht erreichbar.");
  } finally {
    // Bonus: Knopf wieder freigeben – egal ob es geklappt hat oder nicht
    knopf.disabled = false;
  }
}

// Einen Listeneintrag (<li>) für ein Wort bauen.
// textContent statt innerHTML, damit Text vom Server nie als HTML ausgeführt wird.
function baueKarte(wort) {
  const eintrag = document.createElement("li");
  eintrag.className = "karte";

  const teile = [
    ["h2", "", wort.spanisch],
    ["p", "deutsch", wort.deutsch],
    ["p", "beispiel", wort.beispiel],
    ["p", "beispiel-deutsch", wort.beispiel_deutsch],
  ];
  for (const [tag, klasse, text] of teile) {
    const element = document.createElement(tag);
    if (klasse) element.className = klasse;
    element.textContent = text;
    eintrag.append(element);
  }
  return eintrag;
}

function zeigeFehler(text) {
  meldung.textContent = text;
  meldung.className = "meldung fehler";
}

function zeigeProtokoll(anfrage, status, daten) {
  document.getElementById("protokoll").textContent =
    `POST /api/woerter\n${JSON.stringify(anfrage, null, 2)}\n\n` +
    `Antwort ${status}\n${JSON.stringify(daten, null, 2)}`;
}

formular.addEventListener("submit", holeWoerter);
pruefeServer();
ladeThemenVorschlaege();
