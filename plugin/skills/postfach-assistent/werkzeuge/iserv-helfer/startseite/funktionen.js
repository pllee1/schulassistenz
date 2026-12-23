/* Schulassistenz-Startseite · Alle Funktionen finden (ab Helfer 0.66, Pauls Wunsch 23.12.2026: „ich finde Funktionen häufig nicht“)
   Ein Verzeichnis aller Funktionen, auch der Knöpfe innerhalb der Reiter und der Kästen in LEB-online, WebUntis und IServ.
   Daraus speisen sich
   - die Suche oben (findet jede Funktion, auch mit Tippfehler, und sagt, wo sie steht),
   - „Werkzeuge“: erst „Was hast du vor?“ mit neun Bereichen, dann je Bereich „Im Helfer“, „In LEB-online, WebUntis, IServ“ und „Mit KI“,
   - „Nach LEB-online“ im Kopf der Lerngruppe (Auswahl der Wege).
   Ein Klick führt an die Stelle und hebt den Knopf kurz hervor, damit man ihn beim nächsten Mal selbst findet.
   NEUE FUNKTION? Hier einen Eintrag ergänzen (pruefung/beispiele/funktionen.mjs prüft, ob jede Stelle noch existiert).

   Felder: id · titel · kurz · bereich (wie BEREICHE) · stichworte · dazu genau eine Stelle:
     reiter+sel   Reiter der Lerngruppe und Knopf darin (klasse:true = eigene Klasse statt zuletzt gewählter Gruppe)
     heute        Element auf „Heute“          einst   Element unter ⚙
     seite+weg    Kasten auf einer fremden Seite: Schritte dorthin
     live:true    in der Live-Beobachtung (weg = was dort anzuklicken ist); schalter = Element unter ⚙, das dafür an sein muss
     tun          eigene Aktion (öffnet die Funktion direkt), wo = Ortsangabe
     fehlt        Satz, wenn die Stelle gerade nicht zu sehen ist
   Läuft nach raumzeit.js usw. und vor ansicht.js. */
(function(){
"use strict";
const BEREICHE=[
  ["planen","Unterricht planen","#8fb3e8","Stunde, Einheit, Exkursion, Woche, Themenliste"],
  ["material","Material","#c6a0e8","Arbeitsblatt, Plakat, Material suchen und ablegen"],
  ["stunde","In der Stunde & fördern","#8fcf9f","Live-Beobachtung, Lehrstoff, Abwesende, Lernpläne, ILE"],
  ["pruefen","Noten & Prüfungen","#e9b65f","Noten eintragen, Klausuren, Noten nach LEB-online"],
  ["zeugnis","Zeugnis & Konferenz","#e9786a","Zeugnisnoten, AV und SV, Konferenz-Mappe, Abschluss"],
  ["fehlzeiten","Fehlzeiten","#e8a07a","Ampel, Krankmeldungen, Fristen, Fehltage fürs Zeugnis"],
  ["eltern","Eltern & Post","#7fd1c7","Gespräche, Briefe, Mails, Raum und Termin"],
  ["klassen","Lerngruppen & Namen","#d9c58a","Lerngruppen anlegen, Namen und Kürzel, Listen, Formulare"],
  ["organisieren","Kalender & Einrichtung","#b5aa9b","Termine, Stundenplan, Sicherung, Schalter, Ordner"]];
const SEITE={leb:"LEB-online",webuntis:"WebUntis",iserv:"IServ"};
const REITERNAME={akten:"Akten",noten:"Noten",fehlzeiten:"Fehlzeiten",stoff:"Stoff & Themen",konferenz:"Konferenz",namen:"Namen & Kürzel"};
const NACH_DATEN="Der Knopf erscheint hier, sobald Daten geholt sind.";
const NUR_NOTEN="Bei Kursen mit Punkten 0–15 gibt es diesen Weg nach LEB-online nicht.";
const KB="Klassenbewertungen › deine Klasse › Schüler";
const F=[
  // Unterricht planen
  {id:"f-themen",titel:"Themenliste des Kurses",kurz:"Was habe ich wann unterrichtet? Aus dem Klassenbuch in WebUntis, auch zum Drucken",bereich:"planen",reiter:"stoff",sel:"[data-st=themen]",vor:()=>store.set("st-sicht","themen"),stichworte:"lehrstoff stoff themen liste klassenbuch unterrichtsinhalt nachweis drucken"},
  {id:"f-woche",titel:"Wochenansicht mit Stundenplan",kurz:"Stunden, Termine, Klassenarbeiten; mit ‹ › blättern",bereich:"planen",heute:"#woche-sec",stichworte:"stundenplan woche kalenderwoche vertretung raum"},
  // In der Stunde
  {id:"f-live",titel:"Live-Beobachtung",kurz:"Mitarbeit, Verhalten, Noten und Fehlen während der Stunde festhalten",bereich:"stunde",live:true,weg:["In der Zeile des Kindes das Symbol oder die Note antippen.","Am Ende „Stunde beenden“ und „Freigeben und in Akten speichern“."],stichworte:"mitarbeit mündlich beobachten stunde notizen av sv arbeitsverhalten sozialverhalten note raster"},
  {id:"f-live-sitzplan",titel:"Sitzplan",kurz:"Plätze anordnen und als Raster zeigen",bereich:"stunde",live:true,weg:["Oben „Als Raster“ wählen.","„Sitzplan anordnen“ klicken, dann ein Kind und den neuen Platz antippen."],stichworte:"sitzordnung plätze raster anordnen"},
  {id:"f-live-anwesend",titel:"Fehlen und Verspätung notieren",kurz:"krank, fehlt oder zu spät beim Kind antippen",bereich:"stunde",live:true,weg:["In der Zeile des Kindes „krank“, „fehlt“ oder „zu spät“ antippen."],stichworte:"anwesenheit abwesend verspätung zu spät fehlt krank kontrolle"},
  {id:"f-live-stoff",titel:"Lehrstoff in WebUntis eintragen",kurz:"Aus der Live-Beobachtung, mit Vorschau",bereich:"stunde",live:true,schalter:"#wu-stoff-an",weg:["Oben „Lehrstoff“ klicken, Text eingeben, Vorschau ansehen.","„Jetzt in WebUntis eintragen“ schreibt ihn ins Klassenbuch."],stichworte:"klassenbuch webuntis unterrichtsinhalt stoff thema eintragen"},
  {id:"f-live-abw",titel:"Abwesende in WebUntis eintragen",kurz:"Als krank oder fehlt Markierte ins Klassenbuch, mit Vorschau",bereich:"stunde",live:true,schalter:"#wu-abw-an",weg:["Kinder als „krank“ oder „fehlt“ markieren.","Oben „Abwesende“ klicken und die Vorschau bestätigen."],stichworte:"klassenbuch webuntis anwesenheit fehlen krank eintragen"},
  {id:"f-live-spaet",titel:"Verspätung sofort in WebUntis",kurz:"Trägt „zu spät“ gleich ins Klassenbuch ein (Schalter)",bereich:"stunde",live:true,schalter:"#wu-spaet-an",weg:["Beim Kind „zu spät“ antippen und die Minuten speichern. Der Helfer trägt es sofort ein, ohne Vorschau."],stichworte:"klassenbuch webuntis zu spät minuten"},
  {id:"f-verpasst",titel:"Verpasster Stoff je Kind",kurz:"Was hat ein Kind in seinen Fehlstunden verpasst, mit Hausaufgaben",bereich:"stunde",reiter:"stoff",sel:"[data-st=verpasst]",vor:()=>store.set("st-sicht","verpasst"),stichworte:"nachholen fehlen krank hausaufgaben stoff versäumt"},
  {id:"f-akte",titel:"Akte eines Kindes öffnen",kurz:"Noten, Beobachtungen, Vereinbarungen und offene Punkte lesen",bereich:"stunde",reiter:"akten",sel:"#kids",stichworte:"schülerakte lernstandsakte lernstand kind schüler kürzel"},
  {id:"f-ile-vormerken",titel:"ILE PLUS: Eintrag vormerken",kurz:"Aktennotiz, Fördermaßnahme, ILE, Gespräch, Nachteilsausgleich",bereich:"stunde",reiter:"akten",sel:"#akte-ile",schalter:"#ile-an",fehlt:"Zuerst ein Kürzel anklicken, dann steht unter der Akte „ILE+ vormerken“. Dafür muss unter ⚙ „ILE PLUS im Helfer“ an sein.",stichworte:"ile aktennotiz fördermaßnahme förderung nachteilsausgleich tutorengespräch leb"},
  {id:"f-ile-leb",titel:"ILE PLUS: Formulare ausfüllen lassen",kurz:"Füllt die sechs Anlegen-Formulare aus deinen Vormerkungen",bereich:"stunde",seite:"leb",schalter:"#ile-an",weg:["ILE PLUS › Klasse › Kind öffnen.","Im Kasten „ILE PLUS“ das Formular wählen, „Ins Formular füllen“ klicken, prüfen und selbst speichern."],stichworte:"ile aktennotiz fördermaßnahme details tutorengespräch nachteilsausgleich"},
  // Noten & Prüfungen
  {id:"f-noten-neu",titel:"Note eintragen oder korrigieren",kurz:"Einzelne Note oder eine Klausur für alle Kinder",bereich:"pruefen",reiter:"noten",sel:"#n-bearb",stichworte:"noten eintragen korrigieren streichen klausur klassenarbeit test für alle notenliste ändern bearbeiten"},
  {id:"f-noten-leb",titel:"Noten nach LEB-online übertragen",kurz:"Klausur, Test oder Mitarbeit als Leistungsüberprüfung",bereich:"pruefen",wo:g=>`Lerngruppen › ${g} › Nach LEB-online`,tun:g=>zeigeNoten(g,{leb:store.get("leb-quelle-"+g,null)}),pruef:"#lg-leb",brauchtGruppe:true,stichworte:"leb leistungsüberprüfung noten plus klassenarbeit klausur mitarbeit quartalsnote mündlich eintragen übertragen"},
  {id:"f-abgleich",titel:"Noten mit LEB-online vergleichen",kurz:"Zeigt nur, was in Akten und LEB-online verschieden ist",bereich:"pruefen",reiter:"noten",sel:".n-abgl,.n-abgl-leer",fehlt:"Der Vergleich erscheint über der Tabelle, sobald du in LEB-online einmal die Leistungsüberprüfungen dieser Gruppe geöffnet hast. "+NUR_NOTEN,stichworte:"abgleich abweichung leb unterschied kontrolle prüfen"},
  {id:"f-gewichtung",titel:"Gewichtung und Skala einstellen",kurz:"Mündlich/schriftlich, Noten 1–6 oder Punkte 0–15",bereich:"pruefen",reiter:"noten",sel:"#n-gew",stichworte:"gewichtung prozent mündlich schriftlich skala notenpunkte oberstufe punkte 60 40"},
  {id:"f-noten-druck",titel:"Notenliste drucken",kurz:"Übersicht der Lerngruppe auf Papier oder als PDF",bereich:"pruefen",reiter:"noten",sel:"#n-druck",stichworte:"drucken pdf noteneinsicht liste"},
  {id:"f-pruefungen",titel:"Anstehende Klassenarbeiten",kurz:"Prüfungen deiner Lerngruppen aus WebUntis oder IServ",bereich:"pruefen",heute:"#untis",schalter:"#wu-schalter",fehlt:"Dafür unter ⚙ bei „WebUntis direkt lesen“ den Schalter „Prüfungen“ einschalten.",stichworte:"klausurplan klassenarbeiten termine prüfungen klausuren webuntis iserv"},
  {id:"f-schluessel",titel:"Notenschlüssel in LEB-online eintragen",kurz:"Prozentgrenzen aus deinem Profil in die Noteneinteilung",bereich:"pruefen",seite:"leb",weg:["Noten PLUS › Leistungsüberprüfung › Noteneinteilung öffnen.","Im Kasten „Notenschlüssel“ auf „In die Noteneinteilung eintragen“ klicken und selbst speichern."],stichworte:"notenschlüssel prozent bewertungsschlüssel noteneinteilung grenzen"},
  // Zeugnis & Konferenz
  {id:"f-zg-leb",titel:"Zeugnis nach LEB: Note, AV und SV",kurz:"Für dein Fach. Vorschlag aus den Akten, je Kind änderbar",bereich:"zeugnis",wo:g=>`Lerngruppen › ${g} › Noten › Zeugnis nach LEB`,tun:g=>zeigeNoten(g,{zg:true}),pruef:"#n-zg",brauchtGruppe:true,stichworte:"zeugnisnote zeugnisnoten arbeitsverhalten sozialverhalten av sv av/sv leb eintragen übertragen noteneingabe fachlehrer"},
  {id:"f-zg-fuellen",titel:"Zeugnisnoten, AV und SV ins Formular füllen",kurz:"Zweiter Schritt nach „Für LEB-online bereitlegen“",bereich:"zeugnis",seite:"leb",weg:["Vorher auf der Startseite „Zeugnis nach LEB“ öffnen und „Für LEB-online bereitlegen“ klicken.","In LEB-online Zeugnisse › Bewerten › Noteneingabe deines Fachs öffnen.","Im Kasten „Zeugnisnoten vorausfüllen“ auf „Ins Formular füllen“ klicken, prüfen und selbst speichern."],stichworte:"zeugnis arbeitsverhalten sozialverhalten av sv noteneingabe kurserwartung begründung notensprung eintragen"},
  {id:"f-kb-asv",titel:"AV und SV der Klasse mit Bemerkung",kurz:"Für die Klassenleitung: Stufen und Textbausteine in die Klassenbewertung",bereich:"zeugnis",seite:"leb",weg:["Vorher mit KI den Auftrag „Arbeits- und Sozialverhalten“ starten und die Liste am Ende kopieren.","In LEB-online "+KB+" › Kind öffnen.","Im Kasten die Liste einfügen, „Ins Formular füllen“ klicken, prüfen und selbst speichern."],stichworte:"arbeitsverhalten sozialverhalten av sv bemerkung zeugnisbemerkung klassenbewertung textbaustein klassenlehrer tutor eintragen leb"},
  {id:"f-wer",titel:"Wer hat schon Zeugnisnoten eingetragen?",kurz:"Zählt je Fach die fehlenden Noten deiner Klasse, mit Erinnerungstext",bereich:"zeugnis",seite:"leb",weg:[KB+" öffnen.","Im Kasten „Zeugnisnoten der Klasse“ auf „Wer hat schon eingetragen?“ klicken."],stichworte:"fehlende noten kollegen fachlehrer erinnerung vollständig eingetragen av sv"},
  {id:"f-konf-sammeln",titel:"Daten für die Konferenz sammeln",kurz:"Holt Noten, Kurse, AV/SV und Berichte aller Fächer auf einmal",bereich:"zeugnis",seite:"leb",weg:[KB+" öffnen.","Im Kasten „Konferenz-Mappe“ auf „Für die Konferenz-Mappe sammeln“ klicken.","Danach auf der Startseite den Reiter „Konferenz“ öffnen."],stichworte:"sammler konferenz leb noten aller fächer lernstandskontrolle niveaustufen"},
  {id:"f-kurslisten",titel:"Kurslisten holen",kurz:"Wer ist in welchem E- oder G-Kurs?",bereich:"zeugnis",seite:"leb",weg:["Berichtswesen › Kursliste öffnen und den Jahrgang wählen.","Im Kasten „Kurslisten holen“ auf „Angehakte Kurslisten holen“ klicken."],stichworte:"kursliste e-kurs g-kurs erweiterungskurs grundkurs niveau"},
  {id:"f-folie",titel:"Schülerfolie je Kind",kurz:"Für Konferenz oder Elterngespräch, mit Vollbild und Druck",bereich:"zeugnis",reiter:"konferenz",klasse:true,sel:"#kf-folie",fehlt:NACH_DATEN,stichworte:"folie folien präsentation beamer vollbild kind konferenz elterngespräch notiz"},
  {id:"f-verlauf",titel:"Zeugnisverlauf und Notensprünge",kurz:"Vergleich mit den letzten Zeugnissen",bereich:"zeugnis",reiter:"konferenz",klasse:true,sel:".kf-verlauf",fehlt:"Erscheint, wenn frühere Zeugnisse geholt sind. Wie das geht, steht in der Mappe unter „Sind alle Daten da?“.",stichworte:"notensprung verlauf früheres zeugnis vergleich halbjahr"},
  {id:"f-konf-export",titel:"Konferenz-Mappe mit Namen exportieren",kurz:"Tabelle als Datei, bleibt auf deinem Rechner",bereich:"zeugnis",reiter:"konferenz",klasse:true,sel:"#kf-export",fehlt:NACH_DATEN,stichworte:"excel export tabelle namen tischvorlage"},
  // Fehlzeiten
  {id:"f-fz-holen",titel:"Fehlzeiten aus WebUntis holen",kurz:"Für die Klasse oder einen Kurs, ohne Datei",bereich:"fehlzeiten",reiter:"fehlzeiten",sel:"#fz-holen",stichworte:"abwesenheiten fehlstunden webuntis aktualisieren einlesen"},
  {id:"f-fz-iserv",titel:"Fehlzeiten aus dem IServ-Klassenbuch",kurz:"Für Schulen ohne WebUntis",bereich:"fehlzeiten",reiter:"fehlzeiten",sel:"#fz-kb",stichworte:"iserv klassenbuch abwesenheiten export"},
  {id:"f-fz-krank",titel:"Krankmeldungen mit WebUntis abgleichen",kurz:"Krankgemeldet, aber noch nicht entschuldigt",bereich:"fehlzeiten",reiter:"fehlzeiten",sel:"[data-klapp-fz=fz-km-offen]",fehlt:NACH_DATEN,stichworte:"krank krankmeldung entschuldigung dieschulapp iserv"},
  {id:"f-fz-frist",titel:"Fristwächter",kurz:"Welche Entschuldigung läuft in den nächsten Tagen ab?",bereich:"fehlzeiten",reiter:"fehlzeiten",sel:"[data-klapp-fz=fz-frist-offen]",fehlt:NACH_DATEN,stichworte:"frist entschuldigung ablauf offen"},
  {id:"f-fz-zeugnis",titel:"Fehltage fürs Zeugnis nach LEB-online",kurz:"Fehltage und unentschuldigte Tage bereitlegen",bereich:"fehlzeiten",auch:["zeugnis"],reiter:"fehlzeiten",sel:"[data-klapp-fz=fz-zeugnis-offen]",vor:()=>store.set("fz-zeugnis-offen",true),fehlt:NACH_DATEN,stichworte:"fehltage zeugnis leb klassenbewertung unentschuldigt eintragen"},
  {id:"f-fz-fuellen",titel:"Fehltage ins Zeugnis füllen",kurz:"Zweiter Schritt nach „Für LEB-online bereitlegen“",bereich:"fehlzeiten",seite:"leb",weg:["Vorher in der Fehlzeiten-Ampel bei „Fehltage fürs Zeugnis“ auf „Für LEB-online bereitlegen“ klicken.","In LEB-online "+KB+" öffnen, dann ein Kind.","Der Helfer füllt die Fehltage aus, du speicherst."],stichworte:"fehltage zeugnis klassenbewertung unentschuldigt eintragen"},
  {id:"f-fz-monate",titel:"Fehlstunden je Monat",kurz:"Monatsübersicht mit Verspätungen",bereich:"fehlzeiten",reiter:"fehlzeiten",sel:".fz-monate",fehlt:NACH_DATEN,stichworte:"monat monatsübersicht verspätungen statistik"},
  {id:"f-fz-regeln",titel:"Fehlzeiten-Regeln anpassen",kurz:"Schwelle, Frist und welche Gründe als entschuldigt zählen",bereich:"fehlzeiten",reiter:"fehlzeiten",sel:".fz-regeln:not([data-klapp-fz])",stichworte:"regeln schwelle frist entschuldigt telefonisch gründe einstellung"},
  {id:"f-fz-akten",titel:"Fehlzeiten in die Akten übernehmen",kurz:"Summen je Kind in die Lernstandsakte",bereich:"fehlzeiten",reiter:"fehlzeiten",sel:"#fz-akten",fehlt:NACH_DATEN,stichworte:"akte vermerk summe eltern informiert"},
  // Eltern & Post
  {id:"f-mails",titel:"Ungelesene Mails auf „Heute“",kurz:"Lesen, als gelesen abhaken, in IServ antworten",bereich:"eltern",heute:"#iservk",schalter:"#is-schalter",fehlt:"Dafür unter ⚙ bei „IServ direkt lesen“ den Schalter „Ungelesene Mails“ einschalten.",stichworte:"mail email posteingang iserv ungelesen krankmeldungen anträge"},
  {id:"f-mail-kasten",titel:"Mails mit Kürzeln an die KI geben",kurz:"Eine oder mehrere Mails, Messenger, Antwort einsetzen",bereich:"eltern",seite:"iserv",weg:["In IServ die Mail oder den Messenger öffnen.","Im Kasten des Helfers wählen, was du brauchst. Namen werden vorher durch Kürzel ersetzt."],stichworte:"mail email messenger pseudonymisieren antwort einsetzen iserv"},
  // Lerngruppen & Namen, Kalender & Einrichtung
  {id:"f-klasse",titel:"Meine Klasse festlegen",kurz:"Für Klassenleitung und Tutoren",bereich:"klassen",einst:"#einst-klasse-sec",stichworte:"klassenleitung tutor klassenlehrer 10d"},
  {id:"f-namen",titel:"Namen eintragen oder ändern",kurz:"Kürzelliste der Lerngruppe. Doppelklick auf einen Namen geht auch überall sonst",bereich:"klassen",reiter:"namen",sel:"#kl-tab",stichworte:"kürzelliste namensliste vorname nachname umbenennen excel"},
  {id:"f-kurs-abgleich",titel:"Zu- und Abgänge im Kurs prüfen",kurz:"Lerngruppe mit WebUntis abgleichen",bereich:"klassen",reiter:"namen",sel:"#kw-ab",fehlt:"Der Knopf „Mit WebUntis abgleichen“ erscheint, wenn der Helfer WebUntis kennt.",stichworte:"kursliste neue schüler abgang zugang wechsel webuntis abgleichen"},
  {id:"f-verkn",titel:"Kürzel verknüpfen",kurz:"Dasselbe Kind in mehreren Lerngruppen verbinden",bereich:"klassen",reiter:"namen",sel:"#lgx-verkn",klick:true,fehlt:"Dafür braucht es mindestens zwei Lerngruppen.",stichworte:"dasselbe kind mehrere kurse verbinden alle fächer"},
  {id:"f-codes",titel:"Codes auf Klassenarbeiten zuordnen",kurz:"Schüler-Codes den Kürzeln zuordnen",bereich:"klassen",reiter:"namen",sel:"#lgx-code",klick:true,stichworte:"code zuordnung klassenarbeit korrektur anonym"},
  {id:"f-nachschlagen",titel:"Kürzel nachschlagen",kurz:"Welcher Name gehört zu welchem Kürzel?",bereich:"klassen",reiter:"namen",sel:"#lgx-nach",klick:true,stichworte:"name suchen kürzel wer ist"},
  {id:"f-kal",titel:"Monatskalender",kurz:"Alle Termine, Filter, eigenen Termin eintragen",bereich:"organisieren",heute:"#w-kal",vor:()=>{if($("#kal-sec").hidden)$("#w-kal").click()},stichworte:"kalender monat termin eintragen filter outlook"},
  {id:"f-termine",titel:"Alle Termine und Fristen",kurz:"Liste der erkannten Termine mit nächstem Schritt",bereich:"organisieren",wo:()=>"Heute › Als Nächstes › Alle Termine ansehen",tun:()=>saErkennung.zeigen(),stichworte:"als nächstes fristen termine notenschluss bewertungsstopp"},
  {id:"f-plan",titel:"Stundenplan einrichten",kurz:"Aus WebUntis lesen oder per Link",bereich:"organisieren",einst:"#einst-kal",stichworte:"stundenplan ical link webuntis"},
  {id:"f-quellen",titel:"Kalender hinzufügen oder filtern",kurz:"IServ, Schulkalender, eigene",bereich:"organisieren",einst:"#einst-kal",stichworte:"kalender quelle ical iserv outlook"},
  {id:"f-wu",titel:"WebUntis-Kasten ein- und ausschalten",kurz:"Vertretungen, Prüfungen, Hausaufgaben, offene Klassenbuch-Stunden",bereich:"organisieren",einst:"#wu-einst",stichworte:"webuntis schalter vertretung entfall prüfungen hausaufgaben offene stunden klassenbuch lehrstoff abwesende"},
  {id:"f-offen",titel:"Offene Klassenbuch-Stunden",kurz:"Wo fehlen Lehrstoff oder Anwesenheit? Ganzes Schuljahr",bereich:"organisieren",heute:"#untis",schalter:"#wu-schalter",fehlt:"Dafür unter ⚙ bei „WebUntis direkt lesen“ den Schalter „Offene Klassenbuch-Stunden“ einschalten.",stichworte:"klassenbuch lehrstoff fehlt anwesenheit offen webuntis nachtragen"},
  {id:"f-is",titel:"IServ-Kasten ein- und ausschalten",kurz:"Ungelesene Mails, Krankmeldungen, Anträge",bereich:"organisieren",einst:"#is-einst",stichworte:"iserv schalter mails krankmeldungen anträge"},
  {id:"f-ile-an",titel:"ILE PLUS ein- und ausschalten",kurz:"Alles rund um ILE PLUS (Testphase)",bereich:"organisieren",einst:"#ile-einst",stichworte:"ile schalter testphase"},
  {id:"f-ordner",titel:"Datenordner wählen oder neu einlesen",kurz:"Wenn Akten fehlen oder veraltet sind",bereich:"organisieren",einst:"#einst-daten",stichworte:"ordner verbinden akten fehlen neu laden einlesen onedrive"},
  {id:"f-einr",titel:"Geführte Einrichtung",kurz:"Schritt für Schritt, auch für Kolleginnen und Kollegen",bereich:"organisieren",wo:()=>"⚙ › Geführte Einrichtung",tun:()=>saAnsicht.geheZu("einrichten"),stichworte:"einrichten neuer pc assistent schulpaket kollegin"},
  {id:"f-optionen",titel:"Helfer-Einstellungen",kurz:"Kürzel für Kolleginnen und Kollegen, Anmeldung, Test",bereich:"organisieren",einst:"#einst-bed",stichworte:"optionen kollegen kürzel p1 einstellungen tastatur"},
  {id:"f-kompetenz",titel:"Kompetenzraster aus LEB-online speichern",kurz:"Als Excel fürs Materiallager",bereich:"material",seite:"leb",weg:["Berichtswesen › Kompetenzen öffnen.","Im Kasten „Kompetenzraster“ auf „Als Excel speichern“ klicken."],stichworte:"kompetenzen raster excel leb"}
];
/* Vorhandene Kacheln, die eine Stelle im Helfer öffnen: Ort und Bereich ergänzen (Texte bleiben in kacheln.js) */
const ORT={notenuebersicht:g=>`Lerngruppen › ${g} › Noten`,"fehlzeiten-ampel":g=>`Lerngruppen › ${g} › Fehlzeiten`,"konferenz-mappe":()=>`Lerngruppen › ${klasseId()||"deine Klasse"} › Konferenz`,"lerngruppe-neu":()=>"Lerngruppen › + Neue Lerngruppe",sicherung:()=>"⚙ › Schülerdaten",
  kuerzelliste:()=>"⚙ › Dateien und Ordner","akten-ordner":()=>"⚙ › Dateien und Ordner",ausgaben:()=>"⚙ › Dateien und Ordner",profil:()=>"⚙ › Dateien und Ordner",helfer:()=>"⚙ › Dateien und Ordner"};
const BEREICH_ID={"beob-nachtrag":"stunde","beob-bogen":"stunde",akte:"stunde","zeugnis-noten":"zeugnis","zeugnis-asv":"zeugnis","zeugnis-leb":"zeugnis",konferenz:"zeugnis","konferenz-mappe":"zeugnis","abschluss-check":"zeugnis",bericht:"zeugnis",fehlzeiten:"fehlzeiten","fehlzeiten-ampel":"fehlzeiten",dokument:"stunde",
  "lerngruppe-neu":"klassen",kuerzelliste:"klassen","akten-ordner":"klassen",pseudonymisierer:"klassen",liste:"klassen",formular:"klassen"};
const HINTEN=new Set(["kuerzelliste","akten-ordner","ausgaben","profil","helfer","profil-aendern"]);   // Ordner und Dateien stehen am Ende ihres Bereichs
const BEREICH_VON={planen:"planen",selbst:"planen",material:"material",unterricht:"stunde",bewerten:"pruefen",kommunizieren:"eltern"};
const bereichVon=k=>k.fnk?k.bereich:BEREICH_ID[k.id]||BEREICH_VON[k.bereich]||"organisieren";
const imBereich=(k,b)=>bereichVon(k)===b||(k.auch||[]).includes(b);
const art=k=>k.seite?"seite":k.typ==="lokal"?"helfer":"ki";
F.forEach(f=>{f.typ="lokal";f.fnk=true;f.ziel="funktion:"+f.id;if(!ALLE.some(k=>k.id===f.id))ALLE.push(f)});

const klasseId=()=>{const m=window.saKlasse&&saKlasse.meine();return m&&m.id||""};
const gruppeId=k=>{const da=id=>id&&ordner.gruppen.some(g=>g.id===id);const l=store.get("letzte-gruppe","");return k&&k.klasse&&da(klasseId())?klasseId():da(l)?l:(ordner.gruppen[0]||{}).id||""};
function ort(k){
  const g=gruppeId(k)||"Lerngruppe";
  if(k.wo)return k.wo(g);if(ORT[k.id])return ORT[k.id](g);
  if(k.reiter)return `Lerngruppen › ${g} › ${REITERNAME[k.reiter]}`;
  if(k.heute)return k.heute==="#untis"?"Heute › WebUntis":k.heute==="#iservk"?"Heute › IServ":"Heute";
  if(k.einst)return "⚙ Einrichtung & Daten";
  if(k.live)return `Lerngruppen › ${g} › ● Live-Beobachtung`;
  if(k.seite)return `In ${SEITE[k.seite]}`;
  return "";
}

/* ---------- Hinführen: Stelle öffnen, in Sicht holen, kurz hervorheben ---------- */
let lauf=0;
async function hervorheben(sel,k){
  const nr=++lauf;document.querySelectorAll(".sa-finde").forEach(x=>x.classList.remove("sa-finde"));
  let el=null;
  for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,100));if(nr!==lauf)return false;
    el=[...document.querySelectorAll(sel)].find(x=>{for(let d=x.parentElement&&x.parentElement.closest("details");d;d=d.parentElement&&d.parentElement.closest("details"))d.open=true;const zu=x.closest(".klappbar.zu");if(zu){const t=zu.querySelector(".klapp-t");if(t&&x!==t)t.click()}return x.getClientRects().length});
    if(el&&i>1)break}   // kurz warten, bis der Reiter fertig gezeichnet ist
  if(!el){if(k&&k.fehlt)saAnsicht.toast(k.fehlt);return false}
  if(k&&k.klick){el.click();return true}
  if(el.tagName==="DETAILS")el.open=true;
  const ziel=el.matches("input[type=checkbox]")?el.closest("label")||el:el;
  ziel.scrollIntoView({block:ziel.getBoundingClientRect().height>innerHeight*.6?"start":"center",behavior:"smooth"});
  ziel.classList.add("sa-finde");
  const f=el.matches("button,input,select,a,summary")?el:el.querySelector("summary,button,input,select,a");if(f)f.focus({preventScroll:true});
  setTimeout(()=>ziel.classList.remove("sa-finde"),4500);return true;
}
async function hin(k){
  const slot=$("#panel-slot"),q=$("#q");if(q.value){q.value="";render()}
  if(k.live||k.seite)return wegZeigen(k);
  if(k.heute||k.einst){if(k.vor&&k.einst)k.vor();saAnsicht.geheZu(k.heute?"heute":"einstellungen");if(k.vor&&k.heute)setTimeout(k.vor,80);return hervorheben(k.heute||k.einst,k)}
  const g=gruppeId(k);
  if((k.reiter||k.brauchtGruppe)&&!g){saAnsicht.geheZu("gruppen");saAnsicht.toast("Dafür brauchst du zuerst eine Lerngruppe. Links verbindest du den Datenordner oder legst eine an.");return}
  if(k.tun){await k.tun(g);if(k.pruef==="#n-zg"||k.id==="f-noten-leb"){const da=await hervorheben("#lg-inhalt .n-edit",null);if(!da)saAnsicht.toast(NUR_NOTEN)}return}
  if(k.vor)k.vor();slot.innerHTML="";saAnsicht.gruppe(g,k.reiter);return hervorheben(k.sel,k);
}
/* Funktionen in der Live-Beobachtung und auf fremden Seiten: kurze Wegbeschreibung mit Knopf */
function wegZeigen(k){
  const slot=$("#panel-slot"),g=gruppeId(k),name=k.live?"Live-Beobachtung":SEITE[k.seite];
  const s=k.schalter&&$(k.schalter),aus=!!(s&&s.matches("input")&&!s.checked);
  const schritte=k.live?[`„● Live-Beobachtung“ starten${g?` (${g})`:""}. Der Knopf steht auch auf „Heute“ an der Stunde und oben in der Lerngruppe.`,...k.weg]:k.weg;
  slot.innerHTML=`<div class="panel weg" role="region" aria-label="${esc(k.titel)}"><h4>${esc(k.titel)}</h4><p>${esc(k.kurz)}</p>
    ${aus?`<p class="hinweis-warn">Diese Funktion ist noch ausgeschaltet. <button class="btn ghost small" id="weg-schalter">Zum Schalter</button></p>`:""}
    <p class="note">${k.live?"So geht es:":`Diese Funktion steht nicht auf der Startseite, sondern als Kasten des Helfers direkt in ${esc(name)}:`}</p>
    <ol class="weg-liste">${schritte.map(x=>`<li>${esc(x)}</li>`).join("")}</ol>
    <div class="actions"><button class="btn ${k.live?"live-btn":"primary"}" id="weg-los"${k.live&&!g?" disabled":""}>${k.live?"● Live-Beobachtung starten":esc(name)+" öffnen"}</button><button class="btn ghost" id="p-close">Schließen</button><span class="note" id="weg-st" role="status"></span></div></div>`;
  $("#p-close").addEventListener("click",()=>{slot.innerHTML=""});
  if(aus)$("#weg-schalter").addEventListener("click",()=>{slot.innerHTML="";saAnsicht.geheZu("einstellungen");hervorheben(k.schalter,k)});
  $("#weg-los").addEventListener("click",async()=>{
    if(k.live){slot.innerHTML="";store.set("letzte-gruppe",g);return rasterStarten(g,null)}
    const st=$("#weg-st"),sag=t=>{if(st.isConnected)st.textContent=t};
    if(k.seite==="leb"){let r=null;try{r=await chrome.runtime.sendMessage({cmd:"leb-zeigen"})}catch{}   // ohne Antwort: Hinweis unten
      return sag(r&&r.ok?"":r&&r.fehler||"Der Helfer antwortet nicht. Bitte LEB-online selbst in einem Tab öffnen.")}
    const h=String(store.get(k.seite==="iserv"?"is-host":"wu-host","")||"");
    if(!/^https:\/\/[^/]+$/.test(h))return sag(`Die Adresse von ${name} fehlt noch. Trage sie unter ⚙ ein oder öffne ${name} selbst.`);
    window.open(h+(k.seite==="iserv"?"/iserv/mail":"/"),"_blank","noopener")});
  $("#weg-los").focus({preventScroll:true});
}
const _lokal=zeigeLokal;
zeigeLokal=function(k){if(k&&k.fnk){merke(k);return hin(k)}return _lokal(k)};

/* ---------- Suche ---------- */
const FUELL=new Set("in im ins an am auf aus zu zum zur nach von vom fuer mit und oder der die das den dem des ein eine einen wie wo was ich man kann mein meine meinen lassen machen bitte es geht finde".split(" "));
const teile=t=>suchNorm(t).split(/[^a-z0-9]+/).filter(Boolean);
const stamm=w=>w.length>6?w.replace(/(ungen|ung|en|er|es|e|n|s)$/,""):w;
function nah(a,b){   // höchstens ein Tippfehler (fehlend, zu viel, vertauscht oder falsch) am Wortanfang von b
  if(a.length<5)return false;b=b.slice(0,a.length+1);if(a[0]!==b[0])return false;
  const l=b.length;for(const n of [a.length-1,a.length,a.length+1]){if(n>l)continue;const c=b.slice(0,n);let i=0;while(i<a.length&&i<n&&a[i]===c[i])i++;
    if(a.slice(i+1)===c.slice(i+1)||a.slice(i+1)===c.slice(i)||a.slice(i)===c.slice(i+1)||(a[i]===c[i+1]&&a[i+1]===c[i]&&a.slice(i+2)===c.slice(i+2)))return true}
  return false}
function wert(w,k){
  const s=stamm(w),T=k._t||(k._t=[[teile(k.titel),8],[teile(k.stichworte),5],[teile(k.kurz),3],[teile(k.seite?SEITE[k.seite]:REITERNAME[k.reiter]||""),2]]);
  let best=0;for(const [l,p] of T)for(const t of l){let x=0;if(t===w)x=p+2;else if(t.startsWith(s)&&(w.length>1))x=p;else if(s.length>=4&&t.includes(s))x=p-1;else if(nah(s,t))x=p/2;if(x>best)best=x}
  return best}
function suche(roh){
  let w=teile(roh);const kern=w.filter(x=>!FUELL.has(x));if(kern.length)w=kern;
  const alle=ALLE.map(k=>{const p=w.map(x=>wert(x,k));return {k,n:p.filter(Boolean).length,p:p.reduce((a,b)=>a+b,0)}}).filter(x=>x.n);
  const max=Math.max(0,...alle.map(x=>x.n));const genau=max===w.length;
  return {genau,liste:alle.filter(x=>genau?x.n===w.length:x.n===max&&max>=w.length/2).sort((a,b)=>b.p-a.p).map(x=>x.k)}}

/* ---------- Zeichnen ---------- */
function karte(k){const el=kachel(k),o=ort(k);if(o){const s=document.createElement("span");s.className="ort";s.textContent=o;el.querySelector(".go").appendChild(s)}return el}
const GRUPPEN=[["helfer","Im Helfer"],["seite","Als Kasten in LEB-online, WebUntis und IServ"],["ki","Als Auftrag an die KI"]];
function abschnitte(ziel,liste,max){
  for(const [a,name] of GRUPPEN){const l=liste.filter(k=>art(k)===a);if(!l.length)continue;
    const s=document.createElement("section");s.className="fk-teil "+a;s.innerHTML=`<h3>${name} <span class="fk-n">${l.length}</span></h3><div class="fk-liste"></div>`;
    const box=s.querySelector(".fk-liste");l.slice(0,max).forEach(k=>box.appendChild(karte(k)));
    if(l.length>max){const b=document.createElement("button");b.className="btn ghost small fk-mehr";b.textContent=`${l.length-max} weitere zeigen`;b.addEventListener("click",()=>{b.remove();l.slice(max).forEach(k=>box.appendChild(karte(k)))});s.appendChild(b)}
    ziel.appendChild(s)}
}
const bereichJetzt=()=>{const m=decodeURIComponent(location.hash).match(/^#werkzeuge\/([a-z]+)$/);return m&&(m[1]==="alles"||m[1]==="seiten"||BEREICHE.some(b=>b[0]===m[1]))?m[1]:""};
function gruppenWahl(){
  if(ordner.gruppen.length<2)return null;
  const l=document.createElement("label");l.className="r-skala fk-gr";l.innerHTML=`Für Lerngruppe <select id="fk-gruppe">${ordner.gruppen.map(g=>`<option${g.id===gruppeId()?" selected":""}>${esc(g.id)}</option>`).join("")}</select>`;
  l.querySelector("select").addEventListener("change",e=>{store.set("letzte-gruppe",e.target.value);render();const s=$("#fk-gruppe");if(s)s.focus()});return l}
function werkzeugeZeichnen(){
  const b=bereichJetzt(),h=$("#all-h"),hin=$("#wz-hinweis"),area=$("#area"),B=BEREICHE.find(x=>x[0]===b);area.className="fk";
  hin.hidden=false;h.textContent=B?B[1]:b==="alles"?"Alles auf einer Seite":b==="seiten"?"In LEB-online, WebUntis und IServ":"Was hast du vor?";
  hin.textContent=!b?"Wähle einen Bereich oder tippe oben ein, was du suchst.":b==="seiten"?"Diese Funktionen stehen als Kasten des Helfers direkt auf den Seiten. Ein Klick zeigt den Weg.":b==="alles"?"„PC“ läuft hier im Helfer, „LEB-online“ und „IServ“ stehen als Kasten auf der Seite, alles ohne Marke ist ein Auftrag an die KI.":"★ setzt eine Funktion in den Schnellstart auf „Heute“. Die blaue Zeile zeigt, wo sie sonst steht.";
  if(!b){
    const g=document.createElement("div");g.className="fk-karten";
    const z=(id,name,farbe,text,n)=>`<a class="fk-karte" style="--c:${farbe}" href="#werkzeuge/${id}"><b>${esc(name)}</b><span>${esc(text)}</span><small>${n} Funktionen</small></a>`;
    g.innerHTML=BEREICHE.map(([id,n,f,t])=>z(id,n,f,t,ALLE.filter(k=>imBereich(k,id)).length)).join("")
      +z("seiten","In LEB-online, WebUntis, IServ","#a9c0d8","Was der Helfer direkt auf diesen Seiten kann",ALLE.filter(k=>k.seite).length)+z("alles","Alles auf einer Seite","#a39b90","Alle Funktionen und Aufträge untereinander",ALLE.length);
    area.appendChild(g);return}
  const nav=document.createElement("nav");nav.className="fk-nav";nav.setAttribute("aria-label","Bereiche der Werkzeuge");
  nav.innerHTML=`<a class="btn ghost small" href="#werkzeuge">‹ Alle Bereiche</a>`+[...BEREICHE.map(x=>[x[0],x[1]]),["seiten","LEB, WebUntis, IServ"],["alles","Alles"]].map(([id,n])=>`<a class="fk-chip" href="#werkzeuge/${id}"${id===b?' aria-current="page"':""}>${esc(n)}</a>`).join("");
  area.appendChild(nav);const gw=b==="seiten"?null:gruppenWahl();if(gw)area.appendChild(gw);
  if(B){const t=document.createElement("div");t.className="fk-teile";t.style.setProperty("--c",B[2]);abschnitte(t,ALLE.filter(k=>imBereich(k,b)).sort((x,y)=>HINTEN.has(x.id)-HINTEN.has(y.id)),99);area.appendChild(t);return}
  if(b==="seiten"){const t=document.createElement("div");t.className="fk-teile eine";for(const s of ["leb","iserv"]){const l=ALLE.filter(k=>k.seite===s);const x=document.createElement("section");x.className="fk-teil seite";x.innerHTML=`<h3>${SEITE[s]} <span class="fk-n">${l.length}</span></h3><div class="fk-liste"></div>`;l.forEach(k=>x.querySelector("div").appendChild(karte(k)));t.appendChild(x)}
    const x=document.createElement("section");x.className="fk-teil seite";const l=ALLE.filter(k=>/^#wu-/.test(k.schalter||"")&&k.live);x.innerHTML=`<h3>WebUntis (aus der Live-Beobachtung) <span class="fk-n">${l.length}</span></h3><div class="fk-liste"></div>`;l.forEach(k=>x.querySelector("div").appendChild(karte(k)));t.appendChild(x);area.appendChild(t);return}
  const sp=document.createElement("div");sp.className="fk-alles";
  BEREICHE.forEach(([id,name,farbe])=>{const box=document.createElement("section");box.className="wz-gruppe";box.style.setProperty("--c",farbe);const zu=(store.get("klapp-zu",[])||[]).includes("wz-"+id);if(zu)box.classList.add("zu");
    box.innerHTML=`<h3 class="klapp-t" role="button" tabindex="0" aria-expanded="${!zu}" data-klapp="wz-${id}">${esc(name)}</h3>`;
    const o={helfer:0,seite:1,ki:2};ALLE.filter(k=>bereichVon(k)===id).sort((x,y)=>o[art(x)]-o[art(y)]).forEach(k=>{const el=kachel(k);if(k.seite){el.classList.remove("pc");el.classList.add("fremd");el.querySelector("strong").dataset.ort=SEITE[k.seite]}box.appendChild(el)});sp.appendChild(box)});
  area.appendChild(sp);
}
function suchZeichnen(roh){
  const area=$("#area");area.className="fk";const {genau,liste}=suche(roh),ziele=window.saAnsicht?saAnsicht.suchZiele(roh):[];
  $("#all-h").textContent=ziele.length||(genau&&liste.length)?`Treffer für „${roh}“`:liste.length?`Nichts genau zu „${roh}“, vielleicht das hier`:"Nichts gefunden";
  $("#wz-hinweis").hidden=!liste.length;$("#wz-hinweis").textContent="Ein Klick bringt dich hin. Enter öffnet den ersten Treffer.";
  if(ziele.length){const s=document.createElement("section");s.className="fk-teil";s.innerHTML=`<h3>Lerngruppen und Kinder</h3><div class="such-liste"></div>`;
    ziele.forEach(z=>{const b=document.createElement("button");b.className="such-ziel";b.innerHTML=`<b>${esc(z.titel)}</b><small>${esc(z.kurz)}</small>`;b.addEventListener("click",z.los);s.querySelector("div").appendChild(b)});area.appendChild(s)}
  const t=document.createElement("div");t.className="fk-teile suche";abschnitte(t,liste,6);if(t.children.length)area.appendChild(t);
  const frei=()=>oeffne({id:"frei",titel:"Freier Auftrag",typ:"claude",felder:[],auftrag:roh});
  const f=document.createElement("div");
  if(!liste.length&&!ziele.length){f.className="empty";f.innerHTML=`<span>Dafür gibt es keinen Knopf. Schau in den Bereichen nach oder gib den Text direkt an die KI.</span><div class="actions"><button class="btn primary" id="frei">Als Auftrag an die KI</button><button class="btn ghost" id="frei-b">Bereiche ansehen</button></div>`}
  else{f.className="note";f.innerHTML=`Nicht das Richtige? <button class="linkbtn" id="frei">„${esc(roh)}“ als Auftrag an die KI geben</button>`}
  area.appendChild(f);$("#frei").addEventListener("click",frei);if($("#frei-b"))$("#frei-b").addEventListener("click",()=>{$("#q").value="";saAnsicht.geheZu("werkzeuge");render()});
  matHinweis(roh).catch(()=>{});   // Zusatz „auch im Materiallager“; ohne Materiallager gibt es ihn nicht
}
render=function(){
  let fl=favs.map(id=>ALLE.find(k=>k.id===id)).filter(Boolean);const eigene=fl.length>0;
  if(!eigene)fl=recent.map(id=>ALLE.find(k=>k.id===id)).filter(Boolean).slice(0,5);
  fill("#favs",fl);
  if(!eigene){const p=document.createElement("p");p.className="note fk-favh";p.innerHTML=(fl.length?"Zuletzt benutzt. ":"")+`Mit ★ in <a href="#werkzeuge">Werkzeuge</a> legst du fest, was hier dauerhaft steht.`;$("#favs").prepend(p)}
  $("#area").innerHTML="";const roh=$("#q").value.trim();
  if(roh)suchZeichnen(roh);else werkzeugeZeichnen();
};

/* ---------- „Nach LEB-online“ im Kopf der Lerngruppe: alle Wege auf einen Blick ---------- */
const LEB_WEGE=[["f-noten-leb","Einzelne Leistung","Klausur, Test oder Mitarbeitsnote"],["f-zg-leb","Zeugnis: Note, AV und SV","für dein Fach, mit Vorschlag je Kind"],["f-fz-zeugnis","Fehltage fürs Zeugnis","aus der Fehlzeiten-Ampel, für die Klassenleitung"],["f-kb-asv","AV und SV der Klasse mit Bemerkung","für die Klassenleitung, Text von der KI"],["f-ile-leb","ILE PLUS","vorgemerkte Einträge in die Formulare"]];
function lebMenue(knopf){
  const alt=$("#leb-menue");if(alt){alt.remove();knopf.setAttribute("aria-expanded","false");return}
  const m=document.createElement("div");m.id="leb-menue";m.className="leb-menue";m.setAttribute("role","group");m.setAttribute("aria-label","Was soll nach LEB-online?");
  m.innerHTML=`<p class="note">Was soll nach LEB-online? Speichern klickst du dort immer selbst.</p>`+LEB_WEGE.map(([id,t,x])=>`<button data-f="${id}"><b>${t}</b><small>${x}</small></button>`).join("")+`<a href="#werkzeuge/seiten">Alles, was der Helfer in LEB-online kann ›</a>`;
  knopf.parentNode.insertBefore(m,knopf.nextSibling);
  if(knopf.offsetLeft<knopf.parentNode.clientWidth/3){m.style.right="auto";m.style.left=knopf.offsetLeft+"px"}   // Knopf in schmaler Ansicht umgebrochen: Menü direkt darunter
  knopf.setAttribute("aria-expanded","true");
  const zu=fokus=>{m.remove();knopf.setAttribute("aria-expanded","false");document.removeEventListener("mousedown",aussen,true);if(fokus)knopf.focus()};
  const aussen=e=>{if(!m.contains(e.target)&&e.target!==knopf)zu()};document.addEventListener("mousedown",aussen,true);
  m.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();zu(true)}});
  m.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{zu();zeigeLokal(ALLE.find(k=>k.id===b.dataset.f))}));
  m.querySelector("button").focus({preventScroll:true});
}
window.saFunktionen={liste:F,bereiche:BEREICHE,suche,hin,hervorheben,lebMenue,ort};
})();
