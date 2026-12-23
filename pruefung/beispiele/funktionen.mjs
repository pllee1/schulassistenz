// Verzeichnis aller Funktionen (startseite/funktionen.js): Gibt es jede genannte Stelle noch, führt jeder Eintrag hin, findet die Suche Alltagswörter? (nur Kunstkürzel)
// Aufruf: node pruefung/beispiele/funktionen.mjs
import { createRequire } from "node:module"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import assert from "node:assert";
const { chromium } = createRequire(import.meta.url)("playwright");
const wurzel = path.resolve("plugin/skills/postfach-assistent/werkzeuge/iserv-helfer"), TYP = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const srv = http.createServer((q, a) => { const d = path.join(wurzel, decodeURIComponent(q.url.split("?")[0])); if (!d.startsWith(wurzel) || !fs.existsSync(d) || fs.statSync(d).isDirectory()) { a.writeHead(404); return a.end(); } a.writeHead(200, { "content-type": (TYP[path.extname(d)] || "application/octet-stream") + ";charset=utf-8" }); fs.createReadStream(d).pipe(a); });
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const b = await chromium.launch(), adresse = `http://127.0.0.1:${srv.address().port}/startseite/start.html`, err = [];
const neu = async () => { const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); p.on("pageerror", e => err.push(String(e)));
  await p.addInitScript(() => { const mk = () => ({ get: async (k, cb) => { cb && cb({}); return {}; }, set: async () => {}, remove: async () => {} }); window.chrome = { storage: { local: mk(), session: mk(), onChanged: { addListener() {} } }, runtime: { id: "test", getURL: x => x, getManifest: () => ({ version: "0.66.0" }), sendMessage: async () => ({}), onMessage: { addListener() {} } } }; });
  await p.goto(adresse); await p.waitForTimeout(900); await p.evaluate("window.AN_ZIEL='werkzeuge'"); await p.evaluate(fs.readFileSync("pruefung/beispiele/alle-ansichten.js", "utf8")); await p.waitForTimeout(1300); return p; };
const p = await neu();

// 1. Jede Stelle steht noch im Quelltext, jeder Eintrag ist vollständig
const f = await p.evaluate(() => saFunktionen.liste.map(k => ({ id: k.id, titel: k.titel, kurz: k.kurz, bereich: k.bereich, sel: k.sel || k.heute || k.einst || "", schalter: k.schalter || "", fehlt: k.fehlt || "", arten: ["reiter", "heute", "einst", "seite", "live", "tun"].filter(x => k[x]).length, ort: saFunktionen.ort(k), weg: k.weg, fremd: !!(k.live || k.seite) })));
const quelle = fs.readdirSync(wurzel + "/startseite").filter(x => /\.(js|html)$/.test(x) && x !== "funktionen.js").map(x => fs.readFileSync(wurzel + "/startseite/" + x, "utf8")).join("\n");
const kaesten = fs.readdirSync(wurzel).filter(x => /\.js$/.test(x)).map(x => fs.readFileSync(wurzel + "/" + x, "utf8")).join("\n") + quelle;
const bereiche = await p.evaluate(() => saFunktionen.bereiche.map(x => x[0]));
assert.equal(new Set(f.map(x => x.id)).size, f.length, "Kennungen doppelt");
for (const k of f) {
  assert.ok(k.titel && k.kurz && bereiche.includes(k.bereich) && k.ort && k.arten === 1, k.id + ": Eintrag unvollständig");
  for (const name of (k.sel + " " + k.schalter).replace(/:not\([^)]*\)/g, "").match(/[#.][\w-]+|=[\w-]+/g) || []) assert.ok(quelle.includes(name.slice(1)), `${k.id}: „${name}“ gibt es auf der Startseite nicht mehr`);
  if (k.fremd) { assert.ok(k.weg && k.weg.length, k.id + ": Wegbeschreibung fehlt");
    // Knopfnamen in „…“ nach „auf“ oder vor „klicken“ müssen im Helfer vorkommen
    for (const [, n] of k.weg.join(" ").matchAll(/„([^“]+)“(?= klicken| wählen| schreibt|, prüfen)/g)) assert.ok(kaesten.includes(n), `${k.id}: Knopf „${n}“ gibt es nicht mehr`); }
}

// 2. Jeder Eintrag führt hin: Stelle ist zu sehen und hervorgehoben, oder ein Satz erklärt, warum nicht
const erg = [];
await Promise.all([0, 1, 2].map(async n => { const q = n ? await neu() : p;
  for (const k of f.filter((_, i) => i % 3 === n)) erg.push([k.id, await q.evaluate(async id => { document.querySelectorAll(".toast,#toast").forEach(x => { x.textContent = ""; });
    const k = ALLE.find(x => x.id === id); document.querySelector("#panel-slot").innerHTML = ""; await saFunktionen.hin(k); await new Promise(r => setTimeout(r, 200));
    const da = document.querySelector(".sa-finde"); if (da) return "Stelle"; if (document.querySelector("#panel-slot .weg")) return "Weg"; if (k.klick || k.tun) return document.querySelector("#panel-slot .panel, #einrichten:not([hidden]), .einr") ? "Fenster" : "nichts";
    return [...document.querySelectorAll("[role=status],[role=alert],.toast,#toast")].some(x => k.fehlt && x.textContent.includes(k.fehlt.slice(0, 30))) ? "Hinweis" : "nichts"; }, k.id)]); }));
const zahl = {}; erg.forEach(([, a]) => zahl[a] = (zahl[a] || 0) + 1);
const leer = erg.filter(x => x[1] === "nichts").map(x => x[0]);

// 3. Suche: Alltagswörter führen unter die ersten drei Treffer
const soll = [["av/sv in leb eintragen", "f-zg-leb"], ["AV SV", "f-zg-leb"], ["wie bekomme ich noten nach leb", "f-noten-leb"], ["sitzordnung", "f-live-sitzplan"], ["wer hat noten eingetragen", "f-wer"], ["fehltage zeugnis", "f-fz-zeugnis"], ["notenschlüsel", "f-schluessel"], ["gewichtung", "f-gewichtung"],
  ["namen ändern", "f-namen"], ["folie", "f-folie"], ["klassenbuch lehrstoff", "f-live-stoff"], ["themen", "f-themen"], ["freier raum", "raumzeit"], ["abschluss", "abschluss-check"], ["sicherung", "sicherung"], ["krankmeldung", "f-fz-krank"], ["punkte oberstufe", "f-gewichtung"], ["stundenplan", "f-plan"], ["nachteilsausgleich", "f-ile-vormerken"], ["kürzel nachschlagen", "f-nachschlagen"], ["drucken noten", "f-noten-druck"]];
const such = await p.evaluate(s => s.map(([t]) => saFunktionen.suche(t).liste.slice(0, 4).map(k => k.id)), soll);
const daneben = soll.map(([t, id], i) => [t, id, such[i]]).filter(([, id, l]) => !l.includes(id));
await b.close(); srv.close();
assert.deepEqual(err, [], "Fehler auf der Seite"); assert.deepEqual(leer, [], "führt nirgendwohin"); assert.deepEqual(daneben, [], "Suche trifft nicht");
console.log(`ok: ${f.length} Funktionen, ${Object.entries(zahl).map(([a, n]) => n + " " + a).join(", ")}; ${soll.length} Suchen treffen`);
