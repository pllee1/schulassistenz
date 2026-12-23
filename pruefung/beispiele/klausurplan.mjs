// Prüft den Ersatz für gesperrte WebUntis-Prüfungen (IServ-Klausurplan) und die Ersatzadressen des IServ-Kalenders (nur erfundene Daten).
// Aufruf: node pruefung/beispiele/klausurplan.mjs
import { createRequire } from "node:module"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import assert from "node:assert";
const { chromium } = createRequire(import.meta.url)("playwright");
const wurzel = path.resolve("plugin/skills/postfach-assistent/werkzeuge/iserv-helfer"), TYP = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const srv = http.createServer((q, a) => { const d = path.join(wurzel, decodeURIComponent(q.url.split("?")[0])); if (!d.startsWith(wurzel) || !fs.existsSync(d) || fs.statSync(d).isDirectory()) { a.writeHead(404); return a.end(); } a.writeHead(200, { "content-type": (TYP[path.extname(d)] || "application/octet-stream") + ";charset=utf-8" }); fs.createReadStream(d).pipe(a); });
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const b = await chromium.launch(), skript = fs.readFileSync("pruefung/beispiele/klausurplan.js", "utf8");
async function lauf(fall, danach, woche) {
  const p = await b.newPage(); const err = []; p.on("pageerror", e => err.push(String(e)));
  await p.addInitScript(() => { const mk = () => { const d = {}; return { get: async (k, cb) => { const r = {}; (k == null ? Object.keys(d) : [].concat(typeof k === "object" && !Array.isArray(k) ? Object.keys(k) : k)).forEach(x => { if (x in d) r[x] = d[x]; }); cb && cb(r); return r; }, set: async (o, cb) => { Object.assign(d, o); cb && cb(); }, remove: async (k, cb) => { cb && cb(); } }; };
    window.chrome = { storage: { local: mk(), session: mk(), onChanged: { addListener() {} } }, runtime: { id: "test", getURL: x => x, getManifest: () => ({ version: "0.64.0" }), sendMessage: async () => ({}), onMessage: { addListener() {} } } }; });
  await p.goto(`http://127.0.0.1:${srv.address().port}/startseite/start.html`); await p.waitForTimeout(1200);
  await p.evaluate(f => { window.KP_FALL = f[0]; window.KP_WOCHE = f[1]; }, [fall, !!woche]); await p.evaluate(skript);
  const e = danach ? await danach(p) : await p.evaluate(() => ({ text: document.querySelector("#untis").textContent, zeilen: [...document.querySelectorAll("#untis .wu-z")].map(x => x.textContent), log: KP_LOG, tage: [...new Set(KP_PLAN.map(x => x.start.slice(0, 10)))].map(t => saUntis.pruefungen(t)) }));
  await p.close(); return { ...e, err };
}
const kalender = p => p.evaluate(async () => {   // gemerkte alte Adresse antwortet mit 404, die Liste der Kalender ist da
  const IS = "https://schule.example", log = []; document.documentElement.setAttribute("data-sa-helfer", "0.64.0");
  window.helferAdressen = async () => ({ host: IS, feeds: [IS + "/iserv/calendar/feed/calendar-multi?start=2026-01-01&end=2026-02-01"], quellen: [] });
  window.ueberHelfer = async u => { log.push(u.replace(IS, "").replace(/\d{4}-\d\d-\d\d/g, "D")); if (/\/feed\//.test(u)) throw new Error("Abruf fehlgeschlagen (404)");
    if (/eventsources/.test(u)) return JSON.stringify([{ id: "/kal/1", label: "Schulkalender", type: "cal" }, { id: "exam-plan", label: "Klausurplan", type: "plugin" }]);
    if (/multi-appointments/.test(u)) return JSON.stringify({ "/kal/1": [{ id: 1, title: "Konferenz", start: "2026-12-01T14:00:00+01:00", end: "2026-12-01T16:00:00+01:00", calendarId: "/kal/1", allDay: false }] });
    return JSON.stringify([{ id: 2, title: "Mathearbeit (Klausur) - Klasse 10d", start: "2026-12-02T08:00:00+01:00", end: "2026-12-02T09:30:00+01:00", allDay: false, plugin: "exam-plan" }]); };
  const ev = await iservWebHolen({ url: IS }); return { log, ev: ev.map(x => [x.kal, x.titel]) }; });
// Wochenansicht (ab 0.65): Klassenarbeiten bei den Stunden, Warnung bei Häufungen, ausblendbar; auch ohne WebUntis-Anmeldung
const woche = p => p.evaluate(async () => { const les = () => ({ kl: [...document.querySelectorAll("#woche .std.kl")].map(x => x.textContent), band: [...document.querySelectorAll("#woche-kl:not([hidden]) p")].map(x => x.textContent), knopf: (document.querySelector("#w-kl") || {}).textContent, kasten: (document.querySelector("#untis") || {}).textContent });
  const an = les(); document.querySelector("#w-kl").click(); const aus = les(); document.querySelector("#w-kl").click(); return { an, aus, wieder: les().kl.length }; });
const [n, a, l, k, w, wa] = await Promise.all([lauf(""), lauf("aus"), lauf("leer"), lauf("", kalender), lauf("", woche, true), lauf("abgemeldet", woche, true)]);
assert.deepEqual(n.err, []); assert.match(n.text, /Prüfungen \(IServ-Klausurplan\)/); assert.equal(n.zeilen.length, 7, "nur die eigenen Klassen (7a/7b fehlen)"); assert.ok(n.zeilen.some(x => /Englischarbeit 3 10a–d/.test(x)));
assert.ok(!/geheim/.test(n.text), "Beschreibung wird nicht übernommen"); assert.ok(n.zeilen.filter(x => /Überschneidung/.test(x)).length >= 2);
assert.match(n.zeilen.find(x => /^[^A]*Deutscharbeit/.test(x)), /10d schreibt am selben Tag auch Mathearbeit Nr\. 3 E-Kurse; .*5 Prüfungen in dieser Woche für 10d/);
assert.ok(!/zeitgleich/.test(n.text), "E- und G-Kurs zur gleichen Zeit sind keine Überschneidung");
assert.match(n.tage[0][0].text, /^08:00–09:30 Englischarbeit 3 10a–d$/); assert.ok(n.log.filter(x => /iserv/.test(x)).every(x => /\/iserv\/calendar\/api\/plugin\?plugin=exam-plan&start=[\d-]+&end=[\d-]+$/.test(x)));
assert.match(a.text, /WebUntis gibt die Prüfungen für dein Konto nicht frei, und der Klausurplan in IServ ließ sich nicht lesen\. IServ ist gerade nicht erreichbar/);
assert.match(l.text, /Keine Prüfungen in den nächsten sechs Wochen/);
assert.deepEqual(k.ev, [["Schulkalender", "Konferenz"], ["Klausurplan", "Mathearbeit (Klausur) - Klasse 10d"]]); assert.ok(k.log.includes("/iserv/calendar/api/calendar-multi-appointments?start=D&end=D"));
assert.deepEqual(w.err, []); assert.equal(w.an.kl.length, 6); assert.match(w.an.kl[0], /^08:00 10a–dEnglischarbeit 3⚠ Häufung$/);
assert.match(w.an.band[0], /^⚠ 10d: 5 Klassenarbeiten in dieser Woche \(mehr als drei\), am Di mehr als eine Mo Englischarbeit 3 · Di Mathearbeit/); assert.match(w.an.band[1], /^⚠ 10a–c: 4 Klassenarbeiten/); assert.equal(w.an.band.length, 2);
assert.deepEqual([w.aus.kl.length, w.aus.band.length, w.aus.knopf, w.wieder], [0, 0, "6 Klassenarbeiten zeigen", 6]);
assert.equal(wa.an.kl.length, 6, "auch ohne WebUntis-Anmeldung"); assert.match(wa.an.kasten, /nicht bei WebUntis angemeldet/);
console.log("Alles bestanden."); await b.close(); srv.close();
