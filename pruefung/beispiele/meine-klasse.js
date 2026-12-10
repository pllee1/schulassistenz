// Beispiel für --vorher: „Meine Klasse“ (⚙ und Hinweis auf „Heute“) mit 6 Lerngruppen, 21 Kunstkürzeln, sehr langen Namen.
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/meine-klasse.js
// Mit Vorschlag aus LEB-online: zusätzlich --speicher pruefung/beispiele/meine-klasse-speicher.json
// Fälle über window.MK_FALL (erste Zeile einer Kopie): "einst" (Formular, Standard), "heute" (Hinweis), "angelegt" (legt die Klasse
// im Speicher an, Namen aus 10d-inf, und zeigt das Ergebnis), "fehler" (Datenordner nicht beschreibbar).
(async()=>{
const fall=window.MK_FALL||"einst";const warte=ms=>new Promise(r=>setTimeout(r,ms));
// kleiner Ordner im Speicher
const datei=(name,inhalt)=>({kind:"file",name,inhalt,getFile:async function(){const t=this.inhalt;return {text:async()=>t,arrayBuffer:async()=>new TextEncoder().encode(t).buffer}},createWritable:async function(){const s=this;return {write:async x=>{s.inhalt=x},close:async()=>{}}}});
const ordnerM=name=>({kind:"directory",name,k:{},async getDirectoryHandle(n,o){if(!this.k[n]){if(!(o&&o.create))throw new DOMException("x","NotFoundError");this.k[n]=ordnerM(n)}return this.k[n]},
  async getFileHandle(n,o){if(!this.k[n]){if(!(o&&o.create))throw new DOMException("x","NotFoundError");this.k[n]=datei(n,"")}return this.k[n]},
  async removeEntry(n){delete this.k[n]},async*entries(){for(const e of Object.entries(this.k))yield e},async*values(){for(const v of Object.values(this.k))yield v}});
const ids=["10d-inf","10-ma-e","10-nawi-e","10-wpk-nawi","11a-bio","13-che-ea"],pre=["I","M","N","W","B","C"];
ordner.zustand="an";
ordner.gruppen=ids.map((id,j)=>({id,gruppeText:`---\nlerngruppe: ${id}\nfach: Fach${j}\n---`,akten:Array.from({length:j===0?21:12+j},(_,i)=>({kuerzel:pre[j]+String(i+1).padStart(2,"0"),text:""}))}));
const namen={};for(let i=1;i<=21;i++)namen["I"+String(i).padStart(2,"0")]={vor:"Testvorname"+i,nach:"Testnachname-Überlangerdoppelname"+i};
window.namenLesen=async()=>namen;
const sd=ordnerM("daten");
window.schreibRecht=async()=>sd;window.sdSchreib=async()=>{if(fall==="fehler")throw new Error("Kein Schreibzugriff auf den Datenordner.");return sd};
window.klOrdner=async(r,o)=>r.getDirectoryHandle("kuerzellisten",o);
window.ordnerLesen=async()=>{const lg=sd.k.lerngruppen;if(!lg)return;for(const [n,d] of Object.entries(lg.k)){if(ordner.gruppen.some(g=>g.id===n))continue;
  ordner.gruppen.push({id:n,gruppeText:d.k["gruppe.md"].inhalt,akten:Object.keys(d.k).filter(x=>/^[A-Z]+\d+\.md$/.test(x)).map(x=>({kuerzel:x.slice(0,-3),text:""}))})}};
if(fall==="heute"){location.hash="#heute";renderOrdner();await warte(400);return}
location.hash="#einstellungen";await warte(400);renderOrdner();await warte(300);
if(fall==="angelegt"||fall==="fehler"){$("#mk-go").click();await warte(600);
  if(fall==="angelegt"){window.__kl=sd.k.kuerzellisten&&sd.k.kuerzellisten.k["Kuerzelliste-10d.csv"].inhalt;console.log("CSV-Zeilen:",(window.__kl||"").split("\r\n").length)}}
document.querySelector("#einst-klasse-sec")?.scrollIntoView();
})();
