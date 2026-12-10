// Beispiel für --vorher: Live-Beobachtung unterbrechen und weitermachen (ab Helfer 0.55) mit 21 Kunstkindern, ohne Datenordner.
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/live-unterbrechen.js
// window.SCHRITT (erste Zeile einer Kopie): "laufend" (Beobachtung offen, viele Einträge), "unterbrochen" (Heute mit „Weitermachen“, Standard),
// "lerngruppe" (Lerngruppe mit „● Weitermachen“), "weiter" (wieder geöffnet, alles wiederhergestellt), "freigabe" (unterbrochen bei der Freigabe, wieder geöffnet).
(async()=>{
const warte=ms=>new Promise(r=>setTimeout(r,ms));
const lang="Versuchsprotokollüberarbeitungsbereitschaftsbekundung";
const namen={};const akten=[];
for(let i=1;i<=21;i++){const k="I"+String(i).padStart(2,"0");namen[k]={vor:"Testvorname"+i,nach:"Testnachname-Doppelname"+i};akten.push({kuerzel:k,text:""})}
ordner.zustand="an";
ordner.gruppen=[{id:"10d",gruppeText:"fach: Informatik\njahrgang: 10",akten},{id:"10-ma-e",gruppeText:"fach: Mathematik\njahrgang: 10",akten:akten.map(a=>({...a}))}];
const nf=async()=>{throw new DOMException("nicht da","NotFoundError")};ordnerHandle={name:"test",kind:"directory",getDirectoryHandle:nf,getFileHandle:nf,values:async function*(){},entries:async function*(){}};
window.namenLesen=async()=>namen;
// Ein älterer Entwurf (gestern, Mathe) liegt schon im Browser
const gestern=(()=>{const d=new Date(Date.now()-864e5);return isoTag(d)})();
store.set(`live-10-ma-e-${gestern}`,{eintraege:[{k:"I03",kat:"MM",st:"+",sk:"sym",text:"",zeit:"11:40"},{k:"I07",kat:"A",st:"krank",text:"",zeit:"11:35"}],zeit:"11:35",notizen:{},bewegt:{},regler:{},ende:false,unterbrochen:Date.now()-864e5+3600e3});
const schritt=window.SCHRITT||"unterbrochen";
await rasterStarten("10d",null);await warte(200);
// Stunde füllen: Anwesenheit, Symbole, Notizen, lange Wörter
const klick=(sel)=>{const b=document.querySelector(sel);if(b)b.click();return b};
for(const [k,a] of [["I02","krank"],["I09","fehlt"]])klick(`.r-anw-b[data-k="${k}"][data-a="${a}"]`);
for(let i=1;i<=21;i++){const k="I"+String(i).padStart(2,"0");if(k==="I02"||k==="I09")continue;
  const syms=[...document.querySelectorAll(`.r-knoepfe .sym:not(.r-note-b):not(.r-ile-b)[data-k="${k}"]`)];if(syms.length){syms[i%syms.length].click();if(i%3===0)[...document.querySelectorAll(`.r-knoepfe .sym:not(.r-note-b)[data-k="${k}"]`)][(i+2)%syms.length].click()}}
const notiz=(k,t)=>{const f=document.querySelector(`.r-notiz2[data-k="${k}"]`);f.value=t;f.dispatchEvent(new Event("input"))};
notiz("I04",`Hat das ${lang}-Thema eigenständig vorgestellt`);
document.querySelector(`.r-ok[data-k="I04"]`).click();
notiz("I11","Angefangene Notiz, noch nicht bestätigt: arbeitet sehr konzentriert an der Tabellenkalkulation");
const rg=document.querySelector(`.r-rg[data-k="I13"]`);if(rg){rg.value=-2.3;rg.dispatchEvent(new Event("input"))}
const rg2=document.querySelector(`.r-rg[data-k="I15"]`);if(rg2){rg2.value=-3.6;rg2.dispatchEvent(new Event("input"))}
await warte(500);
if(schritt==="laufend")return;
if(schritt==="freigabe"){document.querySelector("#r-ende").click();await warte(50);document.querySelector("#r-ende")?.click();await warte(100)}
document.querySelector("#r-pause").click();await warte(300);
if(schritt==="unterbrochen")return;
if(schritt==="lerngruppe"){location.hash="#gruppe/10d/akten";await warte(600);return}
document.querySelector('#live-offen [data-g="10d"]').click();await warte(400);
})();
