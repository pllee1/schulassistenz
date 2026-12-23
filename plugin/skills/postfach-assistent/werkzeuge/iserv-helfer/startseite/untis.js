/* Schulassistenz-Startseite · WebUntis direkt lesen (ab Helfer 0.32)
   Zeigt auf „Heute“, was der Helfer über deine Anmeldung aus WebUntis liest: Änderungen im Stundenplan, Prüfungen,
   Hausaufgaben und offene Klassenbuch-Stunden. Jeder Bereich hat einen eigenen Schalter (Einrichtung & Daten), anfangs ist alles aus.
   Lesend, mit einer Ausnahme (ab 0.38, eigener Schalter, anfangs aus): Aus der Live-Beobachtung trägt der Helfer nach Vorschau und Klick
   den Lehrstoff der Stunde in WebUntis ein. Die Daten bleiben in dieser Seite (kein Speichern, nichts geht an Claude). Namen von Personen liefert der Helfer nicht mit. */
(() => {
  const TEILE = [
    { id: "plan", name: "Änderungen im Stundenplan", text: "Vertretung, Entfall, Raumwechsel, Aufsichten (diese und nächste Woche). Kommt ein neuer Stundenplan, steht hier, was sich ab wann für dich ändert." },
    { id: "pruefungen", name: "Prüfungen", text: "Klassenarbeiten und Klausuren deiner Lerngruppen (6 Wochen). Gibt WebUntis sie für dein Konto nicht frei, kommen sie aus dem Klausurplan in IServ." },
    { id: "hausaufgaben", name: "Hausaufgaben", text: "deine Einträge und, als Klassenleitung, alle Fächer deiner Klasse" },
    { id: "offen", name: "Offene Klassenbuch-Stunden", text: "Stunden ohne Anwesenheitskontrolle oder ohne Lehrstoff, ganzes Schuljahr, nach Kurs geordnet" }
  ];
  const sec = $("#untis"), einst = $("#wu-einst");
  if (!sec) return;
  const an = () => { const s = store.get("wu-direkt", {}); return TEILE.map(t => t.id).filter(id => s && s[id] === true); };
  let stand = null, lage = "", meldung = "", laeuft = false, gemerkt = "";
  let pruefStand = null;   // {liste, iserv}: eigene Ablage, damit der IServ-Klausurplan auch ohne WebUntis-Anmeldung da ist

  const hostAus = u => { try { const x = new URL(String(u || "")); return /\.webuntis\.com$/i.test(x.hostname) && x.protocol === "https:" ? x.origin : ""; } catch (e) { return ""; } };
  async function host() {
    const fest = hostAus(store.get("wu-host", "")); if (fest) return fest;
    const ical = hostAus(store.get("ical", "")); if (ical) return ical;
    try { const d = await chrome.storage.local.get("saWuSeite"); gemerkt = hostAus(d.saWuSeite); } catch (e) {}
    return gemerkt;
  }
  const tagKurz = iso => { const d = new Date(iso + "T12:00"); return isNaN(d) ? esc(iso) : d.toLocaleDateString("de-DE", { weekday: "short" }).replace(".", "") + " " + d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" }); };
  const heuteIso = () => isoTag(new Date());
  const wann = x => { const h = heuteIso(), m = isoTag(new Date(Date.now() + 864e5)); return x.tag === h ? "heute" : x.tag === m ? "morgen" : tagKurz(x.tag); };

  function planArt(x) {
    if (/^CANCELL?ED$/i.test(x.status)) return ["Entfall", "warn"];
    if (/^ADDITIONAL$/i.test(x.status) || /^ADDITIONAL_PERIOD$/i.test(x.art)) return ["Zusätzlich", "neu"];
    if (/^MOVED$/i.test(x.detail)) return ["Verlegt", "neu"];
    if (/^SUBSTITUTED$/i.test(x.detail) || x.lehrkraftGeaendert) return ["Vertretung", "neu"];
    if (x.raumAlt) return ["Raum geändert", "neu"];
    return ["Geändert", "neu"];
  }
  const planWas = x => /^BREAK_SUPERVISION$/i.test(x.art) ? "Aufsicht" : /^STAND_BY_PERIOD$/i.test(x.art) ? "Bereitschaft" : /^EVENT$/i.test(x.art) ? (x.name || "Veranstaltung") : [x.fach, x.klasse].filter(Boolean).join(" · ") || "Stunde";
  // Einzelstunden einer Doppelstunde mit gleicher Änderung zu einer Zeile zusammenfassen
  function planZeilen(liste, alle) {
    const h = heuteIso(), aus = [];
    for (const x of liste.filter(x => x.geaendert && (alle || x.tag >= h)).sort((a, b) => (a.tag + a.von).localeCompare(b.tag + b.von))) {
      const v = aus[aus.length - 1];
      if (v && v.tag === x.tag && v.bis === x.von && planWas(v) === planWas(x) && planArt(v)[0] === planArt(x)[0] && v.raum === x.raum && v.text === x.text) v.bis = x.bis;
      else aus.push({ ...x });
    }
    return aus;
  }
  const zeile = (zeit, haupt, marke, klasse, neben) => `<li class="wu-z${klasse === "warn" ? " wu-ganz" : ""}"><span class="wu-zeit">${zeit}</span><span class="wu-haupt">${haupt}${neben ? `<span class="wu-neben">${neben}</span>` : ""}</span>${marke ? `<span class="wu-marke ${klasse || ""}">${esc(marke)}</span>` : ""}</li>`;
  const block = (titel, zahl, zeilen, leer, max) => {
    const zu = zeilen.length > max;
    return `<div class="wu-block"><h4>${esc(titel)}${zahl ? ` <span class="nx-zahl">${zahl}</span>` : ""}</h4>${zeilen.length
      ? `<ul class="wu-liste">${zeilen.slice(0, max).join("")}</ul>${zu ? `<details class="wu-mehr"><summary>${zeilen.length - max} weitere</summary><ul class="wu-liste">${zeilen.slice(max).join("")}</ul></details>` : ""}`
      : `<p class="note">${esc(leer)}</p>`}</div>`;
  };

  /* ---- Offene Klassenbuch-Stunden des Schuljahres, nach Kurs (ab 0.65) ---- */
  const DE = iso => String(iso || "").replace(/^(\d{4})-(\d\d)-(\d\d)$/, "$3.$2.$1");
  function offenBlock(d) {
    const gr = new Map(); for (const x of d.liste) { const k = [x.fach, x.klassen].filter(Boolean).join(" · ") || "ohne Fach"; (gr.get(k) || gr.set(k, []).get(k)).push(x); }
    const auf = store.get("wu-offen-auf", []) || [], n = f => d.liste.filter(x => x[f]).length, was = x => [x.anwesenheit ? "Anwesenheit" : "", x.thema ? "Lehrstoff" : ""].filter(Boolean).join(" + ") || "offen";
    const g = [...gr].map(([k, l]) => [k, l.sort((a, b) => (b.tag + b.von).localeCompare(a.tag + a.von))]).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "de", { numeric: true }));
    const seit = d.ab ? ` <span class="note">seit ${DE(d.ab)}</span>` : "";
    return `<div class="wu-block"><h4>Offene Klassenbuch-Stunden${d.liste.length ? ` <span class="nx-zahl">${d.liste.length}</span>` : ""}${seit}</h4>${!g.length ? `<p class="note">Alles eingetragen.</p>`
      : `<p class="note">Lehrstoff fehlt ${n("thema")}-mal, Anwesenheit ${n("anwesenheit")}-mal.</p>` + g.map(([k, l]) => `<details class="wu-gr" data-g="${esc(k)}"${auf.includes(k) ? " open" : ""}><summary><b>${esc(k)}</b>: ${l.length} ${l.length === 1 ? "Stunde" : "Stunden"}${l.length > 1 ? `, älteste ${DE(l[l.length - 1].tag).slice(0, 6)}` : ""}</summary><ul class="wu-liste">${l.map(x => zeile(`${tagKurz(x.tag)} ${esc(x.von)}`, esc(was(x)), "", "", "")).join("")}</ul></details>`).join("")}</div>`;
  }

  /* ---- Neuer Stundenplan (ab 0.65) ----
     Verglichen wird jeder Platz (Wochentag + Uhrzeit) über die Wochen. Ein Wechsel liegt vor, wenn ab einer Woche nur noch andere Werte stehen als in den
     Wochen davor. Vertretungen, Zusatzstunden und Ferien zählen nicht; Pläne mit A- und B-Woche wechseln regelmäßig und lösen nichts aus. */
  function planWechsel(liste) {
    const wt = iso => (new Date(iso + "T12:00").getDay() + 6) % 7, plus = (iso, n) => { const d = new Date(iso + "T12:00"); d.setDate(d.getDate() + n); return isoTag(d); }, mo = iso => plus(iso, -wt(iso));
    const wochen = [...new Set(liste.map(x => mo(x.tag)))].sort(), funde = [];   // Wochen ganz ohne Unterricht (Ferien) fehlen hier von selbst
    for (let t = 0; t < 5; t++) {
      const tage = wochen.map(w => liste.filter(x => x.tag === plus(w, t))), leer = tage.map(l => !l.length);
      // Ein leerer Tag ist nur dann „kein Unterricht“, wenn auch eine Nachbarwoche leer ist, sonst ein Feiertag
      const frei = i => leer[i] && (leer[i - 1] === true || leer[i + 1] === true);
      for (const von of [...new Set(tage.flat().map(x => x.von))].sort()) {
        const werte = tage.map((l, i) => { if (leer[i]) return frei(i) ? "" : null; const m = l.filter(x => x.von === von); return !m.length ? "" : m.some(x => x.unklar) ? null : m.map(x => [x.fach, x.klasse, x.raum].join("|")).sort().join("\n"); });
        for (let i = 1; i < werte.length; i++) {
          if (werte[i] == null) continue;
          const vor = werte.slice(0, i).filter(v => v != null).slice(-3), nach = werte.slice(i).filter(v => v != null).slice(0, 3);
          if (vor.length < 2 || nach.length < 2 || nach.some(v => vor.includes(v))) continue;
          const alt = vor[vor.length - 1], x = tage[i].find(x => x.von === von) || tage.flat().find(x => x.von === von);
          let p = i - 1; while (werte[p] == null) p--;   // letzte Woche mit dem alten Wert
          funde.push({ i, p, t, von, bis: x.bis, alt, neu: werte[i] });
        }
      }
    }
    // Beginnt der neue Plan kurz vor den Ferien, sieht man manche Wochentage erst danach zum ersten Mal: Das ist derselbe Wechsel
    const gr = []; for (const f of funde.sort((a, b) => a.i - b.i)) { const g = gr.find(g => f.p < g.i); if (g) g.l.push(f); else gr.push({ i: f.i, l: [f] }); }
    return gr.map(g => ({ ab: wochen[g.i], zeilen: wechselZeilen(g.l) }));
  }
  const WT = ["Mo", "Di", "Mi", "Do", "Fr"];
  function wechselZeilen(l) {
    // Einzelstunden mit derselben Änderung zur Doppelstunde zusammenfassen
    const z = []; for (const x of l.sort((a, b) => a.t - b.t || a.von.localeCompare(b.von))) { const v = z[z.length - 1], luecke = v && v.t === x.t ? (new Date("2000-01-01T" + x.von) - new Date("2000-01-01T" + v.bis)) / 6e4 : 99; if (v && v.alt === x.alt && v.neu === x.neu && luecke >= 0 && luecke <= 10) v.bis = x.bis; else z.push({ ...x }); }
    const teil = v => { const [fach, klasse, raum] = String(v || "").split("\n")[0].split("|"); return v ? { was: [fach, klKurz(klasse)].filter(Boolean).join(" · "), raum: raum || "" } : null; }, wann = x => `${WT[x.t]} ${x.von}`;
    const e = z.map(x => ({ x, a: teil(x.alt), n: teil(x.neu) })), aus = [];
    for (const y of e.filter(y => y.a && y.n && y.a.was === y.n.was)) { y.fertig = true; aus.push({ art: "Raum", text: `${wann(y.x)} ${y.n.was}: ${y.n.raum || "ohne Raum"} statt ${y.a.raum || "ohne Raum"}` }); }
    const rest = e.filter(y => !y.fertig), weg = rest.filter(y => y.a).map(y => ({ y, was: y.a.was, raum: y.a.raum })), dazu = rest.filter(y => y.n).map(y => ({ y, was: y.n.was, raum: y.n.raum }));
    for (const n of dazu) { const w = weg.find(w => !w.fertig && w.was === n.was); if (w) { w.fertig = true; aus.push({ art: "Verlegt", text: `${n.was}: ${wann(n.y.x)}${n.raum ? ` in ${n.raum}` : ""} statt ${wann(w.y.x)}` }); } else aus.push({ art: "Neu", text: `${wann(n.y.x)} ${n.was}${n.raum ? ` in ${n.raum}` : ""}` }); }
    for (const w of weg.filter(w => !w.fertig)) aus.push({ art: "Fällt weg", text: `${wann(w.y.x)} ${w.was}` });
    return aus;
  }
  const wechselGueltig = () => { const w = store.get("wu-wechsel", null), bis = isoTag(new Date(Date.now() - 14 * 864e5)); return ((w && w.liste) || []).filter(x => x.ab >= bis && x.zeilen.length); };   // zwei Wochen nach dem Wechsel verschwindet die Meldung
  function wechselBlock() {
    const weg = store.get("wu-wechsel-weg", []) || [];
    return wechselGueltig().map(x => { const s = x.ab + ":" + x.zeilen.length, zu = weg.includes(s), vorbei = x.ab <= heuteIso();
      return zu ? `<p class="note wu-wechsel-zu">Neuer Stundenplan ${vorbei ? "seit" : "ab"} ${tagKurz(x.ab)}: ${x.zeilen.length} Änderungen <button class="linkbtn" data-wechsel="${esc(s)}">wieder zeigen</button></p>`
        : `<div class="wu-wechsel"><div class="wu-wk"><h4>Neuer Stundenplan ${vorbei ? "seit" : "ab"} ${tagKurz(x.ab)}</h4><button class="btn ghost small" data-wechsel="${esc(s)}" title="Klappt die Meldung zu, sie lässt sich wieder öffnen">Gesehen</button></div><ul class="wu-liste">${x.zeilen.map(z => zeile(esc(z.art), esc(z.text), "", "", "")).join("")}</ul></div>`; }).join("");
  }
  // Der Vergleich braucht 14 Wochen, deshalb höchstens alle sechs Stunden (oder über „Aktualisieren“)
  async function wechselHolen(o, sofort) {
    const w = store.get("wu-wechsel", null); if (!sofort && w && Date.now() - w.zeit < 216e5) return;
    try { const r = await chrome.runtime.sendMessage({ cmd: "wu-direkt", host: o, teile: ["grundplan"] }), g = r && r.ok && r.daten && r.daten.grundplan; if (Array.isArray(g)) store.set("wu-wechsel", { zeit: Date.now(), liste: planWechsel(g) }); }
    catch (e) { console.warn("Stundenplanvergleich:", e); }   // der letzte Vergleich bleibt stehen; ob WebUntis erreichbar ist, sagt der Kasten schon
  }

  function zeichnen() {
    const teile = an();
    if (!teile.length) { sec.hidden = true; sec.innerHTML = ""; return; }
    sec.hidden = false;
    const zu = store.get("wu-zu", false);
    const uhr = stand ? new Date(stand.stand).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }) : "";
    let h = `<div class="nx-kopf"><h3 id="wu-h" class="klapp-t" role="button" tabindex="0" aria-expanded="${!zu}">WebUntis</h3><span class="note">${laeuft ? "lädt …" : uhr ? "Stand " + uhr : ""}</span><span class="sp"></span>
      <button class="linkbtn" id="wu-neu"${laeuft ? " disabled" : ""}>Aktualisieren</button><button class="linkbtn" id="wu-auf">In WebUntis öffnen</button><button class="linkbtn" id="wu-wahl">Bereiche wählen</button></div>`;
    sec.classList.toggle("zu", !!zu);
    if (!zu) {
      if (lage === "abgemeldet") h += `<p class="note wu-hinweis">Du bist in diesem Browser nicht bei WebUntis angemeldet. <button class="btn primary small" id="wu-login">WebUntis öffnen und anmelden</button></p>`;
      else if (lage === "adresse") h += `<p class="note wu-hinweis">Die Adresse deiner Schule in WebUntis fehlt noch. Trage sie unter <button class="linkbtn" id="wu-wahl2">Einrichtung &amp; Daten</button> ein.</p>`;
      else if (lage) h += `<p class="note wu-hinweis">${esc(meldung || "WebUntis konnte nicht gelesen werden.")}</p>`;
      const d = (stand && stand.daten) || {}, f = (stand && stand.fehler) || {};
      const fehlt = id => f[id] ? `<div class="wu-block"><h4>${esc(TEILE.find(t => t.id === id).name)}</h4><p class="note">${esc(f[id])}</p></div>` : "";
      if (stand) {
        if (teile.includes("plan")) h += wechselBlock();
        h += `<div class="wu-raster">`;
        if (teile.includes("plan")) h += d.plan ? (() => { const z = planZeilen(d.plan); return block("Änderungen im Stundenplan", z.length, z.map(x => { const [m, k] = planArt(x); return zeile(`${wann(x)} ${esc(x.von)}`, esc(planWas(x)) + (x.raum ? ` <span class="wu-raum">${esc(x.raum)}${x.raumAlt && x.raumAlt !== x.raum ? ` <s>${esc(x.raumAlt)}</s>` : ""}</span>` : ""), m, k, esc(x.text)); }), "Keine Änderungen bis Ende nächster Woche.", 5); })() : fehlt("plan");
        if (teile.includes("pruefungen")) h += d.pruefungen ? (() => { const z = pruefBald(); return block(ausIserv() ? "Prüfungen (IServ-Klausurplan)" : "Prüfungen", z.length, z.map(x => zeile(`${wann(x)} ${esc(x.von)}`, (ausIserv() ? esc(x.name) + (x.klassen ? ` <span class="wu-raum">${esc(klKurz(x.klassen))}</span>` : "") : esc([x.fach, x.klassen].filter(Boolean).join(" · ") || x.name)) + (x.raeume ? ` <span class="wu-raum">${esc(x.raeume)}</span>` : ""), x.hinweise.length ? "Überschneidung" : x.art, x.hinweise.length ? "warn" : "", esc([x.hinweise.length ? "Achtung: " + x.hinweise.join("; ") : "", x.hinweise.length ? x.art : "", ausIserv() ? "" : x.name, x.anzahl != null ? x.anzahl + " Schüler:innen" : "", x.text].filter(Boolean).join(" · ")))), "Keine Prüfungen in den nächsten sechs Wochen.", 4); })() : fehlt("pruefungen");
        if (teile.includes("hausaufgaben")) h += d.hausaufgaben ? (() => { const hI = heuteIso(), z = d.hausaufgaben.filter(x => x.faellig >= hI); return block("Hausaufgaben fällig", z.length, z.map(x => zeile(x.faellig === hI ? "heute" : tagKurz(x.faellig), esc([x.fach, x.klasse].filter(Boolean).join(" · ")), x.eigen ? "meine" : "", "neu", esc(x.text + (x.bemerkung ? " · " + x.bemerkung : "")))), "Keine Hausaufgaben mit Termin ab heute.", 4); })() : fehlt("hausaufgaben");
        if (teile.includes("offen")) h += d.offen ? offenBlock(d.offen) : fehlt("offen");
        h += `</div>`;
      } else if (pruefStand && teile.includes("pruefungen")) h += `<p class="note">Klassenarbeiten aus dem IServ-Klausurplan stehen weiter in der Wochenansicht.</p>`;
      else if (!lage) h += `<p class="note">${laeuft ? "WebUntis wird gelesen …" : ""}</p>`;
    }
    sec.innerHTML = h;
    const k = (id, f) => { const b = sec.querySelector(id); if (b) b.addEventListener("click", f); };
    sec.querySelectorAll(".wu-gr").forEach(x => x.querySelector("summary").addEventListener("click", () => setTimeout(() => { const l = new Set(store.get("wu-offen-auf", [])); if (x.open) l.add(x.dataset.g); else l.delete(x.dataset.g); store.set("wu-offen-auf", [...l]); })));
    sec.querySelectorAll("[data-wechsel]").forEach(b => b.addEventListener("click", () => { const l = store.get("wu-wechsel-weg", []) || [], s = b.dataset.wechsel; store.set("wu-wechsel-weg", l.includes(s) ? l.filter(x => x !== s) : [...l, s].slice(-10)); zeichnen(); }));
    k("#wu-neu", () => holen(true));
    k("#wu-h", () => { store.set("wu-zu", !store.get("wu-zu", false)); zeichnen(); });
    const auf = async () => { const o = await host(); if (o) chrome.runtime.sendMessage({ cmd: "tab", url: o + "/WebUntis/" }); };
    k("#wu-auf", auf); k("#wu-login", auf);
    const wahl = () => { location.hash = "#einstellungen"; setTimeout(() => { if (einst) einst.scrollIntoView({ behavior: "smooth", block: "center" }); }, 200); };
    k("#wu-wahl", wahl); k("#wu-wahl2", wahl);
  }

  // WebUntis gibt Prüfungen oft nur für die Verwaltung frei. Dann (oder wenn dort nichts steht) gilt der Klausurplan in IServ.
  async function pruefErsatz(r) {
    if (r.daten && Array.isArray(r.daten.pruefungen) && r.daten.pruefungen.length) return;
    const gesperrt = !!(r.fehler && r.fehler.pruefungen); let grund = "";
    try {
      const o = window.saIservDirekt ? await saIservDirekt.host() : "";
      if (!o || o === "-") grund = "Die Adresse von IServ fehlt noch.";
      else {
        const i = await chrome.runtime.sendMessage({ cmd: "is-direkt", host: o, teile: ["klausuren"] });
        const l = i && i.ok && i.daten && i.daten.klausuren;
        if (Array.isArray(l) && (l.length || gesperrt)) { r.daten.pruefungen = l; r.pruefQuelle = "iserv"; if (r.fehler) delete r.fehler.pruefungen; return; }
        grund = (i && (i.fehler && i.fehler.klausuren || typeof i.fehler === "string" && i.fehler)) || "";
      }
    } catch (e) { grund = "Der Helfer antwortet nicht."; }
    if (gesperrt) r.fehler.pruefungen = `WebUntis gibt die Prüfungen für dein Konto nicht frei, und der Klausurplan in IServ ließ sich nicht lesen. ${grund}`.trim();
    // Nicht gesperrt: WebUntis hat geantwortet, dort steht nur nichts. Dann bleibt es bei „Keine Prüfungen“.
  }

  // WebUntis nicht erreichbar oder abgemeldet: Klassenarbeiten trotzdem aus IServ, der Kasten sagt, was mit WebUntis ist
  async function nurIserv() { const r = { daten: {}, fehler: { pruefungen: "WebUntis" } }; await pruefErsatz(r); if (r.pruefQuelle === "iserv") pruefStand = { liste: r.daten.pruefungen, iserv: true }; }

  const wocheNeu = () => { try { if (typeof renderWoche === "function") renderWoche(); } catch (e) {} };
  async function holen(sofort) {
    const teile = an();
    if (!teile.length || laeuft) { zeichnen(); return; }
    laeuft = true; zeichnen();
    try {
      const o = await host();
      if (!o) { if (teile.includes("pruefungen")) await nurIserv(); lage = "adresse"; stand = null; return; }
      const r = await chrome.runtime.sendMessage({ cmd: "wu-direkt", host: o, teile });
      if (r && r.ok) { if (teile.includes("pruefungen")) { await pruefErsatz(r); pruefStand = r.daten && Array.isArray(r.daten.pruefungen) ? { liste: r.daten.pruefungen, iserv: r.pruefQuelle === "iserv" } : null; } stand = r; lage = ""; meldung = ""; if (teile.includes("plan")) wechselHolen(o, sofort === true).then(zeichnen); }
      else { if (teile.includes("pruefungen")) await nurIserv(); lage = (r && r.art) || "fehler"; meldung = (r && r.fehler) || ""; if (lage === "abgemeldet" || lage === "adresse") stand = null; }
    } catch (e) { lage = "fehler"; meldung = "Der Helfer antwortet nicht. Bitte die Seite neu laden."; }
    finally { laeuft = false; zeichnen(); wocheNeu(); }
  }

  /* Schalter unter „Einrichtung & Daten“ */
  async function einstZeichnen() {
    if (!einst) return;
    const s = store.get("wu-direkt", {}), o = await host();
    einst.querySelector("#wu-schalter").innerHTML = TEILE.map(t => `<label class="wu-schalter"><input type="checkbox" data-wu="${t.id}"${s && s[t.id] === true ? " checked" : ""}><span><b>${esc(t.name)}</b><br><span class="note">${esc(t.text)}</span></span></label>`).join("")
      + `<p class="note" style="margin:10px 0 2px"><b>In WebUntis eintragen</b> (der Helfer schreibt nur hier, nur nach Vorschau und deinem Klick)</p><label class="wu-schalter"><input type="checkbox" id="wu-stoff-an"${stoffAn() ? " checked" : ""}><span><b>Lehrstoff aus der Live-Beobachtung</b><br><span class="note">Knopf „Lehrstoff“ in der Live-Beobachtung: Text eingeben, Vorschau ansehen, dann trägt der Helfer ihn bei der Stunde in WebUntis ein.</span></span></label>`
      + `<label class="wu-schalter"><input type="checkbox" id="wu-abw-an"${abwAn() ? " checked" : ""}><span><b>Abwesende aus der Live-Beobachtung</b><br><span class="note">Knopf „Abwesende“ in der Live-Beobachtung: Wer dort als krank oder fehlt markiert ist, wird nach Vorschau im Klassenbuch der Stunde als abwesend eingetragen. Dafür öffnet sich das Klassenbuch in einem neuen Tab. Verspätungen trägst du weiter selbst ein.</span></span></label>`
      + `<label class="wu-schalter"><input type="checkbox" id="wu-spaet-an"${spaetAn() ? " checked" : ""}><span><b>Verspätung sofort eintragen</b><br><span class="note">Ohne Vorschau: Sobald du in der Live-Beobachtung „zu spät“ mit Minuten speicherst, trägt der Helfer die Verspätung in der gerade laufenden Stunde ein. WebUntis nimmt dafür die Uhrzeit dieses Moments, nicht deine Minuten. Das Klassenbuch öffnet sich kurz in einem Tab im Hintergrund.</span></span></label>`
      + `<label class="wu-adr">WebUntis-Adresse deiner Schule<input type="url" id="wu-host" class="mono" placeholder="https://deine-schule.webuntis.com" value="${esc(o)}"></label>`;
    einst.querySelectorAll("[data-wu]").forEach(c => c.addEventListener("change", () => {
      const neu = Object.assign({}, store.get("wu-direkt", {})); neu[c.dataset.wu] = c.checked; store.set("wu-direkt", neu);
      if (!an().length) { stand = null; lage = ""; }
      wocheNeu(); holen();
    }));
    einst.querySelector("#wu-stoff-an").addEventListener("change", e => { store.set("wu-schreiben", Object.assign({}, store.get("wu-schreiben", {}), { stoff: e.target.checked })); stoffKnopf(); });
    einst.querySelector("#wu-abw-an").addEventListener("change", e => { store.set("wu-schreiben", Object.assign({}, store.get("wu-schreiben", {}), { abw: e.target.checked })); abwKnopf(); });
    einst.querySelector("#wu-spaet-an").addEventListener("change", e => { store.set("wu-schreiben", Object.assign({}, store.get("wu-schreiben", {}), { spaet: e.target.checked })); });
    const feld = einst.querySelector("#wu-host");
    feld.addEventListener("change", async () => { const v = hostAus(feld.value.trim()); store.set("wu-host", v); if (!v) await einstZeichnen(); holen(); });
  }

  /* ---- Lehrstoff aus der Live-Beobachtung in WebUntis eintragen (ab 0.38) ----
     Ablauf: Knopf „Lehrstoff“ im Kopf der Live-Beobachtung → Stunde wählen, Text schreiben → Vorschau → erst „Jetzt in WebUntis eintragen“ schreibt. */
  const stoffAn = () => (store.get("wu-schreiben", {}) || {}).stoff === true;
  const raster = $("#raster");
  let st = null;   // { lage: "laden"|"bearbeiten"|"vorschau"|"senden"|"fertig"|"fehler", stunden, wahl, text, meldung }
  const stGruppe = () => { try { return typeof R !== "undefined" && R ? R : null; } catch (e) { return null; } };
  const stSchluessel = () => { const r = stGruppe(); return r ? `live-stoff-${r.gid}-${r.heute}` : ""; };
  const stStd = () => st && st.stunden ? st.stunden[st.wahl] : null;
  const stAlt = s => [...new Set((s ? s.themen : []).map(x => (x.text || "").trim()).filter(Boolean))];
  const stName = s => `${s.von} bis ${s.bis} · ${[s.fach, s.klasse].filter(Boolean).join(" · ") || "Stunde"}`;
  function stoffKnopf() {
    if (!raster) return;
    const kopf = raster.querySelector(".r-kopf"), da = raster.querySelector("#r-stoff"), ende = kopf && (kopf.querySelector("#r-ende") || kopf.querySelector("#r-zurueck"));
    if (!stoffAn() || !ende) { if (da) da.remove(); const f = raster.querySelector("#r-stoff-feld"); if (f) f.remove(); return; }
    if (!da) { const b = document.createElement("button"); b.className = "btn ghost small"; b.id = "r-stoff"; b.textContent = "Lehrstoff"; b.title = "Lehrstoff dieser Stunde in WebUntis eintragen (mit Vorschau)"; b.addEventListener("click", () => { if (st) { st = null; stoffZeichnen(); } else stoffOeffnen(); }); kopf.insertBefore(b, ende); }
    if (st && !raster.querySelector("#r-stoff-feld")) stoffZeichnen();
  }
  async function stoffOeffnen() {
    st = { lage: "laden", stunden: null, wahl: 0, text: store.get(stSchluessel(), ""), meldung: "" }; stoffZeichnen();
    let r; try { const o = await host(); r = o ? await chrome.runtime.sendMessage({ cmd: "wu-stoff", op: "lesen", host: o }) : { ok: false, fehler: "Die WebUntis-Adresse deiner Schule fehlt noch (Einrichtung & Daten)." }; } catch (e) { r = { ok: false, fehler: "Der Helfer antwortet nicht. Bitte die Seite neu laden." }; }
    if (!st) return;
    if (!r || !r.ok) { st.lage = "fehler"; st.meldung = (r && r.fehler) || "WebUntis konnte nicht gelesen werden."; stoffZeichnen(); return; }
    st.stunden = r.stunden || [];
    if (!st.stunden.length) { st.lage = "fehler"; st.meldung = "Für heute steht in WebUntis keine Stunde von dir, in die Lehrstoff eingetragen werden kann."; stoffZeichnen(); return; }
    // Vorauswahl: die Stunde, in der die Live-Beobachtung begonnen wurde, sonst die laufende oder zuletzt begonnene
    const g = stGruppe(), jetzt = (g && g.zeit) || hhmm(new Date());
    let w = st.stunden.findIndex(x => x.von <= jetzt && jetzt < x.bis);
    if (w < 0) { w = 0; st.stunden.forEach((x, i) => { if (x.von <= jetzt) w = i; }); }
    st.wahl = w; if (!st.text) st.text = stAlt(stStd())[0] || "";
    st.lage = "bearbeiten"; stoffZeichnen();
  }
  function stoffZeichnen() {
    if (!raster) return;
    let f = raster.querySelector("#r-stoff-feld");
    if (!st) { if (f) f.remove(); return; }
    const kopf = raster.querySelector(".r-kopf"); if (!kopf) return;
    if (!f) { f = document.createElement("div"); f.id = "r-stoff-feld"; f.className = "wu-stoff"; kopf.insertAdjacentElement("afterend", f); }
    const s = stStd(), alt = stAlt(s);
    let h = `<div class="nx-kopf"><h3>Lehrstoff für WebUntis</h3><span class="sp"></span><button class="linkbtn" id="st-zu">Schließen</button></div>`;
    if (st.lage === "laden") h += `<p class="note">Deine Stunden von heute werden aus WebUntis gelesen …</p>`;
    else if (st.lage === "fehler") h += `<p class="note wu-hinweis">${esc(st.meldung)}</p>`;
    else if (st.lage === "bearbeiten") {
      const sperre = s.themen.some(x => !x.kann) ? "WebUntis lässt für diese Stunde keinen Lehrstoff von dir zu." : s.themen.some(x => x.anhaenge) ? "An dieser Stunde hängen Dateien. Bitte den Lehrstoff dort direkt in WebUntis ändern." : "";
      h += `<label class="wu-adr">Stunde<select id="st-wahl">${st.stunden.map((x, i) => `<option value="${i}"${i === st.wahl ? " selected" : ""}>${esc(stName(x))}${x.ids.length > 1 ? " (Doppelstunde)" : ""}${stAlt(x).length ? " · hat schon Lehrstoff" : ""}</option>`).join("")}</select></label>
        <label class="wu-adr">Lehrstoff<textarea id="st-text" rows="3" maxlength="1000" placeholder="Was war Inhalt der Stunde? Bitte keine Namen von Schüler:innen.">${esc(st.text)}</textarea></label>
        ${alt.length ? `<p class="note">Steht bisher in WebUntis: „${esc(alt.join("“ / „"))}“. Dein Text ersetzt das.</p>` : ""}
        ${st.meldung ? `<p class="note wu-hinweis">${esc(st.meldung)}</p>` : ""}${sperre ? `<p class="note wu-hinweis">${esc(sperre)}</p>` : ""}
        <div class="actions"><button class="btn primary small" id="st-vor"${sperre ? " disabled" : ""}>Vorschau</button><span class="note">Noch wird nichts eingetragen.</span></div>`;
    } else if (st.lage === "vorschau" || st.lage === "senden") {
      h += `<p class="note">Das wird in WebUntis eingetragen:</p><dl class="wu-vorschau"><dt>Stunde</dt><dd>heute, ${esc(stName(s))}${s.ids.length > 1 ? " (beide Stunden der Doppelstunde)" : ""}</dd><dt>Lehrstoff</dt><dd class="is-mailtext">${esc(st.text)}</dd>${alt.length ? `<dt>Ersetzt</dt><dd>„${esc(alt.join("“ / „"))}“</dd>` : ""}</dl>
        <div class="actions"><button class="btn primary small" id="st-los"${st.lage === "senden" ? " disabled" : ""}>${st.lage === "senden" ? "Wird eingetragen …" : "Jetzt in WebUntis eintragen"}</button><button class="btn ghost small" id="st-zurueck"${st.lage === "senden" ? " disabled" : ""}>Zurück</button></div>`;
    } else if (st.lage === "fertig") h += `<p class="note wu-ok">${esc(st.meldung)}</p><div class="actions"><button class="btn ghost small" id="st-nochmal">Ändern</button></div>`;
    f.innerHTML = h;
    const k = (id, fn, ev) => { const b = f.querySelector(id); if (b) b.addEventListener(ev || "click", fn); };
    k("#st-zu", () => { st = null; stoffZeichnen(); });
    k("#st-wahl", e => { st.wahl = +e.target.value; st.meldung = ""; if (!st.text.trim()) st.text = stAlt(stStd())[0] || ""; stoffZeichnen(); }, "change");
    k("#st-text", e => { st.text = e.target.value; store.set(stSchluessel(), st.text); }, "input");
    k("#st-vor", () => { st.text = st.text.trim(); if (!st.text) { st.meldung = "Bitte zuerst den Lehrstoff eingeben."; stoffZeichnen(); return; } st.meldung = ""; st.lage = "vorschau"; stoffZeichnen(); });
    k("#st-zurueck", () => { st.lage = "bearbeiten"; stoffZeichnen(); });
    k("#st-nochmal", () => stoffOeffnen());
    k("#st-los", async () => {
      if (st.lage !== "vorschau") return;
      st.lage = "senden"; stoffZeichnen();
      let r; try { r = await chrome.runtime.sendMessage({ cmd: "wu-stoff", op: "schreiben", host: await host(), ids: s.ids, text: st.text }); } catch (e) { r = { ok: false, fehler: "Der Helfer antwortet nicht. Bitte in WebUntis nachsehen, ob der Eintrag angekommen ist." }; }
      if (!st) return;
      if (r && r.ok) { st.lage = "fertig"; st.meldung = r.stimmt ? `Eingetragen und in WebUntis nachgelesen: ${stName(s)}.` : "WebUntis hat den Eintrag angenommen, zeigt aber einen anderen Text. Bitte in WebUntis nachsehen."; store.set(stSchluessel(), ""); if (an().includes("offen")) holen(); }
      else { st.lage = "bearbeiten"; st.meldung = (r && r.fehler) || "Der Eintrag hat nicht geklappt."; }
      stoffZeichnen();
    });
  }
  /* ---- Abwesende aus der Live-Beobachtung im WebUntis-Klassenbuch eintragen (ab 0.39) ----
     Wer in der Live-Beobachtung als krank oder fehlt markiert ist. Vorschau, dann öffnet der Helfer das Klassenbuch der Stunde und trägt ein. */
  const abwAn = () => (store.get("wu-schreiben", {}) || {}).abw === true;
  let ab = null;   // { lage: "laden"|"bearbeiten"|"vorschau"|"senden"|"fertig"|"fehler", stunden, wahl, meldung, erg }
  const abListe = () => { const r = stGruppe(); if (!r) return []; return [...new Set((r.eintraege || []).filter(e => e.kat === "A" && e.st !== "spät").map(e => e.k))].map(k => { const n = (r.namen || {})[k] || {}; return { k, vor: n.vor || "", nach: n.nach || "" }; }); };
  const abWer = x => { const r = stGruppe(); return esc(x.k) + (r && r.namenZeigen && (x.vor || x.nach) ? ` <span class="wu-raum">${esc([x.vor, x.nach].filter(Boolean).join(" "))}</span>` : ""); };
  function abwKnopf() {
    if (!raster) return;
    const kopf = raster.querySelector(".r-kopf"), da = raster.querySelector("#r-abw"), ende = kopf && kopf.querySelector("#r-ende");
    if (!abwAn() || !ende) { if (da) da.remove(); const f = raster.querySelector("#r-abw-feld"); if (f) f.remove(); return; }
    if (!da) { const b = document.createElement("button"); b.className = "btn ghost small"; b.id = "r-abw"; b.textContent = "Abwesende"; b.title = "Als krank oder fehlt Markierte im WebUntis-Klassenbuch eintragen (mit Vorschau)"; b.addEventListener("click", () => { if (ab) { ab = null; abwZeichnen(); } else abwOeffnen(); }); kopf.insertBefore(b, ende); }
    if (ab) abwZeichnen();
  }
  async function abwOeffnen() {
    ab = { lage: "laden", stunden: null, wahl: 0, meldung: "", erg: null }; abwZeichnen();
    let r; try { const o = await host(); r = o ? await chrome.runtime.sendMessage({ cmd: "wu-stoff", op: "lesen", host: o }) : { ok: false, fehler: "Die WebUntis-Adresse deiner Schule fehlt noch (Einrichtung & Daten)." }; } catch (e) { r = { ok: false, fehler: "Der Helfer antwortet nicht. Bitte die Seite neu laden." }; }
    if (!ab) return;
    if (!r || !r.ok) { ab.lage = "fehler"; ab.meldung = (r && r.fehler) || "WebUntis konnte nicht gelesen werden."; abwZeichnen(); return; }
    ab.stunden = r.stunden || [];
    if (!ab.stunden.length) { ab.lage = "fehler"; ab.meldung = "Für heute steht in WebUntis keine Stunde von dir."; abwZeichnen(); return; }
    const g = stGruppe(), jetzt = (g && g.zeit) || hhmm(new Date());
    let w = ab.stunden.findIndex(x => x.von <= jetzt && jetzt < x.bis);
    if (w < 0) { w = 0; ab.stunden.forEach((x, i) => { if (x.von <= jetzt) w = i; }); }
    ab.wahl = w; ab.lage = "bearbeiten"; abwZeichnen();
  }
  function abwZeichnen() {
    if (!raster) return;
    let f = raster.querySelector("#r-abw-feld");
    if (!ab) { if (f) f.remove(); return; }
    const kopf = raster.querySelector(".r-kopf"); if (!kopf) return;
    if (!f) { f = document.createElement("div"); f.id = "r-abw-feld"; f.className = "wu-stoff"; kopf.insertAdjacentElement("afterend", f); }
    const s = ab.stunden ? ab.stunden[ab.wahl] : null, alle = abListe(), mit = alle.filter(x => x.vor && x.nach), ohne = alle.filter(x => !(x.vor && x.nach));
    let h = `<div class="nx-kopf"><h3>Abwesende für WebUntis</h3><span class="sp"></span><button class="linkbtn" id="ab-zu">Schließen</button></div>`;
    if (ab.lage === "laden") h += `<p class="note">Deine Stunden von heute werden aus WebUntis gelesen …</p>`;
    else if (ab.lage === "fehler") h += `<p class="note wu-hinweis">${esc(ab.meldung)}</p>`;
    else if (ab.lage === "bearbeiten" || ab.lage === "vorschau" || ab.lage === "senden") {
      const vor = ab.lage !== "bearbeiten", laeuft = ab.lage === "senden";
      h += vor ? `<p class="note">Das wird in WebUntis eingetragen:</p>` : "";
      h += `<dl class="wu-vorschau"><dt>Stunde</dt><dd>${vor ? "heute, " + esc(stName(s)) : `<select id="ab-wahl">${ab.stunden.map((x, i) => `<option value="${i}"${i === ab.wahl ? " selected" : ""}>${esc(stName(x))}${x.ids.length > 1 ? " (Doppelstunde)" : ""}</option>`).join("")}</select>`}</dd>
        <dt>Abwesend</dt><dd>${mit.length ? mit.map(abWer).join(", ") : `<span class="note">Niemand. Markiere in der Liste „krank“ oder „fehlt“.</span>`}</dd>
        ${ohne.length ? `<dt>Nicht dabei</dt><dd>${ohne.map(abWer).join(", ")} <span class="note">(kein Name in der Kürzelliste, bitte selbst eintragen)</span></dd>` : ""}</dl>
        <p class="note">${vor ? "WebUntis öffnet sich mit dem Klassenbuch dieser Stunde in einem neuen Tab. Wer dort schon abwesend ist, bleibt unverändert. Der Grund bleibt offen." : "Verspätungen und Gründe überträgt der Helfer nicht. Die Namen werden nur in diesem Browser mit der Schülerliste von WebUntis verglichen."}</p>
        ${ab.meldung ? `<p class="note wu-hinweis">${esc(ab.meldung)}</p>` : ""}
        <div class="actions">${vor ? `<button class="btn primary small" id="ab-los"${laeuft ? " disabled" : ""}>${laeuft ? "Wird eingetragen …" : "Jetzt in WebUntis eintragen"}</button><button class="btn ghost small" id="ab-zurueck"${laeuft ? " disabled" : ""}>Zurück</button>` : `<button class="btn primary small" id="ab-vor"${mit.length ? "" : " disabled"}>Vorschau</button><span class="note">Noch wird nichts eingetragen.</span>`}</div>`;
    } else if (ab.lage === "fertig") {
      const e = ab.erg || {}, li = (t, l) => l && l.length ? `<dt>${t}</dt><dd>${l.map(k => abWer(alle.find(x => x.k === k) || { k })).join(", ")}</dd>` : "";
      h += `<dl class="wu-vorschau">${li("Eingetragen", e.eingetragen)}${li("War schon abwesend", e.schon)}${li("Nicht gefunden", e.unbekannt)}</dl>
        <p class="note${e.bestaetigt ? "" : " wu-hinweis"}">${e.bestaetigt ? "WebUntis führt die Eingetragenen jetzt als abwesend." : "WebUntis hat den Eintrag nicht sichtbar bestätigt. Bitte im geöffneten Tab nachsehen."}${e.unbekannt && e.unbekannt.length ? " Nicht Gefundene bitte im geöffneten Klassenbuch selbst eintragen (Name weicht ab oder Kind gehört nicht zu dieser Stunde)." : ""}</p>`;
    }
    f.innerHTML = h;
    const k = (id, fn, ev) => { const b = f.querySelector(id); if (b) b.addEventListener(ev || "click", fn); };
    k("#ab-zu", () => { ab = null; abwZeichnen(); });
    k("#ab-wahl", e => { ab.wahl = +e.target.value; ab.meldung = ""; }, "change");
    k("#ab-vor", () => { ab.meldung = ""; ab.lage = "vorschau"; abwZeichnen(); });
    k("#ab-zurueck", () => { ab.lage = "bearbeiten"; abwZeichnen(); });
    k("#ab-los", async () => {
      if (ab.lage !== "vorschau") return;
      const kinder = abListe().filter(x => x.vor && x.nach); if (!kinder.length) { ab.lage = "bearbeiten"; abwZeichnen(); return; }
      ab.lage = "senden"; abwZeichnen();
      let r; try { r = await chrome.runtime.sendMessage({ cmd: "wu-abw", host: await host(), ids: s.ids, kinder }); } catch (e) { r = { ok: false, fehler: "Der Helfer antwortet nicht. Bitte in WebUntis nachsehen, ob etwas eingetragen wurde." }; }
      if (!ab) return;
      if (r && r.ok) { ab.lage = "fertig"; ab.erg = r; if (an().includes("offen")) holen(); }
      else { ab.lage = "bearbeiten"; ab.meldung = (r && r.fehler) || "Der Eintrag hat nicht geklappt."; }
      abwZeichnen();
    });
  }
  /* ---- Verspätung sofort eintragen (ab 0.39, Pauls Wunsch 25.11.): ohne Vorschau, in der laufenden Stunde ---- */
  const spaetAn = () => (store.get("wu-schreiben", {}) || {}).spaet === true;
  let sp = [];   // Meldungen dieser Stunde: { k, lage: "laeuft"|"ok"|"offen"|"fehler", text }
  function spaetZeichnen() {
    if (!raster) return;
    let f = raster.querySelector("#r-spaet-feld");
    const kopf = raster.querySelector(".r-kopf");
    if (!sp.length || !kopf) { if (f) f.remove(); return; }
    if (!f) { f = document.createElement("div"); f.id = "r-spaet-feld"; f.className = "wu-stoff wu-spaet"; kopf.insertAdjacentElement("afterend", f); }
    f.innerHTML = sp.slice(-4).map(x => `<p class="note${x.lage === "fehler" || x.lage === "offen" ? " wu-hinweis" : ""}"><b>${esc(x.k)}</b> ${esc(x.text)}</p>`).join("") + `<button class="linkbtn" id="sp-zu">Ausblenden</button>`;
    f.querySelector("#sp-zu").addEventListener("click", () => { sp = []; spaetZeichnen(); });
  }
  async function spaetSofort(k) {
    if (!spaetAn()) return;
    const r = stGruppe(), n = (r && r.namen && r.namen[k]) || {}, m = { k, lage: "laeuft", text: "Verspätung wird in WebUntis eingetragen …" };
    sp.push(m); spaetZeichnen();
    if (!n.vor || !n.nach) { m.lage = "fehler"; m.text = "hat keinen Namen in der Kürzelliste. Verspätung bitte selbst in WebUntis eintragen."; spaetZeichnen(); return; }
    let a; try { const o = await host(); a = o ? await chrome.runtime.sendMessage({ cmd: "wu-abw", op: "spaet", host: o, kinder: [{ k, vor: n.vor, nach: n.nach }] }) : { ok: false, fehler: "Die WebUntis-Adresse deiner Schule fehlt noch (Einrichtung & Daten)." }; } catch (e) { a = { ok: false, fehler: "Der Helfer antwortet nicht. Bitte in WebUntis nachsehen." }; }
    if (!a || !a.ok) { m.lage = "fehler"; m.text = ((a && a.fehler) || "Der Eintrag hat nicht geklappt.") + " Nicht eingetragen."; }
    else if (a.unbekannt && a.unbekannt.length) { m.lage = "fehler"; m.text = "wurde in der Schülerliste dieser Stunde nicht gefunden. Verspätung bitte im geöffneten Klassenbuch selbst eintragen."; }
    else if (a.bestaetigt) { m.lage = "ok"; m.text = "Verspätung in WebUntis eingetragen (" + hhmm(new Date()) + " Uhr)."; }
    else { m.lage = "offen"; m.text = "Verspätung an WebUntis gesendet, aber nicht sichtbar bestätigt. Bitte im geöffneten Klassenbuch-Tab nachsehen."; }
    spaetZeichnen();
  }
  if (raster) new MutationObserver(() => { const r = stGruppe(); if (!r || raster.hidden) { st = null; ab = null; sp = []; return; } stoffKnopf(); abwKnopf(); if (sp.length && !raster.querySelector("#r-spaet-feld")) spaetZeichnen(); }).observe(raster, { childList: true });

  einstZeichnen(); zeichnen();
  if (an().length) holen();
  // Nach einer Pause (Tab war im Hintergrund) neu lesen, höchstens alle 10 Minuten
  document.addEventListener("visibilitychange", () => { if (!document.hidden && an().length && !laeuft && (!stand || Date.now() - stand.stand > 6e5)) holen(); });
  /* ---- Prüfungen für den Wochenplaner, mit Hinweisen auf Überschneidungen (ab 0.44) ----
     Geprüft wird nur, was WebUntis für deine Prüfungen liefert, und was in deinen Kalendern steht:
     zwei Prüfungen einer Klasse am selben Tag, mehr als drei in einer Woche, zeitgleiche Prüfungen, Prüfung während eines Kalendertermins. */
  const ausIserv = () => !!pruefStand && pruefStand.iserv;
  const klKurz = k => typeof wuKlKurz === "function" ? wuKlKurz(k) : k;
  // Im Klausurplan stehen alle Klassen der Schule: nur die der eigenen Lerngruppen behalten („10d-inf“ → 10d, „10-mathe-e“ → ganzer Jahrgang)
  function meineKlassen(klassen) {
    const g = ((typeof ordner !== "undefined" && ordner.gruppen) || []).map(x => String(x.id).match(/^(\d{1,2})([a-z])?(?![a-z])/i)).filter(Boolean);
    if (!g.length || !klassen) return klassen || "alle";
    return klassen.split(", ").filter(k => { const m = k.match(/^(\d{1,2})\s*([a-z]?)/i); return !m || g.some(x => x[1] === m[1] && (!x[2] || !m[2] || x[2].toLowerCase() === m[2].toLowerCase())); }).join(", ");
  }
  const pruefListe = () => {
    const l = an().includes("pruefungen") && pruefStand ? pruefStand.liste : [];
    return ausIserv() ? l.map(x => Object.assign({}, x, { klassen: meineKlassen(x.klassen) })).filter(x => x.klassen).map(x => x.klassen === "alle" ? Object.assign(x, { klassen: "" }) : x) : l;
  };
  const pruefKl = x => String(x.klassen || "").split(",").map(k => k.trim()).filter(Boolean);
  const pruefMo = iso => { const d = new Date(iso + "T12:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoTag(d); };
  // Die Bezeichnung aus dem Klausurplan ist Freitext und kann in stundenplan.md stehen: wie Kalendertitel ohne Namen
  const pruefFrei = x => typeof titelSicher === "function" ? titelSicher(x.name) : x.name;
  const pruefKurz = x => [x.art, x.fach].filter(Boolean).join(" ");
  const pruefName = x => !x.fach && x.name ? [pruefFrei(x), klKurz(x.klassen)].filter(Boolean).join(" ") : [pruefKurz(x), x.klassen].filter(Boolean).join(" ") || "Prüfung";
  const pruefAuch = x => !x.fach && x.name ? pruefFrei(x) : pruefKurz(x) || "eine Prüfung";
  const schneidet = (a1, a2, b1, b2) => a1 && a2 && b1 && b2 && a1 < b2 && b1 < a2;
  // Wie viele Arbeiten ein Kind höchstens schreibt: Zeitgleiche (E- und G-Kurs, verschiedene WPK) zählen einmal
  function zeiten(liste) {
    const s = liste.slice().sort((a, b) => (a.tag + a.von).localeCompare(b.tag + b.von)); let n = 0, v = null;
    for (const x of s) { if (v && v.tag === x.tag && schneidet(v.von, v.bis, x.von, x.bis)) { if (x.bis > v.bis) v = { ...v, bis: x.bis }; continue; } n++; v = x; }
    return n;
  }
  // Für den Kasten auf „Heute“: ab heute, sechs Wochen
  const pruefBald = () => { const h = heuteIso(), b = isoTag(new Date(Date.now() + 42 * 864e5)); return pruefMitHinweisen().filter(x => x.tag >= h && x.tag <= b); };
  /* ---- Klassenarbeiten in der Wochenansicht (ab 0.65) ---- */
  const klasseVon = id => { const m = String(id || "").match(/^(\d{1,2})([a-z])(?![a-z])/i); return m ? m[1] + m[2].toLowerCase() : ""; };
  const eigeneKlasse = () => { try { const g = window.saKlasse && saKlasse.meine(); return g ? klasseVon(g.id) : ""; } catch (e) { return ""; } };   // noch keine Klasse festgelegt
  const wort = k => { const j = String(k || "").match(/\d{1,2}/); return j && +j[0] >= 11 ? "Klausur" : "Klassenarbeit"; };
  const betrifft = (x, k) => !x.klassen || pruefKl(x).some(y => y.toLowerCase().replace(/\s+/g, "") === k);
  const klausuren = iso => { const k = eigeneKlasse(); return pruefMitHinweisen().filter(x => x.tag === iso).map(x => ({ von: x.von, bis: x.bis, titel: pruefAuch(x), roh: x.name, klassen: x.klassen ? klKurz(x.klassen) : "alle Klassen", art: ausIserv() || !x.art ? wort(x.klassen) : x.art, raum: x.raeume, meine: !!k && betrifft(x, k), hinweise: x.hinweise.slice() })); };
  // Zusammenfassung einer Woche: deine Klasse immer, andere Klassen deiner Lerngruppen nur bei mehr als drei Arbeiten oder zwei am selben Tag
  function klausurWoche(tage) {
    const l = pruefListe().filter(x => tage.includes(x.tag)), eigen = eigeneKlasse(), kl = [...new Set(l.flatMap(pruefKl).map(k => k.toLowerCase().replace(/\s+/g, "")))];
    if (eigen && !kl.includes(eigen) && l.some(x => !x.klassen)) kl.push(eigen);
    const zl = kl.map(k => { const m = l.filter(x => betrifft(x, k)).sort((a, b) => (a.tag + a.von).localeCompare(b.tag + b.von)), doppelt = [...new Set(m.map(x => x.tag))].filter(t => zeiten(m.filter(x => x.tag === t)) > 1), n = zeiten(m); return { k, n, m, doppelt, warn: n > 3 || doppelt.length > 0 }; }).filter(z => z.k === eigen || z.warn);
    const gleich = {}; zl.forEach(z => { const s = z.m.map(x => x.tag + x.von + x.name).join("|"); (gleich[s] = gleich[s] || { ...z, ks: [] }).ks.push(z.k); });
    return Object.values(gleich).sort((a, b) => b.ks.includes(eigen) - a.ks.includes(eigen)).map(z => ({ klassen: klKurz(z.ks.sort((a, b) => a.localeCompare(b, "de", { numeric: true })).join(", ")), wort: wort(z.ks[0]), n: z.n, warn: z.warn, viele: z.n > 3, doppelt: z.doppelt, liste: z.m.map(x => ({ tag: x.tag, titel: pruefAuch(x) })) }));
  }
  function pruefMitHinweisen() {
    const l = pruefListe().slice().sort((a, b) => (a.tag + a.von).localeCompare(b.tag + b.von)).map(x => Object.assign({}, x, { hinweise: [] }));
    const jeWoche = {};
    l.forEach((x, i) => {
      for (const k of pruefKl(x)) { const s = pruefMo(x.tag) + "|" + k; (jeWoche[s] = jeWoche[s] || []).push(i); }
      l.forEach((y, j) => {
        if (j <= i || y.tag !== x.tag) return;
        const gem = pruefKl(x).filter(k => pruefKl(y).includes(k));
        // Im Klausurplan stehen auch fremde Arbeiten: Zeitgleich sind dort Kurse einer Schiene (E- und G-Kurs) oder andere Klassen, keine Überschneidung
        if (schneidet(x.von, x.bis, y.von, y.bis)) { if (ausIserv()) return; x.hinweise.push(`zeitgleich mit ${pruefName(y)} (${y.von})`); y.hinweise.push(`zeitgleich mit ${pruefName(x)} (${x.von})`); }
        else if (gem.length) { x.hinweise.push(`${klKurz(gem.join(", "))} schreibt am selben Tag auch ${pruefAuch(y)}`); y.hinweise.push(`${klKurz(gem.join(", "))} schreibt am selben Tag auch ${pruefAuch(x)}`); }
      });
      // Kalendertermine mit Uhrzeit am selben Tag (aus den eingebundenen Kalendern der Startseite). Der Klausurplan ist in IServ zugleich
      // ein Kalender: Derselbe Eintrag dort ist keine Überschneidung.
      try { if (typeof termineAm === "function") for (const t of termineAm(x.tag).filter(t => t.art === "kal" && !t.weg && t.zeit && t.bis && !(x.name && String(t.titel).includes(x.name)))) if (schneidet(x.von, x.bis, t.zeit, t.bis)) x.hinweise.push(`überschneidet sich mit dem Termin „${typeof titelSicher === "function" ? titelSicher(t.titel) : "Termin"}“ (${t.zeit} bis ${t.bis})`); } catch (e) {}
    });
    // Mehr als drei Prüfungen in einer Woche: Klassen mit derselben Zahl in einem Satz
    l.forEach(x => {
      const nachZahl = {};
      for (const k of pruefKl(x)) { const n = zeiten(jeWoche[pruefMo(x.tag) + "|" + k].map(i => l[i])); if (n > 3) (nachZahl[n] = nachZahl[n] || []).push(k); }
      for (const [n, ks] of Object.entries(nachZahl)) x.hinweise.push(`${n} Prüfungen in dieser Woche für ${klKurz(ks.join(", "))}`);
    });
    return l;
  }
  /* Für „Woche planen“ und planung/stundenplan.md (start-a.js): Prüfungen eines Tages als Textzeilen, Hinweise getrennt */
  const pruefungen = iso => pruefMitHinweisen().filter(x => x.tag === iso).map(x => ({ text: `${x.von}${x.bis ? "–" + x.bis : ""} ${pruefName(x)}${x.raeume ? " (" + x.raeume + ")" : ""}${x.anzahl != null ? ", " + x.anzahl + " Arbeiten" : ""}`, hinweise: x.hinweise.slice() }));

  /* Für die Wochenansicht (start-a.js): Änderungen eines Tages, Doppelstunden zusammengefasst. Leer, solange der Bereich aus ist. */
  const aenderungen = iso => !an().includes("plan") || !stand || !stand.daten || !stand.daten.plan ? []
    : planZeilen(stand.daten.plan.filter(x => x.tag === iso), true).map(x => ({ von: x.von, bis: x.bis, fach: x.fach, was: planWas(x), marke: planArt(x)[0], aus: /^CANCELL?ED$/i.test(x.status), raum: x.raum, raumAlt: x.raumAlt, text: x.text }));
  window.saUntis = { holen, teile: TEILE, host, neuZeichnen: () => { einstZeichnen(); zeichnen(); }, aenderungen, pruefungen, klausuren, klausurWoche, spaetSofort, _test: { planArt, planWas, planZeilen, planWechsel } };
})();
