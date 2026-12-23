import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdirSync, cpSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url";
// Prüft den ganzen Weg: AV/SV auf der Startseite ändern → bereitlegen → nachgebaute LEB-Noteneingabe füllen (nur Kunstkinder),
// dazu die Auswahl „Note und AV/SV / nur Note / nur AV/SV“ auf beiden Seiten.
// Aufruf: node pruefung/beispiele/zeugnis-asv-aendern.mjs [bilder-ordner]
const HIER = dirname(fileURLToPath(import.meta.url)), QUELLE = join(HIER, "../../plugin/skills/postfach-assistent/werkzeuge/iserv-helfer");
const EXT = mkdtempSync(join(tmpdir(), "sa-ext-")), OUT = process.argv[2] || join(tmpdir(), "zeugnis-asv-bilder"); mkdirSync(OUT, { recursive: true });
cpSync(QUELLE, EXT, { recursive: true });
for (const f of ["leb-zusatz.js", "sa-dock.js"]) writeFileSync(join(EXT, f), readFileSync(join(EXT, f), "utf8").replace(/attachShadow\(\{ mode: "closed" \}\)/g, 'attachShadow({ mode: "open" })'));   // nur im Test lesbar
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "sa-profil-")), { channel: "chromium", headless: true, viewport: { width: 1366, height: 768 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent("serviceworker");
const id = new URL(sw.url()).host, erg = [];
const pruefe = (fall, ist, soll) => erg.push(`${fall}: ${JSON.stringify(ist) === JSON.stringify(soll) ? "OK" : `FEHLER (ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)})`}`);
const nr = i => "Z" + String(i).padStart(2, "0"), name = i => i === 3 ? "Donaudampfschifffahrtsgesellschaftskapitän, Testvorname-Zweitvorname-Drittvorname" : `Testnachname${String.fromCharCode(96 + i)}, Testvorname${String.fromCharCode(96 + i)}`;
await new Promise(r => setTimeout(r, 2500));   // beim ersten Start öffnet der Helfer seine Einstellungen
await sw.evaluate(l => chrome.storage.local.set({ liste: l }), Array.from({ length: 21 }, (_, i) => ({ orig: name(i + 1), kurz: nr(i + 1) })));

/* Startseite */
const s = await ctx.newPage(); const jsFehler = []; s.on("pageerror", e => jsFehler.push(e.message));
await s.goto(`chrome-extension://${id}/startseite/start.html`); await s.waitForTimeout(1500);
await s.evaluate("window.SCHRITT='vorschlag';" + readFileSync(join(HIER, "zeugnis-asv-aendern.js"), "utf8")); await s.waitForSelector(".zg-w"); await s.waitForTimeout(700);
const setze = async (k, f, w) => { await s.selectOption(`.zg-w[data-k="${k}"][data-f="${f}"]`, w); await s.waitForTimeout(150); };
const werte = k => s.evaluate(k => [...document.querySelectorAll(`.zg-w[data-k="${k}"]`)].map(x => x.value).join(""), k);
const lager = k => s.evaluate(async k => { const e = (await chrome.storage.local.get("saLebZeugnis")).saLebZeugnis.eintraege[k]; return e.av + e.sv; }, k);
const v3 = await werte("Z03");
// Update liegt auf der Platte, der Helfer läuft noch alt: nichts bereitlegen, Neustart anbieten
const M = join(EXT, "manifest.json"), mAlt = readFileSync(M, "utf8"); writeFileSync(M, mAlt.replace(/"version": "[^"]+"/, '"version": "99.0.0"'));
await s.click("#zg-ok"); await s.waitForSelector("#zg-neustart"); await s.waitForTimeout(300);
pruefe("alte Fassung läuft noch: gesperrt mit Hinweis", await s.evaluate(async () => [!(await chrome.storage.local.get("saLebZeugnis")).saLebZeugnis, !!document.querySelector("#update-hw")]), [true, true]);
await s.locator(".n-edit .actions").evaluate(x => x.scrollIntoView({ block: "center" })); await s.screenshot({ path: `${OUT}/neustart-noetig.png` });
writeFileSync(M, mAlt); await s.evaluate(() => chrome.storage.local.remove("saUpdateBereit"));
await setze("Z01", "av", "b"); await setze("Z03", "av", "d"); await setze("Z03", "sv", "b");
await s.click("#zg-ok"); await s.waitForTimeout(300); pruefe("bereitgelegt mit Änderung", [await lager("Z03"), (await lager("Z01"))[0]], ["db", "b"]);
await s.click("#ne-zu"); await s.waitForTimeout(300); await s.click("#n-zg"); await s.waitForSelector(".zg-w"); pruefe("nach Schließen gemerkt", await werte("Z03"), "db");
await s.click("#zg-std"); pruefe("ein Klick setzt noch nichts zurück", await werte("Z03"), "db");
await s.click("#zg-std"); await s.waitForTimeout(200); pruefe("zweiter Klick setzt zurück", await werte("Z03"), v3);
await s.click("#zg-rueck"); await s.waitForTimeout(200); pruefe("Rückgängig", await werte("Z03"), "db");
await s.focus('.zg-w[data-k="Z02"][data-f="av"]'); await s.keyboard.press("e"); await s.waitForTimeout(200);
pruefe("Tastatur: Taste e wählt e, Fokus bleibt", [(await werte("Z02"))[0], await s.evaluate(() => document.activeElement.dataset.k + document.activeElement.dataset.f)], ["e", "Z02av"]);
await s.keyboard.press("Tab"); pruefe("Tab geht zu SV", await s.evaluate(() => document.activeElement.dataset.k + document.activeElement.dataset.f), "Z02sv");
await setze("Z02", "av", "c");
await s.selectOption("#n-zr", "hj2"); await s.waitForTimeout(400); pruefe("anderes Halbjahr bleibt beim Vorschlag", await werte("Z03"), "cc"); await s.selectOption("#n-zr", "hj1"); await s.waitForTimeout(400);
await s.evaluate(() => zgHandSchreiben("10z-nawi", "2026-1", h => { h.Z04 = { av: "a" }; })); await s.click("#zg-ok"); await s.waitForTimeout(300);
pruefe("zweites Fenster: erst zeigen, dann bereitlegen", [(await werte("Z04"))[0], (await lager("Z04"))[0]], ["a", "c"]);
await s.click("#zg-ok"); await s.waitForTimeout(300); pruefe("danach bereitgelegt", (await lager("Z04"))[0], "a");
await s.locator(".n-edit").screenshot({ path: `${OUT}/startseite-tabelle.png` });

/* Nachgebaute LEB-Noteneingabe */
const wahl = (n, i, texte, sel = 0) => `<select name="${n}[${i}]"><option value="0">-</option>${texte.map((t, j) => `<option value="${j + 1}"${sel === j + 1 ? " selected" : ""}>${t}</option>`).join("")}</select>`;
const STUFE = ["a", "b", "c", "d", "e"].map(x => x + " - Stufe"), NOTE = ["1 - sehr gut", "2 - gut", "3 - befriedigend", "4 - ausreichend", "5 - mangelhaft", "6 - ungenügend"];
let belegt = false;
const leb = () => `<!doctype html><html><head><meta charset="utf-8"><title>LEB</title></head><body style="font-family:Verdana"><h3>Noteneingabe 10 NaWi</h3><form><table border="1">${Array.from({ length: 21 }, (_, x) => x + 1).map(i => `<tr><td>${name(i)}</td><td>${wahl("schuljahre_noten_id", i, NOTE)}</td><td>${wahl("schuljahre_arbeitsverhalten_id", i, STUFE, belegt ? 3 : 0)}</td><td>${wahl("schuljahre_sozialverhalten_id", i, STUFE)}</td></tr>`).join("")}</table><input type="button" value="Speichern"></form></body></html>`;
await ctx.route("https://agg.leb-test.de/**", r => r.fulfill({ contentType: "text/html; charset=utf-8", body: leb() }));
const oeffnen = async () => { const p = await ctx.newPage(); p.on("pageerror", e => jsFehler.push(e.message)); await p.goto("https://agg.leb-test.de/zeugnisse/kurse/bewerten/bewertungsform.php?sid=test1"); await p.waitForSelector("#fuellen"); await p.waitForTimeout(400); return p; };
const zeile = (p, i) => p.evaluate(i => ["schuljahre_noten_id", "schuljahre_arbeitsverhalten_id", "schuljahre_sozialverhalten_id"].map(n => { const t = document.querySelector(`select[name="${n}[${i}]"]`); return t.options[t.selectedIndex].text[0]; }).join(""), i);
const note3 = await s.evaluate(() => String(document.querySelector('.zg-w[data-k="Z03"]').closest("tr").cells[2].textContent));
let p = await oeffnen(); await p.screenshot({ path: `${OUT}/leb-kasten-beides.png` });
await p.click("#fuellen"); pruefe("LEB beides", [await zeile(p, 3), (await zeile(p, 1))[1], (await zeile(p, 2))[1]], [note3 + "db", "b", "c"]); await p.close();
p = await oeffnen(); await p.check('input[value="note"]'); await p.waitForTimeout(200); await p.click("#fuellen"); pruefe("LEB nur Note", await zeile(p, 3), note3 + "--"); await p.close();
p = await oeffnen(); pruefe("Auswahl gemerkt", await p.isChecked('input[value="note"]'), true); await p.close();
await s.selectOption("#zg-was", "asv"); await s.waitForTimeout(200);
p = await oeffnen(); pruefe("Auswahl von der Startseite", await p.isChecked('input[value="asv"]'), true); await p.screenshot({ path: `${OUT}/leb-kasten-nur-avsv.png` });
await p.click("#fuellen"); pruefe("LEB nur AV/SV", await zeile(p, 3), "-db"); await p.close();
p = await oeffnen(); await setze("Z03", "av", "e"); await s.click("#zg-ok"); await p.waitForTimeout(600); await p.click("#fuellen"); pruefe("LEB offen, danach neu bereitgelegt", await zeile(p, 3), "-eb"); await p.close();
belegt = true; p = await oeffnen(); await p.click("#fuellen"); pruefe("Eingetragenes bleibt ohne Häkchen", await zeile(p, 3), "-cb"); await p.close();
p = await oeffnen(); await p.check("#ers"); await p.click("#fuellen"); pruefe("mit Häkchen ersetzt", await zeile(p, 3), "-eb"); await p.close();
pruefe("keine Skriptfehler", jsFehler, []);
console.log(erg.join("\n")); await ctx.close(); process.exit(erg.some(z => /FEHLER/.test(z)) ? 1 : 0);
