/* Schulassistenz-Helfer · IServ direkt lesen (ab 0.35)
   Liest über die Anmeldung im Browser: ungelesene Mails im Posteingang, heutige Krankmeldungen (DieSchulApp) und offene Anträge.
   Für die Startseite, je Bereich einzeln schaltbar (anfangs alles aus).
   - Lesen: ausschließlich GET auf die unten aufgeführten Adressen (ISD_WEGE). Der Kasten liest nur die Liste der Mails;
     der Ungelesen-Zähler bleibt dadurch unverändert (am 25.11.2026 geprüft).
   - Ab 0.38 auf ausdrücklichen Klick der Lehrkraft: eine Mail anzeigen (IServ markiert sie dabei als gelesen, der Helfer setzt sie
     sofort wieder auf ungelesen) und per Haken als gelesen markieren. Das ist das Einzige, was der Helfer in IServ ändert:
     das Gelesen-Zeichen einzelner Mails (isdGelesen, feste Adresse und fester Aufbau der Anfrage). Er löscht, verschiebt und sendet nichts.
     „Antworten“ öffnet die Mail nur in IServ, geschrieben und gesendet wird dort von der Lehrkraft.
   - Nur von Seiten des Helfers aus aufrufbar.
   - Klarnamen verlassen diesen Baustein nur, wenn die Lehrkraft im Kasten „Namen zeigen“ einschaltet (dann zusätzlich zu den Kürzeln,
     nur für die Anzeige in der Startseite dieses Browsers). Sonst gilt: Absender und Betreff werden hier mit der Kürzelliste ersetzt (unbekannte Absender
     bekommen wie im Helfer-Fenster P1, P2 …), Krankmeldungen werden nur für Kinder aus deinen Kürzellisten weitergegeben, als Kürzel.
     Die Notiz einer Krankmeldung (kann Gesundheitsangaben enthalten) wird nie gelesen.
   - Ab 0.64: Krankmeldungen seit Schuljahresbeginn für die Fehlzeiten-Ampel, wenn die Regel dort eingeschaltet ist (Teil „krankjahr“).
   - Ab 0.64: Klausurplan (Klassenarbeiten) für den Kasten „Prüfungen“, wenn WebUntis die Prüfungen für das Konto nicht freigibt.
     Übernommen werden Bezeichnung, Klassen und Zeit; „Beschreibung“ und „Sichtbar“ bleiben hier. */
try { if (typeof SAPseudo === "undefined") importScripts("pseudo.js"); } catch (e) {}
const ISD_HOST = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
const ISD_WEGE = [
  /^\/iserv\/mail$/,
  /^\/iserv\/app\/navigation\/badges$/,
  /^\/iserv\/mail\/api\/v2\/account\/[^/?#]+\/mailbox$/,
  /^\/iserv\/mail\/api\/v2\/account\/[^/?#]+\/message\?flag%5Bseen%5D=false&limit=\d+&offset=0&order=desc&sort=date&mailbox%5B%5D=[\w%.~-]+$/,
  /^\/iserv\/mail\/api\/v2\/account\/[^/?#]+\/mailbox\/[\w%.~-]+\/message\/\d+$/,
  /^\/iserv\/dieschulapp\/api\/1\.0\/sickNotes\/\?filterBy=[\w:().,-]+$/,
  /^\/iserv\/dieschulapp\/api\/1\.0\/user-requests-to-school\/student-absences\/meta\/\?filterBy=accepted:is\(null\)$/,
  /^\/iserv\/calendar\/api\/plugin\?plugin=exam-plan&start=\d{4}-\d\d-\d\d&end=\d{4}-\d\d-\d\d$/
];
class IsdFehler extends Error { constructor(art, text) { super(text); this.art = art; } }
async function isdHolen(o, weg, alsText) {
  if (!ISD_WEGE.some(w => w.test(weg))) throw new IsdFehler("intern", "Adresse nicht erlaubt: " + weg.split("?")[0]);
  let r;
  try { r = await fetch(o + weg, { method: "GET", credentials: "include", cache: "no-store", redirect: "follow", headers: { Accept: alsText ? "text/html" : "application/json" } }); }
  catch (e) { throw new IsdFehler("netz", "IServ ist gerade nicht erreichbar."); }
  const ct = r.headers.get("content-type") || "";
  if (r.status === 401 || r.status === 403 || (r.redirected && /\/(login|auth)/.test(r.url)) || (!alsText && r.ok && !/json/i.test(ct))) throw new IsdFehler("abgemeldet", "Bitte in diesem Browser bei IServ anmelden.");
  if (r.status === 404) throw new IsdFehler("fehlt", "Diesen Bereich gibt es an dieser Schule nicht.");
  if (!r.ok) throw new IsdFehler("antwort", "IServ antwortet mit " + r.status + ".");
  if (alsText) { const t = await r.text(); if (/name="_password"|id="login/i.test(t)) throw new IsdFehler("abgemeldet", "Bitte in diesem Browser bei IServ anmelden."); return t; }
  try { return await r.json(); } catch (e) { throw new IsdFehler("antwort", "IServ hat keine Daten geliefert."); }
}

/* ---- Namen zu Kürzeln (bleibt in diesem Baustein) ---- */
async function isdNamen() {
  const v = await chrome.storage.local.get({ liste: [], ichName: "", personenAuto: {} });
  const liste = (v.liste || []).slice();
  if (v.ichName && typeof SAPseudo !== "undefined") { const t = v.ichName.trim().split(/\s+/); const n = t.pop(); SAPseudo.addPerson(t.join(" "), n, "L-ICH", liste); }
  return { liste, auto: new Map(Object.entries(v.personenAuto || {})), autoVorher: JSON.stringify(v.personenAuto || {}) };
}
// Text mit Kürzeln statt Namen; Verdachtsstellen (mögliche weitere Namen) werden ebenfalls ersetzt
function isdErsetzen(text, N) {
  if (typeof SAPseudo === "undefined") return "";
  const r = SAPseudo.pseudonymisieren(String(text || ""), N.liste, N.auto, { kopf: false });
  (r.verdacht || []).forEach(h => h.an = true);
  return SAPseudo.verdachtAnwenden(r.text, r.verdacht || []);
}
// Eine Person als Kürzel; unbekannte Absender bekommen ein P-Kürzel (wie im Helfer-Fenster), Kinder ohne Kürzel: null
function isdPerson(name, N, neuErlaubt) {
  if (typeof SAPseudo === "undefined") return null;
  const form = SAPseudo.namensForm(String(name || "").replace(/\s+/g, " ").trim()); if (!form) return null;
  const r = SAPseudo.pseudonymisieren(form, N.liste, N.auto, { kopf: false });
  const t = r.text.trim();
  if (r.ersetzt > 0 && !/\s/.test(t)) return t;
  if (!neuErlaubt) return null;
  return SAPseudo.autoNeu(N.auto, form, new Set(N.liste.map(x => (x.kurz || "").trim())));
}

// Frisch lesen, bevor P-Kürzel vergeben werden: Während IServ antwortet, kann das Helfer-Fenster in einem Tab schon welche vergeben haben.
async function isdAutoFrisch(N) {
  const v = await chrome.storage.local.get({ personenAuto: {} });
  N.auto = new Map(Object.entries(v.personenAuto || {})); N.autoVorher = JSON.stringify(v.personenAuto || {});
}
// Neu vergebene P-Kürzel sofort merken, damit dieselbe Person überall dasselbe Kürzel behält
async function isdAutoMerken(N) {
  const jetzt = Object.fromEntries(N.auto);
  if (JSON.stringify(jetzt) === N.autoVorher) return;
  await chrome.storage.local.set({ personenAuto: jetzt }); N.autoVorher = JSON.stringify(jetzt);
}

// Klausurplan: „Mathearbeit Nr. 1 (Klausur) - Klasse 10a, Klasse 10b“ → Bezeichnung, Art, Klassen (reine Funktion)
function isdKlausuren(j) {
  return (Array.isArray(j) ? j : []).map(x => {
    const t = String((x && x.title) || "").replace(/\s+/g, " ").trim();
    const m = t.match(/^(.*\S)\s*\(([^()]*)\)\s*-\s*(.+)$/), g = ((x && x.displayFields) || []).find(f => f && f.label === "Gruppen");
    const klassen = String((g && g.text) || (m && m[3]) || "").split(",").map(k => k.trim().replace(/^(Klasse|Jahrgang)\s+/i, "")).filter(Boolean).join(", ");
    const a = String((x && x.start) || ""), e = String((x && x.end) || ""), zeit = v => (v.match(/T(\d\d:\d\d)/) || [])[1] || "";
    return { tag: a.slice(0, 10), von: x && x.allDay ? "" : zeit(a), bis: x && x.allDay ? "" : zeit(e), name: (m ? m[1] : t).slice(0, 120), art: m ? m[2].slice(0, 40) : "", fach: "", klassen, raeume: "", anzahl: null, text: "" };
  }).filter(x => /^\d{4}-\d\d-\d\d$/.test(x.tag) && x.name);
}

const isdIso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
async function isdLesen(o, teile, namen, von) {
  const N = await isdNamen();
  const aus = {}, fehler = {};
  const teil = async (name, f) => { if (!teile.includes(name)) return; try { aus[name] = await f(); } catch (e) { if (e.art === "abgemeldet" || e.art === "netz") throw e; fehler[name] = String(e.message || e); } };
  await teil("mail", async () => {
    const html = await isdHolen(o, "/iserv/mail", true);
    const m = html.match(/<script id="php-data" type="application\/json">([\s\S]*?)<\/script>/);
    let konto = null; try { konto = Object.keys(JSON.parse(m[1]).accounts.valid)[0]; } catch (e) {}
    if (!konto) throw new IsdFehler("antwort", "Das Mailkonto wurde auf der IServ-Mailseite nicht gefunden.");
    const basis = "/iserv/mail/api/v2/account/" + encodeURIComponent(konto);
    const mb = await isdHolen(o, basis + "/mailbox");
    const inbox = mb && mb.mailboxes && mb.mailboxes.inbox;
    if (!inbox || !inbox.mailboxId) throw new IsdFehler("antwort", "Der Posteingang wurde nicht gefunden.");
    let briefe = null; try { const b = await isdHolen(o, "/iserv/app/navigation/badges"); if (typeof b.parentletter === "number") briefe = b.parentletter; } catch (e) { if (e.art === "abgemeldet" || e.art === "netz") throw e; }
    let liste = [];
    if (inbox.unreadCount > 0) {
      const l = await isdHolen(o, basis + "/message?flag%5Bseen%5D=false&limit=25&offset=0&order=desc&sort=date&mailbox%5B%5D=" + encodeURIComponent(inbox.mailboxId));
      await isdAutoFrisch(N);
      liste = ((l && l.items) || []).filter(x => x.read === false).map(x => {
        const a = (x.from || [])[0] || {};
        return { id: String((x.id && x.id.uid) != null ? x.id.uid : "") + "@" + String(x.date || "").slice(0, 19), mb: String((x.id && x.id.mailboxId) || ""), uid: x.id && x.id.uid, zeit: String(x.date || ""), von: isdPerson(a.personal || a.mailbox || "", N, true) || "?", betreff: isdErsetzen(x.subject, N).slice(0, 140), anhang: (x.attachmentCount || 0) > 0,
          klar: namen ? { von: String(a.personal || a.mailbox || "").slice(0, 80), betreff: String(x.subject || "").slice(0, 140) } : undefined };
      });
      await isdAutoMerken(N);
    }
    return { ungelesen: typeof inbox.unreadCount === "number" ? inbox.unreadCount : liste.length, liste, elternbriefe: briefe };
  });
  await teil("krank", async () => {
    const h = isdIso(new Date());
    const l = await isdHolen(o, "/iserv/dieschulapp/api/1.0/sickNotes/?filterBy=sickFromDateAsString:smallerOrEqualThan(" + h + "),sickTillDateAsString:greaterOrEqualThan(" + h + ")");
    const alle = Array.isArray(l) ? l : [], meine = [], da = new Set();
    const kuerzel = new Set(N.liste.map(r => (r.kurz || "").trim()).filter(k => k && k !== "L-ICH"));
    for (const x of alle) {
      const u = x.sickUser || {};
      // alle Kürzel des Kindes (es kann in mehreren Lerngruppen sein), nur aus den eigenen Kürzellisten
      let ks = SAPseudo.kuerzelVon(u.forename, u.surname, N.liste).filter(x => kuerzel.has(x));
      if (!ks.length) { const e = isdPerson(((u.forename || "") + " " + (u.surname || "")).trim() || u.displayname, N, false); if (e && kuerzel.has(e)) ks = [e]; }
      if (!ks.length) continue;
      const k = ks.join(" · ");
      const key = k + "|" + x.sickFromDateAsString + "|" + x.sickTillDateAsString; if (da.has(key)) continue; da.add(key);
      meine.push({ kuerzel: k, klasse: String((u.mainCourse && u.mainCourse.name) || "").slice(0, 30), von: String(x.sickFromDateAsString || ""), bis: String(x.sickTillDateAsString || ""),
        stVon: typeof x.sickFromLessonNumber === "number" ? x.sickFromLessonNumber : null, stBis: typeof x.sickTillLessonNumber === "number" ? x.sickTillLessonNumber : null,
        beurlaubung: x.type === "exeat", schriftlich: !!x.hasWrittenConfirmation, offen: x.status === "open",
        klar: namen ? (((u.forename || "") + " " + (u.surname || "")).trim() || String(u.displayname || "")).slice(0, 80) : undefined });   // note (Freitext) wird nie gelesen
    }
    return { schule: alle.length, meine: meine.sort((a, b) => a.kuerzel.localeCompare(b.kuerzel, "de", { numeric: true })) };
  });
  // Krankmeldungen seit einem Tag (ab 0.64, für die Fehlzeiten-Ampel): nur eigene Kinder, nur Kürzel, Tage und Stunden. Notiz, Melder und Grund bleiben ungelesen.
  await teil("krankjahr", async () => {
    if (!/^\d{4}-\d\d-\d\d$/.test(von || "")) throw new IsdFehler("intern", "Der Beginn des Zeitraums fehlt.");
    const l = await isdHolen(o, "/iserv/dieschulapp/api/1.0/sickNotes/?filterBy=sickFromDateAsString:greaterOrEqualThan(" + von + ")");
    const alle = Array.isArray(l) ? l : [], kuerzel = new Set(N.liste.map(r => (r.kurz || "").trim()).filter(k => k && k !== "L-ICH")), liste = [], bis = new Map();
    for (const x of alle) {
      const st = x.sickTillLessonNumber; if (typeof st === "number") bis.set(st, (bis.get(st) || 0) + 1);
      const u = x.sickUser || {}, ks = SAPseudo.kuerzelVon(u.forename, u.surname, N.liste).filter(k => kuerzel.has(k)); if (!ks.length) continue;
      const a = String(x.sickFromDateAsString || "").slice(0, 10), e = String(x.sickTillDateAsString || "").slice(0, 10) || a; if (!/^\d{4}-\d\d-\d\d$/.test(a)) continue;
      liste.push({ ks, von: a, bis: e < a ? a : e, stVon: typeof x.sickFromLessonNumber === "number" ? x.sickFromLessonNumber : null, stBis: typeof st === "number" ? st : null, beurlaubung: x.type === "exeat" });
    }
    // letzte Stunde eines gemeldeten ganzen Tages: der häufigste Wert an dieser Schule
    return { liste, tagEnde: ([...bis].sort((p, q) => q[1] - p[1])[0] || [8])[0] };
  });
  await teil("antraege", async () => {
    const j = await isdHolen(o, "/iserv/dieschulapp/api/1.0/user-requests-to-school/student-absences/meta/?filterBy=accepted:is(null)");
    return { offen: typeof (j && j.numberOfResults) === "number" ? j.numberOfResults : null };
  });
  await teil("klausuren", async () => {
    // ab Montag dieser Woche (für die Zählung je Woche in der Wochenansicht), zehn Wochen voraus
    const h = new Date(), b = new Date(); h.setDate(h.getDate() - ((h.getDay() + 6) % 7)); b.setDate(b.getDate() + 70);
    return isdKlausuren(await isdHolen(o, "/iserv/calendar/api/plugin?plugin=exam-plan&start=" + isdIso(h) + "&end=" + isdIso(b)));
  });
  return { ok: true, stand: Date.now(), daten: aus, fehler };
}

/* ---- Einzelne Mail: anzeigen und Gelesen-Zeichen setzen (nur auf Klick der Lehrkraft) ---- */
async function isdKonto(o) {
  const html = await isdHolen(o, "/iserv/mail", true);
  const m = html.match(/<script id="php-data" type="application\/json">([\s\S]*?)<\/script>/);
  let konto = null; try { konto = Object.keys(JSON.parse(m[1]).accounts.valid)[0]; } catch (e) {}
  if (!konto) throw new IsdFehler("antwort", "Das Mailkonto wurde auf der IServ-Mailseite nicht gefunden.");
  return konto;
}
const ISD_MB = /^[A-Za-z0-9+/=_-]{1,200}$/;
// Die einzige schreibende Anfrage des Helfers an IServ: Gelesen-Zeichen einer Mail setzen oder zurücknehmen
async function isdGelesen(o, konto, mb, uid, gelesen) {
  if (!ISD_MB.test(mb) || !Number.isInteger(uid) || uid < 0) throw new IsdFehler("intern", "Ungültige Mail-Kennung.");
  let r;
  try {
    r = await fetch(o + "/iserv/mail/api/v2/account/" + encodeURIComponent(konto) + "/message", { method: "PATCH", credentials: "include", cache: "no-store",
      headers: { Accept: "application/json", "Content-Type": "application/json", "X-ISERV-CSRF-PROTECTION": "yes pls" },
      body: JSON.stringify({ patch: { read: gelesen === true }, messages: { [mb]: [uid] } }) });
  } catch (e) { throw new IsdFehler("netz", "IServ ist gerade nicht erreichbar."); }
  if (r.status === 401 || r.status === 403) throw new IsdFehler("abgemeldet", "IServ hat die Änderung abgelehnt. Bitte bei IServ anmelden und noch einmal versuchen.");
  if (!r.ok) throw new IsdFehler("antwort", "IServ antwortet mit " + r.status + ".");
  return true;
}
const isdHtmlText = h => String(h || "").replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|li|tr|h\d)>/gi, "\n").replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
async function isdMail(o, m) {
  const mb = String(m.mb || ""), uid = Number(m.uid);
  if (!ISD_MB.test(mb) || !Number.isInteger(uid) || uid < 0) throw new IsdFehler("intern", "Ungültige Mail-Kennung.");
  const konto = await isdKonto(o);
  if (m.op === "gelesen" || m.op === "ungelesen") { await isdGelesen(o, konto, mb, uid, m.op === "gelesen"); return { ok: true }; }
  if (m.op === "antworten") {
    // Öffnet die Mail in IServ in einem neuen Tab, dort antwortet die Lehrkraft selbst. Der Helfer schreibt und sendet keine Mail.
    let ordner = ""; try { ordner = atob(mb.replace(/-/g, "+").replace(/_/g, "/")); } catch (e) {}
    if (!ordner || /[\u0000-\u001f]/.test(ordner)) throw new IsdFehler("intern", "Der Ordner der Mail ist unbekannt.");
    await chrome.tabs.create({ url: o + "/iserv/mail/" + encodeURIComponent(konto) + "/" + encodeURIComponent(ordner) + "/" + uid });
    return { ok: true };
  }
  if (m.op !== "zeigen") throw new IsdFehler("intern", "Unbekannter Auftrag.");
  const j = await isdHolen(o, "/iserv/mail/api/v2/account/" + encodeURIComponent(konto) + "/mailbox/" + encodeURIComponent(mb) + "/message/" + uid);
  // IServ markiert die Mail beim Abruf als gelesen. Angezeigt heißt hier noch nicht erledigt: sofort wieder auf ungelesen setzen.
  let zurueck = true; try { await isdGelesen(o, konto, mb, uid, false); } catch (e) { zurueck = false; }
  const c = (j && j.content) || {};
  let text = (c.plain || []).map(x => (x && x.content) || "").join("\n").trim();
  if (!text) text = isdHtmlText((c.rich || []).map(x => (x && x.content) || "").join("\n"));
  text = text.replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  const lang = text.length > 6000; if (lang) text = text.slice(0, 6000);
  const anhaenge = ((j && j.attachments) || []).length;
  if (m.namen === true) return { ok: true, text, gekuerzt: lang, anhaenge, ungelesen: zurueck };
  const N = await isdNamen();
  const aus = isdErsetzen(text, N);
  return { ok: true, text: aus, gekuerzt: lang, anhaenge, ungelesen: zurueck };
}

if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) chrome.runtime.onMessage.addListener((m, sender, antwort) => {
  if (!m || (m.cmd !== "is-direkt" && m.cmd !== "is-mail")) return;
  if (!sender || !String(sender.url || "").startsWith(chrome.runtime.getURL(""))) { antwort({ ok: false, art: "intern", fehler: "Nur von der Startseite aus." }); return; }
  const o = String(m.host || "").replace(/\/+$/, "");
  const teile = (Array.isArray(m.teile) ? m.teile : []).filter(x => ["mail", "krank", "krankjahr", "antraege", "klausuren"].includes(x));
  if (!ISD_HOST.test(o)) { antwort({ ok: false, art: "adresse", fehler: "Die IServ-Adresse fehlt oder passt nicht (https://deine-schule.de)." }); return; }
  // Geführte Einrichtung (ab 0.58): nur prüfen, ob man angemeldet ist (Zähler der Navigation, keine Inhalte)
  if (m.pruefen === true) { isdHolen(o, "/iserv/app/navigation/badges").then(() => antwort({ ok: true, angemeldet: true })).catch(e => antwort({ ok: false, art: e.art || "fehler", fehler: String((e && e.message) || e) })); return true; }
  if (m.cmd === "is-mail") { isdMail(o, m).then(antwort).catch(e => antwort({ ok: false, art: e.art || "fehler", fehler: String((e && e.message) || e) })); return true; }
  if (!teile.length) { antwort({ ok: true, stand: Date.now(), daten: {}, fehler: {} }); return; }
  isdLesen(o, teile, m.namen === true, String(m.von || "")).then(antwort).catch(e => antwort({ ok: false, art: e.art || "fehler", fehler: String((e && e.message) || e) }));
  return true;
});
