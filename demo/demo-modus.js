/* Schulassistenz · Demo-Modus für Vorstellungen (ab Helfer 0.55)
   Läuft VOR allen Skripten der Startseite (bauen.mjs setzt diese Datei als erstes Skript in demo.html ein).
   Ersetzt den Helfer (chrome.*), den Datenordner und IServ/WebUntis durch erfundene Daten im Browser.
   Keine echten Namen, keine Verbindung nach außen. Alles, was in der Demo gespeichert wird, bleibt im Browser
   (eigener Bereich „demo-“, getrennt von der echten Startseite) und lässt sich mit „Demo zurücksetzen“ löschen.
   Wo sonst Claude übernimmt, zeigt die Demo, dass derselbe Auftrag (nur Kürzel) auch an Paddy, die Schul-KI, gehen kann. */
(() => {
"use strict";
const DEMO_VERSION = "1";
const P = "demo" + DEMO_VERSION + ":";

/* ---------- 1. Eigener Speicherbereich (nicht der der echten Startseite) ---------- */
let echt = null; try { echt = window.localStorage; echt.setItem(P + "probe", "1"); echt.removeItem(P + "probe"); } catch (e) { echt = null; }
const mem = new Map();
const LS = {
  getItem: k => { try { if (echt) return echt.getItem(P + k); } catch (e) {} return mem.has(k) ? mem.get(k) : null; },
  setItem: (k, v) => { v = String(v); try { if (echt) return echt.setItem(P + k, v); } catch (e) {} mem.set(k, v); },
  removeItem: k => { try { if (echt) return echt.removeItem(P + k); } catch (e) {} mem.delete(k); },
  key: i => LS._keys()[i] ?? null,
  get length() { return LS._keys().length; },
  clear: () => LS._keys().forEach(k => LS.removeItem(k)),
  _keys: () => { if (!echt) return [...mem.keys()]; const out = []; for (let i = 0; i < echt.length; i++) { const k = echt.key(i); if (k && k.startsWith(P)) out.push(k.slice(P.length)); } return out; }
};
try { Object.defineProperty(window, "localStorage", { configurable: true, get: () => LS }); } catch (e) { console.warn("Demo: localStorage nicht ersetzbar", e); }
const demoZuruecksetzen = () => {
  try { if (echt) { const weg = []; for (let i = 0; i < echt.length; i++) { const k = echt.key(i); if (k && k.startsWith("demo")) weg.push(k); } weg.forEach(k => echt.removeItem(k)); } } catch (e) {}
  mem.clear(); location.hash = ""; location.reload();
};

/* ---------- 2. Datum und Uhrzeit relativ zu heute ---------- */
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const heute = new Date(); heute.setHours(12, 0, 0, 0);
const wtag = (d) => (d.getDay() + 6) % 7;            // 0 = Montag
const schultagVor = (n) => { let d = new Date(heute), k = 0; while (k < n) { d = plus(d, -1); if (wtag(d) < 5) k++; } return d; };
const schultagNach = (n) => { let d = new Date(heute), k = 0; while (k < n) { d = plus(d, 1); if (wtag(d) < 5) k++; } return d; };
const montagDiese = plus(heute, -wtag(heute) + (wtag(heute) >= 5 ? 7 : 0));
const naechster = (wt, ab) => { let d = plus(heute, ab); while (wtag(d) !== wt) d = plus(d, 1); return d; };   // nächster Wochentag wt (0 = Mo) ab heute + ab Tagen
const VERTR = naechster(1, 2), EXK = naechster(3, 4);   // Vertretung an einem Dienstag (1./2. frei), Exkursion an einem Donnerstag (Inf 10d 1./2.)
const WT = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const tVor = n => iso(schultagVor(n)), tNach = n => iso(schultagNach(n));

/* ---------- 3. Erfundene Lerngruppen, Namen und Akten ---------- */
const VOR = ["Mila", "Jonas", "Leni", "Elias", "Ida", "Noah", "Frieda", "Paul-Luca", "Emma", "Ben", "Lotta", "Finn", "Hanna", "Mats", "Marie", "Theo", "Ella", "Anton", "Juna", "Karl", "Nele", "Ole", "Lia", "Emil", "Romy", "Linus", "Merle", "Jakob", "Pia", "Levi", "Mara", "Tom", "Greta", "Henri", "Zoe", "Milan", "Alma", "Moritz", "Lina", "Vincent", "Clara", "Jannik", "Selma", "Oskar", "Wilma", "Bruno", "Luisa", "Matteo", "Edda", "Jona"];
const NACH = ["Ahornfeld", "Birkenhain", "Dachsberg", "Eichenrode", "Feldlerch", "Ginsterwald", "Habichtsee", "Immenhof-Brandt", "Kranichtal", "Lindenmoor", "Mohnwiese", "Nesselbach", "Otterbusch", "Pappelgrund", "Quellenstein", "Rabeneck", "Schlehdorn", "Tannenbühl", "Ulmenkamp", "Vogelsang-Wiederhold", "Weidenbruch", "Zaunkönig", "Apfelgarten", "Buchenhang", "Distelfink", "Erlengrund", "Fuchsbau", "Grünspecht", "Holunderweg", "Igelkamp", "Kiefernhöhe", "Lerchenfeld", "Mistelberg", "Nussbaum-Kerner", "Ortolanweg", "Pfauenhof", "Rosenhecke", "Sanddorn", "Thymianweg", "Wacholder", "Brombeerhof", "Dohlenstein", "Eschenweg", "Falkenried", "Hagebutt", "Kastanienhof", "Lavendelgrund", "Moorlinde", "Schwalbenkamp", "Wiesengrund"];
const GRUPPEN = [
  { id: "10d", fach: "Informatik", jg: 10, pre: "I", n: 21, klasse: "10d", tutor: true, start: 0 },
  { id: "10-ma-e", fach: "Mathematik", jg: 10, pre: "M", n: 21, kursart: "E", start: 8 },
  { id: "11a-bio", fach: "Biologie", jg: 11, pre: "B", n: 17, klasse: "11a", start: 29 }
];
const kuerzelVon = (g, i) => g.pre + pad(i + 1);
const kindName = (g, i) => { const p = g.start + i; return { vor: VOR[p % VOR.length], nach: NACH[(p * 3) % NACH.length] }; };   // p = Person; gleiche Person in zwei Gruppen = gleicher Name
// Gleiche Kinder in 10d und Mathe-E-Kurs (für „Kürzel verknüpfen“): M01–M13 sind I09–I21 (start 8)

const MM = ["++", "+", "+", "o", "o", "+", "-", "o", "+", "++", "o", "-", "+", "o", "--", "+", "o", "+", "++", "o", "-"];
const ASV_PLUS = ["arbeitet in Gruppenphasen zuverlässig und hilft anderen", "bringt eigene Ideen ein und begründet sie", "führt das Heft sorgfältig", "übernimmt Verantwortung als Gruppensprecher:in", "arbeitet konzentriert auch in langen Phasen"];
const ASV_MINUS = ["vergisst häufig das Material", "lässt sich in Arbeitsphasen schnell ablenken", "Hausaufgaben mehrfach unvollständig", "stört den Unterricht durch Seitengespräche"];
const THEMEN = { Informatik: ["Tabellenkalkulation", "Datenbanken", "Netzwerke und Datenschutz"], Mathematik: ["Quadratische Funktionen", "Trigonometrie", "Wachstum"], Biologie: ["Enzyme", "Zellatmung", "Fotosynthese"] };

function akteText(g, i) {
  const k = kuerzelVon(g, i), Z = [];
  const z = (d, art, was, quelle, st) => `- ${d} | ${art} | ${was} | Quelle: ${quelle} | ${st || "bestätigt"}`;
  const L = [], A = [], ZM = [], V = [], T = [];
  const tagListe = [38, 31, 24, 17, 11, 6, 2];
  tagListe.forEach((t, j) => { const s = MM[(i + j * 3) % MM.length]; L.push(z(tVor(t), "Beobachtung", `MM ${s} (${g.fach}, ${g.id}, 0${1 + (j % 4) * 2}:${j % 2 ? "15" : "40"})`.replace(/0(\d{2})/, "$1"), "beobachtung-dokumentieren (Live-Raster)")); });
  const ka = Math.min(6, Math.max(1, Math.round(1 + ((i * 7) % 11) / 2.2)));
  L.push(z(tVor(27), "Beleg", `${g.jg >= 11 ? "Klausur" : "Klassenarbeit"} 1: Note ${ka}${i % 5 === 0 ? "; Schwerpunkt " + THEMEN[g.fach][0] + " sicher" : ""}`, `pruefung-korrigieren, ${g.jg >= 11 ? "Klausur" : "Klassenarbeit"} 1`));
  if (i % 3 !== 2) L.push(z(tVor(9), "Beobachtung", `Test: Note ${Math.min(6, Math.max(1, ka + (i % 2 ? -1 : 0)))}; ${THEMEN[g.fach][1]}`, "beobachtung-dokumentieren (Live-Raster)"));
  if (i % 4 === 1) L.push(z(tVor(4), "Beobachtung", `Referat: Note ${Math.max(1, ka - 1)}; ${THEMEN[g.fach][2]}`, "Lehrkraft"));
  if (i % 4 === 0) A.push(z(tVor(20), "Beobachtung", `AV+: ${ASV_PLUS[i % ASV_PLUS.length]}`, "Lehrkraft"));
  if (i % 5 === 3) A.push(z(tVor(12), "Beobachtung", `AV-: ${ASV_MINUS[i % ASV_MINUS.length]}`, "Lehrkraft"));
  if (i % 7 === 2) A.push(z(tVor(5), "Beobachtung", `SV-: ${ASV_MINUS[3]}`, "beobachtung-dokumentieren (Live-Raster)"));
  if (i % 6 === 1) A.push(z(tVor(3), "Beobachtung", "Stärke/Fortschritt: erklärt Mitschüler:innen den Lösungsweg geduldig", "beobachtung-dokumentieren (Live-Raster)"));
  if (ka >= 5) { ZM.push(z(tVor(15), "Vorschlag", `Ziel: Grundlagen ${THEMEN[g.fach][0]} bis zum Halbjahr sichern (Übungsplan, wöchentliche Rückmeldung)`, "lernplan-erstellen", "offen")); T.push(z(tVor(8), "Beleg", "Elterngespräch angeboten (Leistungsstand), Termin am Sprechtag", "Lehrkraft")); }
  if (i === 6 && g.tutor) { V.push(z(tVor(18), "Beleg", "Hausaufgabenheft wird wöchentlich von den Eltern abgezeichnet", "Elterngespräch " + tVor(18))); T.push(z(tVor(18), "Beleg", "Elterngespräch geführt (Arbeitsverhalten)", "Lehrkraft")); }
  if (g.tutor && (i === 4 || i === 11)) T.push(z(tVor(22), "Beleg", "Eltern über Fehlzeiten informiert (unentschuldigt bis dahin: 5 Std.)", "Lehrkraft"));
  const sj = (() => { const a = heute.getMonth() >= 7 ? heute.getFullYear() : heute.getFullYear() - 1; return `${a}/${String(a + 1).slice(2)}`; })();
  const ende = 2000 + parseInt(sj.split("/")[1], 10) + 1;
  return `---\nkuerzel: ${k}\nlerngruppe: ${g.id}\nschuljahr: ${sj}\nangelegt: ${tVor(60)}\nloeschen_ab: ${ende}-07-31\n---\n`
    + `## Leistungen\n${L.join("\n")}\n## Lernstand\n## Arbeits- und Sozialverhalten\n${A.join("\n")}\n## Ziele und Maßnahmen\n${ZM.join("\n")}\n## Vereinbarungen\n${V.join("\n")}\n## Termine\n${T.join("\n")}\n`;
}
function gruppeText(g) {
  const ks = Array.from({ length: g.n }, (_, i) => kuerzelVon(g, i));
  const sj = (() => { const a = heute.getMonth() >= 7 ? heute.getFullYear() : heute.getFullYear() - 1; return `${a}/${String(a + 1).slice(2)}`; })();
  return `---\nlerngruppe: ${g.id}\nfach: ${g.fach}\njahrgang: ${g.jg}\n${g.kursart ? "kursart: " + g.kursart + "\n" : ""}${g.klasse ? "klasse: " + g.klasse + "\n" : ""}schuljahr: ${sj}\nkuerzel: [${ks.join(", ")}]\nloeschen_ab: ${2000 + parseInt(sj.split("/")[1], 10) + 1}-07-31\n---\n`
    + `## Leistungen\n- ${tVor(27)} | Beleg | ${g.jg >= 11 ? "Klausur" : "Klassenarbeit"} 1: Schnitt 3,2; Aufgabe 3 (Transfer) am schwächsten | Quelle: pruefung-korrigieren | bestätigt\n`
    + `## Schwerpunkte\n- ${tVor(27)} | Vorschlag | Begründen mit Fachbegriffen üben, ${THEMEN[g.fach][0]} wiederholen | Quelle: pruefung-korrigieren | offen\n`
    + `## Unterricht\n- ${tVor(1)} | Beleg | Einheit „${THEMEN[g.fach][1]}“, Stunde 6 von 10 | Quelle: Lehrkraft | bestätigt\n`
    + `## Termine
`;
}
const csvListe = g => "\ufeffVorname;Nachname;Kürzel;Schüler-Code\r\n" + Array.from({ length: g.n }, (_, i) => { const n = kindName(g, i); return `${n.vor};${n.nach};${kuerzelVon(g, i)};${g.pre}${pad(i + 1)}X`; }).join("\r\n") + "\r\n";

/* Stundenplan (iCal wie aus WebUntis) für mehrere Wochen um heute herum */
const STUNDEN = [["07:55", "08:40"], ["08:45", "09:30"], ["09:50", "10:35"], ["10:40", "11:25"], ["11:45", "12:30"], ["12:35", "13:20"], ["13:30", "14:15"], ["14:20", "15:05"]];
const PLAN = { 0: [[1, "Bio 11a", "N2.14"], [2, "Bio 11a", "N2.14"], [3, "Ma 10 E", "A1.07"], [4, "Ma 10 E", "A1.07"], [5, "Inf 10d", "PC-Raum 2"], [6, "Inf 10d", "PC-Raum 2"]],
  1: [[3, "Inf 10d", "PC-Raum 2"], [4, "Inf 10d", "PC-Raum 2"], [5, "Bio 11a", "N2.14"], [6, "Bio 11a", "N2.14"]],
  2: [[1, "Ma 10 E", "A1.07"], [2, "Ma 10 E", "A1.07"], [5, "Tutorstunde 10d", "B0.12"]],
  3: [[1, "Inf 10d", "PC-Raum 2"], [2, "Inf 10d", "PC-Raum 2"], [3, "Bio 11a", "N2.14"], [4, "Bio 11a", "N2.14"], [6, "Ma 10 E", "A1.07"]],
  4: [[1, "Ma 10 E", "A1.07"], [2, "Ma 10 E", "A1.07"], [3, "Inf 10d", "PC-Raum 2"], [4, "Inf 10d", "PC-Raum 2"], [5, "Bio 11a", "N2.14"], [6, "Bio 11a", "N2.14"]] };
const icsZeit = (d, hm) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${hm.replace(":", "")}00`;
const icsTag = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
function stundenplanIcs() {
  const ev = [];
  for (let w = -3; w <= 6; w++) for (let t = 0; t < 5; t++) {
    const d = plus(montagDiese, w * 7 + t);
    for (const [s, titel, raum] of PLAN[t]) ev.push(`BEGIN:VEVENT\r\nUID:demo-${icsTag(d)}-${s}\r\nDTSTART:${icsZeit(d, STUNDEN[s - 1][0])}\r\nDTEND:${icsZeit(d, STUNDEN[s - 1][1])}\r\nSUMMARY:${titel}\r\nLOCATION:${raum}\r\nEND:VEVENT`);
  }
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Demo//Stundenplan//DE\r\n${ev.join("\r\n")}\r\nEND:VCALENDAR\r\n`;
}
function schulkalenderIcs() {
  const T = [
    [plus(heute, 0), "15:30", "17:00", "Dienstbesprechung (alle)", "Aula"],
    [schultagNach(2), "14:30", "16:00", "Fachkonferenz Mathematik", "A1.07"],
    [plus(heute, 6), null, null, "Bewertungsstopp 1. Halbjahr", ""],
    [schultagNach(4), "19:00", "20:30", "Elternabend 10d", "B0.12"],
    [schultagNach(7), "14:00", "18:00", "Zeugniskonferenzen Jg. 10", "Konferenzraum"],
    [schultagNach(8), "15:00", "19:00", "Elternsprechtag", ""],
    [EXK, "08:00", "13:00", "Exkursion Jg. 10 ins Schülerlabor", ""],
    [schultagNach(3), "13:30", "15:00", "AG Schulgarten", "Garten"]
  ];
  const ev = T.map(([d, von, bis, titel, raum], i) => von
    ? `BEGIN:VEVENT\r\nUID:demo-kal-${i}\r\nDTSTART:${icsZeit(d, von)}\r\nDTEND:${icsZeit(d, bis)}\r\nSUMMARY:${titel}\r\nLOCATION:${raum}\r\nEND:VEVENT`
    : `BEGIN:VEVENT\r\nUID:demo-kal-${i}\r\nDTSTART;VALUE=DATE:${icsTag(d)}\r\nDTEND;VALUE=DATE:${icsTag(plus(d, 1))}\r\nSUMMARY:${titel}\r\nEND:VEVENT`);
  // Ferien
  const fa = new Date(heute.getFullYear(), 11, 23), fe = new Date(heute.getFullYear() + 1, 0, 10);
  ev.push(`BEGIN:VEVENT\r\nUID:demo-kal-ferien\r\nDTSTART;VALUE=DATE:${icsTag(fa)}\r\nDTEND;VALUE=DATE:${icsTag(fe)}\r\nSUMMARY:Weihnachtsferien\r\nEND:VEVENT`);
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Demo//Schulkalender//DE\r\n${ev.join("\r\n")}\r\nEND:VCALENDAR\r\n`;
}
const aufgabenMd = () => `# Aufgaben\n\n| Nr | Art | Was | Wann | Dauer | Quelle | Status |\n|---|---|---|---|---|---|---|\n`
  + `| 1 | Korrektur | Klassenarbeit 1 Ma 10 E zurückgeben | ${tNach(1)} | 15 min | Wochenplaner | offen |\n`
  + `| 2 | Vorbereitung | Elternabend 10d: Tagesordnung | bis ${tNach(3)} | 30 min | Kalender | offen |\n`
  + `| 3 | Verwaltung | Fehlzeiten 10d prüfen, Eltern informieren | bis ${tNach(2)} | 20 min | Fehlzeiten-Ampel | offen |\n`
  + `| 4 | Bewertung | Mitarbeitsnoten vor dem Bewertungsstopp eintragen | bis ${iso(plus(heute, 5))} | 45 min | Kalender | offen |\n`;
function fehlzeitenTsv() {
  const g = GRUPPEN[0], Z = [];
  const muster = { 3: [[12, 6, "unentschuldigt"], [8, 2, "unentschuldigt"], [3, 1, "offen"]], 4: [[25, 6, "entschuldigt"], [24, 6, "entschuldigt"], [6, 2, "unentschuldigt"], [2, 3, "unentschuldigt"]],
    7: [[2, 6, "offen"], [1, 6, "offen"]], 10: [[14, 6, "entschuldigt"]], 11: [[19, 4, "unentschuldigt"], [10, 2, "unentschuldigt"], [1, 1, "unentschuldigt"]], 14: [[5, 2, "offen"]], 17: [[30, 6, "entschuldigt"], [29, 6, "entschuldigt"]] };
  for (let i = 0; i < g.n; i++) for (const [t, std, st] of (muster[i] || [])) Z.push([kuerzelVon(g, i), tVor(t), std, std * 45, st, "nein"].join("\t"));
  Z.push(["I02", tVor(3), 0, 10, "unentschuldigt", "ja"].join("\t"), ["I09", tVor(6), 0, 15, "unentschuldigt", "ja"].join("\t"));
  return `# Fehlzeiten 10d · Stand ${iso(heute)} · Quelle: WebUntis (Demo) · Zeitraum ${tVor(40).split("-").reverse().join(".")}–${iso(heute).split("-").reverse().join(".")} · nur Kürzel (Startseite, Fehlzeiten-Ampel)\nKuerzel\tDatum\tFehlstd\tFehlmin\tStatus\tVerspaetung\n${Z.join("\n")}\n`;
}
function konferenzJson() {
  const g = GRUPPEN[0];
  const F = ["Deutsch", "Mathematik", "Englisch", "Naturwissenschaften", "Gesellschaftslehre", "Informatik", "Sport", "Kunst", "Musik", "Werte und Normen", "Französisch"];
  const kinder = {};
  for (let i = 0; i < g.n; i++) {
    const k = kuerzelVon(g, i), basis = 1 + ((i * 7) % 11) / 2.6, noten = [];
    const nt = x => Math.max(1, Math.min(6, Math.round(x)));
    F.forEach((f, j) => { if (f === "Französisch" && i % 3) return; const t = nt(basis + (((i * 5 + j * 3) % 5) - 2) * 0.4), d = (i + j) % 4 === 0 ? 1 : (i + j) % 4 === 1 ? -1 : 0;
      [t, t, nt(t + d)].forEach((n, m) => noten.push({ fach: f, art: "m", note: n, gewicht: 1, datum: tVor(45 - m * 14) }));
      const sg = (i % 6 === 0 && j === 1) ? nt(t + 1) : t;   // einzelne Grenzfälle zum Zeigen
      [sg, sg].forEach((n, m) => noten.push({ fach: f, art: "s", note: n, gewicht: 1, datum: tVor(35 - m * 20) })); });
    const gut = basis < 2.6;
    kinder[k] = { noten, kurse: { D: { a: gut ? "E" : "G" }, M: { a: i >= 8 ? "E" : "G" }, E: { a: gut ? "E" : "G" }, NW: { a: i % 2 ? "E" : "G" } }, pdfStand: tVor(2),
      leb: { stand: tVor(2), faecher: F.slice(0, 8).map(f => ({ fach: f, werte: [gut ? "b" : "c", "c"] })), summen: { av: {}, sv: {} }, av: gut ? "b" : (i % 5 === 3 ? "d" : "c"), sv: i % 7 === 2 ? "d" : "c",
        erwartet: gut ? "Erweiterter Sekundarabschluss I" : basis > 4 ? "Hauptschulabschluss" : "Realschulabschluss", errechnet: "", fehltage: String([0, 1, 0, 2, 4, 0, 1, 3, 0, 0, 2, 3, 0, 1, 0, 0, 0, 5, 0, 1, 0][i]), unent: String([0, 0, 0, 2, 1, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0][i]), zeugnis: [] } };
  }
  return JSON.stringify({ gid: g.id, jg: g.jg, stand: tVor(2), quellen: ["LEB-online (Demo)"], kinder });
}
const profilMd = () => `---\nschule: Demo-Gesamtschule Musterstadt\nbundesland: Niedersachsen\nschulform: Gesamtschule\nki_freigabe_schulleitung: ja\nloeschfrist_monate: 12\n---\n# Schulprofil (Demo)\n\nfaecher: [Informatik, Mathematik, Biologie]\njahrgaenge: [10, 11]\n\nbewertung:\n  gewichtung: { muendlich: 60, schriftlich: 40 }\n\nregeln:\n  fehlzeiten:\n    frist_schultage: 3\n    eltern_ab_unentschuldigt: 5\n`;
const einstellungenJs = () => `/* Demo · Meine Einstellungen. Erfundene Schule, keine echten Daten. */\nwindow.SA_EINSTELLUNGEN = {\n  schule: "Demo-Gesamtschule Musterstadt, Niedersachsen",\n  datenordner: "C:\\\\Demo\\\\schulassistenz",\n  schuelerdaten_freigabe: "erteilt",\n  lerngruppen: ["10d", "10-ma-e", "11a-bio"],\n  kuerzelliste: "Datenordner\\\\kuerzellisten (je Lerngruppe eine Datei)",\n  claude: "kopieren",\n  kalender_filter: { ohne_bezug: "ausblenden", jahrgaenge: [10, 11], klassen: ["10d", "11a"], faecher: ["Informatik", "Mathematik", "Biologie"], immer: ["Dienstbesprechung", "Zeugnis", "Elternsprechtag", "Bewertungsstopp", "Ferien"], nie: [] },\n  favoriten: ["stunde", "zeugnis-asv", "eltern", "pseudonymisierer"],\n  klassenbuch: "webuntis"\n};\nwindow.SA_MEINE_KACHELN = [\n  { id: "paddy", titel: "Paddy-Agent vorbereiten", kurz: "Schul-KI für eine Aufgabe einrichten", bereich: "material", typ: "claude", felder: ["thema"], auftrag: "Bereite einen Paddy-Agenten zum Thema {thema} vor.", stichworte: "ki chatbot paddy schul-ki", skill: "paddy-agent" }\n];\n`;

/* ---------- 4. Datenordner im Browser (wie ein Ordner auf der Festplatte) ---------- */
const FS_KEY = "fs";
const enc = new TextEncoder();
const b64 = u => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const ub = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let dateien = null;      // Map Pfad -> Uint8Array
let speicherT = null;
function fsSichern() { clearTimeout(speicherT); speicherT = setTimeout(() => { try { const o = {}; for (const [p, u] of dateien) o[p] = u === null ? null : b64(u); LS.setItem(FS_KEY, JSON.stringify(o)); } catch (e) { console.warn("Demo: Speichern im Browser nicht möglich", e); } }, 300); }
function fsStart() {
  try { const t = LS.getItem(FS_KEY); if (t) { const o = JSON.parse(t); dateien = new Map(Object.entries(o).map(([p, v]) => [p, v === null ? null : ub(v)])); return; } } catch (e) {}
  dateien = new Map();
  const put = (p, t) => dateien.set(p, enc.encode(t));
  put("profil/profil.md", profilMd());
  put("werkzeuge/startseite/meine-einstellungen.js", einstellungenJs());
  put("planung/stundenplan.ics", stundenplanIcs());
  put("planung/kalender/Schulkalender.ics", schulkalenderIcs());
  put("planung/aufgaben.md", aufgabenMd());
  for (const g of GRUPPEN) {
    put(`lerngruppen/${g.id}/gruppe.md`, gruppeText(g));
    for (let i = 0; i < g.n; i++) put(`lerngruppen/${g.id}/${kuerzelVon(g, i)}.md`, akteText(g, i));
    put(`kuerzellisten/Kuerzelliste-${g.id}.csv`, csvListe(g));
  }
  put("lerngruppen/kuerzel-verknuepfung.md", "# Kürzel-Verknüpfung (nur Kürzel)\n\n" + Array.from({ length: 13 }, (_, i) => `- P${pad(i + 1)} | I${pad(i + 9)} (10d), M${pad(i + 1)} (10-ma-e) | bestätigt ${tVor(30)}`).join("\n") + "\n");
  put("ausgaben/fehlzeiten/fehlzeiten-10d.tsv", fehlzeitenTsv());
  put("ausgaben/konferenz/konferenz-10d.json", konferenzJson());
  fsSichern();
}
class DemoDatei {
  constructor(pfad) { this.kind = "file"; this.pfad = pfad; this.name = pfad.split("/").pop(); }
  async getFile() { const u = dateien.get(this.pfad); if (!u) throw new DOMException("Datei fehlt", "NotFoundError"); const typ = /\.csv$/.test(this.name) ? "text/csv" : /\.json$/.test(this.name) ? "application/json" : "text/plain"; return new File([u], this.name, { type: typ, lastModified: Date.now() }); }
  async createWritable() { const pfad = this.pfad, teile = []; return {
    write: async d => { if (d && typeof d === "object" && !(d instanceof Blob) && !ArrayBuffer.isView(d) && !(d instanceof ArrayBuffer) && "data" in d) d = d.data; teile.push(typeof d === "string" ? enc.encode(d) : d instanceof Blob ? new Uint8Array(await d.arrayBuffer()) : d instanceof ArrayBuffer ? new Uint8Array(d) : new Uint8Array(d.buffer, d.byteOffset, d.byteLength)); },
    close: async () => { const n = teile.reduce((s, x) => s + x.length, 0), u = new Uint8Array(n); let o = 0; for (const x of teile) { u.set(x, o); o += x.length; } dateien.set(pfad, u); fsSichern(); },
    abort: async () => {}, truncate: async () => {} }; }
  async queryPermission() { return "granted"; } async requestPermission() { return "granted"; }
  async isSameEntry(x) { return !!x && x.pfad === this.pfad; }
}
class DemoOrdner {
  constructor(pfad, name) { this.kind = "directory"; this.pfad = pfad; this.name = name || pfad.split("/").filter(Boolean).pop() || "schulassistenz (Demo)"; }
  _p(n) { return this.pfad + n; }
  _hatOrdner(p) { for (const k of dateien.keys()) if (k.startsWith(p + "/")) return true; return false; }
  async getDirectoryHandle(n, o) { const p = this._p(n); if (!this._hatOrdner(p)) { if (!(o && o.create)) throw new DOMException("Ordner fehlt: " + n, "NotFoundError"); dateien.set(p + "/.ordner", null); fsSichern(); } return new DemoOrdner(p + "/", n); }
  async getFileHandle(n, o) { const p = this._p(n); if (!dateien.get(p)) { if (!(o && o.create)) throw new DOMException("Datei fehlt: " + n, "NotFoundError"); dateien.set(p, new Uint8Array()); fsSichern(); } return new DemoDatei(p); }
  async removeEntry(n, o) { const p = this._p(n); let weg = false; for (const k of [...dateien.keys()]) if (k === p || k.startsWith(p + "/")) { dateien.delete(k); weg = true; } if (!weg) throw new DOMException("fehlt", "NotFoundError"); fsSichern(); }
  async *entries() { const seen = new Set(); for (const k of [...dateien.keys()]) { if (!k.startsWith(this.pfad)) continue; const r = k.slice(this.pfad.length), i = r.indexOf("/"); const n = i < 0 ? r : r.slice(0, i); if (!n || n === ".ordner" || seen.has(n)) continue; seen.add(n); yield [n, i < 0 ? new DemoDatei(k) : new DemoOrdner(this.pfad + n + "/", n)]; } }
  async *values() { for await (const [, h] of this.entries()) yield h; }
  async *keys() { for await (const [n] of this.entries()) yield n; }
  [Symbol.asyncIterator]() { return this.entries(); }
  async queryPermission() { return "granted"; } async requestPermission() { return "granted"; }
  async isSameEntry(x) { return !!x && x.pfad === this.pfad; }
  async resolve(x) { return x && x.pfad && x.pfad.startsWith(this.pfad) ? x.pfad.slice(this.pfad.length).split("/").filter(Boolean) : null; }
}
fsStart();
const WURZEL = new DemoOrdner("", "schulassistenz (Demo)");
window.saDemo = { zuruecksetzen: demoZuruecksetzen, wurzel: WURZEL };
if (!("showDirectoryPicker" in window)) window.showDirectoryPicker = async () => WURZEL;
else { const alt = window.showDirectoryPicker; window.showDirectoryPicker = async () => WURZEL; window.showDirectoryPicker.alt = alt; }

/* ---------- 5. IndexedDB-Ersatz: „Datenordner“ ist immer der Demo-Ordner ---------- */
const idbDaten = new Map([["datenordner", WURZEL]]);
const req = (wert, fehler) => { const r = { result: wert, error: fehler || null, onsuccess: null, onerror: null, onupgradeneeded: null }; setTimeout(() => { if (fehler) r.onerror && r.onerror({ target: r }); else r.onsuccess && r.onsuccess({ target: r }); }, 0); return r; };
const fakeDb = { createObjectStore() { return {}; }, objectStoreNames: { contains: () => true }, close() {},
  transaction() { const t = { oncomplete: null, onerror: null, objectStore: () => ({
    get: k => req(idbDaten.get(k)), put: (v, k) => { idbDaten.set(k, v); return req(k); }, delete: k => { idbDaten.delete(k); return req(undefined); }, getAllKeys: () => req([...idbDaten.keys()]) }) };
    setTimeout(() => t.oncomplete && t.oncomplete({ target: t }), 5); return t; } };
const fakeIdb = { open() { const r = { result: fakeDb, onsuccess: null, onerror: null, onupgradeneeded: null }; setTimeout(() => { r.onupgradeneeded && r.onupgradeneeded({ target: r }); r.onsuccess && r.onsuccess({ target: r }); }, 0); return r; }, deleteDatabase() { return req(undefined); } };
try { Object.defineProperty(window, "indexedDB", { configurable: true, get: () => fakeIdb }); } catch (e) { console.warn("Demo: indexedDB nicht ersetzbar", e); }

/* ---------- 6. Helfer-Ersatz: chrome.storage und Antworten von IServ/WebUntis ---------- */
const chromeDaten = (() => { try { return JSON.parse(LS.getItem("chrome") || "{}"); } catch (e) { return {}; } })();
const chromeSichern = () => { try { LS.setItem("chrome", JSON.stringify(chromeDaten)); } catch (e) {} };
const lauscher = [];
const storageLocal = {
  get: async (k, cb) => { let r = {}; if (k == null) r = { ...chromeDaten }; else (Array.isArray(k) ? k : typeof k === "string" ? [k] : Object.keys(k)).forEach(x => { if (x in chromeDaten) r[x] = chromeDaten[x]; else if (k && typeof k === "object" && !Array.isArray(k)) r[x] = k[x]; }); r = JSON.parse(JSON.stringify(r)); cb && cb(r); return r; },
  set: async (o, cb) => { const ch = {}; for (const [k, v] of Object.entries(o)) { ch[k] = { oldValue: chromeDaten[k], newValue: v }; chromeDaten[k] = JSON.parse(JSON.stringify(v ?? null)); } chromeSichern(); lauscher.forEach(f => { try { f(ch, "local"); } catch (e) {} }); cb && cb(); },
  remove: async (k, cb) => { [].concat(k).forEach(x => delete chromeDaten[x]); chromeSichern(); cb && cb(); },
  clear: async cb => { Object.keys(chromeDaten).forEach(x => delete chromeDaten[x]); chromeSichern(); cb && cb(); }
};
const sess = {}; const storageSession = { get: async k => { const r = {}; [].concat(k || Object.keys(sess)).forEach(x => { if (x in sess) r[x] = sess[x]; }); return r; }, set: async o => { Object.assign(sess, o); }, remove: async k => { [].concat(k).forEach(x => delete sess[x]); } };

const MAILS = () => [
  { id: "1@a", mb: "INBOX", uid: 101, zeit: new Date(Date.now() - 35 * 60e3).toISOString(), von: "Eltern von I07", betreff: "Krankmeldung I07 für heute und morgen", anhang: false,
    text: "Guten Morgen,\n\nI07 hat seit gestern Abend Fieber und bleibt heute und morgen zu Hause. Eine schriftliche Entschuldigung bringt I07 nach der Genesung mit.\n\nViele Grüße" },
  { id: "2@a", mb: "INBOX", uid: 102, zeit: new Date(Date.now() - 2 * 3600e3).toISOString(), von: "P1", betreff: `Vertretung ${WT[wtag(VERTR)]} 1./2. Stunde: Material liegt im Fach`, anhang: true,
    text: `Hallo,\n\nfür die Vertretung am ${WT[wtag(VERTR)]} in der 1./2. Stunde liegt das Arbeitsblatt zu quadratischen Gleichungen in meinem Fach. Die Lösungen hängen an.\n\nDanke dir!` },
  { id: "3@a", mb: "INBOX", uid: 103, zeit: new Date(Date.now() - 26 * 3600e3).toISOString(), von: "Schulleitung", betreff: "Einladung Zeugniskonferenzen Jahrgang 10", anhang: true,
    text: "Liebe Kolleginnen und Kollegen,\n\nanbei die Einladung zu den Zeugniskonferenzen. Bitte tragt die Noten bis zum Bewertungsstopp ein und bringt für eure Klasse die Tischvorlage mit.\n\nBeste Grüße" },
  { id: "4@a", mb: "INBOX", uid: 104, zeit: new Date(Date.now() - 50 * 3600e3).toISOString(), von: "Eltern von M14", betreff: "Bitte um ein Gespräch zur Mathenote", anhang: false,
    text: "Sehr geehrte Lehrkraft,\n\nwir machen uns Sorgen wegen der letzten Klassenarbeit von M14. Hätten Sie in den nächsten zwei Wochen Zeit für ein kurzes Gespräch?\n\nFreundliche Grüße" }
];
let mailsWeg = new Set();
function isDirekt(m) {
  const d = {};
  if (m.teile.includes("mail")) { const l = MAILS().filter(x => !mailsWeg.has(x.id)); d.mail = { ungelesen: l.length + 3, liste: l.map(({ text, ...x }) => x), elternbriefe: 1 }; }
  if (m.teile.includes("krank")) d.krank = { schule: 23, meine: [
    { kuerzel: "I07", klasse: "10d", von: iso(heute), bis: tNach(1), stVon: null, stBis: null, beurlaubung: false, schriftlich: false, offen: true },
    { kuerzel: "I13", klasse: "10d", von: iso(heute), bis: iso(heute), stVon: 1, stBis: 4, beurlaubung: false, schriftlich: true, offen: false },
    { kuerzel: "B05", klasse: "11a", von: tVor(1), bis: iso(heute), stVon: null, stBis: null, beurlaubung: false, schriftlich: true, offen: false } ] };
  if (m.teile.includes("antraege")) d.antraege = { offen: 2 };
  return { ok: true, stand: Date.now(), daten: d, fehler: {} };
}
function wuDirekt(m) {
  const d = {}, h = iso(heute), mo = tNach(1);
  const st = (tag, s, extra) => ({ tag, von: STUNDEN[s - 1][0], bis: STUNDEN[s - 1][1], art: "NORMAL_TEACHING_PERIOD", status: "CHANGED", detail: "", fach: "", klasse: "", raum: "", fachAlt: "", klasseAlt: "", raumAlt: "", lehrkraftGeaendert: false, geaendert: true, name: "", text: "", ...extra });
  if (m.teile.includes("plan")) d.plan = [
    st(h, 5, { fach: "Bio", klasse: "11a", raum: "N1.03", raumAlt: "N2.14", text: "Raumtausch wegen Prüfung" }),
    st(iso(VERTR), 1, { fach: "Ma", klasse: "9c", raum: "A2.01", detail: "SUBSTITUTED", status: "ADDITIONAL", text: "Vertretung, Material im Fach" }),
    st(iso(VERTR), 2, { fach: "Ma", klasse: "9c", raum: "A2.01", detail: "SUBSTITUTED", status: "ADDITIONAL", text: "Vertretung, Material im Fach" }),
    st(iso(EXK), 1, { fach: "Inf", klasse: "10d", raum: "PC-Raum 2", status: "CANCELLED", text: "Exkursion Jg. 10" }),
    st(iso(EXK), 2, { fach: "Inf", klasse: "10d", raum: "PC-Raum 2", status: "CANCELLED", text: "Exkursion Jg. 10" }),
    { ...st(tNach(2), 4, { art: "BREAK_SUPERVISION", status: "ADDITIONAL", raum: "Schulhof", text: "" }), von: "11:25", bis: "11:45" } ];
  if (m.teile.includes("pruefungen")) d.pruefungen = [
    { tag: iso(naechster(2, 3)), von: "07:55", bis: "09:30", name: "Klassenarbeit 2", art: "Klassenarbeit", fach: "Ma", klassen: "10 E", raeume: "A1.07", anzahl: 21, text: "" },
    { tag: iso(naechster(2, 3)), von: "09:50", bis: "10:35", name: "Englisch-Test", art: "Test", fach: "En", klassen: "10d", raeume: "B0.12", anzahl: 21, text: "" },
    { tag: iso(naechster(3, 3)), von: "09:50", bis: "11:25", name: "Klausur 2", art: "Klausur", fach: "Bio", klassen: "11a", raeume: "N2.14", anzahl: 17, text: "" },
    { tag: iso(naechster(1, 3)), von: "09:50", bis: "10:35", name: "Lernkontrolle Datenbanken", art: "Test", fach: "Inf", klassen: "10d", raeume: "PC-Raum 2", anzahl: 21, text: "" } ];
  if (m.teile.includes("hausaufgaben")) d.hausaufgaben = [
    { id: 1, tag: tVor(2), faellig: tNach(1), fach: "Ma", klasse: "10 E", eigen: true, text: "S. 84 Nr. 3a–d, 5", bemerkung: "", erledigt: false },
    { id: 2, tag: tVor(1), faellig: tNach(2), fach: "Inf", klasse: "10d", eigen: true, text: "Datenbankentwurf fertigstellen (ER-Modell)", bemerkung: "", erledigt: false },
    { id: 3, tag: tVor(1), faellig: tNach(3), fach: "De", klasse: "10d", eigen: false, text: "Erörterung: Gliederung", bemerkung: "", erledigt: false } ];
  if (m.teile.includes("offen")) d.offen = { gesamt: 2, stunden: 64, liste: [
    { tag: tVor(1), von: "09:50", bis: "10:35", fach: "Inf", klassen: "10d", anwesenheit: false, thema: true },
    { tag: tVor(3), von: "07:55", bis: "08:40", fach: "Ma", klassen: "10 E", anwesenheit: true, thema: true } ] };
  return { ok: true, stand: Date.now(), daten: d, fehler: {} };
}
function wuStunden() {
  const t = wtag(heute), out = [];
  for (const [s, titel] of (PLAN[t] || [])) { const fach = titel.split(" ")[0], kl = titel.split(" ").slice(1).join(" "); const v = out[out.length - 1];
    if (v && v._t === titel && v.bis === STUNDEN[s - 2][1]) { v.bis = STUNDEN[s - 1][1]; v.ids.push(1000 + s); v.themen.push({ periodId: 1000 + s, text: "", kann: true }); continue; }
    out.push({ _t: titel, ids: [1000 + s], tag: iso(heute), von: STUNDEN[s - 1][0], bis: STUNDEN[s - 1][1], fach, klasse: kl, themen: [{ periodId: 1000 + s, text: "", kann: true }] }); }
  return out.map(({ _t, ...x }) => x);
}
const warte = ms => new Promise(r => setTimeout(r, ms));
async function antwort(m) {
  if (!m || !m.cmd) return {};
  await warte(250 + Math.random() * 350);           // wie eine echte Abfrage
  switch (m.cmd) {
    case "is-direkt": return isDirekt(m);
    case "is-mail": {
      const x = MAILS().find(y => y.uid === m.uid);
      if (m.op === "zeigen") return x ? { ok: true, text: x.text, gekuerzt: false, anhaenge: x.anhang ? 1 : 0, ungelesen: true } : { ok: false, fehler: "Mail nicht gefunden." };
      if (m.op === "gelesen") { if (x) mailsWeg.add(x.id); return { ok: true }; }
      if (m.op === "ungelesen") { if (x) mailsWeg.delete(x.id); return { ok: true }; }
      if (m.op === "antworten") { hinweis("In der Demo ist kein IServ verbunden. Im Alltag öffnet sich hier die Mail in IServ zum Antworten."); return { ok: true }; }
      return { ok: true };
    }
    case "wu-direkt": return wuDirekt(m);
    case "wu-stoff": if (m.op === "schreiben") return { ok: true, eingetragen: (m.ids || []).length, stimmt: true }; return { ok: true, stand: Date.now(), stunden: wuStunden() };
    case "wu-abw": if (m.op === "spaet") return { ok: true, eingetragen: (m.kinder || []).map(k => k.k), bestaetigt: true }; return { ok: true, eingetragen: (m.kinder || []).map(k => k.k), schon: [], unbekannt: [], bestaetigt: true };
    case "tab": hinweis(/werkzeuge\//.test(m.url || "") ? "Das Werkzeug öffnet sich in einem neuen Fenster. Bitte Pop-ups für diese Seite erlauben." : "In der Demo ist keine Schulplattform verbunden. Im Alltag öffnet sich hier IServ, WebUntis oder LEB-online in einem neuen Tab."); return { ok: true };
    case "leb-oeffnen": hinweis("In der Demo ist LEB-online nicht verbunden. Im Alltag öffnet der Helfer LEB-online und füllt die Noten vor. Speichern tust du dort selbst."); return { ok: true };
    case "datei-oeffnen": hinweis("In der Demo gibt es keinen Ordner auf dem Rechner."); return { ok: true };
    case "neustart": location.reload(); return { ok: true };
    case "dav": return { ok: false, status: 404, fehlt: true, fehler: "In der Demo gibt es kein IServ-Laufwerk." };
    case "ical": return { ok: false, fehler: "In der Demo kommt der Stundenplan aus der Beispieldatei." };
    case "wu-export": case "kb-export": return { ok: true, fertig: false, hinweis: "In der Demo sind die Fehlzeiten schon geladen (Stand heute)." };
    default: return { ok: true };
  }
}
window.chrome = {
  storage: { local: storageLocal, session: storageSession, sync: storageLocal, onChanged: { addListener: f => lauscher.push(f), removeListener: f => { const i = lauscher.indexOf(f); if (i >= 0) lauscher.splice(i, 1); } } },
  runtime: { id: "schulassistenz-demo", lastError: null, sendMessage: (m, cb) => { const p = antwort(m); if (typeof cb === "function") p.then(cb); return p; },
    onMessage: { addListener() {} }, getURL: p => "../" + String(p || "").replace(/^\//, ""), getManifest: () => ({ version: "0.55.0", name: "Schulassistenz-Helfer (Demo)" }), openOptionsPage() { hinweis("Die Einstellungen des Helfers gibt es in der Demo nicht."); } },
  tabs: { create: async o => { hinweis("In der Demo ist keine Schulplattform verbunden."); return {}; }, query: async () => [] }
};

/* Werkzeuge (Pseudonymisierer, Abschluss-Check) als Ebene mit Zurück-Knopf statt neuem Fenster */
const fensterAlt = window.open ? window.open.bind(window) : null;
window.open = function (url, ziel, opt) {
  if (!/werkzeuge\/[^/]+\.html/.test(String(url || ""))) return fensterAlt ? fensterAlt(url, ziel, opt) : null;
  let eb = document.getElementById("demo-werkzeug"); if (eb) eb.remove();
  eb = document.createElement("div"); eb.id = "demo-werkzeug"; eb.setAttribute("role", "dialog"); eb.setAttribute("aria-modal", "true");
  const name = /pseudonym/.test(url) ? "Pseudonymisierer" : /abschluss/.test(url) ? "Abschluss-Check (AVO)" : "Werkzeug";
  eb.setAttribute("aria-label", name);
  eb.innerHTML = `<div class="demo-wz-kopf"><button type="button" class="demo-wz-zu" title="Zurück zur Startseite (Esc)">← Zurück zur Startseite</button><span class="demo-wz-pfad">Werkzeuge › ${name}</span></div><iframe title="${name}"></iframe>`;
  document.body.appendChild(eb);
  const fr = eb.querySelector("iframe"); fr.src = url;
  const zu = () => { eb.remove(); document.removeEventListener("keydown", esc, true); };
  const esc = e => { if (e.key === "Escape" && document.getElementById("demo-werkzeug")) { e.stopPropagation(); zu(); } };
  document.addEventListener("keydown", esc, true);
  eb.querySelector(".demo-wz-zu").onclick = zu; eb.querySelector(".demo-wz-zu").focus();
  fr.addEventListener("load", () => { try { fr.contentWindow.addEventListener("keydown", esc, true); } catch (e) { /* andere Herkunft: Esc wirkt dann nur außerhalb des Werkzeugs */ } });
  return fr.contentWindow;
};

/* Startwerte der Startseite (localStorage „sa-…“), nur beim ersten Öffnen */
if (LS.getItem("sa-demo-start") === null) {
  const s = (k, v) => LS.setItem("sa-" + k, JSON.stringify(v));
  s("demo-start", Date.now());
  s("wu-direkt", { plan: true, pruefungen: true, hausaufgaben: true, offen: true });
  s("wu-host", "https://demo-schule.webuntis.com");
  s("wu-schreiben", { stoff: true, abw: true, spaet: false });
  s("is-direkt", { mail: true, krank: true, antraege: true });
  s("is-host", "https://demo-schule.example");
  s("plan-zuordnung", { "Inf 10d": "10d", "Ma 10 E": "10-ma-e", "Bio 11a": "11a-bio", "Tutorstunde 10d": "10d" });
  s("konf-an", true);
  s("namen-zeigen", false);
  s("neu-gesehen", "9.9.9");
  s("sich-letzte", Date.now());
  { const g = GRUPPEN[0], kurse = [], mit = {}, nv = {};
    const gutV = i => 1 + ((i * 7) % 11) / 2.6 < 2.6;
    const regel = { D: gutV, M: i => i >= 8, E: gutV, NW: i => i % 2 === 1 };
    const FN = { D: "Deutsch", M: "Mathematik", E: "Englisch", NW: "Naturwissenschaften" };
    for (const f of ["D", "M", "E", "NW"]) for (const a of ["E", "G"]) { const id = `${f}-${a}`; kurse.push({ id, titel: `10 ${a}-Kurs - ${FN[f]}`, lehrer: "Lehrkraft " + id, kinder: [], fach: FN[f], s: f, sj: "" }); nv[id] = a;
      mit[id] = Array.from({ length: g.n }, (_, i) => i).filter(i => regel[f](i) === (a === "E")).map(i => kuerzelVon(g, i)); }
    s("konf-kursliste:10d", { stand: tVor(2), kurse, mitglieder: mit }); s("konf-kursniveau", nv); }
  chromeDaten.saKonfAn = true; chromeDaten.saSicherungLetzte = Date.now(); chromeSichern();
}

// Bei jedem Öffnen: Erinnerungen, die in einer Vorführung nur stören, auf später schieben (Funktionen bleiben unter ⚙ erreichbar)
{ const s = (k, v) => LS.setItem("sa-" + k, JSON.stringify(v)), weit = iso(plus(heute, 30));
  s("kl-spaeter", weit); s("spiegel-spaeter", weit); s("sich-letzte-usb", iso(heute)); }

/* ---------- 7. Kennzeichnung „Demo“ und Hinweise auf Paddy ---------- */
let hinweisT = null;
function hinweis(text) {
  let el = document.getElementById("demo-hinweis");
  if (!el) { el = document.createElement("div"); el.id = "demo-hinweis"; el.setAttribute("role", "status"); document.body.appendChild(el); }
  el.innerHTML = `<span>${text.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]))}</span><button type="button" aria-label="Hinweis schließen" title="Schließen (Esc)">✕</button>`;
  el.hidden = false; el.querySelector("button").onclick = () => { el.hidden = true; };
  clearTimeout(hinweisT); hinweisT = setTimeout(() => { el.hidden = true; }, 7000);
}
window.saDemo.hinweis = hinweis;
const CSS = `
#demo-leiste{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;justify-content:center;padding:7px 16px;background:#2b2335;color:#efe8da;border-bottom:1px solid #6d5a86;font:14px/1.4 "SA Work Sans","Segoe UI",system-ui,sans-serif;position:relative;z-index:5}
#demo-leiste b{color:#d9c6f5}#demo-leiste .demo-t{overflow-wrap:anywhere}
#demo-leiste button{font:inherit;font-size:13px;min-height:28px;padding:3px 10px;border-radius:8px;border:1px solid #6d5a86;background:transparent;color:#efe8da;cursor:pointer}
#demo-leiste button:hover{background:#3a2f49}#demo-leiste button:focus-visible,#demo-hinweis button:focus-visible,.demo-paddy button:focus-visible{outline:2px solid #8fb3e8;outline-offset:2px}
#demo-hinweis{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);max-width:min(560px,calc(100vw - 24px));display:flex;gap:10px;align-items:flex-start;background:#2b2335;color:#efe8da;border:1px solid #6d5a86;border-radius:10px;padding:10px 12px;font:14px/1.45 "SA Work Sans","Segoe UI",system-ui,sans-serif;z-index:9999;box-shadow:0 8px 24px rgba(0,0,0,.4)}
#demo-hinweis[hidden]{display:none}#demo-hinweis span{overflow-wrap:anywhere}
#demo-hinweis button{all:unset;cursor:pointer;min-width:24px;min-height:24px;display:grid;place-items:center;border-radius:6px}
.demo-paddy{margin:10px 0 2px;border:1px solid #6d5a86;border-left:4px solid #b79be0;background:#2b2335;border-radius:6px 10px 10px 6px;padding:10px 12px;font-size:13.5px;line-height:1.5;color:#efe8da}
.demo-paddy b{color:#d9c6f5}.demo-paddy p{margin:0}.demo-paddy p+p{margin-top:6px}.demo-paddy ol{margin:6px 0 0;padding-left:20px}
.demo-paddy .demo-paddy-k{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.demo-paddy button{font:inherit;font-size:13px;min-height:28px;padding:3px 10px;border-radius:8px;border:1px solid #b79be0;background:#b79be0;color:#1b1424;cursor:pointer;font-weight:600}
.demo-paddy button.ghost{background:transparent;color:#efe8da;border-color:#6d5a86;font-weight:400}
.demo-paddy .demo-ok{color:#8fcf9f}
#demo-material{position:fixed;inset:0;background:rgba(10,9,8,.6);display:grid;place-items:center;z-index:9998;padding:12px}
#demo-material[hidden]{display:none}
#demo-material .demo-box{background:#22201d;color:#efe8da;border:1px solid #38342f;border-radius:12px;max-width:720px;width:100%;max-height:calc(100vh - 24px);overflow:auto;padding:18px 20px;font:14.5px/1.5 "SA Work Sans","Segoe UI",system-ui,sans-serif}
#demo-material h2{font-family:"SA Lora",Georgia,serif;font-size:21px;margin:0 30px 6px 0}
#demo-material h3{font-size:15px;margin:14px 0 4px;font-style:normal;font-family:inherit;font-weight:600}
#demo-material textarea{width:100%;min-height:150px;background:#191816;color:#efe8da;border:1px solid #38342f;border-radius:8px;padding:8px;font:13.5px/1.45 "Cascadia Mono",Consolas,monospace}
#demo-material .demo-zu{position:sticky;top:0;float:right;font:inherit;min-width:32px;min-height:32px;border-radius:8px;border:1px solid #38342f;background:#2a2724;color:#efe8da;cursor:pointer}
#demo-material ol{padding-left:22px;margin:4px 0}#demo-material li{margin:2px 0}
#demo-material .demo-k{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}
#demo-material .demo-k button{font:inherit;font-size:13.5px;min-height:30px;padding:4px 12px;border-radius:8px;border:1px solid #8fb3e8;background:#8fb3e8;color:#11161e;cursor:pointer;font-weight:600}
#demo-material .demo-dl{display:inline-flex;align-items:center;min-height:30px;padding:4px 12px;border-radius:8px;border:1px solid #8fb3e8;color:#8fb3e8;text-decoration:none;font-size:13.5px}
#demo-material .demo-dl:focus-visible{outline:2px solid #efe8da;outline-offset:2px}
#demo-material .demo-k button.ghost{background:transparent;color:#efe8da;border-color:#38342f;font-weight:400}
#demo-material .note{color:#aaa196;font-size:13px}
#demo-werkzeug{position:fixed;inset:0;z-index:9990;background:#191816;display:flex;flex-direction:column}
#demo-werkzeug .demo-wz-kopf{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;padding:8px 14px;background:#22201d;border-bottom:1px solid #38342f;font:14px/1.4 "SA Work Sans","Segoe UI",system-ui,sans-serif;color:#aaa196}
#demo-werkzeug .demo-wz-zu{font:inherit;font-weight:600;min-height:32px;padding:4px 12px;border-radius:8px;border:1px solid #8fb3e8;background:#8fb3e8;color:#11161e;cursor:pointer}
#demo-werkzeug .demo-wz-zu:focus-visible{outline:2px solid #efe8da;outline-offset:2px}
#demo-werkzeug iframe{flex:1;width:100%;border:0;background:#191816}
@media (prefers-reduced-motion: reduce){#demo-hinweis{transition:none}}
@media print{#demo-leiste,#demo-hinweis,#demo-material,.demo-paddy,#demo-werkzeug .demo-wz-kopf{display:none!important}}`;

function materialZeigen() {
  let el = document.getElementById("demo-material");
  if (!el) {
    el = document.createElement("div"); el.id = "demo-material"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "demo-mat-h");
    el.innerHTML = `<div class="demo-box"><button class="demo-zu" type="button" aria-label="Schließen" title="Schließen (Esc)">✕</button>
      <h2 id="demo-mat-h">Über diese Demo</h2>
      <p>Alle Kinder, Namen, Noten, Mails und Termine sind <b>erfunden</b>. Die Seite ist mit nichts verbunden: kein IServ, kein WebUntis, kein LEB-online, keine KI. Was du hier einträgst, bleibt nur in diesem Browser.</p>
      <h3>Probedateien für den Pseudonymisierer</h3>
      <p>Ein Elternbrief (Word) und eine Notenliste (Excel) mit Namen aus der Demo-Klasse 10d. Unter Werkzeuge › Pseudonymisierer erst „Meine Kürzellisten von der Startseite übernehmen“, dann im Reiter 2 die Datei hineinziehen.</p>
      <div class="demo-k"><a class="demo-dl" href="../Demo-Material/Elternbrief_Ulmenkamp.docx" download>Elternbrief (Word)</a><a class="demo-dl" href="../Demo-Material/Klassenarbeit-1_10d_Ergebnisse.xlsx" download>Notenliste (Excel)</a></div>
      <p class="note">Beide liegen auch im Ordner „Demo-Material“ neben „Demo starten.html“.</p>
      <h3>Was die KI übernimmt</h3>
      <p>Überall, wo „Auftrag kopieren“ steht, entsteht ein fertiger Auftrag, in dem nur Kürzel vorkommen. Den kann Claude bearbeiten oder <b>Paddy, die Schul-KI</b>. Für wiederkehrende Aufgaben (Zeugnisbemerkungen, Elternbriefe, Lernpläne) lässt sich je ein Paddy-Agent mit fester Anleitung einrichten.</p>
      <h3>Demo neu beginnen</h3>
      <p class="note">Löscht alles, was in der Demo eingetragen wurde, und lädt die Beispieldaten neu.</p>
      <div class="demo-k"><button type="button" class="ghost" id="demo-reset">Demo zurücksetzen</button><span class="note" id="demo-reset-hinweis" role="status"></span></div></div>`;
    document.body.appendChild(el);
    const zu = () => { el.hidden = true; const b = document.getElementById("demo-info"); if (b) b.focus(); };
    el.querySelector(".demo-zu").onclick = zu;
    el.addEventListener("click", e => { if (e.target === el) zu(); });
    el.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); zu(); } });
    let scharf = false;
    el.querySelector("#demo-reset").onclick = e => { if (!scharf) { scharf = true; e.target.textContent = "Wirklich zurücksetzen?"; el.querySelector("#demo-reset-hinweis").textContent = "Zum Bestätigen noch einmal klicken."; setTimeout(() => { scharf = false; e.target.textContent = "Demo zurücksetzen"; el.querySelector("#demo-reset-hinweis").textContent = ""; }, 4000); return; } demoZuruecksetzen(); };
  }
  el.hidden = false; el.querySelector(".demo-zu").focus();
}
function leiste() {
  if (document.getElementById("demo-leiste")) return;
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  const l = document.createElement("div"); l.id = "demo-leiste"; l.setAttribute("role", "note");
  l.innerHTML = `<span class="demo-t"><b>Demo</b> · erfundene Daten, nichts ist mit IServ, WebUntis, LEB-online oder einer KI verbunden</span><button type="button" id="demo-info" title="Probetext, Hinweise zur KI, Demo zurücksetzen">Über die Demo</button>`;
  document.body.prepend(l);
  l.querySelector("#demo-info").onclick = materialZeigen;
}
// Auftrags-Fenster: Hinweis, dass der Auftrag (nur Kürzel) auch an Paddy gehen kann
function paddyKasten(panel) {
  if (!panel || panel.querySelector(".demo-paddy") || !panel.querySelector("#p-text")) return;
  const titel = (panel.querySelector("h4") || {}).textContent || "diese Aufgabe";
  const box = document.createElement("div"); box.className = "demo-paddy"; box.setAttribute("role", "note");
  box.innerHTML = `<p><b>Auch mit Paddy, der Schul-KI:</b> Der Auftrag oben enthält nur Kürzel, keine Namen. Du kannst ihn genauso in Paddy einfügen.</p>
    <ol><li>„Auftrag kopieren“ klicken.</li><li>Paddy öffnen, am besten einen Agenten für „${titel.replace(/[<>&]/g, "")}“.</li><li>Einfügen (Strg+V). Ergebnis prüfen, Namen setzt du erst danach lokal ein.</li></ol>
    <p class="note">Einen eigenen Paddy-Agenten mit fester Anleitung für diese Aufgabe kann man einmal vorbereiten und dann im Kollegium teilen.</p>`;
  const akt = panel.querySelector(".actions"); if (akt) akt.before(box); else panel.appendChild(box);
  const kopie = panel.querySelector("#p-copy"); if (kopie) { kopie.textContent = "Auftrag kopieren (für Claude oder Paddy)"; }
}
// Kopier-Rückmeldung nennt beide
function kopierTextAnpassen() {
  if (typeof window.kopiere !== "function" || window.kopiere.__demo) return;
  const alt = window.kopiere;
  window.kopiere = function (text, toast, el) { alt(text, toast, el); setTimeout(() => { if (toast && /In Claude mit Strg\+V/.test(toast.textContent)) toast.textContent = "Kopiert. In Claude oder Paddy mit Strg+V einfügen."; }, 60); };
  window.kopiere.__demo = true;
}
const beobachter = new MutationObserver(() => {
  document.querySelectorAll(".panel").forEach(paddyKasten);
  kopierTextAnpassen();
});
const los = () => {
  leiste();
  beobachter.observe(document.body, { childList: true, subtree: true });
  document.addEventListener("keydown", e => { if (e.key === "Escape") { const h = document.getElementById("demo-hinweis"); if (h && !h.hidden) h.hidden = true; } });
};
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", los); else los();
// Erster Start: Ansicht „Heute“
if (!location.hash) history.replaceState(null, "", "#heute");
})();
