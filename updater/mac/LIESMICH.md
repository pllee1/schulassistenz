# schulassistenz auf dem Mac

Für Kolleginnen und Kollegen mit Mac. Der Schulassistenz-Helfer (Startseite, Pseudonymisierer, Abschluss-Check, Kästen in IServ, WebUntis und LEB-online) läuft in **Google Chrome** genauso wie unter Windows. Anders ist nur, wie er auf den Rechner kommt und aktuell bleibt.

## Einrichten (einmal je Mac, ca. 5 Minuten)

1. **Terminal** öffnen (⌘ Leertaste, „Terminal“ tippen, Enter).
2. Diese Zeile hineinkopieren und Enter drücken:
   ```
   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/pllee1/schulassistenz/main/updater/mac/schulassistenz-mac.sh)"
   ```
3. Den Fragen im Fenster folgen. Das Skript
   - legt den Helfer in den Ordner **Schulassistenz-Helfer** in deinem Benutzerordner,
   - fragt nach deinem Datenordner (falls es ihn schon gibt: aus dem Finder ins Fenster ziehen, sonst Enter),
   - richtet automatische Updates ein (bei jeder Anmeldung und alle 2 Stunden),
   - verbindet auf Wunsch IServ im Finder,
   - öffnet die Erweiterungsseite von Chrome, legt den Ordnerpfad in die Zwischenablage und erklärt die drei Klicks.

Mehrfach starten schadet nicht, es ändert nur, was noch fehlt. Admin-Rechte braucht es nicht. macOS meldet einmal „Hintergrundobjekt hinzugefügt“ (bash): Das ist der Zeitplan für die Updates.

Liegt dein Datenordner schon auf dem Mac (z. B. über OneDrive von einem Windows-PC), geht statt Schritt 1–2 auch ein Doppelklick auf `werkzeuge/updater/mac/Mac-einrichten.command`. Öffnet sich dabei nichts oder meldet macOS „kann nicht geöffnet werden“: Terminal öffnen, `bash ` tippen (mit Leerzeichen), die Datei ins Fenster ziehen, Enter.

## Im Ordner-Fenster von Chrome

Chrome zeigt beim „Entpackte Erweiterung laden“ und bei „Datenordner verbinden“ den Mac-Dialog. Am schnellsten: **⌘⇧G** drücken, Pfad mit **⌘V** einfügen, Enter, dann „Auswählen“.

## Sofort aktualisieren

Die Zeile oben noch einmal starten, oder `jetzt-aktualisieren.command` doppelklicken, oder im Terminal:
```
bash ~/Library/Application\ Support/schulassistenz-update/schulassistenz-mac.sh jetzt
```

## Ausschalten

```
bash ~/Library/Application\ Support/schulassistenz-update/schulassistenz-mac.sh entfernen
```
Der Helfer bleibt danach in Chrome, er bekommt nur keine Updates mehr.

## Wo was liegt

| Was | Wo |
|---|---|
| Helfer (lädt Chrome) | `~/Schulassistenz-Helfer` |
| Update-Skript, Protokoll | `~/Library/Application Support/schulassistenz-update/` (Protokoll: `update.log`) |
| Zeitplan | `~/Library/LaunchAgents/de.schulassistenz.update.plist` |

Der Helfer liegt bewusst **nicht** im Datenordner: macOS lässt Aufgaben im Hintergrund nicht ohne Rückfrage in „Dokumente“ oder in OneDrive schreiben. Die Werkzeuge im Datenordner (Pseudonymisierer, Abschluss-Check als Datei) aktualisiert das Skript, wenn es darf; die Startseite öffnet beide ohnehin aus dem Helfer.

**Nie ersetzt** werden wie unter Windows `meine-einstellungen.js`, `profil/`, `planung/`, `lerngruppen/`, `kuerzellisten/`, `ausgaben/`, `archiv/`, `material/` und alles aus `werkzeuge/updater/nicht-ersetzen.txt`. Gelöscht wird nie etwas.

## Unterschiede zu Windows

- **Datenordner:** am einfachsten in **Dokumente** (z. B. `Dokumente/Schule/schulassistenz`). OneDrive geht auch; sollte Chrome den OneDrive-Ordner beim Verbinden ablehnen („enthält Systemdateien“), den Datenordner in „Dokumente“ anlegen.
- **IServ-Laufwerk:** Statt Laufwerk I: verbindest du IServ im Finder (Gehe zu › Mit Server verbinden, ⌘K, `https://<eure-iserv-adresse>/webdav/Files`). Die Startseite braucht das nicht, sie liest die Schülerdaten über den Helfer. Für die KI-App gilt wie unter Windows: Einträge in Akten laufen über den Akten-Eingang im Datenordner.
- **Tasten:** ⌘ statt Strg (⌘V einfügen, ⌘-Klick für mehrere Mails). Der Helfer zeigt auf dem Mac die passenden Tasten an.
- **Andere Quelle:** `besitzer/repo` in `~/Library/Application Support/schulassistenz-update/quelle.txt` schreiben.

Ungetestet auf einem echten Mac (Stand Helfer 0.60.0). Bitte Auffälligkeiten melden.
