import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdirSync, cpSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url";
// Fehltage fürs Zeugnis: Der Helfer vergleicht die bereitgelegten Zahlen mit den Bewertungsformularen der Klasse, füllt sie im Formular aus und speichert nie.
// Nur Kunstnamen, LEB-Seiten werden im Browser nachgebaut. Aufruf: node pruefung/beispiele/leb-fehltage.mjs [bilder-ordner]
const QUELLE = join(dirname(fileURLToPath(import.meta.url)), "../../plugin/skills/postfach-assistent/werkzeuge/iserv-helfer");
const EXT = mkdtempSync(join(tmpdir(), "sa-ext-")), OUT = process.argv[2] || join(tmpdir(), "leb-fehltage-bilder"); mkdirSync(OUT, { recursive: true });
cpSync(QUELLE, EXT, { recursive: true });
for (const f of ["leb.js", "leb-zusatz.js", "leb-konferenz.js", "leb-kb.js", "sa-dock.js"]) writeFileSync(join(EXT, f), readFileSync(join(EXT, f), "utf8").replace(/attachShadow\(\{ mode: "closed" \}\)/g, 'attachShadow({ mode: "open" })'));   // nur im Test lesbar
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "sa-profil-")), { channel: "chromium", headless: true, viewport: { width: 1366, height: 768 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent("serviceworker");
const vor = ["Ottilie", "Leocadia", "Emre", "Friedhelm", "Annegret", "Balduin", "Cäcilie", "Dietlinde", "Eberhard", "Fridolin", "Gundula", "Hartwig", "Irmgard", "Jolanthe", "Kunibert", "Liselotte", "Marlies", "Notburga", "Ortwin", "Philippa", "Quirin"];
const KINDER = vor.map((v, i) => [String(801 + i), `${["Wendelbrock", "Brandtwiese-Oberhausmann", "Kücükbergler"][i % 3]}${"abcdefg"[i / 3 | 0]}, ${v}${i % 4 ? "" : " Maria"}`]);
const LEBWERT = i => i === 0 ? ["4", "1"] : i === 1 ? ["", ""] : i === 2 ? ["7", "7"] : i === 3 ? ["0", "0"] : ["", ""];
const kopf = `<!doctype html><html><head><meta charset="utf-8"><title>LEB</title></head><body style="font-family:Verdana">`;
const abrufe = []; let kaputt = false;
await ctx.route("https://agg.leb-test.de/**", r => {
  const u = new URL(r.request().url()), html = b => r.fulfill({ contentType: "text/html; charset=utf-8", body: b }), p = u.pathname; abrufe.push(r.request().method() + " " + p);
  if (/klassenbewertungen\/schueler\/bewertungsform/.test(p)) { const i = KINDER.findIndex(k => k[0] === u.searchParams.get("klassen_schueler_id")), w = LEBWERT(i); if (kaputt && i === 5) return r.fulfill({ status: 500, body: "" });
    return html(`${kopf}<h3>Klasse 10x | ${KINDER[i][1]}</h3><form method="post"><input type="hidden" name="klassen_schueler_id" value="${KINDER[i][0]}"><p>Fehltage <input name="fehltage" value="${w[0]}"> davon unentschuldigt <input name="fehltage_unentschuldigt" value="${w[1]}"></p><button>Speichern</button></form></body></html>`); }
  if (/klassenbewertungen\/schueler/.test(p)) return html(`${kopf}<h3>Klassenbewertungen 10x</h3><table>${KINDER.map(([id, n]) => `<tr id="t${id}"><td>${n}</td><td><img src="idea.png"></td></tr>`).join("")}</table></body></html>`);
  return r.fulfill({ status: 404, body: "" });
});
await new Promise(r => setTimeout(r, 2000));   // beim ersten Start öffnet der Helfer seine Einstellungen
const bereit = zeit => ({ zeit, gid: "10x", stand: "2026-12-23", quelle: "WebUntis", kinder: KINDER.map(([, n], i) => ({ k: "I" + String(i + 1).padStart(2, "0"), vor: n.split(", ")[1], nach: n.split(", ")[0], tage: [4, 5, 9, 0][i] ?? 3, unent: [1, 2, 0, 0][i] ?? 1, offen: i === 2 ? 1 : 0 })) });
const setze = o => sw.evaluate(o => chrome.storage.local.set(o), o); await setze({ saLebOrigin: "https://agg.leb-test.de", saKonfAn: false, saKonfFehltage: bereit(Date.now()) });
const warte = async (f, ms = 15000) => { const t = Date.now(); let v; while (!(v = await f()) && Date.now() - t < ms) await new Promise(r => setTimeout(r, 200)); return v; };
const text = pg => pg.evaluate(() => { const t = []; const tief = r => r.querySelectorAll("*").forEach(e => { if (e.shadowRoot) { t.push([...e.shadowRoot.children].filter(x => x.tagName !== "STYLE").map(x => x.textContent).join(" ")); tief(e.shadowRoot); } }); tief(document); return t.join(" ").replace(/\s+/g, " "); });
const klick = (pg, sel) => pg.evaluate(sel => { const tief = r => { const x = r !== document && r.querySelector(sel); if (x) return x; for (const e of r.querySelectorAll("*")) if (e.shadowRoot) { const y = tief(e.shadowRoot); if (y) return y; } }; tief(document).click(); }, sel);
const erg = [], gleich = (fall, ist, soll) => { const a = JSON.stringify(ist), b = JSON.stringify(soll); erg.push(`${fall}: ${a === b ? "OK" : `FEHLER (ist ${a}, soll ${b})`}`); };
const pg = await ctx.newPage(), LEB = "https://agg.leb-test.de/klassenbewertungen/schueler/", Q = "?sid=testsitzung123&halbjahr=1&klassen_id=77", felder = () => pg.evaluate(() => ["fehltage", "fehltage_unentschuldigt"].map(n => document.forms[0].elements[n].value));

await pg.goto(LEB + "index.php" + Q); await warte(async () => /Fehltage fürs Zeugnis/.test(await text(pg)));
gleich("Liste nennt die bereiten Kinder", /Für 21 von 21 Kindern liegen Fehltage aus WebUntis bereit \(Stand 23\.12\.2026\)/.test(await text(pg)), true); gleich("ohne Klick kein Abruf", abrufe.filter(a => /bewertungsform/.test(a)).length, 0);
await klick(pg, "#vgl"); await warte(async () => /stimmen? schon/.test(await text(pg)), 30000); const t1 = await text(pg);
gleich("Vergleich", (t1.match(/\d+ Kinder stimmen schon, bei \d+/) || [])[0], "2 Kinder stimmen schon, bei 19"); gleich("Abweichung steht in der Tabelle", /I03 Kücükberglera, Emre\s*9 \/ 0\s*7 \/ 7/.test(t1), true);
gleich("Zeichen in der Liste", await pg.evaluate(() => ["t801", "t802", "t803", "t804"].map(i => document.getElementById(i).querySelector(".sa-ft").textContent)), ["✓ Fehltage", "○ Fehltage 5/2", "○ Fehltage 9/0", "✓ Fehltage"]); await pg.screenshot({ path: `${OUT}/liste.png`, fullPage: true });
kaputt = true; await klick(pg, "#vgl"); await warte(async () => /1 Formular ließ sich nicht lesen/.test(await text(pg)), 30000); gleich("Fehler wird genannt", /1 Formular ließ sich nicht lesen/.test(await text(pg)), true); kaputt = false;

await pg.goto(LEB + "bewertungsform.php" + Q + "&klassen_schueler_id=802"); await warte(async () => /5 ganze Fehltage, davon 2 unentschuldigt/.test(await text(pg)));
gleich("Formular: ohne Klick bleibt es leer", await felder(), ["", ""]); gleich("ohne Konferenz-Mappe wird nichts gemerkt", await sw.evaluate(async () => (await chrome.storage.local.get("saLebKonf")).saLebKonf || null), null);
await klick(pg, "button:not([class]):not([id])"); await pg.waitForTimeout(300); gleich("Eintragen füllt beide Felder", await felder(), ["5", "2"]); gleich("Hinweis zum Speichern", /selbst speichern/.test(await text(pg)), true); await pg.screenshot({ path: `${OUT}/formular.png` });
await pg.goto(LEB + "index.php" + Q); await warte(async () => /gleich ausfüllen/.test(await text(pg))); await klick(pg, "#auto"); await pg.waitForTimeout(300);
await pg.goto(LEB + "bewertungsform.php" + Q + "&klassen_schueler_id=802"); await warte(async () => (await felder())[0]); gleich("Schalter an: leere Felder werden gleich gefüllt", await felder(), ["5", "2"]);
await pg.goto(LEB + "bewertungsform.php" + Q + "&klassen_schueler_id=803"); await warte(async () => /Eintragen \(ersetzt 7\/7\)/.test(await text(pg))); gleich("Schalter an: vorhandene Werte bleiben", await felder(), ["7", "7"]);
await setze({ saKonfAn: true }); await pg.goto(LEB + "bewertungsform.php" + Q + "&klassen_schueler_id=805"); await warte(async () => (await felder())[0]); await pg.waitForTimeout(900); gleich("mit Konferenz-Mappe ebenso", [await felder(), /für die Konferenz-Mappe gemerkt/.test(await text(pg)), /selbst speichern/.test(await text(pg))], [["3", "1"], true, true]);
await setze({ saKonfFehltage: bereit(Date.now() - 15 * 864e5) }); await pg.goto(LEB + "index.php" + Q); await pg.waitForTimeout(1200); gleich("nach 14 Tagen kein Kasten mehr", /Fehltage fürs Zeugnis/.test(await text(pg)), false);
gleich("Nur lesende Abrufe", abrufe.filter(a => !/^GET/.test(a)), []);
console.log(erg.join("\n")); await ctx.close(); process.exit(erg.some(z => /FEHLER/.test(z)) ? 1 : 0);
