import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdirSync, cpSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url";
// Prüft das Rücklesen aus LEB-online: LEB markiert in jeder Auswahlliste zwei Einträge als „selected“ (erst den leeren, dann den echten),
// die Adresse des Berichts „Lernstandskontrolle“ enthält selbst Anführungszeichen, und die Glühbirne bleibt stehen, auch wenn alle Noten da sind.
// Nur Kunstnamen, LEB-Seiten werden im Browser nachgebaut. Aufruf: node pruefung/beispiele/leb-ruecklesen.mjs [bilder-ordner]
const QUELLE = join(dirname(fileURLToPath(import.meta.url)), "../../plugin/skills/postfach-assistent/werkzeuge/iserv-helfer");
const EXT = mkdtempSync(join(tmpdir(), "sa-ext-")), OUT = process.argv[2] || join(tmpdir(), "leb-ruecklesen-bilder"); mkdirSync(OUT, { recursive: true });
cpSync(QUELLE, EXT, { recursive: true });
for (const f of ["leb.js", "leb-zusatz.js", "leb-konferenz.js", "leb-kb.js", "sa-dock.js"]) writeFileSync(join(EXT, f), readFileSync(join(EXT, f), "utf8").replace(/attachShadow\(\{ mode: "closed" \}\)/g, 'attachShadow({ mode: "open" })'));   // nur im Test lesbar
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "sa-profil-")), { channel: "chromium", headless: true, viewport: { width: 1366, height: 768 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent("serviceworker");

const KINDER = [["801", "Wendelbrock, Ottilie"], ["802", "Brandtwiese, Leocadia"], ["803", "Kücükbergler, Emre"]];
const kopf = `<!doctype html><html><head><meta charset="utf-8"><title>LEB</title></head><body style="font-family:Verdana">`;
// So baut LEB jede Auswahl: der leere Eintrag ist immer „selected“, der gewählte zusätzlich
const wahl = (name, liste, wert) => `<select name="${name}"><option value="0" selected>-- --</option>${liste.map(([v, t]) => `<option value="${v}"${v === wert ? " selected" : ""}>${t}</option>`).join("")}</select>`;
const NOTEN = [1, 2, 3, 4, 5, 6].map(n => [String(n + 10), `${n} (Note)`]), STUFEN = ["a", "b", "c", "d", "e"].map((s, i) => [String(i + 1), `${s} - Text`]);
const FAECHER = { 41: ["Mathematik", ["13", "12", "14"]], 42: ["Deutsch", ["13", "", "14"]], 43: ["Musik", ["", "", ""]] };   // fertig, angefangen (2 von 3), offen; LEB zeigt überall die Glühbirne
const abrufe = []; let pdfGeholt = 0;
const PDFSEITE = `${kopf}<script>/* window.open('print_pdf.php?klassen_id=304&leistungsarten_id=a:2:{i:0;s:1:"1";i:1;s:1:"2";}&schueler_id=alle','druck'); */</script></body></html>`;
await ctx.route("https://agg.leb-test.de/**", r => {
  const u = new URL(r.request().url()), html = b => r.fulfill({ contentType: "text/html; charset=utf-8", body: b }), p = u.pathname; abrufe.push(r.request().method() + " " + p);
  if (/zeugnisse\/klassen\/bewerten\/index/.test(p)) return html(`${kopf}<h3>Zeugnisse 10x</h3><table>${Object.entries(FAECHER).map(([id, f]) => `<tr id="t${id}"><td>${f[0]}</td><td><img src="idea.png"></td></tr>`).join("")}</table></body></html>`);
  if (/zeugnisse\/klassen\/bewerten\/bewertungsform/.test(p)) { const f = FAECHER[u.searchParams.get("zeug_klassen_faecher_id")];
    return html(`${kopf}<form><table>${KINDER.map(([id, n], i) => `<tr><td>${n}<input type="hidden" name="klassen_schueler_id[${i}]" value="${id}"></td><td>${wahl(`schuljahre_noten_id[${i}]`, NOTEN, f[1][i])}</td><td>${wahl(`schuljahre_arbeitsverhalten_id[${i}]`, STUFEN, "2")}</td><td>${wahl(`schuljahre_sozialverhalten_id[${i}]`, STUFEN, "3")}</td></tr>`).join("")}</table></form></body></html>`); }
  if (/klassenbewertungen\/schueler\/bewertungsform/.test(p)) return html(`${kopf}<form><input name="fehltage" value="4"><input name="fehltage_unentschuldigt" value="1">${wahl("arbeitsverhalten_id", STUFEN, "4")}${wahl("sozialverhalten_id", STUFEN, "2")}</form></body></html>`);
  if (/klassenbewertungen\/schueler/.test(p)) return html(`${kopf}<h3>Klassenbewertungen 10x</h3><table>${KINDER.map(([id, n]) => `<tr id="t${id}"><td>${n}</td><td><img src="idea.png"></td></tr>`).join("")}</table></body></html>`);
  if (/leistungsueberpruefung\/index/.test(p)) return r.request().method() === "POST" ? html(PDFSEITE) : html(`${kopf}<form method="post"><select name="leistungsarten_id[]" multiple><option value="1">mündlich</option><option value="2">schriftlich</option></select><select name="schueler_id"><option value="alle">alle</option></select></form></body></html>`);
  if (/leistungsueberpruefung\/print_pdf/.test(p)) { if (u.searchParams.get("leistungsarten_id") === 'a:2:{i:0;s:1:"1";i:1;s:1:"2";}' && u.searchParams.get("schueler_id") === "alle") pdfGeholt++; return r.fulfill({ contentType: "application/pdf", body: "%PDF-1.4 Test" }); }
  if (/niveaustufen\/print_pdf/.test(p)) return r.fulfill({ contentType: "application/pdf", body: "%PDF-1.4 Test" });
  if (/lernstandskontrolle\/kurse\/leistungen\/bewertungsform/.test(p)) return html(`${kopf}<form><table>${KINDER.map(([, n], i) => `<tr><td>${n}</td><td>${wahl(`note[${i}]`, [1, 2, 3, 4, 5, 6].map(x => [String(x), String(x)]), ["2", "3", ""][i])}</td></tr>`).join("")}</table></form></body></html>`);
  if (/lernstandskontrolle\/kurse\/leistungen/.test(p)) return html(`${kopf}<table border="1"><tr><th>Datum</th><th>Leistungsart</th><th>Bezeichnung</th></tr><tr id="t11"><td>23.11.2026</td><td>schriftlich</td><td>Klassenarbeit 1</td></tr></table></body></html>`);
  return r.fulfill({ status: 404, body: "" });
});
await new Promise(r => setTimeout(r, 2000));   // beim ersten Start öffnet der Helfer seine Einstellungen
await sw.evaluate(() => chrome.storage.local.set({ saLebOrigin: "https://agg.leb-test.de", saKonfAn: true }));
const lager = k => sw.evaluate(async k => (await chrome.storage.local.get(k))[k], k), warte = async (f, ms = 15000) => { const t = Date.now(); let v; while (!(v = await f()) && Date.now() - t < ms) await new Promise(r => setTimeout(r, 200)); return v; };
const text = pg => pg.evaluate(() => { const t = []; const tief = r => r.querySelectorAll("*").forEach(e => { if (e.shadowRoot) { t.push(e.shadowRoot.textContent); tief(e.shadowRoot); } }); tief(document); return t.join(" ").replace(/\s+/g, " "); });
const erg = [], gleich = (fall, ist, soll) => { const a = JSON.stringify(ist), b = JSON.stringify(soll); erg.push(`${fall}: ${a === b ? "OK" : `FEHLER (ist ${a}, soll ${b})`}`); };
const pg = await ctx.newPage(), LEB = "https://agg.leb-test.de/", SID = "sid=testsitzung123";

// 1 Leistungsüberprüfungen: „In LEB-online eingetragen“ zählt 2 von 3
await pg.goto(`${LEB}lernstandskontrolle/kurse/leistungen/index.php?${SID}&kurse_id=1400`);
const stand = await warte(async () => { const s = await lager("saLebStand"); return s && s["kurse:1400"]; });
gleich("Eingetragene Noten der Klassenarbeit", stand && [stand.liste[0].bez, stand.liste[0].noten, stand.liste[0].von], ["Klassenarbeit 1", 2, 3]);

// 2 Zeugnis-Fächerliste: Glühbirne überall, gezählt wird in der Noteneingabe
await pg.goto(`${LEB}zeugnisse/klassen/bewerten/index.php?${SID}&halbjahr=1&klassen_id=304`);
const faecher = await warte(async () => { const s = await lager("saLebStatus"); return s && s.faecher && s.faecher.every(f => f.von) && s.faecher; });
gleich("Bearbeitungsstand je Fach", (faecher || []).map(f => [f.fach, f.status, f.noten, f.von]), [["Mathematik", "fertig", 3, 3], ["Deutsch", "angefangen", 2, 3], ["Musik", "angefangen", 0, 3]]);
const vorher = abrufe.filter(a => /klassen\/bewerten\/bewertungsform/.test(a)).length;
await pg.reload(); await pg.waitForTimeout(2500);
gleich("Fertige Fächer werden nicht noch einmal abgerufen", abrufe.filter(a => /klassen\/bewerten\/bewertungsform/.test(a)).length - vorher, 2);

// 3 Sammler der Konferenz-Mappe: AV/SV, Zeugnisnoten und beide Berichte
await pg.goto(`${LEB}klassenbewertungen/schueler/index.php?${SID}&halbjahr=1&klassen_id=304`); await pg.waitForTimeout(800);
await pg.evaluate(() => { const tief = r => { for (const e of r.querySelectorAll("*")) { if (e.id === "los") return e; if (e.shadowRoot) { const x = tief(e.shadowRoot); if (x) return x; } } }; const k = tief(document); k.getRootNode().querySelector("#hj").value = "1"; k.click(); });
const konf = await warte(async () => { const s = await lager("saLebKonf"); return s && s["801"] && s; }, 30000); await pg.waitForTimeout(400);
gleich("Klassenbewertung AV/SV", konf && [konf["801"].av, konf["801"].sv], ["d", "b"]);
gleich("Zeugnisnoten der Fächer", konf && KINDER.map(([id]) => konf[id].zeugnis.map(z => z.note)), [[3, 3, null], [2, null, null], [4, 4, null]]);
gleich("AV/SV der Fächer", konf && konf["802"].faecher[0], { fach: "Mathematik", werte: ["b", "c"] });
const pdf = await lager("saLebPdf"); gleich("Berichte als PDF", pdf && pdf.dateien.map(d => d.art), ["niveau", "lernstand"]); gleich("Adresse der Lernstandskontrolle vollständig", pdfGeholt, 1);
const t = await text(pg); gleich("Meldung", /Beide Berichte \(PDF\) liegen/.test(t), true); await pg.screenshot({ path: `${OUT}/sammler.png` });
gleich("Nur lesende Abrufe", abrufe.filter(a => /^POST/.test(a)), ["POST /klassenbewertungen/berichte/leistungsueberpruefung/index.php"]);   // Druckformular, ändert nichts
console.log(erg.join("\n")); await ctx.close(); process.exit(erg.some(z => /FEHLER/.test(z)) ? 1 : 0);
