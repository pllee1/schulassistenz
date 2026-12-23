/* schulassistenz · Fehlzeiten-Ampel (Startseite)
   Gehört zum Plugin und wird bei Updates ersetzt. Wird nach dem Hauptskript geladen und nutzt dessen Funktionen
   (ordner, sdRoot, sdSchreib, namenLesen, xlsxZeilen, abschnittErgaenzen, oeffne, store, esc, $ …).

   Ablauf: WebUntis-Export „Abwesenheiten“ oder IServ-Klassenbuch › Statistik › Abwesenheiten (xls, xlsx, csv) per
   Schulassistenz-Helfer holen oder als Datei(en) hineinziehen. IServ exportiert auch je Kind eine Datei
   (<Nachname>_<Vornamen>_Klasse_<k>_Abwesenheiten.xlsx, ohne Namensspalte): Dann kommt der Name aus dem Dateinamen.
   Die Datei wird nur in diesem Fenster gelesen. Namen werden über die Kürzellisten durch Kürzel ersetzt.
   Behalten werden nur Kürzel, Datum, Stunden, Minuten, Status (nach den Regeln und wie in WebUntis) und „Verspätung ja/nein“.
   Ab 0.64 holt „Aus WebUntis holen“ den Bericht selbst (webuntis-bg.js, wudFehlzeiten): für die eigene Klasse alle Fächer, für Kurse den
   Kursbericht über alle Unterrichtsnummern des Schuljahres. Die Zahlen rechnet WebUntis, die Ampel wendet nur noch die Regeln an.
   Verworfen werden Namen, Externe Id, Abwesenheitsgründe, Texte, Lehrkraft und Fach.
   Gespeichert wird <Schülerdaten>/ausgaben/fehlzeiten/fehlzeiten-<gruppe>.tsv (nur Kürzel). Diese Datei liest auch der Skill verwaltungsassistent.
   Regeln aus profil/profil.md, regeln.fehlzeiten (Frist, Elternschwelle, was als entschuldigt gilt, Verspätungen).
   Letzte Benachrichtigung der Eltern: Termine-Eintrag „Eltern über Fehlzeiten informiert“ in der Akte. */
(function(){
"use strict";
if(typeof sdRoot!=="function")return;

/* ---------- Tabellen lesen: xls (BIFF8), xls als HTML, xlsx, csv/tsv ---------- */
function cfbStream(buf,namen){
  const dv=new DataView(buf),u8=new Uint8Array(buf);
  if(dv.getUint32(0,true)!==0xE011CFD0)return null;
  const ss=1<<dv.getUint16(30,true),mss=1<<dv.getUint16(32,true);
  const nFat=dv.getUint32(44,true),dir0=dv.getUint32(48,true),cutoff=dv.getUint32(56,true),mfat0=dv.getUint32(60,true),dif0=dv.getUint32(68,true);
  const off=s=>512+s*ss;
  const fatSek=[];for(let i=0;i<109&&fatSek.length<nFat;i++){const s=dv.getUint32(76+i*4,true);if(s<0xFFFFFFFA)fatSek.push(s)}
  let d=dif0,schutz=0;while(fatSek.length<nFat&&d<0xFFFFFFFA&&schutz++<10000){for(let i=0;i<ss/4-1&&fatSek.length<nFat;i++){const s=dv.getUint32(off(d)+i*4,true);if(s<0xFFFFFFFA)fatSek.push(s)}d=dv.getUint32(off(d)+ss-4,true)}
  const fat=[];for(const s of fatSek)for(let i=0;i<ss/4;i++)fat.push(dv.getUint32(off(s)+i*4,true));
  const kette=(s,t)=>{const o=[];let n=0;while(s<0xFFFFFFFA&&n++<1e6){o.push(s);s=t[s]}return o};
  const lesen=(s,groesse)=>{const out=new Uint8Array(groesse);let p=0;for(const k of kette(s,fat)){const n=Math.min(ss,groesse-p);if(n<=0)break;out.set(u8.subarray(off(k),off(k)+n),p);p+=n}return out};
  const dirS=kette(dir0,fat);const eintraege=[];
  for(const s of dirS)for(let i=0;i<ss/128;i++){const o=off(s)+i*128;const nl=dv.getUint16(o+64,true);let name="";for(let j=0;j<Math.max(0,nl/2-1);j++)name+=String.fromCharCode(dv.getUint16(o+j*2,true));
    eintraege.push({name,typ:u8[o+66],start:dv.getUint32(o+116,true),groesse:dv.getUint32(o+120,true)})}
  const root=eintraege.find(e=>e.typ===5);const e=eintraege.find(x=>x.typ===2&&namen.includes(x.name));if(!e)return null;
  if(e.groesse>=cutoff||!root)return lesen(e.start,e.groesse);
  const mini=lesen(root.start,root.groesse);const mfat=[];for(const s of kette(mfat0,fat))for(let i=0;i<ss/4;i++)mfat.push(dv.getUint32(off(s)+i*4,true));
  const out=new Uint8Array(e.groesse);let p=0;for(const k of kette(e.start,mfat)){const n=Math.min(mss,e.groesse-p);if(n<=0)break;out.set(mini.subarray(k*mss,k*mss+n),p);p+=n}return out;
}
function biffZeilen(wb){
  const dv=new DataView(wb.buffer,wb.byteOffset,wb.byteLength);const zeilen=[];const sst=[];
  const rk=v=>{let n;if(v&2)n=v>>2;else{const b=new DataView(new ArrayBuffer(8));b.setUint32(4,v&0xFFFFFFFC,true);n=b.getFloat64(0,true)}return v&1?n/100:n};
  const setze=(r,c,v)=>{(zeilen[r]=zeilen[r]||[])[c]=v};
  let p=0,blatt=-1,fertig=false,formelZelle=null;
  while(p+4<=wb.length&&!fertig){
    const typ=dv.getUint16(p,true),len=dv.getUint16(p+2,true),d=p+4;
    if(typ===0x00FC){ // SST mit CONTINUE
      const teile=[[d,len]];let q=d+len;while(q+4<=wb.length&&dv.getUint16(q,true)===0x003C){const l=dv.getUint16(q+2,true);teile.push([q+4,l]);q+=4+l}
      let ti=0,pos=teile[0][0]+8;const ende=()=>teile[ti][0]+teile[ti][1];
      const weiter=()=>{if(pos>=ende()&&ti<teile.length-1){ti++;pos=teile[ti][0];return true}return false};
      const u8=()=>{weiter();return wb[pos++]},u16=()=>{weiter();const v=dv.getUint16(pos,true);pos+=2;return v},u32=()=>{weiter();const v=dv.getUint32(pos,true);pos+=4;return v};
      const anzahl=dv.getUint32(d+4,true);
      for(let i=0;i<anzahl&&ti<teile.length;i++){
        let cch=u16(),fl=u8();let runs=0,ext=0;if(fl&8)runs=u16();if(fl&4)ext=u32();let s="";
        while(cch>0){if(pos>=ende()){if(!weiter())break;fl=wb[pos++]}
          const breit=fl&1;const verf=Math.floor((ende()-pos)/(breit?2:1));const n=Math.min(cch,verf);
          for(let k=0;k<n;k++){s+=String.fromCharCode(breit?dv.getUint16(pos,true):wb[pos]);pos+=breit?2:1}cch-=n;if(n===0&&cch>0){if(!weiter())break;fl=wb[pos++]}}
        let skip=runs*4+ext;while(skip>0){if(pos>=ende()&&!weiter())break;const n=Math.min(skip,ende()-pos);pos+=n;skip-=n}
        sst.push(s)}
      p=q;continue}
    if(typ===0x0809){const dt=dv.getUint16(d+2,true);if(dt===0x0010){blatt++;if(blatt>0)fertig=true}}
    else if(typ===0x000A&&blatt===0)fertig=true;
    else if(blatt===0){
      const r=len>=4?dv.getUint16(d,true):0,c=len>=4?dv.getUint16(d+2,true):0;
      if(typ===0x00FD)setze(r,c,sst[dv.getUint32(d+6,true)]??"");
      else if(typ===0x0203)setze(r,c,dv.getFloat64(d+6,true));
      else if(typ===0x027E)setze(r,c,rk(dv.getUint32(d+6,true)));
      else if(typ===0x00BD){const last=dv.getUint16(d+len-2,true);for(let k=c,o=d+4;k<=last;k++,o+=6)setze(r,k,rk(dv.getUint32(o+2,true)))}
      else if(typ===0x0204||typ===0x00D6){const cch=dv.getUint16(d+6,true),fl=wb[d+8];let s="";for(let k=0;k<cch;k++)s+=String.fromCharCode(fl&1?dv.getUint16(d+9+k*2,true):wb[d+9+k]);setze(r,c,s)}
      else if(typ===0x0205)setze(r,c,wb[d+7]?"":wb[d+6]);
      else if(typ===0x0006){if(dv.getUint16(d+12,true)===0xFFFF){const art=wb[d+6];if(art===0)formelZelle=[r,c];else if(art===1)setze(r,c,wb[d+8]);else setze(r,c,"")}else setze(r,c,dv.getFloat64(d+6,true))}
      else if(typ===0x0207&&formelZelle){const cch=dv.getUint16(d,true),fl=wb[d+2];let s="";for(let k=0;k<cch;k++)s+=String.fromCharCode(fl&1?dv.getUint16(d+3+k*2,true):wb[d+3+k]);setze(formelZelle[0],formelZelle[1],s);formelZelle=null}
    }
    p=d+len;
  }
  return Array.from(zeilen,z=>z||[]);
}
function textDekodieren(buf){
  const u=new Uint8Array(buf);
  if(u[0]===0xFF&&u[1]===0xFE)return new TextDecoder("utf-16le").decode(buf);
  if(u[0]===0xFE&&u[1]===0xFF)return new TextDecoder("utf-16be").decode(buf);
  try{return new TextDecoder("utf-8",{fatal:true}).decode(buf)}catch{return new TextDecoder("windows-1252").decode(buf)}
}
function trennZeilen(t){
  t=t.replace(/^﻿/,"");const z=t.split(/\r?\n/).filter(x=>x.trim());if(!z.length)return [];
  const k=z[0];const sep=[["\t",(k.match(/\t/g)||[]).length],[";",(k.match(/;/g)||[]).length],[",",(k.match(/,/g)||[]).length]].sort((a,b)=>b[1]-a[1])[0][0];
  const zeile=s=>{const o=[];let cur="",q=false;for(let i=0;i<s.length;i++){const ch=s[i];if(q){if(ch==='"'&&s[i+1]==='"'){cur+='"';i++}else if(ch==='"')q=false;else cur+=ch}else if(ch==='"')q=true;else if(ch===sep){o.push(cur);cur=""}else cur+=ch}o.push(cur);return o.map(x=>x.trim())};
  return z.map(zeile);
}
function htmlZeilen(t){const d=new DOMParser().parseFromString(t,"text/html");const tab=[...d.querySelectorAll("table")].sort((a,b)=>b.rows.length-a.rows.length)[0];if(!tab)return [];
  return [...tab.rows].map(r=>[...r.cells].map(c=>c.textContent.replace(/\s+/g," ").trim()))}
/* ---------- WebUntis-PDF „Fehlzeiten pro Schüler*in“ (AbsencePerStudent) ---------- */
async function pdfLib(){
  if(!window.pdfjsLib)await new Promise((ok,f)=>{const s=document.createElement("script");s.src="../lib/pdf.min.js";s.onload=ok;s.onerror=()=>f(new Error("Der PDF-Leser des Helfers fehlt. Bitte den Helfer aktualisieren."));document.head.appendChild(s)});
  pdfjsLib.GlobalWorkerOptions.workerSrc="../lib/pdf.worker.min.js";return pdfjsLib}
async function pdfZeilen(buf){
  const lib=await pdfLib();const pdf=await lib.getDocument({data:new Uint8Array(buf).slice(),isEvalSupported:false}).promise;
  const out=[["Schüler*innen","Klasse","Datum","Fehlstd","Fehlmin","Status","Abwesenheitsgrund","Fach","Lehrkraft"]];
  let spalten=null,name="",klasse="",ich="",gesehen=false;
  for(let p=1;p<=pdf.numPages;p++){
    const tc=await (await pdf.getPage(p)).getTextContent();
    const items=tc.items.filter(i=>i.str&&i.str.trim()).map(i=>({t:i.str.trim(),x:i.transform[4],w:i.width||0,y:i.transform[5]}));
    const zeilen=[];for(const it of items){const z=zeilen.find(z=>Math.abs(z.y-it.y)<2.5);if(z)z.i.push(it);else zeilen.push({y:it.y,i:[it]})}
    zeilen.sort((a,b)=>b.y-a.y);zeilen.forEach(z=>z.i.sort((a,b)=>a.x-b.x));
    for(const z of zeilen){const txt=z.i.map(i=>i.t).join(" ").replace(/\s+/g," ").trim();
      if(/Abwesenheitsgrund/.test(txt)&&/Status/.test(txt)){spalten=z.i.map(i=>({t:i.t,m:i.x+i.w/2}));gesehen=true;continue}
      let m=txt.match(/^(.+?)\s*\(\d{4,}\)$/);if(m){name=m[1].replace(/^\s*sch(ü|ue)ler(\*?innen)?\s*:?\s*/i,"").trim();continue}
      m=txt.match(/^Klasse\s+(\S+)$/);if(m){klasse=m[1];continue}
      m=txt.match(/^(\S+)\s+\d{2}\.\d{2}\.\d{4}\s+\d{1,2}:\d{2}$/);if(m){ich=m[1];continue}
      m=txt.match(/^(?:Mo|Di|Mi|Do|Fr|Sa|So)\.?\s+(\d{2}\.\d{2}\.\d{2,4})\s+(\d+)\s+(\d+):(\d{2})/);
      if(!m||!name||!spalten)continue;
      const st=(txt.match(/(nicht entsch\.?|entsch\.?|offen)$/i)||[])[1]||"";
      const w={};for(const it of z.i){const mx=it.x+it.w/2;let best="",bd=1e9;for(const c of spalten){const d=Math.abs(c.m-mx);if(d<bd){bd=d;best=c.t}}w[best]=w[best]?w[best]+" "+it.t:it.t}
      const feld=re=>{const k=Object.keys(w).find(x=>re.test(x));return k?w[k]:""};
      const fach=feld(/^Fach$/i),lk=feld(/^Lehrkraft/i),grund=feld(/^Abwesenheitsgrund/i);
      out.push([name,klasse,m[1],+m[2],(+m[3])*60+(+m[4]),st,/^(nicht |entsch|offen)/i.test(grund)?"":grund,/^\d/.test(fach)?"":fach,lk])}
  }
  if(!gesehen)throw new Error("Das ist keine WebUntis-PDF „Fehlzeiten pro Schüler*in“. Bitte in WebUntis den Bericht „Abwesenheiten“ pro Schüler*in als PDF ausgeben.");
  out.ich=ich;out.pdf=true;return out;
}
async function tabelleLesen(buf){
  const u=new Uint8Array(buf);
  if(u[0]===0x25&&u[1]===0x50&&u[2]===0x44&&u[3]===0x46)return pdfZeilen(buf);
  if(u[0]===0xD0&&u[1]===0xCF){const wb=cfbStream(buf,["Workbook","Book"]);if(!wb)throw new Error("Die Excel-Datei lässt sich nicht lesen. Bitte in Excel als .xlsx oder .csv speichern und noch einmal versuchen.");return biffZeilen(wb)}
  if(u[0]===0x50&&u[1]===0x4B)return xlsxZeilen(buf);
  const t=textDekodieren(buf);
  if(/^\s*</.test(t)&&/<table/i.test(t))return htmlZeilen(t);
  return trennZeilen(t);
}

/* ---------- Spalten, Datum, Namen ---------- */
const norm=s=>String(s??"").normalize("NFKC").toLowerCase().replace(/[\u00ad\u200b-\u200d\ufeff]/g,"").replace(/[\u2010-\u2015\u2212]/g,"-").replace(/[,.;()]/g," ").replace(/\s*-\s*/g,"-").replace(/\s+/g," ").trim();
const tokenKey=s=>norm(s).split(/[\s-]+/).filter(Boolean).sort().join(" ");
// Ohne Akzente (Dateinamen aus dem IServ-Klassenbuch schreiben z. B. „Dundar“ statt „Dündar“, „Gurcin“ statt „Gürçin“)
const ohneAkzent=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ß/g,"ss").replace(/æ/g,"ae").replace(/ø/g,"o").replace(/ł/g,"l");
const SPALTEN={
  name:[/^sch(ü|ue)ler/i,/^name$/i,/^langname$/i,/^schüler\*innen$/i],
  klasse:[/^klasse/i],
  datum:[/^datum$/i,/^von$/i,/^beginn(datum)?$/i,/^date$/i],
  std:[/^fehlstd/i,/^fehlstunden/i,/^stunden$/i],
  min:[/^fehlmin/i,/^minuten$/i],
  grund:[/^abwesenheitsgrund/i,/^grund$/i],
  status:[/^status$/i,/^entschuldigungsstatus/i],
  zeitraum:[/^zeitraum$/i],
  tage:[/^fehltage$/i],
  verp:[/^verp(\.|asst)?\s*unterricht/i],
  wu:[/^externe id$/i,/^abwesenheitsgrund/i],
  lehrkraft:[/^lehrkraft/i,/^lehrer/i],
  fach:[/^fach$/i],
  nr:[/^stundennr/i],
  erl:[/^erledigt/i]
};
// Vermerke (IServ-Klassenbuch › Statistik › Vermerke), laut Ansicht in IServ: Wertung, Klasse, Schüler, Datum („04.11.2026 - 2. Stunde“),
// Lehrer, Kategorie, Bemerkung. Lehrer und Stunde werden nicht übernommen. Ein Fach gibt es dort nicht; steht eine Fach-Spalte in der Datei, kommt sie mit.
const VERMERK_SPALTEN={
  name:[/^sch(ü|ue)ler/i,/^name$/i],
  datum:[/^datum$/i,/^date$/i,/^tag$/i],
  text:[/^vermerk$/i,/^sch(ü|ue)lervermerk/i,/^bemerkung/i,/^text$/i,/^inhalt$/i,/^kommentar/i,/^beschreibung/i,/^notiz/i],
  art:[/^art$/i,/^vermerkart/i,/^kategorie/i,/^typ$/i,/^vermerktyp/i,/^grund$/i],
  wertung:[/^wertung$/i,/^bewertung$/i],
  fach:[/^fach$/i,/^f(ä|ae)cher$/i,/^unterricht$/i,/^verp(\.|asst)?\s*unterricht/i,/^kurs$/i,/^stunde$/i],
  fehl:[/^fehlstunden/i,/^fehlstd/i,/^fehlmin/i]
};
// Fach aus „1. De in Klasse 2b  (MI)“ (IServ, mehrere Zeilen möglich) oder einfach „Deutsch“; die Lehrkraft in Klammern fällt weg.
function fachAus(v){
  const zeilen=String(v??"").split(/\n|;/).map(x=>x.trim()).filter(Boolean);const out=[];
  for(const z of zeilen){let m=z.match(/^\d+\.\s*(.+?)\s+in\s+/i);let f=m?m[1]:/^\d+\.\s*std/i.test(z)||/^\d+$/.test(z)?"":z.replace(/\s*\([^)]*\)\s*$/,"");
    f=f.trim();if(f&&f!=="-"&&f.length<=30&&!out.includes(f))out.push(f)}
  return out.join("/");
}
function vermerkSpalten(zeilen,ohneName){
  for(let i=0;i<Math.min(15,zeilen.length);i++){const h=(zeilen[i]||[]).map(x=>String(x??"").trim());const s={};
    for(const [k,res] of Object.entries(VERMERK_SPALTEN))s[k]=h.findIndex(x=>res.some(r=>r.test(x)));
    if(s.fehl<0&&s.datum>=0&&(s.text>=0||s.art>=0)&&(s.name>=0||ohneName))return {kopf:i,s}}
  return null;
}
// Freitext: Namen aus allen Kürzellisten durch Kürzel ersetzen (ganzer Name zuerst, dann einzelne Vor-/Nachnamen;
// mehrdeutige einzelne Namen werden zu [Name]). Was danach noch wie ein Name aussieht, markiert die Vorschau.
let namenWoerter=null;
async function namenWoerterLaden(){
  const voll=[],einzel=new Map();
  for(const g of ordner.gruppen){const m=await namenLesen(g.id);
    for(const [k,n] of Object.entries(m)){const vor=String(n.vor||"").trim(),nach=String(n.nach||"").trim();
      for(const v of [`${vor} ${nach}`,`${nach} ${vor}`,`${nach}, ${vor}`])if(vor&&nach)voll.push([v,k]);
      for(const w of `${vor} ${nach}`.split(/[\s-]+/))if(w.length>=3){const key=w.toLowerCase();if(!einzel.has(key))einzel.set(key,new Set());einzel.get(key).add(k)}}}
  voll.sort((a,b)=>b[0].length-a[0].length);namenWoerter={voll,einzel};return namenWoerter;
}
const reEsc=x=>x.replace(/[/\\^$*+?.()|[\]{}]/g,"\\$&");   // ohne Bindestrich: mit dem Schalter „u“ wäre er ein Fehler, dann scheiterte jeder Doppelname
function textPseudo(t){
  if(!namenWoerter)return t;let x=String(t||"");
  if(!(x.match(/\p{L}{3,}/gu)||[]).some(w=>namenWoerter.einzel.has(w.toLowerCase())))return x;   // kein Wort aus einer Kürzelliste: nichts zu ersetzen (lange Themenlisten bleiben flott)
  for(const [v,k] of namenWoerter.voll)x=x.replace(new RegExp(`(^|[^\\p{L}])${reEsc(v)}(?![\\p{L}])`,"giu"),(m,a)=>a+k);
  x=x.replace(/\p{Lu}\p{L}{2,}/gu,w=>{const l=namenWoerter.einzel.get(w.toLowerCase());if(!l)return w;return l.size===1?[...l][0]:"[Name]"});
  return x;
}
const nameRest=t=>nameVerdacht(String(t||""));

// Weitere Spalten, falls WebUntis den Status anders benennt (der Reihe nach)
const STATUS_WEITERE=[/status/i,/^entschuldigt$/i,/^entsch\.?$/i,/^unentsch/i,/^entschuldigung$/i];
function spaltenFinden(zeilen,ohneName){
  for(let i=0;i<Math.min(15,zeilen.length);i++){const h=(zeilen[i]||[]).map(x=>String(x??"").trim());const s={};
    for(const [k,res] of Object.entries(SPALTEN))s[k]=h.findIndex(x=>res.some(r=>r.test(x)));
    if(s.datum>=0&&(s.name>=0||ohneName)){if(s.status<0)for(const r of STATUS_WEITERE){const j=h.findIndex(x=>r.test(x)&&!/text|nummer|grund/i.test(x));if(j>=0){s.status=j;break}}
      return {kopf:i,s,kopfzeile:h}}}
  return null;
}
function datumISO(v){
  if(typeof v==="number"&&v>20000&&v<80000){const d=new Date(Date.UTC(1899,11,30)+Math.round(v)*864e5);return d.toISOString().slice(0,10)}
  const t=String(v??"").trim();let m=t.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})/);
  if(m){const j=m[3].length===2?2000+ +m[3]:+m[3];return `${j}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`}
  m=t.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return m[0];
  if(/^\d{5}(\.\d+)?$/.test(t))return datumISO(parseFloat(t));
  return "";
}
const zahl=v=>{const n=parseFloat(String(v??"").replace(",","."));return isNaN(n)?0:n};
async function alleNamen(){
  const ziel=new Map();   // normierter Name (und Wortmenge) → [{gruppe,kuerzel}]
  const add=(v,e)=>{if(!v)return;if(!ziel.has(v))ziel.set(v,[]);const l=ziel.get(v);if(!l.some(x=>x.gruppe===e.gruppe&&x.kuerzel===e.kuerzel))l.push(e)};
  for(const g of ordner.gruppen){const m=await namenLesen(g.id);let letzterNach="";
    for(const [k,n] of Object.entries(m)){let vor=norm(n.vor),nach=norm(n.nach);if(!vor&&!nach)continue;
      // Leerer Nachname direkt unter einem Geschwisterkind (z. B. verbundene Zellen in Excel): Nachname der Zeile darüber
      const nachnamen=nach?[nach]:letzterNach?[letzterNach,""]:[""];if(nach)letzterNach=nach;
      const e={gruppe:g.id,kuerzel:k,anzeige:[n.vor,n.nach].filter(Boolean).join(" ")};
      for(const nn of nachnamen){const varianten=new Set([`${nn} ${vor}`.trim(),`${vor} ${nn}`.trim()]);const v1=vor.split(" ")[0];if(v1&&v1!==vor){varianten.add(`${nn} ${v1}`.trim());varianten.add(`${v1} ${nn}`.trim())}
        for(const v of varianten){add(v,e);add("§"+tokenKey(v),e);add("~"+ohneAkzent(tokenKey(v)),e)}}}}
  return ziel;
}

/* ---------- Regeln aus dem Profil ---------- */
function flowMap(s){const o={};let tiefe=0,cur="";const teile=[];for(const ch of s){if(ch==="["||ch==="{")tiefe++;if(ch==="]"||ch==="}")tiefe--;if(ch===","&&tiefe===0){teile.push(cur);cur=""}else cur+=ch}teile.push(cur);
  for(const t of teile){const i=t.indexOf(":");if(i<0)continue;const k=t.slice(0,i).trim();let v=t.slice(i+1).trim();
    if(/^\[.*\]$/.test(v))v=v.slice(1,-1).split(",").map(x=>x.trim().replace(/^['"]|['"]$/g,"")).filter(x=>x&&!/^</.test(x));else v=v.replace(/^['"]|['"]$/g,"");o[k]=v}return o}
const gruendeSetzen=(r,l)=>{r.entschuldigtText=l;r.entschuldigt=l.map(norm).filter(Boolean)};
function regeln(){
  const t=(ordner.profil&&ordner.profil.text)||"";const r={frist:3,einheit:"schultage",schwelle:5,ab:"letzte_benachrichtigung",verspaetung:false,fristUnent:false,entschuldigt:[],entschuldigtText:[],iserv:false,wuFrist:null,ausProfil:false};
  const m=t.match(/^\s*fehlzeiten:\s*\{(.+)\}\s*(#.*)?$/m);
  if(m){const f=flowMap(m[1]);r.ausProfil=true;
    if(f.frist&&!isNaN(parseInt(f.frist,10)))r.frist=parseInt(f.frist,10);
    if(f.frist_einheit)r.einheit=/kalender/i.test(f.frist_einheit)?"kalendertage":"schultage";
    if(f.eltern_ab_unentsch_std&&!isNaN(parseFloat(f.eltern_ab_unentsch_std)))r.schwelle=parseFloat(f.eltern_ab_unentsch_std);
    if(f.schwelle_zaehlt_ab)r.ab=f.schwelle_zaehlt_ab;
    if(f.verspaetung_zaehlt)r.verspaetung=/^(ja|true)/i.test(f.verspaetung_zaehlt);
    if(f.nach_frist_unentschuldigt)r.fristUnent=/^(ja|true)/i.test(f.nach_frist_unentschuldigt);
    if(Array.isArray(f.zaehlt_als_entschuldigt))gruendeSetzen(r,f.zaehlt_als_entschuldigt);
    if(f.iserv_krankmeldung)r.iserv=/^(ja|true)/i.test(f.iserv_krankmeldung);
    if(parseInt(f.webuntis_frist_tage,10)>0)r.wuFrist=parseInt(f.webuntis_frist_tage,10)}
  else{const a=t.match(/fehlzeiten_eltern_informieren_ab:\s*(\d+)/);if(a){r.schwelle=+a[1];r.ausProfil=true}const b=t.match(/fehlzeiten_entschuldigung_frist:\s*(\d+)/);if(b)r.frist=+b[1]}
  r.vorwarn=null;r.profil={...r};
  // Eigene Regeln (Startseite › Fehlzeiten › „Regeln anpassen“), nur in diesem Browser. Gründe und IServ stehen dort nur, wenn sie vom Profil abweichen.
  const o=store.get("fz-regeln",null);
  if(o&&typeof o==="object"){r.lokal=true;
    if(o.schwelle>0)r.schwelle=+o.schwelle;if(o.vorwarn>0&&o.vorwarn<r.schwelle)r.vorwarn=+o.vorwarn;
    if(o.frist>=0&&o.frist!==""&&o.frist!=null)r.frist=+o.frist;if(o.einheit)r.einheit=o.einheit;if(o.ab)r.ab=o.ab;if(typeof o.verspaetung==="boolean")r.verspaetung=o.verspaetung;if(typeof o.fristUnent==="boolean")r.fristUnent=o.fristUnent;
    if(Array.isArray(o.gruende))gruendeSetzen(r,o.gruende);if(typeof o.iserv==="boolean")r.iserv=o.iserv}
  return r;
}
/* Was gilt über WebUntis hinaus als entschuldigt? 1. der Abwesenheitsgrund („Krankheit“ trifft auch „Krankheit, mit Attest“),
   2. eine Krankmeldung der Eltern in IServ. Ergebnis: Status für die Ampel und wodurch („Grund“, „IServ“, „Grund+IServ“). */
const grundZaehlt=(grund,r)=>!!grund&&r.entschuldigt.some(x=>grund.startsWith(x));
function nachRegeln(d,r,km){
  if(d.st0==="entschuldigt")return {status:d.st0,regel:""};
  const q=[grundZaehlt(d.grund,r)&&"Grund",r.iserv&&km==="ja"&&"IServ"].filter(Boolean);
  return {status:q.length?"entschuldigt":d.st0,regel:q.join("+")};
}
/* (Stundenzählung am 23.12.2026 an der echten Schule verglichen: WebUntis zählt die Mittagspause als Stunde mit, IServ nicht. Bis zur 6. Stunde sind beide gleich,
   danach ist WebUntis eins weiter. „1. bis letzte Stunde“ gilt deshalb als ganzer Tag, bei früherem Ende wird im Zweifel nicht mitgezählt.) */
/* Deckt eine Krankmeldung aus IServ diese Fehlstunde ab? "ja", "teil" (an dem Tag gemeldet, aber nicht für diese Stunde bzw. Stunde unbekannt) oder "".
   Beurlaubungen sind keine Krankmeldungen und zählen hier nicht. tagEnde: letzte Stunde, die an der Schule üblicherweise gemeldet wird. */
function krankDeckt(krank,k,iso,nr){
  let teil="";for(const m of (krank&&krank.liste)||[]){
    if(m.beurlaubung||!m.ks.includes(k)||iso<m.von||iso>m.bis)continue;
    const ab=iso===m.von&&m.stVon>1?m.stVon:0,bis=iso===m.bis&&m.stBis>0&&m.stBis<(krank.tagEnde||8)?m.stBis:99;
    if((!ab&&bis===99)||(nr>0&&nr>=ab&&nr<=bis))return "ja";
    teil="teil"}
  return teil;
}
const ferien=()=>(Array.isArray(E.ferien)?E.ferien:[]).map(x=>Array.isArray(x)?[x[0],x[1]||x[0]]:[x,x]).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x[0]));
const istFrei=iso=>{const d=new Date(iso+"T12:00:00");const w=d.getDay();return w===0||w===6||ferien().some(([a,b])=>iso>=a&&iso<=b)};
const plusTage=(iso,n)=>{const d=new Date(iso+"T12:00:00");d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
function fristEnde(iso,r){if(r.einheit==="kalendertage")return plusTage(iso,r.frist);let d=iso,n=0;while(n<r.frist){d=plusTage(d,1);if(!istFrei(d))n++}return d}
function naechsterSchultag(iso){let d=plusTage(iso,1);let n=0;while(istFrei(d)&&n++<30)d=plusTage(d,1);return d}
// Schuljahresbeginn: erster Tag nach den Sommerferien (aus E.ferien), sonst 1. August. WebUntis lehnt Zeiträume vor dem Schuljahr ab.
const schuljahrBeginn=()=>{const d=new Date();const j=d.getMonth()>=7?d.getFullYear():d.getFullYear()-1;
  const sommer=ferien().filter(([a,b])=>b>=`${j}-07-01`&&b<=`${j}-09-30`).map(x=>x[1]).sort().pop();return sommer?plusTage(sommer,1):`${j}-08-01`};

/* ---------- Kursbericht aus WebUntis („Fehlzeiten pro Unterricht“, je Stunde) ----------
   Er hat keine Spalte „Status“, sondern „Unentsch. Fehlstd./Fehlmin.“ und „Erledigt“ (Datum der Bearbeitung). Daraus ergibt sich derselbe Status
   wie im Klassenbericht (am 23.12.2026 für Kinder aus der 10d Zeile für Zeile verglichen): nichts unentschuldigt → entschuldigt,
   unentschuldigt und erledigt → nicht entschuldigt, unentschuldigt und noch nicht erledigt → offen. */
function kursBericht(zeilen,alle){   // alle: auch Abwesenheiten, die nicht als Fehlzeit zählen (Verpasster Stoff)
  for(let i=0;i<Math.min(5,zeilen.length);i++){const h=(zeilen[i]||[]).map(x=>String(x??"").trim());const sp=re=>h.findIndex(x=>re.test(x));
    const c={name:sp(/^sch(ü|ue)ler/i),datum:sp(/^datum$/i),std:sp(/^fehlstd/i),min:sp(/^fehlmin/i),uStd:sp(/^unentsch\.?\s*fehlstd/i),uMin:sp(/^unentsch\.?\s*fehlmin/i),grund:sp(/^abwesenheitsgrund/i),erl:sp(/^erledigt/i),zaehlt:sp(/^abwesenheit z(ä|ae)hlt/i)};
    if([c.name,c.datum,c.std,c.min,c.uStd,c.uMin,c.erl].some(x=>x<0)||sp(/^status$/i)>=0)continue;
    const aus=[["Schüler*innen","Datum","Fehlstd.","Fehlmin.","Status","Abwesenheitsgrund","Erledigt"]];let ohne=0;
    for(const z of zeilen.slice(i+1)){if(!z||!String(z[c.name]??"").trim())continue;
      if(!alle&&c.zaehlt>=0&&/^(false|falsch|nein|0)$/i.test(String(z[c.zaehlt]??"").trim())){ohne++;continue}   // wie im Klassenbericht: was laut WebUntis nicht zählt, bleibt weg
      const unent=zahl(z[c.uStd])>0||zahl(z[c.uMin])>0;
      aus.push([z[c.name],z[c.datum],z[c.std],z[c.min],!unent?"entsch.":String(z[c.erl]??"").trim()?"nicht entsch.":"offen",c.grund>=0?z[c.grund]:"",z[c.erl]])}
    aus.wuBericht=true;aus.ohneZaehlung=ohne;return aus}
  return null;
}

/* ---------- Datei → pseudonymisierte Zeilen ---------- */
// IServ-Klassenbuch: Export je Kind heißt <Nachname>_<Vornamen>_Klasse_<k>_Abwesenheiten.xlsx (bzw. _Fehlzeiten_Summe)
function nameAusDatei(n){
  n=String(n||"").split(/[\\/]/).pop().replace(/\.[a-z0-9]+$/i,"").replace(/\s*\(\d+\)$/,"");
  let m=n.match(/^(.+?)_Klasse_([^_]+)_(Abwesenheiten|Fehlzeiten|Vermerke)/i);if(m)return {name:m[1].replace(/_+/g," ").trim(),kl:m[2]};
  m=n.match(/^(.+?)_(Abwesenheiten|Fehlzeiten)/i);if(m&&/_/.test(m[1]))return {name:m[1].replace(/_+/g," ").trim(),kl:""};
  return null;
}
const klasseNorm=k=>String(k||"").trim().replace(/^klasse\s*/i,"");
async function verarbeiten(eingabe){
  const dateien=Array.isArray(eingabe)?eingabe:[{buf:eingabe,name:""}];
  const r=regeln();const namen=await alleNamen();
  const aehnlich=new Map(),daten=[],fehlend=new Map(),klassen=new Map(),doppelt=new Map(),gesehen=new Set();const hinweise=[],herkunft=new Set(),stWerte=new Map(),vermerke=[];let spName="",kopfLetzt=[];let summen=0,ohneKopf=0,pdf=0,ichAlle="";
  for(const datei of dateien){
  let zeilen=datei.zeilen||await tabelleLesen(await datei.buf);const kurs=kursBericht(zeilen);if(kurs)zeilen=kurs;const ausDatei=nameAusDatei(datei.name);
  const vs=vermerkSpalten(zeilen,!!ausDatei);
  if(vs){const {kopf,s}=vs;herkunft.add("IServ-Klassenbuch");
    for(const z of zeilen.slice(kopf+1)){if(!z)continue;
      const name=(s.name>=0?String(z[s.name]??"").trim():"")||(ausDatei?ausDatei.name:"");const iso=datumISO(z[s.datum]);
      const fach=s.fach>=0?fachAus(z[s.fach]):"";
      const zelle=i=>{const v=i>=0?String(z[i]??"").replace(/\s+/g," ").trim():"";return /^[-–—]$/.test(v)?"":v};
      const text=zelle(s.text),art=zelle(s.art),w=norm(zelle(s.wertung));
      const wertung=/neg|^-$|^−$/.test(w)?"negativ":/pos|^\+$/.test(w)?"positiv":/neutr/.test(w)?"neutral":"";
      if(!name||!iso||(!text&&!art))continue;
      const treffer=namen.get(norm(name))||namen.get("§"+tokenKey(name))||namen.get("~"+ohneAkzent(tokenKey(name)))||[];
      const schl=["v",tokenKey(name),iso,art,text].join("|");if(gesehen.has(schl))continue;gesehen.add(schl);
      vermerke.push({name,treffer,iso,art,text,fach,wertung});if(!treffer.length)fehlend.set(name,(fehlend.get(name)||0)+1)}
    continue}
  const sp=spaltenFinden(zeilen,!!ausDatei);
  if(!sp){const kopfz=zeilen.slice(0,15).map(z=>(z||[]).map(x=>String(x??"").trim()));
    if(kopfz.some(z=>z.some(x=>/^fehltage$/i.test(x))||(z.some(x=>/^negativ$/i.test(x))&&z.some(x=>/^positiv$/i.test(x)))))summen++;else ohneKopf++;continue}
  const {kopf,s,kopfzeile}=sp;const proDatei=new Map();const ich=String(zeilen.ich||"").trim().toLowerCase();if(zeilen.ich){ichAlle=zeilen.ich;herkunft.add("WebUntis-PDF")}
  if(s.name<0&&!ausDatei){ohneKopf++;continue}
  if(s.status>=0)spName=kopfzeile[s.status];kopfLetzt=kopfzeile;const spUnent=/^unentsch/i.test(s.status>=0?kopfzeile[s.status]:"");
  if(s.verp>=0||ausDatei)herkunft.add("IServ-Klassenbuch");else if(s.wu>=0)herkunft.add("WebUntis");
  // Berichte aus WebUntis: Die Fehlstunden hat WebUntis schon gezählt, auch verkürzte Stunden (z. B. 17 Minuten bei Kurzstunden = 1 Fehlstunde)
  const ausWu=!!(zeilen.pdf||zeilen.wuBericht||(s.wu>=0&&s.std>=0&&s.verp<0&&!ausDatei));
  for(const z of zeilen.slice(kopf+1)){if(!z)continue;
    const name=(s.name>=0?String(z[s.name]??"").trim():"")||(ausDatei?ausDatei.name:"");const iso=datumISO(z[s.datum]);if(!name||!iso)continue;
    const kl=klasseNorm(s.klasse>=0?String(z[s.klasse]??""):(ausDatei?ausDatei.kl:""));if(kl)klassen.set(kl,(klassen.get(kl)||0)+1);
    const std=s.std>=0?zahl(z[s.std]):1,min=s.min>=0?zahl(z[s.min]):0;
    const grund=s.grund>=0?norm(z[s.grund]):"";const st=s.status>=0?norm(z[s.status]):"";
    if(/keine fehlzeit/.test(st+" "+grund)||(s.std>=0&&std===0&&min===0))continue;   // IServ: „Sonstige Abwesenheit (keine Fehlzeit)“
    const ft=s.tage>=0?zahl(z[s.tage]):null;
    if(s.status>=0)stWerte.set(st||"(leer)",(stWerte.get(st||"(leer)")||0)+1);
    let status=/nicht|unent|^u$/.test(st)?"unentschuldigt":/entsch|^e$|^attest/.test(st)?"entschuldigt":"offen";
    // Ja/Nein-Spalten („Entschuldigt: ja“ bzw. „Unentschuldigt: ja“)
    if(status==="offen"&&/^(ja|x|1|true|wahr)$/.test(st))status=spUnent?"unentschuldigt":"entschuldigt";
    else if(status==="offen"&&/^(nein|0|false|falsch)$/.test(st))status=spUnent?"entschuldigt":"unentschuldigt";
    const wu=ausWu&&s.status>=0?status:undefined;   // Status, wie er in WebUntis steht (für den Rechenweg)
    const st0=status;status=nachRegeln({st0,grund},r).status;
    const nr=s.nr>=0?parseInt(z[s.nr],10)||null:null,erl=ausWu&&s.erl>=0?datumISO(z[s.erl]):"";
    const zr=s.zeitraum>=0?norm(z[s.zeitraum]):"";
    // Grund „Verspätung“ gilt nur für angebrochene Stunden: Ganz verpasste Stunden (z. B. mehrtägig krank, Grund erst bei der Rückkehr eingetragen) sind Fehlstunden.
    // WebUntis: Verspätung = 0 Fehlstunden, mindestens 1 ist immer eine Fehlstunde (so zählt auch WebUntis); sonst nach Minuten bzw. Grund
    const verspaetung=ausWu?(std===0&&min>0):(std===0&&min>0&&min<45)||(/versp(ä|ae)t/.test(grund)&&!(std>0&&min>=45))||(std===0&&/zu sp(ä|ae)t/.test(zr));
    // gleiche Zeilen innerhalb einer Datei sind verschiedene Stunden (z. B. Doppelstunde in der WebUntis-PDF); doppelt eingelesene Dateien zählen nur einmal
    const roh=[tokenKey(name),iso,std,min,status,zr].join("|");const wieOft=(proDatei.get(roh)||0)+1;proDatei.set(roh,wieOft);const schluessel=roh+"#"+wieOft;if(gesehen.has(schluessel))continue;gesehen.add(schluessel);
    const treffer=namen.get(norm(name))||namen.get("§"+tokenKey(name))||namen.get("~"+ohneAkzent(tokenKey(name)))||[];
    const mein=ich&&s.lehrkraft>=0?String(z[s.lehrkraft]??"").toLowerCase().split(/[\s,;/]+/).includes(ich):undefined;
    const fach=s.fach>=0?String(z[s.fach]??"").replace(/\s+/g," ").trim().slice(0,20):"";
    daten.push({name,treffer,iso,std,min,status,st0,grund,grundText:s.grund>=0?String(z[s.grund]??"").replace(/\s+/g," ").trim().slice(0,40):"",nr,erl,wu,verspaetung,kl,ft,mein,fach,lehr:s.lehrkraft>=0?String(z[s.lehrkraft]??"").trim().slice(0,20):""});   // lehr nur für „Verpasster Stoff“ in diesem Fenster, wird nicht gespeichert
    if(!treffer.length)fehlend.set(name,(fehlend.get(name)||0)+1);
    if(!treffer.length&&!aehnlich.has(name)){const t=new Set(tokenKey(name).split(" "));const kand=new Map();for(const [key,l] of namen)if(key.startsWith("§")&&key.slice(1).split(" ").some(x=>x.length>2&&t.has(x)))for(const e of l)kand.set(e.gruppe+"/"+e.kuerzel,e);aehnlich.set(name,[...kand.values()].slice(0,4))}
    else if(new Set(treffer.map(t=>t.gruppe)).size<treffer.length)doppelt.set(name,treffer);
  }}
  if(pdf)hinweise.push(`${pdf===1?"Eine PDF-Datei wurde":pdf+" PDF-Dateien wurden"} übersprungen. Bitte beim Export „Excel“ oder „CSV“ wählen.`);
  if(summen&&(daten.length||vermerke.length))hinweise.push(`${summen===1?"Eine Summen- bzw. Übersichtsdatei":summen+" Summen- bzw. Übersichtsdateien"} (z. B. Fehlzeiten_Summe, Schülerübersicht nach Wertung) übersprungen: Die Summen rechnet die Seite selbst.`);
  if(ohneKopf)hinweise.push(`${ohneKopf===1?"Eine Datei hat":ohneKopf+" Dateien haben"} keine passende Kopfzeile (Schüler bzw. Dateiname und Datum) und wurde${ohneKopf===1?"":"n"} übersprungen.`);
  if(!daten.length&&!vermerke.length){
    if(pdf&&!summen&&!ohneKopf)throw new Error("PDF-Dateien kann die Seite nicht lesen. Bitte beim Export „Excel“ oder „CSV“ wählen.");
    if(summen&&!ohneKopf)throw new Error("Das ist nur eine Summe bzw. Übersicht. Die Seite braucht die einzelnen Einträge: im IServ-Klassenbuch unter Statistik › Abwesenheiten bzw. bei den Schülervermerken (Liste mit Datum, Kategorie, Bemerkung) exportieren.");
    throw new Error(dateien.length>1?"In den Dateien stehen keine Fehlzeilen (Name und Datum).":"In der Datei fehlt die Kopfzeile mit Schülername und Datum (oder es stehen keine Fehlzeiten darin). Ist es der Bericht „Abwesenheiten“ aus WebUntis bzw. aus dem IServ-Klassenbuch (Statistik)?");}
  const statusInfo={spalte:spName||null,werte:[...stWerte].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([w,n])=>[w.slice(0,30),n]),erkannt:daten.filter(d=>d.status!=="offen").length,
    kopf:kopfLetzt.filter(Boolean).map(x=>x.slice(0,30))};
  return {daten,fehlend,klassen,doppelt,regeln:r,aehnlich,hinweise,dateien:dateien.length-pdf,herkunft:[...herkunft].join(" + "),statusInfo,vermerke,ich:ichAlle};
}
function gruppeVorschlag(erg){
  const kl=[...erg.klassen.entries()].sort((a,b)=>b[1]-a[1])[0];
  if(kl){const k=klasseNorm(kl[0]).toLowerCase().replace(/\s+/g,"");const passend=ordner.gruppen.filter(g=>g.id.toLowerCase()===k||g.id.toLowerCase().startsWith(k+"-"));
    if(passend.length){const treffer=g=>erg.daten.filter(d=>d.treffer.some(t=>t.gruppe===g.id)).length;return passend.sort((a,b)=>treffer(b)-treffer(a))[0].id}}
  const gezaehlt=new Map();for(const d of erg.daten)for(const t of d.treffer)gezaehlt.set(t.gruppe,(gezaehlt.get(t.gruppe)||0)+1);
  const best=[...gezaehlt.entries()].sort((a,b)=>b[1]-a[1])[0];return best?best[0]:(ordner.gruppen[0]||{}).id||"";
}
function pseudoZeilen(erg,gid,krank){
  const out=[],r=regeln();let ohne=0;
  for(const d of erg.daten){const t=d.treffer.find(x=>x.gruppe===gid);if(!t){if(d.treffer.length)ohne++;continue}
    const km=d.verspaetung?"":krankDeckt(krank,t.kuerzel,d.iso,d.nr),n=nachRegeln(d,r,km);   // Verspätungen bleiben Verspätungen
    out.push({k:t.kuerzel,iso:d.iso,std:d.std,min:d.min,status:n.status,regel:n.regel,km,wu:d.wu,verspaetung:d.verspaetung,ft:d.ft,mein:d.mein,fach:d.fach||""})}
  out.sort((a,b)=>a.k.localeCompare(b.k,"de",{numeric:true})||a.iso.localeCompare(b.iso));out.kmGelesen=!!(krank&&!krank.fehler);return {zeilen:out,ohne};
}

/* ---------- Ampel berechnen ---------- */
function benachrichtigt(gid,k){
  const g=ordner.gruppen.find(x=>x.id===gid);const a=g&&g.akten.find(x=>x.kuerzel===k);if(!a)return "";
  const d=[...a.text.matchAll(/^\s*-?\s*(\d{4}-\d{2}-\d{2})\s*\|[^\n]*Eltern über Fehlzeiten informiert/gm)].map(x=>x[1]).sort();return d.length?d[d.length-1]:"";
}
function ampel(zeilen,gid,r,heute){
  const pro=new Map();
  for(const z of zeilen){if(!pro.has(z.k))pro.set(z.k,[]);pro.get(z.k).push(z)}
  const g=ordner.gruppen.find(x=>x.id===gid);if(g)for(const a of g.akten)if(!pro.has(a.kuerzel))pro.set(a.kuerzel,[]);
  const liste=[];
  for(const [k,l] of pro){
    const seit=r.ab==="letzte_benachrichtigung"?benachrichtigt(gid,k):r.ab==="schuljahr"?"":"";
    const zaehlt=z=>!z.verspaetung||r.verspaetung;
    let unent=l.filter(z=>z.status==="unentschuldigt"&&zaehlt(z)&&(!seit||z.iso>seit)).reduce((s,z)=>s+z.std,0);
    const ent=l.filter(z=>z.status==="entschuldigt"&&!z.verspaetung).reduce((s,z)=>s+z.std,0);
    const versp=l.filter(z=>z.verspaetung).length;
    // Rechenweg: nicht entschuldigt laut WebUntis − nach der Regel entschuldigt − vor der letzten Benachrichtigung (+ Frist abgelaufen) = Ampel-Zahl
    const summe=f=>l.filter(z=>!z.verspaetung&&f(z)).reduce((s,z)=>s+z.std,0);
    const wuUnent=summe(z=>(z.wu||z.status)==="unentschuldigt"),nachRegel=summe(z=>z.wu==="unentschuldigt"&&z.status==="entschuldigt"),offenRegel=summe(z=>z.wu==="offen"&&z.status==="entschuldigt"),nurIserv=summe(z=>z.wu==="unentschuldigt"&&z.status==="entschuldigt"&&z.regel==="IServ"),
      davor=seit?summe(z=>z.status==="unentschuldigt"&&z.iso<=seit):0;
    // offene Fehlzeiten: zusammenhängende Schultage
    const tage=[...new Set(l.filter(z=>z.status==="offen"&&!z.verspaetung).map(z=>z.iso))].sort();const bloecke=[];
    for(const t of tage){const b=bloecke[bloecke.length-1];if(b&&naechsterSchultag(b.bis)>=t)b.bis=t;else bloecke.push({von:t,bis:t})}
    let offenStd=0,ueberStd=0;const fristen=[];
    for(const b of bloecke){const std=l.filter(z=>z.status==="offen"&&!z.verspaetung&&z.iso>=b.von&&z.iso<=b.bis).reduce((s,z)=>s+z.std,0);
      const ende=fristEnde(b.bis,r);const zustand=heute>ende?"abgelaufen":heute===ende?"heute":"laeuft";offenStd+=std;if(zustand==="abgelaufen")ueberStd+=std;fristen.push({...b,std,ende,zustand})}
    // Regel „nach Ablauf der Frist gilt als unentschuldigt“: überfällige offene Stunden zählen zur Schwelle
    let ausFrist=0;if(r.fristUnent){ausFrist=fristen.filter(f=>f.zustand==="abgelaufen").reduce((s,f)=>s+l.filter(z=>z.status==="offen"&&!z.verspaetung&&z.iso>=f.von&&z.iso<=f.bis&&(!seit||z.iso>seit)).reduce((a,z)=>a+z.std,0),0);unent+=ausFrist;ueberStd=0}
    const vor=r.vorwarn!=null&&unent>=r.vorwarn&&unent<r.schwelle;
    const farbe=unent>=r.schwelle?"rot":(vor||ueberStd>0||fristen.some(f=>f.zustand==="heute")||unent+ueberStd>=r.schwelle)?"gelb":"gruen";
    const schritte=[];
    if(unent>=r.schwelle)schritte.push(`Eltern informieren (${fmt(unent)} unentsch. Std.${seit?" seit "+datumDE(seit):""})`);
    const ab=fristen.filter(f=>f.zustand==="abgelaufen");if(ab.length)schritte.push(`Entschuldigung fehlt: ${ab.map(f=>tag(f)).join(", ")}`);
    const hz=fristen.filter(f=>f.zustand==="heute");if(hz.length)schritte.push(`Frist endet heute: ${hz.map(f=>tag(f)).join(", ")}`);
    const lf=fristen.filter(f=>f.zustand==="laeuft");if(lf.length)schritte.push(`Entschuldigung bis ${lf.map(f=>datumDE(f.ende)).join(", ")} (${lf.map(f=>tag(f)).join(", ")})`);
    if(farbe!=="rot"&&unent+ueberStd>=r.schwelle&&unent<r.schwelle)schritte.push("Schwelle erreicht, falls die offenen Stunden unentschuldigt bleiben");
    if(vor)schritte.push(`Vorwarnung: ${fmt(unent)} unentsch. Std. (Eltern ab ${fmt(r.schwelle)})`);
    liste.push({k,unent,ausFrist,wuUnent,nachRegel,nurIserv,offenRegel,davor,ent,versp,offenStd,ueberStd,fristen,farbe,seit,schritte});
  }
  const rang={rot:0,gelb:1,gruen:2};
  return liste.sort((a,b)=>rang[a.farbe]-rang[b.farbe]||b.unent-a.unent||b.ueberStd-a.ueberStd||a.k.localeCompare(b.k,"de",{numeric:true}));
}
const fmt=n=>String(Math.round(n*10)/10).replace(".",",");
const tag=f=>f.von===f.bis?datumDE(f.von):`${datumDE(f.von)}–${datumDE(f.bis)}`;

/* ---------- Krankmeldungen aus IServ und Fristwächter ---------- */
// Aufeinanderfolgende Schultage desselben Kindes mit gleichem Merkmal zu einem Eintrag zusammenfassen
function tageBuendeln(tage,gleich){
  const out=[];for(const t of tage.sort((a,b)=>a.k.localeCompare(b.k,"de",{numeric:true})||a.iso.localeCompare(b.iso))){const v=out[out.length-1];
    if(v&&v.k===t.k&&naechsterSchultag(v.bis)>=t.iso&&gleich(v,t)){v.bis=t.iso;v.std+=t.std;v.tage++}else out.push({...t,von:t.iso,bis:t.iso,tage:1})}
  return out;
}
const jeTag=(zeilen,f,neu)=>{const m=new Map();for(const z of zeilen){if(z.verspaetung||!f(z))continue;const x=neu(z),s=z.k+"|"+z.iso+"|"+JSON.stringify(x);if(!m.has(s))m.set(s,{k:z.k,iso:z.iso,std:0,...x});const t=m.get(s);t.std+=z.std;if(z.wu==="unentschuldigt")t.nicht=true}return [...m.values()]};
/* In IServ krankgemeldet, in WebUntis noch nicht entschuldigt. Aus dem Stand lesbar (Spalte KrankmeldungIServ). */
const krankOffen=zeilen=>tageBuendeln(jeTag(zeilen,z=>z.km&&z.wu&&z.wu!=="entschuldigt",z=>({teil:z.km==="teil",nicht:false})),(a,b)=>a.teil===b.teil&&a.nicht===b.nicht);
/* In IServ krankgemeldet, in WebUntis aber an dem Tag gar keine Fehlzeit (nur frisch gelesen, nur ganze Klasse, nur vergangene Schultage) */
function krankOhneFehlzeit(zeilen,krank,gid){
  const da=new Set(zeilen.map(z=>z.k+"|"+z.iso)),g=ordner.gruppen.find(x=>x.id===gid),eigene=new Set(((g&&g.akten)||[]).map(a=>a.kuerzel)),tage=new Map(),gestern=plusTage(heuteISO(),-1);
  for(const m of (krank&&krank.liste)||[])if(!m.beurlaubung)for(const k of m.ks)if(eigene.has(k))for(let d=m.von,n=0;d<=m.bis&&d<=gestern&&n<120;d=plusTage(d,1),n++)
    if(!istFrei(d)&&!da.has(k+"|"+d))tage.set(k+"|"+d,{k,iso:d,std:0});
  return tageBuendeln([...tage.values()],()=>true);
}
/* WebUntis stellt offene Fehlzeiten nach einer festen Zahl von Tagen auf „nicht entschuldigt“. Die Frist steht nirgends, sie lässt sich aber ablesen:
   Bei den meisten nicht entschuldigten Einträgen liegt „Erledigt“ gleich viele Tage nach dem Fehltag. Gilt erst ab zehn Einträgen und wenn mindestens die Hälfte übereinstimmt. */
const tageZwischen=(a,b)=>Math.round((new Date(b+"T12:00:00")-new Date(a+"T12:00:00"))/864e5);
function fristErkennen(daten){
  const m=new Map();let n=0;for(const d of daten)if(d.st0==="unentschuldigt"&&d.erl&&!d.verspaetung){const t=tageZwischen(d.iso,d.erl);n++;if(t>=3)m.set(t,(m.get(t)||0)+1)}
  const [tage,treffer]=[...m].sort((a,b)=>b[1]-a[1])[0]||[0,0];return n>=10&&treffer/n>=.5?{tage,anteil:Math.round(100*treffer/n)}:null;
}
const wuFrist=r=>r.wuFrist?{tage:r.wuFrist,profil:true}:store.get("fz-wufrist",null);
function fristListe(zeilen,r,heute){
  const f=wuFrist(r);if(!f||!f.tage)return [];
  return tageBuendeln(jeTag(zeilen,z=>z.wu==="offen"&&plusTage(z.iso,f.tage)>=heute,z=>({km:z.km,regel:z.regel||""})),(a,b)=>a.km===b.km&&a.regel===b.regel)
    .map(x=>({...x,kippt:plusTage(x.von,f.tage)})).map(x=>({...x,noch:tageZwischen(heute,x.kippt)})).sort((a,b)=>a.kippt.localeCompare(b.kippt)||a.k.localeCompare(b.k,"de",{numeric:true}));
}
const FRIST_NAH=7;   // so viele Tage vorher meldet sich der Fristwächter
/* Krankmeldungen der eigenen Kinder seit Schuljahresbeginn über den Helfer. Fällt IServ aus, geht die Ampel ohne sie weiter und sagt das. */
async function krankHolen(){
  if(!regeln().iserv)return null;
  const nein=(art,fehler,host)=>({liste:[],art,fehler,host});
  try{
    if(!(window.chrome&&chrome.runtime&&chrome.runtime.sendMessage)||!window.saIservDirekt)return nein("fehler","Krankmeldungen aus IServ kann nur der Schulassistenz-Helfer lesen.");
    const host=await saIservDirekt.host();if(!host)return nein("adresse","Die IServ-Adresse deiner Schule fehlt noch. Trag sie unter ⚙ Einstellungen ein.");
    const a=await chrome.runtime.sendMessage({cmd:"is-direkt",host,teile:["krankjahr"],von:schuljahrBeginn()});
    const d=a&&a.ok&&a.daten&&a.daten.krankjahr;if(d&&Array.isArray(d.liste))return {...d,host};
    return nein((a&&a.art)||"fehler",(a&&(a.fehler&&a.fehler.krankjahr||typeof a.fehler==="string"&&a.fehler))||"Der Helfer läuft noch in der alten Fassung. Bitte den Helfer neu starten.",host);
  }catch(e){return nein("fehler","Der Helfer antwortet nicht. Bitte die Seite neu laden.")}
}
const TAGE=n=>n===1?"1 Tag":n+" Tage";
function abgleichHTML(r,heute,kurs){
  if(!F.zeilen)return "";const wuHost=(String(store.get("wu-host","")||E.webuntis||"").match(/^https:\/\/[a-z0-9.-]+\.webuntis\.com/i)||[])[0]||"";
  const fuss=(id,n)=>`<div class="actions">${n?`<button class="btn small ghost" data-kopie="${id}">Liste kopieren (nur Kürzel)</button>`:""}${wuHost?`<a class="btn small ghost" href="${esc(wuHost)}/WebUntis/" target="_blank" rel="noopener" title="Eintragen in WebUntis unter Klassenbuch › Abwesenheiten">WebUntis öffnen</a>`:""}<span class="note" data-kopiert="${id}" role="status"></span></div>`;
  let h="";const zu=id=>store.get(id,true)?" open":"";
  if(r.iserv){
    const l=krankOffen(F.zeilen),ohne=kurs?[]:krankOhneFehlzeit(F.zeilen,F.krank,F.gid),K=F.krank;
    const fehler=K&&K.fehler?`<div class="fz-warn" role="alert"><b>Die Krankmeldungen aus IServ fehlen.</b> ${esc(K.fehler)} Die Ampel rechnet solange ohne sie, die übrigen Zahlen stimmen.<div class="fz-ja"><button class="btn small primary" id="fz-km-neu">Erneut versuchen</button>${K.art==="abgemeldet"&&K.host?`<a class="btn small ghost" href="${esc(K.host)}/iserv/" target="_blank" rel="noopener">IServ öffnen und anmelden</a>`:""}</div></div>`:"";
    const alt=!K&&!F.zeilen.kmGelesen;
    h+=`<details class="fz-regeln" data-klapp-fz="fz-km-offen"${zu("fz-km-offen")}><summary>Krankmeldungen aus IServ${K&&K.fehler?": nicht gelesen":l.length?`: ${l.length} in WebUntis noch nicht entschuldigt`:alt?"":": alles in WebUntis eingetragen"}</summary>${fehler}
      ${l.length?`<p class="note">Die Eltern haben in IServ krankgemeldet, in WebUntis fehlt die Entschuldigung. In der Ampel zählen diese Stunden schon als entschuldigt.</p>
      <div class="fz-tab-wrap"><table class="fz-tab"><thead><tr><th>Kürzel</th><th>Gefehlt am</th><th class="z">Std.</th><th>In WebUntis</th></tr></thead><tbody>${l.map(x=>`<tr><td class="k">${esc(x.k)}</td><td>${tag(x)}${x.teil?`<div class="nm">Krankmeldung gilt nur für einen Teil des Tages, zählt hier nicht. Bitte prüfen.</div>`:""}</td><td class="z">${fmt(x.std)}</td><td>${x.nicht?"nicht entschuldigt":"offen"}</td></tr>`).join("")}</tbody></table></div>${fuss("km",l.length)}`
      :K&&K.fehler?"":`<p class="note">${alt?"In diesem Stand sind noch keine Krankmeldungen. Hol die Fehlzeiten neu, dann stehen sie hier.":"Für alle Fehlzeiten mit Krankmeldung steht in WebUntis schon eine Entschuldigung."}</p>`}
      ${ohne.length?`<p class="note"><b>Krankgemeldet, aber in WebUntis ohne Fehlzeit:</b> ${ohne.map(x=>`${esc(x.k)} ${tag(x)}`).join(", ")}. Entweder war das Kind doch da oder die Abwesenheit ist nicht eingetragen.</p>`:""}</details>`;
  }
  const f=wuFrist(r),fl=fristListe(F.zeilen,r,heute),nah=fl.filter(x=>x.noch<=FRIST_NAH),alt=F.stand&&F.stand<heute;
  if(f&&f.tage&&F.zeilen.some(z=>z.wu)){
    const zeile=x=>`<tr><td class="k">${esc(x.k)}</td><td>${tag(x)}</td><td class="z">${fmt(x.std)}</td><td>${x.noch===0?"heute":x.noch===1?"morgen":`in ${x.noch} Tagen`} <span class="nm">(${datumDE(x.kippt)})</span></td><td>${x.km==="ja"?"Krankmeldung liegt in IServ":/Grund/.test(x.regel)?"nach deiner Regel entschuldigt":"noch keine Entschuldigung"}</td></tr>`;
    const tab=l=>`<div class="fz-tab-wrap"><table class="fz-tab"><thead><tr><th>Kürzel</th><th>Gefehlt am</th><th class="z">Std.</th><th>Läuft ab</th><th>Stand</th></tr></thead><tbody>${l.map(zeile).join("")}</tbody></table></div>`;
    h+=`<details class="fz-regeln" data-klapp-fz="fz-frist-offen"${zu("fz-frist-offen")}><summary>Fristwächter: ${nah.length?`${nah.length} offene ${nah.length===1?"Fehlzeit läuft":"Fehlzeiten laufen"} in den nächsten ${FRIST_NAH} Tagen ab`:"in den nächsten 7 Tagen läuft nichts ab"}</summary>
      <p class="note">WebUntis stellt offene Fehlzeiten bei euch ${f.profil?`nach ${TAGE(f.tage)}`:`offenbar ${TAGE(f.tage)} nach dem Fehltag`} selbst auf „nicht entschuldigt“${f.profil?"":` (abgelesen an ${f.anteil} % der Einträge)`}.${alt?` Grundlage ist der Stand vom ${datumDE(F.stand)}.`:""}</p>
      ${nah.length?tab(nah)+fuss("frist",nah.length):""}${fl.length>nah.length?`<details><summary>${fl.length-nah.length} weitere später</summary>${tab(fl.filter(x=>x.noch>FRIST_NAH))}</details>`:""}</details>`;
  }
  return h;
}
/* Fehltage fürs Zeugnis: Zahl der ganzen Tage wie in WebUntis, unentschuldigt nur, was nach den Regeln keine Entschuldigung hat (Paul 23.12.2026). */
function zeugnisListe(){
  const m=ganzeTage(F.zeilen),wu=ganzeTage(F.zeilen.map(z=>({...z,status:z.wu||z.status}))),g=ordner.gruppen.find(x=>x.id===F.gid);
  return [...new Set([...((g&&g.akten)||[]).map(a=>a.kuerzel),...m.keys()])].sort((a,b)=>a.localeCompare(b,"de",{numeric:true}))
    .map(k=>{const t=m.get(k)||{unentschuldigt:0,entschuldigt:0,offen:0};return {k,tage:t.unentschuldigt+t.entschuldigt+t.offen,unent:t.unentschuldigt,offen:t.offen,wuUnent:(wu.get(k)||t).unentschuldigt}});
}
/* Ganze Fehltage, an denen nur ein Teil der Stunden entschuldigt ist: gezählt wird wie die erste Stunde (so macht es WebUntis), ansehen sollte man sie trotzdem. */
function gemischteTage(){
  const tage=new Map();for(const z of F.zeilen)if(!z.verspaetung){const key=z.k+"|"+z.iso;if(!tage.has(key))tage.set(key,{k:z.k,iso:z.iso,ganz:false,st:new Set()});const t=tage.get(key);t.st.add(z.status);if(z.ft)t.ganz=true}
  return [...tage.values()].filter(t=>t.ganz&&t.st.has("unentschuldigt")&&t.st.size>1).sort((a,b)=>a.k.localeCompare(b.k,"de",{numeric:true})||a.iso.localeCompare(b.iso));
}
function zeugnisHTML(){
  if(!F.zeilen||!F.zeilen.length||!F.gid)return "";const l=zeugnisListe(),S=f=>l.reduce((n,x)=>n+x[f],0),off=l.filter(x=>x.offen),misch=gemischteTage(),anders=S("wuUnent")!==S("unent");
  return `<details class="fz-regeln" data-klapp-fz="fz-zeugnis-offen"${store.get("fz-zeugnis-offen",false)?" open":""}><summary>Fehltage fürs Zeugnis: ${fmt(S("tage"))} ganze Tage, davon ${fmt(S("unent"))} unentschuldigt</summary>
    <p class="note">Die Zahl der Fehltage stammt aus WebUntis. Unentschuldigt ist ein Tag nur, wenn auch nach deinen Regeln keine Entschuldigung vorliegt.${anders?` WebUntis selbst zählt ${fmt(S("wuUnent"))} unentschuldigte Tage.`:""}${off.length?` <b>Bei ${off.length} ${off.length===1?"Kind":"Kindern"} sind noch Tage offen</b> (${off.map(x=>`${esc(x.k)} ${fmt(x.offen)}`).join(", ")}). Sie zählen als Fehltage, aber nicht als unentschuldigt.`:""}${misch.length?` Nur zum Teil entschuldigt, bitte ansehen: ${misch.map(t=>`${esc(t.k)} am ${datumDE(t.iso)}`).join(", ")}.`:""}</p>
    <div class="fz-tab-wrap"><table class="fz-tab" style="width:auto"><thead><tr><th>Kürzel</th><th class="z">Fehltage</th><th class="z">davon unentsch.</th>${anders?`<th class="z">unentsch. laut WebUntis</th>`:""}<th class="z">noch offen</th></tr></thead><tbody>${l.map(x=>`<tr><td class="k">${esc(x.k)}</td><td class="z haupt">${fmt(x.tage)}</td><td class="z haupt">${fmt(x.unent)}</td>${anders?`<td class="z rw">${fmt(x.wuUnent)}</td>`:""}<td class="z">${x.offen?fmt(x.offen):""}</td></tr>`).join("")}</tbody></table></div>
    <div class="actions"><button class="btn small primary" id="fz-zg-ok" title="Legt die Zahlen nur in diesem Browser für die Klassenbewertung in LEB-online bereit">Für LEB-online bereitlegen</button><span class="note" id="fz-zg-stat" role="status"></span></div></details>`;
}
async function zeugnisBereitlegen(){
  const s=$("#fz-zg-stat"),namen=await namenLesen(F.gid),l=zeugnisListe(),mit=l.filter(x=>namen[x.k]&&namen[x.k].nach);
  if(!mit.length){s.textContent="In der Kürzelliste stehen keine Nachnamen. Ohne sie findet der Helfer die Kinder in LEB-online nicht.";return}
  try{await chrome.storage.local.set({saKonfFehltage:{zeit:Date.now(),gid:F.gid,stand:F.stand||heuteISO(),quelle:F.herkunft||"",kinder:mit.map(x=>({k:x.k,vor:namen[x.k].vor||"",nach:namen[x.k].nach,tage:x.tage,unent:x.unent,offen:x.offen}))}});
    s.textContent=`Liegt für ${mit.length} Kinder bereit${mit.length<l.length?` (${l.length-mit.length} ohne Nachnamen in der Kürzelliste fehlen)`:""}, nur in diesem Browser, 14 Tage lang. Weiter in LEB-online unter Klassenbewertungen › Klasse › Schüler: Der Helfer zeigt, bei wem etwas fehlt, und füllt im Formular beide Felder aus. Speichern musst du dort selbst.`}
  catch(e){s.textContent="Bereitlegen hat nicht geklappt. Bitte die Seite neu laden und noch einmal versuchen."}
}
const abgleichText=id=>{const r=regeln(),heute=heuteISO();return id==="km"
  ?`${F.gid}: in IServ krankgemeldet, in WebUntis noch nicht entschuldigt (Stand ${datumDE(F.stand||heute)})\n`+krankOffen(F.zeilen).map(x=>`${x.k}\t${tag(x)}\t${fmt(x.std)} Std.\t${x.nicht?"nicht entschuldigt":"offen"}${x.teil?"\tnur Teil des Tages gemeldet":""}`).join("\n")
  :`${F.gid}: offene Fehlzeiten, die in WebUntis bald ablaufen (Stand ${datumDE(F.stand||heute)})\n`+fristListe(F.zeilen,r,heute).filter(x=>x.noch<=FRIST_NAH).map(x=>`${x.k}\t${tag(x)}\t${fmt(x.std)} Std.\tbis ${datumDE(x.kippt)}`).join("\n")};

/* ---------- Datei im Schülerdaten-Ordner ---------- */
const DATEI=gid=>`fehlzeiten-${gid}.tsv`;
async function standSpeichern(gid,zeilen,quelle,zeitraum){
  const root=await sdSchreib();const a=await root.getDirectoryHandle("ausgaben",{create:true});const f=await a.getDirectoryHandle("fehlzeiten",{create:true});
  const mitTage=zeilen.some(z=>z.ft!=null);const mitMein=zeilen.some(z=>z.mein!==undefined);const mitWu=zeilen.some(z=>z.wu),mitRegel=zeilen.some(z=>z.regel),mitKm=zeilen.kmGelesen||zeilen.some(z=>z.km);   // Spalte auch ohne Treffer: So ist klar, dass die Krankmeldungen gelesen sind
  const kopf=`# Fehlzeiten ${gid} · Stand ${heuteISO()} · Quelle: ${quelle}${zeitraum?" · Zeitraum "+zeitraum:""} · nur Kürzel (Startseite, Fehlzeiten-Ampel)`;
  const t=[kopf,"Kuerzel\tDatum\tFehlstd\tFehlmin\tStatus\tVerspaetung"+(mitTage?"\tFehltage":"")+(mitMein?"\tMeinUnterricht\tFach":"")+(mitWu?"\tStatusWebUntis":"")+(mitRegel?"\tEntschuldigtNach":"")+(mitKm?"\tKrankmeldungIServ":""),...zeilen.map(z=>[z.k,z.iso,z.std,z.min,z.status,z.verspaetung?"ja":"nein",...(mitTage?[z.ft??""]:[]),...(mitMein?[z.mein===true?"ja":z.mein===false?"nein":"",z.fach||""]:[]),...(mitWu?[z.wu||""]:[]),...(mitRegel?[z.regel||""]:[]),...(mitKm?[z.km||""]:[])].join("\t"))].join("\n")+"\n";
  await schreibe(f,DATEI(gid),t);
}
async function standLesen(gid){
  try{const root=sdRoot();if(!root)return null;const f=await (await root.getDirectoryHandle("ausgaben")).getDirectoryHandle("fehlzeiten");
    const t=await lies(await f.getFileHandle(DATEI(gid)));if(!t)return null;const z=t.split(/\r?\n/);
    const stand=((z[0]||"").match(/Stand (\d{4}-\d{2}-\d{2})/)||[])[1]||"";const quelle=((z[0]||"").match(/Quelle: ([^·]+)/)||[])[1]||"";const zeitraum=((z[0]||"").match(/Zeitraum ([^·]+)/)||[])[1]||"";
    const kopfS=(z[1]||"").split("\t");const sp=n=>kopfS.indexOf(n);const iFt=sp("Fehltage"),iMn=sp("MeinUnterricht"),iFa=sp("Fach"),iWu=sp("StatusWebUntis"),iRg=sp("EntschuldigtNach"),iKm=sp("KrankmeldungIServ");
    const zeilen=z.slice(2).filter(Boolean).map(x=>{const c=x.split("\t");const [k,iso,std,min,status,v]=c;const ft=iFt>=0?c[iFt]:null,mn=iMn>=0?c[iMn]:"";
      return {k,iso,std:zahl(std),min:zahl(min),status,wu:iWu>=0&&c[iWu]||undefined,regel:iRg>=0&&c[iRg]||"",km:iKm>=0&&c[iKm]||"",verspaetung:v==="ja",ft:ft==null||ft===""?null:zahl(ft),mein:mn==="ja"?true:mn==="nein"?false:undefined,fach:iFa>=0?c[iFa]||"":""}});zeilen.kmGelesen=iKm>=0;
    return {stand,zeitraum:zeitraum.trim(),quelle:quelle.trim(),zeilen}}catch{return null}
}

/* ---------- Helfer: Export aus WebUntis holen ---------- */
function wuRuf(op,extra){return new Promise((ok,nein)=>{const id=Math.random().toString(36).slice(2);
  const t=setTimeout(()=>{window.removeEventListener("message",h);nein(new Error("Der Schulassistenz-Helfer antwortet nicht. Ist Version 0.8 geladen? Seite neu laden ("+(/mac/i.test(navigator.platform||"")?"⌘R":"F5")+")."))},60000);
  function h(e){if(e.source!==window||!e.data||e.data.sa!=="wu-export-antwort"||e.data.id!==id)return;clearTimeout(t);window.removeEventListener("message",h);ok(e.data)}
  window.addEventListener("message",h);window.postMessage({sa:"wu-export",op,id,...(extra||{})},"*")})}
function kbRuf(op,extra){return new Promise((ok,nein)=>{const id=Math.random().toString(36).slice(2);
  const t=setTimeout(()=>{window.removeEventListener("message",h);nein(new Error("Der Schulassistenz-Helfer antwortet nicht. Ist Version 0.25 geladen? Seite neu laden ("+(/mac/i.test(navigator.platform||"")?"⌘R":"F5")+")."))},60000);
  function h(e){if(e.source!==window||!e.data||e.data.sa!=="kb-export-antwort"||e.data.id!==id)return;clearTimeout(t);window.removeEventListener("message",h);ok(e.data)}
  window.addEventListener("message",h);window.postMessage({sa:"kb-export",op,id,...(extra||{})},"*")})}
const helferAb=(a,b)=>{const v=helferVersion().split(".").map(Number);return v.length>1&&(v[0]>a||(v[0]===a&&v[1]>=b))};
// Woher kommen die Fehlzeiten? meine-einstellungen.js: klassenbuch: "webuntis" | "iserv" | "beide". Ohne Angabe: WebUntis, wenn
// eine WebUntis-Adresse eingetragen ist, sonst beide Knöpfe.
const quellen=()=>{const k=String(E.klassenbuch||"").toLowerCase();if(k==="iserv")return {wu:false,kb:true};if(k==="webuntis")return {wu:true,kb:false};
  if(k==="beide")return {wu:true,kb:true};return E.webuntis?{wu:true,kb:false}:{wu:true,kb:true}};
const iservHost=()=>{for(const v of [E.iserv,E.schuelerdaten,E.schulordner&&E.schulordner.web]){const m=String(v||"").match(/^https:\/\/[a-z0-9.-]+/i);if(m&&!/webuntis\.com$/i.test(m[0]))return m[0]}return ""};
const helferVersion=()=>document.documentElement.getAttribute("data-sa-helfer")||"";
const helferKann=()=>{const v=helferVersion().split(".").map(Number);return v.length>1&&(v[0]>0||v[1]>=8)};

/* ---------- Oberfläche ---------- */
const css=document.createElement("style");
css.textContent=`.fz-dot{display:inline-block;width:11px;height:11px;border-radius:50%;flex:none;vertical-align:-1px}
.fz-dot.rot{background:var(--err)}.fz-dot.gelb{background:var(--warn)}.fz-dot.gruen{background:var(--ok)}
.fz-sicht{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;margin:8px 0}.fz-sicht .seg{display:flex;gap:4px}
.fz-regeln{margin:6px 0 10px;border:1px solid var(--line);border-radius:10px;padding:6px 12px}.fz-regeln summary{cursor:pointer;font-weight:600;font-size:13.5px}.fz-rg{display:grid;gap:8px;margin:10px 0 4px;font-size:13.5px}.fz-rg input[type=number]{width:70px}.fz-rg input,.fz-rg select{margin:0 4px}
.fz-tab{width:100%;border-collapse:collapse;font-size:13.5px}.fz-tab th{text-align:left;font-weight:600;color:var(--muted);font-size:12px;padding:4px 6px;border-bottom:1px solid var(--line)}
.fz-tab td{padding:6px;border-bottom:1px solid var(--line);vertical-align:top}.fz-tab td.z{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.fz-tab .k{font-family:var(--f-mono);font-weight:600;white-space:nowrap}.fz-tab .nm{color:var(--muted);font-size:12.5px}
.fz-tab tr.gruen td{color:var(--muted)}.fz-tab .sch{font-size:12.5px}.fz-tab .sch div+div{margin-top:2px}
.fz-sum{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin:6px 0}.fz-sum span{display:inline-flex;gap:6px;align-items:center}
.fz-drop{border:1.5px dashed var(--line);border-radius:10px;padding:12px;text-align:center;font-size:13.5px;color:var(--muted)}.fz-drop.ueber{border-color:var(--accent);color:var(--ink)}
.fz-warn{border-left:4px solid var(--warn);background:var(--warn-soft);border-radius:8px;padding:8px 12px;font-size:13px;margin:8px 0}
.fz-warn ul{margin:4px 0 0;padding-left:18px;max-height:160px;overflow:auto}
.fz-side{margin-top:14px;display:grid;gap:6px}.fz-side h3{margin:0}
.fz-side button.group{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.fz-ja{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:4px}
.fz-tab-wrap{overflow-x:auto}.fz-regeln a.btn{text-decoration:none}.fz-regeln>.note{margin:8px 0}.fz-regeln .actions{margin:8px 0 4px}.fz-regeln details summary{min-height:24px}.fz-gr{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center}.fz-gr label{display:inline-flex;align-items:center;min-height:24px}.fz-rg input[type=text]{width:220px;max-width:100%}
.fz-tab th.z{text-align:right}.fz-tab .rw{color:var(--muted)}.fz-tab .haupt{font-weight:700}.fz-tab td.z .nm{white-space:normal;font-weight:400;max-width:96px;margin-left:auto}.fz-tab .sch{min-width:110px}.fz-tab .sch .linkbtn,.fz-quelle .linkbtn{min-height:24px}
.fz-rw{margin:4px 0 8px;font-size:13.5px}.fz-quelle{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;margin:6px 0;font-size:13px;color:var(--muted)}.fz-quelle b{color:var(--ink)}
.fz-wahl{display:grid;gap:6px;margin:8px 0;grid-template-columns:repeat(auto-fill,minmax(230px,1fr))}.fz-wahl .btn{text-align:left;white-space:normal;overflow-wrap:anywhere;min-height:36px;display:block}.fz-wahl small{display:block;font-weight:400;font-size:12px}`;
document.head.appendChild(css);
const side=document.createElement("section");side.className="fz-side";side.id="fz-side";side.hidden=true;side.setAttribute("aria-label","Fehlzeiten-Ampel");
const aside=document.querySelector("aside.side");if(aside)aside.appendChild(side);

let F=null;   // aktueller Stand im Panel: {gid, zeilen, stand, quelle, fehlend, doppelt, ohne, neu}
async function seitenleiste(){
  if(ordner.zustand!=="an"||!sdRoot()){side.hidden=true;return}
  const st=[];for(const g of ordner.gruppen){const s=await standLesen(g.id);if(s)st.push({g,s})}
  if(!st.length){side.hidden=true;return}
  const r=regeln(),heute=heuteISO();
  side.innerHTML=`<h3>Fehlzeiten</h3>`+st.map(({g,s})=>{const a=ampel(s.zeilen,g.id,r,heute);const n=f=>a.filter(x=>x.farbe===f).length;
    return `<button class="group" data-g="${esc(g.id)}"><b>${esc(g.id)}</b><span><span class="fz-dot rot"></span> ${n("rot")}</span><span><span class="fz-dot gelb"></span> ${n("gelb")}</span><span><span class="fz-dot gruen"></span> ${n("gruen")}</span><small style="flex-basis:100%">Stand ${datumDE(s.stand)}${s.stand<heute?" · neu holen?":""}</small></button>`}).join("");
  side.hidden=false;
  side.querySelectorAll("button[data-g]").forEach(b=>b.addEventListener("click",()=>zeigen(b.dataset.g)));
}

async function zeigen(gid){
  const slot=$("#panel-slot");
  if(ordner.zustand!=="an"||!sdRoot()){slot.innerHTML=`<div class="panel"><h4>Fehlzeiten-Ampel</h4><p>Dafür braucht die Seite deine Akten und Kürzellisten. Bitte unter „Lerngruppen“ zuerst den Datenordner${sdExtern()?" und den Schülerdaten-Ordner":""} verbinden.</p><div class="actions"><button class="btn ghost" id="p-close">Schließen</button></div></div>`;$("#p-close").addEventListener("click",()=>slot.innerHTML="");return}
  if(!F||(gid&&F.gid!==gid)){const g=gid||store.get("fz-gruppe","")||((ordner.gruppen.find(x=>/^\d+[a-z]/i.test(x.id))||ordner.gruppen[0]||{}).id);
    const s=g?await standLesen(g):null;F=s?{gid:g,zeilen:s.zeilen,stand:s.stand,zeitraum:s.zeitraum,quelle:"gespeicherter Stand",herkunft:s.quelle,neu:false}:{gid:g,zeilen:null}}
  zeichnen();slot.scrollIntoView({block:"nearest",behavior:"smooth"});
}
function zeichnen(meldung){
  const slot=$("#panel-slot");const r=regeln(),heute=heuteISO();
  const namen=F.namen||{};const zeigeNamen=store.get("namen-zeigen",true);
  const gruppenOpt=ordner.gruppen.map(g=>`<option value="${esc(g.id)}"${g.id===F.gid?" selected":""}>${esc(g.id)}</option>`).join("");
  const regelText=`Regeln${r.lokal?" (eigene Werte, in diesem Browser)":r.ausProfil?" aus dem Profil":" (Standard, nicht im Profil)"}: Eltern ab ${fmt(r.schwelle)} unentschuldigten Stunden${r.ab==="letzte_benachrichtigung"?" seit der letzten Benachrichtigung":r.ab==="halbjahr"?" je Halbjahr":" im Schuljahr"}; Entschuldigung bis ${r.frist} ${r.einheit==="kalendertage"?"Kalendertage":"Schultage"} nach dem letzten Fehltag${ferien().length?"":" (Ferien und Feiertage nicht berücksichtigt, eintragbar in meine-einstellungen.js unter ferien)"}; ${r.fristUnent?"danach zählen offene Stunden als unentschuldigt; ":""}Verspätungen zählen ${r.verspaetung?"":"nicht "}zur Schwelle${r.entschuldigt.length?"; als entschuldigt gilt auch: "+r.entschuldigtText.join(", "):""}${r.iserv?"; eine Krankmeldung der Eltern über IServ zählt als entschuldigt":""}.`;
  // Kurs aus WebUntis: Es sind nur die Stunden dieses Kurses da, ganze Fehltage lassen sich daraus nicht ablesen
  const nurKurs=istKurs(F.herkunft)||istKurs(F.quelle);
  const inTagen=!nurKurs&&store.get("fz-anzeige","stunden")==="tage";const tageMap=inTagen&&F.zeilen?ganzeTage(F.zeilen):null;
  const tageWu=inTagen&&F.zeilen?ganzeTage(F.zeilen.map(z=>({...z,status:z.wu||z.status}))):null;
  const einheitHTML=F.zeilen?`<div class="seg" role="group" aria-label="Anzeige in"><button class="btn small${inTagen?" ghost":" primary"}" data-anz="stunden">Stunden</button><button class="btn small${inTagen?" primary":" ghost"}" data-anz="tage">Ganze Tage</button></div>`:"";
  // Klassenleitung: alle Fächer; sonst der eigene Unterricht bzw. nur das Fach dieser Lerngruppe (braucht die WebUntis-PDF mit Lehrkraft und Fach)
  const kl=(store.get("fz-klassenleitung",[])||[]).includes(F.gid)||!!(window.saKlasse&&(saKlasse.meine()||{}).id===F.gid);const hatMein=!!(F.zeilen&&F.zeilen.some(z=>z.mein!==undefined));
  const meineFaecher=hatMein?[...new Set(F.zeilen.filter(z=>z.mein&&z.fach).map(z=>z.fach))].sort((a,b)=>a.localeCompare(b,"de")):[];
  const gFach=norm(((ordner.gruppen.find(g=>g.id===F.gid)||{}).gruppeText||"").match(/^fach:\s*(.+)$/mi)?.[1]||"");
  const fachPasst=f=>{const a=norm(f).split(" ")[0];return !!gFach&&a.length>=2&&(gFach.startsWith(a)||a.startsWith(gFach.split(" ")[0]))};
  const vorFach=meineFaecher.find(fachPasst);
  let sicht=hatMein?(store.get("fz-sicht-"+F.gid,null)||(kl?"alle":vorFach?"fach:"+vorFach:"mein")):"alle";
  if(sicht.startsWith("fach:")&&!meineFaecher.includes(sicht.slice(5)))sicht="mein";
  const sichtFilter=z=>sicht==="alle"?true:sicht==="mein"?z.mein:z.mein&&z.fach===sicht.slice(5);
  const sichtHTML=F.zeilen&&nurKurs?`<p class="note fz-sicht-info">Gezählt werden nur die Stunden dieses Kurses. Ganze Fehltage stehen bei der Klasse.</p>`:F.zeilen?`<div class="fz-sicht">${einheitHTML}<label class="r-skala"><input type="checkbox" id="fz-kl"${kl?" checked":""}> Meine Klasse (Klassenleitung)</label>${hatMein?`<div class="seg" role="group" aria-label="Welche Fehlzeiten zählen"><button class="btn small${sicht==="alle"?" primary":" ghost"}" data-sicht="alle">Alle Fächer</button><button class="btn small${sicht==="mein"?" primary":" ghost"}" data-sicht="mein">Mein Unterricht${F.ich?" ("+esc(F.ich)+")":""}</button>${meineFaecher.length>1?`<label class="r-skala">nur <select id="fz-fach"><option value="">Fach wählen</option>${meineFaecher.map(f=>`<option${sicht==="fach:"+f?" selected":""}>${esc(f)}</option>`).join("")}</select></label>`:""}</div>`:`<span class="note">Für die Trennung nach Fach die WebUntis-PDF „Fehlzeiten pro Schüler*in“ hochladen (sie enthält Fach und Lehrkraft je Stunde).</span>`}</div>
    ${hatMein?`<p class="note fz-sicht-info">${sicht==="alle"?"Gezählt werden alle Fehlstunden in allen Fächern (Sicht der Klassenleitung).":sicht==="mein"?`Gezählt werden nur Stunden, in denen ${esc(F.ich||"du")} als Lehrkraft eingetragen ist.`:`Gezählt werden nur deine Stunden im Fach ${esc(sicht.slice(5))}.`}</p>`:""}`:"";
  let tabelle="",sum="";
  if(F.zeilen){
    const a=ampel(F.zeilen.filter(sichtFilter),F.gid,r,heute);F.ampel=a;const n=f=>a.filter(x=>x.farbe===f).length;
    sum=`<div class="fz-sum"><span><span class="fz-dot rot"></span><b>${n("rot")}</b> Eltern informieren</span><span><span class="fz-dot gelb"></span><b>${n("gelb")}</b> Entschuldigung fällig oder Schwelle droht</span><span><span class="fz-dot gruen"></span><b>${n("gruen")}</b> ohne Handlungsbedarf</span>${F.stand?`<span class="note">Stand ${datumDE(F.stand)}${F.zeitraum?" · "+esc(F.zeitraum):""}</span>`:""}</div>`;
    // Rechenweg in Spalten: nicht entschuldigt laut WebUntis − nach der Regel entschuldigt = unentschuldigt (nur, wenn die Regel etwas ändert)
    const mitWu=F.zeilen.some(z=>z.wu),mitRegel=mitWu&&a.some(x=>x.nachRegel);
    if(mitWu){const S=f=>a.reduce((n,x)=>n+x[f],0);const nurI=S("nurIserv"),G=S("nachRegel")-nurI,gText=r.entschuldigt.length?` („${esc(r.entschuldigtText.join("“, „"))}“)`:"";
      const wodurch=!nurI?` nach deiner Regel${gText} als entschuldigt`:!G?" als entschuldigt, weil die Eltern in IServ krankgemeldet haben":` als entschuldigt: <b>${fmt(G)}</b> wegen des Grunds${gText} und <b>${fmt(nurI)}</b>, weil die Eltern in IServ krankgemeldet haben`;
      sum+=`<p class="fz-rw">${mitRegel?`<b>Rechenweg:</b> In WebUntis stehen <b>${fmt(S("wuUnent"))}</b> nicht entschuldigte Stunden. Davon gelten <b>${fmt(S("nachRegel"))}</b>${wodurch}. Es bleiben <b>${fmt(S("wuUnent")-S("nachRegel"))}</b>.`:"Die Stunden sind genau so gezählt, wie sie in WebUntis stehen."}${S("davor")?` ${fmt(S("davor"))} davon zählen nicht mehr zur Schwelle, weil sie vor der letzten Benachrichtigung der Eltern liegen.`:""}</p>`}
    const zahlT=(k,m,st)=>{const t=m.get(k);return t?t[st]:0};
    tabelle=`<div class="fz-tab-wrap"><table class="fz-tab"><thead><tr><th></th><th>Kürzel</th>${mitRegel?`<th class="z" title="So stehen sie in WebUntis (Status „nicht entsch.“)">nicht entsch.<br>in WebUntis</th><th class="z" title="In WebUntis nicht entschuldigt, nach deiner Regel aber entschuldigt">− nach Regel<br>entschuldigt</th>`:""}<th class="z">${mitRegel?"= unentsch.":"unentsch."}${inTagen?"<br>Tage":""}</th><th class="z">offen${inTagen?"<br>Tage":""}</th><th class="z">entsch.${inTagen?"<br>Tage":""}</th><th class="z">zu spät</th><th>Nächster Schritt</th></tr></thead><tbody>${a.map(x=>{
      const nm=zeigeNamen&&namen[x.k]?`<div class="nm">${esc([namen[x.k].vor,namen[x.k].nach].filter(Boolean).join(" "))}</div>`:"";
      const std=n=>inTagen?`<div class="nm">${fmt(n)} Std.</div>`:"";const wert=(st,n)=>fmt(inTagen?zahlT(x.k,tageMap,st):n)+std(n);
      const wuT=inTagen?zahlT(x.k,tageWu,"unentschuldigt"):0,regelT=inTagen?wuT-zahlT(x.k,tageMap,"unentschuldigt"):0;
      return `<tr class="${x.farbe}"><td><span class="fz-dot ${x.farbe}" title="${x.farbe==="rot"?"rot":x.farbe==="gelb"?"gelb":"grün"}"></span></td><td><span class="k">${esc(x.k)}</span>${nm}</td>${mitRegel?`<td class="z rw">${fmt(inTagen?wuT:x.wuUnent)}${std(x.wuUnent)}</td><td class="z rw">${(inTagen?regelT:x.nachRegel)?"− "+fmt(inTagen?regelT:x.nachRegel):"0"}${std(x.nachRegel)}</td>`:""}<td class="z haupt">${wert("unentschuldigt",x.unent)}${x.ausFrist?`<div class="nm">davon ${fmt(x.ausFrist)} Frist abgelaufen</div>`:""}${x.seit?`<div class="nm">seit ${datumDE(x.seit)}${x.davor?`<br>+ ${fmt(x.davor)} davor`:""}</div>`:""}</td><td class="z">${wert("offen",x.offenStd)}${x.ueberStd&&!inTagen?`<div class="nm">${fmt(x.ueberStd)} überfällig</div>`:""}</td><td class="z">${wert("entschuldigt",x.ent)}${x.offenRegel&&!inTagen?`<div class="nm">davon ${fmt(x.offenRegel)} in WebUntis offen</div>`:""}</td><td class="z">${x.versp||""}</td><td class="sch">${x.schritte.map(s=>`<div>${esc(s)}</div>`).join("")}${x.unent>0||x.farbe==="rot"?`<div><button class="linkbtn" data-inf="${esc(x.k)}">Eltern informiert …</button></div><div class="fz-ja" data-ja="${esc(x.k)}" hidden></div>`:""}</td></tr>`}).join("")}</tbody></table></div>`;
    tabelle+=monatsUebersicht(F.zeilen.filter(sichtFilter),zeigeNamen?namen:null);
  }
  const fehl=F.fehlend&&F.fehlend.size?`<div class="fz-warn"><b>${F.fehlend.size===1?"1 Name steht":F.fehlend.size+" Namen stehen"} in keiner Kürzelliste.</b> Ihre Zeilen werden nicht gespeichert und nicht ausgewertet. Trag sie in die Kürzelliste ein (Lerngruppe › Akten › „Kürzel hinzufügen“) und lies die Datei noch einmal ein. Die Namen siehst nur du in diesem Fenster:<ul>${[...F.fehlend.entries()].map(([n,c])=>{const a=(F.aehnlich&&F.aehnlich.get(n))||[];return `<li>${esc(n)} (${c} Zeilen)${a.length?` · ähnlich in der Kürzelliste: ${a.map(e=>`${esc(e.kuerzel)} ${esc(e.anzeige)} (${esc(e.gruppe)})`).join(", ")}. Steht dort der Name anders geschrieben oder fehlt der Nachname?`:""}</li>`}).join("")}</ul></div>`:"";
  const kurz=F.neu&&!ganzesJahr(F.zeitraum)&&F.datenVon&&F.datenVon>plusTage(schuljahrBeginn(),45)?`<div class="fz-warn"><b>Die Datei enthält erst Fehlzeiten ab ${datumDE(F.datenVon)}.</b> Ist beim Export als Zeitraum das ganze Schuljahr eingestellt (WebUntis: „Aktuelles Schuljahr“, IServ-Klassenbuch: „Von“ = erster Schultag)? Kinder ohne Fehlzeiten haben im IServ-Klassenbuch keine Zeilen, das ist in Ordnung. Für die Elternschwelle braucht die Ampel alle Fehlzeiten seit Schuljahresbeginn bzw. seit der letzten Benachrichtigung.</div>`:"";
  const klasseHinweis=F.neu&&!nurKurs&&F.klassen&&F.klassen.length===1&&!F.gid.toLowerCase().startsWith(F.klassen[0].toLowerCase())?`<div class="fz-warn">Die Datei ist für die Klasse ${esc(F.klassen[0])}, angezeigt wird ${esc(F.gid)}. Oben unter „Lerngruppe“ kannst du wechseln.</div>`:"";
  const si=F.neu&&F.statusInfo;const statusWarn=si&&!si.erkannt?`<div class="fz-warn"><b>In der Datei ist bei keiner Fehlzeit „entschuldigt“ oder „unentschuldigt“ erkennbar.</b> Deshalb steht alles unter „offen“. ${si.spalte?`Gelesen wurde die Spalte „${esc(si.spalte)}“ mit den Werten ${si.werte.map(([w,n])=>`„${esc(w)}“ (${n})`).join(", ")}.`:"Eine Status-Spalte wurde nicht gefunden."} Spalten in der Datei: ${si.kopf.map(esc).join(" · ")}. Schick der KI bitte ein Bildschirmfoto dieses Hinweises (enthält keine Namen).</div>`:"";
  const ohne=F.ohne?`<div class="fz-warn">${F.ohne} Zeilen gehören zu Kindern aus anderen Lerngruppen und sind hier nicht enthalten. Andere Lerngruppe wählen, um sie zu sehen.</div>`:"";
  const q=quellen();
  const helfer=(helferKann()&&q.wu?`<button class="btn primary" id="fz-holen">Aus WebUntis holen</button>`:"")+(helferAb(0,25)&&q.kb?`<button class="btn ${helferKann()&&q.wu?"ghost":"primary"}" id="fz-kb">Aus dem IServ-Klassenbuch holen</button>`:"");
  const fq=eigenKann()&&q.wu?quelleGemerkt(F.gid):null;
  const quelleHTML=fq?`<p class="fz-quelle"><span>Geholt wird: <b>${esc(quelleText(fq))}</b>${esc(niveauHinweis(F.gid,fq))}</span><button class="linkbtn" id="fz-q-wahl">Andere Klasse oder anderen Kurs wählen</button></p>`:"";
  const gp=F.gegenprobe?`<div class="${F.gegenprobe.ok?"note":"fz-warn"}">${F.gegenprobe.ok?"✓ ":""}${esc(F.gegenprobe.text)}</div>`:"";
  // Daten-Check (Pauls Wunsch 8.12.): ganz klar, welche Datei die Ampel braucht und ob sie vollständig ist
  const check=(()=>{const z=F.zeilen||[];const von=z.length?z.map(x=>x.iso).sort()[0]:"";const sjb=schuljahrBeginn();
    const alt=F.stand?Math.round((new Date(heuteISO())-new Date(F.stand))/864e5):999;
    const pkt=[
      {st:!z.length?"fehlt":alt>1?"teil":"ok",t:"Abwesenheiten aus WebUntis",i:!z.length?"noch keine Daten":`Stand ${datumDE(F.stand||"")}${alt>1?" · bitte frisch holen":""}`},
      {st:!z.length?"fehlt":!ganzesJahr(F.zeitraum)&&von>plusTage(sjb,45)?"teil":"ok",t:"ganzes Schuljahr",i:!z.length?"–":ganzesJahr(F.zeitraum)?F.zeitraum:`Daten ab ${datumDE(von)}${von>plusTage(sjb,45)?" · Zeitraum „Aktuelles Schuljahr“ wählen":""}`},
      {st:!z.length?"fehlt":z.some(x=>x.status==="entschuldigt"||x.status==="unentschuldigt")?"ok":"teil",t:"Status entschuldigt/unentschuldigt",i:!z.length?"–":z.some(x=>x.status==="entschuldigt"||x.status==="unentschuldigt")?"erkannt":"nicht erkannt, alles „offen“"},
      {st:!z.length?"fehlt":z.some(x=>x.verspaetung)?"ok":"teil",t:"Verspätungen",i:!z.length?"–":z.some(x=>x.verspaetung)?`${z.filter(x=>x.verspaetung).length} enthalten`:"keine enthalten · Haken „Verspätungen“ setzen"},
      {st:F.fehlend&&F.fehlend.size?"teil":"ok",t:"Namen in der Kürzelliste",i:F.fehlend&&F.fehlend.size?`${F.fehlend.size} fehlen (siehe unten)`:"passt"}];
    const ok=pkt.every(x=>x.st==="ok");const Z={ok:"✓",teil:"◑",fehlt:"○"};const farbe={ok:"var(--ok,#7fc99a)",teil:"var(--warn)",fehlt:"var(--err)"};
    return `<details class="fz-check"${ok?"":" open"} style="border:1px solid var(--line);border-radius:10px;padding:10px 14px;margin:0 0 10px"><summary style="cursor:pointer"><b>Welche Daten braucht die Ampel?</b> ${ok?"Alles da ✓":pkt.filter(x=>x.st==="ok").length+" von "+pkt.length+" in Ordnung"}</summary>
      <p style="margin:8px 0 6px;font-size:13.5px">${eigenKann()&&q.wu?`<b>„Aus WebUntis holen“</b> liest den Bericht <b>„Fehlzeiten pro Schüler*in“</b> (für Kurse „pro Unterricht“) selbst, vom ersten Schultag bis heute. Du musst nur in diesem Browser bei WebUntis angemeldet sein.</p><p style="margin:0 0 6px;font-size:13.5px"><b>Oder als Datei:</b> `:"<b>Nur eine Datei:</b> "}den WebUntis-Bericht <b>„Fehlzeiten pro Schüler*in“ (pro Stunde)</b> fürs ganze Schuljahr unten hineinziehen.</p>
      <ul style="list-style:none;padding:0;margin:6px 0;display:grid;gap:4px;font-size:13px">${pkt.map(x=>`<li><b style="color:${farbe[x.st]};display:inline-block;width:18px">${Z[x.st]}</b><b>${x.t}</b> · <span style="color:var(--muted)">${esc(x.i)}</span></li>`).join("")}</ul>
      <details style="font-size:13px;color:var(--muted)"><summary style="cursor:pointer">Von Hand in WebUntis (falls der Knopf nicht geht)</summary><ol style="margin:6px 0;padding-left:20px">
        <li>WebUntis › <b>Klassenbuch › Berichte</b>.</li>
        <li>Oben: <b>Klasse</b> wählen, Schüler*innen <b>„- Alle -“</b>, Zeitraum <b>„Aktuelles Schuljahr“</b>.</li>
        <li>Bei Abwesenheiten die Haken <b>Fehlzeiten</b> und <b>Verspätungen</b> setzen.</li>
        <li>Zeile <b>„Fehlzeiten pro Schüler*in“</b>, Auswahl <b>„pro Stunde“</b>, dann das <b>CSV- oder Excel-Symbol</b> (nicht die PDF) klicken.</li>
        <li>Die Datei unten hineinziehen und „Stand speichern“.</li></ol></details></details>`})();
  const hinw=F.neu&&F.hinweise&&F.hinweise.length?`<div class="fz-warn">${F.hinweise.map(esc).join("<br>")}</div>`:"";
  slot.innerHTML=`<div class="panel" role="region" aria-label="Fehlzeiten-Ampel"><div class="p-kopf"><h4>Fehlzeiten-Ampel</h4><span class="sp"></span><label class="r-skala">Lerngruppe <select id="fz-gruppe">${gruppenOpt}</select></label><label class="r-skala"><input type="checkbox" id="fz-namen"${zeigeNamen?" checked":""}> Namen zeigen</label></div>
    ${check}<div class="actions" style="margin-top:0">${helfer}<label class="btn ${helfer?"ghost":"primary"}">Export-Datei(en) wählen<input type="file" id="fz-datei" accept=".xls,.xlsx,.csv,.txt,.tsv,.htm,.html,.pdf" multiple hidden></label><span class="toast" id="fz-toast">${esc(meldung||"")}</span></div>
    <div class="fz-drop" id="fz-drop">Export „Abwesenheiten“ aus WebUntis (auch die PDF „Fehlzeiten pro Schüler*in“) oder dem IServ-Klassenbuch hierher ziehen (.pdf, .xls, .xlsx oder .csv, auch mehrere Dateien auf einmal, z. B. eine je Kind). Die Dateien werden nur in diesem Fenster gelesen.</div>
    <p class="guard" id="fz-guard" hidden></p>
    ${quelleHTML}<div id="fz-lernen"></div>
    ${gp}${hinw}${kurz}${klasseHinweis}${statusWarn}${fehl}${ohne}${sichtHTML}${sum}<details class="fz-regeln"${store.get("fz-regeln-offen",false)?" open":""}><summary>Regeln anpassen${r.lokal?" (eigene Werte aktiv)":""}</summary>
      <div class="fz-rg">
        <label>Eltern informieren ab <input type="number" id="fzr-schwelle" min="1" step="0.5" value="${esc(r.schwelle)}"> unentsch. Std.</label>
        <label>Vorwarnung (gelb) ab <input type="number" id="fzr-vorwarn" min="1" step="0.5" value="${r.vorwarn!=null?esc(r.vorwarn):""}" placeholder="aus"> unentsch. Std.</label>
        <label>Stunden zählen <select id="fzr-ab"><option value="letzte_benachrichtigung"${r.ab==="letzte_benachrichtigung"?" selected":""}>seit der letzten Benachrichtigung</option><option value="schuljahr"${r.ab!=="letzte_benachrichtigung"?" selected":""}>im ganzen Schuljahr</option></select></label>
        <label>Entschuldigung bis <input type="number" id="fzr-frist" min="0" step="1" value="${esc(r.frist)}"> <select id="fzr-einheit"><option value="schultage"${r.einheit!=="kalendertage"?" selected":""}>Schultage</option><option value="kalendertage"${r.einheit==="kalendertage"?" selected":""}>Kalendertage</option></select> nach dem letzten Fehltag</label>
        <label><input type="checkbox" id="fzr-frist-unent"${r.fristUnent?" checked":""}> Nach Ablauf der Frist zählen offene Stunden als unentschuldigt</label>
        <label><input type="checkbox" id="fzr-versp"${r.verspaetung?" checked":""}> Verspätungen zählen zur Schwelle</label>
        <label><input type="checkbox" id="fzr-iserv"${r.iserv?" checked":""}> Eine Krankmeldung der Eltern über IServ zählt als entschuldigt</label>
        <div role="group" aria-labelledby="fzr-gr-t"><span id="fzr-gr-t">Diese Gründe zählen als entschuldigt, auch wenn WebUntis „nicht entschuldigt“ sagt:</span>
          <div class="fz-gr">${gruendeWahl(r).map(x=>`<label><input type="checkbox" data-fzr-grund="${esc(x.text)}"${x.an?" checked":""}> ${esc(x.text)}${x.std?` <span class="note">&nbsp;(${fmt(x.std)} Std.)</span>`:""}</label>`).join("")}<label>weiterer Grund <input type="text" id="fzr-grund" placeholder="wie in WebUntis"></label></div></div>
      </div>
      <div class="actions"><button class="btn primary small" id="fzr-ok">Übernehmen</button>${r.lokal?`<button class="btn ghost small" id="fzr-weg">Zurück auf ${r.ausProfil?"Profil":"Standard"} (${fmt(r.profil.schwelle)} Std., ${r.profil.frist} ${r.profil.einheit==="kalendertage"?"Kalendertage":"Schultage"})</button>`:""}</div>
      <p class="note">Gilt sofort für alle Lerngruppen und nur in diesem Browser. Dauerhaft für die KI steht die Regel in deinem Profil (regeln.fehlzeiten).</p>
    </details>${abgleichHTML(r,heute,nurKurs)}${nurKurs?"":zeugnisHTML()}${tabelle}${inTagen&&F.zeilen?`<p class="note">Ganze Tage: Tage, an denen das Kind den ganzen Schultag gefehlt hat (aus der Spalte „Fehltage“ des Berichts; steht sie nicht darin: so viele Stunden wie das Kind mit den meisten Fehlstunden an dem Tag, mindestens 4). Gezählt werden dabei immer alle Fächer. Die Farben der Ampel richten sich weiter nach den Stunden.</p>`:""}
    <div id="fz-akte"></div>${vermerkeHTML()}
    ${F.zeilen?"":`<p class="note">Für ${esc(F.gid||"diese Lerngruppe")} ist noch kein Stand gespeichert.</p>`}
    <p class="note">${esc(regelText)}</p>
    <p class="note">Datenschutz: Gespeichert und an die KI gegeben werden nur Kürzel, Datum, Stunden und Status, bei WebUntis zusätzlich der Status, wie er dort steht, ob eine deiner Regeln galt und ob in IServ eine Krankmeldung vorlag (ohne Inhalt), und bei der WebUntis-PDF auch das Fach und ob es deine Stunde war. Namen, Externe Id bzw. Schüler-ID, Abwesenheitsgründe, Texte, Kürzel anderer Lehrkräfte und „Verp. Unterricht“ werden verworfen. Ablage: ${esc(sdPfad("ausgaben/fehlzeiten/"+DATEI(F.gid||"<gruppe>")))}.</p>
    <div class="actions">${F.zeilen&&F.neu?`<button class="btn primary" id="fz-speichern">Stand speichern</button>`:""}${F.zeilen&&F.zeilen.length&&!nurKurs?`<button class="btn ghost" id="fz-akten" title="Je Kind eine Zeile mit den ganzen Fehltagen in die Akte (Bereich Termine)">In die Akten übernehmen …</button>`:""}${F.zeilen?`<button class="btn ghost" id="fz-claude">Mit KI abgleichen</button>`:""}${window.saStoff?`<button class="btn ghost" id="fz-stoff" title="Themen und Hausaufgaben der versäumten Stunden, je Kind">Verpasster Stoff …</button>`:""}<button class="btn ghost" id="p-close">Schließen</button></div></div>`;
  $("#p-close").addEventListener("click",()=>{slot.innerHTML=""});
  $("#fz-namen").addEventListener("change",e=>{store.set("namen-zeigen",e.target.checked);zeichnen()});
  if($("#fz-kl"))$("#fz-kl").addEventListener("change",e=>{const l=(store.get("fz-klassenleitung",[])||[]).filter(x=>x!==F.gid);if(e.target.checked)l.push(F.gid);store.set("fz-klassenleitung",l);store.set("fz-sicht-"+F.gid,null);
    zeichnen(e.target.checked?`${F.gid} ist als deine Klasse markiert: Es zählen alle Fächer.`:"")});
  slot.querySelectorAll("[data-anz]").forEach(b=>b.addEventListener("click",()=>{store.set("fz-anzeige",b.dataset.anz);zeichnen()}));
  slot.querySelectorAll("[data-sicht]").forEach(b=>b.addEventListener("click",()=>{store.set("fz-sicht-"+F.gid,b.dataset.sicht);zeichnen()}));
  if($("#fz-fach"))$("#fz-fach").addEventListener("change",e=>{store.set("fz-sicht-"+F.gid,e.target.value?"fach:"+e.target.value:"mein");zeichnen()});
  slot.querySelector(".fz-regeln").addEventListener("toggle",e=>store.set("fz-regeln-offen",e.target.open));
  $("#fzr-ok").addEventListener("click",()=>{const zahl=id=>{const v=parseFloat(String($(id).value).replace(",","."));return isNaN(v)?null:v};
    const schwelle=zahl("#fzr-schwelle"),vorwarn=zahl("#fzr-vorwarn"),frist=zahl("#fzr-frist");
    if(!(schwelle>0)){$("#fz-toast").textContent="Bitte eine Schwelle über 0 eintragen.";return}
    if(vorwarn!=null&&vorwarn>=schwelle){$("#fz-toast").textContent="Die Vorwarnung muss kleiner als die Schwelle sein.";return}
    store.set("fz-regeln",{schwelle,vorwarn,frist:frist==null?null:Math.max(0,Math.round(frist)),einheit:$("#fzr-einheit").value,ab:$("#fzr-ab").value,verspaetung:$("#fzr-versp").checked,fristUnent:$("#fzr-frist-unent").checked,...gruendeLokal()});
    regelnNeu("Regeln übernommen.",r)});
  if($("#fzr-weg"))$("#fzr-weg").addEventListener("click",()=>{store.set("fz-regeln",null);regelnNeu("Wieder die Werte aus dem "+(regeln().ausProfil?"Profil":"Standard")+".",r)});
  slot.querySelectorAll("[data-klapp-fz]").forEach(d=>d.addEventListener("toggle",()=>store.set(d.dataset.klappFz,d.open)));
  slot.querySelectorAll("[data-kopie]").forEach(b=>b.addEventListener("click",async()=>{const m=slot.querySelector(`[data-kopiert="${b.dataset.kopie}"]`);
    try{await navigator.clipboard.writeText(abgleichText(b.dataset.kopie));m.textContent="Kopiert."}catch{m.textContent="Kopieren hat nicht geklappt. Bitte die Tabelle markieren und mit Strg+C kopieren."}}));
  if($("#fz-zg-ok"))$("#fz-zg-ok").addEventListener("click",zeugnisBereitlegen);
  if($("#fz-km-neu"))$("#fz-km-neu").addEventListener("click",async()=>{$("#fz-km-neu").disabled=true;$("#fz-toast").textContent="Lese die Krankmeldungen aus IServ …";await krankNeu()});
  $("#fz-gruppe").addEventListener("change",async e=>{const g=e.target.value;store.set("fz-gruppe",g);
    if(F.roh&&F.roh.daten.length){const p=pseudoZeilen(F.roh,g,F.krank);F={...F,gid:g,zeilen:p.zeilen,ohne:p.ohne,vermerke:vermerkeFuer(F.roh,g),namen:await namenLesen(g)};}
    else if(F.roh){const st=await standLesen(g);F={...F,gid:g,zeilen:st?st.zeilen:null,stand:st&&st.stand,zeitraum:st&&st.zeitraum,herkunft:st&&st.quelle,vermerke:vermerkeFuer(F.roh,g),namen:await namenLesen(g)}}
    else{const s=await standLesen(g);F=s?{gid:g,zeilen:s.zeilen,stand:s.stand,zeitraum:s.zeitraum,quelle:"gespeicherter Stand",herkunft:s.quelle,neu:false,namen:await namenLesen(g)}:{gid:g,zeilen:null}}
    zeichnen()});
  const ausListe=l=>[...l].map(f=>({buf:f.arrayBuffer(),name:f.name}));
  const datei=$("#fz-datei");datei.addEventListener("change",()=>{if(datei.files.length)einlesen(ausListe(datei.files),datei.files.length===1?"Datei "+datei.files[0].name:datei.files.length+" Dateien")});
  const drop=$("#fz-drop");["dragenter","dragover"].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add("ueber")}));
  ["dragleave","drop"].forEach(t=>drop.addEventListener(t,()=>drop.classList.remove("ueber")));
  drop.addEventListener("drop",e=>{e.preventDefault();const l=e.dataTransfer.files;if(l.length)einlesen(ausListe(l),l.length===1?"Datei "+l[0].name:l.length+" Dateien")});
  if($("#fz-holen"))$("#fz-holen").addEventListener("click",()=>holen());
  if($("#fz-q-wahl"))$("#fz-q-wahl").addEventListener("click",()=>holen({waehlen:true}));
  // aus der Konferenz-Mappe angestoßen: sofort frisch aus WebUntis holen (einmal)
  if($("#fz-holen")&&F&&F.gid&&store.get("fz-auto-holen","")===F.gid){store.set("fz-auto-holen","");store.set("fz-zurueck-konf",F.gid);setTimeout(()=>holen(),50)}
  if($("#fz-kb"))$("#fz-kb").addEventListener("click",holenIServ);
  if($("#fz-akten"))$("#fz-akten").addEventListener("click",aktenVorschau);
  vermerkeVerdrahten();
  if($("#fz-speichern"))$("#fz-speichern").addEventListener("click",speichern);
  if($("#fz-stoff"))$("#fz-stoff").addEventListener("click",()=>saStoff.verpasst(F.gid));
  if($("#fz-claude"))$("#fz-claude").addEventListener("click",anClaude);
  slot.querySelectorAll("[data-inf]").forEach(b=>b.addEventListener("click",()=>informiertFragen(b.dataset.inf)));
  if(!F.namen&&F.gid)namenLesen(F.gid).then(m=>{F.namen=m;if(Object.keys(m).length&&F.zeilen&&store.get("namen-zeigen",true))zeichnen(meldung)});
}
async function einlesen(bufP,quelle,zeitraum,festeGruppe){
  const g=$("#fz-guard");g.hidden=true;$("#fz-toast").textContent="Lese …";
  try{const erg=await verarbeiten(Array.isArray(bufP)?bufP:[{buf:bufP,name:""}]);
    const alle=[...erg.daten,...erg.vermerke];const gid=festeGruppe||F.gid&&alle.some(d=>d.treffer.some(t=>t.gruppe===F.gid))?F.gid:gruppeVorschlag({...erg,daten:alle});
    if(erg.vermerke.length)await namenWoerterLaden();
    if(!erg.daten.length){   // nur Vermerke: gespeicherten Fehlzeiten-Stand behalten
      const st=await standLesen(gid);
      F={...(st?{gid,zeilen:st.zeilen,stand:st.stand,zeitraum:st.zeitraum,quelle:"gespeicherter Stand",herkunft:st.quelle,neu:false}:{gid,zeilen:null}),
        roh:erg,vermerke:vermerkeFuer(erg,gid),fehlend:erg.fehlend,aehnlich:erg.aehnlich,hinweise:erg.hinweise,namen:await namenLesen(gid)};
      zeichnen(`${erg.vermerke.length} Vermerke gelesen. Unten auswählen, was in die Akten soll.`);return}
    if(regeln().iserv)$("#fz-toast").textContent="Lese die Krankmeldungen aus IServ …";
    const krank=await krankHolen(),fw=fristErkennen(erg.daten);if(fw)store.set("fz-wufrist",fw);
    const p=pseudoZeilen(erg,gid,krank);
    const tage=erg.daten.map(d=>d.iso).sort();const daten=`${datumDE(tage[0])}–${datumDE(tage[tage.length-1])}`;
    F={gid,roh:erg,krank,zeilen:p.zeilen,ohne:p.ohne,hinweise:erg.hinweise,herkunft:erg.herkunft,fehlend:erg.fehlend,aehnlich:erg.aehnlich,doppelt:erg.doppelt,stand:heuteISO(),zeitraum:zeitraum||("Fehlzeiten vom "+daten),datenVon:tage[0],quelle,neu:true,namen:await namenLesen(gid),klassen:[...erg.klassen.keys()],statusInfo:erg.statusInfo,ich:erg.ich,vermerke:vermerkeFuer(erg,gid)};
    zeichnen(`${erg.daten.length} Zeilen${erg.vermerke.length?" und "+erg.vermerke.length+" Vermerke":""}${erg.dateien>1?" aus "+erg.dateien+" Dateien":""} gelesen. Noch nicht gespeichert.`)}
  catch(e){$("#fz-toast").textContent="";g.hidden=false;g.textContent=(e.message||String(e))+(F.antwortNeu?" ("+F.antwortNeu+")":"");F.antwortNeu=""}
}
// Gründe zur Auswahl: die geltenden und, frisch gelesen, alle aus dem Bericht dieser Lerngruppe mit nicht entschuldigten Stunden (nur Summen, nichts davon wird gespeichert)
function gruendeWahl(r){
  const l=r.entschuldigtText.map(text=>({text,key:norm(text),an:true,std:0}));
  for(const d of (F.roh&&F.roh.daten)||[]){if(!d.grund||!d.std||d.st0==="entschuldigt"||!d.treffer.some(t=>t.gruppe===F.gid))continue;
    let x=l.find(x=>x.key&&d.grund.startsWith(x.key));if(!x){x={text:d.grundText.replace(/,/g," "),key:d.grund,an:false,std:0};l.push(x)}x.std+=d.std}
  return l;
}
// Gründe und IServ nur dann im Browser merken, wenn sie vom Profil abweichen: So gelten spätere Änderungen im Profil weiter.
function gruendeLokal(){
  const p=regeln().profil,l=[...document.querySelectorAll("[data-fzr-grund]")].filter(x=>x.checked).map(x=>x.dataset.fzrGrund),neu=$("#fzr-grund").value.trim();if(neu&&!l.some(x=>norm(x)===norm(neu)))l.push(neu);
  const satz=x=>x.map(norm).sort().join("|"),aus={};if(satz(l)!==satz(p.entschuldigtText))aus.gruende=l;
  const an=$("#fzr-iserv").checked;if(an!==p.iserv)aus.iserv=an;return aus;
}
async function krankNeu(){const gid=F.gid;if(!F.roh)return holen();const k=await krankHolen();if(F.gid!==gid||!F.roh)return;F.krank=k;F.zeilen=pseudoZeilen(F.roh,gid,k).zeilen;zeichnen(k&&k.fehler?"":"Krankmeldungen gelesen.")}
// Nach geänderten Regeln neu rechnen. Der gespeicherte Stand kennt die Abwesenheitsgründe nicht: Dafür müssen die Fehlzeiten einmal neu geholt werden.
async function regelnNeu(text,alt){
  const r=regeln(),anders=alt.iserv!==r.iserv||alt.entschuldigt.join("|")!==r.entschuldigt.join("|");
  if(anders&&F.roh&&F.roh.daten.length){const gid=F.gid;if(r.iserv&&!F.krank){$("#fz-toast").textContent="Lese die Krankmeldungen aus IServ …";F.krank=await krankHolen();if(F.gid!==gid)return}
    F.zeilen=pseudoZeilen(F.roh,gid,F.krank).zeilen}
  zeichnen(text+(anders&&F.zeilen&&!F.roh?" Gründe und Krankmeldungen gelten ab dem nächsten „Aus WebUntis holen“.":""));
}
/* Monatsübersicht je Kind (Pauls Wunsch 8.12.): Fehlstunden je Monat mit entschuldigt/unentschuldigt/offen und Verspätungen (Anzahl, Minuten) */
function monatsUebersicht(zeilen,namen){
  if(!zeilen||!zeilen.length)return "";
  const MON=["Jan","Feb","Mär","Apr","Mai","Jun","Jul","Aug","Sep","Okt","Nov","Dez"];
  const monate=[...new Set(zeilen.map(z=>z.iso.slice(0,7)))].sort();
  const kinder=[...new Set(zeilen.map(z=>z.k))].sort((a,b)=>a.localeCompare(b,"de",{numeric:true}));
  const sum=(l)=>{const o={ent:0,unent:0,offen:0,versp:0,vmin:0};for(const z of l){if(z.verspaetung){o.versp++;o.vmin+=z.min||0}else if(z.status==="entschuldigt")o.ent+=z.std;else if(z.status==="unentschuldigt")o.unent+=z.std;else o.offen+=z.std}return o};
  const zelle=o=>{const std=o.ent+o.unent+o.offen;if(!std&&!o.versp)return `<td class="z" style="color:var(--muted)">–</td>`;
    const tip=`${fmt(std)} Fehlstunden: ${fmt(o.ent)} entschuldigt, ${fmt(o.unent)} unentschuldigt, ${fmt(o.offen)} offen${o.versp?` · ${o.versp}× zu spät (${o.vmin} Min.)`:""}`;
    return `<td class="z" title="${esc(tip)}">${std?`${fmt(std)}${o.unent?` <span style="color:var(--err)">(${fmt(o.unent)}u)</span>`:""}`:""}${o.versp?`<div style="font-size:12px;color:var(--warn)">${o.versp}× ⏱ ${o.vmin}′</div>`:""}</td>`};
  const kopf=monate.map(m=>`<th style="text-align:center">${MON[+m.slice(5)-1]}</th>`).join("");
  const rows=kinder.map(k=>{const l=zeilen.filter(z=>z.k===k);const nm=namen&&namen[k]?` <span class="nm">${esc([namen[k].vor,namen[k].nach].filter(Boolean).join(" "))}</span>`:"";
    return `<tr><td><span class="k">${esc(k)}</span>${nm}</td>${monate.map(m=>zelle(sum(l.filter(z=>z.iso.startsWith(m))))).join("")}${zelle(sum(l))}</tr>`}).join("");
  const ges=sum(zeilen);
  return `<details class="fz-monate" style="margin-top:12px"><summary><b>Monatsübersicht</b> (Fehlstunden je Monat, rot = davon unentschuldigt, ⏱ = Verspätungen mit Minuten; Zeiger auf eine Zelle für Einzelheiten) · gesamt ${ges.versp}× zu spät, ${ges.vmin} Min.</summary>
    <div class="fz-tab-wrap"><table class="fz-tab"><thead><tr><th>Kürzel</th>${kopf}<th style="text-align:center">Gesamt</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
}
/* ---------- Fehlzeiten selbst aus WebUntis holen (Helfer ab 0.64) ----------
   Klasse: Bericht je Schulstunde über alle Fächer, dazu der Bericht „Fehltage“ als Gegenprobe. Kurs: Bericht je Unterricht, über alle
   Unterrichtsnummern des Schuljahres (WebUntis vergibt mit jedem Stundenplan neue). Namen ersetzt verarbeiten() sofort durch Kürzel. */
const klasseAus=gid=>((String(gid||"").match(/^(\d{1,2}[a-z]{1,2}\d?)(?=$|[^a-z0-9])/i)||[])[1]||"").toLowerCase();
const wuHostFest=async()=>{for(const v of [store.get("wu-host",""),E.webuntis,store.get("ical","")]){const m=String(v||"").match(/^https:\/\/[a-z0-9.-]+\.webuntis\.com(?=$|[/:?#])/i);if(m)return m[0]}
  try{const d=await chrome.storage.local.get("saWuSeite");const m=String(d.saWuSeite||"").match(/^https:\/\/[a-z0-9.-]+\.webuntis\.com(?=$|[/:?#])/i);return m?m[0]:""}catch{return ""}};   // ohne Speicher gilt: keine Adresse bekannt
const eigenKann=()=>helferAb(0,64)&&!!(window.chrome&&chrome.runtime&&chrome.runtime.sendMessage);
const istKurs=q=>/\(Kurs /.test(String(q||""));
const ganzesJahr=z=>/^Schuljahr ab /.test(String(z||""));
// Welche Klasse bzw. welcher Kurs gehört zur Lerngruppe? Gemerkt je Lerngruppe: {art:"klasse",name} oder {art:"kurs",name,fach,klassen}
const quelleGemerkt=gid=>{const q=(store.get("fz-quelle",{})||{})[gid];return q&&(q.art==="klasse"||q.art==="kurs")&&q.name?q:null};
const quelleMerken=(gid,q)=>store.set("fz-quelle",{...(store.get("fz-quelle",{})||{}),[gid]:q});
const kursText=k=>`${k.fach||k.name}${k.klassen?` ${typeof wuKlKurz==="function"?wuKlKurz(k.klassen):k.klassen}`:""}`;
const quelleText=q=>q.art==="klasse"?`Klasse ${q.name}, alle Fächer`:`Kurs ${kursText(q)}`;
/* Vorschlag aus dem Namen der Lerngruppe und ihrer Zeile „fach:“. „10-nawi-e“ → NaWi G vor WPK NaWi, „10-wpk-nawi“ → WPK NaWi.
   Nur wenn ein Kurs klar am besten passt; sonst wählt die Lehrkraft. */
function kursVorschlag(gid,kurse,fach){
  const jg=(String(gid).match(/^(\d{1,2})/)||[])[1]||"",kl=klasseAus(gid);
  const teile=[...new Set(norm(String(gid).replace(/^\d{1,2}[a-z]?(?![a-z0-9])/i,"")+" "+String(fach||"")).split(/[\s\-_/]+/).filter(w=>w.length>=2&&!/^(kurs|ga|ea|gk|lk)$/.test(w)))];
  const passt=k=>{const l=String(k.klassen||"").toLowerCase().split(/,\s*/);return kl?l.includes(kl):!jg||l.some(x=>(x.match(/\d{1,2}/)||[])[0]===jg)};
  const nah=kurse.filter(passt),punkte=k=>{const f=norm(k.fach).replace(/[\s\-_/]/g,"");return teile.reduce((n,t)=>n+(f.includes(t)||(f.length>2&&t.includes(f))?2:0)+(f.slice(0,2)===t.slice(0,2)?1:0),0)};
  const l=(nah.length?nah:kurse).map(k=>({k,p:punkte(k)})).filter(x=>x.p>0).sort((a,b)=>b.p-a.p||b.k.wochen-a.k.wochen);
  if(!l.length)return null;const [a,b]=l;
  return !b||a.p>b.p||(a.k.fach===b.k.fach&&a.k.wochen>=2*b.k.wochen)?a.k:null;
}
// WebUntis führt den Kurs manchmal mit falschem Niveau („NaWi G“ statt E). Maßgeblich ist die Lerngruppe; das Kürzel ändern kann nur die WebUntis-Verwaltung der Schule.
function niveauHinweis(gid,q){
  if(q.art!=="kurs")return "";const g=(ordner.gruppen.find(x=>x.id===gid)||{}).gruppeText||"",kurs=((g.match(/^kurs:\s*(.+)$/mi)||[])[1]||"");
  const hier=((`${kurs} ${gid.replace(/[-_]/g," ")}`).match(/(?:^|\s)([eg])(?:[\s-]?kurs)?(?=\s|$)/i)||[])[1],dort=(String(q.fach||"").match(/\s([EG])$/)||[])[1];
  return hier&&dort&&hier.toUpperCase()!==dort?` · In WebUntis steht der Kurs als ${dort}-Kurs, hier gilt deine Lerngruppe (${hier.toUpperCase()}-Kurs). Berichtigen kann das nur die WebUntis-Verwaltung.`:"";
}
let eigenLauf=null;
const fzFehler=(art,text)=>Object.assign(new Error(text),{art});
function fzMelde(text){   // Fortschritt mit „Abbrechen“; die Ansicht kann sich zwischendurch neu zeichnen
  const box=$("#fz-lernen");if(!box)return;let s=$("#fz-dstat");
  if(!s){box.innerHTML=`<div class="fz-warn" role="status"><span id="fz-dstat"></span> <button class="btn small ghost" id="fz-dab">Abbrechen</button></div>`;s=$("#fz-dstat");$("#fz-dab").addEventListener("click",()=>{if(eigenLauf)eigenLauf.stopp()})}
  s.textContent=text;
}
async function holen(opt){
  const host=eigenKann()?await wuHostFest():"";if(!host)return holenBericht();
  const gid=F.gid;if(eigenLauf){if(eigenLauf.gid===gid)return;eigenLauf.stopp()}   // läuft schon; für eine andere Lerngruppe den alten Abruf beenden
  const lauf=eigenLauf={ab:false,gid};
  // „Abbrechen“ wirkt sofort, auch wenn WebUntis gerade nicht antwortet
  const abbruch=new Promise((ok,nein)=>{lauf.stopp=()=>{lauf.ab=true;nein(fzFehler("abbruch","Abgebrochen."))}});abbruch.catch(()=>{});   // die Meldung zeigt holenFehler()
  const g=$("#fz-guard"),t=$("#fz-toast");g.hidden=true;t.textContent="";$("#fz-holen").disabled=true;
  const da=()=>F&&F.gid===gid&&$("#fz-lernen");   // inzwischen andere Lerngruppe gewählt oder Ansicht verlassen: nichts mehr anzeigen
  const ruf=async(op,x)=>{if(lauf.ab)throw fzFehler("abbruch","Abgebrochen.");
    const a=await Promise.race([chrome.runtime.sendMessage({cmd:"wu-fehlzeiten",host,op,...x}),abbruch]);
    if(!a||!a.ok)throw fzFehler((a&&a.art)||"fehler",(a&&a.fehler)||"Der Helfer antwortet nicht. Bitte die Seite neu laden.");return a};
  const kurseLesen=async(q,frisch)=>{let r,n=0;do{fzMelde(n||frisch||!q.kurse.length?`Suche deine Kurse im Stundenplan des Schuljahres …${r?` noch ${r.offen} Wochen`:""}`:"Prüfe deine Kurse im Stundenplan …");r=await ruf("kurse",{frisch:!!frisch&&!n})}while(!r.fertig&&n++<20);return r.kurse};
  try{
    fzMelde("Frage WebUntis …");
    const q=await ruf("quellen"),klasse=klasseAus(gid),fach=((((ordner.gruppen.find(x=>x.id===gid)||{}).gruppeText||"").match(/^fach:\s*(.+)$/mi))||[])[1]||"";
    let wahl=opt&&opt.wahl||(opt&&opt.waehlen?null:quelleGemerkt(gid)),kurse=null;
    if(!wahl&&!(opt&&opt.waehlen)){const k=q.klassen.find(k=>k.name.toLowerCase()===klasse);if(k)wahl={art:"klasse",name:k.name}}
    if(!wahl||wahl.art==="kurs"){kurse=await kurseLesen(q,opt&&opt.frisch);
      if(!wahl&&!(opt&&opt.waehlen)){const k=kursVorschlag(gid,kurse,fach);if(k)wahl={art:"kurs",name:k.name,fach:k.fach,klassen:k.klassen}}}
    if(!wahl){if(da())quelleFragen(gid,q.klassen,kurse,"");return}
    const bis=heuteISO()<q.bis?heuteISO():q.bis,zeit={von:q.von,bis};let tab,tageTab=null,ohne=0,tageFehler="";
    if(wahl.art==="klasse"){
      const k=q.klassen.find(k=>k.name===wahl.name);if(!k)throw fzFehler("quelle",`WebUntis führt dich nicht mehr als Klassenleitung der ${wahl.name}.`);
      fzMelde(`Hole die Fehlzeiten der ${k.name} …`);
      tab=trennZeilen((await ruf("bericht",{art:"klasse",ids:[k.id],...zeit})).texte[0]);
      if(tab.length<2)throw fzFehler("leer",`WebUntis kennt für die ${k.name} in diesem Schuljahr keine Fehlzeiten.`);
      fzMelde("Gegenprobe mit dem Bericht „Fehltage“ …");
      try{tageTab=trennZeilen((await ruf("bericht",{art:"tage",ids:[k.id],...zeit})).texte[0])}catch(e){if(e.art==="abbruch")throw e;tageFehler=e.message}   // Gegenprobe fällt aus, die Fehlzeiten sind trotzdem da
    }else{
      const k=kurse.find(k=>k.name===wahl.name);if(!k)throw fzFehler("quelle",`Der Kurs ${kursText(wahl)} steht nicht mehr in deinem Stundenplan.`);
      wahl={art:"kurs",name:k.name,fach:k.fach,klassen:k.klassen};fzMelde(`Hole die Fehlzeiten im Kurs ${kursText(k)} …`);
      const texte=(await ruf("bericht",{art:"kurs",ids:k.nummern,...zeit})).texte;
      for(const x of texte){const roh=trennZeilen(x),kb=kursBericht(roh);if(!kb)throw fzFehler("aufbau","Der Kursbericht aus WebUntis sieht anders aus als erwartet.");ohne+=kb.ohneZaehlung;if(!tab)tab=kb;else tab.push(...kb.slice(1))}
      tab.wuBericht=true;if(tab.length<2)throw fzFehler("leer",`WebUntis kennt im Kurs ${kursText(k)} in diesem Schuljahr keine Fehlzeiten.`);
    }
    // Gehört der Bericht zu dieser Lerngruppe? Mindestens ein Kind muss in ihrer Kürzelliste stehen.
    const namen=await alleNamen();const iN=tab[0].findIndex(x=>/^sch(ü|ue)ler/i.test(x));const inGruppe=n=>(namen.get(norm(n))||namen.get("§"+tokenKey(n))||namen.get("~"+ohneAkzent(tokenKey(n)))||[]).some(e=>e.gruppe===gid);
    const kinder=[...new Set(tab.slice(1).map(z=>z[iN]).filter(Boolean))],drin=kinder.filter(inGruppe).length;
    if(!da())return;
    if(!drin){quelleFragen(gid,q.klassen,kurse||await kurseLesen(q),`Kein Kind aus „${quelleText(wahl)}“ steht in der Kürzelliste von ${gid}. Bitte wähle, was zu dieser Lerngruppe gehört.`);return}
    quelleMerken(gid,wahl);const box=$("#fz-lernen");if(box)box.innerHTML="";
    await einlesen([{zeilen:tab,name:""}],`WebUntis (${wahl.art==="klasse"?"Klasse "+wahl.name:"Kurs "+kursText(wahl)})`,`Schuljahr ab ${datumDE(q.von)}`,gid);
    if(!F.neu||F.gid!==gid)return;
    if(ohne)F.hinweise=[...(F.hinweise||[]),`${ohne} ${ohne===1?"Eintrag zählt":"Einträge zählen"} laut WebUntis nicht als Fehlzeit (z. B. schulische Veranstaltung) und ${ohne===1?"ist":"sind"} nicht enthalten.`];
    if(wahl.art==="klasse")F.gegenprobe=tageTab?gegenprobe(tab,tageTab,gid,namen):{ok:false,text:`Die Gegenprobe mit dem WebUntis-Bericht „Fehltage“ war nicht möglich (${tageFehler}). Die Fehlzeiten selbst sind vollständig gelesen.`};
    zeichnen($("#fz-toast").textContent);
  }catch(e){if(da())holenFehler(e,host,gid)}
  finally{if(eigenLauf===lauf)eigenLauf=null;const b=$("#fz-holen");if(b)b.disabled=false}
}
/* Gegenprobe: Ganze Fehltage je Kind aus dem Stundenbericht müssen so viele sein wie im eigenen Bericht „Fehltage“ */
function gegenprobe(tab,tageTab,gid,namen){
  const summe=t=>{const h=t[0]||[],n=h.findIndex(x=>/^sch(ü|ue)ler/i.test(x)),f=h.findIndex(x=>/^fehltage$/i.test(x)),m=new Map();if(n<0||f<0)return null;for(const z of t.slice(1))if(z[n])m.set(z[n],(m.get(z[n])||0)+zahl(z[f]));return m};
  const a=summe(tab),b=summe(tageTab);if(!a||!b)return {ok:false,text:"Die Gegenprobe mit dem WebUntis-Bericht „Fehltage“ war nicht möglich: Dort fehlt die Spalte „Fehltage“."};
  const k=n=>((namen.get(norm(n))||namen.get("§"+tokenKey(n))||namen.get("~"+ohneAkzent(tokenKey(n)))||[]).find(e=>e.gruppe===gid)||{}).kuerzel;
  const anders=[...new Set([...a.keys(),...b.keys()])].filter(n=>(a.get(n)||0)!==(b.get(n)||0));const ges=[...b.values()].reduce((x,y)=>x+y,0);
  if(!anders.length)return {ok:true,text:`Gegenprobe: Der WebUntis-Bericht „Fehltage“ nennt ebenfalls ${fmt(ges)} ganze Fehltage, bei jedem Kind gleich viele.`};
  return {ok:false,text:`Gegenprobe: Bei ${anders.length} ${anders.length===1?"Kind":"Kindern"} weichen die ganzen Fehltage vom WebUntis-Bericht „Fehltage“ ab: ${anders.slice(0,10).map(n=>`${k(n)||"ohne Kürzel"} ${fmt(a.get(n)||0)} statt ${fmt(b.get(n)||0)}`).join(", ")}${anders.length>10?" …":""}. Bitte vor dem Zeugnis in WebUntis nachsehen.`};
}
function quelleFragen(gid,klassen,kurse,grund){
  const box=$("#fz-lernen");if(!box)return;const l=[...klassen.map(k=>({art:"klasse",name:k.name})),...(kurse||[]).map(k=>({art:"kurs",name:k.name,fach:k.fach,klassen:k.klassen,wochen:k.wochen}))];
  const doppelt=q=>q.art==="kurs"&&l.filter(x=>x.art==="kurs"&&kursText(x)===kursText(q)).length>1;const jetzt=quelleGemerkt(gid);
  box.innerHTML=`<div class="fz-warn" role="group" aria-label="Klasse oder Kurs wählen"><b>Welche Fehlzeiten gehören zu ${esc(gid)}?</b> ${esc(grund||"")} Deine Wahl merkt sich der Helfer für diese Lerngruppe.
    ${l.length?`<div class="fz-wahl">${l.map((q,i)=>`<button class="btn ${jetzt&&jetzt.art===q.art&&jetzt.name===q.name?"primary":"ghost"}" data-q="${i}">${esc(q.art==="klasse"?"Klasse "+q.name:kursText(q))}<small>${q.art==="klasse"?"alle Fächer (Klassenleitung)":`${doppelt(q)?esc(q.name)+" · ":""}Kurs, in ${q.wochen} ${q.wochen===1?"Woche":"Wochen"} deines Stundenplans`}</small></button>`).join("")}</div>`:`<p style="margin:6px 0">In deinem Stundenplan in WebUntis steht noch kein eigener Kurs, und du bist dort keiner Klasse als Klassenleitung zugeordnet.</p>`}
    <div class="fz-ja"><button class="btn small ghost" id="fz-q-neu" title="Liest den Stundenplan des ganzen Schuljahres noch einmal">Kurse neu suchen</button><button class="btn small ghost" id="fz-q-ab">Abbrechen</button></div></div>`;
  box.querySelectorAll("[data-q]").forEach(b=>b.addEventListener("click",()=>{const {wochen,...q}=l[+b.dataset.q];holen({wahl:q})}));
  $("#fz-q-neu").addEventListener("click",()=>holen({waehlen:true,frisch:true}));$("#fz-q-ab").addEventListener("click",()=>{box.innerHTML="";const h=$("#fz-holen");if(h)h.focus()});
  const erster=box.querySelector("[data-q]")||$("#fz-q-neu");if(erster)erster.focus();
}
function holenFehler(e,host,gid){
  const box=$("#fz-lernen");if(!box)return;const ab=e.art==="abbruch",ohneWeg=ab||e.art==="abgemeldet"||e.art==="netz"||e.art==="leer";
  box.innerHTML=`<div class="fz-warn" role="${ab?"status":"alert"}"><b>${esc(e.message||String(e))}</b> Dein gespeicherter Stand bleibt, wie er war.<div class="fz-ja"><button class="btn small primary" id="fz-nochmal">${ab?"Neu starten":"Erneut versuchen"}</button>${e.art==="abgemeldet"?`<a class="btn small ghost" href="${esc(host)}/WebUntis/" target="_blank" rel="noopener">WebUntis öffnen und anmelden</a>`:""}${e.art==="quelle"||e.art==="leer"||e.art==="recht"?`<button class="btn small ghost" id="fz-q-anders">Andere Klasse oder anderen Kurs wählen</button>`:""}${ohneWeg?"":`<button class="btn small ghost" id="fz-tabweg" title="Der Helfer öffnet WebUntis, du klickst den Bericht dort an">Bericht im WebUntis-Tab holen</button>`}</div></div>`;
  $("#fz-nochmal").addEventListener("click",()=>{box.innerHTML="";holen()});
  if($("#fz-q-anders"))$("#fz-q-anders").addEventListener("click",()=>{box.innerHTML="";holen({waehlen:true})});
  if($("#fz-tabweg"))$("#fz-tabweg").addEventListener("click",()=>{box.innerHTML="";holenBericht()});
}
let wartenTimer=null;
function wartenEnde(){if(wartenTimer){clearInterval(wartenTimer);wartenTimer=null}const l=$("#fz-lernen");if(l)l.innerHTML=""}
async function holenBericht(grund){
  const g=$("#fz-guard");g.hidden=!grund;g.textContent=grund||"";const t=$("#fz-toast");
  t.textContent="Frage WebUntis …";
  let a=null;try{a=await wuRuf("holen",{von:schuljahrBeginn(),bis:heuteISO()})}catch(e){a={ok:false,fehler:e.message}}
  t.textContent="";
  if(a&&a.ok){const buf=davBuf(a.daten);F.antwortNeu=`Antwort von WebUntis: ${a.typ||"ohne Typ"}, ${buf.byteLength} Bytes`;return einlesen(Promise.resolve(buf),"WebUntis über den Helfer","")}
  if(a&&a.anmelden){g.hidden=false;g.textContent=a.fehler;return}
  if(a&&!a.lernen){g.hidden=false;g.textContent=(a.fehler||"WebUntis hat nicht geantwortet.")+" Jetzt über den WebUntis-Tab:"}
  return holenUeberTab();
}
async function holenUeberTab(){
  const g=$("#fz-guard");
  try{const host=(String(E.webuntis||"").match(/^https:\/\/[a-z0-9.-]+\.webuntis\.com/i)||[])[0]||"";
    const a=await wuRuf("warten",{host});if(!a.ok)throw new Error(a.fehler||"Der Helfer antwortet nicht.");
    const box=$("#fz-lernen");
    box.innerHTML=`<div class="fz-warn"><b>${a.geoeffnet?"WebUntis ist in einem neuen Tab geöffnet.":"Öffne jetzt WebUntis."}</b> ${a.seite?"":"Geh dort zu Klassenbuch › Berichte (Abwesenheiten). "}Wähle Klasse bzw. Kurs und als Zeitraum <b>Aktuelles Schuljahr</b>, dann bei <b>Fehlzeiten pro Schüler*in</b> („pro Stunde“) auf das <b>CSV</b>- oder <b>Excel</b>-Symbol klicken.<br>Der Helfer übernimmt die Datei direkt hierher. Sie landet nicht im Download-Ordner. Er wartet 10 Minuten. Dabei merkt er sich die Anfrage, ab dann holt derselbe Knopf den Bericht ohne diesen Schritt. <span id="fz-wstat"></span> <button class="btn small ghost" id="fz-wab">Abbrechen</button></div>`;
    $("#fz-wab").addEventListener("click",()=>{wuRuf("abbrechen").catch(()=>{});wartenEnde()});
    const start=Date.now();if(wartenTimer)clearInterval(wartenTimer);
    wartenTimer=setInterval(async()=>{
      if(!document.body.contains(box)||Date.now()-start>10*6e4){wartenEnde();return}
      let r;try{r=await wuRuf("abholen")}catch{return}
      if(!r.ok){wartenEnde();g.hidden=false;g.textContent=r.fehler||"Abholen hat nicht geklappt.";return}
      if(r.hinweis==="pdf"){const w=$("#fz-wstat");if(w)w.innerHTML="<b>Das war die PDF. Bitte das CSV- oder Excel-Symbol nehmen.</b>";return}
      if(r.fertig){wartenEnde();const buf=davBuf(r.daten);F.antwortNeu=`Antwort von WebUntis: ${r.typ||"ohne Typ"}, ${buf.byteLength} Bytes`;await einlesen(Promise.resolve(buf),"WebUntis über den Helfer","");return}
      if(!r.wartet)wartenEnde();
    },1500);
  }catch(e){g.hidden=false;g.textContent=e.message||String(e)}
}
/* ---------- IServ-Klassenbuch über den Helfer (ab 0.25) ---------- */
let kbDateien=[];
async function holenIServ(){
  const g=$("#fz-guard");g.hidden=true;
  try{const a=await kbRuf("warten",{host:iservHost()});if(!a.ok)throw new Error(a.fehler||"Der Helfer antwortet nicht.");
    kbDateien=[];const box=$("#fz-lernen");
    box.innerHTML=`<div class="fz-warn"><b>${a.geoeffnet?"Das IServ-Klassenbuch ist in einem neuen Tab geöffnet.":"Öffne jetzt in IServ das Modul Klassenbuch."}</b> Dort <b>Statistik › Abwesenheiten</b> wählen, oben Klasse bzw. Gruppe und als Zeitraum das ganze Schuljahr einstellen, dann rechts über der Liste auf das Download-Symbol und <b>Excel</b> oder <b>CSV</b> klicken. Exportierst du je Kind eine Datei, einfach alle nacheinander (oder alle angehakt) exportieren. Vermerke gehen genauso: Statistik › Vermerke › Download.<br>Der Helfer übernimmt die Dateien direkt hierher, sie landen nicht im Download-Ordner. Er wartet 10 Minuten. <span id="fz-wstat"></span> <button class="btn small ghost" id="fz-wab">Fertig</button></div>`;
    $("#fz-wab").addEventListener("click",()=>{kbRuf("abbrechen").catch(()=>{});wartenEnde()});
    const start=Date.now();if(wartenTimer)clearInterval(wartenTimer);
    wartenTimer=setInterval(async()=>{
      if(!document.body.contains(box)||Date.now()-start>30*6e4){kbRuf("abbrechen").catch(()=>{});wartenEnde();return}
      let r;try{r=await kbRuf("abholen")}catch{return}
      if(!r.ok){const w=$("#fz-wstat");if(w)w.innerHTML="<b>"+esc(r.fehler||"Abholen hat nicht geklappt.")+"</b>";if(!r.wartet&&wartenTimer){clearInterval(wartenTimer);wartenTimer=null}return}
      if(r.fertig&&r.dateien&&r.dateien.length){
        for(const d of r.dateien)kbDateien.push({buf:Promise.resolve(davBuf(d.daten)),name:d.name||""});
        const w=$("#fz-wstat");if(w)w.innerHTML=`<b>${kbDateien.length} ${kbDateien.length===1?"Datei":"Dateien"} übernommen.</b> Weitere exportieren oder „Fertig“.`;
        await einlesen(kbDateien.slice(),"IServ-Klassenbuch über den Helfer","");
        const w2=$("#fz-wstat");if(w2)w2.innerHTML=`<b>${kbDateien.length} ${kbDateien.length===1?"Datei":"Dateien"} übernommen.</b> Weitere exportieren oder „Fertig“.`;return}
      if(!r.wartet)wartenEnde();
    },1500);
  }catch(e){g.hidden=false;g.textContent=e.message||String(e)}
}

/* ---------- Summen in die Akten (Bereich Termine, je Kind eine Zeile, nach Bestätigung) ---------- */
// Ganze Fehltage je Kind (Pauls Regel). IServ liefert sie als Spalte „Fehltage“. Ohne diese Spalte (WebUntis) gilt ein Tag als ganz,
// wenn das Kind an dem Tag so viele Stunden fehlt wie das Kind mit den meisten Fehlstunden an diesem Tag (mindestens 4).
function ganzeTage(zeilen){
  const pro=new Map();for(const z of zeilen){if(!pro.has(z.k))pro.set(z.k,[]);pro.get(z.k).push(z)}
  const tagStd=new Map();for(const z of zeilen)if(!z.verspaetung){const key=z.k+"|"+z.iso;tagStd.set(key,(tagStd.get(key)||0)+z.std)}
  const tagMax=new Map();for(const [key,n] of tagStd){const iso=key.split("|")[1];tagMax.set(iso,Math.max(tagMax.get(iso)||0,n))}
  const out=new Map();
  for(const [k,l] of pro){
    const mitFt=l.some(z=>z.ft!=null);const tage={unentschuldigt:0,entschuldigt:0,offen:0};
    if(mitFt)for(const z of l)tage[z.status]+=(z.ft||0);
    else{const proTag=new Map();for(const z of l)if(!z.verspaetung){if(!proTag.has(z.iso))proTag.set(z.iso,{std:0,st:{}});const t=proTag.get(z.iso);t.std+=z.std;t.st[z.status]=(t.st[z.status]||0)+z.std}
      for(const [iso,t] of proTag){const max=tagMax.get(iso)||0;if(max>=4&&t.std>=max){const st=Object.entries(t.st).sort((a,b)=>b[1]-a[1])[0][0];tage[st]++}}}
    out.set(k,tage)}
  return out;
}
function aktenSummen(){
  const pro=new Map();
  for(const z of F.zeilen){if(!pro.has(z.k))pro.set(z.k,[]);pro.get(z.k).push(z)}
  const g=ordner.gruppen.find(x=>x.id===F.gid);const daten=F.zeilen.map(z=>z.iso).sort();
  const von=F.datenVon||daten[0],bis=F.stand||heuteISO();const out=[];
  const tageAlle=ganzeTage(F.zeilen);
  for(const [k,l] of pro){
    const tage=tageAlle.get(k)||{unentschuldigt:0,entschuldigt:0,offen:0};
    const ganz=tage.unentschuldigt+tage.entschuldigt+tage.offen;if(!ganz)continue;
    const det=Object.entries(tage).filter(x=>x[1]).map(x=>`${x[0]} ${fmt(x[1])}`);
    const inhalt=`Fehlzeiten-Stand ${datumDE(bis)} (seit ${datumDE(von)}): ${fmt(ganz)} ${ganz===1?"ganzer Fehltag":"ganze Fehltage"}${det.length?" ("+det.join(", ")+")":""}`;
    const hk=F.herkunft||F.quelle||"";const zeile=`- ${bis} | Beleg | ${inhalt} | Quelle: ${/iserv/i.test(hk)?"IServ-Klassenbuch":/webuntis/i.test(hk)?"WebUntis":"Fehlzeiten-Export"} (Startseite, Fehlzeiten) | bestätigt`;
    const akte=g&&g.akten.find(a=>a.kuerzel===k);const schon=akte&&akte.text.includes(`| ${inhalt} |`);
    out.push({k,zeile,inhalt,akte:!!akte,schon});
  }
  return out.sort((a,b)=>a.k.localeCompare(b.k,"de",{numeric:true}));
}
function aktenVorschau(){
  const box=$("#fz-akte");if(!box)return;const l=aktenSummen();const neu=l.filter(x=>x.akte&&!x.schon);
  box.innerHTML=`<div class="fz-warn" style="border-left-color:var(--accent);background:transparent;border:1px solid var(--line);border-left-width:4px"><b>In die Akten übernehmen (Bereich Termine)</b><br>Je Kind eine Zeile mit der Zahl der ganzen Fehltage (einzelne Stunden und Verspätungen zählen nicht), keine Daten und keine Gründe. Kinder ohne ganzen Fehltag bekommen keine Zeile.${F.neu?" Der Stand ist noch nicht gespeichert; die Akten-Zeile entsteht trotzdem aus den gelesenen Zahlen.":""}
    <ul>${l.map(x=>`<li><span class="k" style="font-family:var(--f-mono);font-weight:600">${esc(x.k)}</span> ${esc(x.inhalt)}${!x.akte?" <i>(keine Akte, wird übersprungen)</i>":x.schon?" <i>(steht schon in der Akte)</i>":""}</li>`).join("")}</ul>
    <div class="fz-ja"><button class="btn small primary" id="fz-akte-ok"${neu.length?"":" disabled"}>${neu.length} ${neu.length===1?"Akte":"Akten"} ergänzen</button><button class="btn small ghost" id="fz-akte-ab">Abbrechen</button></div></div>`;
  $("#fz-akte-ab").addEventListener("click",()=>{box.innerHTML=""});
  $("#fz-akte-ok").addEventListener("click",async()=>{const g=$("#fz-guard");
    try{const sd=await sdSchreib();const gd=await (await sd.getDirectoryHandle("lerngruppen")).getDirectoryHandle(F.gid);let n=0;
      for(const x of neu){const fh=await gd.getFileHandle(x.k+".md");let t=await (await fh.getFile()).text();if(t.includes(`| ${x.inhalt} |`))continue;
        t=abschnittErgaenzen(t,"Termine",x.zeile);const w=await fh.createWritable();await w.write(t);await w.close();n++}
      await ordnerLesen(ordnerHandle);renderOrdner();box.innerHTML="";zeichnen(`${n} ${n===1?"Akte":"Akten"} ergänzt (Bereich Termine).`)}
    catch(e){g.hidden=false;g.textContent=(e&&e.message)||"Eintragen hat nicht geklappt."}});
}
/* ---------- Vermerke (IServ-Klassenbuch) in die Akten ---------- */
function vermerkeFuer(erg,gid){
  return (erg.vermerke||[]).map(v=>{const t=v.treffer.find(x=>x.gruppe===gid);if(!t)return null;const text=textPseudo(v.text),art=textPseudo(v.art);
    return {k:t.kuerzel,iso:v.iso,art,text,fach:v.fach||"",wertung:v.wertung||"",verdacht:nameRest(text),an:true}}).filter(Boolean)
    .sort((a,b)=>a.k.localeCompare(b.k,"de",{numeric:true})||a.iso.localeCompare(b.iso));
}
const vInhalt=v=>{const t=!v.art?v.text:!v.text||v.text.toLowerCase().includes(v.art.toLowerCase())?(v.text||v.art):`${v.art}: ${v.text}`;return v.fach?`${v.fach} – ${t}`:t};
function vermerkZeilen(modus){
  const an=(F.vermerke||[]).filter(v=>v.an&&vInhalt(v));const out=[];
  if(modus==="einzeln"){for(const v of an)out.push({k:v.k,inhalt:`Vermerk im Klassenbuch${v.wertung?" ("+v.wertung+")":""}: ${vInhalt(v)}`,datum:v.iso});return out}
  const pro=new Map();for(const v of an){if(!pro.has(v.k))pro.set(v.k,[]);pro.get(v.k).push(v)}
  for(const [k,l] of pro){const zaehl=new Map();for(const v of l){const x=vInhalt(v);zaehl.set(x,(zaehl.get(x)||0)+1)}
    const d=l.map(v=>v.iso).sort();
    const wz=["negativ","neutral","positiv"].map(w=>[w,l.filter(v=>v.wertung===w).length]).filter(x=>x[1]);
    const kopfW=`${l.length} ${l.length===1?"Vermerk":"Vermerke"}${wz.length?" ("+wz.map(([w,n])=>`${n} ${w}`).join(", ")+")":""}`;
    out.push({k,datum:heuteISO(),inhalt:`${kopfW} im Klassenbuch ${d[0]===d[d.length-1]?datumDE(d[0]):datumDE(d[0])+"–"+datumDE(d[d.length-1])}: ${[...zaehl].map(([x,n])=>n>1?`${x} (${n}×)`:x).join("; ")}`})}
  return out;
}
function vermerkeHTML(){
  const V=F.vermerke;if(!V||!V.length)return "";const modus=store.get("fz-vermerk-modus","zusammen");
  const pro=new Map();V.forEach((v,i)=>{if(!pro.has(v.k))pro.set(v.k,[]);pro.get(v.k).push([v,i])});
  const verd=V.filter(v=>v.an&&v.verdacht).length;
  return `<div class="fz-vm"><h4 style="margin:14px 0 4px">Vermerke aus dem Klassenbuch (${V.length})</h4>
    <p class="note" style="margin:0 0 6px">Namen in den Texten sind schon durch Kürzel ersetzt. Du kannst jeden Text noch ändern oder abwählen. Das Fach steht vorn; Lehrkräfte und Stunden werden nicht übernommen.</p>
    ${verd?`<div class="fz-warn"><b>${verd===1?"1 Text enthält":verd+" Texte enthalten"} vielleicht noch einen Namen</b> (gelb markiert). Bitte prüfen und ändern, bevor du sie übernimmst.</div>`:""}
    <div class="fz-tab-wrap"><table class="fz-tab"><thead><tr><th></th><th>Kürzel</th><th>Datum</th><th>Vermerk</th></tr></thead><tbody>${[...pro].map(([k,l])=>l.map(([v,i],j)=>`<tr><td><input type="checkbox" data-vm-an="${i}"${v.an?" checked":""} aria-label="übernehmen"></td><td>${j?"":`<span class="k">${esc(k)}</span>`}</td><td class="z" style="text-align:left">${datumDE(v.iso)}${v.wertung?`<div class="nm">${esc(v.wertung)}</div>`:""}</td><td><input type="text" data-vm-t="${i}" value="${esc(vInhalt(v))}" style="width:100%;${v.verdacht?"outline:2px solid var(--warn)":""}"></td></tr>`).join("")).join("")}</tbody></table></div>
    <div class="fz-ja" style="margin-top:6px"><label class="r-skala"><input type="radio" name="fz-vm-modus" value="zusammen"${modus!=="einzeln"?" checked":""}> je Kind eine Zeile (mit Anzahl)</label><label class="r-skala"><input type="radio" name="fz-vm-modus" value="einzeln"${modus==="einzeln"?" checked":""}> jeder Vermerk eine Zeile</label>
    <button class="btn small primary" id="fz-vm-ok">Ausgewählte in die Akten</button></div>
    <p class="note">Ziel: Bereich „Arbeits- und Sozialverhalten“ der Akte, als Beleg mit Quelle IServ-Klassenbuch. Was schon in der Akte steht, wird nicht doppelt geschrieben.</p></div>`;
}
function vermerkeVerdrahten(){
  const slot=$("#panel-slot");if(!slot||!F.vermerke)return;
  slot.querySelectorAll("[data-vm-an]").forEach(c=>c.addEventListener("change",()=>{F.vermerke[+c.dataset.vmAn].an=c.checked}));
  slot.querySelectorAll("[data-vm-t]").forEach(c=>c.addEventListener("input",()=>{const v=F.vermerke[+c.dataset.vmT];v.art="";v.fach="";v.text=c.value.trim();v.verdacht=nameRest(v.text);c.style.outline=v.verdacht?"2px solid var(--warn)":""}));
  slot.querySelectorAll('[name="fz-vm-modus"]').forEach(r=>r.addEventListener("change",()=>store.set("fz-vermerk-modus",r.value)));
  const ok=$("#fz-vm-ok");if(ok)ok.addEventListener("click",vermerkeSchreiben);
}
async function vermerkeSchreiben(){
  const g=$("#fz-guard");g.hidden=true;const modus=store.get("fz-vermerk-modus","zusammen");const l=vermerkZeilen(modus);
  if(!l.length){$("#fz-toast").textContent="Kein Vermerk ausgewählt.";return}
  try{const sd=await sdSchreib();const gd=await (await sd.getDirectoryHandle("lerngruppen")).getDirectoryHandle(F.gid);let n=0,ohne=0;const akten=new Set();
    for(const x of l){let fh;try{fh=await gd.getFileHandle(x.k+".md")}catch{ohne++;continue}
      let t=await (await fh.getFile()).text();if(t.includes(`| ${x.inhalt} |`))continue;
      t=abschnittErgaenzen(t,"Arbeits- und Sozialverhalten",`- ${x.datum} | Beleg | ${x.inhalt} | Quelle: IServ-Klassenbuch (Startseite) | bestätigt`);
      const w=await fh.createWritable();await w.write(t);await w.close();n++;akten.add(x.k)}
    await ordnerLesen(ordnerHandle);renderOrdner();F.vermerke=null;
    zeichnen(`${n} ${n===1?"Eintrag":"Einträge"} in ${akten.size} ${akten.size===1?"Akte":"Akten"} geschrieben (Arbeits- und Sozialverhalten).${ohne?` ${ohne} ohne Akte übersprungen.`:""}`)}
  catch(e){g.hidden=false;g.textContent=(e&&e.message)||"Eintragen hat nicht geklappt."}
}
async function speichern(){
  const g=$("#fz-guard");g.hidden=true;
  try{await standSpeichern(F.gid,F.zeilen,(F.herkunft&&!(F.quelle||"").includes(F.herkunft)?F.herkunft+", ":"")+F.quelle,F.zeitraum);F.neu=false;F.roh=null;F.fehlend=null;F.ohne=0;F.stand=heuteISO();await seitenleiste();if(window.saErkennung&&saErkennung.fzNeu)saErkennung.fzNeu(F.gid);
    if(store.get("fz-zurueck-konf","")===F.gid&&typeof gruppeZeigen==="function"){store.set("fz-zurueck-konf","");return gruppeZeigen(F.gid,"konferenz")}zeichnen("Gespeichert (nur Kürzel). Die Ampel steht jetzt im Reiter „Fehlzeiten“ der Lerngruppe.")}
  catch(e){g.hidden=false;g.textContent=e.message||"Speichern hat nicht geklappt."}
}
function informiertFragen(k){
  const box=document.querySelector(`[data-ja="${CSS.escape(k)}"]`);if(!box)return;const x=(F.ampel||[]).find(a=>a.k===k);
  box.hidden=false;box.innerHTML=`<label class="r-skala">am <input type="date" value="${heuteISO()}" max="${heuteISO()}"></label><button class="btn small primary">In die Akte</button><button class="btn small ghost">Abbrechen</button>`;
  const [ein]=box.querySelectorAll("input"),[ok,ab]=box.querySelectorAll("button");
  ab.addEventListener("click",()=>{box.hidden=true;box.innerHTML=""});
  ok.addEventListener("click",async()=>{const d=ein.value||heuteISO();
    const bis=F.zeilen.filter(z=>z.k===k&&z.status==="unentschuldigt"&&(!z.verspaetung||regeln().verspaetung)&&(!x.seit||z.iso>x.seit)&&z.iso<=d).reduce((s,z)=>s+z.std,0);
    try{const sd=await sdSchreib();const gd=await (await sd.getDirectoryHandle("lerngruppen")).getDirectoryHandle(F.gid);const fh=await gd.getFileHandle(k+".md");
      let t=await (await fh.getFile()).text();t=abschnittErgaenzen(t,"Termine",`- ${d} | Beleg | Eltern über Fehlzeiten informiert (unentschuldigt bis dahin: ${fmt(bis)} Std.) | Quelle: Lehrkraft (Startseite, Fehlzeiten-Ampel) | bestätigt`);
      const w=await fh.createWritable();await w.write(t);await w.close();
      await ordnerLesen(ordnerHandle);renderOrdner();zeichnen(`${k}: Benachrichtigung vom ${datumDE(d)} in der Akte vermerkt. Die Schwelle zählt ab jetzt neu.`)}
    catch(e){const g=$("#fz-guard");g.hidden=false;g.textContent=(e&&e.message)||"Eintragen hat nicht geklappt."}});
}
function anClaude(){
  const a=F.ampel||[];const r=regeln();
  const z=x=>`${x.k}: unentschuldigt ${fmt(x.unent)} Std.${x.seit?" seit "+x.seit:""}${x.nachRegel?` (in WebUntis ${fmt(x.wuUnent)}, davon ${fmt(x.nachRegel)} nach meiner Regel entschuldigt)`:""}, offen ${fmt(x.offenStd)} Std.${x.ueberStd?" (davon "+fmt(x.ueberStd)+" Frist abgelaufen)":""}, entschuldigt ${fmt(x.ent)} Std., Verspätungen ${x.versp}`;
  const rot=a.filter(x=>x.farbe==="rot"),gelb=a.filter(x=>x.farbe==="gelb");
  oeffne({id:"fehlzeiten-ampel",titel:"Fehlzeiten mit KI abgleichen",typ:"claude",plugin:true,felder:[],auftrag:
`Fehlzeiten abgleichen (verwaltungsassistent), Lerngruppe ${F.gid}, Stand ${F.stand||heuteISO()}${F.neu?" (noch nicht gespeichert)":""}.
Datei (nur Kürzel): ${sdPfad("ausgaben/fehlzeiten/"+DATEI(F.gid))}
Ampel der Startseite nach den Regeln aus meinem Profil (Eltern ab ${fmt(r.schwelle)} unentsch. Std., Frist ${r.frist} ${r.einheit==="kalendertage"?"Kalendertage":"Schultage"}):
Rot (Eltern informieren):
${rot.map(z).join("\n")||"(niemand)"}
Gelb (Entschuldigung fällig oder Schwelle droht):
${gelb.map(z).join("\n")||"(niemand)"}
Bitte prüfe die Auswertung und sag mir, was als Nächstes zu tun ist. Entwürfe für Elternbriefe nur nach Rückfrage.`});
}

window.saFehlzeiten={zeigen,
  /* Bausteine für andere WebUntis-Ansichten (wu-mehr.js, stoff.js, kursliste.js, ab 0.65) */
  hilfe:{host:wuHostFest,quelleGemerkt,quelleMerken,kursVorschlag,kursText,klasseAus,verarbeiten,kursBericht,trennZeilen,textPseudo,namenWoerterLaden,alleNamen,norm,tokenKey,ohneAkzent},
  /* Für „Als Nächstes“: was in WebUntis bald abläuft und welche Krankmeldungen dort noch fehlen (nur Kürzel, aus dem gespeicherten Stand) */
  fristen:async gid=>{const s=await standLesen(gid);if(!s)return null;const r=regeln();return {stand:s.stand,frist:fristListe(s.zeilen,r,heuteISO()).filter(x=>x.noch<=5),krank:r.iserv?krankOffen(s.zeilen).filter(x=>!x.teil):[]}},aktualisieren:()=>seitenleiste().catch(()=>{}),
  /* Einzelzeilen (nur Kürzel) für die Monatsgrafik der Schülerfolie (folie.js, ab 0.51) */
  zeilen:async gid=>{const s=await standLesen(gid);return s?{stand:s.stand,quelle:s.quelle,zeilen:s.zeilen.map(z=>({k:z.k,iso:z.iso,std:z.std,min:z.min||0,status:z.status,verspaetung:!!z.verspaetung}))}:null},
  /* ganze Fehltage je Kürzel aus dem gespeicherten Stand (für die Konferenz-Mappe) */
  tage:async gid=>{const s=await standLesen(gid);if(!s)return null;const stunden=new Map();for(const z of s.zeilen){const x=stunden.get(z.k)||{std:0,unent:0,versp:0};if(z.verspaetung)x.versp++;else{x.std+=z.std;if(z.status==="unentschuldigt")x.unent+=z.std}stunden.set(z.k,x)}
    return {stand:s.stand,quelle:s.quelle,tage:istKurs(s.quelle)?null:ganzeTage(s.zeilen),stunden}},_test:{krankDeckt,nachRegeln,fristErkennen,fristListe,krankOffen,krankOhneFehlzeit,standSpeichern,standLesen,klasseAus,kursVorschlag,kursBericht,holen,pdfZeilen,nameAusDatei,textPseudo,namenWoerterLaden,vermerkeFuer,aktenSummen:()=>aktenSummen(),setF:x=>{F=x},getF:()=>F||{},tabelleLesen,verarbeiten,ampel,regeln,fristEnde,datumISO,pseudoZeilen,cfbStream,biffZeilen}};
})();
