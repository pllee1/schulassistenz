/* Schulassistenz-Startseite · Geführte Einrichtung (ab Helfer 0.58, Pauls Wahl 10.12.2026 „Stufe A“)
   Fünf Schritte statt 18 Handgriffe an sechs Orten: Schule (Schulpaket) · Anmelden (Adressen erkennt der Helfer) · Ablage ·
   Was soll der Helfer tun? · Lerngruppen. Tipps (kleine Sprechblasen) zeigen jeweils auf den nächsten Knopf; auf den Seiten von
   IServ, WebUntis und LEB-online führt einr-finder.js mit einem Hinweis zurück.
   - Erscheint beim ersten Start von selbst (noch kein Datenordner, nichts eingerichtet), sonst über ⚙ › „Geführte Einrichtung“.
   - Schreibt nichts in IServ, WebUntis oder LEB-online. Im Datenordner nur: neuer Ordner mit Grundgerüst (wenn gewählt),
     gezielte Ergänzungen in meine-einstellungen.js (vorher Sicherungskopie) und profil/profil.md (Freigabe der Schulleitung).
   - Schulpaket = Datei ohne Namen und ohne persönliche Links: Adressen, Schülerdaten-Ordner auf IServ, Fehlzeiten-Quelle, Ferien,
     empfohlene Schalter, Hinweise. Wer an einer Schule zuerst einrichtet, erstellt es und gibt es weiter. */
(function () {
"use strict";
const sec = $("#v-einrichten"); if (!sec) return;
const SCHRITTE = [
  { id: "schule", titel: "Schule", kurz: "Schulpaket übernehmen" },
  { id: "anmelden", titel: "Anmelden", kurz: "IServ, WebUntis, LEB-online" },
  { id: "ablage", titel: "Ablage", kurz: "Datenordner und Schülerdaten" },
  { id: "helfer", titel: "Was soll der Helfer tun?", kurz: "Lesen ein- oder ausschalten" },
  { id: "gruppen", titel: "Lerngruppen", kurz: "Kurse und eigene Klasse" }
];
const DIENST = {
  iserv: { name: "IServ", key: "is-host", start: "/iserv/", was: "Mails, Kalender, Krankmeldungen und den Schülerdaten-Ordner" },
  webuntis: { name: "WebUntis", key: "wu-host", start: "/WebUntis/", was: "Stundenplan, Vertretungen, Prüfungen und Fehlzeiten" },
  leb: { name: "LEB-online", key: "leb-host", start: "/", was: "Noten, Zeugnisse und ILE PLUS (Niedersachsen)" }
};
const zustand = () => Object.assign({ schritt: 0, erledigt: {}, fertig: false, tipps: true }, store.get("einr-assi", {}) || {});
const merken = z => store.set("einr-assi", z);
const hatChrome = () => typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;
const ls = async k => { try { return hatChrome() ? await chrome.storage.local.get(k) : {}; } catch (e) { return {}; } };
const lsSet = async o => { try { if (hatChrome()) await chrome.storage.local.set(o); } catch (e) { /* Prüfseite ohne Erweiterung */ } };
const sende = async m => { try { return await chrome.runtime.sendMessage(m); } catch (e) { return { ok: false, art: "helfer", fehler: "Der Helfer antwortet nicht. Bitte die Seite neu laden ("+(/mac/i.test(navigator.platform||"")?"⌘R":"F5")+")." }; } };
const ursprung = (u, typ) => { try { const x = new URL(/^https?:\/\//i.test(String(u || "").trim()) ? String(u).trim() : "https://" + String(u || "").trim()); if (x.protocol !== "https:" || !/\.[a-z]{2,}$/i.test(x.hostname)) return ""; if (typ === "webuntis" && !/\.webuntis\.com$/i.test(x.hostname)) return ""; return x.origin; } catch (e) { return ""; } };
const meldung = (t, f) => { if (window.saAnsicht && saAnsicht.toast) saAnsicht.toast(t, f); else setStatus(t, f); };
const heuteDE = () => new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" });

/* ---------- Stil (dunkles Design, Variablen der Startseite) ---------- */
const css = document.createElement("style");
css.textContent = `
#v-einrichten{max-width:980px;margin:0 auto;padding-bottom:140px}
.ei-kopf{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin:0 0 12px}
.ei-kopf h2{margin:0;font-size:22px}.ei-kopf .sp{flex:1}
.ei-pfad{font-size:13px;color:var(--muted);margin:0 0 10px;overflow-wrap:anywhere}
.ei-pfad a{color:var(--accent)}
.ei-schritte{list-style:none;margin:0 0 14px;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
.ei-schritte button{width:100%;min-height:52px;text-align:left;font:inherit;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:8px 10px;cursor:pointer;display:flex;gap:8px;align-items:flex-start;overflow-wrap:anywhere}
.ei-schritte button[aria-current="step"]{border-color:var(--accent);background:var(--accent-soft)}
.ei-schritte .nr{flex:none;display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--line);font-size:13px;font-weight:700}
.ei-schritte .ok .nr{background:var(--ok-soft);color:var(--ok)}
.ei-schritte small{display:block;color:var(--muted);font-size:12px;font-weight:400}
.ei-karte{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:0 0 12px}
.ei-karte h3{margin:0 0 6px;font-size:17px}
.ei-karte p{margin:0 0 10px;overflow-wrap:anywhere}
.ei-zeile{display:grid;grid-template-columns:28px minmax(0,1fr);gap:4px 10px;padding:10px 0;border-top:1px solid var(--line)}
.ei-zeile:first-of-type{border-top:0}
.ei-st{font-weight:700;font-size:15px;line-height:1.5;text-align:center}
.ei-st.ok{color:var(--ok)}.ei-st.warn{color:var(--warn)}.ei-st.offen{color:var(--muted)}
.ei-zeile b{overflow-wrap:anywhere}
.ei-zeile .note{margin:2px 0 6px;overflow-wrap:anywhere}
.ei-zeile .actions,.ei-karte .actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0 0}
.ei-zeile input[type=url],.ei-karte input[type=url],.ei-karte textarea{width:100%;max-width:440px;font:inherit;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:7px 9px;min-height:34px}
.ei-karte textarea{max-width:100%;min-height:80px;resize:vertical}
.ei-schalter{display:flex;gap:10px;align-items:flex-start;padding:7px 0;cursor:pointer}
.ei-schalter input{width:20px;height:20px;margin-top:2px;flex:none}
.ei-schalter span{overflow-wrap:anywhere}
.ei-gruppe{margin:0 0 12px}.ei-gruppe h4{margin:10px 0 2px;font-size:15px}
.ei-fuss{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:4px 0 30px}
.ei-fuss .sp{flex:1}
.ei-drop{border:2px dashed var(--line);border-radius:10px;padding:16px;text-align:center;color:var(--muted)}
.ei-drop.ueber{border-color:var(--accent);color:var(--ink)}
.ei-paket{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:4px 14px;margin:6px 0 10px;font-size:14px}
.ei-paket dt{color:var(--muted)}.ei-paket dd{margin:0;overflow-wrap:anywhere}
.ei-status{font-size:13px;color:var(--muted);min-height:18px}
.ei-status.fehler{color:var(--err)}
.ei-ziel{outline:3px solid var(--accent)!important;outline-offset:3px;border-radius:8px}
@media (prefers-reduced-motion:no-preference){.ei-ziel{animation:ei-puls 1.6s ease-in-out 3}@keyframes ei-puls{50%{outline-color:transparent}}}
.ei-tipp{position:relative;margin:12px 0 6px;max-width:min(420px,100%);background:var(--surface);color:var(--ink);border:1px solid var(--accent);border-radius:10px;padding:10px 12px;box-shadow:0 8px 28px rgba(0,0,0,.5);font-size:14px;line-height:1.45;overflow-wrap:anywhere}
.ei-tipp::before{content:"";position:absolute;left:var(--pfeil,24px);width:12px;height:12px;background:var(--surface);border-left:1px solid var(--accent);border-top:1px solid var(--accent);transform:rotate(45deg)}
.ei-tipp.unten::before{top:-7px}.ei-tipp.oben::before{bottom:-7px;transform:rotate(225deg)}
.ei-tipp .actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.ei-tipp b{color:var(--accent)}
.ei-start{border-left:4px solid var(--accent)}
@media print{#v-einrichten .ei-fuss,#v-einrichten .ei-schritte,.ei-tipp{display:none}}
`;
document.head.appendChild(css);

/* ---------- Tipps (Sprechblasen am nächsten Knopf, Pauls Wunsch 10.12.) ---------- */
let tippEl = null, tippZiel = null;
function tippWeg() { if (tippEl) tippEl.remove(); tippEl = null; if (tippZiel) { tippZiel.classList.remove("ei-ziel"); tippZiel.removeAttribute("aria-describedby"); } tippZiel = null; }
/* Die Sprechblase steht im Fluss direkt unter der Zeile mit dem Knopf (Pfeil zeigt auf ihn). So verdeckt sie nie Text. */
function tippSetzen() {
  if (!tippEl || !tippZiel || !tippZiel.isConnected || !tippZiel.offsetParent) { tippWeg(); return; }
  const r = tippZiel.getBoundingClientRect(), b = tippEl.getBoundingClientRect();
  tippEl.style.setProperty("--pfeil", Math.max(10, Math.min(b.width - 26, r.left + Math.min(r.width / 2, 40) - b.left - 6)) + "px");
}
function tipp(ziel, html) {
  tippWeg();
  if (!ziel || !zustand().tipps || S_ansicht() !== "einrichten") return;
  tippZiel = ziel; ziel.classList.add("ei-ziel");
  tippEl = document.createElement("div"); tippEl.className = "ei-tipp unten"; tippEl.id = "ei-tipp"; tippEl.setAttribute("role", "note");
  tippEl.innerHTML = `<div>${html}</div><div class="actions"><button class="btn small ghost" id="ei-tipp-ok" title="Tipp schließen (Esc)">Verstanden</button><button class="btn small ghost" id="ei-tipp-aus" title="Keine Tipps mehr zeigen; oben wieder einschaltbar">Keine Tipps</button></div>`;
  const nach = ziel.closest(".actions,.ei-drop,.ei-fuss") || ziel;
  if (nach.classList.contains("ei-fuss")) nach.parentNode.insertBefore(tippEl, nach); else nach.insertAdjacentElement("afterend", tippEl);
  if (nach.classList.contains("ei-fuss")) tippEl.classList.replace("unten", "oben");
  ziel.setAttribute("aria-describedby", "ei-tipp");
  tippSetzen();
  const r = tippEl.getBoundingClientRect(); if (r.bottom > window.innerHeight || r.top < 60) tippEl.scrollIntoView({ block: "nearest" });
  tippEl.querySelector("#ei-tipp-ok").addEventListener("click", () => { tippWeg(); ziel.focus({ preventScroll: true }); });
  tippEl.querySelector("#ei-tipp-aus").addEventListener("click", () => { const z = zustand(); z.tipps = false; merken(z); tippWeg(); zeichnen(); });
}
window.addEventListener("resize", () => tippSetzen());
document.addEventListener("keydown", e => { if (e.key === "Escape" && tippEl) { e.stopPropagation(); tippWeg(); } }, true);
const S_ansicht = () => { const h = decodeURIComponent(location.hash.replace(/^#/, "")); return /^einrichten(\/\d)?$/.test(h) ? "einrichten" : ""; };

/* ---------- Adressen: bestätigt, erkannt, angemeldet ---------- */
let erkannt = {}, angemeldet = {}, pruefLaeuft = {};
async function erkanntLesen() {
  const d = await ls(["saAdressen", "saKalHost", "saWuSeite", "saLebOrigin", "saKbSeite"]);
  const a = d.saAdressen || {};
  erkannt = {
    iserv: (a.iserv && ursprung(a.iserv.origin, "iserv")) || ursprung(d.saKalHost, "iserv") || ursprung(d.saKbSeite, "iserv"),
    webuntis: (a.webuntis && ursprung(a.webuntis.origin, "webuntis")) || ursprung(d.saWuSeite, "webuntis"),
    leb: (a.leb && ursprung(a.leb.origin, "leb")) || ursprung(d.saLebOrigin, "leb")
  };
  // LEB: Sitzung (nur Sitzungsspeicher) oder vor Kurzem auf einer LEB-Seite angemeldet gesehen
  let lebAn = false;
  try { const s = await chrome.storage.session.get("saLebSitzung"); lebAn = !!(s.saLebSitzung && Date.now() - s.saLebSitzung.zeit < 8 * 3600e3); } catch (e) {}
  if (!lebAn && a.leb && a.leb.angemeldet && Date.now() - a.leb.zeit < 2 * 3600e3) lebAn = true;
  angemeldet.leb = lebAn ? "ja" : (a.leb ? "nein" : "");
}
const bestaetigt = typ => { const v = store.get(DIENST[typ].key, ""); return v === "-" ? "-" : ursprung(v, typ); };
function bestaetigen(typ, o) {
  store.set(DIENST[typ].key, o);
  if (typ === "leb" && o !== "-") lsSet({ saLebOrigin: o });
  if (typ === "webuntis" && window.saUntis) try { saUntis.neuZeichnen(); } catch (e) {}
  if (typ === "iserv" && window.saIservDirekt) try { saIservDirekt.neuZeichnen(); } catch (e) {}
}
async function anmeldungPruefen(typ) {
  const o = bestaetigt(typ); if (!o || o === "-" || typ === "leb" || pruefLaeuft[typ]) return;
  pruefLaeuft[typ] = true;
  const r = await sende(typ === "iserv" ? { cmd: "is-direkt", host: o, teile: [], pruefen: true } : { cmd: "wu-direkt", host: o, teile: [], pruefen: true });
  pruefLaeuft[typ] = false;
  angemeldet[typ] = r && r.ok ? "ja" : r && r.art === "abgemeldet" ? "nein" : "fehler:" + ((r && r.fehler) || "unbekannt");
  if (S_ansicht()) zeichnen();
}

/* ---------- Schulpaket ---------- */
const PAKET_ART = "schulassistenz-schulpaket";
function paketPruefen(roh) {
  let j; try { j = JSON.parse(roh); } catch (e) { throw new Error("Das ist keine Schulpaket-Datei (Inhalt nicht lesbar)."); }
  if (!j || j.art !== PAKET_ART || j.version !== 1) throw new Error("Das ist keine Schulpaket-Datei des Schulassistenz-Helfers.");
  const txt = (v, n) => typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n) : "";
  const a = j.adressen || {};
  const p = {
    art: PAKET_ART, version: 1, erstellt: txt(j.erstellt, 10),
    schule: txt(j.schule, 120), bundesland: txt(j.bundesland, 40),
    adressen: { iserv: ursprung(a.iserv, "iserv"), webuntis: ursprung(a.webuntis, "webuntis"), leb: ursprung(a.leb, "leb") },
    schuelerdaten_ordner: /^[\wÄÖÜäöüß .-]{1,60}$/.test(j.schuelerdaten_ordner || "") ? j.schuelerdaten_ordner.trim() : "",
    klassenbuch: ["webuntis", "iserv", "beide"].includes(j.klassenbuch) ? j.klassenbuch : "",
    ferien: Array.isArray(j.ferien) ? j.ferien.filter(f => Array.isArray(f) && f.length === 2 && f.every(x => /^\d{4}-\d{2}-\d{2}$/.test(x))).slice(0, 30) : [],
    empfohlen: {
      webuntis: Array.isArray(j.empfohlen && j.empfohlen.webuntis) ? j.empfohlen.webuntis.filter(x => /^[a-z]{2,20}$/.test(x)) : [],
      iserv: Array.isArray(j.empfohlen && j.empfohlen.iserv) ? j.empfohlen.iserv.filter(x => /^[a-z]{2,20}$/.test(x)) : [],
      stundenplan: !!(j.empfohlen && j.empfohlen.stundenplan)
    },
    hinweise: txt(j.hinweise, 1200)
  };
  if (!p.schule && !p.adressen.iserv && !p.adressen.webuntis) throw new Error("Im Schulpaket stehen weder Schule noch Adressen.");
  return p;
}
function paketAnzeige(p) {
  const zeile = (k, v) => v ? `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>` : "";
  const fz = { webuntis: "WebUntis", iserv: "IServ-Klassenbuch", beide: "WebUntis und IServ-Klassenbuch" }[p.klassenbuch] || "";
  return `<dl class="ei-paket">${zeile("Schule", [p.schule, p.bundesland].filter(Boolean).join(", "))}${zeile("IServ", p.adressen.iserv)}${zeile("WebUntis", p.adressen.webuntis)}${zeile("LEB-online", p.adressen.leb)}${zeile("Schülerdaten", p.schuelerdaten_ordner ? "IServ › Eigene › " + p.schuelerdaten_ordner : "")}${zeile("Fehlzeiten aus", fz)}${zeile("Ferien", p.ferien.length ? p.ferien.length + " Zeiträume" : "")}${zeile("Stand", p.erstellt ? datumDE(p.erstellt) : "")}</dl>${p.hinweise ? `<p class="note"><b>Hinweise deiner Schule:</b> ${esc(p.hinweise)}</p>` : ""}`;
}
function paketUebernehmen(p) {
  store.set("schulpaket", p);
  for (const typ of ["iserv", "webuntis", "leb"]) if (p.adressen[typ] && !bestaetigt(typ)) bestaetigen(typ, p.adressen[typ]);
  const z = zustand(); z.erledigt.schule = true; merken(z);
}
async function paketErstellen() {
  const prof = (ordner.profil && ordner.profil.schule) || E.schule || "";
  const [schule, land] = String(prof).split(/,\s*/);
  const d = await ls(["saAdressen", "saKalHost", "saWuSeite", "saLebOrigin"]);
  const is = bestaetigt("iserv") || (window.saIservDirekt ? await saIservDirekt.host() : "") || ursprung(d.saKalHost, "iserv");
  const wu = bestaetigt("webuntis") || (window.saUntis ? await saUntis.host() : "") || ursprung(d.saWuSeite, "webuntis");
  const lebH = bestaetigt("leb"); const leb = lebH === "-" ? "" : lebH || ursprung((E.leb || {}).adresse, "leb") || ursprung(d.saLebOrigin, "leb");
  const sdw = String(E.schuelerdaten || "").trim().match(/^https:\/\/[^/]+\/webdav\/Files\/(.+?)\/?$/i);
  const wd = store.get("wu-direkt", {}) || {}, id = store.get("is-direkt", {}) || {};
  return {
    art: PAKET_ART, version: 1, erstellt: heuteISO(),
    schule: schule || "", bundesland: land || "",
    adressen: { iserv: ursprung(is, "iserv"), webuntis: ursprung(wu, "webuntis"), leb: ursprung(leb, "leb") },
    schuelerdaten_ordner: sdw ? decodeURIComponent(sdw[1]).split("/").pop() : "schulassistenz-daten",
    klassenbuch: ["webuntis", "iserv", "beide"].includes(String(E.klassenbuch || "").toLowerCase()) ? String(E.klassenbuch).toLowerCase() : "",
    ferien: Array.isArray(E.ferien) ? E.ferien : [],
    empfohlen: { webuntis: Object.keys(wd).filter(k => wd[k] === true), iserv: Object.keys(id).filter(k => id[k] === true), stundenplan: store.get("plan-quelle", "") === "webuntis" || !!store.get("ical", "") },
    hinweise: ""
  };
}
function zeigePaketErstellen() {
  const slot = $("#panel-slot");
  paketErstellen().then(p => {
    slot.innerHTML = `<div class="panel" role="region" aria-label="Schulpaket erstellen"><h4>Schulpaket für Kolleginnen und Kollegen</h4>
      <p>Eine kleine Datei mit dem, was an deiner Schule für alle gleich ist. Wer den Helfer neu einrichtet, zieht sie im ersten Schritt hinein und muss dann keine Adressen eintippen.</p>
      ${paketAnzeige(p)}
      <p class="note">Nicht drin: Namen, Kürzellisten, Akten, Noten, dein iCal-Link, Passwörter, deine Lerngruppen. Die Datei darf also z. B. in einen IServ-Gruppenordner oder per Mail an das Kollegium.</p>
      <div class="fields"><label style="flex:1 1 100%">Hinweise für deine Kolleginnen und Kollegen (optional, ohne Namen von Kindern)<textarea id="ep-hinweise" maxlength="1200" style="width:100%;min-height:80px;resize:vertical" placeholder="z. B. Fehlzeiten tragen wir in WebUntis ein. Fragen gern an die IServ-Admins."></textarea></label></div>
      <div class="guard" id="ep-guard" hidden></div>
      <div class="actions"><button class="btn primary" id="ep-los">Schulpaket speichern</button><button class="btn ghost" id="p-close">Schließen</button><span class="toast" id="ep-toast" role="status"></span></div></div>`;
    $("#p-close").addEventListener("click", () => slot.innerHTML = "");
    $("#ep-los").addEventListener("click", () => {
      const h = $("#ep-hinweise").value.trim();
      if (h && nameVerdacht(h)) { const g = $("#ep-guard"); g.hidden = false; g.textContent = "Steht in den Hinweisen ein Name? Bitte ohne Namen schreiben."; return; }
      p.hinweise = h;
      const name = "schulpaket-" + ((p.schule || "schule").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "schule") + ".json";
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(p, null, 2)], { type: "application/json" })); a.download = name;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      $("#ep-toast").textContent = "Gespeichert als " + name + " (Ordner Downloads).";
    });
    $("#ep-hinweise").focus();
  }).catch(e => meldung("Das Schulpaket ließ sich nicht zusammenstellen: " + ((e && e.message) || e), true));
}

/* ---------- Datenordner: neu anlegen, Einstellungen gezielt ergänzen ---------- */
async function datei(dir, pfad, text) {
  const teile = pfad.split("/"); let d = dir;
  for (const t of teile.slice(0, -1)) d = await d.getDirectoryHandle(t, { create: true });
  if (text === null) return;
  if (await existiert(d, teile[teile.length - 1])) return;   // nie überschreiben
  await schreibe(d, teile[teile.length - 1], text);
}
function einstText(p, sd) {
  const zeilen = [
    `  schule: ${JSON.stringify([p && p.schule, p && p.bundesland].filter(Boolean).join(", "))},`,
    `  datenordner: "",`,
    `  schuelerdaten_freigabe: "offen",`,
    `  lerngruppen: [],`,
    `  schuelerdaten: ${JSON.stringify(sd || "")},`,
    `  claude: "web",`,
    `  favoriten: ["pruefung", "eltern", "woche", "pseudonymisierer"],`
  ];
  if (p && p.klassenbuch) zeilen.push(`  klassenbuch: ${JSON.stringify(p.klassenbuch)},`);
  if (p && p.adressen && p.adressen.iserv) zeilen.push(`  iserv: ${JSON.stringify(p.adressen.iserv)},`);
  if (p && p.adressen && p.adressen.webuntis) zeilen.push(`  webuntis: ${JSON.stringify(p.adressen.webuntis)},`);
  if (p && p.adressen && p.adressen.leb) zeilen.push(`  leb: { adresse: ${JSON.stringify(p.adressen.leb)}, ziele: {} },`);
  if (p && p.ferien && p.ferien.length) zeilen.push(`  ferien: ${JSON.stringify(p.ferien)},`);
  return `/* schulassistenz · Meine Einstellungen für die Startseite
   Angelegt von der geführten Einrichtung am ${heuteDE()}. Diese Datei gehört dir und wird bei Updates nie ersetzt.
   Mehr Möglichkeiten: siehe meine-einstellungen-vorlage.js. Keine Schülernamen eintragen. */
window.SA_EINSTELLUNGEN = {
${zeilen.join("\n")}
};

window.SA_MEINE_KACHELN = [];
`;
}
const profilText = p => `# Schulprofil (Grundgerüst der geführten Einrichtung, ${heuteDE()})
# Die KI ergänzt den Rest, wenn du schreibst: „Richte schulassistenz ein.“

schule:
  schule: ${p && p.schule ? p.schule : ""}
  bundesland: ${p && p.bundesland ? p.bundesland : ""}

regeln:
  ki_freigabe_schulleitung: offen   # offen | erteilt | nicht erteilt
  loeschfrist_monate: 12
`;
async function datenordnerAnlegen(status) {
  let h;
  try { h = await window.showDirectoryPicker({ id: "schulassistenz", mode: "readwrite" }); }
  catch (e) { if (e && e.name === "AbortError") { status("Kein Ordner gewählt. Du kannst es jederzeit noch einmal versuchen."); return; } throw e; }
  // Ein leerer Ordner oder einer namens „schulassistenz“ wird selbst der Datenordner, sonst entsteht darin „schulassistenz“
  // Liegt im gewählten Ordner schon ein Datenordner (profil/ oder werkzeuge/), wird er selbst verbunden, egal wie er heißt
  const istDaten = async d => await existiert(d, "profil") || await existiert(d, "werkzeuge");
  let leer = true; for await (const _ of h.values()) { leer = false; break; }
  const ziel = leer || /^schulassistenz$/i.test(h.name) || await istDaten(h) ? h : await h.getDirectoryHandle("schulassistenz", { create: true });
  const p = store.get("schulpaket", null);
  const vorhanden = await istDaten(ziel);
  if (!vorhanden) {
    await datei(ziel, "profil/profil.md", profilText(p));
    await datei(ziel, "werkzeuge/startseite/meine-einstellungen.js", einstText(p, ""));
    for (const o of ["planung", "lerngruppen", "kuerzellisten", "ausgaben", "material"]) await ziel.getDirectoryHandle(o, { create: true });
  }
  if (p) await datei(ziel, "profil/schulpaket.json", JSON.stringify(p, null, 2));
  await IDB.set("datenordner", ziel);
  const z = zustand(); z.schritt = 2; merken(z);
  status(vorhanden
    ? "In „" + ziel.name + "“ liegt schon ein Datenordner. Er ist jetzt verbunden, nichts wurde überschrieben. Die Seite lädt gleich einmal neu …"
    : "Datenordner „" + ziel.name + "“ ist angelegt. Die Seite lädt einmal neu …");
  setTimeout(() => { location.hash = "#einrichten/3"; location.reload(); }, vorhanden ? 3500 : 900);
}
/* Ergänzt Schlüssel in meine-einstellungen.js (vorher einmalige Sicherungskopie). Nur einfache Zeilen „schluessel: …,“. */
async function einstErgaenzen(werte) {
  const root = await schreibRecht();
  const ws = await (await root.getDirectoryHandle("werkzeuge", { create: true })).getDirectoryHandle("startseite", { create: true });
  let alt = "";
  try { alt = await (await (await ws.getFileHandle("meine-einstellungen.js")).getFile()).text(); } catch (e) { alt = einstText(store.get("schulpaket", null), ""); }
  if (!(await existiert(ws, "meine-einstellungen.vor-einrichtung.js"))) await schreibe(ws, "meine-einstellungen.vor-einrichtung.js", alt);
  let neu = alt;
  for (const [k, v] of Object.entries(werte)) {
    const zeile = `  ${k}: ${JSON.stringify(v)},`;
    const irgendwo = new RegExp("(^|[\\s{,])[\"'`]?" + k + "[\"'`]?[ \\t]*:", "m");
    const re = new RegExp("^[ \\t]*" + k + "[ \\t]*:[ \\t]*(\"[^\"\\n]*\"|'[^'\\n]*'|true|false|-?\\d+)[ \\t]*,?[ \\t]*(//.*)?$", "m");
    if (re.test(neu)) neu = neu.replace(re, zeile + " // geändert von der Einrichtung am " + heuteDE());
    else if (irgendwo.test(neu.replace(/^[ \t]*\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, ""))) throw new Error("In meine-einstellungen.js steht „" + k + "“ schon, aber in einer Form, die die Einrichtung nicht sicher ändern kann. Es wurde nichts geändert. Trag dort bitte selbst ein: „" + k + ": " + JSON.stringify(v) + ",“");
    else if (/window\.SA_EINSTELLUNGEN\s*=\s*\{/.test(neu)) neu = neu.replace(/(window\.SA_EINSTELLUNGEN\s*=\s*\{[^\n]*\n)/, `$1${zeile} // ergänzt von der Einrichtung am ${heuteDE()}\n`);
    else throw new Error("meine-einstellungen.js hat einen unbekannten Aufbau. Bitte die KI bitten, „" + k + "“ einzutragen.");
  }
  const probe = window.saEinstellungenLesen ? window.saEinstellungenLesen(neu) : { werte: { SA_EINSTELLUNGEN: {} } };
  if (!probe.werte || !probe.werte.SA_EINSTELLUNGEN) throw new Error("Die Änderung würde meine-einstellungen.js unlesbar machen. Es wurde nichts gespeichert.");
  if (window.saEinstellungenLesen) for (const [k, v] of Object.entries(werte)) {
    if (JSON.stringify(probe.werte.SA_EINSTELLUNGEN[k]) !== JSON.stringify(v)) throw new Error("„" + k + "“ ließ sich in meine-einstellungen.js nicht eindeutig eintragen. Es wurde nichts gespeichert. Trag dort bitte selbst ein: „" + k + ": " + JSON.stringify(v) + ",“");
  }
  await schreibe(ws, "meine-einstellungen.js", neu);
}
async function freigabeEintragen() {
  const root = await schreibRecht();
  const pd = await root.getDirectoryHandle("profil", { create: true });
  let t = ""; try { t = await (await (await pd.getFileHandle("profil.md")).getFile()).text(); } catch (e) { t = profilText(store.get("schulpaket", null)); }
  const re = /^([ \t]*ki_freigabe_schulleitung:[ \t]*)[^\n#]*/m;
  t = re.test(t) ? t.replace(re, `$1erteilt `) : t.replace(/\s*$/, "\n\nregeln:\n  ki_freigabe_schulleitung: erteilt\n");
  if (!/ki_freigabe_datum:/.test(t)) t = t.replace(/^([ \t]*)ki_freigabe_schulleitung:[^\n]*$/m, m => m + `\n${m.match(/^[ \t]*/)[0]}ki_freigabe_datum: ${heuteISO()}   # eingetragen in der geführten Einrichtung`);
  await schreibe(pd, "profil.md", t);
}

/* ---------- Lerngruppen aus dem WebUntis-Stundenplan vorschlagen ---------- */
let kurse = null, kurseFehler = "";
async function kurseHolen() {
  const o = bestaetigt("webuntis"); if (!o || o === "-") { kurse = []; return; }
  const r = await sende({ cmd: "wu-direkt", host: o, teile: ["stundenplan"] });
  if (!r || !r.ok || !r.daten || !r.daten.stundenplan) { kurseFehler = (r && r.ok && r.fehler && r.fehler.stundenplan) || (r && !r.ok && r.fehler) || "WebUntis konnte nicht gelesen werden."; kurse = []; return; }
  const m = new Map();
  for (const x of r.daten.stundenplan) {
    // Nur regulärer Unterricht: Vertretungen, Zusatz- und Entfallstunden sind keine eigenen Lerngruppen
    if (!/^NORMAL_TEACHING_PERIOD$/i.test(x.art || "") || !x.fach || x.geaendert || /^(CANCELL?ED|CHANGED|SUBSTITUTION|ADDITIONAL)$/i.test(x.status || "")) continue;
    const alle = String(x.klasse || "").split(/,\s*/).filter(Boolean);
    const jgs = [...new Set(alle.map(c => (c.match(/^\d{1,2}/) || [""])[0]))];
    // Mehrere Klassen (Kurs, WPK): gemeinsamer Jahrgang statt der ersten Klasse
    const kl = alle.length <= 1 ? (alle[0] || "") : (jgs.length === 1 && jgs[0] ? jgs[0] : alle[0]);
    const k = (alle.join(",") + "|" + x.fach).toLowerCase(); const v = m.get(k) || { klasse: kl, fach: x.fach, n: 0, alle: alle.join(", "), mehrere: alle.length > 1 }; v.n++; m.set(k, v);
  }
  const ids = new Set();
  kurse = [...m.values()].filter(v => v.n >= 2).sort((a, b) => b.n - a.n || a.mehrere - b.mehrere).slice(0, 16).map(v => {
    let id = [v.klasse, v.fach].filter(Boolean).join("-").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 30);
    // Gleicher Vorschlag zweimal (z. B. „10d Mathe“ als Klasse und als Kurs mit 11a): Zahl anhängen
    for (let i = 2; ids.has(id); i++) id = id.replace(/-\d+$/, "").slice(0, 27) + "-" + i;
    ids.add(id);
    return { ...v, id, jg: (v.klasse.match(/\d{1,2}/) || [""])[0], kurs: v.alle ? (v.alle.includes(",") ? "Kurs " + v.alle : "Klasse " + v.alle) : "" };
  });
}

/* Technische Fehler in Alltagssprache (eigene Meldungen der Einrichtung bleiben, wie sie sind) */
function klartext(e) {
  const t = String((e && e.message) || e || "");
  if (/sudo_php|\b5\d\d\b|internal server|service unavailable|bad gateway/i.test(t)) return "IServ hat gerade eine Störung beim Dateizugriff.";
  if (/failed to fetch|networkerror|network error|load failed|err_|timeout|zeitüberschreitung/i.test(t)) return "Der Server ist gerade nicht erreichbar. Prüfe die Internetverbindung oder versuch es gleich noch einmal.";
  if (/notallowed|permission|securityerror/i.test(t)) return "Der Browser hat den Zugriff nicht erlaubt. Bitte beim nächsten Versuch „Erlauben“ bzw. „Änderungen speichern“ wählen.";
  if (/quota|no space|kein speicher/i.test(t)) return "Auf dem Laufwerk ist kein Platz mehr frei.";
  if (!t || /^(TypeError|Error|DOMException)\b|undefined|null|is not a function|[{}<>]/.test(t)) return "Das hat nicht geklappt.";
  return /[.!?“]$/.test(t) ? t : t + ".";
}
let sdNachAnmeldung = false;
if (window.chrome && chrome.runtime && chrome.runtime.onMessage) chrome.runtime.onMessage.addListener(m => {
  if (m && m.cmd === "dav-angemeldet" && sdNachAnmeldung && S_ansicht()) { const b = sec.querySelector("#ei-sd"); if (b) b.click(); }
});

/* ---------- Ansicht ---------- */
let status = "", statusFehler = false;
const setStatus = (t, f) => { status = t; statusFehler = !!f; const s = sec.querySelector("#ei-status"); if (s) { s.textContent = t; s.classList.toggle("fehler", !!f); } };
function schrittOk(id) {
  const z = zustand();
  if (id === "schule") return !!store.get("schulpaket", null) || !!z.erledigt.schule;
  if (id === "anmelden") return ["iserv", "webuntis"].every(t => bestaetigt(t)) && !!bestaetigt("leb");
  if (id === "ablage") return ordner.zustand === "an" && (sdExtern() || z.erledigt.sdLokal);
  if (id === "helfer") return !!z.erledigt.helfer;
  if (id === "gruppen") return (ordner.gruppen || []).length > 0;
  return false;
}
function zeile(st, titel, text, aktionen) {
  const z = { ok: ["✓", "erledigt"], warn: ["!", "fehlt noch"], offen: ["○", "offen"] }[st];
  return `<div class="ei-zeile"><span class="ei-st ${st}" aria-label="${z[1]}" title="${z[1]}">${z[0]}</span><div><b>${titel}</b><p class="note">${text}</p>${aktionen ? `<div class="actions">${aktionen}</div>` : ""}</div></div>`;
}
let nr = 0;
async function zeigen(schritt) {
  const z = zustand();
  if (schritt != null && /^\d$/.test(String(schritt))) { z.schritt = Math.max(0, Math.min(4, +schritt - 1)); merken(z); }
  nr = z.schritt;
  await lsSet({ saEinrTour: { an: true, zeit: Date.now(), zu: [], klein: false } });
  await erkanntLesen();
  zeichnen();
  if (nr === 1) { anmeldungPruefen("iserv"); anmeldungPruefen("webuntis"); }
  if (nr === 4 && kurse === null) { kurseHolen().then(() => { if (S_ansicht()) zeichnen(); }); }
}
function zeichnen() {
  if (!S_ansicht()) { tippWeg(); return; }
  const z = zustand(); const s = SCHRITTE[nr];
  let h = `<p class="ei-pfad"><a href="#einstellungen">Einrichtung &amp; Daten</a> › Geführte Einrichtung › Schritt ${nr + 1} von 5: ${esc(s.titel)}</p>
  <div class="ei-kopf"><h2>Geführte Einrichtung</h2><span class="sp"></span>
    <label class="ei-schalter" style="padding:0" title="Sprechblasen, die auf den nächsten Knopf zeigen"><input type="checkbox" id="ei-tipps"${z.tipps ? " checked" : ""}><span>Tipps zeigen</span></label>
    <button class="btn ghost small" id="ei-zu" title="Einrichtung schließen; alles bleibt gespeichert (über ⚙ geht es weiter)">Schließen ✕</button></div>
  <ol class="ei-schritte" aria-label="Schritte">${SCHRITTE.map((x, i) => `<li><button data-i="${i}" class="${schrittOk(x.id) ? "ok" : ""}"${i === nr ? ' aria-current="step"' : ""}><span class="nr" aria-hidden="true">${schrittOk(x.id) ? "✓" : i + 1}</span><span>${esc(x.titel)}<small>${schrittOk(x.id) ? "erledigt" : esc(x.kurz)}</small></span></button></li>`).join("")}</ol>
  <section class="ei-karte" aria-labelledby="ei-h"><h3 id="ei-h">${nr + 1}. ${esc(s.titel)}</h3>${inhalt(s.id)}</section>
  <p class="ei-status${statusFehler ? " fehler" : ""}" id="ei-status" role="status">${esc(status)}</p>
  <div class="ei-fuss">${nr > 0 ? `<button class="btn ghost" id="ei-zurueck" title="Vorheriger Schritt (Rücktaste des Browsers geht auch)">‹ Zurück</button>` : ""}<span class="sp"></span>
    ${nr < 4 ? `<button class="btn${schrittOk(s.id) ? " primary" : ""}" id="ei-weiter">${schrittOk(s.id) ? "Weiter ›" : "Überspringen ›"}</button>` : `<button class="btn primary" id="ei-fertig">Einrichtung abschließen</button>`}</div>`;
  tippWeg();
  sec.innerHTML = h;
  binden(s.id);
  const k = (id, f) => { const b = sec.querySelector(id); if (b) b.addEventListener("click", f); };
  sec.querySelectorAll(".ei-schritte button").forEach(b => b.addEventListener("click", () => geh(+b.dataset.i)));
  k("#ei-zurueck", () => geh(nr - 1));
  k("#ei-weiter", () => { if (!schrittOk(s.id)) { const z2 = zustand(); z2.erledigt["ueber-" + s.id] = true; merken(z2); } geh(nr + 1); });
  k("#ei-fertig", abschliessen);
  k("#ei-zu", schliessen);
  sec.querySelector("#ei-tipps").addEventListener("change", e => { const z2 = zustand(); z2.tipps = e.target.checked; merken(z2); zeichnen(); });
  // Tipp an den nächsten offenen Knopf (der erste mit data-tipp), sonst an „Weiter“
  setTimeout(() => {
    const ziel = sec.querySelector("[data-tipp]");
    if (ziel) tipp(ziel, ziel.dataset.tipp);
    else if (sec.querySelector("#ei-weiter.primary")) tipp(sec.querySelector("#ei-weiter"), "Dieser Schritt ist erledigt. <b>Weiter</b> führt zum nächsten.");
    else if (sec.querySelector("#ei-fertig") && schrittOk("gruppen")) tipp(sec.querySelector("#ei-fertig"), "Fast geschafft. <b>Einrichtung abschließen</b> bringt dich zu „Heute“.");
  }, 60);
}
function geh(i) { i = Math.max(0, Math.min(4, i)); const z = zustand(); z.schritt = i; merken(z); setStatus(""); location.hash = "#einrichten/" + (i + 1); }
async function schliessen() { tippWeg(); await lsSet({ saEinrTour: { an: false } }); location.hash = ordner.zustand === "an" ? "#einstellungen" : "#heute"; }
async function abschliessen() {
  const z = zustand(); z.fertig = true; z.fertigAm = heuteISO(); merken(z); tippWeg();
  await lsSet({ saEinrTour: { an: false } });
  meldung("Einrichtung abgeschlossen. Unter ⚙ › „Geführte Einrichtung“ kannst du jederzeit nachsehen oder etwas ändern.");
  location.hash = "#heute";
}

function inhalt(id) {
  const p = store.get("schulpaket", null);
  if (id === "schule") {
    return p ? `<p>Übernommen aus dem Schulpaket deiner Schule:</p>${paketAnzeige(p)}
      <div class="actions"><label class="btn ghost small">Anderes Schulpaket laden<input type="file" id="ei-datei" accept=".json,application/json" hidden></label><button class="btn ghost small" id="ei-paket-weg" title="Nur das Paket vergessen; übernommene Adressen bleiben">Schulpaket entfernen</button></div>`
      : `<p>Hat an deiner Schule schon jemand den Helfer eingerichtet? Dann gibt es dort ein <b>Schulpaket</b>: eine kleine Datei mit Adressen und Einstellungen eurer Schule, ohne Namen. Mit ihr musst du fast nichts eintippen.</p>
      <div class="ei-drop" id="ei-drop">Schulpaket (schulpaket-….json) hierher ziehen oder <label class="btn small" data-tipp="Hast du ein <b>Schulpaket</b> bekommen (z. B. per Mail oder im IServ-Gruppenordner)? Hier auswählen. Sonst unten <b>Überspringen</b>.">auswählen<input type="file" id="ei-datei" accept=".json,application/json" hidden></label></div>
      <div id="ei-vorschau"></div>
      <p class="note">Kein Schulpaket? Einfach überspringen: Der Helfer erkennt die Adressen im nächsten Schritt selbst. Bist du die oder der Erste an deiner Schule, kannst du am Ende ein Schulpaket für die anderen erstellen.</p>`;
  }
  if (id === "anmelden") {
    let h = `<p>Öffne die Seiten deiner Schule und melde dich an wie immer. Der Helfer erkennt die Adresse selbst und fragt einmal nach, ob sie stimmt. Passwörter sieht und speichert er nie.</p>`;
    let tippGesetzt = false;
    for (const typ of ["iserv", "webuntis", "leb"]) {
      const d = DIENST[typ], b = bestaetigt(typ), e = erkannt[typ], an = angemeldet[typ] || "";
      const tp = txt => tippGesetzt ? "" : (tippGesetzt = true, ` data-tipp="${esc(txt)}"`);
      if (b === "-") { h += zeile("ok", d.name, `Nutzt du nicht. <button class="linkbtn" data-nutze="${typ}">Doch nutzen</button>`); continue; }
      if (b) {
        const st = typ === "leb" ? (an === "ja" ? "ok" : "offen") : an === "ja" ? "ok" : an === "nein" ? "warn" : an.startsWith("fehler") ? "warn" : "offen";
        const text = `Adresse: <span class="mono">${esc(b)}</span>. ${an === "ja" ? "Angemeldet." : an === "nein" ? "In diesem Browser nicht angemeldet." : an.startsWith("fehler") ? esc(an.slice(7)) : typ === "leb" ? "Anmelden brauchst du erst, wenn du LEB-online nutzt." : "Prüfe Anmeldung …"} Für ${esc(d.was)}.`;
        h += zeile(st, d.name, text, `${an !== "ja" ? `<button class="btn small primary" data-oeffnen="${typ}"${tp(`Öffne ${d.name} und melde dich an. Danach kommst du über den Hinweis unten rechts hierher zurück.`)}>Öffnen und anmelden</button>` : `<button class="btn small ghost" data-oeffnen="${typ}">Öffnen</button>`}${typ !== "leb" ? `<button class="btn small ghost" data-pruefen="${typ}">Erneut prüfen</button>` : ""}<button class="btn small ghost" data-aendern="${typ}">Andere Adresse</button>`);
        continue;
      }
      if (e) {
        h += zeile("warn", d.name, `Erkannt: <span class="mono">${esc(e)}</span>. Ist das die Seite deiner Schule?`, `<button class="btn small primary" data-stimmt="${typ}" data-o="${esc(e)}"${tp(`Der Helfer hat ${d.name} erkannt. Stimmt die Adresse, klick <b>Stimmt</b>.`)}>Stimmt</button><button class="btn small ghost" data-aendern="${typ}">Nein, andere Adresse</button>`);
        continue;
      }
      h += zeile("offen", d.name, `Noch nicht erkannt. ${typ === "webuntis" ? "Öffne WebUntis und such deine Schule, oder trag die Adresse ein." : `Öffne ${d.name} wie gewohnt (z. B. über dein Lesezeichen) in einem neuen Tab, oder trag die Adresse ein.`}`,
        `${typ === "webuntis" ? `<button class="btn small primary" data-wusuche="1"${tp("Hier öffnet sich WebUntis. Such deine Schule und melde dich an; der Helfer merkt sich die Adresse.")}>WebUntis öffnen</button>` : ""}<input type="url" data-adr="${typ}" placeholder="${typ === "webuntis" ? "https://deine-schule.webuntis.com" : "https://deine-schule.de"}" aria-label="Adresse von ${d.name}"${typ !== "webuntis" ? tp(`Kennst du die Adresse von ${d.name}? Hier eintragen und Enter drücken. Oder ${d.name} einfach in einem neuen Tab öffnen.`) : ""}><button class="btn small" data-adr-ok="${typ}">Übernehmen</button><button class="btn small ghost" data-nicht="${typ}">Nutzen wir nicht</button>`);
    }
    return h + `<p class="note">Die Adressen gelten nur in diesem Browser. Auf einem weiteren PC übernimmt „Einstellungen mitnehmen“ sie mit einem Klick.</p>`;
  }
  if (id === "ablage") {
    let h = "";
    const oz = ordner.zustand;
    if (oz === "an") h += zeile("ok", "Datenordner", `Verbunden${E.datenordner ? ": <span class=\"mono\">" + esc(E.datenordner) + "</span>" : ""}. Hier liegen Profil, Planung und Einstellungen, keine Schülerdaten.`);
    else if (oz === "erlauben") h += zeile("warn", "Datenordner", "Der Browser fragt nach dem Zugriff.", `<button class="btn small primary" id="ei-erlauben" data-tipp="Der Browser fragt einmal je Sitzung nach dem Zugriff auf deinen Datenordner. Hier klicken und <b>Zulassen</b> wählen.">Zugriff erlauben</button>`);
    else if (oz === "nicht") h += zeile("warn", "Datenordner", "Dieser Browser kann keine Ordner öffnen. Bitte Chrome oder Edge verwenden.");
    else h += zeile("offen", "Datenordner", (window.SA_MAC ? "Ein Ordner nur für schulassistenz, z. B. in Dokumente unter „Schule“ (OneDrive geht auch). Im Auswahlfenster hilft ⌘⇧G: Pfad einfügen, Enter. Gibt es ihn schon" : "Ein Ordner nur für schulassistenz, z. B. in OneDrive unter „Schule“. Gibt es ihn schon") + " (die KI hat ihn angelegt oder er kommt von deinem anderen PC), wähle ihn. Sonst legt der Helfer ihn mit allen Unterordnern an.",
      `<button class="btn small primary" id="ei-neu" data-tipp="Noch keinen Datenordner? Klick hier und wähle einen Ort, z. B. ${window.SA_MAC ? "Dokumente" : "OneDrive"} › Schule. Der Helfer legt darin den Ordner <b>schulassistenz</b> an.">Neu anlegen</button><button class="btn small" id="ei-waehlen">Vorhandenen wählen</button>`);
    if (oz === "an") {
      const fg = freigabe();
      h += zeile(fg === "erteilt" ? "ok" : "warn", "Zustimmung der Schulleitung", fg === "erteilt" ? "Eingetragen. Lernstandsakten und Kürzellisten sind möglich." : "Lernstandsakten mit Kürzeln gibt es erst, wenn die Schulleitung zugestimmt hat. Die KI erstellt dir dafür eine kurze Checkliste.",
        fg === "erteilt" ? "" : `<label class="ei-schalter" style="padding:0" data-tipp="Hat deine Schulleitung zugestimmt? Dann Haken setzen und <b>Eintragen</b>. Noch nicht? Die KI erstellt dir eine Checkliste fürs Gespräch; bis dahin geht alles ohne Schülerdaten."><input type="checkbox" id="ei-fg"><span>Die Schulleitung hat zugestimmt</span></label><button class="btn small" id="ei-fg-los" disabled>Eintragen</button><a class="btn small ghost" target="_blank" rel="noopener" href="${esc(claudeUrl("Erstelle die Datenschutz-Checkliste für die Schulleitung (schulassistenz)."))}" title="Öffnet die KI in einem neuen Tab (braucht das Plugin)">Checkliste von der KI</a>`);
      const is = bestaetigt("iserv"), p = store.get("schulpaket", null), z = zustand();
      if (sdExtern()) h += zeile(sdZustand === "an" ? "ok" : "warn", "Schülerdaten", `Liegen in ${esc(sdPfad(""))}.${sdZustand === "an" ? "" : sdZustand === "anmelden" ? " Bitte einmal bei IServ anmelden." : ""}`, sdZustand === "anmelden" ? `<button class="btn small primary" id="ei-sd-anmelden">Bei IServ anmelden</button>` : "");
      else if (z.erledigt.sdLokal) h += zeile("ok", "Schülerdaten", "Bleiben im Datenordner.", `<button class="btn small ghost" id="ei-sd-doch">Doch auf IServ</button>`);
      else if (is && is !== "-") h += zeile("offen", "Schülerdaten auf IServ", `Akten und Kürzellisten liegen am besten auf dem Schulserver, in „Eigene“ im Ordner „${esc((p && p.schuelerdaten_ordner) || "schulassistenz-daten")}“. Sie brauchen nur wenige KB. Der Helfer legt den Ordner an und verschlüsselt eine Sicherungskopie im Datenordner.`,
        `<button class="btn small primary" id="ei-sd" data-tipp="Hier legt der Helfer den Ordner für Akten und Kürzellisten auf IServ an. Du musst dafür bei IServ angemeldet sein.">Ordner auf IServ anlegen</button><button class="btn small ghost" id="ei-sd-lokal">Im Datenordner lassen</button>`);
      else h += zeile("offen", "Schülerdaten", "Ohne IServ bleiben Akten und Kürzellisten im Datenordner. Die IServ-Adresse trägst du in Schritt 2 ein.", `<button class="btn small ghost" id="ei-sd-lokal">Im Datenordner lassen</button>`);
    }
    return h + `<p class="note">Sicherung und Notfall-Passwort richtet die Startseite ein, sobald Schülerdaten da sind; sie meldet sich dann oben.</p>`;
  }
  if (id === "helfer") {
    const z = zustand(), p = store.get("schulpaket", null) || { empfohlen: {} }, emp = p.empfohlen || {};
    const wd = store.get("wu-direkt", null), id_ = store.get("is-direkt", null);
    const vor = (gespeichert, k, empf) => gespeichert ? gespeichert[k] === true : z.erledigt.helfer ? false : (empf && empf.length ? empf.includes(k) : true);
    const box = (attr, an, name, text) => `<label class="ei-schalter"><input type="checkbox" ${attr}${an ? " checked" : ""}><span><b>${esc(name)}</b><br><span class="note">${esc(text)}</span></span></label>`;
    let h = `<p>Der Helfer liest über deine Anmeldung im Browser und zeigt das Ergebnis auf „Heute“. Hier ist vorgeschlagen, was er lesen soll. Schreiben (z. B. in WebUntis eintragen) bleibt aus; das schaltest du bei Bedarf unter ⚙ ein.</p>`;
    const wu = bestaetigt("webuntis"), is = bestaetigt("iserv"), leb = bestaetigt("leb");
    if (wu && wu !== "-") {
      h += `<div class="ei-gruppe"><h4>WebUntis</h4>` + box('data-plan="1"', store.get("plan-quelle", "") === "webuntis" || (!z.erledigt.helfer && !store.get("ical", "") && emp.stundenplan !== false), "Stundenplan", store.get("ical", "") ? "Liest deinen Stundenplan aus WebUntis. Du hast schon einen iCal-Link; der gilt weiter, solange er eingetragen ist." : "Deine Stunden für die Wochenansicht, ohne persönlichen iCal-Link.")
        + (window.saUntis ? saUntis.teile.map(t => box(`data-wu="${t.id}"`, vor(wd, t.id, emp.webuntis), t.name, t.text)).join("") : "") + `</div>`;
    }
    if (is && is !== "-" && window.saIservDirekt) h += `<div class="ei-gruppe"><h4>IServ</h4>` + saIservDirekt.teile.map(t => box(`data-is="${t.id}"`, vor(id_, t.id, emp.iserv), t.name, t.text)).join("") + `</div>`;
    if (leb && leb !== "-" && typeof ileSchalten === "function") h += `<div class="ei-gruppe"><h4>LEB-online</h4>` + box('data-ile="1"', typeof ileAn === "function" && ileAn(), "ILE PLUS (Testphase)", "Einträge der Live-Beobachtung zusätzlich nach ILE PLUS vorschlagen; der Helfer füllt die Formulare vor, speichern tust du selbst. Anfangs aus.") + `<p class="note">Noten nach LEB-online bereitlegen geht immer über „Nach LEB-online“ in der Notenübersicht; gespeichert wird nur von dir.</p></div>`;
    if (!(wu && wu !== "-") && !(is && is !== "-")) h += `<p class="note">Noch keine Adresse von IServ oder WebUntis. <button class="linkbtn" id="ei-zu-2">Zurück zu Schritt 2</button></p>`;
    return h + `<div class="actions"><button class="btn primary" id="ei-helfer-los" data-tipp="Haken setzen oder entfernen, dann <b>Übernehmen</b>. Später änderbar unter ⚙.">Übernehmen</button>${z.erledigt.helfer ? `<span class="note">Gespeichert.</span>` : ""}</div>`;
  }
  if (id === "gruppen") {
    if (ordner.zustand !== "an") return `<p>Lerngruppen liegen im Datenordner. Verbinde ihn zuerst in Schritt 3.</p><div class="actions"><button class="btn primary" id="ei-zu-3" data-tipp="Erst der Datenordner, dann die Lerngruppen.">Zu Schritt 3</button></div>`;
    if (freigabe() !== "erteilt") return `<p>Lernstandsakten und Kürzellisten gibt es erst, wenn die Schulleitung zugestimmt hat (Schritt 3). Bis dahin kannst du alles ohne Schülerdaten nutzen: planen, Material, Prüfungen entwerfen, Wochenplanung.</p><div class="actions"><button class="btn ghost" id="ei-zu-3">Zu Schritt 3</button></div>`;
    let h = "";
    const da = new Set((ordner.gruppen || []).map(g => g.id));
    if (kurse === null) h += `<p class="note">Lese deine Kurse aus dem WebUntis-Stundenplan …</p>`;
    else if (kurse.length) {
      h += `<p>Aus deinem WebUntis-Stundenplan. Je Kurs eine Lerngruppe mit einer Akte je Kind; die Zahl der Kinder trägst du im nächsten Fenster ein. Die Namen trägst du danach selbst ein, sie gehen nie an die KI.</p>`;
      let tg = false;
      for (const k of kurse) {
        const ist = da.has(k.id);
        h += zeile(ist ? "ok" : "offen", esc([k.mehrere ? (/^\d+$/.test(k.klasse) ? "Jg. " + k.klasse : k.klasse + " +" + (k.alle.split(", ").length - 1)) : k.klasse, k.fach].filter(Boolean).join(" · ")), `${k.n} Stunden in 5 Wochen${k.mehrere ? " · Klassen " + esc(k.alle) : ""}${ist ? ` · Lerngruppe „${esc(k.id)}“ ist angelegt.` : ` · Vorschlag: „${esc(k.id)}“`}`,
          ist ? "" : `<button class="btn small${tg ? "" : " primary"}" data-kurs="${esc(k.id)}"${tg ? "" : ` data-tipp="Klick auf <b>Anlegen …</b>: Kurzname, Fach und Klasse sind schon eingetragen. Du ergänzt nur die Zahl der Kinder."`}>Anlegen …</button>`);
        tg = true;
      }
    } else h += `<p>${kurseFehler ? "Aus WebUntis kamen keine Kurse: " + esc(klartext(kurseFehler)) + " " : ""}Lege deine Lerngruppen einzeln an, z. B. „9b-bio“.</p>`;
    h += `<div class="actions"><button class="btn${kurse && kurse.length ? " ghost" : " primary"}" id="ei-ng"${kurse && kurse.length ? "" : ' data-tipp="Lege deine erste Lerngruppe an."'}>Andere Lerngruppe anlegen</button>${kurse && kurse.length ? "" : ""}</div>`;
    const mk = window.saKlasse && saKlasse.meine && saKlasse.meine();
    h += zeile(mk ? "ok" : "offen", "Eigene Klasse (Klassenleitung oder Tutor)", mk ? `Deine Klasse: ${esc(mk.id)}.` : "Nur wenn du eine Klasse leitest: Dann laufen Fehlzeiten und Fehltage über die ganze Klasse.", mk ? "" : `<button class="btn small ghost" id="ei-klasse">Klasse festlegen</button>`);
    h += `<div class="ei-karte ei-start" style="margin-top:14px"><h3>Für dein Kollegium</h3><p>Bist du die oder der Erste an deiner Schule? Erstelle ein Schulpaket. Wer danach einrichtet, muss keine Adressen mehr eintippen.</p><div class="actions"><button class="btn small" id="ei-paket">Schulpaket erstellen</button></div></div>`;
    return h;
  }
  return "";
}

function binden(id) {
  const k = (sel, f) => { const b = sec.querySelector(sel); if (b) b.addEventListener("click", f); };
  const fehler = e => setStatus(klartext(e), true);
  if (id === "schule") {
    const nimm = async f => {
      try {
        if (f.size > 200000) throw new Error("Die Datei ist zu groß für ein Schulpaket.");
        const p = paketPruefen(await f.text());
        const v = sec.querySelector("#ei-vorschau") || sec.querySelector(".ei-karte");
        const box = document.createElement("div"); box.className = "hw"; box.style.display = "block";
        box.innerHTML = `<p><b>Schulpaket gefunden.</b> Das wird übernommen:</p>${paketAnzeige(p)}<div class="actions"><button class="btn primary small" id="ei-paket-ok">Übernehmen</button><button class="btn ghost small" id="ei-paket-nein">Abbrechen</button></div>`;
        if (sec.querySelector("#ei-vorschau")) v.replaceChildren(box); else v.appendChild(box);
        box.querySelector("#ei-paket-ok").addEventListener("click", () => { paketUebernehmen(p); setStatus("Schulpaket übernommen."); zeichnen(); });
        box.querySelector("#ei-paket-nein").addEventListener("click", () => box.remove());
        tipp(box.querySelector("#ei-paket-ok"), "Passt alles? Dann <b>Übernehmen</b>.");
      } catch (e) { fehler(e); }
    };
    const inp = sec.querySelector("#ei-datei"); if (inp) inp.addEventListener("change", e => { if (e.target.files[0]) nimm(e.target.files[0]); e.target.value = ""; });
    const dz = sec.querySelector("#ei-drop");
    if (dz) { dz.addEventListener("dragover", e => { e.preventDefault(); dz.classList.add("ueber"); }); dz.addEventListener("dragleave", () => dz.classList.remove("ueber")); dz.addEventListener("drop", e => { e.preventDefault(); dz.classList.remove("ueber"); const f = e.dataTransfer.files[0]; if (f) nimm(f); }); }
    const weg = sec.querySelector("#ei-paket-weg"); if (weg) zweimalE(weg, () => { store.set("schulpaket", null); setStatus("Schulpaket entfernt. Die übernommenen Adressen bleiben."); zeichnen(); }, "Wirklich entfernen?");
  }
  if (id === "anmelden") {
    sec.querySelectorAll("[data-stimmt]").forEach(b => b.addEventListener("click", () => { bestaetigen(b.dataset.stimmt, b.dataset.o); setStatus(DIENST[b.dataset.stimmt].name + ": Adresse gespeichert."); anmeldungPruefen(b.dataset.stimmt); zeichnen(); }));
    sec.querySelectorAll("[data-aendern]").forEach(b => b.addEventListener("click", () => { const t = b.dataset.aendern; store.set(DIENST[t].key, ""); erkannt[t] = ""; angemeldet[t] = ""; zeichnen(); const f = sec.querySelector(`[data-adr="${t}"]`); if (f) f.focus(); }));
    sec.querySelectorAll("[data-nicht]").forEach(b => b.addEventListener("click", () => { bestaetigen(b.dataset.nicht, "-"); zeichnen(); }));
    sec.querySelectorAll("[data-nutze]").forEach(b => b.addEventListener("click", () => { store.set(DIENST[b.dataset.nutze].key, ""); zeichnen(); }));
    sec.querySelectorAll("[data-pruefen]").forEach(b => b.addEventListener("click", () => { angemeldet[b.dataset.pruefen] = ""; zeichnen(); anmeldungPruefen(b.dataset.pruefen); }));
    const uebern = t => { const f = sec.querySelector(`[data-adr="${t}"]`); const o = ursprung(f && f.value, t); if (!o) { setStatus(t === "webuntis" ? "Bitte die Adresse so eintragen: https://deine-schule.webuntis.com" : "Bitte die Adresse so eintragen: https://deine-schule.de", true); if (f) f.focus(); return; } bestaetigen(t, o); setStatus(DIENST[t].name + ": Adresse gespeichert."); anmeldungPruefen(t); zeichnen(); };
    sec.querySelectorAll("[data-adr-ok]").forEach(b => b.addEventListener("click", () => uebern(b.dataset.adrOk)));
    sec.querySelectorAll("[data-adr]").forEach(f => f.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); uebern(f.dataset.adr); } }));
    sec.querySelectorAll("[data-oeffnen]").forEach(b => b.addEventListener("click", () => { const t = b.dataset.oeffnen; angemeldet[t] = ""; sende(t === "leb" ? { cmd: "leb-zeigen" } : { cmd: "tab", url: bestaetigt(t) + DIENST[t].start }); setStatus(t === "leb" ? "LEB-online ist geöffnet. Nach dem Anmelden hierher zurückkommen; der Haken erscheint dann von selbst." : "In einem neuen Tab geöffnet. Nach dem Anmelden hierher zurückkommen; der Haken erscheint dann von selbst."); }));
    k("[data-wusuche]", () => { sende({ cmd: "tab", url: "https://webuntis.com/" }); setStatus("WebUntis ist in einem neuen Tab offen. Such deine Schule, melde dich an und komm dann hierher zurück."); });
  }
  if (id === "ablage") {
    k("#ei-neu", () => datenordnerAnlegen(t => setStatus(t)).catch(fehler));
    k("#ei-waehlen", async () => { try { await ordnerVerbinden(); zeichnen(); } catch (e) { fehler(e); } });
    k("#ei-erlauben", async () => { try { await ordnerStart(true); zeichnen(); } catch (e) { fehler(e); } });
    const fg = sec.querySelector("#ei-fg"); if (fg) fg.addEventListener("change", () => { sec.querySelector("#ei-fg-los").disabled = !fg.checked; });
    k("#ei-fg-los", async () => { try { await freigabeEintragen(); await ordnerLesen(ordnerHandle); renderOrdner(); setStatus("Zustimmung im Schulprofil eingetragen."); zeichnen(); } catch (e) { fehler(e); } });
    k("#ei-sd-lokal", () => { const z = zustand(); z.erledigt.sdLokal = true; merken(z); zeichnen(); });
    k("#ei-sd-doch", () => { const z = zustand(); delete z.erledigt.sdLokal; merken(z); zeichnen(); });
    k("#ei-sd-anmelden", () => sdVerbinden());
    k("#ei-sd", async () => {
      const is = bestaetigt("iserv"), p = store.get("schulpaket", null);
      const url = is + "/webdav/Files/" + encodeURIComponent((p && p.schuelerdaten_ordner) || "schulassistenz-daten");
      setStatus("Lege den Ordner auf IServ an …");
      try {
        try { await davRuf("liste", url + "/"); }
        catch (e) {
          if (e.anmelden) {
            // Der Dateizugriff braucht das eigene IServ-Anmeldefenster des Helfers; danach geht es von selbst weiter
            sdNachAnmeldung = true;
            try { await davRuf("anmelden", url + "/"); } catch (e2) { /* Fenster ging nicht auf: Hinweis unten reicht */ }
            setStatus("Für den Dateizugriff braucht IServ eine eigene Anmeldung. Melde dich im kleinen Fenster an (Benutzername und Passwort wie immer). Danach legt die Einrichtung den Ordner von selbst an.");
            return;
          }
          if (!e.fehlt) throw e; await davRuf("ordner", url + "/");
        }
        sdNachAnmeldung = false;
        await einstErgaenzen({ schuelerdaten: url });
        setStatus("Ordner auf IServ angelegt und eingetragen. Die Seite lädt einmal neu …");
        setTimeout(() => { location.hash = "#einrichten/3"; location.reload(); }, 900);
      } catch (e) { setStatus(klartext(e) + " Deine Daten sind nicht betroffen; du kannst es später noch einmal versuchen.", true); }
    });
  }
  if (id === "helfer") {
    k("#ei-zu-2", () => geh(1));
    k("#ei-helfer-los", async () => {
      const wd = Object.assign({}, store.get("wu-direkt", {}) || {}), isd = Object.assign({}, store.get("is-direkt", {}) || {});
      sec.querySelectorAll("[data-wu]").forEach(c => wd[c.dataset.wu] = c.checked);
      sec.querySelectorAll("[data-is]").forEach(c => isd[c.dataset.is] = c.checked);
      if (sec.querySelector("[data-wu]")) store.set("wu-direkt", wd);
      if (sec.querySelector("[data-is]")) store.set("is-direkt", isd);
      const pl = sec.querySelector("[data-plan]"); if (pl) store.set("plan-quelle", pl.checked ? "webuntis" : "");
      const ile = sec.querySelector("[data-ile]"); if (ile && typeof ileSchalten === "function") ileSchalten(ile.checked);
      const z = zustand(); z.erledigt.helfer = true; merken(z);
      try { if (window.saUntis) { saUntis.neuZeichnen(); saUntis.holen(); } if (window.saIservDirekt) { saIservDirekt.neuZeichnen(); saIservDirekt.holen(); } } catch (e) { console.warn("Einrichtung:", e); }
      if (pl && pl.checked && !store.get("ical", "")) planAbrufen(true);
      setStatus("Gespeichert " + new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }) + ". Die Kästen erscheinen auf „Heute“.");
      zeichnen();
    });
  }
  if (id === "gruppen") {
    k("#ei-zu-3", () => geh(2));
    sec.querySelectorAll("[data-kurs]").forEach(b => b.addEventListener("click", () => { const x = (kurse || []).find(y => y.id === b.dataset.kurs); tippWeg(); if (x) zeigeNeueGruppe({ id: x.id, fach: x.fach, jg: x.jg, kurs: x.kurs }); }));
    k("#ei-ng", () => { tippWeg(); zeigeNeueGruppe(); });
    k("#ei-klasse", () => { tippWeg(); if (window.saKlasse) saKlasse.oeffnen(); });
    k("#ei-paket", () => { tippWeg(); zeigePaketErstellen(); });
  }
}
const zweimalE = (b, fn, frage) => { let t = null; const alt = b.textContent; b.addEventListener("click", ev => {
  if (!t) { b.textContent = frage || "Wirklich? Nochmal klicken"; b.classList.add("frage"); t = setTimeout(() => { t = null; b.textContent = alt; b.classList.remove("frage"); }, 5000); return; }
  clearTimeout(t); t = null; b.textContent = alt; b.classList.remove("frage"); fn(ev); }); };

/* Neu zeichnen, wenn der Helfer eine Seite erkannt hat oder man aus einem anderen Tab zurückkommt */
try { chrome.storage.onChanged.addListener((c, b) => { if (b === "local" && (c.saAdressen || c.saLebOrigin) && S_ansicht()) erkanntLesen().then(zeichnen); }); } catch (e) { /* Prüfseite */ }
document.addEventListener("visibilitychange", () => { if (!document.hidden && S_ansicht()) { erkanntLesen().then(() => { zeichnen(); if (nr === 1) { anmeldungPruefen("iserv"); anmeldungPruefen("webuntis"); } }); } });
// Geschlossene Fenster (Neue Lerngruppe, Meine Klasse) → Liste neu
new MutationObserver(() => { if (S_ansicht() && !$("#panel-slot").childElementCount) setTimeout(zeichnen, 50); }).observe($("#panel-slot"), { childList: true });

/* ---------- ⚙: Karte „Geführte Einrichtung“ ---------- */
function einstKarte() {
  const ziel = $("#einst-assi"); if (!ziel) return;
  const z = zustand(), fertig = SCHRITTE.filter(s => schrittOk(s.id)).length;
  ziel.innerHTML = `<h3>Geführte Einrichtung</h3><p class="note">Fünf Schritte mit Tipps: Schule, Anmelden, Ablage, was der Helfer lesen soll, Lerngruppen. ${z.fertig ? "Abgeschlossen am " + esc(datumDE(z.fertigAm || "")) + "." : fertig + " von 5 erledigt."}</p>
    <div class="actions"><a class="btn small primary" href="#einrichten">${z.fertig || fertig ? "Öffnen" : "Starten"}</a><button class="btn small ghost" id="einst-paket" title="Datei für Kolleginnen und Kollegen deiner Schule, ohne Namen">Schulpaket erstellen</button></div>`;
  ziel.querySelector("#einst-paket").addEventListener("click", zeigePaketErstellen);
}
const ed = $("#einst-daten"); if (ed) new MutationObserver(einstKarte).observe(ed, { childList: true });

/* ---------- Beim ersten Start von selbst (Pauls Wunsch 10.12.) ---------- */
function ersterStart() {
  const z = store.get("einr-assi", null);
  if (z || store.get("ical", "") || store.get("plan-quelle", "")) return;
  if (ordner.zustand !== "aus" && ordner.zustand !== "nicht") return;
  const h = location.hash.replace(/^#/, "");
  if (h && h !== "heute") return;
  merken(zustand());
  location.hash = "#einrichten/1";
}
setTimeout(() => { try { ersterStart(); } catch (e) { console.warn("Einrichtung:", e); } }, 1600);

window.saEinrichten = { zeigen, schliessen, paketErstellen, zeigePaketErstellen, _test: { paketPruefen, einstText, profilText, kurseHolen, klartext, datenordnerAnlegen, einstErgaenzen, setKurse: k => { kurse = k; } } };
})();
// Seite wurde mit #einrichten geöffnet (z. B. nach dem Neuladen): ansicht.js lief vor dieser Datei
setTimeout(() => { const m = location.hash.match(/^#einrichten(?:\/(\d))?$/); if (m && window.saEinrichten) saEinrichten.zeigen(m[1] || null); }, 0);
