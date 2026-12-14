// Seite „Statistik“: Boxen, Übungstage, Themen, schwierige Wörter,
// Tagesziel sowie Export und Import des Fortschritts.
import { vorlesen } from "./sprache.js";
import { themaMitEmoji, element, knopfMit, api, fehlerAus, fehlerText, zeigeMeldung, holeProfil, gastName } from "./gemeinsam.js";

const $ = (id) => document.getElementById(id);
const meldung = $("meldung");
const BOX_NAMEN = ["neu", "1 Tag", "2 Tage", "4 Tage", "1 Woche", "gelernt"];
const zahl = (n) => n.toLocaleString("de-DE");
const DATUM = new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "numeric", month: "short" });

async function lade() {
  try {
    await holeProfil(); // legt bei Bedarf ein Gast-Profil an
    const antwort = await api("GET", "/api/statistik");
    if (!antwort.ok) throw fehlerAus(antwort);
    zeige(antwort.daten);
    $("inhalt").hidden = false;
  } catch (fehler) {
    zeigeMeldung(meldung, fehlerText(fehler), { art: "fehler", nochmal: lade });
  }
}

function zeige({ profil, boxen, themen, tage, baldFaellig, schwierig }) {
  $("wer").textContent = profil.name === gastName() ? "(Als Gast auf diesem Gerät)" : `(Profil: ${profil.name} · Niveau ${profil.niveau})`;

  // Kacheln
  $("k-serie").textContent = zahl(profil.serie);
  $("k-heute").textContent = `${zahl(profil.heute)}/${zahl(profil.tagesziel)}`;
  $("k-heute-text").textContent = profil.heute >= profil.tagesziel ? "🎯 Tagesziel geschafft!" : "🎯 heute geübt (Ziel)";
  $("k-gesammelt").textContent = zahl(profil.anzahlWoerter);
  $("k-gelernt").textContent = zahl(boxen[5]);
  $("k-faellig").textContent = zahl(profil.faellig);
  $("k-bald").textContent = zahl(baldFaellig);
  $("tagesziel").value = profil.tagesziel;

  // Boxen: ein Balken pro Box, Wert direkt daneben
  const groesste = Math.max(...boxen, 1);
  $("boxen").replaceChildren(...boxen.map((anzahl, box) => {
    const li = element("li", "", "boxen-zeile");
    const balken = element("span", "", "boxen-balken");
    balken.style.width = `${(anzahl / groesste) * 100}%`;
    const spur = element("span", "", "boxen-spur");
    spur.append(balken);
    li.title = `Box ${box} (${BOX_NAMEN[box]}): ${anzahl} ${anzahl === 1 ? "Wort" : "Wörter"}`;
    li.append(element("span", `Box ${box}`, "boxen-name"), spur, element("span", zahl(anzahl), "boxen-wert"));
    li.querySelector(".boxen-name").append(element("small", BOX_NAMEN[box]));
    return li;
  }));

  // Kalender: 28 Kästchen, je mehr geübt, desto kräftiger (eine Farbe)
  const maximum = Math.max(...tage.map((tag) => tag.anzahl), 1);
  $("kalender").replaceChildren(...tage.map(({ tag, anzahl }) => {
    const feld = element("span", "", "kalender-tag");
    feld.setAttribute("role", "listitem");
    const stufe = anzahl === 0 ? 0 : Math.ceil((anzahl / maximum) * 4);
    feld.dataset.stufe = String(stufe);
    const text = `${DATUM.format(new Date(`${tag}T12:00:00`))}: ${anzahl} ${anzahl === 1 ? "Übung" : "Übungen"}`;
    feld.title = text;
    feld.setAttribute("aria-label", text);
    return feld;
  }));
  const summe = tage.reduce((gesamt, tag) => gesamt + tag.anzahl, 0);
  const aktiv = tage.filter((tag) => tag.anzahl > 0).length;
  $("kalender-summe").textContent = `${zahl(summe)} Übungen an ${aktiv} von 28 Tagen. Fahr mit der Maus über ein Kästchen für die Zahl.`;

  // Themen-Tabelle
  $("themen").replaceChildren(...(themen.length ? themen.map(({ thema, gesammelt, gelernt, faellig }) => {
    const zeile = element("tr");
    zeile.append(element("th", themaMitEmoji(thema)), element("td", zahl(gesammelt)), element("td", zahl(gelernt)), element("td", zahl(faellig)));
    zeile.firstChild.scope = "row";
    return zeile;
  }) : [leereZeile()]));

  // Schwierige Wörter
  $("schwierig").replaceChildren(...(schwierig.length ? schwierig.map((wort) => {
    const li = element("li");
    const sprechen = knopfMit("🔊", `„${wort.spanisch}“ vorlesen`, "mini-knopf");
    sprechen.addEventListener("click", () => vorlesen(wort.spanisch, { knopf: sprechen }));
    li.append(sprechen, " ", element("strong", wort.spanisch), ` = ${wort.deutsch} `, element("small", `· ${wort.falsch}× falsch, ${wort.richtig}× richtig · Box ${wort.box}`));
    return li;
  }) : [element("li", "Noch keine. Entweder bist du ein Genie, oder du hast noch keinen Test gemacht. 😉")]));
}

function leereZeile() {
  const zeile = element("tr");
  const zelle = element("td", "Noch keine Wörter. Hol dir auf „Karten üben“ die ersten!");
  zelle.colSpan = 4;
  zeile.append(zelle);
  return zeile;
}

// --- Tagesziel ---
$("tagesziel").addEventListener("change", async (event) => {
  const ziel = Number(event.target.value);
  try {
    const antwort = await api("PATCH", "/api/ich", { tagesziel: ziel });
    if (!antwort.ok) throw fehlerAus(antwort);
    zeigeMeldung(meldung, `🎯 Tagesziel: ${ziel} Übungen pro Tag.`);
    lade();
  } catch (fehler) {
    zeigeMeldung(meldung, fehlerText(fehler), { art: "fehler" });
  }
});

// --- Export: als Datei herunterladen ---
$("export").addEventListener("click", async () => {
  try {
    const antwort = await api("GET", "/api/export");
    if (!antwort.ok) throw fehlerAus(antwort);
    const datei = new Blob([JSON.stringify(antwort.daten, null, 2)], { type: "application/json" });
    const link = element("a");
    link.href = URL.createObjectURL(datei);
    link.download = `vamos-fortschritt-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } catch (fehler) {
    zeigeMeldung(meldung, fehlerText(fehler), { art: "fehler" });
  }
});

// --- Import: Datei lesen, nachfragen, hochladen ---
$("import").addEventListener("change", async (event) => {
  const [datei] = event.target.files;
  event.target.value = ""; // dieselbe Datei nochmal wählen können
  if (!datei) return;
  try {
    let daten;
    try {
      daten = JSON.parse(await datei.text());
    } catch {
      throw new Error("Die Datei ist kein gültiges JSON.");
    }
    const anzahl = Array.isArray(daten?.woerter) ? daten.woerter.length : 0;
    if (!confirm(`Sicherung mit ${anzahl} Wörtern laden? Dein jetziger Fortschritt in diesem Profil wird dabei ersetzt.`)) return;
    const antwort = await api("POST", "/api/import", daten);
    if (!antwort.ok) throw fehlerAus(antwort);
    zeigeMeldung(meldung, `✅ Sicherung geladen: ${antwort.daten.anzahlWoerter} Wörter.`);
    lade();
  } catch (fehler) {
    zeigeMeldung(meldung, fehlerText(fehler), { art: "fehler" });
  }
});

lade();
