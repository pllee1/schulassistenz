# Vorführ-Demo der Startseite

Für Vorstellungen im Kollegium: die echte Startseite des Schulassistenz-Helfers mit **erfundenen Daten**, ohne Verbindung zu IServ, WebUntis, LEB-online oder einer KI.

```
node demo/bauen.mjs            # → demo/ausgabe/schulassistenz-demo/  (nicht im Repo)
```

- `demo-modus.js` läuft vor allen Skripten der Startseite und ersetzt den Helfer (`chrome.*`), den Datenordner (im Browser), IndexedDB und die Antworten von IServ/WebUntis. Daten werden relativ zum heutigen Datum erzeugt (Stundenplan, Termine, Prüfungen).
- Drei Lerngruppen (10d mit 21 Kindern, 10-ma-e, 11a-bio), Akten, Kürzellisten mit erfundenen Namen, Fehlzeiten, Konferenz-Mappe, Mails, Krankmeldungen.
- Wo sonst Claude übernimmt, zeigt jedes Auftragsfenster, dass derselbe Auftrag (nur Kürzel) auch an Paddy, die Schul-KI, gehen kann.
- Eigener Speicherbereich (`demo1:` im localStorage), getrennt von der echten Startseite. „Über die Demo“ › „Demo zurücksetzen“ stellt den Anfang wieder her.
- Werkzeuge (Pseudonymisierer, Abschluss-Check) öffnen als Ebene mit Zurück-Knopf. `material.py` legt Probedateien (Word, Excel) für den Pseudonymisierer an.
- Start: Doppelklick auf `Demo starten.html` (Chrome/Edge) oder als Artifact-Link.
