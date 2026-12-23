// Beispiel für --vorher: Noten-Abgleich mit LEB-online in der Notenübersicht (ab Helfer 0.65), 21 Kunstkinder, lange Namen und Bezeichnungen.
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/noten-abgleich.js
// window.NA_FALL (erste Zeile einer Kopie): "" (Standard: Abweichungen aller Art), "gleich" (alles stimmt), "ohne" (noch kein Stand), "alt" (Stand einer älteren Fassung ohne Noten),
// "mm" (zwei Leistungen heißen nur „mündlich/ fachspezifisch“: Vorschlag nach dem Datum).
(async()=>{
const FALL=window.NA_FALL||"",warte=ms=>new Promise(r=>setTimeout(r,ms)),namen={},akten=[],ks=[];
for(let i=1;i<=21;i++){const k="Z"+String(i).padStart(2,"0");ks.push(k);namen[k]={vor:i===3?"Testvorname-Zweitvorname-Drittvorname":"Testvorname"+i,nach:i===3?"Donaudampfschifffahrtsgesellschaftskapitän":"Testnachname"+i};
  const z=[`- 2026-09-03 | Beobachtung | MM Note ${1+i%4} | Quelle: Live-Beobachtung | bestätigt`,`- 2026-09-24 | Beobachtung | MM Note ${1+i%4+(i===5?1:0)} | Quelle: Live-Beobachtung | bestätigt`,
    `- 2026-10-01 | Klausur | Klausur Nr. 1: Note ${1+(i*2)%5} | Quelle: Korrektur | bestätigt`,`- 2026-12-03 | Klausur | Klausur Nr. 2: Note ${1+(i*3)%5} | Quelle: Korrektur | bestätigt`,`- 2026-11-12 | Test | Test Säuren und Basen: Note ${1+i%5} | Quelle: Korrektur | bestätigt`];
  akten.push({kuerzel:k,text:"## Leistungen\n"+z.filter(x=>!(i===9&&/Nr\. 1/.test(x))).join("\n")})}
const w=f=>Object.fromEntries(ks.map((k,i)=>[k,f(i+1)])),mm=w(i=>1+i%4),ka1=w(i=>1+(i*2)%5),ka2=w(i=>1+(i*3)%5),te=w(i=>1+i%5);
if(FALL!=="gleich"){Object.assign(ka1,{Z02:1,Z03:4,Z07:null,Z09:3,Z11:0});mm.Z04=3;delete mm.Z20;delete ka1.Z20}else ka1.Z09=null;
const liste=[{bez:"1. Klassenarbeit: Lineare Funktionen und Gleichungssysteme im Sachzusammenhang",datum:"01.10.2026",art:2,noten:19,von:21,fremd:FALL?0:1,werte:ka1},
  {bez:"mündlich 1. Quartal",datum:"09.10.2026",art:1,noten:21,von:21,fremd:0,werte:mm},
  {bez:"Klassenarbeit 2",datum:"03.12.2026",art:2,noten:FALL?21:0,von:21,fremd:0,werte:FALL?ka2:w(()=>null)},
  ...(FALL==="gleich"?[{bez:"Test vom 12.11.2026",datum:"12.11.2026",art:2,noten:21,von:21,fremd:0,werte:te}]:[{bez:"Projektmappe Donaudampfschifffahrtsgesellschaftskapitänsmütze",datum:"20.11.2026",art:1,noten:21,von:21,fremd:0,werte:te}])];
if(FALL==="mm"){Object.assign(liste[1],{bez:"mündlich/ fachspezifisch"});liste.push({bez:"mündlich/ fachspezifisch",datum:"18.12.2026",art:1,noten:21,von:21,fremd:0,werte:w(()=>2)})}
if(FALL==="alt")liste.forEach(e=>{delete e.werte;delete e.fremd});
await chrome.storage.local.set({saLebOrigin:"https://agg.leb-test.de",...(FALL==="ohne"?{}:{saLebStand:{"kurse:1400":{zeit:Date.now()-36e5,liste}}})});
ordner.zustand="an";ordner.profil={text:"bewertung:\n  gewichtung: {muendlich: 60, schriftlich: 40}\n"};
ordner.gruppen=[{id:"10z-nawi",gruppeText:"fach: NaWi\njahrgang: 10\nschuljahr: 2026",akten}];
const nf=async()=>{throw new DOMException("nicht da","NotFoundError")};ordnerHandle={name:"test",kind:"directory",getDirectoryHandle:nf,getFileHandle:nf,values:async function*(){},entries:async function*(){}};
window.namenLesen=async()=>namen;store.set("akten-namen",true);store.set("noten-zeitraum","hj1");
await zeigeNoten("10z-nawi");await warte(500);
const x=document.querySelector("#n-abgl")||document.querySelector(".n-abgl-leer");if(x)x.scrollIntoView({block:"start"});
})();
