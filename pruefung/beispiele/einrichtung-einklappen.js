// Beispiel für --vorher: Liste „Einrichtung auf diesem PC“ unter ⚙ (Helfer 0.58.1) mit 11 Punkten in echter Größe, nur Kunstdaten.
// Zustand wählen mit einer ersten Zeile wie  window.EK_MODUS="auf";  (Kopie der Datei): "zu" (Standard, alles erledigt → eingeklappt),
// "auf" (alles erledigt, aufgeklappt), "offen" (ein nötiger Schritt offen → nicht einklappbar).
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/einrichtung-einklappen.js --name einr-zu
(async()=>{
const m=window.EK_MODUS||"zu";
const lang=" Sehr lange Hinweise wie Gemeinschaftsschulverbundsoberstufenzentrumsdatenordnerfreigabe sollen umbrechen.";
const T=["Browser: Edge oder Chrome","Werkzeug-Dateien der Startseite","Datenordner verbunden","Schülerdaten-Ordner verbunden","Schulprofil","Kürzellisten mit Namen","Eigene Klasse (Klassenleitung oder Tutor)","Schulassistenz-Helfer (Browser-Erweiterung)","Stundenplan aus WebUntis","IServ-Kalender verbunden","Einstellungen vom anderen PC"];
einrPunkte=()=>T.map((t,i)=>({id:"p"+i,pflicht:i<6,ok:!(m==="offen"&&i===2),titel:t,hilfe:"Testtext zu "+t+"."+(i%3===0?lang:""),knopf:m==="offen"&&i===2?["Datenordner verbinden",()=>{}]:null}));
store.set("einr-klapp",m==="auf"?{zu:false,ids:""}:null);
location.hash="#einstellungen";
await new Promise(r=>setTimeout(r,1800));
renderEinrichtung();
})();
