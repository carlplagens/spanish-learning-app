# Umbau zur reinen Web-App: Codegröße

Stand 14.12.2026. Verglichen wird der letzte Stand mit Server (Commit `5e464f6`)
mit der reinen Web-App. Gezählt sind Zeilen ohne Leerzeilen in allen versionierten
Dateien, ohne `docs/`, Icons, Schriften und `package-lock.json`.

## Eigener Code

| Bereich | bisher (mit Server) | neu (Web-App) | Änderung |
|---|---:|---:|---:|
| Server (server.js, server2.js, Speicher, Oberfläche von Server 1, hallo.js, ki.js) | 1.142 | 0 | −1.142 |
| API-Nachbau im Browser (pages/api-im-browser.js) | 210 | 0 | −210 |
| Lernlogik und Speicher | 528 | 628 | +100 |
| Oberfläche (JavaScript) | 2.081 | 1.794 | −287 |
| Oberfläche (HTML/CSS) | 1.531 | 1.522 | −9 |
| Tests | 345 | 325 | −20 |
| Build und Betrieb (Docker, Kubernetes, kind, Skripte, Workflow …) | 325 | 151 | −174 |
| **Summe** | **6.162 Zeilen in 42 Dateien** | **4.420 Zeilen in 26 Dateien** | **−28 %** |
| Größe | 258 KB | 195 KB | −24 % |
| npm-Pakete (Abhängigkeiten) | 67 | 0 | −67 |

Unverändert: Wortdaten (4.989 Zeilen in 4 Dateien). Neu dazu kommt das Zählskript
von GoatCounter (`vendor/`, 233 Zeilen, fremder Code unter ISC-Lizenz).

Zum Vergleich: Vor den Verbesserungen vom 14.12. (Commit `591314f`, ohne Statistik,
Tagesziel, Wiederholungstermine usw.) hatte der eigene Code 4.860 Zeilen. Die Web-App
kann mehr und ist trotzdem kleiner.

## Warum es weniger wird

- **Kein Server:** Express-Server, Anmeldung mit PIN, signierte Cookies, Dateispeicher,
  die alte Oberfläche von Server 1 und die unbenutzte KI-Anbindung fallen weg.
- **Kein Nachbau der API:** Bisher hat `pages/api-im-browser.js` die Server-Aufrufe für
  GitHub Pages im Browser nachgespielt. Jetzt ruft die Oberfläche das Lernkonto direkt auf.
- **Kein Betrieb:** Dockerfile, Kubernetes-Manifest, kind-Konfiguration, `api.http` und
  Startkonfigurationen entfallen. Es bleiben das Build-Skript, ein kleiner
  Entwicklungsserver und der Pages-Workflow.
- **Einfachere Oberfläche:** Kein Login-Formular, keine Netzwerkfehler, kein Warten auf
  Antworten. Alle Aufrufe sind direkt und synchron.

Etwas mehr wird nur die Speicherschicht (`src/app/lernen/lernkonto.js`): Sie übernimmt
den Fortschritt aus der alten Version, hebt kaputte Daten auf und erinnert an Sicherungen.
