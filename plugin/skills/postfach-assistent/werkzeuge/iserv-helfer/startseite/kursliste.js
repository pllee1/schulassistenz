/* schulassistenz · Kursliste aus WebUntis (ab Helfer 0.65)
   1. Neue Lerngruppe: Kurs wählen, dann füllt der Helfer Kurzname, Fach, Jahrgang, Klassen und Anzahl aus und schreibt die Namen beim Anlegen in die Kürzelliste.
   2. Namen & Kürzel › „Mit WebUntis abgleichen“: meldet Zu- und Abgänge. Neue Kinder trägt er erst nach einem Klick ein; wer nicht mehr in der Liste steht,
      wird nur gekennzeichnet. Akten, Kürzel und vorhandene Namen ändert der Abgleich nie von selbst.
   Die Namen kommen direkt aus WebUntis in diese Seite und stehen danach nur in der Kürzelliste auf dem Rechner bzw. auf IServ. Sie gehen nie an die KI. */
(function(){
"use strict";
if(!window.saWuMehr)return;
const H=saFehlzeiten.hilfe,W=saWuMehr;
let jetzt=null;
const mehr=(n,ein,viele)=>`${n} ${n===1?ein:viele}`;
const kl=k=>H.kursText(k);
const vergleich=(a,b)=>a.localeCompare(b,"de",{sensitivity:"base",numeric:true});
const ordnen=l=>[...l].sort((a,b)=>vergleich(a.nach,b.nach)||vergleich(a.vor,b.vor));
const klassenText=l=>{const m=new Map();for(const x of l)if(x.klasse)m.set(x.klasse,(m.get(x.klasse)||0)+1);return [...m].sort((a,b)=>vergleich(a[0],b[0])).map(([k,n])=>`${k}: ${n}`).join(", ")};
const merken=(gid,k)=>store.set("kl-quelle",{...(store.get("kl-quelle",{})||{}),[gid]:{name:k.name}});

/* ---------- Kursliste holen ----------
   c: {box(), gid(), fach(), merker(), titel, fertig(kurs,kinder,quellen)}; box() liefert null, sobald die Ansicht verlassen wurde.
   WebUntis liefert die heutige Liste, egal welcher Zeitraum gefragt ist (am 23.12.2026 an sieben Kursen nachgesehen); gefragt wird die neueste Unterrichtsnummer. */
async function holen(c,opt){
  opt=opt||{};const host=await W.hostOder(c.box());if(!host)return;
  if(jetzt)jetzt.stopp();const l=jetzt=W.lauf(host),da=()=>jetzt===l&&c.box(),melde=t=>{if(da())W.melden(c.box(),t,l)};
  try{
    melde("Frage WebUntis …");const q=await l.ruf("wu-fehlzeiten","quellen"),kurse=await l.kurse(melde,opt.frisch);
    const waehlen=grund=>{if(da())W.quelleWaehlen(c.box(),c.titel,grund||"",kurse.map(k=>({art:"kurs",...k})),c.merker()&&{art:"kurs",name:c.merker().name},w=>holen(c,{wahl:w}),{neu:()=>holen(c,{waehlen:true,frisch:true})})};
    const wahl=opt.wahl||(opt.waehlen?null:c.merker()||H.kursVorschlag(c.gid(),kurse,c.fach())),k=wahl&&kurse.find(x=>x.name===wahl.name);
    if(!k)return waehlen(wahl?"Der bisherige Kurs steht nicht mehr in deinem Stundenplan.":"");
    melde(`Hole die Kursliste: ${kl(k)} …`);
    const h=heuteISO(),bis=h<q.bis?h:q.bis,d=new Date(bis+"T12:00:00");d.setDate(d.getDate()-7);const von=isoTag(d)<q.von?q.von:isoTag(d);
    const alle=(await l.ruf("wu-mehr","liste",{ids:[Math.max(...k.nummern.map(Number))],von,bis})).kinder,kinder=ordnen(alle.filter(x=>!x.aus||x.aus>=h));
    if(!da())return;
    if(!kinder.length)return waehlen(`WebUntis nennt für „${kl(k)}“ keine Kinder.`);
    c.box().innerHTML="";c.fertig(k,kinder,q,waehlen);
  }catch(e){if(da())W.fehlerZeigen(c.box(),e,host,()=>holen(c,opt.wahl?{wahl:opt.wahl}:{}),"Es wurde nichts eingetragen.",/^(recht|aufbau)$/.test(e.art)?[{t:"Anderen Kurs wählen",fn:()=>holen(c,{waehlen:true})}]:[])}
  finally{if(jetzt===l)jetzt=null}
}

/* ---------- 1. Neue Lerngruppe ---------- */
/* Vorschlag für die Felder: „10-ma-e“, Fach, Jahrgang (nur wenn alle Klassen denselben haben), Klassen */
function felderAus(k){
  const l=String(k.klassen||"").split(/,\s*/).filter(Boolean),jgs=[...new Set(l.map(x=>(x.match(/^\d{1,2}/)||[""])[0]))],jg=jgs.length===1?jgs[0]:"",vorn=l.length===1?l[0]:jg;
  const id=[vorn,k.fach||k.name].filter(Boolean).join("-").toLowerCase().replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss").replace(/[^a-z0-9-]+/g,"-").replace(/-+/g,"-").replace(/^-|-$/g,"").slice(0,30);
  return {id,fach:k.fach||k.name,jg,kurs:l.length?(l.length===1?"Klasse ":"Kurs ")+l.join(", "):""};
}
/* o: {box:Element, setzen(felder,anzahl), pruefen()}; liefert {namen()} – die Namen in der Reihenfolge der Kürzel oder null */
function imFormular(o){
  const box=o.box;let liste=null,kurs=null,fzMerken=false;
  const knopf=()=>{box.innerHTML=`<div class="kw-zeile"><button class="btn" id="kw-holen" title="Füllt die Felder aus und trägt die Namen in die Kürzelliste ein. In WebUntis wird nichts geändert.">Kurs aus WebUntis holen</button><span class="note">Füllt alle Felder aus und nimmt die Namen gleich mit. Oder trage unten alles selbst ein.</span></div><div id="kw-box"></div>`;$("#kw-holen").addEventListener("click",()=>holen(c))};
  const c={box:()=>document.body.contains(box)?$("#kw-box"):null,gid:()=>$("#ng-id").value.trim(),fach:()=>$("#ng-fach").value.trim(),merker:()=>null,titel:"Welchen Kurs möchtest du anlegen?",
    fertig(k,kinder,q){
      kurs=k;liste=kinder;fzMerken=!q.klassen.some(x=>x.name===k.klassen);
      const m=store.get("kl-quelle",{})||{},da=ordner.gruppen.find(g=>(m[g.id]||{}).name===k.name);
      box.innerHTML=`<div class="kw-ok" role="status"><b>${esc(kl(k))}: ${mehr(kinder.length,"Kind","Kinder")}</b>${klassenText(kinder)?` <span class="note">(${esc(klassenText(kinder))})</span>`:""}<br>Die Namen kommen beim Anlegen in die Kürzelliste, nach Nachnamen geordnet. Sie gehen nie an die KI.
        ${da?`<div class="fz-warn">Zu diesem Kurs gibt es schon die Lerngruppe ${esc(da.id)}. <button class="linkbtn" id="kw-dort">Dort Zu- und Abgänge prüfen</button></div>`:""}
        <details id="kw-namen"><summary>Namen ansehen</summary><ol>${kinder.map(x=>`<li>${esc([x.nach,x.vor].filter(Boolean).join(", "))}${x.klasse?` <span class="note">${esc(x.klasse)}</span>`:""}</li>`).join("")}</ol></details>
        <div class="kw-zeile"><button class="btn small ghost" id="kw-anders">Anderen Kurs wählen</button><button class="btn small ghost" id="kw-ohne" title="Lässt die Felder stehen, du trägst die Namen später selbst ein">Ohne Namen anlegen</button></div></div><div id="kw-box"></div>`;
      if(da)$("#kw-dort").addEventListener("click",()=>abgleichen(da.id));
      $("#kw-anders").addEventListener("click",()=>holen(c,{waehlen:true}));$("#kw-ohne").addEventListener("click",()=>{liste=null;knopf();o.setzen(null,0);$("#kw-holen").focus()});
      o.setzen(felderAus(k),kinder.length);
    }};
  knopf();
  return {namen:()=>liste,
    zeilen(ks){const t=store.get("namen-tausch",false),q=v=>/[";\r\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;return ks.map((k,i)=>{const n=liste&&liste[i];return (n?(t?[n.nach,n.vor]:[n.vor,n.nach]):["",""]).map(q).join(";")+`;${k};`})},   // Spalten wie in den vorhandenen Listen (vertauscht, wenn so eingestellt)
    angelegt(gid){if(!liste)return;merken(gid,kurs);store.set("st-quelle-themen",{...(store.get("st-quelle-themen",{})||{}),[gid]:{art:"kurs",name:kurs.name,fach:kurs.fach,klassen:kurs.klassen}});if(fzMerken)H.quelleMerken(gid,{art:"kurs",name:kurs.name,fach:kurs.fach,klassen:kurs.klassen});standSetzen(gid,liste.length,[])}};
}

/* ---------- 2. Abgleich ---------- */
const kern=s=>H.ohneAkzent(H.norm(s).replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss"));
const teile=s=>kern(s).split(/[\s-]+/).filter(Boolean);
const enthalten=(a,b)=>{const [k,g]=a.length<=b.length?[a,b]:[b,a];return k.length>0&&k.every(x=>g.includes(x))};
function abstand(a,b){if(Math.abs(a.length-b.length)>2)return 9;let v=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const n=[i];for(let j=1;j<=b.length;j++)n[j]=Math.min(v[j]+1,n[j-1]+1,v[j-1]+(a[i-1]===b[j-1]?0:1));v=n}return v[b.length]}
const fast=(a,b)=>a===b||(Math.min(a.length,b.length)>=5&&abstand(a,b)<=(Math.min(a.length,b.length)>=8?2:1));
/* hier: [{k,vor,nach}] mit Namen, dort: [{vor,nach,klasse}]. Erst gleich, dann gedrehte Spalten, zweite Vornamen und Doppelnamen, zuletzt Tippfehler.
   Außer bei völlig gleichen Namen zählt ein Treffer nur, wenn er auf beiden Seiten der einzige ist. */
function vergleichen(hier,dort){
  let a=hier.map(x=>({...x,v:teile(x.vor),n:teile(x.nach)})),b=dort.map(x=>({...x,v:teile(x.vor),n:teile(x.nach)}));const paare=[];
  const j=l=>l.join(" "),stufen=[
    [(x,y)=>j(x.v)===j(y.v)&&j(x.n)===j(y.n),true],
    [(x,y)=>j([...x.v,...x.n].sort())===j([...y.v,...y.n].sort()),true],
    [(x,y)=>j(x.n)===j(y.n)&&enthalten(x.v,y.v)],
    [(x,y)=>x.v[0]===y.v[0]&&x.v.length&&enthalten(x.n,y.n)],
    [(x,y)=>(j(x.n)===j(y.n)&&fast(j(x.v),j(y.v)))||(enthalten(x.v,y.v)&&fast(j(x.n),j(y.n)))]];
  stufen.forEach(([passt,gleich],nr)=>{
    const treffer=a.map(x=>b.filter(y=>passt(x,y))),neu=[];
    a.forEach((x,i)=>{if(gleich){const y=b.find(y=>!neu.some(p=>p[1]===y)&&passt(x,y));if(y)neu.push([x,y])}
      else if(treffer[i].length===1&&treffer.filter(t=>t.includes(treffer[i][0])).length===1)neu.push([x,treffer[i][0]])});
    for(const [x,y] of neu)paare.push({k:x.k,hier:{vor:x.vor,nach:x.nach},dort:{vor:y.vor,nach:y.nach,klasse:y.klasse},art:gleich?"gleich":nr<4?"kurz":"anders"});
    a=a.filter(x=>!neu.some(p=>p[0]===x));b=b.filter(y=>!neu.some(p=>p[1]===y));
  });
  const art=x=>paare.filter(p=>p.art===x).sort((x,y)=>vergleich(x.k,y.k));   // kurz: nur ein zweiter Vorname oder Doppelname mehr oder weniger
  const nur=x=>({k:x.k,vor:x.vor,nach:x.nach,klasse:x.klasse});
  return {gleich:art("gleich").length,kurz:art("kurz"),anders:art("anders"),neu:ordnen(b.map(nur)),weg:a.map(nur).sort((x,y)=>vergleich(x.k,y.k))};
}
/* Kürzel für neue Kinder: zuerst freie ohne Namen und mit leerer Akte, dann die nächsten Nummern */
function kuerzelVergeben(g,zeilen,n){
  const frei=zeilen.filter(z=>!z.vor&&!z.nach&&(!g.akten.some(a=>a.kuerzel===z.k)||akteLeer((g.akten.find(a=>a.kuerzel===z.k)||{}).text))).map(z=>z.k).sort(vergleich);
  const alle=[...new Set([...g.akten.map(a=>a.kuerzel),...zeilen.map(z=>z.k)])],m=alle.map(k=>k.match(/^([A-Za-zÄÖÜ]+)(\d+)$/)).filter(Boolean);
  if(!m.length&&frei.length<n)return null;const pre=m.length?m[0][1]:"",breite=m.length?m[0][2].length:2;let max=Math.max(0,...m.filter(x=>x[1]===pre).map(x=>+x[2]));
  return Array.from({length:n},(_,i)=>{const k=frei[i]||pre+String(++max).padStart(breite,"0");return {k,neu:!g.akten.some(a=>a.kuerzel===k)}});
}
const standVon=gid=>(store.get("kl-wu-stand",{})||{})[gid]||null;
const standSetzen=(gid,n,weg)=>store.set("kl-wu-stand",{...(store.get("kl-wu-stand",{})||{}),[gid]:{tag:heuteISO(),n,weg}});
const wegVon=gid=>{const s=standVon(gid);return s?{tag:s.tag,ks:new Set(s.weg||[])}:{tag:"",ks:new Set()}};
async function eintragen(g,neue){   // neue: [{k,neu,vor,nach}]; erst die Akten, dann die Liste. Bricht es dazwischen ab, gilt das Kürzel beim nächsten Abgleich als frei.
  const root=await schreibRecht(),sd=await sdSchreib(),gd=await (await sd.getDirectoryHandle("lerngruppen")).getDirectoryHandle(g.id);
  const anders=()=>new Error("Die Lerngruppe wurde inzwischen an anderer Stelle geändert. Bitte noch einmal abgleichen, es wurde nichts eingetragen.");
  const vorher=await kuerzellisteLaden(g.id),s0=kuerzelSpalten(vorher.zeilen);
  for(const z of vorher.zeilen.slice(s0.kopf+1))if(neue.some(n=>n.k===String(z[s0.iK]||"").trim())&&[s0.iV,s0.iN].some(i=>String(z[i]||"").trim()))throw anders();
  for(const n of neue)if(n.neu&&await existiert(gd,n.k+".md"))throw anders();
  const sj=(String(g.gruppeText).match(/^schuljahr:\s*(.+)$/m)||[0,schuljahrJetzt()])[1].trim(),ld=(String(g.gruppeText).match(/^loeschen_ab:\s*(.+)$/m)||[0,loeschDatum(sj)])[1].trim(),angelegt=[];
  try{for(const n of neue)if(n.neu){await schreibe(gd,n.k+".md",kindAkte(n.k,g.id,sj,ld));angelegt.push(n.k)}}
  finally{if(angelegt.length&&await existiert(gd,"gruppe.md")){const t=await lies(await gd.getFileHandle("gruppe.md"));
    await schreibe(gd,"gruppe.md",t.replace(/^kuerzel:\s*\[(.*)\]/m,(_,l)=>`kuerzel: [${[...l.split(",").map(x=>x.trim()).filter(Boolean),...angelegt].join(", ")}]`).replace(/^anzahl:\s*(\d+)/m,(_,z)=>`anzahl: ${+z+angelegt.length}`))}}
  const t=store.get("namen-tausch",false),frisch=await kuerzellisteLaden(g.id),sp=kuerzelSpalten(frisch.zeilen),werte={};
  for(const n of neue){const alt=frisch.zeilen.slice(sp.kopf+1).find(z=>String(z[sp.iK]||"").trim()===n.k);werte[n.k]={vor:t?n.nach:n.vor,nach:t?n.vor:n.nach,code:sp.iC>=0&&alt?String(alt[sp.iC]||"").trim():""}}
  const daten=frisch.art==="xlsx"?await xlsxNamenSchreiben(frisch.buf,sp,werte):csvNamenSchreiben(frisch,sp,werte);
  const kd=await klOrdner(sd,{create:true}),fh=await kd.getFileHandle(frisch.name,{create:true}),w=await fh.createWritable();await w.write(daten);await w.close();
  await ordnerLesen(root);renderOrdner();
}
/* Kasten über der Namensliste. o: {box:Element, zeilen():[{k,vor,nach}] (echte Vor-/Nachnamen), ungespeichert(), setzen(k,{vor,nach}), neuZeichnen(meldung)} */
function inListe(g,o){
  const box=o.box,s=standVon(g.id),fach=((String(g.gruppeText||"").match(/^fach:\s*(.+)$/mi))||[])[1]||"";let anderesKind=new Set(),aus=new Set();
  box.innerHTML=`<div class="kw-zeile"><button class="btn ghost" id="kw-ab" title="Vergleicht diese Liste mit der Kursliste in WebUntis und meldet Zu- und Abgänge. In WebUntis wird nichts geändert.">Mit WebUntis abgleichen</button><span class="note">${s?`Zuletzt abgeglichen am ${datumDE(s.tag)}: ${mehr(s.n,"Kind","Kinder")} im Kurs.`:"Meldet, wer neu im Kurs ist oder nicht mehr dazugehört."}</span></div><div id="kw-box"></div>`;
  const c={box:()=>document.body.contains(box)?$("#kw-box"):null,gid:()=>g.id,fach:()=>fach,merker:()=>(store.get("kl-quelle",{})||{})[g.id]||(store.get("st-quelle-themen",{})||{})[g.id]||(q=>q&&q.art==="kurs"?q:null)(H.quelleGemerkt(g.id)),titel:`Welcher Kurs gehört zu ${g.id}?`,
    fertig(k,kinder,q,waehlen){
      anderesKind=new Set();aus=new Set();const erg=()=>vergleichen(o.zeilen().filter(z=>z.vor||z.nach),kinder),e=erg();
      if(e.weg.length&&!e.gleich&&!e.kurz.length&&!e.anders.length)return waehlen(`Kein Kind aus „${kl(k)}“ steht in der Namensliste von ${g.id}. Bitte wähle den richtigen Kurs.`);
      merken(g.id,k);zeichnen(k,kinder);
    }};
  $("#kw-ab").addEventListener("click",()=>holen(c));
  function zeichnen(k,kinder){
    const e=vergleichen(o.zeilen().filter(z=>z.vor||z.nach),kinder),nm=x=>esc([x.vor,x.nach].filter(Boolean).join(" ")),b=c.box();if(!b)return;
    for(const l of ["anders","kurz"]){for(const p of e[l].filter(p=>anderesKind.has(p.k))){e.weg.push({k:p.k,...p.hier});e.neu.push(p.dort)}e[l]=e[l].filter(p=>!anderesKind.has(p.k))}e.neu=ordnen(e.neu);e.weg.sort((x,y)=>vergleich(x.k,y.k));
    const key=x=>x.vor+"|"+x.nach,dabei=e.neu.filter(x=>!aus.has(key(x))),ks=kuerzelVergeben(g,o.zeilen(),dabei.length);
    standSetzen(g.id,kinder.length,e.weg.map(x=>x.k));if(o.weg)o.weg(wegVon(g.id));
    const paare=l=>`<ul class="kw-liste">${l.map(p=>`<li><b class="mono">${esc(p.k)}</b> ${nm(p.hier)}, in WebUntis: ${nm(p.dort)} <span class="kw-kn"><button class="btn small ghost" data-schreib="${esc(p.k)}" title="Setzt den Namen in die Liste unten ein. Gespeichert wird erst mit „Speichern“.">Übernehmen</button><button class="btn small ghost" data-fremd="${esc(p.k)}" title="Es sind zwei verschiedene Kinder: das eine ist neu, das andere nicht mehr im Kurs">Ist ein anderes Kind</button></span></li>`).join("")}</ul>`,kurzOffen=!!($("#kw-kurz")||{}).open;
    const nichts=!e.neu.length&&!e.weg.length&&!e.anders.length;
    b.innerHTML=`<div class="kw-erg" role="region" aria-label="Ergebnis des Abgleichs">
      <p role="status"><b>${nichts?"✓ Alles gleich.":[e.neu.length?mehr(e.neu.length,"Kind ist neu","Kinder sind neu"):"",e.weg.length?mehr(e.weg.length,"Kind steht nicht mehr im Kurs","Kinder stehen nicht mehr im Kurs"):"",e.anders.length?mehr(e.anders.length,"Name ist anders geschrieben","Namen sind anders geschrieben"):""].filter(Boolean).join(" · ")+"."}</b> ${esc(kl(k))} hat in WebUntis ${mehr(kinder.length,"Kind","Kinder")}. <button class="linkbtn" id="kw-anders">Anderen Kurs wählen</button></p>
      ${e.neu.length?`<div class="kw-teil"><h5>Neu im Kurs</h5>${ks||!dabei.length?`<ul class="kw-liste">${e.neu.map(x=>{const i=dabei.indexOf(x),v=i>=0?ks[i]:null;return `<li><label><input type="checkbox" data-neu="${esc(key(x))}"${v?" checked":""}> ${v?`<b class="mono">${esc(v.k)}</b> `:""}${nm(x)}${x.klasse?` <span class="note">${esc(x.klasse)}</span>`:""}${v&&!v.neu?` <span class="note">freies Kürzel</span>`:""}</label></li>`}).join("")}</ul>
        <div class="kw-zeile"><button class="btn primary" id="kw-ein"${dabei.length?"":" disabled"}>${dabei.length?mehr(dabei.length,"Kind eintragen","Kinder eintragen"):"Kein Kind gewählt"}</button><span class="note">Legt je Kind eine leere Akte an und schreibt den Namen in die Kürzelliste.</span></div>`:`<p>Der Helfer erkennt das Muster deiner Kürzel nicht. Trage die Kinder bitte über „Akten“ › „Kürzel hinzufügen“ ein.</p>`}</div>`:""}
      ${e.weg.length?`<div class="kw-teil"><h5>Nicht mehr im Kurs</h5><ul class="kw-liste">${e.weg.map(x=>`<li><b class="mono">${esc(x.k)}</b> ${nm(x)}</li>`).join("")}</ul><p class="note">Der Helfer löscht nichts. Akte und Name bleiben, in der Liste unten steht ein Vermerk.</p></div>`:""}
      ${e.anders.length?`<div class="kw-teil"><h5>Anders geschrieben</h5>${paare(e.anders)}</div>`:""}
      ${e.kurz.length?`<details class="kw-teil"${kurzOffen?" open":""} id="kw-kurz"><summary>${mehr(e.kurz.length,"Name steht","Namen stehen")} in WebUntis ausführlicher oder kürzer (zweiter Vorname, Doppelname)</summary>${paare(e.kurz)}</details>`:""}
      <div class="kw-zeile"><span class="toast" id="kw-toast" role="status"></span></div></div>`;
    const wieder=()=>zeichnen(k,kinder);
    $("#kw-anders").addEventListener("click",()=>holen(c,{waehlen:true}));
    b.querySelectorAll("[data-neu]").forEach(i=>i.addEventListener("change",()=>{const n=i.dataset.neu;if(i.checked)aus.delete(n);else aus.add(n);wieder();const j=[...b.querySelectorAll("[data-neu]")].find(x=>x.dataset.neu===n);if(j)j.focus()}));
    b.querySelectorAll("[data-schreib]").forEach(x=>x.addEventListener("click",()=>{const p=[...e.anders,...e.kurz].find(p=>p.k===x.dataset.schreib);o.setzen(p.k,p.dort);wieder();$("#kw-toast").textContent=`${p.k} ist unten eingesetzt. Bitte noch „Speichern“ klicken.`}));
    b.querySelectorAll("[data-fremd]").forEach(x=>x.addEventListener("click",()=>{anderesKind.add(x.dataset.fremd);wieder()}));
    if($("#kw-ein"))$("#kw-ein").addEventListener("click",async()=>{const t=$("#kw-toast");
      if(o.ungespeichert()){t.textContent="In der Liste unten stehen ungespeicherte Änderungen. Bitte zuerst dort „Speichern“ oder „Änderungen verwerfen“ klicken.";return}
      $("#kw-ein").disabled=true;t.textContent="Trage ein …";const neue=dabei.map((x,i)=>({...ks[i],vor:x.vor,nach:x.nach}));
      try{await eintragen(g,neue);await o.neuZeichnen(`${mehr(neue.length,"Kind","Kinder")} eingetragen: ${neue.map(n=>n.k).join(", ")}.`)}
      catch(err){t.textContent=/NoModification|InvalidState|locked|gesperrt/i.test(String(err&&(err.name+err.message)))?"Die Kürzelliste ist gerade gesperrt (in Excel geöffnet?). Bitte Excel schließen und noch einmal abgleichen.":(err&&err.message)||"Das Eintragen hat nicht geklappt. Bitte noch einmal abgleichen.";$("#kw-ein").disabled=false}});
  }
}
async function abgleichen(gid){saAnsicht.gruppe(gid,"namen");for(let i=0;i<40&&!$("#kw-ab");i++)await new Promise(r=>setTimeout(r,50));if($("#kw-ab"))$("#kw-ab").click()}
const css=document.createElement("style");css.textContent=`
#kw-box:empty{display:none}#kl-tab .kl-weg{font-size:12px;color:var(--warn)}.kw-zeile{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center}.kw-ok,.kw-erg{display:grid;gap:8px;grid-template-columns:minmax(0,1fr);border:1px solid var(--line);border-radius:8px;padding:10px 12px;margin:8px 0;overflow-wrap:anywhere}.kw-ok{display:block;line-height:1.6}.kw-erg p{margin:0}
.kw-teil h5{margin:4px 0;font-size:13px}.kw-liste{list-style:none;margin:0 0 6px;padding:0;display:grid;gap:4px;max-height:40vh;overflow:auto}.kw-liste label{display:inline-flex;gap:6px;align-items:baseline;flex-wrap:wrap;min-height:24px}.kw-liste input{width:16px;height:16px;align-self:center}.kw-liste .mono{font-family:var(--f-mono)}.kw-kn{display:inline-flex;gap:6px;flex-wrap:wrap;margin-left:6px}
.kw-ok ol{columns:16em;margin:6px 0;padding-left:2em}.kw-ok li{break-inside:avoid}.kw-ok summary{cursor:pointer;min-height:24px}.kw-erg .linkbtn,.kw-ok .linkbtn{padding:4px 0;min-height:18px}`;document.head.appendChild(css);
window.saKursliste={imFormular,inListe,abgleichen,wegVon,_test:{vergleichen,kuerzelVergeben,felderAus,eintragen}};
})();
