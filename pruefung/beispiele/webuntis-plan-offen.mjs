// Prüft im Kasten „WebUntis“: neuer Stundenplan und offene Klassenbuch-Stunden des ganzen Schuljahrs (ab Helfer 0.65, nur erfundene Daten).
// Aufruf: node pruefung/beispiele/webuntis-plan-offen.mjs
import { createRequire } from "node:module"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import assert from "node:assert";
const { chromium } = createRequire(import.meta.url)("playwright");
const wurzel = path.resolve("plugin/skills/postfach-assistent/werkzeuge/iserv-helfer"), TYP = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const srv = http.createServer((q, a) => { const d = path.join(wurzel, decodeURIComponent(q.url.split("?")[0])); if (!d.startsWith(wurzel) || !fs.existsSync(d) || fs.statSync(d).isDirectory()) { a.writeHead(404); return a.end(); } a.writeHead(200, { "content-type": (TYP[path.extname(d)] || "application/octet-stream") + ";charset=utf-8" }); fs.createReadStream(d).pipe(a); });
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const b = await chromium.launch(), skript = fs.readFileSync("pruefung/beispiele/webuntis-plan-offen.js", "utf8");
async function lauf(fall, danach) {
  const p = await b.newPage({ timezoneId: "Europe/Berlin" }), err = []; p.on("pageerror", e => err.push(String(e))); await p.clock.setFixedTime(new Date("2026-12-23T15:00:00+01:00"));
  await p.addInitScript(() => { const mk = () => { const d = {}; return { get: async (k, cb) => { const r = {}; (k == null ? Object.keys(d) : [].concat(typeof k === "object" && !Array.isArray(k) ? Object.keys(k) : k)).forEach(x => { if (x in d) r[x] = d[x]; }); cb && cb(r); return r; }, set: async (o, cb) => { Object.assign(d, o); cb && cb(); }, remove: async (k, cb) => { cb && cb(); } }; };
    window.chrome = { storage: { local: mk(), session: mk(), onChanged: { addListener() {} } }, runtime: { id: "test", getURL: x => x, getManifest: () => ({ version: "0.65.0" }), sendMessage: async () => ({}), onMessage: { addListener() {} } } }; });
  await p.goto(`http://127.0.0.1:${srv.address().port}/startseite/start.html`); await p.waitForTimeout(1200);
  await p.evaluate(f => { window.WU_FALL = f; }, fall); await p.evaluate(skript);
  const e = await danach(p); await p.close(); return { ...e, err };
}
const lesen = p => p.evaluate(async () => {
  const les = () => ({ kopf: [...document.querySelectorAll(".wu-wechsel h4")].map(x => x.textContent), zeilen: [...document.querySelectorAll(".wu-wechsel .wu-z")].map(x => x.querySelector(".wu-zeit").textContent + ": " + x.querySelector(".wu-haupt").textContent), zu: [...document.querySelectorAll(".wu-wechsel-zu")].map(x => x.textContent) });
  const wochen = () => WU_LOG.filter(x => /timetable/.test(x.weg)).length, text = document.querySelector("#untis").textContent, aus = { text, vor: les(), gruppen: [...document.querySelectorAll(".wu-gr")].map(x => x.querySelector("summary").textContent + (x.open ? " (auf)" : "")), offenAb: (WU_LOG.find(x => /open-periods$/.test(x.weg)) || {}).body, abrufe: wochen() };
  const knopf = document.querySelector(".wu-wechsel [data-wechsel]"); if (knopf) { knopf.click(); aus.gesehen = les(); document.querySelector(".wu-wechsel-zu [data-wechsel]").click(); aus.wieder = les(); }
  await saUntis.holen(); await new Promise(r => setTimeout(r, 400)); aus.abrufe2 = wochen();
  const gr = document.querySelector(".wu-gr:not([open]) summary"); if (gr) { gr.click(); await new Promise(r => setTimeout(r, 50)); saUntis.neuZeichnen(); aus.gemerkt = document.querySelectorAll(".wu-gr[open]").length; } return aus; });
// Der Vergleich allein: Wochen werden als Liste [Woche][Plätze] beschrieben, Platz = [Wochentag, von, bis, Fach, Klasse, Raum, unklar]
const vergleich = p => p.evaluate(() => {
  const plus = (iso, n) => { const d = new Date(iso + "T12:00"); d.setDate(d.getDate() + n); return isoTag(d); }, MO = "2026-11-02", w = saUntis._test.planWechsel;
  const liste = wochen => wochen.flatMap((l, i) => (l || []).map(([t, von, bis, fach, klasse, raum, unklar]) => ({ tag: plus(MO, i * 7 + t), von, bis, fach, klasse, raum, unklar: !!unklar })));
  const MA = [1, "09:50", "10:35", "MA", "10a", "A1"], NW = [0, "08:00", "08:45", "NW", "10d", "C1"], INF = [3, "08:00", "08:45", "INF", "10d", "P1"], CH = [4, "09:50", "10:35", "CH", "13", "C5"], basis = [NW, MA, INF], raumNeu = [NW, [1, "09:50", "10:35", "MA", "10a", "A9"], INF];
  return {
    gleich: w(liste(Array(10).fill(basis))), abWoche: w(liste([...Array(10)].map((_, i) => i % 2 ? basis : [...basis, CH]))),
    ferien: w(liste([basis, basis, basis, null, null, basis, basis, basis])), feiertag: w(liste([basis, basis, [NW, INF], basis, basis, basis])),
    vertretung: w(liste([basis, basis, basis, [NW, [1, "09:50", "10:35", "MA", "10a", "B7", true], INF], basis, basis])), einmal: w(liste([basis, basis, basis, raumNeu, basis, basis])),
    nachFerien: w(liste([basis, basis, basis, null, null, raumNeu, raumNeu, raumNeu])), kurzVorFerien: w(liste([basis, basis, basis, [raumNeu[1]], null, [[0, "08:00", "08:45", "NW", "10d", "C2"], raumNeu[1], [3, "08:00", "08:45", "INF", "10d", "P2"]], [[0, "08:00", "08:45", "NW", "10d", "C2"], raumNeu[1], [3, "08:00", "08:45", "INF", "10d", "P2"]]])),
    neuerTag: w(liste([basis, basis, basis, [...basis, CH], [...basis, CH], [...basis, CH]])), leer: w([]), eineWoche: w(liste([basis])) }; });
const [n, l, v] = await Promise.all([lauf("", lesen), lauf("leer", lesen), lauf("leer", async p => ({ v: await vergleich(p) }))]);
assert.deepEqual([n.err, l.err, v.err], [[], [], []]);
assert.deepEqual(n.vor.kopf, ["Neuer Stundenplan ab Mo 28.12."]); assert.deepEqual(n.vor.zeilen, ["Raum: Mo 08:00 NW · 10d: C107 statt C104", "Verlegt: MA · 10a–d: Mi 09:50 in A212 statt Di 09:50", "Neu: Do 12:25 Donaudampfschifffahrtsgesellschaftskunde · 10a/d in Schwimmhalle Nord", "Fällt weg: Fr 08:00 BI · 11a"]);
assert.equal(n.gesehen.kopf.length, 0); assert.match(n.gesehen.zu[0], /^Neuer Stundenplan ab Mo 28\.12\.: 4 Änderungen wieder zeigen$/); assert.equal(n.wieder.zeilen.length, 4);
assert.ok(n.abrufe >= 14); assert.ok(n.abrufe2 - n.abrufe <= 3, "beim nächsten Aufruf nicht gleich wieder 14 Wochen");
assert.deepEqual(n.gruppen, ["NW · 10d: 14 Stunden, älteste 14.09.", "MA · 10a, 10b, 10c, 10d: 9 Stunden, älteste 20.10.", "BI · 11a: 3 Stunden, älteste 02.12. (auf)", "Donaudampfschifffahrtsgesellschaftskunde · 10a, 10b, 10c, 10d, 9a, 9b: 1 Stunde"]);
assert.match(n.text, /Offene Klassenbuch-Stunden 27 seit 13\.08\.2026Lehrstoff fehlt 21-mal, Anwesenheit 10-mal\./); assert.match(JSON.stringify(n.offenAb), /2026-08-13/); assert.equal(n.gemerkt, 2);
assert.equal(l.vor.kopf.length, 0); assert.match(l.text, /Alles eingetragen\./);
for (const f of ["gleich", "abWoche", "ferien", "feiertag", "vertretung", "einmal", "leer", "eineWoche"]) assert.deepEqual(v.v[f], [], f);
assert.deepEqual(v.v.nachFerien, [{ ab: "2026-12-07", zeilen: [{ art: "Raum", text: "Di 09:50 MA · 10a: A9 statt A1" }] }]);
assert.equal(v.v.kurzVorFerien.length, 1, "ein Wechsel, nicht zwei"); assert.equal(v.v.kurzVorFerien[0].zeilen.length, 3);
assert.deepEqual(v.v.neuerTag, [{ ab: "2026-11-23", zeilen: [{ art: "Neu", text: "Fr 09:50 CH · 13 in C5" }] }]);
console.log("Alles bestanden."); await b.close(); srv.close();
