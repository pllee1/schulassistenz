/* Schulassistenz-Helfer · Nach der Anmeldung in LEB-online von allein weiter (ab 0.66.1)
   Läuft nur, wenn die Lehrkraft auf der Startseite „In LEB-online öffnen“ geklickt hat und dort noch angemeldet werden muss (leb-bg.js).
   Meldet dem Hintergrund nur, ob die Seite ein Passwortfeld hat und welche Sitzungsnummer der Tab gerade benutzt. Liest keine Eingaben. */
(async () => {
  if (window.top !== window) return;
  const passwort = !!document.querySelector('input[type="password"]'), treffer = document.documentElement.innerHTML.match(/[?&](?:amp;)?sid=([\w-]{10,200})/);
  let r = null;
  try { r = await chrome.runtime.sendMessage({ cmd: "leb-weiter", origin: location.origin, pfad: location.pathname, passwort, sid: new URL(location.href).searchParams.get("sid") || (treffer ? treffer[1] : "") }); } catch (e) { return; }   // Helfer gerade neu geladen: Die Startseite hilft beim nächsten Klick weiter
  const alt = document.getElementById("sa-leb-weiter"); if (alt) alt.remove();
  if (!r || !r.hinweis) return;
  const box = document.createElement("div"); box.id = "sa-leb-weiter";
  box.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:2147483646;max-width:min(340px,calc(100vw - 28px))";
  const s = box.attachShadow({ mode: "closed" });
  s.innerHTML = `<style>
    :host{all:initial}
    .k{font:14px/1.45 system-ui,"Segoe UI",sans-serif;color:#efe8da;background:#22201d;border:1px solid #8fb3e8;border-radius:12px;padding:12px 14px;box-shadow:0 6px 24px rgba(0,0,0,.45);overflow-wrap:anywhere;color-scheme:dark}
    b{display:block;margin:0 0 4px} p{margin:0 0 10px}
    button{font:inherit;font-size:13px;min-height:30px;border-radius:8px;border:1px solid #6b645a;background:#191816;color:#efe8da;padding:4px 10px;cursor:pointer}
    button:focus-visible{outline:2px solid #8fb3e8;outline-offset:2px}
  </style><div class="k" role="status"><b>Schulassistenz</b><p></p><button type="button" title="LEB-online bleibt nach der Anmeldung auf seiner eigenen Startseite">Nicht weiterleiten</button></div>`;
  s.querySelector("p").textContent = r.hinweis;
  s.querySelector("button").addEventListener("click", () => { box.remove(); chrome.runtime.sendMessage({ cmd: "leb-weiter-ende" }).catch(() => { /* Helfer neu geladen: Das Ziel ist dann ohnehin vergessen */ }); });
  document.documentElement.appendChild(box);
})();
