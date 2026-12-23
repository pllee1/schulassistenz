import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdirSync, cpSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url";
// Prüft, ob der LEB-Kasten „Klassenarbeit 1“ und „Klassenarbeit 2“ unterscheidet (nur Kunstnamen, LEB-Seiten werden im Browser nachgebaut).
// Aufruf: node pruefung/beispiele/leb-bezeichnung.mjs [bilder-ordner]
const QUELLE = join(dirname(fileURLToPath(import.meta.url)), "../../plugin/skills/postfach-assistent/werkzeuge/iserv-helfer");
const EXT = mkdtempSync(join(tmpdir(), "sa-ext-")), OUT = process.argv[2] || join(tmpdir(), "leb-bezeichnung-bilder"); mkdirSync(OUT, { recursive: true });
cpSync(QUELLE, EXT, { recursive: true });
for (const f of ["leb.js", "sa-dock.js"]) writeFileSync(join(EXT, f), readFileSync(join(EXT, f), "utf8").replace(/attachShadow\(\{ mode: "closed" \}\)/g, 'attachShadow({ mode: "open" })'));   // nur im Test lesbar
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "sa-profil-")), { channel: "chromium", headless: true, viewport: { width: 1366, height: 768 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent("serviceworker");

const KINDER = [["Wendelbrock", "Ottilie", 2], ["Brandtwiese", "Leocadia", 3], ["Kücükbergler", "Emre", 4]];
let liste = [];   // [id, Datum, Art, Bezeichnung]
const kopf = `<!doctype html><html><head><meta charset="utf-8"><title>LEB</title></head><body style="font-family:Verdana">`;
const seiteListe = () => `${kopf}<h3>Leistungsüberprüfungen Kurs 10 Mathematik</h3><table border="1"><tr><th>Datum</th><th>Leistungsart</th><th>Bezeichnung</th></tr>${liste.map(([id, d, a, b]) => `<tr id="t${id}"><td>${d}</td><td>${a}</td><td>${b}</td></tr>`).join("")}</table></body></html>`;
const seiteBewerten = `${kopf}<h3>Bewerten</h3><form><table>${KINDER.map(([n, v], i) => `<tr><td>${n}, ${v}</td><td><select name="note[${i}]"><option value="">-</option>${[1, 2, 3, 4, 5, 6].map(x => `<option value="${x}">${x}</option>`).join("")}</select></td></tr>`).join("")}</table><input type="button" value="Speichern"></form></body></html>`;
await ctx.route("https://agg.leb-test.de/**", r => r.fulfill({ contentType: "text/html; charset=utf-8", body: /bewertungsform/.test(r.request().url()) ? seiteBewerten : seiteListe() }));

const paket = bez => sw.evaluate(async ([bez, kinder]) => {
  await chrome.storage.local.set({ saLebZiele: { "10-mathe": { bereich: "kurse", id: "1400" } } });
  await chrome.storage.session.set({ saLeb: { gruppe: "10-mathe", titel: bez, bezeichnung: bez, leistungsart: 2, datum: "2026-12-11", zeit: Date.now(), direkt: true, auto: false,
    eintraege: kinder.map(([nach, vor, note], i) => ({ k: "M0" + (i + 1), nach, vor, note })) } });
}, [bez, KINDER]);
const text = pg => pg.evaluate(() => { const t = []; const tief = r => r.querySelectorAll("*").forEach(e => { if (e.shadowRoot) { e.shadowRoot.querySelectorAll("#inhalt").forEach(x => t.push(x.innerText)); tief(e.shadowRoot); } }); tief(document); return t.join(" "); });
await new Promise(r => setTimeout(r, 2500));   // beim ersten Start öffnet der Helfer seine Einstellungen
const pg = await ctx.newPage(); const erg = [];
const pruefe = (fall, ok, ist) => erg.push(`${fall}: ${ok ? "OK" : "FEHLER (" + ist.replace(/\s+/g, " ").slice(0, 220) + ")"}`);

const M = "mündlich/fachspezifisch", S = "schriftlich";
const KA1 = ["11", "23.11.2026", S, "Klassenarbeit 1"], KA2 = ["12", "11.12.2026", S, "Klassenarbeit 2"];
const basis = [["10", "24.10.2026", M, "mündlich"], KA1, KA2, ["13", "23.12.2026", M, "mündlich 2. Quartal"]];
const faelle = [   // Fall, Liste, bereitgelegt, erwartet
  ["KA 2 neben KA 1", basis, "Klassenarbeit 2", /„Klassenarbeit 2“ vom 11\.12\.2026 ist angelegt/],
  ["KA 1 neben KA 2", basis, "Klassenarbeit 1", /„Klassenarbeit 1“ vom 23\.11\.2026 ist angelegt/],
  ["KA 2 fehlt noch, KA 1 ist da", [KA1], "Klassenarbeit 2", /noch nicht angelegt/],
  ["Quartal 2 neben Quartal 1", [["20", "24.10.2026", M, "mündlich 1. Quartal"]], "mündlich 2. Quartal", /noch nicht angelegt/],
  ["andere Schreibweise", basis, "Klassenarbeit Nr. 2", /„Klassenarbeit 2“ vom 11\.12\.2026 ist angelegt/],
  ["mündlich bis, Datum läuft weiter", [["21", "20.12.2026", M, "mündlich bis 20.12.2026"]], "mündlich bis 23.12.2026", /„mündlich bis 20\.12\.2026“ .*ist angelegt/],
  ["wirklich doppelt", [KA2, ["14", "12.12.2026", S, "Klassenarbeit 2"]], "Klassenarbeit 2", /gibt es hier 2-mal/],
];
for (const [i, [fall, l, bez, soll]] of faelle.entries()) {
  liste = l; await paket(bez);
  await pg.goto("https://agg.leb-test.de/lernstandskontrolle/kurse/leistungen/index.php?sid=testsitzung123&kurse_id=1400"); await pg.waitForTimeout(900);
  const t = await text(pg); pruefe(fall, soll.test(t.replace(/\s+/g, " ")), t); await pg.screenshot({ path: `${OUT}/liste-${i + 1}.png` });
}
// Bewerten-Fenster: füllt nur in der richtigen Leistung von selbst
liste = basis; await paket("Klassenarbeit 2");
for (const [id, soll] of [["11", ""], ["12", "2,3,4"]]) {
  const w = await ctx.newPage(); await w.addInitScript(() => { window.name = "sa-bewerten"; });
  await w.goto(`https://agg.leb-test.de/lernstandskontrolle/kurse/leistungen/bewertungsform.php?sid=testsitzung123&kurse_id=1400&leistungen_kurse_id=${id}`); await w.waitForTimeout(1200);
  const ist = await w.evaluate(() => [...document.querySelectorAll("select")].map(s => s.value).filter(Boolean).join(",")); const t = await text(w);
  pruefe(`Bewerten ${id === "11" ? "KA 1 (bleibt leer, warnt)" : "KA 2 (wird gefüllt)"}`, ist === soll && (id === "12" || /Andere Leistung\?/.test(t)), `gefüllt: ${ist} · ${t}`);
  await w.screenshot({ path: `${OUT}/bewerten-${id}.png` }); await w.close();
}
console.log(erg.join("\n")); await ctx.close(); process.exit(erg.some(z => /FEHLER/.test(z)) ? 1 : 0);
