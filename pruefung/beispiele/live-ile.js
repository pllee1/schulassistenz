// Beispiel für --vorher: ILE PLUS vormerken in der Live-Beobachtung (ab Helfer 0.56) mit 21 Kunstkindern, ohne Datenordner.
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/live-ile.js
// window.SCHRITT (erste Zeile einer Kopie): "liste" (Beobachtung mit „→ ILE“-Markierungen, Standard), "freigabe" (Spalte „→ ILE PLUS“),
// "dialog" („ILE+“-Fenster mit Erklärung und Vorgemerktem), "leer" („ILE+“-Fenster ohne Vorgemerktes),
// "lerngruppe" (Lerngruppe › Akten › Kind › „ILE+ vormerken“, ohne Live-Beobachtung).
(async()=>{
const warte=ms=>new Promise(r=>setTimeout(r,ms));
const lang="Versuchsprotokollüberarbeitungsbereitschaftsbekundung";
const namen={};const akten=[];
for(let i=1;i<=21;i++){const k="I"+String(i).padStart(2,"0");namen[k]={vor:"Testvorname"+i,nach:"Testnachname-Doppelname"+i};akten.push({kuerzel:k,text:""})}
ordner.zustand="an";
ordner.gruppen=[{id:"10d",gruppeText:"fach: Informatik\njahrgang: 10",akten}];
const nf=async()=>{throw new DOMException("nicht da","NotFoundError")};ordnerHandle={name:"test",kind:"directory",getDirectoryHandle:nf,getFileHandle:nf,values:async function*(){},entries:async function*(){}};
window.namenLesen=async()=>namen;
store.set("ile-an",window.ILE_AUS?false:true);
const schritt=window.SCHRITT||"liste";
if(schritt!=="leer")await chrome.storage.local.set({saLebIle:{stand:Date.now(),eintraege:[
  {id:"x1",k:"I04",gid:"10d",fach:"Informatik",form:"a",datum:"2026-12-08",was:"Auffälligkeit",text:"verlässt ohne Absprache den Raum",status:"gefuellt"},
  {id:"x2",k:"I04",gid:"10d",fach:"Informatik",form:"f",datum:"2026-12-09",was:"AV -",kat:"AV",st:"-",text:`vergisst das ${lang}-Formular zum dritten Mal`,status:"offen"}]}});
if(schritt==="lerngruppe"){location.hash="#gruppe/10d/akten";await warte(600);document.querySelector('.kid[data-k="I04"]')?.click();await warte(200);document.querySelector("#akte-ile")?.click();await warte(400);return}
await rasterStarten("10d",null);await warte(200);
const klick=(sel)=>{const b=document.querySelector(sel);if(b)b.click();return b};
for(let i=1;i<=21;i++){const k="I"+String(i).padStart(2,"0");
  const syms=[...document.querySelectorAll(`.r-knoepfe .sym:not(.r-note-b):not(.r-ile-b)[data-k="${k}"]`)];if(syms.length){syms[(i*3)%syms.length].click();if(i%4===0)[...document.querySelectorAll(`.r-knoepfe .sym:not(.r-note-b):not(.r-ile-b)[data-k="${k}"]`)][(i+5)%syms.length].click()}}
const notiz=(k,t)=>{const f=document.querySelector(`.r-notiz2[data-k="${k}"]`);f.value=t;f.dispatchEvent(new Event("input"));document.querySelector(`.r-ok[data-k="${k}"]`).click()};
notiz("I04",`Hat das ${lang}-Thema eigenständig vorgestellt`);
notiz("I07","Telefonat mit dem Vater vereinbart");
await warte(100);
// einige Einträge für ILE PLUS vormerken
for(const k of ["I04","I07","I08","I12"]){const b=document.querySelector(`.r-zeile[data-k="${k}"] .r-chip-ile`);if(b)b.click();await warte(30)}
await warte(200);
if(schritt==="liste"){document.querySelector('.r-zeile[data-k="I04"]')?.scrollIntoView({block:"center"});return}
if(schritt==="freigabe"){document.querySelector("#r-ende").click();await warte(50);document.querySelector("#r-ende")?.click();await warte(200);return}
document.querySelector('.r-ile-b[data-k="I04"]').click();await warte(300);
const t=document.querySelector("#ile-text");if(t&&schritt==="dialog"){t.value="Absprache mit der Mutter: Mappe wird jeden Freitag kontrolliert";t.dispatchEvent(new Event("input"))}
})();
