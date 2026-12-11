// Prüfskript Bedienkomfort (siehe CLAUDE.md, Abschnitt „Prüfschritt vor der Abgabe“).
// Öffnet eine Seite in mehreren Fenstergrößen und mit 200 % Zoom, macht Bilder und meldet
// abgeschnittenen oder überlappenden Text, waagerechtes Überlaufen, zu kleine Schrift und Knöpfe,
// Knöpfe ohne Beschriftung und zu schwachen Kontrast.
//
// Aufruf:  node pruefung/oberflaeche.mjs <Datei oder URL> [--aus ordner] [--name vorname]
//          [--speicher daten.json]   (Startwerte für chrome.storage.local, nur Kunstkürzel!)
//          [--vorher skript.js]      (läuft nach dem Laden, z. B. um eine Ansicht zu öffnen)
//          [--mac]                   (tut so, als liefe die Seite auf einem Mac: navigator.platform „MacIntel“)
// Extension-Seiten (Startseite, Einstellungen) bekommen einen Ersatz für chrome.storage/runtime.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright"); // auch global installiertes Playwright

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
const aus = opt("--aus") || "pruefung/bilder";
const name = opt("--name");
const speicherDatei = opt("--speicher");
const vorherDatei = opt("--vorher");
const mac = args.includes("--mac"); if (mac) args.splice(args.indexOf("--mac"), 1);
const ziel = args[0];
if (!ziel) { console.error("Aufruf: node pruefung/oberflaeche.mjs <Datei oder URL> [--aus ordner]"); process.exit(2); }
// Dateien werden über einen kleinen lokalen Server geöffnet (wie im Helfer, nicht als file:-Seite)
let server = null, adresse = ziel;
if (!/^[a-z]+:\/\//.test(ziel)) {
  const http = await import("node:http");
  const voll = path.resolve(ziel), wurzel = voll.startsWith(process.cwd() + path.sep) ? process.cwd() : path.dirname(voll);
  if (!fs.existsSync(voll)) { console.error("Datei nicht gefunden: " + ziel); process.exit(2); }
  const TYP = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".ttf": "font/ttf" };
  server = http.createServer((q, a) => {
    const d = path.join(wurzel, decodeURIComponent(q.url.split("?")[0]));
    if (!d.startsWith(wurzel) || !fs.existsSync(d) || fs.statSync(d).isDirectory()) { a.writeHead(404); return a.end(); }
    a.writeHead(200, { "content-type": (TYP[path.extname(d)] || "application/octet-stream") + "; charset=utf-8" }); fs.createReadStream(d).pipe(a);
  });
  await new Promise(ok => server.listen(0, "127.0.0.1", ok));
  adresse = `http://127.0.0.1:${server.address().port}/` + path.relative(wurzel, path.resolve(ziel)).split(path.sep).map(encodeURIComponent).join("/");
}
const kurz = name || path.basename(ziel).replace(/\.[a-z]+$/i, "");
fs.mkdirSync(aus, { recursive: true });
const speicher = speicherDatei ? JSON.parse(fs.readFileSync(speicherDatei, "utf8")) : {};
const vorher = vorherDatei ? fs.readFileSync(vorherDatei, "utf8") : "";

const GROESSEN = [
  { n: "laptop", w: 1366, h: 768 },
  { n: "klein", w: 1024, h: 640 },
  { n: "gross", w: 1920, h: 1080 },
  { n: "zoom200", w: 683, h: 384 }, // 200 % Zoom auf dem Laptop = halbe CSS-Breite
];

function chromeErsatz(start) {
  if (window.chrome && window.chrome.runtime && window.chrome.runtime.id) return;
  const mk = init => { const d = { ...init }; return {
    get: async (k, cb) => { let r = {}; if (k == null) r = { ...d }; else (Array.isArray(k) ? k : typeof k === "string" ? [k] : Object.keys(k)).forEach(x => { if (x in d) r[x] = d[x]; else if (k && typeof k === "object" && !Array.isArray(k)) r[x] = k[x]; }); cb && cb(r); return r; },
    set: async (o, cb) => { Object.assign(d, o); cb && cb(); },
    remove: async (k, cb) => { [].concat(k).forEach(x => delete d[x]); cb && cb(); },
    clear: async cb => { Object.keys(d).forEach(x => delete d[x]); cb && cb(); },
  }; };
  window.chrome = Object.assign(window.chrome || {}, {
    storage: { local: mk(start), session: mk({}), sync: mk({}), onChanged: { addListener() {} } },
    runtime: { id: "pruefung", sendMessage: async () => ({}), onMessage: { addListener() {} }, getURL: p => p, getManifest: () => ({ version: start.__version || "9.9.9" }), openOptionsPage() {}, lastError: null },
  });
}

function pruefen() {
  const befunde = [];
  const sichtbar = e => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); if (e.closest("details:not([open])") && !e.closest("summary") && e.tagName !== "DETAILS") return false; return s.visibility !== "hidden" && s.display !== "none" && r.width > 0 && r.height > 0; };
  const pfad = e => { const t = []; for (let x = e; x && x !== document.body && t.length < 4; x = x.parentElement) t.unshift(x.tagName.toLowerCase() + (x.id ? "#" + x.id : x.classList[0] ? "." + x.classList[0] : "")); return t.join(" > "); };
  const text = e => (e.innerText || e.value || e.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 50);
  const alle = [...document.querySelectorAll("body *")].filter(e => !["SCRIPT", "STYLE", "svg", "path", "OPTION"].includes(e.tagName) && sichtbar(e));
  if (document.documentElement.scrollWidth > innerWidth + 2) befunde.push({ art: "Seite läuft waagerecht über", wo: `${document.documentElement.scrollWidth}px bei ${innerWidth}px Breite` });
  const rgb = c => (c.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const hg = e => { for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c.length >= 3 && (c[3] === undefined || c[3] > .5)) return c; } return [255, 255, 255]; };
  const blaetter = [];
  for (const e of alle) {
    const s = getComputedStyle(e);
    const eigenerText = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (eigenerText) {
      blaetter.push(e);
      const fs = parseFloat(s.fontSize);
      if (fs < 12) befunde.push({ art: `Schrift ${fs}px (< 12px)`, wo: pfad(e), text: text(e) });
      const a = lum(rgb(s.color)), b = lum(hg(e)); const k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      const gross = fs >= 24 || (fs >= 18.66 && +s.fontWeight >= 700);
      if (k < (gross ? 3 : 4.5) && !e.closest("[disabled],[aria-disabled=true]")) befunde.push({ art: `Kontrast ${k.toFixed(1)}:1`, wo: pfad(e), text: text(e) });
    }
    const clip = /(hidden|clip)/.test(s.overflowX + s.overflowY) || s.textOverflow === "ellipsis";
    if (clip && eigenerText && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) && !e.title)
      befunde.push({ art: "Text abgeschnitten (ohne Hinweis/Aufklappen)", wo: pfad(e), text: text(e) });
    if (e.matches("button,a[href],input:not([type=hidden]),select,[role=button],[onclick]")) {
      const r = e.getBoundingClientRect();
      if ((r.width < 24 || r.height < 24) && !e.matches("input[type=checkbox],input[type=radio]") && s.display !== "inline")
        befunde.push({ art: `Klickfläche ${Math.round(r.width)}×${Math.round(r.height)} (< 24px)`, wo: pfad(e), text: text(e) });
      if (e.matches("button,[role=button]") && !text(e) && !e.title) befunde.push({ art: "Knopf ohne Beschriftung", wo: pfad(e) });
    }
  }
  // Ragt aus dem Fenster (auch in festen Fenstern/Dialogen, die die Seitenbreite nicht vergrößern)
  const raus = new Set();
  for (const e of alle) {
    const r = e.getBoundingClientRect();
    if (r.right <= innerWidth + 2 && r.left >= -2) continue;
    let geclippt = false;
    for (let x = e.parentElement; x && x !== document.documentElement; x = x.parentElement) {
      const cs = getComputedStyle(x);
      if (/(auto|scroll|hidden|clip)/.test(cs.overflowX)) { const xr = x.getBoundingClientRect(); if (cs.position === "fixed" && xr.width >= innerWidth * 0.95) continue; /* Seiten-Overlay zählt nicht als Rahmen */ if (xr.right <= innerWidth + 2 && xr.left >= -2) { geclippt = true; break; } }
    }
    if (geclippt || (e.parentElement && raus.has(e.parentElement))) { raus.add(e); continue; }
    raus.add(e);
    befunde.push({ art: `Ragt aus dem Fenster (${Math.round(r.left)}–${Math.round(r.right)}px bei ${innerWidth}px)`, wo: pfad(e), text: text(e) });
  }
  // Sehr hohe Tabellenzeilen (meist eine schmale Spalte mit viel Text, die die ganze Zeile aufbläht)
  for (const tr of document.querySelectorAll("tr")) {
    if (!sichtbar(tr)) continue;
    const h = tr.getBoundingClientRect().height;
    if (h > 140) befunde.push({ art: `Tabellenzeile ${Math.round(h)}px hoch`, wo: pfad(tr), text: text(tr) });
  }
  // Überlappender Text: Blätter, die sich deutlich überschneiden und nicht ineinander liegen
  // Nur, was im sichtbaren Ausschnitt seines Scroll-Rahmens liegt (weggescrollte Tabellenzellen überlappen nicht wirklich)
  const imAusschnitt = e => { const r = e.getBoundingClientRect(); for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const cs = getComputedStyle(x); if (/(auto|scroll|hidden|clip)/.test(cs.overflowX + cs.overflowY)) { const xr = x.getBoundingClientRect(); if (r.right <= xr.left || r.left >= xr.right || r.bottom <= xr.top || r.top >= xr.bottom) return false; } } return true; };
  const blockig = e => getComputedStyle(e).display !== "inline";
  const schwebt = e => { for (let x = e; x; x = x.parentElement) if (/fixed|sticky/.test(getComputedStyle(x).position)) return true; return false; };
  const sichtRect = e => { let { left, top, right, bottom } = e.getBoundingClientRect(); for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const cs = getComputedStyle(x); if (/(auto|scroll|hidden|clip)/.test(cs.overflowX + cs.overflowY)) { const xr = x.getBoundingClientRect(); left = Math.max(left, xr.left); top = Math.max(top, xr.top); right = Math.min(right, xr.right); bottom = Math.min(bottom, xr.bottom); } } return { left, top, right, bottom, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }; };
  const R = blaetter.filter(e => !schwebt(e) && blockig(e) && imAusschnitt(e)).slice(0, 600).map(e => [e, sichtRect(e)]);
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const [e1, a] = R[i], [e2, b] = R[j];
    if (e1.contains(e2) || e2.contains(e1)) continue;
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > 4 && h > 4 && w * h > .25 * Math.min(a.width * a.height, b.width * b.height))
      befunde.push({ art: "Text überlappt", wo: pfad(e1) + "  ↔  " + pfad(e2), text: text(e1) + " | " + text(e2) });
  }
  return befunde;
}

const browser = await chromium.launch();
let gesamt = 0;
for (const g of GROESSEN) {
  const ctx = await browser.newContext({ viewport: { width: g.w, height: g.h }, deviceScaleFactor: 1, locale: "de-DE", colorScheme: "dark" });
  await ctx.addInitScript(chromeErsatz, speicher);
  if (mac) await ctx.addInitScript(() => { Object.defineProperty(Navigator.prototype, "platform", { get: () => "MacIntel" }); Object.defineProperty(Navigator.prototype, "userAgentData", { get: () => ({ platform: "macOS", brands: [], mobile: false }) }); });
  const p = await ctx.newPage();
  const fehler = [];
  p.on("pageerror", e => fehler.push(String(e.message).slice(0, 150)));
  const antwort = await p.goto(adresse, { waitUntil: "load" });
  if (!antwort || !antwort.ok()) { console.error(`Seite nicht geladen (${antwort ? antwort.status() : "keine Antwort"}): ${adresse}`); process.exit(2); }
  await p.waitForTimeout(800);
  if (vorher) { await p.evaluate(vorher); await p.waitForTimeout(500); }
  await p.evaluate(() => scrollTo(0, 0));
  const bild = path.join(aus, `${kurz}-${g.n}.png`);
  await p.screenshot({ path: bild, fullPage: true });
  const b = await p.evaluate(pruefen);
  // gleiche Befunde zusammenfassen
  console.log(`\n== ${g.n} (${g.w}×${g.h}) → ${bild}: ${b.length} Befunde`);
  const gruppen = new Map();
  for (const x of b) { const k = x.art.replace(/\d+(?:[.,]\d+)?/g, "#") + " · " + x.wo.replace(/#[\w-]+/g, ""); if (!gruppen.has(k)) gruppen.set(k, { x, n: 0 }); gruppen.get(k).n++; }
  for (const { x, n } of [...gruppen.values()].slice(0, 40)) console.log(`  - ${x.art}: ${x.wo}${x.text ? `  „${x.text}“` : ""}${n > 1 ? `  (${n}×)` : ""}`);
  if (gruppen.size > 40) console.log(`  … und ${gruppen.size - 40} weitere Arten`);
  for (const f of fehler) console.log(`  ! Skriptfehler: ${f}`);
  gesamt += b.length;
  if (g.n === "laptop") { await p.emulateMedia({ media: "print", colorScheme: "light" }); await p.screenshot({ path: path.join(aus, `${kurz}-druck.png`), fullPage: true }); }
  await ctx.close();
}
await browser.close();
if (server) server.close();
console.log(`\nZusammen ${gesamt} Befunde. Bilder in ${aus}/. Befunde sind Hinweise: jeden ansehen, beheben oder begründet stehen lassen.`);
