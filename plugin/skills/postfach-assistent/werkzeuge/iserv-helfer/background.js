/* Schulassistenz-Helfer · Hintergrund: Menüeinträge, Symbol, Tabs */
/* Aus dem Chrome Web Store installiert (ab 0.61)? Der Store setzt „update_url“ ins Manifest, ein aus dem Ordner geladener Helfer hat keins.
   Store-Fassungen holen Updates über Chrome, die Ordner-Fassung weiter über den Updater (Windows/Mac). */
const SA_STORE = "update_url" in chrome.runtime.getManifest();
const DATEIEN = ["sa-dock.js", "pseudo.js", "helfer.js"];
chrome.runtime.onInstalled.addListener(async d => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "sa-auswahl", title: "Markierten Text pseudonymisiert an die KI", contexts: ["selection"] });
    chrome.contextMenus.create({ id: "sa-seite", title: "Diese Seite pseudonymisiert an die KI", contexts: ["page", "frame"] });
    chrome.contextMenus.create({ id: "sa-rueck", title: "Antwort der KI: Namen wieder einsetzen", contexts: ["page", "frame", "editable"] });
    chrome.contextMenus.create({ id: "sa-fenster", title: "Helfer-Fenster auf dieser Seite öffnen", contexts: ["action"] });
    chrome.contextMenus.create({ id: "sa-start", title: "Startseite öffnen", contexts: ["action"] });
  });
  // Schon offene IServ-Tabs sofort ausstatten (sonst erst nach Neuladen)
  try {
    const tabs = await chrome.tabs.query({ url: ["https://*/iserv/*", "http://*/iserv/*"] });
    for (const t of tabs) chrome.scripting.executeScript({ target: { tabId: t.id }, files: DATEIEN }).catch(() => {});
  } catch (e) {}
  if (d.reason === "install") { if (SA_STORE) startseiteOeffnen("einrichten"); else chrome.runtime.openOptionsPage(); }   // Store: gleich die geführte Einrichtung
  else if (d.reason === "update" && !(await chrome.storage.local.get("saStartGezeigt")).saStartGezeigt) { await chrome.storage.local.set({ saStartGezeigt: Date.now() }); startseiteOeffnen(); }
});
function hinweis(text) {
  chrome.action.setBadgeText({ text: "!" }); chrome.action.setBadgeBackgroundColor({ color: "#b5562a" });
  chrome.action.setTitle({ title: "Schulassistenz-Helfer: " + text });
  setTimeout(() => { chrome.action.setBadgeText({ text: "" }); chrome.action.setTitle({ title: "Schulassistenz-Startseite öffnen (Rechtsklick: Helfer-Fenster)" }); }, 6000);
}
async function senden(tab, msg) {
  if (!tab || !tab.id) return;
  if (!/^https?:/.test(tab.url || "https:")) { hinweis("Auf dieser Seite geht es nicht. Bitte in IServ oder auf einer normalen Webseite benutzen."); return; }
  try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: DATEIEN }); }
  catch (e) { hinweis("Diese Seite lässt keine Erweiterungen zu. Bitte Seite neu laden ("+(/mac/i.test(navigator.platform||"")?"⌘R":"F5")+") und noch einmal versuchen."); return; }
  try { await chrome.tabs.sendMessage(tab.id, msg); }
  catch (e) { hinweis("Bitte die Seite einmal neu laden ("+(/mac/i.test(navigator.platform||"")?"⌘R":"F5")+") und noch einmal versuchen."); }
}
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "sa-auswahl") senden(tab, { cmd: "oeffnen", auswahl: info.selectionText });
  if (info.menuItemId === "sa-seite") senden(tab, { cmd: "oeffnen" });
  if (info.menuItemId === "sa-rueck") senden(tab, { cmd: "rueck" });
  if (info.menuItemId === "sa-fenster") senden(tab, { cmd: "oeffnen" });
  if (info.menuItemId === "sa-start") startseiteOeffnen();
});
/* Klick auf das Symbol öffnet die Startseite (ab 0.9). Ist sie schon offen, wird ihr Tab nach vorn geholt.
   Das Helfer-Fenster für Mails gibt es per Rechtsklick auf das Symbol oder auf der Seite. */
const START_URL = chrome.runtime.getURL("startseite/start.html");
async function startseiteOeffnen(hash) {
  const ziel = START_URL + (hash && /^[\w/-]{1,60}$/.test(hash) ? "#" + hash : "");
  try {
    // Auch Tabs mit Adresszusatz (#heute, #einrichten …) zählen als offene Startseite
    const offen = chrome.runtime.getContexts ? await chrome.runtime.getContexts({ contextTypes: ["TAB"] }) : [];
    const t = offen.find(c => c.tabId >= 0 && String(c.documentUrl || "").split("#")[0] === START_URL);
    if (t) { const tab = await chrome.tabs.update(t.tabId, hash ? { active: true, url: ziel } : { active: true }); if (tab && tab.windowId) chrome.windows.update(tab.windowId, { focused: true }); return; }
  } catch (e) {}
  chrome.tabs.create({ url: ziel });
}
chrome.action.onClicked.addListener(() => startseiteOeffnen());
chrome.action.setTitle({ title: "Schulassistenz-Startseite öffnen (Rechtsklick: Helfer-Fenster)" });
chrome.runtime.onMessage.addListener(m => {
  if (m.cmd === "tab") chrome.tabs.create({ url: m.url });
  if (m.cmd === "einstellungen") chrome.runtime.openOptionsPage();
  if (m.cmd === "startseite") startseiteOeffnen(m.hash);
});
/* Geführte Einrichtung (ab 0.58): einr-finder.js meldet Adresse und Anmeldung von IServ, WebUntis und LEB-online.
   Gespeichert wird nur der Anfang der Adresse (https://…) mit Zeit, nichts vom Seiteninhalt. Gültig wird eine Adresse erst,
   wenn die Lehrkraft sie auf der Startseite bestätigt. */
chrome.runtime.onMessage.addListener((m, sender) => {
  if (!m || m.cmd !== "einr-seite") return;
  if (!sender || !sender.tab || (sender.frameId && sender.frameId !== 0)) return;
  const typ = ["iserv", "webuntis", "leb"].includes(m.typ) ? m.typ : "";
  const o = String(m.origin || "");
  if (!typ || !/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(o) || String(sender.origin || o) !== o) return;
  if (typ === "webuntis" && !/\.webuntis\.com$/i.test(o)) return;
  chrome.storage.local.get("saAdressen").then(({ saAdressen }) => {
    const a = saAdressen || {};
    a[typ] = { origin: o, zeit: Date.now(), angemeldet: m.angemeldet === true };
    chrome.storage.local.set({ saAdressen: a });
  });
});
/* Umzug von der alten Startseite (Datei) und Werkzeuge, die noch als Datei im Datenordner liegen */
chrome.runtime.onMessage.addListener((m, sender, antwort) => {
  if (m.cmd === "umzug") {
    // Nur von der alten Startseite-Datei: Browserdaten (Schlüssel sa-…) und Ordner-Adresse dieses Geräts merken
    const url = (sender && sender.url) || "";
    if (!/^file:\/\/\/.*Schulassistenz-Start\.html/i.test(url)) { antwort({ ok: false }); return; }
    const daten = {};
    for (const [k, v] of Object.entries(m.daten || {})) if (/^sa-/.test(k) && typeof v === "string") daten[k] = v;
    chrome.storage.local.get(["saUmzugFertig"]).then(async d => {
      const ordnerUrl = url.split(/[?#]/)[0].replace(/[^/]*$/, "");
      await chrome.storage.local.set(d.saUmzugFertig ? { saDateiOrdner: ordnerUrl } : { saUmzug: { daten, zeit: Date.now() }, saDateiOrdner: ordnerUrl });
      antwort({ ok: true, schonUebernommen: !!d.saUmzugFertig });
    });
    return true;
  }
  if (m.cmd === "datei-oeffnen") {
    const url = String(m.url || "");
    if (!/^file:\/\/\/[^?#]+\.html?$/i.test(url) || !sender || !String(sender.url || "").startsWith(chrome.runtime.getURL(""))) { antwort({ ok: false }); return; }
    chrome.extension.isAllowedFileSchemeAccess(erlaubt => {
      if (!erlaubt) { antwort({ ok: false, datei: false }); return; }
      chrome.tabs.create({ url }); antwort({ ok: true });
    });
    return true;
  }
});

/* Kalender für die Schulassistenz-Startseite:
   WebUntis-iCal-Links (ohne Cookies), IServ-ICS-Freigaben und IServ-CalDAV-Kalender (über die Anmeldung im Browser) */
async function caldavHolen(url) {
  const basis = url.replace(/[?#].*$/, "").replace(/\/?$/, "/");
  const anmeldung = s => new Error("IServ lässt den Kalender nur mit Anmeldung abrufen (" + s + "). Bitte in diesem Browser bei IServ angemeldet sein und noch einmal versuchen.");
  // 1. Export als .ics (viele CalDAV-Server können das)
  try {
    const r = await fetch(basis + "?export", { credentials: "include", cache: "no-store" });
    if (r.ok) { const t = await r.text(); if (/BEGIN:VCALENDAR/.test(t)) return t; }
  } catch (e) {}
  // 2. CalDAV-Abfrage für den Zeitraum der Startseite
  const f = d => d.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const von = new Date(Date.now() - 150 * 864e5), bis = new Date(Date.now() + 400 * 864e5);
  const body = `<?xml version="1.0" encoding="utf-8"?><c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><c:calendar-data/></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:time-range start="${f(von)}" end="${f(bis)}"/></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>`;
  const r = await fetch(basis, { method: "REPORT", credentials: "include", cache: "no-store", headers: { "Depth": "1", "Content-Type": "application/xml; charset=utf-8" }, body });
  if (r.status === 401 || r.status === 403) throw anmeldung(r.status);
  if (!r.ok) throw new Error("IServ antwortet mit " + r.status);
  const xml = await r.text();
  const ent = t => t.replace(/^\s*<!\[CDATA\[/, "").replace(/\]\]>\s*$/, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#13;|&#x0?D;/gi, "\r").replace(/&#10;|&#x0?A;/gi, "\n").replace(/&amp;/g, "&");
  const teile = [...xml.matchAll(/<(?:[\w-]+:)?calendar-data[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?calendar-data>/gi)].map(m => ent(m[1]));
  if (!teile.length && !/multistatus/i.test(xml)) throw anmeldung("keine Kalenderdaten");
  const ev = teile.flatMap(t => t.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) || []);
  return "BEGIN:VCALENDAR\r\nVERSION:2.0\r\n" + ev.join("\r\n") + "\r\nEND:VCALENDAR\r\n";
}
chrome.runtime.onMessage.addListener((m, sender, antwort) => {
  if (m.cmd !== "ical") return;
  const url = m.url || "";
  const untis = /^https:\/\/[a-z0-9.-]+\.webuntis\.com\/WebUntis\/ical_export\?/i.test(url);
  const iserv = /^https:\/\/[a-z0-9.-]+\/iserv\/[^?#]*(calendar|kalender|ical|\.ics)/i.test(url);  // IServ-Kalender (ICS-Freigabe)
  const caldav = /^https:\/\/[a-z0-9.-]+\/caldav\/[^?#]+$/i.test(url);                            // IServ-CalDAV (z. B. öffentlicher Kalender)
  if (!untis && !iserv && !caldav) { antwort({ ok: false, fehler: "Der Helfer ruft nur Kalenderlinks aus WebUntis und IServ ab." }); return; }
  const holen = caldav ? caldavHolen(url)
    : fetch(url, { cache: "no-store", credentials: iserv ? "include" : "omit" }).then(r => r.ok ? r.text() : Promise.reject(new Error((untis ? "WebUntis" : "IServ") + " antwortet mit " + r.status)));
  holen.then(t => antwort({ ok: true, text: t })).catch(e => antwort({ ok: false, fehler: String((e && e.message) || e) }));
  return true;
});

/* Schülerdaten-Ordner auf IServ (WebDAV, Bereich „Eigene“) und Gruppenordner (Bereich „Groups“) für die Startseite.
   Nur Adressen der Form https://<host>/webdav/Files/… (lesen und schreiben) und https://<host>/webdav/Groups/… (nur lesen).
   Anmeldung über den Browser (kein Passwort im Helfer). */
const DAV_RE = /^https:\/\/[a-z0-9.-]+\/webdav\/(Files|Groups)(\/[^?#]*)?$/i;
const DAV_GRUPPEN_RE = /^https:\/\/[a-z0-9.-]+\/webdav\/Groups(\/|$)/i;
const b64aus = buf => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const b64ein = t => { const s = atob(t || ""); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const xmlText = t => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
function davListe(xml, basisUrl) {
  const basis = new URL(basisUrl).pathname.replace(/\/?$/, "/");
  const out = [];
  for (const m of xml.matchAll(/<(?:[\w-]+:)?response\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?response>/gi)) {
    const r = m[1];
    const href = xmlText(((r.match(/<(?:[\w-]+:)?href[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?href>/i) || [])[1] || "").trim());
    let pfad; try { pfad = new URL(href, basisUrl).pathname; } catch (e) { continue; }
    if (pfad.replace(/\/?$/, "/") === basis) continue;
    const name = decodeURIComponent(pfad.replace(/\/$/, "").split("/").pop());
    const dir = /<(?:[\w-]+:)?collection\s*\/?>/i.test(r);
    const size = parseInt((r.match(/<(?:[\w-]+:)?getcontentlength[^>]*>(\d+)</i) || [])[1] || "0", 10);
    const mod = ((r.match(/<(?:[\w-]+:)?getlastmodified[^>]*>([^<]*)</i) || [])[1] || "").trim();
    if (name) out.push({ name, dir, size, mod });
  }
  return out;
}
/* IServ-Anmeldung für den Dateizugriff (WebDAV): IServ fragt per Browser-Anmeldefenster, das Chrome nur bis zum Beenden behält.
   Der Helfer öffnet dafür ein kleines Fenster, erkennt die erfolgreiche Anmeldung, schließt es selbst und sagt der Startseite Bescheid.
   Benutzername und Passwort gibt die Lehrkraft nur in das Fenster von Chrome ein; der Helfer sieht und speichert sie nicht. */
let davFenster = null;
function davAnmelden(url) {
  if (davFenster) { chrome.windows.update(davFenster.fensterId, { focused: true }).catch(() => {}); return; }
  chrome.windows.create({ url, type: "popup", width: 520, height: 420, focused: true }).then(w => {
    const tabId = w.tabs && w.tabs[0] && w.tabs[0].id;
    const schliessen = nachricht => {
      chrome.webRequest.onCompleted.removeListener(fertig);
      chrome.windows.remove(w.id).catch(() => {});
      davFenster = null;
      chrome.runtime.sendMessage(nachricht).catch(() => {});
    };
    const fertig = d => {
      if (d.tabId !== tabId || d.type !== "main_frame") return;
      if (d.statusCode >= 200 && d.statusCode < 400) schliessen({ cmd: "dav-angemeldet" });
      // Ab 0.54.1: Anmeldung hat geklappt, aber der IServ-Dateidienst ist gestört (403 „sudo_php failed“, 30.11. und 10.12.2026).
      // Dann bleibt das Fenster nicht mit der XML-Meldung stehen: Der Helfer prüft selbst, schließt es und die Startseite arbeitet aus dem Spiegel.
      else if (d.statusCode === 403) dav({ op: "liste", url }).then(r => {
        if (r && r.ausfall) schliessen({ cmd: "dav-ausfall", fehler: r.fehler });
      }).catch(() => {});
    };
    davFenster = { fensterId: w.id, fertig };
    chrome.webRequest.onCompleted.addListener(fertig, { urls: ["https://*/webdav/*"], tabId });
    chrome.windows.onRemoved.addListener(function weg(id) { if (id === w.id) { chrome.webRequest.onCompleted.removeListener(fertig); davFenster = null; chrome.windows.onRemoved.removeListener(weg); } });
  }).catch(() => chrome.tabs.create({ url }));
}
async function dav(m) {
  const url = String(m.url || "");
  if (!DAV_RE.test(url)) return { ok: false, fehler: "Der Helfer greift nur auf IServ „Eigene“ (…/webdav/Files/…) und Gruppenordner (…/webdav/Groups/…) zu." };
  if (DAV_GRUPPEN_RE.test(url) && !["liste", "lesen", "anmelden"].includes(m.op)) return { ok: false, fehler: "Gruppenordner auf dem Schulserver liest der Helfer nur, er ändert dort nichts." };
  if (m.op === "anmelden") { davAnmelden(url.replace(/(\/webdav\/(Files|Groups)).*$/, "$1/")); return { ok: true, fenster: true }; }
  const opt = { credentials: "include", cache: "no-store" };
  let r;
  if (m.op === "liste") r = await fetch(url.replace(/\/?$/, "/"), { ...opt, method: "PROPFIND", headers: { "Depth": "1", "Content-Type": "application/xml; charset=utf-8" },
    body: '<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/><d:getcontentlength/><d:getlastmodified/></d:prop></d:propfind>' });
  else if (m.op === "lesen") r = await fetch(url, { ...opt, method: "GET" });
  else if (m.op === "schreiben") r = await fetch(url, { ...opt, method: "PUT", body: b64ein(m.daten) });
  else if (m.op === "ordner") r = await fetch(url.replace(/\/?$/, "/"), { ...opt, method: "MKCOL" });
  else if (m.op === "loeschen") r = await fetch(url, { ...opt, method: "DELETE" });
  else return { ok: false, fehler: "Unbekannter Befehl" };
  if (r.status === 403) {   // Störung des IServ-Dateidienstes (30.11.2026: „Sabre\DAV\Exception\Forbidden: sudo_php failed“) ist keine Anmeldefrage
    let t = ""; try { t = await r.text(); } catch (e) {}
    if (/sudo_php|ServiceUnavailable/i.test(t)) return { ok: false, status: 403, ausfall: true, fehler: "IServ-Dateizugriff gestört (" + ((t.match(/<s:message>([^<]{1,120})/) || [])[1] || "403") + ")" };
  }
  if (r.status === 401 || r.status === 403) return { ok: false, status: r.status, anmelden: true, fehler: "Bitte bei IServ anmelden (Anmeldefenster im neuen Tab), dann noch einmal versuchen." };
  if (r.status === 404) return { ok: false, status: 404, fehlt: true, fehler: "Nicht gefunden" };
  if (m.op === "ordner" && r.status === 405) return { ok: true, status: 405 };   // gibt es schon
  if (!r.ok && r.status !== 207) return { ok: false, status: r.status, fehler: "IServ antwortet mit " + r.status };
  if (m.op === "liste") return { ok: true, eintraege: davListe(await r.text(), url.replace(/\/?$/, "/")) };
  if (m.op === "lesen") return { ok: true, daten: b64aus(await r.arrayBuffer()) };
  return { ok: true, status: r.status };
}
chrome.runtime.onMessage.addListener((m, sender, antwort) => {
  if (m.cmd !== "dav") return;
  dav(m).then(antwort).catch(e => antwort({ ok: false, fehler: "IServ nicht erreichbar (" + String((e && e.message) || e) + "). Internetverbindung prüfen." }));
  return true;
});

/* Selbst-Update: Das schulassistenz-Update (Windows) ersetzt die Dateien dieses Ordners.
   Der Helfer merkt das und lädt sich neu. Ab 0.53.2 nie mitten in der Arbeit: Ist eine Seite des Helfers offen
   (Startseite, Folie, Werkzeug, Einstellungen), wird nur „saUpdateBereit“ gesetzt; die Startseite zeigt dann
   „Neue Fassung ist da · Jetzt neu starten“. Neu geladen wird erst auf Klick oder wenn keine Helfer-Seite mehr offen ist.
   Nach dem Neustart auf Klick öffnet sich die Startseite wieder. Offene IServ-Tabs danach einmal neu laden (F5). */
async function helferSeitenOffen() {
  try { return chrome.runtime.getContexts ? (await chrome.runtime.getContexts({ contextTypes: ["TAB"] })).length : 0; } catch (e) { return 0; }
}
async function aufNeueFassungPruefen() {
  try {
    const r = await fetch(chrome.runtime.getURL("manifest.json") + "?t=" + Date.now(), { cache: "no-store" });
    const platte = (await r.json()).version;
    if (!platte || platte === chrome.runtime.getManifest().version) { chrome.storage.local.remove("saUpdateBereit"); return; }
    if (await helferSeitenOffen()) { chrome.storage.local.set({ saUpdateBereit: platte }); return; }
    chrome.runtime.reload();
  } catch (e) {}
}
chrome.runtime.onMessage.addListener((m, sender, antwort) => {
  if (m && m.cmd === "neustart") { chrome.storage.local.set({ saNeustartOeffnen: true }, () => chrome.runtime.reload()); antwort({ ok: true }); }
});
chrome.runtime.onInstalled.addListener(async d => {
  if (d.reason !== "update") return;
  const { saNeustartOeffnen } = await chrome.storage.local.get("saNeustartOeffnen");
  chrome.storage.local.remove(["saNeustartOeffnen", "saUpdateBereit"]);
  if (saNeustartOeffnen) startseiteOeffnen();
});
/* Store-Fassung (ab 0.61): Chrome lädt neue Fassungen selbst herunter und meldet sie mit onUpdateAvailable.
   Weil hier ein Empfänger hängt, spielt Chrome sie nicht von selbst ein, sondern wartet auf chrome.runtime.reload().
   Gleiche Regel wie beim Ordner (Checkliste Punkt 22): Ist eine Helfer-Seite offen, nur „Neue Fassung ist da · Jetzt neu starten“
   zeigen; sonst sofort neu laden. Spätestens beim nächsten Chrome-Start ist die neue Fassung ohnehin da. */
chrome.runtime.onUpdateAvailable.addListener(async d => {
  if (await helferSeitenOffen()) { chrome.storage.local.set({ saUpdateBereit: d.version }); return; }
  chrome.runtime.reload();
});
async function storeFassungPruefen() {
  const { saUpdateBereit } = await chrome.storage.local.get("saUpdateBereit");
  if (saUpdateBereit && saUpdateBereit !== chrome.runtime.getManifest().version) {
    if (!(await helferSeitenOffen())) chrome.runtime.reload();   // wartende Fassung einspielen, sobald keine Helfer-Seite mehr offen ist
    return;
  }
  chrome.storage.local.remove("saUpdateBereit");   // Nach Fragen sucht Chrome selbst alle paar Stunden; öfter fragen drosselt der Store
}
const fassungPruefen = () => (SA_STORE ? storeFassungPruefen() : aufNeueFassungPruefen()).catch(() => {});
chrome.alarms.create("sa-neue-fassung", { periodInMinutes: 30 });
chrome.alarms.onAlarm.addListener(a => { if (a.name === "sa-neue-fassung") fassungPruefen(); });
chrome.runtime.onStartup.addListener(fassungPruefen);
fassungPruefen();

/* WebUntis-Fehlzeiten für die Fehlzeiten-Ampel der Startseite (ab 0.7).
   WebUntis erzeugt Berichte (reports.do) für jeden Klick neu und liefert sie unter einer Einmal-Adresse (msgId) aus.
   Ablauf: Die Startseite meldet „warten“ und öffnet die Berichtsseite von WebUntis. Die Lehrkraft klickt dort wie gewohnt
   auf CSV oder Excel. Der Helfer fängt genau diesen einen Download ab (nur WebUntis, nur CSV/Excel, nur innerhalb von 10 Minuten),
   holt die Datei selbst über die Anmeldung im Browser, bricht den Download ab und löscht ihn, damit keine Datei mit Klarnamen
   im Download-Ordner landet. Die Datei liegt nur im Arbeitsspeicher (storage.session), bis die Startseite sie abholt.
   Die Startseite ersetzt die Namen lokal durch Kürzel. Der Helfer schreibt nichts in WebUntis.
   Gemerkt wird nur die Adresse der Berichtsseite (ohne Daten). */
const WU_RE = /^https:\/\/[a-z0-9.-]+\.webuntis\.com\//i;
const WU_WARTEN_MS = 10 * 60 * 1000;
const sess = chrome.storage.session || chrome.storage.local;
const wuFormatVon = (url, datei) => { const f = ((url || "").match(/[?&]format=([a-z]+)/i) || [])[1] || ((datei || "").match(/\.([a-z]+)$/i) || [])[1] || ""; return f.toLowerCase(); };
async function wuDownload(d) {
  const url = d.finalUrl || d.url || "";
  if (!WU_RE.test(url) && !WU_RE.test(d.referrer || "")) return;
  const { saWuWarten } = await sess.get("saWuWarten");
  if (!saWuWarten || Date.now() - saWuWarten > WU_WARTEN_MS) return;
  const fmt = wuFormatVon(url, d.filename);
  if (d.referrer && WU_RE.test(d.referrer)) chrome.storage.local.set({ saWuSeite: d.referrer });
  if (fmt === "pdf") { await sess.set({ saWuHinweis: "pdf" }); return; }
  if (!/^(csv|xls|xlsx|txt)$/.test(fmt) && !/\.(csv|xlsx?|txt)$/i.test(d.filename || "")) return;
  await sess.remove("saWuWarten");
  chrome.downloads.cancel(d.id, () => chrome.downloads.erase({ id: d.id }, () => void chrome.runtime.lastError));
  try {
    if (/^(blob|data):/i.test(url)) throw new Error("WebUntis hat die Datei im Browser erzeugt. Bitte die Datei herunterladen und auf die Ampel ziehen.");
    wuLernen(url);
    const r = await fetch(url, { credentials: "include", cache: "no-store" });
    if (!r.ok) throw new Error("WebUntis antwortet mit " + r.status);
    const buf = await r.arrayBuffer();
    await sess.set({ saWuDatei: { daten: b64aus(buf), typ: r.headers.get("content-type") || "", name: fmt.toUpperCase() + "-Export", zeit: Date.now() } });
  } catch (e) {
    await sess.set({ saWuFehler: String((e && e.message) || e) });
  }
}
if (chrome.downloads && chrome.downloads.onCreated) chrome.downloads.onCreated.addListener(d => { wuDownload(d).catch(() => {}); });
async function wuExport(m) {
  if (m.op === "warten") {
    await sess.remove(["saWuDatei", "saWuFehler", "saWuHinweis"]); await sess.set({ saWuWarten: Date.now() });
    const { saWuSeite } = await chrome.storage.local.get("saWuSeite");
    const ziel = saWuSeite || (/^https:\/\/[a-z0-9.-]+\.webuntis\.com$/i.test(m.host || "") ? m.host + "/WebUntis/" : "");
    if (ziel) chrome.tabs.create({ url: ziel });
    return { ok: true, seite: !!saWuSeite, geoeffnet: !!ziel };
  }
  if (m.op === "abholen") {
    const d = await sess.get(["saWuDatei", "saWuFehler", "saWuHinweis", "saWuWarten"]);
    if (d.saWuDatei) { await sess.remove("saWuDatei"); return { ok: true, fertig: true, ...d.saWuDatei }; }
    if (d.saWuFehler) { await sess.remove("saWuFehler"); return { ok: false, fehler: d.saWuFehler }; }
    if (d.saWuHinweis) { await sess.remove("saWuHinweis"); return { ok: true, fertig: false, hinweis: d.saWuHinweis }; }
    return { ok: true, fertig: false, wartet: !!d.saWuWarten && Date.now() - d.saWuWarten < WU_WARTEN_MS };
  }
  if (m.op === "holen") return wuHolen(m);
  if (m.op === "abbrechen") { await sess.remove(["saWuWarten", "saWuDatei", "saWuFehler", "saWuHinweis"]); return { ok: true }; }
  if (m.op === "status") { const d = await chrome.storage.local.get(["saWuSeite", "saWuStart"]); return { ok: true, seite: !!d.saWuSeite, gelernt: d.saWuStart ? d.saWuStart.gelernt : 0 }; }
  if (m.op === "vergessen") { await chrome.storage.local.remove(["saWuSeite", "saWuStart", "saWuExport", "saWuExportBlob"]); return { ok: true }; }
  return { ok: false, fehler: "Unbekannter Befehl" };
}
chrome.runtime.onMessage.addListener((m, sender, antwort) => {
  if (m.cmd !== "wu-export") return;
  wuExport(m).then(antwort).catch(e => antwort({ ok: false, fehler: "Helfer-Fehler (" + String((e && e.message) || e) + ")." }));
  return true;
});
/* Ab 0.8: Bericht selbst anfordern. Während des Abfangens (op „warten“) liest der Helfer die Anfragen an reports.do mit
   (nur Adresse, Methode und Formularfelder wie Klasse, Bericht, Zeitraum; keine Antworten, keine Namen). Kommt danach der
   abgefangene Download, merkt er sich die Start-Anfrage und das Muster der Download-Adresse. „holen“ stellt die Start-Anfrage
   später selbst (Zeitraum angepasst), liest die msgId aus der Antwort und holt die fertige Datei ab. Nur lesend. */
let wuMitschnitt = [];
if (chrome.webRequest && chrome.webRequest.onBeforeRequest) {
  chrome.webRequest.onBeforeRequest.addListener(r => {
    if (r.tabId < 0 && r.initiator && r.initiator.startsWith("chrome-extension://")) return;   // eigene Anfragen
    sess.get("saWuWarten").then(({ saWuWarten }) => {
      if (!saWuWarten || Date.now() - saWuWarten > WU_WARTEN_MS) return;
      const form = r.requestBody && r.requestBody.formData ? r.requestBody.formData : null;
      wuMitschnitt.push({ method: r.method, url: r.url, form, zeit: Date.now() });
      if (wuMitschnitt.length > 40) wuMitschnitt.shift();
    });
  }, { urls: ["https://*.webuntis.com/*reports.do*"] }, ["requestBody"]);
}
const wuHatMsg = u => /[?&]msgId=/i.test(u);
function wuLernen(downloadUrl) {
  const start = [...wuMitschnitt].reverse().find(x => !wuHatMsg(x.url) && (/[?&](name|format)=/i.test(x.url) || (x.form && (x.form.name || x.form.format))));
  if (!start || !wuHatMsg(downloadUrl)) return;
  chrome.storage.local.set({ saWuStart: { method: start.method, url: start.url, form: start.form, download: downloadUrl, gelernt: Date.now() } });
  wuMitschnitt = [];
}
const WU_DATUM = /^(\d{8}|\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?|\d{1,2}\.\d{1,2}\.\d{4}|1\d{12})$/;
function wuFormat(alt, iso) {
  if (/^\d{8}$/.test(alt)) return iso.replace(/-/g, "");
  if (/^\d{4}-\d{2}-\d{2}T/.test(alt)) return iso + alt.slice(10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(alt)) return iso;
  if (/^\d{1,2}\.\d{1,2}\.\d{4}$/.test(alt)) { const [j, m, t] = iso.split("-"); return `${t}.${m}.${j}`; }
  if (/^1\d{12}$/.test(alt)) return String(new Date(iso + "T00:00:00").getTime());
  return alt;
}
function wuParse(v) {
  let m;
  if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(v))) return `${m[1]}-${m[2]}-${m[3]}`;
  if ((m = /^(\d{4}-\d{2}-\d{2})/.exec(v))) return m[1];
  if ((m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(v))) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  if (/^1\d{12}$/.test(v)) return new Date(+v).toISOString().slice(0, 10);
  return "";
}
// Zeitraum anpassen: Ende auf heute, wenn das gelernte Ende vorbei ist; Anfang auf Schuljahresbeginn, wenn er nicht passt.
function wuDatenAnpassen(paare, von, bis) {
  const dk = paare.filter(([k, v]) => WU_DATUM.test(v)).map(([k]) => k);
  const istVon = k => /(^|_)(sd|start|von|from|begin)|startdate/i.test(k), istBis = k => /(^|_)(ed|end|bis|to)|enddate/i.test(k);
  let kv = dk.find(istVon), kb = dk.find(istBis); if (!kv && !kb && dk.length === 2) [kv, kb] = dk;
  return paare.map(([k, v]) => {
    const iso = wuParse(v);
    if (k === kb && bis && iso && iso < bis) return [k, wuFormat(v, bis)];
    if (k === kv && von && iso && (iso > von || iso < von.replace(/^(\d{4})/, (x, j) => String(+j - 1)))) return [k, wuFormat(v, von)];
    return [k, v];
  });
}
const pause = ms => new Promise(r => setTimeout(r, ms));
const istDatei = (typ, buf) => { const u = new Uint8Array(buf.slice(0, 8)); if (u[0] === 0xD0 && u[1] === 0xCF) return true; if (u[0] === 0x50 && u[1] === 0x4B) return true;
  if (/json|html/i.test(typ)) return false; if (/pdf/i.test(typ)) return false; return /csv|excel|spreadsheet|octet|text\/plain/i.test(typ); };
async function wuHolen(m) {
  const { saWuStart: st } = await chrome.storage.local.get("saWuStart");
  if (!st) return { ok: false, lernen: true };
  const u = new URL(st.url);
  const q = wuDatenAnpassen([...u.searchParams.entries()], m.von, m.bis); u.search = ""; for (const [k, v] of q) u.searchParams.append(k, v);
  const opt = { credentials: "include", cache: "no-store", method: st.method || "GET" };
  if (st.form && opt.method !== "GET") { const f = new URLSearchParams(); for (const [k, v] of wuDatenAnpassen(Object.entries(st.form).flatMap(([k, l]) => l.map(x => [k, x])), m.von, m.bis)) f.append(k, v); opt.body = f; }
  const r = await fetch(u.toString(), opt);
  if (r.status === 401 || r.status === 403) return { ok: false, anmelden: true, fehler: "Bitte in WebUntis anmelden und noch einmal versuchen." };
  if (!r.ok) return { ok: false, fehler: "WebUntis antwortet auf die Berichtsanfrage mit " + r.status };
  const typ0 = r.headers.get("content-type") || ""; const buf0 = await r.arrayBuffer();
  if (istDatei(typ0, buf0)) return { ok: true, daten: b64aus(buf0), typ: typ0 };
  const text = new TextDecoder().decode(buf0.slice(0, 20000));
  if (/<form[^>]*login|j_username|name="?password/i.test(text)) return { ok: false, anmelden: true, fehler: "WebUntis zeigt die Anmeldeseite. Bitte in WebUntis anmelden und noch einmal versuchen." };
  const msg = (text.match(/"?(?:msgId|messageId)"?\s*[:=]\s*"?(\d+)/i) || text.match(/msgId=(\d+)/i) || [])[1];
  if (!msg) return { ok: false, fehler: "WebUntis hat keine Berichtsnummer geschickt (Antwort: " + (typ0 || "ohne Typ") + ", " + buf0.byteLength + " Bytes).", neuLernen: true };
  const dl = new URL(st.download); dl.searchParams.set("msgId", msg);
  for (let i = 0; i < 40; i++) {
    await pause(i < 5 ? 1000 : 2000);
    const d = await fetch(dl.toString(), { credentials: "include", cache: "no-store" });
    if (!d.ok) continue;
    const typ = d.headers.get("content-type") || ""; const buf = await d.arrayBuffer();
    if (istDatei(typ, buf)) return { ok: true, daten: b64aus(buf), typ };
  }
  return { ok: false, fehler: "WebUntis hat den Bericht nicht rechtzeitig fertiggestellt. Bitte noch einmal versuchen." };
}
// Alte, nicht mehr gültige Lern-Adressen (0.6) entfernen
chrome.storage.local.remove(["saWuExport", "saWuExportBlob"]);

// LEB-online: bereitgelegtes Notenpaket (aus der Notenübersicht der Startseite) an das Fenster „Bewerten“/„Anlegen“ geben.
// Liegt nur in chrome.storage.session (verschwindet beim Schließen von Chrome) und gilt höchstens 12 Stunden.
chrome.runtime.onMessage.addListener((m, sender, antwort) => {
  if (m.cmd !== "leb-paket") return;
  chrome.storage.session.get("saLeb").then(({ saLeb }) => {
    if (!saLeb || !saLeb.zeit || Date.now() - saLeb.zeit > 12 * 3600 * 1000) return antwort({ paket: null });
    antwort({ paket: saLeb });
  }).catch(() => antwort({ paket: null }));
  return true;
});

// Zuordnungen aus meine-einstellungen.js (leb: { adresse, ziele: { "<lerngruppe>": { bereich: "kurse"|"klassen", id: "1400" } } }) plus gelernte
async function lebZiele() {
  const { saLebZiele, saEinstellungen } = await chrome.storage.local.get(["saLebZiele", "saEinstellungen"]);
  const e = (saEinstellungen && saEinstellungen.e && saEinstellungen.e.leb) || {};
  const aus = {};
  for (const [g, z] of Object.entries(e.ziele || {})) if (z && /^(kurse|klassen)$/.test(z.bereich || "") && /^\d+$/.test(String(z.id || ""))) aus[g] = { bereich: z.bereich, id: String(z.id) };
  return { ziele: { ...aus, ...(saLebZiele || {}) }, adresse: /^https:\/\/[a-z0-9.-]+$/i.test(String(e.adresse || "").replace(/\/+$/, "")) ? String(e.adresse).replace(/\/+$/, "") : null };
}
// LEB-online direkt: Sitzung (nur Sitzungsspeicher), Adresse und gelernte Zuordnung Lerngruppe → Klasse/Kurs (nur Kennungen)
chrome.runtime.onMessage.addListener((m, sender, antwort) => {
  if (m.cmd === "leb-sitzung") {
    if (/^https:\/\/[a-z0-9.-]+$/i.test(m.origin || "") && /^[\w-]{10,200}$/.test(m.sid || "")) {
      const t = sender && sender.tab;
      if (!t || (sender.frameId && sender.frameId !== 0)) return;
      chrome.storage.session.set({ saLebSitzung: { origin: m.origin, tabId: t.id, windowId: t.windowId, zeit: Date.now() } });
      chrome.storage.local.set({ saLebOrigin: m.origin });
    }
    return;
  }
  if (m.cmd === "leb-ziel") {
    if (!m.gruppe || !/^(kurse|klassen)$/.test(m.bereich || "") || !/^\d+$/.test(String(m.id || ""))) return;
    chrome.storage.local.get("saLebZiele").then(({ saLebZiele }) => {
      const z = saLebZiele || {}; z[m.gruppe] = { bereich: m.bereich, id: String(m.id) };
      return chrome.storage.local.set({ saLebZiele: z });
    }).then(() => antwort({ ok: true })).catch(() => antwort({ ok: false }));
    return true;
  }
  if (m.cmd === "leb-stand") {
    if (!/^(kurse|klassen)$/.test(m.bereich || "") || !/^\d+$/.test(String(m.id || "")) || !Array.isArray(m.liste)) return;
    (async () => {
      const { ziele } = await lebZiele();
      const gruppe = Object.keys(ziele).find(g => ziele[g].bereich === m.bereich && String(ziele[g].id) === String(m.id)) || `${m.bereich}:${m.id}`;
      const liste = m.liste.slice(0, 40).map(e => ({ bez: String(e.bez || "").slice(0, 80), datum: String(e.datum || "").slice(0, 10), art: +e.art || 0, noten: Number.isInteger(e.noten) ? e.noten : null, von: Number.isInteger(e.von) ? e.von : null,
        ...(e.werte && typeof e.werte === "object" ? { fremd: +e.fremd || 0, werte: Object.fromEntries(Object.entries(e.werte).slice(0, 400).filter(([k, v]) => /^[\w-]{1,20}$/.test(k) && (v === null || Number.isInteger(v) && v >= 0 && v <= 6))) } : {}) }));   // nur Kürzel und ganze Noten
      const { saLebStand } = await chrome.storage.local.get("saLebStand");
      // Stände der letzten 200 Tage reichen (ein Schulhalbjahr); ältere fallen weg
      const alt = Object.fromEntries(Object.entries(saLebStand || {}).filter(([k, s]) => k !== gruppe && s && Date.now() - s.zeit < 200 * 864e5));
      await chrome.storage.local.set({ saLebStand: { ...alt, [gruppe]: { zeit: Date.now(), liste } } });
    })().catch(() => { });
    return;
  }
  if (m.cmd === "leb-ziel-holen") {
    lebZiele().then(({ ziele }) => antwort({ ziel: ziele[m.gruppe] || null })).catch(() => antwort({ ziel: null }));
    return true;
  }
  // ILE PLUS: Seite eines Kindes (oder die Klassenliste) im offenen LEB-Tab öffnen. Gleiche Sitzungs-Regel wie leb-oeffnen.
  if (m.cmd === "leb-ile-oeffnen") {
    (async () => {
      const { saLebOrigin, saLebIleKinder = {} } = await chrome.storage.local.get(["saLebOrigin", "saLebIleKinder"]);
      const { saLebSitzung } = await chrome.storage.session.get("saLebSitzung");
      const origin = (saLebSitzung && saLebSitzung.origin) || saLebOrigin;
      if (!origin) return { ok: false, fehler: "Der Helfer kennt LEB-online noch nicht. Bitte LEB-online einmal öffnen und anmelden." };
      let tab = null, sid = null;
      if (saLebSitzung && saLebSitzung.tabId != null) {
        try { const r = await chrome.tabs.sendMessage(saLebSitzung.tabId, { cmd: "leb-sid-jetzt" }, { frameId: 0 });
          if (r && r.origin === origin && r.sid && /^[\w-]{10,200}$/.test(r.sid)) { tab = saLebSitzung.tabId; sid = r.sid; } } catch { }
      }
      if (!tab) return { ok: false, fehler: "Bitte LEB-online in einem Tab öffnen und anmelden (nur in einem Fenster). Dann hier noch einmal klicken, der Helfer schaltet diesen Tab weiter." };
      const id = saLebIleKinder[m.k]; const e = encodeURIComponent; let url, hinweis;
      if (id && /^\d+$/.test(id.schueler || "")) { const kurs = id.bereich === "kurse";
        url = `${origin}/ile/details/index.php?sid=${e(sid)}&bereich=${kurs ? "kurse" : "klassen"}&${kurs ? "kurse_id=" + e(id.kurse_id) + "&kurse_schueler_id=" : "klassen_id=" + e(id.klassen_id) + "&klassen_schueler_id="}${e(id.schueler)}`; }
      else { url = `${origin}/ile/index.php?sid=${e(sid)}&bereich=klassen`; hinweis = "Einmalig: In ILE PLUS die Klasse öffnen. Danach kennt der Helfer die Kinder und öffnet sie direkt."; }
      await chrome.tabs.update(tab, { url, active: true });
      try { if (saLebSitzung.windowId != null) await chrome.windows.update(saLebSitzung.windowId, { focused: true }); } catch { }
      return { ok: true, hinweis };
    })().then(antwort).catch(e => antwort({ ok: false, fehler: "Helfer-Fehler (" + String((e && e.message) || e) + ")." }));
    return true;
  }
  // LEB-online nur nach vorn holen (Startseite › Werkzeuge). Schaltet den offenen Tab nicht weiter, damit nichts Ungespeichertes verloren geht.
  if (m.cmd === "leb-zeigen") {
    (async () => {
      const { saLebOrigin } = await chrome.storage.local.get("saLebOrigin");
      const { saLebSitzung } = await chrome.storage.session.get("saLebSitzung");
      const origin = (saLebSitzung && saLebSitzung.origin) || saLebOrigin || (await lebZiele()).adresse;
      if (!origin) return { ok: false, fehler: "Der Helfer kennt LEB-online noch nicht. Bitte LEB-online einmal selbst öffnen und anmelden." };
      if (saLebSitzung && saLebSitzung.tabId != null) {
        // Ein zweiter LEB-Tab meldet den ersten ab: Solange der bekannte Tab noch bei LEB-online ist, immer diesen nehmen
        let tab = null; try { tab = await chrome.tabs.get(saLebSitzung.tabId); } catch (e) { /* Tab ist geschlossen: unten neu öffnen */ }
        if (tab && String(tab.url || "").startsWith(origin + "/")) {
          await chrome.tabs.update(tab.id, { active: true }); await chrome.windows.update(tab.windowId, { focused: true }); return { ok: true };
        }
      }
      await chrome.tabs.create({ url: origin + "/" });
      return { ok: true };
    })().then(antwort).catch(e => antwort({ ok: false, fehler: "LEB-online ließ sich nicht öffnen. Bitte selbst in einem Tab öffnen." }));
    return true;
  }
  if (m.cmd === "leb-oeffnen") {
    (async () => {
      const { saLebOrigin } = await chrome.storage.local.get("saLebOrigin");
      const { ziele, adresse } = await lebZiele();
      const { saLebSitzung } = await chrome.storage.session.get("saLebSitzung");
      const origin = (saLebSitzung && saLebSitzung.origin) || saLebOrigin || adresse;
      if (!origin) return { ok: false, fehler: "Der Helfer kennt LEB-online noch nicht. Bitte LEB-online einmal öffnen, anmelden und Noten PLUS anklicken. Danach klappt der direkte Weg." };
      const ziel = ziele[m.gruppe];
      // Nie einen neuen Tab mit gespeicherter Sitzungsnummer öffnen: LEB-online meldet dann ab.
      // Stattdessen den offenen LEB-Tab nach seiner aktuellen Sitzung fragen und genau diesen Tab weiterschalten.
      let tab = null, sid = null;
      if (saLebSitzung && saLebSitzung.tabId != null) {
        try {
          const r = await chrome.tabs.sendMessage(saLebSitzung.tabId, { cmd: "leb-sid-jetzt" }, { frameId: 0 });
          if (r && r.origin === origin && r.sid && /^[\w-]{10,200}$/.test(r.sid)) { tab = saLebSitzung.tabId; sid = r.sid; }
        } catch { }
      }
      if (!tab) return { ok: false, fehler: "Bitte LEB-online in einem Tab öffnen und anmelden (nur einmal, nicht in mehreren Fenstern). Dann hier noch einmal klicken, der Helfer schaltet dann genau diesen Tab weiter. Alternativ in LEB Noten PLUS › Kurse bzw. Klassen anklicken, der Helfer macht von dort weiter." };
      let url, hinweis;
      if (ziel) { url = `${origin}/lernstandskontrolle/${ziel.bereich}/leistungen/index.php?sid=${encodeURIComponent(sid)}&${ziel.bereich === "kurse" ? "kurse_id" : "zeug_klassen_faecher_id"}=${encodeURIComponent(ziel.id)}`; hinweis = "Der LEB-Tab zeigt jetzt die Leistungsüberprüfungen."; }
      else { url = `${origin}/lernstandskontrolle/kurse/index.php?sid=${encodeURIComponent(sid)}`; hinweis = "Einmalig: In LEB-online die Zeile dieser Lerngruppe anklicken und „Merken und weiter“."; }
      await chrome.tabs.update(tab, { url, active: true });
      try { if (saLebSitzung.windowId != null) await chrome.windows.update(saLebSitzung.windowId, { focused: true }); } catch { }
      return { ok: true, hinweis };
    })().then(antwort).catch(e => antwort({ ok: false, fehler: "Helfer-Fehler (" + String((e && e.message) || e) + ")." }));
    return true;
  }
});

/* IServ-Klassenbuch: Statistik-Export für die Akten (ab 0.25).
   Gleicher Weg wie bei WebUntis: Die Startseite meldet „warten“ und öffnet das Klassenbuch in IServ. Die Lehrkraft klickt dort
   wie gewohnt auf Exportieren (auch mehrere Dateien, z. B. eine je Kind). Der Helfer hält diese Downloads an (nur IServ,
   nur Tabellen/PDF, nur innerhalb von 10 Minuten nach „warten“),
   holt die Datei selbst über die Anmeldung im Browser und löscht den Download, damit keine Datei mit Klarnamen im
   Download-Ordner liegen bleibt. Klappt das Selbst-Holen nicht (z. B. weil IServ die Datei nur auf ein Formular hin erzeugt),
   lässt er den Download weiterlaufen und sagt Bescheid. Die Datei liegt nur im Arbeitsspeicher (storage.session), bis die
   Startseite sie abholt; die Startseite ersetzt die Namen lokal durch Kürzel. Der Helfer schreibt nichts in IServ. */
const KB_RE = /^https:\/\/[a-z0-9.-]+\/iserv\//i;
const kbFormat = (url, datei, mime) => {
  const f = ((datei || "").match(/\.([a-z0-9]+)$/i) || [])[1] || ((url || "").match(/[?&](?:format|type|_format)=([a-z]+)/i) || [])[1] || "";
  if (f) return f.toLowerCase();
  if (/pdf/i.test(mime || "")) return "pdf"; if (/csv/i.test(mime || "")) return "csv";
  if (/spreadsheetml/i.test(mime || "")) return "xlsx"; if (/excel/i.test(mime || "")) return "xls"; if (/opendocument\.spreadsheet/i.test(mime || "")) return "ods";
  return "";
};
// Download abbrechen; war er schon fertig, die Datei von der Festplatte löschen, dann aus der Liste entfernen.
function kbWeg(id) {
  chrome.downloads.cancel(id, () => { void chrome.runtime.lastError;
    chrome.downloads.search({ id }, l => { const x = (l || [])[0];
      const raus = () => chrome.downloads.erase({ id }, () => void chrome.runtime.lastError);
      if (x && x.state === "complete" && x.exists !== false) chrome.downloads.removeFile(id, () => { void chrome.runtime.lastError; raus(); }); else raus(); }); });
}
// Mehrere Downloads kurz nacheinander: nacheinander in die Liste schreiben, damit keiner verloren geht.
let kbKette = Promise.resolve();
const kbAblegen = datei => (kbKette = kbKette.then(async () => {
  const { saKbDateien } = await sess.get("saKbDateien");
  await sess.set({ saKbDateien: [...(saKbDateien || []), datei].slice(-80), saKbWarten: Date.now() });   // Warten verlängert sich mit jeder Datei
}).catch(() => {}));
async function kbDownload(d) {
  const url = d.finalUrl || d.url || "";
  if (!KB_RE.test(url) && !KB_RE.test(d.referrer || "")) return;
  const { saKbWarten } = await sess.get("saKbWarten");
  if (!saKbWarten || Date.now() - saKbWarten > WU_WARTEN_MS) return;
  const fmt = kbFormat(url, d.filename, d.mime);
  if (fmt && !/^(csv|xls|xlsx|ods|txt|tsv|pdf)$/.test(fmt)) return;
  if (d.referrer && KB_RE.test(d.referrer)) chrome.storage.local.set({ saKbSeite: d.referrer });
  chrome.downloads.pause(d.id, () => void chrome.runtime.lastError);
  const weiter = async text => { chrome.downloads.resume(d.id, () => void chrome.runtime.lastError); await sess.set({ saKbFehler: text }); };
  try {
    if (/^(blob|data):/i.test(url)) return weiter("IServ hat die Datei im Browser erzeugt. Sie liegt jetzt im Download-Ordner: bitte hierher ziehen und danach dort löschen.");
    const r = await fetch(url, { credentials: "include", cache: "no-store" });
    const typ = r.headers.get("content-type") || "";
    const buf = r.ok ? await r.arrayBuffer() : null;
    if (!buf || /text\/html/i.test(typ)) return weiter("IServ gibt die Datei nicht ein zweites Mal heraus" + (r.ok ? "" : " (" + r.status + ")") + ". Sie liegt jetzt im Download-Ordner: bitte hierher ziehen und danach dort löschen.");
    kbWeg(d.id);
    const cd = r.headers.get("content-disposition") || "";
    let name = ((cd.match(/filename\*=UTF-8''([^;]+)/i) || [])[1] || "");
    try { name = decodeURIComponent(name); } catch (e) {}
    name = name || ((cd.match(/filename="?([^";]+)"?/i) || [])[1] || "") || (d.filename || "").split(/[\\/]/).pop() || decodeURIComponent((new URL(url).pathname.split("/").pop()) || "");
    await kbAblegen({ daten: b64aus(buf), typ, format: fmt || kbFormat(name, "", typ), name, zeit: Date.now() });
  } catch (e) {
    await weiter("Abfangen hat nicht geklappt (" + String((e && e.message) || e) + "). Die Datei liegt im Download-Ordner: bitte hierher ziehen und danach dort löschen.");
  }
}
if (chrome.downloads && chrome.downloads.onCreated) chrome.downloads.onCreated.addListener(d => { kbDownload(d).catch(() => {}); });
async function kbExport(m) {
  if (m.op === "warten") {
    await sess.remove(["saKbDateien", "saKbFehler"]); await sess.set({ saKbWarten: Date.now() });
    const { saKbSeite, saKalHost } = await chrome.storage.local.get(["saKbSeite", "saKalHost"]);
    const h = m.host || saKalHost || ""; const host = /^https:\/\/[a-z0-9.-]+$/i.test(h) ? h : ((h.match(/^https:\/\/[a-z0-9.-]+/i) || [])[0] || "");
    const ziel = saKbSeite || (host ? host + "/iserv/classbook" : "");
    if (ziel) chrome.tabs.create({ url: ziel });
    return { ok: true, seite: !!saKbSeite, geoeffnet: !!ziel };
  }
  if (m.op === "abholen") {
    await kbKette;
    const d = await sess.get(["saKbDateien", "saKbFehler", "saKbWarten"]);
    const wartet = !!d.saKbWarten && Date.now() - d.saKbWarten < WU_WARTEN_MS;
    if (d.saKbDateien && d.saKbDateien.length) { await sess.remove("saKbDateien"); return { ok: true, fertig: true, dateien: d.saKbDateien, wartet }; }
    if (d.saKbFehler) { await sess.remove("saKbFehler"); return { ok: false, fehler: d.saKbFehler, wartet }; }
    return { ok: true, fertig: false, wartet };
  }
  if (m.op === "abbrechen") { await sess.remove(["saKbWarten", "saKbDateien", "saKbFehler"]); return { ok: true }; }
  if (m.op === "vergessen") { await chrome.storage.local.remove("saKbSeite"); return { ok: true }; }
  return { ok: false, fehler: "Unbekannter Befehl" };
}
chrome.runtime.onMessage.addListener((m, sender, antwort) => {
  if (m.cmd !== "kb-export") return;
  kbExport(m).then(antwort).catch(e => antwort({ ok: false, fehler: "Helfer-Fehler (" + String((e && e.message) || e) + ")." }));
  return true;
});

/* Schnittstellen-Probe (ab 0.29): eigener Baustein, siehe probe-bg.js */
importScripts("probe-bg.js");
/* WebUntis direkt lesen (ab 0.32): eigener Baustein, siehe webuntis-bg.js */
importScripts("webuntis-bg.js", "webuntis-mehr.js");
/* IServ direkt lesen (ab 0.35): eigener Baustein, siehe iserv-bg.js */
importScripts("iserv-bg.js");
