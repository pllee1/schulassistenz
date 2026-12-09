/* schulassistenz · Kürzellisten verschlüsselt ablegen („Kürzelschutz“, ab Helfer 0.54)
   Gehört zum Plugin und wird bei Updates ersetzt. Läuft nach start-a.js, sicherung.js und spiegel.js und nutzt deren Funktionen.

   Warum: In kuerzellisten/ steht, welches Kind hinter welchem Kürzel steckt. Wer nur die Datei kopiert (vom IServ-Laufwerk,
   aus einer Sicherung, von einem fremden PC), soll damit nichts anfangen können.
   - Jede Kürzelliste liegt als <alter Name>.sakl im Ordner kuerzellisten/, z. B. Kuerzelliste-10d.xlsx.sakl
     (auch helfer-personen.json mit den Kürzeln für Kolleg:innen). Inhalt: AES-256-GCM.
   - Schlüssel: derselbe wie bei der automatischen Doppelsicherung (spiegel.js), wenn es ihn auf diesem PC schon gibt; sonst ein neuer
     zufälliger Schlüssel. Er liegt unauslesbar im Browser dieses PCs (IndexedDB, nicht exportierbar). Mit dem Notfall-Passwort
     (PBKDF2, 310 000 Runden) verschlüsselt steht er zusätzlich im Kopf jeder .sakl-Datei. Das Passwort braucht man nur auf einem
     anderen PC oder nach dem Löschen der Browserdaten. Es wird nirgends gespeichert.
   - Alle Teile der Startseite lesen und schreiben die Listen über klOrdner() (start-a.js). Das Ordner-Objekt hier entschlüsselt beim
     Lesen und verschlüsselt beim Schreiben; für sie sieht alles aus wie vorher (Kuerzelliste-10d.xlsx).
     Sicherung (ZIP) und Doppelsicherung lesen den Ordner direkt und bekommen daher nur die verschlüsselten Dateien.
   - Umstellen: Die Startseite verschlüsselt lesbare Listen erst auf Knopfdruck, prüft jede verschlüsselte Datei durch Zurücklesen
     und löscht die lesbare Fassung erst nach einem zweiten Klick. Danach bietet sie an, auch ältere ZIP-Sicherungen nachzuverschlüsseln.
   - Bearbeiten in Excel: „Für Excel lesbar ablegen“ legt die lesbare Fassung vorübergehend daneben. Danach fragt die Startseite,
     ob sie die Änderungen übernehmen (und wieder verschlüsseln) oder die lesbare Fassung löschen soll.
   Dateiformat: "SAKL1\n" · Länge Kopf (4 Byte) · Kopf (JSON: Schlüsselhülle, keine Namen) · IV (12 Byte) · AES-GCM(Inhalt, Kopf als AAD). */
(function(){
"use strict";
if(typeof sdRoot!=="function")return;
const ENDUNG=".sakl",ITER=310000;
const te=new TextEncoder(),td=new TextDecoder();
const MAGIC=te.encode("SAKL1\n");
const b64=u=>davB64(u),ub64=s=>new Uint8Array(davBuf(s));
const unsinn=n=>/^(~\$|\.~lock)/.test(n)||/^(desktop\.ini|Thumbs\.db)$/i.test(n);
const nichtDa=n=>new DOMException("Nicht gefunden: "+n,"NotFoundError");
const fehltEs=e=>e&&(e.name==="NotFoundError"||/nicht gefunden/i.test(e.message||""));
const bytesVon=async teile=>new Uint8Array(await new Blob(teile).arrayBuffer());
const gleich=(a,b)=>{if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true};

/* ---------- Zustand ---------- */
const KS={keys:[],geladen:false,dateien:{sakl:[],klar:[],zwilling:[],geaendert:[],zips:[]},fremd:null,meldung:"",meldungOk:false,arbeit:"",fehler:""};
const an=()=>store.get("kl-an",false)||KS.dateien.sakl.length>0;
const bereit=()=>ordner.zustand==="an"&&!!sdRoot()&&(!sdExtern()||sdZustand==="an");

/* ---------- Schlüssel ---------- */
async function pwSchluessel(pw,salz,iter){const k=await crypto.subtle.importKey("raw",te.encode(pw),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt:salz,iterations:iter||ITER,hash:"SHA-256"},k,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
const kennung=h=>h&&h.dek||"";
function merke(k){if(k&&k.key&&k.huelle&&!KS.keys.some(x=>kennung(x.huelle)===kennung(k.huelle)))KS.keys.push({key:k.key,huelle:k.huelle})}
async function schluesselLaden(){
  KS.keys=[];const kl=await IDB.get("kl-schluessel");
  if(kl&&kl.key)merke(kl);if(kl&&Array.isArray(kl.alt))kl.alt.forEach(merke);
  merke(await IDB.get("spiegel-schluessel"));   // gleicher Schlüssel wie die Doppelsicherung, also auch gleiches Notfall-Passwort
  KS.geladen=true}
async function schluesselSpeichern(erst){
  const rest=KS.keys.filter(x=>x!==erst);KS.keys=[erst,...rest];
  await IDB.set("kl-schluessel",{key:erst.key,huelle:erst.huelle,alt:rest.map(x=>({key:x.key,huelle:x.huelle}))})}
async function schluesselNeu(pw){
  const roh=crypto.getRandomValues(new Uint8Array(32)),salz=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const dek=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await pwSchluessel(pw,salz),roh));
  const key=await crypto.subtle.importKey("raw",roh,{name:"AES-GCM"},false,["encrypt","decrypt"]);roh.fill(0);
  const k={key,huelle:{salz:b64(salz),iv:b64(iv),dek:b64(dek),iter:ITER}};await schluesselSpeichern(k);return k}
async function schluesselAusHuelle(huelle,pw){
  let roh;try{roh=new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:ub64(huelle.iv)},await pwSchluessel(pw,ub64(huelle.salz),huelle.iter),ub64(huelle.dek)))}
  catch{throw new Error("Das Notfall-Passwort stimmt nicht. Es ist dasselbe wie bei der automatischen Doppelsicherung.")}
  const key=await crypto.subtle.importKey("raw",roh,{name:"AES-GCM"},false,["encrypt","decrypt"]);roh.fill(0);
  const k={key,huelle};await schluesselSpeichern(k);return k}

/* ---------- Ver- und Entschlüsseln ---------- */
const istSakl=u=>u.length>MAGIC.length+4&&MAGIC.every((b,i)=>u[i]===b);
function kopfLesen(u){
  if(!istSakl(u))throw new Error("Keine verschlüsselte Kürzelliste.");
  const o=MAGIC.length,n=new DataView(u.buffer,u.byteOffset+o,4).getUint32(0,true),kb=u.subarray(o+4,o+4+n);
  return {kopf:JSON.parse(td.decode(kb)),kb,rest:u.subarray(o+4+n)}}
async function verschluesseln(klar){
  const k=KS.keys[0];if(!k)throw new Error("Auf diesem PC fehlt noch der Schlüssel für die Kürzellisten. Bitte oben einmal das Notfall-Passwort eingeben.");
  const kopf=te.encode(JSON.stringify({v:1,programm:"schulassistenz",art:"kuerzelliste",huelle:k.huelle}));
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const c=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:kopf},k.key,klar));
  const len=new Uint8Array(4);new DataView(len.buffer).setUint32(0,kopf.length,true);
  return bytesVon([MAGIC,len,kopf,iv,c])}
class Verschlossen extends Error{constructor(huelle){super("Die Kürzellisten sind verschlüsselt und auf diesem PC noch nicht entsperrt. Bitte oben auf der Startseite einmal das Notfall-Passwort eingeben.");this.name="KlVerschlossen";this.huelle=huelle}}
async function entschluesseln(u){
  const {kopf,kb,rest}=kopfLesen(u);
  const reihe=[...KS.keys].sort((a,b)=>(kennung(b.huelle)===kennung(kopf.huelle))-(kennung(a.huelle)===kennung(kopf.huelle)));
  for(const k of reihe){try{return new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:rest.subarray(0,12),additionalData:kb},k.key,rest.subarray(12)))}catch{}}
  if(!KS.fremd){KS.fremd=kopf.huelle;setTimeout(anzeigen,0)}
  throw new Verschlossen(kopf.huelle)}
async function rohLesen(h){if(typeof DavDatei!=="undefined"&&h instanceof DavDatei)h.inhalt=null;return new Uint8Array(await (await h.getFile()).arrayBuffer())}
async function rohSchreiben(dir,name,bytes){const fh=await dir.getFileHandle(name,{create:true});const w=await fh.createWritable();await w.write(bytes);await w.close();return fh}

/* ---------- Ordner-Objekte: sehen aus wie der Ordner kuerzellisten/, nur ohne .sakl ---------- */
class KlDatei{constructor(dir,name,h){this.kind="file";this.name=name;this.dir=dir;this.h=h;this.verschluesselt=true}
  async getFile(){if(!this.h)throw nichtDa(this.name);const roh=new Uint8Array(await (await this.h.getFile()).arrayBuffer());
    return new File([await entschluesseln(roh)],this.name,{lastModified:Date.now()})}
  async createWritable(){const self=this,teile=[];
    return {write:async d=>{teile.push(d&&d.type==="write"?d.data:d)},close:async()=>{
      const c=await verschluesseln(await bytesVon(teile));
      self.h=await rohSchreiben(self.dir,self.name+ENDUNG,c);setTimeout(pruefen,300)}}}
  async queryPermission(){return "granted"}async requestPermission(){return "granted"}}
class KlOrdner{constructor(d){this.roh=d;this.kind="directory";this.name=d.name}
  async hat(n){try{const h=await this.roh.getFileHandle(n);return h}catch(e){if(fehltEs(e)||e.name==="TypeMismatchError")return null;throw e}}
  async getFileHandle(n,o){
    if(n.endsWith(ENDUNG))return this.roh.getFileHandle(n,o);
    const v=await this.hat(n+ENDUNG);if(v)return new KlDatei(this.roh,n,v);
    const k=await this.hat(n);if(k)return k;
    if(o&&o.create&&an()&&!unsinn(n))return new KlDatei(this.roh,n,null);   // neue Listen gleich verschlüsselt
    return this.roh.getFileHandle(n,o)}
  getDirectoryHandle(n,o){return this.roh.getDirectoryHandle(n,o)}
  async removeEntry(n,o){let weg=false;
    for(const x of n.endsWith(ENDUNG)?[n]:[n+ENDUNG,n]){try{await this.roh.removeEntry(x,o);weg=true}catch(e){if(!fehltEs(e))throw e}}
    if(!weg)throw nichtDa(n)}
  async *entries(){const roh=[];for await(const e of this.roh.entries())roh.push(e);const namen=new Set(roh.map(e=>e[0]));
    for(const [n,h] of roh){
      if(h.kind==="file"&&n.endsWith(ENDUNG)){const b=n.slice(0,-ENDUNG.length);yield [b,new KlDatei(this.roh,b,h)];continue}
      if(h.kind==="file"&&namen.has(n+ENDUNG))continue;   // lesbare Fassung neben der verschlüsselten: die verschlüsselte gilt
      yield [n,h]}}
  async *keys(){for await(const [n] of this.entries())yield n}
  async *values(){for await(const [,h] of this.entries())yield h}
  async queryPermission(o){return this.roh.queryPermission?this.roh.queryPermission(o):"granted"}
  async requestPermission(o){return this.roh.requestPermission?this.roh.requestPermission(o):"granted"}}

/* ---------- Bestand prüfen ---------- */
async function rohOrdner(schreiben){const root=schreiben?await sdSchreib():sdRoot();if(!root)return null;
  try{return await root.getDirectoryHandle("kuerzellisten",schreiben?{create:true}:undefined)}catch{return null}}
let pruefL=null,pruefNochmal=false;
async function pruefen(){
  if(pruefL){pruefNochmal=true;return pruefL}
  pruefL=(async()=>{do{pruefNochmal=false;await pruefenEinmal()}while(pruefNochmal)})();
  try{await pruefL}finally{pruefL=null}}
async function pruefenEinmal(){
  if(!KS.geladen)await schluesselLaden();
  const d={sakl:[],klar:[],zwilling:[],geaendert:[],zips:[]};
  if(!bereit()){KS.dateien=d;return anzeigen()}
  const kl=await rohOrdner(false);
  if(kl){const roh=new Map();for await(const [n,h] of kl.entries())if(h.kind==="file"&&!unsinn(n))roh.set(n,h);
    for(const [n,h] of roh){
      if(n.endsWith(ENDUNG)){d.sakl.push({name:n.slice(0,-ENDUNG.length),h});continue}
      const v=roh.get(n+ENDUNG);
      if(!v){d.klar.push({name:n,h});continue}
      let anders=true;try{anders=!gleich(await rohLesen(h),await entschluesseln(await rohLesen(v)))}catch(e){if(e instanceof Verschlossen)anders=false}
      (anders?d.geaendert:d.zwilling).push({name:n,h,v})}
    // Passt der Schlüssel dieses PCs? (eine Datei zur Probe)
    KS.fremd=null;
    if(d.sakl.length){try{await entschluesseln(await rohLesen(d.sakl[0].h))}catch(e){if(!(e instanceof Verschlossen))console.warn("Kürzelschutz:",e)}}}
  if(d.sakl.length&&!store.get("kl-sich-fertig","")){try{const s=await sdRoot().getDirectoryHandle("sicherungen");for await(const [n,h] of s.entries())if(h.kind==="file"&&/\.zip$/i.test(n))d.zips.push({name:n,h})}catch{}}
  KS.dateien=d;
  if(d.sakl.length&&!KS.fremd&&!store.get("kl-an",false))store.set("kl-an",true);
  anzeigen()}

/* ---------- Umstellen, Übernehmen, Aufräumen ---------- */
async function klarVerschluesseln(liste,ersetzen){
  const kl=await rohOrdner(true);let n=0;
  for(const x of liste){KS.arbeit=`Verschlüssele ${++n} von ${liste.length} …`;anzeigen();
    const klar=await rohLesen(x.h);
    if(istSakl(klar))throw new Error(`${x.name} ist schon verschlüsselt. Bitte die Datei auf ${x.name}${ENDUNG} umbenennen.`);
    const c=await verschluesseln(klar);
    if(!ersetzen&&x.v)throw new Error(`Neben ${x.name} liegt schon eine verschlüsselte Fassung.`);
    const fh=await rohSchreiben(kl,x.name+ENDUNG,c);
    const zurueck=await entschluesseln(await rohLesen(fh));   // Probe: wieder lesen und vergleichen
    if(!gleich(zurueck,klar))throw new Error(`Die verschlüsselte Fassung von ${x.name} ließ sich nicht prüfen. Die lesbare Fassung bleibt unverändert liegen. Bitte erneut versuchen.`)}
  KS.arbeit="";return n}
async function klarLoeschen(liste){
  const kl=await rohOrdner(true);let n=0;
  for(const x of liste){const v=await (async()=>{try{return await kl.getFileHandle(x.name+ENDUNG)}catch{return null}})();
    if(!v)throw new Error(`Zu ${x.name} gibt es keine verschlüsselte Fassung. Die lesbare bleibt liegen.`);
    if(!gleich(await rohLesen(x.h),await entschluesseln(await rohLesen(v))))throw new Error(`${x.name} wurde inzwischen geändert. Bitte erst „Änderungen übernehmen“.`);
    await kl.removeEntry(x.name);n++}
  return n}
/* Ältere ZIP-Sicherungen in sicherungen/: Kürzellisten darin durch die verschlüsselte Fassung ersetzen, sonst bleibt alles gleich. */
async function sicherungenNachverschluesseln(){
  const Z=window.saSicherung;if(!Z)throw new Error("Der Sicherungsteil der Startseite ist nicht geladen. Bitte Seite neu laden.");
  const root=await sdSchreib();let s;try{s=await root.getDirectoryHandle("sicherungen")}catch{return {zips:0,dateien:0}}
  const zips=[];for await(const [n,h] of s.entries())if(h.kind==="file"&&/\.zip$/i.test(n))zips.push([n,h]);
  let nz=0,nd=0,i=0;
  for(const [n,h] of zips){KS.arbeit=`Prüfe Sicherung ${++i} von ${zips.length} …`;anzeigen();
    const alt=await rohLesen(h);let teile;try{teile=await Z.zipEntpacken(alt)}catch{continue}
    let x=0;const neu=[];
    for(const t of teile){const m=t.rel.match(/^kuerzellisten\/([^/]+)$/);
      if(m&&!m[1].endsWith(ENDUNG)&&!unsinn(m[1])&&!istSakl(t.bytes)){neu.push({rel:t.rel+ENDUNG,bytes:await verschluesseln(t.bytes)});x++}else neu.push(t)}
    if(!x)continue;
    const zip=await Z.zipBauen(neu);
    const probe=await Z.zipEntpacken(zip);if(probe.length!==teile.length)throw new Error(`Die neue Fassung von ${n} ließ sich nicht prüfen. Die Sicherung bleibt unverändert.`);
    const fh=await rohSchreiben(s,n,zip);
    if((await rohLesen(fh)).length!==zip.length)throw new Error(`${n} ließ sich nicht prüfen. Bitte erneut versuchen.`);
    nz++;nd+=x}
  // Konflikt-Kopien der Doppelsicherung (sicherungen/konflikte/kuerzellisten__…)
  try{const k=await s.getDirectoryHandle("konflikte");const liste=[];for await(const [n,h] of k.entries())if(h.kind==="file"&&/^kuerzellisten__/.test(n)&&!n.endsWith(ENDUNG))liste.push([n,h]);
    for(const [n,h] of liste){const klar=await rohLesen(h);if(istSakl(klar))continue;const fh=await rohSchreiben(k,n+ENDUNG,await verschluesseln(klar));
      if(gleich(await entschluesseln(await rohLesen(fh)),klar)){await k.removeEntry(n);nd++}}}catch(e){if(!fehltEs(e))throw e}
  KS.arbeit="";return {zips:nz,dateien:nd}}
async function lesbarAnlegen(name){
  const kl=await rohOrdner(true);const v=await kl.getFileHandle(name+ENDUNG);
  await rohSchreiben(kl,name,await entschluesseln(await rohLesen(v)));
  await pruefen();return sdPfad("kuerzellisten/"+name)}

/* ---------- Pseudonymisierer: Listen auf Wunsch übergeben (entschlüsselt, nur an das Fenster, das die Startseite geöffnet hat) ---------- */
async function listenFuerWerkzeug(){
  const root=sdRoot();if(!root||!bereit())throw new Error("Die Startseite hat deine Kürzellisten gerade nicht. Bitte dort unter „Lerngruppen“ den Datenordner verbinden.");
  let kl;try{kl=await klOrdner(root)}catch{return []}
  const out=[];for await(const [n,h] of kl.entries()){if(h.kind!=="file"||unsinn(n)||!/\.(xlsx|csv)$/i.test(n)||/vorlage/i.test(n))continue;
    out.push({name:n,bytes:await (await h.getFile()).arrayBuffer()})}
  return out.sort((a,b)=>a.name.localeCompare(b.name,"de",{numeric:true}))}

/* ---------- Anzeige ---------- */
const css=document.createElement("style");
css.textContent=`#kl-box{background:var(--surface);border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:10px;padding:10px 14px;display:grid;gap:8px}
#kl-box.warn{border-left-color:var(--warn)}#kl-box.ok{border-left-color:var(--ok)}#kl-box.err{border-left-color:var(--err)}
#kl-box p{margin:0;font-size:14px;overflow-wrap:anywhere}#kl-box .note{font-size:12.5px;color:var(--muted)}
#kl-box .zeile{display:flex;flex-wrap:wrap;gap:8px;align-items:end}
#kl-box label{display:grid;gap:4px;font-size:12.5px;color:var(--muted);flex:1 1 180px}
#kl-box input{font:inherit;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)}
#kl-box ul{margin:0;padding-left:18px;font-size:12.5px;max-height:160px;overflow:auto}#kl-box li{font-family:var(--f-mono);overflow-wrap:anywhere}
#kl-box .btn.frage{outline:2px solid var(--warn);outline-offset:1px}
#kl-box .toast{font-size:13px}`;
document.head.appendChild(css);
const box=document.createElement("section");box.id="kl-box";box.hidden=true;box.setAttribute("aria-label","Kürzellisten verschlüsseln");
{const h=document.getElementById("hinweise"),vor=document.getElementById("einr");if(h)h.appendChild(box);else if(vor)vor.after(box);else document.querySelector(".wrap").prepend(box)}
const zweimal=(b,fn,frage)=>{let t=null;const alt=b.textContent;b.addEventListener("click",ev=>{
  if(!t){b.textContent=frage||"Wirklich? Nochmal klicken";b.classList.add("frage");t=setTimeout(()=>{t=null;b.textContent=alt;b.classList.remove("frage")},5000);return}
  clearTimeout(t);t=null;b.textContent=alt;b.classList.remove("frage");fn(ev)})};
const liste=a=>`<ul>${a.slice(0,12).map(x=>`<li>${esc(x.name)}</li>`).join("")}${a.length>12?`<li>… und ${a.length-12} weitere</li>`:""}</ul>`;
const pwFeld=(id,neu,text)=>`<label>${esc(text||"Notfall-Passwort")}<input type="password" id="${id}" autocomplete="${neu?"new-password":"off"}"></label>`;
async function anzeigen(){
  if(!bereit()){box.hidden=true;return}
  const fokus=document.activeElement;if(fokus&&box.contains(fokus)&&fokus.tagName==="INPUT")return;   // nicht beim Tippen neu zeichnen
  const D=KS.dateien,html=[];let art="";
  const status=`<span class="toast" id="kl-t" role="status" aria-live="polite">${esc(KS.arbeit||"")}</span>`;
  if(KS.fremd){art="warn";
    html.push(`<p><b>Deine Kürzellisten sind verschlüsselt.</b> Auf diesem PC fehlt noch der Schlüssel, deshalb zeigt die Startseite hier keine Namen. Gib einmal dein Notfall-Passwort ein (dasselbe wie bei der automatischen Doppelsicherung). Danach merkt sich Chrome den Schlüssel auf diesem PC.</p>
      <div class="zeile">${pwFeld("kl-pw")}<button class="btn primary small" id="kl-auf">Entsperren</button>${status}</div>`)}
  else if(!an()){
    if(D.klar.length&&store.get("kl-spaeter","")<=heuteISO()){
      const mitSpiegel=KS.keys.length>0;
      html.push(`<p><b>Kürzellisten verschlüsseln.</b> In ${D.klar.length===1?"einer Datei":D.klar.length+" Dateien"} unter <span class="path">${esc(sdPfad("kuerzellisten/"))}</span> steht lesbar, wer hinter welchem Kürzel steckt. Verschlüsselt ist eine kopierte Liste für andere wertlos. Die Startseite, der Helfer und der Pseudonymisierer zeigen die Namen weiter wie gewohnt.</p>
        <p class="note">${mitSpiegel?"Du brauchst kein neues Passwort: Es gilt dein Notfall-Passwort der automatischen Doppelsicherung. Auf einem anderen PC gibst du es einmal ein.":"Leg einmal ein Notfall-Passwort fest (mindestens 10 Zeichen, am besten ein langer Satz). Im Alltag tippst du es nie; Chrome merkt sich den Schlüssel auf diesem PC. Du brauchst es nur auf einem anderen PC oder nach dem Löschen der Browserdaten. Schreib es auf Papier, nicht in eine Datei. Ohne das Passwort lassen sich die Listen auf einem anderen PC nicht öffnen."} Die lesbaren Dateien bleiben liegen, bis du sie nach der Prüfung selbst löschst.</p>
        <div class="zeile">${mitSpiegel?"":pwFeld("kl-pw",true)+pwFeld("kl-pw2",true,"Wiederholen")}<button class="btn primary small" id="kl-ein">Verschlüsseln</button><button class="btn ghost small" id="kl-spaeter">Später</button>${status}</div>`)}}
  else if(!KS.keys.length&&D.klar.length){art="warn";
    html.push(`<p><b>${D.klar.length===1?"Eine Kürzelliste liegt":D.klar.length+" Kürzellisten liegen"} lesbar im Ordner</b>, der Schlüssel fehlt auf diesem PC aber noch. Gib einmal dein Notfall-Passwort ein, dann verschlüsselt die Startseite sie.</p>${liste(D.klar)}
      <div class="zeile">${pwFeld("kl-pw")}<button class="btn primary small" id="kl-auf2">Entsperren</button>${status}</div>`)}
  else{
    if(D.klar.length){art="warn";html.push(`<p><b>${D.klar.length===1?"Eine Kürzelliste liegt":D.klar.length+" Kürzellisten liegen"} noch lesbar im Ordner.</b> Die Startseite verschlüsselt sie und prüft jede Datei danach. Die lesbare Fassung bleibt liegen, bis du sie löschst.</p>${liste(D.klar)}
      <div class="zeile"><button class="btn primary small" id="kl-los">Jetzt verschlüsseln</button>${status}</div>`)}
    if(D.geaendert.length){art="warn";html.push(`<p><b>${D.geaendert.length===1?"Eine lesbare Kürzelliste ist":D.geaendert.length+" lesbare Kürzellisten sind"} anders als die verschlüsselte Fassung</b> (z. B. in Excel bearbeitet). Übernehmen ersetzt die verschlüsselte Fassung durch die lesbare und verschlüsselt sie. Die Doppelsicherung behält den alten Stand 7 Tage.</p>${liste(D.geaendert)}
      <div class="zeile"><button class="btn primary small" id="kl-uebern">Änderungen übernehmen</button><button class="btn ghost small" id="kl-verwerfen">Lesbare Fassung verwerfen</button>${status}</div>`)}
    if(D.zwilling.length&&!D.klar.length&&!D.geaendert.length){art=art||"warn";html.push(`<p><b>Verschlüsselt und geprüft.</b> ${D.zwilling.length===1?"Die lesbare Fassung liegt":"Die "+D.zwilling.length+" lesbaren Fassungen liegen"} noch daneben und ${D.zwilling.length===1?"ist":"sind"} gleich der verschlüsselten. Lösch sie jetzt, dann ist eine kopierte Liste wertlos.</p>${liste(D.zwilling)}
      <p class="note">${sdDav()?"IServ legt Gelöschtes eventuell in seinen Papierkorb. Leere ihn danach in IServ unter Dateien, wenn es ihn bei euch gibt.":"Leere danach den Papierkorb, falls der Ordner in OneDrive o. ä. liegt."}</p>
      <div class="zeile"><button class="btn primary small" id="kl-weg">Lesbare Fassungen löschen (${D.zwilling.length})</button>${status}</div>`)}
    if(!html.length&&D.sakl.length&&D.zips.length&&KS.keys.length&&!store.get("kl-sich-fertig","")){
      html.push(`<p><b>Ältere Sicherungen enthalten die Kürzellisten vermutlich noch lesbar</b> (${D.zips.length} ZIP-${D.zips.length===1?"Datei":"Dateien"}). Die Startseite kann sie in den ZIP-Dateien unter <span class="path">${esc(sdPfad("sicherungen/"))}</span> durch die verschlüsselte Fassung ersetzen. Alles andere in den Sicherungen bleibt gleich, Zurückholen geht weiter.</p>
        <p class="note">Verschlüsselte Dateien zum Mitnehmen (USB-Stick, .sasicherung) sind schon mit deinem Passwort geschützt. Ältere Kopien, die du selbst irgendwo abgelegt hast, löscht du am besten selbst.</p>
        <div class="zeile"><button class="btn primary small" id="kl-sich">Sicherungen nachverschlüsseln</button><button class="btn ghost small" id="kl-sich-nein">Nicht nötig</button>${status}</div>`)}}
  if(KS.meldung&&KS.meldungOk){art=art||"ok";html.push(`<div class="zeile"><p>${esc(KS.meldung)}</p><button class="btn ghost small" id="kl-ok">OK</button></div>`)}
  if(KS.fehler){art="err";html.push(`<p>${esc(KS.fehler)}</p><p class="note">Deine Kürzellisten sind dabei nicht verloren gegangen: Was nicht geprüft verschlüsselt ist, bleibt lesbar liegen.</p>`)}
  if(!html.length){box.hidden=true;return}
  box.className=art;box.innerHTML=html.join("");box.hidden=false;
  const knopf=id=>box.querySelector("#"+id);
  const an_=(id,fn)=>{const b=knopf(id);if(b)b.addEventListener("click",()=>tu(b,fn))};
  const t=m=>{const x=knopf("kl-t");if(x)x.textContent=m};
  async function tu(b,fn){KS.fehler="";box.querySelectorAll("button").forEach(x=>x.disabled=true);
    try{await fn()}catch(e){console.warn("Kürzelschutz:",e);KS.arbeit="";KS.fehler=(e&&e.message)||"Das hat nicht geklappt."}
    finally{const f=document.activeElement;if(f&&box.contains(f))f.blur();
      await pruefen().catch(()=>{});nachher();const n=box.querySelector("#kl-ok,input,.btn.primary");if(n)n.focus({preventScroll:true})}}
  const nachher=()=>{try{if(ordnerHandle)ordnerLesen(ordnerHandle).then(()=>{if(typeof renderOrdner==="function")renderOrdner()}).catch(()=>{})}catch{}};
  const fertig=m=>{KS.meldung=m;KS.meldungOk=true};
  an_("kl-spaeter",async()=>{const d=new Date(Date.now()+7*864e5);store.set("kl-spaeter",d.toISOString().slice(0,10))});
  an_("kl-ein",async()=>{
    if(!KS.keys.length){const pw=knopf("kl-pw").value,pw2=knopf("kl-pw2").value;
      if(pw.length<10)throw new Error("Das Notfall-Passwort braucht mindestens 10 Zeichen.");if(pw!==pw2)throw new Error("Die beiden Passwörter sind verschieden.");
      t("Richte den Schlüssel ein …");await schluesselNeu(pw);knopf("kl-pw").value=knopf("kl-pw2").value=""}
    else await schluesselSpeichern(KS.keys[0]);
    store.set("kl-an",true);await pruefen();
    const n=await klarVerschluesseln(KS.dateien.klar,false);fertig(`${n} ${n===1?"Kürzelliste":"Kürzellisten"} verschlüsselt und geprüft.`)});
  const entsperren=async()=>{const pw=knopf("kl-pw").value;if(!pw)throw new Error("Bitte das Notfall-Passwort eingeben.");
    t("Prüfe das Passwort …");let huelle=KS.fremd;
    if(!huelle){const x=KS.dateien.sakl[0];if(!x)throw new Error("Keine verschlüsselte Kürzelliste gefunden.");huelle=kopfLesen(await rohLesen(x.h)).kopf.huelle}
    const k=await schluesselAusHuelle(huelle,pw);knopf("kl-pw").value="";KS.fremd=null;merke(k);
    fertig("Entsperrt. Die Startseite zeigt auf diesem PC wieder Namen.")};
  an_("kl-auf",entsperren);an_("kl-auf2",entsperren);
  box.querySelectorAll("#kl-pw,#kl-pw2").forEach(i=>i.addEventListener("keydown",e=>{if(e.key==="Enter"){const b=knopf("kl-auf")||knopf("kl-auf2")||knopf("kl-ein");if(b)b.click()}}));
  an_("kl-los",async()=>{const n=await klarVerschluesseln(KS.dateien.klar,false);fertig(`${n} ${n===1?"Kürzelliste":"Kürzellisten"} verschlüsselt und geprüft.`)});
  {const b=knopf("kl-uebern");if(b)zweimal(b,()=>tu(b,async()=>{const n=await klarVerschluesseln(KS.dateien.geaendert,true);fertig(`${n} ${n===1?"Änderung":"Änderungen"} übernommen und verschlüsselt. Die lesbare Fassung kannst du jetzt löschen.`)}),"Verschlüsselte Fassung ersetzen? Nochmal klicken")}
  {const b=knopf("kl-verwerfen");if(b)zweimal(b,()=>tu(b,async()=>{const kl=await rohOrdner(true);for(const x of KS.dateien.geaendert)await kl.removeEntry(x.name);fertig("Lesbare Fassung gelöscht. Es gilt die verschlüsselte.")}),"Änderungen darin gehen verloren. Nochmal klicken")}
  {const b=knopf("kl-weg");if(b)zweimal(b,()=>tu(b,async()=>{const n=await klarLoeschen(KS.dateien.zwilling);fertig(`${n} lesbare ${n===1?"Fassung":"Fassungen"} gelöscht. Deine Kürzellisten liegen jetzt nur noch verschlüsselt.`)}),"Wirklich löschen? Nochmal klicken")}
  an_("kl-sich",async()=>{const r=await sicherungenNachverschluesseln();store.set("kl-sich-fertig",heuteISO());
    fertig(r.dateien?`In ${r.zips} ${r.zips===1?"Sicherung":"Sicherungen"} ${r.dateien===1?"ist eine Kürzelliste":"sind "+r.dateien+" Kürzellisten"} jetzt verschlüsselt.`:"In den Sicherungen lagen keine lesbaren Kürzellisten.")});
  an_("kl-sich-nein",async()=>{store.set("kl-sich-fertig",heuteISO())});
  an_("kl-ok",async()=>{KS.meldung="";KS.meldungOk=false});
}

/* ---------- Einhängen ---------- */
const origRender=renderOrdner;
let pruefT=null;
renderOrdner=function(){const r=origRender.apply(this,arguments);clearTimeout(pruefT);pruefT=setTimeout(()=>pruefen().catch(e=>console.warn("Kürzelschutz:",e)),200);return r};
let zuletzt=0;
document.addEventListener("visibilitychange",()=>{if(document.hidden||Date.now()-zuletzt<60000)return;zuletzt=Date.now();pruefen().catch(()=>{})});

window.saKuerzelschutz={
  ordner:d=>d instanceof KlOrdner?d:new KlOrdner(d),
  an:()=>an(),
  verschluesselt:async name=>{const kl=await rohOrdner(false);if(!kl)return false;try{await kl.getFileHandle(name+ENDUNG);return true}catch{return false}},
  lesbarAnlegen,listenFuerWerkzeug,pruefen,
  schluessel:async()=>{if(!KS.geladen)await schluesselLaden();return KS.keys[0]||null},
  zustand:()=>({an:an(),schluessel:KS.keys.length>0,verschlossen:!!KS.fremd,...Object.fromEntries(Object.entries(KS.dateien).map(([k,v])=>[k,v.length]))})};
schluesselLaden().catch(e=>console.warn("Kürzelschutz:",e)).then(()=>{if(bereit())pruefen().catch(()=>{})});
})();
