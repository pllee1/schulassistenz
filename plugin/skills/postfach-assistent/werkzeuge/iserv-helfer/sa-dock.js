/* Schulassistenz-Helfer · gemeinsamer Andock-Platz für alle eingeblendeten Kästen (ab 0.56, Checkliste Punkt 21)
   Kästen schweben nicht mehr über der Seite und verdecken keine Felder mehr. Sie sitzen angedockt daneben:
   - breites Fenster (ab 900 px) und mindestens ein Kasten offen → Spalte rechts, die Seite bekommt rechts so viel Rand;
   - schmales Fenster (Popup, Zoom) oder alle Kästen zugeklappt → Leiste oben, die Seite rutscht darunter.
   Ein Kasten meldet „zugeklappt“ über das Attribut data-zu="1" an seinem Host-Element.
   Nutzung: saDock.einhaengen(host) statt document.body.appendChild(host); host.remove() genügt zum Entfernen. */
(() => {
  if (window.saDock) return;
  let dock = null;
  const html = document.documentElement;
  const body = () => document.body || html;
  function frei() { html.style.removeProperty("margin-right"); body().style.removeProperty("padding-top"); }
  function anpassen() {
    if (!dock) return;
    const kaesten = [...dock.children];
    if (!dock.isConnected || !kaesten.length) { frei(); dock.style.display = "none"; return; }
    const offen = kaesten.some(h => h.dataset.zu !== "1");
    const seite = offen && window.innerWidth >= 900;
    dock.style.cssText = "all:initial;display:flex;flex-direction:column;position:fixed;z-index:2147483647;overflow:auto;background:#191816;box-shadow:0 0 0 1px #38342f;" +
      (seite ? "top:0;right:0;bottom:0;width:min(420px,38vw)" : "top:0;left:0;right:0;max-height:45vh");
    const r = dock.getBoundingClientRect();
    if (seite) { body().style.removeProperty("padding-top"); html.style.setProperty("margin-right", Math.ceil(r.width) + "px", "important"); }
    else { html.style.removeProperty("margin-right"); body().style.setProperty("padding-top", Math.ceil(r.height) + "px", "important"); }
  }
  function bauen() {
    if (dock && dock.isConnected) return dock;
    dock = document.createElement("div"); dock.id = "sa-dock"; dock.setAttribute("role", "complementary"); dock.setAttribute("aria-label", "Schulassistenz-Helfer");
    (document.body || html).appendChild(dock);
    try { new ResizeObserver(anpassen).observe(dock); } catch (e) { /* ohne ResizeObserver: Anpassen bei Fenstergröße und Änderungen */ }
    new MutationObserver(anpassen).observe(dock, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-zu"] });
    window.addEventListener("resize", anpassen);
    return dock;
  }
  window.saDock = {
    einhaengen(host) { host.style.cssText = "all:initial;display:block"; bauen().appendChild(host); anpassen(); return host; },
    zu(host, ja) { if (ja) host.dataset.zu = "1"; else delete host.dataset.zu; anpassen(); },
    anpassen,
  };
})();
