// Holt die Fehlzeiten aus einem nachgebauten WebUntis (Klasse und Kurse) und prüft Zahlen, Rechenweg, Quellenwahl und Fehlerfälle (nur Kunstnamen).
// Aufruf: node pruefung/beispiele/fehlzeiten-holen.mjs
import { createRequire } from "node:module"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import assert from "node:assert";
const { chromium } = createRequire(import.meta.url)("playwright");
const wurzel = path.resolve("plugin/skills/postfach-assistent/werkzeuge/iserv-helfer"), TYP = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const srv = http.createServer((q, a) => { const d = path.join(wurzel, decodeURIComponent(q.url.split("?")[0])); if (!d.startsWith(wurzel) || !fs.existsSync(d) || fs.statSync(d).isDirectory()) { a.writeHead(404); return a.end(); } a.writeHead(200, { "content-type": (TYP[path.extname(d)] || "application/octet-stream") + ";charset=utf-8" }); fs.createReadStream(d).pipe(a); });
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const b = await chromium.launch(), skript = fs.readFileSync("pruefung/beispiele/fehlzeiten-holen.js", "utf8");
async function lauf(fall, danach) {
  const p = await b.newPage(); const err = []; p.on("pageerror", e => err.push(String(e)));
  await p.clock.setFixedTime(new Date("2026-12-23T10:00:00+01:00"));   // fester Tag, damit die Beispieldaten immer gleich sind
  await p.addInitScript(() => { const mk = () => { const d = {}; return { _d: d, get: async (k, cb) => { const r = {}; (k == null ? Object.keys(d) : [].concat(typeof k === "object" && !Array.isArray(k) ? Object.keys(k) : k)).forEach(x => { if (x in d) r[x] = JSON.parse(JSON.stringify(d[x])); }); cb && cb(r); return r; }, set: async (o, cb) => { Object.assign(d, JSON.parse(JSON.stringify(o))); cb && cb(); }, remove: async (k, cb) => { cb && cb(); } }; };
    window.chrome = { storage: { local: mk(), session: mk(), onChanged: { addListener() {} } }, runtime: { id: "test", getURL: x => x, getManifest: () => ({ version: "0.64.0" }), sendMessage: async () => ({}), onMessage: { addListener() {} } } }; });
  await p.goto(`http://127.0.0.1:${srv.address().port}/startseite/start.html`); await p.waitForTimeout(1500);
  await p.evaluate(f => { window.FZ_FALL = f; }, fall); await p.evaluate(skript);
  if (danach) await danach(p);
  const e = await p.evaluate(() => { const F = saFehlzeiten._test.getF(), q = s => document.querySelector(s); return { gid: F.gid, z: F.zeilen || [], neu: !!F.neu, quelle: F.quelle, zeitraum: F.zeitraum, hinweise: F.hinweise || [], fehlend: F.fehlend ? F.fehlend.size : 0, gp: F.gegenprobe, ampel: F.ampel || [],
    adr: FZ_LOG.adressen, methoden: [...FZ_LOG.methoden], vertretung: !!FZ_LOG.vertretung, box: (q("#fz-lernen") || {}).textContent || "", kopf: [...document.querySelectorAll(".fz-tab")].filter(t => !t.closest("details")).slice(0, 1).flatMap(t => [...t.querySelectorAll("th")].map(x => x.textContent)), rechenweg: (q(".fz-rw") || {}).textContent || "",
    knoepfe: [...document.querySelectorAll("#fz-lernen button,#fz-lernen a")].map(x => x.textContent), akten: !!q("#fz-akten"), tageKnopf: !!q('[data-anz="tage"]'), quellzeile: (q(".fz-quelle") || {}).textContent || "", zeugnis: { kopf: (q('[data-klapp-fz="fz-zeugnis-offen"] summary') || {}).textContent || "", zeilen: [...document.querySelectorAll('[data-klapp-fz="fz-zeugnis-offen"] tbody tr')].map(z => [...z.children].map(c => c.textContent)) }, bloecke: [...document.querySelectorAll('[data-klapp-fz]:not([data-klapp-fz="fz-zeugnis-offen"])')].map(x => ({ kopf: x.querySelector("summary").textContent, zeilen: [...x.querySelectorAll(":scope > .fz-tab-wrap tbody tr")].map(z => [...z.children].map(c => c.textContent)), text: x.textContent })), misch: (q('[data-klapp-fz="fz-zeugnis-offen"] > .note') || {}).textContent || "", bereit: chrome.storage.local._d.saKonfFehltage || null, bereitText: (q("#fz-zg-stat") || {}).textContent || "", iserv: FZ_LOG.iserv || [], gruende: [...document.querySelectorAll("[data-fzr-grund]")].map(x => [x.dataset.fzrGrund, x.checked]), toast: (q("#fz-toast") || {}).textContent || "", kurse: chrome.storage.local._d.saWuKurse, gemerkt: store.get("fz-quelle", {}),
    karte: window.KARTE || "", roh: JSON.stringify(FZ_LOG.klasse.reduce((m, x) => { m[x.kind] = (m[x.kind] || 0) + x.std; return m; }, {})) }; });
  await p.close(); return { ...e, err };
}
const von = (e, k) => e.z.filter(x => x.k === k), std = (e, k, s) => von(e, k).filter(x => !x.verspaetung && (!s || x.status === s)).reduce((a, x) => a + x.std, 0), amp = (e, k) => e.ampel.find(x => x.k === k);

const [n, k, w, f, wk, a, r, g, ab, kr, kweg, kk, kaus, ks] = await Promise.all([lauf(""), lauf("kurs"), lauf("wahl"), lauf("falsch"),
  lauf("wahl", async p => { await p.click('[data-q]:has-text("WPK NaWi")'); await p.waitForTimeout(1500); }), lauf("abgemeldet"), lauf("recht"), lauf("abweichung"),
  lauf("laeuft", async p => { await p.click("#fz-dab"); await p.waitForTimeout(200); }), lauf("krank"), lauf("krankweg"), lauf("krankkurs"),
  lauf("krank", async p => { await p.evaluate(() => { document.querySelector(".fz-regeln").open = true; }); await p.uncheck("#fzr-iserv"); await p.uncheck('[data-fzr-grund="Krankheit"]'); await p.fill("#fzr-grund", "Vergessen"); await p.click("#fzr-ok"); await p.waitForTimeout(300); }),
  lauf("krank", async p => { await p.click("#fz-speichern"); await p.waitForTimeout(400); await p.evaluate(async () => { const T = saFehlzeiten._test, s = await T.standLesen("10d-inf"); T.setF({ gid: "10d-inf", zeilen: s.zeilen, stand: s.stand, zeitraum: s.zeitraum, herkunft: s.quelle, quelle: "gespeicherter Stand", neu: false }); location.hash = ""; await new Promise(r => setTimeout(r, 300)); saErkennung.naechstes(); await new Promise(r => setTimeout(r, 900)); window.KARTE = [...document.querySelectorAll(".nx-karte")].map(x => x.textContent).find(t => /nachtragen/.test(t)); location.hash = "#gruppe/10d-inf/fehlzeiten"; await new Promise(r => setTimeout(r, 400)); saFehlzeiten.zeigen("10d-inf"); await new Promise(r => setTimeout(r, 400)); document.querySelector('[data-klapp-fz="fz-zeugnis-offen"]').open = true; document.querySelector("#fz-zg-ok").click(); await new Promise(r => setTimeout(r, 300)); }); })]);

/* Klasse 10d */
assert.deepEqual(n.err, []); assert.equal(n.fehlend, 0, "alle Namen zugeordnet"); assert.equal(n.quelle, "WebUntis (Klasse 10d)"); assert.match(n.zeitraum, /^Schuljahr ab 13\.08\.2026$/);
assert.equal(std(n, "I01", "entschuldigt"), 6); assert.deepEqual(von(n, "I01").filter(x => x.verspaetung).map(x => x.min), [12], "0 Fehlstunden = Verspätung");
assert.equal(std(n, "I02", "offen"), 8); assert.equal(std(n, "I03", "entschuldigt"), 8, "Attest = entschuldigt, auch mit Grund Verspätung");
assert.equal(std(n, "I04", "unentschuldigt"), 2, "17-Minuten-Stunden sind Fehlstunden, auch mit Grund Verspätung"); assert.equal(von(n, "I04").filter(x => x.verspaetung).length, 0);
const a5 = amp(n, "I05"); assert.deepEqual([a5.wuUnent, a5.nachRegel, a5.unent, a5.offenRegel, a5.ent, a5.offenStd], [9, 6, 3, 2, 8, 0], "Rechenweg I05: 9 − 6 = 3, dazu 2 offene nach Regel entschuldigt");
for (const x of n.ampel) assert.equal(x.wuUnent - x.nachRegel - x.davor, x.unent, "Rechenweg geht auf: " + x.k);
assert.ok(amp(n, "I08").seit && amp(n, "I08").davor > 0, "Stunden vor der Benachrichtigung stehen getrennt");
const summe = Object.values(JSON.parse(n.roh)).reduce((x, y) => x + y, 0); assert.equal(n.z.reduce((x, y) => x + y.std, 0), summe, "Summe wie im Bericht");
assert.match(n.rechenweg, /Rechenweg: In WebUntis stehen \d+ nicht entschuldigte Stunden\. Davon gelten \d+ nach deiner Regel \(„Eltern telefonisch“\) als entschuldigt/);
assert.ok(n.kopf.some(x => /in WebUntis/.test(x)) && n.kopf.some(x => /nach Regel/.test(x)));
assert.equal(n.gp.ok, true, n.gp.text); assert.match(n.gp.text, /bei jedem Kind gleich viele/); assert.ok(n.akten && n.tageKnopf);
assert.ok(!JSON.stringify(n.z).match(/Test|geheim|4711/), "keine Namen, keine Texte, keine Externe Id");
assert.deepEqual(n.methoden, ["GET"], "nur lesende Abfragen"); assert.equal(n.kurse, undefined, "für die Klasse kein Suchen nach Kursen"); assert.deepEqual(n.gemerkt, { "10d-inf": { art: "klasse", name: "10d" } });
assert.ok(n.adr.every(a => /^\/WebUntis\/(api\/token\/new|api\/rest\/view\/v2\/classreg-overview\/meta|api\/rest\/view\/v1\/classreg\/open-periods\/meta|reports\.do\?(name=(AbsencePerStudent|AbsentDays)&|msgId=\d+&))/.test(a)), "nur bekannte Adressen");

/* Kurs mit zwei Unterrichtsnummern */
assert.deepEqual(k.err, []); assert.equal(k.quelle, "WebUntis (Kurs NaWi G 10a–d)"); assert.equal(k.gemerkt["10-nawi-e"].name, "NaG_10", "NaWi G statt WPK NaWi");
assert.deepEqual(k.kurse.kurse.NaG_10.nummern, { 501: 1, 502: 1 }, "alte und neue Unterrichtsnummer"); assert.equal(k.vertretung, false, "Vertretungen bleiben außen vor");
assert.equal(Object.keys(k.kurse.kurse).length, 4); assert.ok(!JSON.stringify(k.kurse).includes("Test"), "keine Namen gemerkt");
assert.deepEqual(["entschuldigt", "unentschuldigt", "offen"].map(s => std(k, "N01", s)), [2, 1, 1], "entschuldigt 1 + 1 nach Regel, nicht entschuldigt 1, noch nicht erledigt = offen");
assert.equal(std(k, "N02"), 0, "was laut WebUntis nicht zählt, bleibt weg"); assert.deepEqual(von(k, "N02").map(x => [x.verspaetung, x.min]), [[true, 12]]); assert.equal(std(k, "N03", "unentschuldigt"), 1, "17 Minuten = 1 Fehlstunde");
assert.ok(k.hinweise.some(h => /1 Eintrag zählt laut WebUntis nicht/.test(h))); assert.equal(k.akten, false, "ganze Fehltage gibt es für Kurse nicht"); assert.equal(k.tageKnopf, false); assert.match(k.quellzeile, /Kurs NaWi G 10a–d/);

/* Kein passender Kurs, falscher Kurs, Wahl per Klick */
assert.equal(w.neu, false); assert.match(w.box, /Welche Fehlzeiten gehören zu 10-theater/); assert.equal(w.knoepfe.filter(x => /^Klasse|Kurs, in/.test(x)).length, 5);
assert.ok(w.knoepfe.some(x => /MaE_10_Soc/.test(x)) && w.knoepfe.some(x => /MaE_10_Tst/.test(x)), "gleichnamige Kurse sind unterscheidbar"); assert.deepEqual(w.gemerkt, {});
assert.equal(f.neu, false); assert.match(f.box, /Kein Kind aus „Kurs NaWi G 10a–d“ steht in der Kürzelliste von 10-nawi-e/); assert.deepEqual(f.gemerkt, {}, "falsche Quelle wird nicht gemerkt");
assert.match(wk.box, /WPK NaWi 10a–d in diesem Schuljahr keine Fehlzeiten.*bleibt, wie er war/s);
/* Fehlerfälle: Der alte Stand bleibt, es gibt einen Weg weiter */
assert.match(a.box, /anmelden.*bleibt, wie er war/s); assert.deepEqual(a.knoepfe, ["Erneut versuchen", "WebUntis öffnen und anmelden"]); assert.equal(a.z.length, 0);
assert.match(r.box, /nicht frei/); assert.deepEqual(r.knoepfe, ["Erneut versuchen", "Andere Klasse oder anderen Kurs wählen", "Bericht im WebUntis-Tab holen"]);
assert.equal(g.gp.ok, false); assert.match(g.gp.text, /Bei 2 Kindern weichen/); assert.ok(g.z.length > 0);
assert.match(ab.box, /abgebrochen/i); assert.equal(ab.z.length, 0);
/* Fehltage fürs Zeugnis */
assert.match(n.zeugnis.kopf, /^Fehltage fürs Zeugnis: 100 ganze Tage, davon 64 unentschuldigt$/); assert.equal(k.zeugnis.kopf, "", "nur für die Klasse, nicht im Kurs");
assert.deepEqual(kr.zeugnis.zeilen.filter(z => ["I02", "I04", "I05", "I07", "I21"].includes(z[0])), [["I02", "1", "0", "0", "1"], ["I04", "0", "0", "0", ""], ["I05", "1", "0", "1", ""], ["I07", "2", "0", "2", ""], ["I21", "10", "7", "7", ""]], "Zahl der Tage wie in WebUntis, unentschuldigt nach den Regeln");
assert.equal(kr.zeugnis.zeilen.length, 21); assert.deepEqual([ks.bereit.gid, ks.bereit.stand, ks.bereit.kinder.length], ["10d-inf", "2026-12-23", 21]); assert.deepEqual(ks.bereit.kinder.map(x => [x.k, x.tage, x.unent]), kr.zeugnis.zeilen.map(z => [z[0], +z[1], +z[2]])); assert.match(ks.bereitText, /Liegt für 21 Kinder bereit.*Speichern musst du dort selbst/);
assert.equal(n.bereit, null, "ohne Klick liegt nichts bereit"); assert.match(kr.misch, /Nur zum Teil entschuldigt, bitte ansehen: I08 am/, "Krankmeldung nur bis zur 4. Stunde"); assert.doesNotMatch(n.misch, /zum Teil/);
/* Gründe und Krankmeldungen aus IServ */
assert.deepEqual(kr.err, []); assert.equal(kr.iserv.length, 1); assert.match(kr.iserv[0], /sickNotes\/\?filterBy=sickFromDateAsString:greaterOrEqualThan\(\d{4}-\d\d-\d\d\)$/);
const a6 = amp(kr, "I06"); assert.deepEqual([a6.wuUnent, a6.nachRegel, a6.nurIserv, a6.offenRegel, a6.unent], [8, 6, 0, 3, 2], "Krankheit und Krank entlassen zählen als entschuldigt, „Vergessen“ nicht");
const a7 = amp(kr, "I07"); assert.deepEqual([a7.wuUnent, a7.nachRegel, a7.nurIserv, a7.unent], [12, 12, 12, 0], "Krankmeldung über zwei Tage");
const a8 = amp(kr, "I08"); assert.deepEqual([a8.wuUnent, a8.nachRegel, a8.unent + a8.davor], [8, 4, 4], "nur 1. bis 4. Stunde gemeldet; Beurlaubung zählt nicht");
assert.equal(amp(kr, "I09").offenStd, 2); for (const x of kr.ampel) assert.equal(x.wuUnent - x.nachRegel - x.davor, x.unent, "Rechenweg geht auf: " + x.k);
assert.match(kr.rechenweg, /Davon gelten \d+ als entschuldigt: \d+ wegen des Grunds \(„Eltern telefonisch“, „Krankheit“, „Krank entlassen“\) und 16, weil die Eltern in IServ krankgemeldet haben\./);
const [kb, fb] = kr.bloecke; assert.match(kb.kopf, /4 in WebUntis noch nicht entschuldigt/); assert.deepEqual(kb.zeilen.map(z => [z[0], z[2], z[3]]), [["I07", "12", "nicht entschuldigt"], ["I08", "4", "nicht entschuldigt"], ["I08", "2", "nicht entschuldigt"], ["I09", "6", "offen"]]);
assert.match(kb.zeilen[2][1], /nur für einen Teil des Tages/); assert.match(kb.text, /ohne Fehlzeit: I09 \d\d\.\d\d\.\d{4}\./);
assert.match(fb.kopf, /1 offene Fehlzeit läuft in den nächsten 7 Tagen ab/); assert.deepEqual([fb.zeilen[0][0], fb.zeilen[0][4]], ["I09", "Krankmeldung liegt in IServ"]); assert.match(fb.text, /offenbar 15 Tage nach dem Fehltag selbst auf „nicht entschuldigt“ \(abgelesen an \d+ % der Einträge\).*1 weitere später/s);
assert.ok(!JSON.stringify([kr.z, kr.bloecke]).match(/Test|Fremd|geheim/), "keine Namen, keine Notiz"); assert.ok(kr.gruende.some(x => x[0] === "Vergessen" && !x[1]) && kr.gruende.some(x => x[0] === "Krankheit" && x[1]));
assert.equal(n.bloecke.length, 0, "ohne Regel kein Abgleich"); assert.equal(n.iserv.length, 0, "ohne Regel wird IServ nicht gefragt");
assert.equal(amp(kweg, "I07").unent, 12, "IServ weg: Ampel rechnet ohne Krankmeldungen"); assert.match(kweg.bloecke[0].text, /Krankmeldungen aus IServ fehlen.*anmelden.*Erneut versuchen/s); assert.equal(kweg.neu, true);
assert.equal(kaus.bloecke.length, 1); assert.deepEqual([amp(kaus, "I07").unent, amp(kaus, "I06").nachRegel, amp(kaus, "I06").unent], [12, 2, 6], "Regeln in der Ampel geändert: neu gerechnet"); assert.match(kaus.toast, /Regeln übernommen/);
assert.deepEqual(ks.err, []); assert.equal(ks.neu, false); assert.deepEqual(ks.z.map(x => [x.k, x.iso, x.status, x.wu, x.regel, x.km]), kr.z.map(x => [x.k, x.iso, x.status, x.wu, x.regel, x.km]), "gespeicherter Stand trägt Regel und Krankmeldung");
assert.deepEqual(ks.bloecke.map(x => [x.kopf, x.zeilen]), kr.bloecke.map(x => [x.kopf, x.zeilen]), "Abgleich und Fristwächter gehen auch aus dem gespeicherten Stand"); assert.match(ks.karte, /Fehlzeiten 10d-inf in WebUntis nachtragen1 offene Fehlzeit läuft bald ab \(1 Kind\), die erste in 3 Tagen\. 3 Krankmeldungen aus IServ sind in WebUntis noch nicht entschuldigt \(3 Kinder\)/);
assert.equal(von(kk, "N01").filter(x => x.km === "ja" && x.status === "entschuldigt").length, 1); assert.equal(von(kk, "N01").filter(x => x.km === "teil").length, 1, "im Kurs ist die Stunde unbekannt: Teil des Tages zählt nicht");
assert.match(kk.quellzeile, /In WebUntis steht der Kurs als G-Kurs, hier gilt deine Lerngruppe \(E-Kurs\)/);
console.log("Alles bestanden."); await b.close(); srv.close();
