/* Schulassistenz-Startseite · „Was ist neu“ (ab Helfer 0.53, Checkliste Punkt 22)
   Nach einem Update erscheint oben einmal eine Zeile mit den Neuerungen seit dem letzten Öffnen; „Verstanden“ blendet sie aus.
   Beim allerersten Start erscheint nichts. Neue Fassungen tragen hier oben ein bis drei Sätze in Alltagssprache ein. */
window.SA_WAS_IST_NEU = [
  { v: "0.66.1", punkte: [
    "„In LEB-online öffnen“ führt jetzt sofort zum LEB-Tab, auch wenn der Helfer sich gerade aktualisiert hat. Bist du abgemeldet, öffnet sich die Anmeldung, und danach geht es von allein an die richtige Stelle.",
  ] },
  { v: "0.66.0", punkte: [
    "Funktionen finden: Das Suchfeld oben kennt jetzt jede Funktion, auch die Kästen in LEB-online, WebUntis und IServ, zum Beispiel „AV eintragen“. Ein Klick bringt dich hin und umrandet den Knopf kurz.",
    "„Werkzeuge“ fragt jetzt „Was hast du vor?“ und sortiert alles nach neun Bereichen. Unter jeder Funktion steht, wo sie sonst zu finden ist.",
    "Lerngruppen: „Nach LEB-online“ zeigt alle Wege auf einmal (einzelne Leistung, Zeugnis mit AV und SV, Fehltage, Bemerkungen, ILE PLUS). In den Noten stehen die Knöpfe vorn, Skala und Gewichtung sind aufklappbar.",
  ] },
  { v: "0.65.1", punkte: [
    "LEB-online, „Wer hat schon eingetragen?“: Der Helfer findet jetzt auch Wahlpflichtkurse, in denen noch gar keine Note steht, und zählt Religion / Werte und Normen immer mit. Bitte prüfe einmal neu, bevor du die Erinnerung verschickst.",
    "Beim Arbeits- und Sozialverhalten sagt der Kasten „unklar“, wenn LEB-online Wahlpflichtkurs und Pflichtfach gleich nennt und nur eine Bewertung zeigt.",
    "Notenübersicht: Beim Abgleich mit LEB-online ist das Quartal mündlicher Noten nach dem Datum vorgeschlagen. Du klickst nur noch auf „Übernehmen“.",
  ] },
  { v: "0.65.0", punkte: [
    "Lerngruppen: Der neue Reiter „Stoff & Themen“ zeigt die Themenliste eines Kurses und je Kind den verpassten Stoff mit Hausaufgaben. „+ Neue Lerngruppe“ holt Kurs und Namen aus WebUntis, unter „Namen & Kürzel“ siehst du Zu- und Abgänge. Unter „Werkzeuge“ findest du „Raum und Termin finden“.",
    "Zeugnisse: Der Helfer zählt in LEB-online, wer schon Noten eingetragen hat. Die Notenübersicht vergleicht deine Noten mit LEB-online, die Konferenz-Mappe zeigt Notensprünge zum letzten Zeugnis.",
    "WebUntis-Kasten: Klassenarbeiten stehen in der Wochenansicht, offene Klassenbuch-Stunden gelten fürs ganze Schuljahr, und ein neuer Stundenplan wird gemeldet. Behoben: Vermerke aus dem IServ-Klassenbuch ließen sich nicht einlesen, sobald ein Kind einen Doppelnamen hatte.",
  ] },
  { v: "0.64.0", punkte: [
    "Fehlzeiten-Ampel: „Aus WebUntis holen“ holt die Fehlzeiten deiner Klasse und deiner Kurse jetzt ohne Datei und zeigt den Rechenweg. Unter „Regeln anpassen“ stellst du ein, welche Gründe als entschuldigt zählen und ob Krankmeldungen der Eltern aus IServ dazugehören.",
    "Neu in der Ampel: Abgleich der Krankmeldungen mit WebUntis, ein Fristwächter für offene Fehlzeiten und die Fehltage fürs Zeugnis, die der Helfer in LEB-online für dich ausfüllt. Speichern musst du dort selbst.",
    "LEB-online: Der Helfer erkennt jetzt richtig, was schon eingetragen ist, und übernimmt die Gewichtung mündlich/schriftlich aus deinen Kursen. Bitte für die Konferenz-Mappe einmal neu sammeln.",
  ] },
  { v: "0.63.1", punkte: [
    "Nach LEB-online wird erst bereitgelegt, wenn die neue Fassung überall läuft. Vorher konnte der Kasten in LEB-online noch der alte sein und bei „nur AV/SV“ auch Noten eintragen.",
  ] },
  { v: "0.63.0", punkte: [
    "Notenübersicht › „Zeugnis nach LEB“: AV und SV lassen sich jetzt je Kind ändern. Deine Wahl geht vor dem Vorschlag, bleibt gemerkt und wird nach „Für LEB-online bereitlegen“ so in LEB-online eingetragen.",
    "Du wählst jetzt, was in LEB-online eingetragen wird: Note und AV/SV, nur die Note oder nur AV/SV. Das geht auf der Startseite und im Kasten in LEB-online.",
  ] },
  { v: "0.62.3", punkte: [
    "LEB-online: Der Helfer unterscheidet jetzt „Klassenarbeit 1“ und „Klassenarbeit 2“. Bisher ließ er die Zahl beim Vergleich weg und konnte die falsche Leistung öffnen. Bitte prüfe bei zweiten Arbeiten und Quartalsnoten einmal, ob die Noten in LEB-online an der richtigen Stelle stehen.",
  ] },
  { v: "0.62.2", punkte: [
    "Fehlzeiten-Ampel: „Aus WebUntis holen“ nimmt wieder den CSV-Bericht. Das direkte Lesen ohne Datei ist in der Testphase und ausgeschaltet. Einschalten kannst du es unter „Welche Daten braucht die Ampel?“.",
  ] },
  { v: "0.62.1", punkte: [
    "Fehlzeiten-Ampel: Ganz verpasste Stunden zählen jetzt immer als Fehlstunden, auch wenn in WebUntis als Grund „Verspätung“ steht. Bisher fehlten sie, zum Beispiel bei mehrtägiger Krankheit mit Attest. Bitte die Fehlzeiten einmal neu holen und speichern.",
  ] },
  { v: "0.62.0", punkte: [
    "Fehlzeiten-Ampel: Der Status „Attest“ zählt jetzt überall als entschuldigt.",
  ] },
  { v: "0.61.1", punkte: [
    "Kürzel für Kolleginnen, Kollegen und andere Personen (P1, P2 …) werden nicht mehr doppelt vergeben, wenn Startseite und IServ gleichzeitig offen sind.",
    "Haben zwei Kinder denselben Vor- oder Nachnamen, rät der Helfer nicht mehr. Im Text steht dann zum Beispiel „[K01 oder K02]“, wie im Pseudonymisierer.",
    "Krankmeldungen aus IServ erscheinen auch bei Kindern mit zweitem Vornamen und nennen alle Kürzel, wenn ein Kind in mehreren Lerngruppen ist. Genau zum Stundenwechsel wählt der Helfer jetzt die neue Stunde.",
  ] },
  { v: "0.61.0", punkte: [
    "Der Helfer ist bereit für den Chrome Web Store: Kolleginnen und Kollegen holen ihn dann über einen Link, starten direkt in der geführten Einrichtung und bekommen Updates von Chrome.",
    "Bei dir ändert sich nichts, dein Helfer aktualisiert sich weiter wie bisher.",
  ] },
  { v: "0.60.0", punkte: [
    "Der Helfer läuft jetzt auch auf dem Mac: Eine Zeile im Terminal richtet ihn ein und hält ihn aktuell. Auf dem Mac zeigt er ⌘ statt Strg und den Finder statt des Explorers.",
    "Unter Windows ändert sich nichts.",
  ] },
  { v: "0.59.3", punkte: [
    "ILE PLUS erkennt das Kind in den Anlegen-Formularen jetzt sicherer, auch bei zweitem Vornamen in der Kürzelliste oder Sonderzeichen im Namen. Klappt es doch einmal nicht, wählst du das Kürzel im Kasten; der Helfer merkt es sich für dieses Kind.",
  ] },
  { v: "0.59.2", punkte: [
    "Konferenz-Mappe: Der Sammler in LEB-online holt jetzt auch den Bericht „Lernstandskontrolle“ (alle Kinder, mündlich und schriftlich). Bisher kam nur der Bericht „Niveaustufen“ mit.",
    "Klappt ein Abruf nicht, steht dabei, welcher es war und wo du den Bericht von Hand findest.",
  ] },
  { v: "0.59.0", punkte: [
    "Notenübersicht: Unter „Skala“ stellst du je Lerngruppe ein, ob Noten 1–6 oder Punkte 0–15 erscheinen. Die Wahl gilt auch für die Live-Beobachtung, gespeicherte Noten bleiben unverändert und werden nur umgerechnet angezeigt.",
  ] },
  { v: "0.58.1", punkte: [
    "Die Liste „Einrichtung auf diesem PC“ unter ⚙ lässt sich jetzt einklappen: Klick auf die Überschrift. Ist alles erledigt, bleibt sie zu und öffnet sich von selbst, sobald wieder etwas zu tun ist.",
  ] },
  { v: "0.58.0", punkte: [
    "Neu unter ⚙: die „Geführte Einrichtung“. Sie führt in fünf Schritten mit Tipps durch alles, was ein neuer Rechner oder eine Kollegin braucht. Bei dir bleibt alles, wie es ist.",
    "Mit „Schulpaket erstellen“ gibst du die Adressen und Einstellungen eurer Schule als kleine Datei weiter, ohne Namen. Kolleginnen und Kollegen müssen dann nichts mehr eintippen.",
    "Der Stundenplan geht jetzt auch ohne iCal-Link: Unter „Stundenplan“ liest der Helfer ihn auf Wunsch über deine WebUntis-Anmeldung.",
  ] },
  { v: "0.57.2", punkte: [
    "Unterrichtest du in Jahrgang 5 bis 8, erscheinen dort auch der ILE-PLUS-Stopp für die Lernentwicklung und die LEG-Konferenzen, mit passender Aufgabe statt Zeugnisnoten.",
  ] },
  { v: "0.57.1", punkte: [
    "Stichtage in „Als Nächstes“ achten jetzt auf den Jahrgang: „Notenstopp Jahrgang 9“ erscheint nur, wenn du eine Lerngruppe in Jahrgang 9 hast, und Oberstufen-Stichtage kommen ohne LEB-Schritt.",
    "Erkannt werden auch „Eintragen aller Noten“, „Eintragungsstopp“ und „Ausgabe …zeugnisse“. Deine Klasse schlägt der Helfer jetzt aus „Klassenbewertungen“ in LEB-online vor.",
  ] },
  { v: "0.57.0", punkte: [
    "„Als Nächstes“ erkennt jetzt Stichtage aus deinem Kalender: Bewertungsstopp, Fehltage-Stopp und Warnbriefe (Versetzung gefährdet). Die Karte erscheint drei Wochen vorher, mit der passenden Aufgabe.",
    "Die Bewertungsstopp-Karte hakt ab, was bis dahin fertig sein muss: Mitarbeitsnoten je Lerngruppe und was in LEB-online noch offen ist. Die Fehltage-Karte zeigt, wie frisch deine Fehlzeiten sind und wo Entschuldigungen fehlen.",
    "Neu unter ⚙: „Meine Klasse“. Als Klassenleitung oder Tutor legst du deine Klasse mit eigener Liste fest (Namen aus einer vorhandenen Liste übernehmen), dann laufen Fehlzeiten und Fehltage über die ganze Klasse. Hast du „Klassenbewertungen“ in LEB-online einmal geöffnet, schlägt der Helfer die Klasse von dort vor.",
  ] },
  { v: "0.56.0", punkte: [
    "ILE PLUS (Testphase, unter ⚙ Einstellungen anschalten): Einträge der Live-Beobachtung oder eigene „ILE+“-Einträge gehen zusätzlich nach ILE PLUS, der Helfer schlägt mit Grund vor, wohin, und füllt die Formulare in LEB-online vor. Speichern tust du selbst. Was gespeichert ist, hakt der Helfer selbst ab; die Lerngruppe zeigt je Kind, was noch fehlt, und „Als Nächstes“ erinnert an Offenes und an die Überprüfung von Fördermaßnahmen.",
    "Die Kästen des Helfers in LEB-online und IServ verdecken nichts mehr: Sie sitzen neben der Seite (im schmalen Fenster oben) und klappen sich nach dem Ausfüllen zusammen. Überall steht jetzt „KI“ statt „Claude“, mit Hinweis, wenn ein Auftrag das Plugin braucht.",
    "Live-Beobachtung: Unter „Eingabe“ gibt es „Nur Zahlfeld“; Enter trägt ein und springt zum nächsten Kind, Pfeil ↓/↑ wechselt die Zeile. Eine Legende erklärt AV, SV, ! und *. Lange Namen brechen um, Schrift und ✕ sind größer.",
  ] },
  { v: "0.55.0", punkte: [
    "Die Live-Beobachtung lässt sich jetzt unterbrechen: „Unterbrechen“ (oder Esc) schließt sie, und alles bleibt erhalten, auch angefangene Notizen, verschobene Regler und Anwesenheiten.",
    "Oben auf der Startseite steht dann „Weitermachen“. Das klappt auch, wenn du das Fenster schließt oder erst am nächsten Tag weitermachst.",
  ] },
  { v: "0.54.1", punkte: [
    "Ist IServ gestört, obwohl du dich angemeldet hast (zum Beispiel „sudo_php failed“), schließt sich das Anmeldefenster jetzt selbst und du arbeitest automatisch mit der verschlüsselten Sicherung weiter.",
    "Fragt IServ nach der Anmeldung, kannst du mit „Mit der Sicherung weiterarbeiten“ sofort loslegen.",
  ] },
  { v: "0.54.0", punkte: [
    "Kürzellisten lassen sich jetzt verschlüsseln. Eine kopierte Liste ist dann für andere wertlos; die Startseite zeigt die Namen weiter wie gewohnt.",
    "Der Pseudonymisierer holt deine Kürzellisten auf Knopfdruck von der Startseite, auch verschlüsselte.",
  ] },
  { v: "0.53.2", punkte: [
    "Nach einem Update schließt sich die Startseite nicht mehr von selbst. Oben erscheint „Neue Fassung ist da“, und du startest neu, wenn es dir passt.",
  ] },
  { v: "0.53.1", punkte: [
    "Konferenz-Mappe: Die Tabelle passt jetzt ins Fenster und lässt sich seitlich scrollen, die Hinweise laufen nicht mehr aus dem Bild.",
    "Die Begründung der Abschlussprognose ist zugeklappt, damit die Zeilen kurz bleiben. Ein Klick auf die Prognose oder „Alle Begründungen aufklappen“ zeigt sie.",
  ] },
  { v: "0.53.0", punkte: [
    "Löschen und Leeren fragt jetzt nach: erst ein zweiter Klick löscht wirklich. Die Kürzelliste lässt sich danach noch 20 Sekunden zurückholen.",
    "Kleine Schrift ist größer geworden (mindestens 12 Pixel).",
    "Wer in Windows die „Animationseffekte“ ausgeschaltet hat, bekommt kein weiches Scrollen mehr.",
  ] },
];
(async () => {
  const hin = document.getElementById("hinweise"); if (!hin || !window.chrome || !chrome.storage) return;
  const jetzt = chrome.runtime.getManifest().version;
  const vgl = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
  const { saNeuGesehen } = await chrome.storage.local.get("saNeuGesehen");
  if (!saNeuGesehen) { await chrome.storage.local.set({ saNeuGesehen: jetzt }); return; }
  const neu = window.SA_WAS_IST_NEU.filter(n => vgl(n.v, saNeuGesehen) > 0 && vgl(n.v, jetzt) <= 0).slice(0, 3);
  if (!neu.length) { if (vgl(jetzt, saNeuGesehen) > 0) chrome.storage.local.set({ saNeuGesehen: jetzt }); return; }
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const h = document.createElement("div"); h.id = "neu-hw"; h.className = "hw neu"; h.setAttribute("role", "status");
  h.innerHTML = `<details style="flex:1;min-width:0"><summary style="cursor:pointer">Neu im Helfer ${esc(jetzt)}: ${neu.reduce((a, n) => a + n.punkte.length, 0)} Neuerungen. Zum Lesen hier klicken.</summary>`
    + `<ul style="margin:6px 0 0 18px;padding:0">${neu.flatMap(n => n.punkte.map(p => `<li>${esc(p)} <span style="color:var(--muted)">(${esc(n.v)})</span></li>`)).join("")}</ul></details>`
    + `<button class="btn primary small" type="button">Verstanden</button>`;
  h.querySelector("button").addEventListener("click", async () => { await chrome.storage.local.set({ saNeuGesehen: jetzt }); h.remove(); });
  hin.appendChild(h);
})();

/* Die Startseite liest ihre Dateien frisch von der Platte, die Kästen in LEB, IServ und WebUntis laufen aber bis zum Neustart des Helfers
   in der alten Fassung weiter (Paul 23.12.2026: „nur AV/SV“ trug trotzdem Noten ein). Liefert die neue Versionsnummer oder "" (alles gleich). */
window.saFassungWartet = async () => {
  try {
    const p = (await (await fetch(chrome.runtime.getURL("manifest.json") + "?t=" + Date.now(), { cache: "no-store" })).json()).version;
    if (!p || p === chrome.runtime.getManifest().version) return "";
    await chrome.storage.local.set({ saUpdateBereit: p }); return p;   // zeigt gleich den Hinweis oben, statt bis zu 30 Minuten zu warten
  } catch (e) { return ""; }   // nicht feststellbar (z. B. Prüfseite ohne Helfer): nichts sperren
};
window.saHelferNeustart = () => chrome.runtime.sendMessage({ cmd: "neustart" }).catch(() => {});

/* Neue Fassung liegt bereit (ab 0.53.2): Hinweis statt Neustart mitten in der Arbeit */
(() => {
  const hin = document.getElementById("hinweise"); if (!hin || !window.chrome || !chrome.storage) return;
  const zeigen = v => {
    let h = document.getElementById("update-hw");
    if (!v) { if (h) h.remove(); return; }
    if (!h) { h = document.createElement("div"); h.id = "update-hw"; h.className = "hw neu"; h.setAttribute("role", "status"); hin.prepend(h); }
    h.innerHTML = `<span style="flex:1;min-width:0">Neue Fassung ${String(v).replace(/[^\d.]/g, "")} ist da. Speichere offene Eingaben, dann neu starten (die Startseite öffnet sich danach wieder).</span><button class="btn primary small" type="button">Jetzt neu starten</button>`;
    h.querySelector("button").addEventListener("click", window.saHelferNeustart);
  };
  chrome.storage.local.get("saUpdateBereit").then(v => zeigen(v.saUpdateBereit));
  window.saFassungWartet(); window.addEventListener("focus", () => window.saFassungWartet());
  chrome.storage.onChanged.addListener((c, bereich) => { if (bereich === "local" && c.saUpdateBereit) zeigen(c.saUpdateBereit.newValue); });
})();
