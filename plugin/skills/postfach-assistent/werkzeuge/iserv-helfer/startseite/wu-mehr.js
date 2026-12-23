/* schulassistenz · Gemeinsame Helfer für WebUntis-Ansichten (ab Helfer 0.65): Stoff & Themen, Lerngruppe aus WebUntis, Raum und Zeit
   Abrufe laufen über webuntis-mehr.js bzw. wudFehlzeiten im Hintergrund. Jeder Abruf lässt sich sofort abbrechen, auch wenn WebUntis nicht antwortet. */
(function(){
"use strict";
if(!window.saFehlzeiten||!saFehlzeiten.hilfe)return;
const H=saFehlzeiten.hilfe;
const fehler=(art,text)=>Object.assign(new Error(text),{art});
const kann=()=>!!(window.chrome&&chrome.runtime&&chrome.runtime.sendMessage);
/* Ein Abruf: ruf(cmd, op, angaben) → Antwort; stopp() beendet ihn */
function lauf(host){
  const l={ab:false};
  const abbruch=new Promise((ok,nein)=>{l.stopp=()=>{l.ab=true;nein(fehler("abbruch","Abgebrochen."))}});abbruch.catch(()=>{});   // die Meldung zeigt fehlerZeigen()
  l.ruf=async(cmd,op,x)=>{if(l.ab)throw fehler("abbruch","Abgebrochen.");
    const a=await Promise.race([chrome.runtime.sendMessage({cmd,host,op,...x}),abbruch]);
    if(!a||!a.ok)throw fehler((a&&a.art)||"fehler",(a&&a.fehler)||"Der Helfer antwortet nicht. Bitte die Seite neu laden.");return a};
  /* Kurse des Schuljahres; beim ersten Mal rund fünf Sekunden, danach liest der Hintergrund nur die letzte Woche */
  l.kurse=async(melde,frisch)=>{let r,n=0;do{melde(`Suche deine Kurse im Stundenplan des Schuljahres …${r?` noch ${r.offen} Wochen`:""}`);r=await l.ruf("wu-fehlzeiten","kurse",{frisch:!!frisch&&!n})}while(!r.fertig&&n++<20);return r.kurse};
  return l;
}
/* Adresse von WebUntis; fehlt sie, steht im Kasten, was zu tun ist */
async function hostOder(box){
  const h=kann()?await H.host():"";if(h||!box)return h;
  box.innerHTML=`<div class="fz-warn">Der Helfer kennt die Adresse deiner Schule in WebUntis noch nicht. <div class="fz-ja"><button class="btn small primary" data-wm-einr>WebUntis einrichten</button></div></div>`;
  box.querySelector("[data-wm-einr]").addEventListener("click",()=>saAnsicht.geheZu("einstellungen"));return "";
}
/* Fortschritt mit „Abbrechen“ in einem Kasten der Ansicht */
function melden(box,text,l){
  if(!box)return;let s=box.querySelector("[data-wm-stat]");
  if(!s){box.innerHTML=`<div class="fz-warn" role="status"><span data-wm-stat></span> <button class="btn small ghost" data-wm-ab>Abbrechen</button></div>`;s=box.querySelector("[data-wm-stat]");box.querySelector("[data-wm-ab]").addEventListener("click",()=>l.stopp())}
  s.textContent=text;
}
/* Fehler in Alltagssprache mit Knopf. wege: weitere Knöpfe [{t,fn}] */
function fehlerZeigen(box,e,host,nochmal,zusatz,wege){
  if(!box)return;const ab=e.art==="abbruch",l=wege||[];
  box.innerHTML=`<div class="fz-warn" role="${ab?"status":"alert"}"><b>${esc(e.message||String(e))}</b> ${esc(zusatz||"In WebUntis wurde nichts geändert.")}<div class="fz-ja"><button class="btn small primary" data-wm-neu>${ab?"Neu starten":"Erneut versuchen"}</button>${e.art==="abgemeldet"?`<a class="btn small ghost" href="${esc(host)}/WebUntis/" target="_blank" rel="noopener">WebUntis öffnen und anmelden</a>`:""}${l.map((w,i)=>`<button class="btn small ghost" data-wm-weg="${i}">${esc(w.t)}</button>`).join("")}</div></div>`;
  box.querySelector("[data-wm-neu]").addEventListener("click",()=>{box.innerHTML="";nochmal()});
  box.querySelectorAll("[data-wm-weg]").forEach(b=>b.addEventListener("click",()=>{box.innerHTML="";l[+b.dataset.wmWeg].fn()}));
}
/* Klasse oder Kurs wählen: [{art:"klasse",name}|{art:"kurs",name,fach,klassen,wochen}] */
function quelleWaehlen(box,titel,grund,liste,jetzt,gewaehlt,opt){
  if(!box)return;const doppelt=q=>q.art==="kurs"&&liste.filter(x=>x.art==="kurs"&&H.kursText(x)===H.kursText(q)).length>1;
  box.innerHTML=`<div class="fz-warn" role="group" aria-label="${esc(titel)}"><b>${esc(titel)}</b> ${esc(grund||"")}
    ${liste.length?`<div class="fz-wahl">${liste.map((q,i)=>`<button class="btn ${jetzt&&jetzt.art===q.art&&jetzt.name===q.name?"primary":"ghost"}" data-q="${i}">${esc(q.art==="klasse"?"Klasse "+q.name:H.kursText(q))}<small>${q.art==="klasse"?"alle Fächer (Klassenleitung)":`${doppelt(q)?esc(q.name)+" · ":""}Kurs, in ${q.wochen} ${q.wochen===1?"Woche":"Wochen"} deines Stundenplans`}</small></button>`).join("")}</div>`:`<p style="margin:6px 0">In deinem Stundenplan in WebUntis steht noch kein eigener Kurs${opt&&opt.klassen?", und du bist dort keiner Klasse als Klassenleitung zugeordnet":""}.</p>`}
    <div class="fz-ja">${opt&&opt.neu?`<button class="btn small ghost" data-q-neu title="Liest den Stundenplan des ganzen Schuljahres noch einmal">Kurse neu suchen</button>`:""}<button class="btn small ghost" data-q-ab>Abbrechen</button></div></div>`;
  box.querySelectorAll("[data-q]").forEach(b=>b.addEventListener("click",()=>{const q=liste[+b.dataset.q];box.innerHTML="";gewaehlt(q)}));
  if(opt&&opt.neu)box.querySelector("[data-q-neu]").addEventListener("click",()=>{box.innerHTML="";opt.neu()});
  box.querySelector("[data-q-ab]").addEventListener("click",()=>{box.innerHTML="";if(opt&&opt.ab)opt.ab()});
  const erster=box.querySelector("button");if(erster)erster.focus();
}
/* Hell drucken: Es erscheint nur der Kasten; „nur“ ist die Klasse am body, die den Rest ausblendet */
function drucken(){
  document.body.classList.add("druck-wm");const weg=()=>{document.body.classList.remove("druck-wm");window.removeEventListener("afterprint",weg)};
  window.addEventListener("afterprint",weg);setTimeout(()=>{window.print();setTimeout(weg,1500)},50);
}
async function kopieren(text){try{await navigator.clipboard.writeText(text);return "Kopiert."}catch{return "Kopieren hat nicht geklappt. Bitte den Text markieren und mit Strg+C kopieren."}}
const tagLang=iso=>{const d=new Date(iso+"T12:00:00");return `${["So","Mo","Di","Mi","Do","Fr","Sa"][d.getDay()]} ${datumDE(iso)}`};
const uhr=z=>new Date(z).toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Berlin"});
const css=document.createElement("style");css.textContent=`
@media print{body.druck-wm{background:#fff}body.druck-wm *{visibility:hidden}body.druck-wm #panel-slot,body.druck-wm #panel-slot *{visibility:visible}
body.druck-wm #panel-slot{position:absolute;left:0;top:0;width:100%;--ink:#111;--muted:#444;--line:#999;--surface:#fff;--surface2:#fff;--accent:#111;--warn:#111;color:#111;background:#fff}
body.druck-wm #panel-slot .panel{background:#fff;color:#111;border:0;padding:0;box-shadow:none}body.druck-wm .wm-steuer,body.druck-wm .wm-steuer *{display:none!important}body.druck-wm tr{break-inside:avoid}body.druck-wm thead{display:table-header-group}}
@media not print{.wm-druck{display:none!important}}`;document.head.appendChild(css);
window.saWuMehr={kann,host:H.host,hostOder,lauf,melden,fehlerZeigen,quelleWaehlen,drucken,kopieren,tagLang,uhr,fehler};
})();
