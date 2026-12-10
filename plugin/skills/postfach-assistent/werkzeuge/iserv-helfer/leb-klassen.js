/* Schulassistenz-Helfer · eigene Klasse aus LEB-online merken (ab 0.57, Aufbau am echten LEB geprüft 10.12.)
   Klassenbewertungen (/klassenbewertungen/index.php) listet nur die Klassen, in denen du Klassenlehrkraft bzw. Tutor bist:
   je Klasse eine Zeile tr[onclick*="reihen_klick"] mit den Zellen Schuljahr | Jahrgang | Klasse | Klassenlehrer 1–3.
   Der Helfer setzt Jahrgang und Klasse zu „10d“ zusammen und merkt sich nur das in chrome.storage.local saLebKlassen.
   Die Klassenlehrer-Spalten (Namen) werden nicht gelesen. ILE PLUS › Klassen taugt nicht: dort steht die ganze Schule. */
(() => {
  if (window.__saLebKlassen) return; window.__saLebKlassen = true;
  const istLeb = async () => { if (/leb/i.test(location.hostname)) return true; try { const { saLebOrigin } = await chrome.storage.local.get("saLebOrigin"); return saLebOrigin === location.origin; } catch (e) { return false; } };
  if (!/\/klassenbewertungen\/(index\.php)?$/.test(location.pathname)) return;
  const text = el => (el && el.textContent || "").replace(/\s+/g, " ").trim();
  function lesen() {
    const zeilen = [...document.querySelectorAll('tr[onclick*="reihen_klick"]')]; if (!zeilen.length) return [];
    // Spalten über die Kopfzeile bestimmen (Kopf-Links „Jahrgang“ und „Klasse“), sonst Standard 1 und 2
    const tab = zeilen[0].closest("table");
    const kopf = tab && [...tab.querySelectorAll("tr")].find(tr => !tr.matches('[onclick*="reihen_klick"]') && /jahrgang/i.test(text(tr)));
    const zellen = kopf ? [...kopf.children] : [];
    let iJ = zellen.findIndex(c => /^jahrgang$/i.test(text(c))), iK = zellen.findIndex(c => /^klasse$/i.test(text(c)));
    if (iJ < 0 || iK < 0) { iJ = 1; iK = 2; }
    const gefunden = new Set();
    for (const tr of zeilen) {
      const c = tr.children, j = text(c[iJ]), k = text(c[iK]);
      if (/^\d{1,2}$/.test(j) && /^[a-z]$/i.test(k)) gefunden.add(j + k.toLowerCase());
      else { const m = k.match(/^(\d{1,2})\s?([a-z])$/i); if (m) gefunden.add(m[1] + m[2].toLowerCase()); }   // falls „10d“ in einer Zelle steht
    }
    return [...gefunden].sort((a, b) => a.localeCompare(b, "de", { numeric: true }));
  }
  async function merken() {
    const liste = lesen(); if (!liste.length) return;
    try { await chrome.storage.local.set({ saLebKlassen: { kb: liste, zeit: Date.now() } }); }
    catch (e) { console.warn("Schulassistenz LEB-Klassen:", e); }   // nur Vorschlag; ohne Speicher fragt die Startseite einfach nach
  }
  istLeb().then(ja => { if (ja) setTimeout(merken, 300); });
})();
