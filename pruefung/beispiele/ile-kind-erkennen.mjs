import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdirSync, cpSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url";
// Prüft, ob ILE PLUS das Kind im Anlegen-Formular erkennt (nur Kunstnamen, LEB-Seiten werden im Browser nachgebaut).
// Aufruf: node pruefung/beispiele/ile-kind-erkennen.mjs <bilder-ordner>
const QUELLE = join(dirname(fileURLToPath(import.meta.url)), "../../plugin/skills/postfach-assistent/werkzeuge/iserv-helfer");
const EXT = mkdtempSync(join(tmpdir(), "sa-ext-")), OUT = process.argv[2] || join(tmpdir(), "ile-kind-bilder"); mkdirSync(OUT, { recursive: true });
cpSync(QUELLE, EXT, { recursive: true });
for (const f of ["leb-zusatz.js", "sa-dock.js"]) writeFileSync(join(EXT, f), readFileSync(join(EXT, f), "utf8").replace('attachShadow({ mode: "closed" })', 'attachShadow({ mode: "open" })'));   // nur im Test lesbar
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "sa-profil-")), { channel: "chromium", headless: true, viewport: { width: 1366, height: 768 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent("serviceworker");
const person = (nach, vor, kurz) => { const r = [{ orig: vor + " " + nach, kurz }, { orig: nach + ", " + vor, kurz }, { orig: vor, kurz }, { orig: nach, kurz }];
  for (const t of (vor + " " + nach).split(/[\s-]+/)) if (t.length > 2) r.push({ orig: t, kurz }); return r; };
const liste = [
  ...person("Kücükbergler", "Abdurrahim Emre", "I07"),   // NFD wie aus manchen Exporten
  ...person("Çakırbeyli", "Nesrin", "I08"),
  ...person("Wendelbrock", "Ottilie", "I12"),
  ...person("Abdurrahim", "Lavinia", "M03"),
  { orig: "Brandtwiese, Leocadia Marlene", kurz: "I19" },             // Liste nur mit Spalte „Name“: keine Einzelwörter, zweiter Vorname                          // gleicher Wortteil in anderer Liste
];
const heute = new Date().toISOString().slice(0, 10);
const merk = ["I07", "I08", "I12", "I15", "I19"].map((k, i) => ({ id: "t" + i, k, gid: "10d", fach: "Informatik", form: "a", datum: heute, was: "Eintrag", kat: "!", text: "Testvermerk Versuchsprotokollüberarbeitungsbereitschaft " + k, status: "offen" }));
await sw.evaluate(async ([liste, merk]) => { await chrome.storage.local.clear(); await chrome.storage.local.set({ liste, saIleAn: true, saLebOrigin: "https://agg.leb-test.de", saLebIle: { stand: Date.now(), eintraege: merk }, saLebIleKinder: { I12: { bereich: "klassen", klassen_id: "304", schueler: "555", zeit: Date.now() } } }); }, [liste, merk]);
const formHtml = name => `<!doctype html><html><head><meta charset="utf-8"><title>LEB</title></head><body style="font-family:Verdana">
<div align="center" style="font-size:18px"><b>ILE anlegen<br>Aktennotiz<br>Klasse 10d<br>${name}</b></div><hr>
<form method="post" action="form.php"><input type="hidden" name="art" value="a"><table>
<tr><td>Schuljahr:</td><td><select name="schuljahre_id"><option value="16">2026 / 2027</option></select></td></tr>
<tr><td>Halbjahr:</td><td><select name="halbjahr"><option value="1">1. Halbjahr</option><option value="2">2. Halbjahr</option></select></td></tr>
<tr><td>Datum:</td><td><input name="beginn_am" value="${heute.split("-").reverse().join(".")}"></td></tr>
<tr><td>Titel:</td><td><input name="titel" size="50"></td></tr>
<tr><td>Priorität:</td><td><select name="prioritaet"><option value="0">Normal</option><option value="1">Hoch</option></select></td></tr>
<tr><td>Textbaustein:</td><td><select name="textbausteine_id"><option value="">-- Textbaustein einfügen --</option></select></td></tr>
<tr><td>Vermerk:</td><td><textarea name="ausgangslage" rows="10" cols="80"></textarea></td></tr>
<tr><td>E-Mail versenden:</td><td><input type="checkbox" name="email_versenden" value="1" checked></td></tr>
</table><input type="submit" value="Speichern" onclick="return false"></form></body></html>`;
const namen = { "1": "Kücükbergler, Abdurrahim", "2": "Cakirbeyli, Nesrin", "555": "Neuname, Ohneliste", "9": "Fremdling, Quirin", "7": "Brandtwiese, Leocadia" };
await ctx.route("https://agg.leb-test.de/**", r => { const u = new URL(r.request().url()); return r.fulfill({ contentType: "text/html; charset=utf-8", body: formHtml(namen[u.searchParams.get("klassen_schueler_id")] || "?") }); });
const pg = await ctx.newPage(); const erg = [];
const kastenText = () => pg.evaluate(() => { const h = [...document.querySelectorAll("*")].filter(e => e.shadowRoot); const t = []; const tief = r => { t.push(r.textContent); r.querySelectorAll("*").forEach(e => e.shadowRoot && tief(e.shadowRoot)); }; h.forEach(e => tief(e.shadowRoot)); return t.join(" ").replace(/\s+/g, " "); });
for (const [fall, sid, soll] of [["nfd-umlaut", "1", "I07"], ["tuerkisch", "2", "I08"], ["kennung", "555", "I12"], ["nur-name-spalte", "7", "I19"], ["unbekannt", "9", ""]]) {
  await pg.goto(`https://agg.leb-test.de/ile/details/form.php?sid=x&art=a&bereich=klassen&klassen_id=304&klassen_schueler_id=${sid}&limit=0`);
  await pg.waitForTimeout(1200);
  const t = await kastenText(); const m = t.match(/Kind: ([A-Z]\d+(, [A-Z]\d+)*)/);
  const ist = m ? m[1] : ""; erg.push(`${fall}: erwartet „${soll || "nicht erkannt"}“, erkannt „${ist || "nicht erkannt"}“ ${ist === soll ? "OK" : "FEHLER"}`);
  await pg.screenshot({ path: `${OUT}/form-a-${fall}.png` });
}
// Fall unbekannt: Kürzel wählen, dann neu laden → gemerkt
await pg.evaluate(() => { const h = [...document.querySelectorAll("*")].map(e => e.shadowRoot).filter(Boolean); const r = h.map(x => x.querySelector("#k") || [...x.querySelectorAll("*")].map(e => e.shadowRoot && e.shadowRoot.querySelector("#k")).find(Boolean)).find(Boolean);
  r.value = "I15"; r.dispatchEvent(new Event("change")); });
await pg.waitForTimeout(500); await pg.screenshot({ path: `${OUT}/form-a-gewaehlt.png` });
await pg.reload(); await pg.waitForTimeout(1200);
const t2 = await kastenText(); erg.push(`gemerkt nach Wahl: ${/Kind: I15/.test(t2) ? "OK" : "FEHLER"}`);
for (const art of ["a", "f", "i", "d", "t", "n"]) { await pg.goto(`https://agg.leb-test.de/ile/details/form.php?sid=x&art=${art}&bereich=klassen&klassen_id=304&klassen_schueler_id=7&limit=0`); await pg.waitForTimeout(1000);
  erg.push(`Formular ${art}: ${/Kind: I19/.test(await kastenText()) ? "OK" : "FEHLER"}`); }
await pg.setViewportSize({ width: 1024, height: 640 }); await pg.goto(`https://agg.leb-test.de/ile/details/form.php?sid=x&art=a&bereich=klassen&klassen_id=304&klassen_schueler_id=9&limit=0`); await pg.waitForTimeout(1200); await pg.screenshot({ path: `${OUT}/form-a-unbekannt-1024.png` });
await pg.setViewportSize({ width: 900, height: 1000 }); await pg.goto(`https://agg.leb-test.de/ile/details/form.php?sid=x&art=a&bereich=klassen&klassen_id=304&klassen_schueler_id=7&limit=0`); await pg.waitForTimeout(1200); await pg.screenshot({ path: `${OUT}/form-a-popup-900.png` });
// Andere Formulare: gleicher Kopf, art wechselt nur den Titel
console.log(erg.join("\n")); await ctx.close(); process.exit(erg.some(z => /FEHLER/.test(z)) ? 1 : 0);
