/* Schulassistenz-Helfer · eigene Klassen aus LEB-online merken (ab 0.57)
   In ILE PLUS › Klassen und unter Klassenbewertungen listet LEB-online nur die Klassen, für die du als Tutor bzw.
   Klassenleitung zuständig bist. Der Helfer merkt sich beim Öffnen dieser Seiten nur die Klassennamen (z. B. „10d“),
   keine Namen von Kindern, in chrome.storage.local saLebKlassen. Die Startseite schlägt damit „Meine Klasse“ vor. */
(() => {
  if (window.__saLebKlassen) return; window.__saLebKlassen = true;
  const istLeb = async () => { if (/leb/i.test(location.hostname)) return true; try { const { saLebOrigin } = await chrome.storage.local.get("saLebOrigin"); return saLebOrigin === location.origin; } catch (e) { return false; } };
  const P = location.pathname;
  const KLASSE = /^\s*(?:klasse\s+)?(\d{1,2})\s?([a-z])\s*$/i;
  // nur Übersichtsseiten: ILE PLUS (Liste der Klassen) und Klassenbewertungen (Auswahl der Klasse)
  const quelle = /\/ile\/(index\.php)?$/.test(P) ? "ile" : /\/klassenbewertungen\/(index\.php)?$/.test(P) ? "kb" : "";
  if (!quelle) return;
  function lesen() {
    const gefunden = new Set();
    // Links bzw. Auswahl-Einträge, deren Text nur eine Klasse ist („10d“, „Klasse 10d“); andere Texte werden nicht gelesen
    for (const a of document.querySelectorAll('a[href*="klassen_id="], option')) {
      const m = (a.textContent || "").match(KLASSE); if (m) gefunden.add(m[1] + m[2].toLowerCase());
    }
    return [...gefunden].sort((a, b) => a.localeCompare(b, "de", { numeric: true }));
  }
  async function merken() {
    const liste = lesen(); if (!liste.length) return;
    try {
      const { saLebKlassen = {} } = await chrome.storage.local.get("saLebKlassen");
      saLebKlassen[quelle] = liste; saLebKlassen.zeit = Date.now();
      await chrome.storage.local.set({ saLebKlassen });
    } catch (e) { console.warn("Schulassistenz LEB-Klassen:", e); }   // nur Vorschlag; ohne Speicher fragt die Startseite einfach nach
  }
  istLeb().then(ja => { if (ja) setTimeout(merken, 300); });
})();
