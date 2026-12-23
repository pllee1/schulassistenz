/* Schulassistenz-Startseite · Hauptteil (vorher eingebettetes Skript in Schulassistenz-Start.html). */
"use strict";
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ---------- Daten laden ---------- */
const E=Object.assign({schule:"",datenordner:"",schuelerdaten_freigabe:"offen",lerngruppen:[],kuerzelliste:"",claude:"web",favoriten:[]},window.SA_EINSTELLUNGEN||{});
const PLUGIN=Array.isArray(window.SA_KACHELN)?window.SA_KACHELN:[];
const MEINE=(Array.isArray(window.SA_MEINE_KACHELN)?window.SA_MEINE_KACHELN:[]).map(k=>({...k,eigen:true}));
const ALLE=[...PLUGIN.filter(k=>!MEINE.some(m=>m.id===k.id)),...MEINE];
const fehlt=[];
if(!window.SA_KACHELN)fehlt.push("werkzeuge/startseite/kacheln.js");
if(!window.SA_EINSTELLUNGEN)fehlt.push("werkzeuge/startseite/meine-einstellungen.js");
if(fehlt.length){$("#banner").hidden=false;$("#banner").textContent=window.saEinstellungenQuelle==="fehlerhaft"?"meine-einstellungen.js im Datenordner (werkzeuge/startseite/) ließ sich nicht auswerten. Bitte die KI bitten, die Datei zu prüfen.":"Nicht gefunden: "+fehlt.join(", ")+" im Datenordner (Unterordner werkzeuge/startseite/). Sag der KI „Startseite einrichten“."}
$("#version").textContent="Startseite "+(window.SA_PLUGIN_VERSION||"?");

const BEREICHE=[["planen","Planen"],["material","Material"],["unterricht","Unterrichten"],["bewerten","Beobachten & bewerten"],["kommunizieren","Eltern & Berichte"],["verwaltung","Verwaltung"],["kooperation","Kooperation"],["entwicklung","Schulentwicklung"],["selbst","Selbstmanagement"],["werkzeuge","Werkzeuge"]];
const LABEL={gruppe:"Lerngruppe",kuerzel:"Kürzel (nie Namen)",thema:"Thema",datum:"Datum"};
const PLATZ={gruppe:"z. B. 10d-bio",kuerzel:"z. B. K07",thema:"z. B. Enzyme",datum:"z. B. 20.11."};

const store={get(k,d){try{const v=localStorage.getItem("sa-"+k);return v===null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem("sa-"+k,JSON.stringify(v))}catch{}}};
let favs=store.get("favs",E.favoriten);
let recent=store.get("recent",[]);
let tab=store.get("tab","planen");
let ordner={zustand:"aus",gruppen:[],profil:null};
let ordnerHandle=null;
/* Schülerdaten-Ordner (lerngruppen/, kuerzellisten/, ausgaben/). Ist in meine-einstellungen.js „schuelerdaten“ gesetzt
   (z. B. IServ „Eigene“ als Netzlaufwerk), liegen diese Ordner dort statt im Datenordner. */
let sdHandle=null,sdZustand="aus";
const sdExtern=()=>!!(E.schuelerdaten&&String(E.schuelerdaten).trim());
const sdRoot=()=>sdExtern()?sdHandle:ordnerHandle;
const SD_ORDNER=["lerngruppen","kuerzellisten","ausgaben"];
/* Ordner kuerzellisten/ (Kürzel ↔ Name). Ab Helfer 0.54 über den Kürzelschutz (kuerzelschutz.js): verschlüsselte Listen (*.sakl)
   erscheinen hier unter ihrem alten Namen, werden beim Lesen entschlüsselt und beim Schreiben verschlüsselt. Sicherungen lesen den Ordner direkt. */
async function klOrdner(root,o){const d=await root.getDirectoryHandle("kuerzellisten",o);return window.saKuerzelschutz?saKuerzelschutz.ordner(d):d}
const klVerschluesselt=()=>!!(window.saKuerzelschutz&&saKuerzelschutz.an());
const sdPfad=rel=>sdDav()?"IServ › Eigene › "+decodeURIComponent(String(E.schuelerdaten).replace(/^https:\/\/[^/]+\/webdav\/Files\/?/i,"")).replace(/\/+$/,"").split("/").concat(rel.replace(/\/$/,"").split("/")).filter(Boolean).join(" › "):sdExtern()?String(E.schuelerdaten).replace(/[\\/]+$/,"")+"\\"+rel.replace(/\//g,"\\").replace(/\\$/,""):pfad(rel);
/* IServ „Eigene“ über den Schulassistenz-Helfer (WebDAV), wenn schuelerdaten eine Adresse https://…/webdav/Files/… ist.
   Chrome öffnet Netzlaufwerke nicht; die Ordner-Objekte unten verhalten sich wie Ordner des Browsers. */
const sdDav=()=>/^https:\/\/[^/]+\/webdav\/Files(\/|$)/i.test(String(E.schuelerdaten||"").trim());
let davFehler=null;
function davRuf(op,url,daten){return new Promise((ok,nein)=>{const id=Math.random().toString(36).slice(2);
  const t=setTimeout(()=>{window.removeEventListener("message",h);nein(new Error("Der Schulassistenz-Helfer antwortet nicht. Ist Version 0.4 geladen? Seite neu laden ("+(/mac/i.test(navigator.platform||"")?"⌘R":"F5")+")."))},30000);
  function h(e){if(e.source!==window||!e.data||e.data.sa!=="dav-antwort"||e.data.id!==id)return;clearTimeout(t);window.removeEventListener("message",h);
    if(e.data.ok)ok(e.data);else{const f=new Error(e.data.fehler||"IServ-Fehler");f.anmelden=!!e.data.anmelden;f.fehlt=!!e.data.fehlt;f.name=e.data.fehlt?"NotFoundError":"DavError";nein(f)}}
  window.addEventListener("message",h);window.postMessage({sa:"dav",op,url,daten,id},"*")})}
const davB64=buf=>{const u=new Uint8Array(buf);let x="";for(let i=0;i<u.length;i+=0x8000)x+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(x)};
const davBuf=b=>{const x=atob(b||"");const u=new Uint8Array(x.length);for(let i=0;i<x.length;i++)u[i]=x.charCodeAt(i);return u.buffer};
const davUrl=(basis,name)=>basis.replace(/\/?$/,"/")+encodeURIComponent(name);
class DavDatei{constructor(url,name,groesse){this.kind="file";this.name=name;this.url=url;this.groesse=groesse;this.inhalt=null}
  async getFile(){if(!this.inhalt)this.inhalt=davBuf((await davRuf("lesen",this.url)).daten);const b=this.inhalt;
    return {size:b.byteLength,name:this.name,arrayBuffer:async()=>b.slice(0),text:async()=>new TextDecoder().decode(b)}}
  async createWritable(){const self=this;let teile=[];return {write:async d=>{teile.push(d)},close:async()=>{
    const blob=new Blob(teile.map(x=>x&&x.buffer instanceof ArrayBuffer&&!(x instanceof ArrayBuffer)?x:x));const buf=await blob.arrayBuffer();
    await davRuf("schreiben",self.url,davB64(buf));self.inhalt=buf;self.groesse=buf.byteLength}}}}
class DavOrdner{constructor(url,name){this.kind="directory";this.name=name;this.url=url.replace(/\/?$/,"/");this.kinder=null}
  async laden(){if(this.kinder)return this.kinder;const r=await davRuf("liste",this.url);const m=new Map();
    for(const x of r.eintraege)m.set(x.name,x.dir?new DavOrdner(davUrl(this.url,x.name),x.name):new DavDatei(davUrl(this.url,x.name),x.name,x.size));
    this.kinder=m;
    const klein=[...m.values()].filter(x=>x.kind==="file"&&x.groesse<262144);let i=0;   // kleine Dateien parallel vorladen
    await Promise.all(Array.from({length:6},async()=>{while(i<klein.length){const f=klein[i++];try{f.inhalt=davBuf((await davRuf("lesen",f.url)).daten)}catch{}}}));
    return m}
  async getDirectoryHandle(n,o){const m=await this.laden();let x=m.get(n);
    if(!x){if(!(o&&o.create))throw new DOMException("Nicht gefunden: "+n,"NotFoundError");await davRuf("ordner",davUrl(this.url,n));x=new DavOrdner(davUrl(this.url,n),n);x.kinder=new Map();m.set(n,x)}
    if(x.kind!=="directory")throw new DOMException(n+" ist eine Datei","TypeMismatchError");return x}
  async getFileHandle(n,o){const m=await this.laden();let x=m.get(n);
    if(!x){if(!(o&&o.create))throw new DOMException("Nicht gefunden: "+n,"NotFoundError");await davRuf("schreiben",davUrl(this.url,n),"");x=new DavDatei(davUrl(this.url,n),n,0);x.inhalt=new ArrayBuffer(0);m.set(n,x)}
    if(x.kind!=="file")throw new DOMException(n+" ist ein Ordner","TypeMismatchError");return x}
  async removeEntry(n){const m=await this.laden();const x=m.get(n);if(!x)throw new DOMException("Nicht gefunden: "+n,"NotFoundError");await davRuf("loeschen",x.kind==="directory"?x.url:davUrl(this.url,n));m.delete(n)}
  async *entries(){const m=await this.laden();for(const e of [...m.entries()])yield e}
  async queryPermission(){return "granted"}async requestPermission(){return "granted"}}
const zielPfad=rel=>SD_ORDNER.some(o=>rel.startsWith(o+"/"))?sdPfad(rel):pfad(rel);
const istNeu=k=>{if(!k.neu_seit)return false;const t=(Date.now()-new Date(k.neu_seit))/864e5;return t>=0&&t<14};
const claudeUrl=q=>"https://claude.ai/new?q="+encodeURIComponent(q);
/* Trennzeichen passend zum Rechner (ab 0.60): Windows „\\“, Mac „/“. Ein eingetragener Datenordner gibt den Ausschlag. */
const pfadTrenner=()=>{const d=String(E.datenordner||"");return /^[A-Za-z]:|\\/.test(d)?"\\":/^\//.test(d)?"/":(window.SA_MAC?"/":"\\")};
const pfad=rel=>{const t=pfadTrenner(),r=String(rel).replace(/[\\/]/g,t);return E.datenordner?E.datenordner.replace(/[\\/]+$/,"")+t+r.replace(/[\\/]$/,""):"<Datenordner>"+t+r};

/* ---------- Status ---------- */
function freigabe(){return (ordner.profil&&ordner.profil.freigabe)||E.schuelerdaten_freigabe||"offen"}
function renderStatus(){
  const schule=(ordner.profil&&ordner.profil.schule)||E.schule;
  const f=freigabe();
  $("#status").innerHTML=(schule?`<span class="chip">Profil: <b>${esc(schule)}</b></span>`:`<span class="chip warn">Noch kein <b>Schulprofil</b></span>`)
    +`<span class="chip ${f==="erteilt"?"ok":"warn"}">Schülerdaten: <b>${f==="erteilt"?"Freigabe erteilt":f==="nicht erteilt"?"keine Freigabe":"Freigabe der Schulleitung offen"}</b></span>`;
  $("#live-test").hidden=f==="erteilt";
}

/* ---------- Kacheln ---------- */
function kachel(k){
  const el=document.createElement("div");el.className="tile"+(k.typ==="lokal"?" pc":"");
  const fav=favs.includes(k.id);
  const direkt=k.typ==="lokal"&&/\.html?$/i.test(k.ziel||"");
  const inner=`<span class="meta"><span class="${k.typ==="lokal"?"k-lokal":"k-claude"}">${k.typ==="lokal"?"öffnet lokal":"mit KI"}</span>${istNeu(k)?'<span class="badge neu">neu</span>':""}${k.eigen?'<span class="badge eigen">eigener Skill</span>':""}</span><strong>${esc(k.titel)}</strong><span class="d">${esc(k.kurz)}</span>`;
  const alsDatei=direkt&&location.protocol!=="file:";
  el.innerHTML=(direkt&&!alsDatei?`<a class="go" href="${esc(k.ziel)}" target="_blank" rel="noopener">${inner}</a>`:`<button class="go">${inner}</button>`)
    +`<button class="star" aria-pressed="${fav}" aria-label="${fav?"Aus Favoriten entfernen":"Zu Favoriten hinzufügen"}" title="${fav?"Aus Favoriten entfernen":"Zu Favoriten"}">★</button>`;
  el.querySelector(".go").addEventListener("click",()=>{if(alsDatei){merke(k);setTimeout(render,50);dateiWerkzeug(k)}else if(direkt){merke(k);setTimeout(render,50)}else oeffne(k)});
  el.querySelector(".star").addEventListener("click",()=>{favs=fav?favs.filter(x=>x!==k.id):[...favs,k.id];store.set("favs",favs);render()});
  return el;
}
function fill(sel,list){const c=$(sel);c.innerHTML="";list.forEach(k=>c.appendChild(kachel(k)))}
/* Werkzeuge-Seite (Helfer 0.23): alle Werkzeuge auf einer Seite in sieben Gruppen statt Reitern.
   Was zu einer Lerngruppe gehört (Noten, Fehlzeiten, Akten, Kürzel) oder Technik ist (Dateien, Sicherung), steht nicht hier, die Suche findet es trotzdem. */
const WZ_GRUPPEN=[["planen","Planen","#8fb3e8"],["material","Material","#c6a0e8"],["unterricht","Unterrichten & fördern","#8fcf9f"],["pruefen","Prüfen & bewerten","#e9b65f"],["zeugnis","Zeugnis & Konferenz","#e9786a"],["eltern","Eltern & Post","#7fd1c7"],["organisieren","Organisieren","#b5aa9b"]];
const WZ_BEREICH={planen:"planen",selbst:"planen",material:"material",unterricht:"unterricht",bewerten:"pruefen",kommunizieren:"eltern",verwaltung:"organisieren",kooperation:"organisieren",entwicklung:"organisieren"};
const WZ_ID={"zeugnis-noten":"zeugnis","zeugnis-asv":"zeugnis",konferenz:"zeugnis",bericht:"zeugnis",dokument:"organisieren",pseudonymisierer:"organisieren"};
const WZ_ANDERSWO=new Set(["notenuebersicht","lerngruppe-neu","fehlzeiten","fehlzeiten-ampel","sicherung","akte","helfer","kuerzelliste","akten-ordner","ausgaben","profil","profil-aendern"]);
const wzGruppe=k=>WZ_ANDERSWO.has(k.id)?null:(WZ_ID[k.id]||WZ_BEREICH[k.bereich]||(k.bereich==="werkzeuge"?"organisieren":null));
const suchNorm=s=>String(s||"").toLowerCase().replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss");
function render(){
  const roh=$("#q").value.trim(),q=suchNorm(roh);
  const byId=id=>ALLE.find(k=>k.id===id);
  const fl=favs.map(byId).filter(Boolean);
  fill("#favs",fl);
  if(!fl.length)$("#favs").innerHTML='<div class="empty">Setze in „Werkzeuge“ einen ★, dann steht das Werkzeug hier.</div>';
  const area=$("#area");area.innerHTML="";
  if(q){
    const woerter=q.split(/\s+/);
    const treffer=ALLE.filter(k=>{const t=suchNorm(k.titel+" "+k.kurz+" "+(k.stichworte||""));return woerter.every(w=>t.includes(w))});
    const ziele=window.saAnsicht?saAnsicht.suchZiele(roh):[];
    $("#all-h").textContent=treffer.length||ziele.length?`Treffer für „${roh}“`:"Nichts gefunden";$("#wz-hinweis").hidden=true;
    const liste=document.createElement("div");liste.className="such-liste";area.appendChild(liste);
    ziele.forEach(z=>{const b=document.createElement("button");b.className="such-ziel";b.innerHTML=`<b>${esc(z.titel)}</b><small>${esc(z.kurz)}</small>`;b.addEventListener("click",z.los);liste.appendChild(b)});
    treffer.forEach(k=>liste.appendChild(kachel(k)));
    if(!treffer.length&&!ziele.length){
      area.innerHTML='<div class="empty"><span>Dafür gibt es noch keinen Knopf. Du kannst den Text direkt als Auftrag an die KI geben.</span><button class="btn primary" id="frei" style="justify-self:start">Als Auftrag an die KI</button></div>';
      $("#frei").addEventListener("click",()=>oeffne({id:"frei",titel:"Freier Auftrag",typ:"claude",felder:[],auftrag:roh}));
    }else{const f=document.createElement("p");f.className="note";f.style.marginTop="10px";f.innerHTML=`Nicht das Richtige? <button class="linkbtn" id="frei">„${esc(roh)}“ als Auftrag an die KI geben</button>`;area.appendChild(f);
      $("#frei").addEventListener("click",()=>oeffne({id:"frei",titel:"Freier Auftrag",typ:"claude",felder:[],auftrag:roh}))}
    matHinweis(roh).catch(()=>{});
  }else{
    $("#all-h").textContent="Werkzeuge";$("#wz-hinweis").hidden=false;
    WZ_GRUPPEN.forEach(([id,name,farbe])=>{const ks=ALLE.filter(k=>wzGruppe(k)===id);if(!ks.length)return;
      const box=document.createElement("section");box.className="wz-gruppe";box.style.setProperty("--c",farbe);
      box.dataset.g=id;const zu=(store.get("klapp-zu",[])||[]).includes("wz-"+id);if(zu)box.classList.add("zu");
      box.innerHTML=`<h3 class="klapp-t" role="button" tabindex="0" aria-expanded="${!zu}" data-klapp="wz-${esc(id)}">${esc(name)}</h3>`;ks.forEach(k=>box.appendChild(kachel(k)));area.appendChild(box)});
  }
}
function merke(k){if(!k||k.id==="frei"||k.id==="live")return;recent=[k.id,...recent.filter(x=>x!==k.id)].slice(0,6);store.set("recent",recent)}

/* ---------- Kürzel-Schutz ---------- */
const istKuerzel=v=>/^[A-Za-zÄÖÜäöü]{1,3}-?\d{1,4}$/.test(v.trim());
const nameVerdacht=v=>/\b(von|für|mit|bei|an|Frau|Herr|Herrn)\s+[A-ZÄÖÜ][a-zäöüß]{2,}\s+[A-ZÄÖÜ][a-zäöüß]{2,}/.test(v)||/\b(Frau|Herr|Herrn)\s+[A-ZÄÖÜ][a-zäöüß]{2,}/.test(v);

/* ---------- Kopieren ---------- */
function kopiere(text,toast,auswahlEl){
  const ok=()=>toast.textContent="Kopiert. In der KI mit "+(window.SA_MAC?"⌘V":"Strg+V")+" einfügen.";
  const fallback=()=>{if(auswahlEl&&auswahlEl.tagName==="TEXTAREA"){auswahlEl.focus();auswahlEl.select()}else if(auswahlEl){const r=document.createRange();r.selectNodeContents(auswahlEl);const s=getSelection();s.removeAllRanges();s.addRange(r)}toast.textContent="Markiert. Mit "+(window.SA_MAC?"⌘C":"Strg+C")+" kopieren."};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(ok,fallback);else fallback();
}

/* ---------- Auftrag an die KI ---------- */
// Aufträge mit Skill (Kacheln) oder Daten aus dem Datenordner brauchen das Plugin in der KI; freie Aufträge und Aufträge mit allem im Text nicht.
const brauchtPlugin=k=>k.plugin===true||(k.plugin!==false&&!!k.skill);
function oeffne(k,vor){
  vor=vor||{};
  const slot=$("#panel-slot");
  if(k.typ==="lokal")return zeigeLokal(k);
  const felder=k.felder||[];
  const f=felder.map(n=>`<label>${LABEL[n]||n}<input id="f-${n}" ${n==="kuerzel"?'class="mono"':""} ${n==="gruppe"?'list="gruppen-liste"':""} placeholder="${PLATZ[n]||""}" value="${esc(vor[n]||(n==="gruppe"?store.get("letzte-gruppe",""):""))}"></label>`).join("");
  const kopierModus=E.claude==="kopieren";
  slot.innerHTML=`<div class="panel" role="region" aria-label="${esc(k.titel)}"><h4>${esc(k.titel)}</h4>${f?`<div class="fields">${f}</div>`:""}
    <textarea class="prompt prompt-edit" id="p-text" spellcheck="true" aria-label="Auftrag an die KI, frei bearbeitbar"></textarea>
    <p class="note p-hinweis" id="p-hinweis">Du kannst den Auftrag hier direkt ergänzen oder umformulieren.</p>${brauchtPlugin(k)?`<p class="note p-plugin" id="p-plugin"><b>ⓘ Braucht das Plugin:</b> Dieser Auftrag nutzt die Schulassistenz-Skills und deinen Datenordner. Das klappt nur in einer KI, in der das Plugin „schulassistenz“ installiert ist, und nicht jede KI kann Plugins. Ohne Plugin bekommst du nur eine allgemeine Antwort.</p>`:""}
    <div class="p-anh" id="p-anh"><label class="btn ghost small p-anh-knopf">Dateien anhängen<input type="file" id="p-datei" multiple hidden accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.docx,.doc,.xlsx,.xls,.csv,.pptx,.txt,.md,.odt,.ods"></label><span class="p-anh-zone" id="p-zone">oder Dateien hierher ziehen</span><span id="p-chips" class="p-chips"></span></div>
    <div class="guard frage" id="p-anh-hinweis" hidden></div><div class="guard" id="p-guard" hidden></div>
    <div class="actions">${kopierModus?`<button class="btn primary" id="p-copy">Auftrag kopieren</button>`:`<a class="btn primary" id="p-open" target="_blank" rel="noopener" href="#">In der KI öffnen</a><button class="btn ghost" id="p-copy">Nur kopieren</button>`}
    <button class="btn ghost" id="p-close">Schließen</button><span class="toast" id="p-toast" role="status"></span></div></div>`;
  const werte=()=>Object.fromEntries(felder.map(n=>[n,$("#f-"+n).value.trim()]));
  const ta=$("#p-text");let gesperrt=false,bearbeitet=false,alt=werte();
  const erzeugt=()=>{const w=werte();return k.auftrag.replace(/\{(\w+)\}/g,(_,n)=>w[n]||"…")};
  const hoehe=()=>{ta.style.height="auto";ta.style.height=Math.min(420,Math.max(90,ta.scrollHeight+4))+"px"};
  const hinweis=()=>{const h=$("#p-hinweis");h.innerHTML=bearbeitet?`Eigene Änderungen bleiben erhalten. Änderst du oben ein Feld, wird nur dieser Wert im Text ausgetauscht. <button class="linkbtn" id="p-reset">Auftrag neu aus den Feldern erzeugen</button>`:"Du kannst den Auftrag hier direkt ergänzen oder umformulieren.";
    const r=$("#p-reset");if(r)r.addEventListener("click",()=>{bearbeitet=false;ta.value=erzeugt()+anhZeile();alt=werte();hinweis();pruefen()})};
  // Feldänderung nach eigener Bearbeitung: alten Wert im Text durch den neuen ersetzen, Rest unverändert lassen
  const feldGeaendert=()=>{const w=werte();
    if(!bearbeitet){ta.value=erzeugt()+anhZeile()}
    else for(const n of felder){const a=alt[n]||"…",b=w[n]||"…";if(a===b)continue;
      const anz=ta.value.split(a).length-1;if(anz>=1&&(a!=="…"||anz===1))ta.value=ta.value.split(a).join(b);
      else{$("#p-hinweis").textContent=`„${LABEL[n]||n}“ steht so nicht mehr im Text. Bitte im Auftrag selbst anpassen.`}}
    alt=w;pruefen()};
  const pruefen=()=>{
    const w=werte();const txt=ta.value;hoehe();
    let warn="";
    if(w.kuerzel&&!istKuerzel(w.kuerzel))warn="Das sieht nicht wie ein Kürzel aus. Bitte nur Kürzel wie K07 oder KV001 eintragen, keine Namen.";
    else if(nameVerdacht(txt))warn="Steht hier ein Name? Bitte durch das Kürzel ersetzen.";
    gesperrt=!!warn;$("#p-guard").hidden=!warn;$("#p-guard").textContent=warn;
    if($("#p-open")){$("#p-open").setAttribute("aria-disabled",warn?"true":"false");$("#p-open").href=claudeUrl(txt)}
    $("#p-copy").disabled=gesperrt;
  };
  slot.querySelectorAll(".fields input").forEach(i=>i.addEventListener("input",feldGeaendert));
  ta.addEventListener("input",()=>{if(!bearbeitet){bearbeitet=true;hinweis()}pruefen()});
  // Anhänge: claude.ai nimmt über den Link keine Dateien mit. Die Seite merkt sich die Auswahl, schreibt sie in den Auftrag
  // und erinnert nach dem Öffnen daran, sie in Claude mit der Büroklammer oder per Ziehen dazuzulegen.
  let anh=[];const ANH_RE=/\n*Angehängte Dateien: .*$/;
  function anhZeile(){return anh.length?`\n\nAngehängte Dateien: ${anh.map(f=>f.name).join(", ")} (lies sie bitte mit)`:""}
  const anhZeichnen=()=>{
    $("#p-chips").innerHTML=anh.map((f,i)=>`<span class="r-chip"><button class="r-chip-w" tabindex="-1">${esc(f.name)} <small>${f.size>1048576?komma(f.size/1048576)+" MB":Math.max(1,Math.round(f.size/1024))+" KB"}</small></button><button class="r-chip-x" data-x="${i}" aria-label="${esc(f.name)} entfernen">✕</button></span>`).join("");
    $("#p-chips").querySelectorAll(".r-chip-x").forEach(b=>b.addEventListener("click",()=>{anh.splice(+b.dataset.x,1);anhZeichnen()}));
    ta.value=ta.value.replace(ANH_RE,"")+anhZeile();
    const h=$("#p-anh-hinweis");h.hidden=!anh.length;
    h.innerHTML=anh.length?`<span><b>Wichtig:</b> Der Link nimmt die Dateien nicht automatisch mit. Nach „${kopierModus?"Auftrag kopieren":"In der KI öffnen"}“ bitte in der KI über die Büroklammer (+) anhängen oder hineinziehen. Stehen Schülernamen darin, vorher mit dem <button class="linkbtn" id="p-pseudo">Pseudonymisierer</button> durch Kürzel ersetzen.</span>`:"";
    const ps=$("#p-pseudo");if(ps)ps.addEventListener("click",()=>{const kk=ALLE.find(x=>x.id==="pseudonymisierer");if(kk)oeffne(kk)});
    $("#p-zone").textContent=anh.length?"weitere hierher ziehen":"oder Dateien hierher ziehen";pruefen()};
  const anhDazu=liste=>{for(const f of liste)if(!anh.some(a=>a.name===f.name&&a.size===f.size))anh.push(f);anhZeichnen()};
  $("#p-datei").addEventListener("change",e=>{anhDazu([...e.target.files]);e.target.value=""});
  const panel=slot.querySelector(".panel");
  ["dragenter","dragover"].forEach(ev=>panel.addEventListener(ev,e=>{if([...(e.dataTransfer?.types||[])].includes("Files")){e.preventDefault();panel.classList.add("drop")}}));
  ["dragleave","drop"].forEach(ev=>panel.addEventListener(ev,e=>{if(ev==="dragleave"&&panel.contains(e.relatedTarget))return;panel.classList.remove("drop")}));
  panel.addEventListener("drop",e=>{if(e.dataTransfer&&e.dataTransfer.files.length){e.preventDefault();anhDazu([...e.dataTransfer.files])}});
  ta.value=erzeugt();pruefen();
  const fertig=()=>{merke(k);const g=$("#f-gruppe");if(g&&g.value.trim())store.set("letzte-gruppe",g.value.trim());setTimeout(render,50)};
  if($("#p-open"))$("#p-open").addEventListener("click",()=>{fertig();if(anh.length)$("#p-toast").textContent=`Die KI ist offen. Jetzt ${anh.length===1?"die Datei":"die "+anh.length+" Dateien"} dort anhängen.`});
  $("#p-copy").addEventListener("click",()=>{if(gesperrt)return;fertig();kopiere(ta.value,$("#p-toast"),ta)});
  $("#p-close").addEventListener("click",()=>{slot.innerHTML=""});
  const erstes=slot.querySelector("input");(erstes||slot.querySelector(".btn")).focus({preventScroll:true});
  slot.scrollIntoView({block:"nearest",behavior:"smooth"});
}

/* ---------- Lokale Ziele ---------- */
function zeigeLokal(k){
  if(k.ziel==="aktion:neue-lerngruppe"){merke(k);setTimeout(render,50);return zeigeNeueGruppe()}
  if(k.ziel==="aktion:notenuebersicht"){merke(k);setTimeout(render,50);if(ordner.zustand!=="an"||!ordner.gruppen.length){const slot=$("#panel-slot");slot.innerHTML=`<div class="panel"><h4>Notenübersicht</h4><p>Dafür braucht die Seite deine Akten. Bitte unter „Lerngruppen“ den Ordner verbinden bzw. „Akten anzeigen“ klicken.</p><div class="actions"><button class="btn ghost" id="p-close">Schließen</button></div></div>`;$("#p-close").addEventListener("click",()=>slot.innerHTML="");return}return zeigeNoten()}
  if(/^werkzeug:/.test(k.ziel||"")){merke(k);setTimeout(render,50);return werkzeugOeffnen(k.ziel.slice(9))}
  if(k.ziel==="aktion:raumzeit"){merke(k);setTimeout(render,50);if(window.saRaumzeit)return window.saRaumzeit.zeigen();const slot=$("#panel-slot");slot.innerHTML=`<div class="panel"><h4>Raum und Termin finden</h4><p>Es fehlt die Datei startseite/raumzeit.js. Bitte den Helfer aktualisieren.</p><div class="actions"><button class="btn ghost" id="p-close">Schließen</button></div></div>`;$("#p-close").addEventListener("click",()=>slot.innerHTML="");return}
  if(k.ziel==="aktion:materiallager"){merke(k);setTimeout(render,50);return zeigeMaterial()}
  if(k.ziel==="aktion:fehlzeiten"){merke(k);setTimeout(render,50);if(window.saFehlzeiten)return window.saFehlzeiten.zeigen();const slot=$("#panel-slot");slot.innerHTML=`<div class="panel"><h4>Fehlzeiten-Ampel</h4><p>Es fehlt die Datei werkzeuge/startseite/fehlzeiten.js. Nach dem nächsten Update ist sie da.</p><div class="actions"><button class="btn ghost" id="p-close">Schließen</button></div></div>`;$("#p-close").addEventListener("click",()=>slot.innerHTML="");return}
  if(k.ziel==="aktion:konferenz"){merke(k);setTimeout(render,50);if(window.saKonferenz)return window.saKonferenz.oeffnen();const slot=$("#panel-slot");slot.innerHTML=`<div class="panel"><h4>Konferenz-Mappe</h4><p>Es fehlt die Datei startseite/konferenz.js. Bitte den Helfer aktualisieren.</p></div>`;return}
  if(k.ziel==="aktion:sicherung"){merke(k);setTimeout(render,50);if(window.saSicherung)return window.saSicherung.zeigen();const slot=$("#panel-slot");slot.innerHTML=`<div class="panel"><h4>Schülerdaten sichern</h4><p>Es fehlt die Datei werkzeuge/startseite/sicherung.js. Nach dem nächsten Update ist sie da (oder „jetzt-aktualisieren“ im Ordner werkzeuge/updater starten).</p><div class="actions"><button class="btn ghost" id="p-close">Schließen</button></div></div>`;$("#p-close").addEventListener("click",()=>slot.innerHTML="");return}
  const slot=$("#panel-slot");merke(k);setTimeout(render,50);
  let body;
  if(k.ziel==="kuerzelliste"){
    body=klVerschluesselt()?`<p>Deine Kürzellisten liegen verschlüsselt in <span class="path" id="p-pfad">${esc(sdPfad("kuerzellisten/"))}</span>. Namen änderst du unter Lerngruppen › Akten › „Kürzelliste bearbeiten“; dort kannst du eine Liste auch vorübergehend für Excel lesbar ablegen.</p>`:`<p>Die Kürzelliste öffnest du in Excel. ${sdExtern()?"Sie liegt im Schülerdaten-Ordner und geht nie an die KI.":"Sie bleibt auf diesem Rechner und wird nie hochgeladen."}</p>`
      +(E.kuerzelliste||sdExtern()?`<p>Deine Liste: <span class="path" id="p-pfad">${esc(sdExtern()?sdPfad("kuerzellisten/"):E.kuerzelliste)}</span></p>`:`<p class="note">Wo deine Liste liegt, kannst du in meine-einstellungen.js unter „kuerzelliste“ eintragen.</p>`)
      +`<p>Vorlage: <span class="path" id="${E.kuerzelliste||sdExtern()?"p-vorlage":"p-pfad"}">${esc(pfad("werkzeuge/pseudonymisierer/Kuerzelliste-Vorlage.xlsx"))}</span></p>`;
  }else{
    const ordnerZiel=/\/$/.test(k.ziel);
    const hinweis=k.ziel==="lerngruppen/"?(freigabe()==="erteilt"?"":"<p class=\"note\">Lernstandsakten legt die KI erst an, wenn die Schulleitung zugestimmt hat. Bis dahin ist dieser Ordner leer oder fehlt.</p>"):"";
    body=`<p><span class="path" id="p-pfad">${esc(zielPfad(k.ziel))}</span></p>${hinweis}
      <p class="note">${window.SA_MAC?(ordnerZiel?"Im Finder: ⌘⇧G drücken, Pfad einfügen, Enter.":"Die Datei kannst du hier im Browser lesen oder im Finder mit einem Editor öffnen."):(ordnerZiel?"Im Explorer: Windows-Taste + E, Pfad oben in die Adresszeile einfügen.":"Die Datei kannst du hier im Browser lesen oder im Explorer mit einem Editor öffnen.")}</p>`;
    if(!(sdExtern()&&SD_ORDNER.some(o=>k.ziel.startsWith(o+"/"))))body+=`<div class="actions"><a class="btn ghost small" href="${esc(k.ziel)}" target="_blank" rel="noopener">Im Browser ansehen</a></div>`;
  }
  slot.innerHTML=`<div class="panel"><h4>${esc(k.titel)}</h4>${body}<div class="actions"><button class="btn primary" id="p-kopie">Pfad kopieren</button><button class="btn ghost" id="p-close">Schließen</button><span class="toast" id="p-toast" role="status"></span></div></div>`;
  $("#p-kopie").addEventListener("click",()=>{const el=$("#p-pfad");kopiere(el.textContent,$("#p-toast"),el);setTimeout(()=>{if($("#p-toast").textContent.startsWith("Kopiert"))$("#p-toast").textContent="Pfad kopiert."},0)});
  $("#p-close").addEventListener("click",()=>slot.innerHTML="");
  slot.scrollIntoView({block:"nearest",behavior:"smooth"});
}

/* Wo die Kürzellisten liegen, für Hinweistexte (IServ, anderer Schülerdaten-Ordner oder Datenordner auf diesem Rechner) */
const listenOrt=()=>sdDav()?"auf IServ":sdExtern()?"im Schülerdaten-Ordner":"auf diesem Rechner";
function namenOrtText(){const el=$("#namen-ort");if(el)el.textContent=`Die KI bekommt nur Kürzel. Namen stehen nur in deiner Kürzelliste ${listenOrt()} und werden nur hier im Browser angezeigt.`}
namenOrtText();

/* ---------- Live ---------- */
function liveLink(){
  const g=$("#live-gruppe").value.trim();
  $("#live-go").disabled=!g;
}
/* Auswahlliste aller Lerngruppen mit Akten (Pauls Wunsch 20.11.): aus dem Akten-Ordner, sonst aus meine-einstellungen.js „lerngruppen“ */
function liveGruppen(){const aus=ordner.gruppen.map(g=>g.id);return aus.length?aus:[...new Set(E.lerngruppen||[])]}
function liveWahlFuellen(){
  const sel=$("#live-gruppe"),alt=sel.value||store.get("letzte-gruppe",""),gs=liveGruppen();
  sel.innerHTML=`<option value="">${gs.length?"Lerngruppe wählen …":"Noch keine Lerngruppen"}</option>`+gs.map(g=>{const n=(ordner.gruppen.find(x=>x.id===g)||{akten:[]}).akten.length;return `<option value="${esc(g)}">${esc(g)}${n?` (${n})`:""}</option>`}).join("");
  sel.value=gs.includes(alt)?alt:"";liveLink();
}
liveWahlFuellen();
$("#live-gruppe").addEventListener("change",()=>{liveLink();const g=$("#live-gruppe").value;if(g)store.set("letzte-gruppe",g)});
/* Im laufenden Raster die Lerngruppe wechseln; der Entwurf der bisherigen Gruppe bleibt gespeichert */
document.addEventListener("change",e=>{if(e.target&&e.target.id==="r-gruppe"&&R&&e.target.value&&e.target.value!==R.gid){rasterSpeichernEntwurf();store.set("letzte-gruppe",e.target.value);$("#live-gruppe").value=e.target.value;rasterStarten(e.target.value,null)}});
$("#live-go").addEventListener("click",()=>{
  const g=$("#live-gruppe").value.trim();if(!g)return;store.set("letzte-gruppe",g);rasterStarten(g,null);
});

/* Beim ersten Öffnen nach einem Chrome-Start fragt IServ wieder nach der Anmeldung (Chrome merkt sie sich nur bis zum Beenden).
   Dann öffnet die Seite das Anmeldefenster einmal von selbst. */
async function davAutoAnmelden(){
  try{if(location.protocol==="file:"||!sdDav()||sdZustand!=="anmelden"||!chrome.storage||!chrome.storage.session)return;
    const {saDavAuto}=await chrome.storage.session.get("saDavAuto");if(saDavAuto)return;
    await chrome.storage.session.set({saDavAuto:Date.now()});await sdVerbinden()}catch{}
}
/* Nach der IServ-Anmeldung im kleinen Fenster (Helfer) Akten und Schulserver sofort neu lesen */
if(window.chrome&&chrome.runtime&&chrome.runtime.onMessage)chrome.runtime.onMessage.addListener(m=>{
  if(m&&m.cmd==="dav-angemeldet"){if(window.saSpiegel&&saSpiegel.zustand().offline)saSpiegel.pruefen();else if(sdDav()&&sdZustand!=="an")sdOeffnen();$("#ordner-note").textContent=""}
  /* ab 0.54.1: Anmeldung geklappt, IServ-Dateidienst aber gestört → wie ein Ausfall behandeln (Doppelsicherung übernimmt) */
  if(m&&m.cmd==="dav-ausfall"){$("#ordner-note").textContent="";if(window.saSpiegel&&saSpiegel.zustand().offline)return saSpiegel.pruefen();
    if(sdDav()&&sdZustand!=="an"){sdHandle=null;sdZustand="fehler";davFehler=m.fehler||"IServ-Dateizugriff gestört";renderOrdner();renderStatus()}}});

/* Werkzeuge im Helfer (ab 0.10): Pseudonymisierer und Abschluss-Check laufen als eigene Seiten des Helfers (werkzeuge/…html).
   Sie sind abgeschottet (kein Zugriff auf Speicher, Ordner oder Netz der Startseite). Der Abschluss-Check bekommt auf Nachfrage
   das Schullogo aus dem Profil (layout „logo: profil/layout/logo.png“), sonst bleibt er ohne Logo. */
const WERKZEUGE={pseudonymisierer:"werkzeuge/pseudonymisierer.html","abschluss-check":"werkzeuge/abschluss-check.html"};
function werkzeugOeffnen(name){
  const url=chrome.runtime.getURL(WERKZEUGE[name]||"");const w=window.open(url,"_blank");
  if(!w)return chrome.runtime.sendMessage({cmd:"tab",url}).catch(()=>{});
  if(name==="pseudonymisierer"){   // ab 0.54: Kürzellisten (verschlüsselt) auf Knopfdruck im Pseudonymisierer an dieses Fenster geben
    const listen=async e=>{
      if(e.source!==w||!e.data||e.data.sa!=="kuerzellisten-bitte")return;
      try{const dateien=window.saKuerzelschutz?await saKuerzelschutz.listenFuerWerkzeug():[];w.postMessage({sa:"kuerzellisten",dateien},"*")}
      catch(x){w.postMessage({sa:"kuerzellisten",fehler:(x&&x.message)||"Die Kürzellisten ließen sich nicht lesen."},"*")}};
    addEventListener("message",listen);
    const zu=setInterval(()=>{if(w.closed){clearInterval(zu);removeEventListener("message",listen)}},5000);
    return}
  if(name!=="abschluss-check")return;
  const antwort=async e=>{
    if(e.source!==w||!e.data||e.data.sa!=="logo-bitte")return;
    removeEventListener("message",antwort);
    try{const src=await profilLogo();if(src)w.postMessage({sa:"logo",src,alt:"Schullogo"},"*")}catch{}
  };
  addEventListener("message",antwort);setTimeout(()=>removeEventListener("message",antwort),60000);
}
async function profilLogo(){
  const t=(ordner.profil&&ordner.profil.text)||"";const m=t.match(/^\s*logo:\s*["']?([^"'#\s]+)/m);
  if(!m||!ordnerHandle||/\.\.|^[a-z]+:/i.test(m[1]))return "";
  const teile=m[1].replace(/\\/g,"/").replace(/^\/+/,"").split("/").filter(Boolean);let d=ordnerHandle;
  for(const x of teile.slice(0,-1))d=await d.getDirectoryHandle(x);
  const f=await (await d.getFileHandle(teile[teile.length-1])).getFile();
  if(!/^image\/(png|jpeg|gif|webp|svg\+xml)$/.test(f.type)||f.size>2e6)return "";
  return await new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(String(r.result));r.onerror=()=>ok("");r.readAsDataURL(f)});
}
/* Eigene Knöpfe, die auf eine HTML-Datei im Datenordner zeigen, öffnet der Helfer als Datei.
   Braucht beim Helfer „Zugriff auf Datei-URLs zulassen“. Sonst: Pfad zum Kopieren. */
async function dateiWerkzeug(k){
  const basis=window.saDateiOrdner?await window.saDateiOrdner():"";
  const url=basis?basis+k.ziel.split("/").map(encodeURIComponent).join("/"):"";
  let ok=false;if(url){try{const r=await chrome.runtime.sendMessage({cmd:"datei-oeffnen",url});ok=!!(r&&r.ok)}catch{}}
  if(ok)return;
  const slot=$("#panel-slot");
  slot.innerHTML=`<div class="panel"><h4>${esc(k.titel)}</h4><p>Dieses Werkzeug liegt noch als Datei in deinem Datenordner und lässt sich von hier nicht direkt öffnen. Öffne es im Explorer per Doppelklick:</p><p><span class="path">${esc(pfad(k.ziel))}</span></p><p class="note">Oder beim Schulassistenz-Helfer (chrome://extensions › Details) „Zugriff auf Datei-URLs zulassen“ einschalten, dann öffnet der Knopf es direkt.</p><div class="actions"><button class="btn ghost" id="p-close">Schließen</button></div></div>`;
  $("#p-close").addEventListener("click",()=>{slot.innerHTML=""});
}

/* ---------- Datenordner lesen (Edge, Chrome) ---------- */
const kannOrdner="showDirectoryPicker" in window;
const IDB={
  db(){return new Promise((res,rej)=>{const r=indexedDB.open("schulassistenz",1);r.onupgradeneeded=()=>r.result.createObjectStore("h");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})},
  async get(k){try{const d=await this.db();return await new Promise(res=>{const r=d.transaction("h").objectStore("h").get(k);r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)})}catch{return null}},
  async set(k,v){try{const d=await this.db();await new Promise(res=>{const t=d.transaction("h","readwrite");t.objectStore("h").put(v,k);t.oncomplete=res;t.onerror=res})}catch{}}
};
async function unterordner(h,name){try{return await h.getDirectoryHandle(name)}catch{return null}}
async function lies(fh){try{return await (await fh.getFile()).text()}catch{return ""}}
function profilAuslesen(t){
  const m=(re)=>{const x=t.match(re);return x?x[1].trim().replace(/^['"]|['"]$/g,""):""};
  const schule=m(/^\s*schule:\s*(.+?)\s*(#.*)?$/m),land=m(/^\s*bundesland:\s*(.+?)\s*(#.*)?$/m);
  let f=m(/^\s*ki_freigabe_schulleitung:\s*(.+?)\s*(#.*)?$/m).toLowerCase();
  f=/^(ja|erteilt|true)/.test(f)?"erteilt":/^(nein|nicht)/.test(f)?"nicht erteilt":"offen";
  const lf=parseInt(m(/^\s*loeschfrist_monate:\s*(.+?)\s*(#.*)?$/m),10);
  return {schule:[schule,land].filter(Boolean).join(", "),freigabe:f,loeschfrist:isNaN(lf)?null:lf};
}
const offenZaehlen=t=>(t.match(/\|\s*offen\s*$/gim)||[]).length;
const letztesDatum=t=>{const d=[...t.matchAll(/^\s*-\s*(\d{4}-\d{2}-\d{2})/gm)].map(x=>x[1]).sort();return d.length?d[d.length-1]:""};
const datumDE=d=>d?d.split("-").reverse().join("."):"";
async function ordnerLesen(h){
  const sdr=sdExtern()?sdHandle:h;
  const prof=await unterordner(h,"profil"),werk=await unterordner(h,"werkzeuge"),lg=sdr?await unterordner(sdr,"lerngruppen"):null;
  if(!prof&&!werk&&!(await unterordner(h,"lerngruppen"))&&!lg){ordner={zustand:"falsch",gruppen:[],profil:null};return}
  let profil=null;
  if(prof){try{const pt=await lies(await prof.getFileHandle("profil.md"));profil=profilAuslesen(pt);profil.text=pt}catch{}}
  const gruppen=[];
  if(lg){
    for await(const [name,gh] of lg.entries()){
      if(gh.kind!=="directory")continue;
      const akten=[];let gruppeText="";
      for await(const [fn,fh] of gh.entries()){
        if(fh.kind!=="file"||!/\.md$/i.test(fn))continue;
        const t=await lies(fh);
        if(fn.toLowerCase()==="gruppe.md"){gruppeText=t;continue}
        akten.push({kuerzel:fn.replace(/\.md$/i,""),text:t,offen:offenZaehlen(t),letzte:letztesDatum(t)});
      }
      akten.sort((a,b)=>a.kuerzel.localeCompare(b.kuerzel,"de",{numeric:true}));
      const offen=akten.reduce((s,a)=>s+a.offen,0)+offenZaehlen(gruppeText);
      const letzte=[letztesDatum(gruppeText),...akten.map(a=>a.letzte)].filter(Boolean).sort().pop()||"";
      gruppen.push({id:name,akten,gruppeText,offen,letzte});
    }
    gruppen.sort((a,b)=>a.id.localeCompare(b.id,"de",{numeric:true}));
  }
  let aufgaben=[];
  try{const pl=await h.getDirectoryHandle("planung");aufgaben=aufgabenLesen(await lies(await pl.getFileHandle("aufgaben.md")))}catch{}
  try{const pl=await h.getDirectoryHandle("planung");const t=await lies(await pl.getFileHandle("stundenplan.ics"));if(t&&!plan.events.length)planUebernehmen(t,"Datei planung/stundenplan.ics")}catch{}
  await kalDateienLesen(h);await namenSammeln(sdr,gruppen.map(g=>g.id));await verknLaden(sdr);
  ordner={zustand:"an",gruppen,profil,hatAkten:!!lg,aufgaben,nurAkten:!prof&&!werk};   // nurAkten: verbunden ist vermutlich der Schülerdaten-Ordner statt des Datenordners
  renderWoche();if(!$("#kal-sec").hidden)renderKalender();
  if(window.saNachLesen)window.saNachLesen().catch(e=>console.warn(e));   // umzug.js: Einstellungen mitnehmen, Kürzellisten für den Helfer
}
async function ordnerStart(nachfragen){
  if(!kannOrdner){ordner.zustand="nicht";return renderOrdner()}
  const h=await IDB.get("datenordner");
  if(!h){ordner.zustand="aus";return renderOrdner()}
  let p=await h.queryPermission({mode:"read"});
  if(p!=="granted"&&nachfragen)p=await h.requestPermission({mode:"read"});
  if(p!=="granted"){ordner.zustand="erlauben";return renderOrdner()}
  if(window.saNachVerbinden&&await window.saNachVerbinden(h))return;
  ordnerHandle=h;await sdStart(nachfragen);await ordnerLesen(h);renderOrdner();renderStatus();
}
async function sdStart(nachfragen){
  if(!sdExtern()){sdHandle=null;sdZustand="aus";return}
  if(sdDav()){
    if(!helferDa()){sdHandle=null;sdZustand="helfer";return}
    const basis=String(E.schuelerdaten).trim().replace(/\/?$/,"/");
    const h=new DavOrdner(basis,"schuelerdaten");
    try{await h.laden();sdHandle=h;sdZustand="an";davFehler=null}
    catch(e){sdHandle=null;davFehler=e.message;
      if(e.anmelden)sdZustand="anmelden";
      else if(e.fehlt){try{const teile=basis.replace(/\/$/,"").split("/");const name=decodeURIComponent(teile.pop());await davRuf("ordner",basis);const h2=new DavOrdner(basis,name);h2.kinder=new Map();sdHandle=h2;sdZustand="an";davFehler=null}catch(e2){sdZustand="fehler";davFehler=e2.message}}
      else sdZustand="fehler"}
    return}
  const h=await IDB.get("schuelerdaten");
  if(!h){sdHandle=null;sdZustand="aus";return}
  let p="prompt";try{p=await h.queryPermission({mode:"read"});if(p!=="granted"&&nachfragen)p=await h.requestPermission({mode:"read"})}catch{}
  if(p!=="granted"){sdHandle=null;sdZustand="erlauben";return}
  sdHandle=h;sdZustand="an";
}
async function sdOeffnen(){await sdStart(true);if(ordnerHandle)await ordnerLesen(ordnerHandle);renderOrdner();renderStatus()}
async function sdVerbinden(){
  if(sdDav()){if(sdZustand==="anmelden"){try{await davRuf("anmelden",String(E.schuelerdaten).trim())}catch{}$("#ordner-note").textContent="Im kleinen Fenster bei IServ anmelden (Benutzername und Passwort wie immer). Das Fenster schließt sich danach von selbst. Tipp: „Passwort speichern“ in Chrome erspart das Tippen beim nächsten Mal.";return}
    return sdOeffnen()}
  try{
    const h=await window.showDirectoryPicker({id:"schuelerdaten",mode:"readwrite"});
    if(await existiert(h,"profil")||await existiert(h,"werkzeuge")){$("#ordner-note").textContent="Das ist dein Datenordner. Für die Schülerdaten bitte den Ordner auf IServ wählen (z. B. „schulassistenz-daten“ in „Eigene“).";return}
    await IDB.set("schuelerdaten",h);sdHandle=h;sdZustand="an";
    if(ordnerHandle)await ordnerLesen(ordnerHandle);
  }catch(e){if(e&&e.name==="AbortError")return;$("#ordner-note").textContent="Der Ordner ließ sich nicht öffnen. Ist das IServ-Laufwerk verbunden und bist du angemeldet?";return}
  renderOrdner();renderStatus();
}
/* Ordner, in dem diese Seite liegt (aus der Adresse), z. B. C:\Users\…\OneDrive\#Schule\schulassistenz */
function seitenOrdner(){try{if(location.protocol!=="file:")return String(E.datenordner||"");let p=decodeURIComponent(location.pathname).replace(/\/[^\/]*$/,"");if(/^\/[A-Za-z]:/.test(p))p=p.slice(1);else if(window.SA_MAC)return p;return p.replace(/\//g,"\\")}catch{return ""}}
const DATENORDNER_HILFE=()=>{const o=seitenOrdner();return (location.protocol==="file:"?"Gemeint ist der Ordner, in dem diese Startseite liegt":(window.SA_MAC?"Gemeint ist dein schulassistenz-Ordner (z. B. in Dokumente oder OneDrive)":"Gemeint ist dein schulassistenz-Ordner (meist im OneDrive unter #Schule)"))+(o?" („"+o+"“)":"")+", also dein Ordner mit profil/ und werkzeuge/. Er enthält keine Schülerdaten. Akten und Kürzellisten holt die Seite"+(sdDav()?(window.SA_MAC?" über den Schulassistenz-Helfer direkt von IServ. Einen im Finder verbundenen IServ-Ordner hier nicht wählen.":" über den Schulassistenz-Helfer direkt von IServ. Den IServ-Ordner (Laufwerk Z: oder I:) hier nicht wählen: Chrome lehnt Netzlaufwerke mit „enthält Systemdateien“ ab."):" aus dem Schülerdaten-Ordner.")};
async function ordnerVerbinden(){
  try{
    const h=await window.showDirectoryPicker({id:"schulassistenz",mode:"read"});
    await IDB.set("datenordner",h);ordnerHandle=h;await sdStart(true);await ordnerLesen(h);
    if(ordner.zustand==="falsch"){await IDB.set("datenordner",null);ordnerHandle=null}
    else if(window.saNachVerbinden&&await window.saNachVerbinden(h))return;
  }catch(e){if(e&&e.name==="AbortError"){if(ordner.zustand!=="an")$("#ordner-note").textContent="Kein Ordner gewählt. "+DATENORDNER_HILFE();return}
    $("#ordner-note").textContent="Der Ordner ließ sich nicht öffnen. "+DATENORDNER_HILFE();return}
  renderOrdner();renderStatus();
}
function renderOrdner(){
  setTimeout(renderEinrichtung,0);if(window.saSicherung)setTimeout(window.saSicherung.erinnern,0);if(window.saFehlzeiten)setTimeout(window.saFehlzeiten.aktualisieren,0);
  const namen=[...new Set([...(E.lerngruppen||[]),...ordner.gruppen.map(g=>g.id)])];
  $("#gruppen-liste").innerHTML=namen.map(n=>`<option value="${esc(n)}">`).join("");
  liveWahlFuellen();
  liveLink();
  const box=$("#groups"),note=$("#ordner-note"),act=$("#ordner-actions");box.innerHTML="";act.innerHTML="";
  const knopf=(text,fn,cls)=>{const b=document.createElement("button");b.className="btn small "+(cls||"ghost");b.textContent=text;b.addEventListener("click",fn);act.appendChild(b)};
  if(ordner.zustand==="an"&&sdExtern()&&sdZustand!=="an"){
    namen.forEach(n=>{const d=document.createElement("div");d.className="group";d.style.cursor="default";d.innerHTML=`<b>${esc(n)}</b>`;box.appendChild(d)});
    if(sdDav()){
      if(sdZustand==="helfer")note.textContent="Akten und Kürzellisten liegen auf IServ. Dafür braucht die Seite den Schulassistenz-Helfer ab Version 0.4 (Einrichtung oben).";
      else if(sdZustand==="anmelden"){note.textContent="Akten und Kürzellisten liegen auf IServ. Der Browser braucht einmal je Sitzung deine IServ-Anmeldung für den Dateizugriff.";knopf("Bei IServ anmelden",sdVerbinden,"primary")}
      else note.textContent="IServ-Ordner nicht erreichbar"+(davFehler?": "+davFehler:".");
      knopf("Erneut versuchen",sdOeffnen,sdZustand==="anmelden"?"ghost":"primary");return}
    if(sdZustand==="erlauben"){note.textContent="Akten und Kürzellisten liegen im Schülerdaten-Ordner ("+sdPfad("")+"). Der Browser fragt einmal je Sitzung, ob die Seite ihn öffnen darf.";knopf("Schülerdaten öffnen",sdOeffnen,"primary")}
    else{note.textContent="Akten und Kürzellisten liegen im Schülerdaten-Ordner ("+sdPfad("")+"). Verbinde ihn einmal auf diesem PC. "+(window.SA_MAC?"Ist es ein IServ-Ordner, muss er im Finder verbunden sein (⌘K).":"Ist es ein IServ-Laufwerk, muss es im Explorer verbunden sein.");knopf("Schülerdaten-Ordner verbinden",sdVerbinden,"primary")}
    knopf("Anderen Schülerdaten-Ordner wählen",sdVerbinden);
    return;
  }
  if(ordner.zustand==="an"&&ordner.gruppen.length){
    ordner.gruppen.forEach(g=>{
      const b=document.createElement("button");b.className="group";
      b.innerHTML=`<b>${esc(g.id)}</b>${g.offen?`<span class="pill open" title="offene Punkte in den Akten">${g.offen}</span>`:""}<small>${g.akten.length} Kinder${g.letzte?" · zuletzt "+datumDE(g.letzte):""}</small>`;
      b.dataset.g=g.id;b.addEventListener("click",()=>window.saAnsicht?saAnsicht.gruppe(g.id):zeigeGruppe(g));box.appendChild(b);
    });
    // Helfer 0.23: Noten, Kürzel, Code-Zuordnung stehen in der Lerngruppe; Sichern und Neu einlesen unter ⚙
    note.textContent="";
    knopf("+ Neue Lerngruppe",zeigeNeueGruppe);if(sdExtern())umzugPruefen().then(n=>{if(n)knopf("Schülerdaten umziehen ("+n+")",zeigeUmzug,"primary")});
  }else if(ordner.zustand==="an"){
    namen.forEach(n=>{const d=document.createElement("div");d.className="group";d.style.cursor="default";d.innerHTML=`<b>${esc(n)}</b><span class="pill">noch keine Akten</span>`;box.appendChild(d)});
    note.textContent=freigabe()==="erteilt"?"Datenordner verbunden. Noch keine Lerngruppen angelegt.":"Datenordner verbunden. Lernstandsakten gibt es erst, wenn die Schulleitung zugestimmt hat. Bis dahin bleibt dieser Bereich leer.";
    if(freigabe()==="erteilt")knopf("Neue Lerngruppe",zeigeNeueGruppe,"primary");
    knopf("Neu einlesen",()=>ordnerStart(true));
    if(sdExtern())umzugPruefen().then(n=>{if(n){knopf("Schülerdaten umziehen ("+n+")",zeigeUmzug,"primary");note.textContent="Der Schülerdaten-Ordner ist noch leer. Deine Akten und Kürzellisten liegen noch im Datenordner. Mit „Schülerdaten umziehen“ kopierst du sie hinüber."}});
  }else{
    namen.forEach(n=>{const d=document.createElement("div");d.className="group";d.style.cursor="default";d.innerHTML=`<b>${esc(n)}</b>`;box.appendChild(d)});
    if(ordner.zustand==="nicht")note.textContent="Akten direkt anzeigen geht in Edge oder Chrome. In diesem Browser funktionieren alle anderen Knöpfe.";
    else if(ordner.zustand==="erlauben"){note.textContent="Der Browser fragt einmal je Sitzung, ob die Seite deinen Datenordner lesen darf.";knopf("Akten anzeigen",()=>ordnerStart(true),"primary")}
    else if(ordner.zustand==="falsch"){note.textContent="In diesem Ordner liegen weder profil/ noch werkzeuge/ noch lerngruppen/. "+DATENORDNER_HILFE();knopf("Anderen Ordner wählen",ordnerVerbinden,"primary")}
    else{note.textContent="Verbinde einmal auf diesem PC deinen Datenordner. "+DATENORDNER_HILFE()+" Das ist nötig, wenn Chrome neu eingerichtet oder die Websitedaten gelöscht wurden.";knopf("Datenordner verbinden",ordnerVerbinden,"primary")}
  }
}
function zeigeGruppe(g){
  const slot=$("#panel-slot");
  slot.innerHTML=`<div class="panel"><div class="p-kopf"><h4>Akten ${esc(g.id)}</h4><span class="sp"></span><label class="r-skala">Sortieren <select id="g-sort">${SORT_OPT.map(([k,v])=>`<option value="${k}"${store.get("akten-sort","kuerzel")===k?" selected":""}>${v}</option>`).join("")}</select></label><button class="btn ghost small" id="g-liste" title="Namen in der Kürzelliste korrigieren oder ergänzen. Die Namen bleiben ${listenOrt()} und gehen nicht an die KI.">Kürzelliste bearbeiten</button><button class="btn ghost small" id="g-noten">Notenübersicht</button><button class="btn ghost small" id="g-namen" aria-pressed="${store.get("akten-namen",false)}">${store.get("akten-namen",false)?"Namen ausblenden":"Namen einblenden"}</button></div>
    <div class="kids" id="kids" data-gid="${esc(g.id)}" data-fach="${esc(((g.gruppeText||"").match(/^fach:\s*(.+)$/m)||[])[1]||"")}">${g.gruppeText?`<button class="kid" data-k="">Gruppe</button>`:""}${g.akten.map(a=>`<button class="kid" data-k="${esc(a.kuerzel)}">${esc(a.kuerzel)}${a.offen?`<span class="o">${a.offen}</span>`:""}</button>`).join("")}</div>
    <p class="note" id="akte-hint">Kürzel anklicken, um die Akte zu lesen. Orange Zahlen sind offene Punkte.</p>
    <p class="note" id="g-wer" hidden></p>
    <p class="note ile-kind" id="g-ile" hidden></p>
    <pre class="prompt" id="akte" hidden></pre>
    <div class="actions"><button class="btn primary" id="akte-claude" hidden>Mit KI besprechen</button><button class="btn ghost" id="akte-ile" hidden title="Für dieses Kind einen Eintrag für ILE PLUS in LEB-online vormerken (Aktennotiz, Fördermaßnahme, ILE …). Der Helfer füllt das Formular dort vor, du speicherst selbst.">ILE+ vormerken</button><button class="btn ghost" id="kind-weg" hidden>Kürzel entfernen</button><button class="btn ghost" id="kind-neu">Kürzel hinzufügen</button><button class="btn ghost" id="p-close">Schließen</button><span class="toast" id="g-toast" role="status"></span></div>
    <div class="guard frage" id="g-frage" hidden></div></div>`;
  let aktiv=null,namen={};
  const nameVon=k=>{const n=namen[k];return n?[n.vor,n.nach].filter(Boolean).join(" "):""};
  function namenSetzen(){const an=store.get("akten-namen",false);
    slot.querySelectorAll(".kid[data-k]").forEach(b=>{const k=b.dataset.k;if(!k)return;let s=b.querySelector(".nm");
      const n=an?nameVon(k):"";if(!s){s=document.createElement("span");s.className="nm";b.insertBefore(s,b.querySelector(".o"))}s.textContent=n?" · "+n:"";b.title=n?n+" (Doppelklick auf den Namen ändert ihn)":"";if(n){s.dataset.nmK=k;s.dataset.nmG=g.id}});
    const w=$("#g-wer");const n=an&&aktiv?nameVon(aktiv):"";w.hidden=!n;w.textContent=n?`${aktiv}: ${n} (Name nur hier angezeigt, geht nicht an die KI)`:"";
    const gb=$("#g-namen");gb.textContent=an?"Namen ausblenden":"Namen einblenden";gb.setAttribute("aria-pressed",String(an))}
  $("#g-namen").addEventListener("click",async()=>{store.set("akten-namen",!store.get("akten-namen",false));if(store.get("akten-namen",false)&&!Object.keys(namen).length)namen=await namenLesen(g.id);namenSetzen();
    if(store.get("akten-namen",false)&&!Object.values(namen).some(n=>n.vor||n.nach)){$("#g-toast").textContent=`In der Kürzelliste von ${g.id} stehen noch keine Namen.`}});
  if(store.get("akten-namen",false))namenLesen(g.id).then(m=>{namen=m;namenSetzen();kidsOrdnen()});
  async function kidsOrdnen(){const art=store.get("akten-sort","kuerzel");
    if(art!=="kuerzel"&&!Object.keys(namen).length)namen=await namenLesen(g.id);
    const box=$("#kids");if(!box)return;const knoepfe=[...box.querySelectorAll(".kid[data-k]")].filter(b=>b.dataset.k);
    const ord=sortiereKuerzel(knoepfe.map(b=>b.dataset.k),namen,art);ord.forEach(k=>box.appendChild(knoepfe.find(b=>b.dataset.k===k)))}
  $("#g-sort").addEventListener("change",e=>{store.set("akten-sort",e.target.value);kidsOrdnen()});
  $("#g-noten").addEventListener("click",()=>zeigeNoten(g.id));
  $("#g-liste").addEventListener("click",()=>kuerzellisteBearbeiten(g));
  kidsOrdnen();
  slot.querySelectorAll(".kid").forEach(b=>b.addEventListener("click",()=>{
    slot.querySelectorAll(".kid").forEach(x=>x.setAttribute("aria-pressed","false"));b.setAttribute("aria-pressed","true");
    aktiv=b.dataset.k;const a=g.akten.find(x=>x.kuerzel===aktiv);
    $("#akte-claude").hidden=false;$("#akte-ile").hidden=!aktiv||!ileAn();
    $("#kind-weg").hidden=!(a&&akteLeer(a.text));$("#g-frage").hidden=true;
    akteZeigen();namenSetzen();ileKindZeile($("#g-ile"),g.id,aktiv,gFach());
  }));
  const gFach=()=>((g.gruppeText||"").match(/^fach:\s*(.+)$/m)||[])[1]||"";
  if(ileAn())ileGruppeMarken(slot,g.id).catch(()=>{/* Merkliste nicht lesbar (ohne Erweiterung): nur keine Zahlen */});
  function akteZeigen(){
    const a=g.akten.find(x=>x.kuerzel===aktiv);const and=aktiv?verknAndere(aktiv,g.id):[];
    const andAkten=and.map(x=>{const gg=ordner.gruppen.find(y=>y.id===x.g);const aa=gg&&gg.akten.find(y=>y.kuerzel===x.k);return aa?{g:x.g,k:x.k,text:aa.text}:null}).filter(Boolean);
    const alle=store.get("akte-alle",true)&&andAkten.length>0;
    const h=$("#akte-hint");h.hidden=!and.length;
    h.innerHTML=and.length?`Dasselbe Kind hat auch: ${and.map(x=>`<button class="linkbtn" data-g="${esc(x.g)}" data-k="${esc(x.k)}">${esc(x.k)} (${esc(x.g)})</button>`).join(", ")}${andAkten.length?` · <button class="linkbtn" id="akte-umschalten">${alle?"nur diese Gruppe zeigen":"alle Fächer zusammen zeigen"}</button>`:""}`:"";
    h.querySelectorAll("button[data-k]").forEach(b=>b.addEventListener("click",()=>{const gg=ordner.gruppen.find(y=>y.id===b.dataset.g);if(!gg)return;zeigeGruppe(gg);const z=$(`.kid[data-k="${b.dataset.k}"]`);if(z)z.click()}));
    if($("#akte-umschalten"))$("#akte-umschalten").addEventListener("click",()=>{store.set("akte-alle",!alle);akteZeigen()});
    $("#akte").hidden=false;
    $("#akte").textContent=!a?g.gruppeText:alle?akteGesamt([{g:g.id,k:aktiv,text:a.text},...andAkten]):a.text;
  }
  $("#akte-ile").addEventListener("click",()=>{if(aktiv)ileDialog(g.id,aktiv,gFach())});
  $("#akte-claude").addEventListener("click",()=>{
    const k=ALLE.find(x=>x.id==="akte")||{id:"akte",titel:"Akte befragen",typ:"claude",felder:["gruppe","kuerzel"],auftrag:"Was steht in der Lernstandsakte von {kuerzel} in {gruppe}?"};
    const and=aktiv?verknAndere(aktiv,g.id):[];
    oeffne(aktiv?{...k,auftrag:k.auftrag+(and.length?` Dasselbe Kind hat auch die Kürzel ${and.map(x=>x.k+" ("+x.g+")").join(", ")}; bitte diese Akten einbeziehen.`:"")}:{...k,felder:["gruppe"],auftrag:"Fasse die Lerngruppen-Akte von {gruppe} zusammen."},{gruppe:g.id,kuerzel:aktiv});
  });
  const frage=(text,ja,fn)=>{const f=$("#g-frage");f.hidden=false;f.innerHTML=`<span>${text}</span> <button class="btn primary small" id="gf-ja">${esc(ja)}</button> <button class="btn ghost small" id="gf-nein">Abbrechen</button>`;
    $("#gf-nein").addEventListener("click",()=>{f.hidden=true});$("#gf-ja").addEventListener("click",()=>{f.hidden=true;fn()});$("#gf-nein").focus()};
  $("#kind-neu").addEventListener("click",()=>{const neu=naechstesKuerzel(g);
    if(!neu){$("#g-toast").textContent="Kürzel-Muster der Gruppe nicht erkannt.";return}
    frage(`Wirklich ein weiteres Kürzel <b>${esc(neu)}</b> in ${esc(g.id)} anlegen? Die Gruppe hat dann ${g.akten.length+1} Kinder.`,`${neu} anlegen`,()=>kuerzelHinzufuegen(g))});
  $("#kind-weg").addEventListener("click",()=>{if(!aktiv)return;const k=aktiv;
    const and=verknAndere(k,g.id);if(and.length){$("#g-toast").textContent=`${k} ist mit ${and.map(x=>x.k).join(", ")} verknüpft. Bitte zuerst die Verknüpfung lösen.`;return}
    frage(`Kürzel <b>${esc(k)}</b> aus ${esc(g.id)} entfernen? Die Akte ist leer. Sie wird gelöscht, das Kürzel verschwindet aus der Gruppe und aus der CSV-Kürzelliste.`,`${k} entfernen`,()=>kuerzelEntfernen(g,k))});
  $("#p-close").addEventListener("click",()=>slot.innerHTML="");
  slot.scrollIntoView({block:"nearest",behavior:"smooth"});
}

/* ---------- Lerngruppen anlegen (schreibt in den Datenordner) ---------- */
function schuljahrJetzt(){const d=new Date(),y=d.getFullYear(),a=d.getMonth()>=7?y:y-1;return `${a}/${String(a+1).slice(2)}`}
function loeschDatum(sj){const ende=2000+parseInt(sj.split("/")[1],10);const mon=(ordner.profil&&ordner.profil.loeschfrist)||12;
  const d=new Date(Date.UTC(ende,6,31));d.setUTCMonth(d.getUTCMonth()+mon);return d.toISOString().slice(0,10)}
const heuteISO=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`};
function belegtePraefixe(){const s=new Set();ordner.gruppen.forEach(g=>g.akten.forEach(a=>{const m=a.kuerzel.match(/^[A-Za-zÄÖÜ]+/);if(m)s.add(m[0].toUpperCase())}));return s}
function praefixVorschlag(fach){const b=belegtePraefixe();const kand=[...(fach||"").toUpperCase().replace(/[^A-ZÄÖÜ]/g,""),..."ABCDEFGHJKLMNOPQRSTUVWXYZ"];
  for(const c of kand)if(!b.has(c))return c;for(const a of "ABCDEFGHJKLMNOPQRSTUVWXYZ")for(const c of "ABCDEFGHJKLMNOPQRSTUVWXYZ")if(!b.has(a+c))return a+c;return "X"}
async function schreibRecht(){
  if(!ordnerHandle)throw new Error("Bitte zuerst unter „Lerngruppen“ den Datenordner verbinden.");
  let p=await ordnerHandle.queryPermission({mode:"readwrite"});
  if(p!=="granted")p=await ordnerHandle.requestPermission({mode:"readwrite"});
  if(p!=="granted")throw new Error("Ohne Schreibzugriff kann die Seite nichts anlegen. Beim Nachfragen des Browsers „Änderungen speichern“ erlauben.");
  return ordnerHandle;
}
async function sdSchreib(){
  if(!sdExtern())return schreibRecht();
  if(!sdHandle)throw new Error("Bitte zuerst unter „Lerngruppen“ den Schülerdaten-Ordner verbinden ("+sdPfad("")+").");
  let p=await sdHandle.queryPermission({mode:"readwrite"});
  if(p!=="granted")p=await sdHandle.requestPermission({mode:"readwrite"});
  if(p!=="granted")throw new Error("Ohne Schreibzugriff auf den Schülerdaten-Ordner kann die Seite nichts speichern.");
  return sdHandle;
}
async function schreibe(dir,name,text){const fh=await dir.getFileHandle(name,{create:true});const w=await fh.createWritable();await w.write(text);await w.close()}
async function existiert(dir,name){try{await dir.getFileHandle(name);return true}catch{try{await dir.getDirectoryHandle(name);return true}catch{return false}}}
const kindAkte=(k,id,sj,ld)=>`---\nkuerzel: ${k}\nlerngruppe: ${id}\nschuljahr: ${sj}\nangelegt: ${heuteISO()}\nloeschen_ab: ${ld}\n---\n## Leistungen\n## Lernstand\n## Arbeits- und Sozialverhalten\n## Ziele und Maßnahmen\n## Vereinbarungen\n## Termine\n`;
function zeigeNeueGruppe(vorschlag){
  const slot=$("#panel-slot");
  if(ordner.zustand!=="an"){
    slot.innerHTML=`<div class="panel"><h4>Neue Lerngruppe</h4><p>Dafür braucht die Seite Zugriff auf deinen Datenordner. Bitte unter „Lerngruppen“ zuerst „Datenordner verbinden“ bzw. „Akten anzeigen“ klicken.</p><div class="actions"><button class="btn ghost" id="p-close">Schließen</button></div></div>`;
    $("#p-close").addEventListener("click",()=>slot.innerHTML="");slot.scrollIntoView({block:"nearest",behavior:"smooth"});return;
  }
  if(freigabe()!=="erteilt"){
    slot.innerHTML=`<div class="panel"><h4>Neue Lerngruppe</h4><p>Lernstandsakten gibt es erst, wenn die Schulleitung zugestimmt hat. Trag die Freigabe im Schulprofil ein (Kachel „Schulprofil ändern“).</p><div class="actions"><button class="btn ghost" id="p-close">Schließen</button></div></div>`;
    $("#p-close").addEventListener("click",()=>slot.innerHTML="");slot.scrollIntoView({block:"nearest",behavior:"smooth"});return;
  }
  const sj=schuljahrJetzt();
  slot.innerHTML=`<div class="panel" role="region" aria-label="Neue Lerngruppe"><h4>Neue Lerngruppe</h4>
    <div id="ng-wu"></div>
    <div class="fields">
      <label>Kurzname<input id="ng-id" class="mono" placeholder="z. B. 9b-bio"></label>
      <label>Fach<input id="ng-fach" placeholder="z. B. Biologie"></label>
      <label>Jahrgang<input id="ng-jg" placeholder="z. B. 9" inputmode="numeric"></label>
      <label>Kurs oder Klasse<input id="ng-kurs" placeholder="z. B. Klasse 9b, E-Kurs, eA"></label>
      <label>Anzahl Kinder<input id="ng-n" type="number" min="1" max="60" placeholder="z. B. 24"></label>
      <label>Kürzel beginnen mit<input id="ng-pre" class="mono" maxlength="2" placeholder="z. B. B"></label>
      <label>Schuljahr<input id="ng-sj" value="${sj}"></label>
    </div>
    <p class="note" id="ng-vorschau"></p>
    <div class="guard" id="ng-guard" hidden></div>
    <div class="actions"><button class="btn primary" id="ng-go">Anlegen</button><button class="btn ghost" id="p-close">Abbrechen</button><span class="toast" id="ng-toast" role="status"></span></div>
    <p class="note" id="ng-note">Die Seite legt im Datenordner den Ordner der Lerngruppe mit Gruppenakte und einer leeren Akte je Kürzel an, dazu unter kuerzellisten/ eine Kürzelliste${klVerschluesselt()?" (verschlüsselt). Die Namen trägst du danach hier auf der Startseite ein.":" (CSV, öffnet in Excel). Dort trägst du die Namen ein."} Nichts davon geht an die KI.</p></div>`;
  let preHand=false;
  const v=()=>({id:$("#ng-id").value.trim().toLowerCase().replace(/\s+/g,"-"),fach:$("#ng-fach").value.trim(),jg:$("#ng-jg").value.trim(),kurs:$("#ng-kurs").value.trim(),n:parseInt($("#ng-n").value,10),pre:$("#ng-pre").value.trim().toUpperCase(),sj:$("#ng-sj").value.trim()});
  const pruefe=()=>{
    const x=v();if(!preHand)$("#ng-pre").value=praefixVorschlag(x.fach);x.pre=$("#ng-pre").value.trim().toUpperCase();
    let w="";
    if(x.id&&!/^[a-z0-9äöü][a-z0-9äöü-]{1,30}$/.test(x.id))w="Kurzname nur aus Kleinbuchstaben, Ziffern und Bindestrich, z. B. 9b-bio.";
    else if(x.id&&ordner.gruppen.some(g=>g.id===x.id))w="Diese Lerngruppe gibt es schon.";
    else if(x.pre&&!/^[A-ZÄÖÜ]{1,2}$/.test(x.pre))w="Kürzel-Anfang: ein oder zwei Buchstaben.";
    else if(x.pre&&belegtePraefixe().has(x.pre))w=`Kürzel mit ${x.pre} gibt es schon in einer anderen Lerngruppe. Bitte einen anderen Buchstaben wählen.`;
    else if(x.sj&&!/^\d{4}\/\d{2}$/.test(x.sj))w="Schuljahr bitte wie 2026/27 schreiben.";
    else if(nameVerdacht(x.fach+" "+x.kurs))w="Steht hier ein Name? Bitte keine Namen eintragen.";
    $("#ng-guard").hidden=!w;$("#ng-guard").textContent=w;
    const ok=!w&&x.id&&x.fach&&x.n>0&&x.n<=60&&x.pre&&x.sj;
    $("#ng-go").disabled=!ok;
    $("#ng-vorschau").textContent=ok?`Legt an: lerngruppen/${x.id}/ mit ${x.n} Akten (${x.pre}01 bis ${x.pre}${String(x.n).padStart(2,"0")}), Löschdatum ${datumDE(loeschDatum(x.sj))}.`:"";
  };
  $("#ng-pre").addEventListener("input",()=>{preHand=!!$("#ng-pre").value.trim();pruefe()});
  // Vorschlag aus der geführten Einrichtung (Kurse aus dem WebUntis-Stundenplan, Checkliste 15)
  if(vorschlag&&typeof vorschlag==="object")for(const [f,id] of [["id","ng-id"],["fach","ng-fach"],["jg","ng-jg"],["kurs","ng-kurs"]])if(vorschlag[f])$("#"+id).value=String(vorschlag[f]);
  // Kursliste aus WebUntis (kursliste.js): füllt die Felder und merkt sich die Namen für die Kürzelliste
  const kl=window.saKursliste&&saWuMehr.kann()?saKursliste.imFormular({box:$("#ng-wu"),setzen:(f,n)=>{if(f)for(const [k,id] of [["id","ng-id"],["fach","ng-fach"],["jg","ng-jg"],["kurs","ng-kurs"]])$("#"+id).value=f[k]||"";
    $("#ng-n").readOnly=!!n;$("#ng-n").title=n?"Die Anzahl kommt aus der Kursliste von WebUntis":"";if(n)$("#ng-n").value=String(n);$("#ng-note").hidden=!!n;pruefe()}}):null;
  slot.querySelectorAll("input").forEach(i=>{if(i.id!=="ng-pre")i.addEventListener("input",pruefe)});pruefe();
  $("#ng-go").addEventListener("click",async()=>{
    const x=v();$("#ng-go").disabled=true;$("#ng-toast").textContent="Lege an …";
    try{
      const root=await schreibRecht(),sd=await sdSchreib();
      const lg=await sd.getDirectoryHandle("lerngruppen",{create:true});
      if(await existiert(lg,x.id))throw new Error("Diese Lerngruppe gibt es schon.");
      const gd=await lg.getDirectoryHandle(x.id,{create:true});
      const ks=Array.from({length:x.n},(_,i)=>x.pre+String(i+1).padStart(2,"0"));
      const ld=loeschDatum(x.sj);
      await schreibe(gd,"gruppe.md",`---\nlerngruppe: ${x.id}\nfach: ${x.fach}\njahrgang: ${x.jg}\nkurs: ${x.kurs}\nschuljahr: ${x.sj}\nanzahl: ${x.n}\nkuerzel: [${ks.join(", ")}]\nangelegt: ${heuteISO()}\nloeschen_ab: ${ld}\n---\n## Leistungen\n## Schwerpunkte\n## Unterricht\n## Termine\n`);
      for(const k of ks)await schreibe(gd,k+".md",kindAkte(k,x.id,x.sj,ld));
      const kd=await klOrdner(sd,{create:true}),namen=!!(kl&&kl.namen());
      const csv="\ufeffVorname;Nachname;Kürzel;Schüler-Code\r\n"+(namen?kl.zeilen(ks):ks.map(k=>`;;${k};`)).join("\r\n")+"\r\n";
      const gabEs=await existiert(kd,`Kuerzelliste-${x.id}.csv`)||await existiert(kd,`Kuerzelliste-${x.id}.xlsx`);
      if(!gabEs)await schreibe(kd,`Kuerzelliste-${x.id}.csv`,csv);
      if(namen)kl.angelegt(x.id);
      await ordnerLesen(root);renderOrdner();await new Promise(r=>setTimeout(r,60));   // renderOrdner zeichnet die offene Lerngruppe kurz danach neu; die Meldung soll stehen bleiben
      if(namen){slot.innerHTML="";saAnsicht.gruppe(x.id,"akten");
        saAnsicht.toast(`${x.id} ist angelegt, mit ${x.n} Akten von ${ks[0]} bis ${ks[ks.length-1]}. `+(gabEs?"Eine Kürzelliste mit diesem Namen gab es schon, der Helfer hat sie nicht verändert. Prüfe sie unter „Namen & Kürzel“ mit „Mit WebUntis abgleichen“.":"Die Namen aus WebUntis stehen in der Kürzelliste (Reiter „Namen & Kürzel“)."));return}
      if(klVerschluesselt()){const g2=ordner.gruppen.find(y=>y.id===x.id);
        slot.innerHTML=`<div class="panel"><h4>${esc(x.id)} angelegt</h4><p>${x.n} Akten von ${esc(ks[0])} bis ${esc(ks[ks.length-1])}. Trag jetzt die Namen ein. Die Kürzelliste liegt verschlüsselt ${listenOrt()} und geht nie an die KI.</p><div class="actions"><button class="btn primary" id="p-namen">Namen eintragen</button><button class="btn ghost" id="p-close">Schließen</button></div></div>`;
        $("#p-namen").addEventListener("click",()=>{if(g2)kuerzellisteBearbeiten(g2)});$("#p-close").addEventListener("click",()=>slot.innerHTML="");$("#p-namen").focus();return}
      slot.innerHTML=`<div class="panel"><h4>${esc(x.id)} angelegt</h4><p>${x.n} Akten von ${esc(ks[0])} bis ${esc(ks[ks.length-1])}. Trag jetzt in der Kürzelliste die Namen ein. Sie liegt ${listenOrt()} und geht nie an die KI.</p><p><span class="path" id="p-pfad">${esc(sdPfad("kuerzellisten/Kuerzelliste-"+x.id+".csv"))}</span></p><div class="actions"><button class="btn primary" id="p-kopie">Pfad kopieren</button><button class="btn ghost" id="p-close">Schließen</button><span class="toast" id="p-toast" role="status"></span></div></div>`;
      $("#p-kopie").addEventListener("click",()=>kopiere($("#p-pfad").textContent,$("#p-toast"),$("#p-pfad")));
      $("#p-close").addEventListener("click",()=>slot.innerHTML="");
    }catch(e){$("#ng-toast").textContent="";$("#ng-guard").hidden=false;$("#ng-guard").textContent=(e&&e.message)||"Anlegen hat nicht geklappt.";$("#ng-go").disabled=false}
  });
  $("#p-close").addEventListener("click",()=>slot.innerHTML="");
  $(vorschlag&&vorschlag.id?"#ng-n":"#ng-id").focus({preventScroll:true});slot.scrollIntoView({block:"nearest",behavior:"smooth"});
}
function naechstesKuerzel(g){
  const m=(g.akten[0]||{}).kuerzel?.match(/^([A-Za-zÄÖÜ]+)(\d+)$/);if(!m)return "";
  const max=Math.max(...g.akten.map(a=>parseInt((a.kuerzel.match(/(\d+)$/)||[0,0])[1],10)));
  return m[1]+String(max+1).padStart(m[2].length,"0");
}
/* leer = nur Kopf und Überschriften, keine Einträge */
const akteLeer=t=>!String(t||"").replace(/^---[\s\S]*?\n---\s*/,"").split(/\r?\n/).some(z=>z.trim()&&!/^#/.test(z.trim()));
async function kuerzelEntfernen(g,k){
  const t=$("#g-toast");
  try{
    const root=await schreibRecht(),sd=await sdSchreib();
    const gd=await (await sd.getDirectoryHandle("lerngruppen")).getDirectoryHandle(g.id);
    const a=g.akten.find(x=>x.kuerzel===k);
    const aktuell=await lies(await gd.getFileHandle(k+".md"));
    if(!a||!akteLeer(aktuell))throw new Error(`In der Akte ${k} steht inzwischen etwas. Sie wird nicht gelöscht.`);
    await gd.removeEntry(k+".md");
    if(g.gruppeText){const re=new RegExp("(^kuerzel:\\s*\\[)(.*)\\]","m");
      const nt=g.gruppeText.replace(re,(_,a1,l)=>a1+l.split(",").map(x=>x.trim()).filter(x=>x&&x!==k).join(", ")+"]").replace(/^anzahl:\s*(\d+)/m,(_,n)=>`anzahl: ${Math.max(0,+n-1)}`);
      await schreibe(gd,"gruppe.md",nt)}
    let hinweis="";
    try{const kl=await klOrdner(sd);
      try{const fh=await kl.getFileHandle(`Kuerzelliste-${g.id}.csv`);const alt=await (await fh.getFile()).text();
        const zeilen=alt.split(/\r?\n/);const neu=zeilen.filter(z=>!new RegExp("^[;,]*"+k+"[;,]*$").test(z.trim()));
        if(neu.length<zeilen.length){const w=await fh.createWritable();await w.write(neu.join("\r\n"));await w.close()}
        else if(zeilen.some(z=>z.split(/[;,]/).map(x=>x.trim()).includes(k)))hinweis=` In der Kürzelliste steht bei ${k} ein Name, die Zeile bitte selbst löschen.`}
      catch{}
      if(!hinweis&&await existiert(kl,`Kuerzelliste-${g.id}.xlsx`))hinweis=` Falls du ${k} in die Excel-Kürzelliste eingetragen hast, die Zeile dort bitte selbst löschen.`}catch{}
    await ordnerLesen(root);renderOrdner();
    const g2=ordner.gruppen.find(x=>x.id===g.id);if(g2)zeigeGruppe(g2);
    $("#g-toast").textContent=`${k} entfernt.${hinweis}`;
  }catch(e){t.textContent=(e&&e.message)||"Hat nicht geklappt."}
}
async function kuerzelHinzufuegen(g){
  const t=$("#g-toast");
  try{
    const root=await schreibRecht(),sd=await sdSchreib();
    const lg=await sd.getDirectoryHandle("lerngruppen");const gd=await lg.getDirectoryHandle(g.id);
    const m=(g.akten[0]||{}).kuerzel?.match(/^([A-Za-zÄÖÜ]+)(\d+)$/);
    if(!m)throw new Error("Kürzel-Muster der Gruppe nicht erkannt.");
    const pre=m[1],breite=m[2].length;
    const max=Math.max(...g.akten.map(a=>parseInt((a.kuerzel.match(/(\d+)$/)||[0,0])[1],10)));
    const neu=pre+String(max+1).padStart(breite,"0");
    const sj=(g.gruppeText.match(/^schuljahr:\s*(.+)$/m)||[0,schuljahrJetzt()])[1].trim();
    const ld=(g.gruppeText.match(/^loeschen_ab:\s*(.+)$/m)||[0,loeschDatum(sj)])[1].trim();
    await schreibe(gd,neu+".md",kindAkte(neu,g.id,sj,ld));
    if(g.gruppeText){const nt=g.gruppeText.replace(/^kuerzel:\s*\[(.*)\]/m,(_,l)=>`kuerzel: [${l?l+", ":""}${neu}]`).replace(/^anzahl:\s*(\d+)/m,(_,n)=>`anzahl: ${+n+1}`);await schreibe(gd,"gruppe.md",nt)}
    try{const kl=await klOrdner(sd);const fh=await kl.getFileHandle(`Kuerzelliste-${g.id}.csv`);const alt=await (await fh.getFile()).text();
      const w=await fh.createWritable();await w.write(alt.replace(/\r?\n?$/,"\r\n")+`;;${neu}\r\n`);await w.close()}catch{}
    await ordnerLesen(root);renderOrdner();
    const g2=ordner.gruppen.find(x=>x.id===g.id);if(g2)zeigeGruppe(g2);
    $("#g-toast").textContent=`${neu} angelegt. Namen in der Kürzelliste ergänzen.`;
  }catch(e){t.textContent=(e&&e.message)||"Hat nicht geklappt."}
}

/* ---------- Kürzelliste bearbeiten (Pauls Wunsch 20.11.): Namen direkt auf der Startseite korrigieren ----------
   Liest und schreibt nur die lokale Kürzelliste (xlsx bevorzugt, sonst csv) im Schülerdaten-Ordner. Namen gehen nie an Claude. */
function kuerzelSpalten(zeilen){
  const kopf=Math.max(0,zeilen.findIndex(z=>(z||[]).some(x=>/^(k(ü|ue)rzel|code|pseudonym)$/i.test(String(x||"").trim()))));
  const h=(zeilen[kopf]||[]).map(x=>String(x||"").trim().toLowerCase());
  const iV=h.findIndex(x=>x.startsWith("vorname")),iN=h.findIndex(x=>x.startsWith("nachname"));
  let iK=h.findIndex(x=>/k(ü|ue)rzel|pseudonym/.test(x));if(iK<0)iK=h.findIndex(x=>/code/.test(x));
  const iC=h.findIndex((x,i)=>i!==iK&&/code/.test(x));
  return {kopf,iV,iN,iK,iC,titel:(zeilen[kopf]||[]).map(x=>String(x||"").trim())}}
async function kuerzellisteLaden(gid){
  const sd=sdRoot();if(!sd)throw new Error("Bitte zuerst unter „Lerngruppen“ den Datenordner verbinden.");
  let kl=null;try{kl=await klOrdner(sd)}catch{}
  if(kl)for(const art of ["xlsx","csv"]){let fh;try{fh=await kl.getFileHandle(`Kuerzelliste-${gid}.${art}`)}catch{continue}
    const f=await fh.getFile();
    if(art==="xlsx"){const buf=await f.arrayBuffer();return {art,name:`Kuerzelliste-${gid}.xlsx`,buf,zeilen:await xlsxZeilen(buf)}}
    const text=await f.text();const z0=text.replace(/^﻿/,"").split(/\r?\n/)[0]||"";
    return {art,name:`Kuerzelliste-${gid}.csv`,sep:(z0.match(/;/g)||[]).length>=(z0.match(/,/g)||[]).length?";":",",zeilen:csvZeilen(text)}}
  return {art:"neu",name:`Kuerzelliste-${gid}.csv`,sep:";",zeilen:[["Vorname","Nachname","Kürzel","Schüler-Code"]]}}
const spaltenBuchstabe=n=>{let s="";n++;while(n>0){const r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26)}return s};
/* Ändert in der Excel-Datei nur die Namens-Zellen im ersten Blatt; Formatierung und alles andere bleibt. */
async function xlsxNamenSchreiben(buf,sp,werte){
  const Z=window.saSicherung;if(!Z)throw new Error("Excel-Dateien kann die Seite gerade nicht schreiben (Sicherungsteil nicht geladen). Bitte Seite neu laden.");
  const teile=await Z.zipEntpacken(new Uint8Array(buf));const blatt=teile.find(t=>t.rel==="xl/worksheets/sheet1.xml");
  if(!blatt)throw new Error("Erstes Tabellenblatt nicht gefunden.");
  const td=new TextDecoder(),dp=new DOMParser();const ss=[];const sx=teile.find(t=>t.rel==="xl/sharedStrings.xml");
  if(sx){const d=dp.parseFromString(td.decode(sx.bytes),"application/xml");for(const si of d.getElementsByTagName("si"))ss.push([...si.getElementsByTagName("t")].map(t=>t.textContent).join(""))}
  const roh=td.decode(blatt.bytes);const kopfzeile=(roh.match(/^\s*<\?xml[^>]*\?>/)||[""])[0];
  const doc=dp.parseFromString(roh,"application/xml");if(doc.getElementsByTagName("parsererror").length)throw new Error("Die Excel-Datei ist nicht lesbar.");
  const NS=doc.documentElement.namespaceURI;const sd=doc.getElementsByTagNameNS(NS,"sheetData")[0];
  const zellwert=c=>{const t=c.getAttribute("t");if(t==="s")return ss[+((c.getElementsByTagNameNS(NS,"v")[0]||{}).textContent)]||"";
    if(t==="inlineStr")return [...c.getElementsByTagNameNS(NS,"t")].map(x=>x.textContent).join("");return (c.getElementsByTagNameNS(NS,"v")[0]||{}).textContent||""};
  const zelle=(row,nr,col,wert)=>{if(col<0)return;const ref=spaltenBuchstabe(col)+nr;
    let c=[...row.getElementsByTagNameNS(NS,"c")].find(x=>spalteNr(x.getAttribute("r")||"A")===col);
    if(!c){if(!wert)return;c=doc.createElementNS(NS,"c");c.setAttribute("r",ref);
      const danach=[...row.getElementsByTagNameNS(NS,"c")].find(x=>spalteNr(x.getAttribute("r")||"A")>col);row.insertBefore(c,danach||null)}
    if(zellwert(c)===wert)return;
    while(c.firstChild)c.removeChild(c.firstChild);c.removeAttribute("t");
    if(wert){c.setAttribute("t","inlineStr");const is=doc.createElementNS(NS,"is"),t=doc.createElementNS(NS,"t");
      t.setAttributeNS("http://www.w3.org/XML/1998/namespace","xml:space","preserve");t.textContent=wert;is.appendChild(t);c.appendChild(is)}};
  const offen=new Map(Object.entries(werte));let maxR=0,maxC=Math.max(sp.iV,sp.iN,sp.iK,sp.iC);
  for(const row of [...sd.getElementsByTagNameNS(NS,"row")]){const nr=+row.getAttribute("r")||0;maxR=Math.max(maxR,nr);
    const kc=[...row.getElementsByTagNameNS(NS,"c")].find(x=>spalteNr(x.getAttribute("r")||"A")===sp.iK);
    const k=kc?zellwert(kc).trim():"";if(!k||!offen.has(k))continue;
    const w=offen.get(k);offen.delete(k);zelle(row,nr,sp.iV,w.vor);zelle(row,nr,sp.iN,w.nach);zelle(row,nr,sp.iC,w.code)}
  for(const [k,w] of offen){const nr=++maxR;const row=doc.createElementNS(NS,"row");row.setAttribute("r",String(nr));sd.appendChild(row);
    [[sp.iV,w.vor],[sp.iN,w.nach],[sp.iK,k],[sp.iC,w.code]].filter(x=>x[0]>=0).sort((a,b)=>a[0]-b[0]).forEach(([col,v])=>zelle(row,nr,col,v))}
  const dim=doc.getElementsByTagNameNS(NS,"dimension")[0];if(dim&&maxR)dim.setAttribute("ref","A1:"+spaltenBuchstabe(maxC)+maxR);
  blatt.bytes=new TextEncoder().encode((kopfzeile?kopfzeile+"\n":"")+new XMLSerializer().serializeToString(doc));
  return Z.zipBauen(teile)}
function csvNamenSchreiben(liste,sp,werte){
  const zeilen=liste.zeilen.map(z=>[...z]);const offen=new Map(Object.entries(werte));const breite=Math.max(...zeilen.map(z=>z.length),sp.iK+1);
  const setze=(z,i,v)=>{if(i<0)return;while(z.length<=i)z.push("");z[i]=v};
  zeilen.slice(sp.kopf+1).forEach(z=>{const k=String(z[sp.iK]||"").trim();if(!offen.has(k))return;const w=offen.get(k);offen.delete(k);setze(z,sp.iV,w.vor);setze(z,sp.iN,w.nach);setze(z,sp.iC,w.code)});
  for(const [k,w] of offen){const z=Array(breite).fill("");setze(z,sp.iV,w.vor);setze(z,sp.iN,w.nach);setze(z,sp.iK,k);setze(z,sp.iC,w.code);zeilen.push(z)}
  const q=v=>{v=String(v??"");return /["\r\n]/.test(v)||v.includes(liste.sep)?'"'+v.replace(/"/g,'""')+'"':v};
  return "﻿"+zeilen.map(z=>z.map(q).join(liste.sep)).join("\r\n")+"\r\n"}
/* Beim Wechsel in den Reiter rufen zwei Stellen gleichzeitig: Die zweite wartet auf die erste, sonst zeichnet sie eine schon benutzte Ansicht neu. */
const klLaeuft=new Map();
async function kuerzellisteBearbeiten(g){
  if(!klLaeuft.has(g.id))klLaeuft.set(g.id,kuerzellisteZeichnen(g).finally(()=>klLaeuft.delete(g.id)));
  return klLaeuft.get(g.id);
}
async function kuerzellisteZeichnen(g){
  const slot=$("#panel-slot");const zurueck=()=>{const g2=ordner.gruppen.find(x=>x.id===g.id);if(g2)zeigeGruppe(g2);else slot.innerHTML=""};
  const meld=m=>{const t=$("#g-toast")||$("#kn-toast")||$("#kl-toast");if(t)t.textContent=m};
  let liste;try{liste=await kuerzellisteLaden(g.id)}catch(e){meld((e&&e.message)||"Kürzelliste nicht lesbar.");return}
  const sp=kuerzelSpalten(liste.zeilen);
  if(sp.iK<0){meld(`In ${liste.name} fehlt die Spalte „Kürzel“. Bitte die Datei einmal in Excel prüfen.`);return}
  if(sp.iV<0||sp.iN<0){meld(`In ${liste.name} fehlen die Spalten „Vorname“ und „Nachname“. Bitte die Datei einmal in Excel prüfen.`);return}
  const tausch=store.get("namen-tausch",false);
  const versch=window.saKuerzelschutz?await saKuerzelschutz.verschluesselt(liste.name).catch(()=>false):false;
  const ausDatei={};liste.zeilen.slice(sp.kopf+1).forEach(z=>{const k=String(z[sp.iK]||"").trim();if(k&&!ausDatei[k])ausDatei[k]={vor:String(z[sp.iV]??"").trim(),nach:String(z[sp.iN]??"").trim(),code:sp.iC>=0?String(z[sp.iC]??"").trim():""}});
  const ks=[...new Set([...g.akten.map(a=>a.kuerzel),...Object.keys(ausDatei)])].sort((a,b)=>a.localeCompare(b,"de",{numeric:true}));
  const titelV=tausch?sp.titel[sp.iN]:sp.titel[sp.iV],titelN=tausch?sp.titel[sp.iV]:sp.titel[sp.iN];
  slot.innerHTML=`<div class="panel"><div class="p-kopf"><h4>Kürzelliste ${esc(g.id)}</h4><span class="sp"></span><button class="btn ghost small" id="kl-zurueck">Zurück zu den Akten</button></div>
    <p class="note">Hier korrigierst du Namen oder trägst fehlende ein. Gespeichert wird direkt in <span class="path">${esc(sdPfad("kuerzellisten/"+liste.name))}</span>${liste.art==="neu"?" (die Datei wird neu angelegt)":""}${versch||(liste.art==="neu"&&klVerschluesselt())?", verschlüsselt":""}. Die Namen bleiben ${listenOrt()} und gehen nie an die KI.</p>
    <div id="kl-wu"></div>
    <div class="r-tab-wrap"><table class="r-tab kl-tab" id="kl-tab"><thead><tr><th>Kürzel</th><th>${esc(titelV||"Vorname")}</th><th>${esc(titelN||"Nachname")}</th>${sp.iC>=0?`<th>${esc(sp.titel[sp.iC])}</th>`:""}<th></th></tr></thead><tbody>${ks.map(k=>{const n=ausDatei[k]||{vor:"",nach:"",code:""};const a=tausch?n.nach:n.vor,b=tausch?n.vor:n.nach;
      return `<tr data-k="${esc(k)}"><td class="m"><b>${esc(k)}</b></td><td><input data-f="a" value="${esc(a)}" autocomplete="off" spellcheck="false" aria-label="${esc(titelV||"Vorname")} ${esc(k)}"></td><td><input data-f="b" value="${esc(b)}" autocomplete="off" spellcheck="false" aria-label="${esc(titelN||"Nachname")} ${esc(k)}"></td>${sp.iC>=0?`<td><input data-f="c" class="mono" value="${esc(n.code)}" autocomplete="off" spellcheck="false" style="max-width:9em" aria-label="Code ${esc(k)}"></td>`:""}<td><small>${[g.akten.some(x=>x.kuerzel===k)?"":"keine Akte",ausDatei[k]?"":"fehlt bisher in der Liste"].filter(Boolean).join(", ")}</small> <small class="kl-weg"></small></td></tr>`}).join("")}</tbody></table></div>
    <p class="note" id="kl-info"></p>
    <div class="actions"><button class="btn primary" id="kl-speichern" disabled>Speichern</button><button class="btn ghost" id="kl-verwerfen" disabled>Änderungen verwerfen</button>${versch?`<button class="btn ghost" id="kl-excel" title="Legt die Liste vorübergehend lesbar daneben, z. B. für weitere Tabellenblätter. Danach fragt die Startseite, ob sie die Änderungen übernimmt.">Für Excel lesbar ablegen</button>`:""}<span class="toast" id="kl-toast" role="status"></span></div></div>`;
  const zeilenWerte=()=>[...slot.querySelectorAll("#kl-tab tbody tr")].map(tr=>{const v=f=>{const i=tr.querySelector(`input[data-f="${f}"]`);return i?i.value.replace(/\s+/g," ").trim():""};
    const a=v("a"),b=v("b");return {k:tr.dataset.k,vor:tausch?b:a,nach:tausch?a:b,code:sp.iC>=0?v("c").toUpperCase():""}});
  const geaendert=()=>zeilenWerte().filter(w=>{const o=ausDatei[w.k];return o?(o.vor!==w.vor||o.nach!==w.nach||(sp.iC>=0&&o.code.toUpperCase()!==w.code)):(w.vor||w.nach||w.code)});
  const pruefe=()=>{const ae=geaendert();
    slot.querySelectorAll("#kl-tab tbody tr").forEach(tr=>tr.classList.toggle("fehlt",ae.some(w=>w.k===tr.dataset.k)));
    const ws=zeilenWerte();const doppelt=ws.filter((w,i)=>(w.vor||w.nach)&&ws.findIndex(x=>x.vor===w.vor&&x.nach===w.nach)!==i).map(w=>w.k);
    const codes=sp.iC>=0?ws.filter((w,i)=>w.code&&ws.findIndex(x=>x.code===w.code)!==i).map(w=>w.k):[];
    $("#kl-info").textContent=(ae.length?`${ae.length} ${ae.length===1?"Zeile":"Zeilen"} geändert (markiert). `:"")+(doppelt.length?`Gleicher Name doppelt bei ${doppelt.join(", ")}. `:"")+(codes.length?`Gleicher Code doppelt bei ${codes.join(", ")}. `:"")+(ws.some(w=>!w.vor&&!w.nach)?`Ohne Namen: ${ws.filter(w=>!w.vor&&!w.nach).length}.`:"");
    $("#kl-speichern").disabled=!ae.length;$("#kl-verwerfen").disabled=!ae.length};
  slot.querySelectorAll("#kl-tab input").forEach(i=>{i.addEventListener("input",()=>{pruefe();$("#kl-toast").textContent=""});
    i.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();const alle=[...slot.querySelectorAll(`#kl-tab input[data-f="${i.dataset.f}"]`)];const n=alle[alle.indexOf(i)+1];if(n)n.focus()}})});
  // Schreibweisen, die im LEB-Kasten vorgemerkt wurden, gleich einsetzen (gespeichert wird erst mit „Speichern“)
  let lebVorgemerkt=[];
  try{if(window.chrome&&chrome.storage&&chrome.storage.local){const {saLebNamen}=await chrome.storage.local.get("saLebNamen");lebVorgemerkt=(saLebNamen||[]).filter(x=>x.gruppe===g.id);
    lebVorgemerkt.forEach(x=>{const tr=[...slot.querySelectorAll("#kl-tab tbody tr")].find(t=>t.dataset.k===x.k);if(!tr)return;
      const a=tr.querySelector('input[data-f="a"]'),b=tr.querySelector('input[data-f="b"]');if(a)a.value=tausch?x.nach:x.vor;if(b)b.value=tausch?x.vor:x.nach})}}catch{}
  pruefe();
  if(window.saKursliste&&saWuMehr.kann()){
    const weg=w=>slot.querySelectorAll("#kl-tab tbody tr").forEach(tr=>{tr.querySelector(".kl-weg").textContent=w.ks.has(tr.dataset.k)?`nicht mehr im Kurs (WebUntis, ${datumDE(w.tag)})`:""});
    weg(saKursliste.wegVon(g.id));
    saKursliste.inListe(g,{box:$("#kl-wu"),weg,zeilen:()=>zeilenWerte().map(w=>tausch?{k:w.k,vor:w.nach,nach:w.vor}:{k:w.k,vor:w.vor,nach:w.nach}),ungespeichert:()=>geaendert().length>0,
      setzen:(k,n)=>{const tr=[...slot.querySelectorAll("#kl-tab tbody tr")].find(t=>t.dataset.k===k);if(!tr)return;tr.querySelector('input[data-f="a"]').value=n.vor;tr.querySelector('input[data-f="b"]').value=n.nach;pruefe()},
      neuZeichnen:async m=>{await kuerzellisteBearbeiten(ordner.gruppen.find(y=>y.id===g.id)||g);saAnsicht.toast(m)}})}
  if(lebVorgemerkt.length)$("#kl-toast").textContent=`${lebVorgemerkt.length} ${lebVorgemerkt.length===1?"Schreibweise":"Schreibweisen"} aus LEB-online eingesetzt (markiert). Prüfen und „Speichern“ klicken.`;
  if($("#kl-excel"))$("#kl-excel").addEventListener("click",async()=>{const t=$("#kl-toast");
    try{t.textContent="Lege die lesbare Fassung ab …";const p=await saKuerzelschutz.lesbarAnlegen(liste.name);
      t.textContent=`Lesbar abgelegt: ${p}. Nach dem Bearbeiten in Excel speichern und schließen; oben auf der Startseite dann „Änderungen übernehmen“ oder „Lesbare Fassung verwerfen“.`}
    catch(e){t.textContent=(e&&e.message)||"Das hat nicht geklappt. Deine verschlüsselte Liste ist unverändert."}});
  $("#kl-zurueck").addEventListener("click",()=>{if(geaendert().length&&!$("#kl-zurueck").dataset.sicher){$("#kl-zurueck").dataset.sicher="1";$("#kl-toast").textContent="Noch nicht gespeichert. Nochmal klicken verwirft die Änderungen.";return}zurueck()});
  $("#kl-verwerfen").addEventListener("click",async()=>{if(lebVorgemerkt.length)try{const {saLebNamen}=await chrome.storage.local.get("saLebNamen");await chrome.storage.local.set({saLebNamen:(saLebNamen||[]).filter(x=>x.gruppe!==g.id)})}catch{}kuerzellisteBearbeiten(g)});
  $("#kl-speichern").addEventListener("click",async()=>{const t=$("#kl-toast");const ae=geaendert();if(!ae.length)return;
    $("#kl-speichern").disabled=true;t.textContent="Speichere …";
    try{
      const sd=await sdSchreib();const kl=await klOrdner(sd,{create:true});
      const frisch=await kuerzellisteLaden(g.id);   // kurz vor dem Schreiben neu lesen, falls die Datei inzwischen in Excel geändert wurde
      if(frisch.art!==liste.art)throw new Error("Die Kürzelliste wurde inzwischen ersetzt. Bitte „Änderungen verwerfen“ und neu eintragen.");
      const sp2=kuerzelSpalten(frisch.zeilen);const werte={};ae.forEach(w=>werte[w.k]={vor:w.vor,nach:w.nach,code:w.code});
      const daten=frisch.art==="xlsx"?await xlsxNamenSchreiben(frisch.buf,sp2,werte):csvNamenSchreiben(frisch,sp2,werte);
      const fh=await kl.getFileHandle(frisch.name,{create:true});const w=await fh.createWritable();await w.write(daten);await w.close();
      try{if(lebVorgemerkt.length){const {saLebNamen}=await chrome.storage.local.get("saLebNamen");await chrome.storage.local.set({saLebNamen:(saLebNamen||[]).filter(x=>x.gruppe!==g.id)})}}catch{}
      await kuerzellisteBearbeiten(g);$("#kl-toast").textContent=`Gespeichert: ${ae.length} ${ae.length===1?"Zeile":"Zeilen"} in ${frisch.name}.`;
    }catch(e){t.textContent=/NoModification|InvalidState|locked|gesperrt/i.test(String(e&&(e.name+e.message)))?"Die Datei ist gerade gesperrt (in Excel geöffnet?). Bitte Excel schließen und nochmal speichern.":(e&&e.message)||"Speichern hat nicht geklappt.";$("#kl-speichern").disabled=false}});
  slot.scrollIntoView({block:"nearest",behavior:"smooth"});
}

/* ---------- Woche: Stundenplan (iCal aus WebUntis o. ä.) und Aufgabenliste ---------- */
const TAGE=["Mo","Di","Mi","Do","Fr"];
let wocheOffset=0;
let plan={events:[],stand:"",quelle:""};
function icsLesen(text){
  const zeilen=text.replace(/\r\n[ \t]/g,"").replace(/\n[ \t]/g,"").split(/\r?\n/);
  const out=[];let e=null;
  const datum=(v,par)=>{const m=v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);if(!m)return null;
    const [_,Y,M,D,h="0",mi="0",se="0",z]=m;return z?new Date(Date.UTC(+Y,+M-1,+D,+h,+mi,+se)):new Date(+Y,+M-1,+D,+h,+mi,+se)};
  const unesc=v=>v.replace(/\\n/gi," ").replace(/\\([,;\\])/g,"$1").trim();
  for(const z of zeilen){
    if(z==="BEGIN:VEVENT"){e={};continue}
    if(z==="END:VEVENT"){if(e&&e.start)out.push(e);e=null;continue}
    if(!e)continue;
    const i=z.indexOf(":");if(i<0)continue;
    const kopf=z.slice(0,i),wert=z.slice(i+1),name=kopf.split(";")[0].toUpperCase();
    if(name==="DTSTART"){e.start=datum(wert.trim());e.ganz=/^\d{8}$/.test(wert.trim())}else if(name==="DTEND")e.ende=datum(wert);
    else if(name==="SUMMARY")e.titel=unesc(wert);else if(name==="LOCATION")e.raum=unesc(wert);
    else if(name==="DESCRIPTION")e.info=unesc(wert);else if(name==="RRULE")e.rrule=wert.trim();else if(name==="UID")e.uid=wert.trim();else if(name==="RECURRENCE-ID")e.rid=datum(wert.trim());
    else if(name==="EXDATE")(e.exdate=e.exdate||[]).push(...wert.split(",").map(v=>{const d=datum(v.trim());return d?`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`:""}));else if(name==="STATUS")e.status=wert.trim().toUpperCase();
  }
  return out.filter(x=>x.start instanceof Date&&!isNaN(x.start)).sort((a,b)=>a.start-b.start);
}
function planUebernehmen(text,quelle){
  const ev=icsLesen(text);if(!ev.length)throw new Error("In der Datei stehen keine Termine. Ist es der Kalender-Export (iCal, .ics) aus WebUntis?");
  plan={events:ev,stand:new Date().toISOString(),quelle};
  store.set("plan-cache",{events:ev.map(e=>({...e,start:e.start.toISOString(),ende:e.ende?e.ende.toISOString():null})),stand:plan.stand,quelle});
  renderWoche();stundenplanSpeichern(false);return ev.length;
}
(function planAusCache(){const c=store.get("plan-cache",null);if(c&&Array.isArray(c.events))plan={events:c.events.map(e=>({...e,start:new Date(e.start),ende:e.ende?new Date(e.ende):null})),stand:c.stand,quelle:c.quelle}})();
/* Abruf: zuerst über den Schulassistenz-Helfer (Browser-Erweiterung, darf WebUntis abrufen), sonst direkt */
const helferDa=()=>document.documentElement.hasAttribute("data-sa-helfer");
function ueberHelfer(url){
  return new Promise((ok,nein)=>{
    const id=Math.random().toString(36).slice(2);
    const t=setTimeout(()=>{window.removeEventListener("message",h);nein(new Error("Der Helfer antwortet nicht."))},20000);
    function h(e){if(e.source!==window||!e.data||e.data.sa!=="ical-antwort"||e.data.id!==id)return;
      clearTimeout(t);window.removeEventListener("message",h);e.data.ok?ok(e.data.text):nein(new Error(e.data.fehler||"Abruf fehlgeschlagen"))}
    window.addEventListener("message",h);window.postMessage({sa:"ical-holen",url,id},"*");
  });
}
/* Ab Helfer 0.58: Stundenplan direkt aus der WebUntis-Anmeldung (ohne persönlichen iCal-Link). Gilt nur, wenn kein iCal-Link
   eingetragen ist und unter ⚙ bzw. in der geführten Einrichtung „Stundenplan aus WebUntis“ an ist (store plan-quelle). */
/* Mehrere Klassen kurz: „10a, 10b, 10c, 10d“ → „10a–d“, „10a, 10c“ → „10a/c“; sonst unverändert */
const wuKlKurz=k=>{const a=String(k||"").split(/,\s*/).filter(Boolean);if(a.length<2)return a[0]||"";
  const t=a.map(c=>c.match(/^(\d{1,2})([a-z])$/i));if(t.some(x=>!x)||new Set(t.map(x=>x[1])).size>1)return a[0]+" +"+(a.length-1);
  const bs=t.map(x=>x[2]);return t[0][1]+(bs.length>2?bs[0]+"–"+bs[bs.length-1]:bs.join("/"))};
const wuPlanTitel=x=>/^BREAK_SUPERVISION$/i.test(x.art)?"Aufsicht":/^STAND_BY_PERIOD$/i.test(x.art)?"Bereitschaft":/^EVENT$/i.test(x.art)?(x.name||"Veranstaltung"):[wuKlKurz(x.klasse),x.fach].filter(Boolean).join(" ")||"Stunde";
function wuPlanEvents(liste){
  return (liste||[]).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.tag||"")&&/^\d\d:\d\d$/.test(x.von||"")).map(x=>({start:new Date(x.tag+"T"+x.von),ende:/^\d\d:\d\d$/.test(x.bis||"")?new Date(x.tag+"T"+x.bis):null,
    titel:wuPlanTitel(x),raum:x.raum||"",info:"",uid:"wu-"+x.tag+"-"+x.von+"-"+(x.fach||"")+"-"+(x.klasse||""),status:/^CANCELL?ED$/i.test(x.status||"")?"CANCELLED":"",ganz:false}))
    .filter(e=>!isNaN(e.start)).sort((a,b)=>a.start-b.start);
}
async function wuOrigin(){
  const ok=u=>{try{const x=new URL(String(u||""));return x.protocol==="https:"&&/\.webuntis\.com$/i.test(x.hostname)?x.origin:""}catch{return ""}};
  const f=ok(store.get("wu-host",""));if(f)return f;
  try{const d=await chrome.storage.local.get("saWuSeite");return ok(d.saWuSeite)}catch{return ""}
}
async function planAusWebUntis(still){
  try{
    const o=await wuOrigin();if(!o)throw new Error("Die WebUntis-Adresse deiner Schule fehlt noch (⚙ › Geführte Einrichtung).");
    const r=await chrome.runtime.sendMessage({cmd:"wu-direkt",host:o,teile:["stundenplan"]});
    if(!r||!r.ok)throw new Error((r&&r.fehler)||"WebUntis konnte nicht gelesen werden.");
    if(r.fehler&&r.fehler.stundenplan)throw new Error(r.fehler.stundenplan);
    const ev=wuPlanEvents(r.daten&&r.daten.stundenplan);
    plan={events:ev,stand:new Date().toISOString(),quelle:"WebUntis (deine Anmeldung im Browser)"};
    store.set("plan-cache",{events:ev.map(e=>({...e,start:e.start.toISOString(),ende:e.ende?e.ende.toISOString():null})),stand:plan.stand,quelle:plan.quelle});
    store.set("ical-ok",true);renderWoche();stundenplanSpeichern(false);return true;
  }catch(e){store.set("ical-ok",false);if(!still)throw e;return false}
}
window.saPlanAusWebUntis=planAusWebUntis;
async function planAbrufen(still){
  const url=store.get("ical","");if(!url)return store.get("plan-quelle","")==="webuntis"&&helferDa()?planAusWebUntis(still):false;
  try{
    let text;
    if(helferDa())text=await ueberHelfer(url);
    else{const r=await fetch(url,{cache:"no-store"});if(!r.ok)throw new Error("Antwort "+r.status);text=await r.text()}
    planUebernehmen(text,helferDa()?"WebUntis über den Schulassistenz-Helfer":"WebUntis-Abo");store.set("ical-ok",true);return true;
  }catch(e){store.set("ical-ok",false);if(!still)throw e;return false}
}
window.addEventListener("message",e=>{if(e.source===window&&e.data&&e.data.sa==="helfer-da"&&(store.get("ical","")||store.get("plan-quelle","")==="webuntis")&&!plan.__frisch){plan.__frisch=true;planAbrufen(true)}if(e.source===window&&e.data&&e.data.sa==="helfer-da"&&!kalNetz.__frisch){kalNetz.__frisch=true;if(kalQuellen().some(q=>q.url))kalAlleAbrufen()}});
function aufgabenLesen(t){
  const out=[];
  for(const z of t.split(/\r?\n/)){
    if(!/^\|/.test(z)||/^\|\s*-/.test(z)||/\|\s*Nr\s*\|/i.test(z))continue;
    const c=z.split("|").slice(1,-1).map(x=>x.trim());if(c.length<7)continue;
    const [nr,art,was,wann,dauer,quelle,status]=c;
    const m=wann.match(/(\d{4}-\d{2}-\d{2})(?:\s+(\d{1,2}:\d{2}))?/);
    out.push({nr,art,was,datum:m?m[1]:"",zeit:m&&m[2]?m[2]:"",bis:/^bis/i.test(wann),dauer,quelle,status});
  }
  return out;
}
const isoTag=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const hhmm=d=>`${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
function montag(off){const d=new Date();d.setHours(0,0,0,0);const wd=(d.getDay()+6)%7;const we=wd>=5?7:0;d.setDate(d.getDate()-wd+we+7*off);return d}  // am Wochenende zeigt „Diese Woche“ schon die kommende
function kw(d){const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const n=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-n);const j=new Date(Date.UTC(t.getUTCFullYear(),0,1));return Math.ceil(((t-j)/864e5+1)/7)}
const zuordnung=()=>store.get("plan-zuordnung",{});
function gruppeZu(e){const z=zuordnung();return z[e.titel]||""}
function renderWoche(){
  const box=$("#woche");if(!box)return;
  const mo=montag(wocheOffset);const fr=new Date(mo);fr.setDate(mo.getDate()+4);
  $("#woche-kw").textContent=`KW ${kw(mo)} · ${mo.getDate()}.${mo.getMonth()+1}. bis ${fr.getDate()}.${fr.getMonth()+1}.`;
  const heute=isoTag(new Date());
  const auf=(ordner.aufgaben||[]).filter(a=>!/^(erledigt|gestrichen)/i.test(a.status));
  box.innerHTML="";const klAn=store.get("woche-klausuren",true)!==false;
  const tage5=[...Array(5)].map((_,i)=>{const d=new Date(mo);d.setDate(mo.getDate()+i);return isoTag(d)});
  {let bb=$("#woche-baender");if(!bb){bb=document.createElement("div");bb.id="woche-baender";bb.className="baender";box.parentNode.insertBefore(bb,box)}
   const bl=baender(tage5);bb.innerHTML="";bb.hidden=!bl.length;
   bl.forEach(x=>{const el=bandEl(x);el.style.gridColumn=`${x.a+1}/${x.b+2}`;el.style.gridRow=String(x.spur+1);bb.appendChild(el)})}
  const klWoche=window.saUntis&&saUntis.klausurWoche?saUntis.klausurWoche(tage5):[];
  {let kb=$("#woche-kl");if(!kb){kb=document.createElement("div");kb.id="woche-kl";kb.className="woche-kl";box.parentNode.insertBefore(kb,$("#woche-baender"))}
   const wt=iso=>TAGE[(new Date(iso+"T12:00").getDay()+6)%7],zl=klAn?klWoche:[];kb.hidden=!zl.length;
   kb.innerHTML=zl.map(z=>`<p class="${z.warn?"warn":""}">${z.warn?"⚠ ":""}<strong>${esc(z.klassen)}: ${z.n} ${z.wort==="Klausur"?(z.n===1?"Klausur":"Klausuren"):z.n===1?"Klassenarbeit":"Klassenarbeiten"} in dieser Woche</strong>${z.viele?" (mehr als drei)":""}${z.doppelt.length?`, am ${z.doppelt.map(wt).join(" und ")} mehr als eine`:""} <span>${z.liste.map(x=>`${wt(x.tag)} ${esc(x.titel)}`).join(" · ")}</span></p>`).join("")}
  for(let i=0;i<5;i++){
    const d=new Date(mo);d.setDate(mo.getDate()+i);const iso=isoTag(d);
    const tag=document.createElement("div");tag.className="tag"+(iso===heute?" heute":"");
    tag.innerHTML=`<h5><span>${TAGE[i]} ${d.getDate()}.${d.getMonth()+1}.</span>${iso===heute?"<span>heute</span>":""}</h5>`;
    const std=plan.events.filter(e=>isoTag(e.start)===iso);
    // Klassenarbeiten (untis.js, nur wenn „Prüfungen“ eingeschaltet ist). Steht der Klausurplan zugleich als Kalender in der Startseite, zählt derselbe Eintrag nur einmal.
    const kl=klAn&&window.saUntis&&saUntis.klausuren?saUntis.klausuren(iso):[],ter=termineAm(iso,false,true).filter(t=>!(t.art==="kal"&&kl.some(k=>k.roh&&String(t.titel).includes(k.roh))));
    // Änderungen aus „WebUntis direkt lesen“ (untis.js, nur wenn eingeschaltet): an die passende Stunde hängen, den Rest (z. B. Entfall) als eigene Zeile
    const wu=window.saUntis&&window.saUntis.aenderungen?window.saUntis.aenderungen(iso):[];const wuZu=new Map();
    const norm=x=>String(x||"").toLowerCase().replace(/[^a-z0-9äöüß]/g,"");
    for(const pass of [1,2])for(const w of wu){if(w._e)continue;
      const kand=std.filter(e=>!wuZu.has(e)&&hhmm(e.start)<=w.von&&(e.ende?w.von<hhmm(e.ende):hhmm(e.start)===w.von));
      const e=pass===1?kand.find(e=>w.fach&&norm(e.titel).includes(norm(w.fach))):kand[0];
      if(e){wuZu.set(e,w);w._e=true}}
    const wuRest=wu.filter(w=>!w._e);
    const reihe=[...ter.filter(t=>t.ganz).map(t=>({t})),...[...std.map(e=>({e,z:hhmm(e.start)})),...wuRest.map(w=>({w,z:w.von})),...kl.map(k=>({k,z:k.von})),...ter.filter(t=>!t.ganz).map(t=>({t,z:t.zeit}))].sort((a,b)=>a.z.localeCompare(b.z))];
    reihe.forEach(({e,t,w,k})=>{if(t){tag.appendChild(terEl(t));return}
      if(k){const b=document.createElement("div");b.className="std kl"+(k.meine?" meine":"")+(k.hinweise.length?" warn":"");
        b.innerHTML=`<span class="z">${esc(k.von||"ganztags")} ${esc(k.klassen)}</span><b>${esc(k.titel)}</b>${k.hinweise.length||!/arbeit|klausur|pr(ü|ue)fung/i.test(k.titel)?`<small>${/arbeit|klausur|pr(ü|ue)fung/i.test(k.titel)?"":esc(k.art)+(k.hinweise.length?" · ":"")}${k.hinweise.length?`<span class="wu-m">⚠ Häufung</span>`:""}</small>`:""}`;
        b.title=[`${k.von}${k.bis?"–"+k.bis:""} ${k.klassen}: ${k.titel}`,k.raum,...k.hinweise].filter(Boolean).join(" · ");tag.appendChild(b);return}
      if(w){const b=document.createElement("div");b.className="std wu "+(w.aus?"aus":"anders");
        b.innerHTML=`<span class="z">${esc(w.von)}</span><b>${esc(w.was)}</b><small><span class="wu-m">${esc(w.marke)}</span>${esc(w.raum?" · "+w.raum:"")}</small>`;
        b.title=[w.was,w.marke,w.raum,w.text].filter(Boolean).join(" · ")+" (aus WebUntis)";tag.appendChild(b);return}
      const b=document.createElement("button");const u=wuZu.get(e);const aus=u?u.aus:e.status==="CANCELLED"||/entf[aä]llt|ausfall|cancel/i.test((e.titel||"")+" "+(e.info||""));
      const anders=!aus&&(!!u||/vertret|verlegt|ge[aä]ndert|sonder/i.test((e.titel||"")+" "+(e.info||"")));
      b.className="std"+(aus?" aus":anders?" anders":"");
      const g=gruppeZu(e);
      b.innerHTML=`<span class="z">${hhmm(e.start)}</span><b>${esc(g||e.titel||"Stunde")}</b><small>${u?`<span class="wu-m">${esc(u.marke)}</span> · `:""}${esc([g?e.titel:"",u&&u.raum?u.raum:e.raum].filter(Boolean).join(" · ")||" ")}</small>`;
      b.title=[e.titel,e.raum,e.info,u?u.marke+(u.raumAlt&&u.raumAlt!==u.raum?`, Raum ${u.raum} statt ${u.raumAlt}`:"")+(u.text?": "+u.text:"")+" (aus WebUntis)":""].filter(Boolean).join(" · ");
      b.addEventListener("click",()=>zeigeStunde(e));tag.appendChild(b);
    });
    if(!tag.querySelector(".std,.ter")){const l=document.createElement("span");l.className="leer";l.textContent=plan.events.length?"frei":"";tag.appendChild(l)}
    box.appendChild(tag);
  }
  const fuss=[];
  const ohneDatum=auf.filter(a=>!a.datum).length,ueber=auf.filter(a=>a.datum&&a.datum<heute).length;
  if(ordner.aufgaben&&ordner.aufgaben.length)fuss.push(`${auf.length} offene Punkte in der Aufgabenliste${ueber?`, davon ${ueber} überfällig`:""}${ohneDatum?`, ${ohneDatum} ohne Datum`:""}`);
  else if(ordner.zustand==="an")fuss.push("Noch keine Aufgabenliste (planung/aufgaben.md). Der Postfach-Assistent und der Wochenplaner legen sie an.");
  else fuss.push("Termine und Aufgaben erscheinen, sobald unter „Lerngruppen“ der Datenordner verbunden ist.");
  if(plan.events.length){const s=new Date(plan.stand);fuss.push(`Stundenplan: ${esc(plan.quelle)}, Stand ${s.getDate()}.${s.getMonth()+1}. ${hhmm(s)}`)}
  else fuss.push("Noch kein Stundenplan. Klick auf „Stundenplan“.");
  {const k=kalListe(),f=store.get("kal-fehler",{});if(k.length)fuss.push(`Weitere Kalender: ${k.map(x=>esc(x.name)+(f[x.id]?" (nicht abgerufen)":"")).join(", ")}`);
   let v=0;for(let i=0;i<5;i++){const d=new Date(mo);d.setDate(mo.getDate()+i);v+=termineAm(isoTag(d)).versteckt}
   if(v)fuss.push(`<button class="linkbtn" id="w-alle">${kalAlleZeigen()?`${v} ausgeblendete Termine verbergen`:`${v} Termine vom Filter ausgeblendet · zeigen`}</button>`)}
  {const n=window.saUntis&&saUntis.klausuren?tage5.reduce((s,t)=>s+saUntis.klausuren(t).length,0):0;if(n)fuss.push(`<button class="linkbtn" id="w-kl" aria-pressed="${klAn}">${klAn?"Klassenarbeiten ausblenden":`${n} ${n===1?"Klassenarbeit":"Klassenarbeiten"} zeigen`}</button>`)}
  if(typeof renderEinrichtung==="function")setTimeout(renderEinrichtung,0);
  $("#woche-fuss").innerHTML=fuss.map(x=>`<span>${x}</span>`).join("");
  if($("#w-kl"))$("#w-kl").addEventListener("click",()=>{store.set("woche-klausuren",!klAn);renderWoche();if($("#w-kl"))$("#w-kl").focus()});
  if($("#w-alle"))$("#w-alle").addEventListener("click",()=>{store.set("kal-alle",!kalAlleZeigen());renderWoche();if(!$("#kal-sec").hidden)renderKalender()});
}
function zeigeStunde(e){
  const slot=$("#panel-slot");const g=gruppeZu(e);
  const namen=[...new Set([...(E.lerngruppen||[]),...ordner.gruppen.map(x=>x.id)])];
  slot.innerHTML=`<div class="panel"><h4>${esc(e.titel||"Stunde")} · ${TAGE[(e.start.getDay()+6)%7]||""} ${hhmm(e.start)}${e.ende?"–"+hhmm(e.ende):""}</h4>
    ${e.raum||e.info?`<p class="note">${esc([e.raum,e.info].filter(Boolean).join(" · "))}</p>`:""}
    <div class="fields"><label>Lerngruppe zu dieser Stunde<select id="st-g"><option value="">nicht zugeordnet</option>${namen.map(n=>`<option${n===g?" selected":""}>${esc(n)}</option>`).join("")}</select></label></div>
    <p class="note">Die Zuordnung gilt für alle Stunden mit dem Titel „${esc(e.titel||"")}“.</p>
    <div class="actions"><button class="btn live-btn" id="st-live">Live-Beobachtung</button><button class="btn ghost" id="st-plan">Stunde planen</button><button class="btn ghost" id="st-akte">Akten</button><button class="btn ghost" id="p-close">Schließen</button></div></div>`;
  const upd=()=>{const v=$("#st-g").value;const z=zuordnung();if(v)z[e.titel]=v;else delete z[e.titel];store.set("plan-zuordnung",z);
    $("#st-live").disabled=!v;
    $("#st-akte").disabled=!ordner.gruppen.some(x=>x.id===v);renderWoche()};
  $("#st-g").addEventListener("change",upd);upd();
  $("#st-live").addEventListener("click",()=>{const v=$("#st-g").value;if(!v)return;store.set("letzte-gruppe",v);slot.innerHTML="";rasterStarten(v,e)});
  $("#st-plan").addEventListener("click",()=>{const k=ALLE.find(x=>x.id==="stunde")||{id:"stunde",titel:"Stunde planen",typ:"claude",felder:["gruppe","thema"],auftrag:"Plane die Stunde für {gruppe} zum Thema {thema}."};
    oeffne({...k,auftrag:k.auftrag+` Termin: ${e.start.toLocaleDateString("de-DE")} ${hhmm(e.start)}.`},{gruppe:$("#st-g").value})});
  $("#st-akte").addEventListener("click",()=>{const x=ordner.gruppen.find(y=>y.id===$("#st-g").value);if(x)zeigeGruppe(x)});
  $("#p-close").addEventListener("click",()=>slot.innerHTML="");
  slot.scrollIntoView({block:"nearest",behavior:"smooth"});
}
function zeigePlanEinrichten(){
  const slot=$("#panel-slot");const url=store.get("ical","");const ok=store.get("ical-ok",null);
  slot.innerHTML=`<div class="panel" role="region" aria-label="Stundenplan"><h4>Stundenplan</h4>
    ${helferDa()?`<div class="hw" style="margin:0 0 10px"><span><b>Ohne Link:</b> Der Helfer liest deinen Stundenplan über deine WebUntis-Anmeldung in diesem Browser (vorige bis übernächste Woche).${store.get("plan-quelle","")==="webuntis"?" Ist an"+(url?", gilt aber erst, wenn unten kein iCal-Link steht":"")+".":""}</span>${store.get("plan-quelle","")==="webuntis"?`<button class="btn ghost small" id="wu-plan-aus">Ausschalten</button>`:`<button class="btn primary small" id="wu-plan-an">Aus WebUntis lesen</button>`}</div>`:""}
    <p>Oder füge den Kalender-Link (iCal) aus WebUntis ein: in WebUntis oben rechts auf dein Profil, dann „Freigaben“ bzw. „Abonnement“. Der Link bleibt nur in diesem Browser auf diesem Rechner gespeichert.</p>
    <div class="fields"><label style="flex:1 1 100%">iCal-Link<input id="ical" type="url" class="mono" placeholder="https://…webuntis.com/WebUntis/ical_export?…" value="${esc(url)}"></label></div>
    <div class="actions"><button class="btn primary" id="ical-go">Speichern und laden</button>${url?`<a class="btn ghost" id="ical-dl" href="${esc(url)}" target="_blank" rel="noopener">Datei herunterladen</a><button class="btn ghost" id="ical-weg">Link entfernen</button>`:""}<span class="toast" id="ical-toast" role="status"></span></div>
    <p class="note">${helferDa()?"Schulassistenz-Helfer erkannt: Er holt den Plan bei jedem Öffnen der Seite frisch.":`Schulassistenz-Helfer auf dieser Seite nicht erkannt. So holt er den Plan: 1. In der Adresszeile ${/Edg\//.test(navigator.userAgent)?"edge://extensions":"chrome://extensions"} öffnen. 2. Beim Schulassistenz-Helfer auf „Neu laden“ (Kreispfeil) klicken, Version 0.3.1 oder neuer. 3. „Details“ öffnen und „Zugriff auf Datei-URLs zulassen“ einschalten. 4. Diese Seite mit ${window.SA_MAC?"⌘R":"F5"} neu laden.`}</p>
    <div class="guard" id="ical-guard" ${ok===false?"":"hidden"}>Der Plan ließ sich nicht abrufen. ${helferDa()?"Prüfe den Link (in WebUntis neu kopieren).":"Ohne Schulassistenz-Helfer darf der Browser WebUntis nicht direkt abfragen. Entweder den Helfer einrichten (siehe oben) oder „Datei herunterladen“ klicken und die .ics-Datei hier unten hineinziehen."}</div>
    <div class="drop" id="ical-drop">.ics-Datei hier ablegen oder <label style="color:var(--accent);cursor:pointer;text-decoration:underline">auswählen<input type="file" id="ical-file" accept=".ics,text/calendar" hidden></label></div>
    <div class="actions"><button class="btn ghost" id="p-close">Schließen</button></div></div>`;
  const toast=$("#ical-toast"),guard=$("#ical-guard");
  $("#ical-go").addEventListener("click",async()=>{
    const v=$("#ical").value.trim();
    if(!/^https:\/\//.test(v)){guard.hidden=false;guard.textContent="Bitte den vollständigen Link einfügen, er beginnt mit https://";return}
    store.set("ical",v);toast.textContent="Lade …";
    try{await planAbrufen(false);toast.textContent=`Geladen: ${plan.events.length} Termine.`;guard.hidden=true}
    catch{toast.textContent="";zeigePlanEinrichten();$("#ical-guard").hidden=false}
  });
  const nehmen=async f=>{try{const n=planUebernehmen(await f.text(),"Datei "+f.name);toast.textContent=`Geladen: ${n} Termine.`;guard.hidden=true}catch(e){guard.hidden=false;guard.textContent=e.message}};
  $("#ical-file").addEventListener("change",e=>{if(e.target.files[0])nehmen(e.target.files[0])});
  const dz=$("#ical-drop");
  dz.addEventListener("dragover",e=>{e.preventDefault();dz.classList.add("ueber")});
  dz.addEventListener("dragleave",()=>dz.classList.remove("ueber"));
  dz.addEventListener("drop",e=>{e.preventDefault();dz.classList.remove("ueber");const f=e.dataTransfer.files[0];if(f)nehmen(f)});
  if($("#ical-weg"))$("#ical-weg").addEventListener("click",()=>{store.set("ical","");store.set("ical-ok",null);zeigePlanEinrichten()});
  if($("#wu-plan-an"))$("#wu-plan-an").addEventListener("click",async()=>{store.set("plan-quelle","webuntis");toast.textContent="Lese WebUntis …";
    if(url){zeigePlanEinrichten();return}
    try{await planAusWebUntis(false);zeigePlanEinrichten();$("#ical-toast").textContent=`Geladen: ${plan.events.length} Stunden aus WebUntis.`}
    catch(e){zeigePlanEinrichten();const g=$("#ical-guard");g.hidden=false;g.textContent=(e&&e.message)||"WebUntis konnte nicht gelesen werden. Bist du in diesem Browser bei WebUntis angemeldet?"}});
  if($("#wu-plan-aus"))$("#wu-plan-aus").addEventListener("click",()=>{store.set("plan-quelle","");zeigePlanEinrichten()});
  $("#p-close").addEventListener("click",()=>slot.innerHTML="");
  slot.scrollIntoView({block:"nearest",behavior:"smooth"});
}
$("#w-zurueck").addEventListener("click",()=>{wocheOffset--;renderWoche()});
$("#w-vor").addEventListener("click",()=>{wocheOffset++;renderWoche()});
$("#w-heute").addEventListener("click",()=>{wocheOffset=0;renderWoche()});
$("#w-plan").addEventListener("click",zeigePlanEinrichten);
function wochenText(off){
  const mo=montag(off);const zeilen=[];const heute=isoTag(new Date());const warn=[];
  for(let i=0;i<5;i++){
    const d=new Date(mo);d.setDate(mo.getDate()+i);const iso=isoTag(d);
    const std=plan.events.filter(e=>isoTag(e.start)===iso).map(e=>{const aus=e.status==="CANCELLED"||/entf[aä]llt|ausfall/i.test((e.titel||"")+" "+(e.info||""));
      return `${hhmm(e.start)}–${e.ende?hhmm(e.ende):"?"} ${gruppeZu(e)||e.titel||"Unterricht"}${e.raum?" ("+e.raum+")":""}${aus?" entfällt":""}`});
    const kt=termineAm(iso).filter(t=>t.art==="kal"&&!t.weg).map(t=>`${t.zeit?t.zeit+(t.bis?"–"+t.bis:"")+" ":"ganztägig "}${titelSicher(t.titel)}`);
    // Prüfungen aus WebUntis (untis.js, nur wenn der Bereich „Prüfungen“ eingeschaltet ist), mit Hinweisen auf Überschneidungen
    const pr=window.saUntis&&window.saUntis.pruefungen?window.saUntis.pruefungen(iso):[];
    for(const p of pr)for(const h of p.hinweise)warn.push(`${TAGE[i]} ${d.getDate()}.${d.getMonth()+1}., ${p.text}: ${h}`);
    zeilen.push(`${TAGE[i]} ${d.getDate()}.${d.getMonth()+1}.: ${std.length?std.join("; "):"kein Unterricht"}${kt.length?" | Termine: "+kt.join("; "):""}${pr.length?" | Prüfungen: "+pr.map(p=>p.text).join("; "):""}`);
  }
  const auf=(ordner.aufgaben||[]).filter(a=>!/^(erledigt|gestrichen)/i.test(a.status));
  const fr=new Date(mo);fr.setDate(mo.getDate()+6);const bis=isoTag(fr);
  const rel=auf.filter(a=>!a.datum||a.datum<=bis).slice(0,25).map(a=>`- ${a.art}: ${titelSicher(a.was)}${a.datum?(a.bis?" bis ":" am ")+a.datum+(a.zeit?" "+a.zeit:""):""}${a.dauer?" ("+a.dauer+" min)":""} [${a.status}]`);
  return {mo,zeilen,rel,heute,warn};
}
function stundenplanMd(){
  const t=[`# Stundenplan (aus der Startseite, ${plan.quelle}, Stand ${isoTag(new Date(plan.stand))})`,"","Unterricht als feste Blöcke, dazu Termine aus weiteren Kalendern (ohne Namen). Lerngruppen als Kürzel.",""];
  for(let off=0;off<3;off++){const w=wochenText(off);t.push(`## KW ${kw(w.mo)}`,...w.zeilen.map(z=>"- "+z),...(w.warn.length?["","Überschneidungen bei Prüfungen:",...w.warn.map(z=>"- "+z)]:[]),"")}
  return t.join("\n");
}
async function stundenplanSpeichern(nachfragen){
  if(!ordnerHandle||(!plan.events.length&&!kalListe().length))return false;
  try{let p=await ordnerHandle.queryPermission({mode:"readwrite"});
    if(p!=="granted"&&nachfragen)p=await ordnerHandle.requestPermission({mode:"readwrite"});
    if(p!=="granted")return false;
    const pl=await ordnerHandle.getDirectoryHandle("planung",{create:true});await schreibe(pl,"stundenplan.md",stundenplanMd());return true}catch{return false}
}
$("#w-planen").addEventListener("click",()=>{const k=ALLE.find(x=>x.id==="woche")||{id:"woche",titel:"Woche planen",typ:"claude",felder:[],auftrag:"Plane meine Schulwoche."};
  const w=wochenText(wocheOffset);
  let a=`Plane meine Schulwoche KW ${kw(w.mo)} ab ${w.mo.toLocaleDateString("de-DE")}.`;
  if(plan.events.length||kalListe().length)a+=`\n\nUnterricht (feste Blöcke, aus WebUntis) und Termine aus meinen Kalendern:\n${w.zeilen.join("\n")}`;
  if(w.warn.length)a+=`\n\nÜberschneidungen bei Prüfungen (aus WebUntis, bitte am Anfang nennen und einen Ausweg vorschlagen):\n${w.warn.map(z=>"- "+z).join("\n")}`;
  if(w.rel.length)a+=`\n\nOffene Punkte aus meiner Aufgabenliste:\n${w.rel.join("\n")}`;
  oeffne({...k,auftrag:a});stundenplanSpeichern(false)});

/* ---------- Kürzel-Verknüpfung: ein Kind, mehrere Lerngruppen ---------- */
/* Namen werden nur hier aus den Kürzellisten gelesen. In die Datei lerngruppen/kuerzel-verknuepfung.md kommen nur Kürzel. */
let verkn=[]; // [{id:"P01",kuerzel:[{k,g}],seit}]
function verknLesen(t){
  const out=[];
  for(const z of String(t||"").split(/\r?\n/)){
    const m=z.match(/^-\s*(P\d+)\s*\|\s*([^|]+?)\s*(?:\|\s*(.*))?$/);if(!m)continue;
    const ks=[...m[2].matchAll(/([A-Za-zÄÖÜ]{1,3}-?\d{1,4})\s*\(([^)]+)\)/g)].map(x=>({k:x[1],g:x[2].trim()}));
    if(ks.length>=2)out.push({id:m[1],kuerzel:ks,seit:(m[3]||"").trim()});
  }
  return out;
}
function verknText(){
  return ["---",`aktualisiert: ${heuteISO()}`,"---","# Kürzel-Verknüpfung","",
    "Ein Kind in mehreren Lerngruppen hat je Gruppe ein eigenes Kürzel. Jede Zeile ist ein Kind: Kind-Nummer | Kürzel (Lerngruppe) | Stand.",
    "Angelegt auf der Startseite aus den lokalen Kürzellisten. Keine Namen. Skills führen die Akten eines Kindes über diese Zeilen zusammen.","",
    ...verkn.map(v=>`- ${v.id} | ${v.kuerzel.map(x=>`${x.k} (${x.g})`).join(", ")} | ${v.seit||"bestätigt "+heuteISO()}`),""].join("\n");
}
async function verknLaden(h){verkn=[];if(!h)return;try{const lg=await h.getDirectoryHandle("lerngruppen");verkn=verknLesen(await lies(await lg.getFileHandle("kuerzel-verknuepfung.md")))}catch{}}
const verknVon=(k,g)=>verkn.find(v=>v.kuerzel.some(x=>x.k===k&&(!g||x.g===g)));
function verknAndere(k,g){const v=verknVon(k,g);return v?v.kuerzel.filter(x=>!(x.k===k&&x.g===g)):[]}
/* Gesamtansicht: Einträge aller verknüpften Akten eines Kindes, je Abschnitt nach Datum, mit Lerngruppe markiert */
function akteAbschnitte(t){const body=String(t||"").replace(/^---[\s\S]*?\n---\s*/,"");const out=[];let cur=null;
  for(const z of body.split(/\r?\n/)){const m=z.match(/^##\s+(.+?)\s*$/);if(m){cur={titel:m[1],zeilen:[]};out.push(cur);continue}if(cur&&z.trim())cur.zeilen.push(z)}return out}
function akteGesamt(liste){
  const titel=[],inhalt={};
  for(const x of liste)for(const ab of akteAbschnitte(x.text)){if(!inhalt[ab.titel]){inhalt[ab.titel]=[];titel.push(ab.titel)}
    ab.zeilen.forEach((z,i)=>inhalt[ab.titel].push({z,g:x.g,d:(z.match(/^\s*-\s*(\d{4}-\d{2}-\d{2})/)||[])[1]||"",i}))}
  const kopf=`Gesamtansicht: ${liste.map(x=>`${x.k} (${x.g})`).join(", ")}\n`;
  return kopf+titel.map(t=>`\n## ${t}\n`+(inhalt[t].length?inhalt[t].slice().sort((a,b)=>(a.d||"9")<(b.d||"9")?-1:(a.d||"9")>(b.d||"9")?1:0).map(e=>`[${e.g}] ${e.z.replace(/^\s*/,"")}`).join("\n"):"(noch nichts)")).join("\n");
}
/* Umzug der Schülerdaten: kopiert lerngruppen/, kuerzellisten/, ausgaben/ aus dem Datenordner in den Schülerdaten-Ordner.
   Überschreibt nichts, prüft jede Datei und löscht die alte Fassung erst auf ausdrücklichen Klick. */
async function sdDateien(dir,pre=""){const out=[];for await(const [n,h] of dir.entries()){if(h.kind==="directory")out.push(...await sdDateien(h,pre+n+"/"));else out.push({rel:pre+n,h})}return out}
async function umzugAlt(){const r=[];if(!ordnerHandle)return r;for(const o of SD_ORDNER){const d=await unterordner(ordnerHandle,o);if(d)r.push(...(await sdDateien(d,o+"/")))}return r}
async function umzugPruefen(){try{if(!sdExtern()||sdZustand!=="an")return 0;return (await umzugAlt()).length}catch{return 0}}
async function sdZiel(rel,anlegen){const teile=rel.split("/");let d=sdHandle;for(const t of teile.slice(0,-1))d=await d.getDirectoryHandle(t,anlegen?{create:true}:undefined);return {d,name:teile[teile.length-1]}}
const gleicheBytes=(a,b)=>{if(a.byteLength!==b.byteLength)return false;const x=new Uint8Array(a),y=new Uint8Array(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return false;return true};
const kb=n=>n<1024?n+" B":(n/1024).toFixed(n<10240?1:0).replace(".",",")+" KB";
async function zeigeUmzug(){
  const slot=$("#panel-slot");
  const alt=await umzugAlt();let groesse=0;for(const f of alt)groesse+=(await f.h.getFile()).size;
  const je={};alt.forEach(f=>{const o=f.rel.split("/")[0];je[o]=(je[o]||0)+1});
  slot.innerHTML=`<div class="panel"><h4>Schülerdaten umziehen</h4>
    <p>Im Datenordner liegen noch ${alt.length} Dateien mit Schülerbezug (${kb(groesse)}): ${Object.entries(je).map(([o,n])=>`${o}/ ${n}`).join(", ")}.</p>
    <p>Ziel: <span class="path">${esc(sdPfad(""))}</span></p>
    <p class="note">Schritt 1 kopiert alles dorthin und vergleicht jede Datei Byte für Byte. Vorhandene Dateien im Ziel werden nie überschrieben. Die alte Fassung bleibt liegen, bis du in Schritt 2 selbst auf Löschen klickst.</p>
    <div class="actions"><button class="btn primary" id="u-kopie">1. Kopieren und prüfen</button><button class="btn ghost" id="u-loesch" hidden>2. Alte Fassung im Datenordner löschen</button><button class="btn ghost" id="p-close">Schließen</button><span class="toast" id="u-toast" role="status"></span></div>
    <div class="guard" id="u-guard" hidden></div><div class="guard frage" id="u-frage" hidden></div></div>`;
  $("#p-close").addEventListener("click",()=>slot.innerHTML="");
  let geprueft=[];
  $("#u-kopie").addEventListener("click",async()=>{
    const t=$("#u-toast"),g=$("#u-guard");g.hidden=true;$("#u-kopie").disabled=true;
    try{await sdSchreib();
      let neu=0,da=0;const konflikt=[];geprueft=[];
      for(const [i,f] of alt.entries()){t.textContent=`Kopiere ${i+1} von ${alt.length} …`;
        const quelle=await (await f.h.getFile()).arrayBuffer();const {d,name}=await sdZiel(f.rel,true);
        let vorhanden=null;try{vorhanden=await (await (await d.getFileHandle(name)).getFile()).arrayBuffer()}catch{}
        if(vorhanden){if(gleicheBytes(quelle,vorhanden)){da++;geprueft.push(f.rel)}else konflikt.push(f.rel);continue}
        const fh=await d.getFileHandle(name,{create:true});const w=await fh.createWritable();await w.write(quelle);await w.close();
        if(fh instanceof DavDatei)fh.inhalt=null;const zurueck=await (await fh.getFile()).arrayBuffer();
        if(gleicheBytes(quelle,zurueck)){neu++;geprueft.push(f.rel)}else konflikt.push(f.rel+" (Prüfung fehlgeschlagen)")}
      t.textContent=`${neu} kopiert, ${da} waren schon gleich vorhanden. ${geprueft.length} von ${alt.length} geprüft.`;
      if(konflikt.length){g.hidden=false;g.textContent=`Nicht übernommen, bitte ansehen: ${konflikt.join(", ")}. Im Ziel liegt eine andere Fassung oder die Prüfung ist fehlgeschlagen. Diese Dateien bleiben im Datenordner.`}
      if(geprueft.length)$("#u-loesch").hidden=false;
      await ordnerLesen(ordnerHandle);renderOrdner();
    }catch(e){t.textContent="";g.hidden=false;g.textContent=(e&&e.message)||"Kopieren hat nicht geklappt. Ist das IServ-Laufwerk verbunden?";$("#u-kopie").disabled=false}
  });
  $("#u-loesch").addEventListener("click",()=>{const q=$("#u-frage");q.hidden=false;
    q.innerHTML=`<p>${geprueft.length} geprüfte Dateien im Datenordner löschen? Sie liegen danach nur noch in ${esc(sdPfad(""))}. Liegt der Datenordner in einem Cloud-Speicher (z. B. OneDrive), landen sie dort noch im Papierkorb. Leere ihn danach (bei OneDrive auf onedrive.live.com), damit keine Kopie übrig bleibt.</p><div class="actions"><button class="btn primary" id="u-ja">Ja, löschen</button><button class="btn ghost" id="u-nein">Abbrechen</button></div>`;
    $("#u-nein").addEventListener("click",()=>{q.hidden=true});
    $("#u-ja").addEventListener("click",async()=>{q.hidden=true;const t=$("#u-toast");
      try{const root=await schreibRecht();let n=0;
        for(const rel of geprueft){const teile=rel.split("/");let d=root;for(const x of teile.slice(0,-1))d=await d.getDirectoryHandle(x);await d.removeEntry(teile[teile.length-1]);n++}
        for(const o of SD_ORDNER){const d=await unterordner(root,o);if(d&&!(await sdDateien(d)).length)try{await root.removeEntry(o,{recursive:true})}catch{}}
        t.textContent=`${n} Dateien im Datenordner gelöscht. Liegt der Datenordner in einem Cloud-Speicher (z. B. OneDrive), dort noch den Papierkorb leeren.`;$("#u-loesch").hidden=true;
        await ordnerLesen(ordnerHandle);renderOrdner()}
      catch(e){t.textContent=(e&&e.message)||"Löschen hat nicht geklappt."}})});
  slot.scrollIntoView({block:"nearest",behavior:"smooth"});
}
/* Kürzel nachschlagen: Kürzel ↔ Name, nur lokal angezeigt */
async function zeigeKuerzel(){
  const slot=$("#panel-slot");
  if(ordner.zustand!=="an"||!sdRoot()){slot.innerHTML=`<div class="panel"><h4>Kürzel nachschlagen</h4><p>Dafür bitte unter „Lerngruppen“ zuerst den Datenordner${sdExtern()?" und den Schülerdaten-Ordner":""} verbinden.</p><div class="actions"><button class="btn ghost" id="p-close">Schließen</button></div></div>`;$("#p-close").addEventListener("click",()=>slot.innerHTML="");return}
  const alle=[],dateien={};
  let kl=null;try{kl=await klOrdner(sdRoot())}catch{}
  for(const g of ordner.gruppen){const m=await namenLesen(g.id);
    dateien[g.id]=kl?(await existiert(kl,`Kuerzelliste-${g.id}.xlsx`)?`Kuerzelliste-${g.id}.xlsx`:await existiert(kl,`Kuerzelliste-${g.id}.csv`)?`Kuerzelliste-${g.id}.csv`:""):"";
    const ks=[...new Set([...g.akten.map(a=>a.kuerzel),...Object.keys(m)])].sort((a,b)=>a.localeCompare(b,"de",{numeric:true}));
    ks.forEach(k=>{const n=m[k]||{};alle.push({g:g.id,k,vor:n.vor||"",nach:n.nach||"",akte:g.akten.some(a=>a.kuerzel===k)})})}
  const gruppen=ordner.gruppen.map(g=>g.id);
  slot.innerHTML=`<div class="panel"><h4>Kürzel nachschlagen</h4>
    <div class="fields"><label style="flex:3 1 220px">Name oder Kürzel<input id="kn-q" type="search" placeholder="z. B. M07 oder Vorname" autocomplete="off"></label>
    <label style="flex:1 1 140px">Lerngruppe<select id="kn-g"><option value="">alle</option>${gruppen.map(x=>`<option>${esc(x)}</option>`).join("")}</select></label></div>
    <div class="r-tab-wrap"><table class="r-tab"><thead><tr><th>Lerngruppe</th><th>Kürzel</th><th>Name (nur hier)</th><th>Auch als</th><th></th></tr></thead><tbody id="kn-body"></tbody></table></div>
    <p class="note" id="kn-info"></p>
    <details class="kn-dateien"><summary>Kürzellisten-Dateien</summary><div id="kn-dat"></div></details>
    <p class="note">Die Namen stehen nur in deinen Kürzellisten ${listenOrt()} und werden hier nur angezeigt. Nichts davon geht an die KI. Stehen Vor- und Nachname falsch herum, im Live-Raster „Vor-/Nachname tauschen“ klicken.</p>
    <div class="actions"><button class="btn ghost" id="p-close">Schließen</button><span class="toast" id="kn-toast" role="status"></span></div></div>`;
  const zeichne=()=>{
    const q=$("#kn-q").value.trim().toLowerCase().normalize("NFC"),gf=$("#kn-g").value;
    const tr=alle.filter(x=>(!gf||x.g===gf)&&(!q||[x.k,x.vor,x.nach,x.vor+" "+x.nach,x.nach+" "+x.vor].some(v=>v.toLowerCase().normalize("NFC").includes(q))));
    $("#kn-body").innerHTML=tr.slice(0,300).map(x=>{const and=verknAndere(x.k,x.g);
      return `<tr><td>${esc(x.g)}</td><td class="m"><b>${esc(x.k)}</b></td><td>${esc([x.vor,x.nach].filter(Boolean).join(" "))||"<i>ohne Namen</i>"}</td><td class="m">${and.map(a=>`${esc(a.k)} <small>(${esc(a.g)})</small>`).join(", ")}</td><td>${x.akte?`<button class="btn ghost small" data-g="${esc(x.g)}" data-k="${esc(x.k)}">Akte</button>`:`<small>keine Akte</small>`}</td></tr>`}).join("")
      ||`<tr><td colspan="5">Nichts gefunden.</td></tr>`;
    const ohne=tr.filter(x=>!x.vor&&!x.nach).length;
    $("#kn-info").textContent=`${tr.length} von ${alle.length} Kürzeln${ohne?`, ${ohne} davon noch ohne Namen`:""}${tr.length>300?". Es werden die ersten 300 gezeigt.":"."}`;
    $("#kn-body").querySelectorAll("button[data-k]").forEach(b=>b.addEventListener("click",()=>{const g=ordner.gruppen.find(y=>y.id===b.dataset.g);if(!g)return;zeigeGruppe(g);const z=$(`.kid[data-k="${b.dataset.k}"]`);if(z)z.click()}));
  };
  $("#kn-dat").innerHTML=gruppen.map(id=>`<div class="kn-datei"><span>${esc(id)}</span>${dateien[id]?`<span class="path" data-pfad="${esc(sdPfad("kuerzellisten/"+dateien[id]))}">${esc(sdPfad("kuerzellisten/"+dateien[id]))}</span><button class="btn ghost small">Pfad kopieren</button>`:`<span class="warn">keine Kürzelliste gefunden</span>`}<button class="btn ghost small" data-bearb="${esc(id)}">Bearbeiten</button></div>`).join("")
    +`<p class="note">Namen korrigieren geht direkt mit „Bearbeiten“. Für Excel: Pfad kopieren, ${window.SA_MAC?"im Finder ⌘⇧G drücken, einfügen":"im Explorer oben in die Adresszeile einfügen"}, Enter.</p>`;
  $("#kn-dat").querySelectorAll(".kn-datei button:not([data-bearb])").forEach(b=>b.addEventListener("click",()=>{const el=b.previousElementSibling;kopiere(el.dataset.pfad,$("#kn-toast"),el)}));
  $("#kn-dat").querySelectorAll("button[data-bearb]").forEach(b=>b.addEventListener("click",()=>{const g=ordner.gruppen.find(y=>y.id===b.dataset.bearb);if(g)kuerzellisteBearbeiten(g)}));
  $("#kn-q").addEventListener("input",zeichne);$("#kn-g").addEventListener("change",zeichne);
  $("#p-close").addEventListener("click",()=>slot.innerHTML="");
  zeichne();$("#kn-q").focus({preventScroll:true});slot.scrollIntoView({block:"nearest",behavior:"smooth"});
}
async function zeigeVerknuepfen(){
  const slot=$("#panel-slot");
  slot.innerHTML=`<div class="panel"><h4>Kürzel verknüpfen</h4><p>Lese Kürzellisten …</p></div>`;
  const alle=[];// {k,g,vor,nach}
  for(const g of ordner.gruppen){const m=await namenLesen(g.id);for(const a of g.akten){const n=m[a.kuerzel]||{};alle.push({k:a.kuerzel,g:g.id,vor:n.vor||"",nach:n.nach||""})}}
  const schl=x=>(x.vor+" "+x.nach).toLowerCase().normalize("NFC").replace(/\s+/g," ").trim();
  const mitNamen=alle.filter(x=>x.vor&&x.nach);
  const nachName={};mitNamen.forEach(x=>(nachName[schl(x)]=nachName[schl(x)]||[]).push(x));
  const vorschlaege=[];
  for(const [key,l] of Object.entries(nachName)){
    const gruppen=new Set(l.map(x=>x.g));if(gruppen.size<2)continue;
    const doppelt=gruppen.size<l.length; // gleicher Name zweimal in einer Gruppe
    const neu=l.filter(x=>!verknVon(x.k,x.g));const schon=l.length-neu.length;
    if(!neu.length&&!doppelt)continue;
    vorschlaege.push({key,l,doppelt,schon});
  }
  const name=x=>esc([x.vor,x.nach].filter(Boolean).join(" "))||"<i>ohne Namen</i>";
  const zeile=(v,i)=>`<tr><td><input type="checkbox" data-v="${i}" ${v.doppelt?"":"checked"} aria-label="verknüpfen"></td><td>${name(v.l[0])}</td><td class="m">${v.l.map(x=>`${esc(x.k)} <small>(${esc(x.g)})</small>`).join(", ")}</td><td>${v.doppelt?`<span class="warn">Name kommt in einer Gruppe doppelt vor, bitte prüfen</span>`:v.schon?"ergänzt eine bestehende Verknüpfung":""}</td></tr>`;
  const opts=alle.slice().sort((a,b)=>a.g.localeCompare(b.g)||a.k.localeCompare(b.k,"de",{numeric:true})).map(x=>`<option value="${esc(x.k+"|"+x.g)}">${esc(x.k)} (${esc(x.g)})${x.vor||x.nach?" · "+esc([x.vor,x.nach].join(" ").trim()):""}</option>`).join("");
  const anzahlNamen=mitNamen.length;
  slot.innerHTML=`<div class="panel"><h4>Kürzel verknüpfen</h4>
    <p class="note">Ein Kind in mehreren deiner Lerngruppen hat je Gruppe ein eigenes Kürzel. Hier legst du fest, welche Kürzel zum selben Kind gehören. Die Seite vergleicht dafür die Namen in deinen Kürzellisten. Die Namen siehst nur du. In die Datei lerngruppen/kuerzel-verknuepfung.md kommen nur Kürzel, und die KI führt darüber die Akten eines Kindes zusammen.</p>
    ${anzahlNamen?"":`<div class="guard">In deinen Kürzellisten stehen noch keine Namen. Trag sie ${klVerschluesselt()?"bei der Lerngruppe über „Kürzelliste bearbeiten“":"in kuerzellisten/"} ein, dann findet die Seite Kinder in mehreren Gruppen von selbst. Von Hand verknüpfen geht unten auch so.</div>`}
    ${vorschlaege.length?`<h5 class="mini">Gefunden: gleiche Namen in mehreren Lerngruppen</h5><div class="r-tab-wrap"><table class="r-tab"><thead><tr><th></th><th>Name (nur hier)</th><th>Kürzel</th><th></th></tr></thead><tbody>${vorschlaege.map(zeile).join("")}</tbody></table></div>`:anzahlNamen?`<p class="note">Keine neuen Kinder in mehreren Gruppen gefunden.</p>`:""}
    <h5 class="mini">Von Hand verknüpfen</h5>
    <div class="fields"><label>Kürzel<select id="vk-a">${opts}</select></label><label>gehört zum selben Kind wie<select id="vk-b">${opts}</select></label></div>
    <div class="actions"><button class="btn ghost small" id="vk-hand">Hinzufügen</button></div>
    <h5 class="mini">Verknüpft (${verkn.length})</h5>
    <div id="vk-liste" class="vk-liste"></div>
    <div class="guard" id="vk-guard" hidden></div>
    <div class="actions"><button class="btn primary" id="vk-go">Speichern</button><button class="btn ghost" id="p-close">Schließen</button><span class="toast" id="vk-toast" role="status"></span></div></div>`;
  let entwurf=JSON.parse(JSON.stringify(verkn));
  const nameVon=(k,g)=>{const x=alle.find(y=>y.k===k&&y.g===g);return x?[x.vor,x.nach].join(" ").trim():""};
  const naechsteId=()=>"P"+String(Math.max(0,...entwurf.map(v=>parseInt(v.id.slice(1))||0))+1).padStart(2,"0");
  const verbinden=(liste)=>{ // liste: [{k,g}]
    const treffer=entwurf.filter(v=>v.kuerzel.some(x=>liste.some(y=>y.k===x.k&&y.g===x.g)));
    let ziel=treffer[0];
    if(!ziel){ziel={id:naechsteId(),kuerzel:[],seit:""};entwurf.push(ziel)}
    treffer.slice(1).forEach(v=>{ziel.kuerzel.push(...v.kuerzel);entwurf=entwurf.filter(w=>w!==v)});
    liste.forEach(y=>{if(!ziel.kuerzel.some(x=>x.k===y.k&&x.g===y.g))ziel.kuerzel.push({k:y.k,g:y.g})});
    ziel.seit="bestätigt "+heuteISO();
  };
  const zeichne=()=>{const box=$("#vk-liste");
    box.innerHTML=entwurf.length?entwurf.map((v,i)=>`<div class="vk"><b class="m">${esc(v.id)}</b><span>${v.kuerzel.map(x=>`<span class="m">${esc(x.k)}</span> <small>(${esc(x.g)})</small>`).join(" = ")}${nameVon(v.kuerzel[0].k,v.kuerzel[0].g)?` <small>· ${esc(nameVon(v.kuerzel[0].k,v.kuerzel[0].g))}</small>`:""}</span><button class="btn ghost small" data-los="${i}">Lösen</button></div>`).join(""):`<p class="note">Noch keine.</p>`;
    box.querySelectorAll("[data-los]").forEach(b=>b.addEventListener("click",()=>{entwurf.splice(+b.dataset.los,1);zeichne()}))};
  zeichne();
  $("#vk-hand").addEventListener("click",()=>{const [ka,ga]=$("#vk-a").value.split("|"),[kb,gb]=$("#vk-b").value.split("|");const g=$("#vk-guard");
    if(ga===gb){g.hidden=false;g.textContent="Die beiden Kürzel sind in derselben Lerngruppe. Ein Kind hat je Gruppe nur ein Kürzel.";return}
    g.hidden=true;verbinden([{k:ka,g:ga},{k:kb,g:gb}]);zeichne()});
  $("#vk-go").addEventListener("click",async()=>{
    slot.querySelectorAll("input[data-v]:checked").forEach(c=>verbinden(vorschlaege[+c.dataset.v].l.map(x=>({k:x.k,g:x.g}))));
    for(const v of entwurf){const gs=v.kuerzel.map(x=>x.g);if(new Set(gs).size<gs.length){const g=$("#vk-guard");g.hidden=false;g.textContent=`${v.id}: zwei Kürzel aus derselben Lerngruppe. Bitte eine Verknüpfung lösen.`;return}}
    try{const root=await sdSchreib();const lg=await root.getDirectoryHandle("lerngruppen",{create:true});
      verkn=entwurf.filter(v=>v.kuerzel.length>=2);await schreibe(lg,"kuerzel-verknuepfung.md",verknText());
      $("#vk-toast").textContent=`Gespeichert: ${verkn.length} Kinder in mehreren Gruppen.`;slot.querySelectorAll("input[data-v]").forEach(c=>{c.checked=false;c.disabled=true});entwurf=JSON.parse(JSON.stringify(verkn));zeichne()}
    catch(e){const g=$("#vk-guard");g.hidden=false;g.textContent=(e&&e.message)||"Speichern hat nicht geklappt."}});
  $("#p-close").addEventListener("click",()=>slot.innerHTML="");
  slot.scrollIntoView({block:"nearest",behavior:"smooth"});
}
/* ---------- Code-Zuordnung: Schüler-Code (auf Klassenarbeiten) → Akten-Kürzel ----------
   Liest die Spalte „Schüler-Code“ der Kürzellisten nur hier. In lerngruppen/<gruppe>/code-zuordnung.md kommen nur Code und Kürzel, keine Namen.
   pruefung-korrigieren ordnet damit Korrekturergebnisse der richtigen Akte zu. */
async function zeigeCodeZuordnung(){
  const slot=$("#panel-slot");
  slot.innerHTML=`<div class="panel"><h4>Code-Zuordnung</h4><p>Lese Kürzellisten …</p></div>`;
  const je=[];let fehler=[];
  for(const g of ordner.gruppen){const m=await namenLesen(g.id);
    const z=g.akten.map(a=>({k:a.kuerzel,code:(m[a.kuerzel]||{}).code||"",name:[(m[a.kuerzel]||{}).vor,(m[a.kuerzel]||{}).nach].filter(Boolean).join(" ")}));
    const mit=z.filter(x=>x.code);if(!mit.length)continue;
    const zaehl={};mit.forEach(x=>zaehl[x.code]=(zaehl[x.code]||0)+1);
    const doppelt=Object.keys(zaehl).filter(c=>zaehl[c]>1);
    if(doppelt.length)fehler.push(`${g.id}: Code doppelt (${doppelt.join(", ")})`);
    je.push({g,z,mit,ohne:z.filter(x=>!x.code).map(x=>x.k),doppelt})}
  const tab=x=>`<div class="r-tab-wrap"><table class="r-tab"><thead><tr><th>Code</th><th>Kürzel</th><th>Name (nur hier)</th></tr></thead><tbody>${x.mit.map(r=>`<tr><td class="m">${esc(r.code)}${x.doppelt.includes(r.code)?' <span class="warn">doppelt</span>':""}</td><td class="m">${esc(r.k)}</td><td>${esc(r.name)||"<i>ohne Namen</i>"}</td></tr>`).join("")}</tbody></table></div>`;
  slot.innerHTML=`<div class="panel"><h4>Code-Zuordnung</h4>
    <p class="note">Klassenarbeiten mit Schüler-Code (z. B. KV001) tragen keinen Namen. Damit die KI Korrekturergebnisse in die richtige Akte schreiben kann, braucht es die Zuordnung Code → Kürzel. Trag dafür in deinen Kürzellisten eine Spalte „Schüler-Code“ ein (rechts neben „Kürzel“). Gespeichert wird je Lerngruppe die Datei code-zuordnung.md, nur mit Code und Kürzel. Die Namen siehst nur du.</p>
    ${je.length?je.map(x=>`<h5 class="mini">${esc(x.g.id)} · ${x.mit.length} von ${x.z.length} mit Code${x.ohne.length?` <small>(ohne Code: ${esc(x.ohne.join(", "))})</small>`:""}</h5>${tab(x)}`).join(""):`<div class="guard">In keiner Kürzelliste steht ein Schüler-Code. Spalte „Schüler-Code“ ergänzen, Codes eintragen, Liste speichern und hier „Neu lesen“ klicken.</div>`}
    <div class="guard" id="cz-guard" ${fehler.length?"":"hidden"}>${esc(fehler.join(" · "))}${fehler.length?". Bitte in der Kürzelliste korrigieren.":""}</div>
    <div class="actions">${je.length?`<button class="btn primary" id="cz-go" ${fehler.length?"disabled":""}>Speichern</button>`:""}<button class="btn ghost" id="cz-neu">Neu lesen</button><button class="btn ghost" id="p-close">Schließen</button><span class="toast" id="cz-toast" role="status"></span></div></div>`;
  $("#p-close").addEventListener("click",()=>slot.innerHTML="");
  $("#cz-neu").addEventListener("click",zeigeCodeZuordnung);
  const go=$("#cz-go");if(go)go.addEventListener("click",async()=>{
    try{const root=await sdSchreib();const lg=await root.getDirectoryHandle("lerngruppen");let n=0;
      for(const x of je){const gd=await lg.getDirectoryHandle(x.g.id);
        const text=`---\nlerngruppe: ${x.g.id}\nstand: ${heuteISO()}\nquelle: Startseite, Spalte Schüler-Code der Kürzelliste\n---\n# Code-Zuordnung (ohne Namen)\n`+x.mit.slice().sort((a,b)=>a.code.localeCompare(b.code)).map(r=>`- ${r.code} | ${r.k}`).join("\n")+"\n";
        await schreibe(gd,"code-zuordnung.md",text);n++}
      $("#cz-toast").textContent=`Gespeichert für ${n} Lerngruppe${n===1?"":"n"}.`}
    catch(e){const g=$("#cz-guard");g.hidden=false;g.textContent=(e&&e.message)||"Speichern hat nicht geklappt."}});
  slot.scrollIntoView({block:"nearest",behavior:"smooth"});
}
/* ---------- Weitere Kalender (IServ, Schulkalender, …) und Monatskalender ---------- */
/* Links mit Schlüssel bleiben nur in diesem Browser. Dateien liegen in planung/kalender/. An Claude gehen Termintitel nur ohne Namen. */
const KAL_FARBEN=["#8a4fbf","#0e7490","#be185d","#c2410c","#4d7c0f","#6b7280"];
const MONATE=["Januar","Februar","März","April","Mai","Juni","Juli","August","September","Oktober","November","Dezember"];
let namenJe={},kalDateien=[],kalNetz={},namensSet=new Set(),kalMonat=null,kalTag=null,kalVerwalten=false,kalFilterOffen=false;
const kalQuellen=()=>store.get("kal-quellen",[]);
/* Relevanzfilter für Schulkalender: lokal, nach Regeln aus meine-einstellungen.js (kalender_filter) bzw. dieser Seite */
let kfVersion=0;
function kfStandard(){
  if(E.kalender_filter)return E.kalender_filter;
  const ids=E.lerngruppen||[];const jg=new Set(),kl=new Set();
  ids.forEach(id=>{const m=String(id).match(/^(\d{1,2})([a-f])?/i);if(m){jg.add(+m[1]);if(m[2])kl.add((m[1]+m[2]).toLowerCase())}});
  return {jahrgaenge:[...jg],klassen:[...kl],faecher:[],immer:["Gesamtkonferenz","Dienstbesprechung","Zeugniskonferenz","Ferien","Feiertag","unterrichtsfrei","Studientag","Elternsprechtag"],nie:[]};
}
function kalFilter(){const s=store.get("kal-filter",null);const d=kfStandard();const f={...d,...(s||{})};
  return {ohneBezug:f.ohne_bezug==="ausblenden"?"ausblenden":"zeigen",jahrgaenge:(f.jahrgaenge||[]).map(Number).filter(n=>n>0),klassen:(f.klassen||[]).map(x=>String(x).toLowerCase().replace(/\s/g,"")),faecher:f.faecher||[],immer:f.immer||[],nie:f.nie||[]}}
const kfWort=(t,w)=>{w=String(w||"").trim();if(!w)return false;if(w.length>=5&&/^[a-zäöüß ]+$/i.test(w))return t.toLowerCase().includes(w.toLowerCase());return new RegExp("(^|[^a-zäöüß0-9])"+w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&").replace(/\s+/g,"\\s*")+"($|[^a-zäöüß0-9])","i").test(t)};
function kfJahrgaenge(t){
  const jg=new Set();const add=n=>{if(n>=5&&n<=13)jg.add(n)};
  for(const m of t.matchAll(/\b(?:jg|jahrg(?:ang|änge|angsstufe)?|kl|klassen?|stufe)\.?\s*(\d{1,2}(?:\s*(?:[-–\/,+&]|und|bis)\s*\d{1,2})*)/gi)){
    const nums=m[1].match(/\d{1,2}/g).map(Number);
    if(nums.length===2&&/[-–]|bis/.test(m[1]))for(let n=nums[0];n<=nums[1];n++)add(n);else nums.forEach(add)}
  if(/\bsek(?:\.|undarstufe)?\s*(?:ii|2)\b|oberstufe|abitur/i.test(t))[11,12,13].forEach(add);
  if(/\bsek(?:\.|undarstufe)?\s*(?:i|1)(?![i\d])/i.test(t))[5,6,7,8,9,10].forEach(add);
  if(/einf(ü|ue)hrungsphase|\be-?phase\b/i.test(t))add(11);
  if(/qualifikationsphase/i.test(t)){add(12);add(13)}
  for(const m of t.matchAll(/\bQ([1-4])\b/g))add(+m[1]<=2?12:13);
  for(const m of t.matchAll(/(?<![\d.:,\/-])\b(5|6|7|8|9|10|11|12|13)\b(?![.:,]?\d)(?!\s*(?:min|uhr|std|h)\b)/gi))add(+m[1]);
  return jg;
}
function kalRelevant(titel){
  const f=kalFilter(),t=String(titel||"");
  if(f.nie.some(w=>kfWort(t,w)))return false;
  if(f.immer.some(w=>kfWort(t,w)))return true;
  if(/fachkonferenz|fachgruppe|fachschaft|\bFK\b/i.test(t)&&f.faecher.length)return f.faecher.some(w=>kfWort(t,w));
  const klassen=[];
  for(const m of t.matchAll(/(?<![\d])(5|6|7|8|9|10|11|12|13)\s?([a-f])(?:\s*[-–]\s*([a-f]))?(?![a-zäöüß])/gi)){const a=m[2].toLowerCase().charCodeAt(0),z=(m[3]||m[2]).toLowerCase().charCodeAt(0);for(let c=a;c<=Math.max(a,z);c++)klassen.push(m[1]+String.fromCharCode(c))}
  const ohneKlassen=t.replace(/(?<![\d])(5|6|7|8|9|10|11|12|13)\s?([a-f])(?:\s*[-–]\s*([a-f]))?(?![a-zäöüß])/gi," ");
  const jg=kfJahrgaenge(ohneKlassen);
  if(klassen.length)return klassen.some(k=>f.klassen.includes(k))||[...jg].some(n=>f.jahrgaenge.includes(n));
  if(jg.size)return [...jg].some(n=>f.jahrgaenge.includes(n));
  if(f.faecher.some(w=>kfWort(t,w)))return true;
  return f.ohneBezug!=="ausblenden";
}
const kalFiltern=()=>store.get("kal-filtern",{});
function kalWirdGefiltert(k){const m=kalFiltern();if(k.id in m)return !!m[k.id];if(k.iserv)return !/pers(ö|oe)nlich|privat|^mein|^home$|ferien|feiertag/i.test(k.name);return /\/caldav\//.test(k.url||"")&&!/\/home\/?$/.test(k.url||"")}
function evRelevant(e,k){if(!kalWirdGefiltert(k))return true;if(e._rv!==kfVersion){e._r=kalRelevant(e.titel);e._rv=kfVersion}return e._r}
const kalAlleZeigen=()=>store.get("kal-alle",false);

const istAus=e=>e.status==="CANCELLED"||/entf[aä]llt|ausfall|cancel/i.test((e.titel||"")+" "+(e.info||""));
function wiederholen(evs,von,bis){
  const out=[];const ersetzt=new Set(evs.filter(e=>e.rid&&e.uid).map(e=>e.uid+"@"+(+e.rid)));
  for(const e of evs){
    if(!e.rrule){out.push(e);continue}
    const r=Object.fromEntries(e.rrule.split(";").map(p=>p.split("=")));
    const iv=+(r.INTERVAL||1)||1,count=r.COUNT?+r.COUNT:Infinity;
    const until=r.UNTIL?(()=>{const m=r.UNTIL.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);if(!m)return null;
      return m[7]?new Date(Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5],+m[6])):new Date(+m[1],m[2]-1,+m[3],+(m[4]||23),+(m[5]||59),+(m[6]||59))})():null;
    const dauer=e.ende?e.ende-e.start:0,ex=new Set(e.exdate||[]);
    const tage=r.BYDAY&&r.FREQ==="WEEKLY"?r.BYDAY.split(",").map(x=>["SU","MO","TU","WE","TH","FR","SA"].indexOf(x.slice(-2))):null;
    let n=0;
    const nimm=d=>{n++;if(d>=von&&d<=bis&&!ex.has(isoTag(d))&&!ersetzt.has(e.uid+"@"+(+d)))out.push({...e,start:d,ende:dauer?new Date(+d+dauer):null,rrule:null})};
    const zeitWie=d=>{d.setHours(e.start.getHours(),e.start.getMinutes(),e.start.getSeconds(),0);return d};
    let cur=new Date(e.start),schutz=0;
    while(n<count&&schutz++<2000){
      if(cur>bis||(until&&cur>until))break;
      if(tage){
        const mo=new Date(cur);mo.setDate(mo.getDate()-(mo.getDay()+6)%7);
        for(let i=0;i<7&&n<count;i++){const d=zeitWie(new Date(mo.getFullYear(),mo.getMonth(),mo.getDate()+i));
          if(!tage.includes(d.getDay())||d<e.start)continue;if((until&&d>until)||d>bis)break;nimm(d)}
        cur=zeitWie(new Date(mo.getFullYear(),mo.getMonth(),mo.getDate()+7*iv));
      }else{
        nimm(new Date(cur));
        if(r.FREQ==="DAILY")cur.setDate(cur.getDate()+iv);else if(r.FREQ==="WEEKLY")cur.setDate(cur.getDate()+7*iv);
        else if(r.FREQ==="MONTHLY")cur.setMonth(cur.getMonth()+iv);else if(r.FREQ==="YEARLY")cur.setFullYear(cur.getFullYear()+iv);else break;
      }
    }
  }
  return out.sort((a,b)=>a.start-b.start);
}
function kalFenster(evs){const von=new Date();von.setDate(von.getDate()-150);const bis=new Date();bis.setDate(bis.getDate()+400);return wiederholen(evs,von,bis)}
(function kalAusCache(){const c=store.get("kal-cache",{});for(const id in c)kalNetz[id]=(c[id].events||[]).map(e=>({...e,start:new Date(e.start),ende:e.ende?new Date(e.ende):null}))})();
function kalCacheSetzen(id,evs){const c=store.get("kal-cache",{});
  if(evs)c[id]={stand:new Date().toISOString(),events:evs.map(e=>({kal:e.kal||"",titel:e.titel||"",raum:e.raum||"",start:e.start.toISOString(),ende:e.ende?e.ende.toISOString():null,ganz:!!e.ganz,status:e.status||""}))};else delete c[id];
  store.set("kal-cache",c)}
function kalListe(){
  const aus=store.get("kal-aus",[]);
  const l=[];
  for(const q of kalQuellen()){
    if(q.typ==="iserv-web"){const ev=kalNetz[q.id]||[];const namen=[...new Set(ev.map(e=>e.kal||"IServ"))].sort((a,b)=>a.localeCompare(b,"de"));
      if(!namen.length)l.push({id:q.id,name:q.name,url:q.url,events:[],quelleId:q.id,iserv:true});
      namen.forEach(n=>l.push({id:q.id+"::"+n,name:n,url:q.url,events:ev.filter(e=>(e.kal||"IServ")===n),quelleId:q.id,iserv:true}))}
    else l.push({id:q.id,name:q.name,url:q.url||"",events:kalNetz[q.id]||[]})}
  l.push(...kalDateien);
  return l.map((k,i)=>({...k,farbe:KAL_FARBEN[i%KAL_FARBEN.length],an:!aus.includes(k.id)}));
}
/* IServ-Kalender über die Anmeldung im Browser (Web-Kalender von IServ, alle eingeblendeten Kalender) */
function iservBasis(u){const m=String(u||"").trim().match(/^(?:https?:\/\/)?([a-z0-9.-]+\.[a-z]{2,})/i);return m?"https://"+m[1].toLowerCase():""}
function iservJson(text,was){
  const t=String(text||"").trim();
  if(!t||t[0]==="<")throw new Error(`IServ hat statt der ${was} die Anmeldeseite geschickt. Bitte in diesem Browser bei IServ anmelden (am besten „angemeldet bleiben“) und noch einmal versuchen.`);
  try{return JSON.parse(t)}catch{throw new Error(`IServ hat bei der ${was} kein lesbares Format geschickt.`)}
}
function iservPlugins(j){
  const l=Array.isArray(j)?j:(j&&(j.eventSources||j.eventsources||j.sources||j.data))||[];
  return (Array.isArray(l)?l:Object.values(l)).filter(x=>x&&x.type==="plugin"&&x.id&&!/geburtstag|birthday/i.test(String(x.id)+" "+(x.title||x.name||x.label||""))).map(x=>({id:String(x.id),name:String(x.title||x.name||x.label||x.id)}));
}
function iservQuellenLesen(j){
  const l=Array.isArray(j)?j:(j&&(j.eventSources||j.eventsources||j.sources||j.calendars||j.data))||[];const m={};
  const flach=[];(Array.isArray(l)?l:Object.values(l)).forEach(x=>{if(x&&Array.isArray(x.sources))flach.push(...x.sources);else if(x&&Array.isArray(x.calendars))flach.push(...x.calendars);else flach.push(x)});
  flach.forEach(x=>{if(!x||typeof x!=="object")return;const id=x.id??x.calendar??x.uri??x.url;const name=x.title||x.name||x.displayName||x.displayname||x.label;if(id!=null&&name)m[String(id)]=String(name);if(x.url&&name)m[String(x.url)]=String(name)});
  return m;
}
function iservTermineLesen(j,quellen,standard){
  let l=[];
  if(Array.isArray(j))l=j.map(e=>({e}));
  else if(j&&typeof j==="object"){const arr=j.events||j.data||j.items;if(Array.isArray(arr))l=arr.map(e=>({e}));
    else for(const [k,v] of Object.entries(j)){if(Array.isArray(v))v.forEach(e=>l.push({e,k}));else if(v&&Array.isArray(v.events))v.events.forEach(e=>l.push({e,k:v.title||v.name||k}))}}
  const datum=v=>{if(v==null||v==="")return null;if(typeof v==="number")return new Date(v<1e12?v*1000:v);if(typeof v==="object")v=v.date||v.dateTime||v.datetime||"";
    const s=String(v);if(/^\d{4}-\d{2}-\d{2}$/.test(s)){const [Y,M,D]=s.split("-").map(Number);return new Date(Y,M-1,D)}const d=new Date(s.replace(" ","T"));return isNaN(d)?null:d};
  const out=[];
  for(const {e,k} of l){if(!e||typeof e!=="object")continue;
    const start=datum(e.start??e.startDate??e.dtstart??e.begin);if(!start)continue;
    let ende=datum(e.end??e.endDate??e.dtend);
    const ganz=!!(e.allDay??e.allday??e.wholeDay??(typeof (e.start??"")==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(e.start)));
    let kal=e.calendar??e.calendarId??e.calendar_id??e.cal??e.source??e.sourceId??e.eventSource??k??"";
    if(kal&&typeof kal==="object")kal=kal.title||kal.name||kal.displayName||kal.id||"";
    kal=String(kal||"");const name=quellen[kal]||(e.calendarTitle||e.calendarName||e.calendar_title)||(kal&&!/^[0-9a-f-]{16,}$/i.test(kal)?kal:"")||standard||kal||"IServ";
    out.push({titel:String(e.title??e.summary??e.name??"Termin"),raum:String(e.location??(e.extendedProps&&e.extendedProps.location)??""),start,ende,ganz,status:/cancel/i.test(e.status||"")?"CANCELLED":"",kal:String(name)});
  }
  if(!out.length&&l.length)throw new Error("IServ hat Termine in einem unbekannten Format geschickt (Felder: "+Object.keys(l[0].e||{}).slice(0,12).join(", ")+").");
  return out.sort((a,b)=>a.start-b.start);
}
function helferAdressen(){return new Promise(ok=>{const id=Math.random().toString(36).slice(2);
  const t=setTimeout(()=>{window.removeEventListener("message",h);ok(null)},1500);
  function h(e){if(e.source!==window||!e.data||e.data.sa!=="kal-adressen-antwort"||e.data.id!==id)return;clearTimeout(t);window.removeEventListener("message",h);ok(e.data)}
  window.addEventListener("message",h);window.postMessage({sa:"kal-adressen",id},"*")})}
function fmtWie(v,d){const pad=n=>String(n).padStart(2,"0");const ds=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  if(/^\d{9,10}$/.test(v))return String(Math.floor(+d/1000));if(/^\d{12,13}$/.test(v))return String(+d);
  if(/^\d{4}-\d{2}-\d{2}$/.test(v))return ds;if(/^\d{2}\.\d{2}\.\d{4}$/.test(v))return `${pad(d.getDate())}.${pad(d.getMonth()+1)}.${d.getFullYear()}`;
  const m=v.match(/^\d{4}-\d{2}-\d{2}T[\d:.]+(.*)$/);if(m)return encodeURIComponent(ds+"T00:00:00"+(m[1]||""));return ds}
function zeitraumSetzen(u,von,bis){const dec=v=>{try{return decodeURIComponent(v)}catch{return v}};
  return u.replace(/([?&](?:start|from|begin)=)([^&]*)/i,(m,p,v)=>p+fmtWie(dec(v),von)).replace(/([?&](?:end|to|until)=)([^&]*)/i,(m,p,v)=>p+fmtWie(dec(v),bis)).replace(/([?&])_=\d+(&|$)/,"$1")}
const ohneZeitraum=u=>u.replace(/([?&](?:start|from|begin|end|to|until|_)=)[^&]*/gi,"$1");
async function iservWebHolen(q){
  if(!helferDa())throw new Error("Dafür braucht es den Schulassistenz-Helfer (Version 0.3.1 oder neuer), siehe „Stundenplan“.");
  const b=iservBasis(q.url);const tag=d=>isoTag(d);
  const von=new Date();von.setDate(von.getDate()-60);von.setHours(0,0,0,0);const bis=new Date();bis.setDate(bis.getDate()+240);bis.setHours(0,0,0,0);
  const ad=await helferAdressen();const gelernt=ad&&iservBasis(ad.host)===b;
  const feeds=[];if(gelernt){const s=new Set();for(const f of ad.feeds){const k=ohneZeitraum(f);if(!s.has(k)){s.add(k);feeds.push(f)}}}
  let quellen={},plugins=[];
  for(const u of [...(gelernt?ad.quellen:[]),`${b}/iserv/calendar/api/eventsources`]){
    try{const qj=iservJson(await ueberHelfer(u),"Kalenderliste");quellen=iservQuellenLesen(qj);plugins=iservPlugins(qj);break}catch(e){if(/Anmeldeseite/.test(e.message))throw e}}
  const ev=[],fehler=[];
  const holen=async(url,standard)=>{try{const j=iservJson(await ueberHelfer(url),"Terminliste");iservTermineLesen(j,quellen,standard).forEach(e=>ev.push(e))}catch(e){if(/Anmeldeseite/.test(e.message))throw e;fehler.push(e)}};
  // Adressen des IServ-Kalenders, wie ihn die Kalenderseite selbst lädt (geprüft am 23.12.2026; die früheren Adressen unter /feed/ gibt es nicht mehr)
  const standard=async()=>{
    await holen(`${b}/iserv/calendar/api/calendar-multi-appointments?start=${tag(von)}&end=${tag(bis)}`,"");
    for(const p of plugins)await holen(`${b}/iserv/calendar/api/plugin?plugin=${encodeURIComponent(p.id)}&start=${tag(von)}&end=${tag(bis)}`,p.name);
  };
  if(feeds.length){
    for(const f of feeds){const m=f.match(/[?&](?:calendar|cal|calendarId|calendar_id|plugin|source|id|uri)=([^&]+)/i);let k=m?decodeURIComponent(m[1]):"";
      if(!k){const p=f.match(/\/feed\/([^/?]+)\/?([^/?]*)/);k=p?(p[2]||p[1]):""}
      await holen(zeitraumSetzen(f,von,bis),quellen[k]||(k&&!/^(calendar-multi|calendar)$/.test(k)?k:""))}
    // Gemerkte Adressen können nach einem IServ-Update ins Leere gehen: dann die bekannten nehmen
    if(!ev.length)await standard();
  }else await standard();
  if(!ev.length&&fehler.length){
    if(!gelernt&&fehler.some(e=>/404|405|unbekannten|lesbares/.test(e.message)))throw new Error("Euer IServ lädt den Kalender über eine andere Adresse. So lernt der Helfer sie: 1. In edge://extensions den Schulassistenz-Helfer neu laden (Version 0.3.1). 2. In IServ den Kalender öffnen und warten, bis Termine zu sehen sind. 3. Hier noch einmal auf „IServ verbinden“ klicken.");
    throw fehler[0];
  }
  const s=new Set();return ev.filter(e=>{const k=e.kal+"|"+e.titel+"|"+(+e.start);if(s.has(k))return false;s.add(k);return true}).sort((a,b)=>a.start-b.start);
}
async function kalAbrufen(q){
  if(q.typ==="iserv-web"){const ev=await iservWebHolen(q);kalNetz[q.id]=ev;kalCacheSetzen(q.id,ev);return ev.length}
  let text;
  if(helferDa())text=await ueberHelfer(q.url);
  else{const r=await fetch(q.url,{cache:"no-store"});if(!r.ok)throw new Error("Antwort "+r.status);text=await r.text()}
  const ev=kalFenster(icsLesen(text));kalNetz[q.id]=ev;kalCacheSetzen(q.id,ev);return ev.length;
}
let kalLaeuft=false;
async function kalAlleAbrufen(){
  if(kalLaeuft)return;kalLaeuft=true;const fehler={};
  for(const q of kalQuellen().filter(q=>q.url)){try{await kalAbrufen(q)}catch(e){fehler[q.id]=(e&&e.message)||"Abruf fehlgeschlagen"}}
  store.set("kal-fehler",fehler);kalLaeuft=false;renderWoche();if(!$("#kal-sec").hidden)renderKalender();
}
async function kalDateienLesen(h){
  const l=[];
  try{const kd=await (await h.getDirectoryHandle("planung")).getDirectoryHandle("kalender");
    for await(const [fn,fh] of kd.entries()){if(fh.kind!=="file"||!/\.ics$/i.test(fn))continue;
      try{l.push({id:"datei:"+fn,name:fn.replace(/\.ics$/i,""),datei:fn,events:kalFenster(icsLesen(await lies(fh)))})}catch{}}
  }catch{}
  kalDateien=l.sort((a,b)=>a.name.localeCompare(b.name,"de"));
}
async function namenSammeln(h,ids){
  const s=new Set();
  namenJe={};
  for(const id of ids){const m=await namenLesen(id,h);namenJe[id]=Object.values(m).filter(n=>n.vor||n.nach).length;for(const n of Object.values(m))for(const x of [n.vor,n.nach])String(x||"").toLowerCase().split(/[\s-]+/).forEach(w=>{if(w.length>2)s.add(w)})}
  namensSet=s;
}
/* Für alles, was an Claude oder in Dateien für Claude geht */
function titelSicher(t){
  let x=String(t||"").split(/([\s,;:()\/.-]+)/).map(w=>namensSet.has(w.toLowerCase())?"[Name]":w).join("");
  x=x.replace(/\b(Frau|Herrn?)\s+[A-ZÄÖÜ][a-zäöüß]+/g,"$1 [Name]");
  x=x.replace(/([Gg]espräch|[Tt]elefonat|[Aa]nruf|[Ff]amilie|[Ee]ltern|[Mm]utter|[Vv]ater|bei|mit)(\s+)(?!(Jg|Klasse|Kurs|SL|Schulleitung|Kollegium|Familie|Eltern|Fachschaft|Fachkonferenz)\b)([A-ZÄÖÜ][a-zäöüß]{2,})\b/g,"$1$2[Name]");
  return nameVerdacht(x)?"Termin (Titel enthält evtl. einen Namen)":x;
}
function deckt(e,iso){
  const s=isoTag(e.start);if(!e.ende)return s===iso;
  let en=e.ende;if(e.ganz||(en>e.start&&en.getHours()===0&&en.getMinutes()===0))en=new Date(+en-1);
  const t=isoTag(en);return s<=iso&&iso<=(t<s?s:t);
}
const titelWoerter=t=>new Set(String(t||"").toLowerCase().replace(/[„“"'():,.;!?–-]/g," ").split(/\s+/).filter(w=>w.length>=3));
function aehnlich(a,b){const A=titelWoerter(a),B=titelWoerter(b);if(!A.size||!B.size)return false;let n=0;A.forEach(w=>{if(B.has(w))n++});return n/Math.min(A.size,B.size)>=0.5}
/* Mehrtägige Termine als Band */
function endTag(e){let en=e.ende;if(!en)return isoTag(e.start);if(e.ganz||(en>e.start&&en.getHours()===0&&en.getMinutes()===0))en=new Date(+en-1);const t=isoTag(en),s=isoTag(e.start);return t<s?s:t}
const mehrtaegig=e=>endTag(e)>isoTag(e.start);
const kurzDatum=iso=>{const [y,m,d]=iso.split("-");return `${+d}.${+m}.`};
function baender(tage,mitAus){
  const von=tage[0],bis=tage[tage.length-1],alle=kalAlleZeigen(),out=[],gesehen=new Set();let versteckt=0;
  const auf=(ordner.aufgaben||[]).filter(a=>!/^(erledigt|gestrichen)/i.test(a.status)&&!(a.bis||a.art==="Aufgabe"));
  for(const k of kalListe()){if(!k.an&&!mitAus)continue;
    for(const e of k.events){if(e.status==="CANCELLED"||!mehrtaegig(e))continue;
      const s=isoTag(e.start),t=endTag(e);if(t<von||s>bis)continue;
      const a=tage.findIndex(x=>x>=s);let b=-1;tage.forEach((x,i)=>{if(x<=t)b=i});if(a<0||b<a)continue;
      const sch=(e.titel||"")+"|"+s+"|"+t;if(gesehen.has(sch))continue;gesehen.add(sch);
      const weg=!evRelevant(e,k)&&!auf.some(x=>x.datum>=s&&x.datum<=t&&aehnlich(e.titel,x.was));
      if(weg){versteckt++;if(!alle)continue}
      out.push({a,b,s,t,weg,links:s<tage[a],rechts:t>tage[b],titel:e.titel||"Termin",raum:e.raum||"",farbe:k.farbe,quelle:k.name,zeit:e.ganz?"":hhmm(e.start),bisZeit:e.ganz||!e.ende?"":hhmm(e.ende)})}}
  out.sort((x,y)=>(x.a-y.a)||((y.b-y.a)-(x.b-x.a))||x.titel.localeCompare(y.titel,"de"));
  const spur=[];for(const x of out){let l=spur.findIndex(ende=>ende<x.a);if(l<0){l=spur.length;spur.push(-1)}spur[l]=x.b;x.spur=l}
  out.spuren=spur.length;out.versteckt=versteckt;return out;
}
function bandEl(x,tag){
  const el=document.createElement(tag||"div");el.className="band"+(x.links?" links":"")+(x.rechts?" rechts":"")+(x.weg?" weg":"");el.style.setProperty("--k",x.farbe);
  const span=x.s===x.t?kurzDatum(x.s):`${kurzDatum(x.s)}–${kurzDatum(x.t)}`;
  el.innerHTML=`${x.links?"‹ ":""}${esc(x.titel)}<small>${span}${x.zeit?" · ab "+x.zeit:""}</small>${x.rechts?" ›":""}`;
  el.title=[x.weg?"(vom Filter ausgeblendet)":"",x.titel,span+(x.zeit?`, ${x.zeit}${x.bisZeit?" bis "+x.bisZeit:""}`:", ganztägig"),x.raum,x.quelle].filter(Boolean).join(" · ");return el;
}
function termineAm(iso,mitAus,ohneMehr){
  const out=[];let versteckt=0;const alle=kalAlleZeigen();const kand=[];
  for(const k of kalListe()){if(!k.an&&!mitAus)continue;
    for(const e of k.events){if(e.status==="CANCELLED"||!deckt(e,iso))continue;
      const ganz=!!e.ganz||isoTag(e.start)!==iso;
      kand.push({mehr:mehrtaegig(e),weg:!evRelevant(e,k),ganz,zeit:ganz?"":hhmm(e.start),bis:e.ende&&!ganz?hhmm(e.ende):"",titel:e.titel||"Termin",raum:e.raum||"",farbe:k.farbe,quelle:k.name,art:"kal"})}}
  for(const a of (ordner.aufgaben||[])){if(/^(erledigt|gestrichen)/i.test(a.status)||a.datum!==iso)continue;
    const frist=a.bis||a.art==="Aufgabe";
    if(!frist){ // derselbe Termin aus einem Kalender: nur einmal zeigen, und zwar sichtbar
      const zmin=z=>{const m=String(z||"").match(/(\d+):(\d+)/);return m?+m[1]*60+ +m[2]:null};
      const t=kand.find(x=>aehnlich(x.titel,a.was)&&(!a.zeit||x.ganz||Math.abs(zmin(x.zeit)-zmin(a.zeit))<=60));
      if(t){t.weg=false;t.auchAufgabe=true;continue}
    }
    out.push({ganz:!a.zeit,zeit:a.zeit||"",bis:"",titel:(a.bis?"Frist: ":"")+a.was,raum:"",farbe:frist?"var(--warn)":"var(--ok)",quelle:"Aufgabenliste",art:frist?"frist":"termin"})}
  for(const x of kand){if(x.weg){versteckt++;if(!alle)continue}if(ohneMehr&&x.mehr)continue;out.push(x)}
  out.sort((a,b)=>(b.ganz-a.ganz)||a.zeit.localeCompare(b.zeit));out.versteckt=versteckt;return out;
}
function terEl(t){
  const d=document.createElement("div");d.className="ter "+t.art+(t.ganz?" ganz":"")+(t.weg?" weg":"");d.style.setProperty("--k",t.farbe);
  d.innerHTML=`${t.zeit?`<span class="z">${esc(t.zeit)}</span>`:""}${esc(t.titel)}`;
  d.title=[t.weg?"(vom Filter ausgeblendet)":"",t.titel,t.zeit?(t.bis?t.zeit+"–"+t.bis:t.zeit):"ganztägig",t.raum,t.quelle].filter(Boolean).join(" · ");return d;
}
/* ---------- Einrichtung auf diesem PC ---------- */
/* Mac (ab 0.60): Der Helfer kommt über das Skript updater/mac/schulassistenz-mac.sh und hält sich über launchd aktuell.
   Das Skript schreibt bei jedem Lauf update-stand.json in den Helfer-Ordner; daran sieht die Liste, ob Updates laufen. */
const MAC_BEFEHL='/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/pllee1/schulassistenz/main/updater/mac/schulassistenz-mac.sh)"';
let macStand=null;
async function macStandLesen(){
  if(!window.SA_MAC||window.SA_STORE||typeof chrome==="undefined"||!chrome.runtime||!chrome.runtime.getURL)return;
  try{const r=await fetch(chrome.runtime.getURL("update-stand.json")+"?t="+Date.now(),{cache:"no-store"});macStand=r.ok?await r.json():{fehlt:true}}
  catch(e){macStand={fehlt:true}}  // Datei fehlt: Updates auf diesem Mac noch nicht eingerichtet (kein Fehler, der Punkt erklärt es)
  if(typeof renderEinrichtung==="function")renderEinrichtung();
}
function macUpdatePunkt(){
  if(window.SA_STORE)return [{id:"store-update",pflicht:false,ok:true,titel:"Automatische Updates",hilfe:"Kommen über den Chrome Web Store von selbst. Ist gerade eine Seite des Helfers offen, steht oben „Neue Fassung ist da“, und du startest neu, wenn es passt."}];
  if(!window.SA_MAC)return [];
  const st=macStand,zeit=st&&st.geprueft?new Date(st.geprueft):null,alt=zeit&&!isNaN(zeit)?(Date.now()-zeit)/864e5:99;
  const wann=zeit&&!isNaN(zeit)?zeit.toLocaleString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Berlin"}):"";
  const ok=!!(st&&!st.fehlt&&st.ok&&alt<3);
  const ohne="Noch nicht eingerichtet. Auf dem Mac kommen neue Fassungen über ein kleines Skript: Terminal öffnen (⌘ Leertaste, „Terminal“ tippen, Enter), mit „Befehl kopieren“ die Zeile holen, mit ⌘V einfügen, Enter. Es legt den Helfer in den Ordner „Schulassistenz-Helfer“ in deinem Benutzerordner und prüft alle 2 Stunden auf neue Fassungen. Lädst du den Helfer bisher aus dem Datenordner, gib den Datenordner an, wenn das Skript fragt: Dann bleibt alles, wie es ist.";
  const hilfe=st===null?"Wird geprüft …":st.fehlt?ohne:ok?`Zuletzt geprüft ${wann}${st.stand?" (Stand "+st.stand+")":""}. Neue Fassungen kommen von selbst.${st.datenordner==="fehler"?" Die Werkzeuge im Datenordner darf macOS im Hintergrund nicht ersetzen; bei Bedarf werkzeuge/updater/mac/jetzt-aktualisieren.command starten.":""}`
    :`${st.ok?"Seit "+wann+" keine Prüfung mehr":"Letzte Prüfung "+(wann||"unbekannt")+" hat nicht geklappt"+(st.meldung?": "+String(st.meldung).replace(/[.\s]+$/,""):"")}. Ist der Mac länger aus gewesen, kommt das von selbst wieder. Sonst den Befehl noch einmal im Terminal starten.`;
  return [{id:"mac-update",pflicht:false,ok,titel:"Automatische Updates (Mac)",hilfe,
    knopf:ok?null:["Befehl kopieren",()=>{const t=(m,f)=>window.saAnsicht&&saAnsicht.toast?saAnsicht.toast(m,f):null;
      if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(MAC_BEFEHL).then(()=>t("Befehl kopiert. Im Terminal mit ⌘V einfügen und Enter drücken."),()=>t("Kopieren hat nicht geklappt. Die Zeile steht auch in werkzeuge/updater/mac/LIESMICH.md im Datenordner.",true));
      else t("Kopieren geht in diesem Browser nicht. Die Zeile steht in werkzeuge/updater/mac/LIESMICH.md im Datenordner.",true)}]}];
}
macStandLesen();
let einrOffen=false,einrBereit=false;  // erst nach der Ordnerprüfung zeigen, sonst blitzt der Hinweis beim Laden kurz auf
function einrPunkte(){
  const ext=/Edg\//.test(navigator.userAgent)?"edge://extensions":"chrome://extensions";
  const gr=ordner.gruppen||[],ohne=gr.filter(g=>!namenJe[g.id]).map(g=>g.id);
  const iserv=kalQuellen().filter(q=>q.typ==="iserv-web"),iservOk=iserv.some(q=>(kalNetz[q.id]||[]).length);
  return [
    {id:"browser",pflicht:true,ok:kannOrdner,titel:"Browser: Edge oder Chrome",
      hilfe:kannOrdner?"Dieser Browser kann den Datenordner lesen.":"Öffne diese Seite in Microsoft Edge oder Google Chrome. Firefox und Safari können den Datenordner nicht lesen."},
    {id:"dateien",pflicht:true,ok:!fehlt.length,titel:"Werkzeug-Dateien der Startseite",
      hilfe:fehlt.length?"Fehlt: "+fehlt.join(", ")+". Die Seite muss im Datenordner liegen, daneben der Ordner werkzeuge/startseite/. Liegt der Ordner in einem Cloud-Speicher (z. B. OneDrive), warte, bis alles synchronisiert ist.":"kacheln.js und meine-einstellungen.js gefunden."},
    {id:"ordner",pflicht:true,ok:ordner.zustand==="an"&&!ordner.nurAkten,titel:"Datenordner verbunden",
      hilfe:ordner.zustand==="an"&&ordner.nurAkten?"Verbunden ist ein Ordner ohne profil/ und werkzeuge/, vermutlich der Schülerdaten-Ordner. "+DATENORDNER_HILFE():ordner.zustand==="an"?"Akten, Aufgaben und Kürzellisten werden gelesen.":ordner.zustand==="erlauben"?"Der Browser fragt nach dem Zugriff, bitte erlauben.":DATENORDNER_HILFE()+" Das ist auf jedem PC und in jedem Browser einmal nötig.",
      knopf:!kannOrdner?null:ordner.zustand==="an"?(ordner.nurAkten?["Anderen Datenordner wählen",ordnerVerbinden]:null):["Datenordner verbinden",()=>ordner.zustand==="erlauben"?ordnerStart(true):ordnerVerbinden()]},
    ...(sdExtern()?[{id:"schuelerdaten",pflicht:true,ok:sdZustand==="an",titel:"Schülerdaten-Ordner verbunden",
      hilfe:sdZustand==="an"?`Akten und Kürzellisten werden aus ${sdPfad("")} gelesen.`:sdDav()?(sdZustand==="helfer"?"Braucht den Schulassistenz-Helfer ab Version 0.4 (unten).":sdZustand==="anmelden"?"Einmal je Browser-Sitzung bei IServ anmelden, dann „Erneut versuchen“.":"IServ nicht erreichbar"+(davFehler?": "+davFehler:"")+"."):`Akten und Kürzellisten liegen in ${E.schuelerdaten}. Zu Hause muss dafür das IServ-Laufwerk im Explorer verbunden sein (Anleitung der Startseite, Abschnitt „Schülerdaten auf IServ“).`,
      knopf:sdZustand==="an"||ordner.zustand!=="an"?null:sdDav()?[sdZustand==="anmelden"?"Bei IServ anmelden":"Erneut versuchen",()=>sdZustand==="anmelden"?sdVerbinden():sdOeffnen()]:[sdZustand==="erlauben"?"Schülerdaten öffnen":"Schülerdaten-Ordner verbinden",()=>sdZustand==="erlauben"?sdOeffnen():sdVerbinden()]}]:[]),
    {id:"profil",pflicht:true,ok:!!(ordner.profil&&ordner.profil.schule),titel:"Schulprofil",
      hilfe:ordner.profil&&ordner.profil.schule?`${ordner.profil.schule}`:ordner.zustand==="an"?"In profil/profil.md fehlt die Schule. Sag der KI „Schulprofil einrichten“.":"Wird geprüft, sobald der Datenordner verbunden ist."},
    {id:"listen",pflicht:true,ok:ordner.zustand==="an"&&gr.length>0&&!ohne.length,titel:"Kürzellisten mit Namen",
      hilfe:ordner.zustand!=="an"?"Wird geprüft, sobald der Datenordner verbunden ist.":!gr.length?"Noch keine Lerngruppen. Rechts „Neue Lerngruppe“ anlegen.":ohne.length?`Ohne Namen: ${ohne.join(", ")}. ${klVerschluesselt()?"Trag sie unter Lerngruppen › Akten › „Kürzelliste bearbeiten“ ein (die Listen liegen verschlüsselt).":"Trag sie in kuerzellisten/ ein."} Die Listen gehen nie an die KI.`:`Alle ${gr.length} Lerngruppen haben Namen. Stehen Vor- und Nachname falsch herum, im Live-Raster „Vor-/Nachname tauschen“ klicken (gilt nur für diesen Browser).`},
    ...(window.saKlassePunkte?window.saKlassePunkte():[]),   // „Meine Klasse“ (klasse.js, ab 0.57)
    {id:"helfer",pflicht:false,ok:helferDa(),titel:"Schulassistenz-Helfer (Browser-Erweiterung)",
      hilfe:helferDa()?"Erkannt. Er holt Stundenplan, IServ-Kalender und Fehlzeiten aus WebUntis oder dem IServ-Klassenbuch und hilft im Postfach.":window.SA_MAC?`Nicht erkannt. Am einfachsten: Terminal öffnen und die Zeile aus werkzeuge/updater/mac/LIESMICH.md einfügen, sie führt durch alles. Sonst: 1. ${ext} öffnen, „Entwicklermodus“ einschalten. 2. „Entpackte Erweiterung laden“, im Fenster ⌘⇧G drücken und den Ordner Schulassistenz-Helfer (oder werkzeuge/iserv-helfer im Datenordner) wählen. 3. Beim Helfer „Details“ öffnen und „Zugriff auf Datei-URLs zulassen“ einschalten. 4. Diese Seite mit ⌘R neu laden.`:`Nicht erkannt. Am einfachsten: im Datenordner „Neuer-PC-einrichten.cmd“ doppelklicken. Sonst: 1. ${ext} öffnen, „Entwicklermodus“ einschalten. 2. „Entpackte Erweiterung laden“ und den Ordner werkzeuge\\iserv-helfer im Datenordner wählen. 3. Beim Helfer „Details“ öffnen und „Zugriff auf Datei-URLs zulassen“ einschalten. 4. Diese Seite mit F5 neu laden.`},
    {id:"plan",pflicht:false,ok:plan.events.length>0,titel:"Stundenplan aus WebUntis",
      hilfe:plan.events.length?`${plan.quelle}.`:"Am einfachsten: in der geführten Einrichtung „Stundenplan aus WebUntis“ anhaken, dann liest der Helfer ihn über deine Anmeldung. Sonst den persönlichen iCal-Link aus WebUntis einfügen (nur in diesem Browser gespeichert).",
      knopf:plan.events.length?null:["Stundenplan",()=>{zeigePlanEinrichten();$("#panel-slot").scrollIntoView({block:"start",behavior:"smooth"})}]},
    {id:"iserv",pflicht:false,ok:iservOk,titel:"IServ-Kalender verbunden",
      hilfe:iservOk?"Termine aus IServ werden geladen und gefiltert.":!helferDa()?"Braucht zuerst den Schulassistenz-Helfer.":iserv.length?"Verbindung eingetragen, aber noch keine Termine geladen. In IServ angemeldet? Einmal den IServ-Kalender öffnen, dann hier „Kalender“ → „Kalender hinzufügen“.":"Im Kalender auf „Kalender hinzufügen“ → „IServ verbinden“. Die Verbindung gilt nur für diesen Browser.",
      knopf:iservOk?null:["Kalender öffnen",()=>{kalVerwalten=true;zeigeKalender(true)}]},
    ...macUpdatePunkt(),
    ...(window.saUmzugPunkte?window.saUmzugPunkte():[]),
  ];
}
function renderEinrichtung(){
  const box=$("#einr");if(!box)return;if(!einrBereit&&!einrOffen)return;
  const P=einrPunkte(),pf=P.filter(x=>x.pflicht),erl=P.filter(x=>x.ok).length,pflOffen=pf.filter(x=>!x.ok).length,alle=erl===P.length;
  const zu=store.get("einr-zu","");
  const zeigen=einrOffen||(pflOffen>0)||(!alle&&zu!==P.filter(x=>!x.ok).map(x=>x.id).join(","));
  box.hidden=!zeigen;if(!zeigen){box.innerHTML="";return}
  box.className="einr"+(pflOffen?"":" fertig");
  const offenIds=P.filter(x=>!x.ok).map(x=>x.id).join(","),kl=store.get("einr-klapp",null);
  // Einklappen nur, wenn nichts Nötiges offen ist. Gemerkt je PC; öffnet sich von selbst, sobald sich die offenen Punkte ändern. Alles erledigt: anfangs eingeklappt.
  const klappbar=einrOffen&&!pflOffen,zuGeklappt=klappbar&&(kl&&kl.ids===offenIds?!!kl.zu:alle),liste=einrOffen&&!zuGeklappt;
  const kopfText=pflOffen?`Einrichtung auf diesem PC: noch ${pflOffen} ${pflOffen===1?"Schritt":"Schritte"} nötig`:alle?"Einrichtung auf diesem PC: alles erledigt":"Einrichtung auf diesem PC: das Wichtigste ist erledigt";
  box.innerHTML=`<div class="einr-kopf">${klappbar?`<button class="einr-klapp" id="einr-klapp" aria-expanded="${!zuGeklappt}" aria-controls="einr-liste" title="${zuGeklappt?"Liste aufklappen":"Liste einklappen"}"><span class="pf" aria-hidden="true">${zuGeklappt?"▸":"▾"}</span><b>${kopfText}</b></button>`:`<b>${kopfText}</b>`}<span class="einr-bar" aria-hidden="true"><i style="width:${Math.round(erl/P.length*100)}%"></i></span><span class="m" style="font-size:12.5px;color:var(--muted)">${erl} von ${P.length}</span><span class="sp"></span>${klappbar?`<button class="btn ghost small" id="einr-klapp2" aria-expanded="${!zuGeklappt}" aria-controls="einr-liste">${zuGeklappt?"Liste zeigen":"Einklappen"}</button>`:""}
    <button class="btn ghost small" id="einr-auf" aria-expanded="${einrOffen}">${einrOffen?"Liste schließen":"Anzeigen"}</button>${pflOffen?"":`<button class="btn ghost small" id="einr-weg">Ausblenden</button>`}</div>
    ${liste?`<ol id="einr-liste">${P.map((x,i)=>`<li class="${x.ok?"ok":x.pflicht?"offen":"opt"}"><span class="ic" aria-label="${x.ok?"erledigt":"offen"}">${x.ok?"✓":x.pflicht?"!":"○"}</span><span>${esc(x.titel)}${x.pflicht?"":` <small style="display:inline">(optional)</small>`}</span><small>${esc(x.hilfe)}</small>${x.knopf?`<button class="btn small ${x.pflicht?"primary":"ghost"}" data-i="${i}">${esc(x.knopf[0])}</button>`:""}</li>`).join("")}</ol>
    <p class="note">${sdExtern()?`Akten und Kürzellisten liegen im Schülerdaten-Ordner (${esc(sdPfad(""))}), Aufgaben und Einstellungen im Datenordner. Auf einem anderen PC sind sie da, sobald dort beide Ordner verbunden sind.`:"Was in Dateien steht (Akten, Kürzellisten, Aufgaben, Einstellungen), kommt über deinen Cloud-Speicher (z. B. OneDrive) auf andere PCs mit."} Einstellungen dieser Seite und des Helfers (Kalender, Filter, Favoriten, Sitzpläne, Zuordnungen) übernimmt ein anderer PC mit einem Klick. Auf jedem PC neu nötig sind nur die Datenordner-Freigabe, die IServ-Anmeldung und der iCal-Link. ${window.SA_STORE?"Den Helfer holst du auf dem anderen PC wieder über den Link zum Chrome Web Store.":window.SA_MAC?"Auf dem Mac hilft „Mac-einrichten.command“ in werkzeuge/updater/mac/ des Datenordners.":"Unter Windows hilft „Neuer-PC-einrichten.cmd“ im Datenordner."}</p>`:""}`;
  $("#einr-auf").addEventListener("click",()=>{einrOffen=!einrOffen;renderEinrichtung()});
  const klapp=()=>{const id=document.activeElement&&document.activeElement.id;store.set("einr-klapp",{zu:!zuGeklappt,ids:offenIds});renderEinrichtung();if(id&&$("#"+id))$("#"+id).focus()};
  box.querySelectorAll("#einr-klapp,#einr-klapp2").forEach(b=>b.addEventListener("click",klapp));
  if($("#einr-weg"))$("#einr-weg").addEventListener("click",()=>{einrOffen=false;store.set("einr-zu",P.filter(x=>!x.ok).map(x=>x.id).join(","));renderEinrichtung()});
  box.querySelectorAll("li .btn").forEach(b=>b.addEventListener("click",()=>P[+b.dataset.i].knopf[1]()));
}
$("#einr-pruefen").addEventListener("click",()=>{einrOffen=true;renderEinrichtung();$("#einr").scrollIntoView({block:"start",behavior:"smooth"})});
window.addEventListener("message",e=>{if(e.source===window&&e.data&&e.data.sa==="helfer-da")setTimeout(renderEinrichtung,50)});

/* Export für Outlook: gefilterte Kalendertermine und Termine/Fristen aus der Aufgabenliste, ohne Stundenplan */
function outlookExport(){
  const von=new Date();von.setHours(0,0,0,0);const bis=new Date(von);bis.setMonth(bis.getMonth()+6);
  const alle=kalAlleZeigen(),evs=[];
  const pad=n=>String(n).padStart(2,"0");
  const tag=d=>`${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}`;
  const utc=d=>d.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"");
  const icsText=t=>String(t||"").replace(/\\/g,"\\\\").replace(/[,;]/g,m=>"\\"+m).replace(/\r?\n/g,"\\n");
  const uid=x=>{let h=0;for(const c of x)h=(h*31+c.charCodeAt(0))|0;return "sa-"+(h>>>0).toString(36)+"@schulassistenz"};
  const auf=(ordner.aufgaben||[]).filter(a=>!/^(erledigt|gestrichen)/i.test(a.status)&&a.datum);
  const verbraucht=new Set();
  for(const k of kalListe()){if(!k.an)continue;
    for(const e of k.events){if(e.status==="CANCELLED")continue;const en=e.ende||e.start;if(en<von||e.start>bis)continue;
      const dub=auf.find(a=>!(a.bis||a.art==="Aufgabe")&&a.datum>=isoTag(e.start)&&a.datum<=endTag(e)&&aehnlich(e.titel,a.was));
      if(dub)verbraucht.add(dub);
      if(!dub&&!evRelevant(e,k)&&!alle)continue;
      const ganz=!!e.ganz||(!e.ende&&e.start.getHours()===0&&e.start.getMinutes()===0);
      let ende=e.ende;if(ganz&&(!ende||ende<=e.start)){ende=new Date(e.start);ende.setDate(ende.getDate()+1)}
      evs.push({titel:titelSicher(e.titel||"Termin"),ort:titelSicher(e.raum||""),start:e.start,ende,ganz,kat:k.name})}}
  for(const a of auf){if(verbraucht.has(a))continue;const d=new Date(a.datum+"T00:00");if(d<von||d>bis)continue;
    const frist=a.bis||a.art==="Aufgabe";
    if(a.zeit&&!frist){const s=new Date(a.datum+"T"+a.zeit.padStart(5,"0"));const min=parseInt(a.dauer,10)||60;evs.push({titel:titelSicher(a.was),ort:"",start:s,ende:new Date(+s+min*6e4),ganz:false,kat:"Aufgabenliste"})}
    else{const e2=new Date(d);e2.setDate(e2.getDate()+1);evs.push({titel:(frist?"Frist: ":"")+titelSicher(a.was),ort:"",start:d,ende:e2,ganz:true,kat:frist?"Fristen":"Aufgabenliste"})}}
  if(!evs.length)return 0;
  const jetzt=utc(new Date());
  const zeilen=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//schulassistenz//Startseite//DE","CALSCALE:GREGORIAN","METHOD:PUBLISH","X-WR-CALNAME:Schulassistenz"];
  evs.sort((a,b)=>a.start-b.start).forEach(x=>{
    zeilen.push("BEGIN:VEVENT","UID:"+uid(x.titel+"|"+(+x.start)+"|"+x.kat),"DTSTAMP:"+jetzt,
      x.ganz?"DTSTART;VALUE=DATE:"+tag(x.start):"DTSTART:"+utc(x.start),
      x.ganz?"DTEND;VALUE=DATE:"+tag(x.ende):"DTEND:"+utc(x.ende||new Date(+x.start+36e5)),
      "SUMMARY:"+icsText(x.titel),...(x.ort?["LOCATION:"+icsText(x.ort)]:[]),"CATEGORIES:"+icsText(x.kat),"TRANSP:"+(x.ganz?"TRANSPARENT":"OPAQUE"),"END:VEVENT")});
  zeilen.push("END:VCALENDAR");
  const blob=new Blob([zeilen.join("\r\n")+"\r\n"],{type:"text/calendar"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="Schulassistenz-Termine.ics";document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
  return evs.length;
}
/* Monatskalender */
function zeigeKalender(an){
  const sec=$("#kal-sec");sec.hidden=!an;store.set("kal-offen",an);$("#w-kal").setAttribute("aria-expanded",String(an));
  if(an){renderKalender();sec.scrollIntoView({block:"nearest",behavior:"smooth"})}
}
function renderKalender(){
  const sec=$("#kal-sec");const heute=isoTag(new Date());
  if(!kalMonat){const d=new Date();kalMonat=new Date(d.getFullYear(),d.getMonth(),1)}
  if(!kalTag)kalTag=heute;
  const versatz=(kalMonat.getDay()+6)%7,tageImMonat=new Date(kalMonat.getFullYear(),kalMonat.getMonth()+1,0).getDate();
  const zellenZahl=Math.ceil((versatz+tageImMonat)/7)*7;
  const liste=kalListe(),fehler=store.get("kal-fehler",{});
  let zellen="",versteckt=0,bandHtml=[];
  for(let i=0;i<zellenZahl;i++){
    if(i%7===0){const tage7=[...Array(7)].map((_,j)=>isoTag(new Date(kalMonat.getFullYear(),kalMonat.getMonth(),1-versatz+i+j)));
      const bl=baender(tage7);bandHtml=bl;
      zellen+=`${i?"</div>":""}<div class="kw-reihe" style="--L:${bl.spuren};grid-template-rows:22px ${bl.spuren?`repeat(${bl.spuren},var(--bh)) `:""}auto">`+bl.map(x=>{const el=bandEl(x,"button");el.style.gridColumn=`${x.a+1}/${x.b+2}`;el.style.gridRow=String(x.spur+2);el.dataset.iso=x.s<tage7[0]?tage7[0]:x.s;return el.outerHTML}).join("")}
    const d=new Date(kalMonat.getFullYear(),kalMonat.getMonth(),1-versatz+i);const iso=isoTag(d);
    const std=plan.events.filter(e=>isoTag(e.start)===iso),aus=std.filter(istAus).length,ter=termineAm(iso,false,true),mehr=bandHtml.filter(x=>x.s<=iso&&iso<=x.t).length;if(d.getMonth()===kalMonat.getMonth())versteckt+=ter.versteckt;
    zellen+=`<button style="grid-column:${i%7+1}" class="kt${d.getMonth()!==kalMonat.getMonth()?" fremd":""}${iso===heute?" heute":""}${iso===kalTag?" gewaehlt":""}${i%7>=5?" we":""}" data-iso="${iso}" aria-pressed="${iso===kalTag}" aria-label="${esc(d.toLocaleDateString("de-DE",{weekday:"long",day:"numeric",month:"long"}))}: ${std.length} Stunden, ${ter.length+mehr} Termine"><span class="kn">${d.getDate()}</span><span class="kab"></span>${std.length?`<span class="ks${aus?" aus":""}">${std.length-aus} Std.${aus?` · ${aus} entf.`:""}</span>`:""}${ter.slice(0,3).map(t=>`<span class="ke${t.weg?" weg":""}" style="--k:${t.farbe}">${t.zeit?`<i>${esc(t.zeit)}</i> `:""}${esc(t.titel)}</span>`).join("")}${ter.length>3?`<span class="km">+${ter.length-3} weitere</span>`:""}</button>`;
  }
  const legende=[`<span class="kq fest" style="--k:var(--accent)">Stundenplan</span>`,`<span class="kq fest" style="--k:var(--ok)">Termine aus der Aufgabenliste</span>`,`<span class="kq fest" style="--k:var(--warn)">Fristen</span>`,
    ...liste.map(k=>`<button class="kq" style="--k:${k.farbe}" data-kal="${esc(k.id)}" aria-pressed="${k.an}" title="${k.an?"ausblenden":"einblenden"}">${esc(k.name)}${fehler[k.quelleId||k.id]?" ⚠":""}</button>`)].join("");
  sec.innerHTML=`<div class="kal-kopf"><button class="btn ghost small" id="k-zurueck" aria-label="Voriger Monat">‹</button><h4>${MONATE[kalMonat.getMonth()]} ${kalMonat.getFullYear()}</h4><button class="btn ghost small" id="k-vor" aria-label="Nächster Monat">›</button><button class="btn ghost small" id="k-heute">Heute</button><span class="sp"></span><button class="btn ghost small" id="k-alle" aria-pressed="${kalAlleZeigen()}">${kalAlleZeigen()?"Ausgeblendete verbergen":`Ausgeblendete zeigen${versteckt?" ("+versteckt+")":""}`}</button><button class="btn ghost small" id="k-filter" aria-expanded="${kalFilterOffen}">Filter</button><button class="btn ghost small" id="k-quellen" aria-expanded="${kalVerwalten}">Kalender hinzufügen</button><button class="btn ghost small" id="k-outlook" title="Gefilterte Termine und Fristen (ohne Stundenplan) als .ics-Datei für Outlook">Für Outlook</button><button class="btn ghost small" id="k-zu">Schließen</button></div>
    <div class="guard frage" id="k-outlook-info" hidden></div>
    <div class="kal-legende">${legende}</div>
    <div id="k-filterbox"${kalFilterOffen?"":" hidden"}></div>
    <div id="k-verwalten"${kalVerwalten?"":" hidden"}></div>
    <div class="kal-raster"><span>Mo</span><span>Di</span><span>Mi</span><span>Do</span><span>Fr</span><span>Sa</span><span>So</span>${zellen}</div></div>
    <div class="kal-tag" id="k-tag"></div>`;
  $("#k-zurueck").addEventListener("click",()=>{kalMonat=new Date(kalMonat.getFullYear(),kalMonat.getMonth()-1,1);renderKalender()});
  $("#k-vor").addEventListener("click",()=>{kalMonat=new Date(kalMonat.getFullYear(),kalMonat.getMonth()+1,1);renderKalender()});
  $("#k-heute").addEventListener("click",()=>{kalMonat=null;kalTag=null;renderKalender()});
  $("#k-zu").addEventListener("click",()=>zeigeKalender(false));
  $("#k-outlook").addEventListener("click",()=>{const n=outlookExport();const i=$("#k-outlook-info");i.hidden=false;
    i.innerHTML=n?`<span><b>${n} Termine</b> (heute bis in 6 Monaten, gefiltert, ohne Stundenplan) als „Schulassistenz-Termine.ics“ heruntergeladen. In Outlook: Datei doppelklicken oder „Kalender hinzufügen“ → „Aus Datei hochladen“. Das ist ein Stand von heute: Für neue Termine später erneut exportieren. Schülernamen werden durch [Name] ersetzt.</span> <button class="btn ghost small" id="k-oi-zu">OK</button>`:`<span>Keine Termine zum Exportieren gefunden.</span> <button class="btn ghost small" id="k-oi-zu">OK</button>`;
    $("#k-oi-zu").addEventListener("click",()=>{i.hidden=true})});
  $("#k-quellen").addEventListener("click",()=>{kalVerwalten=!kalVerwalten;renderKalender()});
  $("#k-filter").addEventListener("click",()=>{kalFilterOffen=!kalFilterOffen;renderKalender()});
  $("#k-alle").addEventListener("click",()=>{store.set("kal-alle",!kalAlleZeigen());renderKalender();renderWoche()});
  if(kalFilterOffen)renderKalFilter();
  sec.querySelectorAll(".kq[data-kal]").forEach(b=>b.addEventListener("click",()=>{const a=store.get("kal-aus",[]);const id=b.dataset.kal;
    store.set("kal-aus",a.includes(id)?a.filter(x=>x!==id):[...a,id]);renderKalender();renderWoche()}));
  sec.querySelectorAll(".kw-reihe .band").forEach(b=>b.addEventListener("click",()=>{const z=sec.querySelector(`.kt[data-iso="${b.dataset.iso}"]`);if(z)z.click()}));
  sec.querySelectorAll(".kt").forEach(b=>b.addEventListener("click",()=>{kalTag=b.dataset.iso;
    sec.querySelectorAll(".kt").forEach(x=>{const g=x.dataset.iso===kalTag;x.classList.toggle("gewaehlt",g);x.setAttribute("aria-pressed",String(g))});renderKalTag()}));
  if(kalVerwalten)renderKalQuellen();
  renderKalTag();
}
function renderKalTag(){
  const box=$("#k-tag");if(!box)return;const iso=kalTag;const d=new Date(iso+"T12:00");
  const std=plan.events.filter(e=>isoTag(e.start)===iso),ter=termineAm(iso);
  box.innerHTML=`<h5>${esc(d.toLocaleDateString("de-DE",{weekday:"long",day:"numeric",month:"long",year:"numeric"}))}</h5><div class="k-liste" id="k-liste"></div>
    <div class="fields k-neu"><label style="flex:0 0 120px">Uhrzeit<input type="time" id="kn-zeit"></label><label style="flex:3 1 220px">Termin<input id="kn-was" placeholder="z. B. Fachkonferenz Chemie, R. 104" autocomplete="off"></label><label style="flex:0 0 110px">Dauer (min)<input id="kn-dauer" inputmode="numeric" placeholder="90"></label></div>
    <div class="actions"><button class="btn primary small" id="kn-go">Termin eintragen</button><span class="toast" id="kn-toast" role="status"></span></div>
    <div class="guard" id="kn-guard" hidden></div>
    <p class="note">Eingetragene Termine landen in planung/aufgaben.md, die auch der Wochenplaner liest. Keine Namen, nur Kürzel.</p>`;
  const l=$("#k-liste");
  const reihe=[...ter.filter(t=>t.ganz).map(t=>({t})),...[...std.map(e=>({e,z:hhmm(e.start)})),...ter.filter(t=>!t.ganz).map(t=>({t,z:t.zeit}))].sort((a,b)=>a.z.localeCompare(b.z))];
  if(!reihe.length)l.innerHTML=`<span class="leer">Keine Stunden und keine Termine.</span>`;
  reihe.forEach(x=>{
    if(x.e){const e=x.e,g=gruppeZu(e),b=document.createElement("button");b.className="std"+(istAus(e)?" aus":"");
      b.innerHTML=`<span class="z">${hhmm(e.start)}</span><b>${esc(g||e.titel||"Stunde")}</b><small>${esc([g?e.titel:"",e.raum].filter(Boolean).join(" · ")||" ")}</small>`;
      b.addEventListener("click",()=>zeigeStunde(e));l.appendChild(b)}
    else{const el=terEl(x.t);if(x.t.ganz)el.insertAdjacentHTML("afterbegin",`<span class="z">ganztägig</span>`);el.insertAdjacentHTML("beforeend",`<small> · ${esc(x.t.quelle)}${x.t.raum?" · "+esc(x.t.raum):""}</small>`);l.appendChild(el)}
  });
  $("#kn-go").addEventListener("click",async()=>{
    const was=$("#kn-was").value.trim(),zeit=$("#kn-zeit").value,dauer=$("#kn-dauer").value.trim().replace(/\D/g,""),g=$("#kn-guard");
    if(!was){g.hidden=false;g.textContent="Bitte eintragen, was ansteht.";return}
    if(titelSicher(was)!==was){g.hidden=false;g.textContent="Steht da ein Name? Die Aufgabenliste liest auch die KI, bitte nur Kürzel verwenden.";return}
    g.hidden=true;$("#kn-toast").textContent="Speichere …";
    try{await terminEintragen(iso,zeit,was,dauer);}catch(e){$("#kn-toast").textContent="";g.hidden=false;g.textContent=(e&&e.message)||"Speichern hat nicht geklappt."}
  });
}
async function terminEintragen(iso,zeit,was,dauer){
  const root=await schreibRecht();const pl=await root.getDirectoryHandle("planung",{create:true});
  let t="";try{t=await lies(await pl.getFileHandle("aufgaben.md"))}catch{}
  if(!/\|\s*Nr\s*\|/i.test(t))t=(t.trim()?t.replace(/\s*$/,"\n\n"):"# Aufgabenliste\n\n")+"| Nr | Art | Was | Datum/Frist | Dauer | Quelle | Status |\n|----|-----|-----|-------------|-------|--------|--------|\n";
  const nr=Math.max(0,...[...t.matchAll(/^\|\s*(\d+)\s*\|/gm)].map(m=>+m[1]))+1;
  const zeilen=t.replace(/\s*$/,"").split("\n");let letzte=-1;zeilen.forEach((z,i)=>{if(/^\|/.test(z))letzte=i});
  zeilen.splice(letzte+1,0,`| ${nr} | Termin | ${was.replace(/\|/g,"/")} | ${iso}${zeit?" "+zeit:""} | ${dauer} | Startseite | offen |`);
  const neu=zeilen.join("\n")+"\n";await schreibe(pl,"aufgaben.md",neu);
  ordner.aufgaben=aufgabenLesen(neu);renderWoche();renderKalender();
  const toast=$("#kn-toast");if(toast)toast.textContent="Eingetragen.";
}
function renderKalFilter(){
  const box=$("#k-filterbox");const f=kalFilter();const L=a=>a.join(", ");
  box.innerHTML=`<div class="panel"><h4>Filter für Schulkalender</h4>
    <p class="note">Gefiltert werden nur Kalender mit „Filter an“ (unter „Kalender hinzufügen“). Ein Termin bleibt sichtbar, wenn er einen deiner Jahrgänge, Klassen oder ein Stichwort unter „Immer zeigen“ nennt; Termine ohne solchen Bezug je nach Einstellung unten. Termine, die auch in deiner Aufgabenliste stehen, bleiben immer sichtbar (und erscheinen nur einmal). Fachkonferenzen nur für deine Fächer. „Immer zeigen“ und „Nie zeigen“ gelten zuerst; „Nie“ gewinnt. Alles bleibt auf diesem Rechner.</p>
    <div class="fields"><label>Meine Jahrgänge<input id="kf-jg" value="${esc(L(f.jahrgaenge))}" placeholder="10, 11, 13"></label><label>Meine Klassen<input id="kf-kl" value="${esc(L(f.klassen))}" placeholder="10d, 11a"></label><label style="flex:2 1 260px">Meine Fächer<input id="kf-fa" value="${esc(L(f.faecher))}" placeholder="Chemie, Biologie"></label></div>
    <div class="fields"><label style="flex:1 1 100%">Termine ohne Bezug (kein Jahrgang, keine Klasse, kein Stichwort)<select id="kf-ohne"><option value="zeigen"${f.ohneBezug==="zeigen"?" selected":""}>zeigen (alles Schulweite bleibt sichtbar)</option><option value="ausblenden"${f.ohneBezug==="ausblenden"?" selected":""}>ausblenden (nur, was eindeutig dich betrifft oder unter „Immer zeigen“ steht)</option></select></label></div>
    <div class="fields"><label style="flex:1 1 300px">Immer zeigen (Stichworte)<input id="kf-immer" value="${esc(L(f.immer))}"></label><label style="flex:1 1 300px">Nie zeigen (Stichworte)<input id="kf-nie" value="${esc(L(f.nie))}"></label></div>
    <div class="fields"><label style="flex:1 1 100%">Ausprobieren: Termintitel eintippen<input id="kf-probe" placeholder="z. B. Elternabend 7b" autocomplete="off"></label></div>
    <div class="kf-test" id="kf-test"></div>
    <div class="actions"><button class="btn primary small" id="kf-go">Übernehmen</button><button class="btn ghost small" id="kf-reset">Zurück auf meine Einstellungen</button><span class="toast" id="kf-toast" role="status"></span></div>
    <p class="note">Dauerhaft für alle Browser: in meine-einstellungen.js unter kalender_filter eintragen.</p></div>`;
  const liste=s=>s.split(/[,;]/).map(x=>x.trim()).filter(Boolean);
  const lesen=()=>({ohne_bezug:$("#kf-ohne").value,jahrgaenge:liste($("#kf-jg").value).map(Number).filter(n=>n>0),klassen:liste($("#kf-kl").value),faecher:liste($("#kf-fa").value),immer:liste($("#kf-immer").value),nie:liste($("#kf-nie").value)});
  const probe=()=>{const alt=store.get("kal-filter",null);store.set("kal-filter",lesen());
    const t=$("#kf-probe").value.trim();let html=t?`<span>${kalRelevant(t)?"✓ wird angezeigt":"✕ wird ausgeblendet"}: ${esc(t)}</span>`:"";
    const bsp=[];const seen=new Set();for(const k of kalListe()){if(!kalWirdGefiltert(k))continue;for(const e of k.events){if(e.start<new Date()||seen.has(e.titel))continue;seen.add(e.titel);bsp.push(e.titel);if(bsp.length>=8)break}}
    if(bsp.length)html+=`<span class="note">Nächste Termine aus gefilterten Kalendern:</span>`+bsp.map(x=>`<span class="${kalRelevant(x)?"":"aus"}">${esc(x)}</span>`).join("");
    $("#kf-test").innerHTML=html;store.set("kal-filter",alt)};
  box.querySelectorAll("input,select").forEach(i=>i.addEventListener("input",probe));probe();
  $("#kf-go").addEventListener("click",()=>{store.set("kal-filter",lesen());kfVersion++;renderWoche();renderKalender();const t=$("#kf-toast");if(t)t.textContent="Übernommen."});
  $("#kf-reset").addEventListener("click",()=>{store.set("kal-filter",null);kfVersion++;renderWoche();renderKalender()});
}
function renderKalQuellen(){
  const box=$("#k-verwalten");const liste=kalListe(),fehler=store.get("kal-fehler",{}),cache=store.get("kal-cache",{});
  box.innerHTML=`<div class="panel"><h4>Weitere Kalender</h4>
    <p class="note">Zum Beispiel den IServ-Kalender, den Schulkalender oder Prüfungstermine. Im Kalender-Programm den Abo- oder Export-Link (iCal) kopieren und hier einfügen. Bei IServ geht auch die CalDAV-Adresse (IServ → Kalender → Einstellungen → Kalender verwalten), etwa für „Öffentlich“, „Lehrer“ oder den Klausurplan; der Schulassistenz-Helfer holt sie über deine Anmeldung in diesem Browser. Solche Schulkalender werden automatisch gefiltert (Knopf „Filter“). Ein Link mit Schlüssel bleibt nur in diesem Browser. Klappt der Abruf nicht, die .ics-Datei herunterladen und unten hineinziehen; sie wird dann in planung/kalender/ im Datenordner abgelegt.</p>
    ${liste.length?`<div class="k-quellen">${liste.map(k=>`<div class="k-quelle" style="--k:${k.farbe}"><b>${esc(k.name)}</b><small>${k.iserv?"IServ über deine Anmeldung":k.datei?`Datei planung/kalender/${esc(k.datei)}`:k.url?"Link":"Datei (nur dieser Browser)"} · ${k.events.length} Termine${cache[k.quelleId||k.id]&&cache[k.quelleId||k.id].stand?" · Stand "+new Date(cache[k.quelleId||k.id].stand).toLocaleString("de-DE",{day:"numeric",month:"numeric",hour:"2-digit",minute:"2-digit"}):""}${fehler[k.quelleId||k.id]?` · <span class="warn">Abruf fehlgeschlagen: ${esc(fehler[k.quelleId||k.id])}</span>`:""}</small><span><button class="btn ghost small" data-filt="${esc(k.id)}" aria-pressed="${kalWirdGefiltert(k)}">${kalWirdGefiltert(k)?"Filter an":"Filter aus"}</button>${k.url?`<button class="btn ghost small" data-neu="${esc(k.quelleId||k.id)}">Neu laden</button>`:""}<button class="btn ghost small" data-weg="${esc(k.quelleId||k.id)}">${k.iserv?"IServ trennen":"Entfernen"}</button></span></div>`).join("")}</div>`:""}
    ${kalQuellen().some(q=>q.typ==="iserv-web")?"":`<div class="k-iserv"><b>IServ-Kalender über deine Anmeldung</b><p class="note">Holt alle Kalender, die du in IServ eingeblendet hast (z. B. Öffentlich, Lehrer, Klausurplan, Teams), so wie du sie in IServ siehst. Du musst dafür in diesem Browser bei IServ angemeldet sein; der Schulassistenz-Helfer ruft die Termine bei jedem Öffnen der Startseite neu ab. Danach kannst du einzelne Kalender oben ein- und ausblenden.</p>
      <div class="fields"><label style="flex:2 1 260px">IServ-Adresse deiner Schule<input id="kq-iserv" placeholder="https://meine-schule.de" value="${esc(iservBasis((kalQuellen().find(q=>/\/(caldav|iserv)\//.test(q.url||""))||{}).url||""))}"></label></div>
      <div class="actions"><button class="btn primary small" id="kq-iserv-go">IServ verbinden</button><span class="toast" id="kq-iserv-toast" role="status"></span></div></div>`}
    <div class="fields"><label style="flex:1 1 140px">Name<input id="kq-name" placeholder="IServ-Kalender" autocomplete="off"></label><label style="flex:3 1 280px">iCal-Link<input id="kq-url" type="url" class="mono" placeholder="https://…" autocomplete="off"></label></div>
    <div class="actions"><button class="btn primary small" id="kq-go">Hinzufügen</button><span class="toast" id="kq-toast" role="status"></span></div>
    <div class="guard" id="kq-guard" hidden></div>
    <div class="drop" id="kq-drop">.ics-Datei hier ablegen oder <label style="color:var(--accent);cursor:pointer;text-decoration:underline">auswählen<input type="file" id="kq-file" accept=".ics,text/calendar" hidden></label></div></div>`;
  const guard=$("#kq-guard"),toast=$("#kq-toast");
  if($("#kq-iserv-go"))$("#kq-iserv-go").addEventListener("click",async()=>{
    const b=iservBasis($("#kq-iserv").value);if(!b){guard.hidden=false;guard.textContent="Bitte die Adresse eurer IServ-Seite eintragen, z. B. https://meine-schule.de";return}
    const q={id:"k"+Date.now().toString(36),name:"IServ",typ:"iserv-web",url:b};$("#kq-iserv-toast").textContent="Verbinde …";
    const f=store.get("kal-fehler",{});let n=0;
    try{n=await kalAbrufen(q);delete f[q.id]}catch(e){f[q.id]=(e&&e.message)||"Abruf fehlgeschlagen"}
    if(f[q.id]){store.set("kal-fehler",f);guard.hidden=false;guard.textContent=f[q.id];$("#kq-iserv-toast").textContent="";return}
    store.set("kal-quellen",[...kalQuellen().filter(x=>!(/\/caldav\//.test(x.url||"")&&iservBasis(x.url)===b)),q]);store.set("kal-fehler",f);
    renderKalender();renderWoche();const t=$("#kq-iserv-toast");if(t)t.textContent=`${n} Termine geladen.`});
  $("#kq-go").addEventListener("click",async()=>{
    const name=$("#kq-name").value.trim()||"Kalender",url=$("#kq-url").value.trim();
    if(!/^https:\/\//.test(url)){guard.hidden=false;guard.textContent="Bitte den vollständigen Link einfügen, er beginnt mit https://";return}
    const q={id:"k"+Date.now().toString(36),name,url};store.set("kal-quellen",[...kalQuellen(),q]);toast.textContent="Lade …";
    try{const n=await kalAbrufen(q);const f=store.get("kal-fehler",{});delete f[q.id];store.set("kal-fehler",f);toast.textContent=`${n} Termine geladen.`}
    catch(e){const f=store.get("kal-fehler",{});f[q.id]=(e&&e.message)||"Abruf fehlgeschlagen";store.set("kal-fehler",f)}
    renderKalender();renderWoche();
    const f=store.get("kal-fehler",{});if(f[q.id]){const g=$("#kq-guard");g.hidden=false;g.textContent=`Gespeichert, aber der Abruf klappte nicht (${f[q.id]}). ${/\/caldav\//.test(q.url)?"Bei IServ klappt es meist besser mit „IServ verbinden“ oben; die CalDAV-Adresse kannst du dann entfernen.":helferDa()?"Ist der Link richtig kopiert? Kalender außer WebUntis und IServ darf der Helfer nicht abrufen. Sonst die .ics-Datei herunterladen und hier hineinziehen.":"Ohne Schulassistenz-Helfer darf der Browser den Kalender meist nicht direkt abfragen. Dann die .ics-Datei herunterladen und hier hineinziehen."}`}
  });
  box.querySelectorAll("[data-filt]").forEach(b=>b.addEventListener("click",()=>{const k=liste.find(x=>x.id===b.dataset.filt);const m=kalFiltern();m[k.id]=!kalWirdGefiltert(k);store.set("kal-filtern",m);renderKalender();renderWoche()}));
  box.querySelectorAll("[data-neu]").forEach(b=>b.addEventListener("click",async()=>{const q=kalQuellen().find(x=>x.id===b.dataset.neu);if(!q)return;b.disabled=true;
    const f=store.get("kal-fehler",{});try{await kalAbrufen(q);delete f[q.id]}catch(e){f[q.id]=(e&&e.message)||"Abruf fehlgeschlagen"}store.set("kal-fehler",f);renderKalender();renderWoche()}));
  box.querySelectorAll("[data-weg]").forEach(b=>b.addEventListener("click",async()=>{const id=b.dataset.weg;
    if(b.dataset.sicher!=="1"){b.dataset.sicher="1";b.textContent="Wirklich entfernen?";return}
    if(id.startsWith("datei:")){try{const root=await schreibRecht();const kd=await (await root.getDirectoryHandle("planung")).getDirectoryHandle("kalender");await kd.removeEntry(id.slice(6));kalDateien=kalDateien.filter(k=>k.id!==id)}catch(e){guard.hidden=false;guard.textContent=(e&&e.message)||"Entfernen hat nicht geklappt.";return}}
    else{store.set("kal-quellen",kalQuellen().filter(q=>q.id!==id));kalCacheSetzen(id,null);delete kalNetz[id]}
    renderKalender();renderWoche()}));
  const nehmen=async f=>{
    try{const text=await f.text();const ev=kalFenster(icsLesen(text));if(!ev.length)throw new Error("In der Datei stehen keine Termine.");
      const name=(f.name||"kalender.ics").replace(/[^\wäöüÄÖÜß .()-]/g,"_").replace(/(\.ics)?$/i,".ics");
      if(ordnerHandle){const root=await schreibRecht();const kd=await (await root.getDirectoryHandle("planung",{create:true})).getDirectoryHandle("kalender",{create:true});
        await schreibe(kd,name,text);await kalDateienLesen(root)}
      else{const q={id:"k"+Date.now().toString(36),name:name.replace(/\.ics$/i,""),url:""};store.set("kal-quellen",[...kalQuellen(),q]);kalNetz[q.id]=ev;kalCacheSetzen(q.id,ev)}
      renderKalender();renderWoche();const t=$("#kq-toast");if(t)t.textContent=`${ev.length} Termine übernommen.`}
    catch(e){guard.hidden=false;guard.textContent=(e&&e.message)||"Datei ließ sich nicht lesen."}};
  $("#kq-file").addEventListener("change",e=>{if(e.target.files[0])nehmen(e.target.files[0])});
  const dz=$("#kq-drop");
  dz.addEventListener("dragover",e=>{e.preventDefault();dz.classList.add("ueber")});
  dz.addEventListener("dragleave",()=>dz.classList.remove("ueber"));
  dz.addEventListener("drop",e=>{e.preventDefault();dz.classList.remove("ueber");const f=e.dataTransfer.files[0];if(f)nehmen(f)});
}
$("#w-kal").addEventListener("click",()=>zeigeKalender($("#kal-sec").hidden));
function wocheZu(zu){$("#woche-sec").classList.toggle("zu",zu);store.set("woche-zu",zu);$("#w-zu").textContent=zu?"Woche und Kalender einblenden":"Ausblenden";$("#w-zu").setAttribute("aria-expanded",String(!zu))}
$("#w-zu").addEventListener("click",()=>wocheZu(!$("#woche-sec").classList.contains("zu")));
wocheZu(store.get("woche-zu",false));

/* ---------- Live-Raster: Beobachtungen in der Stunde (Notation wie im Skill beobachtung-dokumentieren) ---------- */
/* Namen kommen nur aus der lokalen Kürzelliste und bleiben in diesem Fenster. Gespeichert und an Claude gegeben werden nur Kürzel. */
async function zipLesen(buf){
  const dv=new DataView(buf);let eocd=-1;
  for(let i=buf.byteLength-22;i>=Math.max(0,buf.byteLength-66000);i--)if(dv.getUint32(i,true)===0x06054b50){eocd=i;break}
  if(eocd<0)throw new Error("Keine gültige Excel-Datei.");
  const n=dv.getUint16(eocd+10,true);let off=dv.getUint32(eocd+16,true);const dateien={};const td=new TextDecoder();
  for(let k=0;k<n;k++){
    if(dv.getUint32(off,true)!==0x02014b50)break;
    const meth=dv.getUint16(off+10,true),csize=dv.getUint32(off+20,true),nl=dv.getUint16(off+28,true),el=dv.getUint16(off+30,true),cl=dv.getUint16(off+32,true),lo=dv.getUint32(off+42,true);
    const name=td.decode(new Uint8Array(buf,off+46,nl));
    dateien[name]={meth,csize,lo};off+=46+nl+el+cl;
  }
  return async name=>{const f=dateien[name];if(!f)return null;
    const lnl=dv.getUint16(f.lo+26,true),lel=dv.getUint16(f.lo+28,true);const daten=new Uint8Array(buf,f.lo+30+lnl+lel,f.csize);
    if(f.meth===0)return td.decode(daten);
    return await new Response(new Blob([daten]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text()};
}
function spalteNr(ref){const m=ref.match(/^([A-Z]+)/);let n=0;for(const c of m[1])n=n*26+c.charCodeAt(0)-64;return n-1}
async function xlsxZeilen(buf){
  const hole=await zipLesen(buf);const dp=new DOMParser();
  const ss=[];const sx=await hole("xl/sharedStrings.xml");
  if(sx){const d=dp.parseFromString(sx,"application/xml");for(const si of d.getElementsByTagName("si"))ss.push([...si.getElementsByTagName("t")].map(t=>t.textContent).join(""))}
  let blatt=await hole("xl/worksheets/sheet1.xml");if(!blatt)throw new Error("Erstes Tabellenblatt nicht gefunden.");
  const d=dp.parseFromString(blatt,"application/xml");const zeilen=[];
  for(const r of d.getElementsByTagName("row")){const z=[];for(const c of r.getElementsByTagName("c")){const t=c.getAttribute("t");let v="";
    if(t==="s")v=ss[+((c.getElementsByTagName("v")[0]||{}).textContent)]||"";else if(t==="inlineStr")v=[...c.getElementsByTagName("t")].map(x=>x.textContent).join("");else v=(c.getElementsByTagName("v")[0]||{}).textContent||"";
    z[spalteNr(c.getAttribute("r")||"A")]=v}zeilen.push(z)}
  return zeilen;
}
function csvZeilen(t){t=t.replace(/^﻿/,"");const sep=(t.split(/\r?\n/)[0].match(/;/g)||[]).length>=(t.split(/\r?\n/)[0].match(/,/g)||[]).length?";":",";
  return t.split(/\r?\n/).filter(z=>z.trim()).map(z=>z.split(sep).map(x=>x.replace(/^"|"$/g,"").trim()))}
async function namenLesen(gid,root=sdRoot()){
  if(!root)return {};
  try{
    const kl=await klOrdner(root);let zeilen=null;
    for(const [ext,fn] of [["xlsx",xlsxZeilen],["csv",null]]){
      try{const fh=await kl.getFileHandle(`Kuerzelliste-${gid}.${ext}`);const f=await fh.getFile();zeilen=fn?await fn(await f.arrayBuffer()):csvZeilen(await f.text());break}catch{}
    }
    if(!zeilen||!zeilen.length)return {};
    const kopf=Math.max(0,zeilen.findIndex(z=>(z||[]).some(x=>/^(k(ü|ue)rzel|code|pseudonym)$/i.test(String(x||"").trim()))));
    zeilen=zeilen.slice(kopf);
    const h=(zeilen[0]||[]).map(x=>String(x||"").toLowerCase());
    const iV=h.findIndex(x=>x.startsWith("vorname")),iN=h.findIndex(x=>x.startsWith("nachname"));
    let iK=h.findIndex(x=>/k(ü|ue)rzel|pseudonym/.test(x));if(iK<0)iK=h.findIndex(x=>/code/.test(x));
    if(iK<0)return {};
    const iC=h.findIndex((x,i)=>i!==iK&&/code/.test(x));   // Spalte „Schüler-Code“ (Code auf Klassenarbeiten)
    const m={};for(const z of zeilen.slice(1)){const k=String(z[iK]||"").trim();if(k){const v=String(z[iV]||"").trim(),n=String(z[iN]||"").trim();m[k]=store.get("namen-tausch",false)?{vor:n,nach:v}:{vor:v,nach:n};if(iC>=0)m[k].code=String(z[iC]||"").trim().toUpperCase()}}
    return m;
  }catch{return {}}
}
const SYM=[["MM","++","mm"],["MM","+","mm"],["MM","o","mm"],["MM","-","mm"],["AV","+","av"],["AV","-","av"],["SV","+","sv"],["SV","-","sv"],["!","","x"],["*","","x"]];
/* Skala für mündliche Mitarbeit je Lerngruppe: Symbole, Noten 1–6 oder Notenpunkte 0–15 */
const SKALEN={sym:{name:"Symbole",werte:["++","+","o","-","--"]},note:{name:"Noten 1–6",werte:["1","2","3","4","5","6"]},np:{name:"Punkte 0–15",werte:["15","14","13","12","11","10","9","8","7","6","5","4","3","2","1","0"]}};
function skalaStandard(gid,gruppeText){const j=+(((gruppeText||"").match(/^jahrgang:\s*(\d+)/m)||[])[1]||(String(gid).match(/^(\d{1,2})/)||[])[1]||0);
  const e=(E.live_skala||{})[gid];if(e&&SKALEN[e])return e;
  const b=beschlussFuer(gruppeText,gid);if(b&&SKALEN[b.skala])return b.skala;
  return j>=11?"np":j>=9?"note":"sym"}
// Skala, die die Lerngruppe tatsächlich nutzt: eigene Wahl (Notenübersicht oder Live-Beobachtung, je Lerngruppe gemerkt) vor dem Standard
function skalaGruppe(gid,gruppeText){const s=store.get(`skala-${gid}`,null);return s&&SKALEN[s]?s:skalaStandard(gid,gruppeText)}
// Woher der Standard kommt (für „Automatisch“ in der Auswahl)
function skalaHerkunft(gid,gruppeText){if(((E.live_skala||{})[gid]))return "aus meine-einstellungen.js";const b=beschlussFuer(gruppeText,gid);if(b&&SKALEN[b.skala])return "laut "+(b.gremium||"Konferenzbeschluss");return "nach Jahrgang"}
const mmText=(st,sk)=>sk==="symw"?`≈${SYMW[Math.round(parseFloat(String(st).replace(",",".")))]||"o"} (${st})`:sk==="note"?"N"+st:sk==="np"?st+"P":st;
const notenWertText=(st,sk)=>sk==="np"?st+" NP":"Note "+st;
const symText=(kat,st,sk,art)=>kat==="NO"?`${art||"Note"} ${sk==="np"?st+" P":st}`:kat==="A"?(st==="spät"?`zu spät ${sk} min`:st):kat==="N"?"Notiz":kat==="MM"?mmText(st,sk):kat==="!"?"! auffällig":kat==="*"?"* Stärke":kat+st;
const wasAkte=e=>e.kat==="NO"?`${e.art||"Sonstige Leistung"}: ${notenWertText(e.st,e.sk)}`:e.kat==="MM"&&e.sk==="symw"?`MM ≈${SYMW[Math.round(parseFloat(String(e.st).replace(",",".")))]||"o"} (Regler ${e.st})`:e.kat==="A"?(e.st==="spät"?`Anwesenheit: zu spät (${e.sk} min)`:e.st==="krank"?"Anwesenheit: fehlt (krank)":"Anwesenheit: fehlt"):e.kat==="N"?"Notiz":e.kat==="!"?"Auffälligkeit":e.kat==="*"?"Stärke/Fortschritt":e.kat==="MM"&&e.sk==="note"?"MM Note "+e.st:e.kat==="MM"&&e.sk==="np"?`MM ${e.st} NP`:`${e.kat} ${e.st}`;
let R=null;
async function rasterStarten(gid,stunde,opt){
  const sec=$("#raster");
  if(ordner.zustand!=="an"){sec.hidden=false;sec.innerHTML=`<div class="r-kopf"><h2>Live-Beobachtung</h2><span class="sp"></span><button class="btn ghost small" id="r-zu">Schließen</button></div><p>Für das Raster braucht die Seite deinen Datenordner. Bitte unter „Lerngruppen“ „Datenordner verbinden“ bzw. „Akten anzeigen“ klicken.</p>`;$("#r-zu").addEventListener("click",()=>sec.hidden=true);sec.scrollIntoView({block:"start",behavior:"smooth"});return}
  const g=ordner.gruppen.find(x=>x.id===gid);
  if(!g){sec.hidden=false;sec.innerHTML=`<div class="r-kopf"><h2>Live-Beobachtung</h2><span class="sp"></span><button class="btn ghost small" id="r-zu">Schließen</button></div><p>Die Lerngruppe „${esc(gid)}“ gibt es im Datenordner nicht. Lege sie unter „Lerngruppen“ mit „+ Neue Lerngruppe“ an.</p>`;$("#r-zu").addEventListener("click",()=>sec.hidden=true);return}
  const fach=((g.gruppeText.match(/^fach:\s*(.+)$/m)||[])[1]||"").trim();
  // opt.tag: unterbrochene Beobachtung eines früheren Tages fortsetzen (Einträge behalten ihr Datum)
  const heute=opt&&/^\d{4}-\d{2}-\d{2}$/.test(opt.tag||"")?opt.tag:heuteISO();const schluessel=`live-${gid}-${heute}`;
  if(R&&R.schluessel!==schluessel)rasterSpeichernEntwurf();
  const entwurf=store.get(schluessel,null);
  const namen=await namenLesen(gid);
  const zaehl=a=>(a.text.match(/\|\s*Beobachtung\s*\|/g)||[]).length;
  const fokus=[...g.akten].sort((a,b)=>zaehl(a)-zaehl(b)||a.kuerzel.localeCompare(b.kuerzel,"de",{numeric:true})).slice(0,Math.min(5,Math.floor(g.akten.length/4))).map(a=>a.kuerzel);
  const zeit=stunde&&stunde.start?hhmm(stunde.start):hhmm(new Date());
  const skala=skalaGruppe(gid,g.gruppeText);
  // Unterbrochene Stunde: alles wiederherstellen (Einträge, angefangene Notizen, Regler, Anwesenheit, Beginn, Freigabe-Schritt)
  const e=entwurf&&Array.isArray(entwurf.eintraege)?entwurf:null,reglerGilt=e&&(!e.skala||e.skala===skala);
  R={gid,fach,heute,schluessel,namen,fokus,zeit:(e&&e.zeit)||zeit,eintraege:e?e.eintraege:[],wahl:null,anordnen:false,
     reihenfolge:store.get(`sitzplan-${gid}`,null),skala,namenZeigen:store.get("namen-zeigen",true),ansicht:store.get("live-ansicht","liste"),notizen:(e&&e.notizen)||{},rNotiz:(e&&e.rNotiz)||"",spaetOffen:null,noteOffen:null,regler:reglerGilt&&e.regler||{},bewegt:reglerGilt&&e.bewegt||{},eingabe:store.get("live-eingabe","beides"),sort:store.get("live-sort","sitzplan"),ende:!!(e&&e.ende),gesichert:e&&e.gesichert||0,fremd:""};
  R.fortgesetzt=!!(e&&entwurfHatWas(e));
  rasterZeichnen();if(typeof window.liveOffenZeigen==="function")window.liveOffenZeigen();sec.hidden=false;sec.scrollIntoView({block:"start",behavior:"smooth"});
}
/* Entwurf der Stunde im Browser (localStorage), laufend gesichert: Einträge, angefangene Notizen, Regler, Beginn, Freigabe-Schritt.
   Nur Kürzel; Namen stehen nie im Entwurf. tab: welches Fenster zuletzt gesichert hat (zwei offene Fenster, Checkliste Punkt 25). */
const LIVE_TAB=Math.random().toString(36).slice(2,10);
const entwurfHatWas=v=>!!v&&((v.eintraege||[]).length>0||Object.values(v.notizen||{}).some(t=>String(t||"").trim())||Object.values(v.bewegt||{}).some(Boolean)||!!String(v.rNotiz||"").trim());
let entwurfT=null;
function rasterSpeichernEntwurf(extra){
  clearTimeout(entwurfT);entwurfT=null;if(!R)return;
  const notizen={};for(const [k,t] of Object.entries(R.notizen||{}))if(String(t||"").trim())notizen[k]=t;
  const v={eintraege:R.eintraege,zeit:R.zeit,notizen,rNotiz:R.rNotiz||"",regler:R.regler,bewegt:R.bewegt,skala:R.skala,ende:!!R.ende,gesichert:Date.now(),tab:LIVE_TAB,...(extra||{})};
  store.set(R.schluessel,entwurfHatWas(v)||R.ende?v:null);R.gesichert=v.gesichert;R.fortgesetzt=false;
  const s=$("#r-gesichert");if(s)s.textContent=`gesichert ${hhmm(new Date())}`;
}
const rasterEntwurfBald=()=>{clearTimeout(entwurfT);entwurfT=setTimeout(rasterSpeichernEntwurf,400)};
/* Unterbrechen: Fenster schließen, alles bleibt gesichert. Rückgabe für die Meldung auf der Startseite. */
function liveUnterbrechen(){
  const sec=$("#raster");let info=null;
  if(R){rasterSpeichernEntwurf({unterbrochen:Date.now()});const v=store.get(R.schluessel,null);info={gid:R.gid,n:R.eintraege.length,gespeichert:!!v};R=null}
  sec.hidden=true;sec.innerHTML="";
  return info;
}
window.addEventListener("pagehide",()=>{if(R)rasterSpeichernEntwurf({unterbrochen:Date.now()})});
function kinderListe(){
  const g=ordner.gruppen.find(x=>x.id===R.gid);let ks=g.akten.map(a=>a.kuerzel);
  if(R.sort&&R.sort!=="sitzplan"&&!R.anordnen)return sortiereKuerzel(ks,R.namen,R.sort);
  if(R.reihenfolge){const o=R.reihenfolge.filter(k=>ks.includes(k));ks=[...o,...ks.filter(k=>!o.includes(k))]}
  return ks;
}
const anzeigeName=k=>{const n=R.namen[k];if(!n||!R.namenZeigen)return "";return [n.vor,n.nach?n.nach[0]+".":""].filter(Boolean).join(" ")};
const symKnopf=([k,st,c],i,kind)=>`<button class="sym ${c}${k==="MM"&&R.skala==="np"?" eng":""}" data-i="${i}"${kind?` data-k="${esc(kind)}"`:""} title="${k==="!"?"! = Auffälligkeit: etwas, das du festhalten willst (z. B. Vorfall, Konflikt). Bei der Freigabe kurz beschreiben.":k==="*"?"* = Stärke oder Fortschritt: etwas besonders Gutes (z. B. erstmals selbstständig gelöst, hilft anderen).":k==="MM"?"mündliche Mitarbeit ("+SKALEN[R.skala].name+")":k==="AV"?"Arbeitsverhalten":"Sozialverhalten"}">${esc(k==="MM"?st:symText(k,st))}</button>`;
const chipHTML=i=>{const e=R.eintraege[i];return `<span class="r-chip${R.ersetze===i?" aktiv":""}"><button class="r-chip-w" data-i="${i}" title="Antippen und dann ein neues Symbol wählen, um diesen Eintrag zu ersetzen">${esc(symText(e.kat,e.st,e.sk,e.art))}${e.text?` <small>${esc(e.text)}</small>`:""}</button>${ileAn()&&ileGeeignet(e)?`<button class="r-chip-ile${e.ile?" an":""}" data-ile="${i}" aria-pressed="${e.ile?"true":"false"}" title="${e.ile?`Geht nach ILE PLUS als ${esc(ileTitel(e.ile))}. Antippen nimmt es wieder heraus; das Formular wählst du bei der Freigabe.`:"Für ILE PLUS vormerken (LEB-online). Vorschlag: "+esc(ileTitel(ileVorschlag(e)))}">${e.ile?"ILE: "+esc(ILE_FORMEN[e.ile].kurz):"→ ILE"}</button>`:""}<button class="r-chip-x" data-x="${i}" aria-label="Eintrag ${esc(symText(e.kat,e.st,e.sk,e.art))} löschen" title="Löschen">✕</button></span>`};
function ileChipsVerdrahten(root){root.querySelectorAll(".r-chip-ile").forEach(b=>b.addEventListener("click",()=>{const e=R.eintraege[+b.dataset.ile];if(!e)return;e.ile=e.ile?"":ileVorschlag(e)||"a";rasterSpeichernEntwurf();rasterZeichnen()}))}
function ileKnopf(k,id){if(!ileAn())return "";return `<button class="sym no r-ile-b"${id?` id="${id}"`:""} data-k="${esc(k)}" title="Etwas direkt für ILE PLUS vormerken (Aktennotiz, Fördermaßnahme, ILE …), ohne Beobachtung">ILE+</button>`}
function rasterNotizFeld(k){return R.ansicht==="liste"&&!R.anordnen?[...document.querySelectorAll("#r-kinder .r-notiz2")].find(x=>x.dataset.k===k):$("#r-notiz")}
function rasterNotizBestaetigen(k){
  if(abwesend(k))return abwesendHinweis(k);
  if(!(R.ansicht==="liste"&&!R.anordnen))R.wahl=null;
  const f=rasterNotizFeld(k);const notiz=f?f.value.trim():"";if(!notiz){f&&f.focus();return}
  const w=notizPruefen(notiz);if(w){$("#r-guard").hidden=false;$("#r-guard").textContent=`${k}: ${w}`;return}
  $("#r-guard").hidden=true;delete R.notizen[k];R.rNotiz="";
  if(R.ersetze!=null&&R.eintraege[R.ersetze]&&R.eintraege[R.ersetze].k===k){R.eintraege[R.ersetze].text=notiz;R.ersetze=null}
  else R.eintraege.push({k,kat:"N",st:"",text:notiz,zeit:hhmm(new Date())});
  rasterSpeichernEntwurf();rasterZeichnen();
}
function spaetVorschlag(){const [h,m]=String(R.zeit||"").split(":").map(Number);const d=new Date();const n=Number.isFinite(h)?d.getHours()*60+d.getMinutes()-(h*60+m):0;return n>=1&&n<=120?n:5}
const abwesend=k=>!!R&&R.eintraege.some(e=>e.k===k&&e.kat==="A"&&e.st!=="spät");
function abwesendHinweis(k){$("#r-guard").hidden=false;$("#r-guard").textContent=`${k} ist als krank bzw. fehlend markiert. Dafür kann nichts eingetragen werden. Erst die Markierung aufheben.`}
function anwesenheit(k,a){
  if(a==="spät"){R.spaetOffen=R.spaetOffen===k?null:k;rasterZeichnen();return}
  const i=R.eintraege.findIndex(e=>e.k===k&&e.kat==="A"&&e.st!=="spät");
  // Wer fehlt, bekommt keine Einträge: vorhandene der Stunde erst nach Rückfrage entfernen
  if(i<0){const andere=R.eintraege.filter(e=>e.k===k&&e.kat!=="A").length;
    if(andere&&R.abwFrage!==k+a){R.abwFrage=k+a;$("#r-guard").hidden=false;$("#r-guard").textContent=`${k} hat in dieser Stunde schon ${andere} ${andere===1?"Eintrag":"Einträge"}. Wer fehlt, bekommt keine Einträge. Nochmal „${a}“ antippen, dann werden sie gelöscht.`;return}
    R.abwFrage=null;R.eintraege=R.eintraege.filter(e=>!(e.k===k&&e.kat!=="A"));delete R.bewegt[k];delete R.notizen[k]}
  if(i>=0&&R.eintraege[i].st===a)R.eintraege.splice(i,1);
  else if(i>=0)R.eintraege[i].st=a;
  else R.eintraege.push({k,kat:"A",st:a,text:"",zeit:hhmm(new Date())});
  if(a!=="spät"){const j=R.eintraege.findIndex(e=>e.k===k&&e.kat==="A"&&e.st==="spät");if(j>=0&&i<0)R.eintraege.splice(j,1)}
  R.ersetze=null;rasterSpeichernEntwurf();rasterZeichnen();
}
function spaetSpeichern(k){
  const f=[...document.querySelectorAll("#r-kinder .r-min-in")].find(x=>x.dataset.k===k);const n=Math.round(Number(f&&f.value));
  if(!(n>=1&&n<=120)){f&&f.focus();return}
  const i=R.eintraege.findIndex(e=>e.k===k&&e.kat==="A"&&e.st==="spät");
  if(i>=0)R.eintraege[i].sk=n;else R.eintraege.push({k,kat:"A",st:"spät",sk:n,text:"",zeit:hhmm(new Date())});
  const j=R.eintraege.findIndex(e=>e.k===k&&e.kat==="A"&&e.st!=="spät");if(j>=0)R.eintraege.splice(j,1);
  R.spaetOffen=null;rasterSpeichernEntwurf();rasterZeichnen();
  // Neu als „zu spät“ markiert: auf Wunsch sofort ins WebUntis-Klassenbuch (untis.js, eigener Schalter, anfangs aus). Nicht beim Ändern der Minuten.
  if(i<0&&window.saUntis&&window.saUntis.spaetSofort)window.saUntis.spaetSofort(k);
}
function rasterEintragen(k,i){const [kat,st]=leisteSym()[i];eintragMachen(k,kat,st,kat==="MM"?R.skala:undefined)}
function eintragMachen(k,kat,st,sk){
  if(abwesend(k))return abwesendHinweis(k);
  const nf=rasterNotizFeld(k);const notiz=nf?nf.value.trim():"";
  const w=notizPruefen(notiz);if(w){$("#r-guard").hidden=false;$("#r-guard").textContent=w;return}
  if(R.ersetze!=null&&R.eintraege[R.ersetze]&&R.eintraege[R.ersetze].k===k){const alt=R.eintraege[R.ersetze];R.eintraege[R.ersetze]={...alt,kat,st,sk,text:notiz||alt.text};R.ersetze=null;if(nf)nf.value="";delete R.notizen[k];R.rNotiz="";$("#r-guard").hidden=true;rasterSpeichernEntwurf();rasterZeichnen();return}
  R.eintraege.push({k,kat,st,sk,text:notiz,zeit:hhmm(new Date())});if(R.ansicht!=="liste")R.wahl=null;R.ersetze=null;if(nf)nf.value="";delete R.notizen[k];R.rNotiz="";$("#r-guard").hidden=true;rasterSpeichernEntwurf();rasterZeichnen();
}
function rasterZeichnen(){
  const sec=$("#raster");if(!R)return;
  if(R.ende)return rasterUebersicht();
  const liste=R.ansicht==="liste"&&!R.anordnen;
  const hatNamen=Object.keys(R.namen).some(k=>R.namen[k].vor||R.namen[k].nach);
  sec.innerHTML=`<div class="r-kopf"><h2>${liveGruppen().length>1?`<select id="r-gruppe" class="r-wahl" aria-label="Lerngruppe wechseln">${liveGruppen().map(g=>`<option value="${esc(g)}"${g===R.gid?" selected":""}>${esc(g)}</option>`).join("")}</select>`:esc(R.gid)}</h2><span class="uhr">${esc(R.fach)} · ${R.heute===heuteISO()?"heute":datumDE(R.heute)} · ab ${esc(R.zeit)} · ${R.eintraege.length} Einträge · <span id="r-gesichert">${R.gesichert?"gesichert "+hhmm(new Date(R.gesichert)):"wird laufend gesichert"}</span></span><span class="sp"></span>
      ${hatNamen?`<button class="btn ghost small" id="r-namen">${R.namenZeigen?"Namen ausblenden":"Namen zeigen"}</button>`:""}
      ${hatNamen&&R.namenZeigen?`<button class="btn ghost small" id="r-tausch" title="Wenn Vor- und Nachname in deinen Kürzellisten in den falschen Spalten stehen. Gilt für alle Listen, nur auf diesem Rechner. Die Dateien bleiben unverändert." aria-pressed="${store.get("namen-tausch",false)}">Vor-/Nachname tauschen</button>`:""}
      <label class="r-skala">Mitarbeit als <select id="r-skala">${Object.entries(SKALEN).map(([k,v])=>`<option value="${k}"${R.skala===k?" selected":""}>${v.name}</option>`).join("")}</select></label>
      <label class="r-skala">Eingabe <select id="r-eingabe">${[["knoepfe","Knöpfe"],["regler","Regler"],["beides","Knöpfe + Regler"],["knoepfe-feld","Knöpfe + Zahlfeld"],["feld","Nur Zahlfeld"]].map(([k,v])=>`<option value="${k}"${R.eingabe===k?" selected":""}>${v}</option>`).join("")}</select></label>
      <label class="r-skala">Reihenfolge <select id="r-sort">${[["sitzplan","Sitzplan"],...SORT_OPT].map(([k,v])=>`<option value="${k}"${R.sort===k?" selected":""}>${v}</option>`).join("")}</select></label>
      <button class="btn ghost small" id="r-ansicht" title="Zwischen Liste und Sitzplan-Raster wechseln">${R.ansicht==="liste"?"Als Raster":"Als Liste"}</button>
      <button class="btn ghost small" id="r-ordnen">${R.anordnen?"Anordnen fertig":"Sitzplan anordnen"}</button>
      <button class="btn ghost small" id="r-pause" title="Schließt die Beobachtung (Esc). Einträge, angefangene Notizen, Regler und Anwesenheit bleiben gesichert. Weitermachen über „Weitermachen“ oben auf der Startseite oder „● Live-Beobachtung“.">Unterbrechen</button>
      <button class="btn primary small" id="r-ende">Stunde beenden</button></div>
    ${R.fremd?`<div class="hinweis-warn" role="alert">${esc(R.fremd)} <button class="btn ghost small" id="r-fremd-laden">Stand aus dem anderen Fenster laden</button></div>`:""}
    ${R.fortgesetzt?`<p class="note r-weiter" role="status">Weiter, wo du aufgehört hast: ${R.eintraege.length} ${R.eintraege.length===1?"Eintrag":"Einträge"}${Object.keys(R.notizen).length?", angefangene Notizen":""}${reglerOffen()?`, ${reglerOffen()} verschobene Regler`:""} sind wieder da.</p>`:""}
    ${hatNamen?"":`<p class="note">Keine Namen gefunden. ${klVerschluesselt()?"Trag sie unter Lerngruppen › Akten › „Kürzelliste bearbeiten“ ein":`Trag sie in kuerzellisten/Kuerzelliste-${esc(R.gid)} ein (Spalten Vorname, Nachname, Kürzel)`}, dann erscheinen sie hier. Sie gehen nie an die KI.</p>`}
    <div class="r-leiste" id="r-leiste">
      ${liste?`<span class="wer">Notizen direkt in der Zeile des Kindes</span><span class="sp" style="flex:1"></span>`:`<span class="wer" id="r-wer">Kind antippen</span>
      ${knoepfeGruppen(leisteSym(),"",`<button class="sym no r-note-b" id="r-note-l" aria-pressed="${!!R.wahl&&R.noteOffen===R.wahl}" title="Note für das gewählte Kind eintragen (Test, Abfrage, Referat …)">Note</button>${ileKnopf(R.wahl||"","r-ile-l")}`)}${R.eingabe!=="knoepfe"?reglerHTML(""):""}
      <input id="r-notiz" placeholder="Notiz (keine Namen): Enter/✓ speichert sie, oder Symbol antippen hängt sie an" autocomplete="off"><button class="btn ghost small" id="r-notiz-ok" aria-label="Notiz für das gewählte Kind speichern" title="Notiz für das gewählte Kind als eigenen Eintrag speichern">✓</button>`}
      ${R.eingabe!=="knoepfe"?`<button class="btn primary small" id="r-rg-alle" title="Alle verschobenen Regler bzw. eingetippten Zahlen auf einmal als Mitarbeit eintragen">${rgWort()}</button>`:""}
      <button class="btn ghost small" id="r-undo">Rückgängig</button>
    </div>
    <p class="note r-legende"><b>AV</b> Arbeitsverhalten · <b>SV</b> Sozialverhalten · <b>!</b> Auffälligkeit (z. B. Vorfall, bei der Freigabe beschreiben) · <b>*</b> Stärke oder Fortschritt · <b>Note</b> Test, Abfrage, Referat …${ileAn()?` · <b class="ile-f">→ ILE</b> am Eintrag: geht zusätzlich nach ILE PLUS · <b class="ile-f">ILE+</b> eigener Eintrag für ILE PLUS`:""}</p>
    <div class="guard" id="r-guard" hidden></div>
    ${!liste&&R.wahl&&R.noteOffen===R.wahl?`<div class="r-noteleiste">${noteFormHTML(R.wahl)}</div>`:""}
    <div class="r-meine" id="r-meine" hidden></div>
    <div class="${liste?"r-liste":"kinder"}" id="r-kinder"></div>
    <p class="note">${liste?"Je Zeile ein Kind: „krank“, „fehlt“ oder „zu spät“ (mit Minuten) markiert die Anwesenheit, nochmal antippen hebt es auf. Symbol antippen trägt sofort ein. „Note“ öffnet ein Feld für eine Note (Mitarbeit, Test, Abfrage, Referat …) in der Skala der Lerngruppe. Ins Notizfeld schreiben und mit Enter oder ✓ bestätigen speichert die Notiz als eigenen Eintrag. Steht Text im Feld, wenn du ein Symbol antippst, wird er an dieses Symbol gehängt. Einen Eintrag des Kindes antippen und dann ein neues Symbol wählen ersetzt ihn, ✕ löscht ihn. „Fokus“ markiert die Kinder mit den wenigsten Beobachtungen. Der Entwurf wird laufend in diesem Browser gesichert und erst mit der Freigabe in die Akten geschrieben.":R.anordnen?"Tippe ein Kind an und dann den Platz, vor den es soll (oder ziehe es mit der Maus). Die Anordnung bleibt für diese Lerngruppe gespeichert.":"„Fokus“ markiert die Kinder mit den wenigsten Beobachtungen. Der Entwurf wird laufend in diesem Browser gesichert und erst mit der Freigabe in die Akten geschrieben."}</p>`;
  const box=$("#r-kinder");
  if(liste){
    if(R.ersetze!=null&&!R.eintraege[R.ersetze])R.ersetze=null;
    const sy=leisteSym();
    box.innerHTML=kinderListe().map(k=>{const idx=R.eintraege.map((e,i)=>e.k===k?i:-1).filter(i=>i>=0);const aktiv=R.ersetze!=null&&R.eintraege[R.ersetze].k===k;
      const anw=R.eintraege.find(e=>e.k===k&&e.kat==="A"&&e.st!=="spät"),spaet=R.eintraege.find(e=>e.k===k&&e.kat==="A"&&e.st==="spät");
      return `<div class="r-zeile${aktiv?" aktiv":""}${anw?" abw":""}" data-k="${esc(k)}"><div class="r-wer2"><span class="k">${esc(k)}</span><span class="n" data-nm-g="${esc(R.gid)}" data-nm-k="${esc(k)}" title="${esc(anzeigeName(k))}">${esc(anzeigeName(k))}</span>${R.fokus.includes(k)&&!anw?`<span class="r-fok">Fokus</span>`:""}</div><div class="r-anw" role="group" aria-label="Anwesenheit ${esc(k)}"><button class="r-anw-b" data-k="${esc(k)}" data-a="krank" aria-pressed="${anw&&anw.st==="krank"?"true":"false"}" title="Kind ist krank (nochmal antippen hebt auf)">krank</button><button class="r-anw-b" data-k="${esc(k)}" data-a="fehlt" aria-pressed="${anw&&anw.st==="fehlt"?"true":"false"}" title="Kind fehlt, Grund unbekannt (nochmal antippen hebt auf)">fehlt</button><button class="r-anw-b" data-k="${esc(k)}" data-a="spät" aria-pressed="${spaet?"true":"false"}" title="Verspätung mit Minuten eintragen">zu spät</button>${R.spaetOffen===k?`<span class="r-min"><input type="number" min="1" max="120" class="r-min-in" data-k="${esc(k)}" value="${spaet?spaet.sk:spaetVorschlag()}" aria-label="Minuten Verspätung ${esc(k)}"> min <button class="btn ghost small r-min-ok" data-k="${esc(k)}" aria-label="Verspätung speichern">✓</button></span>`:""}</div><div class="r-knoepfe">${R.eingabe!=="knoepfe"?reglerHTML(k):""}${knoepfeGruppen(sy,k,`<button class="sym no r-note-b" data-k="${esc(k)}" aria-pressed="${R.noteOffen===k}" title="Note eintragen (Mitarbeit, Test, Abfrage, Referat …)">Note</button>${ileKnopf(k)}`)}</div>${R.noteOffen===k?noteFormHTML(k):""}<div class="r-heute">${idx.length?idx.map(chipHTML).join(""):`<span class="r-leer">noch nichts</span>`}${aktiv?`<small class="r-tipp">Neues Symbol wählen oder Notiz bestätigen</small>`:""}</div><div class="r-notizzeile"><input class="r-notiz2" data-k="${esc(k)}" placeholder="Notiz zu ${esc(k)} (keine Namen), Enter speichert" autocomplete="off" aria-label="Notiz zu ${esc(k)}" value="${esc(R.notizen[k]||"")}"><button class="btn ghost small r-ok" data-k="${esc(k)}" aria-label="Notiz zu ${esc(k)} speichern" title="Notiz als Eintrag speichern">✓</button></div></div>`}).join("");
    box.querySelectorAll(".r-notiz2").forEach(f=>{f.addEventListener("input",()=>{R.notizen[f.dataset.k]=f.value;rasterEntwurfBald()});f.addEventListener("keydown",ev=>{if(ev.key==="Enter"){ev.preventDefault();rasterNotizBestaetigen(f.dataset.k)}})});
    box.querySelectorAll(".r-ok").forEach(b=>b.addEventListener("click",()=>rasterNotizBestaetigen(b.dataset.k)));
    reglerVerdrahten(box,x=>x.dataset.k);
    box.querySelectorAll(".r-zeile.abw").forEach(z=>z.querySelectorAll(".r-knoepfe button,.r-knoepfe input,.r-notiz2,.r-ok").forEach(x=>x.disabled=true));
    box.querySelectorAll(".r-anw-b").forEach(b=>b.addEventListener("click",()=>anwesenheit(b.dataset.k,b.dataset.a)));
    box.querySelectorAll(".r-min-ok").forEach(b=>b.addEventListener("click",()=>spaetSpeichern(b.dataset.k)));
    box.querySelectorAll(".r-min-in").forEach(f=>{f.addEventListener("keydown",ev=>{if(ev.key==="Enter"){ev.preventDefault();spaetSpeichern(f.dataset.k)}if(ev.key==="Escape"){R.spaetOffen=null;rasterZeichnen()}})});
    if(R.spaetOffen){const f=[...box.querySelectorAll(".r-min-in")].find(x=>x.dataset.k===R.spaetOffen);if(f){f.focus();f.select()}}
    box.querySelectorAll(".sym:not(.r-note-b):not(.r-ile-b)").forEach(b=>b.addEventListener("click",()=>rasterEintragen(b.dataset.k,+b.dataset.i)));
    box.querySelectorAll(".r-note-b").forEach(b=>b.addEventListener("click",()=>{if(abwesend(b.dataset.k))return abwesendHinweis(b.dataset.k);R.noteOffen=R.noteOffen===b.dataset.k?null:b.dataset.k;rasterZeichnen()}));
    noteFormVerdrahten(box);
    box.querySelectorAll(".r-chip-w").forEach(b=>b.addEventListener("click",()=>{const i=+b.dataset.i;R.ersetze=R.ersetze===i?null:i;rasterZeichnen()}));
    box.querySelectorAll(".r-chip-x").forEach(b=>b.addEventListener("click",()=>{R.eintraege.splice(+b.dataset.x,1);R.ersetze=null;rasterSpeichernEntwurf();rasterZeichnen()}));
    ileChipsVerdrahten(box);box.querySelectorAll(".r-ile-b").forEach(b=>b.addEventListener("click",()=>ileDialog(R.gid,b.dataset.k,R.fach)));
  }else kinderListe().forEach(k=>{
    const b=document.createElement("button");b.className="kind"+(R.fokus.includes(k)&&!abwesend(k)?" fokus":"")+(abwesend(k)?" abw":"")+(R.anordnen?" ziehen":"");b.dataset.k=k;b.setAttribute("aria-pressed",R.wahl===k?"true":"false");
    const meine=R.eintraege.filter(e=>e.k===k);
    b.innerHTML=`<span class="k">${esc(k)}</span><span class="n"${anzeigeName(k)?` data-nm-g="${esc(R.gid)}" data-nm-k="${esc(k)}"`:""}>${esc(anzeigeName(k))||"&nbsp;"}</span><span class="e">${meine.map(e=>esc(symText(e.kat,e.st,e.sk,e.art))).join(" ")}</span>`;
    if(R.anordnen){b.draggable=true;
      b.addEventListener("dragstart",ev=>{ev.dataTransfer.setData("text/plain",k)});
      b.addEventListener("dragover",ev=>{ev.preventDefault();b.classList.add("ueber")});
      b.addEventListener("dragleave",()=>b.classList.remove("ueber"));
      b.addEventListener("drop",ev=>{ev.preventDefault();const von=ev.dataTransfer.getData("text/plain");const l=kinderListe();const a=l.indexOf(von),z=l.indexOf(k);if(a<0||z<0)return;l.splice(z,0,l.splice(a,1)[0]);R.reihenfolge=l;store.set(`sitzplan-${R.gid}`,l);rasterZeichnen()});
      b.addEventListener("click",()=>{if(!R.halte){R.halte=k;rasterZeichnen();return}
        if(R.halte!==k){const l=kinderListe();const a=l.indexOf(R.halte);l.splice(a,1);l.splice(l.indexOf(k),0,R.halte);R.reihenfolge=l;store.set(`sitzplan-${R.gid}`,l)}
        R.halte=null;rasterZeichnen()});
      if(R.halte===k)b.classList.add("ueber");
    }else b.addEventListener("click",()=>{R.wahl=R.wahl===k?null:k;if(R.noteOffen&&R.noteOffen!==R.wahl)R.noteOffen=R.wahl;rasterZeichnen()});
    box.appendChild(b);
  });
  if(!liste){const m=$("#r-meine");const idx=R.wahl?R.eintraege.map((e,i)=>e.k===R.wahl?i:-1).filter(i=>i>=0):[];
   if(R.ersetze!=null&&(!R.wahl||R.eintraege[R.ersetze]?.k!==R.wahl))R.ersetze=null;
   m.hidden=!idx.length;
   m.innerHTML=idx.length?`<span>Heute bei ${esc(R.wahl)}:</span>${idx.map(chipHTML).join("")}<small class="r-tipp">${R.ersetze!=null?"Jetzt das richtige Symbol wählen, es ersetzt den markierten Eintrag.":"Eintrag antippen zum Ändern, ✕ zum Löschen."}</small>`:"";
   m.querySelectorAll(".r-chip-w").forEach(b=>b.addEventListener("click",()=>{const i=+b.dataset.i;R.ersetze=R.ersetze===i?null:i;rasterZeichnen()}));
   m.querySelectorAll(".r-chip-x").forEach(b=>b.addEventListener("click",()=>{R.eintraege.splice(+b.dataset.x,1);R.ersetze=null;rasterSpeichernEntwurf();rasterZeichnen()}));ileChipsVerdrahten(m);
   $("#r-wer").textContent=R.wahl?`${R.wahl}${anzeigeName(R.wahl)?" · "+anzeigeName(R.wahl):""}`:"Kind antippen";
   const nOk=()=>{if(!R.wahl){$("#r-guard").hidden=false;$("#r-guard").textContent="Erst ein Kind antippen, dann die Notiz bestätigen.";return}const k=R.wahl;rasterNotizBestaetigen(k)};
   $("#r-notiz").value=R.rNotiz||"";$("#r-notiz").addEventListener("input",e=>{R.rNotiz=e.target.value;rasterEntwurfBald()});
   $("#r-notiz-ok").disabled=!R.wahl;$("#r-notiz-ok").addEventListener("click",nOk);
   $("#r-notiz").addEventListener("keydown",ev=>{if(ev.key==="Enter"){ev.preventDefault();nOk()}});
   reglerVerdrahten($("#r-leiste"),()=>R.wahl);$("#r-leiste").querySelectorAll(".r-rg").forEach(x=>x.disabled=!R.wahl||abwesend(R.wahl));
   if(R.wahl&&abwesend(R.wahl))abwesendHinweis(R.wahl);
   $("#r-leiste").querySelectorAll(".sym:not(.r-note-b):not(.r-ile-b)").forEach(b=>{b.disabled=!R.wahl||abwesend(R.wahl);b.addEventListener("click",()=>{if(R.wahl)rasterEintragen(R.wahl,+b.dataset.i)})});
   const il=$("#r-ile-l");if(il){il.disabled=!R.wahl;il.addEventListener("click",()=>{if(R.wahl)ileDialog(R.gid,R.wahl,R.fach)})}
   const nl=$("#r-note-l");nl.disabled=!R.wahl||abwesend(R.wahl);nl.addEventListener("click",()=>{if(!R.wahl)return;R.noteOffen=R.noteOffen===R.wahl?null:R.wahl;rasterZeichnen()});
   noteFormVerdrahten(sec);}
  if($("#r-rg-alle")){$("#r-rg-alle").addEventListener("click",reglerAlleEintragen);reglerKnopfAktualisieren()}
  $("#r-undo").disabled=!R.eintraege.length;
  $("#r-undo").addEventListener("click",()=>{R.eintraege.pop();rasterSpeichernEntwurf();rasterZeichnen()});
  $("#r-ansicht").addEventListener("click",()=>{R.ansicht=R.ansicht==="liste"?"raster":"liste";store.set("live-ansicht",R.ansicht);R.wahl=null;R.ersetze=null;R.anordnen=false;rasterZeichnen()});
  $("#r-ordnen").addEventListener("click",()=>{R.anordnen=!R.anordnen;R.halte=null;R.wahl=null;rasterZeichnen()});
  if($("#r-tausch"))$("#r-tausch").addEventListener("click",async()=>{store.set("namen-tausch",!store.get("namen-tausch",false));R.namen=await namenLesen(R.gid);rasterZeichnen()});
  if($("#r-namen"))$("#r-namen").addEventListener("click",()=>{R.namenZeigen=!R.namenZeigen;store.set("namen-zeigen",R.namenZeigen);rasterZeichnen()});
  $("#r-ende").addEventListener("click",()=>{const n=reglerOffen();if(n&&!R.endeTrotz){R.endeTrotz=true;$("#r-guard").hidden=false;$("#r-guard").textContent=`${n} verschobene Regler sind noch nicht eingetragen. Erst „Regler eintragen“ drücken, oder nochmal „Stunde beenden“, um sie zu verwerfen.`;return}R.endeTrotz=false;R.bewegt={};R.ende=true;R.fortgesetzt=false;rasterSpeichernEntwurf();rasterZeichnen()});
  $("#r-pause").addEventListener("click",()=>window.liveUnterbrechenMitMeldung());
  if($("#r-fremd-laden"))$("#r-fremd-laden").addEventListener("click",()=>{const gid=R.gid,tag=R.heute;R=null;rasterStarten(gid,null,{tag})});
  $("#r-eingabe").addEventListener("change",e=>{R.eingabe=e.target.value;store.set("live-eingabe",R.eingabe);R.ersetze=null;rasterZeichnen()});
  $("#r-sort").addEventListener("change",e=>{R.sort=e.target.value;store.set("live-sort",R.sort);rasterZeichnen()});
  $("#r-skala").addEventListener("change",e=>{R.regler={};R.bewegt={};R.skala=e.target.value;store.set(`skala-${R.gid}`,R.skala);R.wahl=null;rasterSpeichernEntwurf();rasterZeichnen()});
}
/* Noten in der Live-Beobachtung (Test, Abfrage, Referat …), Skala der Lerngruppe: Punkte bei NP, sonst Noten 1–6 */
const NOTEN_ARTEN=["Mitarbeit","Test","Abfrage","Referat","Hausaufgabe","Protokoll","Sonstige Leistung"];
function noteWertLesen(s,np){s=String(s||"").trim().replace(".",",");
  if(np){if(!/^\d{1,2}(,\d)?$/.test(s))return null;const v=zahl(s);return v>=0&&v<=15?s.replace(/,0$/,""):null}
  if(!/^[1-6]([+-]|,\d{1,2})?$/.test(s)||s==="6-"||zahl(s)>6)return null;return s}
function noteFormHTML(k){const np=R.skala==="np";const art=store.get("live-note-art","Test");
  return `<span class="r-noteform" data-k="${esc(k)}"><select class="nf-art" aria-label="Art der Note">${NOTEN_ARTEN.map(a=>`<option${a===art?" selected":""}>${a}</option>`).join("")}</select><input class="nf-wert" placeholder="${np?"Punkte 0–15":"Note, z. B. 2- oder 2,3"}" aria-label="${np?"Punkte":"Note"} für ${esc(k)}" autocomplete="off" inputmode="decimal"><input class="nf-thema" placeholder="Thema (optional, keine Namen)" aria-label="Thema" autocomplete="off"><button class="btn primary small nf-ok" aria-label="Note für ${esc(k)} eintragen">✓</button><button class="btn ghost small nf-zu" aria-label="Abbrechen">✕</button></span>`}
function noteFormVerdrahten(box){
  box.querySelectorAll(".r-noteform").forEach(f=>{const k=f.dataset.k;const ok=()=>{
      const np=R.skala==="np";const w=noteWertLesen(f.querySelector(".nf-wert").value,np);
      if(w==null){$("#r-guard").hidden=false;$("#r-guard").textContent=np?"Bitte Punkte von 0 bis 15 eingeben.":"Bitte eine Note von 1 bis 6 eingeben, gern mit + oder − (z. B. 2-) oder als Dezimalzahl (2,3).";f.querySelector(".nf-wert").focus();return}
      const thema=f.querySelector(".nf-thema").value.trim();const p=notizPruefen(thema);if(p){$("#r-guard").hidden=false;$("#r-guard").textContent=p;return}
      if(abwesend(k))return abwesendHinweis(k);
      const art=f.querySelector(".nf-art").value;store.set("live-note-art",art);
      R.eintraege.push(art==="Mitarbeit"?{k,kat:"MM",st:w,sk:np?"np":"note",text:thema,zeit:hhmm(new Date())}:{k,kat:"NO",st:w,sk:np?"np":"note",art,text:thema,zeit:hhmm(new Date())});
      R.noteOffen=null;$("#r-guard").hidden=true;rasterSpeichernEntwurf();rasterZeichnen()};
    f.querySelector(".nf-ok").addEventListener("click",ok);
    f.querySelector(".nf-zu").addEventListener("click",()=>{R.noteOffen=null;rasterZeichnen()});
    f.querySelectorAll("input").forEach(i=>i.addEventListener("keydown",ev=>{if(ev.key==="Enter"){ev.preventDefault();ok()}if(ev.key==="Escape"){R.noteOffen=null;rasterZeichnen()}}));
    if(R.noteOffen===k)setTimeout(()=>f.querySelector(".nf-wert").focus(),0)});
}
// Knöpfe in Gruppen, die nur als Ganzes umbrechen: Skala (kompakt als Leiste), AV/SV, !/*/Note
function knoepfeGruppen(sy,k,noteKnopf){const g=(f)=>sy.map((x,i)=>f(x)?symKnopf(x,i,k):"").join("");
  const mm=g(x=>x[0]==="MM");
  return `${mm?`<span class="r-gr skala${R.skala==="np"?" np":""}">${mm}</span>`:""}<span class="r-gr">${g(x=>x[0]==="AV"||x[0]==="SV")}<span class="r-gr-tr"></span>${g(x=>x[0]==="!"||x[0]==="*")}${noteKnopf}</span>`}
const leisteSym=()=>[...(R.eingabe==="regler"||R.eingabe==="feld"?[]:SKALEN[R.skala].werte.map(v=>["MM",v,"mm"])),...SYM.filter(x=>x[0]!=="MM")];
/* Stufenloser Regler: links schwächer, rechts stärker. Noten intern negativ, damit rechts besser ist. */
const REGLER={note:{min:-6,max:-1,start:-4.3},np:{min:0,max:15,start:6},sym:{min:-2,max:2,start:0}};
const komma=(x,d=1)=>(Math.round(x*10**d)/10**d).toFixed(d).replace(".",",");
const SYMW={2:"++",1:"+",0:"o","-1":"-","-2":"--"};
function notenTendenz(n){const g=Math.round(n),d=n-g;return Math.abs(d)<0.17?String(g):d>0?g+"-":g+"+"}
function reglerText(sk,v){return sk==="note"?`${komma(-v)} (${notenTendenz(-v)})`:sk==="np"?`${komma(v)} P`:`${SYMW[Math.round(v)]} (${komma(v)})`}
function reglerEintrag(k,v){const sk=R.skala;
  if(sk==="note")eintragMachen(k,"MM",komma(-v),"note");else if(sk==="np")eintragMachen(k,"MM",komma(v),"np");else eintragMachen(k,"MM",komma(v),"symw")}
function reglerHTML(k){const r=REGLER[R.skala];const key=k||R.wahl||"";const v=R.regler[key]??r.start;
  if(R.eingabe==="feld"||R.eingabe==="knoepfe-feld")return `<span class="r-regler r-nurfeld${R.bewegt[key]?" bewegt":""}"><input class="r-rg-z" data-k="${esc(k||"")}" value="${R.bewegt[key]?esc(reglerZahl(R.skala,v)):""}" placeholder="${R.skala==="note"?"Note":R.skala==="np"?"Punkte":"++ … −−"}" inputmode="decimal" autocomplete="off" aria-label="Mitarbeit${k?" "+esc(k):""}" title="Zahl eintippen. Enter trägt ein und springt zum nächsten Kind, Pfeil ↓/↑ wechselt die Zeile."><small class="r-rg-t">${R.bewegt[key]?esc(reglerHinweis(R.skala,v)):""}</small></span>`;
  return `<span class="r-regler${R.bewegt[key]?" bewegt":""}"><span class="r-rg-bahn"><span class="r-rg-skala" aria-hidden="true">${reglerMarken(R.skala).map(([w,t])=>`<i style="left:calc(10px + ${((w-r.min)/(r.max-r.min)*100).toFixed(2)}% - ${((w-r.min)/(r.max-r.min)*20).toFixed(2)}px)">${t}</i>`).join("")}</span><input type="range" class="r-rg" data-k="${esc(k||"")}" min="${r.min}" max="${r.max}" step="any" value="${v}" aria-label="Mitarbeit stufenlos${k?" "+esc(k):""}"></span><input class="r-rg-z" data-k="${esc(k||"")}" value="${esc(reglerZahl(R.skala,v))}" inputmode="decimal" autocomplete="off" aria-label="Mitarbeit als Zahl${k?" "+esc(k):""}" title="Zahl eintippen, Enter trägt sie sofort ein"><small class="r-rg-t">${esc(reglerHinweis(R.skala,v))}</small></span>`}
// Zahl neben dem Regler: anzeigen und eintippen (Noten 1–6 auch mit + / −, Punkte 0–15, Symbole −2…2 oder ++ … −−)
// Beschriftung über dem Regler: [Reglerwert, Text]
function reglerMarken(sk){return sk==="note"?[6,5,4,3,2,1].map(n=>[-n,String(n)]):sk==="np"?[0,3,6,9,12,15].map(n=>[n,String(n)]):[[-2,"--"],[-1,"-"],[0,"o"],[1,"+"],[2,"++"]]}
function reglerZahl(sk,v){return sk==="note"?komma(-v):komma(v)}
function reglerHinweis(sk,v){return sk==="note"?`(${notenTendenz(-v)})`:sk==="np"?"P":`(${SYMW[Math.round(v)]})`}
function reglerParse(sk,t){t=String(t||"").trim().replace(".",",").replace("−","-");let m;
  if(sk==="note"){if((m=t.match(/^([1-6])([+-])$/)))return -(+m[1]+(m[2]==="-"?0.3:-0.3));if(/^[1-6](,\d{1,2})?$/.test(t)&&zahl(t)<=6)return -zahl(t);return null}
  if(sk==="np"){if(/^\d{1,2}(,\d)?$/.test(t)&&zahl(t)<=15)return zahl(t);return null}
  const sy={"++":2,"+":1,"o":0,"0":0,"-":-1,"--":-2};if(t in sy)return sy[t];if(/^-?[0-2](,\d)?$/.test(t)&&Math.abs(zahl(t))<=2)return zahl(t);return null}
const rgWort=()=>R.eingabe==="feld"||R.eingabe==="knoepfe-feld"?"Zahlen eintragen":"Regler eintragen";
const reglerOffen=()=>Object.keys(R.bewegt).filter(k=>R.bewegt[k]).length;
function reglerKnopfAktualisieren(){const b=$("#r-rg-alle");if(!b)return;const n=reglerOffen();b.disabled=!n;b.textContent=n?`${rgWort()} (${n})`:rgWort()}
// Regler bleiben stehen, wo sie hingeschoben wurden. Erst „Regler eintragen“ übernimmt alle verschobenen Werte auf einmal.
function reglerVerdrahten(box,kFn){
  box.querySelectorAll(".r-rg").forEach(inp=>inp.addEventListener("input",()=>{const k=kFn(inp);if(!k||abwesend(k))return;R.regler[k]=+inp.value;R.bewegt[k]=true;
    const sp=inp.closest(".r-regler");sp.querySelector(".r-rg-z").value=reglerZahl(R.skala,+inp.value);sp.querySelector(".r-rg-z").classList.remove("falsch");sp.querySelector(".r-rg-t").textContent=reglerHinweis(R.skala,+inp.value);sp.classList.add("bewegt");reglerKnopfAktualisieren();rasterEntwurfBald()}));
  const naechstes=(f,d)=>{const alle=[...document.querySelectorAll("#r-kinder .r-rg-z")].filter(x=>!x.disabled);const i=alle.indexOf(f);return alle[i+d]||null};
  box.querySelectorAll(".r-rg-z").forEach(f=>{const sp=f.closest(".r-regler"),rg=sp.querySelector(".r-rg")||{};
    f.addEventListener("keydown",ev=>{if(ev.key!=="ArrowDown"&&ev.key!=="ArrowUp")return;const n=naechstes(f,ev.key==="ArrowDown"?1:-1);if(n){ev.preventDefault();n.focus()}});
    f.addEventListener("focus",()=>f.select());
    f.addEventListener("input",()=>{const k=kFn(f);if(!k||abwesend(k))return;const v=reglerParse(R.skala,f.value);f.classList.toggle("falsch",v==null&&f.value.trim()!=="");if(v==null)return;
      R.regler[k]=v;R.bewegt[k]=true;rg.value=v;sp.querySelector(".r-rg-t").textContent=reglerHinweis(R.skala,v);sp.classList.add("bewegt");reglerKnopfAktualisieren();rasterEntwurfBald()});
    // Enter trägt die Zahl für dieses Kind sofort ein
    f.addEventListener("keydown",ev=>{if(ev.key!=="Enter")return;ev.preventDefault();const k=kFn(f);if(!k)return;if(abwesend(k))return abwesendHinweis(k);
      const v=reglerParse(R.skala,f.value);if(v==null){$("#r-guard").hidden=false;$("#r-guard").textContent=R.skala==="note"?"Bitte eine Note von 1 bis 6 eintippen, z. B. 2,5 oder 2-.":R.skala==="np"?"Bitte Punkte von 0 bis 15 eintippen.":"Bitte eine Zahl von −2 bis 2 oder ++, +, o, -, -- eintippen.";return}
      const weiter=naechstes(f,1),wk=weiter&&weiter.dataset.k;
      R.regler[k]=v;delete R.bewegt[k];$("#r-guard").hidden=true;reglerEintrag(k,v);
      // danach in die nächste Zeile springen (die Liste wird neu gezeichnet)
      if(wk)setTimeout(()=>{const n=[...document.querySelectorAll("#r-kinder .r-rg-z")].find(x=>x.dataset.k===wk);if(n){n.focus();n.scrollIntoView({block:"nearest"})}},0)})});
}
function reglerAlleEintragen(){
  const ks=Object.keys(R.bewegt).filter(k=>R.bewegt[k]&&!abwesend(k));Object.keys(R.bewegt).forEach(k=>{if(abwesend(k))delete R.bewegt[k]});if(!ks.length){reglerKnopfAktualisieren();return}const z=hhmm(new Date());
  for(const k of ks){const v=R.regler[k];const sk=R.skala;
    const [st,skw]=sk==="note"?[komma(-v),"note"]:sk==="np"?[komma(v),"np"]:[komma(v),"symw"];
    R.eintraege.push({k,kat:"MM",st,sk:skw,text:"",zeit:z})}
  R.bewegt={};R.endeTrotz=false;R.ersetze=null;rasterSpeichernEntwurf();rasterZeichnen();
}
function sortiereKuerzel(ks,namen,art){
  const n=k=>(namen&&namen[k])||{};const cmp=(a,b)=>a.localeCompare(b,"de",{numeric:true,sensitivity:"base"});
  const l=[...ks];if(art==="kuerzel")return l.sort(cmp);
  if(art==="nachname"||art==="vorname"){const key=k=>{const x=n(k);return art==="nachname"?[x.nach,x.vor]:[x.vor,x.nach]};
    return l.sort((a,b)=>{const A=key(a),B=key(b);const ha=!!(A[0]||A[1]),hb=!!(B[0]||B[1]);if(ha!==hb)return ha?-1:1;return cmp(A[0]||"",B[0]||"")||cmp(A[1]||"",B[1]||"")||cmp(a,b)})}
  return l;
}
const SORT_OPT=[["kuerzel","Kürzel"],["nachname","Nachname A–Z"],["vorname","Vorname A–Z"]];
function notizPruefen(t,namen){
  if(!t)return "";
  if(nameVerdacht(t))return "Steht in der Notiz ein Name? Bitte nur Kürzel verwenden.";
  const w=t.toLowerCase().split(/[^a-zäöüß]+/).filter(x=>x.length>2);
  for(const n of Object.values(namen||(typeof R!=="undefined"&&R&&R.namen)||{}))for(const x of [n.vor,n.nach])if(x&&x.length>2&&w.includes(x.toLowerCase()))return `In der Notiz steht ein Name aus deiner Kürzelliste („${x}“). Bitte durch das Kürzel ersetzen.`;
  return "";
}
function rasterUebersicht(){
  const sec=$("#raster");
  const akteVon=k=>(((ordner.gruppen.find(g=>g.id===R.gid)||{}).akten||[]).find(a=>a.kuerzel===k)||{}).text||"";
  const ILE=ileAn();const emp=R.eintraege.map(e=>!ILE||e.ile||e.ileNein?null:e.ileClaude?(e.ileClaude.nein?null:e.ileClaude):ileEmpfehlung(e,akteVon(e.k),R.heute,R.eintraege));const empN=emp.filter(Boolean).length;emp.forEach((x,i)=>{R.eintraege[i].ileVorschlag=x?x.form:(R.eintraege[i].ileVorschlag||"")});
  const zeilen=R.eintraege.map((e,i)=>`<tr class="${e.kat==="!"&&!e.text?"fehlt":""}"><td class="m">${esc(e.zeit)}</td><td class="m">${esc(e.k)}</td><td>${esc(anzeigeName(e.k))}</td><td class="m">${esc(e.kat==="A"||e.kat==="NO"?symText(e.kat,e.st,e.sk,e.art):e.kat==="N"?"Notiz":e.kat==="!"?"!":e.kat==="*"?"*":e.kat==="MM"?"MM "+mmText(e.st,e.sk):e.kat+" "+e.st)}</td><td class="r-sit"><textarea data-i="${i}" rows="1" placeholder="${e.kat==="!"?"Bitte beobachtbar beschreiben":e.kat==="N"?"Notiz":"Situation (optional)"}">${esc(e.text)}</textarea></td>${ILE?`<td class="r-ile">${ileGeeignet(e)?`<select data-ile-i="${i}" aria-label="ILE PLUS für ${esc(e.k)}" title="${e.ile?esc(ILE_FORMEN[e.ile].info):"Nicht für ILE PLUS vorgemerkt"}" class="${e.ile?"an":""}"><option value="">—</option>${ileFormOptionen(e.ile,ILE_AUS_LIVE)}</select>${emp[i]?`<div class="ile-vs"><button class="btn ghost small ile-vs-b" data-vs="${i}" title="Vorschlag übernehmen: ${esc(ILE_FORMEN[emp[i].form].titel)}. Grund: ${esc(emp[i].grund)}">Vorschlag: ${esc(ILE_FORMEN[emp[i].form].titel)}</button><button class="btn ghost small ile-vs-x" data-vsx="${i}" aria-label="Vorschlag verwerfen" title="Vorschlag verwerfen">✕</button><small>${esc(emp[i].grund)}${emp[i].text?`<br>Text: „${esc(emp[i].text)}“`:""}</small></div>`:""}${e.ile&&e.ileText?`<small class="ile-txt">Text für ILE: „${esc(e.ileText)}“</small>`:""}`:`<span class="note" title="Anwesenheit und Noten gehören nicht nach ILE PLUS">–</span>`}</td>`:""}<td><button class="btn ghost small" data-weg="${i}" aria-label="Eintrag löschen">✕</button></td></tr>`).join("");
  const ileN=R.eintraege.filter(e=>e.ile).length,ausrufe=R.eintraege.filter(e=>e.kat==="!"&&!e.ile).length;
  sec.innerHTML=`<div class="r-kopf"><h2>${esc(R.gid)} · Freigabe${R.heute!==heuteISO()?" · "+datumDE(R.heute):""}</h2><span class="uhr">${R.eintraege.length} Einträge</span><span class="sp"></span><button class="btn ghost small" id="r-zurueck">Zurück zur Beobachtung</button><button class="btn ghost small" id="r-pause" title="Schließt die Freigabe (Esc). Alles bleibt gesichert, später geht es hier weiter.">Unterbrechen</button></div>
    <div class="actions"><button class="btn primary" id="r-speichern"${R.eintraege.length?"":" disabled"}>Freigeben und in Akten speichern</button><button class="btn ghost" id="r-verwerfen">Verwerfen</button><span class="toast" id="r-toast" role="status"></span></div>
    <div class="guard" id="r-guard" hidden></div>
    ${R.eintraege.length?`<div class="r-tab-wrap"><table class="r-tab"><thead><tr><th>Zeit</th><th>Kürzel</th><th>Name (nur hier)</th><th>Was</th><th>Situation</th>${ILE?`<th title="Geht zusätzlich als Vorlage in ein ILE-PLUS-Formular in LEB-online">→ ILE PLUS</th>`:""}<th></th></tr></thead><tbody>${zeilen}</tbody></table></div>
    ${ILE?`<p class="note ile-zeile" role="status">${ileN?`<strong>${ileN} ${ileN===1?"Eintrag geht":"Einträge gehen"} zusätzlich nach ILE PLUS</strong> (${esc(ileZaehlen(R.eintraege.filter(e=>e.ile).map(e=>({form:e.ile}))))}). Der Helfer füllt die Formulare in LEB-online damit vor, du speicherst dort selbst.`:"Nichts geht nach ILE PLUS. In der Spalte „→ ILE PLUS“ wählst du je Eintrag ein Formular."}${empN?` <button class="btn ghost small" id="r-ile-alle">Alle Vorschläge übernehmen (${empN})</button>`:""}${ausrufe&&!empN?` <button class="btn ghost small" id="r-ile-ausrufe">Alle „!“ als Aktennotiz vormerken (${ausrufe})</button>`:""}${empN?`<br>Gestrichelt: Vorschläge mit Grund. Der Helfer wiegt dafür Akte und heutige Stunde ab und lernt aus deinen Entscheidungen. Nichts geht von selbst nach ILE PLUS.`:""}</p>
    <div class="ile-claude"><button class="btn ghost small" id="r-ile-claude" title="Die KI liest die Einträge und die Akten (nur Kürzel) und schlägt Formular, Feld und einen sachlichen Text vor">Mit KI zuordnen</button>
    <details id="r-ile-antw"${R.ileAntwOffen?" open":""}><summary>Antwort der KI einfügen</summary><textarea id="r-ile-text" rows="4" placeholder="3 | Formular: Aktennotiz | Feld: Vermerk | Text: … | Grund: …"></textarea><button class="btn ghost small" id="r-ile-lesen">Vorschläge übernehmen</button> <span class="toast" id="r-ile-st" role="status"></span></details></div>${ileHilfeHTML(ILE_AUS_LIVE)}`:""}`:`<p>Keine Einträge in dieser Stunde.</p>`}
    <p class="note">Gespeichert wird je Kind in der Akte, nur mit Kürzel: mündliche Mitarbeit (als ${esc(SKALEN[R.skala].name)}) und Noten (Test, Abfrage, Referat …) unter „Leistungen“, AV, SV, !, *, Notizen und Anwesenheit (krank, fehlt, zu spät) unter „Arbeits- und Sozialverhalten“. Nur Beobachtbares, keine Deutungen oder Diagnosen.</p>
    ${(()=>{const a=R.eintraege.filter(e=>e.kat==="A");return a.length?`<p class="note"><strong>Fehlzeiten bitte auch ins Klassenbuch bzw. die Schulsoftware eintragen:</strong> ${a.map(e=>esc(e.k)+" "+esc(symText(e.kat,e.st,e.sk,e.art))).join(", ")}</p>`:""})()}
    `;
  const hoch=t=>{t.style.height="auto";t.style.height=t.scrollHeight+2+"px"};
  sec.querySelectorAll("textarea[data-i]").forEach(inp=>{hoch(inp);inp.addEventListener("input",()=>{hoch(inp);R.eintraege[+inp.dataset.i].text=inp.value.replace(/\s*\n\s*/g," ").trim();rasterSpeichernEntwurf()});
    inp.addEventListener("keydown",ev=>{if(ev.key==="Enter"&&!ev.shiftKey)ev.preventDefault()})});
  sec.querySelectorAll("[data-weg]").forEach(b=>b.addEventListener("click",()=>{R.eintraege.splice(+b.dataset.weg,1);rasterSpeichernEntwurf();rasterUebersicht()}));
  sec.querySelectorAll("[data-ile-i]").forEach(s=>s.addEventListener("change",()=>{{const e=R.eintraege[+s.dataset.ileI];if(e.ileClaude&&s.value!==e.ileClaude.form)e.ileText="";e.ile=s.value;e.ileFeld=e.ileText&&e.ileClaude?e.ileClaude.feld:"";if(!s.value)e.ileNein=true}rasterSpeichernEntwurf();rasterUebersicht();const n=sec.querySelector(`[data-ile-i="${s.dataset.ileI}"]`);if(n)n.focus()}));
  const vsNehmen=i=>{const x=emp[i];if(!x)return;R.eintraege[i].ile=x.form;R.eintraege[i].ileFeld=x.feld||"";if(x.text)R.eintraege[i].ileText=x.text};
  if($("#r-ile-claude"))$("#r-ile-claude").addEventListener("click",()=>{R.ileAntwOffen=true;rasterSpeichernEntwurf();oeffne({id:"ile-zuordnen",titel:"ILE PLUS zuordnen mit KI",typ:"claude",felder:[],auftrag:ileClaudeAuftrag(R.eintraege,R.gid,R.fach,R.heute,akteVon)});const d=$("#r-ile-antw");if(d)d.open=true});
  if($("#r-ile-lesen"))$("#r-ile-lesen").addEventListener("click",()=>{const r=ileClaudeLesen($("#r-ile-text").value);const n=Object.keys(r).filter(i=>R.eintraege[+i]&&ileGeeignet(R.eintraege[+i]));
    if(!n.length){$("#r-ile-st").textContent="Keine Zeile erkannt. Erwartet: Nr | Formular: … | Feld: … | Text: … | Grund: …";return}
    n.forEach(i=>{const e=R.eintraege[+i];e.ileClaude=r[i];e.ileNein=false});R.ileAntwOffen=false;rasterSpeichernEntwurf();rasterUebersicht();
    const t=$(".ile-zeile");if(t)t.insertAdjacentHTML("beforeend",` <span class="ok">${n.length} Antworten der KI eingelesen, ${n.filter(i=>!r[i].nein).length} Vorschläge.</span>`)});
  sec.querySelectorAll("[data-vs]").forEach(b=>b.addEventListener("click",()=>{vsNehmen(+b.dataset.vs);rasterSpeichernEntwurf();rasterUebersicht()}));
  sec.querySelectorAll("[data-vsx]").forEach(b=>b.addEventListener("click",()=>{R.eintraege[+b.dataset.vsx].ileNein=true;rasterSpeichernEntwurf();rasterUebersicht()}));
  if($("#r-ile-alle"))$("#r-ile-alle").addEventListener("click",()=>{emp.forEach((x,i)=>x&&vsNehmen(i));rasterSpeichernEntwurf();rasterUebersicht()});
  if($("#r-ile-ausrufe"))$("#r-ile-ausrufe").addEventListener("click",()=>{R.eintraege.forEach(e=>{if(e.kat==="!"&&!e.ile)e.ile="a"});rasterSpeichernEntwurf();rasterUebersicht()});
  $("#r-zurueck").addEventListener("click",()=>{R.ende=false;rasterSpeichernEntwurf();rasterZeichnen()});
  $("#r-pause").addEventListener("click",()=>window.liveUnterbrechenMitMeldung());
  $("#r-verwerfen").addEventListener("click",()=>{if($("#r-verwerfen").dataset.sicher!=="1"){$("#r-verwerfen").dataset.sicher="1";$("#r-verwerfen").textContent="Wirklich verwerfen?";return}
    store.set(R.schluessel,null);R=null;sec.hidden=true;sec.innerHTML="";if(window.liveOffenZeigen)window.liveOffenZeigen()});
  $("#r-speichern").addEventListener("click",async()=>{
    const g=$("#r-guard");
    const offen=R.eintraege.filter(e=>e.kat==="!"&&!e.text);if(offen.length){g.hidden=false;g.textContent=`${offen.length} „!“-Einträge ohne Beschreibung. Bitte ergänzen oder löschen.`;return}
    for(const e of R.eintraege){const w=notizPruefen(e.text);if(w){g.hidden=false;g.textContent=`${e.k}: ${w}`;return}}
    $("#r-speichern").disabled=true;$("#r-toast").textContent="Speichere …";
    try{
      const root=await schreibRecht(),sd=await sdSchreib();const gd=await (await sd.getDirectoryHandle("lerngruppen")).getDirectoryHandle(R.gid);
      const proKind={};R.eintraege.forEach(e=>(proKind[e.k]=proKind[e.k]||[]).push(e));
      const kontext=`${R.fach?R.fach+", ":""}${R.gid}`;
      for(const [k,liste] of Object.entries(proKind)){
        const fh=await gd.getFileHandle(k+".md",{create:true});let t=await (await fh.getFile()).text();
        for(const e of liste){
          const was=wasAkte(e);
          const zeile=`- ${R.heute} | Beobachtung | ${was}${e.text?(e.kat==="NO"?"; ":": ")+e.text.replace(/\|/g,"/"):""}${ileAn()&&e.ile&&ILE_FORMEN[e.ile]?` [für ILE PLUS: ${ILE_FORMEN[e.ile].titel}]`:""} (${kontext}, ${e.zeit}) | Quelle: beobachtung-dokumentieren (Live-Raster) | bestätigt`;
          t=abschnittErgaenzen(t,e.kat==="MM"||e.kat==="NO"?"Leistungen":"Arbeits- und Sozialverhalten",zeile);
        }
        const w=await fh.createWritable();await w.write(t);await w.close();
      }
      const n=R.eintraege.length,kinder=Object.keys(proKind).length;
      // ILE PLUS: vorgemerkte Einträge in die Merkliste für LEB-online (nur Kürzel, nur dieser Browser)
      try{if(ileAn())ileLernen(R.eintraege)}catch(e){/* Lernen ist nur Komfort, Speichern geht vor */}
      const ileNeu=R.eintraege.filter(e=>ileAn()&&e.ile&&ILE_FORMEN[e.ile]).map(e=>({k:e.k,gid:R.gid,fach:R.fach||"",form:e.ile,feld:e.ileFeld||"",datum:R.heute,zeit:e.zeit,kat:e.kat,st:e.st,was:e.ileText?"Eintrag":wasAkte(e),text:e.ileText||e.text||"",prio:e.kat==="!",quelle:e.ileText?"live+claude":"live"}));
      let ileMeldung="";
      if(ileNeu.length){try{await ileDazu(ileNeu);ileMeldung=`<p><strong>${ileNeu.length} ${ileNeu.length===1?"Eintrag liegt":"Einträge liegen"} für ILE PLUS bereit</strong> (${esc(ileZaehlen(ileNeu))}). In LEB-online: ILE PLUS › Klassen › Kind › Anlegen › Formular wählen; der Helfer-Kasten unten rechts füllt vor.</p>`}
        catch(e){ileMeldung=`<p class="guard">Die Akten sind gespeichert, aber die ILE-PLUS-Merkliste ließ sich nicht schreiben. Bitte die ${ileNeu.length} Einträge über „ILE+“ neu vormerken.</p>`}}
      store.set(R.schluessel,null);await ordnerLesen(root);renderOrdner();
      const gid=R.gid;R=null;if(window.liveOffenZeigen)window.liveOffenZeigen();
      sec.innerHTML=`<div class="r-kopf"><h2>${esc(gid)} gespeichert</h2><span class="sp"></span><button class="btn ghost small" id="r-zu">Schließen</button></div><p>${n} Einträge bei ${kinder} Kindern in den Akten ergänzt.</p>${ileMeldung}<div class="actions"><button class="btn ghost" id="r-auswerten">Mit KI auswerten</button></div>`;
      $("#r-zu").addEventListener("click",()=>{sec.hidden=true;sec.innerHTML=""});
      $("#r-auswerten").addEventListener("click",()=>{sec.hidden=true;auswertenMitClaude(gid)});
    }catch(err){$("#r-toast").textContent="";g.hidden=false;g.textContent=(err&&err.message)||"Speichern hat nicht geklappt.";$("#r-speichern").disabled=false}
  });
}
/* ---------- Notenübersicht (liest nur, schreibt nichts) ---------- */
const zahl=x=>parseFloat(String(x).replace(",","."));
// ein Wert in Notenskala 1–6 (Dezimal); null wenn keiner erkennbar. i/len: Stelle des Werts im Text (für Korrekturen)
function notenWert(was){
  let m=was.match(/MM (≈\S+ \(Regler (-?[\d,.]+)\))/);if(m)return {v:3-zahl(m[2]),art:"sym",i:m.index+3,len:m[1].length};
  m=was.match(/(\d{1,2}(?:[.,]\d+)?)\s*NP\b/)||was.match(/\bNP\s*(\d{1,2}(?:[.,]\d+)?)/)||was.match(/\bMM (\d{1,2}(?:[.,]\d+)?) ?P\b/);
  if(m){const p=zahl(m[1]);let i=m.index,len=m[0].length;if(m[0].startsWith("MM ")){i+=3;len-=3}
    if(p>=0&&p<=15)return {v:Math.min(6,Math.max(1,(17-p)/3)),art:"np",roh:p,i,len}}
  m=was.match(/Note\s*(\d(?:[.,]\d+)?)\s*([+-])?(?![\d])/);
  if(m){let n=zahl(m[1]);if(m[2]==="+")n-=0.3;if(m[2]==="-")n+=0.3;if(n>=0.7&&n<=6.3)return {v:Math.min(6,Math.max(1,n)),art:"note",i:m.index,len:m[0].replace(/\s+$/,"").length}}
  m=was.match(/^MM (\+\+|\+|o|--|-)(?:\s|$|:)/);if(m)return {v:{"++":1,"+":2,"o":3,"-":4,"--":5}[m[1]],art:"sym",i:3,len:m[1].length};
  return null;
}
const SONST_RE=/^(test|abfrage|referat|vortrag|präsentation|hausaufgabe|protokoll|sonstige leistung)/i;
function notenAusAkte(text){
  const r={mm:[],test:[],ka:[],mq:[]};
  for(const z of text.split("\n")){
    const t=z.match(/^\s*-\s*(\d{4}-\d{2}-\d{2})\s*\|\s*([^|]*?)\s*\|\s*([^|]*?)\s*\|(.*)$/);if(!t)continue;
    const [,d,art,was,rest]=t;if(/\|\s*(offen|verworfen)\s*$/i.test(rest)||/^vorschlag$/i.test(art))continue;
    const w=notenWert(was);if(!w)continue;
    // ersetzt/gestrichen: bleibt sichtbar (durchgestrichen), zählt aber nicht mehr
    const alt=/\|\s*(ersetzt|gestrichen)\b[^|]*$/i.test(rest);
    const e={d,v:w.v,was,roh:w.roh,z,art,alt,status:(rest.match(/\|\s*([^|]*)$/)||[])[1]||""};
    if(/^quartalsnote\b/i.test(was)){e.typ="mq";r.mq.push(e);continue}
    if(/^(klausur|klassenarbeit)/i.test(art)||/^(klausur|klassenarbeit)/i.test(was)){const n=was.match(/(?:Nr\.?\s*|Klausur\s+|Klassenarbeit\s+)(\d+)/i);e.nr=n?+n[1]:null;e.typ="ka";r.ka.push(e)}
    else if(/^test/i.test(art)||SONST_RE.test(was)){e.typ="te";r.test.push(e)}
    else if(/^(mitarbeit|mm\b|mündlich)/i.test(was)){e.typ="mm";r.mm.push(e)}
  }
  return r;
}
/* Konferenzbeschlüsse aus profil.md (bewertung.beschluesse, siehe Skill schulprofil 4c): Einträge „- id: …“ mit
   einfachen Werten, [Listen] und {Zuordnungen}. Passend nach Fach + Jahrgang (+ kursart); mehrere ergänzen sich,
   der Eintrag mit kursart gewinnt. */
function beschlussWert(s){s=String(s).trim();const roh=x=>x.trim().replace(/^["'„]|["'“]$/g,"");const zahlOd=x=>/^-?\d+(?:[.,]\d+)?$/.test(x)?+x.replace(",","."):x;
  if(/^\{.*\}$/.test(s)){const o={};s.slice(1,-1).split(",").forEach(p=>{const m=p.match(/^\s*["']?([^"':]+?)["']?\s*:\s*(.+)$/);if(m)o[m[1].trim()]=zahlOd(roh(m[2]))});return o}
  if(/^\[.*\]$/.test(s))return s.slice(1,-1).split(",").map(roh).filter(Boolean);
  return zahlOd(roh(s))}
function beschlussBlock(t){const L=String(t||"").split(/\r?\n/);const i=L.findIndex(z=>/^\s*beschluesse:/.test(z));if(i<0)return null;
  const ein=L[i].match(/^\s*/)[0].length;let k=i+1;for(;k<L.length;k++){const z=L[k];if(!z.trim()||/^\s*#/.test(z))continue;if(z.match(/^\s*/)[0].length<=ein)break}
  return {L,von:i,bis:k}}
function beschluesse(){const B=beschlussBlock(ordner.profil&&ordner.profil.text);if(!B)return [];const out=[];let cur=null;
  for(let k=B.von+1;k<B.bis;k++){const m=B.L[k].replace(/\s+#.*$/,"").match(/^\s*(-\s+)?([A-Za-z_]\w*):\s*(.*)$/);if(!m)continue;
    if(m[1]){cur={};out.push(cur)}if(cur&&m[3]!=="")cur[m[2]]=beschlussWert(m[3])}
  return out}
const jgIn=(spec,j)=>[].concat(spec).join(",").split(/[,;]/).some(p=>{const m=p.trim().match(/^(\d+)\s*[-–]\s*(\d+)$/);return m?j>=+m[1]&&j<=+m[2]:p.trim()!==""&&+p.trim()===j});
function beschlussFuer(gruppeText,gid){const gt=gruppeText||"";const f=k=>((gt.match(new RegExp("^"+k+":\\s*(.+)$","m"))||[])[1]||"").trim();
  const j=+((f("jahrgang").match(/\d+/)||[])[0]||(String(gid).match(/^(\d{1,2})/)||[])[1]||0);
  const norm=s=>String(s||"").toLowerCase().replace(/\bnawi\b/g,"naturwissenschaften");
  const fach=norm(f("fach")),kurs=norm(f("kurs")+" "+f("fach")+" "+gid);if(!fach||!j)return null;
  const l=beschluesse().filter(b=>b.jahrgaenge!=null&&jgIn(b.jahrgaenge,j)&&[].concat(b.faecher||[]).some(x=>x&&fach.includes(norm(x)))&&(!b.kursart||kurs.includes(norm(b.kursart))));
  if(!l.length)return null;l.sort((a,b)=>(a.kursart?1:0)-(b.kursart?1:0));
  const r=Object.assign({},...l);r.ids=l.map(b=>b.id).filter(Boolean);r.kurs=f("kurs");return r}
/* Gewichtung mündlich zu schriftlich, der Reihe nach: eigene Wahl in der Notenübersicht (gew-<Lerngruppe>), aus LEB-online abgelesen (Konferenz-Mappe), Beschluss, Profil */
function gewichtung(b,gid,text){
  const h=gid?+store.get("gew-"+gid,0):0;if(h>0&&h<100)return {mu:h,sc:100-h,hand:true};
  const leb=gid&&window.saKonferenz&&saKonferenz.gewicht?saKonferenz.gewicht(gid,text):null;if(leb)return {mu:leb,sc:100-leb,leb:true};
  if(b&&b.gewichtung&&typeof b.gewichtung==="object"){const g=b.gewichtung;const a=Object.keys(g).find(k=>/m(ü|ue)ndlich/i.test(k));const mu=+g[a],sc=+g.schriftlich;
    if(a&&mu>=0&&sc>=0&&mu+sc>0)return {mu,sc,ausProfil:true,beschluss:b.gremium||"Konferenzbeschluss"}}
  let t=(ordner.profil&&ordner.profil.text)||"";const B=beschlussBlock(t);if(B)t=B.L.slice(0,B.von).concat(B.L.slice(B.bis)).join("\n");
  const m=t.match(/gewichtung:\s*\{([^}]*)\}/);let mu=50,sc=50;
  if(m){const a=m[1].match(/m(ü|ue)ndlich[a-z_]*:\s*(\d+)/i),c=m[1].match(/schriftlich:\s*(\d+)/i);if(a)mu=+a[2];if(c)sc=+c[1]}return {mu,sc,ausProfil:!!m,beschluss:b&&b.gremium?b.gremium:null,rahmen:b&&b.gewichtung_rahmen||null}}
const mittel=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
/* Änderungen in der Noteneinsicht: erst als Entwurf (localStorage noten-aend-<gruppe>), dann „Speichern“ schreibt in die Akten.
   Korrektur: alte Zeile bekommt Status „ersetzt <Datum>“, darunter eine neue Zeile mit Verweis. Streichen: Status „gestrichen <Datum>“. */
const heuteDE=()=>datumDE(heuteISO());
const statusSetzen=(z,s)=>z.replace(/\|[^|]*$/,"| "+s);
const ohnePipe=s=>String(s||"").replace(/\|/g,"/").replace(/\s+/g," ").trim();
function wertErsetzen(was,neu){const w=notenWert(was);return w?was.slice(0,w.i)+neu+was.slice(w.i+w.len):was+" "+neu}
function opsAnwenden(t,ops){const neu=new Set(),fehl=[];
  for(const o of ops){
    if(o.typ==="neu"){t=abschnittErgaenzen(t,"Leistungen",o.zeile);neu.add(o.zeile);continue}
    const L=t.split("\n");const i=L.indexOf(o.alt);if(i<0){fehl.push(o);continue}
    const st=statusSetzen(o.alt,o.status);L[i]=st;neu.add(st);if(o.zeile){L.splice(i+1,0,o.zeile);neu.add(o.zeile)}
    t=L.join("\n")}
  return {t,neu,fehl}}
function textPruefen(t,namen){if(!t)return "";if(nameVerdacht(t))return "Steht da ein Name? Bitte nur Kürzel verwenden.";
  const w=t.toLowerCase().split(/[^a-zäöüß]+/).filter(x=>x.length>2);
  for(const n of Object.values(namen||{}))for(const x of [n.vor,n.nach])if(x&&x.length>2&&w.includes(x.toLowerCase()))return `Da steht ein Name aus deiner Kürzelliste („${x}“). Bitte weglassen oder durch das Kürzel ersetzen.`;
  return ""}
const N_ARTEN=["Mitarbeit","Klausur","Test","Abfrage","Referat","Hausaufgabe","Protokoll","Sonstige Leistung"];
function neueZeile(art,nr,dat,wertTxt,bem){const quelle=`Quelle: Noteneinsicht, eingetragen ${heuteDE()}`;bem=ohnePipe(bem);
  const was=art==="Klausur"?`Klausur ${nr||1}: ${wertTxt}${bem?"; "+bem:""}`:`${art}: ${wertTxt}${bem?"; "+bem:""}`;
  return `- ${dat} | ${art==="Klausur"||art==="Test"?"Beleg":"Beobachtung"} | ${was} | ${quelle} | bestätigt`}
/* ---------- LEB-online: was kann übertragen werden ---------- */
function lebQuellen(daten,kaSp,kaVon,gilt){
  const q=[];const haeufig=a=>{const c={};a.forEach(x=>c[x]=(c[x]||0)+1);return Object.keys(c).sort((x,y)=>c[y]-c[x])[0]||heuteISO()};
  kaSp.forEach(key=>{const ds=daten.flatMap(d=>gilt(kaVon(d,key)).map(e=>e.d));if(ds.length)q.push({id:"ka:"+key,titel:`Klassenarbeit ${key.replace("Nr. ","")}`,art:2,datum:haeufig(ds),typ:"ka",key})});
  const te={};daten.forEach(d=>gilt(d.te).forEach(e=>{const lab=(e.was.split(":")[0]||"Test").trim();const id="te:"+e.d+"|"+lab;(te[id]=te[id]||{id,lab,d:e.d})}));
  Object.values(te).sort((a,b)=>a.d.localeCompare(b.d)).forEach(t=>q.push({id:t.id,titel:`${t.lab} vom ${datumDE(t.d)}`,art:/^(test|abfrage)/i.test(t.lab)?2:1,datum:t.d,typ:"te",lab:t.lab,d:t.d}));
  if(daten.some(d=>gilt(d.mmAlle||[]).length))q.push({id:"mm",titel:"Mündliche Note (Quartal)",art:1,typ:"mm"});
  return q}
function lebWerte(q,daten,ed){const w={};const ganz=v=>Math.min(6,Math.max(1,Math.round(v)));const gilt=x=>x.filter(e=>!e.alt);
  daten.forEach(d=>{let es=[];
    if(q.typ==="ka")es=gilt(d.ka).filter(e=>e.key===q.key);
    else if(q.typ==="te")es=gilt(d.te).filter(e=>e.d===q.d&&(e.was.split(":")[0]||"Test").trim()===q.lab);
    else es=gilt(d.mmAlle||[]).filter(e=>(!ed.von||e.d>=ed.von)&&(!ed.bis||e.d<=ed.bis));
    if(q.typ==="mm"){const fq=gilt(d.mq||[]).filter(e=>(!ed.von||e.d>=ed.von)&&(!ed.bis||e.d<=ed.bis));
      if(fq.length){const e=fq[fq.length-1];w[d.k]={note:ganz(e.v),genau:e.v,info:"Quartalsnote festgelegt"};return}}
    if(!es.length){if(q.typ==="mm"){const n=gilt(d.mmAlle||[]).length;if(n)w[d.k]={note:null,aussen:n,info:`keine Note im Zeitraum (${n} außerhalb)`}}return}
    if(q.typ==="mm"){const m=mittel(es.map(e=>e.v));w[d.k]={note:ganz(m),genau:m,info:`Ø ${komma(m,2)} aus ${es.length} ${es.length===1?"Note":"Noten"}`}}
    else{const e=es[es.length-1];w[d.k]={note:ganz(e.v),genau:e.v,info:e.was}}});
  return w}
/* Zeugnis nach LEB-online ohne Umweg über Claude (ab 0.49): Note aus dem Zeugnisvorschlag, AV/SV nach Pauls Regel aus der Akte.
   Note: x,5 zugunsten des Kindes. AV: Ausgangspunkt c; ab 3 Mitarbeitsnoten im Zeitraum: Ø bis 1,7 b, bis 3,4 c, 3,5–4,4 d, ab 4,5 e (a nur über Vermerke).
   SV: Ausgangspunkt c. Vermerke AV+/AV−/SV+/SV− verschieben um eine Stufe nur bei mindestens 3 gleichgerichteten Einträgen
   aus mindestens 2 Wochen und ohne gegenläufige Einträge (dann gekennzeichnet). Ergebnis nur mit Kürzeln in chrome.storage.local
   saLebZeugnis; der LEB-Kasten (leb-zusatz.js) ordnet über die Kürzelliste zu. Pädagogische Entscheidung und Speichern bleiben bei der Lehrkraft. */
const STUFEN="abcde";
function zgVorschlag(akteText,d,imZr){
  const gilt=x=>x.filter(e=>!e.alt);
  const z=d.z;const note=z==null?null:Math.min(6,Math.max(1,Math.ceil(z-0.5-1e-9)));
  const hinweise=[];if(z!=null&&Math.abs(z-Math.floor(z)-0.5)<=0.15)hinweise.push(`Grenzfall ${komma(z,2)}`);
  const mm=gilt(d.mm||[]).map(e=>e.v);const ms=mm.length?mittel(mm):null;
  // streng (Paul 8.12.): Ausgangspunkt c; b nur bei sehr guter Mitarbeit (Ø bis 1,7), a nie allein aus der Mitarbeit; Abweichung erst ab 3 Mitarbeitsnoten
  let av=2;if(ms!=null&&mm.length>=3)av=ms<=1.7?1:ms<3.5?2:ms<4.5?3:4;
  if(ms!=null&&mm.length<3)hinweise.push(`AV: nur ${mm.length} Mitarbeitsnote${mm.length===1?"":"n"}, Ausgangswert c`);
  let sv=2;const verm={AV:[],SV:[]};
  for(const zl of String(akteText||"").split("\n")){const t=zl.match(/^\s*-\s*(\d{4}-\d{2}-\d{2})\s*\|[^|]*\|\s*(AV|SV)([+\-−])/);if(!t||!imZr(t[1]))continue;if(/\|\s*(offen|verworfen|gestrichen)/i.test(zl))continue;verm[t[2]].push({d:t[1],r:t[3]==="+"?1:-1})}
  const woche=d0=>{const x=new Date(d0+"T12:00");x.setDate(x.getDate()-((x.getDay()+6)%7));return x.toISOString().slice(0,10)};
  const schieben=l=>{const p=l.filter(x=>x.r>0),n=l.filter(x=>x.r<0);const g=p.length&&!n.length?p:n.length&&!p.length?n:null;
    if(!g||g.length<3||new Set(g.map(x=>woche(x.d))).size<2)return 0;return g[0].r>0?-1:1};
  const sa=schieben(verm.AV),ss=schieben(verm.SV);
  if(sa){av=Math.min(4,Math.max(0,av+sa));hinweise.push(`AV verschoben wegen ${verm.AV.length} Vermerken, bitte prüfen`)}
  if(ss){sv=Math.min(4,Math.max(0,sv+ss));hinweise.push(`SV verschoben wegen ${verm.SV.length} Vermerken, bitte prüfen`)}
  if(ms==null&&!verm.AV.length)hinweise.push("AV: keine Mitarbeitsnote, Ausgangswert c");
  const info=`${z!=null?"Ø "+komma(z,2):"keine Noten"}${ms!=null?` · Mitarbeit Ø ${komma(ms,1)} (${mm.length})`:""}${verm.AV.length||verm.SV.length?` · Vermerke AV ${verm.AV.map(x=>x.r>0?"+":"−").join("")||"–"}, SV ${verm.SV.map(x=>x.r>0?"+":"−").join("")||"–"}`:""}`;
  return {note,av:STUFEN[av],sv:STUFEN[sv],info,hinweise};
}
/* AV/SV von Hand (ab 0.63): Pauls Wahl geht vor dem Vorschlag und bleibt je Lerngruppe und Halbjahr gemerkt (chrome.storage.local saZgAsv,
   nur Kürzel). Bewusst nicht in store: umzug.js schreibt dessen Werte in den Datenordner, dort gehören keine Bewertungen hin. */
const ASV_TEXT={a:"verdient besondere Anerkennung",b:"entspricht den Erwartungen in vollem Umfang",c:"entspricht den Erwartungen",d:"entspricht den Erwartungen mit Einschränkungen",e:"entspricht nicht den Erwartungen"};
const ZG_WAS={beides:"Note und AV/SV",note:"nur Note",asv:"nur AV/SV"};   // chrome.storage.local saZgWas, gemeinsam mit leb-zusatz.js
let zgKette=Promise.resolve();
async function zgHandLesen(gid,hj){const {saZgAsv}=await chrome.storage.local.get("saZgAsv");return (((saZgAsv||{})[gid]||{})[hj])||{}}
/* aendern(hand) verändert den gespeicherten Stand; nacheinander, damit schnelle Klicks sich nicht überschreiben */
function zgHandSchreiben(gid,hj,aendern){const p=zgKette.then(async()=>{const {saZgAsv}=await chrome.storage.local.get("saZgAsv");const a={...(saZgAsv||{})};
    const h=JSON.parse(JSON.stringify((a[gid]||{})[hj]||{}));const neu=aendern(h)||h;a[gid]={...(a[gid]||{}),[hj]:neu};await chrome.storage.local.set({saZgAsv:a});return neu});
  zgKette=p.catch(()=>{});return p}   // der Fehler selbst wird beim Aufrufer gemeldet
const zgHinweise=v=>v.hinweise.map(h=>`<span class="hinweis-warn">${esc(h)}</span>`).join("");
function zgMitHand(v,h){h=h||{};const o={...v,hand:[]};
  for(const f of ["av","sv"])if(h[f]&&STUFEN.includes(h[f])&&h[f]!==v[f]){o[f]=h[f];o.hand.push(f)}
  if(o.hand.length)o.hinweise=[...v.hinweise.filter(t=>!o.hand.some(f=>t.startsWith(f.toUpperCase()))),...o.hand.map(f=>`${f.toUpperCase()} von Hand: ${o[f]} (Vorschlag ${v[f]})`)];
  return o}
/* Für andere Teile der Startseite (z. B. „Was steht an?“): Notenübersicht mit vorgewähltem LEB-Panel öffnen */
window.saLebOeffnen=(gid,quelleId,o)=>{if(quelleId)store.set("leb-quelle-"+gid,quelleId);return zeigeNoten(gid,{leb:quelleId||store.get("leb-quelle-"+gid,null),sofort:!!(o&&o.sofort)})};
function lebMmBez(sj,von,bis){if(bis&&von===`${sj}-08-01`&&!(lebQuartal(sj,null,1)[1]===bis))return `mündlich bis ${datumDE(bis)}`;const n=[1,2,3,4].find(i=>lebQuartal(sj,null,i)[0]===von);return n?`mündlich ${n}. Quartal`:"mündlich"}
function lebQuartal(sj,datum,nr){const j=+sj,fq=window.saErkennung&&saErkennung.quartale?saErkennung.quartale(sj):null,b=fq||[[`${j}-08-01`,`${j}-10-31`],[`${j}-11-01`,`${j+1}-01-31`],[`${j+1}-02-01`,`${j+1}-04-30`],[`${j+1}-05-01`,`${j+1}-07-31`]];
  if(nr)return b[nr-1];return b.find(x=>datum>=x[0]&&datum<=x[1])||b[0]}
async function zeigeNoten(gidStart,opt){
  const slot=$("#panel-slot");const gruppen=ordner.gruppen.map(g=>g.id);if(!gruppen.length)return;
  let gid=gidStart&&gruppen.includes(gidStart)?gidStart:store.get("noten-gruppe",gruppen[0]);if(!gruppen.includes(gid))gid=gruppen[0];
  let sofortFertig=false,autoLauf=false;
  let namen={},ed=opt&&("leb" in opt)?{typ:"leb",q:opt.leb||null}:null,meldung="",skalaRueck=null,bearb=store.get("noten-bearbeiten",false),reg=[];
  const opsK=()=>"noten-aend-"+gid;const ops=()=>store.get(opsK(),[])||[];const opsSetzen=l=>store.set(opsK(),l.length?l:null);
  const zeichnen=async()=>{
    const g=ordner.gruppen.find(x=>x.id===gid);store.set("noten-gruppe",gid);
    try{if(window.chrome&&chrome.storage&&chrome.storage.local){const {saLebInAkte}=await chrome.storage.local.get("saLebInAkte");const u=(saLebInAkte||[]).filter(x=>x.gruppe===gid);
      if(u.length){const l=ops();let n=0;u.forEach(x=>x.liste.forEach(e=>{if(!/^[\w-]{1,20}$/.test(e.k)||!(e.note>=1&&e.note<=6))return;
          const zeile=`- ${x.datum} | Beobachtung | Quartalsnote (${ohnePipe(x.bez)}): Note ${e.note} | Quelle: aus LEB-online übernommen ${heuteDE()} | bestätigt`;
          if(!l.some(o=>o.typ==="neu"&&o.k===e.k&&o.zeile===zeile)){l.push({typ:"neu",k:e.k,zeile});n++}}));
        opsSetzen(l);await chrome.storage.local.set({saLebInAkte:(saLebInAkte||[]).filter(x=>x.gruppe!==gid)});
        if(n)meldung=`${n} bessere ${n===1?"Note":"Noten"} aus LEB-online als Quartalsnote vorgemerkt. Bitte prüfen und „In Akten speichern“ klicken.`}}}catch{}
    const modus=store.get("noten-modus","einzeln"),sort=store.get("noten-sort","kuerzel"),zr=store.get("noten-zeitraum","sj"),zeigN=store.get("akten-namen",false);
    if((zeigN||bearb||sort==="nachname"||sort==="vorname")&&!Object.keys(namen).length)namen=await namenLesen(gid);
    const skAuto=skalaStandard(gid,g.gruppeText),skWahl=store.get(`skala-${gid}`,null),np=skalaGruppe(gid,g.gruppeText)==="np";
    // LEB-online braucht ganze Noten 1–6: die Knöpfe richten sich nach dem Standard der Lerngruppe (Beschluss/Jahrgang), nicht nach der Anzeige
    const lebAus=skAuto==="np";
    const skSel=skWahl==="np"?"np":skWahl&&SKALEN[skWahl]?"note":"auto";
    const sj=(g.gruppeText.match(/^schuljahr:\s*(\d{4})/m)||[])[1]||String(new Date().getMonth()>=7?new Date().getFullYear():new Date().getFullYear()-1);
    const hj2=`${+sj+1}-02-01`;const imZr=d=>zr==="sj"?true:zr==="hj1"?d<hj2:d>=hj2;
    const BS=beschlussFuer(g.gruppeText,gid);const W=gewichtung(BS,gid,g.gruppeText),Wauto=W.hand?gewichtung(BS,null):W;if(W.hand&&window.saKonferenz&&saKonferenz.gewicht){const l=saKonferenz.gewicht(gid,g.gruppeText);if(l)Object.assign(Wauto,{mu:l,sc:100-l,leb:true})}
    const halbjahre=!!(BS&&BS.ganzjahr==="halbjahre_50_50"&&zr==="sj");
    const hjAkt=zr==="hj2"?2:zr==="hj1"?1:(heuteISO()>=hj2?2:1);const imHjAkt=d=>hjAkt===1?d<hj2:d>=hj2;
    const zeig=v=>v==null?"":np?String(Math.round(Math.max(0,Math.min(15,17-3*v)))):komma(v,1);
    const zeigGenau=v=>v==null?"":np?komma(Math.max(0,Math.min(15,17-3*v)),1):komma(v,2);
    const zeugnis=v=>v==null?"":np?String(Math.round(Math.max(0,Math.min(15,17-3*v))))+" P":String(Math.min(6,Math.max(1,Math.round(v))));
    const O=ops();const fehlAlle=[];let neuAlle=new Set();
    const daten=g.akten.map(a=>{const ap=opsAnwenden(a.text,O.filter(o=>o.k===a.kuerzel));ap.fehl.forEach(o=>fehlAlle.push(o));ap.neu.forEach(z=>neuAlle.add(z));
      const r=notenAusAkte(ap.t);const f=x=>x.filter(e=>imZr(e.d)).sort((p,q)=>p.d.localeCompare(q.d));
      const mm=f(r.mm),te=f(r.test),ka=f(r.ka);let n=0;ka.forEach(e=>{if(!e.alt)n++;e.key="Nr. "+(e.nr||(e.alt?n+1:n))});
      const gilt=x=>x.filter(e=>!e.alt);
      const rechne=(m1,t1,k1)=>{const mu=mittel([...gilt(m1),...gilt(t1)].map(e=>e.v)),sc=mittel(gilt(k1).map(e=>e.v));return {mu,sc,z:mu!=null&&sc!=null?(W.mu*mu+W.sc*sc)/(W.mu+W.sc):mu??sc}};
      let {mu,sc,z}=rechne(mm,te,ka);const r2=v=>v==null?null:Math.round(v*100)/100;
      // Beschluss „ganzjahr: halbjahre_50_50“: Jahreswert = Mittel der Halbjahreswerte (Kommazahlen, zwei Stellen)
      const h=(x,n)=>x.filter(e=>n===1?e.d<hj2:e.d>=hj2);const hjw=[1,2].map(n=>r2(rechne(h(mm,n),h(te,n),h(ka,n)).z));
      if(halbjahre){const v=hjw.filter(x=>x!=null);z=v.length?mittel(v):null}
      const nMu=gilt([...mm,...te]).filter(e=>imHjAkt(e.d)).length,nKa=gilt(ka).filter(e=>imHjAkt(e.d)).length;
      // fürs ganze Schuljahr, unabhängig vom gewählten Zeitraum (Noten-Abgleich)
      const imSj=x=>x.filter(e=>e.d>=`${sj}-08-01`&&e.d<`${+sj+1}-08-01`).sort((p,q)=>p.d.localeCompare(q.d));let m=0;const kaSj=imSj(r.ka).map(e=>{if(!e.alt)m++;return {...e,key:"Nr. "+(e.nr||(e.alt?m+1:m))}});
      return {k:a.kuerzel,mm,te,ka,mu,sc,z,hjw,nMu,nKa,mmAlle:r.mm,mq:r.mq,kaSj,teSj:imSj(r.test)}});
    // Kurswechsel nach Beschluss (E-/G-Kurs, Wert des aktuellen Halbjahres)
    const kw=BS&&BS.kurswechsel&&typeof BS.kurswechsel==="object"?BS.kurswechsel:null;const kursE=/\bE[- ]?Kurs|erweitert/i.test(BS&&BS.kurs||""),kursG=/\bG[- ]?Kurs|grund/i.test(BS&&BS.kurs||"");
    const wechsel=d=>{if(!kw)return null;const v=d.hjw[hjAkt-1];if(v==null)return null;
      if(kursE&&kw.e_nach_g_ab!=null&&v>=+kw.e_nach_g_ab)return {txt:"→ G",tip:`${hjAkt}. Halbjahr ${komma(v,2)}: laut Beschluss Wechsel in den G-Kurs (ab ${komma(+kw.e_nach_g_ab,1)}), nach jetzigem Stand`};
      if(kursG&&kw.g_nach_e_bis!=null&&v<=+kw.g_nach_e_bis)return {txt:"→ E möglich",tip:`${hjAkt}. Halbjahr ${komma(v,2)}: laut Beschluss darf in den E-Kurs gewechselt werden (bis ${komma(+kw.g_nach_e_bis,1)}), nach jetzigem Stand`};
      return null};
    // Klausur-Spalten: nach Nr., sonst nach Reihenfolge
    const kaSp=[];daten.forEach(d=>d.ka.forEach(e=>{if(!kaSp.includes(e.key))kaSp.push(e.key)}));
    kaSp.sort((a,b)=>a.localeCompare(b,"de",{numeric:true}));
    const kaVon=(d,key)=>d.ka.filter(e=>e.key===key);
    let reihe=sortiereKuerzel(daten.map(d=>d.k),namen,sort==="zeugnis"?"kuerzel":sort);
    if(sort==="zeugnis")reihe.sort((a,b)=>{const A=daten.find(d=>d.k===a).z,B=daten.find(d=>d.k===b).z;return (A??99)-(B??99)});
    const nameVon=k=>{const n=namen[k];return n?[n.nach,n.vor].filter(Boolean).join(", "):""};
    const wertAnz=x=>np&&x.roh!=null?komma(x.roh,1).replace(/,0$/,""):np?zeig(x.v):Math.abs(x.v*10-Math.round(x.v*10))<0.01&&[0,3,7].includes(Math.round(x.v*10)%10)?notenTendenz(x.v):komma(x.v,1);
    reg=[];
    const zellen=(e,k)=>e.map(x=>{const neu=neuAlle.has(x.z);const cls=`n-e${x.alt?" alt":""}${neu?" neu":""}`;
      const tip=esc(datumDE(x.d)+": "+x.was+(x.alt?" ("+x.status+")":"")+(neu?" (noch nicht gespeichert)":""));
      if(!bearb||(x.alt&&!neu))return `<span class="${cls}" title="${tip}">${esc(wertAnz(x))}</span>`;
      reg.push({k,x,neu});return `<button type="button" class="${cls}" data-c="${reg.length-1}" title="${tip}${neu?" – antippen zum Zurücknehmen":" – antippen zum Korrigieren oder Streichen"}">${esc(wertAnz(x))}</button>`}).join("");
    const gilt=x=>x.filter(e=>!e.alt);const hatTests=daten.some(x=>x.te.length);
    const zeilen=reihe.map(k=>{const d=daten.find(x=>x.k===k);
      return `<tr${ed&&ed.k===k?' class="n-akt"':""}><td class="m">${esc(k)}</td>${zeigN?`<td data-nm-g="${esc(gid)}" data-nm-k="${esc(k)}" title="Doppelklick: Namen ändern">${esc(nameVon(k))}</td>`:""}
        <td>${modus==="einzeln"||bearb?`<div class="n-liste">${zellen(d.mm,k)||'<span class="n-leer">–</span>'}</div>`:`<span class="n-anz">${gilt(d.mm).length} Noten</span>`}</td>
        ${hatTests?`<td><div class="n-liste">${zellen(d.te,k)}</div></td>`:""}
        <td class="m b">${zeigGenau(d.mu)}</td>
        ${kaSp.map(key=>`<td class="m">${zellen(kaVon(d,key),k)}</td>`).join("")}
        <td class="m b">${zeigGenau(d.sc)}</td>
        <td class="m z">${zeugnis(d.z)}${d.z!=null?`<small> (${zeigGenau(d.z)})</small>`:""}${halbjahre&&d.hjw.every(x=>x!=null)?`<small title="Halbjahreswerte"> HJ ${d.hjw.map(x=>zeigGenau(x)).join(" / ")}</small>`:""}${(w=>w?` <span class="n-wechsel" title="${esc(w.tip)}">${esc(w.txt)}</span>`:"")(wechsel(d))}</td>${bearb?`<td><button type="button" class="btn ghost small n-plus" data-k="${esc(k)}" aria-label="Neue Note für ${esc(k)}" title="Neue Note für ${esc(k)}">+ Note</button></td>`:""}</tr>`});
    const zeilenHTML=reihe.length?zeilen.join(""):"";
    const beschlussHinweis=()=>{if(!BS)return "";const t=[];const hjName=`${hjAkt}. Halbjahr`;
      const minMu=+BS.muendlich_min_je_hj||0,minKa=+(BS.klassenarbeiten_je_hj||BS.klausuren_je_hj)||0;
      if(minMu||minKa){const wenig=daten.filter(d=>minMu&&d.nMu<minMu).map(d=>d.k);const maxKa=Math.max(0,...daten.map(d=>d.nKa));
        t.push(`Je Halbjahr ${[minMu?`mindestens ${minMu} mündliche/fachspezifische Noten`:"",minKa?`${minKa} ${BS.klausuren_je_hj?(minKa===1?"Klausur":"Klausuren"):(minKa===1?"Klassenarbeit":"Klassenarbeiten")}`:""].filter(Boolean).join(" und ")}. Im ${hjName} bisher: ${minKa?`${maxKa} von ${minKa} ${BS.klausuren_je_hj?"Klausuren":"Klassenarbeiten"}`:""}${minKa&&minMu?"; ":""}${minMu?(wenig.length?`${wenig.length} ${wenig.length===1?"Kind hat":"Kinder haben"} weniger als ${minMu} mündliche Noten (${esc(wenig.join(", "))})`:"alle haben genug mündliche Noten"):""}.`)}
      if(halbjahre)t.push("Jahresnote = Mittel der beiden Halbjahreswerte (je mit zwei Nachkommastellen).");
      const ws=reihe.map(k=>[k,wechsel(daten.find(x=>x.k===k))]).filter(x=>x[1]);
      if(kw&&(kursE||kursG))t.push(ws.length?`Kurswechsel nach jetzigem Stand: ${ws.map(([k,w])=>esc(k)+" "+esc(w.txt)).join(", ")}.`:`Kurswechsel: nach jetzigem Stand niemand an der Grenze (E-Kurs ab ${komma(+kw.e_nach_g_ab,1)} in G, G-Kurs bis ${komma(+kw.g_nach_e_bis,1)} in E).`);
      if(W.rahmen&&W.rahmen.schriftlich_min!=null){const s=100*W.sc/(W.mu+W.sc);if(s<+W.rahmen.schriftlich_min-0.5||s>+W.rahmen.schriftlich_max+0.5)t.push(`<strong>Achtung:</strong> Der schriftliche Anteil (${Math.round(s)} %) liegt außerhalb des Rahmens im Beschluss (${W.rahmen.schriftlich_min}–${W.rahmen.schriftlich_max} %).`)}
      return `<div class="note n-beschluss"><strong>${esc(BS.gremium||"Konferenzbeschluss")}</strong>${BS.ids&&BS.ids.length?` (${esc(BS.ids.join(", "))})`:""}: ${t.join(" ")||"Gewichtung und Skala nach Beschluss."}</div>`};
    const ds=a=>{const v=a.filter(x=>x!=null);return v.length?zeigGenau(mittel(v)):""};
    const naechsteNr=Math.max(0,...daten.flatMap(d=>gilt(d.ka).map(e=>e.nr||0)),kaSp.length)+1;
    const wertHinweis=np?"Punkte 0–15":"Note 1–6, z. B. 2- oder 2,3";
    const artSel=(id,a)=>`<select id="${id}">${N_ARTEN.map(x=>`<option${x===a?" selected":""}>${x}</option>`).join("")}</select>`;
    // Eingabebereich
    let edHTML="";
    if(ed&&ed.typ==="chip"){const c=ed.r;const x=c.x;
      edHTML=c.neu?`<div class="n-edit"><strong>${esc(c.k)}</strong> · ${esc(datumDE(x.d))}: „${esc(x.was)}“ ist eine noch nicht gespeicherte Änderung.<div class="actions"><button class="btn ghost small" id="ne-zurueck">Änderung zurücknehmen</button><button class="btn ghost small" id="ne-zu">Abbrechen</button></div></div>`
      :`<div class="n-edit"><div><strong>${esc(c.k)}</strong> · ${esc(datumDE(x.d))}: „${esc(x.was)}“</div>
        <div class="n-felder"><label>Richtige ${np?"Punktzahl":"Note"} <input id="ne-wert" placeholder="${wertHinweis}" autocomplete="off" inputmode="decimal"></label><label>Grund (optional) <input id="ne-grund" placeholder="z. B. Rechenfehler bei der Punktsumme" autocomplete="off"></label></div>
        <div class="actions"><button class="btn primary small" id="ne-korr">Korrigieren</button><button class="btn ghost small" id="ne-streich">Streichen</button><button class="btn ghost small" id="ne-zu">Abbrechen</button></div>
        <p class="note">Die alte Note bleibt in der Akte stehen, durchgestrichen mit „ersetzt“ bzw. „gestrichen“ und Datum. Die korrigierte Note behält das Datum der alten und bekommt einen Verweis.</p></div>`}
    else if(ed&&ed.typ==="neu"){const a=store.get("noten-neu-art","Mitarbeit");
      edHTML=`<div class="n-edit"><div><strong>Neue Note für ${esc(ed.k)}</strong>${zeigN&&nameVon(ed.k)?` · ${esc(nameVon(ed.k))}`:""}</div>
        <div class="n-felder"><label>Art ${artSel("ne-art",a)}</label><label class="ne-nr"${a==="Klausur"?"":" hidden"}>Nr. <input id="ne-nr" type="number" min="1" max="20" value="${naechsteNr-1||1}"></label><label>Datum <input id="ne-dat" type="date" value="${heuteISO()}"></label><label>${np?"Punkte":"Note"} <input id="ne-wert" placeholder="${wertHinweis}" autocomplete="off" inputmode="decimal"></label><label>Bemerkung (optional) <input id="ne-bem" placeholder="z. B. Thema, keine Namen" autocomplete="off"></label></div>
        <div class="actions"><button class="btn primary small" id="ne-add">Hinzufügen</button><button class="btn ghost small" id="ne-zu">Abbrechen</button></div></div>`}
    else if(ed&&ed.typ==="alle"){const a=ed.art||"Klausur";
      edHTML=`<div class="n-edit"><div><strong>Noten für alle eintragen</strong> (z. B. eine Klausur oder einen Test). Leere Felder werden übersprungen, Enter springt zum nächsten Kind.</div>
        <div class="n-felder"><label>Art ${artSel("na-art",a)}</label><label class="ne-nr"${a==="Klausur"?"":" hidden"}>Nr. <input id="na-nr" type="number" min="1" max="20" value="${ed.nr||naechsteNr}"></label><label>Datum <input id="na-dat" type="date" value="${ed.dat||heuteISO()}"></label><label>Bemerkung für alle (optional) <input id="na-bem" value="${esc(ed.bem||"")}" placeholder="z. B. Thema" autocomplete="off"></label></div>
        <div class="n-alle">${reihe.map(k=>`<label><span class="m">${esc(k)}</span>${zeigN&&nameVon(k)?`<span class="n-nm">${esc(nameVon(k))}</span>`:""}<input class="na-w" data-k="${esc(k)}" value="${esc((ed.w||{})[k]||"")}" placeholder="${np?"0–15":"1–6"}" autocomplete="off" inputmode="decimal"></label>`).join("")}</div>
        <div class="actions"><button class="btn primary small" id="na-ok">Übernehmen</button><button class="btn ghost small" id="ne-zu">Abbrechen</button></div></div>`}
    // Nach LEB-online: Quelle wählen, Vorschau, Paket für den Helfer bereitlegen
    const lebQ=lebQuellen(daten,kaSp,kaVon,gilt);
    let lebStand=null,lebDa=false;try{if(window.chrome&&chrome.storage&&chrome.storage.local){const c=await chrome.storage.local.get(["saLebStand","saLebOrigin"]);lebDa=!!c.saLebOrigin;lebStand=window.saNotenAbgleich?saNotenAbgleich.standFinden(c.saLebStand,gid,g.akten.map(a=>a.kuerzel)):(c.saLebStand||{})[gid]||null}}catch{}   // ohne Helfer-Speicher gibt es keinen Stand aus LEB-online
    const bzN=t=>String(t||"").toLowerCase().replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss").replace(/(muendlich bis) \d{1,2}\.\d{1,2}\.\d{4}/,"$1").replace(/klausur|klassenarbeit|\bka\b/g,"ka").replace(/\b(nr|nummer)\b/g,"").replace(/[^a-z0-9]+/g," ").trim();
    const inLeb=q=>{if(!lebStand)return null;const b=q.id==="mm"?null:bzN(q.titel);return b?lebStand.liste.find(e=>bzN(e.bez)===b)||null:null};
    const lebStandHTML=lebStand&&lebStand.liste.length?`<div class="note n-lebstand"><strong>In LEB-online eingetragen</strong> (Stand ${esc(new Date(lebStand.zeit).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Berlin"}))}): ${lebStand.liste.map(e=>`${esc(e.bez||"ohne Bezeichnung")}${e.datum?" ("+esc(e.datum)+")":""}${e.von!=null?` · ${e.noten}/${e.von} Noten`:""}`).join(" · ")}</div>`:"";
    // Noten-Abgleich (ab 0.65): nur die Abweichungen zwischen Akten und LEB-online, siehe noten-abgleich.js
    const datenSj=daten.map(d=>({k:d.k,mmAlle:d.mmAlle,mq:d.mq,ka:d.kaSj,te:d.teSj})),kaVonSj=(d,key)=>d.ka.filter(e=>e.key===key);
    const abgl=!lebAus&&window.saNotenAbgleich&&!ed?{gid,stand:lebStand,quellen:lebQuellen(datenSj,[...new Set(datenSj.flatMap(d=>d.ka.map(e=>e.key)))].sort((a,b)=>a.localeCompare(b,"de",{numeric:true})),kaVonSj,gilt),daten:datenSj,sj,reihe,hand:store.get("leb-zuord-"+gid,{})||{},offen:store.get("leb-abgleich-auf",null),name:zeigN?nameVon:null,
      nach:x=>{if(!lebQ.some(q=>q.id===x.q)){store.set("noten-zeitraum","sj");meldung="Zeitraum steht jetzt auf „Schuljahr“, weil diese Leistung sonst nicht dabei ist."}ed={typ:"leb",...x};zeichnen()},neu:()=>zeichnen(),sagen:(t,f)=>{const m=$("#n-guard");m.hidden=false;m.classList.toggle("ok",!f);m.textContent=t}}:null;
    const abglHTML=!abgl?"":lebStand&&lebStand.liste.length?saNotenAbgleich.html(abgl):lebDa&&datenSj.some(d=>d.mmAlle.length||d.te.length||d.ka.length)?`<p class="note n-abgl-leer">Abgleich mit LEB-online: Für diese Lerngruppe gibt es noch keinen Stand. Öffne dort einmal die Leistungsüberprüfungen, dann stehen hier nur noch die Abweichungen. <button type="button" class="btn ghost small" id="na-erst">In LEB-online öffnen</button></p>`:"";
    if(ed&&ed.typ==="zg"){
      const vs={};daten.forEach(d=>{const a=g.akten.find(x=>x.kuerzel===d.k);vs[d.k]=zgVorschlag(a?a.text:"",d,imZr)});ed.vs=vs;ed.hj=`${sj}-${hjAkt}`;
      try{ed.hand=await zgHandLesen(gid,ed.hj);const c=await chrome.storage.local.get(["saLebZeugnis","saZgWas"]);ed.bereit=(c.saLebZeugnis||{}).eintraege||{};ed.was=ZG_WAS[c.saZgWas]?c.saZgWas:"beides"}catch{ed.hand=ed.hand||{};ed.bereit={};ed.was=ed.was||"beides"}   // ohne Helfer-Speicher: Fehler erscheint beim Ändern und Bereitlegen
      const wahl=(k,f)=>{const v=vs[k],w=zgMitHand(v,ed.hand[k]);return `<select class="zg-w${w.hand.includes(f)?" an":""}" data-k="${esc(k)}" data-f="${f}" aria-label="${f.toUpperCase()} für ${esc(k)}" title="Vorschlag: ${v[f]}">${[...STUFEN].map(x=>`<option value="${x}" title="${ASV_TEXT[x]}"${x===w[f]?" selected":""}>${x}</option>`).join("")}</select>`};
      edHTML=`<div class="n-edit"><div><strong>Zeugnis nach LEB-online</strong> · ${esc(gid)} · Zeitraum: ${zr==="sj"?"Schuljahr":zr==="hj1"?"1. Halbjahr":"2. Halbjahr"}</div>
        <p class="note">Ohne KI: Note aus dem Zeugnisvorschlag (x,5 zugunsten des Kindes), AV aus den Mitarbeitsnoten (Ausgangspunkt c, b erst ab Ø 1,7 und mindestens 3 Mitarbeitsnoten), SV Ausgangspunkt c; Vermerke AV+/AV−/SV+/SV− verschieben nur bei mindestens 3 gleichgerichteten aus mehreren Wochen. Grenzfälle und Verschiebungen sind markiert. Für Bemerkungen und Begründungen bei Notensprüngen bleibt die Kachel „Zeugnisnoten für LEB-online“.</p>
        <p class="note"><strong>AV und SV kannst du hier ändern.</strong> Deine Wahl geht vor dem Vorschlag und bleibt für dieses Halbjahr auf diesem PC gemerkt. ${[...STUFEN].map(x=>`<b>${x}</b> ${ASV_TEXT[x]}`).join(" · ")}.</p>
        <div class="r-tab-wrap zg-wrap"><table class="r-tab n-tab zg-tab"><thead><tr><th>Kürzel</th>${zeigN?"<th>Name (nur hier)</th>":""}<th>Note</th><th>AV</th><th>SV</th><th>aus</th><th>bitte ansehen</th></tr></thead><tbody>${reihe.map(k=>{const v=vs[k];return `<tr><td class="m">${esc(k)}</td>${zeigN?`<td class="zg-n">${esc(nameVon(k))}</td>`:""}<td class="m">${v.note??"–"}</td><td>${wahl(k,"av")}</td><td>${wahl(k,"sv")}</td><td class="note">${esc(v.info)}</td><td class="zg-h" data-k="${esc(k)}">${zgHinweise(zgMitHand(v,ed.hand[k]))}</td></tr>`}).join("")}</tbody></table></div>
        <div class="n-felder"><label>In LEB-online eintragen <select id="zg-was" title="Gilt auch im Kasten in LEB-online und lässt sich dort noch ändern">${Object.entries(ZG_WAS).map(([v,t])=>`<option value="${v}"${v===ed.was?" selected":""}>${t}</option>`).join("")}</select></label></div>
        <div class="actions"><button class="btn primary small" id="zg-ok">Für LEB-online bereitlegen</button><button class="btn ghost small" id="zg-std" title="Setzt AV und SV bei allen Kindern dieser Lerngruppe auf den Vorschlag zurück" hidden></button><button class="btn ghost small" id="zg-rueck" hidden>Rückgängig</button><button class="btn ghost small" id="ne-zu" title="Deine Änderungen an AV und SV bleiben gemerkt">Schließen</button></div>
        <p class="zg-status" id="zg-toast" role="status"></p>
        <p class="note">Danach in LEB-online Zeugnisse › Bewerten › Noteneingabe des Fachs öffnen: Der Kasten des Helfers zeigt die Vorschläge, „Ins Formular füllen“ trägt sie ein. Steht dort schon eine andere Stufe, setze im Kasten das Häkchen bei „Ersetzen“. Speichern klickst du selbst. Gespeichert wird im Helfer nur mit Kürzeln.</p></div>`}
    if(ed&&ed.typ==="leb"){const q=lebQ.find(x=>x.id===ed.q)||lebQ.find(x=>x.id==="mm")||lebQ[0];ed.q=q?q.id:null;
      if(q){if(ed.art==null)ed.art=q.art;if(q.id==="mm"&&!ed.von){const v=lebQuartal(sj,heuteISO());ed.von=v[0];ed.bis=v[1]}if(ed.bez==null)ed.bez=q.id==="mm"?lebMmBez(sj,ed.von):q.titel}
      const werte=q?lebWerte(q,daten,ed):{};
      const quartale=[1,2,3,4].map(n=>{const v=lebQuartal(sj,null,n);return `<option value="${v[0]}|${v[1]}"${ed.von===v[0]&&ed.bis===v[1]?" selected":""}>${n}. Quartal (${datumDE(v[0])}–${datumDE(v[1])})</option>`}).join("");
      edHTML=`<div class="n-edit"><div><strong>Nach LEB-online übertragen</strong> · ${esc(gid)}</div>
        ${lebQ.length?`<div class="n-felder"><label>Was <select id="lb-q">${lebQ.map(x=>`<option value="${esc(x.id)}"${x.id===ed.q?" selected":""}>${esc(x.titel)}${inLeb(x)?" (schon in LEB)":""}</option>`).join("")}</select></label>
        <label>Leistungsart in LEB <select id="lb-art"><option value="1"${+ed.art===1?" selected":""}>mündlich/fachspezifisch</option><option value="2"${+ed.art===2?" selected":""}>schriftlich</option></select></label>
        <label>Bezeichnung <input id="lb-bez" value="${esc(ed.bez||"")}" autocomplete="off"></label>
        ${q&&q.id==="mm"?`<label>Zeitraum <select id="lb-quartal"><option value="">eigener Zeitraum</option><option value="${sj}-08-01|${heuteISO()}"${ed.von===`${sj}-08-01`&&ed.bis===heuteISO()?" selected":""}>Schuljahresbeginn bis heute</option>${quartale}</select></label><label>von <input id="lb-von" type="date" value="${esc(ed.von)}"></label><label>bis <input id="lb-bis" type="date" value="${esc(ed.bis)}"></label>`:""}</div>
        ${(()=>{if(!lebStand||!q)return "";const b=bzN(ed.bez||q.titel);const e=lebStand.liste.find(x=>bzN(x.bez)===b);
          return e?`<p class="note"><strong>„${esc(e.bez)}“ steht schon in LEB-online</strong>${e.datum?" ("+esc(e.datum)+")":""}${e.von!=null?`, ${e.noten} von ${e.von} Noten eingetragen`:""}. Der Helfer legt dann nichts neu an, sondern füllt nur fehlende Noten und zeigt Abweichungen.</p>`:""})()}
        ${(()=>{const ohne=reihe.filter(k=>!(werte[k]&&werte[k].note!=null));if(!ohne.length||!q)return "";const aus=ohne.filter(k=>werte[k]&&werte[k].aussen);
          return `<p class="hinweis-warn"><strong>${ohne.length} von ${reihe.length} Kindern haben bei „${esc(q.titel)}“ keine Note</strong> (${esc(ohne.join(", "))}). Sie bleiben in LEB-online leer.${aus.length?` ${aus.length} davon haben Mitarbeitsnoten außerhalb des Zeitraums: Zeitraum prüfen.`:q.id!=="mm"&&lebQ.some(x=>x.id==="mm")?" Für die Mitarbeitsnote oben bei „Was“ die mündliche Note wählen.":""}</p>`})()}
        <div class="r-tab-wrap"><table class="r-tab n-tab"><thead><tr><th>Kürzel</th>${zeigN?"<th>Name (nur hier)</th>":""}<th>Note für LEB</th><th>aus</th></tr></thead><tbody>${reihe.map(k=>{const w=werte[k];return `<tr><td class="m">${esc(k)}</td>${zeigN?`<td>${esc(nameVon(k))}</td>`:""}<td class="m b">${w&&w.note!=null?w.note:"–"}</td><td>${w?esc(w.info):""}</td></tr>`}).join("")}</tbody></table></div>
        <div class="actions"><button class="btn primary small" id="lb-direkt" title="Legt die Noten bereit und öffnet LEB-online gleich bei dieser Klasse bzw. diesem Kurs">Direkt in LEB-online</button><button class="btn ghost small" id="lb-ok">Nur bereitlegen</button><button class="btn ghost small" id="ne-zu">Abbrechen</button></div>
        <p class="note">Ganze Noten 1–6 (gerundet wie der Zeugnisvorschlag). Der Helfer bekommt die Noten zusammen mit den Namen aus deiner Kürzelliste, nur in diesem Browser und höchstens 12 Stunden. Dann in LEB-online unter Noten PLUS die Leistungsüberprüfung anlegen (der Helfer füllt vor) und „Bewerten“ öffnen: Der Helfer-Kasten oben rechts trägt die Noten ein. „Speichern“ klickst du selbst.</p>`
        :`<p>In dieser Lerngruppe gibt es noch keine Noten.</p><div class="actions"><button class="btn ghost small" id="ne-zu">Abbrechen</button></div>`}</div>`}
    const aendHTML=O.length?`<div class="n-aend"><div><strong>${O.length} ${O.length===1?"Änderung":"Änderungen"} noch nicht gespeichert</strong> (bleiben in diesem Browser, bis du speicherst oder verwirfst)</div>
        <div class="n-aend-l">${O.map((o,i)=>`<span class="r-chip${fehlAlle.includes(o)?" fehl":""}"><span class="r-chip-w">${esc(o.k)}: ${esc(o.info)}${fehlAlle.includes(o)?" (Eintrag nicht mehr gefunden)":""}</span><button class="r-chip-x" data-o="${i}" aria-label="Änderung zurücknehmen" title="Zurücknehmen">✕</button></span>`).join("")}</div>
        <div class="actions"><button class="btn primary small" id="n-save">In Akten speichern</button><button class="btn ghost small" id="n-verw">Alle verwerfen</button><span class="toast" id="n-toast" role="status"></span></div></div>`:"";
    slot.innerHTML=`<div class="panel" role="region" aria-label="Notenübersicht"><div class="p-kopf"><h4>Notenübersicht</h4><span class="sp"></span><button class="btn ghost small" id="n-close">Schließen</button></div>
      <div class="n-steuer">
        <label class="r-skala">Lerngruppe <select id="n-gruppe">${gruppen.map(x=>`<option${x===gid?" selected":""}>${esc(x)}</option>`).join("")}</select></label>
        <label class="r-skala" title="In welcher Skala Noten und Schnitte dieser Lerngruppe erscheinen und eingetippt werden. Gilt auch für die Live-Beobachtung. Gespeicherte Noten bleiben unverändert, sie werden nur umgerechnet angezeigt.">Skala <select id="n-skala"><option value="auto"${skSel==="auto"?" selected":""}>Automatisch: ${skAuto==="np"?"Punkte 0–15":"Noten 1–6"} (${esc(skalaHerkunft(gid,g.gruppeText))})</option><option value="note"${skSel==="note"?" selected":""}>Noten 1–6</option><option value="np"${skSel==="np"?" selected":""}>Punkte 0–15</option></select> <span class="n-info" aria-hidden="true">ⓘ</span></label>
        <label class="r-skala" title="Wie viel Prozent mündliche und schriftliche Leistungen im Zeugnisvorschlag dieser Lerngruppe zählen. Sollte zu LEB-online passen, dort steht die Gewichtung je Kurs.">Gewichtung <select id="n-gew"><option value="auto"${W.hand?"":" selected"}>Automatisch: ${Wauto.mu}:${Wauto.sc} (${Wauto.leb?"wie in LEB-online":Wauto.beschluss&&BS&&BS.gewichtung?"laut "+esc(Wauto.beschluss):Wauto.ausProfil?"aus dem Profil":"Standard"})</option>${[...new Set([70,60,50,40,...(W.hand?[W.mu]:[])])].sort((a,b)=>b-a).map(p=>`<option value="${p}"${W.hand&&W.mu===p?" selected":""}>${p} % mündlich, ${100-p} % schriftlich</option>`).join("")}</select> <span class="n-info" aria-hidden="true">ⓘ</span></label>
        <label class="r-skala">Mitarbeit <select id="n-modus"><option value="einzeln"${modus==="einzeln"?" selected":""}>Einzelnoten</option><option value="summe"${modus==="summe"?" selected":""}>nur zusammengerechnet</option></select></label>
        <label class="r-skala">Zeitraum <select id="n-zr"><option value="sj"${zr==="sj"?" selected":""}>Schuljahr ${sj}/${String(+sj+1).slice(2)}</option><option value="hj1"${zr==="hj1"?" selected":""}>1. Halbjahr</option><option value="hj2"${zr==="hj2"?" selected":""}>2. Halbjahr</option></select></label>
        <label class="r-skala">Sortieren <select id="n-sort">${[...SORT_OPT,["zeugnis","Zeugnisnote"]].map(([k,v])=>`<option value="${k}"${sort===k?" selected":""}>${v}</option>`).join("")}</select></label>
        <button class="btn ghost small" id="n-namen" aria-pressed="${zeigN}">${zeigN?"Namen ausblenden":"Namen einblenden"}</button>
        <button class="btn ${bearb?"primary":"ghost"} small" id="n-bearb" aria-pressed="${bearb}" title="Noten eintragen, korrigieren oder streichen">${bearb?"Bearbeiten beenden":"Noten bearbeiten"}</button>
        ${bearb?`<button class="btn ghost small" id="n-alle">Für alle eintragen</button>`:""}
        ${lebAus?"":`<button class="btn ${ed&&ed.typ==="zg"?"primary":"ghost"} small" id="n-zg" title="Zeugnisnote, AV und SV aus den Akten für die LEB-Noteneingabe bereitlegen">Zeugnis nach LEB</button>`}
        ${lebAus?"":`<button class="btn ${ed&&ed.typ==="leb"?"primary":"ghost"} small" id="n-leb" title="Noten für LEB-online bereitlegen; der Helfer trägt sie dort ein">Nach LEB-online</button>`}
        <button class="btn ghost small" id="n-druck">Drucken</button>
      </div>
      ${abgl&&lebStand?"":lebStandHTML}${abglHTML}
      ${meldung?`<div class="guard" id="n-guard">${esc(meldung)}</div>`:`<div class="guard" id="n-guard" hidden></div>`}
      ${aendHTML}${edHTML}${beschlussHinweis()}
      <div class="r-tab-wrap"><table class="r-tab n-tab"><thead><tr><th>Kürzel</th>${zeigN?"<th>Name (nur hier)</th>":""}<th>Mitarbeit</th>${hatTests?"<th>Tests/sonst.</th>":""}<th>Ø mündl./sonst.</th>${kaSp.map(x=>`<th>Klausur ${esc(x)}</th>`).join("")}<th>Ø schriftl.</th><th>Zeugnis (Vorschlag)</th>${bearb?"<th></th>":""}</tr></thead>
      <tbody>${zeilenHTML||`<tr><td colspan="9">Keine Akten in dieser Lerngruppe.</td></tr>`}</tbody>
      <tfoot><tr><td>Ø Gruppe</td>${zeigN?"<td></td>":""}<td></td>${hatTests?"<td></td>":""}<td class="m">${ds(daten.map(d=>d.mu))}</td>${kaSp.map(key=>`<td class="m">${ds(daten.flatMap(d=>gilt(kaVon(d,key)).map(e=>e.v)))}</td>`).join("")}<td class="m">${ds(daten.map(d=>d.sc))}</td><td class="m">${ds(daten.map(d=>d.z))}</td>${bearb?"<td></td>":""}</tr></tfoot></table></div>
      <p class="note">${np?"Notenpunkte 0–15":"Noten 1–6"}${skSel==="auto"?"":" (eigene Wahl, oben bei „Skala“ änderbar)"} · Gewichtung mündlich/sonstige ${W.mu} % zu schriftlich ${W.sc} %${W.hand?" (eigene Wahl, oben bei „Gewichtung“ änderbar)":W.leb?" (wie in LEB-online, abgelesen in der Konferenz-Mappe)":W.beschluss&&BS&&BS.gewichtung?` (Beschluss: ${esc(W.beschluss)})`:W.ausProfil?` (aus deinem Profil${W.beschluss?`, im Rahmen des Beschlusses (${esc(W.beschluss)})`:""})`:" (Standard, im Profil unter bewertung.gewichtung einstellbar)"}. Mitarbeit aus der Live-Beobachtung und aus übernommenen Notenlisten. Symbole zählen als ++ = 1, + = 2, o = 3, − = 4, −− = 5. ${np?"Noten werden mit 17 − 3 × Note in Punkte umgerechnet. ":"Punkte werden mit (17 − Punkte) / 3 in Noten umgerechnet. "}${hatTests?"Tests und sonstige Noten (Abfrage, Referat …) zählen wie eine Mitarbeitsnote zu „mündlich/sonstige“. ":""}Fährst du mit der Maus über eine Note, siehst du Datum und Eintrag. Durchgestrichene Noten wurden korrigiert oder gestrichen und zählen nicht mehr. Der Zeugnisvorschlag ist rein rechnerisch, die pädagogische Entscheidung bleibt bei dir. Mit „Noten bearbeiten“ kannst du Noten antippen und korrigieren oder streichen und mit „+ Note“ neue eintragen. Erst „In Akten speichern“ schreibt sie in die Akten.</p></div>`;
    meldung="";
    const fehler=t=>{const g=$("#n-guard");g.hidden=false;g.textContent=t};
    const opDazu=o=>{const l=ops();l.push(o);opsSetzen(l);ed=null;zeichnen()};
    $("#n-close").addEventListener("click",()=>slot.innerHTML="");
    if(abgl){saNotenAbgleich.verdrahten(slot,abgl);if($("#na-erst"))$("#na-erst").addEventListener("click",()=>saNotenAbgleich.oeffnen(abgl))}
    if(window.saNotenAbgleich)saNotenAbgleich.beiNeu(()=>{if(!ed&&slot.querySelector("#n-gruppe"))zeichnen()});
    $("#n-gruppe").addEventListener("change",e=>{gid=e.target.value;namen={};ed=null;zeichnen()});
    $("#n-skala").addEventListener("change",e=>{const v=e.target.value,vorher=store.get(`skala-${gid}`,null);
      if(v==="auto")localStorage.removeItem("sa-skala-"+gid);else store.set(`skala-${gid}`,v);
      meldung=`Skala für ${gid}: ${v==="np"?"Punkte 0–15":v==="note"?"Noten 1–6":"wieder automatisch"}. Gilt auch für die Live-Beobachtung; gespeicherte Noten bleiben, wie sie sind.`;
      skalaRueck={gid,vorher};zeichnen()});
    if(skalaRueck&&skalaRueck.gid===gid&&$("#n-guard")&&!$("#n-guard").hidden){const b=document.createElement("button");b.type="button";b.className="btn ghost small";b.textContent="Rückgängig";b.style.marginLeft="8px";
      b.addEventListener("click",()=>{const r=skalaRueck;skalaRueck=null;if(r.vorher)store.set(`skala-${r.gid}`,r.vorher);else localStorage.removeItem("sa-skala-"+r.gid);zeichnen()});$("#n-guard").append(b)}
    skalaRueck=null;
    $("#n-gew").addEventListener("change",e=>{const v=e.target.value;if(v==="auto")localStorage.removeItem("sa-gew-"+gid);else store.set("gew-"+gid,+v);
      meldung=`Gewichtung für ${gid}: ${v==="auto"?"wieder automatisch":`${v} % mündlich, ${100-v} % schriftlich`}. Die Noten selbst bleiben, nur der Zeugnisvorschlag rechnet neu.`;zeichnen()});
    $("#n-modus").addEventListener("change",e=>{store.set("noten-modus",e.target.value);zeichnen()});
    $("#n-zr").addEventListener("change",e=>{store.set("noten-zeitraum",e.target.value);zeichnen()});
    $("#n-sort").addEventListener("change",e=>{store.set("noten-sort",e.target.value);zeichnen()});
    $("#n-namen").addEventListener("click",()=>{store.set("akten-namen",!store.get("akten-namen",false));zeichnen()});
    $("#n-bearb").addEventListener("click",()=>{bearb=!bearb;store.set("noten-bearbeiten",bearb);ed=null;zeichnen()});
    if($("#n-zg"))$("#n-zg").addEventListener("click",()=>{ed=ed&&ed.typ==="zg"?null:{typ:"zg"};zeichnen()});
    if($("#zg-ok")){
      const E=ed,st=$("#zg-toast"),std=$("#zg-std"),rueck=$("#zg-rueck");let vorher=null,sicher=null;
      const jetzt=()=>new Date().toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"});
      const sagen=(t,fehler,warn)=>{st.textContent=t;st.classList.toggle("fehler",!!fehler);st.classList.toggle("warn",!!warn)};
      const fertig=k=>zgMitHand(E.vs[k],E.hand[k]);
      // Kinder, bei denen im Helfer noch ein anderer Stand für LEB-online liegt
      const alt=()=>Object.keys(E.vs).filter(k=>{const b=E.bereit[k],v=fertig(k);return b&&b.quelle==="Startseite"&&(b.av!==v.av||b.sv!==v.sv||String(b.note??"")!==String(v.note??""))}).length;
      const stand=vor=>{const n=alt();sagen([vor||"",n?`Für LEB-online liegt noch der alte Stand bereit (${n} ${n===1?"Kind":"Kinder"} anders). Bitte „Für LEB-online bereitlegen“ klicken.`:""].filter(Boolean).join(" "),false,!!n)};
      const stdText=()=>{const n=Object.keys(E.vs).filter(k=>fertig(k).hand.length).length;clearTimeout(sicher);sicher=null;std.hidden=!n;std.textContent=`Auf Vorschlag zurücksetzen (${n})`};
      const auffrischen=()=>{slot.querySelectorAll(".zg-w").forEach(s=>{const v=fertig(s.dataset.k);s.value=v[s.dataset.f];s.classList.toggle("an",v.hand.includes(s.dataset.f))});
        slot.querySelectorAll(".zg-h").forEach(z=>{z.innerHTML=zgHinweise(fertig(z.dataset.k))});stdText()};
      const speichern=async(aendern,text)=>{try{E.hand=await zgHandSchreiben(gid,E.hj,aendern);if(ed!==E||!st.isConnected)return true;auffrischen();stand(`${text} · gespeichert ${jetzt()}.`);return true}
        catch(e){console.warn(e);if(st.isConnected){auffrischen();sagen("Die Änderung wurde nicht gespeichert, es gilt der angezeigte Stand. Bitte noch einmal versuchen oder die Startseite über das Helfer-Symbol neu öffnen.",true)}return false}};
      slot.querySelectorAll(".zg-w").forEach(s=>s.addEventListener("change",()=>{const {k,f}=s.dataset,w=s.value,v=E.vs[k][f];vorher=null;rueck.hidden=true;
        speichern(h=>{const x={...(h[k]||{})};if(w===v)delete x[f];else x[f]=w;if(Object.keys(x).length)h[k]=x;else delete h[k]},`${k}: ${f.toUpperCase()} ${w}${w===v?" (Vorschlag)":""}`)}));
      $("#zg-was").addEventListener("change",async e=>{const w=e.target.value;
        try{await chrome.storage.local.set({saZgWas:w});E.was=w;stand(`In LEB-online wird eingetragen: ${ZG_WAS[w]} · gespeichert ${jetzt()}.`)}
        catch(x){console.warn(x);e.target.value=E.was;sagen("Die Auswahl wurde nicht gespeichert. Du kannst sie in LEB-online im Kasten des Helfers treffen.",true)}});
      std.addEventListener("click",async()=>{if(!sicher){std.textContent="Wirklich zurücksetzen? Nochmal klicken";sicher=setTimeout(stdText,5000);return}
        let weg=null;if(await speichern(h=>{weg=h;return {}},"AV und SV stehen wieder auf dem Vorschlag")){vorher=weg;rueck.hidden=false;rueck.focus()}});
      rueck.addEventListener("click",()=>{const w=vorher;if(!w)return;vorher=null;rueck.hidden=true;speichern(()=>w,"Deine Änderungen sind wieder da")});
      $("#zg-ok").addEventListener("click",async()=>{
        try{const wartet=window.saFassungWartet?await saFassungWartet():"";
          if(wartet){sagen(`Noch nicht bereitgelegt: Der Helfer läuft in LEB-online noch in der alten Fassung. Bitte erst neu starten und danach die LEB-Seite neu laden (F5). Deine Änderungen an AV und SV bleiben gespeichert. `,true);
            const b=document.createElement("button");b.type="button";b.className="btn primary small";b.id="zg-neustart";b.textContent="Jetzt neu starten";b.addEventListener("click",()=>saHelferNeustart());st.append(b);return}
          await zgKette;const frisch=await zgHandLesen(gid,E.hj);
          if(JSON.stringify(frisch)!==JSON.stringify(E.hand)){E.hand=frisch;auffrischen();return sagen("AV oder SV wurden in einem anderen Fenster geändert. Die Tabelle zeigt jetzt den neuen Stand. Bitte ansehen und noch einmal auf „Für LEB-online bereitlegen“ klicken.",true)}
          const neu={...(((await chrome.storage.local.get("saLebZeugnis")).saLebZeugnis||{}).eintraege||{})};let hand=0;
          for(const k of Object.keys(E.vs)){const v=fertig(k),e={quelle:"Startseite",av:v.av,sv:v.sv};if(v.hand.length)hand++;if(v.note!=null)e.note=String(v.note);if(v.hinweise.length)e.hinweis=v.hinweise.join("; ");neu[k]=e}
          await chrome.storage.local.set({saLebZeugnis:{stand:Date.now(),eintraege:neu}});E.bereit=neu;
          const n=Object.keys(E.vs).length;sagen(`✓ ${n} ${n===1?"Kind":"Kinder"} bereitgelegt um ${jetzt()}${hand?`, ${hand} davon mit AV/SV von Hand`:""}. Eingetragen wird: ${ZG_WAS[E.was]}.`)}
        catch(e){console.warn(e);sagen("Bereitlegen ging nicht, in LEB-online liegt noch der alte Stand. Bitte noch einmal versuchen oder die Startseite über das Helfer-Symbol neu öffnen.",true)}});
      stdText();stand("")}
    if($("#n-leb"))$("#n-leb").addEventListener("click",()=>{ed=ed&&ed.typ==="leb"?null:{typ:"leb",q:store.get("leb-quelle-"+gid,null)};zeichnen()});
    if($("#lb-q"))$("#lb-q").addEventListener("change",e=>{ed={typ:"leb",q:e.target.value};store.set("leb-quelle-"+gid,e.target.value);zeichnen()});
    if($("#lb-art"))$("#lb-art").addEventListener("change",e=>{ed.art=+e.target.value});
    if($("#lb-bez"))$("#lb-bez").addEventListener("input",e=>{ed.bez=e.target.value});
    if($("#lb-quartal"))$("#lb-quartal").addEventListener("change",e=>{if(!e.target.value)return;[ed.von,ed.bis]=e.target.value.split("|");ed.bez=lebMmBez(sj,ed.von,ed.bis);zeichnen()});
    ["#lb-von","#lb-bis"].forEach(s=>{if($(s))$(s).addEventListener("change",e=>{ed[s==="#lb-von"?"von":"bis"]=e.target.value;zeichnen()})});
    const lebLos=async direkt=>{
      const q=lebQ.find(x=>x.id===ed.q);if(!q)return;if(window.saFassungWartet&&await saFassungWartet())return fehler("Noch nicht bereitgelegt: Der Helfer läuft in LEB-online noch in der alten Fassung. Bitte oben auf „Jetzt neu starten“ klicken und danach die LEB-Seite neu laden (F5).");const bez=ohnePipe($("#lb-bez").value);const p=textPruefen(bez,namen);if(p)return fehler(p);
      if(!Object.keys(namen).length)namen=await namenLesen(gid);
      if(!Object.keys(namen).length)return fehler(`Die Kürzelliste von ${gid} wurde nicht gefunden. Ohne Namen kann der Helfer die Noten in LEB-online nicht zuordnen.`);
      if(!(window.chrome&&chrome.storage&&chrome.storage.session))return fehler("Das geht nur in der Startseite im Helfer (Klick auf das Helfer-Symbol).");
      const werte=lebWerte(q,daten,ed);
      const paket={gruppe:gid,titel:bez||q.titel,bezeichnung:bez||q.titel,leistungsart:+ed.art||q.art,datum:q.id==="mm"?(ed.bis&&ed.bis<heuteISO()?ed.bis:heuteISO()):q.datum,
        eintraege:reihe.map(k=>({k,vor:(namen[k]||{}).vor||"",nach:(namen[k]||{}).nach||"",note:werte[k]&&werte[k].note!=null?werte[k].note:null})),zeit:Date.now(),direkt:!!direkt,auto:!!(direkt&&autoLauf),quelle:q.id,von:ed.von||null,bis:ed.bis||null};
      await chrome.storage.session.set({saLeb:paket});
      const n=paket.eintraege.filter(e=>e.note!=null).length;
      ed=null;await zeichnen();const g=$("#n-guard");g.hidden=false;g.classList.add("ok");
      if(!direkt){g.textContent=`Bereitgelegt: ${paket.titel} (${n} Noten). Jetzt in LEB-online unter Noten PLUS die Leistungsüberprüfung anlegen und „Bewerten“ öffnen. Der Helfer-Kasten oben rechts trägt die Noten ein, speichern tust du selbst.`;return}
      let r=null;try{r=await chrome.runtime.sendMessage({cmd:"leb-oeffnen",gruppe:gid})}catch{}
      if(!r||!r.ok){g.classList.remove("ok");g.textContent=`Bereitgelegt: ${paket.titel} (${n} Noten). ${(r&&r.fehler)||"LEB-online ließ sich nicht öffnen."}`;return}
      g.textContent=`${paket.titel} (${n} Noten) ist bereitgelegt, LEB-online öffnet sich. ${r.hinweis||""} Speichern klickst du selbst.`};
    if($("#lb-ok"))$("#lb-ok").addEventListener("click",()=>lebLos(false));
    if($("#lb-direkt"))$("#lb-direkt").addEventListener("click",()=>{autoLauf=false;lebLos(true)});
    // Aus der Karte „Als Nächstes“ mit einem Klick: gleich den direkten Weg starten (einmal)
    if(opt&&opt.sofort&&!sofortFertig&&ed&&ed.typ==="leb"&&$("#lb-direkt")){sofortFertig=true;autoLauf=true;lebLos(true)}
    if($("#n-alle"))$("#n-alle").addEventListener("click",()=>{ed=ed&&ed.typ==="alle"?null:{typ:"alle",art:store.get("noten-alle-art","Klausur")};zeichnen()});
    $("#n-druck").addEventListener("click",()=>{document.body.classList.add("druck-noten");window.print();setTimeout(()=>document.body.classList.remove("druck-noten"),500)});
    slot.querySelectorAll("button.n-e").forEach(b=>b.addEventListener("click",()=>{const c=+b.dataset.c;ed=ed&&ed.typ==="chip"&&ed.c===c?null:{typ:"chip",c,k:reg[c].k,r:reg[c]};zeichnen()}));
    slot.querySelectorAll(".n-plus").forEach(b=>b.addEventListener("click",()=>{ed=ed&&ed.typ==="neu"&&ed.k===b.dataset.k?null:{typ:"neu",k:b.dataset.k};zeichnen()}));
    slot.querySelectorAll(".n-aend .r-chip-x").forEach(b=>b.addEventListener("click",()=>{const l=ops();l.splice(+b.dataset.o,1);opsSetzen(l);ed=null;zeichnen()}));
    if($("#n-verw"))$("#n-verw").addEventListener("click",e=>{const b=e.currentTarget;if(b.dataset.sicher!=="1"){b.dataset.sicher="1";b.textContent="Wirklich alle verwerfen?";return}opsSetzen([]);ed=null;zeichnen()});
    if($("#ne-zu"))$("#ne-zu").addEventListener("click",()=>{ed=null;zeichnen()});
    const artUmschalten=(sel,feld)=>{const s=$(sel);if(s)s.addEventListener("change",()=>{const l=slot.querySelector(".n-edit .ne-nr");if(l)l.hidden=s.value!=="Klausur";store.set(feld,s.value);if(ed)ed.art=s.value})};
    artUmschalten("#ne-art","noten-neu-art");artUmschalten("#na-art","noten-alle-art");
    const wertTxt=s=>{const w=noteWertLesen(s,np);return w==null?null:np?w+" NP":"Note "+w};
    const wertFehler=np?"Bitte Punkte von 0 bis 15 eingeben.":"Bitte eine Note von 1 bis 6 eingeben, gern mit + oder − (z. B. 2-) oder als Dezimalzahl (2,3).";
    // Korrigieren / Streichen / Zurücknehmen
    if($("#ne-zurueck"))$("#ne-zurueck").addEventListener("click",()=>{const z=ed.r.x.z;const l=ops().filter(o=>!(o.k===ed.k&&(o.zeile===z||(o.alt&&statusSetzen(o.alt,o.status)===z))));opsSetzen(l);ed=null;zeichnen()});
    if($("#ne-korr")){const go=()=>{const x=ed.r.x;const w=wertTxt($("#ne-wert").value);if(!w){fehler(wertFehler);$("#ne-wert").focus();return}
        const grund=ohnePipe($("#ne-grund").value);const p=textPruefen(grund,namen);if(p)return fehler(p);
        const altW=x.was.slice(notenWert(x.was).i,notenWert(x.was).i+notenWert(x.was).len);
        const zeile=`- ${x.d} | ${x.art} | ${ohnePipe(wertErsetzen(x.was,w))} | Quelle: Noteneinsicht, Korrektur ${heuteDE()}, ersetzt Eintrag vom ${datumDE(x.d)} (${ohnePipe(altW)})${grund?", Grund: "+grund:""} | bestätigt`;
        opDazu({typ:"korr",k:ed.k,alt:x.z,status:`ersetzt ${heuteDE()}`,zeile,info:`${x.typ==="ka"?"Klausur "+x.key.replace("Nr. ",""):x.typ==="te"?x.was.split(":")[0]:"Mitarbeit"} vom ${datumDE(x.d)}: ${altW} → ${w}${grund?" ("+grund+")":""}`})};
      $("#ne-korr").addEventListener("click",go);["#ne-wert","#ne-grund"].forEach(s=>$(s).addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();go()}}));setTimeout(()=>$("#ne-wert")&&$("#ne-wert").focus(),0)}
    if($("#ne-streich"))$("#ne-streich").addEventListener("click",()=>{const x=ed.r.x;const grund=ohnePipe($("#ne-grund").value);const p=textPruefen(grund,namen);if(p)return fehler(p);
      const w=notenWert(x.was);opDazu({typ:"streich",k:ed.k,alt:x.z,status:`gestrichen ${heuteDE()}${grund?": "+grund:""}`,info:`${datumDE(x.d)} „${x.was.slice(w.i,w.i+w.len)}“ streichen${grund?" ("+grund+")":""}`})});
    // Neue Note für ein Kind
    if($("#ne-add")){const go=()=>{const art=$("#ne-art").value,w=wertTxt($("#ne-wert").value);if(!w){fehler(wertFehler);$("#ne-wert").focus();return}
        const dat=$("#ne-dat").value||heuteISO(),bem=$("#ne-bem").value.trim();const p=textPruefen(bem,namen);if(p)return fehler(p);
        const nr=art==="Klausur"?Math.max(1,Math.round(+$("#ne-nr").value||1)):null;
        opDazu({typ:"neu",k:ed.k,zeile:neueZeile(art,nr,dat,w,bem),info:`neu: ${art==="Klausur"?"Klausur "+nr:art} ${datumDE(dat)} ${w}`})};
      $("#ne-add").addEventListener("click",go);["#ne-wert","#ne-bem"].forEach(s=>$(s).addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();go()}}));setTimeout(()=>$("#ne-wert")&&$("#ne-wert").focus(),0)}
    // Für alle eintragen
    if($("#na-ok")){const felder=[...slot.querySelectorAll(".na-w")];
      const merk=()=>{ed.art=$("#na-art").value;ed.nr=$("#na-nr").value;ed.dat=$("#na-dat").value;ed.bem=$("#na-bem").value;ed.w={};felder.forEach(f=>{if(f.value.trim())ed.w[f.dataset.k]=f.value.trim()})};
      felder.forEach((f,i)=>{f.addEventListener("input",()=>{f.classList.remove("falsch")});f.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();(felder[i+1]||$("#na-ok")).focus()}})});
      $("#na-ok").addEventListener("click",()=>{merk();const art=ed.art,dat=ed.dat||heuteISO(),bem=ed.bem.trim();const p=textPruefen(bem,namen);if(p)return fehler(p);
        const nr=art==="Klausur"?Math.max(1,Math.round(+ed.nr||1)):null;let falsch=0;const neu=[];
        felder.forEach(f=>{const v=f.value.trim();if(!v)return;const w=wertTxt(v);if(!w){f.classList.add("falsch");falsch++;return}neu.push({typ:"neu",k:f.dataset.k,zeile:neueZeile(art,nr,dat,w,bem),info:`neu: ${art==="Klausur"?"Klausur "+nr:art} ${datumDE(dat)} ${w}`})});
        if(falsch)return fehler(`${falsch} ${falsch===1?"Wert ist":"Werte sind"} ungültig (rot markiert). ${wertFehler}`);
        if(!neu.length)return fehler("Noch keine Werte eingetragen.");
        opsSetzen([...ops(),...neu]);ed=null;zeichnen()});
      setTimeout(()=>felder[0]&&!felder.some(f=>f===document.activeElement)&&felder[0].focus(),0)}
    // Speichern
    if($("#n-save"))$("#n-save").addEventListener("click",async()=>{
      const b=$("#n-save");b.disabled=true;$("#n-toast").textContent="Speichere …";
      try{
        const root=await schreibRecht(),sd=await sdSchreib();const gd=await (await sd.getDirectoryHandle("lerngruppen")).getDirectoryHandle(gid);
        const l=ops(),proK={};l.forEach(o=>(proK[o.k]=proK[o.k]||[]).push(o));
        const plan=[];
        for(const [k,ol] of Object.entries(proK)){const fh=await gd.getFileHandle(k+".md");const t=await (await fh.getFile()).text();const r=opsAnwenden(t,ol);
          if(r.fehl.length)throw new Error(`${k}: ${r.fehl.length===1?"Ein Eintrag":r.fehl.length+" Einträge"} zum Korrigieren oder Streichen ${r.fehl.length===1?"steht":"stehen"} so nicht mehr in der Akte. Diese Änderung mit ✕ zurücknehmen und neu machen. Es wurde nichts gespeichert.`);
          plan.push([fh,r.t])}
        for(const [fh,t] of plan){const w=await fh.createWritable();await w.write(t);await w.close()}
        opsSetzen([]);ed=null;await ordnerLesen(root);renderOrdner();meldung="";
        await zeichnen();const g=$("#n-guard");g.hidden=false;g.classList.add("ok");g.textContent=`${l.length} ${l.length===1?"Änderung":"Änderungen"} bei ${plan.length} ${plan.length===1?"Kind":"Kindern"} in den Akten gespeichert.`;
      }catch(err){$("#n-toast").textContent="";fehler((err&&err.message)||"Speichern hat nicht geklappt.");b.disabled=false}
    });
  };
  await zeichnen();slot.scrollIntoView({block:"start",behavior:"smooth"});
}
function abschnittErgaenzen(t,titel,zeile){
  const re=new RegExp(`^## ${titel.replace(/[-/\\^$*+?.()|[\]{}]/g,"\\$&")}\\s*$`,"m");const m=re.exec(t);
  if(!m)return t.replace(/\s*$/,"\n")+`## ${titel}\n${zeile}\n`;
  const start=m.index+m[0].length;const naechste=t.slice(start).search(/^## /m);
  const ende=naechste<0?t.length:start+naechste;
  const block=t.slice(start,ende).replace(/\s*$/,"");
  return t.slice(0,start)+block+(block?"\n":"\n")+zeile+"\n"+t.slice(ende);
}
function auswertenMitClaude(gid){
  const g=ordner.gruppen.find(x=>x.id===gid);if(!g)return;
  const zeilen=[];g.akten.forEach(a=>(a.text.match(/^- .*\|\s*Beobachtung\s*\|.*$/gm)||[]).forEach(z=>zeilen.push(`${a.kuerzel}: ${z.replace(/^- /,"").replace(/\s*\|\s*Quelle:[^|]*\|\s*\S+\s*$/,"")}`)));
  const k=ALLE.find(x=>x.id==="beob-note")||{id:"beob-note",titel:"Mündliche Note vorschlagen",typ:"claude",felder:["gruppe"],auftrag:"Werte die Beobachtungen in {gruppe} aus und schlage mündliche Noten vor."};
  oeffne({...k,plugin:false,felder:[],auftrag:`Werte die Beobachtungen in ${gid} aus und schlage mündliche Noten vor (nur Kürzel).\n\nBeobachtungen aus der Lernstandsakte:\n${zeilen.join("\n")||"(noch keine)"}`});
}

/* ---------- Start ---------- */
$("#q").addEventListener("input",render);
$("#q").addEventListener("keydown",e=>{
  if(e.key==="Escape"){e.target.value="";render()}
  if(e.key==="Enter"){const erste=$("#area .such-ziel, #area .tile .go");if(erste)erste.click();else if($("#frei"))$("#frei").click()}
});
/* ---------- Materiallager (Skill materiallager) ---------- */
const MAT_E=Object.assign({wurzel:"",ausschliessen:[],quellen_ordner:"90_Quellen"},E.materiallager||{});
const MAT_AUS_GENAU=["schulassistenz","schulassistenz-plugin","noten","protokolle","korrektur","korrekturen","$recycle.bin",".git","node_modules"];
const MAT_AUS_TEIL=["antrag","anträge","antraege","elternbrief","notenliste","notenspiegel","kürzelliste","kuerzelliste","klassenliste","schülerliste","schuelerliste","zeugnis","gutachten","attest","entschuldigung","korrigiert"];
const MAT_SKIP_DATEI=/^(~\$|\.|desktop\.ini$|thumbs\.db$)|\.(lnk|tmp|ini|db|ds_store)$/i;
let mat={handle:null,zustand:"aus",index:null,schul:null,register:[],laeuft:false};
/* Gruppenordner der Schule (IServ „Groups“) über den Schulassistenz-Helfer ab 0.5, nur lesen.
   meine-einstellungen.js: schulordner: { web: "https://<server>/webdav/Groups", laufwerk: "S:\\", gruppen: ["Fachgruppe-…"] } */
const SCH=Object.assign({web:"",laufwerk:"",gruppen:[]},E.schulordner||{});
SCH.web=String(SCH.web||"").trim().replace(/\/+$/,"");
const schulAn=()=>/^https:\/\/[^/]+\/webdav\/Groups$/i.test(SCH.web);
const SCH_KLASSE=/(^|[\s._-])(klasse|kl|kurs|jg|jahrgang)[\s._-]*\d|\.wop$|^\d{1,2}[a-z]([\s._-]|$)/i;   // Klassen- und Kursgruppen: dort liegen Schülerabgaben
const schulHelferOk=()=>{const v=document.documentElement.getAttribute("data-sa-helfer")||"";const [a,b]=v.split(".").map(Number);return a>0||b>=5};
// Basis + Pfad; beginnt die Basis mit „/“ (Mac, z. B. /Volumes/Groups), mit „/“ statt „\\“ (ab 0.60)
const pfadAn=(basis,p)=>/^\//.test(basis)?basis.replace(/[\\/]+$/,"")+"/"+String(p).replace(/\\/g,"/"):basis.replace(/[\\/]+$/,"")+"\\"+p;
const schulVoll=p=>SCH.laufwerk?pfadAn(SCH.laufwerk,p):"IServ › Gruppen › "+p;
const schulUrl=p=>SCH.web+"/"+p.split("\\").map(encodeURIComponent).join("/");
function schulAuswahl(alle){const fest=(SCH.gruppen||[]).filter(Boolean);if(fest.length)return fest;
  const g=store.get("schul-gruppen",null);if(Array.isArray(g))return g;return (alle||[]).filter(n=>!SCH_KLASSE.test(n))}
async function schulGruppenListe(){const r=await davRuf("liste",SCH.web+"/");return r.eintraege.filter(x=>x.dir).map(x=>x.name).sort((a,b)=>a.localeCompare(b,"de"))}
async function schulScannen(gruppen,fort){
  const out=[];const MAX=30000;const warte=gruppen.map(g=>({url:SCH.web+"/"+encodeURIComponent(g)+"/",teile:[g],tiefe:1}));let aktiv=0,n=0,fehler=null;
  async function arbeiter(){while(true){const j=warte.shift();if(!j){if(!aktiv)return;await new Promise(r=>setTimeout(r,40));continue}
    aktiv++;try{const r=await davRuf("liste",j.url);
      for(const x of r.eintraege){if(out.length>=MAX)break;
        if(x.dir){if(j.tiefe<10&&!matAusgeschlossen(x.name)&&!/^\./.test(x.name))warte.push({url:davUrl(j.url,x.name)+"/",teile:[...j.teile,x.name],tiefe:j.tiefe+1});continue}
        if(MAT_SKIP_DATEI.test(x.name)||matAusgeschlossen(x.name))continue;
        let d="";try{d=x.mod?new Date(x.mod).toISOString().slice(0,10):""}catch{}
        out.push({pfad:[...j.teile,x.name].join("\\"),...matAbleiten(j.teile,x.name),groesse_kb:Math.round((x.size||0)/1024),geaendert:d,schule:true,gruppe:j.teile[0]});
        if(++n%100===0&&fort)fort(n)}
    }catch(e){if(e.anmelden)fehler=e;else if(!e.fehlt&&!fehler)fehler=e}finally{aktiv--}
    if(fehler&&fehler.anmelden)return}}
  await Promise.all(Array.from({length:4},arbeiter));
  if(fehler&&(fehler.anmelden||!out.length))throw fehler;return out;
}
const MIME={pdf:"application/pdf",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",gif:"image/gif",svg:"image/svg+xml",webp:"image/webp",txt:"text/plain;charset=utf-8",md:"text/plain;charset=utf-8",htm:"text/html",html:"text/html",mp4:"video/mp4",webm:"video/webm",mp3:"audio/mpeg"};
const matNorm=s=>String(s||"").toLowerCase().replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss").replace(/[_\-.,;:()]+/g," ");
const MAT_FAECHER=[["Mathematik",/^(mathe|mathematik)$/],["Biologie",/^(bio|biologie)$/],["Chemie",/^(chemie|che)$/],["Physik",/^(physik)$/],["Naturwissenschaften",/^(nawi|naturwissenschaften?|nw)$/],["Informatik",/^(informatik|inf|info)$/],["Deutsch",/^(deutsch)$/],["Englisch",/^(englisch|english)$/],["Französisch",/^(franzoesisch|franz)$/],["Spanisch",/^(spanisch)$/],["Latein",/^(latein)$/],["Geschichte",/^(geschichte)$/],["Erdkunde",/^(erdkunde|geographie|geografie|ek)$/],["Politik",/^(politik|pw|sowi)$/],["Wirtschaft",/^(wirtschaft|wat|arbeitslehre)$/],["Gesellschaftslehre",/^(gesellschaftslehre|gl)$/],["Religion",/^(religion|reli)$/],["Werte und Normen",/^(wun|ethik|philosophie)$/],["Kunst",/^(kunst)$/],["Musik",/^(musik)$/],["Sport",/^(sport)$/],["Sachunterricht",/^(sachunterricht|sachkunde)$/],["Technik",/^(technik)$/]];
function matFach(seg){const w=matNorm(seg).split(/\s+/);for(const [n,re] of MAT_FAECHER)if(w.some(x=>re.test(x)))return n;for(const [n,muster] of Object.entries(MAT_E.faecher||{}))if(w.some(x=>new RegExp("^("+muster+")$","i").test(x)))return n;return ""}
function matNiveau(seg){const w=matNorm(seg).split(/\s+/);if(w.includes("ea"))return "eA";if(w.includes("ga"))return "gA";if(w.includes("e")||/e kurs/.test(matNorm(seg)))return "E-Kurs";if(w.includes("g")||/g kurs/.test(matNorm(seg)))return "G-Kurs";return ""}
function matJahrgang(seg){const s=matNorm(seg).trim();let m;
  if((m=s.match(/^(\d{1,2})$/))&&+m[1]>=1&&+m[1]<=13)return m[1];
  if((m=s.match(/^(?:jg|jahrgang|klasse|kl)\s*(\d{1,2})\b/)))return m[1];
  if((m=s.match(/\b(?:jg|jahrgang)\s*(\d{1,2})\b(?!\s*\d)/))&&+m[1]>=1&&+m[1]<=13)return m[1];
  if(/^q[1-4]$/.test(s))return s.toUpperCase();if(/^(e phase|einfuehrungsphase)$/.test(s))return "11";
  if(/^(abitur|altabitur)\b/.test(s))return "13";return ""}
function matArt(name,segs,ext){const t=matNorm(name),s=matNorm(segs.join(" "));
  if(/loesung|erwartungshorizont|\bewh\b|musterloesung/.test(t))return /klausur|klassenarbeit|test|pruefung/.test(t+" "+s)?"Erwartungshorizont":"Lösung";
  if(/planung|verlaufsplan|stoffverteilung|stundenentwurf|unterrichtsentwurf/.test(t))return "Planung";
  if(/tafelbild/.test(t))return "Tafelbild";if(/hilfekarte|joker|tippkarte/.test(t))return "Hilfekarten";if(/exit/.test(t))return "Exit-Ticket";
  if(/\b(ab\d*|arbeitsblatt|arbeitsblaetter)\b/.test(t))return "Arbeitsblatt";
  if(/\b(klausur|klassenarbeit|test|lernkontrolle|pruefung|abschlusspruefung|abschlussarbeit|aba|abitur)\b/.test(t))return "Prüfung";
  if(/\b(versuch|experiment|handexperiment|laborversuch)\b/.test(t))return "Experiment";
  if(/edumaps|paddy|moodle/.test(t+" "+s))return "Lernplattform";
  if(/\b(buchseite|buchseiten|literatur|paper|kerncurriculum|kc|lehrplan|arbeitsplan|sap|quelle|quellen)\b/.test(t))return "Quelle";
  if(/^(pptx?|key|odp)$/.test(ext))return "Präsentation";if(/^(png|jpe?g|gif|svg|webp|heic|bmp)$/.test(ext))return "Bild";
  if(/^(mp4|mov|webm|m4v|avi|mp3|m4a|wav)$/.test(ext))return "Video";if(/^(sb3|ggb|nlogo)$/.test(ext))return "Simulation";
  if(/\b(klausur|klassenarbeit|pruefung|abschlusspruefungen?|pruefungsaufgaben|abitur|altabitur)\b/.test(s))return "Prüfung";
  if(/\b(planung)\b/.test(s))return "Planung";if(/\b(abbildungen|bilder|piktogramme)\b/.test(s))return "Bild";
  if(/\b(handexperimente|experimente|versuche)\b/.test(s))return "Experiment";
  if(/\b(buchseiten|literatur|paper|quellen|wissensbasis|kc)\b/.test(s))return "Quelle";
  return "Material"}
const matWissen=segs=>segs.some(x=>{const n=matNorm(x);return n===matNorm(MAT_E.quellen_ordner)||/\b(quellen|wissensbasis|buchseiten|literatur|paper)\b/.test(n)||/^\d*\s*fremdmaterial/.test(n)});
const matOhnePrefix=s=>String(s||"").replace(/^(\d{1,3}|t\d{1,2}|ds\d{1,2}|e\d{1,2})[_\s.-]+/i,"").replace(/^ds\d{1,2}[_\s-]+(\d{1,2}\.\d{1,2}\.?[_\s-]+)?/i,"").replace(/_/g," ").trim();
function matAbleiten(teile,datei){
  const name=datei.replace(/\.[^.]+$/,""),ext=(datei.match(/\.([^.]+)$/)||["",""])[1].toLowerCase();
  let jg="",fach="",niveau="",fi=-1;
  teile.forEach((s,i)=>{if(!jg){const j=matJahrgang(s);if(j)jg=j}if(fi<0){const f=matFach(s);if(f){fach=f;fi=i;niveau=matNiveau(s)}}});
  if(!fach){const f=matFach(name);if(f)fach=f}
  if(!jg){const m=matNorm(name).match(/\b(?:jg|klasse|kl)\s*(\d{1,2})\b/);if(m)jg=m[1]}
  const rest=fi>=0?teile.slice(fi+1):teile.filter(s=>!matJahrgang(s));
  const thema=rest[0]?matOhnePrefix(rest[0]):"",stunde=rest[1]?matOhnePrefix(rest[1]):"";
  return {titel:name.replace(/_/g," ").replace(/\s+/g," ").trim(),art:matArt(name,teile,ext),fach,jahrgang:jg,niveau,thema,stunde,ext,wissensbasis:matWissen(teile)};
}
function matAusgeschlossen(name){const n=name.toLowerCase().trim();const eigene=(MAT_E.ausschliessen||[]).map(x=>String(x).toLowerCase().trim()).filter(Boolean);return MAT_AUS_GENAU.includes(n)||MAT_AUS_TEIL.some(a=>n.includes(a))||eigene.some(a=>n===a||n.includes(a))}
async function matScannen(h,fort){
  const out=[];let n=0;const MAX=30000;
  async function lauf(dir,teile,tiefe){
    if(tiefe>10||out.length>=MAX)return;
    for await(const [name,e] of dir.entries()){
      if(out.length>=MAX)return;
      if(e.kind==="directory"){
        if(matAusgeschlossen(name)||/^\./.test(name))continue;
        if(tiefe===0&&(name==="lerngruppen"||name==="kuerzellisten"))continue;
        await lauf(e,[...teile,name],tiefe+1);
      }else{
        if(MAT_SKIP_DATEI.test(name)||matAusgeschlossen(name))continue;
        let f=null;try{f=await e.getFile()}catch{}
        out.push({pfad:[...teile,name].join("\\"),...matAbleiten(teile,name),groesse_kb:f?Math.round(f.size/1024):0,geaendert:f?new Date(f.lastModified).toISOString().slice(0,10):""});
        if(++n%100===0&&fort)fort(n);
      }
    }
  }
  await lauf(h,[],0);return out;
}
function matCsvZeilen(t){const z=String(t||"").replace(/^\uFEFF/,"").split(/\r?\n/).filter(x=>x.trim());if(!z.length)return [];
  const sp=l=>{const r=[];let c="",q=false;for(let i=0;i<l.length;i++){const ch=l[i];if(q){if(ch==='"'&&l[i+1]==='"'){c+='"';i++}else if(ch==='"')q=false;else c+=ch}else if(ch==='"')q=true;else if(ch===";"){r.push(c);c=""}else c+=ch}r.push(c);return r};
  const kopf=sp(z[0]).map(x=>x.trim().toLowerCase());return z.slice(1).map(l=>{const v=sp(l);return Object.fromEntries(kopf.map((k,i)=>[k,(v[i]||"").trim()]))})}
const csvFeld=v=>{v=String(v??"");return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
async function matRegisterLesen(){mat.register=[];if(!ordnerHandle)return;
  try{const d=await ordnerHandle.getDirectoryHandle("materiallager");mat.register=matCsvZeilen(await lies(await d.getFileHandle("register.csv")))}catch{}}
function matAlle(){
  const idx=[...((mat.index&&mat.index.eintraege)||[]),...((schulAn()&&mat.schul&&mat.schul.eintraege)||[])];const reg=new Map(mat.register.map(r=>[String(r.pfad||"").toLowerCase(),r]));
  const liste=idx.map(e=>{const k=(e.schule?schulVoll(e.pfad):e.pfad).toLowerCase();const r=reg.get(k);if(!r)return e;reg.delete(k);const m={...e,imRegister:true};
    ["titel","art","fach","jahrgang","niveau","thema","lehrplan","schlagworte","lizenz","notiz"].forEach(k=>{if(r[k])m[k]=r[k]});return m});
  reg.forEach(r=>{if(!r.pfad)return;const link=/^https?:\/\//i.test(r.pfad);if(!link&&SCH.laufwerk&&/^[\\/]/.test(r.pfad.slice(SCH.laufwerk.replace(/[\\/]+$/,"").length))&&r.pfad.toLowerCase().startsWith(SCH.laufwerk.replace(/[\\/]+$/,"").toLowerCase())&&!(mat.schul&&mat.schul.eintraege))return;liste.push({...r,titel:r.titel||r.pfad,link,imRegister:true,fehlt:!link,wissensbasis:matWissen(r.pfad.split("\\"))})});
  return liste;
}
function matSuche(q,f){
  const w=matNorm(q).split(/\s+/).filter(Boolean);
  return matAlle().map(e=>{
    if(f.quelle==="eigen"&&e.schule)return null;if(f.quelle==="schule"&&!e.schule)return null;
    if(f.fach&&e.fach!==f.fach)return null;if(f.jahrgang&&String(e.jahrgang)!==f.jahrgang)return null;if(f.art&&e.art!==f.art)return null;if(f.wissen&&!e.wissensbasis)return null;
    if(!w.length)return {e,s:0};
    const ti=matNorm(e.titel),sw=matNorm([e.schlagworte,e.thema,e.stunde,e.lehrplan,e.notiz].join(" ")),pf=matNorm(e.pfad+" "+e.art+" "+e.fach+" "+e.niveau+(e.schule?" schulserver schule gruppe":""));
    let s=0;for(const x of w){if(ti.includes(x))s+=3;else if(sw.includes(x))s+=2;else if(pf.includes(x))s+=1;else return null}
    return {e,s:s+(e.imRegister?0.5:0)};
  }).filter(Boolean).sort((a,b)=>b.s-a.s||String(b.e.geaendert||"").localeCompare(String(a.e.geaendert||"")));
}
async function matStart(nachfragen){
  if(!kannOrdner){mat.zustand="nicht";return}
  if(!mat.index){const c=await IDB.get("material-index");if(c&&Array.isArray(c.eintraege))mat.index=c}
  const h=mat.handle||await IDB.get("materialordner");if(!h){mat.zustand="aus";return}
  let p=await h.queryPermission({mode:"read"});if(p!=="granted"&&nachfragen)p=await h.requestPermission({mode:"read"});
  mat.handle=h;mat.zustand=p==="granted"?"an":"erlauben";
}
async function matVerbinden(){
  try{const h=await window.showDirectoryPicker({id:"materialordner",mode:"read"});
    if(await existiert(h,"lerngruppen")&&await existiert(h,"profil")){alertLeise("Das ist der Datenordner von schulassistenz. Bitte den Ordner darüber wählen, in dem dein Unterrichtsmaterial liegt.");return false}
    mat.handle=h;mat.zustand="an";await IDB.set("materialordner",h);mat.index=null;await IDB.set("material-index",null);return true}
  catch(e){return false}
}
let alertLeise=()=>{};
async function matBestandSpeichern(){
  const h=await schreibRecht();const d=await h.getDirectoryHandle("materiallager",{create:true});
  const k=["pfad","titel","art","fach","jahrgang","niveau","thema","stunde","wissensbasis","groesse_kb","geaendert"];
  const t="\uFEFF"+k.join(";")+"\n"+((mat.index&&mat.index.eintraege)||[]).map(e=>k.map(x=>csvFeld(x==="wissensbasis"?(e[x]?"ja":""):e[x])).join(";")).join("\n")+"\n";
  if(mat.index)await schreibe(d,"bestand.csv",t);
  if(schulAn()&&mat.schul&&mat.schul.eintraege.length){const ks=["pfad","gruppe","titel","art","fach","jahrgang","niveau","thema","stunde","wissensbasis","groesse_kb","geaendert"];
    await schreibe(d,"bestand-schulserver.csv","\uFEFF"+ks.join(";")+"\n"+mat.schul.eintraege.map(e=>ks.map(x=>csvFeld(x==="pfad"?schulVoll(e.pfad):x==="wissensbasis"?(e[x]?"ja":""):e[x])).join(";")).join("\n")+"\n")}
  if(!await existiert(d,"register.csv"))await schreibe(d,"register.csv","\uFEFFpfad;titel;art;fach;jahrgang;niveau;thema;lehrplan;schlagworte;lizenz;notiz;stand\n");
}
async function matDateiHandle(pfad){let d=mat.handle;const t=pfad.split("\\");for(const s of t.slice(0,-1))d=await d.getDirectoryHandle(s);return d.getFileHandle(t[t.length-1])}
const mVoll=e=>e.link?e.pfad:e.schule?schulVoll(e.pfad):matVoll(e.pfad);
const matVoll=p=>MAT_E.wurzel?pfadAn(MAT_E.wurzel,p):(mat.handle?mat.handle.name+(window.SA_MAC?"/":"\\"):"")+(window.SA_MAC?String(p).replace(/\\/g,"/"):p);
async function zeigeMaterial(){
  const slot=$("#panel-slot");
  const zu=()=>{slot.innerHTML=""};
  if(!kannOrdner){slot.innerHTML=`<div class="panel"><h4>Material suchen</h4><p>Das geht nur in Edge oder Chrome.</p><div class="actions"><button class="btn ghost" id="p-close">Schließen</button></div></div>`;$("#p-close").addEventListener("click",zu);return}
  await matStart(false);await matRegisterLesen();
  if(schulAn()&&!mat.schul){const c=await IDB.get("schul-index");if(c&&Array.isArray(c.eintraege))mat.schul=c}
  if(mat.zustand!=="an"&&!(schulAn()&&store.get("schul-ohne-eigene",false))){
    slot.innerHTML=`<div class="panel"><h4>Material suchen</h4>
      <p>Das Materiallager liest deine Materialordner hier im Browser und macht sie durchsuchbar. Es verschiebt nichts und lädt nichts hoch.</p>
      <p>Wähle den Ordner, in dem dein Unterrichtsmaterial liegt${MAT_E.wurzel?`: <span class="path">${esc(MAT_E.wurzel)}</span>`:" (z. B. den Ordner über dem Datenordner)"}. Ordner mit Schülerdaten (Anträge, Noten, Korrekturen, Zeugnisse …) und der Datenordner selbst werden übersprungen.</p>
      <div class="guard" id="m-guard" hidden></div>
      <div class="actions"><button class="btn primary" id="m-verb">${mat.zustand==="erlauben"?"Zugriff erlauben":"Materialordner wählen"}</button>${schulAn()?`<button class="btn ghost" id="m-nurschule">Nur Schulserver durchsuchen</button>`:""}<button class="btn ghost" id="p-close">Schließen</button></div></div>`;
    if($("#m-nurschule"))$("#m-nurschule").addEventListener("click",()=>{store.set("schul-ohne-eigene",true);zeigeMaterial()});
    alertLeise=t=>{$("#m-guard").hidden=false;$("#m-guard").textContent=t};
    $("#m-verb").addEventListener("click",async()=>{const ok=mat.zustand==="erlauben"?(await matStart(true),mat.zustand==="an"):await matVerbinden();if(ok)zeigeMaterial()});
    $("#p-close").addEventListener("click",zu);return;
  }
  const f=Object.assign({quelle:""},store.get("mat-filter",{fach:"",jahrgang:"",art:"",wissen:false}));
  const alle=matAlle();
  const opt=(feld,wert)=>[...new Set(alle.map(e=>String(e[feld]||"")).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"de",{numeric:true})).map(x=>`<option${x===wert?" selected":""}>${esc(x)}</option>`).join("");
  slot.innerHTML=`<div class="panel" role="region" aria-label="Material suchen"><div class="p-kopf"><h4>Material suchen</h4><span class="sp"></span><span class="note" id="m-stand"></span></div>
    <div class="fields"><label style="flex:3 1 240px">Suchbegriff<input id="m-q" type="search" placeholder="z. B. Redoxreihe Arbeitsblatt, Kegel Lösung" autocomplete="off" value="${esc(store.get("mat-q",""))}"></label>
    <label style="flex:1 1 130px">Fach<select id="m-fach"><option value="">alle</option>${opt("fach",f.fach)}</select></label>
    <label style="flex:1 1 90px">Jahrgang<select id="m-jg"><option value="">alle</option>${opt("jahrgang",f.jahrgang)}</select></label>
    <label style="flex:1 1 130px">Art<select id="m-art"><option value="">alle</option>${opt("art",f.art)}</select></label>
    ${schulAn()?`<label style="flex:1 1 130px">Quelle<select id="m-quelle"><option value="">alle</option><option value="eigen"${f.quelle==="eigen"?" selected":""}>mein Material</option><option value="schule"${f.quelle==="schule"?" selected":""}>Schulserver</option></select></label>`:""}</div>
    <label class="note m-check"><input type="checkbox" id="m-wissen" ${f.wissen?"checked":""}> nur Wissensbasis (Quellen der Einheiten)</label>
    <div id="m-liste" class="m-liste"></div>
    <div class="guard" id="m-guard" hidden></div>
    <div class="guard" id="m-gruppen" hidden></div>
    <div class="actions">${mat.handle?`<button class="btn ghost small" id="m-scan">${mat.index?"Neu einlesen":"Jetzt einlesen"}</button>`:""}${schulAn()?`<button class="btn ghost small" id="m-schul">${mat.schul?"Schulserver neu einlesen":"Schulserver einlesen"}</button><button class="btn ghost small" id="m-gwahl">Gruppenordner wählen</button>`:""}${ordnerHandle&&(mat.index||mat.schul)?`<button class="btn ghost small" id="m-save">Für die KI speichern</button>`:""}<button class="btn ghost small" id="m-ordner">Anderen Ordner wählen</button><button class="btn ghost small" id="m-wb">Wissensbasis anlegen</button><button class="btn ghost" id="p-close">Schließen</button><span class="toast" id="m-toast" role="status"></span></div></div>`;
  alertLeise=t=>{$("#m-guard").hidden=false;$("#m-guard").textContent=t};
  const stand=()=>{const t=[];if(mat.index&&mat.handle)t.push(`${mat.index.eintraege.length} Dateien aus „${mat.handle.name}“, Stand ${datumDE(mat.index.stand.slice(0,10))}`);
    if(schulAn()&&mat.schul)t.push(`${mat.schul.eintraege.length} vom Schulserver (${mat.schul.gruppen.length} Gruppenordner), Stand ${datumDE(mat.schul.stand.slice(0,10))}`);
    if(mat.register.length)t.push(`${mat.register.length} im Register`);$("#m-stand").textContent=t.length?t.join(" · "):"Noch nicht eingelesen"};
  const zeig=()=>{
    const q=$("#m-q").value.trim(),fl={fach:$("#m-fach").value,jahrgang:$("#m-jg").value,art:$("#m-art").value,wissen:$("#m-wissen").checked,quelle:$("#m-quelle")?$("#m-quelle").value:""};
    store.set("mat-q",q);store.set("mat-filter",fl);
    const box=$("#m-liste");
    if(!mat.index&&!(schulAn()&&mat.schul)){box.innerHTML=`<div class="empty">Klick auf „${mat.handle?"Jetzt einlesen":"Schulserver einlesen"}“. Beim ersten Mal dauert das je nach Ordnergröße bis zu einer Minute.</div>`;return}
    if(!q&&!fl.fach&&!fl.jahrgang&&!fl.art&&!fl.wissen&&!fl.quelle){box.innerHTML=`<div class="empty">Suchbegriff eingeben oder filtern. Gesucht wird in Datei- und Ordnernamen und in den Schlagworten aus dem Register.</div>`;return}
    const t=matSuche(q,fl),zeige=t.slice(0,60);
    box.innerHTML=t.length?`<p class="note">${t.length} Treffer${t.length>60?", die ersten 60":""}</p>`+zeige.map(({e},i)=>`<div class="m-treffer">
      <div class="m-kopf"><b>${esc(e.titel)}</b>${e.schule?`<span class="pill">Schulserver · ${esc(e.gruppe||"")}</span>`:""}${e.wissensbasis?'<span class="pill">Wissensbasis</span>':""}${e.fehlt?'<span class="pill open">nicht gefunden</span>':""}</div>
      <div class="m-chips">${[e.art,e.fach,e.jahrgang?"Jg. "+e.jahrgang:"",e.niveau,e.thema,e.stunde].filter(Boolean).map(x=>`<span class="chip">${esc(x)}</span>`).join("")}${e.lizenz&&e.lizenz!=="eigen"?`<span class="chip">${esc(e.lizenz)}</span>`:""}</div>
      ${e.schlagworte?`<div class="note">${esc(e.schlagworte)}</div>`:""}
      <div class="path m-pfad">${esc(mVoll(e))}</div>
      <div class="actions">${e.link?`<a class="btn ghost small" href="${esc(e.pfad)}" target="_blank" rel="noopener">Link öffnen</a>`:e.fehlt?"":`<button class="btn ghost small" data-a="auf" data-i="${i}">Ansehen</button>`}<button class="btn ghost small" data-a="pfad" data-i="${i}">Pfad kopieren</button><button class="btn primary small" data-a="nutzen" data-i="${i}">Weiterverwenden</button></div></div>`).join("")
      :`<div class="empty">Nichts gefunden. Anderer Begriff, Filter lockern, oder die KI fragen, ob es im Register unter anderem Namen steht.</div>`;
    box.querySelectorAll("[data-a]").forEach(b=>b.addEventListener("click",async()=>{
      const e=zeige[+b.dataset.i].e;
      if(b.dataset.a==="pfad"){kopiere(mVoll(e),$("#m-toast"));setTimeout(()=>{if($("#m-toast").textContent.startsWith("Kopiert"))$("#m-toast").textContent=window.SA_MAC?"Pfad kopiert. Im Finder: ⌘⇧G, Pfad einfügen, Enter.":"Pfad kopiert. Im Explorer: Windows-Taste + E, Pfad in die Adresszeile."},0)}
      else if(b.dataset.a==="auf"){try{let file;if(e.schule){$("#m-toast").textContent="Lade vom Schulserver …";const r=await davRuf("lesen",schulUrl(e.pfad));const n=e.pfad.split("\\").pop();
          file=new File([davBuf(r.daten)],n,{type:MIME[e.ext]||"application/octet-stream"});$("#m-toast").textContent=""}
        else{const fh=await matDateiHandle(e.pfad);file=await fh.getFile()}const url=URL.createObjectURL(file);
        if(/^(pdf|png|jpe?g|gif|svg|webp|txt|md|html?|mp4|webm|mp3)$/.test(e.ext||"")){window.open(url,"_blank","noopener")}
        else{const a=document.createElement("a");a.href=url;a.download=file.name;a.click();$("#m-toast").textContent="Kopie heruntergeladen. Zum Bearbeiten die Datei über „Pfad kopieren“ im "+(window.SA_MAC?"Finder":"Explorer")+" öffnen."}
        setTimeout(()=>URL.revokeObjectURL(url),60000)}catch(err){alertLeise(err&&err.anmelden?"Bitte bei IServ anmelden (Knopf „Schulserver einlesen“ öffnet die Anmeldung), dann noch einmal.":"Datei nicht gefunden. Bitte „Neu einlesen“.")}}
      else{const beschr=[e.art,e.fach,e.jahrgang?"Jg. "+e.jahrgang:"",e.niveau,e.thema].filter(Boolean).join(", ");
        oeffne({id:"material-nutzen",titel:"Material weiterverwenden",typ:"claude",plugin:true,felder:["gruppe","thema"],auftrag:`Materiallager: Ich möchte dieses Material wiederverwenden: „${e.titel}“ (${beschr}${e.schule?", vom Schulserver, Gruppenordner "+e.gruppe+", nur lesen":""}). Datei: ${mVoll(e)}\nFür {gruppe}. Was angepasst werden soll: {thema}`},{thema:""});
        $("#f-thema")&&($("#f-thema").placeholder="z. B. auf G-Niveau, kürzer, mit Hilfekarten");}
    }));
  };
  stand();zeig();
  ["#m-q","#m-fach","#m-jg","#m-art","#m-wissen","#m-quelle"].forEach(s=>{if($(s))$(s).addEventListener(s==="#m-q"?"input":"change",zeig)});
  if($("#m-schul"))$("#m-schul").addEventListener("click",async()=>{
    if(mat.laeuft)return;
    if(!helferDa()||!schulHelferOk()){alertLeise("Für den Schulserver braucht die Startseite den Schulassistenz-Helfer ab Version 0.5. In chrome://extensions beim Schulassistenz-Helfer auf „Aktualisieren“ (↻) klicken, dann diese Seite neu laden ("+(/mac/i.test(navigator.platform||"")?"⌘R":"F5")+").");return}
    mat.laeuft=true;$("#m-schul").disabled=true;$("#m-toast").textContent="Frage Gruppenordner ab …";
    try{const alle=await schulGruppenListe();const gr=schulAuswahl(alle).filter(g=>alle.includes(g));
      if(!gr.length){alertLeise("Kein Gruppenordner ausgewählt. „Gruppenordner wählen“.");return}
      const e=await schulScannen(gr,n=>$("#m-toast").textContent=`Lese Schulserver … ${n} Dateien`);
      mat.schul={stand:new Date().toISOString(),gruppen:gr,eintraege:e};await IDB.set("schul-index",mat.schul);
      mat.laeuft=false;await zeigeMaterial();
      setTimeout(()=>{if($("#m-toast"))$("#m-toast").textContent=`${e.length} Dateien vom Schulserver eingelesen (nur gelesen, nichts verändert).${ordnerHandle?" „Für die KI speichern“ gibt der KI die Liste.":""}`},0);
    }catch(err){if(err&&err.anmelden){alertLeise("Bitte bei IServ anmelden: Im neuen Tab mit deinen IServ-Daten anmelden, dann hier noch einmal „Schulserver einlesen“.");try{await davRuf("anmelden",SCH.web+"/")}catch{}}
      else alertLeise("Schulserver nicht lesbar: "+(err&&err.message||err))}
    finally{mat.laeuft=false;if($("#m-schul"))$("#m-schul").disabled=false}
  });
  if($("#m-gwahl"))$("#m-gwahl").addEventListener("click",async()=>{
    const box=$("#m-gruppen");box.hidden=false;
    if(!helferDa()||!schulHelferOk()){box.textContent="Dafür braucht die Startseite den Schulassistenz-Helfer ab Version 0.5.";return}
    if((SCH.gruppen||[]).filter(Boolean).length){box.innerHTML=`Die Gruppenordner stehen fest in meine-einstellungen.js (schulordner.gruppen): ${esc(SCH.gruppen.join(", "))}.`;return}
    box.textContent="Frage Gruppenordner ab …";
    let alle;try{alle=await schulGruppenListe()}catch(err){if(err&&err.anmelden){box.textContent="Bitte zuerst bei IServ anmelden (neuer Tab), dann noch einmal.";try{await davRuf("anmelden",SCH.web+"/")}catch{}}else box.textContent="Schulserver nicht lesbar: "+(err&&err.message||err);return}
    const an=new Set(schulAuswahl(alle));
    box.innerHTML=`<p>Welche Gruppenordner sollen durchsucht werden? Klassen- und Kursgruppen sind abgewählt, weil dort Abgaben von Schülerinnen und Schülern liegen.</p>`+
      alle.map((g,i)=>`<label class="note m-check"><input type="checkbox" data-g="${i}" ${an.has(g)?"checked":""}> ${esc(g)}${SCH_KLASSE.test(g)?" <span class=\"pill open\">Klasse/Kurs</span>":""}</label>`).join("")+
      `<div class="actions"><button class="btn primary small" id="m-gok">Übernehmen</button></div>`;
    $("#m-gok").addEventListener("click",()=>{const w=alle.filter((g,i)=>box.querySelector(`[data-g="${i}"]`).checked);store.set("schul-gruppen",w);box.hidden=true;$("#m-toast").textContent=`${w.length} Gruppenordner gewählt. Jetzt „Schulserver einlesen“.`});
  });
  if($("#m-scan"))$("#m-scan").addEventListener("click",async()=>{
    if(mat.laeuft)return;mat.laeuft=true;$("#m-scan").disabled=true;$("#m-toast").textContent="Lese Ordner …";
    try{const e=await matScannen(mat.handle,n=>$("#m-toast").textContent=`Lese Ordner … ${n} Dateien`);
      mat.index={stand:new Date().toISOString(),ordner:mat.handle.name,eintraege:e};await IDB.set("material-index",mat.index);
      await matRegisterLesen();zeigeMaterial();
      setTimeout(()=>{if($("#m-toast"))$("#m-toast").textContent=`${e.length} Dateien eingelesen.${ordnerHandle?" Mit „Für die KI speichern“ kann die KI den Bestand auch lesen.":""}`},0);
    }catch(err){alertLeise("Einlesen fehlgeschlagen: "+(err&&err.message||err))}
    finally{mat.laeuft=false}
  });
  if($("#m-save"))$("#m-save").addEventListener("click",async()=>{try{await matBestandSpeichern();$("#m-toast").textContent="Gespeichert in materiallager\\"+[mat.index?"bestand.csv":"",schulAn()&&mat.schul?"bestand-schulserver.csv":""].filter(Boolean).join(" und ")+"."}catch(err){alertLeise(err.message||String(err))}});
  $("#m-ordner").addEventListener("click",async()=>{if(await matVerbinden()){store.set("schul-ohne-eigene",false);zeigeMaterial()}});
  $("#m-wb").addEventListener("click",()=>{const k=ALLE.find(x=>x.id==="wissensbasis");if(k)oeffne(k)});
  $("#p-close").addEventListener("click",zu);
  $("#m-q").focus({preventScroll:true});slot.scrollIntoView({block:"nearest",behavior:"smooth"});
}
async function matHinweis(roh){
  if(!mat.index){const c=await IDB.get("material-index");if(c&&Array.isArray(c.eintraege))mat.index=c}
  if(schulAn()&&!mat.schul){const c=await IDB.get("schul-index");if(c&&Array.isArray(c.eintraege))mat.schul=c}
  if(!mat.index&&!mat.schul)return;
  if($("#q").value.trim()!==roh)return;
  const t=matSuche(roh,{});if(!t.length)return;
  const d=document.createElement("div");d.className="empty m-hinweis";
  d.innerHTML=`<span>Im Materiallager: ${t.length} Datei${t.length===1?"":"en"} zu „${esc(roh)}“, z. B. ${esc(t[0].e.titel)}</span><button class="btn ghost small" style="justify-self:start">Material anzeigen</button>`;
  d.querySelector("button").addEventListener("click",()=>{store.set("mat-q",roh);store.set("mat-filter",{fach:"",jahrgang:"",art:"",wissen:false,quelle:""});zeigeMaterial()});
  $("#area").appendChild(d);
}

renderStatus();render();renderOrdner();renderWoche();ordnerStart(false).catch(()=>{}).then(davAutoAnmelden).finally(()=>setTimeout(()=>{einrBereit=true;renderEinrichtung()},1200));planAbrufen(true);kalAlleAbrufen();
if(store.get("kal-offen",false))zeigeKalender(true);
/* Termine aktuell halten: alle 30 Minuten, solange die Seite offen ist, und beim Zurückkehren auf die Seite (wenn älter als 10 Minuten) */
let zuletztAktualisiert=Date.now();
async function allesAktualisieren(){zuletztAktualisiert=Date.now();await planAbrufen(true);await kalAlleAbrufen();
  if(ordnerHandle&&ordner.zustand==="an"){try{await ordnerLesen(ordnerHandle);renderOrdner()}catch{}}}
setInterval(()=>{if(document.visibilityState==="visible")allesAktualisieren()},30*60*1000);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&Date.now()-zuletztAktualisiert>10*60*1000)allesAktualisieren()});
