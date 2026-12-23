/* schulassistenz · Konferenz-Mappe (Startseite, ab Helfer 0.40)
   Gehört zum Plugin und wird bei Updates ersetzt. Wird nach ansicht.js geladen und nutzt Funktionen der Startseite
   (ordner, sdRoot, sdSchreib, schreibe, lies, namenLesen, store, esc, $, oeffne, sdPfad, heuteISO, datumDE).

   Ablauf: In LEB-online druckt die Lehrkraft selbst die Berichte als PDF (Klassenbewertungen › Berichte:
   „Lernstandskontrolle“ für alle Schüler und „Niveaustufen“) und zieht sie hier hinein. Ab 0.46 zusätzlich: der Sammler in
   leb-zusatz.js (Klassenbewertungen › Schüler) legt Formulardaten, Zeugnisnoten und Excel-Kurse in saLebKonf ab, siehe
   lebUebernehmen(). Ab 0.50 holt der Sammler auch die beiden PDFs (chrome.storage.local saLebPdf, lebPdfHolen() liest
   sie ein und löscht sie). Die PDFs werden nur in diesem Fenster gelesen. Oben steht ein Quellen-Check („Sind alle Daten da?“).
   Behalten werden je Kind (Name → Kürzel über die Kürzelliste der Lerngruppe): Einzelnoten mit Fach, Leistungsart,
   Datum, Gewichtung (ohne Bezeichnung) und die Kurse E/G in D, M, E, NW (aktuell und nächstes Halbjahr).
   Daraus: Fachschnitt (mündlich/fachspezifisch 60 %, schriftlich 40 %, änderbar unter konferenz.muendlich in
   meine-einstellungen.js), Abschlussprognose nach AVO-Sek I mit Begründung (Regeln aus werkzeuge/avo-regeln.js)
   und die ganzen Fehltage aus der Fehlzeiten-Ampel.
   Gespeichert wird <Schülerdaten>/ausgaben/konferenz/konferenz-<gruppe>.json und .tsv (nur Kürzel); die .tsv liest
   der Skill zeugnis-vorbereiten für die Tischvorlage. Namen, Bezeichnungen der Leistungsüberprüfungen und
   Dateinamen werden nicht gespeichert. Anfangs aus (Schalter im Reiter „Konferenz“ der Lerngruppe). */
(function(){
"use strict";

/* ---------- Text und Namen ---------- */
const norm=s=>String(s??"").normalize("NFKC").toLowerCase().replace(/[­​-‍﻿]/g,"").replace(/[‐-―−]/g,"-").replace(/\s+/g," ").trim();
const ohneAkzent=s=>String(s).normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/ß/g,"ss").replace(/æ/g,"ae").replace(/ø/g,"o").replace(/ł/g,"l");
const woerter=s=>ohneAkzent(norm(s)).replace(/\.{2,}|…/g," … ").split(/[\s,;()\-]+/).filter(Boolean);

/* Ordnet einen Namen aus dem PDF („Nachname, Vorname“, „Vorname Nachname“, auch abgeschnitten mit „...“) einem Kürzel zu.
   namen: {Kürzel: {vor, nach}}. Liefert das Kürzel oder "" (kein oder kein eindeutiger Treffer). */
function zuordnen(roh,namen){
  const w=woerter(roh);const gekuerzt=w.includes("…");const t=w.filter(x=>x!=="…");if(!t.length)return "";
  const letztes=t[t.length-1];
  const hat=x=>t.includes(x)||(gekuerzt&&letztes.length>=1&&x.startsWith(letztes));
  const treffer=[],voll=[];
  for(const [k,n] of Object.entries(namen||{})){
    const v=woerter(n.vor),na=woerter(n.nach);if(!v.length||!na.length)continue;
    if(!na.every(hat)||!hat(v[0]))continue;
    treffer.push(k);if(v.every(x=>t.includes(x))&&na.every(x=>t.includes(x)))voll.push(k);
  }
  if(treffer.length===1)return treffer[0];
  if(voll.length===1)return voll[0];
  return "";
}

/* ---------- PDF lesen ---------- */
async function pdfLib(){
  if(!window.pdfjsLib)await new Promise((ok,f)=>{const s=document.createElement("script");s.src="../lib/pdf.min.js";s.onload=ok;s.onerror=()=>f(new Error("Der PDF-Leser des Helfers fehlt. Bitte den Helfer aktualisieren."));document.head.appendChild(s)});
  pdfjsLib.GlobalWorkerOptions.workerSrc="../lib/pdf.worker.min.js";return pdfjsLib}
/* Seiten als Zeilen: [{seite, y, i:[{t,x,w}], txt}] von oben nach unten */
async function pdfZeilen(buf){
  const lib=await pdfLib();const pdf=await lib.getDocument({data:new Uint8Array(buf).slice(),isEvalSupported:false}).promise;const out=[];
  for(let p=1;p<=pdf.numPages;p++){
    const tc=await (await pdf.getPage(p)).getTextContent();
    const items=tc.items.filter(i=>i.str&&i.str.trim()).map(i=>({t:i.str.trim(),x:i.transform[4],w:i.width||0,y:i.transform[5]}));
    const zeilen=[];for(const it of items){const z=zeilen.find(z=>Math.abs(z.y-it.y)<2.5);if(z)z.i.push(it);else zeilen.push({seite:p,y:it.y,i:[it]})}
    zeilen.sort((a,b)=>b.y-a.y);for(const z of zeilen){z.i.sort((a,b)=>a.x-b.x);z.txt=z.i.map(i=>i.t).join(" ").replace(/\s+/g," ").trim();out.push(z)}
  }
  return out;
}
function artVon(zeilen){
  const alle=zeilen.map(z=>z.txt).join("\n");
  if(/Aktuell/.test(alle)&&/N(ä|ae)\.?\s*Hj/.test(alle)&&/\bDE\b/.test(alle)&&/\bMA\b/.test(alle))return "niveau";
  if(/Sch(ü|ue)ler des Kurses/.test(alle))return "kursliste";
  if(/Gewichtung/.test(alle)&&/(m(ü|ue)ndlich|schriftlich)/i.test(alle)&&/\d+-fach/.test(alle))return "lernstand";
  return "";
}

/* Berichtswesen › Kursliste (PDF, ein Kurs je Seite/Abschnitt): „Schüler des Kurses 10 - Mathematik“, „Kurslehrer: Nachname, Vorname“,
   „Schuljahr 2026 / 2027“, Zeilen „n | Nachname, Vorname | Klasse“. Ob E- oder G-Kurs steht nicht drin: das stellt die Lehrkraft je Kurs ein. */
function kurslisteLesen(zeilen){
  const kurse=[];let kurs=null,sj="";
  for(const z of zeilen){const t=z.txt;
    const sjm=t.match(/Schuljahr\s*(\d{4})\s*\/\s*(\d{4})/);if(sjm)sj=sjm[1]+"/"+sjm[2];
    const ti=t.match(/Sch(?:ü|ue)ler des Kurses\s+(.+)$/);if(ti){kurs={titel:ti[1].trim(),lehrer:"",kinder:[]};kurse.push(kurs);continue}
    const le=t.match(/Kurslehrer(?:in)?:\s*(.+?)(?:\s+Schuljahr.*)?$/);if(le&&kurs){kurs.lehrer=le[1].trim();continue}
    const r=t.match(/^(\d{1,3})\s+(.+?,.+?)\s+(\d{1,2}\s?[a-zA-Z]{1,2})$/);if(r&&kurs)kurs.kinder.push({roh:r[2],klasse:r[3].replace(/\s/g,"")});
  }
  for(const k of kurse){const f=(k.titel.split(/\s+-\s+/).pop()||k.titel).trim();k.fach=f;k.s=Object.keys(KURS_FACH).find(x=>fachKey(f)===fachKey(KURS_FACH[x]))||"";k.sj=sj}
  return kurse;
}
/* Kursliste der Lerngruppe (nur in diesem Browser: Lehrkraft-Namen, Kürzel) und E/G je Kurs (für alle Lerngruppen) */
const KL=gid=>"konf-kursliste:"+gid;
function kurslisteVon(gid){return store.get(KL(gid),null)}
function kursNiveau(){return store.get("konf-kursniveau",{})}
function kurseAusListe(k){const l=kurslisteVon(K.gid);const o={};if(!l)return o;const nv=kursNiveau();
  for(const c of l.kurse){if(!c.s||!(l.mitglieder[c.id]||[]).includes(k))continue;const a=nv[c.id];o[c.s]={a:a||"",lehrer:c.lehrer,id:c.id}}
  return o}

/* Lernstandskontrolle: je Kind Fach-Abschnitte mit Zeilen „mündlich/ fachspezifisch …“ bzw. „schriftlich …“ (Kopf mit Gewichtung, Note)
   und Datenzeilen „<Bezeichnung> (TT.MM.JJJJ) n-fach [Note]“. Der Name steht in der Zeile vor „(… der Schülerin / des Schülers)“. */
function lernstandLesen(zeilen){
  const kinder=[];let kind=null,fach="",art="",noteX=null,vorige=null;
  const istKopf=z=>/Gewichtung/.test(z.txt)&&/^(m(ü|ue)ndlich|schriftlich)/i.test(z.txt);
  const istDaten=z=>/\(\d{2}\.\d{2}\.\d{4}\)/.test(z.txt)&&/\d+-fach/.test(z.txt);
  for(let n=0;n<zeilen.length;n++){
    const z=zeilen[n];
    if(/Sch(ü|ue)lerin\s*\/\s*des\s+Sch(ü|ue)lers/i.test(z.txt)){
      const name=vorige&&vorige.seite===z.seite?vorige.txt:"";
      if(!kind||kind.roh!==name){kind={roh:name,noten:[]};kinder.push(kind);fach="";art=""}
      vorige=z;continue}
    if(istKopf(z)){
      art=/^schriftlich/i.test(z.txt)?"s":"m";
      const nt=z.i.find(i=>/^Note$/i.test(i.t));noteX=nt?nt.x+nt.w/2:null;
      if(vorige&&vorige.seite===z.seite&&!istKopf(vorige)&&!istDaten(vorige)&&!/Sch(ü|ue)lerin/i.test(vorige.txt))fach=vorige.txt;
      vorige=z;continue}
    if(istDaten(z)&&kind&&fach&&art){
      const d=z.txt.match(/\((\d{2})\.(\d{2})\.(\d{4})\)/);const g=z.txt.match(/(\d+)-fach/);
      let note=null;for(const it of z.i){if(!/^[1-6]$/.test(it.t))continue;const mx=it.x+it.w/2;if(noteX==null||Math.abs(mx-noteX)<25)note=+it.t}
      const bez=z.txt.slice(0,z.txt.indexOf(d[0])).replace(/\s+/g," ").trim();
      kind.noten.push({fach,art,datum:`${d[3]}-${d[2]}-${d[1]}`,gewicht:+g[1],note,bez});
    }
    vorige=z;
  }
  const klasse=(zeilen.map(z=>z.txt.match(/Klasse:?\s*(\d{1,2}[a-z]?)\b/i)).find(Boolean)||[])[1]||"";
  return {kinder:kinder.filter(k=>k.noten.length||k.roh),klasse};
}

/* Niveaustufen: Kopf „DE MA EN NW E G“, darunter „Aktuell Nä. Hj“ je Fach; Zeilen „n. Nachname, Vorname  E E G G …“. */
const NIV={DE:"D",MA:"M",EN:"E",NW:"NW"};
function niveauLesen(zeilen){
  const kinder=[];let spalten=null;
  for(const z of zeilen){
    const fk=z.i.filter(i=>NIV[i.t]);
    if(fk.length>=2&&!spalten){spalten={faecher:fk.map(i=>({k:NIV[i.t],m:i.x+i.w/2})),sub:null};continue}
    if(spalten&&!spalten.sub&&/Aktuell/.test(z.txt)){
      // Teilstücke „Aktuell“ / „Nä.“ (auch „Nä. Hj“ oder „Nä.Hj“) als Spaltenmitten, je Fach ein Paar von links nach rechts
      const st=[];for(const i of z.i){if(/^Aktuell/.test(i.t))st.push({a:"a",m:i.x+Math.min(i.w,30)/2});else if(/^N(ä|ae)\.?/.test(i.t))st.push({a:"n",m:i.x+Math.min(i.w,30)/2})}
      const paare=[];for(let j=0;j+1<st.length;j++)if(st[j].a==="a"&&st[j+1].a==="n"){paare.push([st[j].m,st[j+1].m]);j++}
      const f=spalten.faecher.slice().sort((a,b)=>a.m-b.m);
      spalten.sub=[];f.forEach((x,j)=>{if(paare[j]){spalten.sub.push({k:x.k,a:"a",m:paare[j][0]});spalten.sub.push({k:x.k,a:"n",m:paare[j][1]})}});
      spalten.links=spalten.sub.length?Math.min(...spalten.sub.map(s=>s.m))-20:Infinity;continue}
    if(!spalten||!spalten.sub||!spalten.sub.length)continue;
    const m=z.txt.match(/^(\d+)\.\s*(.*)$/);if(!m)continue;
    const nameTeile=z.i.filter(i=>i.x<spalten.links).map(i=>i.t).join(" ").replace(/^\d+\.\s*/,"").trim();
    const kurse={};
    for(const i of z.i){if(i.x<spalten.links||!/^[EG]$/.test(i.t))continue;const mx=i.x+i.w/2;let best=null,bd=1e9;for(const s of spalten.sub){const d=Math.abs(s.m-mx);if(d<bd){bd=d;best=s}}
      if(best&&bd<22){kurse[best.k]=kurse[best.k]||{};kurse[best.k][best.a]=i.t}}
    kinder.push({roh:nameTeile,kurse});
  }
  return {kinder};
}

/* Unbekannter Bericht: Aufbau ohne Namen (Wörter mit großem Anfangsbuchstaben, die nicht bekannt sind, werden unkenntlich) */
const BEKANNT=new Set(("Schuljahr Klasse Halbjahr Fach Fächer Note Noten Gewichtung Punkte Prozent Erreicht Aktuell Summe Gesamt Fehltage Fehlstunden unentschuldigt entschuldigt "+
  "Arbeitsverhalten Sozialverhalten AV SV Bemerkung Bemerkungen Zeugnis Zeugnisart Abschluss Erwarteter Errechneter Klassenlehrer Klassenlehrerin Lehrer Lehrkraft Datum Seite "+
  "Deutsch Englisch Mathematik Naturwissenschaften Gesellschaftslehre Informatik Kunst Musik Sport Werte Normen Religion Arbeit Wirtschaft Technik Französisch Spanisch WPK "+
  "DE MA EN NW GL E G HS RS S1 E-S1 ZL FÖ Niveaustufe Niveaustufen Leistungsübersicht Lernentwicklung Lernstandskontrolle Klassenbewertung Zeugnisausgabe Status Schüler Schülerin").split(" "));
function aufbauText(zeilen){
  const z=[];let seite=0;
  for(const r of zeilen){if(r.seite!==seite){seite=r.seite;z.push(`--- Seite ${seite}`)}
    z.push(Math.round(r.y)+": "+r.i.map(i=>i.t.split(/\s+/).map(w=>BEKANNT.has(w.replace(/[:.,()]/g,""))||!/^\p{Lu}/u.test(w)&&!/\p{L}{2,}/u.test(w.replace(/^\p{Ll}+$/u,""))||/^\p{Ll}/u.test(w)?w:"X".repeat(Math.min(w.length,3))).join(" ")+"@"+Math.round(i.x)).join("  "))}
  return z.slice(0,400).join("\n");
}

/* ---------- Rechnen ---------- */
const FACH=[[/\bwpk?\b|wahlpflicht/i,"WPK"],[/^deutsch/i,"D"],[/^mathe/i,"M"],[/^englisch/i,"E"],[/^(naturwiss|nawi)/i,"NW"],[/^gesellschaft/i,"GL"],[/werte|religion/i,"WN"],[/^sport/i,"SP"],[/^kunst/i,"KU"],[/^musik/i,"MU"],[/^informatik/i,"IN"],[/arbeit|wirtschaft|^awt/i,"AWT"],[/^(wpk|wahlpflicht)|franz(ö|oe)sisch|spanisch/i,"WPK"]];
const fachKey=f=>{for(const [re,k] of FACH)if(re.test(String(f||"").trim()))return k;return ""};
const KURZ={D:"De",M:"Ma",E:"En",NW:"NW",GL:"GL",WN:"WuN",SP:"Sp",KU:"Ku",MU:"Mu",IN:"Inf",AWT:"AWT",WPK:"WPK"};
/* Gewichtung mündlich zu schriftlich. LEB-online rechnet je Fach (und E-/G-Kurs) verschieden und schreibt den Anteil nicht dazu. Er lässt sich aber
   zurückrechnen: Aus Einzelnoten und LEB-Ergebnis der Kinder folgt der Anteil, der die meisten Ergebnisse genau trifft. Gilt ab drei Kindern und wenn
   er bei mindestens 70 % stimmt (Paul 23.12.2026: nach LEB richten). Sonst 60 % mündlich bzw. konferenz.muendlich aus den Einstellungen. */
let GEW=new Map();const KURSVON=new WeakMap();   // KURSVON: Kind → seine Kurse, GEW: „M|E“ bzw. „M“ → Anteil mündlich
const gewKey=f=>fachKey(f)||norm(f);
const anteilStandard=()=>{const v=+(((typeof E!=="undefined"&&E)||{}).konferenz||{}).muendlich;return v>0&&v<100?v/100:0.6};
const niveau=(kind,k)=>{const c=((kind&&KURSVON.get(kind))||(kind&&kind.kurse)||{})[k];return c&&c.a||""};
const anteilM=(fach,kind)=>{const k=gewKey(fach),n=niveau(kind,k);return (n&&GEW.get(k+"|"+n))||GEW.get(k)||anteilStandard()};
function gewichteLeb(kinder){
  const pro=new Map(),dazu=(s,x)=>{if(!pro.has(s))pro.set(s,[]);pro.get(s).push(x)};
  for(const kind of Object.values(kinder||{}))for(const x of (kind.leb&&kind.leb.zeugnis)||[]){
    const k=gewKey(x.fach);if(x.schnitt==null||k==="WPK")continue;const l=(kind.noten||[]).filter(n=>n.note!=null&&gewKey(n.fach)===k);if(x.anzahl!=null&&x.anzahl!==l.length)continue;   // andere Noten als LEB: nicht vergleichbar
    const m=schnitt(l.filter(n=>n.art==="m")),s=schnitt(l.filter(n=>n.art==="s"));if(m==null||s==null||Math.abs(m-s)<.3)continue;
    dazu(k,{m,s,d:+x.schnitt});const n=niveau(kind,k);if(n)dazu(k+"|"+n,{m,s,d:+x.schnitt})}
  const out=new Map();for(const [s,l] of pro){let best=null;
    for(let p=20;p<=80;p+=5){const n=l.filter(x=>Math.abs(p/100*x.m+(1-p/100)*x.s-x.d)<=.02).length;if(!best||n>best.n||(n===best.n&&Math.abs(p-60)<Math.abs(best.p-60)))best={p,n}}
    if(l.length>=3&&best.n/l.length>=.7)out.set(s,best.p/100)}
  return out;
}
function gewichteSetzen(K){
  for(const [k,kind] of Object.entries(K.kinder||{}))KURSVON.set(kind,kurseEff(k,kind));GEW=gewichteLeb(K.kinder);
  if(GEW.size&&K.jg){const alle=store.get("leb-gewichte",{})||{};const neu=Object.fromEntries([...GEW].map(([s,a])=>[s,Math.round(a*100)]));   // für die Notenübersicht der eigenen Kurse, nur Prozentwerte
    if(JSON.stringify(alle[K.jg])!==JSON.stringify({...alle[K.jg],...neu}))store.set("leb-gewichte",{...alle,[K.jg]:{...alle[K.jg],...neu}})}
}
/* Anteil mündlich (Prozent), den LEB-online für Fach, Jahrgang und Kurs einer Lerngruppe benutzt; null = nicht bekannt */
function gewichtLerngruppe(gid,text){
  const f=k=>((String(text||"").match(new RegExp("^"+k+":\\s*(.+)$","mi"))||[])[1]||"").trim(),jg=(f("jahrgang").match(/\d+/)||String(gid).match(/^\d{1,2}/)||[])[0],w=(store.get("leb-gewichte",{})||{})[jg];
  if(!w||/wpk|wahlpflicht/i.test(gid+" "+f("kurs")+" "+f("fach")))return null;const k=gewKey(f("fach")),n=((`${f("kurs")} ${String(gid).replace(/[-_]/g," ")}`.match(/(?:^|\s)([eg])(?:[\s-]?kurs)?(?=\s|$)/i)||[])[1]||"").toUpperCase();
  return (n?w[k+"|"+n]:w[k])||null;
}
/* x,5 wird zugunsten des Kindes gerundet (2,5 → 2), alles darüber auf (2,51 → 3) – Pauls Vorgabe 8.12. */
const grenzfall=w=>{if(w==null)return false;const f=w-Math.floor(w);return Math.abs(f-0.5)<=0.15};   // x,35 bis x,65: zum Nachsehen markieren
const rundeKind=w=>Math.min(6,Math.max(1,Math.ceil(w-0.5-1e-9)));
function schnitt(l){const g=l.reduce((s,x)=>s+x.gewicht,0);return g?l.reduce((s,x)=>s+x.note*x.gewicht,0)/g:null}
function fachnoten(noten,kind){
  const pro=new Map();for(const n of noten){if(n.note==null)continue;const f=n.fach;if(!pro.has(f))pro.set(f,[]);pro.get(f).push(n)}
  const out=[];
  for(const [f,l] of pro){const a=anteilM(f,kind),m=schnitt(l.filter(x=>x.art==="m")),s=schnitt(l.filter(x=>x.art==="s"));
    const wert=m!=null&&s!=null?a*m+(1-a)*s:m!=null?m:s;
    out.push({fach:f,k:fachKey(f),wert,note:rundeKind(wert),anzahl:l.length,m,s,quelle:l.every(x=>x.quelle==="zeugnis")?"zeugnis":l.every(x=>x.quelle==="leb")?"leb":""})}
  return out;
}
/* Noten eines Kindes: Einzelnoten aus dem PDF (Lernstandskontrolle) und, vom LEB-Sammler (ab 0.46), Zeugnisnoten bzw. LEB-Ergebnisse.
   Eine eingetragene Zeugnisnote ersetzt die Einzelnoten des Fachs; das LEB-Ergebnis zählt nur für Fächer ohne Einzelnoten. */
function noten(kind){
  const pdf=kind.noten||[];const z=(kind.leb&&kind.leb.zeugnis)||[];if(!z.length)return pdf;
  const key=f=>fachKey(f)==="WPK"?"WPK":fachKey(f)||norm(f);
  const lebBesser=new Set(abgleich(kind).filter(a=>a.besser==="leb"&&a.art==="LEB-Ergebnis").map(a=>key(a.fach)));
  const mitZ=new Set([...z.filter(x=>x.note!=null).map(x=>key(x.fach)),...lebBesser]),hatPdf=new Set(pdf.filter(n=>!lebBesser.has(key(n.fach))).map(n=>key(n.fach)));
  const aus=pdf.filter(n=>!mitZ.has(key(n.fach)));const fertig=new Set();
  for(const x of z){const k=key(x.fach);if(fertig.has(k))continue;
    if(x.note!=null){aus.push({fach:x.fach,art:"m",note:+x.note,gewicht:1,quelle:"zeugnis"});fertig.add(k)}
    else if(x.schnitt!=null&&(lebBesser.has(k)||(!hatPdf.has(k)&&!mitZ.has(k)))){aus.push({fach:x.fach,art:"m",note:+x.schnitt,gewicht:1,quelle:"leb"});fertig.add(k)}}
  return aus;
}
const fmt=x=>x==null?"":x.toFixed(1).replace(".",",");
const jgAus=(...q)=>{for(const x of q){const m=String(x||"").match(/^\D*?(\d{1,2})/);if(m)return +m[1]}return 0};

function prognose(kind,jg,kurse){
  if(!window.saAVO||!(jg===9||jg===10))return null;
  const fn=fachnoten(noten(kind),kind);const grades={},levels={};let wpkName="",wpkFrz=false;
  for(const f of fn)if(f.k&&!grades[f.k]){grades[f.k]=f.note;if(f.k==="WPK"){wpkName=f.fach.replace(/^WPK\s*/i,"");wpkFrz=/franz/i.test(f.fach)}}
  for(const k of ["D","M","E","NW"]){const c=(kurse||kind.kurse||{})[k];if(c&&c.a)levels[k]=c.a}
  if(!fn.length)return {r:null,text:{titel:"keine Noten",gruende:["Noch keine Noten aus LEB-online (PDF Lernstandskontrolle oder Sammler)"]}};
  const fehlKurs=["D","M","E","NW"].filter(k=>!levels[k]);
  if(fehlKurs.length)return {r:null,text:{titel:"keine Prognose",gruende:["Kurs E/G fehlt (in LEB nicht eingetragen, links von Hand nachtragen): "+fehlKurs.map(k=>KURZ[k]).join(", ")]}};
  const r=saAVO.check({jg,stand:"prognose",wpkFrz,wpkName,muendlich:"",grades,levels});
  // „Ohne Note“ nur für Fächer, die das Kind laut LEB hat (Eintrag ohne Note), nicht für alle Fächer der AVO
  const belegt=new Set(noten(kind).map(n=>fachKey(n.fach)).filter(Boolean));
  r.missing=(r.missing||[]).filter(n=>{const s=saAVO.SUBJECTS.find(x=>x.n===n||(x.k==="WPK"&&/WPK|Wahlpflicht|Franz/.test(n)));return s&&belegt.has(s.k)});
  return {r,text:begruendung(r)};
}
const nm=s=>s.fld?`${s.n} (${s.level})`:s.n;
function begruendung(r){
  if(r.incomplete)return {titel:"keine Prognose",gruende:["Es fehlt: "+r.incomplete.join(", ")]};
  const g=[];let titel;
  const {reached,konferenz,schranke}=r;
  if(!schranke.ok){titel="zurzeit kein Abschluss";g.push(`Prüfungsfächer: ${schranke.bad.map(s=>`${s.n} ${s.grade}`).join(", ")}; höchstens eines darf schlechter als 4 sein (§ 1 Abs. 3)`)}
  else if(reached){titel=reached.short+(reached.comp&&reached.comp.c1?" (eine Note eine Stufe unter Soll, unschädlich)":"");g.push(`${reached.name} erreicht (${reached.par})`)}
  else if(konferenz.length){titel=konferenz[konferenz.length-1].short+" nur mit Ausgleich";}
  else titel="zurzeit kein Abschluss";
  for(const L of konferenz)g.push(`${L.short} mit Ausgleich möglich (${L.comp.par||L.par}, Konferenzentscheidung): ${L.comp.text}`);
  const t=r.target;
  if(t&&schranke.ok){
    if(t.structural)g.push(`${t.short}: ${t.structural}`);
    else{const d=(t.rows||[]).filter(x=>x.grade-x.soll>0&&!x.ignored).map(x=>`${nm(x)} ${x.grade} statt ${x.soll}`);
      if(d.length)g.push(`Für ${t.short} fehlt: ${d.join(", ")}`);
      if(t.avg&&!t.avg.ok)g.push(`Für ${t.short}: Schnitt Fächer ohne Kurs ${t.avg.val.toFixed(2).replace(".",",")} (nötig ≤ 3,00)`)}
    if(r.hints.length)g.push(`Eine Notenstufe besser in ${r.hints.map(s=>s.n).join(" oder ")} reicht für ${t.short}`);
  }
  if(r.missing.length)g.push("Ohne Note: "+r.missing.join(", "));
  return {titel,gruende:g};
}

/* ---------- Speicher ---------- */
const DATEI=gid=>`konferenz-${gid}`;
async function laden(gid){
  try{const root=sdRoot();if(!root)return null;const d=await (await root.getDirectoryHandle("ausgaben")).getDirectoryHandle("konferenz");
    const t=await lies(await d.getFileHandle(DATEI(gid)+".json"));return t?JSON.parse(t):null}catch{return null}
}
async function speichern(K){
  const root=await sdSchreib();const a=await root.getDirectoryHandle("ausgaben",{create:true});const d=await a.getDirectoryHandle("konferenz",{create:true});
  const kinder={};for(const [k,v] of Object.entries(K.kinder))kinder[k]=v.noten?{...v,noten:v.noten.map(({bez,...n})=>n)}:v;   // Bezeichnungen nur im Fenster (könnten Namen enthalten)
  const sauber={gid:K.gid,jg:K.jg,stand:K.stand,quellen:K.quellen,kinder,...(K.verlauf?{verlauf:K.verlauf}:{})};   // nur Kürzel, keine Namen
  await schreibe(d,DATEI(K.gid)+".json",JSON.stringify(sauber,null,1));
  await schreibe(d,DATEI(K.gid)+".tsv",await tabelle(K,"tsv"));
}

/* ---------- Zeugnisnoten der Klasse in LEB-online: Wer hat schon eingetragen? (ab 0.65) ----------
   leb-zusatz.js zählt je Fach und Kurs (ohne Namen) und legt den Stand in chrome.storage.local saLebEintrag ab. */
async function eintragStand(gid){
  if(!(window.chrome&&chrome.storage&&chrome.storage.local))return null;
  try{const {saLebEintrag={}}=await chrome.storage.local.get("saLebEintrag");const kl=norm(String(gid).split("-")[0]);
    return Object.values(saLebEintrag||{}).filter(e=>e&&norm(e.klasse)===kl).sort((a,b)=>b.zeit-a.zeit)[0]||null}catch{return null}   // ohne Stand zeigt die Mappe den Weg dorthin
}
const zeitDE=t=>new Date(t).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Berlin"});
function eintragHTML(e,kl){
  if(!e)return "";const fertig=z=>z.da>=z.von&&(z.asv==null||z.asv>=z.von),off=e.zeilen.filter(z=>!fertig(z)),n=e.zeilen.length,voll=!off.length&&!e.ohneWpk;
  const t=z=>`<li>${z.da?"◐":"○"} ${esc(z.fach)}${z.teil?` (${esc(z.teil)})`:""}: ${z.da>=z.von?"Noten vollständig":z.da?`${z.da} von ${z.von} Noten`:"noch keine Note"}${z.asv!=null&&z.asv<z.von?`, AV/SV ${z.asv} von ${z.von}${z.unklar?` (${z.unklar} unklar)`:""}`:""}</li>`;
  return `<details class="kf-hinweis kf-eintrag"${!voll?"":' style="border-left-color:var(--ok,#7fc99a);background:none"'}><summary><b>Zeugnisnoten in LEB-online (${esc(e.halbjahr)}. Halbjahr): ${n-off.length} von ${n} Fächern und Kursen vollständig${voll?" ✓":""}</b> · Stand ${esc(zeitDE(e.zeit))}</summary>
    ${off.length?`<ul class="kf-eintr">${off.map(t).join("")}</ul>`:""}${e.ohneWpk?`<p>Bei ${e.ohneWpk} ${e.ohneWpk===1?"Kind":"Kindern"} war in LEB-online kein Wahlpflichtkurs zu sehen. Dort kann also noch eine Note fehlen.</p>`:""}<p class="note">Neuer Stand: in LEB-online <b>Klassenbewertungen › ${kl} › Schüler</b> öffnen und im Kasten „Zeugnisnoten der Klasse“ auf „Wer hat schon eingetragen?“ klicken. Dort gibt es auch einen Text ohne Kindernamen zum Erinnern.</p></details>`;
}

/* ---------- Zeugnisverlauf: frühere Zeugnisse derselben Kinder und Notensprünge (ab 0.65) ----------
   K.verlauf = {"<Klasse>|<Halbjahr>": {klasse, halbjahr, jg, stand, kinder:{Kürzel:[{fach, note, a}]}}}, nur Kürzel. */
/* LEB-online schreibt Wahlpflichtkurse je nach Bericht anders („Franzö“/„Französisch“, „Sp1“/„Sport 1“, „GL“/„GL - Umwelt“): gleiche Kurse bekommen hier denselben Schlüssel. */
const WPK_GLEICH=[[/^(naturwiss|nawi|nw)/,"nw"],[/^(gesellschaft|gl)/,"gl"],[/^fr(anz|$)/,"fr"],[/^(span|sn$)/,"sn"],[/^(sport|sp)(?=\d*$)/,"sp"],[/^te(ch|$)/,"te"],[/^inf/,"inf"],[/^ku(nst|$)/,"ku"],[/^mu(sik|$)/,"mu"]];
const FACH_KURZ={de:"D",ma:"M",en:"E",nw:"NW",gl:"GL",re:"WN",wn:"WN",inf:"IN",ku:"KU",sp:"SP",mu:"MU"};   // so heißen Fächer in der Fächerliste der Klasse
const verlKey=f=>{const n=norm(f);if(FACH_KURZ[n])return FACH_KURZ[n];const k=fachKey(f);if(k&&k!=="WPK"&&!/^(sport|sp)\s*\d+$/.test(n))return k;let w=norm(f).replace(/wahlpflicht\w*|\bwpk?\b/g,"").replace(/\s+[-–]\s+.*$/,"").replace(/[^a-zäöüß0-9]/g,"");
  const g=WPK_GLEICH.find(([re])=>re.test(w));if(g)w=g[1]+(g[1]==="sp"?(w.match(/\d+$/)||[""])[0]:"");return "WPK:"+w};
async function verlaufUebernehmen(namen){
  if(!(window.chrome&&chrome.storage&&chrome.storage.local))return "";
  const {saLebVerlauf}=await chrome.storage.local.get("saLebVerlauf");if(!saLebVerlauf)return "";
  const rest={},neu=[];let ohneK=0;
  for(const [id,v] of Object.entries(saLebVerlauf)){
    if(!v||Date.now()-v.zeit>12*3600e3)continue;   // verfallen: nicht behalten
    const kinder={};let fremd=0;for(const x of v.kinder||[]){const k=zuordnen(x.name,namen);if(k)kinder[k]=(x.faecher||[]).map(f=>({fach:f.fach,note:f.note,...(f.a?{a:f.a}:{})}));else fremd++}
    const jg=jgAus(v.klasse);if(!Object.keys(kinder).length||(K.jg&&jg&&jg>=K.jg)){rest[id]=v;continue}   // gehört zu einer anderen Lerngruppe oder ist das laufende Jahr
    K.verlauf=K.verlauf||{};K.verlauf[id]={klasse:v.klasse,halbjahr:v.halbjahr,jg:jg||0,stand:new Date(v.zeit).toISOString().slice(0,10),kinder};neu.push(`${v.klasse}, ${v.halbjahr}. Halbjahr (${Object.keys(kinder).length} Kinder)`);ohneK=Math.max(ohneK,fremd)}
  if(neu.length){await speichern(K);if(Object.keys(rest).length)await chrome.storage.local.set({saLebVerlauf:rest});else await chrome.storage.local.remove("saLebVerlauf")}
  return neu.length?`Zeugnisverlauf übernommen: ${esc(neu.join(" und "))}.${ohneK?` ${ohneK} ${ohneK===1?"Kind der früheren Klasse gehört":"Kinder der früheren Klasse gehören"} nicht zu dieser Lerngruppe und ${ohneK===1?"wurde":"wurden"} weggelassen.`:""}`:"";
}
const zeugnisse=()=>Object.values(K&&K.verlauf||{}).sort((a,b)=>(a.jg-b.jg)||String(a.halbjahr).localeCompare(String(b.halbjahr)));
/* je Kind und Fach: Noten der früheren Zeugnisse und die jetzige. Sprung = 2 oder mehr Noten Unterschied zum letzten Zeugnis (ab da verlangt LEB-online eine Begründung). */
function verlauf(out){
  const z=zeugnisse();if(!z.length)return [];const erg=[];
  for(const x of out){
    const faecher=new Map();const rein=(fach,i,note,a)=>{if(note==null)return;const key=verlKey(fach);if(!faecher.has(key))faecher.set(key,{fach,noten:Array(z.length+1).fill(null),kurse:Array(z.length+1).fill("")});const f=faecher.get(key);f.noten[i]=note;f.kurse[i]=a||""};
    z.forEach((v,i)=>{for(const f of v.kinder[x.k]||[])rein(f.fach,i,f.note,f.a)});
    for(const [f,v] of x.fn){const s=fachKey(f);rein(f,z.length,v.note,KURS_FACH[s]&&x.kurse[s]&&x.kurse[s].a)}
    for(const f of faecher.values()){const jetzt=f.noten[z.length];let j=z.length-1;while(j>=0&&f.noten[j]==null)j--;
      f.diff=jetzt!=null&&j>=0?jetzt-f.noten[j]:null;f.wechsel=j>=0&&f.kurse[j]&&f.kurse[z.length]&&f.kurse[j]!==f.kurse[z.length]?`${f.kurse[j]} → ${f.kurse[z.length]}`:"";f.sprung=f.diff!=null&&Math.abs(f.diff)>=2}
    erg.push({k:x.k,da:z.some(v=>v.kinder[x.k]),faecher:[...faecher.values()]})}
  return erg;
}
const verlText=f=>f.noten.map(n=>n==null?"–":String(n)).join(" → ");
function verlaufHTML(out){
  const z=zeugnisse();if(!z.length)return "";const l=verlauf(out),spr=l.flatMap(x=>x.faecher.filter(f=>f.sprung).map(f=>({k:x.k,...f}))).sort((a,b)=>Math.abs(b.diff)-Math.abs(a.diff)||b.diff-a.diff||a.k.localeCompare(b.k,"de",{numeric:true}));
  const ohneV=l.filter(x=>!x.da).map(x=>x.k),kinder=new Set(spr.map(x=>x.k)).size,ord=Object.keys(KURZ),sp=new Map();for(const x of l)for(const f of x.faecher)if(!sp.has(verlKey(f.fach)))sp.set(verlKey(f.fach),f.fach);
  const spalten=[...sp].sort((a,b)=>((ord.indexOf(a[0])+1)||99)-((ord.indexOf(b[0])+1)||99)||a[1].localeCompare(b[1],"de")),kopf=[...z.map(v=>`${v.klasse}, ${v.halbjahr}. Hj.`),"jetzt"];
  const mittelN=(x,i)=>{const w=x.faecher.map(f=>f.noten[i]).filter(n=>n!=null);return w.length?fmt(w.reduce((a,b)=>a+b,0)/w.length):"–"};
  return `<details class="kf-hinweis kf-verlauf" data-klapp-kf="konf-verlauf-auf"${store.get("konf-verlauf-auf",false)?" open":""}><summary><b>Zeugnisverlauf: ${spr.length?`${spr.length} ${spr.length===1?"Notensprung":"Notensprünge"} bei ${kinder} ${kinder===1?"Kind":"Kindern"}`:"keine Notensprünge"}</b> (${esc(kopf.join(" → "))})</summary>
    <p class="note">Notensprung heißt: 2 oder mehr Noten Unterschied zum letzten Zeugnis. LEB-online verlangt dafür eine Begründung. „Jetzt“ ist die Zeugnisnote, sonst der gerundete Fachschnitt.${ohneV.length?` Ohne frühere Zeugnisse: ${ohneV.map(esc).join(", ")}.`:""}</p>
    ${spr.length?`<ul>${spr.map(f=>`<li><b>${esc(f.k)}</b> ${esc(f.fach)}: ${verlText(f)} ${f.diff>0?`▼ ${f.diff} Noten schlechter`:`▲ ${-f.diff} Noten besser`}${f.wechsel?`, Kurswechsel ${esc(f.wechsel)} (nicht direkt vergleichbar)`:""}</li>`).join("")}</ul>`:""}
    <details class="kf-vl-alle"><summary>Alle Noten im Verlauf</summary><div class="kf-wrap"><table class="kf-tab kf-vtab"><thead><tr><th>Kürzel</th><th title="Mittel aller Fächer, ohne Gewichtung">Ø</th>${spalten.map(([,f])=>`<th title="${esc(f)}">${esc(spalte(f))}</th>`).join("")}</tr></thead><tbody>${l.map(x=>`<tr><td class="k">${esc(x.k)}</td><td class="z">${kopf.map((_,i)=>mittelN(x,i)).join(" → ")}</td>${spalten.map(([key])=>{const f=x.faecher.find(y=>verlKey(y.fach)===key);return `<td class="z${f&&f.sprung?" sprung":""}"${f?` title="${esc(f.fach)}: ${esc(kopf.map((h,i)=>`${h}: ${f.noten[i]??"–"}${f.kurse[i]?" ("+f.kurse[i]+")":""}`).join(" · "))}"`:""}>${f?verlText(f)+(f.sprung?(f.diff>0?" ▼":" ▲"):""):""}</td>`}).join("")}</tr>`).join("")}</tbody></table></div></details></details>`;
}

/* ---------- Kurse: LEB, von Hand, Akte, eigene Kurs-Lerngruppe ---------- */
const KURS_FACH={D:"Deutsch",M:"Mathematik",E:"Englisch",NW:"Naturwissenschaften"};
const KURS_ZEILE=/^- (\d{4}-\d{2}-\d{2}) \| [^|]*\| Kurs (Deutsch|Mathematik|Englisch|Naturwissenschaften): ([EG])-Kurs[^|]*\|[^|]*\| (bestätigt|offen)\s*$/gm;
function akteVon(gid,k){const g=ordner.gruppen.find(x=>x.id===gid);const a=g&&g.akten.find(x=>x.kuerzel===k);return a?a.text||"":""}
function kurseAusAkte(text){const o={};for(const m of String(text).matchAll(KURS_ZEILE)){const s=Object.keys(KURS_FACH).find(x=>KURS_FACH[x]===m[2]);if(s)o[s]=m[3]}return o}
const feldVon=(t,n)=>((String(t||"").match(new RegExp("^"+n+":\\s*(.+)$","mi"))||[])[1]||"").trim();
function kurseAusGruppen(gid,k){
  const o={};const v=(typeof verkn!=="undefined"?verkn:[]).find(x=>x.kuerzel.some(y=>y.k===k&&y.g===gid));if(!v)return o;
  for(const y of v.kuerzel){if(y.g===gid)continue;const g=ordner.gruppen.find(x=>x.id===y.g);if(!g)continue;
    const s=fachKey(feldVon(g.gruppeText,"fach"));const kurs=feldVon(g.gruppeText,"kurs")+" "+y.g;
    const st=/(^|[\s-])E(-?kurs)?\b|erweitert/i.test(kurs)?"E":/(^|[\s-])G(-?kurs)?\b|grundkurs/i.test(kurs)?"G":"";
    if(KURS_FACH[s]&&st&&!o[s])o[s]={a:st,g:y.g}}
  return o;
}
/* Wirksamer Kurs je Fach: von Hand (Mappe) > LEB-Niveaustufen > Kursliste (E/G je Kurs eingestellt) > Akte > eigene Kurs-Lerngruppe */
function kurseEff(k,kind){
  const o={};const akte=kurseAusAkte(akteVon(K.gid,k)),gr=kurseAusGruppen(K.gid,k),hand=kind.kurseHand||{},li=kurseAusListe(k);
  for(const s of Object.keys(KURS_FACH)){const l=(kind.kurse||{})[s];
    let q=null;if(l&&l.a)q={...l,q:"leb"};else if(li[s]&&li[s].a)q={a:li[s].a,q:"liste",lehrer:li[s].lehrer};else if(akte[s])q={a:akte[s],q:"akte"};else if(gr[s])q={a:gr[s].a,q:"gruppe",g:gr[s].g};
    // von Hand gewählt geht immer vor (Pauls Wunsch 8.12.: Kurse in der Mappe anpassen können)
    if(hand[s])o[s]={a:hand[s],q:"hand",von:q};else if(q)o[s]=q}
  return o;
}
async function akteSchreiben(k,zeilenListe){
  const sd=await sdSchreib();const gd=await (await sd.getDirectoryHandle("lerngruppen")).getDirectoryHandle(K.gid);
  const fh=await gd.getFileHandle(k+".md");let t=await (await fh.getFile()).text();let n=0;
  for(const z of zeilenListe){if(kurseAusAkte(t)[z.s]===z.a)continue;t=abschnittErgaenzen(t,"Lernstand",z.zeile);n++}
  if(n){const w=await fh.createWritable();await w.write(t);await w.close()}
  return n;
}
const kursZeile=(s,a,quelle,art)=>({s,a,zeile:`- ${heuteISO()} | ${art} | Kurs ${KURS_FACH[s]}: ${a}-Kurs | Quelle: ${quelle} | bestätigt`});
async function aktenNeuLesen(){try{if(typeof ordnerLesen==="function"&&typeof ordnerHandle!=="undefined"){await ordnerLesen(ordnerHandle);if(typeof renderOrdner==="function")renderOrdner()}}catch{}}

/* ---------- AV/SV und Fehltage aus LEB-online (vom Helfer beim Öffnen der Bewertungsformulare gemerkt) ---------- */
async function lebUebernehmen(namen){
  if(!(window.chrome&&chrome.storage&&chrome.storage.local))return {neu:0,offen:0};
  const {saLebKonf={}}=await chrome.storage.local.get("saLebKonf");let neu=0,offen=0;
  for(const [id,d] of Object.entries(saLebKonf)){
    const treffer=new Set();for(const t of d.kandidaten||[]){const k=zuordnen(t,namen);if(k)treffer.add(k)}
    if(treffer.size!==1){offen++;continue}
    const k=[...treffer][0];K.kinder[k]=K.kinder[k]||{};const alt=K.kinder[k].leb||{};
    // zusammenführen: neue Werte ersetzen alte, leere Felder überschreiben nichts (Sammler und einzeln geöffnete Formulare ergänzen sich)
    const voll=v=>v!=null&&v!==""&&!(Array.isArray(v)&&!v.length);const nimm=(n,a)=>voll(n)?n:a;
    K.kinder[k].leb={halbjahr:nimm(d.halbjahr,alt.halbjahr),stand:new Date(d.zeit).toISOString().slice(0,10),fehltage:nimm(d.fehltage,alt.fehltage),unent:nimm(d.unent,alt.unent),av:nimm(d.av,alt.av),sv:nimm(d.sv,alt.sv),
      errechnet:nimm(d.errechnet,alt.errechnet),erwartet:nimm(d.erwartet,alt.erwartet),zeugnisart:nimm(d.zeugnisart,alt.zeugnisart),
      faecher:nimm((d.faecher||[]).map(f=>({fach:f.fach,werte:f.werte})),alt.faecher||[]),summen:Object.keys((d.summen||{}).av||{}).length||Object.keys((d.summen||{}).sv||{}).length?d.summen:(alt.summen||{av:{},sv:{}}),
      aufbau:nimm(d.aufbau,alt.aufbau||""),zeugnis:nimm((d.zeugnis||[]).map(z=>({fach:z.fach,note:z.note??null,schnitt:z.schnitt??null,anzahl:z.anzahl??null,letztes:z.letztes||"",q:z.q||""})),alt.zeugnis||[])};
    // Kurse aus der Excel-Leistungsübersicht, wenn die Niveaustufen-PDF keine liefert
    for(const [s,v] of Object.entries(d.kurse||{})){if(!KURS_FACH[s]||!v||!/^[EG]$/.test(v.a))continue;const ku=K.kinder[k].kurse=K.kinder[k].kurse||{};if(!ku[s]||!ku[s].a)ku[s]={a:v.a,xls:true}}
    delete saLebKonf[id];neu++}
  if(neu){await chrome.storage.local.set({saLebKonf});if(!K.quellen.includes("LEB Klassenbewertung"))K.quellen.push("LEB Klassenbewertung");
    if(Object.values(K.kinder).some(x=>x.leb&&(x.leb.zeugnis||[]).length)&&!K.quellen.includes("LEB Zeugnisnoten"))K.quellen.push("LEB Zeugnisnoten");K.stand=heuteISO();await speichern(K)}
  return {neu,offen};
}
function asvText(l){
  if(!l)return "";const z=(o)=>Object.entries(o||{}).sort().map(([s,n])=>`${n}×${s}`).join(" ");
  const sum={av:{},sv:{}};
  if(l.faecher&&l.faecher.length)for(const f of l.faecher){if(f.werte[0])sum.av[f.werte[0]]=(sum.av[f.werte[0]]||0)+1;if(f.werte[1])sum.sv[f.werte[1]]=(sum.sv[f.werte[1]]||0)+1}
  else{sum.av=l.summen.av;sum.sv=l.summen.sv}
  const teile=[];if(Object.keys(sum.av).length||Object.keys(sum.sv).length)teile.push(`Fachlehrkräfte AV ${z(sum.av)||"–"}, SV ${z(sum.sv)||"–"}`);
  if(l.av||l.sv)teile.push(`Klassenbewertung AV ${l.av||"–"}, SV ${l.sv||"–"}`);
  return teile.join("; ");
}

/* ---------- Abgleich PDF (Einzelnoten aus Noten PLUS) ↔ LEB-online (Ergebnis bzw. Zeugnisnote) ----------
   Abweichung, wenn die eingetragene Zeugnisnote nicht der gerundeten PDF-Note entspricht oder das LEB-Ergebnis um 0,5 oder mehr vom PDF-Schnitt abweicht
   (Ursache oft: andere Gewichtung mündlich/schriftlich in LEB, fehlende oder nachgetragene Noten). */
function abgleich(kind){
  const z=(kind.leb&&kind.leb.zeugnis)||[];if(!z.length||!(kind.noten||[]).length)return [];
  const key=f=>fachKey(f)||norm(f);const pdf=new Map(fachnoten(kind.noten,kind).map(x=>[key(x.fach),x]));const aus=[];
  const pdfStand=kind.pdfStand||"",lebStand=(kind.leb&&kind.leb.stand)||"";
  for(const x of z){const k=key(x.fach),p=pdf.get(k);if(!p)continue;
    const pl=kind.noten.filter(n=>key(n.fach)===k&&n.note!=null);const pN=pl.length,pLetzt=pl.reduce((m,n)=>n.datum>m?n.datum:m,"");
    // Welche Quelle ist aktueller bzw. vollständiger? 1. mehr Noten, 2. jüngste Note, 3. jüngerer Abruf/Download
    let besser="",grund="";
    if(x.note!=null){besser="zeugnis";grund="Zeugnisnote ist eingetragen"}
    else if(x.anzahl!=null&&x.anzahl!==pN){besser=x.anzahl>pN?"leb":"pdf";grund=`LEB ${x.anzahl}, PDF ${pN} Noten`}
    else if(x.letztes&&pLetzt&&x.letztes!==pLetzt){besser=x.letztes>pLetzt?"leb":"pdf";grund=`jüngste Note LEB ${datumDE(x.letztes)}, PDF ${datumDE(pLetzt)}`}
    else if(pdfStand&&lebStand&&pdfStand!==lebStand){besser=lebStand>pdfStand?"leb":"pdf";grund=`gleiche Noten; Stand LEB ${datumDE(lebStand)}, PDF ${datumDE(pdfStand)}`}
    const zahlAnders=x.note==null&&x.anzahl!=null&&x.anzahl!==pN;
    if(x.note!=null){if(+x.note!==p.note)aus.push({fach:x.fach,pdf:p.wert,leb:+x.note,art:"Zeugnisnote",besser,grund})}
    else if(x.schnitt!=null&&(Math.abs(x.schnitt-p.wert)>=0.5||zahlAnders))aus.push({fach:x.fach,pdf:p.wert,leb:+x.schnitt,art:"LEB-Ergebnis",besser,grund})}
  return aus;
}

/* Plausibilitätsprüfung je Kind (Pauls Wunsch 8.12.): Hinweise zum Nachsehen, nichts wird automatisch geändert. */
function plausibel(kind){
  const h=[];const key=f=>fachKey(f)||norm(f);const nt=kind.noten||[];const heute=heuteISO();
  const z=(kind.leb&&kind.leb.zeugnis)||[];
  // doppelte Einträge im PDF: gleiches Fach, Art, Datum UND gleiche Bezeichnung (ohne Bezeichnung: gleiche Note).
  // Mehrere mündliche Noten am selben Tag mit verschiedener Bezeichnung sind normal und werden nicht gemeldet.
  const seen=new Map();for(const n of nt){const s=[key(n.fach),n.art,n.datum,n.bez?norm(n.bez):"#"+n.note].join("|");seen.set(s,(seen.get(s)||[]).concat([n]))}
  for(const [,l] of seen)if(l.length>1)h.push(`${spalte(l[0].fach)}: ${l.length}× ${l[0].bez?"„"+l[0].bez+"“":l[0].art==="s"?"schriftlich":"mündlich"} am ${datumDE(l[0].datum)} (doppelt eingetragen?)`);
  // Datum in der Zukunft
  for(const n of nt)if(n.datum&&n.datum>heute)h.push(`${spalte(n.fach)}: Note mit Datum in der Zukunft (${datumDE(n.datum)})`);
  // Einträge ohne Note
  const ohne=nt.filter(n=>n.note==null);if(ohne.length)h.push(`${ohne.length} ${ohne.length===1?"Leistungsüberprüfung":"Leistungsüberprüfungen"} ohne Note (${[...new Set(ohne.map(n=>spalte(n.fach)))].join(", ")})`);
  // dünne Datenlage
  // dünne Datenlage: je Kind EINE Zeile statt einer je Fach
  const eine=[],keineS=[];for(const f of fachnoten(nt)){if(f.anzahl===1)eine.push(spalte(f.fach));else if(f.s==null&&f.m!=null&&f.anzahl>=2)keineS.push(spalte(f.fach))}
  if(eine.length)h.push(`nur eine Note in ${eine.join(", ")}`);
  if(keineS.length)h.push(`keine schriftliche Note in ${keineS.join(", ")}`);
  // Zeugnisnote passt nicht zum LEB-Ergebnis desselben Formulars
  for(const x of z)if(x.note!=null&&x.schnitt!=null&&Math.abs(x.note-x.schnitt)>=1)h.push(`${spalte(x.fach)}: Zeugnisnote ${x.note} bei LEB-Ergebnis ${fmt(x.schnitt)}`);
  // LEB-Ergebnis ohne Noten
  for(const x of z)if(x.note==null&&x.schnitt==null&&x.anzahl===0)h.push(`${spalte(x.fach)}: in LEB noch keine Noten`);
  // veraltete Quellen
  const alt=(d,n)=>d&&(new Date(heute)-new Date(d))/864e5>n;
  if(nt.length&&alt(kind.pdfStand,14))h.push(`PDF ist vom ${datumDE(kind.pdfStand)} (älter als 2 Wochen, neu drucken?)`);
  if(kind.leb&&alt(kind.leb.stand,14))h.push(`LEB-Daten vom ${datumDE(kind.leb.stand)} (älter als 2 Wochen, neu sammeln?)`);
  // Fehltage: LEB unentschuldigt größer als gesamt
  const l=kind.leb;if(l&&l.fehltage!==""&&l.unent!==""&&+l.unent>+l.fehltage)h.push(`Fehltage: unentschuldigt (${l.unent}) größer als gesamt (${l.fehltage})`);
  return h;
}

/* ---------- Übersicht ---------- */
async function fehltage(gid){try{return window.saFehlzeiten&&saFehlzeiten.tage?await saFehlzeiten.tage(gid):null}catch{return null}}
function spalte(f){const k=fachKey(f);if(/franz/i.test(f))return "Franz.";if(/spanisch/i.test(f))return "Span.";
  if(k==="WPK"){const r=f.replace(/\(?\b(WPK|Wahlpflicht\S*)\b\)?/i," ").replace(/^[\s\-–:]+|[\s\-–:]+$/g,"").trim();const t=(r.split(/\s+-\s+/).pop()||r).trim()||"?";return "WPK "+(t.length>12?t.slice(0,11)+"…":t)}
  return KURZ[k]||(f.length>10?f.slice(0,9)+"…":f)}
function faecherReihe(K){
  const f=new Map();for(const k of Object.values(K.kinder))for(const x of fachnoten(noten(k)))if(!f.has(x.fach))f.set(x.fach,x.k);
  const ord=Object.keys(KURZ);return [...f.entries()].sort((a,b)=>(ord.indexOf(a[1])+1||99)-(ord.indexOf(b[1])+1||99)||a[0].localeCompare(b[0],"de")).map(x=>x[0]);
}
async function zeilen(K){
  gewichteSetzen(K);const ft=await fehltage(K.gid);const faecher=faecherReihe(K);
  const out=Object.keys(K.kinder).sort((a,b)=>a.localeCompare(b,"de",{numeric:true})).map(k=>{
    const kind=K.kinder[k];const fn=new Map(fachnoten(noten(kind),kind).map(x=>[x.fach,x]));const kurse=kurseEff(k,kind);
    const t=ft&&ft.tage&&ft.tage.get(k);const st=ft&&ft.stunden&&ft.stunden.get(k);const p=prognose(kind,K.jg,kurse);
    const l=kind.leb||null;
    const versp=st&&st.versp?st.versp:0,vText=versp?` · ${versp}× zu spät`:"";
    const ampelTip=`Fehlzeiten-Ampel${ft&&ft.stand?" (Stand "+datumDE(ft.stand)+")":""}: T = ganze Fehltage, Std. = Fehlstunden ohne Verspätungen${st&&st.unent?" (davon "+fmtStd(st.unent)+" unentschuldigt)":""}, zu spät = Zahl der Verspätungen`;
    // Pauls Wunsch 8.12.: WebUntis (Fehlzeiten-Ampel) zählt, LEB-online nur, wenn die Ampel nichts hat
    const lebFt=l&&l.fehltage!==""&&l.fehltage!=null?l.fehltage:null;
    const untisT=t?t.unentschuldigt+t.entschuldigt+t.offen:0;
    const lebAnders=lebFt!=null&&(t||st)&&+lebFt!==untisT;
    const fz=(t||st)?{text:`${untisT} T${st?" · "+fmtStd(st.std)+" Std.":""}${vText}${lebAnders?" ⚑":""}`,tip:ampelTip+(lebFt!=null?` · LEB-online: ${lebFt} Fehltage${l.unent&&l.unent!=="0"?" ("+l.unent+" unentsch.)":""}${lebAnders?" (weicht ab, in LEB anpassen)":""}`:""),tage:untisT,unent:t?t.unentschuldigt:0,std:st?st.std:null,ustd:st?st.unent:null,versp,leb:lebFt}
      :lebFt!=null?{text:`${lebFt}${l.unent&&l.unent!=="0"?" ("+l.unent+")":""} (LEB)`,tip:"Fehltage laut LEB-online (Klassenbewertung); keine WebUntis-Daten in der Fehlzeiten-Ampel",tage:lebFt,unent:l.unent,versp}
      :null;
    return {k,kurse,fn,fz,asv:asvText(l),leb:l,p,abgleich:abgleich(kind),pruefen:plausibel(kind)}});
  return {faecher,out,ftStand:ft&&ft.stand};
}
const gewFach=f=>{const k=gewKey(f),l=[...GEW].filter(([s])=>s===k||s.startsWith(k+"|"));return l.length?` · mündlich zu schriftlich ${l.map(([s,a])=>`${s.includes("|")?s.split("|")[1]+"-Kurs ":l.length>1?"gesamt ":""}${verh(a)}`).join(", ")} (aus den LEB-Ergebnissen abgelesen)`:""};
const verh=a=>`${Math.round(a*100)}:${100-Math.round(a*100)}`;
const gewText=()=>{const l=[...GEW].filter(([s])=>s.includes("|")||![...GEW.keys()].some(x=>x.startsWith(s+"|"))).sort((a,b)=>a[0].localeCompare(b[0])).map(([s,a])=>{const [f,n]=s.split("|");return `${KURZ[f]||f}${n?" "+n:""} ${verh(a)}`});return `${verh(anteilStandard())}${l.length?`, nach LEB-online: ${l.join(", ")}`:""}`};
const fmtStd=n=>String(Math.round(n*10)/10).replace(".",",");
const MARK={leb:"",hand:"✎",akte:"*",gruppe:"°",liste:"≡"};
const kursText=c=>!c||!c.a?"–":c.a+(c.n&&c.n!==c.a?"→"+c.n:"")+(MARK[c.q]||"");
async function tabelle(K,form,namen){
  const {faecher,out,ftStand}=await zeilen(K);
  const vl=new Map(verlauf(out).map(x=>[x.k,x.faecher.filter(f=>f.sprung).map(f=>`${spalte(f.fach)} ${verlText(f)}`).join("; ")])),mitV=zeugnisse().length>0;
  const kopf=["Kuerzel",...(namen?["Vorname","Nachname"]:[]),"Kurs_D","Kurs_M","Kurs_E","Kurs_NW",...faecher.map(spalte),"Fehltage","davon_unent","Fehlstunden","Verspaetungen","AV_SV","Abschluss_erwartet_LEB","Prognose","Begruendung","Abgleich_PDF_LEB","Grenzfaelle","Pruefen",...(mitV?["Notenspruenge"]:[])];
  const z=out.map(x=>[x.k,...(namen?[(namen[x.k]||{}).vor||"",(namen[x.k]||{}).nach||""]:[]),...["D","M","E","NW"].map(s=>kursText(x.kurse[s])),...faecher.map(f=>{const v=x.fn.get(f);return v?v.quelle==="zeugnis"?`Z ${v.note}`:v.quelle==="leb"?`${fmt(v.wert)} (LEB)`:`${fmt(v.wert)} (${v.anzahl})`:""}),
    x.fz?String(x.fz.tage):"",x.fz?String(x.fz.unent||0):"",x.fz&&x.fz.std!=null?fmtStd(x.fz.std):"",x.fz&&x.fz.versp?String(x.fz.versp):"",x.asv,x.leb&&x.leb.erwartet||"",x.p?x.p.text.titel:"",x.p?x.p.text.gruende.join("; "):"",(x.abgleich||[]).map(a=>`${spalte(a.fach)} PDF ${fmt(a.pdf)} / ${a.art} ${a.art==="Zeugnisnote"?a.leb:fmt(a.leb)}, gilt: ${a.besser==="pdf"?"PDF":a.besser==="leb"?"LEB":a.besser?"Zeugnisnote":"unklar"}${a.grund?" ("+a.grund+")":""}`).join("; "),[...x.fn].filter(([f,v])=>v.quelle!=="zeugnis"&&grenzfall(v.wert)).map(([f,v])=>`${spalte(f)} ${fmt(v.wert)}→${v.note}`).join("; "),(x.pruefen||[]).join("; "),...(mitV?[vl.get(x.k)||""]:[])]);
  const info=`# Konferenz-Mappe ${K.gid} · Stand ${K.stand} · Quellen: ${(K.quellen||[]).join(", ")} · Fachschnitt aus LEB-Einzelnoten, „Z n“ = Zeugnisnote aus LEB-online, „(LEB)“ = LEB-Ergebnis; Gewichtung mündlich zu schriftlich ${gewText()}; in Klammern Zahl der Noten; Kurs „E→G“ = Wechsel zum nächsten Halbjahr, ✎ = von Hand, ≡ = aus der Kursliste, * = aus der Akte, ° = aus der eigenen Kurs-Lerngruppe; Fehltage aus WebUntis (Fehlzeiten-Ampel, ganze Tage + Stunden), sonst aus LEB-online (Klassenbewertung)${ftStand?" (Stand "+ftStand+")":""}; AV/SV: Stufen a–e der Fachlehrkräfte bzw. der Klassenbewertung; Prognose nach AVO-Sek I, ohne mündliches Prüfungsfach${namen?"":" · nur Kürzel"}`;
  if(form==="tsv")return [info,kopf.join("\t"),...z.map(r=>r.join("\t"))].join("\n")+"\n";
  if(form==="csv"){const q=v=>{v=String(v??"");return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};return "﻿"+[kopf,...z].map(r=>r.map(q).join(";")).join("\r\n")+"\r\n"}
  return {kopf,z,info,faecher,out};
}

/* ---------- Anzeige ---------- */
const css=document.createElement("style");
css.textContent=`.kf-tab{width:100%;border-collapse:collapse;font-size:13px}.kf-tab th{text-align:left;font-weight:600;color:var(--muted);font-size:12px;padding:4px 5px;border-bottom:1px solid var(--line);white-space:nowrap}
.kf-tab td{padding:5px;border-bottom:1px solid var(--line);vertical-align:top}.kf-tab td.z{text-align:center;font-variant-numeric:tabular-nums;white-space:nowrap}
.kf-tab .k{font-family:var(--f-mono);font-weight:600;white-space:nowrap}.kf-tab .nm{color:var(--muted);font-size:12px}
.kf-tab td.schwach{color:var(--err);font-weight:600}.kf-tab td.abw::after{content:" ⚑";color:var(--warn)}.kf-tab td.grenz{background:var(--warn-soft)}.kf-tab td.grenz::before{content:"◐ ";color:var(--warn)}.kf-tab td.kurs{font-family:var(--f-mono);text-align:center}
.kf-tab .pg b{display:block}.kf-tab .pg ul{margin:2px 0 0;padding-left:16px;font-size:12px;color:var(--muted)}
.kf-wrap{overflow:auto;max-height:calc(100vh - 120px)}.kf-tab thead th{position:sticky;top:0;z-index:2;background:var(--surface);box-shadow:0 1px 0 var(--line)}.kf-tab td:first-child{position:sticky;left:0;z-index:1;background:var(--surface)}.kf-tab thead th:first-child{left:0;z-index:3}.kf-drop{border:1.5px dashed var(--line);border-radius:10px;padding:12px;text-align:center;font-size:13.5px;color:var(--muted)}.kf-drop.ueber{border-color:var(--accent);color:var(--ink)}
.kf-hinweis{border-left:4px solid var(--warn);background:var(--warn-soft);border-radius:8px;padding:8px 12px;font-size:13px}
.kf-hinweis summary{cursor:pointer;min-height:24px}.kf-hinweis+.kf-hinweis{margin-top:8px}ul.kf-eintr{list-style:none;padding-left:0;columns:2 260px}ul.kf-eintr li{break-inside:avoid;margin:2px 0}.kf-vl-alle{margin-top:8px}.kf-tab td.sprung{background:var(--warn-soft);font-weight:700}.kf-start{border:1px solid var(--line);border-radius:10px;padding:10px 14px;margin:8px 0}.kf-start summary{cursor:pointer;font-size:14px}.kf-quellen{list-style:none;margin:10px 0;padding:0;display:grid;gap:8px}.kf-quellen li{display:flex;gap:10px;font-size:13px}.kf-st{width:20px;text-align:center;font-weight:700;flex:none}.kf-quellen li.ok .kf-st{color:var(--ok,#7fc99a)}.kf-quellen li.teil .kf-st{color:var(--warn)}.kf-quellen li.fehlt .kf-st{color:var(--err)}.kf-quellen li.frei{opacity:.8}.kf-info{color:var(--muted)}.kf-wie{color:var(--muted);font-size:12.5px;margin-top:2px}.kf-hinweis ul{margin:6px 0 0;padding-left:18px}
.kf-hinweis ul{margin:4px 0 0;padding-left:18px}.kf-tab select.kf-kurs{font:inherit;font-family:var(--f-mono);padding:0 2px;background:transparent;color:inherit;border:1px dashed var(--line);border-radius:4px}.kf-tab .kf-q{font-size:12px;color:var(--muted);margin-left:1px}.kf-tab td.asv{font-size:12px;min-width:120px}.kf-tab td.pg{min-width:260px;max-width:420px}.kf-tab td.pg summary{cursor:pointer;list-style-position:outside}.kf-tab td.pg ul{white-space:normal}.kf-tab td.asv{max-width:260px}.kf-tab select.kf-kurs{min-height:26px;width:auto}.kf-tab td.kurs{white-space:nowrap;width:1%}.kf-tab .kf-fo{min-width:26px;min-height:26px}.kf-wrap{max-width:100%}.kf-tab th,.kf-tab td{overflow-wrap:break-word}.kf-tab .kf-fo{font:inherit;font-size:12px;margin-left:5px;padding:0 4px;background:transparent;color:var(--muted);border:1px solid var(--line);border-radius:4px;cursor:pointer}.kf-tab .kf-fo:hover{color:var(--accent);border-color:var(--accent)}.kf-aufbau{width:100%;min-height:160px;font-family:var(--f-mono);font-size:12px}`;
document.head.appendChild(css);

let K=null;           // {gid, jg, stand, quellen, kinder:{Kürzel:{noten, kurse}}}
let verlInfo="";      // Meldung nach der Übernahme früherer Zeugnisse, bleibt bis zum nächsten Öffnen stehen
let ohne=[];          // nicht zugeordnete Namen (nur in diesem Fenster)
let aufbau="";        // Aufbau eines unbekannten Berichts zum Kopieren
const AN=()=>!!store.get("konf-an",false);

async function zeigen(gid){
  const slot=$("#panel-slot");
  if(!AN()){
    slot.innerHTML=`<div class="panel"><h4>Konferenz-Mappe</h4><p>Für Zeugnis- und Pädagogische Konferenzen: Du druckst in LEB-online unter <b>Klassenbewertungen › Berichte</b> die PDFs „Lernstandskontrolle“ (alle Schüler) und „Niveaustufen“ und ziehst sie hier hinein. Der Helfer liest sie nur in diesem Fenster, ersetzt Namen durch Kürzel und zeigt je Kind Kurse, Fachschnitte aller Fächer, ganze Fehltage und eine Abschlussprognose mit Begründung.</p><p>Zweiter Weg (ab Helfer 0.46): In LEB-online unter <b>Klassenbewertungen › Schüler</b> sammelt der Helfer auf Knopfdruck Fehltage, AV/SV der Fachlehrkräfte, Abschluss, Zeugnisnoten bzw. LEB-Ergebnisse der Klassenfächer und die Excel-Leistungsübersicht (Kurse, Zeugnisnoten aller Fächer, sobald eingetragen). Er liest dort nur und speichert nichts.</p>
      <div class="actions"><button class="btn primary" id="kf-an">Konferenz-Mappe einschalten</button></div></div>`;
    $("#kf-an").addEventListener("click",()=>{store.set("konf-an",true);try{chrome.storage.local.set({saKonfAn:true})}catch{}zeigen(gid)});return}
  try{chrome.storage.local.set({saKonfAn:true})}catch{}
  if(ordner.zustand!=="an"||!sdRoot()){slot.innerHTML=`<div class="panel"><h4>Konferenz-Mappe</h4><p>Dafür braucht die Seite deine Kürzellisten. Bitte unter „Lerngruppen“ zuerst den Datenordner verbinden.</p></div>`;return}
  verlInfo="";if(!K||K.gid!==gid){ohne=[];aufbau="";const g=ordner.gruppen.find(x=>x.id===gid);
    K=(await laden(gid))||{gid,jg:jgAus(gid),stand:"",quellen:[],kinder:{}};if(!K.jg)K.jg=jgAus(gid,g&&g.gruppeText)}
  const a1=await lebPdfHolen(),a2=await lebKurslisteHolen();if(a1||a2)return;
  await zeichnen();
}
/* Fehltage für das LEB-Formular bereitlegen: ganze Fehltage aus der Fehlzeiten-Ampel je Kind, mit Namen NUR in diesem Browser
   (chrome.storage.local saKonfFehltage), damit leb-konferenz.js im Bewertungsformular das richtige Kind findet und die Felder
   vorausfüllen kann. Speichern in LEB-online bleibt bei der Lehrkraft. */
async function fehltageBereitlegen(namen){
  try{if(!(window.chrome&&chrome.storage&&chrome.storage.local))return;const ft=await fehltage(K.gid);if(!ft||!ft.tage)return;
    const kinder=[];for(const [k,t] of ft.tage){const n=namen[k];if(!n||!n.nach)continue;kinder.push({k,vor:n.vor||"",nach:n.nach,tage:t.unentschuldigt+t.entschuldigt+t.offen,unent:t.unentschuldigt,offen:t.offen})}
    for(const k of Object.keys(namen))if(!ft.tage.has(k)&&namen[k].nach)kinder.push({k,vor:namen[k].vor||"",nach:namen[k].nach,tage:0,unent:0,offen:0});
    await chrome.storage.local.set({saKonfFehltage:{zeit:Date.now(),gid:K.gid,stand:ft.stand||"",quelle:ft.quelle||"",kinder}})}catch{}
}
async function zeichnen(meldung){
  const slot=$("#panel-slot");const namen=await namenLesen(K.gid);const zeigeNamen=store.get("namen-zeigen",true);
  const gruendeAuf=store.get("konf-gruende-auf",false);
  fehltageBereitlegen(namen);
  let lebInfo={neu:0,offen:0};try{lebInfo=await lebUebernehmen(namen)}catch{}
  try{verlInfo=await verlaufUebernehmen(namen)||verlInfo}catch(e){verlInfo="Der Zeugnisverlauf ließ sich nicht speichern. Bitte den Datenordner prüfen und die Mappe neu öffnen."}
  const eintrag=await eintragStand(K.gid);let verlHtml="";
  const n=Object.keys(K.kinder).length;
  let tab="",aktenNeu=[],abw=[];
  let grenz=[],pruef=[];
  if(n){const t=await tabelle(K,"html");verlHtml=verlaufHTML(t.out);for(const x of t.out){for(const a of x.abgleich||[])abw.push({k:x.k,...a});for(const [f,v] of x.fn)if(v.quelle!=="zeugnis"&&grenzfall(v.wert))grenz.push({k:x.k,f,w:v.wert,note:v.note});for(const p of x.pruefen||[])pruef.push({k:x.k,p})}
    for(const x of t.out)for(const s of Object.keys(KURS_FACH)){const c=x.kurse[s];if(c&&(c.q==="leb"||c.q==="liste")&&c.a&&kurseAusAkte(akteVon(K.gid,x.k))[s]!==c.a&&akteVon(K.gid,x.k))aktenNeu.push({k:x.k,s,a:c.a})}
    const herkunft=c=>!c?"":c.q==="leb"?"LEB-online Niveaustufen"+(c.n&&c.n!==c.a?`, nächstes Halbjahr ${c.n}`:""):c.q==="liste"?`Kursliste (${c.lehrer||""})`:c.q==="akte"?"Akte":c.q==="gruppe"?`deine Kurs-Lerngruppe ${c.g}`:"";
    const kursZelle=(x,s)=>{const c=x.kurse[s];const v=c&&c.q==="hand"?c.von:c;
      const tip=!c?"Nicht bekannt: von Hand wählen (kommt auch in die Akte)":c.q==="hand"?`von Hand gewählt${v?" (sonst "+v.a+" aus "+herkunft(v)+")":""}; „auto“ nimmt den Wert der Quelle`:`aus ${herkunft(c)}; zum Ändern hier wählen`;
      const leer=v?`<option value="">auto (${esc(v.a)})</option>`:`<option value="">–</option>`;
      return `<td class="kurs"><select class="kf-kurs${c?" "+c.q:""}" data-k="${esc(x.k)}" data-s="${s}" data-auto="${v?esc(v.a):""}" title="${esc(tip)}">${leer}<option${c&&c.a==="E"?" selected":""}>E</option><option${c&&c.a==="G"?" selected":""}>G</option></select>${c?`<span class="kf-q">${MARK[c.q]}</span>`:""}${c&&c.q==="leb"&&c.n&&c.n!==c.a?`<span class="kf-q">→${esc(c.n)}</span>`:""}</td>`};
    tab=`<div class="kf-wrap"><table class="kf-tab"><thead><tr><th>Kürzel</th><th title="Kurs Deutsch">D</th><th title="Kurs Mathematik">M</th><th title="Kurs Englisch">E</th><th title="Kurs Naturwissenschaften">NW</th>${t.faecher.map(f=>`<th title="${esc(f)}${gewFach(f)}">${esc(spalte(f))}</th>`).join("")}<th title="Fehltage. Aus LEB-online: Zahl (davon unentschuldigt). Aus der Fehlzeiten-Ampel: T = ganze Tage, Std. = Fehlstunden; dazu Verspätungen. Zeiger auf eine Zelle für Einzelheiten.">Fehlt.</th><th>AV / SV</th><th>Prognose (AVO)</th></tr></thead><tbody>`+
      t.out.map(x=>{const nmn=namen[x.k]&&zeigeNamen?`<div class="nm">${esc([namen[x.k].vor,namen[x.k].nach].filter(Boolean).join(" "))}</div>`:"";
        const lebAbschl=x.leb&&(x.leb.erwartet||x.leb.errechnet)?`<li>LEB: ${x.leb.errechnet?"errechnet "+esc(x.leb.errechnet):""}${x.leb.errechnet&&x.leb.erwartet?", ":""}${x.leb.erwartet?"erwartet "+esc(x.leb.erwartet):""}</li>`:"";
        return `<tr><td class="k">${esc(x.k)}<button class="kf-fo" data-k="${esc(x.k)}" title="Folie für Konferenz oder Elterngespräch zeigen">▤</button>${nmn}</td>${["D","M","E","NW"].map(s=>kursZelle(x,s)).join("")}`+
          t.faecher.map(f=>{const v=x.fn.get(f);const ab=(x.abgleich||[]).find(a=>fachKey(a.fach)?fachKey(a.fach)===fachKey(f):norm(a.fach)===norm(f));const gf=v&&v.quelle!=="zeugnis"&&grenzfall(v.wert);return v?`<td class="z${v.wert>=4.5?" schwach":""}${ab?" abw":""}${gf?" grenz":""}" title="${gf?"Grenzfall (gerundet zugunsten des Kindes), bitte ansehen · ":""}${ab?esc(`Abweichung: PDF ${fmt(ab.pdf)}, ${ab.art} LEB ${ab.art==="Zeugnisnote"?ab.leb:fmt(ab.leb)}; gilt: ${ab.besser==="pdf"?"PDF":ab.besser==="leb"?"LEB":ab.besser?"Zeugnisnote":"unklar"}${ab.grund?" ("+ab.grund+")":""}`)+" · ":""}${esc(f)}: ${v.quelle==="zeugnis"?"Zeugnisnote aus LEB-online":v.quelle==="leb"?"Ergebnis aus LEB-online (Zeugnis-Noteneingabe)":v.anzahl+" "+(v.anzahl===1?"Note":"Noten")}${v.m!=null&&!v.quelle?" · mündl. "+fmt(v.m):""}${v.s!=null?" · schriftl. "+fmt(v.s):""}">${v.quelle==="zeugnis"?"<b>"+v.note+"</b>":fmt(v.wert)}</td>`:`<td class="z">–</td>`}).join("")+
          `<td class="z" title="${x.fz?esc(x.fz.tip):"keine Fehlzeiten bekannt"}">${x.fz?esc(x.fz.text):"–"}</td>`+
          `<td class="asv" title="${x.leb&&x.leb.faecher&&x.leb.faecher.length?esc(x.leb.faecher.map(f=>f.fach+": "+f.werte.join("/")).join(" · ")):""}">${x.asv?esc(x.asv):"–"}</td>`+
          `<td class="pg">${x.p?`<details${gruendeAuf?" open":""}><summary><b>${esc(x.p.text.titel)}</b>${x.p.text.gruende.length||lebAbschl?` <span class="kf-q">(Begründung)</span>`:""}</summary><ul>${x.p.text.gruende.map(g=>`<li>${esc(g)}</li>`).join("")}${lebAbschl}</ul></details>`:"–"}</td></tr>`}).join("")+
      `</tbody></table></div><p class="note"><b>Lesehilfe:</b> D, M, E, NW = Kurse (E/G). Alle Kurse lassen sich über das Auswahlfeld ändern (✎ = von Hand, geht vor; „auto“ nimmt wieder LEB bzw. Kursliste). Zeichen dahinter: ≡ Kursliste, * Akte, ° eigene Kurs-Lerngruppe, ohne Zeichen = LEB-online; „–“ = unbekannt. ◐ = Grenzfall (Schnitt x,35 bis x,65), ⚑ = PDF und LEB weichen ab, rot = 4,5 oder schlechter, fett = Zeugnisnote aus LEB.</p><p class="note">${esc(t.info.replace(/^# /,""))}</p>`}
  // „nur eine Note“ ist zu Schuljahresbeginn normal: nicht je Kind, sondern eine Sammelzeile je Fach
  const eineF=new Map();pruef=pruef.filter(x=>{const m=/^nur eine Note in (.+)$/.exec(x.p);if(!m)return true;for(const f of m[1].split(", "))eineF.set(f,(eineF.get(f)||0)+1);return false});
  const pruefM=new Map();for(const x of pruef)pruefM.set(x.k,(pruefM.get(x.k)||[]).concat([x.p]));const pruefK=[...pruefM];
  const asvFehlt=n&&!Object.values(K.kinder).some(k=>k.leb);
  // Quellen-Check („Onboarding“, Pauls Wunsch 8.12.): erst prüfen, ob alles da ist, mit kurzer Anleitung je Quelle
  const kl=esc(K.gid.split("-")[0]);const kinderL=Object.values(K.kinder);const soll=Object.keys(namen).length;
  const neuest=l=>l.filter(Boolean).sort().pop()||"";
  const lsN=kinderL.filter(k=>(k.noten||[]).length).length,lsS=kinderL.filter(k=>(k.noten||[]).some(x=>x.art==="s")).length,lsM=kinderL.filter(k=>(k.noten||[]).some(x=>x.art==="m")).length;
  const nvN=kinderL.filter(k=>k.kurse&&Object.keys(k.kurse).length).length,lbN=kinderL.filter(k=>k.leb).length;
  const pdfSt=neuest(kinderL.map(k=>k.pdfStand)),lebSt=neuest(kinderL.map(k=>k.leb&&k.leb.stand));
  const ftAll=await fehltage(K.gid);const ftDa=!!ftAll;const ftStand=ftAll&&ftAll.stand||"";const ftAlt=ftStand?Math.round((new Date(heuteISO())-new Date(ftStand))/864e5):999;
  const kliste=kurslisteVon(K.gid),nv=kursNiveau();const kOffen=kliste?kliste.kurse.filter(c=>!nv[c.id]).length:0;
  const vierN=Object.entries(K.kinder).filter(([k,v])=>{const e=kurseEff(k,v);return Object.keys(KURS_FACH).every(x=>e[x]&&e[x].a)}).length;
  const kursBlock=kliste&&kliste.kurse.length?`<details class="kf-hinweis"${kOffen?" open":""}><summary><b>Kurse aus der Kursliste</b> (${kliste.kurse.length}${kOffen?`, ${kOffen} ohne E/G`:""}) · Stand ${esc(datumDE(kliste.stand))}</summary>
    <p style="margin:6px 0">Einmal je Kurs einstellen, ob E- oder G-Kurs. Das gilt für alle Kinder dieses Kurses (in der Tabelle mit ≡) und für andere Lerngruppen mit derselben Kursliste. Was LEB-online schon kennt oder du von Hand gewählt hast, geht vor.</p>
    <table class="kf-tab" style="width:auto"><thead><tr><th>Fach</th><th>Lehrkraft</th><th>Kinder hier</th><th>Kurs</th></tr></thead><tbody>${kliste.kurse.slice().sort((a,b)=>Object.keys(KURS_FACH).indexOf(a.s)-Object.keys(KURS_FACH).indexOf(b.s)||a.lehrer.localeCompare(b.lehrer)).map(c=>`<tr><td>${esc(c.fach)}</td><td>${esc(c.lehrer)}</td><td class="z">${(kliste.mitglieder[c.id]||[]).length} von ${c.anzahl}</td><td><select class="kf-kurs kf-niveau" data-id="${esc(c.id)}"><option value="">–</option><option${nv[c.id]==="E"?" selected":""}>E</option><option${nv[c.id]==="G"?" selected":""}>G</option></select></td></tr>`).join("")}</tbody></table>
    <button class="btn small ghost" id="kf-kl-weg">Kursliste dieser Lerngruppe entfernen</button></details>`:"";
  const stufe=(da,von)=>!da?"fehlt":da>=von?"ok":"teil";
  const quellen=[
    {st:stufe(lbN,soll),titel:"LEB-online: Sammler laufen lassen",info:lbN?`${lbN} von ${soll} Kindern${lebSt?", Stand "+datumDE(lebSt):""}`:"noch nicht gesammelt",
     wie:`In LEB-online <b>Klassenbewertungen › ${kl} › Schüler</b> öffnen, im grünen Kasten des Helfers alle Häkchen lassen und „Für die Konferenz-Mappe sammeln“ klicken. Der Helfer holt Fehltage, AV/SV, Abschluss, Zeugnisnoten, die Excel-Leistungsübersicht und auch die beiden PDFs unten. Danach diese Mappe neu öffnen.`},
    {st:!lsN?"fehlt":lsN<soll||lsS<lsN*0.5||lsM<lsN*0.5?"teil":"ok",titel:"PDF „Lernstandskontrolle“ (alle Einzelnoten)",info:lsN?`${lsN} von ${soll} Kindern, ${lsS} mit schriftlichen, ${lsM} mit mündlichen Noten${pdfSt?", Stand "+datumDE(pdfSt):""}${lsS<lsN*0.5||lsM<lsN*0.5?" · <b>eine Leistungsart fehlt wohl</b>":""}`:"fehlt",
     wie:`Holt der Sammler mit. Von Hand: LEB-online <b>Klassenbewertungen › ${kl} › Berichte › Lernstandskontrolle</b>, bei Leistungsart <b>beide</b> markieren (${window.SA_MAC?"⌘":"Strg"} gedrückt halten), Schüler „alle“, Drucken, PDF speichern und unten hineinziehen.`},
    {st:stufe(nvN,soll),titel:"PDF „Niveaustufen“ (Kurse E/G)",info:nvN?`${nvN} von ${soll} Kindern`:"fehlt",
     wie:`Holt der Sammler mit. Von Hand: LEB-online <b>Klassenbewertungen › ${kl} › Berichte › Niveaustufen</b>, PDF speichern und unten hineinziehen.`},
    {st:!kliste?"fehlt":kOffen?"teil":"ok",titel:"Kursliste (wer ist in welchem D/M/E/NW-Kurs)",info:!kliste?"fehlt":`${kliste.kurse.length} Kurse${kOffen?`, bei ${kOffen} noch E/G einstellen`:""}; alle vier Kurse bekannt bei ${vierN} von ${kinderL.length} Kindern`,
     wie:`LEB-online <b>Berichtswesen › Kursliste</b> öffnen, Jahrgang ${esc(String(K.jg||""))} wählen und im grünen Kasten des Helfers „Angehakte Kurslisten holen“ klicken (LEB druckt sonst nur einen Kurs je PDF). Danach diese Mappe neu öffnen. Danach bei „Kurse aus der Kursliste“ je Kurs einmal E oder G einstellen; das gilt dann für alle Kinder des Kurses.`},
    {st:ohne.length?"teil":soll?"ok":"fehlt",titel:"Kürzelliste passt",info:ohne.length?`${ohne.length} ${ohne.length===1?"Name":"Namen"} aus LEB nicht zugeordnet (siehe unten)`:soll?`${soll} Kinder in der Kürzelliste`:"keine Kürzelliste",
     wie:`Namen in „Namen & Kürzel“ der Lerngruppe ergänzen oder so schreiben wie in LEB-online.`},
    {st:!ftDa?"fehlt":ftAlt>1?"teil":"ok",titel:"Fehlzeiten aus WebUntis (zählen für die Mappe)",info:!ftDa?"noch nicht geholt":ftAlt===0?"Stand heute":`Stand ${datumDE(ftStand)}${ftAlt>1?" · bitte frisch holen":""}`,
     wie:`<button class="btn small" id="kf-fz-holen">Jetzt frisch aus WebUntis holen</button> Öffnet die Fehlzeiten-Ampel dieser Lerngruppe und holt die Abwesenheiten des Schuljahres. Dort „Speichern“ klicken, dann geht es zurück in die Mappe. LEB-Fehltage stehen nur noch als Vergleich im Zeiger (⚑ = weicht ab).`}];
  if(!eintrag)quellen.push({st:"frei",titel:"Wer hat schon Zeugnisnoten eingetragen?",info:"freiwillig, noch nicht geprüft",wie:`In LEB-online <b>Klassenbewertungen › ${kl} › Schüler</b> öffnen und im Kasten „Zeugnisnoten der Klasse“ auf „Wer hat schon eingetragen?“ klicken.`});
  if(!zeugnisse().length)quellen.push({st:"frei",titel:"Frühere Zeugnisse (Notensprünge)",info:"freiwillig, noch nicht geholt",wie:`In LEB-online unter <b>Klassenbewertungen</b> das letzte Schuljahr wählen, die frühere Klasse öffnen (› Schüler) und im Kasten „Zeugnisnoten der Klasse“ den Punkt „Zeugnisverlauf“ aufklappen. Danach diese Mappe neu öffnen.`});
  const pflicht=quellen.filter(q=>q.st!=="frei"),okZahl=pflicht.filter(q=>q.st==="ok").length,alleOk=okZahl===pflicht.length;
  const weiterKey="konf-weiter:"+K.gid,weiterWert=(K.stand||"")+"|"+lebSt;const weiter=store.get(weiterKey,"")===weiterWert;
  const sperre=n&&!alleOk&&!weiter;
  const ZEICHEN={ok:"✓",teil:"◑",fehlt:"○",frei:"·"};
  const start=`<details class="kf-start"${alleOk?"":" open"}><summary><b>Sind alle Daten da?</b> ${okZahl} von ${pflicht.length} Quellen vollständig${alleOk?" ✓":""}</summary>
    <ol class="kf-quellen">${quellen.map(q=>`<li class="${q.st}"><span class="kf-st">${ZEICHEN[q.st]}</span><div><b>${q.titel}</b> · <span class="kf-info">${q.info}</span><div class="kf-wie">${q.wie}</div></div></li>`).join("")}</ol>
    ${kursBlock}
    <div class="kf-drop" id="kf-drop">LEB-PDFs hierher ziehen („Lernstandskontrolle“ für alle Schüler, „Niveaustufen“) oder <label class="btn small ghost" style="display:inline-flex">auswählen<input type="file" id="kf-datei" accept=".pdf" multiple hidden></label></div>
    ${sperre?`<div class="actions"><button class="btn primary" id="kf-weiter">Trotzdem zur Mappe</button><span class="note">Die Mappe rechnet dann nur mit dem, was da ist.</span></div>`:""}</details>`;
  const aufbauLeb=Object.values(K.kinder).map(k=>k.leb&&k.leb.aufbau).find(Boolean)||"";
  slot.innerHTML=`<div class="panel" role="region" aria-label="Konferenz-Mappe"><h4>Konferenz-Mappe ${esc(K.gid)}${K.stand?` <small style="font-weight:400;font-size:13px;color:var(--muted)">Stand ${esc(datumDE(K.stand))}</small>`:""}</h4>
    ${meldung?`<div class="kf-hinweis">${meldung}</div>`:""}
    ${verlInfo?`<div class="kf-hinweis" role="status">${verlInfo}</div>`:""}
    ${start}<div class="kf-rest"${sperre?" hidden":""}>
    ${lebInfo.neu?`<div class="kf-hinweis">${lebInfo.neu} ${lebInfo.neu===1?"Bewertungsformular":"Bewertungsformulare"} aus LEB-online übernommen (Fehltage, AV/SV, Abschluss).</div>`:""}
    ${eintragHTML(eintrag,kl)}${verlHtml}
    ${eineF.size?`<div class="kf-hinweis">Bisher nur eine Note (laut PDF/LEB, zu Schuljahresbeginn normal; Note steht damit auf schmaler Grundlage): ${[...eineF].sort((a,b)=>b[1]-a[1]).map(([f,c])=>`${esc(f)} bei ${c} ${c===1?"Kind":"Kindern"}`).join(", ")}.</div>`:""}
    ${pruefK.length?`<details class="kf-hinweis"${pruefK.length<=8?" open":""}><summary><b>Plausibilitätsprüfung: Hinweise bei ${pruefK.length} ${pruefK.length===1?"Kind":"Kindern"}</b> (aufklappen)</summary><ul>${pruefK.map(([k,l])=>`<li><b>${esc(k)}</b>: ${l.map(esc).join(" · ")}</li>`).join("")}</ul></details>`:""}
    ${grenz.length?`<details class="kf-hinweis"${grenz.length<=10?" open":""}><summary><b>${grenz.length} ${grenz.length===1?"Grenzfall":"Grenzfälle"} zum Nachsehen</b> (Schnitt x,35 bis x,65, in der Tabelle mit ◐; x,5 ist zugunsten des Kindes gerundet)</summary><ul>${grenz.map(g=>`<li>${esc(g.k)} ${esc(spalte(g.f))}: ${fmt(g.w)} → ${g.note}</li>`).join("")}</ul></details>`:""}
    ${abw.length?`<div class="kf-hinweis"><b>Abgleich PDF ↔ LEB-online: ${abw.length} ${abw.length===1?"Abweichung":"Abweichungen"}</b> (Zeugnisnote ≠ gerundeter PDF-Schnitt, andere Notenzahl oder LEB-Ergebnis weicht um 0,5 oder mehr ab; in der Tabelle mit ⚑ markiert). Die Mappe rechnet mit der aktuelleren bzw. vollständigeren Quelle: zuerst mehr Noten, dann jüngste Note, dann jüngerer Stand. Für einen neuen Stand: PDF neu drucken bzw. in LEB neu sammeln.<ul>${abw.slice(0,30).map(a=>`<li>${esc(a.k)} ${esc(a.fach)}: PDF ${fmt(a.pdf)}, ${esc(a.art)} ${a.art==="Zeugnisnote"?a.leb:fmt(a.leb)}${a.besser?` → <b>${a.besser==="pdf"?"PDF":a.besser==="leb"?"LEB":"Zeugnisnote"} gilt</b>`:" → <b>unklar, bitte prüfen</b>"}${a.grund?` (${esc(a.grund)})`:""}</li>`).join("")}</ul></div>`:""}
    ${lebInfo.offen?`<div class="kf-hinweis">${lebInfo.offen} gemerkte ${lebInfo.offen===1?"Formular passt":"Formulare passen"} zu keinem Kind dieser Lerngruppe (andere Klasse oder Name abweichend geschrieben). Sie verfallen nach 12 Stunden.</div>`:""}
    ${asvFehlt&&!sperre?`<p class="note"><b>AV/SV und Fehltage aus LEB-online:</b> Öffne in LEB-online <b>Klassenbewertungen › ${esc(K.gid.split("-")[0])} › Schüler › Bewerten</b> nacheinander für jedes Kind (am besten mit „AV / SV einblenden“). Der Helfer merkt sich dabei Fehltage, AV/SV und Abschluss, er ändert nichts. Danach diese Mappe neu öffnen.</p>`:""}
    ${aufbauLeb&&!Object.values(K.kinder).some(k=>k.leb&&(k.leb.faecher.length||Object.keys(k.leb.summen.av||{}).length))?`<div class="kf-hinweis"><b>Die AV/SV der Fachlehrkräfte habe ich auf der LEB-Seite noch nicht gefunden.</b> Hier der Aufbau ohne Namen; schick ihn der KI, dann wird es angepasst.<textarea class="kf-aufbau" readonly>${esc(aufbauLeb)}</textarea><button class="btn small" id="kf-aufbau-leb">Aufbau kopieren</button></div>`:""}
    ${ohne.length?`<div class="kf-hinweis"><b>${ohne.length} ${ohne.length===1?"Name":"Namen"} nicht zugeordnet</b> (nur hier sichtbar, nicht gespeichert). Bitte in „Namen & Kürzel“ ergänzen oder die Schreibweise angleichen:<ul>${ohne.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>`:""}
    ${aufbau?`<div class="kf-hinweis"><b>Diesen Bericht kenne ich noch nicht.</b> Unten steht sein Aufbau ohne Namen. Wenn du ihn kopierst und der KI schickst, kann er eingebaut werden.<textarea class="kf-aufbau" id="kf-aufbau" readonly>${esc(aufbau)}</textarea><button class="btn small" id="kf-aufbau-kopie">Aufbau kopieren</button></div>`:""}
    ${aktenNeu.length?`<div class="kf-hinweis"><b>Kurse in die Akten übernehmen?</b> LEB-online kennt ${aktenNeu.length} Kurs-Einstufungen (E oder G in D, M, E, NW), die in den Schülerakten noch fehlen. Für die Mappe ist das nicht nötig, sie zeigt die Kurse schon. Für Lernpläne, Elterngespräche und Zeugnisse ist es praktisch: Der Knopf schreibt je Kind und Fach eine Zeile wie „Kurs Mathematik: E-Kurs“ in den Bereich Lernstand. <button class="btn small" id="kf-akten">${aktenNeu.length} Kurse in die Akten schreiben</button></div>`:""}
    ${n?`<div class="actions"><button class="btn small" type="button" id="kf-gruende" title="Begründung der Abschlussprognose bei allen Kindern zeigen oder verbergen (einzeln: Klick auf die Prognose)">${gruendeAuf?"Begründungen zuklappen":"Alle Begründungen aufklappen"}</button></div>`+tab:`<p class="note">Noch keine Daten für ${esc(K.gid)}.</p>`}
    </div><div class="actions"${sperre?" hidden":""}>${n?`<button class="btn primary" id="kf-claude">Tischvorlage mit KI</button><button class="btn" id="kf-folie" title="Eine Seite je Kind zum Zeigen (Vollbild) oder Drucken: Noten, Abschlussprognose, Fehlzeiten, AV/SV">Folien je Kind</button><button class="btn ghost" id="kf-kopie">Tabelle kopieren (nur Kürzel)</button><button class="btn ghost" id="kf-export" title="Excel-Datei (CSV) mit Vor- und Nachnamen, wird nur auf diesem Rechner gespeichert">Mit Namen exportieren</button>`:""}
      <label style="display:inline-flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" id="kf-namen"${zeigeNamen?" checked":""}> Namen zeigen</label>
      ${n?`<button class="btn ghost small" id="kf-leeren">Daten löschen</button>`:""}<span class="toast" id="kf-toast" role="status"></span></div></div>`;
  slot.querySelectorAll("select.kf-niveau").forEach(sel=>sel.addEventListener("change",()=>{const m=kursNiveau();if(sel.value)m[sel.dataset.id]=sel.value;else delete m[sel.dataset.id];store.set("konf-kursniveau",m);zeichnen()}));
  if($("#kf-kl-weg"))$("#kf-kl-weg").addEventListener("click",()=>{store.set(KL(K.gid),null);zeichnen("Kursliste entfernt.")});
  if($("#kf-fz-holen"))$("#kf-fz-holen").addEventListener("click",()=>{store.set("fz-auto-holen",K.gid);if(typeof gruppeZeigen==="function")gruppeZeigen(K.gid,"fehlzeiten");else if(window.saFehlzeiten)saFehlzeiten.zeigen(K.gid)});
  if($("#kf-weiter"))$("#kf-weiter").addEventListener("click",()=>{store.set(weiterKey,weiterWert);zeichnen()});
  const drop=$("#kf-drop");
  drop.addEventListener("dragover",e=>{e.preventDefault();drop.classList.add("ueber")});drop.addEventListener("dragleave",()=>drop.classList.remove("ueber"));
  drop.addEventListener("drop",e=>{e.preventDefault();drop.classList.remove("ueber");einlesen([...e.dataTransfer.files])});
  $("#kf-datei").addEventListener("change",e=>einlesen([...e.target.files]));
  $("#kf-namen").addEventListener("change",e=>{store.set("namen-zeigen",e.target.checked);zeichnen()});
  if($("#kf-aufbau-kopie"))$("#kf-aufbau-kopie").addEventListener("click",()=>kopieren(aufbau));
  if($("#kf-aufbau-leb"))$("#kf-aufbau-leb").addEventListener("click",()=>kopieren(aufbauLeb));
  if($("#kf-kopie"))$("#kf-kopie").addEventListener("click",async()=>kopieren(await tabelle(K,"tsv")));
  if($("#kf-export"))$("#kf-export").addEventListener("click",async()=>{
    const csv=await tabelle(K,"csv",namen);const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
    a.download=`Konferenz-${K.gid}-${heuteISO()}-mit-Namen.csv`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
    const x=$("#kf-toast");if(x)x.textContent="Gespeichert im Download-Ordner. Enthält Namen: nicht an die KI geben."});
  if($("#kf-claude"))$("#kf-claude").addEventListener("click",anClaude);
  const folie=async k=>{if(!window.saFolie)return;saFolie.zeigen(await folienDaten(),k)};
  if($("#kf-folie"))$("#kf-folie").addEventListener("click",()=>folie(""));
  slot.querySelectorAll("button.kf-fo").forEach(b=>b.addEventListener("click",()=>folie(b.dataset.k)));
  slot.querySelectorAll("select.kf-kurs:not(.kf-niveau)").forEach(sel=>sel.addEventListener("change",async()=>{
    const k=sel.dataset.k,s=sel.dataset.s,a=sel.value;K.kinder[k]=K.kinder[k]||{};const h=K.kinder[k].kurseHand=K.kinder[k].kurseHand||{};
    if(a&&!h[s]&&a===sel.dataset.auto)return;   // gleicher Wert wie die Quelle: nichts zu tun
    if(a)h[s]=a;else delete h[s];let msg="";
    try{await speichern(K);if(a&&akteVon(K.gid,k)){const m=await akteSchreiben(k,[kursZeile(s,a,"Lehrkraft (Startseite, Konferenz-Mappe)","Beobachtung")]);if(m){await aktenNeuLesen();msg=`Kurs ${KURS_FACH[s]} ${a} für ${k} in die Akte geschrieben.`}}}
    catch(e){msg="Speichern ging nicht: "+esc(e.message||e)}
    zeichnen(msg)}));
  if($("#kf-akten"))$("#kf-akten").addEventListener("click",async()=>{let m=0;
    try{const pro={};for(const x of aktenNeu)(pro[x.k]=pro[x.k]||[]).push(kursZeile(x.s,x.a,"LEB-online Niveaustufen (Startseite, Konferenz-Mappe)","Beleg"));
      for(const [k,l] of Object.entries(pro))m+=await akteSchreiben(k,l);await aktenNeuLesen();zeichnen(`${m} ${m===1?"Kurs":"Kurse"} in die Akten geschrieben.`)}
    catch(e){zeichnen("In die Akten schreiben ging nicht: "+esc(e.message||e))}});
  slot.querySelectorAll("details[data-klapp-kf]").forEach(d=>d.addEventListener("toggle",e=>{if(e.target===d)store.set(d.dataset.klappKf,d.open)}));
  if($("#kf-gruende"))$("#kf-gruende").addEventListener("click",()=>{store.set("konf-gruende-auf",!store.get("konf-gruende-auf",false));zeichnen()});
  if($("#kf-leeren"))$("#kf-leeren").addEventListener("click",async()=>{if(!confirm(`Konferenz-Daten von ${K.gid} löschen? Die Akten bleiben unverändert.`))return;K={gid:K.gid,jg:K.jg,stand:"",quellen:[],kinder:{}};ohne=[];
    try{const d=await (await (await sdSchreib()).getDirectoryHandle("ausgaben")).getDirectoryHandle("konferenz");for(const e of [".json",".tsv"])try{await d.removeEntry(DATEI(K.gid)+e)}catch{}}catch{}zeichnen("Gelöscht.")});
}
async function kopieren(t){try{await navigator.clipboard.writeText(t);const x=$("#kf-toast");if(x){x.textContent="Kopiert";setTimeout(()=>x.textContent="",2000)}}catch{}}

async function einlesen(dateien,kopf){
  const namen=await namenLesen(K.gid);const meld=kopf?[kopf]:[];let neu=0,zugeordnet=0;
  for(const f of dateien){
    let z;try{z=await pdfZeilen(await f.arrayBuffer())}catch(e){meld.push(`Eine Datei ließ sich nicht als PDF lesen.`);continue}
    const art=artVon(z);
    if(art==="lernstand"){
      const r=lernstandLesen(z);if(!K.jg)K.jg=jgAus(r.klasse);let n=0;
      for(const kind of r.kinder){const k=zuordnen(kind.roh,namen);if(!k){if(kind.roh&&!ohne.includes(kind.roh))ohne.push(kind.roh);continue}
        K.kinder[k]=K.kinder[k]||{};K.kinder[k].noten=kind.noten;K.kinder[k].pdfStand=f.lastModified?new Date(f.lastModified).toISOString().slice(0,10):heuteISO();n++}
      zugeordnet+=n;meld.push(`Lernstandskontrolle: ${n} von ${r.kinder.length} ${r.kinder.length===1?"Kind":"Kindern"} übernommen.`);if(n)neu++;
      if(!K.quellen.includes("LEB Lernstandskontrolle"))K.quellen.push("LEB Lernstandskontrolle");
    }else if(art==="kursliste"){
      const kurse=kurslisteLesen(z);const alt=kurslisteVon(K.gid)||{kurse:[],mitglieder:{}};const l={stand:heuteISO(),kurse:alt.kurse.slice(),mitglieder:{...alt.mitglieder}};let n=0;const gesehen=new Set();
      for(const c of kurse){if(!c.s)continue;let id=`${c.sj}|${c.fach}|${c.lehrer}`;let i=2;while(gesehen.has(id))id=`${c.sj}|${c.fach}|${c.lehrer}|${i++}`;gesehen.add(id);
        const mit=[];for(const x of c.kinder){const k=zuordnen(x.roh,namen);if(k&&!mit.includes(k))mit.push(k)}
        l.kurse=l.kurse.filter(y=>y.id!==id);if(mit.length){l.kurse.push({id,fach:c.fach,s:c.s,lehrer:c.lehrer,sj:c.sj,anzahl:c.kinder.length});l.mitglieder[id]=mit;n+=mit.length}else delete l.mitglieder[id]}
      store.set(KL(K.gid),l);zugeordnet+=n;
      const dkm=kurse.filter(c=>c.s).length;
      meld.push(`Kursliste: ${kurse.length} ${kurse.length===1?"Kurs":"Kurse"} gelesen, davon ${dkm} in D/M/E/NW; ${n} Zuordnungen zu Kindern dieser Lerngruppe. Stelle unten bei „Kurse aus der Kursliste“ je Kurs E oder G ein.`);if(n)neu++;
      if(!K.quellen.includes("LEB Kursliste"))K.quellen.push("LEB Kursliste");
    }else if(art==="niveau"){
      const r=niveauLesen(z);let n=0;
      for(const kind of r.kinder){const k=zuordnen(kind.roh,namen);if(!k){if(kind.roh&&!ohne.includes(kind.roh))ohne.push(kind.roh);continue}
        K.kinder[k]=K.kinder[k]||{};K.kinder[k].kurse=kind.kurse;n++}
      zugeordnet+=n;meld.push(`Niveaustufen: ${n} von ${r.kinder.length} Kindern übernommen.`);if(n)neu++;
      if(!K.quellen.includes("LEB Niveaustufen"))K.quellen.push("LEB Niveaustufen");
    }else{aufbau=aufbauText(z);meld.push("Ein Bericht hat ein unbekanntes Format (siehe unten).")}
  }
  if(neu){K.stand=heuteISO();try{await speichern(K);meld.push(`Gespeichert unter ${esc(sdPfad("ausgaben/konferenz/"+DATEI(K.gid)+".tsv"))} (nur Kürzel).`)}catch(e){meld.push("Speichern ging nicht: "+esc(e.message||e))}}
  await zeichnen(meld.join("<br>"));return zugeordnet;
}
/* PDFs, die der Helfer in LEB-online geholt hat (leb-zusatz.js, chrome.storage.local saLebPdf, nur in diesem Browser):
   einlesen wie hineingezogene Dateien, danach löschen. Nur wenn die Klasse zur Lerngruppe passt. */
async function lebPdfHolen(){
  try{if(!(window.chrome&&chrome.storage&&chrome.storage.local))return false;
    const {saLebPdf:x}=await chrome.storage.local.get("saLebPdf");if(!x||!x.dateien||!x.dateien.length)return false;
    if(Date.now()-x.zeit>12*3600e3){await chrome.storage.local.remove("saLebPdf");return false}
    if(x.klasse&&!K.gid.toLowerCase().startsWith(String(x.klasse).toLowerCase().replace(/\s+/g,"")))return false;
    const files=x.dateien.map(d=>{const bin=atob(d.b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new File([u],d.name,{type:"application/pdf",lastModified:x.zeit})});
    const n=await einlesen(files,`Vom Helfer in LEB-online geholt (${new Date(x.zeit).toLocaleString("de-DE",{dateStyle:"short",timeStyle:"short"})}):`);
    if(n||x.klasse)await chrome.storage.local.remove("saLebPdf");return true}catch{return false}
}

/* Kurslisten, die der Helfer auf Berichtswesen › Kursliste geholt hat (local saLebKursliste, 12 h): je Lerngruppe einmal einlesen. */
async function lebKurslisteHolen(){
  try{if(!(window.chrome&&chrome.storage&&chrome.storage.local))return false;
    const {saLebKursliste:x}=await chrome.storage.local.get("saLebKursliste");if(!x||!x.dateien||!x.dateien.length)return false;
    if(Date.now()-x.zeit>12*3600e3){await chrome.storage.local.remove("saLebKursliste");return false}
    const merk="konf-kursliste-zeit:"+K.gid;if(store.get(merk,0)>=x.zeit)return false;store.set(merk,x.zeit);
    const files=x.dateien.map(d=>{const bin=atob(d.b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new File([u],d.name,{type:"application/pdf",lastModified:x.zeit})});
    await einlesen(files,`${files.length} Kurslisten vom Helfer aus LEB-online:`);return true}catch{return false}
}

/* Daten für die Schülerfolie (folie.js): Zeilen der Mappe, Einzelnoten, Namen (nur im Browser) und Fehlzeiten-Ampel */
async function folienDaten(){
  const t=await tabelle(K,"html");const namen=await namenLesen(K.gid);const ein={};for(const k of Object.keys(K.kinder))ein[k]=noten(K.kinder[k]);
  // Notiz je Kind (Bemerkungen, Empfehlung, Förderung): in konferenz-<gruppe>.json im Schülerdaten-Ordner, nicht in der .tsv
  const notiz=k=>(K.kinder[k]&&K.kinder[k].notiz)||"";
  const notizSetzen=async(k,text)=>{K.kinder[k]=K.kinder[k]||{};const t=String(text||"").trim();if(t)K.kinder[k].notiz=t;else delete K.kinder[k].notiz;await speichern(K)};
  return {gid:K.gid,jg:K.jg,stand:K.stand,quellen:K.quellen,out:t.out,faecher:t.faecher,namen,ein,ft:await fehltage(K.gid),fachKey,spalte,grenzfall,notiz,notizSetzen};
}
async function anClaude(){
  const t=await tabelle(K,"tsv");
  oeffne({id:"konferenz-mappe",titel:"Tischvorlage mit KI",typ:"claude",plugin:true,felder:[],auftrag:
`Zeugnis vorbereiten (zeugnis-vorbereiten): Erstelle die Tischvorlage für die Konferenz der Lerngruppe ${K.gid}.
Daten aus LEB-online und der Fehlzeiten-Ampel (nur Kürzel), gespeichert unter ${sdPfad("ausgaben/konferenz/"+DATEI(K.gid)+".tsv")}:

${t}
Die Fachschnitte sind aus den Einzelnoten in LEB-online berechnet, keine festgelegten Zeugnisnoten. Die Prognose ist eine Einschätzung nach AVO-Sek I ohne mündliches Prüfungsfach. Hebe Kinder mit Abschlussgefährdung, Kurswechseln und auffälligen Fehlzeiten hervor.`});
}

window.saKonferenz={zeigen,gewicht:gewichtLerngruppe,oeffnen:gid=>{gid=gid||store.get("konf-gruppe","")||((ordner.gruppen.find(x=>/^\d+[a-z]/i.test(x.id))||ordner.gruppen[0]||{}).id);if(typeof gruppeZeigen==="function")return gruppeZeigen(gid,"konferenz");return zeigen(gid)},
  folienDaten:()=>K?folienDaten():null,_test:{kurslisteLesen,noten,abgleich,plausibel,rundeKind,zuordnen,pdfZeilen,artVon,lernstandLesen,niveauLesen,aufbauText,fachnoten,prognose,begruendung,setK:x=>{K=x;if(x)gewichteSetzen(x)},gewichteLeb,anteilM,verlauf,verlKey,verlaufUebernehmen,getK:()=>K,tabelle:f=>tabelle(K,f)}};
})();
