// Prüft den Reiter „Stoff & Themen“ (ab Helfer 0.65) gegen ein nachgebautes WebUntis: richtige Stunden je Kind, richtiger Parallelkurs, nur Kürzel, nur lesende Abrufe.
// Aufruf: node pruefung/beispiele/stoff.mjs
import { createRequire } from "node:module"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import assert from "node:assert";
const { chromium } = createRequire(import.meta.url)("playwright");
const wurzel = path.resolve("plugin/skills/postfach-assistent/werkzeuge/iserv-helfer"), TYP = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const srv = http.createServer((q, a) => { const d = path.join(wurzel, decodeURIComponent(q.url.split("?")[0])); if (!d.startsWith(wurzel) || !fs.existsSync(d) || fs.statSync(d).isDirectory()) { a.writeHead(404); return a.end(); } a.writeHead(200, { "content-type": (TYP[path.extname(d)] || "application/octet-stream") + ";charset=utf-8" }); fs.createReadStream(d).pipe(a); });
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const b = await chromium.launch(), lies = n => fs.readFileSync("pruefung/beispiele/" + n, "utf8");
async function lauf(fall, danach) {
  const p = await b.newPage({ timezoneId: "Europe/Berlin" }), err = []; p.on("pageerror", e => err.push(String(e))); await p.clock.setFixedTime(new Date("2026-12-23T15:00:00+01:00"));
  await p.addInitScript(() => { const mk = () => { const d = {}; return { get: async (k, cb) => { const r = {}; (k == null ? Object.keys(d) : [].concat(typeof k === "object" && !Array.isArray(k) ? Object.keys(k) : k)).forEach(x => { if (x in d) r[x] = d[x]; }); cb && cb(r); return r; }, set: async (o, cb) => { Object.assign(d, o); cb && cb(); }, remove: async (k, cb) => { cb && cb(); } }; };
    window.chrome = { storage: { local: mk(), session: mk(), onChanged: { addListener() {} } }, runtime: { id: "test", getURL: x => x, getManifest: () => ({ version: "0.65.0" }), sendMessage: async () => ({}), onMessage: { addListener() {} } } };
    window.KOPIE = []; Object.defineProperty(navigator, "clipboard", { value: { writeText: async t => { KOPIE.push(t); } } }); window.print = () => { window.GEDRUCKT = document.body.className; }; });
  await p.goto(`http://127.0.0.1:${srv.address().port}/startseite/start.html`); await p.waitForFunction(() => window.saKursliste && window.saRaumzeit && window.saStoff, null, { timeout: 60000 }); await p.waitForTimeout(700);
  await p.evaluate(lies("wu-nachbau.js")); await p.evaluate(f => { window.ST_FALL = f; }, fall); await p.evaluate(lies("stoff.js"));
  const e = await danach(p); await p.close(); return { ...e, err };
}
const warten = `const warten=async f=>{for(let i=0;i<120;i++){if(f())return;await new Promise(r=>setTimeout(r,50))}throw new Error("Zeit")};`;
const text = p => p.evaluate(() => ({ text: document.querySelector("#panel-slot").innerText }));
// Verpasst: Soll je Kind aus den Fehlstunden des Nachbaus selbst berechnet
const verpasst = p => p.evaluate(async w => { eval(w.replace("const warten", "window.warten"));
  const von = "2026-11-25", soll = {}; for (const f of WU_LOG.fehl) { if (f.t < von || f.spaet) continue; const i = WU_LOG.kinder.indexOf(f.k); if (i < 0) continue; const k = "I" + String(i + 1).padStart(2, "0"); (soll[k] = soll[k] || []).push(f); }
  const d = saStoff._test.daten.get("verpasst|10d-inf"), aus = { falsch: [], n: d.kinder.length, sollN: Object.keys(soll).length, gross: 0 };
  for (const x of d.kinder) { const s = soll[x.k] || []; if (x.std !== s.length) aus.falsch.push([x.k, x.std, s.length]);
    for (const z of x.zeilen) { aus.gross++; const o = WU_LOG.stoff.find(y => y.t === z.tag && y.s.startsWith(String(z.a)) && y.f === z.fach && y.l === z.lehr); if (!o || (o.th || "") !== z.thema.replace(/I03/, "Testvornamec Testnachname-Cdoppelname") || !s.some(f => f.t === z.tag && f.f === z.fach)) aus.falsch.push([x.k, z.tag, z.fach]); } }
  aus.veranstaltung = WU_LOG.fehl.filter(f => f.z === "false" && f.t >= von).length; aus.adressen = WU_LOG.adressen.map(a => a.replace(/^\/WebUntis\//, "").replace(/\d+/g, "N")); aus.methoden = [...WU_LOG.methoden];
  const b1 = document.querySelector("#st-text"); if (b1) { b1.click(); await warten(() => KOPIE.length); } aus.kopie = KOPIE[0]; aus.html = document.querySelector("#panel-slot").innerHTML;
  const kind = () => (document.querySelector("#st-kind") || {}).value; aus.kind = kind(); document.querySelector('[aria-label="Nächstes Kind"]').click(); aus.kind2 = kind(); document.querySelector("#st-namen").click(); aus.mitNamen = /Testvorname/.test(document.querySelector("#panel-slot").innerHTML); document.querySelector("#st-text").click(); await warten(() => KOPIE.length > 1); aus.kopie2 = KOPIE[1];
  document.querySelector("#st-druck").click(); await new Promise(r => setTimeout(r, 150)); aus.druck = window.GEDRUCKT; aus.blatt = document.querySelector(".wm-druck").textContent;
  document.querySelector("#st-kind").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); aus.uebersicht = document.querySelectorAll(".st-kinder button").length; return aus; }, warten);
const themen = p => p.evaluate(async w => { eval(w.replace("const warten", "window.warten")); const d = saStoff._test.daten.get("themen|10-ma-e"), aus = { n: d.zeilen.length, soll: WU_LOG.stoff.filter(s => s.f === "Ma E" && /^Tst/.test(s.l) && !s.aus && s.th).length, sortiert: d.zeilen.every((z, i) => !i || d.zeilen[i - 1].tag <= z.tag), roh: JSON.stringify(d), text: document.querySelector("#panel-slot").innerText };
  document.querySelector("#st-text").click(); await warten(() => KOPIE.length); document.querySelector("#st-tabelle").click(); await warten(() => KOPIE.length > 1); aus.kopie = KOPIE; aus.nummern = [...new Set(WU_LOG.adressen.filter(a => /WorkReport/.test(a)).map(a => (a.match(/lsid=(\d+)/) || [])[1]).filter(Boolean))];
  document.querySelector("#st-zeit").value = "w2"; document.querySelector("#st-zeit").dispatchEvent(new Event("change")); await warten(() => saStoff._test.daten.get("themen|10-ma-e").von === "2026-12-09"); aus.w2 = saStoff._test.daten.get("themen|10-ma-e").zeilen.map(z => z.tag);
  document.querySelector("#st-klausur").click(); aus.auftrag = document.querySelector("#p-text").value; return aus; }, warten);
// Zuordnung allein: Parallelkurse, Vertretung, Einzelstunde in der Doppelstunde, Stunde ohne Eintrag
const regeln = p => p.evaluate(() => { const z = saStoff._test.zuordnen, s = (a, b, fach, lehr, thema) => ({ tag: "2026-12-01", a, b, fach, lehr, thema }), f = (nr, fach, lehr) => ({ k: "I01", tag: "2026-12-01", nr, fach, lehr, std: 1 });
  const stoff = [s(1, 2, "De", "Abc", "A"), s(1, 2, "De", "Def", "B"), s(1, 2, "De", "Def (Abc)", "C"), s(3, 4, "Ma", "Ghi", "D")], h = [{ tag: "2026-12-01", faellig: "2026-12-04", fach: "De", lehr: "DEF", text: "x" }, { tag: "2026-12-01", faellig: "", fach: "Ma", lehr: "GANZANDERS", text: "y" }];
  const t = (l, haus) => { const r = z(l, stoff, haus || []); return r.length ? r[0].zeilen.map(x => [x.thema, x.std, x.unklar, x.ha.map(h => h.text).join("+")]) : []; };
  return { abc: t([f(1, "De", "Abc")], h), def: t([f(1, "De", "Def"), f(2, "De", "Def")], h), vertr: t([f(2, "De", "Def (Abc)")]), neu: t([f(1, "De", "Def (Xyz)")]), einzel: t([f(4, "Ma", "Ghi")], h), ohne: t([f(6, "Bio", "Kkk")]), unbek: t([f(1, "De", "Zzz")]) }; });
const [v, k, t, r, ab, re, wa, oh, ni, le] = await Promise.all([lauf("kind", verpasst), lauf("kurs", p => p.evaluate(() => { const d = saStoff._test.daten.get("verpasst|10-ma-e"); return { kinder: d.kinder.map(x => [x.k, x.std]), fach: [...new Set(d.kinder.flatMap(x => x.zeilen.map(z => z.fach)))], q: d.quelle.art, soll: WU_LOG.fehl.filter(f => f.f === "Ma E" && f.t >= "2026-11-25").length }; })), lauf("", themen), lauf("neu", regeln),
  ...["abgemeldet", "recht", "wahl", "ohnehaus", "niemand", "leer"].map(f => lauf(f, text))]);
for (const x of [v, k, t, r, ab, re, wa, oh, ni, le]) assert.deepEqual(x.err, []);
assert.deepEqual(v.falsch, []); assert.equal(v.n, v.sollN); assert.ok(v.gross > 30); assert.ok(v.veranstaltung > 0, "Schulveranstaltung zählt mit");
assert.ok(!/Testvorname|Testnachname|Fremdkind/.test(v.html + v.kopie + v.kopie2 + v.blatt), "nur Kürzel"); assert.equal(v.mitNamen, true); assert.match(v.kopie, /^Verpasster Stoff I02, 25\.11\.2026 bis 23\.12\.2026\n\nDi 08\.12\.2026\n1\.–2\. Std\. NaWi G: /); assert.match(v.kopie, /Hausaufgabe: .* \(bis \d\d\.\d\d\.2026\)/);
assert.deepEqual([v.kind, v.kind2, v.uebersicht], ["I02", "I04", v.n]); assert.match(v.druck, /druck-wm/); assert.match(v.blatt, /Verpasster Stoff I04.*Name: _+/);
assert.ok(v.methoden.every(m => /^GET |^POST list$/.test(m)), v.methoden.join()); assert.ok(v.adressen.some(a => /excludeNotCountingAbsences=false/.test(a)));
assert.equal(k.q, "kurs"); assert.deepEqual(k.fach, ["Ma E"]); assert.equal(k.kinder.reduce((n, x) => n + x[1], 0), k.soll);
assert.equal(t.n, t.soll); assert.ok(t.sortiert); assert.deepEqual(t.nummern.sort(), ["701", "702"], "beide Unterrichtsnummern des Schuljahres"); assert.ok(!/Testnachname|geheim/.test(t.roh + t.text + t.kopie.join()), "Abwesende verworfen, Namen ersetzt");
assert.match(t.kopie[0], /^Themen Ma E 10a–d, 13\.08\.2026 bis 23\.12\.2026\n\n- \d\d\.\d\d\.2026/); assert.match(t.kopie[1], /^Datum\tStunde\tThema\tHausaufgaben\n17\.08\.2026\t3–4\t/); assert.ok(t.w2.every(x => x >= "2026-12-09")); assert.match(t.auftrag, /Entwirf eine Klausur für 10-ma-e zum Thema [^…]{10,}/);
assert.deepEqual(r.abc, [["A", 1, false, ""]]); assert.deepEqual(r.def, [["B", 2, false, "x"]]); assert.deepEqual(r.vertr, [["C", 1, false, ""]]); assert.equal(r.neu[0][0], "B"); assert.equal(r.neu[0][2], true); assert.deepEqual(r.einzel, [["D", 1, false, "y"]]); assert.deepEqual(r.ohne, [["", 1, false, ""]]); assert.equal(r.unbek[0][2], true);
assert.match(ab.text, /Bitte in diesem Browser bei WebUntis anmelden/); assert.match(re.text, /nicht frei/); assert.match(re.text, /Anderen Kurs wählen/); assert.match(wa.text, /Welcher Kurs gehört zu 10-theater\?/); assert.match(oh.text, /Hausaufgaben ließen sich nicht lesen/); assert.match(ni.text, /hat laut WebUntis niemand/); assert.match(le.text, /kein Lehrstoff/);
console.log("Alles bestanden."); await b.close(); srv.close();
