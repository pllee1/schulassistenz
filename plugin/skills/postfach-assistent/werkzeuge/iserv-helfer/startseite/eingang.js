/* schulassistenz · Akten-Eingang (Startseite)
   Gehört zum Plugin und wird bei Updates ersetzt. Läuft nach start-a.js und nutzt dessen Funktionen
   (ordnerHandle, ordner, sdSchreib, sdZustand, abschnittErgaenzen, ordnerLesen, renderOrdner, store, esc, pfad).

   Wozu: Liegen die Schülerdaten auf IServ, kann Claude sie auf manchen PCs nicht erreichen (die Claude-App gibt
   Netzlaufwerke wie I: nicht frei). Claude legt bestätigte Akten-Einträge deshalb als Datei im Datenordner ab:
     <Datenordner>/akten-eingang/<JJJJ-MM-TT-HHMM>-<thema>.md
   Die Startseite zeigt sie an und trägt sie nach einem Klick („Übernehmen“) in die Akten auf IServ ein.
   Mit akten_eingang: "auto" in meine-einstellungen.js geschieht das ohne Klick, die Seite meldet es nur.
   Einträge, die schon wörtlich in der Akte stehen, werden übersprungen. Danach wird die Datei gelöscht;
   akten-eingang/protokoll.md hält nur Datum, Dateiname und Anzahl fest.

   Format (nur Kürzel, keine Namen):
     ### <lerngruppe>/<kürzel oder gruppe> · <Abschnitt>
     - <Eintrag wie in der Akte>
   Abschnitte: Leistungen, Lernstand, Arbeits- und Sozialverhalten, Ziele und Maßnahmen, Vereinbarungen, Termine,
   in gruppe.md zusätzlich Schwerpunkte, Unterricht.

   Damit Claude ohne Zugriff auf IServ die richtigen Kürzel und Schüler-Codes kennt, schreibt die Seite
   akten-eingang/lerngruppen.md: je Lerngruppe die Kürzel und die Code-Zuordnung (Code → Kürzel), ohne Namen
   und ohne Akteninhalt. */
(function(){
"use strict";
if(typeof sdSchreib!=="function"||typeof abschnittErgaenzen!=="function")return;
const ORDNER="akten-eingang";
const ABSCHNITTE=["Leistungen","Lernstand","Arbeits- und Sozialverhalten","Ziele und Maßnahmen","Vereinbarungen","Termine","Schwerpunkte","Unterricht"];
const NUR_GRUPPE=new Set(["Schwerpunkte","Unterricht"]);
const auto=()=>String((window.SA_EINSTELLUNGEN||{}).akten_eingang||"").toLowerCase()==="auto";
const EG={dateien:[],fehler:"",meldung:"",laeuft:false,offen:false};

/* ---------- Lesen und Prüfen ---------- */
async function eingangOrdner(anlegen){
  if(typeof ordnerHandle==="undefined"||!ordnerHandle)return null;
  try{return await ordnerHandle.getDirectoryHandle(ORDNER,anlegen?{create:true}:undefined)}catch{return null}}
async function schreibRecht(fragen){
  try{let p=await ordnerHandle.queryPermission({mode:"readwrite"});if(p!=="granted"&&fragen)p=await ordnerHandle.requestPermission({mode:"readwrite"});return p==="granted"}catch{return false}}

/* Zerlegt eine Eingangsdatei. Gibt {quelle, posten:[{gid,datei,abschnitt,zeilen:[]}], probleme:[]} zurück. */
function zerlegen(text){
  const quelle=((String(text).match(/^quelle:\s*(.+)$/mi)||[])[1]||"").trim();
  const posten=[],probleme=[];let akt=null;
  String(text).replace(/\r/g,"").split("\n").forEach((z,i)=>{
    const k=z.match(/^###\s+([^\s/]+)\/([^\s·]+)\s*·\s*(.+?)\s*$/);
    if(k){akt={gid:k[1].trim(),datei:k[2].trim(),abschnitt:k[3].trim(),zeilen:[],nr:i+1};posten.push(akt);return}
    if(/^-\s+\S/.test(z)){if(!akt){probleme.push(`Zeile ${i+1}: Eintrag ohne Überschrift „### Lerngruppe/Kürzel · Abschnitt“`);return}
      if(z.length>1500){probleme.push(`Zeile ${i+1}: Eintrag zu lang`);return}
      akt.zeilen.push(z.trimEnd())}});
  return {quelle,posten:posten.filter(p=>p.zeilen.length),probleme};
}
function pruefen(p){
  const g=ordner.gruppen.find(x=>x.id===p.gid);
  if(!g)return `Lerngruppe ${p.gid} gibt es nicht`;
  if(!ABSCHNITTE.includes(p.abschnitt))return `Abschnitt „${p.abschnitt}“ gibt es nicht`;
  if(p.datei==="gruppe")return "";
  if(!/^[A-Za-zÄÖÜ]{1,4}\d{1,4}$/.test(p.datei))return `„${p.datei}“ ist kein Kürzel`;
  if(!g.akten.some(a=>a.kuerzel===p.datei))return `Akte ${p.gid}/${p.datei} gibt es nicht`;
  if(NUR_GRUPPE.has(p.abschnitt))return `„${p.abschnitt}“ gibt es nur in gruppe.md`;
  return "";
}
async function einlesen(){
  const d=await eingangOrdner(false);if(!d){EG.dateien=[];return}
  const l=[];
  for await(const [name,fh] of d.entries()){
    if(fh.kind!=="file"||!/\.md$/i.test(name)||/^(protokoll|lerngruppen|liesmich)\.md$/i.test(name))continue;
    let text="";try{text=await (await fh.getFile()).text()}catch{continue}
    const z=zerlegen(text);const fehlerListe=[...z.probleme];
    for(const p of z.posten){const f=pruefen(p);if(f)fehlerListe.push(f)}
    l.push({name,quelle:z.quelle,posten:z.posten,fehler:fehlerListe,anzahl:z.posten.reduce((s,p)=>s+p.zeilen.length,0)});
  }
  l.sort((a,b)=>a.name.localeCompare(b.name));EG.dateien=l;
}

/* ---------- Übernehmen ---------- */
async function uebernehmen(datei){
  const sd=await sdSchreib();
  const lg=await sd.getDirectoryHandle("lerngruppen");
  // je Akte alle Zeilen zusammen schreiben (eine Schreibung je Datei)
  const jeDatei=new Map();
  for(const p of datei.posten){const key=p.gid+"/"+p.datei;if(!jeDatei.has(key))jeDatei.set(key,[]);jeDatei.get(key).push(p)}
  let neu=0,doppelt=0;
  for(const [key,liste] of jeDatei){
    const [gid,dn]=key.split("/");const gd=await lg.getDirectoryHandle(gid);
    const fh=await gd.getFileHandle((dn==="gruppe"?"gruppe":dn)+".md");
    let t=await (await fh.getFile()).text();const vorher=t;
    for(const p of liste)for(const z of p.zeilen){
      if(t.split("\n").some(x=>x.trimEnd()===z)){doppelt++;continue}
      t=abschnittErgaenzen(t,p.abschnitt,z);neu++}
    if(t!==vorher){const w=await fh.createWritable();await w.write(t);await w.close()}
  }
  return {neu,doppelt,akten:jeDatei.size};
}
async function protokollieren(name,r){
  try{const d=await eingangOrdner(true);let alt="";try{alt=await (await (await d.getFileHandle("protokoll.md")).getFile()).text()}catch{}
    if(!alt)alt="# Akten-Eingang: Protokoll\nNur Datum, Datei und Anzahl. Keine Schülerdaten.\n\n";
    const jetzt=new Date();const zeit=`${heuteISO()} ${String(jetzt.getHours()).padStart(2,"0")}:${String(jetzt.getMinutes()).padStart(2,"0")}`;
    const w=await (await d.getFileHandle("protokoll.md",{create:true})).createWritable();
    await w.write(alt.replace(/\s*$/,"\n")+`- ${zeit} | ${name} | ${r.neu} eingetragen, ${r.doppelt} schon vorhanden, ${r.akten} Akten\n`);await w.close()}catch{}
}
async function abarbeiten(namen,fragen){
  if(EG.laeuft)return;EG.laeuft=true;EG.fehler="";
  try{
    if(!await schreibRecht(fragen))throw new Error("Die Seite braucht Schreibzugriff auf den Datenordner, um die Eingangsdatei danach zu löschen. Im Chrome-Fenster „Bei jedem Besuch zulassen“ wählen.");
    const d=await eingangOrdner(false);let summe={neu:0,doppelt:0,akten:0},n=0;
    for(const datei of EG.dateien.filter(x=>namen.includes(x.name))){
      if(datei.fehler.length)continue;
      const r=await uebernehmen(datei);
      await d.removeEntry(datei.name);await protokollieren(datei.name,r);
      summe.neu+=r.neu;summe.doppelt+=r.doppelt;summe.akten+=r.akten;n++}
    EG.meldung=n?`Von der KI übernommen: ${summe.neu} ${summe.neu===1?"Eintrag":"Einträge"} in ${summe.akten} ${summe.akten===1?"Akte":"Akten"}${summe.doppelt?`, ${summe.doppelt} standen schon drin`:""}.`:"";
    if(n){try{await ordnerLesen(ordnerHandle);renderOrdner()}catch{}}
  }catch(e){EG.fehler=(e&&e.message)||"Übernehmen hat nicht geklappt."}
  finally{EG.laeuft=false}
  await einlesen().catch(()=>{});anzeigen();
}
async function verwerfen(name){
  try{if(!await schreibRecht(true))throw new Error("Ohne Schreibzugriff auf den Datenordner lässt sich die Datei nicht löschen.");
    const d=await eingangOrdner(false);await d.removeEntry(name);await protokollieren(name,{neu:0,doppelt:0,akten:0})}
  catch(e){EG.fehler=e.message}
  await einlesen().catch(()=>{});anzeigen();
}

/* ---------- Übersicht für Claude: Kürzel und Code-Zuordnung, ohne Namen ---------- */
let letzteUebersicht="";
async function uebersichtSchreiben(){
  if(ordner.zustand!=="an"||!ordner.gruppen.length||!await schreibRecht(false))return;
  const teile=["---","art: akten-eingang-uebersicht",`stand: ${heuteISO()}`,"---",
    "# Lerngruppen und Kürzel (für die KI)","Von der Startseite geschrieben, ohne Namen und ohne Akteninhalt. Nicht von Hand ändern.",
    "Akten-Einträge als Datei in diesen Ordner legen (Format siehe Skill lernstandsakte). Die Startseite trägt sie auf IServ ein.",""];
  for(const g of ordner.gruppen){
    const ka=g.akten.filter(a=>/^[A-Za-zÄÖÜ]{1,4}\d{1,4}$/.test(a.kuerzel)).map(a=>a.kuerzel).sort((a,b)=>a.localeCompare(b,"de",{numeric:true}));
    teile.push(`## ${g.id}`,`kuerzel: ${ka.join(", ")}`);
    const cz=g.akten.find(a=>a.kuerzel.toLowerCase()==="code-zuordnung");
    if(cz){const z=cz.text.split("\n").filter(l=>/^\s*[A-Za-z]{1,4}\d{2,4}\s*\|\s*[A-Za-zÄÖÜ]{1,4}\d{1,4}\s*$/.test(l)).map(l=>l.trim());if(z.length)teile.push("code-zuordnung:",...z)}
    teile.push("")}
  const text=teile.join("\n");if(text===letzteUebersicht)return;
  try{const d=await eingangOrdner(true);let alt="";try{alt=await (await (await d.getFileHandle("lerngruppen.md")).getFile()).text()}catch{}
    if(alt.replace(/^stand:.*$/m,"")!==text.replace(/^stand:.*$/m,"")){const w=await (await d.getFileHandle("lerngruppen.md",{create:true})).createWritable();await w.write(text);await w.close()}
    letzteUebersicht=text}catch{}
}

/* ---------- Anzeige ---------- */
const css=document.createElement("style");
css.textContent=`#eingang-box{background:var(--surface);border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:10px;padding:10px 14px;display:grid;gap:8px}
#eingang-box.ok{border-left-color:var(--ok)}#eingang-box.err{border-left-color:var(--err)}
#eingang-box p{margin:0;font-size:14px}#eingang-box .note{font-size:12.5px;color:var(--muted)}
#eingang-box .zeile{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.eg-datei{border:1px solid var(--line);border-radius:8px;padding:8px 10px;display:grid;gap:6px}
.eg-datei b{font-family:var(--f-mono);font-size:12.5px;overflow-wrap:anywhere}
.eg-datei pre{margin:0;max-height:260px;overflow:auto;background:var(--bg);border-radius:6px;padding:6px 8px;font-size:12px;white-space:pre-wrap}
.eg-datei .warn{color:var(--warn);font-size:12.5px}`;
document.head.appendChild(css);
const box=document.createElement("section");box.id="eingang-box";box.hidden=true;box.setAttribute("aria-label","Akten-Einträge von der KI");
{const h=document.getElementById("hinweise"),vor=document.getElementById("einr");if(h)h.appendChild(box);else if(vor)vor.after(box);else document.querySelector(".wrap").prepend(box)}

function vorschau(datei){
  return datei.posten.map(p=>`${p.gid}/${p.datei} · ${p.abschnitt}\n${p.zeilen.join("\n")}`).join("\n\n");
}
function anzeigen(){
  if(ordner.zustand!=="an"){box.hidden=true;return}
  const html=[];let art="";
  const d=EG.dateien;
  if(d.length){
    const ok=d.filter(x=>!x.fehler.length),n=ok.reduce((s,x)=>s+x.anzahl,0);
    const bereit=typeof sdZustand==="undefined"||sdZustand==="an";
    if(ok.length)html.push(`<p><b>Die KI hat ${n} ${n===1?"Akten-Eintrag":"Akten-Einträge"} abgelegt.</b> ${ok.map(x=>esc(x.quelle||x.name)).join(" · ")}</p>`);
    else html.push(`<p><b>${d.length===1?"Eine Datei":d.length+" Dateien"} von der KI ${d.length===1?"kann":"können"} nicht übernommen werden.</b></p>`);
    if(ok.length)html.push(`<p class="note">Sie liegen in <span class="path">${esc(pfad(ORDNER+"/"))}</span> und kommen erst mit „Übernehmen“ in die Akten${typeof sdDav==="function"&&sdDav()?" auf IServ":""}. Was schon wörtlich drinsteht, wird übersprungen.</p>`);
    if(!bereit)html.push(`<p class="note">Erst den Schülerdaten-Ordner verbinden bzw. bei IServ anmelden (Lerngruppen), dann übernehmen.</p>`);
    html.push(`<div class="zeile">${ok.length&&bereit?`<button class="btn primary small" id="eg-alle">Übernehmen (${n})</button>`:""}<button class="btn ghost small" id="eg-zeigen">${EG.offen?"Einträge ausblenden":"Einträge ansehen"}</button></div>`);
    if(EG.offen||d.some(x=>x.fehler.length))for(const [i,x] of d.entries()){
      html.push(`<div class="eg-datei"><b>${esc(x.name)}</b>${x.quelle?`<span class="note">${esc(x.quelle)}</span>`:""}
        ${x.fehler.length?`<span class="warn">Wird nicht übernommen: ${esc(x.fehler.slice(0,4).join("; "))}${x.fehler.length>4?" …":""}. Bitte die KI bitten, die Datei zu berichtigen.</span>`:""}
        ${EG.offen?`<pre>${esc(vorschau(x))}</pre>`:""}
        <div class="zeile">${!x.fehler.length&&bereit?`<button class="btn ghost small" data-eg-nimm="${i}">Nur diese übernehmen</button>`:""}<button class="btn ghost small" data-eg-weg="${i}">Verwerfen</button></div></div>`)}
  }
  if(EG.meldung){art="ok";html.push(`<div class="zeile"><p>${esc(EG.meldung)}</p><button class="btn ghost small" id="eg-ok">OK</button></div>`)}
  if(EG.fehler){art="err";html.push(`<p class="note">Akten-Eingang: ${esc(EG.fehler)}</p>`)}
  if(!html.length){box.hidden=true;return}
  box.className=art;box.innerHTML=html.join("");box.hidden=false;
  const an=(sel,fn)=>box.querySelectorAll(sel).forEach(b=>b.addEventListener("click",()=>fn(b)));
  an("#eg-alle",()=>abarbeiten(EG.dateien.map(x=>x.name),true));
  an("#eg-zeigen",()=>{EG.offen=!EG.offen;anzeigen()});
  an("#eg-ok",()=>{EG.meldung="";anzeigen()});
  an("[data-eg-nimm]",b=>abarbeiten([EG.dateien[+b.dataset.egNimm].name],true));
  an("[data-eg-weg]",b=>{const x=EG.dateien[+b.dataset.egWeg];if(confirmLeise(b,x))verwerfen(x.name)});
}
/* Verwerfen erst beim zweiten Klick (kein Browser-Dialog) */
function confirmLeise(b,x){if(b.dataset.sicher)return true;b.dataset.sicher="1";b.textContent=`Wirklich verwerfen (${x.anzahl})?`;return false}

/* ---------- Ablauf ---------- */
async function pruefenUndZeigen(){
  if(ordner.zustand!=="an")return anzeigen();
  await einlesen().catch(e=>{EG.fehler=e.message});
  uebersichtSchreiben().catch(()=>{});
  const bereit=typeof sdZustand==="undefined"||sdZustand==="an";
  if(auto()&&bereit&&EG.dateien.some(x=>!x.fehler.length)&&await schreibRecht(false))return abarbeiten(EG.dateien.filter(x=>!x.fehler.length).map(x=>x.name),false);
  anzeigen();
}
window.saEingang={pruefen:pruefenUndZeigen,zerlegen,_EG:EG};
const origRender=renderOrdner;
renderOrdner=function(){const r=origRender.apply(this,arguments);if(!EG.laeuft)setTimeout(()=>pruefenUndZeigen().catch(()=>{}),0);return r};
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!EG.laeuft)pruefenUndZeigen().catch(()=>{})});
setInterval(()=>{if(!document.hidden&&!EG.laeuft)pruefenUndZeigen().catch(()=>{})},120000);
})();
