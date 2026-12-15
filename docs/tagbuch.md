# Praktikums-Tagebuch

## 1.Tag

Der PC fehlt, Ich kriege eine Einführung in das Internet danach suche ich Musik aus 

## 2.Tag

Mein PC wird eingerichtet und ich lerne ein paar Befehle in einer shell und schreibe ein Tagebuch

## 3.Targ

shell und rood kenengellerntod 

## 4.Tag

App gestartet

## 5.Tag

Ich habe clod die aufgaben erledigen lassen dan habe ich einen 2.Server erstellen lassen und sehr viel mit Faben Expirimentirt

## Wochenrückblick
ich habe die grund lagen gelernt und die app gestartet

## 6.Tag

ich habe die ginjale liste hinzugefügtt

## 7.Tag

Habe liste verbessert und laud sprecher bmacht

## 8.Targ

habe osi Schchten gelernt

## 9.Tag

hbae kübernites gelernt 

## 10.Tag

TagBuch geschriben

## 11.Tag

ha dei aap in den brasser getan ind fon clot ergenzen lassen 

### Was war diese Woche am interessantesten?

<!-- In eigenen Worten schreiben! Ideen: den Netzwerk-Tab (F12) beobachten,
     sehen, wie Browser und Server mit JSON reden, der erste eigene Pull Request -->

### Was ist noch unklar?

<!-- In eigenen Worten schreiben! Ideen: Was macht async/await genau?
     Wann ist etwas ein Branch, wann ein Commit? Schichten 5 und 6 im OSI-Modell? -->

Die OSI-Tabelle habe ich um Beispiele aus meinem Projekt ergänzt: siehe [osi-modell.md](osi-modell.md).

## Anmeldung per Cookie – ist das sicher?

<!-- Entwurf – gern in eigenen Worten umschreiben! -->

**Was ich ausprobiert habe:** In F12 → Application → Cookies steht der Cookie `benutzer`
mit meinem Namen (z. B. `carla`). Häkchen bei *HttpOnly* und *SameSite: Strict*.
In der Konsole gibt `document.cookie` nur `""` zurück – wegen *HttpOnly* darf JavaScript
den Cookie nicht lesen. So kann ein eingeschleustes Skript (XSS) ihn nicht klauen.

**Cookie von Hand geändert:**

- Auf `ana` geändert → Seite neu geladen → „¡Hola, Ana!“ und ich sehe Anas Wörter.
  Ich bin jetzt Ana, ganz ohne Passwort!
- Auf `__proto__` geändert → ich werde abgemeldet (401). Der Server prüft die ID
  (nur `a-z`, `0-9`, `-`) und schaut mit `Object.hasOwn` nach, deshalb klappt der Trick nicht.

**Warum ist das kein sicherer Login?** Der Cookie enthält einfach nur den Namen.
Den kann jeder ändern und sich so als jemand anderes ausgeben. Es gibt kein Passwort,
und der Server kann nicht erkennen, ob der Cookie echt ist.

**Was ein echter Login braucht:**

- ein Passwort, das auf dem Server nur als Hash gespeichert wird (z. B. bcrypt oder argon2)
- statt des Namens eine lange, zufällige Sitzungs-ID (nicht zu erraten) oder einen signierten Cookie
- HTTPS und das Cookie-Flag `Secure`, damit niemand mitlesen kann
- Sitzungen laufen ab, und beim Abmelden löscht der Server die Sitzung wirklich
- Schutz gegen Durchprobieren (Rate-Limiting) und gegen CSRF
