// Beispiel für --vorher: jede Ansicht der Startseite mit Daten in echter Größe (21 Kunstkinder, 6 Lerngruppen, Stundenplan, Noten).
// window.AN_ZIEL (erste Zeile einer Kopie): Adresse, z. B. "heute", "werkzeuge", "gruppe/10d-inf/noten", "einstellungen"; window.AN_SUCHE: Text im Suchfeld.
// Aufruf: (echo "window.AN_ZIEL='werkzeuge';"; cat pruefung/beispiele/alle-ansichten.js) > /tmp/x.js; node pruefung/oberflaeche.mjs …/startseite/start.html --vorher /tmp/x.js
(async()=>{
const warte=ms=>new Promise(r=>setTimeout(r,ms));
const ids=[["10d-inf","I","Informatik",10],["10-ma-e","M","Mathematik",10],["10-nawi-e","N","Naturwissenschaften",10],["10-wpk-nawi","W","WPK NaWi",10],["11a-bio","B","Biologie",11],["13-che-ea","C","Chemie",13]];
const namen={};
ordner.zustand="an";
ordner.gruppen=ids.map(([id,p,fach,jg],j)=>({id,gruppeText:`fach: ${fach}\njahrgang: ${jg}\nschuljahr: 2026`,offen:j===0?3:0,akten:Array.from({length:j?12+j:21},(_,i)=>{const k=p+String(i+1).padStart(2,"0");
  if(!j)namen[k]={vor:"Testvorname"+(i+1),nach:"Testnachname-Doppelname"+(i+1)};
  return {kuerzel:k,offen:i%7===2&&!j?1:0,text:`## Leistungen\n- 2026-09-10 | Beobachtung | MM Note ${1+(i+j)%5} | Quelle: Live-Beobachtung | bestätigt\n- 2026-10-08 | Beobachtung | MM Note ${1+(i*2+j)%5} | Quelle: Live-Beobachtung | bestätigt\n- 2026-11-12 | Klausur | Klausur Nr. 1: Note ${1+(i*3)%6} | Quelle: Korrektur | bestätigt\n`}})}));
const nf=async()=>{throw new DOMException("nicht da","NotFoundError")};ordnerHandle={name:"test",kind:"directory",getDirectoryHandle:nf,getFileHandle:nf,values:async function*(){},entries:async function*(){}};
window.namenLesen=async()=>namen;store.set("konf-an",true);store.set("meine-klasse","10d-inf");
const mo=montag(0),z=(n,t)=>{const d=new Date(mo);d.setDate(d.getDate()+n);const [h,m]=t.split(":");d.setHours(+h,+m,0,0);return d};
plan.events=[];[0,1,2,3,4,7,8].forEach(n=>[["08:00","09:30","NaWi 10"],["09:50","11:20","Bio 11a"],["11:40","13:10","Informatik 10d"]].slice(0,2+n%2).forEach(([a,b,t])=>plan.events.push({start:z(n,a),ende:z(n,b),titel:t,raum:"C104",info:""})));plan.quelle="Test";plan.stand=Date.now();
store.set("letzte-gruppe","10d-inf");
location.hash="#"+(window.AN_ZIEL||"heute");renderOrdner();renderWoche();render();await warte(900);
if(window.AN_SUCHE){const q=document.querySelector("#q");q.focus();q.value=window.AN_SUCHE;q.dispatchEvent(new Event("input",{bubbles:true}));await warte(500)}
if(window.AN_NACH)await window.AN_NACH();
})();
