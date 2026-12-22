// Prüft die Zuordnung Name → Kürzel (pseudo.js, iserv-bg.js) mit erfundenen Namen, ohne Browser und ohne Netz.
// Aufruf: node pruefung/beispiele/namen-zuordnen.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const H = new URL("../../plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/", import.meta.url);

function helfer(speicher, fetch) {
  const local = {
    get: async d => Object.fromEntries(Object.keys(d).map(k => [k, structuredClone(k in speicher ? speicher[k] : d[k])])),
    set: async o => { Object.assign(speicher, structuredClone(o)); }
  };
  const c = { console, URL, atob, btoa, fetch, chrome: { storage: { local }, runtime: { getURL: () => "chrome-extension://test/", onMessage: { addListener() {} } } } };
  c.self = c; vm.createContext(c);
  for (const f of ["pseudo.js", "iserv-bg.js"]) vm.runInContext(fs.readFileSync(new URL(f, H), "utf8"), c);
  return c;
}
const P = helfer({}).SAPseudo;
const kind = (vor, nach, k) => { const o = []; P.addPerson(vor, nach, k, o); return o; };
const text = (t, l) => P.pseudonymisieren(t, l).text;

// Gleiche Namen: nicht raten
const l = [...kind("Leon", "Alpha", "K01"), ...kind("Leon", "Beta", "K02"), ...kind("Mia", "Alpha", "K03")];
assert.equal(text("Leon war krank, Leon Beta fehlte, Mia auch.", l), "[K01 oder K02] war krank, K02 fehlte, K03 auch.");
assert.equal(text("Familie Alpha", l), "Familie [K01 oder K03]");
assert.equal(text("leon.beta@example.org und alpha@example.org", l), "[Mail K02] und [E-Mail]");
assert.equal(P.zurueck("[K01 oder K02] war krank", l).text, "[Leon Alpha oder Leon Beta] war krank");

// Dasselbe Kind in zwei Lerngruppen ist eine Person
const zwei = [...kind("Ida", "Doppelt", "I12"), ...kind("Ida", "Doppelt", "M07")];
assert.equal(text("Ida fehlt", zwei), "I12 fehlt");
assert.deepEqual([...P.kuerzelVon("Ida Maria", "Doppelt", zwei)], ["I12", "M07"]);
assert.deepEqual([...P.kuerzelVon("Leon", "Gamma", l)], []);
assert.deepEqual([...P.kuerzelVon("Ida", "Doppelt", [...kind("Ida Maria", "Doppelt", "A1"), ...kind("Ida Sofie", "Doppelt", "A2")])], []);

// IServ-Kasten: Kürzel, die ein Tab währenddessen vergibt, bleiben erhalten; Krankmeldung nennt alle Lerngruppen
const speicher = { liste: [...l, ...zwei], personenAuto: {} };
const json = o => ({ ok: true, status: 200, headers: { get: () => "application/json" }, json: async () => o });
const c = helfer(speicher, async u => {
  if (/\/iserv\/mail$/.test(u)) return { ok: true, status: 200, headers: { get: () => "text/html" }, text: async () => '<script id="php-data" type="application/json">{"accounts":{"valid":{"a":{}}}}</script>' };
  if (/\/mailbox$/.test(u)) { speicher.personenAuto = { "Anton Muster": "P1" }; return json({ mailboxes: { inbox: { mailboxId: "X", unreadCount: 1 } } }); }
  if (/badges/.test(u)) return json({ parentletter: 0 });
  if (/sickNotes/.test(u)) return json([{ sickUser: { forename: "Ida Maria", surname: "Doppelt" } }, { sickUser: { forename: "Leon", surname: "Gamma" } }]);
  return json({ items: [{ read: false, id: { uid: 1, mailboxId: "X" }, date: "2026-12-22T08:00:00", subject: "Hallo", from: [{ personal: "Berta Beispiel" }] }] });
});
const r = await vm.runInContext('isdLesen("https://schule.example", ["mail", "krank"], false)', c);
assert.equal(r.daten.mail.liste[0].von, "P2");
assert.deepEqual(speicher.personenAuto, { "Anton Muster": "P1", "Berta Beispiel": "P2" });
assert.deepEqual([...r.daten.krank.meine].map(x => x.kuerzel), ["I12 · M07"]);
console.log("Alles bestanden.");
