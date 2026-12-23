/* Schulassistenz-Helfer · WebUntis: Unterrichtsinhalte, Kurslisten, freie Räume und Zeiten (ab 0.65)
   Ergänzt webuntis-bg.js und nutzt dessen Abfragen (wudToken, wudJson, wudBericht). Alles nur lesend und nur auf Klick der Lehrkraft.
   - „stoff“:   Bericht „Arbeitsbericht je Tag“ der eigenen Klasse (Datum, Stunde, Fach, Lehrkraft-Kürzel, Thema, Entfall) und die Hausaufgaben.
   - „themen“:  Bericht „Arbeitsbericht pro Unterricht“ der eigenen Kurse. Die Spalte mit den Abwesenden wird hier verworfen.
   - „liste“:   Kursliste für das Anlegen und Abgleichen einer Lerngruppe. Weitergegeben werden nur Nachname, Vorname, Klasse, Ein- und Austritt;
                Geschlecht, E-Mail und Telefon werden hier verworfen. Die Startseite speichert die Namen nur in der Kürzelliste.
   - „raster“, „auswahl“, „belegt“: Stundenraster und Ferien, Kürzel von Räumen, Lehrkräften und Klassen, belegte Zeiten eines Tages oder einer Woche.
   Aufbau der Berichte am 23.12.2026 im echten WebUntis nachgesehen (nur Spalten und Anzahlen). */
const WUM_GLEICHZEITIG = 8;
// Tabelle mit Tabulatoren; Felder in Anführungszeichen dürfen Kommas und Zeilenumbrüche enthalten
function wumTabelle(text) {
  const aus = []; let zeile = [], feld = "", zitat = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (zitat) { if (c !== '"') feld += c; else if (text[i + 1] === '"') { feld += '"'; i++; } else zitat = false; }
    else if (c === '"' && !feld) zitat = true;
    else if (c === "\t" || c === "\n") { zeile.push(feld.replace(/\r$/, "").trim()); feld = ""; if (c === "\n") { aus.push(zeile); zeile = []; } }
    else feld += c;
  }
  if (feld || zeile.length) { zeile.push(feld.trim()); aus.push(zeile); }
  return aus.filter(z => z.some(Boolean));
}
function wumSpalten(tab, soll) {
  const kopf = tab[0] || [], s = {};
  for (const [name, [re, pflicht]] of Object.entries(soll)) { s[name] = kopf.findIndex(x => re.test(x)); if (pflicht && s[name] < 0) throw new WudFehler("aufbau", "Der Bericht aus WebUntis sieht anders aus als erwartet."); }
  return tab.slice(1).map(z => Object.fromEntries(Object.entries(s).map(([name, i]) => [name, i < 0 ? "" : z[i] || ""])));
}
const wumDatum = v => { const m = String(v || "").match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})/); return m ? (m[3].length === 2 ? "20" + m[3] : m[3]) + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0") : ""; };
const wumStunden = v => { const m = String(v || "").match(/(\d+)(?:\s*[-–]\s*(\d+))?/); return m ? [+m[1], +(m[2] || m[1])] : [0, 0]; };   // „1 - 2“ oder „3“
function wumStoff(text) {
  return wumSpalten(wumTabelle(text), { tag: [/^datum$/i, 1], stunde: [/^stunde$/i, 1], fach: [/^fach$/i, 1], lehr: [/^lehrkraft/i], thema: [/^thema$/i, 1], entfall: [/^entfall$/i] })
    .map(z => { const [a, b] = wumStunden(z.stunde), entfall = /^ja$/i.test(z.entfall); return { tag: wumDatum(z.tag), a, b, fach: z.fach, lehr: z.lehr, thema: entfall ? "" : z.thema, entfall }; }).filter(z => z.tag);
}
function wumThemen(text) {
  return wumSpalten(wumTabelle(text), { klasse: [/^klasse/i], fach: [/^fach$/i], tag: [/^datum$/i, 1], stunde: [/^stunde$/i, 1], lehr: [/^lehrkraft/i], thema: [/^thema$/i, 1], bemerkung: [/^anmerkung/i], haus: [/^hausaufgabe/i] })
    .map(z => { const [a, b] = wumStunden(z.stunde); return { tag: wumDatum(z.tag), a, b, fach: z.fach, thema: z.thema, bemerkung: z.bemerkung, haus: z.haus, vertreten: /\(/.test(z.lehr) }; }).filter(z => z.tag);
}
function wumListe(text) {
  return wumSpalten(wumTabelle(text), { nach: [/^(lang|nach)name$/i, 1], vor: [/^vorname$/i, 1], klasse: [/^klasse/i], ein: [/^eintritt/i], aus: [/^austritt/i] })
    .map(z => ({ nach: z.nach, vor: z.vor, klasse: z.klasse, ein: wumDatum(z.ein), aus: wumDatum(z.aus) })).filter(z => z.nach || z.vor);
}
const wumHaus = j => ((j && j.homeworkList) || []).map(x => ({ tag: wudTag(x.date), faellig: wudTag(x.dueDate), fach: wudKurz(x.subject), lehr: String(x.createdByUser || "").slice(0, 20), text: wudText(x.homework), bemerkung: wudText(x.remark) })).filter(x => x.text || x.bemerkung);

const WUM_RAEUME = { ROOM: ["rooms", "room"], TEACHER: ["teachers", "teacher"], CLASS: ["classes", "class"] };
const wumTage = m => { const von = String(m.von), bis = String(m.bis); if (![von, bis].every(x => /^\d{4}-\d\d-\d\d$/.test(x)) || von > bis) throw new WudFehler("intern", "Zeitraum nicht erlaubt."); return { von, bis }; };
const wumNummern = l => { l = (Array.isArray(l) ? l : []).map(Number).filter(x => Number.isInteger(x) && x > 0); if (!l.length) throw new WudFehler("intern", "Nichts ausgewählt."); return l; };
async function wumLesen(o, m) {
  const { t, pid } = await wudToken(o);
  if (m.op === "stoff") {
    const { von, bis } = wumTage(m), [id] = wumNummern([m.klasse]);
    const zeilen = wumStoff(await wudBericht(o, wudBerichtAdresse("stoff", id, pid, von, bis), /^Klasse\t.*Thema/));
    let haus = [], hausFehler = "";
    try { haus = wumHaus(await wudJson(o, t, "rest/view/v1/classreg/homework/list", { classId: id, teacherId: null, subjectId: null, dateRangeType: "CUSTOM", dateRange: { start: von, end: bis } })); }
    catch (e) { if (e.art === "abgemeldet") throw e; hausFehler = String(e.message || e); }   // die Themen sind trotzdem da, die Startseite nennt den Grund
    return { ok: true, zeilen, haus, hausFehler };
  }
  if (m.op === "themen") {
    const { von, bis } = wumTage(m), zeilen = [];
    for (const id of wumNummern(m.ids).slice(0, 20)) zeilen.push(...wumThemen(await wudBericht(o, wudBerichtAdresse("themen", id, pid, von, bis), /^[^\n]*\tThema\t/)));
    return { ok: true, zeilen: zeilen.sort((x, y) => (x.tag + String(x.a).padStart(2, "0")).localeCompare(y.tag + String(y.a).padStart(2, "0"))) };
  }
  if (m.op === "liste") {
    const { von, bis } = wumTage(m), alle = new Map();
    for (const id of wumNummern(m.ids).slice(0, 20)) for (const k of wumListe(await wudBericht(o, wudBerichtAdresse("liste", id, pid, von, bis), /^[^\n]*name\t[^\n]*Vorname/i))) alle.set([k.nach, k.vor, k.klasse].join("|"), k);
    return { ok: true, kinder: [...alle.values()] };
  }
  if (m.op === "raster") {
    const j = await wudJson(o, t, "rest/view/v1/app/data"), sj = (j && j.currentSchoolYear) || {};   // Angaben zur eigenen Person darin werden nicht angefasst
    const stunden = ((sj.timeGrid && sj.timeGrid.units) || []).map(u => ({ nr: u.unitOfDay, von: wudZeit(u.startTime), bis: wudZeit(u.endTime) })).filter(u => u.von && u.bis);
    return { ok: true, stunden, ferien: ((j && j.holidays) || []).map(f => ({ name: String(f.name || "").slice(0, 60), von: wudTag(f.start), bis: wudTag(f.end) })) };
  }
  if (m.op === "auswahl") {
    const { von, bis } = wumTage(m), aus = {};
    for (const art of ["ROOM", "TEACHER", "CLASS"]) {
      const [liste, feld] = WUM_RAEUME[art];
      const j = await wudJson(o, t, "rest/view/v1/timetable/filter?resourceType=" + art + "&timetableType=STANDARD&start=" + von + "&end=" + bis);
      // Von Lehrkräften geht nur das Kürzel an die Startseite, nie der Name
      aus[art] = ((j && j[liste]) || []).map(x => ({ id: x[feld] && x[feld].id, name: String((x[feld] && x[feld].shortName) || "").trim(), ...(art === "ROOM" ? { lang: String(x.room && x.room.longName || "").trim() } : {}) })).filter(x => Number.isInteger(x.id) && x.name);
    }
    return { ok: true, ich: pid, raeume: aus.ROOM, lehrkraefte: aus.TEACHER, klassen: aus.CLASS };
  }
  if (m.op === "belegt") {
    const { von, bis } = wumTage(m), art = WUM_RAEUME[m.art] ? m.art : "ROOM", ids = wumNummern(m.ids).slice(0, 60), belegt = {}; let i = 0;
    await Promise.all(Array.from({ length: WUM_GLEICHZEITIG }, async () => {
      while (i < ids.length) {
        const id = ids[i++], j = await wudJson(o, t, "rest/view/v1/timetable/entries?start=" + von + "&end=" + bis + "&format=1&resourceType=" + art + "&resources=" + id + "&periodTypes=&timetableType=STANDARD&layout=START_TIME");
        belegt[id] = wudPlan(j).filter(e => e.von && e.bis && !/^CANCELL?ED$/i.test(e.status)).map(e => ({ tag: e.tag, von: e.von, bis: e.bis, aufsicht: /SUPERVISION/i.test(e.art), bereit: /^STAND_BY/i.test(e.art), was: [e.fach, e.klasse].filter(Boolean).join(" ") }));
      }
    }));
    return { ok: true, belegt };
  }
  throw new WudFehler("intern", "Unbekannter Befehl.");
}
if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) chrome.runtime.onMessage.addListener((m, sender, antwort) => {
  if (!m || m.cmd !== "wu-mehr") return;
  if (!sender || !String(sender.url || "").startsWith(chrome.runtime.getURL(""))) { antwort({ ok: false, art: "intern", fehler: "Nur von der Startseite aus." }); return; }
  const o = String(m.host || "").replace(/\/+$/, "");
  if (!WUD_HOST.test(o)) { antwort({ ok: false, art: "adresse", fehler: "Die WebUntis-Adresse fehlt oder passt nicht (https://<schule>.webuntis.com)." }); return; }
  wumLesen(o, m).then(antwort).catch(e => antwort({ ok: false, art: e.art || "fehler", fehler: String((e && e.message) || e) }));
  return true;
});
