import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdirSync, cpSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { createServer } from "node:https"; import { execFileSync } from "node:child_process"; import { tmpdir } from "node:os"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url";
// „In LEB-online öffnen“: offenen LEB-Tab finden (auch nach einem Neustart des Helfers), sonst anmelden und von allein weiter. Nie ein zweiter LEB-Tab.
// LEB ist ein kleiner Server auf diesem Rechner (neue Tabs des Helfers laufen an ctx.route vorbei): Eine neue Anmeldung macht die alte Sitzung ungültig, wie am echten LEB. Aufruf: node pruefung/beispiele/leb-tab.mjs [bilder-ordner]
const QUELLE = join(dirname(fileURLToPath(import.meta.url)), "../../plugin/skills/postfach-assistent/werkzeuge/iserv-helfer");
const EXT = mkdtempSync(join(tmpdir(), "sa-ext-")), OUT = process.argv[2] || join(tmpdir(), "leb-tab-bilder"); mkdirSync(OUT, { recursive: true });
cpSync(QUELLE, EXT, { recursive: true });
writeFileSync(join(EXT, "leb-weiter.js"), readFileSync(join(EXT, "leb-weiter.js"), "utf8").replace('mode: "closed"', 'mode: "open"'));   // nur im Test lesbar
const LEB = "https://agg.leb-test.de"; let gueltig = "", nr = 0;
const kopf = t => `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${t}</title></head><body style="font-family:Verdana"><h3>${t}</h3>`;
const seite = u => { const sid = u.searchParams.get("sid");
  if (u.pathname === "/anmelden.php") { gueltig = `sitzung-${++nr}-0123456789abcdef`; return `${kopf("Willkommen")}<script>const menue = ["/lernstandskontrolle/kurse/index.php?sid=${gueltig}"]</script></body></html>`; }   // Startseite ohne Sitzung in der Adresse
  if (!sid || sid !== gueltig) return `${kopf("LEB-online Anmeldung")}<form action="/anmelden.php" method="post"><input name="benutzer" aria-label="Benutzer"> <input type="password" name="kennwort" aria-label="Passwort"> <button>Anmelden</button></form></body></html>`;
  return `${kopf(u.pathname)}<a href="/start.php?sid=${sid}">Start</a><textarea></textarea></body></html>`; };
const Z = mkdtempSync(join(tmpdir(), "sa-zert-")); execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=agg.leb-test.de", "-keyout", join(Z, "k.pem"), "-out", join(Z, "c.pem")], { stdio: "ignore" });
const server = createServer({ key: readFileSync(join(Z, "k.pem")), cert: readFileSync(join(Z, "c.pem")) }, (q, a) => { a.setHeader("Content-Type", "text/html; charset=utf-8"); a.end(seite(new URL(q.url, LEB))); });
await new Promise(f => server.listen(0, "127.0.0.1", f));
const PROFIL = mkdtempSync(join(tmpdir(), "sa-profil-")); mkdirSync(join(PROFIL, "Default")); writeFileSync(join(PROFIL, "Default", "Preferences"), JSON.stringify({ extensions: { ui: { developer_mode: true } } }));   // nur mit Entwicklermodus startet ein Ordner-Helfer neu
const ctx = await chromium.launchPersistentContext(PROFIL, { channel: "chromium", headless: true, viewport: { width: 1366, height: 768 }, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, "--no-proxy-server", "--ignore-certificate-errors", `--host-resolver-rules=MAP agg.leb-test.de:443 127.0.0.1:${server.address().port}, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`] });
let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent("serviceworker");
await new Promise(r => setTimeout(r, 1500));   // beim ersten Start öffnet der Helfer seine Einstellungen
await sw.evaluate(o => chrome.storage.local.set(o), { saLebOrigin: LEB, saLebZiele: { "10z-ma": { bereich: "kurse", id: "77" } } });
const start = await ctx.newPage(); await start.goto(sw.url().replace("background.js", "startseite/start.html"));
const sende = m => start.evaluate(m => chrome.runtime.sendMessage(m), m), lebTabs = () => ctx.pages().filter(p => p.url().startsWith(LEB));
const warte = async (f, ms = 8000) => { const t = Date.now(); let v; while (!(v = await f()) && Date.now() - t < ms) await new Promise(r => setTimeout(r, 80)); return v; };
const hinweis = p => p.evaluate(() => { const b = document.getElementById("sa-leb-weiter"); return b ? b.shadowRoot.querySelector("p").textContent : ""; }).catch(() => "");
const adresse = p => p.url().replace(LEB, "").replace(/sid=[^&]*/, "sid=…"), ZIEL = "/lernstandskontrolle/kurse/leistungen/index.php?sid=…&kurse_id=77";
const anmelden = async p => { await p.fill('input[name="benutzer"]', "test"); await p.click("button"); };
const vergessen = () => sw.evaluate(() => chrome.storage.session.clear());   // wie nach einem Neustart des Helfers
const erg = [], gleich = (fall, ist, soll) => { const a = JSON.stringify(ist), b = JSON.stringify(soll); erg.push(`${fall}: ${a === b ? "OK" : `FEHLER (ist ${a}, soll ${b})`}`); };

// 1. Kein LEB-Tab: Anmeldung öffnet sich, danach geht es von allein weiter
let r = await sende({ cmd: "leb-oeffnen", gruppe: "10z-ma" }); await warte(() => lebTabs().length); let leb = lebTabs()[0]; await warte(() => hinweis(leb));
gleich("Anmeldung öffnet sich", [r.ok, r.hinweis, lebTabs().length], [true, "Bitte melde dich dort an. Danach öffnet der Helfer von allein die Leistungsüberprüfungen.", 1]);
gleich("Hinweis auf der Anmeldeseite", await hinweis(leb), "Melde dich hier wie gewohnt an. Danach öffnet der Helfer von allein die Leistungsüberprüfungen."); await leb.screenshot({ path: `${OUT}/anmeldung.png` });
await anmelden(leb); await warte(() => /leistungen/.test(leb.url())); gleich("nach der Anmeldung von allein weiter", adresse(leb), ZIEL);
await warte(async () => !(await sw.evaluate(async () => (await chrome.storage.session.get("saLebWeiter")).saLebWeiter))); gleich("Ziel danach vergessen", await sw.evaluate(async () => [(await chrome.storage.session.get("saLebWeiter")).saLebWeiter || null, (await chrome.scripting.getRegisteredContentScripts()).length]), [null, 0]);
await leb.goto(`${LEB}/start.php?sid=${gueltig}`); await leb.waitForTimeout(600); gleich("später keine Umleitung mehr", adresse(leb), "/start.php?sid=…");

// 2. Helfer neu gestartet, LEB-Tab offen auf einer Seite, die sich nicht beim Helfer meldet
await vergessen(); await start.bringToFront(); r = await sende({ cmd: "leb-oeffnen", gruppe: "10z-ma" }); await warte(() => /leistungen/.test(leb.url()));
gleich("offenen Tab gefunden und weitergeschaltet", [r.ok, r.angemeldet, adresse(leb), lebTabs().length, await leb.evaluate(() => document.visibilityState)], [true, true, ZIEL, 1, "visible"]);
await leb.goto(`${LEB}/start.php?sid=${gueltig}`); await vergessen(); r = await sende({ cmd: "leb-ile-oeffnen", k: "Z01" }); await warte(() => /\/ile\//.test(leb.url())); gleich("ILE PLUS im selben Tab", [r.ok, adresse(leb), lebTabs().length], [true, "/ile/index.php?sid=…&bereich=klassen", 1]);
await leb.fill("textarea", "noch nicht gespeichert"); await vergessen(); r = await sende({ cmd: "leb-zeigen" }); gleich("nur nach vorn holen", [r.ok, lebTabs().length, await leb.inputValue("textarea")], [true, 1, "noch nicht gespeichert"]);

let start2 = start;
// 3. Echter Neustart der Erweiterung bei offenem LEB-Tab (alle Helfer-Seiten schließen sich dabei)
const startUrl = start.url().split("#")[0]; await sw.evaluate(() => { setTimeout(() => chrome.runtime.reload(), 50); }); await warte(() => start.isClosed()); await new Promise(f => setTimeout(f, 700));
start2 = await ctx.newPage(); const da = await warte(() => start2.goto(startUrl).then(() => true, () => false), 12000); if (!da) console.log(erg.join("\n") + "\nHelfer kam nach dem Neustart nicht wieder");
r = await start2.evaluate(m => chrome.runtime.sendMessage(m), { cmd: "leb-oeffnen", gruppe: "10z-ma" }); await warte(() => /leistungen/.test(leb.url()));
gleich("nach echtem Neustart sofort weiter", [r.ok, r.angemeldet, adresse(leb), lebTabs().length], [true, true, ZIEL, 1]);
const sende2 = m => start2.evaluate(m => chrome.runtime.sendMessage(m), m);

// 4. Sitzung abgelaufen: derselbe Tab zeigt die Anmeldung, danach weiter
await leb.goto(`${LEB}/start.php?sid=${gueltig}`); gueltig = "abgelaufen"; r = await sende2({ cmd: "leb-oeffnen", gruppe: "10z-ma" }); await warte(() => hinweis(leb)); await anmelden(leb); await warte(() => /leistungen/.test(leb.url()) && leb.url().includes(gueltig));
gleich("abgelaufene Sitzung", [adresse(leb), lebTabs().length, leb.url().includes(gueltig)], [ZIEL, 1, true]);
// 5. Schon auf der Anmeldeseite, „Nicht weiterleiten“
gueltig = "abgelaufen"; await leb.goto(LEB + "/"); r = await sende2({ cmd: "leb-oeffnen", gruppe: "10z-ma" }); await warte(() => hinweis(leb)); gleich("Anmeldeseite schon offen", [r.angemeldet, lebTabs().length], [false, 1]);
await leb.evaluate(() => document.getElementById("sa-leb-weiter").shadowRoot.querySelector("button").click()); await leb.waitForTimeout(300); await anmelden(leb); await leb.waitForTimeout(900); gleich("Nicht weiterleiten", adresse(leb), "/anmelden.php");
// 6. Kleines Fenster „Bewerten“ bleibt unberührt
await leb.goto(`${LEB}/start.php?sid=${gueltig}`); const [klein] = await Promise.all([ctx.waitForEvent("page"), leb.evaluate(s => { window.open(`/lernstandskontrolle/kurse/leistungen/bewertungsform.php?sid=${s}`, "sa-bewerten", "width=500,height=400"); }, gueltig)]); await klein.waitForLoadState();
r = await sende2({ cmd: "leb-oeffnen", gruppe: "10z-ma" }); await warte(() => /leistungen\/index/.test(leb.url())); gleich("Bewerten-Fenster bleibt, Haupttab wechselt", [adresse(klein), adresse(leb)], ["/lernstandskontrolle/kurse/leistungen/bewertungsform.php?sid=…", ZIEL]);
await leb.close(); r = await sende2({ cmd: "leb-oeffnen", gruppe: "10z-ma" }); gleich("nur noch das kleine Fenster offen", [r.ok, /kleines Fenster/.test(r.fehler || ""), lebTabs().length, adresse(klein)], [false, true, 1, "/lernstandskontrolle/kurse/leistungen/bewertungsform.php?sid=…"]);
console.log(erg.join("\n")); await ctx.close(); server.close(); process.exit(erg.some(z => /FEHLER/.test(z)) ? 1 : 0);
