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

// --- POST /api/woerter: Wörter für Niveau und Thema holen ---
async function holeWoerter(event) {
  event.preventDefault(); // Seite nicht neu laden

  const knopf = event.submitter;
  const fehlerFeld = document.getElementById("fehler");
  const liste = document.getElementById("woerter");

  const anfrage = {
    niveau: document.getElementById("niveau").value,
    thema: document.getElementById("thema").value.trim(),
  };

  knopf.disabled = true;
  fehlerFeld.hidden = true;
  liste.innerHTML = "";

  try {
    const antwort = await fetch("/api/woerter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(anfrage),
    });
    const daten = await antwort.json();
    zeigeProtokoll(anfrage, antwort.status, daten);

    if (!antwort.ok) {
      // z. B. 400: Der Server schickt { fehler: "..." }
      zeigeFehler(`Fehler ${antwort.status}: ${daten.fehler}`);
      return;
    }

    for (const wort of daten) {
      liste.append(baueKarte(wort));
    }
  } catch {
    zeigeFehler("Der Server ist nicht erreichbar.");
  } finally {
    knopf.disabled = false;
  }
}

// Eine Wortkarte bauen. textContent statt innerHTML,
// damit Text vom Server nie als HTML ausgeführt wird.
function baueKarte(wort) {
  const karte = document.createElement("article");
  karte.className = "karte";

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
    karte.append(element);
  }
  return karte;
}

function zeigeFehler(text) {
  const fehlerFeld = document.getElementById("fehler");
  fehlerFeld.textContent = text;
  fehlerFeld.hidden = false;
}

function zeigeProtokoll(anfrage, status, daten) {
  document.getElementById("protokoll").textContent =
    `POST /api/woerter\n${JSON.stringify(anfrage, null, 2)}\n\n` +
    `Antwort ${status}\n${JSON.stringify(daten, null, 2)}`;
}

document.getElementById("formular").addEventListener("submit", holeWoerter);
pruefeServer();
