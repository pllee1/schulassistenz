/* schulassistenz · Schülerfolie (Startseite, ab Helfer 0.51)
   Gehört zum Plugin und wird bei Updates ersetzt. Wird nach konferenz.js geladen.
   Eine Seite je Kind für Konferenz und Elterngespräch: Noten aller Fächer als Leiste 1–6 (Fachschnitt, Einzelnoten zuschaltbar,
   gestrichelte Linie = nötige Note für den nächsten Abschluss), Fächer, die den Abschluss gefährden (rot) oder knapp stehen (gelb),
   Abschlussprognose nach AVO-Sek I als Stufenleiter mit Begründung, Fehlzeiten (entschuldigt, offen, unentschuldigt, Stunden,
   Verspätungen) und AV/SV-Prognose (zuschaltbar, Zahlen der Fachlehrkräfte getrennt zuschaltbar).
   Daten kommen aus der Konferenz-Mappe (saKonferenz.folienDaten). Namen werden nur hier im Browser eingesetzt; die Folie wird
   nirgends gespeichert. Zeigen im Vollbild (Pfeiltasten blättern), Drucken/PDF hell mit einer Seite je Kind (A4 quer). */
(function(){
"use strict";
const e=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const f1=x=>x==null?"":x.toFixed(1).replace(".",",");
const X=n=>((Math.min(6,Math.max(1,n))-1)/5*100).toFixed(3)+"%";
const OPT_KEY="folie-optionen";
const OPT_STD={einzel:true,asv:true,asvZahlen:true,notiz:true,namen:true,hell:false};
const opt=()=>({...OPT_STD,...(store.get(OPT_KEY,{})||{})});
const optSet=(k,v)=>{const o=opt();o[k]=v;store.set(OPT_KEY,o)};

const NAME={D:"Deutsch",M:"Mathematik",E:"Englisch",NW:"Naturwiss.",GL:"Gesellschaftsl.",WN:"Werte u. Normen",SP:"Sport",KU:"Kunst",MU:"Musik",IN:"Informatik",AWT:"AWT"};
const KURSNAME={D:"Deutsch",M:"Mathe",E:"Englisch",NW:"NaWi"};
const STUFEN=["a","b","c","d","e"];
const LEITER10=[["H16b","Haupt&shy;schul&shy;abschluss"],["S13","Sek I – Haupt&shy;schul&shy;abschluss"],["S14","Real&shy;schul&shy;abschluss"],["S15","Erweiterter Sek I"]];

const css=document.createElement("style");
css.textContent=`
.fo-over{position:fixed;inset:0;z-index:9000;background:#0d0c0b;display:flex;flex-direction:column}
.fo-bar{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:8px 14px;background:#1d1b19;border-bottom:1px solid #38342f;color:#efe8da;font:13px var(--f-body);transition:opacity .3s}
.fo-bar select,.fo-bar button{font:inherit;color:inherit;background:#2a2724;border:1px solid #38342f;border-radius:8px;padding:4px 10px;cursor:pointer}
.fo-bar button.pr{background:#8fb3e8;color:#191816;border-color:#8fb3e8;font-weight:600}.fo-bar label{display:inline-flex;gap:5px;align-items:center;cursor:pointer}
.fo-bar .sp{flex:1}.fo-bar .nr{color:#aaa196;font-variant-numeric:tabular-nums}
.fo-buehne{flex:1;display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative}
.fo-buehne .fo-skal{transform-origin:center center}
.fo-over:fullscreen .fo-bar{opacity:0}.fo-over:fullscreen .fo-bar:hover{opacity:1}.fo-over:fullscreen .fo-bar{position:absolute;top:0;left:0;right:0;z-index:2}
.fo-druck{display:none}
@media print{
  body>*:not(.fo-druck){display:none!important}
  .fo-druck{display:block!important}
  .fo-druck .fo-folie{zoom:.7014;height:1131px;break-after:page;page-break-after:always;box-shadow:none}
  .fo-druck .fo-folie:last-child{break-after:auto;page-break-after:auto}
  @page{size:A4 landscape;margin:0}
  .fo-druck .reihe{flex-basis:68px}
  html,body{background:#fff!important}
}
.fo-folie{--bg:#191816;--surface:#22201d;--surface2:#2a2724;--ink:#efe8da;--muted:#aaa196;--line:#38342f;--accent:#8fb3e8;--ok:#8fcf9f;--ok-soft:#1f3326;--warn:#e9b65f;--warn-soft:#362b1a;--err:#f28b7d;--err-soft:#3a1d1a;--rand:rgba(233,120,106,.45);--heft:rgba(143,179,232,.05);
  -webkit-print-color-adjust:exact;print-color-adjust:exact;color:var(--ink);font-family:var(--f-body);width:1600px;height:900px;background:var(--bg);background-image:repeating-linear-gradient(to bottom,transparent 0 35px,var(--heft) 35px 36px);
  position:relative;padding:44px 56px 40px 92px;display:grid;grid-template-columns:1.25fr 1fr;grid-template-rows:auto minmax(0,1fr) auto;gap:22px 36px;box-sizing:border-box;text-align:left;line-height:1.3}
.fo-folie *{box-sizing:border-box;margin:0}
.fo-folie.hell{--bg:#fbf9f4;--surface:#fff;--surface2:#f3efe6;--ink:#24211d;--muted:#6f675c;--line:#ddd6c9;--accent:#3d6db5;--ok:#2f8a4a;--ok-soft:#e3f2e7;--warn:#b07a12;--warn-soft:#fbf0d9;--err:#c0453a;--err-soft:#fbe4e1;--rand:rgba(192,69,58,.35);--heft:rgba(61,109,181,.06)}
.fo-folie::before{content:"";position:absolute;left:64px;top:0;bottom:0;border-left:2px solid var(--rand)}
.fo-folie header{grid-column:1/-1;display:flex;align-items:flex-end;justify-content:space-between;gap:20px;border-bottom:1px solid var(--line);padding-bottom:16px}
.fo-folie h1{font-family:var(--f-display);font-weight:700;font-size:50px;letter-spacing:-.5px;line-height:1.1}
.fo-folie .sub{color:var(--muted);font-size:19px;margin-top:4px}
.fo-folie .kurse{display:flex;gap:8px}.fo-folie .kurs{border:1px solid var(--line);border-radius:10px;padding:6px 12px;font-size:17px;text-align:center;background:var(--surface);min-width:84px}
.fo-folie .kurs b{display:block;font-size:24px;font-family:var(--f-display)}.fo-folie .kurs.E b{color:var(--accent)}.fo-folie .kurs i{font-style:normal;font-size:13px;color:var(--warn);margin-left:4px}
.fo-folie .karte{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:18px 22px;min-height:0}
.fo-folie h2{font-family:var(--f-display);font-size:22px;margin-bottom:10px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:2px 12px}.fo-folie h2 small{margin-left:auto;font-family:var(--f-body);font-size:14px;color:var(--muted);font-weight:400;text-align:right}
.fo-folie .links{display:flex;flex-direction:column}.fo-folie .rechts{display:flex;flex-direction:column;gap:16px;min-height:0}
.fo-folie .reihen{flex:0 1 auto;display:flex;flex-direction:column;min-height:0}.fo-folie .links .leg{margin-top:auto;padding-top:8px}
.fo-folie .reihe{display:grid;grid-template-columns:170px 1fr 70px;align-items:center;flex:0 1 54px;min-height:26px;border-bottom:1px dashed var(--line)}
.fo-folie .fach{font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fo-folie .fach i{font-style:normal;font-size:13px;color:var(--muted);margin-left:6px;border:1px solid var(--line);border-radius:5px;padding:0 5px}
.fo-folie .skala{position:relative;height:30px;margin:0 10px}.fo-folie .skala .sp{position:absolute;top:0;bottom:0;border-left:1px solid var(--line)}
.fo-folie .skala .zone{position:absolute;left:0;top:8px;height:14px;border-radius:7px;background:var(--surface2)}
.fo-folie .skala .soll{position:absolute;top:2px;bottom:2px;border-left:2px dashed var(--muted)}
.fo-folie .dot{position:absolute;top:7px;width:16px;height:16px;border-radius:50%;margin-left:-8px;background:var(--accent);box-shadow:0 0 0 3px var(--surface)}
.fo-folie .dot.hakt{background:var(--err)}.fo-folie .dot.knapp{background:var(--warn)}
.fo-folie .ein{position:absolute;top:11px;width:8px;height:8px;margin-left:-4px;border-radius:50%;border:1.5px solid var(--muted)}.fo-folie .ein.s{border-radius:1px;background:var(--muted)}
.fo-folie .note{font-family:var(--f-display);font-weight:700;font-size:26px;text-align:right;line-height:1}.fo-folie .note small{font-family:var(--f-body);font-weight:400;font-size:13px;color:var(--muted);display:block;margin-top:2px}
.fo-folie .note.hakt{color:var(--err)}.fo-folie .note.knapp{color:var(--warn)}
.fo-folie .achse{display:grid;grid-template-columns:170px 1fr 70px;font-size:13px;color:var(--muted);margin-top:4px}.fo-folie .achse div{position:relative;height:16px;margin:0 10px}.fo-folie .achse span{position:absolute;transform:translateX(-50%)}
.fo-folie .leg{display:flex;gap:18px;font-size:13px;color:var(--muted);margin-top:8px;flex-wrap:wrap}.fo-folie .leg span{display:inline-flex;align-items:center;gap:6px}.fo-folie .leg .dot,.fo-folie .leg .ein{position:static;margin:0;box-shadow:none}.fo-folie .leg .dot{width:12px;height:12px}
.fo-folie .leiter{display:flex;gap:6px;margin:4px 0 12px}.fo-folie .stufe{flex:1;border-radius:10px;padding:8px 10px;font-size:13px;border:1px solid var(--line);color:var(--muted)}.fo-folie .stufe b{display:block;font-size:15.5px;color:var(--ink);line-height:1.2}
.fo-folie .stufe.ok{background:var(--ok-soft);border-color:var(--ok)}.fo-folie .stufe.ok b::before{content:"✓ ";color:var(--ok)}
.fo-folie .stufe.ausgl{background:var(--warn-soft);border-color:var(--warn)}.fo-folie .stufe.ziel{border-color:var(--warn);border-style:dashed}
.fo-folie .gruende{font-size:16px;line-height:1.45;padding-left:18px}.fo-folie .gruende li::marker{color:var(--muted)}.fo-folie .hk{color:var(--err);font-weight:700}
.fo-folie .fz{display:grid;grid-template-columns:auto 1fr;gap:20px;align-items:center}
.fo-folie .zahl{font-family:var(--f-display);font-size:52px;font-weight:700;line-height:1}.fo-folie .zahl small{font-size:17px;font-family:var(--f-body);font-weight:400;color:var(--muted);display:block;margin-top:4px}
.fo-folie .balken{display:flex;height:22px;border-radius:11px;overflow:hidden;margin:6px 0 8px;background:var(--surface2)}.fo-folie .balken .e{background:var(--accent)}.fo-folie .balken .u{background:var(--err)}.fo-folie .balken .o{background:var(--warn)}
.fo-folie .fzleg{font-size:15px;color:var(--muted);display:flex;gap:16px;flex-wrap:wrap}.fo-folie .fzleg b{color:var(--ink)}.fo-folie .q{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px}
.fo-folie .asv{display:grid;grid-template-columns:40px 1fr;row-gap:12px;align-items:center;font-size:16px}
.fo-folie .stufen{display:flex;gap:5px}.fo-folie .st{flex:1;text-align:center;border-radius:8px;padding:5px 0;border:1px solid var(--line);color:var(--muted);font-family:var(--f-display);font-size:18px;position:relative}
.fo-folie .st.p{background:var(--accent);color:var(--bg);border-color:var(--accent);font-weight:700}.fo-folie .st sup{position:absolute;top:-9px;right:4px;font-family:var(--f-body);font-size:11px;line-height:1;color:var(--muted);background:var(--surface);padding:1px 4px;border-radius:4px;border:1px solid var(--line)}
.fo-folie .notiz{grid-column:1/-1;max-height:190px;overflow:hidden;padding:14px 22px;border-left:5px solid var(--accent)}.fo-folie .notiz h2{font-size:19px;margin-bottom:4px}
.fo-folie .notiz .txt{font-size:17px;line-height:1.4;white-space:pre-wrap;}
.fo-folie.mitnotiz{gap:16px 36px}.fo-folie.mitnotiz .karte:not(.notiz){padding:14px 20px}.fo-folie.mitnotiz h2{margin-bottom:6px}.fo-folie.mitnotiz .gruende{font-size:15px;line-height:1.35}.fo-folie.mitnotiz .leiter{margin:2px 0 8px}.fo-folie.mitnotiz .rechts{gap:12px}.fo-folie.mitnotiz .zahl{font-size:44px}.fo-folie.mitnotiz .asv{row-gap:8px}
.fo-notizfeld{display:none;padding:8px 14px;background:#1d1b19;border-bottom:1px solid #38342f;color:#efe8da;font:13px var(--f-body)}.fo-notizfeld.auf{display:block}
.fo-notizfeld textarea{width:100%;min-height:90px;font:14px var(--f-body);color:#efe8da;background:#22201d;border:1px solid #38342f;border-radius:8px;padding:8px;resize:vertical;box-sizing:border-box}.fo-notizfeld .hw{color:#aaa196;margin-top:4px}
.fo-folie .leer{color:var(--muted);font-size:15px}
.fo-folie footer{position:absolute;bottom:13px;left:92px;right:56px;font-size:12.5px;color:var(--muted);display:flex;justify-content:space-between;gap:20px}`;
document.head.appendChild(css);

/* ---------- Daten eines Kindes für die Folie ---------- */
function kindDaten(D,x){
  const kf=D.fachKey;const r=x.p&&x.p.r||null;
  // Soll-Linien: nächster Abschluss; hat der keine Zeilen (z. B. zu wenige E-Kurse), der erreichte
  const ziel=r&&!r.incomplete?(r.target&&r.target.rows?r.target:(r.reached||r.target||null)):null;
  const soll=new Map(),hakt=new Set();
  if(ziel&&ziel.rows)for(const row of ziel.rows){soll.set(row.k,row.soll);if(ziel===r.target&&row.grade>row.soll&&!row.ignored)hakt.add(row.k)}
  // erreichter Abschluss nur dank Ausgleich: diese Fächer gelb (knapp), wenn sie nicht ohnehin rot sind
  const ausgl=new Set();if(r&&r.reached&&r.reached.rows)for(const row of r.reached.rows)if(row.grade>row.soll&&!row.ignored)ausgl.add(row.k);
  if(r&&r.schranke&&!r.schranke.ok)for(const s of r.schranke.bad)hakt.add(s.k);
  const faecher=[];
  for(const f of D.faecher){const v=x.fn.get(f);if(!v)continue;const k=kf(f)||"";
    const ein=(D.ein[x.k]||[]).filter(n=>n.fach===f&&n.note!=null&&!n.quelle);
    // knapp: Grenzfall (x,35–x,65), der beim Aufrunden unter die nötige Note fiele; ohne Prognose jeder Grenzfall
    const sl=soll.get(k);const st=hakt.has(k)?"hakt":(ausgl.has(k)||v.quelle!=="zeugnis"&&D.grenzfall(v.wert)&&(sl==null||Math.ceil(v.wert)>sl))?"knapp":"";
    const name=k==="WPK"?(/franz/i.test(f)?"Französisch":/spanisch/i.test(f)?"Spanisch":D.spalte(f)):NAME[k]||(f.length>18?f.slice(0,17)+"…":f);
    faecher.push({f,k,name,kurs:["D","M","E","NW"].includes(k)&&x.kurse[k]?x.kurse[k].a:"",wert:v.wert,note:v.note,quelle:v.quelle,anzahl:v.anzahl,ein,soll:soll.get(k),st})}
  return {ziel,hakt,faecher};
}
function fehlzeiten(D,x){
  const t=D.ft&&D.ft.tage&&D.ft.tage.get(x.k),s=D.ft&&D.ft.stunden&&D.ft.stunden.get(x.k);const l=x.leb;
  let o=null;
  if(l&&l.fehltage!==""&&l.fehltage!=null){const g=+l.fehltage||0,u=+l.unent||0;o={tage:g,ent:Math.max(0,g-u),offen:0,unent:u,quelle:"LEB-online"}}
  else if(t)o={tage:t.entschuldigt+t.unentschuldigt+t.offen,ent:t.entschuldigt,offen:t.offen,unent:t.unentschuldigt,quelle:"Fehlzeiten-Ampel"};
  if(!o&&!s)return null;o=o||{tage:null,ent:0,offen:0,unent:0,quelle:"Fehlzeiten-Ampel"};
  if(s){o.std=s.std;o.ustd=s.unent;o.versp=s.versp}
  return o;
}
function asvDaten(x){
  const l=x.leb;if(!l)return null;const n={av:{},sv:{}};
  if(l.faecher&&l.faecher.length)for(const f of l.faecher){const [a,s]=f.werte||[];if(STUFEN.includes(a))n.av[a]=(n.av[a]||0)+1;if(STUFEN.includes(s))n.sv[s]=(n.sv[s]||0)+1}
  else if(l.summen){for(const [s,c] of Object.entries(l.summen.av||{}))if(STUFEN.includes(s))n.av[s]=+c;for(const [s,c] of Object.entries(l.summen.sv||{}))if(STUFEN.includes(s))n.sv[s]=+c}
  const median=m=>{const l2=[];for(const s of STUFEN)for(let i=0;i<(m[s]||0);i++)l2.push(s);return l2.length?l2[Math.floor((l2.length-1)/2)]:""};
  const av=STUFEN.includes(l.av)?l.av:median(n.av),sv=STUFEN.includes(l.sv)?l.sv:median(n.sv);
  if(!av&&!sv)return null;
  return {av,sv,n,aus:STUFEN.includes(l.av)||STUFEN.includes(l.sv)?"Klassenbewertung":"Mittelwert der Fachlehrkräfte"};
}

/* ---------- Folie zeichnen ---------- */
function folieHTML(D,x,o,hell){
  const {ziel,faecher}=kindDaten(D,x);const n=D.namen[x.k]||{};
  const titel=o.namen&&(n.vor||n.nach)?[n.vor,n.nach].filter(Boolean).join(" "):x.k;
  const klasse=String(D.gid).split("-")[0];
  const reihen=faecher.map(v=>{
    const zaehl={};const einz=o.einzel?v.ein.map(n=>{const i=zaehl[n.note]=(zaehl[n.note]||0)+1;return {n,i}}).map(({n,i})=>{const c=zaehl[n.note];return `<div class="ein ${n.art==="s"?"s":""}" style="left:calc(${X(n.note)} + ${((i-1)-(c-1)/2)*10}px)" title="${n.art==="s"?"schriftlich":"mündlich"} ${n.note}"></div>`}).join(""):"";
    const unter=v.quelle==="zeugnis"?"Zeugnis":v.quelle==="leb"?"LEB Ø "+f1(v.wert):"Ø "+f1(v.wert);
    return `<div class="reihe"><div class="fach">${e(v.name)}${v.kurs?`<i>${e(v.kurs)}</i>`:""}</div><div class="skala">${[1,2,3,4,5,6].map(i=>`<div class="sp" style="left:${X(i)}"></div>`).join("")}
      ${v.soll?`<div class="zone" style="width:${X(v.soll)}"></div><div class="soll" style="left:${X(v.soll)}"></div>`:""}${einz}<div class="dot ${v.st}" style="left:${X(v.wert)}"></div></div>
      <div class="note ${v.st}">${v.note}<small>${e(unter)}</small></div></div>`}).join("");
  const zielName=ziel?ziel.short:"";
  const notenKarte=`<div class="links karte"><h2>Noten aller Fächer <small>Punkt = Fachschnitt${zielName?` · gestrichelt = nötig für ${e(zielName)}`:""}</small></h2>
    ${faecher.length?`<div class="reihen">${reihen}</div><div class="achse"><div></div><div>${[1,2,3,4,5,6].map(i=>`<span style="left:${X(i)}">${i}</span>`).join("")}</div><div></div></div>
    <div class="leg">${o.einzel?`<span><i class="ein"></i>mündlich</span><span><i class="ein s"></i>schriftlich</span>`:""}<span><i class="dot"></i>Fachschnitt</span><span><i class="dot hakt"></i>gefährdet den Abschluss</span><span><i class="dot knapp"></i>knapp (Grenzfall, Ausgleich)</span></div>`
    :`<p class="leer">Noch keine Noten in der Konferenz-Mappe.</p>`}</div>`;
  // Abschluss
  let abschluss="";const p=x.p;
  if(p){const r=p.r;let leiter="";
    if(r&&!r.incomplete&&r.levels){
      const stufen=r.jg===10?LEITER10:[["H16a","Haupt&shy;schul&shy;abschluss"]];
      leiter=`<div class="leiter">${stufen.map(([id,nm])=>{const L=r.levels.find(l=>l.id===id);if(!L)return "";
        const ok=r.reached&&r.levels.indexOf(L)>=r.levels.indexOf(r.reached);const ausgl=!ok&&r.konferenz.includes(L);const zielS=!ok&&!ausgl&&r.target===L;
        return `<div class="stufe${ok?" ok":ausgl?" ausgl":zielS?" ziel":""}"><b>${nm}</b>${ok?L.par:ausgl?"mit Ausgleich":zielS?"noch nicht":"&nbsp;"}</div>`}).join("")}</div>`}
    const gr=(p.text.gruende||[]).slice(0,4).map(g=>{let h=e(g);for(const k of faecher.filter(v=>v.st==="hakt")){const full=(window.saAVO&&saAVO.SUBJECTS.find(s=>s.k===k.k)||{}).n;if(full)h=h.replace(new RegExp("("+full.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"(?: \\([EG](?:-Kurs)?\\))? \\d(?: statt \\d)?)"),'<span class="hk">$1</span>')}return `<li>${h}</li>`});
    const knapp=faecher.filter(v=>v.st==="knapp").map(v=>`${v.name} (Ø ${f1(v.wert)})`);
    if(knapp.length&&gr.length<5)gr.push(`<li>Knapp: ${e(knapp.join(", "))}</li>`);
    abschluss=`<div class="karte"><h2>Abschlussprognose <small>nach AVO-Sek I</small></h2>${leiter||`<p style="font-size:18px;font-weight:700;margin-bottom:6px">${e(p.text.titel)}</p>`}<ul class="gruende">${gr.join("")}</ul></div>`}
  // Fehlzeiten
  const fz=fehlzeiten(D,x);
  const fzKarte=`<div class="karte"><h2>Fehlzeiten <small>${fz?e(fz.quelle)+(D.ft&&D.ft.stand&&fz.quelle!=="LEB-online"?" · Stand "+e(datumDE(D.ft.stand)):""):""}</small></h2>${fz?`<div class="fz"><div class="zahl">${fz.tage!=null?fz.tage:"–"}<small>Fehltage</small></div><div>
    ${fz.tage?`<div class="balken"><div class="e" style="flex:${fz.ent}"></div><div class="o" style="flex:${fz.offen}"></div><div class="u" style="flex:${fz.unent}"></div></div>`:""}
    <div class="fzleg"><span><i class="q" style="background:var(--accent)"></i><b>${fz.ent}</b> entschuldigt</span>${fz.offen?`<span><i class="q" style="background:var(--warn)"></i><b>${fz.offen}</b> offen</span>`:""}<span><i class="q" style="background:var(--err)"></i><b>${fz.unent}</b> unentschuldigt</span></div>
    ${fz.std!=null||fz.versp?`<div class="fzleg" style="margin-top:6px">${fz.std!=null?`<span><b>${String(Math.round(fz.std*10)/10).replace(".",",")}</b> Fehlstunden${fz.ustd?` (davon ${String(Math.round(fz.ustd*10)/10).replace(".",",")} unentsch.)`:""}</span>`:""}${fz.versp?`<span><b>${fz.versp}×</b> zu spät</span>`:""}</div>`:""}</div></div>`
    :`<p class="leer">Keine Fehlzeiten erfasst (Fehlzeiten-Ampel oder LEB-online).</p>`}</div>`;
  // AV/SV
  let asvKarte="";const a=o.asv?asvDaten(x):null;
  if(a){const zeile=(lab,w,m)=>`<b>${lab}</b><div class="stufen">${STUFEN.map(s=>`<div class="st${s===w?" p":""}">${s}${o.asvZahlen&&m[s]?`<sup>${m[s]}</sup>`:""}</div>`).join("")}</div>`;
    asvKarte=`<div class="karte"><h2>Arbeits- und Sozialverhalten <small>Prognose (${e(a.aus)})${o.asvZahlen&&(Object.keys(a.n.av).length||Object.keys(a.n.sv).length)?" · Zahl = Fachlehrkräfte":""}</small></h2><div class="asv">${zeile("AV",a.av,a.n.av)}${zeile("SV",a.sv,a.n.sv)}</div></div>`}
  const kurse=["D","M","E","NW"].filter(s=>x.kurse[s]&&x.kurse[s].a).map(s=>{const c=x.kurse[s];return `<div class="kurs ${e(c.a)}"><b>${e(c.a)}${c.n&&c.n!==c.a?`<i>→ ${e(c.n)}</i>`:""}</b>${KURSNAME[s]}</div>`}).join("");
  const quellen=(D.quellen||[]).join(", ")||"Konferenz-Mappe";
  let notiz=o.notiz&&D.notiz?D.notiz(x.k):"";
  if(notiz&&o.namen){const ks=Object.keys(D.namen).sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));
    if(ks.length)notiz=notiz.replace(new RegExp("\\b("+ks.join("|")+")\\b","g"),k=>(D.namen[k]&&D.namen[k].vor)||k)}
  const notizKarte=notiz?`<div class="karte notiz"><h2>Notizen</h2><div class="txt">${e(notiz)}</div></div>`:"";
  return `<div class="fo-folie${hell?" hell":""}${notizKarte?" mitnotiz":""}"><header><div><h1>${e(titel)}</h1><div class="sub">Klasse ${e(klasse)}${o.namen&&titel!==x.k?" · "+e(x.k):""}${D.stand?" · Stand "+e(datumDE(D.stand)):""}</div></div>${kurse?`<div class="kurse">${kurse}</div>`:""}</header>
    ${notenKarte}<div class="rechts">${abschluss}${fzKarte}${asvKarte}</div>${notizKarte}
    <footer><span>Quellen: ${e(quellen)} · x,5 zugunsten des Kindes gerundet · Prognose ohne mündliches Prüfungsfach</span><span>Schulassistenz · vertraulich</span></footer></div>`;
}

/* ---------- Ansicht ---------- */
let D=null,idx=0,over=null;
function skalieren(){if(!over)return;const b=over.querySelector(".fo-buehne"),s=over.querySelector(".fo-skal");if(!b||!s)return;
  const f=Math.min(b.clientWidth/1600,b.clientHeight/900)*0.98;s.style.transform=`scale(${f})`}
function folieNeu(){const o=opt();over.querySelector(".fo-skal").innerHTML=folieHTML(D,D.out[idx],o,o.hell);skalieren()}
function zeichnen(){
  const o=opt();const x=D.out[idx];const nt=over.querySelector("#fo-nt");if(nt&&D.notiz)nt.value=D.notiz(x.k);
  over.querySelector(".fo-skal").innerHTML=folieHTML(D,x,o,o.hell);
  over.querySelector(".fo-nr").textContent=`${idx+1} / ${D.out.length}`;
  const sel=over.querySelector("#fo-kind");sel.value=x.k;
  for(const k of Object.keys(OPT_STD)){const c=over.querySelector(`[data-opt="${k}"]`);if(c)c.checked=!!o[k]}
  skalieren();
}
function blaettern(d){idx=(idx+d+D.out.length)%D.out.length;zeichnen()}
function taste(ev){if(!over)return;if(ev.key==="ArrowRight"||ev.key==="PageDown"||ev.key===" "){ev.preventDefault();blaettern(1)}else if(ev.key==="ArrowLeft"||ev.key==="PageUp"){ev.preventDefault();blaettern(-1)}
  else if(ev.key==="Escape"&&!document.fullscreenElement)schliessen();else if(ev.key==="f"||ev.key==="F")vollbild()}
function vollbild(){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else over.requestFullscreen().catch(()=>{})}
function schliessen(){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});if(over)over.remove();over=null;document.removeEventListener("keydown",taste);window.removeEventListener("resize",skalieren)}
function drucken(alle){
  const o=opt();const d=document.createElement("div");d.className="fo-druck";
  d.innerHTML=(alle?D.out:[D.out[idx]]).map(x=>folieHTML(D,x,o,true)).join("");
  document.body.appendChild(d);const weg=()=>{d.remove();window.removeEventListener("afterprint",weg)};window.addEventListener("afterprint",weg);
  setTimeout(()=>{window.print();setTimeout(weg,1500)},50);
}
async function zeigen(daten,startK){
  D=daten;if(!D||!D.out||!D.out.length){alert("Noch keine Kinder in der Konferenz-Mappe.");return}
  idx=Math.max(0,D.out.findIndex(x=>x.k===startK));
  if(over)over.remove();over=document.createElement("div");over.className="fo-over";
  const opts=[["einzel","Einzelnoten"],["asv","AV/SV"],["asvZahlen","Zahlen der Fachlehrkräfte"],["notiz","Notizen"],["namen","Namen"],["hell","hell"]];
  over.innerHTML=`<div class="fo-bar"><b>Schülerfolie ${e(D.gid)}</b><button id="fo-zur" title="voriges Kind (←)">‹</button><select id="fo-kind">${D.out.map(x=>{const n=D.namen[x.k]||{};return `<option value="${e(x.k)}">${e(x.k)}${n.nach?" · "+e([n.vor,n.nach].filter(Boolean).join(" ")):""}</option>`}).join("")}</select><button id="fo-vor" title="nächstes Kind (→)">›</button><span class="nr fo-nr"></span>
    ${opts.map(([k,t])=>`<label><input type="checkbox" data-opt="${k}"> ${t}</label>`).join("")}<span class="sp"></span>
    <button id="fo-nz" title="Notiz zu diesem Kind schreiben oder einfügen">Notiz bearbeiten</button><button id="fo-voll" title="Vollbild (F)">Vollbild</button><button id="fo-druck" title="Drucken oder als PDF speichern, hell, A4 quer">Drucken / PDF</button><button id="fo-alle" class="pr" title="Alle Kinder, eine Seite je Kind">Alle drucken</button><button id="fo-zu" title="Schließen (Esc)">✕</button></div>
    <div class="fo-notizfeld"><textarea id="fo-nt" placeholder="Bemerkungen, Empfehlung zu Abschluss oder Kursumstufung, Fördervorschläge … (selbst schreiben oder Text von Claude einfügen; Kürzel werden auf der Folie durch Vornamen ersetzt)"></textarea><div class="hw" id="fo-nhw">Wird beim Tippen in der Konferenz-Mappe gespeichert (Schülerdaten-Ordner). Leer = auf der Folie ausgeblendet.</div></div>
    <div class="fo-buehne"><div class="fo-skal"></div></div>`;
  document.body.appendChild(over);
  over.querySelector("#fo-zur").onclick=()=>blaettern(-1);over.querySelector("#fo-vor").onclick=()=>blaettern(1);
  over.querySelector("#fo-kind").onchange=ev=>{idx=D.out.findIndex(x=>x.k===ev.target.value);zeichnen()};
  over.querySelectorAll("[data-opt]").forEach(c=>c.onchange=()=>{optSet(c.dataset.opt,c.checked);zeichnen()});
  over.querySelector("#fo-voll").onclick=vollbild;
  over.querySelector("#fo-nz").onclick=()=>{const f=over.querySelector(".fo-notizfeld");f.classList.toggle("auf");if(f.classList.contains("auf"))over.querySelector("#fo-nt").focus();skalieren()};
  let nzTimer=null;const nt=over.querySelector("#fo-nt");
  nt.addEventListener("input",()=>{const k=D.out[idx].k,t=nt.value;clearTimeout(nzTimer);nzTimer=setTimeout(async()=>{try{await D.notizSetzen(k,t);over.querySelector("#fo-nhw").textContent="Gespeichert."}catch(err){over.querySelector("#fo-nhw").textContent="Speichern ging nicht: "+(err.message||err)}folieNeu()},500)});
  nt.addEventListener("keydown",ev=>ev.stopPropagation());over.querySelector("#fo-zu").onclick=schliessen;
  over.querySelector("#fo-druck").onclick=()=>drucken(false);over.querySelector("#fo-alle").onclick=()=>drucken(true);
  over.querySelector(".fo-buehne").addEventListener("click",ev=>{if(ev.target.closest(".fo-folie")){const r=ev.currentTarget.getBoundingClientRect();blaettern(ev.clientX>r.left+r.width/2?1:-1)}});
  document.addEventListener("keydown",taste);window.addEventListener("resize",skalieren);document.addEventListener("fullscreenchange",skalieren);
  zeichnen();
}
window.saFolie={zeigen,_test:{folieHTML,kindDaten,asvDaten,fehlzeiten}};
})();
