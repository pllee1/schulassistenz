---
name: "gefahrstoff-pruefen"
description: "Pflicht-Sicherheitsprüfung für jedes Experiment (schulassistenz): alle Edukte, Zwischen-, Haupt- und Nebenprodukte mit H-Sätzen, CMR und Tätigkeitsbeschränkungen (RiSU, DGUV) prüfen, Ersatzstoff suchen, Ergebniskasten fürs Lehrerblatt."
---

# Gefahrstoffprüfung für Experimente

Wird **immer** angewendet, bevor ein Experiment vorgeschlagen, geplant, ins Material gesetzt oder geprüft wird: Schüler- und Demonstrationsversuch, Praktikum, Egg-Race, Hausexperiment, Prüfungsexperiment (Abitur, Vorabitur), auch in einer Ideenskizze und auch dann, wenn die Lehrkraft den Versuch selbst nennt. Fächer: Chemie, Biologie, Physik, Naturwissenschaften, Sachunterricht, Technik, Kunst (Lösemittel, Lacke) und alle anderen, in denen mit Stoffen gearbeitet wird.

Aufgerufen von **unterricht-planen** (Schritt 0b, Stufe 1), **einheit-planen**, **pruefung-entwerfen** (praktischer Teil) und **material-gestalten** (Kasten im Lehrerblatt). Teil von **schulassistenz**: Bundesland, Schulform und Jahrgang kommen aus **schulprofil** und der Lerngruppe.

## Grundsatz

> **Kein Versuch wird genannt, bevor alle beteiligten Stoffe geprüft sind – nicht nur die Edukte.**

Anlass für diese Regel: Vorgeschlagen wurde die Oxidation von Ethanol am heißen Kupferoxid. Geprüft waren nur die Edukte; das Produkt Ethanal (Acetaldehyd) ist als Carc. 2 (H351) eingestuft. So etwas darf nicht passieren. Ein Versuch mit einem nicht geprüften Stoff ist ein Fehler, auch wenn er in einem Schulbuch steht.

Die Prüfung läuft intern **vollständig** ab, auch in der Kurzfassung einer Planung. Ausgegeben wird das Ergebnis immer: als Kasten „Gefahrstoffprüfung“ im Lehrerblatt bzw. in der Planungsübersicht, in Chat-Ideenskizzen als eine Zeile je Versuch („Gefahrstoffprüfung: alle Stoffe ohne CMR, Ersatz Ethanol → Propan-1-ol“).

## Schritt 1 – Stoffliste vollständig aufstellen

Für jeden Versuch die Reaktion(en) aufschreiben und daraus **alle** Stoffe ableiten, je mit Rolle:

| Rolle | Was dazugehört | Typische Falle |
|---|---|---|
| **Edukt** | Chemikalien, Lösungen (mit Konzentration), Indikatoren, Lösemittel, Katalysatoren | Indikator- oder Nachweislösung vergessen (Fehling, Schiff, Tollens, Lugol) |
| **Zwischenprodukt** | Stoffe, die im Versuch entstehen und weiterreagieren | Kupferoxid auf dem Netz, Radikale, Hydrolyseprodukte |
| **Hauptprodukt** | das, was der Versuch zeigen soll | das Produkt nicht geprüft (Ethanal!) |
| **Nebenprodukt** | Konkurrenzreaktion, Gase, Niederschläge | HCl-Gas, Cl₂, NO₂, SO₂, Methanol bei Umesterung |
| **Weiterreaktion** | Weiteroxidation, Zersetzung beim Erhitzen, Verbrennung, Reaktion mit Luft oder Wasser | Aldehyd → Carbonsäure; Polymer beim Erhitzen → Monomer; Pyrolyse |
| **Hilfsstoff und Abfall** | Reinigungsmittel, Neutralisation vor Entsorgung, Brennstoff | Brennspiritus mit Vergällungsmitteln |

Prüffragen für Vollständigkeit:
- Was entsteht, wenn der Versuch „zu weit“ läuft (zu lange erhitzt, Überschuss, falsche Reihenfolge)?
- Was entsteht bei der erwartbar häufigsten Schülerabweichung?
- Welche Stoffe enthält ein Gemisch oder Handelsprodukt (Brausetablette, Entkalker, Spiritus, Benzin, Lacke)? Sicherheitsdatenblatt des Produkts lesen.
- Bei biologischem Material: Gefahrstoffe in Fixier- und Färbemitteln (Formaldehyd, Methylenblau, Karbolfuchsin); bei Physik: Quecksilber, Blei, Gase, Laser- und Strahlenquellen gesondert nach RiSU prüfen.

## Schritt 2 – Jeden Stoff einstufen

Je Stoff ermitteln: **GHS-Piktogramme, Signalwort, H-Sätze (mit Kategorie), EUH-Sätze, Arbeitsplatzgrenzwert, Tätigkeitsbeschränkung Schule.** Quellen in dieser Reihenfolge, per Websuche:

1. **DEGINTU** (DGUV, Gefahrstoffinformationssystem für Schulen; enthält die Stoffliste zur DGUV Regel 113-018 = DGUV Information 213-098 mit der Spalte Tätigkeitsbeschränkungen): degintu.dguv.de
2. **GESTIS-Stoffdatenbank** (IFA): gestis.dguv.de – harmonisierte Einstufung nach CLP-Verordnung Anhang VI.
3. **Sicherheitsdatenblatt** des Lieferanten, den die Schule nutzt (z. B. Carl Roth, Merck/Sigma, Winlab). Weichen Lieferanten voneinander ab, **die strengere Einstufung übernehmen** und das vermerken.
4. Die Lehrkraft nennt eine eigene Quelle (D-GISS, Soester Liste, Gefahrstoffverzeichnis der Schule): diese hat Vorrang.

Einstufungen **nie aus dem Gedächtnis** übernehmen. Ist keine Quelle erreichbar, den Stoff mit „[Einstufung prüfen]“ markieren und den Versuch **nicht** als geprüft ausgeben.

## Schritt 3 – Bewerten

### Ausschluss (Versuch so nicht vorschlagen)
Ein Stoff mit einer dieser Eigenschaften, egal in welcher Rolle, egal in welcher Menge:

| Merkmal | H-Sätze | Schülerversuch | Lehrerversuch |
|---|---|---|---|
| CMR Kat. 1A/1B | H340, H350, H350i, H360 (alle Varianten) | **nie** | nur nach Ersatzstoffprüfung, wenn es keinen Ersatz gibt; geschlossenes System bzw. Abzug, Begründung im Kasten. Nie vorschlagen, wenn es eine Alternative gibt. |
| CMR Kat. 2 | H341, H351, H361 (alle Varianten) | **nie** (strenger als RiSU: Regel dieser Lehrkraft) | nur, wenn kein Ersatz möglich ist, mit Begründung; Ersatz immer zuerst anbieten |
| akut toxisch Kat. 1/2 | H300, H310, H330 | nie | nur nach Ersatzstoffprüfung, Abzug |
| explosiv | H200–H205, H240, H241 | nie | nur nach Ersatzstoffprüfung |
| Kl. 1–4 | alle Gefahrstoffe außer geringer Gefährdung (RiSU Tab. 3a), keine entzündbaren Flüssigkeiten | nie | – |
| Kl. 5–9 | zusätzlich H224, Druckgas mit Wasserstoff | nie | – |
| Stoffliste „-S“ | Tätigkeitsbeschränkung „kein Schülerversuch“ | nie | laut Stoffliste |

Die RiSU-Ausnahme „Produkte in quantitativ unbedeutenden Mengen“ (I-3.6.1) wird **nicht** von sich aus genutzt, um einen CMR-Stoff zu erlauben. Sie darf nur genannt werden, wenn die Lehrkraft ausdrücklich danach fragt, mit Hinweis, dass die Entscheidung bei ihr und der Gefährdungsbeurteilung liegt.

### Ersatz suchen (Pflicht bei Ausschluss und bei „ESP“)
Steht ein Ausschluss oder in der Stoffliste „ESP“ (Ersatzstoffprüfung, TRGS 600), zuerst einen gleichwertigen Ersatzversuch suchen und **ihn** vorschlagen; den Ausgangsversuch nur als „verworfen, weil …“ nennen. Der Ersatzversuch durchläuft die Prüfung von vorn (Schritt 1–3). Bewährte Beispiele:

| Statt | Problem | Ersatz |
|---|---|---|
| Ethanol am heißen Kupferoxid | Ethanal Carc. 2 (H351) | Propan-1-ol → Propanal; Propan-2-ol → Propanon |
| Methanol als Edukt oder Lösemittel | H301/H311/H331, H370 | Ethanol oder Propan-2-ol, je nach Reaktion (Produkte prüfen!) |
| Benzol, Toluol als Lösemittel | Carc. 1A bzw. Repr. 2 | Heptan, Cyclohexan (Produkte prüfen) |
| Kaliumdichromat (Alkoholtest, Oxidation) | Carc. 1B, Muta. 1B, Repr. 1B | Kaliumpermanganat verdünnt, Kupferoxid |
| Formaldehyd/Formalin (Fixieren, Aldehyd-Nachweis) | Carc. 1B, Muta. 2 | Aldehyd-Nachweis mit einem nicht-CMR-Aldehyd (z. B. Propanal, Glucose) und Fehling- bzw. Benedict-Probe; Fixieren mit Ethanol |
| Bleiverbindungen, Bleiakku offen | Repr. 1A | Modellakku mit Zink, Lehrerdemo mit geschlossenem Bleiakku |
| Tetrachlormethan, Chloroform | Carc. 2 (Chloroform auch Repr. 2) | Heptan, Cyclohexan |
| Hydrochinon (Entwickler) | Carc. 2, Muta. 2 | Ascorbinsäure-Entwickler |

Diese Tabelle ist ein Startpunkt, kein Freibrief: Jeder Ersatz wird für den konkreten Versuch neu geprüft.

### Gefährdung begrenzen (alle übrigen Stoffe)
Für jeden zugelassenen Stoff festlegen: Menge und Konzentration (so klein wie möglich), Schutz (Brille immer, Handschuhe, Abzug, Lüften, Zündquellen fern), Entsorgung (Behälter nach Stoffgruppe), Erste Hilfe bei Augen- oder Hautkontakt, wenn ätzend.

## Schritt 4 – Ergebnis ausgeben

### Kasten „Gefahrstoffprüfung“ im Lehrerblatt (Pflicht bei jedem Experiment)
Setzen mit `gefahrstoffpruefung(...)` aus `material-gestalten/skripte/klar.py` (Layout „Klar · Band“), im Lehrerblatt unter „Vorbereitung und Sicherheit“, vor der Ablauf-Tabelle oder direkt danach. In der HTML-Planungsübersicht von **unterricht-planen** steht derselbe Inhalt im Abschnitt „Vorbereitung“.

Inhalt, in dieser Reihenfolge:
1. **Ergebniszeile** (fett): „Kein Stoff ist CMR-eingestuft; Schülerversuch zulässig.“ bzw. „Lehrerversuch, weil …“ bzw. „Ersatz: … statt …, weil daraus … (Carc. 2) entstünde.“
2. **Tabelle** Stoff | Rolle (Edukt, Zwischen-, Haupt-, Nebenprodukt, Weiterreaktion) | GHS und H-Sätze | CMR? | Schutz und Entsorgung. Entstehende Stoffe mit „(entsteht)“ kennzeichnen. CMR-Spalte: „nein“ oder Kategorie in Rot.
3. **Quellenzeile**: Datum der Prüfung, Quellen je Stoff (DEGINTU, GESTIS, SDB mit Lieferant); abweichende Einstufungen und die übernommene strengere Fassung.
4. **Hinweis klein**: „Ersetzt nicht die Gefährdungsbeurteilung der Lehrkraft (RiSU I-0.2, GefStoffV § 6).“

Beispiel (Inhalt):

```
Gefahrstoffprüfung · geprüft 09.12.2026
Ergebnis: Kein Stoff ist CMR-eingestuft; Schülerversuch zulässig. Ethanol ersetzt durch Propan-1-ol, weil daraus Ethanal (Carc. 2, H351) entstünde.
Stoff                   Rolle            GHS · H-Sätze                         CMR   Schutz · Entsorgung
Propan-1-ol             Edukt            GHS02, 05, 07 · H225, H318, H336      nein  Brille, keine Zündquelle · organisch halogenfrei
Kupfer(II)-oxid         Zwischenprodukt  GHS07, 09 · H302, H410                nein  Röllchen einsammeln
Propanal (entsteht)     Hauptprodukt     GHS02, 05, 07 · H225, H302, H315 …    nein  kleinste Mengen, lüften/Abzug
Propansäure (Spuren)    Weiteroxidation  GHS02, 05, 07 · H226, H314, H335      nein  lüften
Quellen: GESTIS; SDB Carl Roth, Merck (Propanal: strengere Einstufung H318 übernommen).
Ersetzt nicht die Gefährdungsbeurteilung der Lehrkraft.
```

### Auf dem Schülerblatt
Nur die Sicherheitszeile (`sicherheit(...)`, rot): Schutzmaßnahmen und Entsorgung in Schülersprache, keine H-Satz-Liste. Bei entstehenden Stoffen mit Gefahr einen Satz („Es entsteht ein reizendes Gas: nicht direkt riechen, Fenster auf.“).

### Im Chat
Höchstens eine Zeile je Versuch. Wurde ein Versuch verworfen oder ersetzt, das **immer** sagen („Ethanol-Variante verworfen: Ethanal ist Carc. 2“), damit die Lehrkraft es nicht selbst wieder einführt.

## Schritt 5 – Selbstkontrolle vor der Ausgabe

- [ ] Reaktionsgleichung(en) aufgeschrieben, auch Neben- und Weiterreaktionen?
- [ ] Jeder Stoff aus Schritt 1 hat eine Zeile mit Quelle?
- [ ] Kein Stoff mit H340/341/350/351/360/361 (alle Varianten) im Schülerversuch?
- [ ] Tätigkeitsbeschränkungen der Stoffliste und Jahrgangsgrenzen der RiSU beachtet?
- [ ] Bei Ausschluss: Ersatzversuch gesucht, geprüft und vorgeschlagen?
- [ ] Kasten im Lehrerblatt, Sicherheitszeile auf dem Schülerblatt, Entsorgung genannt?
- [ ] Unsicheres mit „[prüfen]“ markiert und nicht als geprüft ausgegeben?

Fällt ein Punkt durch, wird der Versuch nicht ausgegeben, bis er behoben ist.

## Rahmen und Grenzen

- **RiSU** (KMK, Richtlinie zur Sicherheit im Unterricht, Fassung vom 21.09.2023): I-3.2 (Gefährdungsbeurteilung, Gefahrstoffverzeichnis, Ersatzstoffprüfung), I-3.6 (Tätigkeitsbeschränkungen, Tab. 3a/3b). Einige Länder haben eigene Fassungen (z. B. RISU-NRW, Gefahrstoffe-Schule Baden-Württemberg): Bundesland aus dem Profil nehmen und die Landesfassung nachschlagen.
- **DGUV Regel 113-018** „Unterricht in Schulen mit gefährlichen Stoffen“ und Stoffliste (DGUV Information 213-098, in DEGINTU).
- **GefStoffV** und **TRGS 600** (Substitution).
- Der Skill liefert eine Vorprüfung als Entwurf. Die **Gefährdungsbeurteilung** (dokumentiert, vor Beginn der Tätigkeit) und die Entscheidung bleiben bei der Lehrkraft; das steht klein im Kasten.
- Bestand: Ob die Stoffe in der Sammlung vorhanden sind, ist eine eigene Frage ([Bestand prüfen]); bei Bestellungen dieselbe Prüfung für die bestellten Stoffe.
