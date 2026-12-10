// Erzeugt den chrome.storage.local-Inhalt für pruefung/beispiele/ile-offen.js (Daten relativ zu heute, nur Kunstkürzel).
// Nötig für die Karten unter „Als Nächstes“, weil die Prüfseite chrome.storage.onChanged nicht auslöst.
// Aufruf: node pruefung/beispiele/ile-offen-speicher.mjs /tmp/ile-offen.json
//         node pruefung/oberflaeche.mjs …/start.html --speicher /tmp/ile-offen.json --vorher <Kopie von ile-offen.js mit SCHRITT "heute">
import { writeFileSync } from "node:fs";
const heute = new Date(), iso = n => { const d = new Date(heute); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const de = n => iso(n).split("-").reverse().join(".");
const lang = "Versuchsprotokollüberarbeitungsbereitschaftsbekundung";
const e = []; let n = 0;
const dazu = (k, gid, form, tage, status, x = {}) => e.push({ id: "t" + (n++), k, gid, fach: gid === "10d" ? "Informatik" : "Mathematik", form, datum: iso(tage), angelegt: Date.now() + tage * 864e5, was: "Eintrag", text: `Testtext ${lang} ${n}`, status, ...x });
["I04", "I04", "I04", "I07", "I08", "I12", "I12", "I15", "I19", "I21"].forEach((k, j) => dazu(k, "10d", ["a", "f", "d", "a", "t", "i", "a", "d", "f", "a"][j], -12 + j, j % 3 ? "offen" : "gefuellt"));
["M02", "M05", "M05", "M09"].forEach((k, j) => dazu(k, "10-ma-e", j ? "a" : "f", -3, "offen"));
for (let i = 0; i < 2; i++) dazu("I04", "10d", "f", -60, "erledigt", { fuellung: "f1", lebDatum: de(-50), erledigt: Date.now() - 50 * 864e5 });
dazu("I11", "10d", "f", -20, "erledigt", { fuellung: "f2", lebDatum: de(-20), lebEnde: de(4), erledigt: Date.now() - 20 * 864e5 });
writeFileSync(process.argv[2] || "ile-offen.json", JSON.stringify({ saLebIle: { stand: Date.now(), eintraege: e }, saIleAn: true }, null, 1));
