import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdirSync, cpSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url";
// Zeugnisnoten der Klasse: „Wer hat schon eingetragen?“ (je Fach und Kurs, mit AV/SV) und „Zeugnisverlauf merken“. Nur Kunstnamen, LEB wird im Browser nachgebaut.
// Aufruf: node pruefung/beispiele/leb-zeugnisnoten.mjs [bilder-ordner]
const QUELLE = join(dirname(fileURLToPath(import.meta.url)), "../../plugin/skills/postfach-assistent/werkzeuge/iserv-helfer");
const EXT = mkdtempSync(join(tmpdir(), "sa-ext-")), OUT = process.argv[2] || join(tmpdir(), "leb-zeugnisnoten-bilder"); mkdirSync(OUT, { recursive: true });
cpSync(QUELLE, EXT, { recursive: true });
for (const f of ["leb.js", "leb-zusatz.js", "leb-konferenz.js", "leb-kb.js", "sa-dock.js"]) writeFileSync(join(EXT, f), readFileSync(join(EXT, f), "utf8").replace(/attachShadow\(\{ mode: "closed" \}\)/g, 'attachShadow({ mode: "open" })'));   // nur im Test lesbar
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "sa-profil-")), { channel: "chromium", headless: true, viewport: { width: 1366, height: 900 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent("serviceworker");
const vor = ["Ottilie", "Leocadia", "Emre", "Friedhelm", "Annegret", "Balduin", "Cosima", "Dietlinde", "Eberhard", "Fridolin", "Gundula", "Hartwig", "Irmgard", "Jolanthe", "Kunibert", "Liselotte", "Marlies", "Notburga", "Ortwin", "Philippa", "Quirin"];
const KINDER = vor.map((v, i) => [String(801 + i), `${["Wendelbrock", "Brandtwiese-Oberhausmann", "Kuckucksberger"][i % 3]}${"abcdefg"[i / 3 | 0]}, ${v}`]);
/* Leistungsübersicht wie im echten Bericht: Kopfzeile „Klasse: 10x | | F | F (ue) | AV | SV | D1 … | WPK 1 | |“. Hier als Tabelle, der Helfer liest beides. */
const KOPF = ["Klasse: 10x", "", "F", "F (ue)", "AV", "SV", "D1", "D2", "D3", "DE", "EN", "MA", "NW", "GL", "RE", "WN", "Inf", "Z-AWT", "KU", "SP", "MU", "WPK 1", "", "WPK 2", ""];
const n = (i, x) => String((i * x) % 5 + 1);
const zeile = (i, alt) => { const eg = i % 3 ? "E" : "G"; return [`${i + 1}.`, KINDER[i][1], "3", "1", "b", "c", "", "", "",
  `E  ${n(i, 2)}`, alt || i !== 4 ? `${eg}  ${n(i, 3)}` : `${eg}  `, eg === "E" || alt ? `${eg}  ${n(i, 1)}` : `${eg}  ---`, `${eg}  ${n(i, 4)}`, n(i, 2), alt && i % 2 ? n(i, 1) : "", !alt || i % 2 ? "" : n(i, 3), alt ? n(i, 1) : i < 9 ? n(i, 1) : "", alt ? "3" : "", i === 7 ? "befreit" : n(i, 2), alt ? "2" : i === 20 ? "" : n(i, 1), "", ...(WPK_DA(i) || alt ? [WPK[i], n(i, 1)] : ["", ""]), "", ""]; };
/* Wahlpflichtkurs: Die Übersicht nennt ihn erst mit der ersten Note, der Abschlussrechner immer. */
const WPK = KINDER.map((_, i) => ["WPK-NW", "WPK-GL", "WPK-Franzö", "WP Bd", "WPK-Te"][i % 5]), WPK_DA = i => WPK[i] === "WPK-NW" || (WPK[i] === "WP Bd" && i < 9);
const rechner = i => `${kopf}<h3>Abschlussrechner</h3><form><input name="x"></form><table><tr><th>Fach</th><th>Niveau</th><th>Note</th></tr>${[["DE", "E", "3"], ["NW", "E", ""], ["RE", "", ""], ["Inf", "", "n.b."], [WPK[i], "", WPK_DA(i) ? "2" : ""]].map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</table></body></html>`;
/* AV/SV im Bewertungsformular: WPK-NW heißt dort wie das Pflichtfach, Französisch hat kein „WPK“ davor, WP Bd hat keine Zeile. */
const asvZeilen = i => [["Deutsch", "b - gut", "c - so"], ...(i < 5 ? [["Kunst", "b", "b"]] : []), ["Naturwissenschaften", "b", "c"], ...(WPK[i] === "WPK-NW" && i < 11 ? [["Naturwissenschaften", "c", "c"]] : []), ...(WPK[i] === "WPK-Franzö" ? [["Französisch", "b", "b"]] : []), ...(WPK[i] === "WPK-Te" && i < 10 ? [["WPK Technik", "a", "b"]] : [])];
const xls = (hj, alt) => `<table>${[KOPF.map(x => alt ? x.replace("10x", "9x") : x), [`${hj}. Halbjahr`], ...KINDER.filter((_, i) => !alt || i !== 5).map(k => zeile(KINDER.indexOf(k), alt)), ["", "D1 = Durchschnitt"]].map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;
const kopf = `<!doctype html><html><head><meta charset="utf-8"><title>LEB</title></head><body style="font-family:Verdana">`;
const abrufe = []; let kaputt = "";
await ctx.route("https://agg.leb-test.de/**", r => {
  const u = new URL(r.request().url()), html = b => r.fulfill({ contentType: "text/html; charset=utf-8", body: b }), p = u.pathname; abrufe.push(r.request().method() + " " + p.replace(/^.*klassenbewertungen\//, ""));
  if (kaputt && p.includes(kaputt)) return r.fulfill({ status: 500, body: "" });
  if (/leistungsuebersicht\/print_excel/.test(p)) return html(xls(u.searchParams.get("halbjahr"), u.searchParams.get("klassen_id") === "66"));
  if (/zeugnisse\/klassen\/bewerten/.test(p)) return html(`${kopf}<table>${["AWT", "GL", "Informatik", "Kunst", "Sport"].map((f, i) => `<tr id="t${11 + i}"><td>${f}</td><td><img src="idea.png"></td></tr>`).join("")}</table></body></html>`);
  if (/schueler\/abschlussrechner/.test(p)) return html(rechner(KINDER.findIndex(k => k[0] === u.searchParams.get("klassen_schueler_id"))));
  if (/klassenbewertungen\/schueler\/bewertungsform/.test(p)) { const i = KINDER.findIndex(k => k[0] === u.searchParams.get("klassen_schueler_id"));
    return html(`${kopf}<h3>Klasse 10x | ${KINDER[i][1]}</h3><form method="post"><input name="fehltage" value=""></form><div id="bewertungen_tabelle"><table><tr><td>Fach</td><td>AV</td><td>SV</td></tr>${asvZeilen(i).map(r => `<tr>${r.map(c => `<td class="eingabe">${c}</td>`).join("")}</tr>`).join("")}</table></div></body></html>`); }
  if (/klassenbewertungen\/schueler/.test(p)) return html(`${kopf}<h3>Klassenbewertungen</h3><table>${KINDER.map(([id, x]) => `<tr id="t${id}"><td>${x}</td><td><img src="idea.png"></td></tr>`).join("")}</table></body></html>`);
  return r.fulfill({ status: 404, body: "" });
});
await new Promise(r => setTimeout(r, 2000));   // beim ersten Start öffnet der Helfer seine Einstellungen
await sw.evaluate(o => chrome.storage.local.set(o), { saLebOrigin: "https://agg.leb-test.de", saKonfAn: false, liste: KINDER.map(([, x], i) => ({ orig: x, kurz: "I" + String(i + 1).padStart(2, "0") })) });
const lese = k => sw.evaluate(async k => (await chrome.storage.local.get(k))[k] || null, k);
const warte = async (f, ms = 20000) => { const t = Date.now(); let v; while (!(v = await f()) && Date.now() - t < ms) await new Promise(r => setTimeout(r, 150)); return v; };
const text = pg => pg.evaluate(() => { const t = []; const tief = r => r.querySelectorAll("*").forEach(e => { if (e.shadowRoot) { t.push([...e.shadowRoot.children].filter(x => x.tagName !== "STYLE").map(x => x.innerText || x.textContent).join(" ")); tief(e.shadowRoot); } }); tief(document); return t.join(" ").replace(/\s+/g, " "); });
const im = (pg, f, ...a) => pg.evaluate(({ f, a }) => { const tief = r => { const x = r !== document && r.querySelector("#zn-hj") && r; if (x) return x; for (const e of r.querySelectorAll("*")) if (e.shadowRoot) { const y = tief(e.shadowRoot); if (y) return y; } }; return new Function("wurzel", "a", f)(tief(document), a); }, { f, a });
const klick = (pg, sel) => im(pg, "wurzel.querySelector(a[0]).click()", sel);
const tabelle = pg => im(pg, "return Object.fromEntries([...wurzel.querySelectorAll('tr')].slice(1).map(t => { const c = [...t.cells].map(x => x.textContent.replace(/\\s+/g, ' ').trim()); return [c[0], c.slice(1)]; }))");
const erg = [], gleich = (fall, ist, soll) => { const a = JSON.stringify(ist), b = JSON.stringify(soll); erg.push(`${fall}: ${a === b ? "OK" : `FEHLER (ist ${a}, soll ${b})`}`); };
const pg = await ctx.newPage(), LEB = "https://agg.leb-test.de/klassenbewertungen/schueler/index.php?sid=testsitzung123&halbjahr=1&klassen_id=";

await pg.goto(LEB + "77"); await warte(async () => /Wer hat schon eingetragen/.test(await text(pg))); gleich("ohne Klick kein Abruf", abrufe.filter(a => /print_excel/.test(a)).length, 0);
await klick(pg, "#zn-los"); await warte(async () => /vollständig\. Stand/.test(await text(pg))); const t = await tabelle(pg);
gleich("vollständige Fächer", [t["✓ Deutsch (E-Kurs)"], t["✓ Mathematik (E-Kurs)"], t["✓ Kunst"], t["✓ WPK-NW"]], [["21/21", ""], ["14/14", ""], ["21/21", ""], ["5/5", ""]]);
gleich("Religion/WuN ohne jede Note ist offen", t["○ Religion / Werte und Normen"], ["0/21", "allen"]);
gleich("Wahlpflichtkurse ohne Noten aus dem Abschlussrechner", [t["○ WPK-GL"], t["○ WPK-Franzö"], t["○ WPK-Te"], t["◐ WP Bd"]].map(z => z && z[0]), ["0/4", "0/4", "0/4", "2/4"]);
gleich("nur für Kinder ohne Kurs nachgesehen", abrufe.filter(a => /abschlussrechner/.test(a)).length, 14);
gleich("ein Kurs ganz offen", t["○ Mathematik (G-Kurs)"], ["0/7", "allen"]); gleich("ein Kind fehlt", t["◐ Englisch (E-Kurs)"], ["13/14", "I05 Brandtwiese-Oberhausmannb, Annegret"]);
gleich("viele Kinder zum Aufklappen", t["◐ Informatik"][0] + " " + t["◐ Informatik"][1].slice(0, 10), "9/21 12 Kindern"); gleich("Fach ohne Noten", t["○ Arbeit-Wirtschaft-Technik"], ["0/21", "allen"]);
gleich("Musik wird hier nicht unterrichtet", [Object.keys(t).some(k => /Musik/.test(k)), /nicht in der Fächerliste der Klasse: Musik\./.test(await text(pg))], [false, true]);
gleich("zwei Abrufe", abrufe.filter(a => /print_excel|bewerten\/index/.test(a)).length, 2); await pg.screenshot({ path: `${OUT}/eingetragen.png` });
const st = await lese("saLebEintrag"); gleich("Stand für die Startseite ohne Namen", [Object.keys(st), st["10x|1"].zeilen.length, /Wendel|Brandt|Kuckuck|Ottilie/.test(JSON.stringify(st))], [["10x|1"], 18, false]);
await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: "https://agg.leb-test.de" }); await pg.bringToFront(); await klick(pg, "#zn-kopie"); await pg.waitForTimeout(300); const ko = await pg.evaluate(() => navigator.clipboard.readText()).catch(() => "");
gleich("Erinnerung ohne Namen", [/^In LEB-online fehlen für die Zeugnisse der 10x \(1\. Halbjahr\) noch Noten:\n/.test(ko), /- Mathematik \(G-Kurs\): noch keine Note eingetragen/.test(ko), /- Englisch \(E-Kurs\): 1 von 14 fehlen/.test(ko), /Annegret|I05/.test(ko), /- WPK-Franzö: noch keine Note/.test(ko), /- Religion \/ Werte und Normen: noch keine Note/.test(ko)], [true, true, true, false, true, true]);
await im(pg, "const c = wurzel.querySelector('#zn-asv'); c.checked = true; c.dispatchEvent(new Event('change'))"); await klick(pg, "#zn-los"); await warte(async () => /AV\/SV: \d+ von 21/.test(await text(pg))); await warte(async () => /vollständig\. Stand/.test(await text(pg)), 40000); const t2 = await tabelle(pg);
gleich("AV/SV je Fach", [t2["✓ Deutsch (E-Kurs)"][1], t2["◐ Kunst"][1], t2["◐ Sport"][1]], ["21/21", "5/21", "0/21"]);
gleich("AV/SV der Wahlpflichtkurse", ["WPK-NW", "WPK-Franzö", "WPK-Te", "WPK-GL", "WP Bd"].map(k => { const z = Object.entries(t2).find(([x]) => x.slice(2) === k); return z && z[1][1]; }), ["3/52 unklar", "4/4", "2/4", "0/4", "–"]);
gleich("NaWi: eine Bewertung für zwei Kurse", Object.entries(t2).filter(([x]) => /Naturw/.test(x)).map(([x, z]) => z[1]).join(" "), "13/141 unklar 6/71 unklar");
await pg.screenshot({ path: `${OUT}/eingetragen-avsv.png` });
kaputt = "abschlussrechner"; const vorher = abrufe.filter(a => /abschlussrechner/.test(a)).length; await im(pg, "const c = wurzel.querySelector('#zn-asv'); c.checked = false; c.dispatchEvent(new Event('change'))"); await klick(pg, "#zn-los"); await warte(async () => /vollständig\. Stand/.test(await text(pg)));
gleich("Rechner nicht lesbar: ehrlich gesagt, nicht für alle probiert", [/Bei 14 Kindern hat der Helfer keinen Wahlpflichtkurs gefunden/.test(await text(pg)), abrufe.filter(a => /abschlussrechner/.test(a)).length - vorher, (await lese("saLebEintrag"))["10x|1"].ohneWpk], [true, 4, 14]); await pg.screenshot({ path: `${OUT}/ohne-wahlpflichtkurs.png` });
await klick(pg, "#zn-kopie"); await pg.waitForTimeout(300); gleich("Erinnerung nennt die Lücke", /Wahlpflichtkurs[^\n]*14 Kindern/.test(await pg.evaluate(() => navigator.clipboard.readText()).catch(() => "")), true);
kaputt = "print_excel"; await klick(pg, "#zn-los"); await warte(async () => /ließ sich nicht lesen/.test(await text(pg))); gleich("Fehler in Alltagssprache", /Die Leistungsübersicht ließ sich nicht lesen\. Bitte noch einmal versuchen/.test(await text(pg)), true); kaputt = "";

await pg.goto(LEB + "66"); await warte(async () => /Zeugnisverlauf/.test(await text(pg))); await im(pg, "wurzel.querySelector('#zn-vl').open = true"); await klick(pg, "#zn-merken"); await warte(async () => /Gemerkt: 9x/.test(await text(pg)));
gleich("Verlauf gemerkt", /Gemerkt: 9x, 1\. Halbjahr mit 20 Kindern und 2\. Halbjahr mit 20 Kindern\./.test(await text(pg)), true); const v = await lese("saLebVerlauf");
gleich("Verlauf-Daten", [Object.keys(v), v["9x|2"].kinder[1].faecher.find(f => f.fach === "Mathematik")], [["9x|1", "9x|2"], { a: "E", fach: "Mathematik", note: 2 }]); await pg.screenshot({ path: `${OUT}/verlauf-merken.png` });
gleich("Nur lesende Abrufe", abrufe.filter(a => !/^GET/.test(a)), []);
console.log(erg.join("\n")); await ctx.close(); process.exit(erg.some(z => /FEHLER/.test(z)) ? 1 : 0);
