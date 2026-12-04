# OSI-Modell

Das OSI-Modell teilt die Kommunikation im Netzwerk in 7 Schichten auf. Jede Schicht hat eine eigene Aufgabe und nutzt die Schicht darunter.

**Merksatz (von oben nach unten):** **A**lle **d**eutschen **S**tudenten **t**rinken **v**erschiedene **S**orten **B**ier
→ Anwendung, Darstellung, Sitzung, Transport, Vermittlung, Sicherung, Bitübertragung

| Nr. | Name (deutsch / englisch) | Aufgabe in einem Satz | Beispiel | Dateneinheit |
|-----|---------------------------|-----------------------|----------|--------------|
| 7 | Anwendungsschicht / Application Layer | Stellt Programmen Netzwerkdienste zur Verfügung. | HTTP, DNS, E-Mail (SMTP) | Daten |
| 6 | Darstellungsschicht / Presentation Layer | Übersetzt, verschlüsselt und komprimiert Daten, damit beide Seiten sie verstehen. | TLS/SSL, JPEG, UTF-8 | Daten |
| 5 | Sitzungsschicht / Session Layer | Baut eine Verbindung (Sitzung) zwischen zwei Programmen auf, hält sie und beendet sie. | Login-Sitzung, RPC | Daten |
| 4 | Transportschicht / Transport Layer | Bringt Daten zuverlässig (oder schnell) zum richtigen Programm über Ports. | TCP, UDP | Segment (TCP) / Datagramm (UDP) |
| 3 | Vermittlungsschicht / Network Layer | Findet den Weg (Routing) durch das Netzwerk mit IP-Adressen. | IP, Router | Paket |
| 2 | Sicherungsschicht / Data Link Layer | Überträgt Daten fehlerfrei zum nächsten Gerät im lokalen Netz mit MAC-Adressen. | Ethernet, WLAN, Switch | Frame (Rahmen) |
| 1 | Bitübertragungsschicht / Physical Layer | Überträgt die einzelnen Bits als Signale über Kabel oder Funk. | Netzwerkkabel, Glasfaser, Hub | Bit |

## Beispiele aus meinem Projekt (Spanisch-Lern-App)

Was passiert, wenn ich auf „Neue Wörter“ klicke?

| Nr. | Schicht | Beispiel aus meinem Projekt |
|-----|---------|-----------------------------|
| 7 | Anwendung | Der Browser schickt die HTTP-Anfrage `POST /api/woerter`, und der Express-Server antwortet mit Status `200` (oder `400` bei Fehlern). |
| 6 | Darstellung | Die Daten werden als **JSON** verpackt: `{"niveau":"A1","thema":"Restaurant"}`. Der Text ist in **UTF-8** kodiert, deshalb klappen auch `ñ` und `¿`. |
| 4 | Transport | Die Anfrage läuft über **TCP** an **Port 3000**, auf dem mein Server lauscht (`app.listen(3000)`). |
| 3 | Vermittlung | Die **IP-Adresse** ist `127.0.0.1` (`localhost`). Das Paket verlässt meinen Computer gar nicht, weil Browser und Server auf demselben Rechner laufen. |
