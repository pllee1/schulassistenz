// Beispiel für --vorher: Konferenz-Mappe mit 21 Kunstkindern und 14 Fächern (Extremfall), ohne Datenordner.
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/konferenz-21-kinder.js
// Mit window.ANSICHT="fenster" (z. B. erste Zeile einer Kopie), um die Mappe im Fenster statt in der Lerngruppe zu öffnen.
(async()=>{
const F=["Deutsch","Mathematik","Englisch","Naturwissenschaften","Gesellschaftslehre","Sport","Kunst","Informatik","Arbeit-Wirtschaft-Technik","Französisch","WPK Band","Werte und Normen","Musik","Religion"];
const lang="Leistungsüberprüfungsergebnisbesprechungsnotwendigkeit";
const kinder={},namen={};
for(let i=1;i<=21;i++){const k="I"+String(i).padStart(2,"0");namen[k]={vor:"Testvorname"+i,nach:"Testnachname-Doppelname"+i};
 const noten=[];F.forEach((f,j)=>{if(f==="Französisch"&&i%3)return;const n=(i+j)%5+1;noten.push({fach:f,art:"m",note:n,gewicht:1,datum:"2026-10-01"});if(j<4)noten.push({fach:f,art:"s",note:Math.min(6,n+(i%2)),gewicht:1,datum:"2026-11-01"});});
 kinder[k]={noten,kurse:{D:{a:i%2?"E":"G"},M:{a:"E"},E:{a:i%4?"E":"G",n:"G"},NW:{a:"G"}},pdfStand:"2026-12-01",
  leb:{stand:"2026-12-08",faecher:F.slice(0,10).map(f=>({fach:f,werte:["b","c"]})),summen:{av:{},sv:{}},av:"b",sv:"c",erwartet:i%2?"Erweiterter Sekundarabschluss I":"Realschulabschluss",errechnet:"Hauptschulabschluss",fehltage:String(i%7),unent:"1",zeugnis:[]}};}
kinder.I05.noten.push({fach:lang,art:"m",note:3,gewicht:1});
ordner.zustand="an";ordner.gruppen=[{id:"10d",gruppeText:"10d",akten:Object.keys(kinder).map(k=>({kuerzel:k,text:""}))}];
const nf=async()=>{throw new DOMException("nicht da","NotFoundError")};ordnerHandle={name:"test",kind:"directory",getDirectoryHandle:nf,getFileHandle:nf,values:async function*(){},entries:async function*(){}};window.namenLesen=async()=>namen;
saKonferenz._test.setK({gid:"10d",jg:10,stand:"2026-12-08",quellen:["LEB"],kinder});
store.set("konf-an",true);if(window.ANSICHT==="fenster")await saKonferenz.oeffnen("10d");else location.hash="#gruppe/10d/konferenz";await new Promise(r=>setTimeout(r,600));await new Promise(r=>setTimeout(r,800));[...document.querySelectorAll("button")].find(b=>/Trotzdem zur Mappe/.test(b.textContent))?.click();await new Promise(r=>setTimeout(r,800));
})();
