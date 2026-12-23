// Zeugnisverlauf und „Wer hat schon eingetragen?“ in der Konferenz-Mappe: Zahlen, Speichern ohne Namen, leerer Zustand (nur Kunstnamen).
// Aufruf: node pruefung/beispiele/zeugnisverlauf.mjs
import { createRequire } from "node:module"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import assert from "node:assert";
const { chromium } = createRequire(import.meta.url)("playwright");
const wurzel = path.resolve("plugin/skills/postfach-assistent/werkzeuge/iserv-helfer"), TYP = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const srv = http.createServer((q, a) => { const d = path.join(wurzel, decodeURIComponent(q.url.split("?")[0])); if (!d.startsWith(wurzel) || !fs.existsSync(d) || fs.statSync(d).isDirectory()) { a.writeHead(404); return a.end(); } a.writeHead(200, { "content-type": (TYP[path.extname(d)] || "application/octet-stream") + ";charset=utf-8" }); fs.createReadStream(d).pipe(a); });
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const b = await chromium.launch(), skript = fs.readFileSync("pruefung/beispiele/zeugnisverlauf.js", "utf8");
async function lauf(fall) {
  const p = await b.newPage(), err = []; p.on("pageerror", e => err.push(String(e)));
  await p.addInitScript(() => { const mk = () => { const d = {}; return { _d: d, get: async (k, cb) => { const r = {}; (k == null ? Object.keys(d) : [].concat(typeof k === "object" && !Array.isArray(k) ? Object.keys(k) : k)).forEach(x => { if (x in d) r[x] = JSON.parse(JSON.stringify(d[x])); }); cb && cb(r); return r; }, set: async o => { Object.assign(d, JSON.parse(JSON.stringify(o))); }, remove: async k => { for (const x of [].concat(k)) delete d[x]; } }; }; window.chrome = { storage: { local: mk(), session: mk(), onChanged: { addListener() {} } }, runtime: { id: "test", getURL: x => x, getManifest: () => ({ version: "0.65.0" }), sendMessage: async () => ({}), onMessage: { addListener() {} } } }; });
  await p.goto(`http://127.0.0.1:${srv.address().port}/startseite/start.html`); await p.waitForTimeout(1200); await p.evaluate(f => { window.ZV_FALL = f; }, fall); await p.evaluate(skript);
  const e = await p.evaluate(async () => { const q = s => document.querySelector(s), t = s => (q(s) || {}).textContent || ""; return { kopf: t(".kf-verlauf>summary"), spruenge: [...document.querySelectorAll(".kf-verlauf>ul li")].map(x => x.textContent), note: t(".kf-verlauf>.note"), zeilen: Object.fromEntries([...document.querySelectorAll(".kf-vtab tbody tr")].map(z => [z.cells[0].textContent, [...z.cells].slice(1).map(c => c.textContent)])), eintrag: t(".kf-eintrag>summary"), offen: [...document.querySelectorAll(".kf-eintr li")].map(x => x.textContent), quellen: t(".kf-quellen"), meldung: [...document.querySelectorAll(".kf-hinweis")].map(x => x.textContent).find(x => /übernommen:/.test(x)) || "", json: (window.ZV_DATEIEN.get("konferenz-10d-inf.json") || ""), tsv: await saKonferenz._test.tabelle("tsv"), rest: chrome.storage.local._d.saLebVerlauf || null, karte: [...document.querySelectorAll(".kf-start>summary")].map(x => x.textContent).join("") }; });
  const vk = await p.evaluate(l => l.map(z => [...new Set(z.map(saKonferenz._test.verlKey))]), [["WPK Franzö", "Französisch", "WPK-FR"], ["WPK Sp1", "Sport 1", "WPK Sport 1"], ["WPK-GL", "GL - Umwelt", "WPK GL - Umwelt"], ["GL", "Gesellschaftslehre"], ["Sport", "SP"], ["WPK-NW", "WPK NaWi", "WPK Naturwissenschaften"], ["WP Bd", "WPK WP Bd"], ["RE", "Werte und Normen", "Religion"], ["WPK Technik", "Technik"]]);
  await p.close(); return { ...e, vk, err };
}
const [e, f, o] = await Promise.all([lauf(""), lauf("fertig"), lauf("ohne")]);
assert.deepEqual(e.vk, [["WPK:fr"], ["WPK:sp1"], ["WPK:gl"], ["GL"], ["SP"], ["WPK:nw"], ["WPK:bd"], ["WN"], ["WPK:te"]], "gleiche Kurse, gleicher Schlüssel; Pflichtfach und Wahlpflicht getrennt");
assert.deepEqual([e.err, f.err, o.err], [[], [], []]);
assert.match(e.kopf, /^Zeugnisverlauf: 2 Notensprünge bei 2 Kindern \(9d, 1\. Hj\. → 9d, 2\. Hj\. → jetzt\)/);
assert.deepEqual(e.spruenge, ["I04 Kunst: 4 → 3 → 5 ▼ 2 Noten schlechter", "I02 Mathematik: 3 → 3 → 1 ▲ 2 Noten besser"], "Zeugnisnote geht vor dem Fachschnitt");
assert.match(e.note, /Ohne frühere Zeugnisse: I05\./); assert.equal(Object.keys(e.zeilen).length, 21); assert.match(e.zeilen.I05[0], /^– → – → /);
assert.equal(e.zeilen.I01.filter(x => x).length, 12, "Ø und 11 Fächer, WPK-NW und WPK NaWi in einer Spalte");
assert.match(e.meldung, /9d, 1\. Halbjahr \(20 Kinder\) und 9d, 2\. Halbjahr \(20 Kinder\).*1 Kind der früheren Klasse gehört nicht zu dieser Lerngruppe/); assert.equal(e.rest, null, "Namen sind aus dem Zwischenspeicher weg");
assert.ok(e.json.includes('"verlauf"') && !/Testnachname|Fremdkind/.test(e.json), "gespeichert wird nur mit Kürzeln"); assert.match(e.tsv.split("\n")[1], /\tNotenspruenge$/); assert.match(e.tsv.split("\n").find(z => /^I04\t/.test(z)), /\tKu 4 → 3 → 5$/); assert.doesNotMatch(e.tsv, /Testnachname/);
assert.match(e.eintrag, /^Zeugnisnoten in LEB-online \(1\. Halbjahr\): 9 von 15 Fächern und Kursen vollständig · Stand \d\d\.\d\d\.\d{4}, \d\d:\d\d$/); assert.equal(e.offen.length, 6); assert.ok(e.offen.includes("○ Mathematik (G-Kurs): noch keine Note, AV/SV 0 von 7") && e.offen.includes("◐ Englisch (E-Kurs): 13 von 14 Noten, AV/SV 13 von 14"));
assert.match(f.kopf, /keine Notensprünge/); assert.match(f.eintrag, /15 von 15 Fächern und Kursen vollständig ✓/); assert.equal(f.offen.length, 0);
assert.equal(o.kopf + o.eintrag, ""); assert.match(o.quellen, /Wer hat schon Zeugnisnoten eingetragen\?.*Frühere Zeugnisse \(Notensprünge\)/s); assert.doesNotMatch(o.tsv, /Notenspruenge/); assert.match(o.karte, /von 6 Quellen/, "freiwillige Quellen zählen nicht als fehlend");
console.log("Alles bestanden."); await b.close(); srv.close();
