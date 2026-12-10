// Baut die Vorführ-Demo der Startseite aus dem aktuellen Helfer (nur erfundene Daten, siehe demo-modus.js).
// Aufruf:  node demo/bauen.mjs [zielordner]      (Standard: demo/ausgabe/schulassistenz-demo)
// Ergebnis: <ziel>/Demo starten.html (Doppelklick) bzw. <ziel>/index.html, daneben startseite/demo.html und die Helfer-Dateien.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const hier = path.dirname(fileURLToPath(import.meta.url));
const helfer = path.join(hier, "..", "plugin", "skills", "postfach-assistent", "werkzeuge", "iserv-helfer");
const ziel = path.resolve(process.argv[2] || path.join(hier, "ausgabe", "schulassistenz-demo"));

// Nur was die Startseite und die Werkzeuge brauchen (keine Content-Scripts für IServ/WebUntis/LEB)
const NIMM = ["startseite", "werkzeuge", "lib", "schriften", "startseite-bruecke.js", "einstellungen-lesen.js", "pseudo.js", "icon16.png", "icon48.png", "icon128.png"];
fs.rmSync(ziel, { recursive: true, force: true });
fs.mkdirSync(ziel, { recursive: true });
for (const n of NIMM) fs.cpSync(path.join(helfer, n), path.join(ziel, n), { recursive: true });
fs.rmSync(path.join(ziel, "startseite", "Anleitung.md"), { force: true });

const version = JSON.parse(fs.readFileSync(path.join(helfer, "manifest.json"), "utf8")).version;
fs.copyFileSync(path.join(hier, "demo-modus.js"), path.join(ziel, "startseite", "demo-modus.js"));
let html = fs.readFileSync(path.join(helfer, "startseite", "start.html"), "utf8");
const anker = '<script src="../startseite-bruecke.js"></script>';
if (!html.includes(anker)) throw new Error("start.html: Brücken-Skript nicht gefunden, demo-modus.js kann nicht eingesetzt werden.");
html = html.replace(anker, `<script src="demo-modus.js"></script>\n${anker}`)
  .replace("<title>Schulassistenz</title>", `<title>Schulassistenz · Demo</title>\n<meta name="claude:search" content="Vorführfassung einer Startseite für Lehrkräfte mit erfundenen Daten: Tagesplan, Lerngruppen, Noten, Fehlzeiten-Ampel, Konferenz-Mappe und Werkzeuge im dunklen Heft-Design. Zum Durchklicken bei einer Vorstellung im Kollegium.">`);
fs.writeFileSync(path.join(ziel, "startseite", "demo.html"), html);
fs.rmSync(path.join(ziel, "startseite", "start.html"));

// Die Brücke zeigt auf Datei-Seiten sonst den Hinweis „Startseite wohnt jetzt im Helfer“ (für die alte Startseite-Datei)
{ const d = path.join(ziel, "startseite-bruecke.js"), alt = 'if (location.protocol === "file:") {';
  const t = fs.readFileSync(d, "utf8"); if (!t.includes(alt)) throw new Error("startseite-bruecke.js: Datei-Zweig nicht gefunden");
  fs.writeFileSync(d, t.replace(alt, 'if (location.protocol === "file:" && !window.saDemo) {')); }

// Werkzeuge öffnen sich in der Demo als Ebene über der Startseite (Pop-ups sind in vielen Umgebungen gesperrt).
// Damit sie wie gewohnt mit der Startseite sprechen (Kürzellisten, Logo), gilt dort die Startseite als „opener“.
for (const f of fs.readdirSync(path.join(ziel, "werkzeuge")).filter(n => n.endsWith(".html"))) {
  const d = path.join(ziel, "werkzeuge", f);
  fs.writeFileSync(d, fs.readFileSync(d, "utf8").replace("<head>", '<head><script>try{if(!window.opener&&window.parent!==window)window.opener=window.parent}catch(e){}</script>'));
}

const weiter = `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Schulassistenz · Demo</title>
<meta name="claude:search" content="Vorführfassung einer Startseite für Lehrkräfte mit erfundenen Daten: Tagesplan, Lerngruppen, Noten, Fehlzeiten-Ampel, Konferenz-Mappe und Werkzeuge im dunklen Heft-Design. Zum Durchklicken bei einer Vorstellung im Kollegium.">
<style>html,body{margin:0;background:#191816;color:#efe8da;font:16px/1.5 "Segoe UI",system-ui,sans-serif}main{max-width:560px;margin:15vh auto;padding:0 20px}a{color:#8fb3e8}</style>
<script src="startseite/weiter.js"></script></head>
<body><main><h1>Schulassistenz · Demo</h1><p>Die Demo öffnet sich gleich. Falls nicht: <a href="startseite/demo.html#heute">Demo öffnen</a>.</p></main></body></html>
`;
fs.writeFileSync(path.join(ziel, "startseite", "weiter.js"), 'location.replace("startseite/demo.html#heute");\n');
fs.writeFileSync(path.join(ziel, "index.html"), weiter);
fs.writeFileSync(path.join(ziel, "Demo starten.html"), weiter);
fs.writeFileSync(path.join(ziel, "LIESMICH.txt"),
`Schulassistenz · Demo (Helfer ${version})

Doppelklick auf „Demo starten.html“ öffnet die Startseite mit erfundenen Daten in Chrome oder Edge.
Nichts ist mit IServ, WebUntis, LEB-online oder einer KI verbunden. Alle Namen sind erfunden.
Eingaben bleiben nur in diesem Browser. „Über die Demo“ › „Demo zurücksetzen“ stellt den Anfang wieder her.
Gebaut am ${new Date().toLocaleDateString("de-DE")} aus dem Repository (demo/bauen.mjs).
`);
// Probedateien mit erfundenen Namen für den Pseudonymisierer (braucht python3 mit python-docx und openpyxl)
try { execFileSync("python3", [path.join(hier, "material.py"), path.join(ziel, "Demo-Material")], { stdio: "inherit" }); }
catch (e) { console.warn("Demo-Material nicht erzeugt (python3, python-docx, openpyxl nötig):", e.message); }
console.log("Demo gebaut:", ziel, "· Helfer", version);
