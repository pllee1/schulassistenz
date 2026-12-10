/* Schulassistenz-Helfer · Adressen erkennen und Einrichtung begleiten (ab 0.58)
   Läuft auf IServ-, WebUntis- und LEB-online-Seiten (nur im Hauptfenster).
   1. Merkt sich die Adresse der Seite (nur den Anfang, z. B. https://schule.de) und ob man angemeldet scheint. Nichts vom Inhalt.
      Die Startseite fragt danach einmal „Ist das deine Schule?“; erst dann gilt die Adresse.
   2. Läuft gerade die geführte Einrichtung, zeigt ein kleiner Hinweis unten rechts, was hier zu tun ist, und führt zurück.
      Zuklappbar, verdeckt keine Knöpfe der Seite (Platz am Rand), Stil im Shadow DOM (Checkliste 21). */
(function () {
  if (window.top !== window || window.__saEinrFinder) return; window.__saEinrFinder = true;
  const host = location.hostname, pfad = location.pathname;
  const typ = /\.webuntis\.com$/i.test(host) ? "webuntis" : /^\/iserv(\/|$)/.test(pfad) ? "iserv" : /^\/(lernstandskontrolle|klassenbewertungen|zeugnisse|ile)\//.test(pfad) ? "leb" : "";
  if (!typ || location.protocol !== "https:") return;
  const NAME = { iserv: "IServ", webuntis: "WebUntis", leb: "LEB-online" }[typ];

  // Anmeldeseite? Ein Passwortfeld oder eine typische Anmelde-Adresse heißt: noch nicht angemeldet.
  const anmeldeseite = () => !!document.querySelector("input[type=password]") || /\/(login|auth)(\/|$|\?)/i.test(pfad) || (typ === "webuntis" && /login/i.test(location.hash));
  function melden() {
    try { chrome.runtime.sendMessage({ cmd: "einr-seite", typ, origin: location.origin, angemeldet: !anmeldeseite() }); } catch (e) { /* Helfer wurde neu geladen: nichts zu tun */ }
  }
  melden();
  // WebUntis baut die Seite erst nach der Anmeldung um; einmal später nachsehen
  setTimeout(melden, 4000);

  let box = null;
  async function hinweis() {
    let d = {};
    try { d = await chrome.storage.local.get(["saEinrTour", "saAdressen"]); } catch (e) { return; }
    const tour = d.saEinrTour;
    if (!tour || !tour.an || Date.now() - (tour.zeit || 0) > 6 * 3600e3 || (tour.zu || []).includes(typ)) { if (box) { box.remove(); box = null; } return; }
    const ang = !anmeldeseite();
    const text = ang
      ? `Du bist bei ${NAME} angemeldet. Der Helfer hat sich die Adresse ${location.origin} gemerkt. Du kannst zur Einrichtung zurück.`
      : `Melde dich hier wie gewohnt bei ${NAME} an (Benutzername und Passwort). Der Helfer merkt sich nur die Adresse, nie dein Passwort.`;
    if (!box) {
      box = document.createElement("div"); box.id = "sa-einr-hinweis";
      box.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:2147483646;max-width:min(340px,calc(100vw - 28px))";
      box.attachShadow({ mode: "open" });
      document.documentElement.appendChild(box);
    }
    const zu = !!tour.klein;
    box.shadowRoot.innerHTML = `<style>
      :host{all:initial}
      .k{font:14px/1.45 system-ui,"Segoe UI",sans-serif;color:#e6ebf2;background:#19212c;border:1px solid #7fb0f0;border-radius:12px;padding:12px 14px;box-shadow:0 6px 24px rgba(0,0,0,.45);overflow-wrap:anywhere;color-scheme:dark}
      .t{display:flex;align-items:center;gap:8px;font-weight:600;margin:0 0 6px}
      .t span{flex:1}
      .s{font-size:12px;color:#9aa5b5;font-weight:400}
      p{margin:0 0 10px}
      .ok{color:#6fcf97}
      button{font:inherit;font-size:13px;min-height:30px;min-width:30px;border-radius:8px;border:1px solid #2a3544;background:#11161e;color:#e6ebf2;padding:4px 10px;cursor:pointer}
      button.p{background:#7fb0f0;border-color:#7fb0f0;color:#0b1220;font-weight:600}
      button:focus-visible{outline:2px solid #7fb0f0;outline-offset:2px}
      .r{display:flex;gap:8px;flex-wrap:wrap}
      @media (prefers-reduced-motion:no-preference){.k{animation:ein .18s ease-out}@keyframes ein{from{opacity:0;transform:translateY(6px)}}}
    </style>
    <div class="k" role="status" aria-live="polite">
      <div class="t"><span>Schulassistenz · Einrichtung <span class="s">Schritt 2 von 5</span></span>
        <button id="klein" aria-expanded="${!zu}" title="${zu ? "Hinweis aufklappen" : "Hinweis zuklappen"}" aria-label="${zu ? "Hinweis aufklappen" : "Hinweis zuklappen"}">${zu ? "▴" : "▾"}</button>
        <button id="weg" title="Hinweis auf dieser Seite nicht mehr zeigen" aria-label="Hinweis schließen">✕</button></div>
      ${zu ? "" : `<p>${ang ? '<b class="ok">✓ Angemeldet.</b> ' : ""}${text.replace(/[<>&]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]))}</p>
      <div class="r"><button class="p" id="zurueck">Zurück zur Einrichtung</button></div>`}
    </div>`;
    const r = box.shadowRoot;
    r.getElementById("weg").addEventListener("click", async () => { const t = (await chrome.storage.local.get("saEinrTour")).saEinrTour || {}; t.zu = [...new Set([...(t.zu || []), typ])]; chrome.storage.local.set({ saEinrTour: t }); });
    r.getElementById("klein").addEventListener("click", async () => { const t = (await chrome.storage.local.get("saEinrTour")).saEinrTour || {}; t.klein = !t.klein; chrome.storage.local.set({ saEinrTour: t }); });
    const z = r.getElementById("zurueck"); if (z) z.addEventListener("click", () => { melden(); chrome.runtime.sendMessage({ cmd: "startseite", hash: "einrichten" }); });
    ecke();
  }
  // Ecke wählen, in der kein Knopf, Link oder Eingabefeld der Seite liegt (Checkliste 21: nichts verdecken)
  const ECKEN = [{ right: "14px", bottom: "14px" }, { left: "14px", bottom: "14px" }, { right: "14px", top: "14px" }, { left: "14px", top: "14px" }];
  function ecke() {
    if (!box) return;
    const frei = e => {
      Object.assign(box.style, { left: "", right: "", top: "", bottom: "" }, e);
      const r = box.getBoundingClientRect(); box.style.visibility = "hidden";
      let ok = true;
      for (let x = r.left + 4; x < r.right && ok; x += 24) for (let y = r.top + 4; y < r.bottom && ok; y += 18) {
        // eigene Kästen des Helfers (id sa-…) zählen nicht
        const el = document.elementsFromPoint(x, y).find(e => e !== box && !e.closest("[id^='sa-']") && e !== document.documentElement && e !== document.body);
        if (el && el.closest("a,button,input,select,textarea,[role=button],[onclick]")) ok = false;
      }
      box.style.visibility = ""; return ok;
    };
    for (const e of ECKEN) if (frei(e)) return;
    Object.assign(box.style, { left: "", right: "", top: "", bottom: "" }, ECKEN[0]);   // überall etwas: unten rechts, zuklappbar
  }
  window.addEventListener("resize", () => ecke());
  hinweis();
  setTimeout(hinweis, 4200);
  try { chrome.storage.onChanged.addListener((c, bereich) => { if (bereich === "local" && c.saEinrTour) hinweis(); }); } catch (e) { /* ohne Erweiterung */ }
})();
