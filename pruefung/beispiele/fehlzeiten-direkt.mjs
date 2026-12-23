// Liest die Fehlzeiten direkt aus einem nachgebauten WebUntis und prüft die Summen (nur Kunstnamen).
// Aufruf: node pruefung/beispiele/fehlzeiten-direkt.mjs
import { createRequire } from "node:module"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import assert from "node:assert";
const { chromium } = createRequire(import.meta.url)("playwright");
const wurzel = path.resolve("plugin/skills/postfach-assistent/werkzeuge/iserv-helfer"), TYP = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const srv = http.createServer((q, a) => { const d = path.join(wurzel, decodeURIComponent(q.url.split("?")[0])); if (!d.startsWith(wurzel) || !fs.existsSync(d) || fs.statSync(d).isDirectory()) { a.writeHead(404); return a.end(); } a.writeHead(200, { "content-type": (TYP[path.extname(d)] || "application/octet-stream") + ";charset=utf-8" }); fs.createReadStream(d).pipe(a); });
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const b = await chromium.launch(), skript = fs.readFileSync("pruefung/beispiele/fehlzeiten-direkt.js", "utf8");
async function lauf(fall) {
  const p = await b.newPage(); const err = []; p.on("pageerror", e => err.push(String(e)));
  await p.addInitScript(() => { const mk = () => { const d = {}; return { get: async (k, cb) => { const r = {}; (k == null ? Object.keys(d) : [].concat(typeof k === "object" && !Array.isArray(k) ? Object.keys(k) : k)).forEach(x => { if (x in d) r[x] = d[x]; }); cb && cb(r); return r; }, set: async (o, cb) => { Object.assign(d, o); cb && cb(); }, remove: async (k, cb) => { cb && cb(); } }; };
    window.chrome = { storage: { local: mk(), session: mk(), onChanged: { addListener() {} } }, runtime: { id: "test", getURL: x => x, getManifest: () => ({ version: "0.62.0" }), sendMessage: async () => ({}), onMessage: { addListener() {} } } }; });
  await p.goto(`http://127.0.0.1:${srv.address().port}/startseite/start.html`); await p.waitForTimeout(1500);
  await p.evaluate(f => { window.FZD_FALL = f; }, fall); await p.evaluate(skript);
  await p.waitForFunction(() => window.saFehlzeiten && (window.FZD_FALL === "aus" || saFehlzeiten._test.getF().neu || document.querySelector("#fz-nochmal") || /CSV-Bericht/.test((document.querySelector("#fz-guard") || {}).textContent || "")), null, { timeout: 30000 });
  await p.waitForTimeout(fall === "aus" ? 1500 : 500);
  const e = await p.evaluate(() => { const F = saFehlzeiten._test.getF(); return { csvKnopf: !!document.querySelector("#fz-csv"), z: F.zeilen || [], summe: FZD_LOG.zeilen.filter(x => x.zaehlt).reduce((a, x) => a + x.std, 0), hinweise: F.hinweise || [], fehlend: F.fehlend ? F.fehlend.size : 0, filter: JSON.stringify(FZD_LOG.filter()), start: FZD_LOG.start, adr: [...new Set(FZD_LOG.adressen)], text: document.querySelector("#fz-lernen").textContent + document.querySelector("#fz-guard").textContent,
    v: saFehlzeiten._test.fzdVergleich({ stand: "2999-01-01", quelle: "WebUntis über den Helfer", zeilen: F.zeilen || [] }, F.zeilen || []), gid: ["10d-inf", "10-ma-e", "11a-bio", "13-ch"].map(saFehlzeiten._test.klasseAus) }; });
  await p.close(); return { ...e, err };
}
const n = await lauf(""), von = k => n.z.filter(x => x.k === k), std = (k, s) => von(k).filter(x => !x.verspaetung && (!s || x.status === s)).reduce((a, x) => a + x.std, 0);
assert.deepEqual(n.err, []); assert.equal(n.fehlend, 0, "alle Namen zugeordnet");
assert.equal(std("I01", "entschuldigt"), 6); assert.deepEqual(von("I01").filter(x => x.verspaetung).map(x => x.min), [12]);
assert.equal(von("I02").length, 11, "je Schulstunde eine Zeile"); assert.equal(std("I02", "offen"), 11);
assert.equal(std("I03", "entschuldigt"), 14, "Attest zählt als entschuldigt, ganze Stunden mit Grund Verspätung auch"); assert.deepEqual(von("I03").filter(x => x.verspaetung).map(x => x.min), [4]); assert.deepEqual(von("I04").filter(x => x.verspaetung).map(x => x.min), [17]); assert.equal(std("I04", "unentschuldigt"), 1, "was laut WebUntis nicht zählt, fehlt");
assert.equal(std("I04", "entschuldigt"), 8, "ganzer Tag ohne Unterricht"); assert.ok(n.hinweise.some(h => /1 Eintrag zählt laut WebUntis nicht/.test(h)));
assert.equal(n.summe, n.z.reduce((a, x) => a + x.std, 0), "Summe wie in WebUntis");
assert.equal(von("I05").length, 60, "mehr als 50 Einträge vollständig");
assert.equal(n.filter, n.start, "Filter in WebUntis zurückgestellt"); assert.ok(!JSON.stringify(n.z).match(/Test|geheim/), "keine Namen, keine Texte");
assert.ok(n.adr.every(a => /^(GET|POST) \/WebUntis\/(api\/token\/new|api\/rest\/view\/v2\/classreg-overview\/meta|absencetimes\.do)$/.test(a)), "nur lesende Adressen");
assert.match(n.v, /bei allen 21 Kindern gleich viele/); assert.deepEqual(n.gid, ["10d", "", "11a", ""]);
const a = await lauf("abgemeldet"); assert.match(a.text, /anmelden.*nicht betroffen.*WebUntis öffnen.*Erneut versuchen/s); assert.equal(a.z.length, 0);
const k = await lauf("kurs"); assert.match(k.text, /10d nicht direkt.*CSV-Bericht/s); assert.equal(k.filter, k.start);
const s = await lauf("aus"); assert.deepEqual(s.adr, [], "Schalter aus: kein direktes Lesen"); assert.equal(s.csvKnopf, false); assert.equal(s.z.length, 0);
console.log("Alles bestanden."); await b.close(); srv.close();
