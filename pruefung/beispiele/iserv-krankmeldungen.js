// Beispiel für --vorher: IServ-Kasten auf „Heute“ mit 21 Krankmeldungen, Kinder in mehreren Lerngruppen (nur Kunstkürzel).
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/iserv-krankmeldungen.js
(async()=>{
const heute=isoTag(new Date());
const meine=Array.from({length:21},(_,i)=>{const n=String(i+1).padStart(2,"0");return {kuerzel:i%4?`I${n}`:`I${n} · M${n} · N${n}`,klasse:"10d",von:heute,bis:heute,stVon:i%3?1:3,stBis:i%3?6:4,beurlaubung:i%5===0,schriftlich:i%2===0}});
chrome.runtime.sendMessage=async m=>m&&m.cmd==="is-direkt"?{ok:true,stand:Date.now(),daten:{krank:{schule:63,meine}},fehler:{}}:{};
store.set("is-direkt",{krank:true});store.set("is-host","https://schule.example");
await saIservDirekt.holen();
document.querySelectorAll("#iservk details").forEach(d=>d.open=true);
document.querySelector("#iservk").scrollIntoView();
})();
