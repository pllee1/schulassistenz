// Beispiel für --vorher --mac: Liste „Einrichtung auf diesem PC“ auf einem Mac (Helfer 0.60) mit dem Punkt „Automatische Updates (Mac)“.
// Zustand mit einer ersten Zeile wie  window.MAC_MODUS="ok";  (Kopie der Datei): "fehlt" (Standard: Updates noch nicht eingerichtet,
// Knopf „Befehl kopieren“), "ok" (zuletzt geprüft vor 1 Stunde), "alt" (seit 5 Tagen keine Prüfung, Datenordner durfte nicht).
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --mac --vorher pruefung/beispiele/mac-einrichtung.js --name mac-einr
(async()=>{
const m=window.MAC_MODUS||"fehlt";
const vor=h=>new Date(Date.now()-h*36e5).toISOString();
macStand=m==="fehlt"?{fehlt:true}:m==="ok"?{system:"mac",geprueft:vor(1),stand:"a1b2c3d",ok:true,meldung:"",datenordner:"ok"}
  :{system:"mac",geprueft:vor(120),stand:"a1b2c3d",ok:false,meldung:"GitHub war nicht erreichbar.",datenordner:"fehler"};
location.hash="#einstellungen";
await new Promise(r=>setTimeout(r,1800));
einrOffen=true;einrBereit=true;renderEinrichtung();
document.querySelector("#einr")&&document.querySelector("#einr").scrollIntoView({block:"start"});
})();
