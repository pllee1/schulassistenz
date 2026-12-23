# Regeln für jede Bearbeitung

Gilt für jede Änderung an einer Oberfläche: Startseite (`plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/`), Einstellungen, eingeblendete Kästen in IServ/WebUntis/LEB-online (Content-Scripts), Werkzeuge (Pseudonymisierer, Abschluss-Check) und jedes neue Werkzeug. Paul hat diese Checkliste am 9.12.2026 freigegeben, damit er solche Punkte nicht mehr einzeln nennen muss. Vor der Abgabe jeden Punkt prüfen. Ein Punkt darf nur mit Begründung im PR ausgelassen werden.

Weitere feste Regeln stehen im README („Gestaltung der Werkzeuge“, „Neue Fassung veröffentlichen“).

## Bedienkomfort-Checkliste

### A · Pflicht bei jeder Änderung

1. **Keine Sackgasse.** Jede Ansicht hat einen sichtbaren Zurück-Knopf. Esc schließt Fenster und Ebenen, die Rücktaste (Maus/Browser) geht einen Schritt zurück. Oben steht, wo man ist (z. B. „Heute › 10d › Schülerfolie › Abschluss im Detail“).
2. **Text passt immer.** Umbruch statt Abschneiden (`overflow-wrap:anywhere` bei langen deutschen Wörtern), Kästen wachsen mit (`min-height` statt `height`), sonst scrollen. Nichts überlappt. Wo gekürzt werden muss, zeigt `title` oder Aufklappen den ganzen Text. In langen Tabellen bleiben Kopfzeile und Kürzel-Spalte stehen (`position:sticky`).
3. **Jede Bildschirmgröße.** 1024×640, 1366×768, 1920×1080, 200 % Zoom, Windows-Skalierung 125/150 %. Kein waagerechtes Scrollen der ganzen Seite. Feste oder klebende Leisten dürfen den gewählten Knopf nicht verdecken (`scroll-padding-top`, bei wenig Höhe nicht kleben).
4. **Status sichtbar.** „Lädt …“, „Gespeichert 10:42“, Stand von IServ-/WebUntis-/LEB-Daten („Stand heute 07:55“). Lange Vorgänge zeigen Fortschritt und lassen sich abbrechen. Nichts scheitert still: jedes `catch` endet in einer Meldung oder einem begründeten Kommentar.
5. **Nichts geht verloren.** Getippte Eingaben werden laufend gesichert. Schließen mit Ungespeichertem warnt. Löschen, Leeren, Zurücksetzen und Überschreiben brauchen einen zweiten Klick (Muster `zweimal(...)`, z. B. in `einstellungen.js`) oder bieten „Rückgängig“; bei Schülerdaten und Kürzellisten beides.
6. **Fehler in Alltagssprache.** Was ist passiert, sind Daten betroffen, was ist zu tun, mit Knopf („Erneut versuchen“, „Aus der Sicherung weiterarbeiten“). Keine technischen Meldungen, kein `alert()`/`confirm()`/`prompt()`; auf der Startseite `toast(text, fehler)` oder ein Hinweis in der Ansicht.
7. **Leere Ansichten erklären sich.** Ein Satz, warum nichts da ist, und ein Knopf zum nächsten Schritt.
8. **Namen nur, wo sie hingehören.** Namen standardmäßig aus und sichtbar markiert, wenn an. Kopiertes, Heruntergeladenes und alles für Claude trägt nur Kürzel, auch im Dateinamen. Vollbild/Beamer zeigt nur das gewählte Kind.
9. **Schreiben in fremde Systeme nur mit Vorschau.** Vor jedem Eintrag in WebUntis, LEB-online oder IServ zeigt der Helfer, was wohin geht; danach, was geklappt hat. Ausgefüllte Felder sind erkennbar. Noten speichert Paul selbst. Bewusste Ausnahmen ohne Vorschau: eine Leistungsüberprüfung in LEB-online anlegen (Paul 20.11.2026), „Verspätung sofort“ in WebUntis (Paul 25.11.2026, eigener Schalter) und der Gelesen-Haken an einer IServ-Mail (rücknehmbar).
10. **Design und Lesbarkeit.** Dunkles Design (Farben im README), Ausdrucke hell. Textkontrast mindestens 4,5:1 (große Schrift 3:1). Farbe nie allein: Rot/Gelb/Grün zusätzlich mit Zeichen oder Wort.

### B · Wichtig für alle neuen Ansichten

11. **Tastatur.** Tab erreicht alles in sinnvoller Reihenfolge, Fokus deutlich sichtbar (nie `outline:none` ohne Ersatz), Enter bestätigt, Esc bricht ab. Tastenkürzel stehen im `title` des Knopfs oder in einer kleinen Hilfe.
12. **Größen.** Klickflächen mindestens 24×24 px mit Abstand, Schrift mindestens 12 px.
13. **Anpassen und merken.** Auf/zu, Sortierung, Filter, Spalten, zuletzt gewählte Lerngruppe bleiben gespeichert (`chrome.storage.local`). Jeder Bereich hat „Auf Standard zurücksetzen“.
14. **Überall gleich.** Gleiche Wörter (Kürzel, Lerngruppe, Akte), gleiche Symbole, Hauptknopf an derselben Stelle, Schließen oben rechts. Vorhandene Klassen der Startseite (`btn`, `primary`, `small`, `hw`, …) und CSS-Variablen nutzen.
15. **Nichts doppelt eingeben.** Bekanntes (Lerngruppe, heutiges Datum, Fach, Stunde) ist vorausgefüllt.
16. **Hilfe am Ort.** Ein Satz oder ⓘ erklärt jeden Schalter, ohne Fachbegriffe, immer an derselben Stelle.
17. **Ziehen geht auch per Klick** oder Pfeiltasten.
18. **Druck.** Hell, ohne Knöpfe (`@media print`), Kopfzeile mit Lerngruppe und Datum, keine zerrissenen Zeilen (`break-inside:avoid`).
19. **Deutsche Formate.** TT.MM.JJJJ, deutsche Wochentage, Dezimalkomma, Uhrzeit Europe/Berlin.
20. **Ruhige Bewegung.** Animationen kurz; bei „Bewegung reduzieren“ keine (CSS `prefers-reduced-motion`, auf der Startseite schaltet `laden.js` weiches Scrollen ab).

### C · Helfer als Chrome-Erweiterung

21. **Eingeblendete Kästen stören nicht.** Zuklappbar, verdecken keine Knöpfe der Seite, merken ihren Zustand, erscheinen nur auf passenden Seiten, Stil im Shadow DOM.
22. **„Was ist neu“.** Jede neue Helfer-Fassung trägt ein bis drei Sätze in Alltagssprache oben in `startseite/neu.js` ein. Sie erscheinen einmal auf der Startseite. Ein Update startet den Helfer nie mitten in der Arbeit neu: Solange eine Helfer-Seite offen ist, zeigt die Startseite „Neue Fassung ist da · Jetzt neu starten“ (`saUpdateBereit` in `background.js`).
22a. **Jede Funktion ist auffindbar.** Jede neue Funktion, auch ein Knopf in einem Reiter oder ein Kasten in LEB-online, WebUntis oder IServ, bekommt einen Eintrag in `startseite/funktionen.js` (Suche, „Werkzeuge“) mit den Wörtern, die Paul dafür benutzen würde. `node pruefung/beispiele/funktionen.mjs` prüft, ob jede Stelle noch existiert und die Suche trifft.
23. **Sichere Standards.** Neues, das schreibt oder Namen zeigt, startet ausgeschaltet. Jeder Schalter sagt in einem Satz, was er tut.
24. **Ausfälle abfangen.** Fällt IServ, WebUntis oder LEB aus, läuft der Rest weiter; der Kasten sagt, wie alt seine Daten sind.
25. **Zwei Tabs, zwei Rechner.** Doppelt offene Ansichten überschreiben sich nicht ohne Hinweis.
26. **Flott.** Startseite in etwa einer Sekunde benutzbar; lange Listen frieren nichts ein.

## Prüfschritt vor der Abgabe

Jede Änderung an einer Oberfläche wird vor der Abgabe mit **Testdaten (nur Kunstkürzel, nie echte Daten)** geprüft und Paul bekommt die Bilder:

```
node pruefung/oberflaeche.mjs <html-Datei> --aus <ordner> [--name ansicht] [--speicher testdaten.json] [--vorher ansicht-oeffnen.js]
```

Das Skript macht Bilder bei 1366×768, 1024×640, 1920×1080, 200 % Zoom und in der Druckansicht und meldet abgeschnittenen und überlappenden Text, waagerechtes Überlaufen, Teile, die aus dem Fenster ragen (auch in Dialogen), sehr hohe Tabellenzeilen, Schrift unter 12 px, Klickflächen unter 24 px, Knöpfe ohne Beschriftung und zu schwachen Kontrast. `--speicher` füllt `chrome.storage.local`, `--vorher` öffnet z. B. eine Ansicht. Befunde beheben oder im PR begründen.

Das Skript prüft nur, was auf dem Bild zu sehen ist. Deshalb **immer mit Daten in echter Größe** prüfen (eine Klasse mit 21 Kindern, alle Fächer, lange Namen, viele Hinweise), nie nur die leere Seite, und **in jeder Ansicht, in der das Teil erscheint** (z. B. als Fenster über „Heute“ und im Reiter der Lerngruppe). Vorbild: `pruefung/beispiele/konferenz-21-kinder.js`. Für jede neue Ansicht ein solches Beispiel anlegen.

Zusätzlich je geänderter Ansicht ansehen:

- Normalfall und leerer Zustand
- Extremfall: 40 Kinder, sehr lange Wörter und Notizen, viele Noten
- Fehlerfall: Quelle nicht erreichbar
- Nur Tastatur: einmal mit Tab durch alles, Esc und Zurück
- Druckvorschau, wo gedruckt werden kann

Die Bilder kommen nach `/mnt/project-files/schulassistenz/entwicklung/<thema>/` (nicht ins Repo).
