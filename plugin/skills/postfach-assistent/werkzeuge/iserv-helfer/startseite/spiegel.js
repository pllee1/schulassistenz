/* schulassistenz · Automatische Doppelsicherung der Schülerdaten („Spiegel“, ab Helfer 0.47)
   Gehört zum Plugin und wird bei Updates ersetzt. Läuft nach start-a.js und sicherung.js und nutzt deren Funktionen.

   Gilt, wenn die Schülerdaten auf IServ liegen (Einstellung schuelerdaten = https://…/webdav/Files/…).
   - IServ bleibt der Hauptort. Jede Änderung, die über die Startseite auf IServ landet, wird gleich danach zusätzlich
     verschlüsselt in den Datenordner geschrieben: <Datenordner>/schuelerdaten-spiegel/spiegel-<gerät>.saspiegel.
     Beim Öffnen der Startseite und wenn das Fenster nach längerer Pause wieder aktiv wird, gleicht sie IServ und Spiegel ab
     (so kommen auch Änderungen mit, die Claude über das IServ-Laufwerk gemacht hat).
   - Tagesstände: Vor der ersten Änderung eines neuen Tages bleibt der alte Stand als tag-JJJJ-MM-TT-<gerät>.saspiegel liegen,
     7 Tage lang. So lässt sich auch ein versehentliches Löschen von gestern zurückholen.
   - IServ nicht erreichbar: Die Startseite arbeitet aus dem Spiegel weiter (Hinweis oben). Änderungen landen im Spiegel und
     werden automatisch auf IServ übertragen, sobald IServ wieder geht (Prüfung alle 2 Minuten).
   - Konflikt (dieselbe Datei auf IServ und im Spiegel geändert): nichts wird überschrieben. Die Startseite zeigt beide Fassungen,
     du wählst; die andere bleibt als Kopie auf IServ unter sicherungen/konflikte/.
   - Schlüssel: zufälliger AES-256-Schlüssel. Auf jedem PC liegt er unauslesbar im Browser (IndexedDB, nicht exportierbar).
     Zusätzlich ist er mit dem Notfall-Passwort (PBKDF2, 310 000 Runden) verschlüsselt im Kopf jeder Spiegel-Datei;
     das Passwort braucht man nur auf einem neuen PC oder nach dem Löschen der Browserdaten. Es wird nirgends gespeichert.
   - Lesbare Kopie für Claude während eines Ausfalls: <Datenordner>/schuelerdaten-ausweich/ (nur auf Knopfdruck). Änderungen darin
     übernimmt die Startseite in den Spiegel; ist IServ wieder da, wird die Kopie gelöscht.
   Dateiformat: "SASPIEGEL1\n" · Länge Kopf (4 Byte) · Kopf (JSON: Gerät, Stand, Schlüsselhülle; keine Schülerdaten) · IV · AES-GCM(ZIP).
   Einstellung: spiegel:false in meine-einstellungen.js schaltet die Doppelsicherung aus. */
(function(){
"use strict";
if(typeof sdRoot!=="function"||typeof DavDatei==="undefined"||!window.saSicherung)return;
const S=window.saSicherung;
const ORDNER="schuelerdaten-spiegel",KOPIE="schuelerdaten-ausweich";
const BEREICH=["lerngruppen","kuerzellisten","ausgaben","archiv"];
const MAGIC=new TextEncoder().encode("SASPIEGEL1\n");
const TAGE_BEHALTEN=7,ITER=310000,PRUEF_MS=120000,FRISCH_MS=20*60000;
const te=new TextEncoder(),td=new TextDecoder();
const b64=u=>davB64(u),ub64=s=>new Uint8Array(davBuf(s));
const aus=()=>E.spiegel===false||!sdDav();
const imBereich=rel=>BEREICH.includes(rel.split("/")[0]);
const unsinn=rel=>/(^|\/)(~\$|\.~lock)/.test(rel)||/(^|\/)(desktop\.ini|Thumbs\.db)$/i.test(rel)||rel.split("/").includes("..");
const stempel=()=>{const d=new Date(),z=n=>String(n).padStart(2,"0");return heuteISO()+"-"+z(d.getHours())+z(d.getMinutes())};
const zeitDE=iso=>{if(!iso)return "";const d=new Date(iso),z=n=>String(n).padStart(2,"0");return `${datumDE(iso.slice(0,10)===heuteISO()?heuteISO():`${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`)}, ${z(d.getHours())}:${z(d.getMinutes())} Uhr`};
const tagVon=iso=>{const d=new Date(iso),z=n=>String(n).padStart(2,"0");return `${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`};
async function hash(u){const h=new Uint8Array(await crypto.subtle.digest("SHA-256",u));let s="";for(let i=0;i<16;i++)s+=h[i].toString(16).padStart(2,"0");return s}
const bytesVon=async teile=>new Uint8Array(await new Blob(teile).arrayBuffer());

/* ---------- Zustand ---------- */
const SP={key:null,huelle:null,geraet:null,geladen:false,inhalt:new Map(),basis:{},konflikte:{},kopie:{},stand:null,
  offline:false,seit:null,leer:new Set(),still:0,recht:"?",fehler:"",meldung:"",letzteRoot:null,zuletztFrisch:0,uebertragen:0};

/* ---------- Schlüssel ---------- */
async function pwSchluessel(pw,salz,iter){const k=await crypto.subtle.importKey("raw",te.encode(pw),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt:salz,iterations:iter||ITER,hash:"SHA-256"},k,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
async function schluesselLaden(){
  SP.geraet=await IDB.get("spiegel-geraet");
  if(!SP.geraet){SP.geraet=Math.random().toString(36).slice(2,8);await IDB.set("spiegel-geraet",SP.geraet)}
  const k=await IDB.get("spiegel-schluessel");if(k&&k.key&&k.huelle){SP.key=k.key;SP.huelle=k.huelle}}
async function schluesselNeu(pw){
  const roh=crypto.getRandomValues(new Uint8Array(32)),salz=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const dek=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await pwSchluessel(pw,salz),roh));
  const key=await crypto.subtle.importKey("raw",roh,{name:"AES-GCM"},false,["encrypt","decrypt"]);roh.fill(0);
  SP.key=key;SP.huelle={salz:b64(salz),iv:b64(iv),dek:b64(dek),iter:ITER};await IDB.set("spiegel-schluessel",{key,huelle:SP.huelle})}
async function schluesselAusHuelle(huelle,pw){
  let roh;try{roh=new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:ub64(huelle.iv)},await pwSchluessel(pw,ub64(huelle.salz),huelle.iter),ub64(huelle.dek)))}
  catch{throw new Error("Das Notfall-Passwort stimmt nicht.")}
  const key=await crypto.subtle.importKey("raw",roh,{name:"AES-GCM"},false,["encrypt","decrypt"]);roh.fill(0);
  SP.key=key;SP.huelle=huelle;await IDB.set("spiegel-schluessel",{key,huelle})}

/* ---------- Datei packen / lesen ---------- */
async function packen(){
  const dateien=[];for(const [rel,b] of SP.inhalt)dateien.push({rel:"d/"+rel,bytes:b});
  const konf={};for(const [rel,k] of Object.entries(SP.konflikte)){konf[rel]={seit:k.seit,iserv:k.iserv};if(k.bytes)dateien.push({rel:"k/"+rel,bytes:k.bytes})}
  dateien.push({rel:"spiegel.json",bytes:te.encode(JSON.stringify({v:1,stand:SP.stand,basis:SP.basis,konflikte:konf,kopie:SP.kopie,weg:[...(SP.weg||[])]}))});
  const zip=await S.zipBauen(dateien);
  const kopf=te.encode(JSON.stringify({v:1,programm:"schulassistenz",geraet:SP.geraet,stand:SP.stand,huelle:SP.huelle}));
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const c=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:kopf},SP.key,zip));
  const len=new Uint8Array(4);new DataView(len.buffer).setUint32(0,kopf.length,true);
  return bytesVon([MAGIC,len,kopf,iv,c])}
function kopfLesen(u){
  if(u.length<MAGIC.length+4||!MAGIC.every((b,i)=>u[i]===b))throw new Error("Keine Spiegel-Datei.");
  const o=MAGIC.length,n=new DataView(u.buffer,u.byteOffset+o,4).getUint32(0,true),kb=u.subarray(o+4,o+4+n);
  return {kopf:JSON.parse(td.decode(kb)),kb,rest:u.subarray(o+4+n)}}
async function oeffnen(u,key){
  const {kopf,kb,rest}=kopfLesen(u);let zip;
  try{zip=new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:rest.subarray(0,12),additionalData:kb},key||SP.key,rest.subarray(12)))}
  catch{throw new Error("Die Spiegel-Datei ließ sich mit dem Schlüssel dieses PCs nicht öffnen.")}
  const ein=await S.zipEntpacken(zip);const meta=JSON.parse(td.decode((ein.find(x=>x.rel==="spiegel.json")||{bytes:te.encode("{}")}).bytes));
  const inhalt=new Map(),k=new Map();for(const x of ein){if(x.rel.startsWith("d/"))inhalt.set(x.rel.slice(2),x.bytes);else if(x.rel.startsWith("k/"))k.set(x.rel.slice(2),x.bytes)}
  const konflikte={};for(const [rel,v] of Object.entries(meta.konflikte||{}))konflikte[rel]={...v,bytes:k.get(rel)||null};
  return {kopf,inhalt,basis:meta.basis||{},konflikte,kopie:meta.kopie||{},weg:new Set(meta.weg||[]),stand:meta.stand||kopf.stand}}
function uebernehmen(x){SP.inhalt=x.inhalt;SP.weg=x.weg||new Set();SP.basis=x.basis;SP.konflikte=x.konflikte;SP.kopie=x.kopie;SP.stand=x.stand;SP.geladen=true}

/* ---------- Ordner im Datenordner ---------- */
async function recht(fragen){
  if(!ordnerHandle)return "aus";
  let p="prompt";try{p=await ordnerHandle.queryPermission({mode:"readwrite"});if(p!=="granted"&&fragen)p=await ordnerHandle.requestPermission({mode:"readwrite"})}catch{}
  SP.recht=p;return p}
async function spOrdner(anlegen){
  if(!ordnerHandle)return null;
  if(anlegen&&await recht(false)!=="granted")return null;
  try{return await ordnerHandle.getDirectoryHandle(ORDNER,anlegen?{create:true}:undefined)}catch{return null}}
const eigenName=()=>`spiegel-${SP.geraet}.saspiegel`;
async function lies(fh){return new Uint8Array(await (await fh.getFile()).arrayBuffer())}
async function spiegelListe(){
  const d=await spOrdner(false);if(!d)return [];const r=[];
  for await(const [n,h] of d.entries()){if(h.kind!=="file"||!/^spiegel-[a-z0-9]+\.saspiegel$/i.test(n))continue;
    try{const u=await lies(h);r.push({name:n,u,kopf:kopfLesen(u).kopf})}catch{}}
  return r.sort((a,b)=>String(b.kopf.stand||"").localeCompare(String(a.kopf.stand||""))||(a.name===eigenName()?-1:1))}
async function tagesListe(){
  const d=await spOrdner(false);if(!d)return [];const r=[];
  for await(const [n,h] of d.entries()){const m=n.match(/^tag-(\d{4}-\d{2}-\d{2})-([a-z0-9]+)\.saspiegel$/i);if(h.kind==="file"&&m)r.push({name:n,h,tag:m[1],geraet:m[2]})}
  return r.sort((a,b)=>b.tag.localeCompare(a.tag))}

/* Spiegel schreiben (mit Tagesstand des Vortags und Aufräumen) */
let speichernT=null,speichernL=null;
function speichernBald(ms){clearTimeout(speichernT);speichernT=setTimeout(()=>speichern().catch(fehlerMerken),ms||400)}
async function speichern(){
  if(!SP.key)return;if(speichernL)await speichernL;
  speichernL=(async()=>{
    const d=await spOrdner(true);if(!d){SP.fehler="";anzeigen();return}
    SP.stand=new Date().toISOString();
    let alt=null;try{alt=await lies(await d.getFileHandle(eigenName()))}catch{}
    if(alt){try{const tag=tagVon(kopfLesen(alt).kopf.stand||"");if(tag&&tag<heuteISO()){const n=`tag-${tag}-${SP.geraet}.saspiegel`;
      let da=false;try{await d.getFileHandle(n);da=true}catch{}if(!da)await schreibe(d,n,alt)}}catch{}}
    await schreibe(d,eigenName(),await packen());
    const grenze=new Date(Date.now()-TAGE_BEHALTEN*864e5);const g=tagVon(grenze.toISOString());
    for(const t of await tagesListe())if(t.geraet===SP.geraet&&t.tag<g){try{await d.removeEntry(t.name)}catch{}}
    SP.fehler="";
  })();
  try{await speichernL}finally{speichernL=null;anzeigen()}}
function fehlerMerken(e){console.warn("Doppelsicherung:",e);SP.fehler=(e&&e.message)||String(e);anzeigen()}

/* ---------- Dateien auf IServ ---------- */
async function iservLesen(root){
  const m=new Map();for(const f of await S.einsammeln(root))if(!unsinn(f.rel))m.set(f.rel,f.bytes);return m}
async function relLesen(root,rel){try{let d=root;const t=rel.split("/");for(const x of t.slice(0,-1))d=await d.getDirectoryHandle(x);return await lies(await d.getFileHandle(t[t.length-1]))}catch{return null}}
async function relSchreiben(root,rel,bytes){let d=root;const t=rel.split("/");for(const x of t.slice(0,-1))d=await d.getDirectoryHandle(x,{create:true});
  SP.still++;try{await schreibe(d,t[t.length-1],bytes)}finally{SP.still--}}
async function relLoeschen(root,rel){try{let d=root;const t=rel.split("/");for(const x of t.slice(0,-1))d=await d.getDirectoryHandle(x);SP.still++;try{await d.removeEntry(t[t.length-1])}finally{SP.still--}}catch{}}
async function konfliktKopie(root,rel,bytes,wer){
  if(!bytes)return;const d=await (await root.getDirectoryHandle("sicherungen",{create:true})).getDirectoryHandle("konflikte",{create:true});
  const name=rel.replace(/\//g,"__").replace(/(\.[^._]*)?$/,m=>`-${wer}-${stempel()}${m}`);SP.still++;try{await schreibe(d,name,bytes)}finally{SP.still--}}

/* ---------- Abgleich IServ ↔ Spiegel (drei Stände: IServ, Spiegel, gemeinsamer Stand beim letzten Abgleich) ---------- */
let abgleichL=null,nochmal=false,abgleichT=null;
function abgleichBald(ms){clearTimeout(abgleichT);abgleichT=setTimeout(()=>abgleich().catch(fehlerMerken),ms||1500)}
async function abgleich(frisch){
  if(abgleichL){nochmal=true;return abgleichL}
  abgleichL=(async()=>{do{nochmal=false;await abgleichEinmal(frisch);frisch=false}while(nochmal)})();
  try{return await abgleichL}finally{abgleichL=null}}
async function abgleichEinmal(frisch){
  if(aus()||!SP.key||SP.offline||sdZustand!=="an"||!(sdHandle instanceof DavOrdner))return;
  if(await recht(false)!=="granted"){anzeigen();return}
  if(!SP.geladen){try{const d=await spOrdner(false);if(d)uebernehmen(await oeffnen(await lies(await d.getFileHandle(eigenName()))))}catch(e){if(e&&e.name!=="NotFoundError"&&!/nicht gefunden/i.test(e.message||""))console.warn(e)}SP.geladen=true}
  let root=sdHandle;
  if(frisch){root=new DavOrdner(String(E.schuelerdaten).trim().replace(/\/?$/,"/"),"schuelerdaten");SP.zuletztFrisch=Date.now()}
  const iserv=await iservLesen(root);
  {const frist=S.fristTeilen([...SP.inhalt].map(([rel,bytes])=>({rel,bytes}))).frist;for(const f of frist)if(imBereich(f.rel))SP.inhalt.delete(f.rel)}   // Löschfrist gilt auch im Spiegel
  const B0={...SP.basis},ih={},mh={};for(const [r,b] of iserv)ih[r]=await hash(b);for(const [r,b] of SP.inhalt)mh[r]=await hash(b);
  let geaendert=!SP.stand,hoch=0;
  const alle=new Set([...Object.keys(ih),...Object.keys(mh),...Object.keys(SP.basis)]);
  for(const rel of alle){
    const I=ih[rel],M=mh[rel],B=SP.basis[rel];
    if(!imBereich(rel)){   // offline außerhalb der Akten angelegt (z. B. sicherungen/): nur hochladen, dann aus dem Spiegel nehmen
      if(M){const da=await relLesen(sdHandle,rel);if(!da)await relSchreiben(sdHandle,rel,SP.inhalt.get(rel));else if(await hash(da)!==M)await konfliktKopie(sdHandle,rel,SP.inhalt.get(rel),"sicherung");hoch++}
      SP.inhalt.delete(rel);delete SP.basis[rel];geaendert=true;continue}
    if(I===M){if(B!==I){if(I)SP.basis[rel]=I;else delete SP.basis[rel];geaendert=true}continue}
    if(M===B||!M&&I){   // nur IServ geändert (oder im Spiegel gelöscht, auf IServ geändert): IServ gilt
      if(I)SP.inhalt.set(rel,iserv.get(rel));else SP.inhalt.delete(rel);
      if(I)SP.basis[rel]=I;else delete SP.basis[rel];geaendert=true;continue}
    if(I===B||!I){        // nur im Spiegel geändert (während IServ weg war), oder auf IServ inzwischen gelöscht: auf IServ bringen
      await relSchreiben(sdHandle,rel,SP.inhalt.get(rel));SP.basis[rel]=M;hoch++;geaendert=true;continue}
    // beide geändert: IServ bleibt, Spiegel-Fassung wartet auf deine Wahl
    SP.konflikte[rel]={bytes:SP.inhalt.get(rel),seit:SP.stand||new Date().toISOString(),iserv:I};
    SP.inhalt.set(rel,iserv.get(rel));SP.basis[rel]=I;geaendert=true}
  for(const rel of Object.keys(SP.basis))if(!SP.inhalt.has(rel)){delete SP.basis[rel];geaendert=true}
  // Dateien, die im Spiegel offline gelöscht wurden, während IServ sie unverändert hatte
  if(SP.weg&&SP.weg.size){for(const rel of SP.weg){if(ih[rel]&&ih[rel]===B0[rel]&&!mh[rel]){await relLoeschen(sdHandle,rel);delete SP.basis[rel];SP.inhalt.delete(rel);hoch++;geaendert=true}}SP.weg.clear()}
  if(hoch){SP.uebertragen+=hoch;if(window.ordnerLesen&&ordnerHandle){try{await ordnerLesen(ordnerHandle);renderOrdner()}catch{}}}
  if(geaendert)await speichern();else anzeigen()}

/* ---------- Ohne IServ weiterarbeiten: Ordner-Objekte über dem Spiegel ---------- */
const nichtDa=n=>new DOMException("Nicht gefunden: "+n,"NotFoundError");
class SpDatei{constructor(rel,name){this.kind="file";this.rel=rel;this.name=name}
  async getFile(){const b=SP.inhalt.get(this.rel);if(!b)throw nichtDa(this.name);const buf=b.slice().buffer;
    return {size:buf.byteLength,name:this.name,lastModified:Date.now(),arrayBuffer:async()=>buf.slice(0),text:async()=>td.decode(buf)}}
  async createWritable(){const self=this,teile=[];return {write:async d=>{teile.push(d&&d.type==="write"?d.data:d)},close:async()=>{SP.inhalt.set(self.rel,await bytesVon(teile));if(SP.weg)SP.weg.delete(self.rel);speichernBald()}}}
  async queryPermission(){return "granted"}async requestPermission(){return "granted"}}
class SpOrdner{constructor(pre,name){this.kind="directory";this.pre=pre;this.name=name}
  kinder(){const m=new Map();
    for(const rel of [...SP.inhalt.keys(),...SP.leer]){if(!rel.startsWith(this.pre))continue;const rest=rel.slice(this.pre.length);if(!rest)continue;const i=rest.indexOf("/");
      if(i<0)m.set(rest,"f");else if(!m.has(rest.slice(0,i)))m.set(rest.slice(0,i),"d")}
    return m}
  async getDirectoryHandle(n,o){const k=this.kinder().get(n);if(k==="f")throw new DOMException(n+" ist eine Datei","TypeMismatchError");
    if(!k){if(!(o&&o.create))throw nichtDa(n);SP.leer.add(this.pre+n+"/")}return new SpOrdner(this.pre+n+"/",n)}
  async getFileHandle(n,o){const k=this.kinder().get(n);if(k==="d")throw new DOMException(n+" ist ein Ordner","TypeMismatchError");
    if(!k){if(!(o&&o.create))throw nichtDa(n);SP.inhalt.set(this.pre+n,new Uint8Array(0));speichernBald()}return new SpDatei(this.pre+n,n)}
  async removeEntry(n){const p=this.pre+n;let x=false;SP.weg=SP.weg||new Set();
    for(const r of [...SP.inhalt.keys()])if(r===p||r.startsWith(p+"/")){SP.inhalt.delete(r);SP.weg.add(r);x=true}
    for(const d of [...SP.leer])if(d.startsWith(p+"/")){SP.leer.delete(d);x=true}
    if(!x)throw nichtDa(n);speichernBald()}
  async *entries(){for(const [n,k] of this.kinder())yield [n,k==="d"?new SpOrdner(this.pre+n+"/",n):new SpDatei(this.pre+n,n)]}
  async *keys(){for(const n of this.kinder().keys())yield n}
  async *values(){for await(const [,h] of this.entries())yield h}
  async queryPermission(){return "granted"}async requestPermission(){return "granted"}}

let pruefT=null;
async function offlineGehen(){
  if(SP.offline||!SP.key||!ordnerHandle)return false;
  const liste=await spiegelListe();if(!liste.length)return false;
  let x=null;for(const s of liste){try{x=await oeffnen(s.u);break}catch(e){console.warn(e)}}
  if(!x)return false;
  uebernehmen(x);SP.seit=x.stand;SP.weg=SP.weg||new Set();
  await kopieEinlesen();
  SP.offline=true;sdHandle=new SpOrdner("","schuelerdaten");sdZustand="an";
  clearInterval(pruefT);pruefT=setInterval(()=>iservPruefen(false),PRUEF_MS);
  try{await ordnerLesen(ordnerHandle)}catch{}renderOrdner();if(typeof renderStatus==="function")renderStatus();anzeigen();return true}
let pruefL=false;
async function iservPruefen(sichtbar){
  if(!SP.offline||pruefL)return;pruefL=true;
  if(sichtbar){SP.meldung="Prüfe IServ …";anzeigen()}
  try{
    const h=new DavOrdner(String(E.schuelerdaten).trim().replace(/\/?$/,"/"),"schuelerdaten");
    // Ab 0.54.1: Fragt IServ nach der Anmeldung, bleibt die Startseite im Spiegel (sonst Sackgasse, wenn IServ nach der Anmeldung gestört ist).
    try{await h.laden()}catch(e){SP.anmelden=!!(e&&e.anmelden);
      if(sichtbar||SP.anmelden){SP.meldung=SP.anmelden?"IServ fragt nach deiner Anmeldung. Du arbeitest weiter mit der Sicherung, bis die Anmeldung geklappt hat.":"IServ ist noch nicht erreichbar.";anzeigen()}return}
    SP.anmelden=false;
    await speichern();await kopieEinlesen();
    clearInterval(pruefT);SP.offline=false;sdHandle=h;sdZustand="an";davFehler=null;SP.uebertragen=0;
    await abgleich();
    await kopieEntfernen(false);
    SP.meldung=`IServ ist wieder erreichbar. ${SP.uebertragen===1?"1 Änderung aus der Sicherung wurde auf IServ übertragen.":SP.uebertragen?SP.uebertragen+" Änderungen aus der Sicherung wurden auf IServ übertragen.":"Es gab keine Änderungen zu übertragen."}`;SP.meldungOk=true;
    try{await ordnerLesen(ordnerHandle)}catch{}renderOrdner();if(typeof renderStatus==="function")renderStatus();anzeigen()}
  finally{pruefL=false}}

/* Lesbare Kopie für Claude (nur während eines Ausfalls, auf Knopfdruck) */
async function kopieAnlegen(){
  if(await recht(true)!=="granted")throw new Error("Ohne Schreibzugriff auf den Datenordner geht das nicht.");
  const d=await ordnerHandle.getDirectoryHandle(KOPIE,{create:true});
  await schreibe(d,"LIESMICH.md",`# Lesbare Kopie der Schülerdaten (IServ-Ausfall)\n\nAngelegt von der Schulassistenz-Startseite am ${zeitDE(new Date().toISOString())}, weil IServ nicht erreichbar war.\nClaude arbeitet hier wie sonst im Schülerdaten-Ordner (lerngruppen/, kuerzellisten/, ausgaben/).\nÄnderungen übernimmt die Startseite in die verschlüsselte Sicherung und bringt sie später auf IServ.\nSobald IServ wieder erreichbar ist, löscht die Startseite diesen Ordner. Bitte nichts anderes hier ablegen.\n`);
  let n=0;for(const [rel,b] of SP.inhalt){if(!imBereich(rel))continue;const t=rel.split("/");let o=d;for(const x of t.slice(0,-1))o=await o.getDirectoryHandle(x,{create:true});
    await schreibe(o,t[t.length-1],b);SP.kopie[rel]=await hash(b);n++}
  await speichern();return n}
async function kopieEinlesen(){
  if(!Object.keys(SP.kopie).length||!ordnerHandle)return 0;
  const d=await unterordner(ordnerHandle,KOPIE);if(!d)return 0;let n=0;
  for(const f of await sdDateien(d,"")){if(f.rel==="LIESMICH.md"||unsinn(f.rel)||!imBereich(f.rel))continue;
    const b=await lies(f.h),h=await hash(b);if(SP.kopie[f.rel]!==h){SP.inhalt.set(f.rel,b);SP.kopie[f.rel]=h;n++}}
  if(n)await speichern();return n}
async function kopieEntfernen(fragen){
  if(!Object.keys(SP.kopie).length)return true;
  if(await recht(fragen)!=="granted"){SP.kopieOffen=true;anzeigen();return false}
  try{await ordnerHandle.removeEntry(KOPIE,{recursive:true})}catch(e){if(e&&e.name!=="NotFoundError"){SP.kopieOffen=true;anzeigen();return false}}
  SP.kopie={};SP.kopieOffen=false;await speichern();return true}

/* ---------- Änderungen auf IServ mitbekommen ---------- */
const basisUrl=()=>String(E.schuelerdaten||"").trim().replace(/\/?$/,"/");
const relVon=url=>{const b=basisUrl();return url.startsWith(b)?url.slice(b.length).split("/").map(decodeURIComponent).join("/"):""};
const ausfall=e=>e&&e.name==="DavError"&&!e.anmelden;
const origWritable=DavDatei.prototype.createWritable;
DavDatei.prototype.createWritable=async function(){
  const self=this,teile=[],w=await origWritable.call(this);
  return {write:async d=>{teile.push(d&&d.type==="write"?d.data:d);return w.write(d)},
    close:async()=>{
      try{await w.close()}
      catch(e){const rel=relVon(self.url);
        if(ausfall(e)&&rel&&SP.key&&!SP.still&&!aus()){   // IServ fällt mitten in der Arbeit aus: Eintrag landet im Spiegel
          if(await offlineGehen()){SP.inhalt.set(rel,await bytesVon(teile));await speichern();return}}
        throw e}
      if(!SP.still&&!aus()&&imBereich(relVon(self.url)))abgleichBald()}}};
const origEntfernen=DavOrdner.prototype.removeEntry;
DavOrdner.prototype.removeEntry=async function(n){const r=await origEntfernen.call(this,n);if(!SP.still&&!aus()&&imBereich(relVon(this.url)+n))abgleichBald();return r};

/* Startseite verbindet IServ: danach abgleichen bzw. bei Ausfall aus dem Spiegel arbeiten */
const origRender=renderOrdner;
renderOrdner=function(){const r=origRender.apply(this,arguments);setTimeout(nachRender,0);return r};
let initFertig=false;
async function nachRender(){
  if(!initFertig||aus())return anzeigen();
  if(SP.offline)return anzeigen();
  if(sdZustand==="fehler"&&SP.key&&ordner.zustand==="an"){await offlineGehen().catch(fehlerMerken);return}
  if(sdZustand==="an"&&sdHandle instanceof DavOrdner&&SP.letzteRoot!==sdHandle){SP.letzteRoot=sdHandle;abgleich(false).catch(fehlerMerken)}
  anzeigen()}
document.addEventListener("visibilitychange",()=>{
  if(document.hidden||aus()||!SP.key)return;
  if(SP.offline){kopieEinlesen().then(n=>{if(n){try{ordnerLesen(ordnerHandle).then(renderOrdner)}catch{}}}).catch(fehlerMerken);iservPruefen(false);return}
  if(sdZustand==="an"&&Date.now()-SP.zuletztFrisch>FRISCH_MS)abgleich(true).catch(fehlerMerken)});
window.addEventListener("beforeunload",()=>{if(speichernT){clearTimeout(speichernT);speichern()}});

/* ---------- Anzeige ---------- */
const css=document.createElement("style");
css.textContent=`#spiegel-box{background:var(--surface);border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:10px;padding:10px 14px;display:grid;gap:8px}
#spiegel-box.warn{border-left-color:var(--warn)}#spiegel-box.ok{border-left-color:var(--ok)}#spiegel-box.err{border-left-color:var(--err)}
#spiegel-box p{margin:0;font-size:14px}#spiegel-box .note{font-size:12.5px;color:var(--muted)}
#spiegel-box .zeile{display:flex;flex-wrap:wrap;gap:8px;align-items:end}
#spiegel-box label{display:grid;gap:4px;font-size:12.5px;color:var(--muted);flex:1 1 180px}
#spiegel-box input{font:inherit;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)}
.sp-konf{border:1px solid var(--line);border-radius:8px;padding:8px 10px;display:grid;gap:6px}
.sp-konf b{font-family:var(--f-mono);font-size:12.5px;overflow-wrap:anywhere}
.sp-zwei{display:grid;grid-template-columns:1fr 1fr;gap:8px}.sp-zwei pre{margin:0;max-height:220px;overflow:auto;background:var(--bg);border-radius:6px;padding:6px 8px;font-size:12px;white-space:pre-wrap}
.sp-zwei .mehr{color:var(--warn)}
@media (max-width:700px){.sp-zwei{grid-template-columns:1fr}}`;
document.head.appendChild(css);
const box=document.createElement("section");box.id="spiegel-box";box.hidden=true;box.setAttribute("aria-label","Automatische Doppelsicherung");
{const h=document.getElementById("hinweise"),vor=document.getElementById("einr");if(h)h.appendChild(box);else if(vor)vor.after(box);else document.querySelector(".wrap").prepend(box)}
let andereDa=null;
async function anzeigen(){
  if(aus()||ordner.zustand!=="an"){box.hidden=true;return}
  const fokus=document.activeElement;if(fokus&&box.contains(fokus)&&fokus.tagName==="INPUT")return;   // nicht beim Tippen neu zeichnen
  const konf=Object.keys(SP.konflikte);
  const html=[];let art="";
  if(SP.offline){art="warn";
    html.push(`<p><b>IServ ist gerade nicht erreichbar.</b> Du arbeitest mit der verschlüsselten Sicherung vom ${esc(zeitDE(SP.seit))}. Was du jetzt einträgst, wird gesichert und automatisch auf IServ übertragen, sobald IServ wieder geht.</p>`);
    html.push(Object.keys(SP.kopie).length?`<p class="note">Lesbare Kopie für die KI: <span class="path">${esc(pfad(KOPIE+"/"))}</span>. Sag der KI, dass sie dort statt auf dem IServ-Laufwerk arbeiten soll. Änderungen darin übernimmt die Startseite.</p>`
      :`<p class="note">Die KI kann die verschlüsselte Sicherung nicht lesen. Braucht die KI die Akten, lege eine lesbare Kopie im Datenordner an; sie wird gelöscht, sobald IServ wieder da ist.</p>`);
    html.push(`<div class="zeile">${SP.anmelden?`<button class="btn primary small" id="sp-anmelden" title="Öffnet das kleine IServ-Anmeldefenster. Ist IServ noch gestört, schließt es sich von selbst.">Bei IServ anmelden</button>`:""}<button class="btn ${SP.anmelden?"ghost":"primary"} small" id="sp-pruef">IServ jetzt prüfen</button>${Object.keys(SP.kopie).length?`<button class="btn ghost small" id="sp-kopie-neu">Kopie einlesen</button>`:`<button class="btn ghost small" id="sp-kopie">Lesbare Kopie für die KI anlegen</button>`}<span class="toast" id="sp-t" role="status">${esc(SP.meldung||"")}</span></div>`)}
  else if(SP.key&&sdZustand==="anmelden"&&ordner.zustand==="an"){art="warn";
    html.push(`<p><b>IServ fragt nach deiner Anmeldung.</b> Melde dich unter „Lerngruppen“ an. Ist IServ gestört (zum Beispiel „sudo_php failed“) oder kommst du gerade nicht hinein, arbeite mit der verschlüsselten Sicherung weiter; die Startseite überträgt alles, sobald IServ wieder geht.</p>
      <div class="zeile"><button class="btn ghost small" id="sp-offline">Mit der Sicherung weiterarbeiten</button><span class="toast" id="sp-t" role="status"></span></div>`)}
  else if(!SP.key){
    if(store.get("spiegel-spaeter","")>heuteISO()){box.hidden=true;return}
    if(andereDa===null){andereDa=(await spiegelListe().catch(()=>[])).length>0}
    var klk=!andereDa&&window.saKuerzelschutz?await saKuerzelschutz.schluessel().catch(()=>null):null;   // ab 0.54: gleicher Schlüssel wie die Kürzellisten
    art="";
    html.push(andereDa
      ?`<p><b>Automatische Doppelsicherung auf diesem PC einschalten.</b> Auf einem anderen PC läuft sie schon. Gib hier einmal dein Notfall-Passwort ein; danach merkt sich Chrome den Schlüssel auf diesem PC.</p>
        <div class="zeile"><label>Notfall-Passwort<input type="password" id="sp-pw" autocomplete="off"></label><button class="btn primary small" id="sp-ein">Einschalten</button><button class="btn ghost small" id="sp-spaeter">Später</button></div>`
      :`<p><b>Automatische Doppelsicherung einschalten.</b> Jede Änderung an Akten und Kürzellisten landet dann zusätzlich verschlüsselt im Datenordner (<span class="path">${esc(pfad(ORDNER+"/"))}</span>). Fällt IServ aus, arbeitest du einfach weiter; danach gleicht die Startseite automatisch ab.</p>
        ${klk?`<p class="note">Es gilt dasselbe Notfall-Passwort wie für deine verschlüsselten Kürzellisten. Du musst nichts Neues festlegen.</p>
        <div class="zeile"><button class="btn primary small" id="sp-ein">Einschalten</button><button class="btn ghost small" id="sp-spaeter">Später</button></div>`:`<p class="note">Leg einmal ein Notfall-Passwort fest (mind. 10 Zeichen). Im Alltag tippst du es nie; Chrome merkt sich den Schlüssel unauslesbar auf diesem PC. Du brauchst es nur auf einem neuen PC oder nach dem Löschen der Browserdaten. Schreib es auf Papier und bewahre es sicher auf, nicht in einer Datei. Ohne das Passwort lässt sich die Sicherung auf einem anderen PC nicht öffnen.</p>
        <div class="zeile"><label>Notfall-Passwort<input type="password" id="sp-pw" autocomplete="new-password"></label><label>Wiederholen<input type="password" id="sp-pw2" autocomplete="new-password"></label><button class="btn primary small" id="sp-ein">Einschalten</button><button class="btn ghost small" id="sp-spaeter">Später</button></div>`}`);
    html.push(`<span class="toast" id="sp-t" role="status"></span>`)}
  else if(SP.recht!=="granted"&&sdZustand==="an"){art="warn";
    html.push(`<p>Die Doppelsicherung braucht Schreibzugriff auf deinen Datenordner. Wähle im Chrome-Fenster am besten „Bei jedem Besuch zulassen“, dann fragt Chrome nicht mehr.</p><div class="zeile"><button class="btn primary small" id="sp-recht">Zugriff erlauben</button></div>`)}
  if(konf.length){art=art||"warn";
    html.push(`<p><b>${konf.length===1?"Eine Datei wurde":konf.length+" Dateien wurden"} auf IServ und in der Sicherung unterschiedlich geändert.</b> Wähle je Datei, welche Fassung gilt. Die andere bleibt als Kopie auf IServ unter <span class="path">${esc(sdPfad("sicherungen/konflikte/"))}</span>.</p>`);
    for(const [i,rel] of konf.entries())html.push(`<div class="sp-konf"><b>${esc(rel)}</b><div class="sp-zwei" id="sp-k${i}"><p class="note">…</p></div>
      <div class="zeile"><button class="btn ghost small" data-k="${i}" data-w="iserv">IServ-Fassung behalten</button><button class="btn ghost small" data-k="${i}" data-w="spiegel">Fassung aus der Sicherung nehmen (${esc(zeitDE(SP.konflikte[rel].seit))})</button></div></div>`)}
  if(!SP.offline&&SP.kopieOffen)html.push(`<p class="note">Die lesbare Kopie für die KI (<span class="path">${esc(pfad(KOPIE+"/"))}</span>) wird nicht mehr gebraucht.</p><div class="zeile"><button class="btn ghost small" id="sp-kopie-weg">Lesbare Kopie löschen</button></div>`);
  if(!SP.offline&&SP.meldung&&SP.meldungOk){art=art||"ok";html.push(`<div class="zeile"><p>${esc(SP.meldung)}</p><button class="btn ghost small" id="sp-ok">OK</button></div>`)}
  if(SP.fehler){art=art||"err";html.push(`<p class="note">Doppelsicherung: ${esc(SP.fehler)}</p>`)}
  if(!html.length){box.hidden=true;return}
  box.className=art;box.innerHTML=html.join("");box.hidden=false;
  const an=(id,fn)=>{const b=box.querySelector("#"+id);if(b)b.addEventListener("click",fn)};
  const toast=m=>{const t=box.querySelector("#sp-t");if(t)t.textContent=m};
  an("sp-spaeter",()=>{const d=new Date(Date.now()+7*864e5);store.set("spiegel-spaeter",tagVon(d.toISOString()));box.hidden=true});
  an("sp-ein",async()=>{const pw=(box.querySelector("#sp-pw")||{}).value||"",pw2=box.querySelector("#sp-pw2");
    try{if(await recht(true)!=="granted")throw new Error("Ohne Schreibzugriff auf den Datenordner geht es nicht.");
      if(andereDa){toast("Prüfe das Passwort …");const l=await spiegelListe();let ok=false,letzter=null;
        for(const s of l){try{await schluesselAusHuelle(s.kopf.huelle,pw);await oeffnen(s.u);ok=true;break}catch(e){letzter=e;SP.key=null}}
        if(!ok)throw letzter||new Error("Keine Spiegel-Datei gefunden.")}
      else if(klk){SP.key=klk.key;SP.huelle=klk.huelle;await IDB.set("spiegel-schluessel",{key:klk.key,huelle:klk.huelle})}
      else{if(pw.length<10)throw new Error("Das Notfall-Passwort braucht mindestens 10 Zeichen.");if(pw!==pw2.value)throw new Error("Die beiden Passwörter sind verschieden.");
        toast("Richte ein …");await schluesselNeu(pw)}
      SP.geladen=false;SP.letzteRoot=null;toast("Sichere …");
      if(sdZustand==="an"&&sdHandle instanceof DavOrdner){SP.letzteRoot=sdHandle;await abgleich()}
      else if(sdZustand==="fehler")await offlineGehen();
      SP.meldung="Die Doppelsicherung ist eingeschaltet.";SP.meldungOk=true;anzeigen()}
    catch(e){SP.key=SP.key&&!andereDa?SP.key:null;toast((e&&e.message)||"Hat nicht geklappt.")}});
  an("sp-recht",async()=>{if(await recht(true)==="granted"){if(SP.offline)speichernBald();SP.letzteRoot=null;nachRender()}else anzeigen()});
  an("sp-pruef",()=>iservPruefen(true));
  an("sp-anmelden",async()=>{try{await davRuf("anmelden",basisUrl())}catch(e){toast("Das Anmeldefenster ließ sich nicht öffnen. Bitte „IServ jetzt prüfen“.")}});
  an("sp-offline",async()=>{toast("Öffne die Sicherung …");try{if(!await offlineGehen())toast("Auf diesem PC gibt es noch keine Sicherung, mit der du weiterarbeiten kannst.")}catch(e){fehlerMerken(e)}});
  an("sp-kopie",async()=>{try{toast("Lege die Kopie an …");const n=await kopieAnlegen();toast(`${n} Dateien abgelegt.`);anzeigen()}catch(e){toast(e.message)}});
  an("sp-kopie-neu",async()=>{try{const n=await kopieEinlesen();toast(n?`${n} Änderungen übernommen.`:"Keine Änderungen in der Kopie.");if(n){await ordnerLesen(ordnerHandle);renderOrdner()}}catch(e){toast(e.message)}});
  an("sp-kopie-weg",async()=>{await kopieEntfernen(true);anzeigen()});
  an("sp-ok",()=>{SP.meldung="";SP.meldungOk=false;anzeigen()});
  box.querySelectorAll("button[data-k]").forEach(b=>b.addEventListener("click",()=>konfliktLoesen(konf[+b.dataset.k],b.dataset.w).catch(fehlerMerken)));
  konf.forEach(async(rel,i)=>{const el=box.querySelector("#sp-k"+i);if(!el)return;const k=SP.konflikte[rel];
    const zeig=(b,titel)=>{if(!b)return `<div><p class="note">${titel}: gelöscht</p></div>`;if(!/\.(md|txt|csv|json)$/i.test(rel))return `<div><p class="note">${titel}: ${Math.round(b.length/102.4)/10} KB</p></div>`;
      const t=td.decode(b);return `<div><p class="note">${titel}</p><pre>${esc(t.length>6000?t.slice(0,6000)+"\n…":t)}</pre></div>`};
    let iserv=null;try{iserv=SP.inhalt.get(rel)||null}catch{}
    el.innerHTML=zeig(iserv,"Auf IServ")+zeig(k.bytes,"In der Sicherung")});
}
async function konfliktLoesen(rel,wahl){
  const k=SP.konflikte[rel];if(!k)return;
  if(SP.offline)throw new Error("Konflikte lassen sich lösen, sobald IServ wieder erreichbar ist.");
  const root=await sdSchreib();const jetzt=await relLesen(root,rel);
  if(wahl==="spiegel"){await konfliktKopie(root,rel,jetzt,"iserv");if(k.bytes){await relSchreiben(root,rel,k.bytes);SP.inhalt.set(rel,k.bytes);SP.basis[rel]=await hash(k.bytes)}}
  else await konfliktKopie(root,rel,k.bytes,"sicherung");
  delete SP.konflikte[rel];await speichern();
  if(wahl==="spiegel"){try{await ordnerLesen(ordnerHandle);renderOrdner()}catch{}}
  anzeigen()}

/* Stand für das Sicherungs-Fenster (sicherung.js) und Tagesstände zum Zurückholen */
async function status(el){
  if(!el)return;
  if(aus()){el.innerHTML="";return}
  if(!SP.key){el.innerHTML=`<b>Automatische Doppelsicherung</b><p class="note">Noch nicht eingeschaltet. Den Hinweis dazu findest du oben auf der Startseite.</p>`;store.set("spiegel-spaeter","");anzeigen();return}
  const tage=(await tagesListe().catch(()=>[])).filter(t=>t.geraet===SP.geraet);
  el.innerHTML=`<b>Automatische Doppelsicherung</b><p class="note">${SP.offline?"IServ nicht erreichbar, du arbeitest mit der Sicherung.":"Läuft."} Letzter Stand: ${esc(zeitDE(SP.stand)||"noch keiner")}. Ablage: <span class="path">${esc(pfad(ORDNER+"/"))}</span> (verschlüsselt). Tagesstände der letzten ${TAGE_BEHALTEN} Tage:</p>
    <div class="sich-liste">${tage.length?tage.map((t,i)=>`<div class="sich-zeile"><b>Stand vom ${esc(datumDE(t.tag))}</b><span class="sp"></span><button class="btn ghost small" data-tag="${i}">Ansehen / zurückholen</button></div>`).join(""):`<p class="note">Noch keine (der erste entsteht morgen).</p>`}</div>`;
  el.querySelectorAll("button[data-tag]").forEach(b=>b.addEventListener("click",async()=>{const t=tage[+b.dataset.tag];
    try{const x=await oeffnen(await lies(t.h));const dateien=[...x.inhalt].filter(([r])=>imBereich(r)).map(([rel,bytes])=>({rel,bytes}));
      if(window.saSicherung.vergleichen)window.saSicherung.vergleichen(dateien,"Stand vom "+datumDE(t.tag))}
    catch(e){b.textContent=e.message}}))}

window.saSpiegel={pruefen:()=>iservPruefen(true),status,abgleich:()=>abgleich(true),zustand:()=>({an:!!SP.key,offline:SP.offline,stand:SP.stand,konflikte:Object.keys(SP.konflikte).length})};
(async()=>{try{await schluesselLaden()}catch(e){console.warn(e)}initFertig=true;nachRender()})();
})();
