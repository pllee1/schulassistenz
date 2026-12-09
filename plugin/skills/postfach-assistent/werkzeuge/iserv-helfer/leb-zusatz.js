/* Schulassistenz-Helfer – LEB-online: Zusatzfunktionen (ab 0.46)
   1 Zeugnisse › Noteneingabe: Note, AV, SV, Kurserwartung und Begründung (Notensprung) aus Claudes Liste vorausfüllen;
     fehlende Noten auf Wunsch aus dem LEB-Ergebnis vorschlagen (x,5 zugunsten des Kindes).
   2 Klassenbewertungen › Schüler: Sammler für die Konferenz-Mappe. Liest im Hintergrund (nur lesend) die Bewertungsformulare
     aller Kinder (Fehltage, AV/SV der Fachlehrkräfte, Abschluss), die Zeugnis-Noteneingabe der Klassenfächer (Zeugnisnote
     bzw. LEB-Ergebnis) und die Excel-Leistungsübersicht (Kurse, Zeugnisnoten aller Fächer, sobald eingetragen).
   3 Bearbeitungsstand (offene Fächer und Kinder) für die Karte „Als Nächstes“ auf der Startseite (ohne Namen).
   4 Übersicht AV/SV der Fachlehrkräfte für alle Kinder auf einmal (im Sammler).
   5 ILE › Tutorengespräch: Felder aus Claudes Zeile vorausfüllen.
   6 Noten PLUS › Noteneinteilung: Prozentgrenzen aus dem Notenschlüssel eintragen.
   7 Berichtswesen › Kompetenzen: Kompetenzraster als Excel speichern (fürs Materiallager, ohne Schülerdaten).

   Grundsätze: Der Helfer klickt nie auf Speichern, schickt kein Formular ab, ruft nie Löschen/Abmelden/holedaten.php auf.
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
  const istLeb = async () => { if (/leb/i.test(location.hostname)) return true; try { const { saLebOrigin } = await chrome.storage.local.get("saLebOrigin"); return saLebOrigin === location.origin; } catch (e) { return false; } };

  /* ---------- Kürzelliste ---------- */
  let liste = [];
  async function listeLaden() { try { liste = (await chrome.storage.local.get({ liste: [] })).liste || []; } catch (e) { liste = []; } }
  // Alle Kürzel, die zu einem Namen „Nachname, Vorname(n)“ passen (ein Kind kann in mehreren Kürzellisten stehen, z. B. I07 und M13).
  // Vergleich über Nachname + ersten Vornamen, zusätzliche Vornamen auf der Seite oder in der Liste stören nicht.
  const nrm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").toLowerCase().replace(/[^a-z, -]/g, "").replace(/\s+/g, " ").trim();
  function kandidaten(name) {
    const n = nrm(name); let nach = "", vor = "";
    if (n.includes(",")) { [nach, vor] = n.split(/\s*,\s*/); } else { const w = n.split(" "); vor = w[0]; nach = w.slice(1).join(" "); }
    const v1 = (vor || "").split(/[ -]/)[0]; if (!nach || !v1) return [];
    const aus = new Set();
    for (const r of liste) {
      const o = nrm(r.orig); let rn = "", rv = "";
      if (o.includes(",")) [rn, rv] = o.split(/\s*,\s*/); else continue;
      if (rn === nach && (rv || "").split(/[ -]/)[0] === v1) aus.add(r.kurz);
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
  // Welches Kind zeigt die Seite? Sichtbaren Text ohne Eingabefelder durch die Kürzelliste schicken.
  function kindDerSeite(keys) {
    if (!keys.length || !window.SAPseudo || !liste.length) return "";
    const kopie = document.body.cloneNode(true); kopie.querySelectorAll("select,textarea,script,style,input").forEach(x => x.remove());
    const st = [], w = document.createTreeWalker(kopie, NodeFilter.SHOW_TEXT); while (w.nextNode()) st.push(w.currentNode.nodeValue);
    let t = ""; try { t = window.SAPseudo.pseudonymisieren(st.join(" ").replace(/\s+/g, " ").slice(0, 20000), liste.slice()).text; } catch (e) { return ""; }
    const da = keys.filter(k => new RegExp("(^|[^A-Za-z0-9])" + k + "(?![A-Za-z0-9])").test(t));
    return da.length === 1 ? da[0] : "";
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
    .bar{color-scheme:dark;position:fixed;bottom:10px;right:10px;z-index:2147483647;width:min(560px,calc(100vw - 20px));max-height:calc(100vh - 20px);overflow:auto;background:#191816;color:#efe8da;border:1px solid #38342f;border-top:4px solid #8fb3e8;border-radius:10px;box-shadow:0 18px 50px rgba(0,0,0,.5);padding:10px 12px;font:13.5px/1.45 system-ui,"Segoe UI",sans-serif}
    .bar.zu .inhalt{display:none}.bar.zu{width:auto}
    h2{font:700 14.5px Georgia,serif;margin:0 0 6px;display:flex;gap:6px;align-items:center}h2 span{flex:1}
    .x{background:none;border:0;color:#aaa196;font-size:18px;cursor:pointer;padding:0 4px}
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
    label.c{display:flex;gap:6px;align-items:center;font-size:12.5px;margin:5px 0}label.c.warn{color:#e8b86a}
    dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 10px;margin:8px 0}dt{color:#aaa196}dd{margin:0;white-space:pre-wrap}
    code{font:12px Consolas,monospace;color:#cfc6b6}`;
  function kasten(titel, farbe) {
    const host = document.createElement("div"); const root = host.attachShadow({ mode: "closed" });
    root.innerHTML = `<style>${CSS}</style><div class="bar"${farbe ? ` style="border-top-color:${farbe}"` : ""}><h2><span>${esc(titel)}</span><button class="x m" title="Ein-/Ausklappen">–</button><button class="x z" title="Schließen">×</button></h2><div class="inhalt"></div></div>`;
    root.querySelector(".z").addEventListener("click", () => host.remove());
    root.querySelector(".m").addEventListener("click", () => root.querySelector(".bar").classList.toggle("zu"));
    (document.body || document.documentElement).appendChild(host);
    return { root, el: root.querySelector(".inhalt") };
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
    let daten = {}, asvListe = {}, ausErgebnis = false, meldung = "", art = "ok";
    const { root, el: box } = kasten("Schulassistenz: Zeugnisnoten vorausfüllen");

    const noteOpt = (sel, d) => [...sel.options].find(o => o.id === String(d)) || [...sel.options].find(o => new RegExp("^\\s*" + d + "\\s*[-–]").test(o.textContent));
    const sonderOpt = (sel, t) => [...sel.options].find(o => klein(o.textContent).toLowerCase().replace(/\s/g, "") === t);
    const stufeOpt = (sel, b) => sel && b ? [...sel.options].find(o => new RegExp("^\\s*" + b + "\\s*([-–:]|$)", "i").test(o.textContent)) : null;
    const kursOpt = (sel, a) => sel && a ? ([...sel.options].find(o => new RegExp("^\\s*" + a + "(\\b|-)", "i").test(klein(o.textContent))) || [...sel.options].find(o => o.value === (a === "E" ? "2" : a === "G" ? "1" : "x"))) : null;
    const aktNote = sel => { const o = sel.options[sel.selectedIndex]; if (!o) return ""; const d = (klein(o.textContent).match(/^([1-6])\b/) || [])[1]; return d || (/^-+/.test(klein(o.textContent).replace(/\s/g, "")) ? "" : klein(o.textContent)); };

    function plan(z) {
      const e = z.k ? daten[z.k] : null, p = { felder: [], hinweise: [] };
      let note = e ? wert(e, "note", "zeugnisnote") : "";
      let vonErgebnis = false;
      if (!note && ausErgebnis && z.ergebnis != null) {
        const f = z.ergebnis - Math.floor(z.ergebnis);
        // x,5 zugunsten des Kindes (2,5 → 2), darüber aufrunden
        note = String(Math.min(6, Math.max(1, Math.ceil(z.ergebnis - 0.5 - 1e-9)))); vonErgebnis = true;
        if (Math.abs(f - 0.5) < 0.001) p.hinweise.push({ t: "x,5: zugunsten des Kindes gerundet", a: "warn" });
      }
      if (e && e.hinweis) p.hinweise.push({ t: String(e.hinweis), a: "warn" });
      // Plausibilität
      if (z.anzahl === 0) p.hinweise.push({ t: "keine Noten in Noten PLUS", a: "warn" }); else if (z.anzahl === 1) p.hinweise.push({ t: "nur eine Note", a: "warn" });
      if (note && z.ergebnis == null && z.anzahl !== 0) p.hinweise.push({ t: "kein LEB-Ergebnis zum Vergleich", a: "warn" });
      // Grenzfall: LEB-Ergebnis nahe einer Notengrenze (x,35 bis x,65) → zum Nachsehen markieren
      if (z.ergebnis != null) { const f = z.ergebnis - Math.floor(z.ergebnis); if (Math.abs(f - 0.5) <= 0.15 && Math.abs(f - 0.5) >= 0.001) p.hinweise.push({ t: "Grenzfall " + fmt(z.ergebnis) + ": bitte ansehen", a: "warn" }); p.grenz = Math.abs(f - 0.5) <= 0.15; }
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
      for (const [key, selEl, titel] of [["av", z.av, "AV"], ["sv", z.sv, "SV"]]) {
        let b = e ? (String(wert(e, key)).match(/^[a-eA-E]\b/) || [""])[0].toLowerCase() : "", aus = "";
        if (!b && kb && kb[key]) { b = String(kb[key]).toLowerCase(); aus = " (AV/SV-Liste)"; }
        if (!b) continue;
        const o = stufeOpt(selEl, b); if (o) p.felder.push({ el: selEl, neu: o.value, zeigt: titel + " " + b + aus }); else if (selEl) p.hinweise.push({ t: titel + " „" + b + "“ nicht in der Liste", a: "err" });
      }
      if (e) {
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
      const ohneAsv = !zeilen.some(z => z.k && ((daten[z.k] && (wert(daten[z.k], "av") || wert(daten[z.k], "sv"))) || (asvListe[z.k] && (asvListe[z.k].av || asvListe[z.k].sv))));
      box.innerHTML = `${ohneAsv && (z0 => z0.av || z0.sv)(zeilen[0]) ? `<p class="warn">Für AV/SV gibt es noch keine Vorschläge. Hol dir die Liste über die Kachel „Zeugnisnoten für LEB-online“ (AV/SV je Fach) und füge sie unten ein. Ersatzweise nimmt der Helfer die Stufen aus der AV/SV-Liste der Klassenbewertung, wenn du die dort schon eingefügt hast.</p>` : ""}<p>${esc(fachTitel)} · ${zeilen.length} Kinder${grenzN ? ` · <span class="warn">${grenzN} Grenzfälle ◐</span>` : ""} · ${keys.length ? keys.length + " Vorschläge im Helfer" : "noch keine Vorschläge (Startseite › Notenübersicht › „Zeugnis nach LEB“ oder Liste von Claude)"}</p>
        <table><tr><th>Kind</th><th>Ergebnis</th><th>letzte</th><th>jetzt</th><th>Vorschlag</th><th>Hinweis</th></tr>${plaene.map(({ z, p }) => `<tr>
          <td>${z.k ? `<b>${esc(z.k)}</b>` : `<span class="warn" title="nicht in der Kürzelliste">?</span>`}</td><td class="z${p.grenz ? " warn" : ""}">${fmt(z.ergebnis)}${p.grenz ? " ◐" : ""}</td><td class="z">${z.letzte || "–"}</td><td class="z">${esc(aktNote(z.sel)) || "–"}</td>
          <td>${p.felder.map(f => esc(f.zeigt) + (f.vonErgebnis ? " <span class='warn'>(aus Ergebnis)</span>" : "")).join(", ") || "–"}</td>
          <td>${p.hinweise.map(h => `<span class="${h.a}">${esc(h.t)}</span>`).join("<br>")}${p.felder.some(f => f.belegt) ? `<span class="warn">ersetzt Eingetragenes</span>` : ""}</td></tr>`).join("")}</table>
        <label class="c"><input type="checkbox" id="erg"${ausErgebnis ? " checked" : ""}> Fehlende Noten aus dem LEB-Ergebnis vorschlagen (x,5 zugunsten des Kindes)</label>
        ${belegt ? `<label class="c warn"><input type="checkbox" id="ers"> Bei ${belegt} ${belegt === 1 ? "Kind" : "Kindern"} steht schon etwas anderes. Ersetzen.</label>` : ""}
        <button class="b" id="fuellen"${mitFeld.length ? "" : " disabled"}>Ins Formular füllen (${mitFeld.length})</button> <button class="g" id="fuer-claude">Ergebnisse für Claude kopieren</button>
        ${meldung ? `<p class="${art}">${esc(meldung)}</p>` : ""}
        <p>Der Helfer speichert nichts. Bitte prüfen und selbst auf „Speichern“ klicken.</p>
        <details${keys.length ? "" : " open"}><summary>Liste von Claude einfügen oder ersetzen</summary>
          <p>Aus der Kachel „Zeugnisnoten für LEB-online“. Eine Zeile je Kind, nur Kürzel:<br><code>I07 | Note: 3 | AV: b | SV: c | Kurs nä. Hj: E | Begründung: …</code></p>
          <textarea id="text" spellcheck="false"></textarea><button class="b" id="ok">Übernehmen</button> <button class="g" id="weg">Alle löschen</button> <span id="info"></span></details>`;
      const $ = s => box.querySelector(s);
      $("#erg").addEventListener("change", e => { ausErgebnis = e.target.checked; meldung = ""; zeichnen(); });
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
        meldung = n + " Felder bei " + kinder + " Kindern gefüllt (blau umrandet), noch nicht gespeichert."; art = "ok"; zeichnen();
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
    (async () => {
      await listeLaden();
      try { const v = await chrome.storage.local.get(["saLebZeugnis", "saLebKb"]); daten = (v.saLebZeugnis && v.saLebZeugnis.eintraege) || {}; asvListe = (v.saLebKb && v.saLebKb.eintraege) || {}; } catch (e) {}
      // Steht ein Kind in mehreren Kürzellisten, gilt zuerst das Kürzel mit Vorschlag, sonst der Buchstabe, der auf dieser Seite am häufigsten eindeutig ist
      zeilen.forEach(z => z.k = kuerzelVon(z.name, x => !!daten[x]));
      const pre = {}; zeilen.forEach(z => { if (z.k) { const b = z.k.replace(/\d+$/, ""); pre[b] = (pre[b] || 0) + 1; } });
      const haupt = Object.keys(pre).sort((a, b) => pre[b] - pre[a])[0] || "";
      zeilen.forEach(z => { const k = kandidaten(z.name); if (k.length > 1) { const d = k.filter(x => daten[x]); z.k = d.length === 1 ? d[0] : (k.filter(x => x.replace(/\d+$/, "") === haupt)[0] || z.k); } });
      zeichnen();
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
    const auswahl = n => { const s = q(n); if (!s || s.tagName !== "SELECT") return ""; const o = s.querySelector("option[selected]"); return o && o.value !== "0" ? klein(o.textContent) : ""; };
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
      const o = sel.querySelector("option[selected]"); const d = o ? (o.id && /^[1-6]$/.test(o.id) ? o.id : (klein(o.textContent).match(/^([1-6])\b/) || [])[1]) : "";
      const sonder = o && !d && !/^-+$/.test(klein(o.textContent).replace(/\s/g, "")) ? klein(o.textContent) : "";
      const lt = doc.getElementById(`lks_tr[${n}]`);
      let schnitt = durchschnittVon(lt); if (schnitt == null && g("lsk_hidden")) schnitt = zahl(g("lsk_hidden").value);
      // Leistungsüberprüfungen des Kindes: Zahl mit Note und jüngstes Datum (zum Abgleich mit dem PDF: welche Quelle ist aktueller/vollständiger?)
      let anzahl = null, letztes = "";
      if (lt) { anzahl = lksZahl(lt); for (const tr of lt.querySelectorAll("tr")) { const c = [...tr.cells].map(x => klein(x.textContent)); if (!c.length || /durchschnitt/i.test(c.join(" "))) continue;
        for (const m of c.join(" ").matchAll(/(\d{2})\.(\d{2})\.(\d{4})/g)) { const iso = `${m[3]}-${m[2]}-${m[1]}`; if (iso > letztes) letztes = iso; } } }
      const st = x => { const s = g(x); const oo = s && s.querySelector("option[selected]"); return oo ? ((klein(oo.textContent).match(/^([a-e])\b/i) || [])[1] || "").toLowerCase() : ""; };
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
    const kopfI = rows.findIndex(r => r && /^klasse/i.test(r[0] || "")); if (kopfI < 0) return { kinder: {}, klasse: "" };
    const kopf = rows[kopfI].map(x => klein(x)); const klasse = klein((kopf[0] || "").replace(/^klasse:?/i, ""));
    const sp = n => kopf.findIndex(x => x.toUpperCase() === n);
    const kinder = {};
    for (const r of rows.slice(kopfI + 1)) {
      if (!r || !/^\d+\.?$/.test(klein(r[0])) || !/,/.test(r[1] || "")) continue;
      const k = { fehltage: klein(r[sp("F")] || ""), unent: klein(r[sp("F (UE)")] || ""), av: ((r[sp("AV")] || "").match(/^[a-e]/i) || [""])[0].toLowerCase(), sv: ((r[sp("SV")] || "").match(/^[a-e]/i) || [""])[0].toLowerCase(), kurse: {}, zeugnis: [] };
      kopf.forEach((h, i) => {
        const H = h.toUpperCase(), v = klein(r[i] || "");
        if (/^WPK\s*\d/.test(H)) { const note = zahl(r[i + 1]); if (v && note) k.zeugnis.push({ fach: /^wpk/i.test(v) ? v : "WPK " + v, note }); return; }
        if (!XLS_FACH[H] || !v) return;
        const m = v.match(/^([EG])?\s*([1-6])?/i) || [];
        if (KURS_SP[H] && m[1]) k.kurse[KURS_SP[H]] = { a: m[1].toUpperCase() };
        if (m[2]) k.zeugnis.push({ fach: XLS_FACH[H], note: +m[2] });
      });
      kinder[klein(r[1])] = k;
    }
    return { kinder, klasse };
  }

  const istPdf = b => { const u = new Uint8Array(b, 0, Math.min(5, b.byteLength)); return String.fromCharCode(...u) === "%PDF-"; };
  function zuB64(b) { const u = new Uint8Array(b); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  /* Bericht „Lernstandskontrolle“ für alle Kinder, beide Leistungsarten. Das Druckformular wird nur zum Drucken
     abgeschickt (liest, ändert nichts); Ziel muss ein Bericht sein, nie speichern/löschen. */
  async function lernstandPdf(basis, hj, klassenId) {
    const kandidaten = [...document.querySelectorAll("a[href]")].map(a => a.getAttribute("href")).filter(h => /berichte\/[^"']*lernstand/i.test(h));
    const seiten = [...new Set(kandidaten.map(h => new URL(h, location.href).pathname)), basis + "berichte/lernstandskontrolle/index.php", basis + "berichte/lernstandskontrolle/print_pdf.php"];
    for (const pfad of seiten) {
      let url; try { url = adresse(pfad, { halbjahr: hj, klassen_id: klassenId }); } catch (e) { continue; }
      let r; try { r = await fetch(url, { credentials: "include", cache: "no-store" }); } catch (e) { continue; }
      if (!r.ok) continue; const buf = await r.arrayBuffer(); if (istPdf(buf)) return buf;
      const doc = new DOMParser().parseFromString(new TextDecoder("windows-1252").decode(buf), "text/html");
      if (doc.querySelector('input[type="password"]')) throw new Error("LEB-online hat abgemeldet. Bitte neu anmelden.");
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
      const t2 = new TextDecoder("windows-1252").decode(b2); const m = t2.match(/["']([^"']*print_pdf\.php[^"']*)["']/i);
      if (m) { let u3; try { u3 = adresse(new URL(m[1].replace(/&amp;/g, "&"), ziel.href).href); } catch (e) { continue; } const b3 = await holen(u3, true); if (istPdf(b3)) return b3; }
    }
    return null;
  }

  function sammlerSeite() {
    const kinder = listeLesen(document, true).filter(x => /,/.test(x.text));
    if (!kinder.length) return;
    const klassenId = Q.get("klassen_id") || (document.querySelector('[name="klassen_id"]') || {}).value || "";
    // Status der Klassenbewertung (ohne Namen) sofort merken
    const halbSt = hj => zaehlen(kinder.map(x => x.status[+hj - 1] || ""));
    statusMerken({ klassen_id: klassenId, kb: { "1": halbSt("1"), "2": halbSt("2"), gesamt: kinder.length } });
    const { el: box } = kasten("Schulassistenz: Konferenz-Mappe", "#8fcf9f");
    let an = false, laeuft = false, uebersicht = null;
    function zeichnen(meldung, art) {
      box.innerHTML = !an ? `<p>Die Konferenz-Mappe ist auf der Startseite ausgeschaltet. Schalte sie dort im Reiter „Konferenz“ der Lerngruppe ein, dann kann der Helfer hier alle Daten der Klasse auf einmal sammeln.</p>`
        : `<p>Der Helfer liest im Hintergrund für ${kinder.length} Kinder: die Bewertungsformulare (Fehltage, AV/SV der Fachlehrkräfte, Abschluss), die Zeugnis-Noteneingabe der Klassenfächer und die Excel-Leistungsübersicht (Kurse und Zeugnisnoten, sobald eingetragen). Er ändert und speichert nichts. Namen bleiben in diesem Browser.</p>
        <p>Halbjahr <select class="w" id="hj"><option value="1">1.</option><option value="2">2.</option></select>
        <label class="c"><input type="checkbox" id="t-kb" checked> Bewertungsformulare (${kinder.length} Abrufe)</label>
        <label class="c"><input type="checkbox" id="t-zg" checked> Zeugnis-Noteneingabe der Klassenfächer</label>
        <label class="c"><input type="checkbox" id="t-xl" checked> Excel-Leistungsübersicht</label>
        <label class="c"><input type="checkbox" id="t-pdf" checked> Berichte „Lernstandskontrolle“ (alle Kinder, mündlich + schriftlich) und „Niveaustufen“ als PDF</label></p>
        <button class="b" id="los"${laeuft ? " disabled" : ""}>Für die Konferenz-Mappe sammeln</button> ${uebersicht ? `<button class="g" id="asv-kopie">AV/SV für Claude kopieren</button>` : ""}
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
      let fehler = 0;
      if (opt.kb) for (const [i, x] of kinder.entries()) {
        melde(`Bewertungsformulare: ${i + 1} von ${kinder.length} …`);
        try { const r = bewertungsformLesen(await holen(adresse(basis + "schueler/bewertungsform.php", { halbjahr: hj, klassen_id: klassenId, klassen_schueler_id: x.id })));
          if (r.gefunden) { const { gefunden, ...rest } = r; Object.assign(daten[x.id], rest); } else fehler++; }
        catch (e) { if (/abgemeldet/.test(e.message)) throw e; fehler++; }
        await pause(350);
      }
      const faecherStatus = [];
      if (opt.zg) {
        melde("Zeugnis-Fächer der Klasse …");
        try {
          const liste2 = listeLesen(await holen(adresse(wurzel + "zeugnisse/klassen/bewerten/index.php", { halbjahr: hj, klassen_id: klassenId })));
          for (const [i, f] of liste2.entries()) {
            faecherStatus.push({ fach: f.text, status: f.status[0] || "?" });
            melde(`Zeugnis-Noteneingabe: ${f.text} (${i + 1} von ${liste2.length}) …`); await pause(350);
            try { const noten = noteneingabeLesen(await holen(adresse(wurzel + "zeugnisse/klassen/bewerten/bewertungsform.php", { halbjahr: hj, klassen_id: klassenId, zeug_klassen_faecher_id: f.id })));
              for (const [id, n] of Object.entries(noten)) { if (!daten[id]) continue;
                daten[id].zeugnis.push({ fach: f.text, note: n.note, schnitt: n.schnitt, anzahl: n.anzahl, letztes: n.letztes, q: "zeugnis" });
                if (!daten[id].faecher.some(y => ohneAkz(y.fach) === ohneAkz(f.text)) && (n.av || n.sv)) daten[id].faecherZg = (daten[id].faecherZg || []).concat({ fach: f.text, werte: [n.av, n.sv] }); } }
            catch (e) { if (/abgemeldet/.test(e.message)) throw e; fehler++; }
          }
        } catch (e) { if (/abgemeldet/.test(e.message)) throw e; fehler++; }
      }
      let klasse = "";
      if (opt.xl) {
        melde("Excel-Leistungsübersicht …"); await pause(300);
        try {
          const lu = leistungsuebersicht(xlsLesen(await holen(adresse(basis + "berichte/leistungsuebersicht/print_excel.php", { halbjahr: hj, klassen_id: klassenId }), true)));
          klasse = lu.klasse;
          for (const x of kinder) { const z = lu.kinder[klein(x.text)] || lu.kinder[Object.keys(lu.kinder).find(n => ohneAkz(n) === ohneAkz(x.text))]; if (!z) continue; const d = daten[x.id];
            for (const [s, v] of Object.entries(z.kurse)) d.kurse[s] = v;
            for (const n of z.zeugnis) if (!d.zeugnis.some(y => y.note != null && ohneAkz(y.fach) === ohneAkz(n.fach))) { d.zeugnis = d.zeugnis.filter(y => ohneAkz(y.fach) !== ohneAkz(n.fach)); d.zeugnis.push({ fach: n.fach, note: n.note, q: "xls" }); }
            if (!d.fehltage && z.fehltage) { d.fehltage = z.fehltage; d.unent = z.unent; }
            if (!d.av && z.av) d.av = z.av; if (!d.sv && z.sv) d.sv = z.sv; }
        } catch (e) { if (/abgemeldet/.test(e.message)) throw e; fehler++; }
      }
      let pdfInfo = "";
      if (opt.pdf) {
        const dateien = [];
        melde("Bericht Lernstandskontrolle …"); await pause(300);
        try { const b = await lernstandPdf(basis, hj, klassenId); if (b) dateien.push({ art: "lernstand", name: `Lernstandskontrolle-${hj}.Hj.pdf`, b64: zuB64(b) }); else fehler++; }
        catch (e) { if (/abgemeldet/.test(e.message)) throw e; fehler++; }
        melde("Bericht Niveaustufen …"); await pause(300);
        try { const b = await holen(adresse(basis + "berichte/niveaustufen/print_pdf.php", { halbjahr: hj, klassen_id: klassenId }), true); if (istPdf(b)) dateien.push({ art: "niveau", name: `Niveaustufen-${hj}.Hj.pdf`, b64: zuB64(b) }); else fehler++; }
        catch (e) { if (/abgemeldet/.test(e.message)) throw e; fehler++; }
        // nur in diesem Browser; die Startseite liest sie ein und löscht sie danach
        if (dateien.length) await chrome.storage.local.set({ saLebPdf: { zeit: Date.now(), halbjahr: hj, klassen_id: klassenId, klasse, dateien } });
        pdfInfo = dateien.length === 2 ? " Beide Berichte (PDF) liegen für die Startseite bereit." : dateien.length ? ` Nur ${dateien[0].art === "lernstand" ? "die Lernstandskontrolle" : "die Niveaustufen"} ließ sich holen, den anderen Bericht bitte von Hand drucken.` : " Die Berichte (PDF) ließen sich nicht holen, bitte von Hand drucken.";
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
      zeichnen(`Fertig: ${kinder.length} Kinder gesammelt${fehler ? `, ${fehler} Abrufe ohne Ergebnis` : ""}.${pdfInfo} Öffne jetzt auf der Startseite die Konferenz-Mappe der Klasse, dort werden die Daten über die Kürzelliste zugeordnet.`, fehler ? "warn" : "ok");
    }
    (async () => { await listeLaden(); try { an = !!(await chrome.storage.local.get("saKonfAn")).saKonfAn; } catch (e) {} zeichnen(); })();
  }

  // Zeugnisse › Klassen/Kurse: Bearbeitungsstand nur mitlesen (keine Abrufe)
  function zeugnisListeSeite() {
    const z = listeLesen(document); if (!z.length) return;
    if (/\/zeugnisse\/klassen\/bewerten\//.test(P)) statusMerken({ halbjahr: Q.get("halbjahr") || "", klassen_id: Q.get("klassen_id") || "", faecher: z.map(x => ({ fach: x.text, status: x.status[0] || "?" })) });
    else if (/\/zeugnisse\/kurse\/(index\.php)?$/.test(P)) statusMerken({ kurse: z.map(x => ({ name: x.text.slice(0, 20), status: x.status.slice(0, 2) })) });
  }

  /* ======================================================================
     5 ILE › Tutorengespräch vorausfüllen
     ====================================================================== */
  function tutorSeite() {
    const form = [...document.forms].find(f => f.querySelector('[name="gespraechsthemen"],[name="zielsetzung"]')); if (!form) return;
    const { el: box } = kasten("Schulassistenz: Tutorengespräch", "#c9a6e8");
    let daten = {}, wahl = "";
    const feld = n => form.elements[n];
    const datumFuer = (el, t) => { const m = String(t || "").match(/(\d{4})-(\d{2})-(\d{2})/) || null; const d = String(t || "").match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
      if (el && el.type === "date") return m ? m[0] : d ? `${d[3]}-${d[2].padStart(2, "0")}-${d[1].padStart(2, "0")}` : "";
      return d ? `${d[1].padStart(2, "0")}.${d[2].padStart(2, "0")}.${d[3]}` : m ? `${m[3]}.${m[2]}.${m[1]}` : ""; };
    function plan(k) {
      const e = daten[k]; if (!e) return [];
      const p = [], setz = (n, v, titel) => { const el = feld(n); if (el && v) p.push({ el, neu: v, titel }); };
      setz("beginn_am", datumFuer(feld("beginn_am"), wert(e, "einladung", "eingeladen")), "Einladung am");
      setz("gespraechsdatum", datumFuer(feld("gespraechsdatum"), wert(e, "datum", "gespräch", "gespraech")), "Gesprächsdatum");
      setz("anwesende", klar(wert(e, "anwesende", "anwesend", "teilnehmende"), k), "Anwesende");
      setz("gespraechsthemen", klar(wert(e, "themen", "gesprächsthemen", "gespraechsthemen"), k), "Gesprächsthemen");
      setz("zielsetzung", klar(wert(e, "ziele", "zielsetzung", "vereinbarung"), k), "Zielsetzung");
      const kon = String(wert(e, "kontakt")).toLowerCase(); const kv = /pers/.test(kon) ? "1" : /tel/.test(kon) ? "2" : /nicht/.test(kon) ? "3" : "";
      const kel = feld("kontakt"); if (kv && kel) p.push({ el: kel, neu: kv, titel: "Kontakt", radio: kel instanceof RadioNodeList || (kel.type === "radio") });
      return p;
    }
    function setzen(x) {
      if (x.radio) { const r = form.querySelector(`[name="kontakt"][value="${x.neu}"]`); if (r) { r.checked = true; r.style.outline = "2px solid #c9a6e8"; } return; }
      x.el.value = x.neu; x.el.style.outline = "2px solid #c9a6e8";
    }
    const istBelegt = x => x.radio ? !!form.querySelector('[name="kontakt"]:checked') && !form.querySelector(`[name="kontakt"][value="${x.neu}"]:checked`) : klein(x.el.value) && klein(x.el.value) !== klein(x.neu) && x.el.value !== "0";
    function zeichnen(meldung, art) {
      const keys = Object.keys(daten).sort(), p = plan(wahl), belegt = p.filter(istBelegt);
      box.innerHTML = `<p>${keys.length ? keys.length + " Vorschläge im Helfer. Dieses Kind: " : ""}${keys.length ? `<select class="w" id="k"><option value="">Kürzel wählen …</option>${keys.map(k => `<option${k === wahl ? " selected" : ""}>${esc(k)}</option>`).join("")}</select>` : "Noch keine Vorschläge."}</p>
        ${wahl ? `<dl>${p.map(x => `<dt>${esc(x.titel)}</dt><dd>${esc(x.radio ? ({ 1: "persönlich", 2: "telefonisch", 3: "nicht erschienen/erreicht" })[x.neu] : x.neu)}</dd>`).join("")}</dl>
          ${belegt.length ? `<label class="c warn"><input type="checkbox" id="ers"> Schon ausgefüllt (${belegt.map(x => esc(x.titel)).join(", ")}). Ersetzen.</label>` : ""}<button class="b" id="fuellen">Ins Formular füllen</button>` : keys.length ? `<p class="warn">Kind nicht sicher erkannt, bitte Kürzel wählen.</p>` : ""}
        ${meldung ? `<p class="${art || "ok"}">${esc(meldung)}</p>` : ""}<p>„E-Mail versenden“ lässt der Helfer unberührt. Er speichert nichts.</p>
        <details${keys.length ? "" : " open"}><summary>Zeile von Claude einfügen</summary><p>Aus der Kachel „Tutorengespräch für LEB-online“, nur Kürzel:<br><code>I07 | Einladung: 01.12.2026 | Kontakt: persönlich | Anwesende: … | Themen: … | Ziele: … | Datum: 03.12.2026</code></p>
        <textarea id="text" spellcheck="false"></textarea><button class="b" id="ok">Übernehmen</button> <button class="g" id="weg">Alle löschen</button></details>`;
      const $ = s => box.querySelector(s);
      if ($("#k")) $("#k").addEventListener("change", e => { wahl = e.target.value; zeichnen(); });
      if ($("#fuellen")) $("#fuellen").addEventListener("click", () => { const ers = $("#ers"); let n = 0; for (const x of p) { if (istBelegt(x) && !(ers && ers.checked)) continue; setzen(x); n++; } zeichnen(n + " Felder gefüllt, noch nicht gespeichert.", "ok"); });
      $("#ok").addEventListener("click", async () => { const r = zeilenLesen($("#text").value); if (!Object.keys(r.aus).length) { zeichnen("Keine Zeile erkannt.", "warn"); return; }
        daten = Object.assign({}, daten, r.aus); try { await chrome.storage.local.set({ saLebTutor: { stand: Date.now(), eintraege: daten } }); } catch (e) {}
        wahl = wahl || kindDerSeite(Object.keys(daten)); zeichnen(Object.keys(r.aus).length + " übernommen.", "ok"); });
      zweimal($("#weg"), async () => { daten = {}; wahl = ""; try { await chrome.storage.local.remove("saLebTutor"); } catch (e) {} zeichnen("Gelöscht.", "ok"); });
    }
    (async () => { await listeLaden(); try { const v = await chrome.storage.local.get("saLebTutor"); daten = (v.saLebTutor && v.saLebTutor.eintraege) || {}; } catch (e) {} wahl = kindDerSeite(Object.keys(daten)); zeichnen(); })();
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
    box.innerHTML = `<p>Speichert das Kompetenzraster des gewählten Fachs und Jahrgangs als Excel-Datei (enthält keine Schülerdaten). Gib die Datei danach Claude mit der Kachel „Kompetenzraster ins Materiallager“.</p><button class="b" id="dl">Als Excel speichern</button> <span id="st"></span>`;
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
      const m = t.match(/["']([^"']*print_pdf\.php[^"']*)["']/i);
      if (m) { let u3; try { u3 = adresse(new URL(m[1].replace(/&amp;/g, "&"), v.url.href).href); } catch (e) { continue; } const b3 = await holen(u3, true); if (istPdf(b3)) return b3; }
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
          <button class="b" id="los"${laeuft ? " disabled" : ""}>Angehakte Kurslisten holen</button> <button class="g" id="aufbau">Aufbau für Claude kopieren</button> <span id="st" class="${art || "ok"}">${esc(meldung || "")}</span>`;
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

  /* ---------- Verteiler ---------- */
  istLeb().then(ja => {
    if (!ja) return;
    try {
      if (/\/zeugnisse\/(kurse|klassen)\/bewerten\/bewertungsform\.php$/.test(P)) zeugnisSeite();
      else if (/\/zeugnisse\//.test(P)) zeugnisListeSeite();
      else if (/\/klassenbewertungen\/schueler\/(index\.php)?$/.test(P)) sammlerSeite();
      else if (/\/ile\/details\/form\.php$/.test(P) && Q.get("art") === "t") tutorSeite();
      else if (/\/noteneinteilung\.php$/.test(P)) schluesselSeite();
      else if (/\/berichtswesen\/kompetenzen\//.test(P)) kompetenzSeite();
      else if (/\/berichtswesen\/kursliste\/(index\.php)?$/.test(P)) kurslisteSeite();
    } catch (e) { console.warn("Schulassistenz LEB:", e); }
  });
  window.__saLebZusatzTest = { xlsLesen, leistungsuebersicht, noteneingabeLesen, bewertungsformLesen, statusVon, zeilenLesen };
})();