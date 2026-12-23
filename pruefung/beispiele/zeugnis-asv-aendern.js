// Beispiel für --vorher: „Zeugnis nach LEB“ mit änderbarem AV/SV (ab Helfer 0.63), 21 Kunstkinder, lange Namen, viele Hinweise.
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/zeugnis-asv-aendern.js
// window.SCHRITT (erste Zeile einer Kopie): "geaendert" (Standard: vier Stufen von Hand, danach bereitgelegt und noch einmal geändert),
// "vorschlag" (nichts geändert), "leer" (Lerngruppe ohne Noten), "viele" (40 Kinder), "fehler" (Speicher des Helfers antwortet nicht).
(async()=>{
const warte=ms=>new Promise(r=>setTimeout(r,ms));const schritt=window.SCHRITT||"geaendert";
const namen={},akten=[];const d=(m,t)=>`2026-${String(m).padStart(2,"0")}-${String(t).padStart(2,"0")}`;
for(let i=1;i<=(schritt==="viele"?40:21);i++){const k="Z"+String(i).padStart(2,"0");namen[k]={vor:i===3?"Testvorname-Zweitvorname-Drittvorname":"Testvorname"+i,nach:i===3?"Donaudampfschifffahrtsgesellschaftskapitän":"Testnachname"+i};
  const z=[];[[9,3],[10,8],[11,5]].slice(0,1+(i%3)).forEach(([m,t],j)=>z.push(`- ${d(m,t)} | Beobachtung | MM Note ${1+(i+j)%4} | Quelle: Live-Beobachtung | bestätigt`));
  if(i%7===0)[[9,10],[10,15],[11,12]].forEach(([m,t])=>z.push(`- ${d(m,t)} | Beobachtung | ${i%2?"AV+":"SV−"} | Quelle: Live-Beobachtung | bestätigt`));
  z.push(`- ${d(10,1)} | Klausur | Klausur Nr. 1: Note ${1+(i*2)%5} | Quelle: Korrektur | bestätigt`);
  akten.push({kuerzel:k,text:schritt==="leer"?"":"## Leistungen\n"+z.join("\n")})}
ordner.zustand="an";ordner.profil={text:"bewertung:\n  gewichtung: {muendlich: 60, schriftlich: 40}\n"};
ordner.gruppen=[{id:"10z-nawi",gruppeText:"fach: NaWi\njahrgang: 10\nschuljahr: 2026",akten}];
const nf=async()=>{throw new DOMException("nicht da","NotFoundError")};ordnerHandle={name:"test",kind:"directory",getDirectoryHandle:nf,getFileHandle:nf,values:async function*(){},entries:async function*(){}};
window.namenLesen=async()=>namen;store.set("akten-namen",true);store.set("noten-zeitraum","hj1");
await zeigeNoten("10z-nawi");await warte(500);document.querySelector("#n-zg").click();await warte(500);
window.zgSetze=async(k,f,w)=>{const s=document.querySelector(`.zg-w[data-k="${k}"][data-f="${f}"]`);s.value=w;s.dispatchEvent(new Event("change"));await warte(120)};
if(schritt==="fehler"){chrome.storage.local.set=async()=>{throw new Error("weg")};await zgSetze("Z02","av","a")}
if(schritt==="geaendert"||schritt==="viele"){await zgSetze("Z01","av","b");await zgSetze("Z03","av","d");await zgSetze("Z03","sv","b");await zgSetze("Z05","sv","a");document.querySelector("#zg-ok").click();await warte(200);await zgSetze("Z06","sv","b")}
document.querySelector(".n-edit").scrollIntoView({block:"start"});
})();
