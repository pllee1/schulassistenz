/* Schulassistenz-Helfer – LEB-online: Zusatzfunktionen (ab 0.46)
   1 Zeugnisse › Noteneingabe: Note, AV, SV, Kurserwartung und Begründung (Notensprung) aus Claudes Liste vorausfüllen;
     fehlende Noten auf Wunsch aus dem LEB-Ergebnis vorschlagen (x,5 zugunsten des Kindes).
   2 Klassenbewertungen › Schüler: Sammler für die Konferenz-Mappe. Liest im Hintergrund (nur lesend) die Bewertungsformulare
     aller Kinder (Fehltage, AV/SV der Fachlehrkräfte, Abschluss), die Zeugnis-Noteneingabe der Klassenfächer (Zeugnisnote
     bzw. LEB-Ergebnis) und die Excel-Leistungsübersicht (Kurse, Zeugnisnoten aller Fächer, sobald eingetragen).
   3 Bearbeitungsstand (offene Fächer und Kinder) für die Karte „Als Nächstes“ auf der Startseite (ohne Namen).
   4 Übersicht AV/SV der Fachlehrkräfte für alle Kinder auf einmal (im Sammler).
   5 ILE PLUS › Anlegen: alle sechs Formulare aus der Merkliste (Live-Beobachtung, „ILE+“) und Claudes Tutor-Zeile vorausfüllen.
   6 Noten PLUS › Noteneinteilung: Prozentgrenzen aus dem Notenschlüssel eintragen.
   7 Berichtswesen › Kompetenzen: Kompetenzraster als Excel speichern (fürs Materiallager, ohne Schülerdaten).

   Grundsätze: Der Helfer klickt nie auf Speichern, schickt kein Formular ab, ruft Löschen/Abmelden/holedaten.php nie selbst auf.
   Ausnahme ILE PLUS: Beim Setzen von Förder-/Forderbedarf und Fach löst der Helfer das change-Ereignis der Seite aus; LEB lädt dann
   selbst Felder nach (holedaten.php). Deshalb werden diese Felder zuerst gesetzt, danach wird gewartet und erst dann der Text eingetragen.
   Abgerufen werden nur Seiten zum Lesen (Formulare und Berichte), mit Pause dazwischen. Namen bleiben in diesem Browser
   (chrome.storage.local); an Claude geht nur, was die Lehrkraft selbst kopiert, und das nur mit Kürzeln. */
(() => {
  // Löschen erst nach zweitem Klick (innerhalb von 5 s), damit nichts aus Versehen weg ist
  const zweimal = (b, fn, frage = "Wirklich löschen? Nochmal klicken") => { let t = null; const alt = b.textContent; b.addEventListener("click", ev => { if (!t) { b.textContent = frage; b.classList.add("frage"); t = setTimeout(() => { t = null; b.textContent = alt; b.classList.remove("frage"); }, 5000); return; } clearTimeout(t); t = null; b.textContent = alt; b.classList.remove("frage"); fn(ev); }); };
  if (window.__saLebZusatz) return; window.__saLebZusatz = true;
  const P = location.pathname, Q = new URL(location.href).searchParams;
  const VERBOTEN = /del=|loesch|lösch|delete|logout|abmelden|holedaten|\/form\.php/i;
  const KUERZEL = /^[A-Za-zÄÖÜ]{1,4}\d{1,3}$/;
  const klein = t => String(t == null ? "" : t).replace(/\s+/g, " ").trim();
  const esc = t => String(t == null ? "" : t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const zahl = t => { const m = String(t || "").replace(",", ".").match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; };
  const fmt = x => x == null ? "–" : String(Math.round(x * 100) / 100).replace(".", ",");
  const hjStandard = () => { const m = new Date().getMonth() + 1; return m >= 8 || m === 1 ? "1" : "2"; };

  /* ---------- Adressen und Abrufe (nur lesend) ---------- */
  function adresse(pfad, params) {
    const u = new URL(pfad, location.href); const sid = Q.get("sid"); if (sid) u.searchParams.set("sid", sid);
    for (const [k, v] of Object.entries(params || {})) u.searchParams.set(k, v);
    if (VERBOTEN.test(u.pathname + u.search) || u.origin !== location.origin) throw new Error("Adresse gesperrt");
    return u.href;
  }
  async function holen(url, binaer) {
    const r = await fetch(url, { credentials: "include", cache: "no-store" });
    if (!r.ok) throw new Error("LEB antwortet mit " + r.status);
    const buf = await r.arrayBuffer(); if (binaer) return buf;
    const cs = ((r.headers.get("content-type") || "").match(/charset=([\w-]+)/i) || [])[1] || "windows-1252";
    let t; try { t = new TextDecoder(cs).decode(buf); } catch (e) { t = new TextDecoder("windows-1252").decode(buf); }
    const doc = new DOMParser().parseFromString(t, "text/html");
    if (doc.querySelector('input[type="password"]')) throw new Error("LEB-online hat abgemeldet. Bitte neu anmelden.");
    return doc;
  }
  // Gewählte Option einer abgerufenen Auswahlliste. LEB-online markiert in jedem Feld zwei Einträge als „selected“ (erst den leeren,
  // dann den echten). Wie im Browser gilt der letzte; ein querySelector("option[selected]") träfe den leeren.
  const gewaehlt = s => { const o = s && s.options && s.options[s.selectedIndex]; return o && o.hasAttribute("selected") ? o : null; };
  const istLeb = async () => { if (/leb/i.test(location.hostname)) return true; try { const { saLebOrigin } = await chrome.storage.local.get("saLebOrigin"); return saLebOrigin === location.origin; } catch (e) { return false; } };

  /* ---------- Kürzelliste ---------- */
  let liste = [];
  async function listeLaden() { try { liste = (await chrome.storage.local.get({ liste: [] })).liste || []; } catch (e) { liste = []; } }
  // Alle Kürzel, die zu einem Namen „Nachname, Vorname(n)“ passen (ein Kind kann in mehreren Kürzellisten stehen, z. B. I07 und M13).
  // Vergleich über Nachname + ersten Vornamen, zusätzliche Vornamen auf der Seite oder in der Liste stören nicht.
  // Vergleich ohne Akzente: „Kücük“ = „Kucuk“ = „Kuecuek“, türkisches ı = i, NFD wie NFC
  const nrm = t => String(t || "").normalize("NFC").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").toLowerCase().replace(/[^a-z, -]/g, "").replace(/\s+/g, " ").trim();
  const formen = t => { const a = nrm(t), b = nrm(String(t || "").normalize("NFC").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue")); return a === b ? [a] : [a, b]; };
  const teilen = n => { let nach = "", vor = ""; if (n.includes(",")) [nach, vor] = n.split(/\s*,\s*/); else { const w = n.split(" "); vor = w[0]; nach = w.slice(1).join(" "); } return [nach || "", (vor || "").split(/[ -]/)[0]]; };
  function kandidaten(name) {
    const gesucht = formen(name).map(teilen).filter(([n, v]) => n && v); if (!gesucht.length) return [];
    const aus = new Set();
    for (const r of liste) {
      if (!String(r.orig || "").includes(",")) continue;
      for (const [rn, rv] of formen(r.orig).map(teilen)) if (gesucht.some(([n, v]) => n === rn && v === rv)) aus.add(r.kurz);
    }
    return [...aus];
  }
  function kuerzelVon(name, bevorzugt) {
    const k = kandidaten(name);
    if (k.length === 1) return k[0];
    if (k.length > 1) { const b = k.filter(x => bevorzugt && bevorzugt(x)); return b.length === 1 ? b[0] : ""; }
    if (!window.SAPseudo || !liste.length || !klein(name)) return "";
    let t = ""; try { t = window.SAPseudo.pseudonymisieren(klein(name), liste.slice()).text; } catch (e) { return ""; }
    const da = new Set((t.match(/[A-Za-zÄÖÜ]{1,4}\d{1,3}/g) || []).filter(x => liste.some(r => r.kurz === x)));
    return da.size === 1 ? [...da][0] : "";
  }
  const vorname = k => { const r = liste.find(x => x.kurz === k && /,\s/.test(x.orig)); return r ? r.orig.split(/,\s*/)[1] : ""; };
  function klar(text, k) {
    let t = String(text || ""); const v = vorname(k);
    if (v) t = t.replace(new RegExp("(^|[^A-Za-z0-9ÄÖÜäöü])" + k + "(?![A-Za-z0-9])", "g"), "$1" + v);
    try { if (window.SAPseudo && liste.length) t = window.SAPseudo.zurueck(t, liste).text; } catch (e) {}
    return t;
  }
  // „Kürzel | Schlüssel: Wert | …“ → {KÜRZEL: {schluessel: wert}}
  function zeilenLesen(text) {
    const aus = {}, fehler = [];
    for (const roh of String(text || "").split(/\r?\n/)) {
      const z = roh.replace(/^\s*[-*•]\s*/, "").trim(); if (!z.includes("|")) continue;
      const teile = z.split("|").map(x => x.trim()), k = teile.shift().replace(/[*_`:]/g, "").trim();
      if (!KUERZEL.test(k)) { if (!/k(ü|ue)rzel/i.test(k) && !/^-+$/.test(k)) fehler.push(k.slice(0, 20)); continue; }
      const e = {};
      for (const t of teile) { const m = t.match(/^([^:]{1,30}):\s*([\s\S]*)$/); if (m) e[m[1].toLowerCase().replace(/[^a-zäöü]/g, "")] = m[2].trim().slice(0, 3000); }
      if (Object.keys(e).length) aus[k.toUpperCase()] = Object.assign(aus[k.toUpperCase()] || {}, e);
    }
    return { aus, fehler };
  }
  const wert = (e, ...namen) => { for (const n of namen) for (const k of Object.keys(e)) if (k === n || k.startsWith(n)) return e[k]; return ""; };

  /* ---------- Kasten ---------- */
  const CSS = `:host{all:initial}
    .bar{color-scheme:dark;box-sizing:border-box;background:#191816;color:#efe8da;border-top:4px solid #8fb3e8;border-bottom:1px solid #38342f;padding:10px 12px;font:13.5px/1.45 system-ui,"Segoe UI",sans-serif;overflow-wrap:anywhere}
    .bar.zu .inhalt{display:none}.bar.zu h2{margin:0}
    h2{font:700 14.5px Georgia,serif;margin:0 0 6px;display:flex;gap:6px;align-items:center}h2 span{flex:1;min-width:0}
    h2 small{font:400 12.5px system-ui,"Segoe UI",sans-serif;color:#8fcf9f;margin-left:6px}
    .x{background:none;border:0;color:#aaa196;font-size:18px;cursor:pointer;padding:0 4px;min-width:26px;min-height:26px}
    .x:focus-visible,button:focus-visible,a:focus-visible{outline:2px solid #8fb3e8;outline-offset:2px}
    p{margin:6px 0;color:#aaa196;font-size:12.5px}
    button.b{padding:7px 12px;border-radius:8px;border:1px solid #8fb3e8;background:#8fb3e8;color:#101a2b;font-weight:700;cursor:pointer;font-size:13px}
    button.g{padding:6px 10px;border-radius:8px;border:1px solid #38342f;background:#22201d;color:#efe8da;cursor:pointer;font-size:12.5px}button.frage{border-color:#f28b7d;color:#f28b7d}
    button:disabled{opacity:.5;cursor:default}
    textarea{width:100%;box-sizing:border-box;height:110px;background:#22201d;color:#efe8da;border:1px solid #38342f;border-radius:8px;font:12px Consolas,monospace;margin-top:6px}
    input.n,select.w{background:#22201d;color:#efe8da;border:1px solid #38342f;border-radius:6px;padding:3px 5px;font:inherit}input.n{width:54px}
    .ok{color:#8fcf9f}.warn{color:#e8b86a}.err{color:#ef8f8f}
    table{border-collapse:collapse;width:100%;font-size:12.5px;margin:6px 0}th{text-align:left;color:#aaa196;font-weight:600;border-bottom:1px solid #38342f;padding:3px 4px}
    td{border-bottom:1px solid #2a2724;padding:3px 4px;vertical-align:top}td.z{text-align:center;font-variant-numeric:tabular-nums}
    details{margin-top:8px;border-top:1px solid #38342f;padding-top:6px}summary{cursor:pointer;color:#aaa196;font-size:12.5px}
table.zt th,table.zt td.z{white-space:nowrap;overflow-wrap:normal}table.zt details{margin:0;border:0;padding:0}table.zt .fz{display:flex;gap:6px}table.zt .fz span{flex:none;width:14px;text-align:center}table.zt .fz div{hyphens:auto}
table.zn th,table.zn td:first-child{overflow-wrap:normal;white-space:nowrap}fieldset.was{border:1px solid #38342f;border-radius:8px;margin:8px 0;padding:4px 10px 6px;display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12.5px}fieldset.was legend{color:#aaa196;padding:0 4px}fieldset.was label{display:flex;gap:6px;align-items:center;min-height:24px;cursor:pointer}
    label.c{display:flex;gap:6px;align-items:center;font-size:12.5px;margin:5px 0}label.c.warn{color:#e8b86a}
    dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 10px;margin:8px 0}dt{color:#aaa196}dd{margin:0;white-space:pre-wrap}
    code{font:12px Consolas,monospace;color:#cfc6b6}
    a.b2{display:inline-block;margin:2px 2px;padding:5px 9px;border-radius:8px;border:1px solid #c9a6e8;color:#c9a6e8;text-decoration:none;font-size:12.5px;min-height:24px;box-sizing:border-box}a.b2:hover,a.b2:focus-visible{background:#2e2538;outline:2px solid #c9a6e8}
    button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:2px solid #8fb3e8;outline-offset:1px}`;
  /* Kästen sitzen angedockt neben der Seite (sa-dock.js), auf/zu merkt sich der Helfer je Kasten (chrome.storage.local saLebKastenZu). */
  function kasten(titel, farbe) {
    const host = document.createElement("div"); const root = host.attachShadow({ mode: "closed" });
    root.innerHTML = `<style>${CSS}</style><div class="bar"${farbe ? ` style="border-top-color:${farbe}"` : ""}><h2><span>${esc(titel)}<small class="zf"></small></span><button class="x m" title="Ein-/Ausklappen" aria-expanded="true">–</button><button class="x z" title="Schließen">×</button></h2><div class="inhalt"></div></div>`;
    const bar = root.querySelector(".bar"), m = root.querySelector(".m"), zf = root.querySelector(".zf");
    const setzeZu = (zu, info) => { bar.classList.toggle("zu", zu); m.textContent = zu ? "+" : "–"; m.title = zu ? "Aufklappen" : "Zuklappen"; m.setAttribute("aria-expanded", String(!zu)); zf.textContent = zu && info ? " · " + info : ""; if (window.saDock) window.saDock.zu(host, zu); };
    const merken = async zu => { try { const { saLebKastenZu: z = {} } = await chrome.storage.local.get("saLebKastenZu"); z[titel] = zu; await chrome.storage.local.set({ saLebKastenZu: z }); } catch (e) { /* nur Komfort */ } };
    root.querySelector(".z").addEventListener("click", () => host.remove());
    m.addEventListener("click", () => { const zu = !bar.classList.contains("zu"); setzeZu(zu); merken(zu); });
    if (window.saDock) window.saDock.einhaengen(host); else (document.body || document.documentElement).appendChild(host);
    chrome.storage.local.get("saLebKastenZu").then(v => { if ((v.saLebKastenZu || {})[titel]) setzeZu(true); }).catch(() => {});
    // zuklappen(info): nach dem Füllen zusammenklappen, damit die Felder frei sind (nicht gemerkt)
    return { root, el: root.querySelector(".inhalt"), zuklappen: info => setzeZu(true, info) };
  }
  async function kopieren(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; } }

  /* ---------- Status-Bilder: offen / angefangen / fertig ---------- */
  function statusVon(img) {
    const s = img ? String(img.getAttribute("src") || "") + " " + (img.getAttribute("title") || "") + " " + (img.getAttribute("alt") || "") : "";
    if (!s.trim()) return "";
    if (/cancel|nein|offen|rot\b|red|leer|punkt_gelb/i.test(s)) return "offen";
    if (/idea|edit|stift|angefangen|bearbeitung|punkt_gruen/i.test(s)) return "angefangen";
    if (/ok|apply|check|haken|fertig|accept|done|abgeschlossen|punkt_blau/i.test(s)) return "fertig";
    return "?";
  }
  async function statusMerken(teil) {
    try {
      const { saLebStatus = {} } = await chrome.storage.local.get("saLebStatus");
      const neu = Object.assign({}, saLebStatus, teil, { zeit: Date.now() });
      await chrome.storage.local.set({ saLebStatus: neu });
    } catch (e) {}
  }
  /* Die Bilder reichen nicht: LEB lässt die Glühbirne („angefangen“) stehen, auch wenn alle Noten eingetragen sind.
     Darum zählt die abgerufene Noteneingabe: Haben alle Kinder eine Note (oder einen Vermerk wie „n. b.“), ist das Fach fertig. */
  function standAusNoten(bild, noten) {
    const l = Object.values(noten || {}); if (!l.length) return { status: bild || "?" };
    const n = l.filter(x => x.note != null || x.sonder).length;
    return { status: n === l.length ? "fertig" : n ? "angefangen" : bild === "fertig" ? "fertig" : bild || "offen", noten: n, von: l.length };
  }
  const zaehlen = arr => arr.reduce((o, s) => (o[s || "?"] = (o[s || "?"] || 0) + 1, o), {});

  // Durchschnitt mit Dezimalstellen aus der versteckten Tabelle der Leistungsüberprüfungen (Zeile „Durchschnitt:“ | „2,33“).
  // lsk_hidden enthält in LEB-online nur die gerundete Note, darum zuerst hier lesen.
  function durchschnittVon(lt) {
    if (!lt) return null;
    for (const td of lt.querySelectorAll("td,th")) if (/^durchschnitt:?$/i.test(klein(td.textContent))) {
      let nx = td.nextElementSibling; while (nx && !klein(nx.textContent)) nx = nx.nextElementSibling;
      const v = nx ? zahl(klein(nx.textContent)) : null; if (v != null && v >= 1 && v <= 6) return v;
    }
    return null;
  }

  // Zahl der Leistungsüberprüfungen in der versteckten Tabelle: Datenzeilen ohne Kopf („Bezeichnung“), ohne Durchschnitt-Zeile,
  // ohne Zeilen, die selbst Tabellen enthalten, mit mindestens zwei gefüllten Zellen und einer Note (Ziffer 1–6, auch „2 - gut“ oder „2,0“)
  function lksZahl(lt) {
    let n = 0;
    for (const r of lt.querySelectorAll("tr")) {
      if (r.querySelector("table") || r.querySelector("th")) continue;
      const c = [...r.cells].map(x => klein(x.textContent)); const t = c.join(" ");
      if (/durchschnitt|bezeichnung|leistungsart/i.test(t)) continue;
      if (c.filter(Boolean).length >= 2 && c.some(x => /^[1-6]([,.]0+)?(\s*[-–].*)?$/.test(x) || /^n\.?\s?[bt]\.?$/i.test(x))) n++;
    }
    return n;
  }

  /* ======================================================================
     1 Zeugnis-Noteneingabe vorausfüllen
     ====================================================================== */
  function zeugnisSeite() {
    const form = [...document.forms].find(f => f.querySelector('select[name^="schuljahre_noten_id["]'));
    if (!form) return;
    const el = n => form.elements[n];
    const zeilen = [...form.querySelectorAll('select[name^="schuljahre_noten_id["]')].map(sel => {
      const n = (sel.name.match(/\[(\d+)\]/) || [])[1]; const tr = sel.closest("tr");
      const name = tr ? ([...tr.cells].filter(c => !c.querySelector("select,textarea,input:not([type=hidden])")).map(c => klein(c.textContent)).find(t => /\p{L}{2,}/u.test(t) && !/^\d/.test(t)) || "") : "";
      let ergebnis = durchschnittVon(document.getElementById(`lks_tr[${n}]`));
      if (ergebnis == null && el(`lsk_hidden[${n}]`)) ergebnis = zahl(el(`lsk_hidden[${n}]`).value);
      const letzte = el(`letzte_note[${n}]`) ? zahl(el(`letzte_note[${n}]`).value) : null;
      let anzahl = null; const lt = document.getElementById(`lks_tr[${n}]`);
      if (lt) anzahl = lksZahl(lt);
      return { n, sel, name, ergebnis, letzte, anzahl, av: el(`schuljahre_arbeitsverhalten_id[${n}]`), sv: el(`schuljahre_sozialverhalten_id[${n}]`),
        kursNae: el(`kursstufen_halbjahr_id[${n}]`), begr: el(`begruendung[${n}]`), k: "" };
    });
    if (!zeilen.length) return;
    const fachTitel = klein((document.querySelector("h1,h2,h3,.ueberschrift,title") || {}).textContent || "");
    let daten = {}, asvListe = {}, was = "beides", ausErgebnis = false, meldung = "", art = "ok";
    const { root, el: box, zuklappen } = kasten("Schulassistenz: Zeugnisnoten vorausfüllen");

    const noteOpt = (sel, d) => [...sel.options].find(o => o.id === String(d)) || [...sel.options].find(o => new RegExp("^\\s*" + d + "\\s*[-–]").test(o.textContent));
    const sonderOpt = (sel, t) => [...sel.options].find(o => klein(o.textContent).toLowerCase().replace(/\s/g, "") === t);
    const stufeOpt = (sel, b) => sel && b ? [...sel.options].find(o => new RegExp("^\\s*" + b + "\\s*([-–:]|$)", "i").test(o.textContent)) : null;
    const kursOpt = (sel, a) => sel && a ? ([...sel.options].find(o => new RegExp("^\\s*" + a + "(\\b|-)", "i").test(klein(o.textContent))) || [...sel.options].find(o => o.value === (a === "E" ? "2" : a === "G" ? "1" : "x"))) : null;
    const aktNote = sel => { const o = sel.options[sel.selectedIndex]; if (!o) return ""; const d = (klein(o.textContent).match(/^([1-6])\b/) || [])[1]; return d || (/^-+/.test(klein(o.textContent).replace(/\s/g, "")) ? "" : klein(o.textContent)); };

    function plan(z) {
      const e = z.k ? daten[z.k] : null, p = { felder: [], hinweise: [] };
      const mitNote = was !== "asv", mitAsv = was !== "note";   // Auswahl „Was eintragen?“ (saZgWas); Kurs und Begründung gehören zur Note
      let note = e && mitNote ? wert(e, "note", "zeugnisnote") : "";
      let vonErgebnis = false;
      if (mitNote && !note && ausErgebnis && z.ergebnis != null) {
        const f = z.ergebnis - Math.floor(z.ergebnis);
        // x,5 zugunsten des Kindes (2,5 → 2), darüber aufrunden
        note = String(Math.min(6, Math.max(1, Math.ceil(z.ergebnis - 0.5 - 1e-9)))); vonErgebnis = true;
        if (Math.abs(f - 0.5) < 0.001) p.hinweise.push({ t: "x,5: zugunsten des Kindes gerundet", a: "warn" });
      }
      if (e && e.hinweis) { const t = String(e.hinweis).split("; ").filter(x => /^(AV|SV)\b/.test(x) ? mitAsv : mitNote).join("; "); if (t) p.hinweise.push({ t, a: "warn" }); }
      // Plausibilität
      if (!mitNote) { /* nur AV/SV: Hinweise zu Noten wären hier überflüssig */ } else if (z.anzahl === 0) p.hinweise.push({ t: "keine Noten in Noten PLUS", a: "warn" }); else if (z.anzahl === 1) p.hinweise.push({ t: "nur eine Note", a: "warn" });
      if (note && z.ergebnis == null && z.anzahl !== 0) p.hinweise.push({ t: "kein LEB-Ergebnis zum Vergleich", a: "warn" });
      // Grenzfall: LEB-Ergebnis nahe einer Notengrenze (x,35 bis x,65) → zum Nachsehen markieren
      if (mitNote && z.ergebnis != null) { const f = z.ergebnis - Math.floor(z.ergebnis); if (Math.abs(f - 0.5) <= 0.15 && Math.abs(f - 0.5) >= 0.001) p.hinweise.push({ t: "Grenzfall " + fmt(z.ergebnis) + ": bitte ansehen", a: "warn" }); p.grenz = Math.abs(f - 0.5) <= 0.15; }
      if (note) {
        const d = (String(note).match(/^[1-6]/) || [])[0];
        const o = d ? noteOpt(z.sel, d) : sonderOpt(z.sel, String(note).toLowerCase().replace(/\s/g, ""));
        if (!o) p.hinweise.push({ t: "Note „" + note + "“ gibt es in der Liste nicht", a: "err" });
        else {
          p.felder.push({ el: z.sel, neu: o.value, zeigt: d || klein(o.textContent), note: true, vonErgebnis });
          if (d && z.ergebnis != null && Math.abs(+d - z.ergebnis) >= 1) p.hinweise.push({ t: "weicht vom LEB-Ergebnis " + fmt(z.ergebnis) + " ab", a: "warn" });
          const begr = e ? wert(e, "begründung", "begruendung", "notensprung") : "";
          if (d && z.letzte && Math.abs(+d - z.letzte) >= 2) {
            if (begr && z.begr) p.felder.push({ el: z.begr, neu: klar(begr, z.k), zeigt: "Begründung" });
            else p.hinweise.push({ t: "Notensprung zu " + z.letzte + ": Begründung nötig", a: "warn" });
          } else if (begr && z.begr) p.felder.push({ el: z.begr, neu: klar(begr, z.k), zeigt: "Begründung" });
        }
      }
      // AV/SV: aus Claudes Zeugnisnoten-Liste, sonst aus der AV/SV-Liste der Klassenbewertung (Kachel „Arbeits- und Sozialverhalten“)
      const kb = z.k ? asvListe[z.k] : null;
      for (const [key, selEl, titel] of mitAsv ? [["av", z.av, "AV"], ["sv", z.sv, "SV"]] : []) {
        let b = e ? (String(wert(e, key)).match(/^[a-eA-E]\b/) || [""])[0].toLowerCase() : "", aus = "";
        if (!b && kb && kb[key]) { b = String(kb[key]).toLowerCase(); aus = " (AV/SV-Liste)"; }
        if (!b) continue;
        const o = stufeOpt(selEl, b); if (o) p.felder.push({ el: selEl, neu: o.value, zeigt: titel + " " + b + aus }); else if (selEl) p.hinweise.push({ t: titel + " „" + b + "“ nicht in der Liste", a: "err" });
      }
      if (e && mitNote) {
        const kurs = (String(wert(e, "kursnähj", "kursnaehj", "kursnächsteshalbjahr", "kursnaechsteshalbjahr", "kurserwartung", "kurs")).match(/^[EG]/i) || [""])[0].toUpperCase();
        if (kurs) { const o = kursOpt(z.kursNae, kurs); if (o) p.felder.push({ el: z.kursNae, neu: o.value, zeigt: "Kurs " + kurs }); else if (z.kursNae) p.hinweise.push({ t: "Kurs „" + kurs + "“ nicht in der Liste", a: "err" }); }
      }
      p.felder.forEach(f => { const alt = f.el.value; f.belegt = alt && !/^(0|630|)$/.test(String(alt)) && String(alt) !== String(f.neu) && !(f.el.tagName === "TEXTAREA" && !klein(alt)); });
      return p;
    }
    function zeichnen() {
      const keys = Object.keys(daten), plaene = zeilen.map(z => ({ z, p: plan(z) }));
      const mitFeld = plaene.filter(x => x.p.felder.length), belegt = plaene.filter(x => x.p.felder.some(f => f.belegt)).length;
      const grenzN = plaene.filter(x => x.p.grenz).length;
      const ohneAsv = was !== "note" && !zeilen.some(z => z.k && ((daten[z.k] && (wert(daten[z.k], "av") || wert(daten[z.k], "sv"))) || (asvListe[z.k] && (asvListe[z.k].av || asvListe[z.k].sv))));
      box.innerHTML = `${ohneAsv && (z0 => z0.av || z0.sv)(zeilen[0]) ? `<p class="warn">Für AV/SV gibt es noch keine Vorschläge. Hol dir die Liste über die Kachel „Zeugnisnoten für LEB-online“ (AV/SV je Fach) und füge sie unten ein. Ersatzweise nimmt der Helfer die Stufen aus der AV/SV-Liste der Klassenbewertung, wenn du die dort schon eingefügt hast.</p>` : ""}<p>${esc(fachTitel)} · ${zeilen.length} Kinder${grenzN ? ` · <span class="warn">${grenzN} Grenzfälle ◐</span>` : ""} · ${keys.length ? keys.length + " Vorschläge im Helfer" : "noch keine Vorschläge (Startseite › Notenübersicht › „Zeugnis nach LEB“ oder Liste von der KI)"}</p>
        <fieldset class="was"><legend>Was eintragen?</legend>${[["beides", "Note und AV/SV"], ["note", "nur Note"], ["asv", "nur AV/SV"]].map(([v, t]) => `<label><input type="radio" name="was" value="${v}"${was === v ? " checked" : ""}> ${t}</label>`).join("")}</fieldset>
        <table class="zn"><tr><th>Kind</th><th>Ergebnis</th><th>letzte</th><th>jetzt</th><th>Vorschlag</th><th>Hinweis</th></tr>${plaene.map(({ z, p }) => `<tr>
          <td>${z.k ? `<b>${esc(z.k)}</b>` : `<span class="warn" title="nicht in der Kürzelliste">?</span>`}</td><td class="z${p.grenz ? " warn" : ""}">${fmt(z.ergebnis)}${p.grenz ? " ◐" : ""}</td><td class="z">${z.letzte || "–"}</td><td class="z">${esc(aktNote(z.sel)) || "–"}</td>
          <td>${p.felder.map(f => esc(f.zeigt) + (f.vonErgebnis ? " <span class='warn'>(aus Ergebnis)</span>" : "")).join(", ") || "–"}</td>
          <td>${p.hinweise.map(h => `<span class="${h.a}">${esc(h.t)}</span>`).join("<br>")}${p.felder.some(f => f.belegt) ? `<span class="warn">ersetzt Eingetragenes</span>` : ""}</td></tr>`).join("")}</table>
        ${was === "asv" ? "" : `<label class="c"><input type="checkbox" id="erg"${ausErgebnis ? " checked" : ""}> Fehlende Noten aus dem LEB-Ergebnis vorschlagen (x,5 zugunsten des Kindes)</label>`}
        ${belegt ? `<label class="c warn"><input type="checkbox" id="ers"> Bei ${belegt} ${belegt === 1 ? "Kind" : "Kindern"} steht schon etwas anderes. Ersetzen.</label>` : ""}
        <button class="b" id="fuellen"${mitFeld.length ? "" : " disabled"}>Ins Formular füllen (${mitFeld.length})</button> <button class="g" id="fuer-claude">Ergebnisse für die KI kopieren</button>
        ${meldung ? `<p class="${art}">${esc(meldung)}</p>` : ""}
        <p>Der Helfer speichert nichts. Bitte prüfen und selbst auf „Speichern“ klicken.</p>
        <details${keys.length ? "" : " open"}><summary>Liste von der KI einfügen oder ersetzen</summary>
          <p>Aus der Kachel „Zeugnisnoten für LEB-online“. Eine Zeile je Kind, nur Kürzel:<br><code>I07 | Note: 3 | AV: b | SV: c | Kurs nä. Hj: E | Begründung: …</code></p>
          <textarea id="text" spellcheck="false"></textarea><button class="b" id="ok">Übernehmen</button> <button class="g" id="weg">Alle löschen</button> <span id="info"></span></details>`;
      const $ = s => box.querySelector(s);
      box.querySelectorAll('input[name="was"]').forEach(x => x.addEventListener("change", async () => {
        was = x.value; meldung = "";
        try { await chrome.storage.local.set({ saZgWas: was }); } catch (e) { meldung = "Die Auswahl gilt jetzt, konnte aber nicht für das nächste Mal gemerkt werden."; art = "warn"; }
        zeichnen(); const neu = box.querySelector('input[name="was"]:checked'); if (neu) neu.focus();
      }));
      if ($("#erg")) $("#erg").addEventListener("change", e => { ausErgebnis = e.target.checked; meldung = ""; zeichnen(); });
      $("#fuellen").addEventListener("click", () => {
        const ers = $("#ers"); let n = 0, kinder = 0;
        for (const { p } of mitFeld) {
          let eins = false;
          for (const f of p.felder) {
            if (f.belegt && !(ers && ers.checked)) continue;
            f.el.value = f.neu; f.el.style.outline = "2px solid #8fb3e8"; n++; eins = true;
            // Nur bei der Note: die Seite prüft per Notensprung() selbst, ob eine Begründung nötig ist (blendet das Feld ein, rechnet nur im Browser)
            if (f.note) f.el.dispatchEvent(new Event("change", { bubbles: true }));
          }
          if (eins) kinder++;
        }
        // Begründungen nach dem Einblenden noch einmal setzen
        for (const { p } of mitFeld) for (const f of p.felder) if (f.el.tagName === "TEXTAREA" && (!f.belegt || (ers && ers.checked))) f.el.value = f.neu;
        meldung = n + " Felder bei " + kinder + " Kindern gefüllt (blau umrandet), noch nicht gespeichert."; art = "ok"; zeichnen(); if (n) zuklappen(n + " Felder gefüllt, bitte prüfen und speichern");
      });
      $("#fuer-claude").addEventListener("click", async () => {
        const z = zeilen.filter(x => x.k).map(x => `${x.k} | Ergebnis: ${fmt(x.ergebnis)} | letzte Note: ${x.letzte || "–"}${aktNote(x.sel) ? " | eingetragen: " + aktNote(x.sel) : ""}`);
        const ok = await kopieren(`LEB-online Zeugnis-Noteneingabe ${fachTitel.replace(/[^\p{L}\d .\-/]/gu, "")} (nur Kürzel)\n` + z.join("\n"));
        meldung = ok ? z.length + " Zeilen kopiert (nur Kürzel)" + (zeilen.length - z.length ? ", " + (zeilen.length - z.length) + " Kinder ohne Kürzel ausgelassen" : "") + "." : "Kopieren ging nicht."; art = ok ? "ok" : "warn"; zeichnen();
      });
      $("#ok").addEventListener("click", async () => {
        const r = zeilenLesen($("#text").value), n = Object.keys(r.aus).length;
        if (!n) { $("#info").className = "warn"; $("#info").textContent = "Keine Zeile erkannt."; return; }
        daten = Object.assign({}, daten, r.aus);
        try { await chrome.storage.local.set({ saLebZeugnis: { stand: Date.now(), eintraege: daten } }); } catch (e) {}
        meldung = n + " Vorschläge übernommen" + (r.fehler.length ? ", nicht erkannt: " + r.fehler.slice(0, 5).join(", ") : "") + "."; art = "ok"; zeichnen();
      });
      zweimal($("#weg"), async () => { daten = {}; try { await chrome.storage.local.remove("saLebZeugnis"); } catch (e) {} meldung = "Vorschläge gelöscht."; zeichnen(); });
    }
    const laden = async () => {
      try { const v = await chrome.storage.local.get(["saLebZeugnis", "saLebKb", "saZgWas"]); daten = (v.saLebZeugnis && v.saLebZeugnis.eintraege) || {}; asvListe = (v.saLebKb && v.saLebKb.eintraege) || {}; if (["beides", "note", "asv"].includes(v.saZgWas)) was = v.saZgWas; }
      catch (e) { meldung = "Die Vorschläge ließen sich nicht laden. Bitte diese LEB-Seite neu öffnen."; art = "warn"; }
      // Steht ein Kind in mehreren Kürzellisten, gilt zuerst das Kürzel mit Vorschlag, sonst der Buchstabe, der auf dieser Seite am häufigsten eindeutig ist
      zeilen.forEach(z => z.k = kuerzelVon(z.name, x => !!daten[x]));
      const pre = {}; zeilen.forEach(z => { if (z.k) { const b = z.k.replace(/\d+$/, ""); pre[b] = (pre[b] || 0) + 1; } });
      const haupt = Object.keys(pre).sort((a, b) => pre[b] - pre[a])[0] || "";
      zeilen.forEach(z => { const k = kandidaten(z.name); if (k.length > 1) { const d = k.filter(x => daten[x]); z.k = d.length === 1 ? d[0] : (k.filter(x => x.replace(/\d+$/, "") === haupt)[0] || z.k); } });
      zeichnen();
    };
    (async () => {
      await listeLaden(); await laden();
      // Auf der Startseite neu bereitgelegt, während diese Seite offen ist: Vorschläge gleich auffrischen (Getipptes bleibt stehen)
      chrome.storage.onChanged.addListener(async (c, wo) => {
        if (wo !== "local") return;
        const neu = c.saLebZeugnis && JSON.stringify((c.saLebZeugnis.newValue || {}).eintraege || {}) !== JSON.stringify(daten), neuWas = c.saZgWas && c.saZgWas.newValue && c.saZgWas.newValue !== was;
        if (!neu && !neuWas) return;
        const alt = box.querySelector("#text"), text = alt ? alt.value : "", offen = !!(alt && alt.closest("details").open);
        meldung = neu ? "Neue Vorschläge von der Startseite übernommen." : ""; art = "ok"; await laden();
        const t = box.querySelector("#text"); if (t && text) { t.value = text; t.closest("details").open = offen; }
      });
    })();
  }

  /* ======================================================================
     2–4 Sammler für die Konferenz-Mappe, Status, AV/SV-Übersicht
     ====================================================================== */
  const XLS_FACH = { DE: "Deutsch", EN: "Englisch", MA: "Mathematik", NW: "Naturwissenschaften", GL: "Gesellschaftslehre", RE: "Religion", WN: "Werte und Normen", INF: "Informatik", "Z-AWT": "Arbeit-Wirtschaft-Technik", AWT: "Arbeit-Wirtschaft-Technik", KU: "Kunst", SP: "Sport", MU: "Musik", FR: "Französisch", SN: "Spanisch" };
  const KURS_SP = { DE: "D", MA: "M", EN: "E", NW: "NW" };
  const ohneAkz = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss").toLowerCase().replace(/[^a-z]+/g, " ").trim();

  // Bewertungsformular der Klassenbewertung (abgerufen) lesen
  function bewertungsformLesen(doc) {
    const f = doc.forms && [...doc.forms].find(x => x.querySelector('[name="fehltage"],[name="arbeitsverhalten_id"]'));
    const q = n => f ? f.querySelector(`[name="${n}"]`) : null;
    const auswahl = n => { const s = q(n); if (!s || s.tagName !== "SELECT") return ""; const o = gewaehlt(s); return o && o.value !== "0" ? klein(o.textContent) : ""; };
    const stufe = n => (auswahl(n).match(/^([a-e])\b/i) || [])[1] || "";
    const abschl = n => (auswahl(n).match(/^([A-ZÄÖÜ0-9-]+)\s*-/) || [])[1] || auswahl(n).slice(0, 12);
    const faecher = [];
    const tab = doc.getElementById("bewertungen_tabelle");
    if (tab) for (const tr of tab.querySelectorAll("tr")) {
      const c = [...tr.cells].map(x => klein(x.textContent)); if (c.length < 2) continue;
      const st = c.slice(1).map(x => (x.match(/^([a-e])\b/i) || [])[1] || "").map(x => x.toLowerCase());
      if (c[0] && !/^fach$/i.test(c[0]) && st.some(Boolean) && c[0].length < 40) faecher.push({ fach: c[0], werte: st.slice(0, 2) });
    }
    const zart = f && f.querySelector('[name="zeugnisart"][checked]');
    return { fehltage: q("fehltage") ? klein(q("fehltage").value) : "", unent: q("fehltage_unentschuldigt") ? klein(q("fehltage_unentschuldigt").value) : "",
      av: stufe("arbeitsverhalten_id"), sv: stufe("sozialverhalten_id"), errechnet: abschl("abschluesse_id"), erwartet: abschl("erwartete_abschluesse_id"),
      zeugnisart: zart ? ["Normal", "Abschluss", "Abgang", "Zwischen"][+zart.value] || zart.value : "", faecher, gefunden: !!f };
  }
  // Zeugnis-Noteneingabe eines Fachs (abgerufen): je klassen_schueler_id Note, Ergebnis, AV/SV
  function noteneingabeLesen(doc) {
    const aus = {};
    for (const sel of doc.querySelectorAll('select[name^="schuljahre_noten_id["]')) {
      const n = (sel.name.match(/\[(\d+)\]/) || [])[1]; const g = x => doc.querySelector(`[name="${x}[${n}]"]`);
      const id = (g("klassen_schueler_id") || g("kurse_schueler_id") || {}).value; if (!id) continue;
      const o = gewaehlt(sel); const d = o ? (o.id && /^[1-6]$/.test(o.id) ? o.id : (klein(o.textContent).match(/^([1-6])\b/) || [])[1]) : "";
      const sonder = o && !d && !/^-+$/.test(klein(o.textContent).replace(/\s/g, "")) ? klein(o.textContent) : "";
      const lt = doc.getElementById(`lks_tr[${n}]`);
      let schnitt = durchschnittVon(lt); if (schnitt == null && g("lsk_hidden")) schnitt = zahl(g("lsk_hidden").value);
      // Leistungsüberprüfungen des Kindes: Zahl mit Note und jüngstes Datum (zum Abgleich mit dem PDF: welche Quelle ist aktueller/vollständiger?)
      let anzahl = null, letztes = "";
      if (lt) { anzahl = lksZahl(lt); for (const tr of lt.querySelectorAll("tr")) { const c = [...tr.cells].map(x => klein(x.textContent)); if (!c.length || /durchschnitt/i.test(c.join(" "))) continue;
        for (const m of c.join(" ").matchAll(/(\d{2})\.(\d{2})\.(\d{4})/g)) { const iso = `${m[3]}-${m[2]}-${m[1]}`; if (iso > letztes) letztes = iso; } } }
      const st = x => { const oo = gewaehlt(g(x)); return oo ? ((klein(oo.textContent).match(/^([a-e])\b/i) || [])[1] || "").toLowerCase() : ""; };
      aus[id] = { note: d ? +d : null, sonder, schnitt, anzahl, letztes, av: st("schuljahre_arbeitsverhalten_id"), sv: st("schuljahre_sozialverhalten_id") };
    }
    return aus;
  }
  // Liste mit Status-Bildern (Zeilen tr id="t<ID>")
  function listeLesen(doc, namen) {
    return [...doc.querySelectorAll('tr[id^="t"]')].filter(tr => /^t\d+$/.test(tr.id)).map(tr => {
      const imgs = [...tr.querySelectorAll("img")];
      const texte = [...tr.cells].map(c => klein(c.textContent)).filter(t => /\p{L}/u.test(t));
      return { id: tr.id.slice(1), status: imgs.map(statusVon).filter(Boolean), text: (namen && texte.find(t => /,/.test(t))) || texte[0] || "" };
    });
  }

  /* --- BIFF5/8 (.xls) lesen: nur Zellen mit Text und Zahlen --- */
  function xlsLesen(buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf);
    if (u8[0] !== 0xD0 || u8[1] !== 0xCF) {   // manche „Excel“-Berichte sind HTML-Tabellen
      const t = new TextDecoder("windows-1252").decode(buf); if (!/<table/i.test(t)) throw new Error("Unbekanntes Format");
      const d = new DOMParser().parseFromString(t, "text/html");
      return [...d.querySelectorAll("tr")].map(tr => [...tr.cells].map(c => klein(c.textContent)));
    }
    const ss = 1 << dv.getUint16(30, true), sek = i => 512 + i * ss;
    const fat = []; for (let i = 0; i < 109; i++) { const s = dv.getInt32(76 + i * 4, true); if (s < 0) break; for (let j = 0; j < ss / 4; j++) fat.push(dv.getInt32(sek(s) + j * 4, true)); }
    const kette = start => { const o = []; let s = start, g = 0; while (s >= 0 && g++ < 100000) { o.push(s); s = fat[s]; } return o; };
    const dir = []; for (const s of kette(dv.getInt32(48, true))) for (let o = sek(s); o < sek(s) + ss; o += 128) {
      const len = dv.getUint16(o + 64, true); let name = ""; for (let i = 0; i < Math.max(0, len / 2 - 1); i++) name += String.fromCharCode(dv.getUint16(o + i * 2, true));
      dir.push({ name, start: dv.getInt32(o + 116, true), size: dv.getUint32(o + 120, true) }); }
    const e = dir.find(d => /^(Book|Workbook)$/i.test(d.name)); if (!e) throw new Error("Kein Arbeitsblatt");
    if (e.size < 4096) throw new Error("Bericht zu klein");
    const wb = new Uint8Array(e.size); let p = 0; for (const s of kette(e.start)) { const n = Math.min(ss, e.size - p); if (n <= 0) break; wb.set(u8.subarray(sek(s), sek(s) + n), p); p += n; }
    const w = new DataView(wb.buffer), dec = new TextDecoder("windows-1252"), zellen = [];
    const rk = v => { let x; if (v & 2) x = v >> 2; else { const b = new DataView(new ArrayBuffer(8)); b.setInt32(4, v & 0xfffffffc, true); x = b.getFloat64(0, true); } return v & 1 ? x / 100 : x; };
    const setz = (r, c, v) => { (zellen[r] = zellen[r] || [])[c] = v; };
    for (let o = 0; o + 4 <= wb.length;) {
      const t = w.getUint16(o, true), l = w.getUint16(o + 2, true), d = o + 4; if (d + l > wb.length) break;
      if (t === 0x204) { const n = w.getUint16(d + 6, true); setz(w.getUint16(d, true), w.getUint16(d + 2, true), dec.decode(wb.subarray(d + 8, d + 8 + n))); }
      else if (t === 0x203) setz(w.getUint16(d, true), w.getUint16(d + 2, true), w.getFloat64(d + 6, true));
      else if (t === 0x27E) setz(w.getUint16(d, true), w.getUint16(d + 2, true), rk(w.getInt32(d + 6, true)));
      else if (t === 0xBD) { const r = w.getUint16(d, true), c0 = w.getUint16(d + 2, true), n = (l - 6) / 6; for (let i = 0; i < n; i++) setz(r, c0 + i, rk(w.getInt32(d + 4 + i * 6 + 2, true))); }
      o = d + l;
    }
    return [...zellen].map(z => [...(z || [])].map(v => v == null ? "" : typeof v === "number" ? String(v) : klein(v)));
  }
  // Leistungsübersicht: {name → {fehltage, unent, av, sv, kurse:{D:{a}}, zeugnis:[{fach, note}]}}, Klasse
  function leistungsuebersicht(rows) {
    const kopfI = rows.findIndex(r => r && /^klasse/i.test(r[0] || "")); if (kopfI < 0) return { kinder: {}, klasse: "", spalten: [] };
    const kopf = Array.from(rows[kopfI], x => klein(x)); const klasse = klein((kopf[0] || "").replace(/^klasse:?/i, ""));
    const sp = n => kopf.findIndex(x => x.toUpperCase() === n);
    const kinder = {}, spalten = kopf.map(h => XLS_FACH[h.toUpperCase()]).filter((f, i, l) => f && l.indexOf(f) === i);
    for (const r of rows.slice(kopfI + 1)) {
      if (!r || !/^\d+\.?$/.test(klein(r[0])) || !/,/.test(r[1] || "")) continue;
      const k = { fehltage: klein(r[sp("F")] || ""), unent: klein(r[sp("F (UE)")] || ""), av: ((r[sp("AV")] || "").match(/^[a-e]/i) || [""])[0].toLowerCase(), sv: ((r[sp("SV")] || "").match(/^[a-e]/i) || [""])[0].toLowerCase(), kurse: {}, zeugnis: [], wpk: [], vermerke: [] };
      kopf.forEach((h, i) => {
        const H = h.toUpperCase(), v = klein(r[i] || "");
        if (/^WPK\s*\d/.test(H)) { const note = zahl(r[i + 1]), fach = wpkName(v); if (v) k.wpk.push({ fach, da: !!vermerk(r[i + 1]) }); if (v && note) k.zeugnis.push({ fach, note }); return; }
        if (!XLS_FACH[H] || !v) return;
        const m = v.match(/^([EG])?\s*([1-6])?/i) || [];
        if (KURS_SP[H] && m[1]) k.kurse[KURS_SP[H]] = { a: m[1].toUpperCase() };
        if (m[2]) k.zeugnis.push({ fach: XLS_FACH[H], note: +m[2] });
        else if (vermerk(v.replace(/^[EG](?=\s|$)/i, ""))) k.vermerke.push(XLS_FACH[H]);   // „befreit“, „n. b.“: eingetragen, aber keine Note
      });
      kinder[klein(r[1])] = k;
    }
    return { kinder, klasse, spalten, wpkSpalte: kopf.some(h => /^WPK\s*\d/i.test(h)) };
  }
  const istWpk = f => /^(wpk?\b|wahlpflicht)/i.test(f), wpkName = v => istWpk(v) ? v : "WPK " + v;   // „WP Bd“ und „WPK-NW“ bleiben, „Technik“ wird „WPK Technik“
  const vermerk = v => { const t = klein(v); return /[1-6]|\p{L}{2,}|\bn\.\s*[a-z]/iu.test(t) ? t : ""; };   // „---“ oder ein einzelnes Zeichen heißt: nichts eingetragen

  /* „Wer hat schon eingetragen?“ (ab 0.65): zählt je Fach, bei wie vielen Kindern in der Leistungsübersicht eine Zeugnisnote (oder ein Vermerk wie „befreit“) steht.
     D, M, E und NW getrennt nach E- und G-Kurs, WPK nach Kurs, Religion und Werte und Normen zusammen (jedes Kind hat eins davon).
     Einen Wahlpflichtkurs nennt die Übersicht erst, wenn dort die erste Note steht; die übrigen Kurse ergänzt wpkErgaenzen aus dem Abschlussrechner.
     klassenfaecher: Fächerliste der Klasse aus LEB (oder null). Ein leeres Fach, das dort fehlt, steht gesondert: Es wird wohl nicht unterrichtet.
     Religion und Werte und Normen fehlen dort immer (klassenübergreifend) und zählen deshalb auch ohne jede Note als offen. */
  const RE_WN = "Religion / Werte und Normen";
  const fachGleich = (a, b) => { const kurz = x => { const t = ohneAkz(x); const k = Object.keys(XLS_FACH).find(c => ohneAkz(c) === t); return ohneAkz(k ? XLS_FACH[k] : t); }; const x = kurz(a), y = kurz(b); return !!x && !!y && (x === y || (Math.min(x.length, y.length) >= 5 && (x.startsWith(y) || y.startsWith(x)))); };
  function eintragZaehlen(lu, klassenfaecher) {
    const namen = Object.keys(lu.kinder), zeilen = [], leer = [];
    const da = (k, f) => k.zeugnis.some(z => z.fach === f && z.note) || k.vermerke.includes(f);
    const zeile = (fach, teil, l, hat) => { const fehlt = l.filter(n => !hat(lu.kinder[n])); zeilen.push({ fach, teil, von: l.length, da: l.length - fehlt.length, fehlt, alle: l }); };
    const reWn = lu.spalten.includes("Religion") && lu.spalten.includes("Werte und Normen");
    for (const f of lu.spalten) {
      const s = Object.keys(KURS_SP).find(x => XLS_FACH[x] === f);
      if (s) { const gr = {}; for (const n of namen) { const a = (lu.kinder[n].kurse[KURS_SP[s]] || {}).a || ""; (gr[a] = gr[a] || []).push(n); }
        for (const a of ["E", "G", ""]) if (gr[a]) zeile(f, a ? a + "-Kurs" : Object.keys(gr).length > 1 ? "E/G nicht eingetragen" : "", gr[a], k => da(k, f)); continue; }
      if (reWn && f === "Werte und Normen") continue;
      const paar = reWn && f === "Religion", hat = paar ? k => da(k, "Religion") || da(k, "Werte und Normen") : k => da(k, f);
      if (!/^(Religion|Werte und Normen)$/.test(f) && !namen.some(n => hat(lu.kinder[n])) && klassenfaecher && !klassenfaecher.some(x => fachGleich(x, f))) { leer.push(f); continue; }
      zeile(paar ? RE_WN : f, "", namen, hat);
    }
    const wpk = {}; for (const n of namen) for (const w of lu.kinder[n].wpk) { const s = w.fach.toLowerCase().replace(/[^\p{L}\d]+/gu, " "); (wpk[s] = wpk[s] || { f: w.fach, l: [] }).l.push({ n, da: w.da }); }   // „WPK-Gl“ und „WPK GL“ sind ein Kurs, „WPK-GL2“ ein anderer
    for (const { f, l } of Object.values(wpk).sort((a, b) => a.f.localeCompare(b.f, "de"))) zeilen.push({ fach: f, teil: "", von: l.length, da: l.filter(x => x.da).length, fehlt: l.filter(x => !x.da).map(x => x.n), alle: l.map(x => x.n) });
    const ohneWpk = lu.wpkSpalte && !lu.keinWpk ? namen.filter(n => !lu.kinder[n].wpk.length) : [];
    return { klasse: lu.klasse, gesamt: namen.length, zeilen, leer, ohneWpk };
  }
  // Abschlussrechner eines Kindes (Tabelle Fach | Niveau | Note, alles Text): alle Fächer des Kindes, auch die noch leeren
  function abschlussrechnerLesen(doc) {
    const tab = [...doc.querySelectorAll("table")].find(t => t.rows[0] && /^fach niveau note$/i.test([...t.rows[0].cells].map(c => klein(c.textContent)).join(" ")));
    return tab ? [...tab.rows].slice(1).map(r => [...r.cells].map(c => klein(c.textContent))).filter(c => c[0]).map(c => ({ fach: c[0], niveau: c[1] || "", note: c[2] || "" })) : null;
  }
  /* Für Kinder ohne Wahlpflichtkurs in der Übersicht im Abschlussrechner nachsehen (je Kind ein Abruf, nur lesend). Hat keins der ersten vier Kinder dort
     einen, gibt es in diesem Jahrgang wohl keine Wahlpflichtkurse. Ergebnis: Zahl der Kinder, die sich nicht lesen ließen. */
  async function wpkErgaenzen(lu, kinder, pfad, params, melde, stopp) {
    if (!lu.wpkSpalte) return 0;
    const offen = kinder.map(x => ({ x, k: lu.kinder[klein(x.text)] || lu.kinder[Object.keys(lu.kinder).find(n => ohneAkz(n) === ohneAkz(x.text))] })).filter(o => o.k && !o.k.wpk.length);
    let fehler = 0, ohne = 0, n = 0;
    for (const { x, k } of offen) {
      if (stopp()) break; melde(`Wahlpflichtkurse: ${++n} von ${offen.length} …`); await pause(250);
      let l = null; try { l = abschlussrechnerLesen(await holen(adresse(pfad, { ...params, klassen_schueler_id: x.id }))); } catch (e) { if (/abgemeldet/.test(e.message)) throw e; /* gezählt, steht im Ergebnis */ }
      if (!l) { if (++fehler >= 4 && fehler === n) return offen.length; continue; }   // Seite gibt es hier wohl nicht: nicht für alle Kinder probieren
      const w = l.filter(z => istWpk(z.fach)); for (const z of w) k.wpk.push({ fach: z.fach, da: !!vermerk(z.note) });
      if (!w.length && ++ohne >= 4 && ohne === n && Object.values(lu.kinder).every(y => !y.wpk.length)) { lu.keinWpk = true; break; }
    }
    return fehler;
  }
  /* AV/SV der Fachlehrkräfte je Zeile zählen. pro: [[Name ohne Akzente, [{fach, werte}]]] aus den Bewertungsformularen. Den Wahlpflichtkurs nennt das Formular
     mal „WPK Technik“, mal nur „Französisch“ oder „Naturwissenschaften“. Steht „Naturwissenschaften“ bei einem Kind im WPK-NW nur einmal, ist nicht zu
     erkennen, zu welchem der beiden Kurse die Bewertung gehört: Das zählt als unklar. Kurse wie „WP Bd“ haben im Formular keine Zeile und bleiben ohne Angabe. */
  function asvZaehlen(erg, lu, pro) {
    const NW = "Naturwissenschaften", GL = "Gesellschaftslehre", wpkVon = n => (lu.kinder[n].wpk[0] || {}).fach || "";
    const haupt = f => { const t = ohneAkz(f).replace(/^(wpk?|wahlpflicht\w*) /, ""); return /^(nw|nawi|naturw)/.test(t) ? NW : /^(gl|gesellsch)/.test(t) ? GL : /^fr/.test(t) ? "Französisch" : t; };
    const gleichNamig = h => h === NW || h === GL;   // heißen im Formular mal mit, mal ohne „WPK“
    for (const z of erg.zeilen) {
      const wpk = istWpk(z.fach); if (/^wp\b(?!k)/i.test(z.fach)) continue;
      let da = 0, unklar = 0;
      for (const n of z.alle) {
        const l = ((pro.find(([k]) => k === ohneAkz(n)) || [])[1] || []).filter(y => y.werte[0] && y.werte[1]), eigen = l.filter(y => istWpk(y.fach)), h = haupt(wpk ? z.fach : wpkVon(n));
        const gleich = f => l.filter(y => !istWpk(y.fach) && fachGleich(y.fach, f)).length;
        if (wpk) { const g = gleich(h); if (eigen.length || g > 1 || (g && !lu.spalten.some(s => fachGleich(s, h)))) da++; else if (g && gleichNamig(h)) unklar++; continue; }
        const g = z.fach === RE_WN ? l.filter(y => /religion|werte/i.test(y.fach)).length : gleich(z.fach);
        if (g === 1 && gleichNamig(h) && h === z.fach && !eigen.length) unklar++; else if (g) da++;
      }
      z.asv = da; if (unklar) z.unklar = unklar;
    }
  }
  const eintragName = z => z.fach + (z.teil ? ` (${z.teil})` : "");
  // Stand ohne Namen für die Startseite (Konferenz-Mappe, Karte „LEB-online“): chrome.storage.local saLebEintrag, je Klasse und Halbjahr
  async function eintragMerken(e, hj, klassenId) {
    try { const { saLebEintrag: alt = {} } = await chrome.storage.local.get("saLebEintrag");
      for (const [k, v] of Object.entries(alt)) if (!v || Date.now() - v.zeit > 60 * 86400e3) delete alt[k];
      alt[`${e.klasse || klassenId}|${hj}`] = { zeit: Date.now(), klasse: e.klasse, halbjahr: hj, gesamt: e.gesamt, leer: e.leer, ...((e.ohneWpk || []).length ? { ohneWpk: e.ohneWpk.length } : {}), zeilen: e.zeilen.map(z => ({ fach: z.fach, teil: z.teil, von: z.von, da: z.da, ...(z.asv != null ? { asv: z.asv } : {}), ...(z.unklar ? { unklar: z.unklar } : {}) })) };
      await chrome.storage.local.set({ saLebEintrag: alt }); return true; } catch (err) { return false; }
  }

  // „Bewertungsformular ×2, Bericht Niveaustufen“
  function abrufeText(liste) { const n = {}; for (const x of liste) n[x] = (n[x] || 0) + 1; return Object.entries(n).map(([x, k]) => k > 1 ? `${x} ×${k}` : x).join(", "); }
  const istPdf = b => { const u = new Uint8Array(b, 0, Math.min(5, b.byteLength)); return String.fromCharCode(...u) === "%PDF-"; };
  function zuB64(b) { const u = new Uint8Array(b); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  // Adresse des PDF aus der Antwortseite. Sie enthält selbst Anführungszeichen (leistungsarten_id=a:2:{i:0;s:1:"1";…}),
  // darum das ganze Argument von window.open bis zu seinem eigenen Schlusszeichen lesen.
  function druckAdresse(html) {
    const m = String(html || "").match(/window\.open\(\s*'([^'<>]*print_?pdf[^'<>]*\.php[^'<>]*)'/i) || String(html || "").match(/["']([^"']*print_?pdf[^"']*\.php[^"']*)["']/i);
    return m ? m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&") : "";
  }
  /* Bericht „Lernstandskontrolle“ für alle Kinder, beide Leistungsarten. Das Druckformular wird nur zum Drucken
     abgeschickt (liest, ändert nichts); Ziel muss ein Bericht sein, nie speichern/löschen. */
  async function lernstandPdf(basis, hj, klassenId) {
    // In LEB-online heißt der Bericht „Lernstandskontrolle“ intern „leistungsueberpruefung“ (Klassenbewertungen › Berichte).
    // Bis 0.59 stand hier nur die geratene Adresse „lernstandskontrolle“, darum kam der Bericht nie mit.
    const kandidaten = [...document.querySelectorAll("a[href]")]
      .filter(a => /berichte\//i.test(a.getAttribute("href")) && (/lernstand|leistungsueberpruefung/i.test(a.getAttribute("href")) || /lernstandskontrolle/i.test(a.textContent)))
      .map(a => a.getAttribute("href"));
    // Der echte Menü-Link lautet …/berichte/leistungsueberpruefung/index.php?klassenbew=1&auswahl_schueler_klasse=klasse&halbjahr=…&klassen_id=…
    // (steht in LEB nur im JS-Menü, darum als Standard). Weitere Angaben eines gefundenen Links werden mitgeschickt.
    const seiten = [{ pfad: basis + "berichte/leistungsueberpruefung/index.php", extra: { klassenbew: "1", auswahl_schueler_klasse: "klasse" } }];
    for (const h of kandidaten) { try { const u = new URL(h, location.href); const extra = {}; for (const [k, v] of u.searchParams) if (!/^(sid|halbjahr|klassen_id)$/.test(k)) extra[k] = v;
      if (!seiten.some(x => x.pfad === u.pathname && JSON.stringify(x.extra) === JSON.stringify(extra))) seiten.push({ pfad: u.pathname, extra }); } catch (e) { /* unbrauchbarer Link, nächster */ } }
    for (const { pfad, extra } of seiten) {
      let url; try { url = adresse(pfad, { ...extra, halbjahr: hj, klassen_id: klassenId }); } catch (e) { continue; }
      let r; try { r = await fetch(url, { credentials: "include", cache: "no-store" }); } catch (e) { continue; }
      if (!r.ok) continue; const buf = await r.arrayBuffer(); if (istPdf(buf)) return buf;
      const doc = new DOMParser().parseFromString(new TextDecoder("windows-1252").decode(buf), "text/html");
      if (doc.querySelector('input[type="password"]')) return "anmeldung";   // Bericht wollte eine Anmeldung: nicht weiter versuchen
      const form = [...doc.forms].find(f => f.querySelector('[name^="leistungsarten_id"]')); if (!form) continue;
      const ziel = new URL(form.getAttribute("action") || url, url); const sid = Q.get("sid"); if (sid && !ziel.searchParams.has("sid")) ziel.searchParams.set("sid", sid);
      if (VERBOTEN.test(ziel.pathname + ziel.search) || /speicher|save/i.test(ziel.pathname) || ziel.origin !== location.origin) continue;
      const fd = new URLSearchParams();
      for (const el of form.elements) { if (!el.name || el.disabled) continue;
        if (/^leistungsarten_id/.test(el.name)) { if (el.tagName === "SELECT") for (const o of el.options) fd.append(el.name, o.value); else if (el.type === "checkbox") fd.append(el.name, el.value); continue; }
        if (el.name === "schueler_id" && el.tagName === "SELECT") { const alle = [...el.options].find(o => /alle/i.test(o.textContent)) || [...el.options].find(o => o.value === "" || o.value === "0") || el.options[0]; fd.append(el.name, alle ? alle.value : ""); continue; }
        if (el.type === "submit" || el.type === "button") continue;
        if ((el.type === "checkbox" || el.type === "radio") && !el.checked) continue;
        if (el.tagName === "SELECT") { const o = el.options[el.selectedIndex]; if (o) fd.append(el.name, o.value); continue; }
        fd.append(el.name, el.value); }
      const knopf = form.querySelector('[type="submit"][name]'); if (knopf) fd.append(knopf.name, knopf.value);
      const methode = (form.getAttribute("method") || "get").toLowerCase();
      let r2;
      if (methode === "post") r2 = await fetch(ziel.href, { method: "POST", credentials: "include", cache: "no-store", body: fd });
      else { for (const [k, v] of fd) ziel.searchParams.append(k, v); r2 = await fetch(ziel.href, { credentials: "include", cache: "no-store" }); }
      if (!r2.ok) continue; const b2 = await r2.arrayBuffer(); if (istPdf(b2)) return b2;
      // manche Berichte antworten mit einer Seite, die das PDF per window.open/location öffnet
      const t2 = new TextDecoder("windows-1252").decode(b2);
      if (/type=["']password/i.test(t2)) return "anmeldung";
      const druck = druckAdresse(t2);
      if (druck) { let u3; try { u3 = adresse(new URL(druck, ziel.href).href); } catch (e) { continue; } const b3 = await holen(u3, true); if (istPdf(b3)) return b3; }
    }
    return null;
  }

  /* Fehltage aus der Fehlzeiten-Ampel mit den Bewertungsformularen der Klasse vergleichen (ab 0.64): zeigt je Kind, ob sie in LEB-online schon stehen.
     Liest die Formulare wie der Sammler (GET), ändert nichts. Eingetragen wird im einzelnen Formular (leb-konferenz.js), gespeichert von der Lehrkraft. */
  async function fehltageSeite(kinder, klassenId) {
    let bereit = null, auto = false; try { const v = await chrome.storage.local.get(["saKonfFehltage", "saFehltageAuto"]); bereit = v.saKonfFehltage; auto = v.saFehltageAuto === true; } catch (e) { return; }   // Helfer gerade neu geladen: Seite neu öffnen
    if (!bereit || Date.now() - bereit.zeit > 14 * 86400e3) return;
    const woerter = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").toLowerCase().split(/[^a-z]+/).filter(Boolean);
    const zu = new Map(); for (const x of kinder) { const t = woerter(x.text), l = (bereit.kinder || []).filter(k => { const v = woerter(k.vor)[0], n = woerter(k.nach); return v && n.length && n.every(w => t.includes(w)) && t.includes(v); }); if (l.length === 1) zu.set(x.id, l[0]); }
    if (!zu.size) return;
    const { el: box } = kasten("Schulassistenz: Fehltage fürs Zeugnis", "#8fcf9f"); let laeuft = false, ergebnis = null, abbruch = false;
    const tag = String(bereit.stand || "").split("-").reverse().join(".");
    function marke(x, text, titel, farbe) { const tr = document.getElementById("t" + x.id); if (!tr) return; let s = tr.querySelector(".sa-ft"); if (!s) { s = document.createElement("span"); s.className = "sa-ft"; s.style.cssText = "font-weight:700;font-size:12px;margin-left:6px"; const z = [...tr.cells].find(c => /,/.test(c.textContent)) || tr.cells[0]; z.append(s); } s.textContent = text; s.title = titel; s.style.color = farbe; }
    function zeichnen(meldung, art) {
      box.innerHTML = `<p>Für ${zu.size} von ${kinder.length} Kindern liegen Fehltage aus WebUntis bereit${tag ? ` (Stand ${esc(tag)})` : ""}. Öffne ein Kind: Der Helfer füllt „Fehltage“ und „davon unentschuldigt“ aus, du speicherst.</p>
        <p><label class="c"><input type="checkbox" id="auto"${auto ? " checked" : ""}> Leere Felder beim Öffnen gleich ausfüllen (ohne Klick auf „Eintragen“)</label></p>
        ${laeuft ? `<button class="g" id="stopp">Abbrechen</button>` : `<button class="b" id="vgl" title="Liest die Bewertungsformulare im Hintergrund, ändert nichts">${ergebnis ? "Noch einmal vergleichen" : `Mit LEB-online vergleichen (${zu.size} Abrufe)`}</button>`}
        <p id="st" class="${art || "ok"}" role="status">${esc(meldung || "")}</p>${ergebnis && ergebnis.offen.length ? `<table><tr><th>Kind</th><th style="white-space:nowrap">WebUntis</th><th style="white-space:nowrap">LEB-online</th></tr>${ergebnis.offen.map(e => `<tr><td>${e.k.k ? `<b>${esc(e.k.k)}</b> ` : ""}${esc(e.x.text)}</td><td class="z">${e.k.tage} / ${e.k.unent}</td><td class="z">${e.leb}</td></tr>`).join("")}</table><p>Zahlen: Fehltage / davon unentschuldigt.</p>` : ""}`;
      const $ = s => box.querySelector(s);
      $("#auto").addEventListener("change", async e => { auto = e.target.checked; try { await chrome.storage.local.set({ saFehltageAuto: auto }); } catch (err) { $("#st").textContent = "Konnte nicht gemerkt werden. Bitte die Seite neu laden."; } });
      if ($("#vgl")) $("#vgl").addEventListener("click", vergleichen); if ($("#stopp")) $("#stopp").addEventListener("click", () => { abbruch = true; });
    }
    async function vergleichen() {
      laeuft = true; abbruch = false; ergebnis = null; zeichnen("Lese …"); const offen = []; let gleich = 0, fehler = 0, n = 0;
      const pfad = P.replace(/schueler\/(index\.php)?$/, "") + "schueler/bewertungsform.php";
      for (const x of kinder.filter(x => zu.has(x.id))) { if (abbruch) break; const k = zu.get(x.id); n++; const s = box.querySelector("#st"); if (s) s.textContent = `Vergleiche ${n} von ${zu.size} …`;
        try { const r = bewertungsformLesen(await holen(adresse(pfad, { halbjahr: Q.get("halbjahr") || hjStandard(), klassen_id: klassenId, klassen_schueler_id: x.id }))); if (!r.gefunden) throw new Error("Formular nicht gefunden");
          const a = String(r.fehltage || "").trim(), u = String(r.unent || "").trim(), leer = /^0?$/.test(a) && /^0?$/.test(u);
          if ((+a || 0) === k.tage && (+u || 0) === k.unent) { gleich++; marke(x, "✓ Fehltage", `Fehltage stimmen mit WebUntis überein (${k.tage}/${k.unent})`, "#1f7a3d"); }
          else { const leb = leer ? "noch leer" : `${a || "0"} / ${u || "0"}`; offen.push({ x, k, leb }); marke(x, `○ Fehltage ${k.tage}/${k.unent}`, `WebUntis: ${k.tage} Fehltage, davon ${k.unent} unentschuldigt. LEB-online: ${leb}`, "#a03c00"); } }
        catch (e) { if (/abgemeldet/.test(e.message)) { laeuft = false; zeichnen(e.message, "err"); return; } fehler++; }
        await pause(300); }
      laeuft = false; ergebnis = { offen };
      zeichnen(`${abbruch ? `Abgebrochen nach ${n} Kindern. ` : ""}${gleich} ${gleich === 1 ? "Kind stimmt" : "Kinder stimmen"} schon, bei ${offen.length} ${offen.length === 1 ? "fehlt etwas oder weicht ab" : "fehlen die Fehltage oder weichen ab"}.${fehler ? ` ${fehler} ${fehler === 1 ? "Formular ließ" : "Formulare ließen"} sich nicht lesen.` : ""}`, fehler ? "warn" : "ok");
    }
    zeichnen();
  }
  /* Zeugnisnoten der Klasse (ab 0.65): „Wer hat schon eingetragen?“ und „Für den Zeugnisverlauf merken“ (letzte Zeugnisse derselben Kinder).
     Beides liest nur die Excel-Leistungsübersicht (GET), die Fächerliste und auf Wunsch die Bewertungsformulare. Es ändert nichts. */
  function zeugnisnotenSeite(kinder, klassenId) {
    const { el: box } = kasten("Schulassistenz: Zeugnisnoten der Klasse", "#8fb3e8");
    let hj = Q.get("halbjahr") || hjStandard(), laeuft = false, abbruch = false, e = null, stand = "", mitAsv = false;
    const basis = P.replace(/schueler\/(index\.php)?$/, ""), wurzel = basis.replace(/klassenbewertungen\/$/, "");
    const uebersicht = async h => leistungsuebersicht(xlsLesen(await holen(adresse(basis + "berichte/leistungsuebersicht/print_excel.php", { halbjahr: h, klassen_id: klassenId }), true)));
    const name = n => { const k = kuerzelVon(n); return (k ? `<b>${esc(k)}</b> ` : "") + esc(n); };
    const fertigZ = z => z.da === z.von && (z.asv == null || z.asv === z.von);
    function erinnerung() {
      const offen = e.zeilen.filter(z => z.da < z.von), asv = e.zeilen.filter(z => z.asv != null && z.asv + (z.unklar || 0) < z.von), unklar = e.zeilen.filter(z => z.unklar && /^wp/i.test(z.fach));
      const t = z => `- ${eintragName(z)}: ${z.da ? `${z.von - z.da} von ${z.von} fehlen` : "noch keine Note eingetragen"}`;
      return [`In LEB-online fehlen für die Zeugnisse der ${e.klasse || "Klasse"} (${hj}. Halbjahr) noch Noten:`, ...offen.map(t), ...(asv.length || unklar.length ? ["Arbeits- und Sozialverhalten fehlt noch:", ...asv.map(z => `- ${eintragName(z)}: ${z.asv || z.unklar ? `${z.von - z.asv - (z.unklar || 0)} von ${z.von} fehlen` : "noch nichts eingetragen"}`), ...unklar.map(z => `- ${z.fach} oder das Pflichtfach dazu: bei ${z.unklar} ${z.unklar === 1 ? "Kind" : "Kindern"} fehlt eins von beiden`)] : []), ...(e.ohneWpk.length ? [`Beim Wahlpflichtkurs zeigt LEB-online bei ${e.ohneWpk.length} ${e.ohneWpk.length === 1 ? "Kind" : "Kindern"} noch nichts an. Bitte schaut auch dort nach.`] : []), `Stand: ${stand}`].join("\n");
    }
    function zeichnen(meldung, art) {
      const f = e ? e.zeilen.filter(fertigZ).length : 0, asvDa = e && e.zeilen.some(z => z.asv != null);
      box.innerHTML = `<p>Der Helfer zählt, in welchen Fächern dieser Klasse noch Zeugnisnoten fehlen. Wahlpflichtkurse ohne Noten sucht er einzeln je Kind, das dauert ein paar Sekunden. Er liest nur und ändert nichts.</p>
        <p>Halbjahr <select class="w" id="zn-hj" aria-label="Halbjahr"${laeuft ? " disabled" : ""}><option value="1">1.</option><option value="2">2.</option></select>
        <label class="c"><input type="checkbox" id="zn-asv"${mitAsv ? " checked" : ""}${laeuft ? " disabled" : ""}> Auch AV/SV der Fachlehrkräfte prüfen (${kinder.length} weitere Abrufe)</label></p>
        ${laeuft ? `<button class="g" id="zn-stopp">Abbrechen</button>` : `<button class="b" id="zn-los">${e ? "Noch einmal prüfen" : "Wer hat schon eingetragen?"}</button>`}
        <p id="zn-st" class="${art || "ok"}" role="status">${esc(meldung || "")}</p>
        ${e && !laeuft ? `<table class="zt"><tr><th>Fach</th><th>Noten</th>${asvDa ? "<th>AV/SV</th>" : ""}<th>Fehlt bei</th></tr>${e.zeilen.slice().sort((a, b) => fertigZ(a) - fertigZ(b)).map(z => `<tr><td><div class="fz">${fertigZ(z) ? `<span class="ok" title="vollständig">✓</span>` : z.da ? `<span class="warn" title="teilweise eingetragen">◐</span>` : `<span class="err" title="noch keine Note">○</span>`} <div lang="de">${esc(eintragName(z))}</div></div></td><td class="z">${z.da}/${z.von}</td>${asvDa ? `<td class="z">${z.asv == null ? "–" : `${z.asv}/${z.von}${z.unklar ? `<br>${z.unklar} unklar` : ""}`}</td>` : ""}<td>${!z.fehlt.length ? "" : z.da === 0 ? "allen" : z.fehlt.length <= 4 ? z.fehlt.map(name).join("; ") : `<details><summary>${z.fehlt.length} Kindern</summary>${z.fehlt.map(name).join("<br>")}</details>`}</td></tr>`).join("")}</table>
          ${e.leer.length ? `<p>Ohne Noten und nicht in der Fächerliste der Klasse: ${esc(e.leer.join(", "))}. Diese Fächer werden wohl nicht unterrichtet.</p>` : ""}
          ${e.ohneWpk.length ? `<p class="warn">Bei ${e.ohneWpk.length} ${e.ohneWpk.length === 1 ? "Kind" : "Kindern"} hat der Helfer keinen Wahlpflichtkurs gefunden. ${e.wFehler ? "Die Seite dazu ließ sich nicht lesen, bitte später noch einmal prüfen. " : ""}Dort kann noch eine Note fehlen, die in dieser Liste nicht steht.</p><details><summary>${e.ohneWpk.length === 1 ? "Kind" : `${e.ohneWpk.length} Kinder`} ohne Wahlpflichtkurs</summary>${e.ohneWpk.map(name).join("<br>")}</details>` : ""}
          ${e.zeilen.some(z => z.unklar) ? `<p>„Unklar“ heißt: LEB-online nennt den Wahlpflichtkurs bei AV/SV genauso wie das Pflichtfach und zeigt nur eine Bewertung. Eine von beiden fehlt also noch.</p>` : ""}
          ${asvDa && e.zeilen.some(z => z.asv == null) ? `<p>„–“ heißt: Für diesen Kurs hat das Formular in LEB-online keine Zeile für AV/SV.</p>` : ""}
          ${f < e.zeilen.length || e.ohneWpk.length ? `<button class="g" id="zn-kopie" title="Text ohne Kindernamen für eine Nachricht an die Kolleginnen und Kollegen">Erinnerung kopieren</button>` : ""}` : ""}
        <details id="zn-vl"><summary>Zeugnisverlauf: Noten dieser Klasse merken</summary><p>Für den Vergleich mit früheren Zeugnissen: Öffne unter Klassenbewertungen das letzte Schuljahr und dort die frühere Klasse deiner Kinder. Klicke dann hier. Der Helfer merkt sich die Zeugnisnoten beider Halbjahre, bis du die Konferenz-Mappe öffnest (höchstens 12 Stunden, nur in diesem Browser).</p><button class="g" id="zn-merken"${laeuft ? " disabled" : ""}>Zeugnisnoten beider Halbjahre merken (2 Abrufe)</button> <span id="zn-vst" role="status"></span></details>`;
      const $ = s => box.querySelector(s); $("#zn-hj").value = hj;
      $("#zn-hj").addEventListener("change", x => { hj = x.target.value; e = null; zeichnen(); }); $("#zn-asv").addEventListener("change", x => { mitAsv = x.target.checked; });
      if ($("#zn-los")) $("#zn-los").addEventListener("click", () => pruefen().catch(x => { laeuft = false; zeichnen(/abgemeldet/.test(x.message) ? x.message : "Die Leistungsübersicht ließ sich nicht lesen. Bitte noch einmal versuchen. In LEB-online ist nichts geändert.", "err"); }));
      if ($("#zn-stopp")) $("#zn-stopp").addEventListener("click", () => { abbruch = true; });
      if ($("#zn-kopie")) $("#zn-kopie").addEventListener("click", async () => { const ok = await kopieren(erinnerung()); $("#zn-st").textContent = ok ? "Kopiert, ohne Namen von Kindern." : "Kopieren ging nicht. Bitte noch einmal klicken."; });
      $("#zn-merken").addEventListener("click", () => merken().catch(x => { const s = $("#zn-vst"); if (s) { s.className = "err"; s.textContent = /abgemeldet/.test(x.message) ? x.message : "Das ließ sich nicht lesen. Bitte noch einmal versuchen."; } }));
    }
    async function pruefen() {
      laeuft = true; abbruch = false; e = null; zeichnen("Lese die Leistungsübersicht …"); const melde = t => { const s = box.querySelector("#zn-st"); if (s) s.textContent = t; };
      const lu = await uebersicht(hj); if (!Object.keys(lu.kinder).length) { laeuft = false; zeichnen("Die Leistungsübersicht enthält keine Kinder. Stimmt das Halbjahr?", "warn"); return; }
      let faecher = null; await pause(250);
      try { const l = listeLesen(await holen(adresse(wurzel + "zeugnisse/klassen/bewerten/index.php", { halbjahr: hj, klassen_id: klassenId }))).map(x => x.text).filter(Boolean); if (l.length) faecher = l; }
      catch (x) { if (/abgemeldet/.test(x.message)) throw x; /* ohne Fächerliste zählen leere Fächer als „noch keine Note“ */ }
      const wFehler = await wpkErgaenzen(lu, kinder, basis + "schueler/abschlussrechner.php", { halbjahr: hj, klassen_id: klassenId }, melde, () => abbruch), wAbbruch = abbruch;
      const erg = eintragZaehlen(lu, faecher); let fehler = 0;
      if (mitAsv && !abbruch) { const pro = {}; let n = 0;
        for (const x of kinder) { if (abbruch) break; melde(`AV/SV: ${++n} von ${kinder.length} …`); await pause(300);
          try { const r = bewertungsformLesen(await holen(adresse(basis + "schueler/bewertungsform.php", { halbjahr: hj, klassen_id: klassenId, klassen_schueler_id: x.id }))); if (!r.gefunden) { fehler++; continue; } pro[klein(x.text)] = r.faecher; }
          catch (err) { if (/abgemeldet/.test(err.message)) throw err; fehler++; } }
        if (!abbruch) asvZaehlen(erg, lu, Object.entries(pro).map(([k, v]) => [ohneAkz(k), v])); }
      e = { ...erg, wFehler }; stand = new Date().toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }); laeuft = false;
      const ok = await eintragMerken(e, hj, klassenId), f = e.zeilen.filter(fertigZ).length;
      zeichnen(`${f} von ${e.zeilen.length} ${e.zeilen.length === 1 ? "Eintrag" : "Fächern und Kursen"} vollständig. Stand ${stand}.${wAbbruch ? " Abgebrochen, die Wahlpflichtkurse sind nicht vollständig." : abbruch ? " AV/SV abgebrochen." : ""}${fehler ? ` ${fehler} ${fehler === 1 ? "Formular ließ" : "Formulare ließen"} sich nicht lesen, AV/SV kann dort fehlen.` : ""}${faecher ? "" : " Die Fächerliste der Klasse ließ sich nicht lesen. Fächer ohne Noten werden vielleicht gar nicht unterrichtet."}${ok ? "" : " Für die Startseite konnte der Stand nicht gemerkt werden. Bitte die Seite neu laden."}`, f === e.zeilen.length && !fehler && faecher && !e.ohneWpk.length ? "ok" : "warn");
    }
    async function merken() {
      const s = box.querySelector("#zn-vst"); s.className = ""; s.textContent = "Lese …"; const neu = {}; let klasse = "";
      for (const h of ["1", "2"]) { const lu = await uebersicht(h); klasse = lu.klasse || klasse;
        const kl = Object.entries(lu.kinder).filter(([, k]) => k.zeugnis.length).map(([n, k]) => ({ name: n, av: k.av, sv: k.sv, faecher: k.zeugnis.map(z => { const ks = Object.keys(KURS_SP).find(x => XLS_FACH[x] === z.fach), a = ks && (k.kurse[KURS_SP[ks]] || {}).a; return { fach: z.fach, note: z.note, ...(a ? { a } : {}) }; }) }));
        if (kl.length) neu[`${lu.klasse || klassenId}|${h}`] = { zeit: Date.now(), klasse: lu.klasse, halbjahr: h, kinder: kl }; await pause(250); }
      if (!Object.keys(neu).length) { s.className = "warn"; s.textContent = "In dieser Klasse stehen noch keine Zeugnisnoten."; return; }
      const { saLebVerlauf: alt = {} } = await chrome.storage.local.get("saLebVerlauf"); for (const [k, v] of Object.entries(alt)) if (!v || Date.now() - v.zeit > 12 * 3600e3) delete alt[k];
      await chrome.storage.local.set({ saLebVerlauf: Object.assign(alt, neu) });
      s.className = "ok"; s.textContent = `Gemerkt: ${klasse}, ${Object.values(neu).map(v => `${v.halbjahr}. Halbjahr mit ${v.kinder.length} Kindern`).join(" und ")}. Öffne jetzt auf der Startseite die Konferenz-Mappe deiner Klasse.`;
    }
    listeLaden().then(() => zeichnen());
  }
  function sammlerSeite() {
    const kinder = listeLesen(document, true).filter(x => /,/.test(x.text));
    if (!kinder.length) return;
    const klassenId = Q.get("klassen_id") || (document.querySelector('[name="klassen_id"]') || {}).value || "";
    zeugnisnotenSeite(kinder, klassenId);
    fehltageSeite(kinder, klassenId);
    // Status der Klassenbewertung (ohne Namen) sofort merken
    const halbSt = hj => zaehlen(kinder.map(x => x.status[+hj - 1] || ""));
    statusMerken({ klassen_id: klassenId, kb: { "1": halbSt("1"), "2": halbSt("2"), gesamt: kinder.length } });
    const { el: box } = kasten("Schulassistenz: Konferenz-Mappe", "#8fcf9f");
    let an = false, laeuft = false, uebersicht = null;
    function zeichnen(meldung, art) {
      box.innerHTML = !an ? `<p>Die Konferenz-Mappe ist auf der Startseite ausgeschaltet. Schalte sie dort im Reiter „Konferenz“ der Lerngruppe ein, dann kann der Helfer hier alle Daten der Klasse auf einmal sammeln.</p>`
        : `<p>Der Helfer liest im Hintergrund für ${kinder.length} Kinder: die Bewertungsformulare (Fehltage, AV/SV der Fachlehrkräfte, Abschluss), die Zeugnis-Noteneingabe der Klassenfächer und die Excel-Leistungsübersicht (Kurse und Zeugnisnoten, sobald eingetragen, bei Kindern ohne Wahlpflichtkurs auch den Abschlussrechner). Er ändert und speichert nichts. Namen bleiben in diesem Browser.</p>
        <p>Halbjahr <select class="w" id="hj"><option value="1">1.</option><option value="2">2.</option></select>
        <label class="c"><input type="checkbox" id="t-kb" checked> Bewertungsformulare (${kinder.length} Abrufe)</label>
        <label class="c"><input type="checkbox" id="t-zg" checked> Zeugnis-Noteneingabe der Klassenfächer</label>
        <label class="c"><input type="checkbox" id="t-xl" checked> Excel-Leistungsübersicht</label>
        <label class="c"><input type="checkbox" id="t-pdf" checked> Berichte „Lernstandskontrolle“ (alle Kinder, mündlich + schriftlich) und „Niveaustufen“ als PDF</label></p>
        <button class="b" id="los"${laeuft ? " disabled" : ""}>Für die Konferenz-Mappe sammeln</button> ${uebersicht ? `<button class="g" id="asv-kopie">AV/SV für die KI kopieren</button>` : ""}
        <p id="st" class="${art || "ok"}">${esc(meldung || "")}</p>${uebersicht || ""}`;
      const $ = s => box.querySelector(s);
      if ($("#hj")) $("#hj").value = hjStandard();
      if ($("#los")) $("#los").addEventListener("click", () => sammeln({ hj: $("#hj").value, kb: $("#t-kb").checked, zg: $("#t-zg").checked, xl: $("#t-xl").checked, pdf: $("#t-pdf").checked }).catch(e => { laeuft = false; zeichnen("Abgebrochen: " + e.message, "err"); }));
      if ($("#asv-kopie")) $("#asv-kopie").addEventListener("click", async () => { const ok = await kopieren(asvFuerClaude()); $("#st").textContent = ok ? "Kopiert (nur Kürzel)." : "Kopieren ging nicht."; });
    }
    let gesammelt = {};
    function asvFuerClaude() {
      const z = ["AV/SV der Fachlehrkräfte aus LEB-online (nur Kürzel)"];
      for (const x of kinder) { const d = gesammelt[x.id], k = kuerzelVon(x.text); if (!d || !k) continue;
        z.push(`${k} | ${d.faecher.map(f => f.fach + " " + (f.werte[0] || "–") + "/" + (f.werte[1] || "–")).join(", ")}${d.av || d.sv ? " | Klassenbewertung: AV " + (d.av || "–") + ", SV " + (d.sv || "–") : ""}`); }
      return z.join("\n");
    }
    function uebersichtZeichnen() {
      const fach = []; for (const d of Object.values(gesammelt)) for (const f of d.faecher || []) if (!fach.includes(f.fach)) fach.push(f.fach);
      if (!fach.length) { uebersicht = `<p class="warn">AV/SV der Fachlehrkräfte nicht gefunden (Tabelle „bewertungen_tabelle“ fehlte).</p>`; return; }
      const zahlen = (d, i) => { const o = {}; for (const f of d.faecher || []) if (f.werte[i]) o[f.werte[i]] = (o[f.werte[i]] || 0) + 1; return Object.keys(o).sort().map(s => o[s] + "×" + s).join(" "); };
      uebersicht = `<details open><summary>AV/SV der Fachlehrkräfte, alle Kinder (${fach.length} Fächer)</summary><div style="overflow-x:auto"><table><tr><th>Kind</th>${fach.map(f => `<th title="${esc(f)}">${esc(f.slice(0, 6))}</th>`).join("")}<th>AV</th><th>SV</th></tr>
        ${kinder.filter(x => gesammelt[x.id]).map(x => { const d = gesammelt[x.id]; const k = kuerzelVon(x.text);
          return `<tr><td>${k ? "<b>" + esc(k) + "</b> " : ""}${esc(x.text.split(",")[1] || x.text)}</td>${fach.map(f => { const v = (d.faecher || []).find(y => y.fach === f); return `<td class="z">${v ? esc((v.werte[0] || "–") + "/" + (v.werte[1] || "–")) : ""}</td>`; }).join("")}<td>${esc(zahlen(d, 0))}</td><td>${esc(zahlen(d, 1))}</td></tr>`; }).join("")}</table></div></details>`;
    }
    async function sammeln(opt) {
      laeuft = true; gesammelt = {}; const hj = opt.hj; const melde = t => { const s = box.querySelector("#st"); if (s) { s.className = "ok"; s.textContent = t; } };
      zeichnen("Starte …");
      const basis = P.replace(/schueler\/(index\.php)?$/, "");   // …/klassenbewertungen/
      const wurzel = basis.replace(/klassenbewertungen\/$/, ""); // …/
      const daten = {}; kinder.forEach(x => daten[x.id] = { zeit: Date.now(), halbjahr: hj, klassen_id: klassenId, kandidaten: [x.text], quelle: "sammler", faecher: [], summen: { av: {}, sv: {} }, zeugnis: [], kurse: {} });
      const fehlt = []; const fehl = was => fehlt.push(was);
      if (opt.kb) for (const [i, x] of kinder.entries()) {
        melde(`Bewertungsformulare: ${i + 1} von ${kinder.length} …`);
        try { const r = bewertungsformLesen(await holen(adresse(basis + "schueler/bewertungsform.php", { halbjahr: hj, klassen_id: klassenId, klassen_schueler_id: x.id })));
          if (r.gefunden) { const { gefunden, ...rest } = r; Object.assign(daten[x.id], rest); } else fehl("Bewertungsformular"); }
        catch (e) { if (/abgemeldet/.test(e.message)) throw e; fehl("Bewertungsformular"); }
        await pause(350);
      }
      const faecherStatus = [];
      if (opt.zg) {
        melde("Zeugnis-Fächer der Klasse …");
        try {
          const liste2 = listeLesen(await holen(adresse(wurzel + "zeugnisse/klassen/bewerten/index.php", { halbjahr: hj, klassen_id: klassenId })));
          for (const [i, f] of liste2.entries()) {
            const fs = { fach: f.text, status: f.status[0] || "?" }; faecherStatus.push(fs);
            melde(`Zeugnis-Noteneingabe: ${f.text} (${i + 1} von ${liste2.length}) …`); await pause(350);
            try { const noten = noteneingabeLesen(await holen(adresse(wurzel + "zeugnisse/klassen/bewerten/bewertungsform.php", { halbjahr: hj, klassen_id: klassenId, zeug_klassen_faecher_id: f.id })));
              Object.assign(fs, standAusNoten(fs.status, noten));
              for (const [id, n] of Object.entries(noten)) { if (!daten[id]) continue;
                daten[id].zeugnis.push({ fach: f.text, note: n.note, schnitt: n.schnitt, anzahl: n.anzahl, letztes: n.letztes, q: "zeugnis" });
                if (!daten[id].faecher.some(y => ohneAkz(y.fach) === ohneAkz(f.text)) && (n.av || n.sv)) daten[id].faecherZg = (daten[id].faecherZg || []).concat({ fach: f.text, werte: [n.av, n.sv] }); } }
            catch (e) { if (/abgemeldet/.test(e.message)) throw e; fehl("Zeugnis-Noteneingabe"); }
          }
        } catch (e) { if (/abgemeldet/.test(e.message)) throw e; fehl("Zeugnis-Fächerliste"); }
      }
      let klasse = "";
      if (opt.xl) {
        melde("Excel-Leistungsübersicht …"); await pause(300);
        try {
          const lu = leistungsuebersicht(xlsLesen(await holen(adresse(basis + "berichte/leistungsuebersicht/print_excel.php", { halbjahr: hj, klassen_id: klassenId }), true)));
          klasse = lu.klasse; if (Object.keys(lu.kinder).length) await wpkErgaenzen(lu, kinder, basis + "schueler/abschlussrechner.php", { halbjahr: hj, klassen_id: klassenId }, melde, () => false);
          if (Object.keys(lu.kinder).length) await eintragMerken(eintragZaehlen(lu, faecherStatus.length ? faecherStatus.map(f => f.fach) : null), hj, klassenId);
          for (const x of kinder) { const z = lu.kinder[klein(x.text)] || lu.kinder[Object.keys(lu.kinder).find(n => ohneAkz(n) === ohneAkz(x.text))]; if (!z) continue; const d = daten[x.id];
            for (const [s, v] of Object.entries(z.kurse)) d.kurse[s] = v;
            for (const n of z.zeugnis) if (!d.zeugnis.some(y => y.note != null && ohneAkz(y.fach) === ohneAkz(n.fach))) { d.zeugnis = d.zeugnis.filter(y => ohneAkz(y.fach) !== ohneAkz(n.fach)); d.zeugnis.push({ fach: n.fach, note: n.note, q: "xls" }); }
            if (!d.fehltage && z.fehltage) { d.fehltage = z.fehltage; d.unent = z.unent; }
            if (!d.av && z.av) d.av = z.av; if (!d.sv && z.sv) d.sv = z.sv; }
        } catch (e) { if (/abgemeldet/.test(e.message)) throw e; fehl("Excel-Leistungsübersicht"); }
      }
      let pdfInfo = "", lskAnmeldung = false;
      if (opt.pdf) {
        const dateien = [];
        melde("Bericht Niveaustufen …"); await pause(300);
        try { const b = await holen(adresse(basis + "berichte/niveaustufen/print_pdf.php", { halbjahr: hj, klassen_id: klassenId }), true); if (istPdf(b)) dateien.push({ art: "niveau", name: `Niveaustufen-${hj}.Hj.pdf`, b64: zuB64(b) }); else fehl("Bericht Niveaustufen"); }
        catch (e) { if (/abgemeldet/.test(e.message)) throw e; fehl("Bericht Niveaustufen"); }
        // Lernstandskontrolle zuletzt: Will LEB dafür eine Anmeldung, ist alles andere schon gesammelt und wird trotzdem gespeichert.
        melde("Bericht Lernstandskontrolle …"); await pause(300);
        try { const b = await lernstandPdf(basis, hj, klassenId);
          if (b === "anmeldung") { fehl("Bericht Lernstandskontrolle"); lskAnmeldung = true; }
          else if (b) dateien.push({ art: "lernstand", name: `Lernstandskontrolle-${hj}.Hj.pdf`, b64: zuB64(b) }); else fehl("Bericht Lernstandskontrolle"); }
        catch (e) { fehl("Bericht Lernstandskontrolle"); }
        // nur in diesem Browser; die Startseite liest sie ein und löscht sie danach
        if (dateien.length) await chrome.storage.local.set({ saLebPdf: { zeit: Date.now(), halbjahr: hj, klassen_id: klassenId, klasse, dateien } });
        const per = "Klassenbewertungen › Berichte";
        pdfInfo = dateien.length === 2 ? " Beide Berichte (PDF) liegen für die Startseite bereit."
          : dateien.length ? (dateien[0].art === "lernstand"
            ? ` Der Bericht „Lernstandskontrolle“ liegt bereit. Den Bericht „Niveaustufen“ bitte von Hand drucken (${per} › Niveaustufen) und in die Mappe ziehen.`
            : ` Der Bericht „Niveaustufen“ liegt bereit.${lskAnmeldung ? " Beim Bericht „Lernstandskontrolle“ hat LEB-online eine neue Anmeldung verlangt; falls du abgemeldet bist, melde dich neu an." : ""} Den Bericht „Lernstandskontrolle“ bitte von Hand drucken (${per} › Lernstandskontrolle, beide Leistungsarten, alle Kinder) und in die Mappe ziehen.`)
          : ` Die beiden Berichte (PDF) ließen sich nicht holen. Bitte von Hand drucken (${per}) und in die Mappe ziehen.`;
      }
      for (const d of Object.values(daten)) { if (!d.faecher.length && d.faecherZg) d.faecher = d.faecherZg; delete d.faecherZg; }
      gesammelt = daten;
      // in den Speicher wie beim Öffnen einzelner Formulare (leb-konferenz.js); die Startseite ordnet über die Kürzelliste zu
      const { saLebKonf = {} } = await chrome.storage.local.get("saLebKonf");
      const grenze = Date.now() - 12 * 3600e3; for (const [k, v] of Object.entries(saLebKonf)) if (!v || v.zeit < grenze) delete saLebKonf[k];
      Object.assign(saLebKonf, daten); await chrome.storage.local.set({ saLebKonf });
      const kbSt = zaehlen(kinder.map(x => x.status[+hj - 1] || ""));
      await statusMerken({ halbjahr: hj, klassen_id: klassenId, klasse, kb: Object.assign({}, (await chrome.storage.local.get("saLebStatus")).saLebStatus?.kb || {}, { [hj]: kbSt, gesamt: kinder.length }), ...(faecherStatus.length ? { faecher: faecherStatus } : {}) });
      laeuft = false; uebersichtZeichnen();
      zeichnen(`Fertig: ${kinder.length} Kinder gesammelt${fehlt.length ? `, ${fehlt.length === 1 ? "1 Abruf" : fehlt.length + " Abrufe"} ohne Ergebnis (${abrufeText(fehlt)})` : ""}.${pdfInfo} Öffne jetzt auf der Startseite die Konferenz-Mappe der Klasse, dort werden die Daten über die Kürzelliste zugeordnet.`, fehlt.length ? "warn" : "ok");
    }
    (async () => { await listeLaden(); try { an = !!(await chrome.storage.local.get("saKonfAn")).saKonfAn; } catch (e) {} zeichnen(); })();
  }

  // Zeugnisse › Klassen/Kurse: Bearbeitungsstand mitlesen. Zeigt LEB „angefangen“, zählt der Helfer die Noten in der Noteneingabe nach
  // (nur lesend, nacheinander). Was schon als fertig gezählt ist, fragt er nicht noch einmal ab.
  async function zeugnisListeSeite() {
    const z = listeLesen(document); if (!z.length) return;
    let alt = {}; try { alt = (await chrome.storage.local.get("saLebStatus")).saLebStatus || {}; } catch (e) { /* ohne Vorwissen: alles zählen */ }
    const zaehle = async url => { await pause(350); return noteneingabeLesen(await holen(url)); };
    if (/\/zeugnisse\/klassen\/bewerten\//.test(P)) {
      const hj = Q.get("halbjahr") || "", kid = Q.get("klassen_id") || "", gleich = alt.halbjahr === hj && alt.klassen_id === kid;
      const faecher = z.map(x => { const f = { fach: x.text, status: x.status[0] || "?" }, a = gleich && (alt.faecher || []).find(y => y.fach === f.fach && y.status === "fertig" && y.noten); return a && f.status === "angefangen" ? a : f; });
      const merken = () => statusMerken({ halbjahr: hj, klassen_id: kid, faecher });
      await merken();
      for (const [i, x] of z.entries()) if (faecher[i].status === "angefangen") {
        try { faecher[i] = { ...faecher[i], ...standAusNoten("angefangen", await zaehle(adresse(P.replace(/[^/]*$/, "") + "bewertungsform.php", { halbjahr: hj, klassen_id: kid, zeug_klassen_faecher_id: x.id }))) }; await merken(); }
        catch (e) { if (/abgemeldet/.test(e.message)) return; /* sonst bleibt „angefangen“ aus dem Bild stehen */ }
      }
    } else if (/\/zeugnisse\/kurse\/(index\.php)?$/.test(P)) {
      const kurse = z.map(x => { const k = { name: x.text.slice(0, 20), status: x.status.slice(0, 2) }, a = (alt.kurse || []).find(y => y.name === k.name); if (a && a.gezaehlt) k.status = k.status.map((s, i) => s === "angefangen" && a.gezaehlt[i] ? "fertig" : s); if (a && a.gezaehlt) k.gezaehlt = a.gezaehlt; return k; });
      await statusMerken({ kurse });
      const h = +hjStandard() - 1;
      for (const [i, x] of z.entries()) if (kurse[i].status[h] === "angefangen") {
        try { if (standAusNoten("angefangen", await zaehle(adresse(P.replace(/[^/]*$/, "") + "bewerten/bewertungsform.php", { halbjahr: String(h + 1), kurse_id: x.id }))).status === "fertig") {
          kurse[i].status[h] = "fertig"; kurse[i].gezaehlt = Object.assign([false, false], kurse[i].gezaehlt, { [h]: true }); await statusMerken({ kurse }); } }
        catch (e) { if (/abgemeldet/.test(e.message)) return; /* sonst bleibt „angefangen“ aus dem Bild stehen */ }
      }
    }
  }

  /* ======================================================================
     5 ILE PLUS › Anlegen: Aktennotiz, Fördermaßnahme, ILE, ILE Details, Tutorengespräch, Nachteilsausgleich vorausfüllen (ab 0.56)
       Quelle: Merkliste saLebIle (Startseite: Live-Beobachtung „→ ILE“ oder „ILE+“), beim Tutorengespräch zusätzlich Claudes Zeile
       (saLebTutor). Der Helfer zeigt vorher, was wohin geht, fragt nach „E-Mail versenden“ (in LEB meist vorab angehakt, bei ILE nicht) und speichert nie.
     ====================================================================== */
  const ILE_FORMEN = {
    a: { titel: "Aktennotiz", info: "Kurzer Vermerk mit Titel, Datum und Priorität, z. B. Vorfall, Absprache, Anruf.", feld: "ausgangslage" },
    f: { titel: "Fördermaßnahme", info: "Förderung oder Forderung zu Fach, AV oder SV: Förderbereich, Maßnahme, Ziel, Zuständigkeit, Beginn/Ende, Überprüfung.", feld: "ausgangslage" },
    i: { titel: "ILE", info: "Individuelle Lernentwicklung je Fach, vier Überprüfungen im Jahr: Text „Lernentwicklung“.", feld: "leb_bemerkung" },
    d: { titel: "ILE Details", info: "Forderangebote, besonderes Engagement, Förderbedarf/Lerneinschränkung mit Attest, Fachkräfte.", feld: "engagement" },
    t: { titel: "Tutorengespräch", info: "Einladung, Kontakt, Anwesende, Gesprächsthemen, Vorhaben des Kindes, Gesprächsdatum.", feld: "gespraechsthemen" },
    n: { titel: "Nachteilsausgleich", info: "Hilfen bei Lerneinschränkung mit Nachweisdatum und Konkretisierung je Hilfestellung.", feld: "konkretisierung[1]" },
  };
  const FELDNAME = { ausgangslage: "Vermerk / Förderbereich", massnahme: "Maßnahme", foerder_forderziel: "Förder-/Forderziel", zustaendigkeit: "Zuständigkeit", ergebnis: "Ergebnis", leb_bemerkung: "Lernentwicklung", engagement: "Besonderes Engagement", forderangebote: "Forderangebote", lerneinschraenkung_text: "Förderbedarf/Lerneinschränkung", fachkraefte: "Fachkräfte", gespraechsthemen: "Gesprächsthemen", zielsetzung: "Vorhaben des Kindes", anwesende: "Anwesende", "konkretisierung[1]": "Konkretisierung", titel: "Titel", beginn_am: "Datum", prioritaet: "Priorität", foerderbasis: "Förderbasis", foerder_forderbedarf: "Förder-/Forderbedarf", ueberpruefung: "Überprüfung", faecher_id: "Fach", kontakt: "Kontakt", gespraechsdatum: "Gesprächsdatum" };
  const dDE = iso => { const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}.${m[2]}.${m[1]}` : String(iso || ""); };
  const datumFuer = t => { const m = String(t || "").match(/(\d{4})-(\d{2})-(\d{2})/), d = String(t || "").match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    return d ? `${d[1].padStart(2, "0")}.${d[2].padStart(2, "0")}.${d[3]}` : m ? `${m[3]}.${m[2]}.${m[1]}` : ""; };
  // Alle Kürzel der Merkliste, deren Kind auf der Seite steht (ein Kind kann mehrere Kürzel haben, z. B. I07 und M13)
  function kinderDerSeite(keys) {
    if (!keys.length || !window.SAPseudo || !liste.length) return [];
    const kopie = document.body.cloneNode(true); kopie.querySelectorAll("select,textarea,script,style,input").forEach(x => x.remove());
    const st = [], w = document.createTreeWalker(kopie, NodeFilter.SHOW_TEXT); while (w.nextNode()) st.push(w.currentNode.nodeValue);
    let t = ""; try { t = window.SAPseudo.pseudonymisieren(st.join(" ").replace(/\s+/g, " ").slice(0, 20000), liste.slice()).text; } catch (e) { return []; }
    return keys.filter(k => new RegExp("(^|[^A-Za-z0-9])" + k + "(?![A-Za-z0-9])").test(t));
  }
  // Welches Kind zeigt diese Seite? Drei Wege, der erste, der trifft, gilt:
  // 1. LEB-Kennung aus der Adresse (in der Klassenliste ohne Namen gemerkt), 2. Name im Kopf „Nachname, Vorname“ (ohne Akzente verglichen),
  // 3. wie bisher über die Ersetzungsregeln des Pseudonymisierers. Nur Kürzel aus „keys“ zählen.
  function kopfNamenDerSeite() {
    const kopie = document.body.cloneNode(true); kopie.querySelectorAll("select,textarea,script,style,input,option,button").forEach(x => x.remove());
    const aus = [], w = document.createTreeWalker(kopie, NodeFilter.SHOW_TEXT); let n = 0;
    while (w.nextNode() && n++ < 400) for (let t of String(w.currentNode.nodeValue || "").split(/[|\n\t]/)) {
      t = klein(t).replace(/^(Klasse|Kurs|Name|Schüler(in)?)\s*:?\s*[\w.-]*\s+(?=\S+,)/i, "");
      if (/^[^\d,;:()]{2,60},\s*[^\d,;:()]{2,60}$/.test(t)) aus.push(t);
    }
    return aus;
  }
  async function kindErkennen(keys) {
    const erlaubt = new Set(keys), aus = new Set(); if (!keys.length) return [];
    const sid = Q.get("klassen_schueler_id") || Q.get("kurse_schueler_id");
    if (sid) try {
      const v = (await chrome.storage.local.get("saLebIleKinder")).saLebIleKinder || {};
      for (const [k, id] of Object.entries(v)) if (erlaubt.has(k) && id && String(id.schueler) === sid && (!Q.get("klassen_id") || !id.klassen_id || id.klassen_id === Q.get("klassen_id")) && (!Q.get("kurse_id") || !id.kurse_id || id.kurse_id === Q.get("kurse_id"))) aus.add(k);
    } catch (e) { /* dann über den Namen */ }
    if (!aus.size) for (const t of kopfNamenDerSeite()) for (const k of kandidaten(t)) if (erlaubt.has(k)) aus.add(k);
    if (!aus.size) for (const k of kinderDerSeite(keys)) aus.add(k);
    return [...aus];
  }
  async function ileMerk() { try { const v = (await chrome.storage.local.get("saLebIle")).saLebIle; return Array.isArray(v && v.eintraege) ? v.eintraege : []; } catch (e) { return []; } }
  async function ileMerkSetzen(l) { await chrome.storage.local.set({ saLebIle: { stand: Date.now(), eintraege: l } }); }
  // „AV -“ → „Arbeitsverhalten −“ usw.; Notizen und freie Einträge nur mit ihrem Text
  const wasLesbar = x => { const st = String(x.st || "").replace(/-/g, "−");
    if (x.kat === "AV") return "Arbeitsverhalten " + st; if (x.kat === "SV") return "Sozialverhalten " + st; if (x.kat === "MM") return "Mitarbeit " + (/^-?\d/.test(x.st) && !/[+−-]$/.test(x.st) ? x.was.replace(/^MM\s*/, "") : st);
    if (x.kat === "!") return "Auffälligkeit"; if (x.kat === "*") return "Stärke/Fortschritt"; if (x.kat === "N" || !x.was || x.was === "Eintrag" || x.was === "Notiz") return ""; return x.was; };
  const zeileVon = x => { const w = wasLesbar(x); return `${dDE(x.datum)}${x.fach ? " (" + x.fach + ")" : ""}: ${w}${w && x.text ? ": " : ""}${x.text || ""}`; };
  // Mehrere Einträge aus derselben Stunde (Live-Beobachtung: gleiches Datum, Fach, Lerngruppe) ergeben EINE Zeile,
  // z. B. „10.12.2026 (Informatik): Arbeitsverhalten − (2×); Sozialverhalten −“. Verschiedene Stunden und freie Einträge bleiben eigene Zeilen.
  function zeilenVon(liste) {
    const gruppen = new Map();
    for (const x of liste) { const key = /^live/.test(x.quelle || "") ? `${x.datum}|${x.fach || ""}|${x.gid || ""}` : "frei|" + x.id; if (!gruppen.has(key)) gruppen.set(key, []); gruppen.get(key).push(x); }
    return [...gruppen.values()].map(g => {
      if (g.length === 1) return { k: g[0].k, z: zeileVon(g[0]) };
      const teile = new Map();
      for (const x of g) { const w = wasLesbar(x), t = (x.text || "").trim(); const st = w && t ? `${w}: ${t}` : w || t; if (st) teile.set(st, (teile.get(st) || 0) + 1); }
      const x0 = g[0];
      return { k: x0.k, z: `${dDE(x0.datum)}${x0.fach ? " (" + x0.fach + ")" : ""}: ${[...teile].map(([t, n]) => n > 1 ? `${t} (${n}×)` : t).join("; ")}` };
    });
  }

  // Seite eines Kindes mit dem Menü „Anlegen“: Vorgemerktes zeigen und direkt ins passende Formular springen
  /* Nach dem Speichern automatisch abhaken (ab 0.56): Die Kind-Seite listet alle ILE-PLUS-Einträge (Datum, Titel, Art …).
     Beim ersten Öffnen merkt sich der Helfer, welche Zeilen schon da sind (nur Datum/Art/Titel, ohne Namen, je klassen_schueler_id).
     Taucht danach eine neue Zeile der gefüllten Art auf (oder eine mit genau dem gefüllten Datum), gilt das Gefüllte als gespeichert. */
  function artVonText(t) { t = klein(t).toLowerCase(); if (/akten/.test(t)) return "a"; if (/förder|foerder/.test(t)) return "f"; if (/tutor/.test(t)) return "t"; if (/nachteil/.test(t)) return "n"; if (/detail/.test(t)) return "d"; if (/^ile\b|überprüf|lernentw/.test(t)) return "i"; return ""; }
  function ileZeilenLesen(doc) {
    for (const tab of doc.querySelectorAll("table")) {
      const kopf = [...tab.querySelectorAll("tr")].find(tr => { const t = [...tr.cells].map(c => klein(c.textContent).toLowerCase()); return t.includes("art") && t.includes("datum"); });
      if (!kopf) continue;
      const h = [...kopf.cells].map(c => klein(c.textContent).toLowerCase()), iD = h.indexOf("datum"), iA = h.indexOf("art"), iT = h.indexOf("titel");
      const zeilen = [];
      for (const tr of tab.querySelectorAll("tr")) { if (tr === kopf || tr.cells.length <= Math.max(iD, iA)) continue;
        const d = klein(tr.cells[iD].textContent), a = artVonText(tr.cells[iA].textContent); if (!/^\d{1,2}\.\d{1,2}\.\d{4}/.test(d) || !a) continue;
        zeilen.push({ d: d.slice(0, 10), a, t: iT >= 0 ? klein(tr.cells[iT].textContent).slice(0, 80) : "" }); }
      return zeilen;
    }
    return null;
  }
  async function ileAbgleich(zeilen, ksid, ks) {
    if (!zeilen) return { n: 0 };
    const sig = z => `${z.d}|${z.a}|${z.t}`;
    let gesehen = {}; try { gesehen = (await chrome.storage.local.get("saLebIleGesehen")).saLebIleGesehen || {}; } catch (e) { /* ohne Speicher: nur Datumsvergleich */ }
    const alt = gesehen[ksid] ? new Set(gesehen[ksid].z) : null;
    const neu = zeilen.filter(z => !alt || !alt.has(sig(z)));
    const l = await ileMerk(); const treffer = new Set();
    const heute = dDE(new Date().toISOString().slice(0, 10));
    for (const x of l) {
      if (x.status !== "gefuellt" || !ks.includes(x.k) || !x.lebArt) continue;
      const passt = z => z.a === x.lebArt && (!x.lebTitel || x.lebArt !== "a" || !z.t || z.t === x.lebTitel.slice(0, 80));
      const ok = alt ? neu.some(passt) : zeilen.some(z => passt(z) && (z.d === x.lebDatum || z.d === heute));
      if (ok) treffer.add(x.fuellung || x.id);
    }
    const ids = [];
    for (const x of l) if (x.status === "gefuellt" && ks.includes(x.k) && treffer.has(x.fuellung || x.id)) { x.status = "erledigt"; x.erledigt = Date.now(); x.erledigtAuto = true; ids.push(x.id); }
    if (ids.length) await ileMerkSetzen(l);
    gesehen[ksid] = { z: zeilen.map(sig), zeit: Date.now() };
    for (const k of Object.keys(gesehen)) if (Date.now() - (gesehen[k].zeit || 0) > 400 * 864e5) delete gesehen[k];   // nach gut einem Jahr vergessen
    try { await chrome.storage.local.set({ saLebIleGesehen: gesehen }); } catch (e) { /* nur Komfort */ }
    return { n: ids.length, ids };
  }
  async function ileKindSeite() {
    await listeLaden(); const merk = (await ileMerk()).filter(x => x.status !== "erledigt");
    const ks = await kindErkennen([...new Set(merk.map(x => x.k))]); const meine = merk.filter(x => ks.includes(x.k));
    const ziel = art => { const u = new URL("form.php", location.href); for (const k of ["sid", "bereich", "klassen_id", "klassen_schueler_id", "kurse_id"]) if (Q.get(k)) u.searchParams.set(k, Q.get(k)); u.searchParams.set("art", art); u.searchParams.set("limit", "0"); return u.href; };
    if (!Q.get("klassen_schueler_id")) return;
    const { el: box } = kasten("Schulassistenz: ILE PLUS", "#c9a6e8");
    const z = {}; meine.forEach(x => z[x.form] = (z[x.form] || 0) + 1);
    box.innerHTML = `<p>${meine.length ? `Für dieses Kind (${esc(ks.join(", "))}) ${meine.length === 1 ? "ist 1 Eintrag" : "sind " + meine.length + " Einträge"} vorgemerkt.` : "Für dieses Kind ist nichts vorgemerkt. Du kannst trotzdem direkt ein Formular öffnen."}</p>
      <p>${Object.entries(ILE_FORMEN).map(([f, x]) => `<a class="b2" href="${esc(ziel(f))}" title="${esc(x.info)}">${esc(x.titel)}${z[f] ? ` (${z[f]})` : ""}</a>`).join(" ")}</p>
      <p>Fahr mit der Maus über ein Formular, um zu sehen, was darin steht. Der Helfer füllt dort vor, speichern tust du selbst.</p>
      <p id="abgleich" role="status"></p>`;
    const ksid = Q.get("klassen_schueler_id") + "|" + (Q.get("schuljahre_id") || "");
    ileKennungMerken(ks.map(k => [k, { bereich: Q.get("bereich") || "klassen", klassen_id: Q.get("klassen_id") || "", kurse_id: Q.get("kurse_id") || "", schueler: Q.get("klassen_schueler_id") }]));
    const melden = r => { const p = box.querySelector("#abgleich"); if (!p || !r.n) return;
      p.innerHTML = `<span class="ok">✓ ${r.n} ${r.n === 1 ? "gefüllter Eintrag ist" : "gefüllte Einträge sind"} jetzt in LEB gespeichert und aus der Merkliste genommen.</span> <button class="g" id="rueck">Rückgängig</button>`;
      p.querySelector("#rueck").addEventListener("click", async () => { const l = await ileMerk(); l.forEach(x => { if (r.ids.includes(x.id)) { x.status = "gefuellt"; delete x.erledigt; delete x.erledigtAuto; } }); await ileMerkSetzen(l); p.textContent = "Rückgängig gemacht: wieder in der Merkliste."; }); };
    try { melden(await ileAbgleich(ileZeilenLesen(document), ksid, ks)); } catch (e) { /* Abgleich ist Komfort, die Seite bleibt nutzbar */ }
    // Kommt Paul aus dem Formular-Fenster zurück, Seite still neu lesen (nur lesend, gleiche Adresse)
    let laeuft = false;
    const neuLesen = async () => { if (laeuft || document.hidden) return; laeuft = true;
      try { const doc = await holen(location.href); const z = ileZeilenLesen(doc); if (z) melden(await ileAbgleich(z, ksid, ks)); }
      catch (e) { /* offline oder abgemeldet: beim nächsten Laden der Seite */ } finally { laeuft = false; } };
    window.addEventListener("focus", neuLesen); document.addEventListener("visibilitychange", neuLesen);
  }
  // Klassenliste in ILE PLUS: Kinder mit Vorgemerktem markieren
  // Kürzel → LEB-Kennungen (klassen_id, klassen_schueler_id) merken, damit die Startseite die Seite des Kindes direkt öffnen kann. Keine Namen.
  async function ileKennungMerken(paare) {
    if (!paare.length) return;
    try { const v = (await chrome.storage.local.get("saLebIleKinder")).saLebIleKinder || {}; for (const [k, id] of paare) v[k] = { ...id, zeit: Date.now() }; await chrome.storage.local.set({ saLebIleKinder: v }); } catch (e) { /* nur Komfort */ }
  }
  async function ileListeSeite() {
    await listeLaden();
    const paare = [];
    for (const a of document.querySelectorAll("[onclick*='details/index.php']")) {
      const m = String(a.getAttribute("onclick") || "").match(/details\/index\.php\?([^'"]+)/); if (!m) continue;
      const q = new URLSearchParams(m[1].replace(/&amp;/g, "&")); const ksid = q.get("klassen_schueler_id") || q.get("kurse_schueler_id"); if (!ksid) continue;
      const id = { bereich: q.get("bereich") || "klassen", klassen_id: q.get("klassen_id") || "", kurse_id: q.get("kurse_id") || "", schueler: ksid };
      for (const k of kandidaten(a.textContent)) paare.push([k, id]);
    }
    ileKennungMerken(paare);
    const merk = (await ileMerk()).filter(x => x.status !== "erledigt"); if (!merk.length) return;
    let n = 0;
    for (const a of document.querySelectorAll("[onclick*='details/index.php']")) {
      const k = kandidaten(a.textContent).filter(x => merk.some(m => m.k === x)); if (!k.length) continue;
      const c = merk.filter(m => k.includes(m.k)).length; n++;
      const s = document.createElement("span"); s.textContent = ` ● ILE ${c}`; s.title = `Für ILE PLUS vorgemerkt (${k.join(", ")}): ${c}`; s.style.cssText = "color:#7a4fa6;font-weight:700;font-size:12px;margin-left:4px";
      const zelle = a.tagName === "TR" ? (a.cells[1] || a.cells[0]) : null;   // am echten LEB ist die ganze Zeile der Link
      if (zelle) zelle.append(s); else a.after(s);
    }
    const { el: box } = kasten("Schulassistenz: ILE PLUS", "#c9a6e8");
    box.innerHTML = `<p>${n ? `${n} ${n === 1 ? "Kind ist" : "Kinder sind"} mit ● markiert: Für sie liegen Einträge für ILE PLUS bereit. Kind öffnen, dann Anlegen › Formular.` : `Es liegen ${merk.length} Einträge bereit, aber kein Kind dieser Liste passt dazu. Ist die richtige Klasse gewählt?`}</p>`;
  }

  function ileSeite(art) {
    const form = [...document.forms].find(f => f.elements.art && f.elements.art.value === art) || document.forms[0]; if (!form) return;
    const F = ILE_FORMEN[art]; if (!F) return;
    const { el: box, zuklappen } = kasten("Schulassistenz: " + F.titel, "#c9a6e8");
    const feld = n => form.elements[n];
    let merk = [], tutor = {}, ks = [], wahl = new Set(), mail = "", gefuellt = false;
    // Tutorengespräch: Claudes Zeile (Einladung, Kontakt, Anwesende, Themen, Ziele, Datum)
    function tutorPlan(k) {
      const e = tutor[k]; if (art !== "t" || !e) return [];
      const p = [], setz = (n, v) => { if (feld(n) && v) p.push({ n, neu: v }); };
      setz("beginn_am", datumFuer(wert(e, "einladung", "eingeladen")));
      setz("gespraechsdatum", datumFuer(wert(e, "datum", "gespräch", "gespraech")));
      setz("anwesende", klar(wert(e, "anwesende", "anwesend", "teilnehmende"), k));
      setz("gespraechsthemen", klar(wert(e, "themen", "gesprächsthemen", "gespraechsthemen"), k));
      setz("zielsetzung", klar(wert(e, "ziele", "zielsetzung", "vereinbarung"), k));
      const kon = String(wert(e, "kontakt")).toLowerCase(); const kv = /pers/.test(kon) ? "1" : /tel/.test(kon) ? "2" : /nicht/.test(kon) ? "3" : "";
      if (kv && feld("kontakt")) p.push({ n: "kontakt", neu: kv, zeige: { 1: "persönlich", 2: "telefonisch", 3: "nicht erschienen/nicht erreicht" }[kv] });
      return p;
    }
    const heute = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`; };
    // Plan: welche Felder bekommen welchen Wert (Textfelder: anhängen, Einzelfelder: nur wenn leer bzw. Vorgabe)
    function plan() {
      const gew = merk.filter(x => wahl.has(x.id)); const p = [];
      const text = {};
      const proFeld = {};
      for (const x of gew) { const n = feld(x.feld) && x.form === art ? x.feld : F.feld; (proFeld[n] = proFeld[n] || []).push(x); }
      for (const [n, l] of Object.entries(proFeld)) text[n] = zeilenVon(l).map(y => klar(y.z, y.k));
      for (const k of ks) for (const t of tutorPlan(k)) { if (feld(t.n) && feld(t.n).tagName === "TEXTAREA") (text[t.n] = text[t.n] || []).push(t.neu); else p.push(t); }
      for (const [n, zeilen] of Object.entries(text)) { const el = feld(n); if (!el) continue; const alt = el.value.trim();
        const neu = zeilen.filter(z => !alt.includes(z)); if (!neu.length) continue; p.push({ n, neu: (alt ? alt + "\n" : "") + neu.join("\n"), zeige: neu.join("\n"), anhaengen: !!alt }); }
      if (!gew.length) return p;
      const daten = gew.map(x => x.datum).filter(Boolean).sort(), fach = [...new Set(gew.map(x => x.fach).filter(Boolean))].join(", ");
      const leer = n => feld(n) && (!klein(feld(n).value) || feld(n).value === "0");
      if (art === "a") {
        if (leer("titel")) p.push({ n: "titel", neu: gew.length === 1 ? `${fach ? fach + ": " : ""}${gew[0].was && gew[0].was !== "Eintrag" ? gew[0].was : (gew[0].text || "").slice(0, 50)}` : `Beobachtungen${fach ? " " + fach : ""} ${dDE(daten[0])}${daten.length > 1 && daten[daten.length - 1] !== daten[0] ? "–" + dDE(daten[daten.length - 1]) : ""}` });
        if (daten[0] && feld("beginn_am") && feld("beginn_am").value === heute() && dDE(daten[0]) !== heute()) p.push({ n: "beginn_am", neu: dDE(daten[0]) });
        if (gew.some(x => x.prio) && feld("prioritaet") && feld("prioritaet").value === "0") p.push({ n: "prioritaet", neu: "1", zeige: "Hoch" });
      }
      if (art === "f") {
        const live = gew.filter(x => x.kat);
        // Förderbasis: „Fach“ nie ohne Fach (LEB bietet dort nur BZ). Bei AV und SV gemischt: das häufigere, bei Gleichstand AV, mit Hinweis.
        // Eine Fördermaßnahme hat genau eine Förderbasis. Sind AV- und SV-Einträge zugleich angehakt, setzt der Helfer keine Basis und warnt.
        const nAV = live.filter(x => x.kat === "AV").length, nSV = live.filter(x => x.kat === "SV").length;
        if (nAV && nSV) p.push({ n: "foerderbasis", hinweis: true, warn: true, zeige: "nicht gesetzt: Es sind Einträge zu Arbeitsverhalten UND Sozialverhalten angehakt. Bitte nur eine Art anhaken; die andere wird eine zweite Fördermaßnahme." });
        else if (nAV || nSV) p.push({ n: "foerderbasis", neu: nAV ? "1" : "2", zeige: nAV ? "Arbeitsverhalten" : "Sozialverhalten", radio: true });
        else p.push({ n: "foerderbasis", hinweis: true, zeige: "bitte selbst wählen: Arbeitsverhalten, Sozialverhalten oder Fach (der Helfer setzt hier nichts)" });
        const positiv = live.length && live.every(x => x.st === "+" || x.kat === "*" || (x.kat === "MM" && /\+/.test(x.st)));
        if (leer("foerder_forderbedarf")) p.push({ n: "foerder_forderbedarf", neu: positiv ? "forder" : "foerder", zeige: positiv ? "Forderbedarf" : "Förderbedarf", wechsel: true });
      }
      if (art === "i") {
        const d = daten[daten.length - 1]; if (d) { const m = +d.slice(5, 7); const u = m >= 8 && m <= 10 ? "1" : m >= 11 || m === 1 ? "2" : m <= 4 ? "3" : "4"; p.push({ n: "ueberpruefung", neu: u, zeige: u + ". Überprüfung" }); }
        const fe = feld("faecher_id"); if (fe && fach && (!fe.value || fe.value === "0")) {
          const f0 = klein(fach.split(",")[0]).toLowerCase(); const o = [...fe.options].find(o => { const t = klein(o.textContent).toLowerCase(), n2 = t.split(" - ").pop(); return o.value !== "0" && (n2 === f0 || n2.startsWith(f0) || f0.startsWith(n2) || t.split(" - ")[0] === f0); });
          if (o) p.push({ n: "faecher_id", neu: o.value, zeige: klein(o.textContent), wechsel: true });
        }
      }
      return p;
    }
    function setzen(x) {
      if (x.hinweis) return;
      if (x.radio) { const r = form.querySelector(`[name="${x.n}"][value="${x.neu}"]`); if (r && !r.checked) r.click(); if (r) r.style.outline = "2px solid #c9a6e8"; return; }
      const el = feld(x.n); if (!el) return; el.value = x.neu; el.style.outline = "2px solid #c9a6e8";
      if (x.wechsel) el.dispatchEvent(new Event("change", { bubbles: true }));   // die Seite blendet dann die passenden Felder ein
    }
    const mailEl = () => feld("email_versenden");
    let mailStart = null;   // Zustand beim Öffnen merken (in LEB je nach Formular an oder aus), danach ändert der Helfer ihn selbst
    const mailVorher = () => { if (mailStart === null && mailEl()) mailStart = !!mailEl().checked; return !!mailStart; };
    function zeichnen(meldung, artM) {
      const meine = merk.filter(x => ks.includes(x.k) && x.status !== "erledigt");
      const hier = meine.filter(x => x.form === art), andere = meine.filter(x => x.form !== art);
      const p = plan(), tk = Object.keys(tutor).sort();
      const zeile = x => `<label class="c"><input type="checkbox" data-id="${esc(x.id)}"${wahl.has(x.id) ? " checked" : ""}> <span><b>${esc(dDE(x.datum))}</b>${x.fach ? " · " + esc(x.fach) : ""}${x.form !== art ? ` · <i>vorgemerkt für ${esc((ILE_FORMEN[x.form] || {}).titel || x.form)}</i>` : ""}${x.status === "gefuellt" ? ' · <span class="ok">✓ schon einmal gefüllt</span>' : ""}<br>${esc(zeileVon(x).replace(/^[^:]*:\s*/, ""))}</span></label>`;
      box.innerHTML = `<p title="${esc(F.info)}">${esc(F.info)}</p>
        ${ks.length ? `<p>Kind: <b>${esc(ks.join(", "))}</b>${merk.length || tk.length ? ` <button class="g" id="k-neu" title="Falsches Kind? Ein anderes Kürzel wählen">ändern</button>` : ""}</p>` : merk.length || tk.length ? `<p class="warn">Kind nicht erkannt. ${liste.length ? "Bitte das Kürzel wählen; der Helfer merkt es sich für dieses Kind." : "Die Kürzelliste ist im Helfer nicht geladen: Startseite einmal öffnen, dann dieses Fenster neu laden. Oder das Kürzel hier wählen."}</p>
          <p><label for="k">Kürzel: </label><select class="w" id="k"><option value="">Kürzel wählen …</option>${[...new Set([...merk.filter(x => x.status !== "erledigt").map(x => x.k), ...tk])].sort().map(k => `<option>${esc(k)}</option>`).join("")}</select></p>` : ""}
        ${hier.length ? `<p><b>Für ${esc(F.titel)} vorgemerkt</b></p>${hier.map(zeile).join("")}` : ks.length ? `<p>Für ${esc(F.titel)} ist bei diesem Kind nichts vorgemerkt. In der Live-Beobachtung „→ ILE“ antippen oder auf der Startseite „ILE+“ nutzen.</p>` : !merk.length && !tk.length ? `<p>Noch nichts vorgemerkt. In der Live-Beobachtung bei einem Eintrag „→ ILE“ antippen oder „ILE+“ nutzen; danach steht es hier.</p>` : ""}
        ${andere.length ? `<details${hier.length ? "" : " open"}><summary>Andere Vormerkungen dieses Kindes (${andere.length}) auch hier verwenden</summary>${andere.map(zeile).join("")}</details>` : ""}
        ${zweiteMassnahme()}
        ${p.length ? `<p><b>Das füllt der Helfer ein</b></p><dl>${p.map(x => `<dt>${esc(art === "t" && x.n === "beginn_am" ? "Einladung am" : FELDNAME[x.n] || x.n)}</dt><dd${x.warn ? ' class="warn"' : ""}>${x.anhaengen ? "<i>wird angehängt:</i> " : ""}${esc(x.zeige || x.neu)}</dd>`).join("")}</dl>
          ${mailEl() ? `<fieldset style="border:1px solid #e8b86a;border-radius:8px;margin:6px 0;padding:4px 8px"><legend class="warn" style="font-size:12.5px">„E-Mail versenden“ ist in LEB ${mailVorher() ? "angehakt" : "nicht angehakt"}. Was soll passieren?</legend>
            <label class="c"><input type="radio" name="sa-mail" value="aus"${mail === "aus" ? " checked" : ""}> Keine E-Mail senden (${mailVorher() ? "Haken abnehmen" : "Haken bleibt aus"})</label>
            <label class="c"><input type="radio" name="sa-mail" value="an"${mail === "an" ? " checked" : ""}> E-Mail senden (${mailVorher() ? "Haken lassen" : "Haken setzen"})</label></fieldset>` : ""}
          <button class="b" id="fuellen"${mailEl() && !mail ? " disabled title=\"Bitte erst wählen, ob LEB eine E-Mail senden soll\"" : ""}>Ins Formular füllen</button>` : ""}
        ${meldung ? `<p class="${artM || "ok"}" role="status">${esc(meldung)}</p>` : ""}
        ${gefuellt ? `<p>Wenn du gespeichert hast: <button class="g" id="erledigt">Aus der Merkliste nehmen</button></p>` : ""}
        <p>Der Helfer speichert nichts und klickt nicht auf „Speichern“.</p>
        ${art === "t" ? `<details${tk.length ? "" : ""}><summary>Zeile der KI einfügen (Kachel „Tutorengespräch für LEB-online“)</summary><p>Nur Kürzel:<br><code>I07 | Einladung: 01.12.2026 | Kontakt: persönlich | Anwesende: … | Themen: … | Ziele: … | Datum: 03.12.2026</code></p>
          <textarea id="text" spellcheck="false"></textarea><button class="b" id="ok">Übernehmen</button> ${tk.length ? `<button class="g" id="weg">Zeilen der KI löschen (${tk.length})</button>` : ""}</details>` : ""}`;
      const $ = s => box.querySelector(s);
      box.querySelectorAll("input[data-id]").forEach(c => c.addEventListener("change", () => { c.checked ? wahl.add(c.dataset.id) : wahl.delete(c.dataset.id); zeichnen(); }));
      box.querySelectorAll('input[name="sa-mail"]').forEach(r => r.addEventListener("change", () => { mail = r.value; zeichnen(); }));
      if ($("#k")) $("#k").addEventListener("change", e => { ks = e.target.value ? [e.target.value] : [];
        // Wahl für dieses Kind merken (nur Kürzel und LEB-Kennung, kein Name), damit es beim nächsten Formular erkannt wird
        const sid = Q.get("klassen_schueler_id") || Q.get("kurse_schueler_id");
        if (ks.length && sid) ileKennungMerken([[ks[0], { bereich: Q.get("bereich") || "klassen", klassen_id: Q.get("klassen_id") || "", kurse_id: Q.get("kurse_id") || "", schueler: sid }]]);
        vorwahl(); zeichnen(); });
      if ($("#k-neu")) $("#k-neu").addEventListener("click", () => { ks = []; wahl.clear(); zeichnen(); });
      if ($("#fuellen")) $("#fuellen").addEventListener("click", async () => {
        if (mailEl() && !mail) return;
        // erst die Felder, bei denen LEB selbst nachlädt, dann warten, dann Texte (sonst könnte das Nachladen Gefülltes überschreiben)
        const zuerst = p.filter(x => x.wechsel || x.radio), danach = p.filter(x => !x.wechsel && !x.radio);
        for (const x of zuerst) setzen(x);
        if (zuerst.some(x => x.wechsel)) { $("#fuellen").disabled = true; $("#fuellen").textContent = "Füllt … (LEB lädt Felder nach)"; await new Promise(r => setTimeout(r, 1200)); }
        for (const x of danach) setzen(x);
        const nGesetzt = p.filter(x => !x.hinweis).length;
        if (mailEl()) { mailEl().checked = mail === "an"; mailEl().style.outline = "2px solid #e8b86a"; }
        const ids = new Set(merk.filter(x => wahl.has(x.id)).map(x => x.id));
        try { const l = await ileMerk(); const fuellung = Date.now().toString(36), bd = feld("beginn_am") ? klein(feld("beginn_am").value) : "", ti = feld("titel") ? klein(feld("titel").value) : "", ende = feld("ende_am") ? klein(feld("ende_am").value) : "";
          l.forEach(x => { if (ids.has(x.id)) { x.status = "gefuellt"; x.gefuellt = Date.now(); x.fuellung = fuellung; x.lebArt = art; x.lebDatum = bd; if (ti) x.lebTitel = ti; if (ende) x.lebEnde = ende; } }); await ileMerkSetzen(l); merk = l; } catch (e) { /* Merkliste nur Komfort: Formular ist trotzdem gefüllt */ }
        gefuellt = ids.size > 0;
        zuklappen(`${nGesetzt} ${nGesetzt === 1 ? "Feld" : "Felder"} gefüllt, bitte prüfen und speichern`);
        zeichnen(`${nGesetzt} ${nGesetzt === 1 ? "Feld" : "Felder"} gefüllt (lila umrandet), noch nicht gespeichert. E-Mail: ${mailEl() ? (mail === "an" ? "wird gesendet" : "wird nicht gesendet") : "–"}. Bitte prüfen und unten selbst speichern.`, "ok");
      });
      if ($("#erledigt")) zweimal($("#erledigt"), async () => { const ids = new Set([...wahl]); try { const l = (await ileMerk()).map(x => ids.has(x.id) ? { ...x, status: "erledigt", erledigt: Date.now() } : x); await ileMerkSetzen(l); merk = l; wahl.clear(); gefuellt = false; zeichnen("Aus der Merkliste genommen.", "ok"); } catch (e) { zeichnen("Ging nicht. Bitte nochmal versuchen.", "err"); } }, "Gespeichert? Nochmal klicken");
      if ($("#ok")) $("#ok").addEventListener("click", async () => { const r = zeilenLesen($("#text").value); if (!Object.keys(r.aus).length) { zeichnen("Keine Zeile erkannt.", "warn"); return; }
        tutor = Object.assign({}, tutor, r.aus); try { await chrome.storage.local.set({ saLebTutor: { stand: Date.now(), eintraege: tutor } }); } catch (e) { zeichnen("Speichern im Browser ging nicht, die Zeile gilt nur bis zum Schließen.", "warn"); }
        if (!ks.length) ks = await kindErkennen(Object.keys(tutor)); zeichnen(Object.keys(r.aus).length + " übernommen.", "ok"); });
      if ($("#weg")) zweimal($("#weg"), async () => { tutor = {}; try { await chrome.storage.local.remove("saLebTutor"); } catch (e) {} zeichnen("Gelöscht.", "ok"); });
    }
    // Fördermaßnahme: nur die Einträge der häufigeren Basis vorwählen (Gleichstand: AV); die anderen bleiben offen für eine zweite Maßnahme
    const basisVon = x => x.kat === "AV" || x.kat === "SV" ? x.kat : "";
    function vorwahl() {
      let l = merk.filter(x => ks.includes(x.k) && x.form === art && x.status === "offen");
      if (art === "f") { const nAV = l.filter(x => basisVon(x) === "AV").length, nSV = l.filter(x => basisVon(x) === "SV").length;
        if (nAV && nSV) { const b = nAV >= nSV ? "AV" : "SV"; l = l.filter(x => !basisVon(x) || basisVon(x) === b); } }
      wahl = new Set(l.map(x => x.id)); }
    function zweiteMassnahme() {
      if (art !== "f") return "";
      const offen = merk.filter(x => ks.includes(x.k) && x.form === "f" && x.status === "offen" && !wahl.has(x.id) && basisVon(x));
      const gew = merk.filter(x => wahl.has(x.id) && basisVon(x)).map(basisVon);
      const rest = offen.filter(x => !gew.includes(basisVon(x)));
      if (!rest.length || !gew.length) return "";
      const b = basisVon(rest[0]) === "AV" ? "Arbeitsverhalten" : "Sozialverhalten";
      return `<p class="warn">${rest.length} ${rest.length === 1 ? "Eintrag" : "Einträge"} zu ${b} ${rest.length === 1 ? "ist" : "sind"} nicht angehakt: Eine Fördermaßnahme hat nur eine Förderbasis. Nach dem Speichern eine zweite Fördermaßnahme anlegen, dort ${rest.length === 1 ? "ist er" : "sind sie"} vorgewählt.</p>`;
    }
    (async () => {
      await listeLaden(); merk = await ileMerk();
      try { const v = await chrome.storage.local.get("saLebTutor"); tutor = art === "t" ? ((v.saLebTutor && v.saLebTutor.eintraege) || {}) : {}; } catch (e) {}
      ks = await kindErkennen([...new Set([...merk.filter(x => x.status !== "erledigt").map(x => x.k), ...Object.keys(tutor)])]);
      vorwahl(); zeichnen();
    })();
  }

  /* ======================================================================
     6 Noteneinteilung aus dem Notenschlüssel
     ====================================================================== */
  function schluesselSeite() {
    const form = [...document.forms].find(f => f.querySelector('[name^="prozent["]')); if (!form) return;
    const { el: box } = kasten("Schulassistenz: Notenschlüssel", "#e8b86a");
    const VORLAGEN = { nawi: { t: "NaWi-Fachkonferenz (89/76/63/50/25)", w: [89, 76, 63, 50, 25, 0] }, linear: { t: "Gleichmäßig (87,5/75/62,5/50/25)", w: [87.5, 75, 62.5, 50, 25, 0] } };
    let werte = VORLAGEN.nawi.w.slice();
    function zeichnen(meldung, art) {
      box.innerHTML = `<p>Prozent ab denen die Note gilt. Die Punkte rechnet LEB-online selbst aus.</p>
        <p><select class="w" id="v"><option value="">Vorlage …</option>${Object.entries(VORLAGEN).map(([k, v]) => `<option value="${k}">${esc(v.t)}</option>`).join("")}</select></p>
        <p>${werte.map((w, i) => `Note ${i + 1} ab <input class="n" data-i="${i}" value="${esc(String(w).replace(".", ","))}"> %`).join("<br>")}</p>
        <button class="b" id="ein">In die Noteneinteilung eintragen</button> ${meldung ? `<span class="${art || "ok"}">${esc(meldung)}</span>` : ""}
        <p>Der Helfer speichert nichts. Bitte die Punkte prüfen und selbst speichern.</p>`;
      const $ = s => box.querySelector(s);
      $("#v").addEventListener("change", e => { if (VORLAGEN[e.target.value]) { werte = VORLAGEN[e.target.value].w.slice(); zeichnen(); } });
      box.querySelectorAll("input.n").forEach(i => i.addEventListener("change", () => { werte[+i.dataset.i] = zahl(i.value) ?? 0; }));
      $("#ein").addEventListener("click", async () => {
        const fallend = werte.every((w, i) => i === 0 || w <= werte[i - 1]); if (!fallend) { zeichnen("Die Grenzen müssen von Note 1 bis 6 fallen.", "warn"); return; }
        let n = 0;
        werte.forEach((w, i) => { const el = form.elements[`prozent[${i + 1}]`]; if (!el) return;
          el.value = String(w).replace(".", ","); el.style.outline = "2px solid #e8b86a"; n++;
          el.dispatchEvent(new Event("change", { bubbles: true }));   // punkte_berechnen() der Seite: rechnet nur im Browser
        });
        try { await chrome.storage.local.set({ saLebSchluessel: werte }); } catch (e) {}
        zeichnen(n + " Grenzen eingetragen, noch nicht gespeichert.", "ok");
      });
    }
    (async () => { try { const v = (await chrome.storage.local.get("saLebSchluessel")).saLebSchluessel; if (Array.isArray(v) && v.length === 6) werte = v; } catch (e) {} zeichnen(); })();
  }

  /* ======================================================================
     7 Kompetenzraster als Excel speichern
     ====================================================================== */
  function kompetenzSeite() {
    const fach = document.querySelector('select[name="faecher_id"]'), jg = document.querySelector('select[name="jahrgaenge_id"]'); if (!fach || !jg) return;
    const { el: box } = kasten("Schulassistenz: Kompetenzraster", "#8fcf9f");
    box.innerHTML = `<p>Speichert das Kompetenzraster des gewählten Fachs und Jahrgangs als Excel-Datei (enthält keine Schülerdaten). Gib die Datei danach der KI mit der Kachel „Kompetenzraster ins Materiallager“.</p><button class="b" id="dl">Als Excel speichern</button> <span id="st"></span>`;
    box.querySelector("#dl").addEventListener("click", async () => {
      const st = box.querySelector("#st"); st.className = "ok";
      const fv = fach.value, jv = jg.value; if (!fv || fv === "0" || !jv || jv === "0") { st.className = "warn"; st.textContent = "Bitte zuerst Fach und Jahrgang wählen."; return; }
      st.textContent = "Lade …";
      try {
        const buf = await holen(adresse(P.replace(/[^/]*$/, "print_excel.php"), { faecher_id: fv, jahrgaenge_id: jv }), true); const u = new Uint8Array(buf);
        const endung = u[0] === 0x50 && u[1] === 0x4B ? "xlsx" : u[0] === 0xD0 && u[1] === 0xCF ? "xls" : "";
        if (!endung) { st.className = "warn"; st.textContent = "LEB hat keine Excel-Datei geliefert (evtl. kein Raster für diese Auswahl)."; return; }
        const name = s => klein(s).replace(/[^\p{L}\d]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40);
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf])); a.download = `kompetenzraster-${name(fach.options[fach.selectedIndex].textContent)}-jg${name(jg.options[jg.selectedIndex].textContent)}.${endung}`;
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        st.textContent = "Gespeichert: " + a.download;
      } catch (e) { st.className = "err"; st.textContent = e.message; }
    });
  }

  /* ======================================================================
     Berichtswesen › Kursliste: alle Kurse eines Jahrgangs nacheinander als PDF holen (LEB druckt nur einen Kurs je Auftrag).
     Liest nur Berichte; die PDFs (mit Namen) liegen nur in diesem Browser (local saLebKursliste) für die Konferenz-Mappe.
     ====================================================================== */
  const KURS_FAECHER = /deutsch|mathe|englisch|natur|nawi|\b(de|ma|en|nw)\b/i;
  async function formPdf(form, setzen) {
    const fd = new URLSearchParams();
    for (const el of form.elements) { if (!el.name || el.disabled) continue;
      if (el.name in setzen) continue;
      if (el.type === "submit" || el.type === "button" || el.type === "image" || el.type === "file") continue;
      if ((el.type === "checkbox" || el.type === "radio") && !el.checked) continue;
      if (el.tagName === "SELECT") { for (const o of el.selectedOptions) fd.append(el.name, o.value); continue; }
      fd.append(el.name, el.value); }
    for (const [k, v] of Object.entries(setzen)) fd.append(k, v);
    const versuche = [];
    const ziel = new URL(form.getAttribute("action") || location.href, location.href); const sid = Q.get("sid"); if (sid && !ziel.searchParams.has("sid")) ziel.searchParams.set("sid", sid);
    versuche.push({ url: ziel, post: (form.getAttribute("method") || "get").toLowerCase() === "post" });
    const druck = new URL("print_pdf.php", location.href); if (sid) druck.searchParams.set("sid", sid); versuche.push({ url: druck, post: false });
    let abgemeldet = false;
    for (const v of versuche) {
      if (VERBOTEN.test(v.url.pathname + v.url.search) || /speicher|save/i.test(v.url.pathname) || v.url.origin !== location.origin) continue;
      let r;
      try { if (v.post) r = await fetch(v.url.href, { method: "POST", credentials: "include", cache: "no-store", body: fd });
        else { const u = new URL(v.url.href); for (const [k, x] of fd) u.searchParams.append(k, x); r = await fetch(u.href, { credentials: "include", cache: "no-store" }); } } catch (e) { continue; }
      if (!r.ok) continue; const b = await r.arrayBuffer(); if (istPdf(b)) return b;
      const t = new TextDecoder("windows-1252").decode(b);
      if (/type=["']password/i.test(t)) { abgemeldet = true; continue; }
      const druck = druckAdresse(t);
      if (druck) { let u3; try { u3 = adresse(new URL(druck, v.url.href).href); } catch (e) { continue; } const b3 = await holen(u3, true); if (istPdf(b3)) return b3; }
    }
    if (abgemeldet) throw new Error("LEB-online hat abgemeldet. Bitte neu anmelden.");
    return null;
  }
  function kurslisteSeite() {
    const form = [...document.forms].find(f => [...f.querySelectorAll("select")].some(s => /kurs/i.test(s.name || s.id))); if (!form) return;
    const sel = [...form.querySelectorAll("select")].find(s => /kurs/i.test(s.name || s.id));
    const { el: box } = kasten("Schulassistenz: Kurslisten holen", "#8fcf9f");
    let laeuft = false;
    function zeichnen(meldung, art) {
      const opts = [...sel.options].filter(o => o.value && o.value !== "0" && o.textContent.trim());
      box.innerHTML = !opts.length ? `<p>Wähle oben zuerst <b>Jahrgang</b> (z. B. 10). Dann holt der Helfer die Kurslisten aller Kurse nacheinander für die Konferenz-Mappe. Er liest nur, nichts wird geändert.</p>`
        : `<p>${opts.length} Kurse im Jahrgang. Angehakt sind die Kurse in Deutsch, Mathematik, Englisch und Naturwissenschaften (nur diese haben E/G). Der Helfer holt die Kurslisten nacheinander, sie bleiben nur in diesem Browser. Danach die Konferenz-Mappe auf der Startseite öffnen.</p>
          <div style="max-height:220px;overflow:auto;margin:6px 0">${opts.map(o => `<label class="c"><input type="checkbox" data-v="${esc(o.value)}"${KURS_FAECHER.test(o.textContent) && !/wpk|wahlpflicht/i.test(o.textContent) ? " checked" : ""}> ${esc(o.textContent.trim())}</label>`).join("")}</div>
          <button class="b" id="los"${laeuft ? " disabled" : ""}>Angehakte Kurslisten holen</button> <button class="g" id="aufbau">Aufbau für die KI kopieren</button> <span id="st" class="${art || "ok"}">${esc(meldung || "")}</span>`;
      const los = box.querySelector("#los"); if (los) los.addEventListener("click", holenAlle);
      const au = box.querySelector("#aufbau"); if (au) au.addEventListener("click", async () => { const ok = await kopieren(aufbau()); const x = box.querySelector("#st"); if (x) { x.className = "ok"; x.textContent = ok ? "Aufbau kopiert (ohne Namen, ohne Sitzungsschlüssel)." : "Kopieren ging nicht."; } });
    }
    // Aufbau des Druckformulars ohne Namen: Felder, Wertebeispiele, Skripte rund ums Drucken; sid entfernt
    function aufbau() {
      const ohneSid = t => String(t).replace(/sid=[0-9a-f-]+/gi, "sid=…");
      const z = [`Seite: ${location.pathname}`, `Formular: method=${form.getAttribute("method") || ""} action=${ohneSid(form.getAttribute("action") || "")} name=${form.getAttribute("name") || ""} target=${form.getAttribute("target") || ""} onsubmit=${ohneSid(form.getAttribute("onsubmit") || "")}`];
      for (const el of form.elements) z.push(`- ${el.tagName.toLowerCase()} type=${el.type || ""} name=${el.name || ""} id=${el.id || ""}${el.tagName === "SELECT" ? ` optionen=${el.options.length} werte=${[...el.options].slice(0, 4).map(o => o.value).join(",")}` : ` value=${el.type === "hidden" ? ohneSid(el.value).slice(0, 40) : (el.type === "button" || el.type === "submit" ? el.value : "")}`}${el.getAttribute("onclick") ? " onclick=" + ohneSid(el.getAttribute("onclick")) : ""}${el.getAttribute("onchange") ? " onchange=" + ohneSid(el.getAttribute("onchange")) : ""}`);
      for (const sc of document.scripts) { const t = sc.textContent || ""; if (/print|drucken|submit|kurs/i.test(t)) z.push("--- Skript ---\n" + ohneSid(t.replace(/\((?:[^()]{0,3})?[A-ZÄÖÜ][a-zäöüß]+ [A-ZÄÖÜ][a-zäöüß-]+\)/g, "(Name)")).slice(0, 4000)); }
      return z.join("\n");
    }
    async function holenAlle() {
      const werte = [...box.querySelectorAll("input[data-v]:checked")].map(i => i.dataset.v); if (!werte.length) return;
      laeuft = true; const dateien = []; let fehler = 0; const st = () => box.querySelector("#st");
      for (const [i, v] of werte.entries()) {
        if (st()) st().textContent = `Kurs ${i + 1} von ${werte.length} …`;
        try { const b = await formPdf(form, { [sel.name]: v }); if (b) dateien.push({ art: "kursliste", name: `Kursliste-${i + 1}.pdf`, b64: zuB64(b) }); else fehler++; }
        catch (e) { if (/abgemeldet/.test(e.message)) { laeuft = false; zeichnen(e.message, "err"); return; } fehler++; }
        await pause(400);
      }
      if (dateien.length) await chrome.storage.local.set({ saLebKursliste: { zeit: Date.now(), dateien } });
      laeuft = false;
      zeichnen(dateien.length ? `Fertig: ${dateien.length} Kurslisten liegen für die Konferenz-Mappe bereit${fehler ? `, ${fehler} ließen sich nicht holen` : ""}. Öffne jetzt die Konferenz-Mappe auf der Startseite.` : "Es ließ sich keine Kursliste holen. Bitte einen Kurs von Hand drucken und die PDF in die Mappe ziehen.", dateien.length ? (fehler ? "warn" : "ok") : "err");
    }
    new MutationObserver(() => { if (!laeuft) zeichnen(); }).observe(sel, { childList: true });
    zeichnen();
  }

  async function ileStart() {
    let an = false; try { an = !!(await chrome.storage.local.get("saIleAn")).saIleAn; } catch (e) { /* ohne Speicher: aus */ }
    if (!an) return;
    if (/\/ile\/details\/form\.php$/.test(P) && ILE_FORMEN[Q.get("art")]) ileSeite(Q.get("art"));
    else if (/\/ile\/details\/(index\.php)?$/.test(P)) ileKindSeite();
    else if (/\/ile\/(index\.php)?$/.test(P)) ileListeSeite();
  }
  /* ---------- Verteiler ---------- */
  istLeb().then(ja => {
    if (!ja) return;
    // Hauptfenster meldet seine Sitzung (wie leb.js), damit die Startseite genau diesen Tab weiterschalten kann (nie mit gespeicherter Nummer)
    const istHaupt = window.top === window && !window.opener, sidJetzt = Q.get("sid");
    if (istHaupt) { try { if (sidJetzt) chrome.runtime.sendMessage({ cmd: "leb-sitzung", origin: location.origin, sid: sidJetzt }).catch(() => {}); } catch (e) { /* Erweiterung neu geladen */ }
      try { chrome.runtime.onMessage.addListener((m, _s, antwort) => { if (m && m.cmd === "leb-sid-jetzt") antwort({ origin: location.origin, sid: new URL(location.href).searchParams.get("sid") || null }); }); } catch (e) { /* ohne Nachrichtenweg */ } }
    try {
      if (/\/zeugnisse\/(kurse|klassen)\/bewerten\/bewertungsform\.php$/.test(P)) zeugnisSeite();
      else if (/\/zeugnisse\//.test(P)) zeugnisListeSeite();
      else if (/\/klassenbewertungen\/schueler\/(index\.php)?$/.test(P)) sammlerSeite();
      else if (/\/ile\//.test(P)) ileStart();   // ILE PLUS nur mit Schalter (Startseite › Einstellungen, Testphase)
      else if (/\/noteneinteilung\.php$/.test(P)) schluesselSeite();
      else if (/\/berichtswesen\/kompetenzen\//.test(P)) kompetenzSeite();
      else if (/\/berichtswesen\/kursliste\/(index\.php)?$/.test(P)) kurslisteSeite();
    } catch (e) { console.warn("Schulassistenz LEB:", e); }
  });
  window.__saLebZusatzTest = { xlsLesen, leistungsuebersicht, noteneingabeLesen, bewertungsformLesen, statusVon, zeilenLesen, eintragZaehlen, asvZaehlen, abschlussrechnerLesen, fachGleich };
})();