#!/usr/bin/env node
/* Schulassistenz-Helfer · Paket für den Chrome Web Store bauen (ab 0.61)
   Aufruf (im Repo):  node store/paket-bauen.mjs [--aus <ordner>]
   Ergebnis:          <ordner>/schulassistenz-helfer-<version>.zip  (Standard: store/paket/, steht nicht im Repo)

   Was das Skript tut:
   1. Liest den Helfer-Ordner plugin/skills/postfach-assistent/werkzeuge/iserv-helfer.
   2. Prüft das Manifest auf die Store-Regeln (Beschreibung höchstens 132 Zeichen, Version, Symbole, kein „key“, kein fremder Code).
   3. Lässt weg, was nur die Ordner-Fassung braucht: Anleitungen (.md), die Brücke zur alten Datei-Startseite im Manifest
      (Inhaltsskript für file:///…Schulassistenz-Start.html, verlangt sonst „Zugriff auf Datei-URLs“), Update-Stand vom Mac, Systemdateien.
   4. Packt alles als ZIP. Der Ordner selbst bleibt unverändert, die Ordner-Fassung läuft weiter wie bisher.
   Ohne Zusatzpakete: braucht nur Node 18 oder neuer. */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const HELFER = join(REPO, "plugin", "skills", "postfach-assistent", "werkzeuge", "iserv-helfer");
const arg = (n, std) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : std; };
const AUS = arg("--aus", join(REPO, "store", "paket"));

const WEG = [/\.md$/i, /(^|\/)\.DS_Store$/, /(^|\/)Thumbs\.db$/i, /(^|\/)desktop\.ini$/i, /(^|\/)update-stand\.json$/, /(^|\/)\.git/, /~$/];
const fehler = [], hinweise = [];

/* ---------- Manifest prüfen und für den Store anpassen ---------- */
const m = JSON.parse(readFileSync(join(HELFER, "manifest.json"), "utf8"));
if (m.manifest_version !== 3) fehler.push("manifest_version muss 3 sein.");
if (!/^\d+(\.\d+){0,3}$/.test(m.version || "")) fehler.push("Version „" + m.version + "“ hat nicht die Form 1.2.3.");
if ((m.name || "").length > 75) fehler.push("Name länger als 75 Zeichen.");
if ((m.description || "").length > 132) fehler.push("Beschreibung hat " + m.description.length + " Zeichen, der Store erlaubt höchstens 132.");
if (!m.icons || !m.icons["128"]) fehler.push("Symbol 128×128 fehlt.");
if (m.key) { delete m.key; hinweise.push("„key“ entfernt (vergibt der Store selbst)."); }
if (m.update_url) { delete m.update_url; hinweise.push("„update_url“ entfernt (setzt der Store selbst)."); }
const vorher = (m.content_scripts || []).length;
m.content_scripts = (m.content_scripts || []).filter(c => !(c.matches || []).every(u => u.startsWith("file:")));
if (m.content_scripts.length !== vorher) hinweise.push("Inhaltsskript für die alte Datei-Startseite (file://) weggelassen.");
const csp = JSON.stringify(m.content_security_policy || {});
if (/https?:\/\//.test(csp)) fehler.push("Die Sicherheitsregel (content_security_policy) erlaubt Code von außen. Das lehnt der Store ab.");

/* ---------- Dateien sammeln und auf nachgeladenen Code prüfen ---------- */
const dateien = [];
(function lauf(d) {
  for (const n of readdirSync(d).sort()) {
    const p = join(d, n), r = relative(HELFER, p).split(sep).join("/");
    if (WEG.some(re => re.test(r))) continue;
    if (statSync(p).isDirectory()) lauf(p); else dateien.push(r);
  }
})(HELFER);
for (const r of dateien.filter(r => /\.(js|html)$/i.test(r) && !r.startsWith("lib/"))) {
  const t = readFileSync(join(HELFER, r), "utf8");
  if (/<script[^>]+src=["']https?:/i.test(t) || /importScripts\(\s*["']https?:/.test(t) || /import\(\s*["']https?:/.test(t))
    fehler.push(r + " lädt Programmcode aus dem Internet. Das ist im Store verboten.");
}
for (const r of [m.background && m.background.service_worker, ...Object.values(m.icons || {}), m.options_page,
  ...(m.content_scripts || []).flatMap(c => c.js || []), ...((m.sandbox && m.sandbox.pages) || [])].filter(Boolean))
  if (!dateien.includes(r)) fehler.push("Im Manifest genannt, aber nicht im Paket: " + r);

if (fehler.length) { console.error("Paket NICHT gebaut:\n- " + fehler.join("\n- ")); process.exit(1); }

/* ---------- ZIP schreiben (ohne Zusatzpakete) ---------- */
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = b => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const teile = [], verz = []; let pos = 0;
const zeit = 0x0000, datum = ((2026 - 1980) << 9) | (1 << 5) | 1;   // feste Zeit: gleiches Paket bei gleichem Inhalt
for (const r of ["manifest.json", ...dateien.filter(r => r !== "manifest.json")]) {
  const roh = r === "manifest.json" ? Buffer.from(JSON.stringify(m, null, 2) + "\n", "utf8") : readFileSync(join(HELFER, r));
  const pack = deflateRawSync(roh, { level: 9 }), name = Buffer.from(r, "utf8"), crc = crc32(roh);
  const kopf = Buffer.alloc(30);
  kopf.writeUInt32LE(0x04034b50, 0); kopf.writeUInt16LE(20, 4); kopf.writeUInt16LE(0x0800, 6); kopf.writeUInt16LE(8, 8);
  kopf.writeUInt16LE(zeit, 10); kopf.writeUInt16LE(datum, 12); kopf.writeUInt32LE(crc, 14);
  kopf.writeUInt32LE(pack.length, 18); kopf.writeUInt32LE(roh.length, 22); kopf.writeUInt16LE(name.length, 26);
  const z = Buffer.alloc(46);
  z.writeUInt32LE(0x02014b50, 0); z.writeUInt16LE(20, 4); z.writeUInt16LE(20, 6); z.writeUInt16LE(0x0800, 8); z.writeUInt16LE(8, 10);
  z.writeUInt16LE(zeit, 12); z.writeUInt16LE(datum, 14); z.writeUInt32LE(crc, 16); z.writeUInt32LE(pack.length, 20);
  z.writeUInt32LE(roh.length, 24); z.writeUInt16LE(name.length, 28); z.writeUInt32LE(pos, 42);
  teile.push(kopf, name, pack); verz.push(z, name); pos += 30 + name.length + pack.length;
}
const vz = Buffer.concat(verz), ende = Buffer.alloc(22);
ende.writeUInt32LE(0x06054b50, 0); ende.writeUInt16LE(dateien.length, 8); ende.writeUInt16LE(dateien.length, 10);
ende.writeUInt32LE(vz.length, 12); ende.writeUInt32LE(pos, 16);
mkdirSync(AUS, { recursive: true });
const ziel = join(AUS, "schulassistenz-helfer-" + m.version + ".zip");
const zip = Buffer.concat([...teile, vz, ende]);
writeFileSync(ziel, zip);
console.log("Fertig: " + ziel + " (" + dateien.length + " Dateien, " + (zip.length / 1048576).toFixed(1) + " MB)");
for (const h of hinweise) console.log("· " + h);
