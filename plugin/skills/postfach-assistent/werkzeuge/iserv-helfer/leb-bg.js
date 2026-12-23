/* Schulassistenz-Helfer · Wege nach LEB-online (Teil des Hintergrunds, ab 0.66.1)
   Alle Knöpfe „In LEB-online öffnen“ laufen hier durch. LEB-online erlaubt nur eine Anmeldung: Ein zweiter Tab mit eigener Anmeldung meldet den ersten ab.
   Darum: 1. den offenen LEB-Tab suchen (auch nach einem Neustart des Helfers, wenn er sich noch nicht wieder gemeldet hat) und genau diesen weiterschalten,
   2. ist er abgemeldet, ihn nach vorn holen, 3. nur wenn es gar keinen gibt, die Anmeldeseite in einem neuen Tab öffnen.
   In den Fällen 2 und 3 merkt sich der Helfer das Ziel (nur im Sitzungsspeicher, höchstens 15 Minuten) und öffnet es nach der Anmeldung von allein.
   Eine Sitzungsnummer wird nie gespeichert: Sie kommt jedes Mal frisch aus dem Tab. Passwörter liest der Helfer nie. */
const LEB_ADRESSE = /^https:\/\/[a-z0-9.-]+$/i, LEB_SID = /^[\w-]{10,200}$/, LEB_WEITER_MS = 15 * 60e3;
const lebSid = url => { try { const s = new URL(url).searchParams.get("sid") || ""; return LEB_SID.test(s) ? s : ""; } catch (e) { return ""; } };
const lebUrl = (origin, ziel, sid) => `${origin}${ziel.pfad}?sid=${encodeURIComponent(sid)}${ziel.q ? "&" + ziel.q : ""}`;
const lebSitzung = async () => (await chrome.storage.session.get("saLebSitzung")).saLebSitzung || null;

// Adresse von LEB-online: zuletzt benutzt, aus der Einrichtung oder aus einem gerade offenen Tab
async function lebOrigin() {
  const { saLebOrigin, saAdressen } = await chrome.storage.local.get(["saLebOrigin", "saAdressen"]), s = await lebSitzung();
  const bekannt = [s && s.origin, saLebOrigin, (await lebZiele()).adresse, saAdressen && saAdressen.leb && saAdressen.leb.origin].find(o => LEB_ADRESSE.test(o || ""));
  if (bekannt) return bekannt;
  const t = (await chrome.tabs.query({ url: ["https://*/lernstandskontrolle/*", "https://*/klassenbewertungen/*"] }))[0];
  return t && t.url ? new URL(t.url).origin : null;
}
// Läuft in der LEB-Seite: angemeldet? Von einer anderen Seite geöffnet? Sitzungsnummer aus der Adresse, sonst aus den Links der Seite
function lebSeiteAnsehen() {
  const treffer = document.documentElement.innerHTML.match(/[?&](?:amp;)?sid=([\w-]{10,200})/);
  return { neben: !!window.opener, passwort: !!document.querySelector('input[type="password"]'), sid: new URL(location.href).searchParams.get("sid") || (treffer ? treffer[1] : "") };
}
async function lebTabAnsehen(tab) {
  const nurAdresse = { neben: false, passwort: false, sid: lebSid(tab.url) };
  if (tab.discarded) return nurAdresse;   // von Chrome schlafen gelegt: Die Adresse reicht
  try {
    const lesen = chrome.scripting.executeScript({ target: { tabId: tab.id }, func: lebSeiteAnsehen }).then(r => r && r[0] && r[0].result);
    const r = await Promise.race([lesen, new Promise(f => setTimeout(f, 1500))]);   // Ein offenes Meldungsfenster hält die Seite an: nicht ewig warten
    return r ? { neben: !!r.neben, passwort: !!r.passwort, sid: LEB_SID.test(r.sid || "") ? r.sid : "" } : nurAdresse;
  } catch (e) { return nurAdresse; }   // Fehlerseite oder noch nicht geladen
}
/* Der LEB-Tab: zuerst der zuletzt gemeldete, sonst ein angemeldeter, sonst irgendeiner bei LEB-online; bei mehreren der zuletzt benutzte.
   Die kleinen Fenster „Anlegen“ und „Bewerten“ stehen hinten (klein: true), dort können ungespeicherte Noten stehen. */
async function lebTabFinden(origin) {
  const s = await lebSitzung(), klein = new Set((await chrome.windows.getAll({ windowTypes: ["popup"] })).map(w => w.id));
  const alle = (await chrome.tabs.query({ url: origin + "/*" })).sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  const l = await Promise.all(alle.map(async tab => ({ tab, klein: klein.has(tab.windowId), ...(await lebTabAnsehen(tab)) })));
  const rang = x => (x.klein ? 8 : 0) + (x.sid && !x.passwort ? 0 : 4) + (x.neben ? 2 : 0) + (s && x.tab.id === s.tabId ? 0 : 1);
  return l.sort((a, b) => rang(a) - rang(b))[0] || null;
}
async function lebNachVorn(tab) {
  await chrome.tabs.update(tab.id, { active: true });
  try { await chrome.windows.update(tab.windowId, { focused: true }); } catch (e) { /* Fenster gerade geschlossen: Der Tab ist trotzdem gewählt */ }
}
/* Nach der Anmeldung von allein weiter: leb-weiter.js läuft nur auf LEB-online und nur, solange ein Ziel wartet. */
async function lebWeiterEnde() {
  await chrome.storage.session.remove("saLebWeiter");
  try { await chrome.scripting.unregisterContentScripts({ ids: ["leb-weiter"] }); } catch (e) { /* war nicht angemeldet */ }
}
async function lebWeiterMerken(w) {
  await lebWeiterEnde(); await chrome.storage.session.set({ saLebWeiter: { ...w, zeit: Date.now(), versuche: 0 } });
  await chrome.scripting.registerContentScripts([{ id: "leb-weiter", matches: [w.origin + "/*"], js: ["leb-weiter.js"], runAt: "document_idle", persistAcrossSessions: false }]);
}
const LEB_UNBEKANNT = "Der Helfer kennt LEB-online noch nicht. Bitte LEB-online einmal öffnen, anmelden und Noten PLUS anklicken. Danach klappt der direkte Weg.";
// ziel: { pfad, q, was } · was: „die Leistungsüberprüfungen“, steht im Hinweis auf der Anmeldeseite
async function lebHin(ziel, hinweis) {
  const origin = await lebOrigin(); if (!origin) return { ok: false, fehler: LEB_UNBEKANNT };
  const t = await lebTabFinden(origin), angemeldet = !!(t && t.sid && !t.passwort);
  if (t && t.klein) { await lebNachVorn(t.tab); return { ok: false, fehler: "Von LEB-online ist nur noch ein kleines Fenster offen. Bitte dort speichern und es schließen. Klicke dann hier noch einmal." }; }
  const weiter = await lebWeiterMerken({ origin, ziel, tabId: t ? t.tab.id : null, unterwegs: angemeldet }).then(() => true, e => { console.warn("Schulassistenz LEB:", e); return false; });   // ohne Merken geht es mit einem zweiten Klick
  if (!t) await chrome.tabs.create({ url: origin + "/", active: true });
  else if (angemeldet) await chrome.tabs.update(t.tab.id, { url: lebUrl(origin, ziel, t.sid) });
  else if (t.passwort) await chrome.scripting.executeScript({ target: { tabId: t.tab.id }, files: ["leb-weiter.js"] }).catch(() => chrome.tabs.update(t.tab.id, { url: origin + "/" }));
  else await chrome.tabs.update(t.tab.id, { url: origin + "/" });
  if (t) await lebNachVorn(t.tab);
  return { ok: true, angemeldet, hinweis: angemeldet ? hinweis : weiter ? `Bitte melde dich dort an. Danach öffnet der Helfer von allein ${ziel.was}.` : "Bitte melde dich dort an und klicke dann hier noch einmal." };
}

chrome.runtime.onMessage.addListener((m, sender, antwort) => {
  const antworten = p => { p.then(antwort).catch(e => { console.warn("Schulassistenz LEB:", e); antwort({ ok: false, fehler: "LEB-online ließ sich nicht öffnen. Bitte LEB-online selbst in einem Tab öffnen und dann noch einmal klicken." }); }); return true; };
  // Leistungsüberprüfungen der Lerngruppe (Notenübersicht, Noten-Abgleich, „Als Nächstes“)
  if (m.cmd === "leb-oeffnen") return antworten((async () => {
    const z = (await lebZiele()).ziele[m.gruppe], was = "die Leistungsüberprüfungen";
    return z ? lebHin({ pfad: `/lernstandskontrolle/${z.bereich}/leistungen/index.php`, q: `${z.bereich === "kurse" ? "kurse_id" : "zeug_klassen_faecher_id"}=${encodeURIComponent(z.id)}`, was }, "Der LEB-Tab zeigt jetzt die Leistungsüberprüfungen.")
      : lebHin({ pfad: "/lernstandskontrolle/kurse/index.php", q: "", was: "Noten PLUS" }, "Einmalig: In LEB-online die Zeile dieser Lerngruppe anklicken und „Merken und weiter“.");
  })());
  // ILE PLUS: Seite eines Kindes, solange der Helfer es noch nicht kennt die Klassenliste
  if (m.cmd === "leb-ile-oeffnen") return antworten((async () => {
    const { saLebIleKinder = {} } = await chrome.storage.local.get("saLebIleKinder"), id = saLebIleKinder[m.k], e = encodeURIComponent;
    if (!id || !/^\d+$/.test(id.schueler || "")) return lebHin({ pfad: "/ile/index.php", q: "bereich=klassen", was: "ILE PLUS" }, "Einmalig: In ILE PLUS die Klasse öffnen. Danach kennt der Helfer die Kinder und öffnet sie direkt.");
    const kurs = id.bereich === "kurse";
    return lebHin({ pfad: "/ile/details/index.php", q: `bereich=${kurs ? "kurse" : "klassen"}&${kurs ? "kurse_id=" + e(id.kurse_id) + "&kurse_schueler_id=" : "klassen_id=" + e(id.klassen_id) + "&klassen_schueler_id="}${e(id.schueler)}`, was: "ILE PLUS" });
  })());
  // Nur nach vorn holen (Werkzeuge, Einrichtung). Schaltet den offenen Tab nicht weiter, damit nichts Ungespeichertes verloren geht.
  if (m.cmd === "leb-zeigen") return antworten((async () => {
    const origin = await lebOrigin(); if (!origin) return { ok: false, fehler: "Der Helfer kennt LEB-online noch nicht. Bitte LEB-online einmal selbst öffnen und anmelden." };
    const t = await lebTabFinden(origin); if (t) await lebNachVorn(t.tab); else await chrome.tabs.create({ url: origin + "/" });
    return { ok: true };
  })());
  // Meldung von leb-weiter.js: Ist die Anmeldung geschafft?
  if (m.cmd === "leb-weiter") return antworten((async () => {
    const { saLebWeiter: w } = await chrome.storage.session.get("saLebWeiter");
    if (!w || Date.now() - w.zeit > LEB_WEITER_MS) { await lebWeiterEnde(); return {}; }
    if (!sender.tab || sender.frameId || m.origin !== w.origin || (w.tabId != null && sender.tab.id !== w.tabId)) return {};
    w.tabId = sender.tab.id;   // neuer Tab: ab jetzt nur noch dieser
    if (m.passwort) { await chrome.storage.session.set({ saLebWeiter: { ...w, unterwegs: false } }); return { hinweis: `Melde dich hier wie gewohnt an. Danach öffnet der Helfer von allein ${w.ziel.was}.` }; }
    if (w.unterwegs && m.pfad === w.ziel.pfad) { await lebWeiterEnde(); return {}; }   // angekommen
    if (!LEB_SID.test(m.sid || "")) return {};   // Zwischenseite ohne Sitzung: nächste Seite abwarten
    if (w.versuche >= 2) { await lebWeiterEnde(); return {}; }   // LEB-online führt woandershin: nicht im Kreis schicken
    await chrome.storage.session.set({ saLebWeiter: { ...w, unterwegs: true, versuche: w.versuche + 1 } });
    await chrome.tabs.update(w.tabId, { url: lebUrl(w.origin, w.ziel, m.sid) });
    return {};
  })());
  if (m.cmd === "leb-weiter-ende") return antworten(lebWeiterEnde().then(() => ({ ok: true })));
});
