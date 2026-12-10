// Beispiel für --vorher: „ILE PLUS offen“ (ab Helfer 0.56): Zahlen je Kind in Lerngruppe › Akten, Karten unter „Als Nächstes“,
// Fenster „Fördermaßnahme überprüfen“. 21 Kunstkinder, nur Kunstkürzel, ohne Datenordner.
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/ile-offen.js
// Für "heute"/"pruef" zusätzlich --speicher aus pruefung/beispiele/ile-offen-speicher.mjs (die Karten lesen die Merkliste beim Laden).
// window.SCHRITT (erste Zeile einer Kopie): "lerngruppe" (Standard), "heute" (Karten), "pruef" (Überprüfen-Fenster), "leer" (nichts vorgemerkt), "aus" (Schalter aus).
(async()=>{
const warte=ms=>new Promise(r=>setTimeout(r,ms));
const lang="Versuchsprotokollüberarbeitungsbereitschaftsbekundung";
const heute=new Date(),iso=n=>{const d=new Date(heute);d.setDate(d.getDate()+n);return isoTag(d)},de=n=>datumDE(iso(n));
const akten=[];
for(let i=1;i<=21;i++){const k="I"+String(i).padStart(2,"0");let text="";
  if(k==="I04")text=[-38,-30,-24,-17,-12,-9,-5,-2].map((n,j)=>`- ${iso(n)} | Beobachtung | ${j%3===0?"AV -: vergisst das "+lang+"-Formular":j%3===1?"AV +: arbeitet konzentriert am Projekt":"Stärke: hilft anderen beim Programmieren"}`).join("\n");
  akten.push({kuerzel:k,text})}
ordner.zustand="an";
ordner.gruppen=[{id:"10d",gruppeText:"fach: Informatik\njahrgang: 10",akten},{id:"10-ma-e",gruppeText:"fach: Mathematik",akten:akten.slice(0,12).map(a=>({kuerzel:a.kuerzel.replace("I","M"),text:""}))}];
const nf=async()=>{throw new DOMException("nicht da","NotFoundError")};ordnerHandle={name:"test",kind:"directory",getDirectoryHandle:nf,getFileHandle:nf,values:async function*(){},entries:async function*(){}};
window.namenLesen=async()=>({});
const schritt=window.SCHRITT||"lerngruppe";
store.set("ile-an",schritt!=="aus");
const e=[];let n=0;const dazu=(k,gid,form,tage,status,x={})=>e.push({id:"t"+(n++),k,gid,fach:gid==="10d"?"Informatik":"Mathematik",form,datum:iso(tage),angelegt:Date.now()+tage*864e5,was:"Eintrag",text:`Testtext ${lang} ${n}`,status,...x});
if(schritt!=="leer"){
  ["I04","I04","I04","I07","I08","I12","I12","I15","I19","I21"].forEach((k,j)=>dazu(k,"10d",["a","f","d","a","t","i","a","d","f","a"][j],-12+j,j%3?"offen":"gefuellt"));
  ["M02","M05","M05","M09"].forEach((k,j)=>dazu(k,"10-ma-e",j?"a":"f",-3,"offen"));
  dazu("I04","10d","f",-60,"erledigt",{fuellung:"f1",lebDatum:de(-50),erledigt:Date.now()-50*864e5});
  dazu("I04","10d","f",-60,"erledigt",{fuellung:"f1",lebDatum:de(-50),erledigt:Date.now()-50*864e5});
  dazu("I11","10d","f",-20,"erledigt",{fuellung:"f2",lebDatum:de(-20),lebEnde:de(4),erledigt:Date.now()-20*864e5});
}
await chrome.storage.local.set({saLebIle:{stand:Date.now(),eintraege:e}});
await warte(300);
if(schritt==="lerngruppe"||schritt==="leer"||schritt==="aus"){location.hash="#gruppe/10d/akten";await warte(700);document.querySelector('.kid[data-k="I04"]')?.click();await warte(400);return}
location.hash="";await warte(300);ordner.zustand="an";try{saErkennung.naechstes()}catch(x){console.warn(x)}await warte(300);
document.querySelector("#naechstes")?.scrollIntoView({block:"start"});
if(schritt==="pruef"){document.querySelector("[data-nx-ilep]")?.click();await warte(300)}
})();
