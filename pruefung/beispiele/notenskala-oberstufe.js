// Beispiel für --vorher: Notenskala je Lerngruppe (ab Helfer 0.59) in der Notenübersicht, 21 Kunstkinder, Oberstufe.
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/notenskala-oberstufe.js
// window.SCHRITT (erste Zeile einer Kopie): "auto" (11z-bio, Standard laut Beschluss: Noten), "punkte" (auf Punkte 0–15 umgestellt, Meldung mit Rückgängig),
// "lerngruppe" (gleiche Wahl im Reiter Noten der Lerngruppe), "leer" (Lerngruppe ohne Noten), "bearbeiten" (Eingabe „Für alle eintragen“ in Punkten).
(async()=>{
const warte=ms=>new Promise(r=>setTimeout(r,ms));
const namen={};const akten=[];const lang="Enzymaktivitätsuntersuchungsprotokollüberarbeitung";
const d=(m,t)=>`2026-${String(m).padStart(2,"0")}-${String(t).padStart(2,"0")}`;
for(let i=1;i<=21;i++){const k="Z"+String(i).padStart(2,"0");namen[k]={vor:"Testvorname"+i,nach:"Testnachname-Doppelname"+i};
  const z=[];
  [[9,3],[9,17],[10,8],[11,5],[11,19],[12,2]].forEach(([m,t],j)=>z.push(j%2?`- ${d(m,t)} | Beobachtung | MM ${(i+j)%15} NP | Quelle: Live-Beobachtung | bestätigt`:`- ${d(m,t)} | Beobachtung | MM Note ${1+(i+j)%5} | Quelle: Live-Beobachtung | bestätigt`));
  z.push(`- ${d(10,20)} | Test | Test${i===4?" "+lang:""}: Note ${1+(i%5)}- | Quelle: Notenliste | bestätigt`);
  z.push(`- ${d(10,1)} | Klausur | Klausur Nr. 1: Note ${1+(i*2)%6} | Quelle: Korrektur | bestätigt`);
  z.push(`- ${d(11,26)} | Klausur | Klausur Nr. 2: ${(i*7)%16} NP | Quelle: Korrektur | bestätigt`);
  akten.push({kuerzel:k,text:"## Leistungen\n"+z.join("\n")})}
ordner.zustand="an";
ordner.profil={text:`bewertung:\n  gewichtung: {muendlich: 60, schriftlich: 40}\n  beschluesse:\n    - id: bcp-11\n      gremium: Fachkonferenz Naturwissenschaften\n      faecher: [Biologie, Chemie, Physik]\n      jahrgaenge: 11\n      skala: note\n    - id: bcp-12-13\n      gremium: Fachkonferenz Naturwissenschaften\n      faecher: [Biologie, Chemie, Physik]\n      jahrgaenge: 12-13\n      skala: np\n`};
ordner.gruppen=[{id:"11z-bio",gruppeText:"fach: Biologie\njahrgang: 11\nschuljahr: 2026",akten},{id:"13z-che-ea",gruppeText:"fach: Chemie\njahrgang: 13\nkurs: eA\nschuljahr: 2026",akten:akten.map(a=>({...a}))},{id:"12z-leer",gruppeText:"fach: Physik\njahrgang: 12\nschuljahr: 2026",akten:akten.slice(0,3).map(a=>({kuerzel:a.kuerzel,text:""}))}];
const nf=async()=>{throw new DOMException("nicht da","NotFoundError")};ordnerHandle={name:"test",kind:"directory",getDirectoryHandle:nf,getFileHandle:nf,values:async function*(){},entries:async function*(){}};
window.namenLesen=async()=>namen;
const schritt=window.SCHRITT||"auto";
if(schritt==="lerngruppe"){store.set("skala-11z-bio","np");location.hash="#gruppe/11z-bio/noten";await warte(800);return}
await zeigeNoten(schritt==="leer"?"12z-leer":"11z-bio");await warte(400);
if(schritt==="punkte"){const s=document.querySelector("#n-skala");s.value="np";s.dispatchEvent(new Event("change"));await warte(400)}
if(schritt==="bearbeiten"){store.set("skala-11z-bio","np");await zeigeNoten("11z-bio");await warte(300);document.querySelector("#n-bearb").click();await warte(300);document.querySelector("#n-alle").click();await warte(300)}
document.querySelector("#panel-slot").scrollIntoView({block:"start"});
})();
