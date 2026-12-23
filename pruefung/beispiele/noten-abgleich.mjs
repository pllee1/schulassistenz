import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdirSync, cpSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url";
// Prüft den Noten-Abgleich auf dem ganzen Weg: nachgebaute Leistungsüberprüfungen in LEB-online (Kunstnamen) → leb.js ordnet Kürzel zu →
// Notenübersicht zeigt nur die Abweichungen. Aufruf: node pruefung/beispiele/noten-abgleich.mjs [bilder-ordner]
const HIER = dirname(fileURLToPath(import.meta.url)), QUELLE = join(HIER, "../../plugin/skills/postfach-assistent/werkzeuge/iserv-helfer");
const EXT = mkdtempSync(join(tmpdir(), "sa-ext-")), OUT = process.argv[2] || join(tmpdir(), "noten-abgleich-bilder"); mkdirSync(OUT, { recursive: true });
cpSync(QUELLE, EXT, { recursive: true });
for (const f of ["leb.js", "sa-dock.js"]) writeFileSync(join(EXT, f), readFileSync(join(EXT, f), "utf8").replace(/attachShadow\(\{ mode: "closed" \}\)/g, 'attachShadow({ mode: "open" })'));   // nur im Test lesbar
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "sa-profil-")), { channel: "chromium", headless: true, viewport: { width: 1366, height: 768 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent("serviceworker");
const id = new URL(sw.url()).host, erg = [], ks = Array.from({ length: 21 }, (_, i) => "Z" + String(i + 1).padStart(2, "0"));
const gleich = (fall, ist, soll) => { const a = JSON.stringify(ist), b = JSON.stringify(soll); erg.push(`${fall}: ${a === b ? "OK" : `FEHLER (ist ${a}, soll ${b})`}`); };
const buchst = i => String.fromCharCode(97 + i), nach = i => `Testnachname${buchst(i)}`, vor = i => `Testvorname${buchst(i)}`;

// LEB-Seite: ein Kind mehr als in der Kürzelliste, Z02 mit zweitem Vornamen, zwei Geschwister gleichen Vornamens-Anfangs (Z05/Z06 heißen gleich)
const REIHE = [...ks.map((k, i) => ({ k, name: i === 1 ? `${nach(1)}, ${vor(1)} Mia` : i === 5 ? `${nach(4)}, ${vor(4)}` : `${nach(i)}, ${vor(i)}` })), { k: null, name: "Fremdkind, Ida" }];
const LEIST = { 11: ["01.10.2026", "schriftlich", "1. Klassenarbeit", i => 1 + (i * 2) % 5], 12: ["09.10.2026", "mündlich/fachspezifisch", "mündlich 1. Quartal", i => 1 + i % 4], 13: ["03.12.2026", "schriftlich", "KA Nr. 2", () => null], 14: ["12.11.2026", "schriftlich", "Säuren", i => 1 + i % 5] };
const ausnahme = { 11: { Z02: 1, Z07: null, Z09: 3, Z11: 0 }, 12: { Z04: 3 } };
const seite = b => `<!doctype html><html><head><meta charset="utf-8"></head><body>${b}</body></html>`, abrufe = [];
await ctx.route("https://agg.leb-test.de/**", r => { const u = new URL(r.request().url()), html = b => r.fulfill({ contentType: "text/html; charset=utf-8", body: seite(b) }); abrufe.push(r.request().method() + " " + u.pathname);
  if (/kurse\/leistungen\/bewertungsform/.test(u.pathname)) { const l = u.searchParams.get("leistungen_kurse_id");
    return html(`<form><table>${REIHE.map(({ k, name }, i) => { const x = (ausnahme[l] || {})[k], w = x !== undefined ? x : LEIST[l][3](i + 1);
      return `<tr><td>${name}</td><td><select name="note[${i}]"><option value="0" selected>--</option>${[1, 2, 3, 4, 5, 6].map(n => `<option value="${n}"${n === w ? " selected" : ""}>${n}</option>`).join("")}</select></td><td><input type="checkbox" name="nicht_abgefragt[${i}]"${w === 0 ? " checked" : ""}></td></tr>`; }).join("")}</table></form>`); }
  if (/kurse\/leistungen/.test(u.pathname)) return html(`<table border="1"><tr><th>Datum</th><th>Leistungsart</th><th>Bezeichnung</th></tr>${Object.entries(LEIST).map(([i, l]) => `<tr id="t${i}"><td>${l[0]}</td><td>${l[1]}</td><td>${l[2]}</td></tr>`).join("")}</table>`);
  return r.fulfill({ status: 404, body: "" }); });
await new Promise(r => setTimeout(r, 2500));   // beim ersten Start öffnet der Helfer seine Einstellungen
// Kürzelliste: Z05 und Z06 tragen denselben Namen; jedes Kind steht zusätzlich in einer zweiten Lerngruppe (M…)
await sw.evaluate(l => chrome.storage.local.set({ saLebOrigin: "https://agg.leb-test.de", liste: l }), ks.flatMap((k, i) => { const n = i === 5 ? `${nach(4)}, ${vor(4)}` : `${nach(i)}, ${vor(i)}`; return [{ orig: n, kurz: k }, { orig: n, kurz: "M" + k.slice(1) }]; }));
const lager = k => sw.evaluate(async k => (await chrome.storage.local.get(k))[k], k), warte = async (f, ms = 15000) => { const t = Date.now(); let v; while (!(v = await f()) && Date.now() - t < ms) await new Promise(r => setTimeout(r, 200)); return v; };
const leb = await ctx.newPage(); await leb.goto("https://agg.leb-test.de/lernstandskontrolle/kurse/leistungen/index.php?sid=testsitzung123&kurse_id=1400");
const st = await warte(async () => { const s = await lager("saLebStand"); return s && s["kurse:1400"]; });
const w11 = st.liste[0].werte;
gleich("Noten je Kürzel (zweiter Vorname, nicht abgefragt, leer)", [w11.Z01, w11.Z02, w11.Z07, w11.Z11, w11.M01], [3, 1, null, 0, 3]);
gleich("Zwei Kinder mit gleichem Namen: lieber keine Note als eine falsche", ["Z05" in w11, "Z06" in w11], [false, false]);
gleich("Kinder ohne Kürzel gezählt (Fremdkind und die beiden Gleichnamigen)", st.liste[0].fremd, 3);
gleich("Kein Name im Speicher", /Testnachname|Fremdkind/.test(JSON.stringify(await lager("saLebStand"))), false);
gleich("Nur gelesen", abrufe.every(a => a.startsWith("GET ")), true);

const s = await ctx.newPage(), jsFehler = []; s.on("pageerror", e => jsFehler.push(e.message));
await s.goto(`chrome-extension://${id}/startseite/start.html`); await s.waitForTimeout(1500);
const beispiel = readFileSync(join(HIER, "noten-abgleich.js"), "utf8").replace(/\.\.\.\(FALL==="ohne"\?\{\}:\{saLebStand:.*\}\)\}\);\n/, "});\n");   // echter Stand aus dem Durchlauf oben statt des erfundenen
await s.evaluate(beispiel); await s.waitForSelector("#n-abgl", { timeout: 8000 });
const lesen = () => s.evaluate(() => { const d = document.querySelector("#n-abgl"); return { kopf: d.querySelector("summary strong").textContent, zeilen: [...d.querySelectorAll("tbody tr")].map(tr => [...tr.cells].filter(c => !c.classList.contains("na-l") && !/, /.test(c.textContent)).map(c => c.textContent.replace(/ \(Akte.*/, "")).join("|")), text: d.textContent.replace(/\s+/g, " ") }; });
let a = await lesen();
gleich("Nur die Abweichungen", a.zeilen, ["Z02|5|1|andere Note", "Z07|5|–|fehlt in LEB-online", "Z09|–|3|fehlt in der Akte", "Z11|3|–|in LEB-online „nicht abgefragt“", "Z04|1|3|andere Note"]);
gleich("Klassenarbeit 2 in einer Zeile", /KA Nr\. 2: in LEB-online steht noch keine Note, in der Akte sind es 19/.test(a.text) || a.text.match(/KA Nr\. 2: [^.]*/)?.[0], true);
gleich("Nicht gefundene Kinder", /nicht gefunden: Z05, Z06\./.test(a.text), true);
gleich("Test am gleichen Tag erkannt, keine Rückfrage", [/Was ist das in deiner Akte/.test(a.text), /Nur in deinen Akten/.test(a.text)], [false, false]);
await s.screenshot({ path: `${OUT}/abgleich.png` });

// Regeln einzeln: genau x,5 ist keine Abweichung, unbekannte Bezeichnung fragt nach, Wahl wird gemerkt
gleich("x,5 gilt in beide Richtungen", await s.evaluate(() => [[2, 2.5, 3], [3, 2.5, 3], [1, 2.5, 3], [2, 2.7, 3]].map(([l, genau, note]) => saNotenAbgleich._test.passt(l, { genau, note }))), [true, true, false, false]);
gleich("Bezeichnungen", await s.evaluate(() => { const q = [{ id: "ka:Nr. 1", typ: "ka", key: "Nr. 1", titel: "Klassenarbeit 1", art: 2, datum: "2026-10-01" }, { id: "ka:Nr. 2", typ: "ka", key: "Nr. 2", titel: "Klassenarbeit 2", art: 2, datum: "2026-12-03" }, { id: "mm", typ: "mm", titel: "Mündliche Note", art: 1 }];
  const z = (bez, art, datum = "", hand) => { const x = saNotenAbgleich._test.zuordnen({ bez, art, datum }, q, "2026", hand); return x && x.id || x; };
  return [z("Klausur Nr. 1", 2), z("2. Klassenarbeit Säuren", 2), z("KA 3", 2, "03.12.2026"), z("schriftliche Arbeit", 2, "03.12.2026"), z("Mitarbeit Q2", 1), z("mündlich bis 23.12.2026", 1), z("mündliche Mitarbeit", 1), z("Referat", 1), z("Referat", 1, "", { "referat|1": "nie" }), z("Referat", 1, "", { "referat|1": "mm:1" })]; }),
  ["ka:Nr. 1", "ka:Nr. 2", null, "ka:Nr. 2", "mm:2", "mm:bis", null, null, "nie", "mm:1"]);

gleich("Quartal nach dem Datum vorgeschlagen", await s.evaluate(() => { const T = saNotenAbgleich._test, q = [{ id: "mm", typ: "mm", titel: "Mündliche Note", art: 1 }], f = (datum, art = 1, bez = "mündlich/ fachspezifisch") => T.vorschlag({ bez, art, datum }, q, "2026"); const [a, b] = [lebQuartal("2026", null, 1), lebQuartal("2026", null, 2)].map(v => v[0].split("-").reverse().join("."));
  return [f(a), f(b), f(""), f(b, 2, "KA 2"), T.vorschlag({ bez: "mündlich", art: 1, datum: b }, [], "2026")]; }), ["mm:1", "mm:2", "", "", ""]);
gleich("Gleiche Bezeichnung, zwei Tage: jede Wahl gilt für sich", await s.evaluate(() => { const T = saNotenAbgleich._test, q = [{ id: "mm", typ: "mm", titel: "Mündliche Note", art: 1 }], h = { "muendlich fachspezifisch|1|2026-10-09": "mm:1" }; return ["09.10.2026", "18.12.2026"].map(datum => { const x = T.zuordnen({ bez: "mündlich/ fachspezifisch", art: 1, datum }, q, "2026", h); return x && x.id; }); }), ["mm:1", null]);

// Knopf „Nach LEB-online“ öffnet genau diese Leistung mit der Bezeichnung aus LEB
await s.click('.na-nach[data-i="0"]'); await s.waitForSelector("#lb-q");
gleich("Nach LEB-online mit passender Leistung", await s.evaluate(() => [document.querySelector("#lb-q").value, document.querySelector("#lb-bez").value]), ["ka:Nr. 1", "1. Klassenarbeit"]);
await s.click("#ne-zu"); await s.waitForSelector("#n-abgl", { timeout: 8000 });
// Zuklappen bleibt gemerkt; neuer Stand aus LEB zeichnet die Ansicht neu
await s.click("#n-abgl summary"); await s.waitForTimeout(200);
ausnahme[12] = {}; await leb.reload(); await s.waitForFunction(() => document.querySelectorAll("#n-abgl tbody tr").length === 4, null, { timeout: 12000 }).catch(() => {});   // kommt sie nicht, meldet es die Prüfung unten
a = await lesen(); gleich("Nach Korrektur in LEB nur noch vier Zeilen, zugeklappt geblieben", [a.zeilen.length, await s.evaluate(() => document.querySelector("#n-abgl").open)], [4, false]);
// Zwei gleich benannte mündliche Leistungen: Vorschlag nach dem Datum, „Übernehmen“ gilt nur für die eine
await s.evaluate(() => { window.NA_FALL = "mm"; store.set("leb-zuord-10z-nawi", {}); store.set("leb-abgleich-auf", true); }); await s.evaluate(readFileSync(join(HIER, "noten-abgleich.js"), "utf8")); await s.waitForSelector(".na-passt", { timeout: 8000 });
const fragen = () => s.evaluate(() => [...document.querySelectorAll(".na-frage")].map(f => [f.querySelector("span").textContent, f.querySelector("select").value, !!f.querySelector(".na-passt")]));
gleich("Vorschläge", (await fragen()).slice(0, 2).map(f => f.join("|")), ["mündlich/ fachspezifisch (09.10.2026)|mm:1|true", "Projektmappe Donaudampfschifffahrtsgesellschaftskapitänsmütze (20.11.2026)||false"]);
await s.screenshot({ path: `${OUT}/quartal-vorschlag.png` }); await s.click(".na-passt"); await s.waitForFunction(() => document.querySelectorAll(".na-frage").length === 2, null, { timeout: 8000 });
gleich("Die andere bleibt offen", (await fragen()).map(f => f[0]), ["Projektmappe Donaudampfschifffahrtsgesellschaftskapitänsmütze (20.11.2026)", "mündlich/ fachspezifisch (18.12.2026)"]);
gleich("Keine Skriptfehler", jsFehler, []);
console.log(erg.join("\n")); await ctx.close(); if (erg.some(e => /FEHLER/.test(e))) process.exit(1);
