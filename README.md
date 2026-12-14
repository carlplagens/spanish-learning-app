# spanish-learning-app

¡Vamos! – eine Web-App zum Spanisch-Lernen. Sie läuft komplett im Browser:
kein Server, keine Anmeldung. Der Lernfortschritt liegt in `localStorage`
und gilt nur für den jeweiligen Browser. Über die Seite „Statistik“ lässt er
sich als JSON-Datei sichern und auf einem anderen Gerät wieder laden.

## Ausprobieren und testen

- `npm start`: kleiner Entwicklungsserver auf http://localhost:3001 (keine Abhängigkeiten)
- `npm test`: Tests für Lernlogik und Lernkonto (`test/`)
- `npm run pages`: baut die Seite für GitHub Pages nach `_site/`

## Aufbau

| Ordner | Inhalt |
|---|---|
| `src/app/` | die Web-App: Seiten, Oberfläche, Service Worker |
| `src/app/lernen/` | Lernlogik (Leitner-Boxen, Antworten prüfen), Lernkonto und Speicher, Wortlisten der Karten |
| `test/` | Tests mit `node:test` |
| `scripts/` | Build für GitHub Pages und Entwicklungsserver |
| `vendor/` | Zählskript von GoatCounter (ISC-Lizenz) |

## Veröffentlichen

Der Workflow `.github/workflows/pages.yml` testet, baut und veröffentlicht bei
jedem Push auf `main` (einmalig unter *Settings → Pages → Source* „GitHub Actions“ wählen).

Die App ist installierbar (PWA): Manifest, Icons für Android/Chrome/Edge
(auch „maskable“), Apple-Touch-Icon für iOS und ein Service Worker für den
Offline-Start.

## Besucherstatistik (GoatCounter)

GitHub Pages zählt selbst keine Besucher. Die App kann Besuche mit
[GoatCounter](https://www.goatcounter.com) zählen: ohne Cookies, ohne
gespeicherte IP-Adressen, kostenlos für nicht kommerzielle Projekte.

1. Auf goatcounter.com ein Konto anlegen und einen Code wählen, z. B. `vamos-spanisch`
   (die Statistik liegt dann unter https://vamos-spanisch.goatcounter.com).
2. Im Repository unter *Settings → Secrets and variables → Actions → Variables*
   die Variable `GOATCOUNTER_CODE` mit diesem Code anlegen.
3. Workflow neu laufen lassen. Ohne Variable wird nichts gezählt.

GoatCounter zählt „Besuche“: Wiederholte Aufrufe derselben Seite durch dieselbe
Person innerhalb von 8 Stunden zählen einmal. Eine genaue Zahl verschiedener Personen
über Tage hinweg gibt es ohne Cookies nicht. Aufrufe von `localhost` zählen nicht.
