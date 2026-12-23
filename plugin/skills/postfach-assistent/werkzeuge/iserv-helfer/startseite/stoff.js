/* schulassistenz · Stoff & Themen (Startseite › Lerngruppen › Reiter „Stoff & Themen“, ab Helfer 0.65)
   1. Themenliste: alle Themen, die im Klassenbuch von WebUntis für den eigenen Kurs stehen (Bericht „Arbeitsbericht pro Unterricht“), für Klausur,
      Kursheft oder Vertretung. Die Spalte mit den Abwesenden verwirft schon der Hintergrund.
   2. Verpasster Stoff: je Kind die versäumten Stunden mit Thema und Hausaufgabe. Für die eigene Klasse alle Fächer, für einen Kurs dessen Stunden.
      Namen ersetzt verarbeiten() aus fehlzeiten.js sofort durch Kürzel.
   Nichts wird gespeichert: Die Texte stammen von Kolleginnen und Kollegen und könnten Namen enthalten. Sie bleiben nur in diesem Fenster stehen.
   Namen aus den Kürzellisten werden in den Texten durch Kürzel ersetzt, bevor sie angezeigt oder kopiert werden. */
(function(){
"use strict";
if(!window.saWuMehr)return;
const H=saFehlzeiten.hilfe,W=saWuMehr;
const daten=new Map();            // „ansicht|gruppe“ → {stand,von,bis,quelle,…}, nur solange die Seite offen ist
let gid="",jetzt=null,kind="";    // jetzt = laufender Abruf
const sicht=()=>store.get("st-sicht","themen")==="verpasst"?"verpasst":"themen";
const gruppe=()=>ordner.gruppen.find(g=>g.id===gid)||{};
const plus=(iso,n)=>{const d=new Date(iso+"T12:00:00");d.setDate(d.getDate()+n);return isoTag(d)};
const stdText=(a,b)=>!a?"":a===b?`${a}. Std.`:`${a}.–${b}. Std.`;
const mehr=(n,ein,viele)=>`${n} ${n===1?ein:viele}`;
const ohneText=t=>!t||/^[-–—.\s]*$/.test(t);

/* ---------- Zeitraum ---------- */
const ZEIT={jahr:"Ganzes Schuljahr",halb:"Seit 1. Februar",w4:"Letzte 4 Wochen",w2:"Letzte 2 Wochen",eigen:"Eigener Zeitraum"};
const zeitWahl=()=>{const z=store.get("st-zeit-"+sicht(),sicht()==="themen"?"jahr":"w2");return ZEIT[z]&&(z!=="halb"||zweites())?z:"jahr"};
const zweites=()=>{const m=new Date().getMonth();return m>=1&&m<7};
function zeitraum(sj){   // sj: {von,bis} des Schuljahres, vor dem ersten Abruf noch unbekannt
  const h=heuteISO(),bis=sj&&sj.bis<h?sj.bis:h,j=new Date().getMonth()>=7?new Date().getFullYear():new Date().getFullYear()-1,start=sj?sj.von:j+"-08-01",z=zeitWahl();
  const e=store.get("st-eigen-"+sicht(),null)||{},ab=x=>x<start?start:x;
  if(z==="eigen"&&e.von&&e.bis&&e.von<=e.bis)return {von:ab(e.von),bis:e.bis>bis?bis:e.bis};
  return {von:z==="w2"?ab(plus(bis,-14)):z==="w4"?ab(plus(bis,-28)):z==="halb"?ab(j+1+"-02-01"):start,bis};
}

/* ---------- Zuordnen: welche Stunde hat das Kind versäumt? ----------
   Fehlstunde (Datum, Stundennummer, Fach, Lehrkraft) → Zeile im Arbeitsbericht. Parallelkurse mit gleichem Fach unterscheidet die Lehrkraft,
   zuerst wörtlich („Abc (Def)“ = Vertretung), dann ohne den Zusatz in Klammern. Am 23.12.2026 im echten WebUntis: 935 von 935 eindeutig. */
const kern=s=>String(s||"").replace(/\s*\(.*$/,"").trim(),gleich=(a,b)=>String(a||"").trim().toLowerCase()===String(b||"").trim().toLowerCase();
const fachGleich=(a,b)=>gleich(String(a||"").trim().slice(0,20),String(b||"").trim().slice(0,20));   // verarbeiten() kürzt Fachnamen auf 20 Zeichen
function zuordnen(fehl,stoff,haus){
  const tage=new Map();for(const s of stoff)(tage.get(s.tag)||tage.set(s.tag,[]).get(s.tag)).push(s);
  const je=new Map();
  for(const f of fehl){
    const amTag=tage.get(f.tag)||[];let l=f.nr?amTag.filter(s=>s.a<=f.nr&&f.nr<=s.b&&(!f.fach||fachGleich(s.fach,f.fach))):amTag;
    if(f.nr&&l.length>1){const w=l.filter(s=>gleich(s.lehr,f.lehr)),k=l.filter(s=>gleich(kern(s.lehr),kern(f.lehr)));l=w.length?w:k.length?k:l}
    const treffer=f.nr?(l.length?[l.find(s=>!ohneText(s.thema))||l[0]]:[{tag:f.tag,a:f.nr,b:f.nr,fach:f.fach,lehr:f.lehr,thema:"",ohneZeile:true}]):l.length?l:[{tag:f.tag,a:0,b:0,fach:f.fach||"",lehr:"",thema:"",ohneZeile:true}];
    const m=je.get(f.k)||je.set(f.k,new Map()).get(f.k);
    for(const s of treffer){const key=s.ohneZeile?["x",s.tag,s.a,s.fach].join("|"):s,x=m.get(key)||{...s,std:0,unklar:!!f.nr&&l.length>1};x.std+=f.nr||treffer.length===1?f.std:Math.max(1,s.b-s.a+1);m.set(key,x)}
  }
  const hausFuer=s=>{if(s.haus)return [{text:s.haus,faellig:""}];const am=(haus||[]).filter(h=>h.tag===s.tag&&gleich(h.fach,s.fach));if(!am.length)return [];
    const gruppen=new Set((tage.get(s.tag)||[]).filter(x=>gleich(x.fach,s.fach)).map(x=>kern(x.lehr).toLowerCase()));
    return am.filter(h=>gruppen.size<2||(h.lehr&&String(s.lehr).toLowerCase().includes(h.lehr.toLowerCase())))};
  return [...je].map(([k,m])=>{const zeilen=[...m.values()].sort((x,y)=>(x.tag+String(x.a).padStart(2,"0")).localeCompare(y.tag+String(y.a).padStart(2,"0"))).map(s=>({...s,ha:hausFuer(s)}));
    return {k,zeilen,std:zeilen.reduce((n,z)=>n+z.std,0),tage:new Set(zeilen.map(z=>z.tag)).size,ohne:zeilen.filter(z=>ohneText(z.thema)).length}}).sort((a,b)=>a.k.localeCompare(b.k,"de",{numeric:true}));
}
/* Gleiche Themen hintereinander zusammenfassen */
function buendeln(zeilen){
  const aus=[];for(const z of zeilen){const v=aus[aus.length-1];if(v&&!ohneText(z.thema)&&gleich(v.thema,z.thema)){v.zeilen.push(z);v.std+=z.b-z.a+1}else aus.push({thema:z.thema,zeilen:[z],std:z.b-z.a+1})}return aus;
}

/* ---------- Holen ---------- */
async function holen(opt){
  const box=$("#st-box"),host=W.kann()?await W.host():"";
  if(!host){if(box)box.innerHTML=`<div class="fz-warn">Der Helfer kennt die Adresse deiner Schule in WebUntis noch nicht. <div class="fz-ja"><button class="btn small primary" id="st-einr">WebUntis einrichten</button></div></div>`;if($("#st-einr"))$("#st-einr").addEventListener("click",()=>saAnsicht.geheZu("einstellungen"));return}
  if(jetzt)jetzt.stopp();
  const g=gid,s=sicht(),l=jetzt=W.lauf(host),da=()=>jetzt===l&&gid===g&&sicht()===s&&$("#st-box"),melde=t=>{if(da())W.melden($("#st-box"),t,l)};
  try{
    melde("Frage WebUntis …");
    const q=await l.ruf("wu-fehlzeiten","quellen"),fach=((String(gruppe().gruppeText||"").match(/^fach:\s*(.+)$/mi))||[])[1]||"";
    const merker=(store.get("st-quelle-"+s,{})||{})[g],fz=H.quelleGemerkt(g);
    let wahl=opt&&opt.wahl||(opt&&opt.waehlen?null:merker||(s==="verpasst"||(fz&&fz.art==="kurs")?fz:null)),kurse=null;
    if(!wahl&&!(opt&&opt.waehlen)&&s==="verpasst"){const k=q.klassen.find(k=>k.name.toLowerCase()===H.klasseAus(g));if(k)wahl={art:"klasse",name:k.name}}
    if(!wahl||wahl.art==="kurs"){kurse=await l.kurse(melde,opt&&opt.frisch);if(!wahl&&!(opt&&opt.waehlen)){const k=H.kursVorschlag(g,kurse,fach);if(k)wahl={art:"kurs",name:k.name}}}
    const waehlen=grund=>{if(!da())return;const kl=s==="verpasst"?q.klassen.map(k=>({art:"klasse",name:k.name})):[];
      W.quelleWaehlen($("#st-box"),s==="themen"?`Welcher Kurs gehört zu ${g}?`:`Welche Stunden gehören zu ${g}?`,grund||"Deine Wahl merkt sich der Helfer für diese Lerngruppe.",[...kl,...kurse.map(k=>({art:"kurs",...k}))],merker||fz,w=>holen({wahl:w}),{klassen:s==="verpasst",neu:()=>holen({waehlen:true,frisch:true})})};
    if(!wahl)return waehlen();
    const {von,bis}=zeitraum(q),k=wahl.art==="kurs"?kurse.find(k=>k.name===wahl.name):q.klassen.find(k=>k.name===wahl.name);
    if(!k){if(!kurse)kurse=await l.kurse(melde);return waehlen(wahl.art==="kurs"?"Der bisherige Kurs steht nicht mehr in deinem Stundenplan.":`WebUntis führt dich nicht mehr als Klassenleitung der ${wahl.name}.`)}
    const quelle=wahl.art==="kurs"?{art:"kurs",name:k.name,fach:k.fach,klassen:k.klassen}:{art:"klasse",name:k.name},name=quelle.art==="kurs"?H.kursText(quelle):"Klasse "+quelle.name;
    await H.namenWoerterLaden();const pseudo=t=>H.textPseudo(String(t||"")).trim();
    const saeubern=z=>({...z,thema:pseudo(z.thema),bemerkung:pseudo(z.bemerkung),haus:pseudo(z.haus)});
    const erg={stand:Date.now(),sj:{von:q.von,bis:q.bis},von,bis,quelle,name,hinweise:[]};
    melde(`Hole die Themen: ${name} …`);
    if(quelle.art==="kurs")erg.zeilen=(await l.ruf("wu-mehr","themen",{ids:k.nummern,von,bis})).zeilen.map(saeubern);
    else{const a=await l.ruf("wu-mehr","stoff",{klasse:k.id,von,bis});erg.zeilen=a.zeilen.map(saeubern);erg.haus=a.haus.map(h=>({...h,text:pseudo([h.text,h.bemerkung].filter(Boolean).join(" · "))}));if(a.hausFehler)erg.hinweise.push(`Die Hausaufgaben ließen sich nicht lesen (${a.hausFehler}). Die Themen sind vollständig.`)}
    if(s==="verpasst"){
      melde("Hole, wer gefehlt hat …");
      const texte=(await l.ruf("wu-fehlzeiten","bericht",{art:quelle.art==="kurs"?"kurs":"alle",ids:quelle.art==="kurs"?k.nummern:[k.id],von,bis})).texte;let tab=null;
      for(const x of texte){const roh=H.trennZeilen(x),t=quelle.art==="kurs"?H.kursBericht(roh,true):roh;if(!t)throw W.fehler("aufbau","Der Kursbericht aus WebUntis sieht anders aus als erwartet.");if(!tab)tab=t;else tab.push(...t.slice(1))}
      // Was nicht als Fehlzeit zählt (z. B. Schulveranstaltung), führt WebUntis mit 0 Fehlstunden. Den Stoff hat das Kind trotzdem versäumt.
      if(quelle.art==="klasse"){const h=tab[0]||[],c=h.findIndex(x=>/^abwesenheit z(ä|ae)hlt/i.test(x)),f=h.findIndex(x=>/^fehlstd/i.test(x)),m=h.findIndex(x=>/^fehlmin/i.test(x));if(c>=0&&f>=0)for(const z of tab.slice(1))if(/^(false|falsch|nein|0)$/i.test(z[c])&&!(parseFloat(z[f])>0)&&!(parseFloat(z[m])>0))z[f]="1"}
      tab.wuBericht=true;let v={daten:[],fehlend:new Map()};if(tab.length>1)v=await H.verarbeiten([{zeilen:tab,name:""}]);
      const fehl=v.daten.filter(d=>!d.verspaetung&&d.std>0).map(d=>({k:(d.treffer.find(t=>t.gruppe===g)||{}).kuerzel,tag:d.iso,nr:quelle.art==="kurs"?0:d.nr,fach:d.fach,lehr:d.lehr,std:d.std}));
      if(fehl.length&&!fehl.some(f=>f.k)){if(!kurse)kurse=await l.kurse(melde);return waehlen(`Kein Kind aus „${name}“ steht in der Kürzelliste von ${g}. Bitte wähle, was zu dieser Lerngruppe gehört.`)}
      const fremd=new Set(v.daten.filter(d=>!d.treffer.some(t=>t.gruppe===g)).map(d=>d.name)).size;
      if(fremd)erg.hinweise.push(`${mehr(fremd,"Kind aus dem Bericht steht","Kinder aus dem Bericht stehen")} nicht in der Kürzelliste von ${g} und ${fremd===1?"fehlt":"fehlen"} hier.`);
      erg.kinder=zuordnen(fehl.filter(f=>f.k),erg.zeilen,erg.haus);erg.namen=await namenLesen(g);
    }
    if(jetzt!==l)return;
    store.set("st-quelle-"+s,{...(store.get("st-quelle-"+s,{})||{}),[g]:quelle});daten.set(s+"|"+g,erg);
    jetzt=null;if(gid===g&&sicht()===s&&$("#st-box")){if(s==="verpasst"&&!erg.kinder.some(x=>x.k===kind))kind="";zeichnen()}
  }catch(e){if(da())W.fehlerZeigen($("#st-box"),e,host,()=>holen(),"Was schon angezeigt wird, bleibt stehen. In WebUntis wurde nichts geändert.",/^(quelle|recht|aufbau)$/.test(e.art)?[{t:"Anderen Kurs wählen",fn:()=>holen({waehlen:true})}]:[])}
  finally{if(jetzt===l)jetzt=null}
}

/* ---------- Anzeigen ---------- */
const HA=z=>(z.ha||[]).map(h=>`${h.text}${h.faellig?` (bis ${datumDE(h.faellig)})`:""}`);
function themenHTML(d){
  const mitHa=d.zeilen.some(z=>!ohneText(z.haus)),mitBem=d.zeilen.some(z=>!ohneText(z.bemerkung)),bund=store.get("st-bund",true),bem=mitBem&&store.get("st-bem",false);
  if(!d.zeilen.length)return `<p class="lg-leer">In WebUntis steht für ${esc(d.name)} vom ${datumDE(d.von)} bis ${datumDE(d.bis)} kein Lehrstoff. Wähle einen längeren Zeitraum oder trage den Lehrstoff in WebUntis nach.</p>`;
  const b=buendeln(d.zeilen),std=d.zeilen.reduce((n,z)=>n+z.b-z.a+1,0);
  const datum=z=>`${W.tagLang(z.tag)}${z.a?`<div class="nm">${stdText(z.a,z.b)}${z.vertreten?" · vertreten":""}</div>`:""}`;
  const zeilen=bund?b.map(x=>`<tr><td class="st-d">${x.zeilen.length===1?datum(x.zeilen[0]):`${W.tagLang(x.zeilen[0].tag)}<div class="nm">bis ${W.tagLang(x.zeilen[x.zeilen.length-1].tag)} · ${mehr(x.std,"Stunde","Stunden")}</div>`}</td><td>${ohneText(x.thema)?`<span class="nm">ohne Thema</span>`:esc(x.thema)}</td>${mitHa?`<td>${x.zeilen.filter(z=>!ohneText(z.haus)).map(z=>`<div>${esc(z.haus)}</div>`).join("")}</td>`:""}${bem?`<td>${x.zeilen.filter(z=>!ohneText(z.bemerkung)).map(z=>`<div>${esc(z.bemerkung)}</div>`).join("")}</td>`:""}</tr>`)
    :d.zeilen.map(z=>`<tr><td class="st-d">${datum(z)}</td><td>${ohneText(z.thema)?`<span class="nm">ohne Thema</span>`:esc(z.thema)}</td>${mitHa?`<td>${ohneText(z.haus)?"":esc(z.haus)}</td>`:""}${bem?`<td>${ohneText(z.bemerkung)?"":esc(z.bemerkung)}</td>`:""}</tr>`);
  return `<div class="wm-druck"><h3>Themenliste ${esc(d.name)}</h3><p>${datumDE(d.von)} bis ${datumDE(d.bis)}</p></div>
    <p class="wm-steuer"><b>${mehr(b.length,"Thema","Themen")}</b> in ${mehr(std,"Unterrichtsstunde","Unterrichtsstunden")}. <span class="note">Stunden, für die in WebUntis kein Lehrstoff steht, nennt der Bericht nicht.</span></p>
    <div class="wm-steuer st-opt"><label class="r-skala"><input type="checkbox" id="st-bund"${bund?" checked":""}> Gleiche Themen hintereinander zusammenfassen</label>${mitBem?`<label class="r-skala"><input type="checkbox" id="st-bem"${bem?" checked":""}> Anmerkungen zeigen</label>`:""}</div>
    <div class="fz-tab-wrap st-wrap"><table class="fz-tab st-tab"><thead><tr><th>Datum</th><th class="st-t">Thema</th>${mitHa?`<th class="st-h">Hausaufgaben</th>`:""}${bem?`<th class="st-h">Anmerkung</th>`:""}</tr></thead><tbody>${zeilen.join("")}</tbody></table></div>
    <div class="actions wm-steuer"><button class="btn ghost" id="st-druck">Drucken</button><button class="btn ghost" id="st-text" title="Eine Liste mit Datum und Thema, ohne Anmerkungen">Liste kopieren</button><button class="btn ghost" id="st-tabelle" title="Zum Einfügen in Excel oder Word">Als Tabelle kopieren</button><button class="btn ghost" id="st-klausur" title="Öffnet den Auftrag „Klausur entwerfen“ mit diesen Themen. Du siehst und änderst ihn vor dem Absenden.">Klausur dazu entwerfen …</button><span class="toast" id="st-toast" role="status"></span></div>
    <p class="note wm-steuer">Kopiert werden Datum, Thema und Hausaufgabe. Namen aus deinen Kürzellisten sind durch Kürzel ersetzt. Andere Namen erkennt der Helfer nicht, bitte schau vor dem Weitergeben einmal darüber.</p>`;
}
const themenText=d=>`Themen ${d.name}, ${datumDE(d.von)} bis ${datumDE(d.bis)}\n\n`+buendeln(d.zeilen).filter(x=>!ohneText(x.thema)).map(x=>`- ${datumDE(x.zeilen[0].tag)}${x.zeilen.length>1?" bis "+datumDE(x.zeilen[x.zeilen.length-1].tag):""} (${mehr(x.std,"Std.","Std.")}): ${x.thema.replace(/\s+/g," ")}`).join("\n");
const zelle=t=>String(t||"").replace(/\s+/g," ").trim();
const themenTabelle=d=>["Datum\tStunde\tThema\tHausaufgaben",...d.zeilen.map(z=>[datumDE(z.tag),z.a?z.a===z.b?z.a:`${z.a}–${z.b}`:"",zelle(z.thema),zelle(z.haus)].join("\t"))].join("\n");

const nameVon=(d,k)=>store.get("st-namen",false)&&d.namen&&d.namen[k]?[d.namen[k].vor,d.namen[k].nach].filter(Boolean).join(" "):"";
function verpasstHTML(d){
  const l=d.kinder;   // je Kind: versäumte Stunden mit Thema und Hausaufgabe
  if(!l.length)return `<p class="lg-leer">Vom ${datumDE(d.von)} bis ${datumDE(d.bis)} hat laut WebUntis niemand aus ${esc(gid)} eine ganze Stunde gefehlt (${esc(d.name)}). Für ältere Fehlzeiten wähle oben einen längeren Zeitraum.</p>`;
  const x=l.find(x=>x.k===kind);
  const wahl=`<div class="st-kinder wm-steuer" role="group" aria-label="Kind wählen">${l.map(x=>`<button class="btn small ${x.k===kind?"primary":"ghost"}" data-kind="${esc(x.k)}" aria-pressed="${x.k===kind}"><b>${esc(x.k)}</b>${nameVon(d,x.k)?` ${esc(nameVon(d,x.k))}`:""}<small>${mehr(x.std,"Stunde","Stunden")} an ${mehr(x.tage,"Tag","Tagen")}</small></button>`).join("")}</div>`;
  const kopf=`<p class="wm-steuer"><b>${mehr(l.length,"Kind hat","Kinder haben")}</b> vom ${datumDE(d.von)} bis ${datumDE(d.bis)} Stunden versäumt (${esc(d.name)}). Wähle ein Kind.</p>`;
  if(!x)return kopf+wahl;   // mit gewähltem Kind steht nur dessen Blatt da, die Auswahl wird zur Liste im Kopf
  let tag="";const i=l.indexOf(x),kurs=d.quelle.art==="kurs";
  const z=x.zeilen.map(z=>{const neu=z.tag!==tag;tag=z.tag;const kein=ohneText(z.thema);
    return `<tr class="${neu?"st-neu":""}"><td class="st-d">${neu?W.tagLang(z.tag):""}</td>${kurs?`<td class="st-s">${stdText(z.a,z.b)}</td>`:`<td>${esc(z.fach||"ohne Fach")}<div class="nm">${stdText(z.a,z.b)}</div></td>`}<td>${kein?`<span class="nm">noch kein Thema eingetragen${z.lehr?`, ${esc(kern(z.lehr))} fragen`:""}</span>`:esc(z.thema)}${z.unklar?`<div class="nm">Mehrere Gruppen zur selben Zeit, bitte prüfen.</div>`:""}</td><td>${HA(z).map(h=>`<div>${esc(h)}</div>`).join("")}</td></tr>`}).join("");
  return `<div class="st-blatt"><div class="wm-druck"><h3>Verpasster Stoff ${esc(x.k)}</h3><p>${esc(d.name)} · ${datumDE(d.von)} bis ${datumDE(d.bis)} · Name: ______________________</p></div>
    <div class="st-bkopf wm-steuer"><button class="btn small ghost" id="st-kein" title="Zurück zur Übersicht (Esc)">‹ Alle Kinder</button><label class="r-skala">Kind <select id="st-kind">${l.map(y=>`<option value="${esc(y.k)}"${y===x?" selected":""}>${esc([y.k,nameVon(d,y.k)].filter(Boolean).join(" "))}</option>`).join("")}</select></label><span class="note">${mehr(x.std,"Stunde","Stunden")} an ${mehr(x.tage,"Tag","Tagen")}${x.ohne?` · bei ${x.ohne} von ${x.zeilen.length} fehlt das Thema noch`:""}</span><span class="sp"></span><button class="btn small ghost" data-kind="${i?esc(l[i-1].k):""}"${i?"":" disabled"} title="Voriges Kind" aria-label="Voriges Kind">↑</button><button class="btn small ghost" data-kind="${i<l.length-1?esc(l[i+1].k):""}"${i<l.length-1?"":" disabled"} title="Nächstes Kind" aria-label="Nächstes Kind">↓</button></div>
    <div class="fz-tab-wrap st-wrap"><table class="fz-tab st-tab"><thead><tr><th>Datum</th>${kurs?"<th>Stunde</th>":`<th class="st-f">Fach</th>`}<th class="st-t">Thema</th><th class="st-h">Hausaufgaben</th></tr></thead><tbody>${z}</tbody></table></div>
    <div class="actions wm-steuer"><button class="btn primary" id="st-text" title="Zum Einfügen in eine Nachricht, nur mit dem Kürzel">Text kopieren</button><button class="btn ghost" id="st-druck" title="Nur dieses Kind, mit Kürzel und einer Zeile für den Namen">Drucken</button><span class="toast" id="st-toast" role="status"></span></div>
    <p class="note wm-steuer">Verspätungen sind nicht enthalten. Kopie und Ausdruck tragen nur das Kürzel. Namen anderer Kinder in den Texten ersetzt der Helfer, soweit sie in deinen Kürzellisten stehen.</p></div>`;
}
function verpasstText(d,x){
  const t=[`Verpasster Stoff ${x.k}, ${datumDE(d.von)} bis ${datumDE(d.bis)}`];let tag="";const kurs=d.quelle.art==="kurs",fehlt=[];
  for(const z of x.zeilen){const wo=[stdText(z.a,z.b),kurs?"":z.fach].filter(Boolean).join(" ");if(ohneText(z.thema)&&!z.ha.length){fehlt.push(`${W.tagLang(z.tag)} ${wo}`.trim());continue}
    if(z.tag!==tag){t.push("",W.tagLang(z.tag));tag=z.tag}t.push(`${wo?wo+": ":""}${ohneText(z.thema)?"Thema noch nicht eingetragen":zelle(z.thema)}`);for(const h of HA(z))t.push(`  Hausaufgabe: ${zelle(h)}`)}
  if(fehlt.length)t.push("","Zu diesen Stunden steht noch kein Thema im Klassenbuch:",...fehlt.map(f=>"- "+f));return t.join("\n");
}
function zeichnen(){
  const slot=$("#panel-slot"),s=sicht(),d=daten.get(s+"|"+gid),z=zeitWahl(),r=zeitraum(d&&d.sj),e=store.get("st-eigen-"+s,null)||r;
  const seg=(id,t,tipp)=>`<button class="btn small ${s===id?"primary":"ghost"}" data-st="${id}" aria-pressed="${s===id}" title="${esc(tipp)}">${t}</button>`;
  slot.innerHTML=`<div class="panel st-p" role="region" aria-label="Stoff und Themen">
    <div class="p-kopf wm-steuer st-kopf"><div class="seg" role="group" aria-label="Ansicht">${seg("themen","Themenliste","Alle Themen, die du in WebUntis für diesen Kurs eingetragen hast")}${seg("verpasst","Verpasster Stoff","Je Kind: Themen und Hausaufgaben der versäumten Stunden")}</div><span class="sp"></span>${s==="verpasst"&&d&&d.kinder.length?`<label class="r-skala"><input type="checkbox" id="st-namen"${store.get("st-namen",false)?" checked":""}> Namen zeigen</label>`:""}</div>
    <p class="note wm-steuer">${s==="themen"?"Holt alle Themen dieses Kurses aus dem Klassenbuch, zum Beispiel für die Klausur, das Kursheft oder eine Vertretung.":"Zeigt je Kind, welche Stunden es versäumt hat, mit Thema und Hausaufgabe. Als Klassenleitung siehst du alle Fächer, sonst deinen Kurs."}</p>
    <div class="st-leiste wm-steuer"><label class="r-skala">Zeitraum <select id="st-zeit">${Object.entries(ZEIT).filter(([k])=>k!=="halb"||zweites()).map(([k,t])=>`<option value="${k}"${k===z?" selected":""}>${t}</option>`).join("")}</select></label>
      ${z==="eigen"?`<label class="r-skala">von <input type="date" id="st-von" value="${esc(e.von)}" max="${heuteISO()}"></label><label class="r-skala">bis <input type="date" id="st-bis" value="${esc(e.bis)}" max="${heuteISO()}"></label>`:""}
      <button class="btn ${d?"ghost":"primary"}" id="st-holen">${d?"Neu holen":"Aus WebUntis holen"}</button>${d?`<span class="note">${esc(d.name)}, ${datumDE(d.von)} bis ${datumDE(d.bis)} · Stand heute ${W.uhr(d.stand)}</span> <button class="linkbtn" id="st-anders">${s==="themen"?"Anderen Kurs wählen":"Andere Klasse oder anderen Kurs wählen"}</button>`:""}</div>
    <div id="st-box" class="wm-steuer"></div>
    ${d&&d.hinweise.length?`<div class="fz-warn wm-steuer">${d.hinweise.map(esc).join("<br>")}</div>`:""}
    <div id="st-erg">${!d?`<p class="lg-leer">Noch nichts geholt. Du musst in diesem Browser bei WebUntis angemeldet sein, dann genügt ein Klick auf „Aus WebUntis holen“. Der Helfer liest nur und speichert die Texte nicht.</p>`:s==="themen"?themenHTML(d):verpasstHTML(d)}</div></div>`;
  slot.querySelectorAll("[data-st]").forEach(b=>b.addEventListener("click",()=>{if(jetzt){jetzt.stopp();jetzt=null}store.set("st-sicht",b.dataset.st);zeichnen()}));
  $("#st-zeit").addEventListener("change",ev=>{const w=ev.target.value;if(w==="eigen"&&!store.get("st-eigen-"+s,null))store.set("st-eigen-"+s,r);store.set("st-zeit-"+s,w);zeichnen();if(w!=="eigen"&&d)holen();else if(w==="eigen")$("#st-von").focus()});
  for(const id of ["von","bis"])if($("#st-"+id))$("#st-"+id).addEventListener("change",()=>{const n={von:$("#st-von").value,bis:$("#st-bis").value};if(!n.von||!n.bis)return;
    if(n.von>n.bis){$("#st-box").innerHTML=`<div class="fz-warn" role="alert">Das Ende liegt vor dem Anfang. Bitte ein Datum ändern.</div>`;return}$("#st-box").innerHTML="";store.set("st-eigen-"+s,n)});
  $("#st-holen").addEventListener("click",()=>holen());if($("#st-anders"))$("#st-anders").addEventListener("click",()=>holen({waehlen:true}));
  const an=(id,ev,fn)=>{const x=$(id);if(x)x.addEventListener(ev,fn)},toast=t=>{const x=$("#st-toast");if(x)x.textContent=t};
  an("#st-namen","change",ev=>{store.set("st-namen",ev.target.checked);zeichnen()});an("#st-bund","change",ev=>{store.set("st-bund",ev.target.checked);zeichnen();$("#st-bund").focus()});an("#st-bem","change",ev=>{store.set("st-bem",ev.target.checked);zeichnen();$("#st-bem").focus()});
  slot.querySelectorAll("[data-kind]").forEach(b=>b.addEventListener("click",()=>{if(!b.dataset.kind)return;const vor=b.getAttribute("aria-label");kind=b.dataset.kind;zeichnen();const n=(vor&&slot.querySelector(`[aria-label="${vor}"]:not([disabled])`))||[...slot.querySelectorAll("[data-kind]")].find(x=>x.dataset.kind===kind);if(n)n.focus()}));
  const alle=()=>{const k=kind;kind="";zeichnen();const b=[...slot.querySelectorAll("[data-kind]")].find(x=>x.dataset.kind===k);if(b)b.focus()};an("#st-kein","click",alle);an("#st-kind","change",ev=>{kind=ev.target.value;zeichnen();$("#st-kind").focus()});
  const blatt=slot.querySelector(".st-blatt");if(blatt)slot.firstElementChild.addEventListener("keydown",ev=>{if(ev.key==="Escape"&&!ev.defaultPrevented){ev.preventDefault();alle()}});an("#st-druck","click",W.drucken);
  an("#st-text","click",async()=>toast(await W.kopieren(s==="themen"?themenText(d):verpasstText(d,d.kinder.find(x=>x.k===kind)))));
  an("#st-tabelle","click",async()=>toast(await W.kopieren(themenTabelle(d))));
  an("#st-klausur","click",()=>{const k=ALLE.find(k=>k.id==="pruefung");if(k)oeffne(k,{gruppe:gid,thema:[...new Set(buendeln(d.zeilen).filter(x=>!ohneText(x.thema)).map(x=>zelle(x.thema)))].join("; ")});else toast("Die Kachel „Klausur entwerfen“ fehlt auf diesem Gerät.")});
}
const css=document.createElement("style");css.textContent=`
.st-kopf{flex-wrap:wrap}.st-p .seg{display:flex;flex-wrap:wrap;gap:4px}.st-leiste,.st-opt{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}.st-leiste .linkbtn{padding:4px 0;min-height:18px}.st-leiste input[type=date]{font:inherit;font-size:13px;padding:4px 6px;border-radius:6px;border:1px solid var(--line);background:var(--surface);color:var(--ink);color-scheme:dark}
.st-wrap{overflow:auto;max-height:70vh}.st-tab{overflow-wrap:anywhere;hyphens:auto}.st-tab .st-t{width:40%}.st-tab .st-h{width:26%;min-width:8em}.st-tab .st-f{width:20%;min-width:8em}.st-tab thead th{position:sticky;top:0;background:var(--surface2);z-index:1}.st-tab td{white-space:normal}.st-tab .st-d{width:9.5em;min-width:8em;font-variant-numeric:tabular-nums}.st-tab .st-s{width:6em;white-space:nowrap}.st-tab td div+div{margin-top:3px}
.st-kinder{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}.st-kinder .btn{display:block;text-align:left;min-width:0;overflow-wrap:anywhere;font-weight:400;line-height:1.35}.st-kinder .btn b{font-family:var(--f-mono);white-space:nowrap}.st-kinder .btn small{display:block;font-size:12px}#st-erg{display:grid;gap:10px;grid-template-columns:minmax(0,1fr)}#st-box:empty{display:none}#st-kind{max-width:16em}.st-blatt{display:grid;gap:10px;grid-template-columns:minmax(0,1fr)}
.st-bkopf{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center}.st-bkopf .sp{flex:1}
.st-tab tr:not(.st-neu) td{border-top:0}.st-tab .st-neu td{border-top:1px solid var(--muted)}
@media (max-height:520px),(max-width:760px){.st-wrap{max-height:none}.st-tab thead th{position:static}}
@media print{body.druck-wm .st-wrap{max-height:none;overflow:visible}body.druck-wm .st-tab thead th{position:static}body.druck-wm #panel-slot h3{font-size:18px;margin:0 0 4px}}`;document.head.appendChild(css);
window.saStoff={zeigen(g){if(jetzt&&gid!==g){jetzt.stopp();jetzt=null}if(gid!==g)kind="";gid=g;
    if(ordner.zustand!=="an"){$("#panel-slot").innerHTML=`<p class="lg-leer">Sobald dein Datenordner verbunden ist, stehen hier die Themen deiner Lerngruppen.</p>`;return}zeichnen()},
  verpasst(g){store.set("st-sicht","verpasst");saAnsicht.gruppe(g,"stoff")},_test:{zuordnen,buendeln,themenText,themenTabelle,verpasstText,daten}};
})();
