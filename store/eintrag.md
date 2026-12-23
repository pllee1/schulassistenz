# Store-Eintrag: Texte zum Einfügen

Alles, was im Entwickler-Dashboard des Chrome Web Store abgefragt wird, in der Reihenfolge der Reiter. Einfach Abschnitt für Abschnitt kopieren.
Bilder: `/mnt/project-files/schulassistenz/chrome-web-store/bilder/` (bei Paul im Projektordner, erfundene Daten).

---

## Reiter „Store-Eintrag“

**Sprache:** Deutsch

**Name** (kommt aus dem Paket): Schulassistenz-Helfer

**Kurzbeschreibung** (kommt aus dem Paket, 130 Zeichen):
> Startseite für Lehrkräfte: Stundenplan, IServ, WebUntis und LEB-online. Namen bleiben auf dem Rechner, an die KI gehen nur Kürzel.

**Beschreibung:**

```
Der Schulassistenz-Helfer bündelt den Schulalltag einer Lehrkraft auf einer Startseite und nimmt Routinearbeit in IServ, WebUntis und LEB-online ab.

HEUTE AUF EINEN BLICK
• Stundenplan mit Vertretungen, Entfall und Raumänderungen aus WebUntis
• Termine aus dem IServ-Kalender, Stichtage wie Bewertungsstopp mit passender Aufgabe
• Ungelesene Mails, Krankmeldungen und offene Anträge aus IServ
• Prüfungen, Hausaufgaben und offene Klassenbuch-Stunden
• Freie Räume und gemeinsame Freistunden finden

IM UNTERRICHT
• Live-Beobachtung: Mitarbeit, Arbeits- und Sozialverhalten, Notizen je Kind mit einem Klick
• Lehrstoff, Abwesende und Verspätungen auf Wunsch ins WebUntis-Klassenbuch (immer mit Vorschau)

NOTEN, ZEUGNISSE, KONFERENZEN
• Notenübersicht je Lerngruppe mit Zeugnisvorschlag nach euren Gewichtungen
• Noten und Textbausteine in LEB-online vorausfüllen; speichern tust du selbst
• Fehlzeiten-Ampel aus dem WebUntis-Bericht
• Konferenz-Mappe und Schülerfolie für Zeugnis- und Klassenkonferenzen

DATENSCHUTZ VON ANFANG AN
• Schülerinnen und Schüler erscheinen als Kürzel (z. B. M07). Die Liste mit Namen liegt verschlüsselt in deinem eigenen Ordner bzw. in deinem IServ.
• Namen sind standardmäßig ausgeblendet und lassen sich bei Bedarf einblenden.
• Texte für eine KI (Claude, Paddy oder andere) enthalten nur Kürzel. Der Helfer schickt selbst nichts an eine KI.
• Kein eigener Server, keine Nutzungsstatistik, keine Werbung. Der Helfer nutzt nur deine bestehende Anmeldung bei IServ, WebUntis und LEB-online.
• Alles, was in fremde Systeme schreibt oder Namen zeigt, ist anfangs ausgeschaltet.

EINRICHTUNG IN FÜNF SCHRITTEN
Nach dem Hinzufügen öffnet sich eine geführte Einrichtung. Hat an deiner Schule schon jemand den Helfer eingerichtet, übernimmst du mit dem Schulpaket alle Adressen und Einstellungen eurer Schule mit einem Klick.

Gedacht für Lehrkräfte an Schulen mit IServ, WebUntis und/oder LEB-online. Funktioniert auch, wenn nur eines dieser Systeme genutzt wird.

Quelltext und Datenschutzerklärung: https://pllee1.github.io/schulassistenz/
```

**Kategorie:** Bildung (falls nicht angeboten: Produktivität › Arbeitsablauf und Planung)

**Bilder:**
- Store-Symbol: `symbol-128x128.png`
- Screenshots (1280×800, in dieser Reihenfolge): `1-heute`, `2-live-beobachtung`, `3-notenuebersicht`, `4-webuntis-iserv`, `5-gefuehrte-einrichtung`
- Kleine Werbekachel (440×280): `kleine-kachel-440x280.png`
- Große Werbekachel: weglassen

**Website:** https://pllee1.github.io/schulassistenz/
**Support-URL:** https://github.com/pllee1/schulassistenz/issues

---

## Reiter „Datenschutz“ (Privacy practices)

**Alleiniger Zweck (Single purpose):**
```
Der Helfer ist eine Arbeitsoberfläche für Lehrkräfte: Er zeigt Stundenplan, Termine, Nachrichten und Noten aus den Schulsystemen IServ, WebUntis und LEB-online auf einer Startseite und hilft dort beim Eintragen, wobei Schülernamen durch Kürzel ersetzt werden.
```

**Begründungen der Berechtigungen:**

| Berechtigung | Text zum Einfügen |
|---|---|
| storage | `Speichert Einstellungen, die Adressen der Schulsysteme, Notizen der Live-Beobachtung und zuletzt geladene Übersichten lokal im Browser.` |
| contextMenus | `Rechtsklick-Befehle „Markierten Text pseudonymisiert an die KI“, „Antwort der KI: Namen wieder einsetzen“ und „Startseite öffnen“.` |
| activeTab | `Nur nach Rechtsklick auf einer beliebigen Seite: liest den markierten Text dieser einen Seite, um Namen durch Kürzel zu ersetzen.` |
| scripting | `Blendet nach dem Rechtsklick das Helfer-Fenster in die aktuelle Seite ein und trägt nach Vorschau und Klick der Lehrkraft Abwesenheiten im WebUntis-Klassenbuch ein. Auf Wunsch der Lehrkraft liest es auf IServ- und WebUntis-Seiten den Seitenaufbau (Feldnamen, keine Inhalte), damit der Helfer Formulare der jeweiligen Schule erkennt. Klickt die Lehrkraft auf „In LEB-online öffnen“, erkennt es am offenen LEB-Tab, ob sie angemeldet ist, und öffnet nach der Anmeldung die gewünschte Seite. Eingaben und Passwörter liest es dabei nicht.` |
| alarms | `Aktualisiert die Übersichten (Stundenplan, Mails, Termine) in festen Abständen und prüft auf neue Fassungen, ohne dauerhaft zu laufen.` |
| downloads | `Fängt den von der Lehrkraft angeforderten Fehlzeiten-Export aus WebUntis ab, damit keine Datei mit Schülernamen im Download-Ordner liegen bleibt, und speichert Dateien wie das Schulpaket.` |
| webRequest | `Erkennt, wann der WebUntis-Fehlzeitenbericht fertig ist und wann die IServ-Dateianmeldung abgeschlossen ist. Liest nur Adressen von Anfragen an WebUntis-Berichte und IServ-Dateien, keine Inhalte anderer Seiten.` |
| Hostberechtigungen | `Jede Schule hat eine eigene Adresse für IServ, WebUntis und LEB-online. Deshalb gelten die Rechte für Adressen mit /iserv/, /webdav/, /caldav/, *.webuntis.com und den Pfaden von LEB-online (/lernstandskontrolle/, /klassenbewertungen/, /zeugnisse/, /ile/, /berichtswesen/). Dort blendet der Helfer Kästen ein, holt Daten für die Startseite über die bestehende Anmeldung der Lehrkraft und füllt Formulare vor.` |

**Remote-Code:** Nein, ich verwende keinen Remote-Code.

**Datennutzung** (ankreuzen, was der Helfer verarbeitet):
- [x] Personenbezogene Daten (Namen von Schülerinnen und Schülern in der Kürzelliste)
- [x] Persönliche Kommunikation (IServ-Mails und Messenger)
- [x] Websiteinhalte (Stundenplan, Noten, Fehlzeiten aus den Schulsystemen)
- [ ] alles andere (Gesundheit, Finanzen, Authentifizierung, Standort, Webprotokoll, Nutzeraktivität): nicht ankreuzen

Alle drei Bestätigungen ankreuzen (kein Verkauf an Dritte, keine Nutzung für fremde Zwecke, keine Kreditwürdigkeit).

**Datenschutzerklärung (URL):** https://pllee1.github.io/schulassistenz/datenschutz.html

---

## Reiter „Vertrieb“ (Distribution)

- **Sichtbarkeit:** Nicht gelistet
- **Regionen:** Deutschland (oder alle; nicht gelistet ist er ohnehin nur über den Link zu finden)
- **Preis:** kostenlos

---

## Hinweis für die Prüfer (Feld „Test instructions“, falls angezeigt)

```
The extension is a dashboard for teachers in Germany. Most data comes from school systems (IServ, WebUntis, LEB-online) that require a school account, so these parts cannot be tested without one. Without an account you can: click the toolbar icon to open the start page (startseite/start.html), go through the guided setup (5 steps), open Werkzeuge > Pseudonymisierer and paste a text with names to see them replaced by codes. Nothing is sent to any server operated by the developer; there is none. No remote code is loaded.
```
