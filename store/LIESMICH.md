# Schulassistenz-Helfer im Chrome Web Store

So kommt der Helfer zu Kolleginnen und Kollegen: Sie klicken einen Link, dann „Hinzufügen“, fertig. Updates holt Chrome von selbst.
Der Eintrag ist **nicht gelistet**: Finden kann ihn nur, wer den Link hat.

Deine eigene Einrichtung (Helfer aus dem Datenordner, Updater) bleibt, wie sie ist. Beide Fassungen können sogar nebeneinander laufen, sollten es aber nicht dauerhaft (zwei Symbole, doppelte Kästen).

## Was in diesem Ordner liegt

| Datei | Wozu |
|---|---|
| `paket-bauen.mjs` | baut das ZIP für den Store aus dem Helfer-Ordner und prüft die Store-Regeln |
| `eintrag.md` | alle Texte für das Dashboard zum Kopieren: Beschreibung, Begründungen der Rechte, Datenschutz-Angaben |
| `../docs/` | Startseite und Datenschutzerklärung, öffentlich über GitHub Pages |
| `../.github/workflows/helfer-store-paket.yml` | baut das ZIP bei jeder neuen Helfer-Fassung auf GitHub |

## Einmalig: Konto und erster Eintrag (ca. 30 Minuten, dann Prüfung durch Google)

1. **Datenschutzerklärung fertig machen.** In `docs/datenschutz.html` unter „1. Wer ist verantwortlich?“ deinen Namen und eine Kontaktadresse eintragen (oder Claude sagen, welche). Ohne Kontakt lehnt Google ab.
2. **GitHub Pages einschalten.** Im Repo auf GitHub: *Settings › Pages › Source: Deploy from a branch › Branch: main, Ordner /docs › Save*. Nach ein bis zwei Minuten ist die Seite unter https://pllee1.github.io/schulassistenz/ erreichbar. (Kann Claude auch für dich erledigen.)
3. **Google-Konto wählen.** Am besten ein eigenes nur für den Store, die Adresse lässt sich später nicht ändern. Die **Bestätigung in zwei Schritten** muss eingeschaltet sein, sonst lässt Google nicht veröffentlichen.
4. **Entwicklerkonto anlegen:** https://chrome.google.com/webstore/devconsole aufrufen, Bedingungen annehmen, einmalige Gebühr zahlen (bisher 5 US-Dollar, Karte nötig). Danach die E-Mail-Adresse bestätigen.
5. **Händler-Angabe:** Das Dashboard fragt, ob du „Händler“ (Trader) bist. Für ein kostenloses Werkzeug für Kolleginnen ohne Geschäftszweck: **Kein Händler** (Non-trader).
6. **Paket hochladen:** *Neues Element* › ZIP wählen: `schulassistenz-helfer-0.61.0.zip` (liegt in deinem Schulordner unter `Schulassistenz-Store`, neuere Fassungen siehe unten).
7. **Reiter ausfüllen** mit den Texten aus `eintrag.md`:
   - *Store-Eintrag*: Beschreibung, Kategorie, Bilder (Ordner `bilder`), Website
   - *Datenschutz*: Zweck, Begründungen je Berechtigung, „kein Remote-Code“, Datennutzung, Link zur Datenschutzerklärung
   - *Vertrieb*: **Nicht gelistet**, kostenlos
8. **Zur Prüfung einreichen.** Google prüft meist einige Tage, wegen der Rechte auf IServ, WebUntis und LEB eher länger. Du bekommst eine Mail.
9. **Link verteilen:** Nach der Freigabe steht im Dashboard der Link (`https://chromewebstore.google.com/detail/…`). Den per IServ schicken, gern mit dem Schulpaket aus ⚙ › „Schulpaket erstellen“. Den Link bitte auch Claude geben, dann kommt er in die Anleitungen.

**Lehnt Google ab,** steht in der Mail der Grund (z. B. „zu weitreichende Berechtigungen“). Die Mail an Claude weitergeben, dann wird nachgebessert.

## Neue Fassung in den Store bringen

1. Wie immer auf `main` (Version im `manifest.json` erhöht). GitHub baut dann von selbst das Paket: *Actions › „Helfer-Paket für den Chrome Web Store“ › letzter Lauf › unten „Artifacts“* herunterladen und entpacken. Darin liegt das ZIP.
2. Im Dashboard beim Helfer *Paket › Neues Paket hochladen* › ZIP wählen › *Zur Prüfung einreichen*.
3. Nach der Freigabe bekommen alle die neue Fassung innerhalb weniger Stunden. Ist eine Helfer-Seite offen, erscheint „Neue Fassung ist da · Jetzt neu starten“, wie bei dir.

Ohne GitHub geht es auch auf jedem Rechner mit Node: `node store/paket-bauen.mjs` im Repo. Das ZIP liegt dann in `store/paket/`.

## Was in der Store-Fassung anders ist

- Nach dem Hinzufügen öffnet sich gleich die **geführte Einrichtung** (statt der Einstellungen).
- Updates kommen über Chrome; Hinweise auf den Updater, `Neuer-PC-einrichten.cmd` und das Mac-Skript entfallen.
- Die Verbindung zur alten Datei-Startseite (`Schulassistenz-Start.html`) fehlt. Kolleginnen brauchen sie nicht und müssen deshalb keinen „Zugriff auf Datei-URLs“ erlauben.
- Erkannt wird die Store-Fassung daran, dass Chrome ihr eine Update-Adresse gibt (`update_url` im Manifest). Die Ordner-Fassung hat keine.
