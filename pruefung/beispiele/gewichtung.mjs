// Gewichtung mündlich/schriftlich: aus LEB-Ergebnissen abgelesen (je Fach und Kurs), in der Notenübersicht wählbar (nur Kunstkürzel).
// Aufruf: node pruefung/beispiele/gewichtung.mjs
import { createRequire } from "node:module"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import assert from "node:assert";
const { chromium } = createRequire(import.meta.url)("playwright");
const wurzel = path.resolve("plugin/skills/postfach-assistent/werkzeuge/iserv-helfer"), TYP = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const srv = http.createServer((q, a) => { const d = path.join(wurzel, decodeURIComponent(q.url.split("?")[0])); if (!d.startsWith(wurzel) || !fs.existsSync(d) || fs.statSync(d).isDirectory()) { a.writeHead(404); return a.end(); } a.writeHead(200, { "content-type": (TYP[path.extname(d)] || "application/octet-stream") + ";charset=utf-8" }); fs.createReadStream(d).pipe(a); });
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const b = await chromium.launch(), p = await b.newPage(), err = []; p.on("pageerror", e => err.push(String(e)));
await p.addInitScript(() => { const mk = () => ({ get: async (k, cb) => { cb && cb({}); return {}; }, set: async () => {}, remove: async () => {} }); window.chrome = { storage: { local: mk(), session: mk(), onChanged: { addListener() {} } }, runtime: { id: "test", getURL: x => x, getManifest: () => ({ version: "0.64.0" }), sendMessage: async () => ({}), onMessage: { addListener() {} } } }; });
await p.goto(`http://127.0.0.1:${srv.address().port}/startseite/start.html`); await p.waitForTimeout(1200);
const e = await p.evaluate(async () => {
  const kinder = {}, T = saKonferenz._test, r2 = x => Math.round(x * 100) / 100;
  for (let i = 1; i <= 21; i++) { const k = "I" + String(i).padStart(2, "0"), g = i % 3 ? "E" : "G", noten = [], zeugnis = [];
    // Mathe: E-Kurs 50:50, G-Kurs 60:40; Naturwissenschaften 60:40; Englisch: LEB-Ergebnisse von Hand geändert, kein Anteil passt; Deutsch: LEB hat eine Note mehr
    for (const [fach, w] of [["Mathematik", g === "E" ? .5 : .6], ["Naturwissenschaften", .6], ["Englisch", null], ["Deutsch", .5]]) {
      const m = [1 + i % 4, 2 + i % 3], s = [1 + (i * 3) % 5]; for (const n of m) noten.push({ fach, art: "m", note: n, gewicht: 1, datum: "2026-10-01" }); for (const n of s) noten.push({ fach, art: "s", note: n, gewicht: 1, datum: "2026-11-01" });
      const mm = (m[0] + m[1]) / 2; zeugnis.push({ fach, note: null, schnitt: w == null ? 1 + (i * 7) % 5 : r2(w * mm + (1 - w) * s[0]), anzahl: fach === "Deutsch" ? 4 : 3 }); }
    kinder[k] = { noten, kurse: { M: { a: g }, NW: { a: "E" }, D: { a: "E" }, E: { a: "E" } }, leb: { stand: "2026-12-20", zeugnis, faecher: [], summen: { av: {}, sv: {} } } }; }
  ordner.zustand = "an"; ordner.profil = { text: "bewertung:\n  gewichtung: {muendlich: 60, schriftlich: 40}\n" };
  ordner.gruppen = [{ id: "10d", gruppeText: "10d", akten: Object.keys(kinder).map(k => ({ kuerzel: k, text: "" })) },
    { id: "10-mathe-e", gruppeText: "fach: Mathematik\njahrgang: 10\nkurs: E-Kurs\n", akten: [{ kuerzel: "M01", text: "## Leistungen\n- 2026-10-01 | Beobachtung | MM Note 2 | Quelle: Live | bestätigt\n- 2026-11-01 | Beleg | Klausur 1: Note 3 | Quelle: x | bestätigt\n" }] }];
  T.setK({ gid: "10d", jg: 10, stand: "2026-12-20", quellen: ["LEB"], kinder });
  const aus = { gew: Object.fromEntries(T.gewichteLeb(kinder)), a: ["I01", "I03"].map(k => T.anteilM("Mathematik", kinder[k])), wert: T.fachnoten(kinder.I01.noten, kinder.I01).find(x => x.fach === "Mathematik").wert, soll: kinder.I01.leb.zeugnis[0].schnitt, info: (await T.tabelle("tsv")).split("\n")[0], gid: saKonferenz.gewicht("10-mathe-e", ordner.gruppen[1].gruppeText), wpk: saKonferenz.gewicht("10-wpk-nawi", "fach: Naturwissenschaften\njahrgang: 10\n"), andere: saKonferenz.gewicht("9-mathe-e", "fach: Mathematik\njahrgang: 9\n") };
  const lies = () => ({ wahl: document.querySelector("#n-gew").selectedOptions[0].textContent, text: [...document.querySelectorAll("#panel-slot .note, .note")].map(x => x.textContent).find(t => /Gewichtung mündlich/.test(t)), zeile: [...document.querySelectorAll(".n-tab tbody tr")].map(z => z.textContent)[0] });
  const warte = ms => new Promise(r => setTimeout(r, ms)); zeigeNoten("10-mathe-e"); await warte(500); aus.auto = lies();
  const s = document.querySelector("#n-gew"); s.value = "70"; s.dispatchEvent(new Event("change")); await warte(300); aus.hand = lies(); aus.gemerkt = store.get("gew-10-mathe-e", 0);
  const s2 = document.querySelector("#n-gew"); s2.value = "auto"; s2.dispatchEvent(new Event("change")); await warte(300); aus.wieder = lies(); store.set("leb-gewichte", {}); zeigeNoten("10-mathe-e"); await warte(400); aus.ohne = lies(); return aus;
});
assert.deepEqual(err, []); assert.equal(e.gew["M|E"], .5); assert.equal(e.gew["M|G"], .6); assert.equal(e.gew["NW|E"], .6); assert.equal(e.gew["E|E"], undefined, "kein Anteil passt: keine Ansage"); assert.equal(e.gew["D|E"], undefined, "andere Notenzahl: nicht vergleichbar");
assert.deepEqual(e.a, [.5, .6]); assert.ok(Math.abs(e.wert - e.soll) < .01, "Fachschnitt trifft das LEB-Ergebnis"); assert.match(e.info, /Gewichtung mündlich zu schriftlich 60:40, nach LEB-online: Ma E 50:50, Ma G 60:40, NW E 60:40/);
assert.equal(e.gid, 50); assert.equal(e.wpk, null); assert.equal(e.andere, null);
assert.match(e.auto.wahl, /Automatisch: 50:50 \(wie in LEB-online\)/); assert.match(e.auto.zeile, /2,5/); assert.match(e.auto.text, /50 % zu schriftlich 50 % \(wie in LEB-online/);
assert.match(e.hand.wahl, /70 % mündlich, 30 % schriftlich/); assert.match(e.hand.zeile, /2,3/); assert.equal(e.gemerkt, 70); assert.match(e.wieder.wahl, /Automatisch: 50:50/); assert.match(e.ohne.wahl, /Automatisch: 60:40 \(aus dem Profil\)/);
console.log("Alles bestanden."); await b.close(); srv.close();
