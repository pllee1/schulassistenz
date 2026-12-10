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
const OPT_STD={ziffern:true,schnittGraph:true,schnittRechts:true,teilSchnitte:true,kurswechsel:false,einzel:true,asv:true,asvZahlen:true,monate:true,notiz:true,namen:true,hell:false,detailDruck:false};
const opt=()=>({...OPT_STD,...(store.get(OPT_KEY,{})||{})});
const optSet=(k,v)=>{const o=opt();o[k]=v;store.set(OPT_KEY,o)};

const NAME={D:"Deutsch",M:"Mathematik",E:"Englisch",NW:"Naturwiss.",GL:"Gesellschaftsl.",WN:"Werte u. Normen",SP:"Sport",KU:"Kunst",MU:"Musik",IN:"Informatik",AWT:"AWT"};
const KURSNAME={D:"Deutsch",M:"Mathe",E:"Englisch",NW:"NaWi"};
const STUFEN=["a","b","c","d","e"];
const LEITER10=[["H16b","Haupt&shy;schul&shy;abschluss"],["S13","Sek I – Haupt&shy;schul&shy;abschluss"],["S14","Real&shy;schul&shy;abschluss"],["S15","Erweiterter Sek I"]];

const css=document.createElement("style");
css.textContent=`
.fo-over{position:fixed;inset:0;z-index:9000;background:#0d0c0b;display:flex;flex-direction:column}
.fo-bar{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;padding:7px 12px;background:#1d1b19;border-bottom:1px solid #38342f;color:#efe8da;font:12.5px var(--f-body);transition:opacity .3s}
.fo-bar select,.fo-bar button{font:inherit;color:inherit;background:#2a2724;border:1px solid #38342f;border-radius:8px;padding:4px 9px;cursor:pointer}.fo-bar select{max-width:190px}
.fo-bar button.pr{background:#8fb3e8;color:#191816;border-color:#8fb3e8;font-weight:600}.fo-bar label{display:inline-flex;gap:5px;align-items:center;cursor:pointer}
.fo-bar .sp{flex:1}.fo-opt{position:relative}.fo-opt summary{cursor:pointer;list-style:none;background:#2a2724;border:1px solid #38342f;border-radius:8px;padding:4px 10px}.fo-opt summary::-webkit-details-marker{display:none}
.fo-opt .pop{position:absolute;top:calc(100% + 6px);left:0;z-index:5;background:#22201d;border:1px solid #38342f;border-radius:10px;padding:10px 14px;display:grid;gap:7px;min-width:220px;box-shadow:0 8px 24px rgba(0,0,0,.5)}.fo-bar .nr{color:#aaa196;font-variant-numeric:tabular-nums}
.fo-buehne{flex:1;display:flex;overflow:auto;position:relative;min-height:0}
.fo-buehne .fo-skal{margin:auto;flex:none}
.fo-over:fullscreen .fo-bar{opacity:0}.fo-over:fullscreen .fo-bar:hover{opacity:1}.fo-over:fullscreen .fo-bar{position:absolute;top:0;left:0;right:0;z-index:2}
.fo-druck{display:none}
@media print{
  body>*:not(.fo-druck){display:none!important}
  .fo-druck{display:block!important}
  .fo-druck .fo-folie{zoom:.7014;height:auto;min-height:1131px;break-after:page;page-break-after:always;box-shadow:none}
  .fo-druck .fo-folie:last-child{break-after:auto;page-break-after:auto}
  @page{size:A4 landscape;margin:0}
  .fo-druck .reihe{flex-basis:68px}
  html,body{background:#fff!important}
}
.fo-folie{--bg:#191816;--surface:#22201d;--surface2:#2a2724;--ink:#efe8da;--muted:#aaa196;--line:#38342f;--trenn:#6a6258;--accent:#8fb3e8;--ok:#8fcf9f;--ok-soft:#1f3326;--warn:#e9b65f;--warn-soft:#362b1a;--err:#f28b7d;--err-soft:#3a1d1a;--rand:rgba(233,120,106,.45);--heft:rgba(143,179,232,.05);
  -webkit-print-color-adjust:exact;print-color-adjust:exact;color:var(--ink);font-family:var(--f-body);width:1600px;min-height:900px;background:var(--bg);background-image:repeating-linear-gradient(to bottom,transparent 0 35px,var(--heft) 35px 36px);
  position:relative;padding:34px 48px 38px 88px;display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;gap:22px 36px;box-sizing:border-box;text-align:left;line-height:1.3}
.fo-folie *{box-sizing:border-box;margin:0}
.fo-folie.hell{--bg:#fbf9f4;--surface:#fff;--surface2:#f3efe6;--ink:#24211d;--muted:#6f675c;--line:#ddd6c9;--trenn:#a89f90;--accent:#3d6db5;--ok:#2f8a4a;--ok-soft:#e3f2e7;--warn:#b07a12;--warn-soft:#fbf0d9;--err:#c0453a;--err-soft:#fbe4e1;--rand:rgba(192,69,58,.35);--heft:rgba(61,109,181,.06)}
.fo-folie::before{content:"";position:absolute;left:64px;top:0;bottom:0;border-left:2px solid var(--rand)}
.fo-folie header{grid-column:1/-1;display:flex;align-items:flex-end;justify-content:space-between;gap:20px;border-bottom:1px solid var(--line);padding-bottom:12px}
.fo-folie h1{font-family:var(--f-display);font-weight:700;font-size:44px;letter-spacing:-.5px;line-height:1.1}
.fo-folie .sub{color:var(--muted);font-size:19px;margin-top:4px}
.fo-folie .kurse{display:flex;gap:8px}.fo-folie .kurs{border:1px solid var(--line);border-radius:10px;padding:6px 12px;font-size:17px;text-align:center;background:var(--surface);min-width:84px}
.fo-folie .kurs b{display:block;font-size:24px;font-family:var(--f-display)}.fo-folie .kurs.E b{color:var(--accent)}.fo-folie .kurs i.wechsel{display:block;font-style:normal;font-size:12.5px;color:var(--warn);margin-top:2px;white-space:nowrap}
.fo-folie .karte{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:18px 22px;min-height:0}
.fo-folie h2{font-family:var(--f-display);font-size:22px;margin-bottom:10px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:2px 12px}.fo-folie h2 small{margin-left:auto;font-family:var(--f-body);font-size:14px;color:var(--muted);font-weight:400;text-align:right}
.fo-folie .links{display:flex;flex-direction:column}.fo-folie .rechts{display:flex;flex-direction:column;gap:16px;min-height:0}.fo-folie .rechts>.karte{flex-shrink:0}.fo-folie .karte{overflow-wrap:anywhere}
.fo-folie .reihen{flex:0 1 auto;display:flex;flex-direction:column;min-height:0}.fo-folie .links .leg{margin-top:auto;padding-top:8px}
.fo-folie .reihe{display:grid;grid-template-columns:180px 1fr 120px;align-items:center;flex:0 1 64px;min-height:44px;border-bottom:1.5px solid var(--trenn)}.fo-folie .reihe:last-child{border-bottom:0}
.fo-folie .fach{font-size:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fo-folie .fach i{font-style:normal;font-size:13px;color:var(--muted);margin-left:6px;border:1px solid var(--line);border-radius:5px;padding:0 5px}
.fo-folie .skala{position:relative;align-self:stretch;margin:3px 14px;min-height:40px;max-height:52px}.fo-folie .skala .sp{position:absolute;top:0;bottom:0;border-left:1px solid var(--line)}
.fo-folie .skala .zone{position:absolute;left:0;top:50%;margin-top:-6px;height:12px;border-radius:7px;background:var(--surface2)}
.fo-folie .skala .soll{position:absolute;top:2px;bottom:2px;border-left:2px dashed var(--muted)}
.fo-folie .dot{position:absolute;top:50%;margin-top:-10px;z-index:2;width:20px;height:20px;border-radius:50%;margin-left:-10px;background:var(--accent);box-shadow:0 0 0 3px var(--surface)}
.fo-folie .skala .wert{position:absolute;top:50%;transform:translateY(-50%);z-index:4;font:700 14px var(--f-body);color:var(--accent);background:var(--surface);padding:0 3px;border-radius:4px;line-height:1.15}.fo-folie .skala .wert.hakt{color:var(--err)}.fo-folie .skala .wert.knapp{color:var(--warn)}
.fo-folie .dot.hakt{background:var(--err)}.fo-folie .dot.knapp{background:var(--warn)}
.fo-folie{--schr:#c9a3ec;--mdl:#efe8da}.fo-folie.hell{--schr:#7a48a8;--mdl:#24211d}
.fo-folie .ein{position:absolute;top:-1px;width:21px;height:21px;margin-left:-10.5px;border-radius:50%;border:1.5px solid var(--mdl);background:var(--surface);color:var(--mdl);z-index:3;font:700 13.5px/18px var(--f-body);text-align:center}
.fo-folie .ein.s{top:auto;bottom:-1px;border-radius:3px;border-color:var(--schr);background:var(--schr);color:var(--bg)}
.fo-folie .skala .ein.klein{width:12px;height:12px;margin-left:-6px}.fo-folie .leg .ein{width:18px;height:18px;line-height:15px;font-size:12px}
.fo-folie .mm{color:var(--mdl)}.fo-folie .ss{color:var(--schr)}.fo-folie .note small{white-space:nowrap}
.fo-folie .note{font-family:var(--f-display);font-weight:700;font-size:30px;text-align:right;line-height:1}.fo-folie .note small{font-family:var(--f-body);font-weight:400;font-size:15px;color:var(--muted);display:block;margin-top:2px}
.fo-folie .note .schn{font:600 14px var(--f-body);color:var(--accent);margin-right:8px;vertical-align:middle}
.fo-folie .note.hakt{color:var(--err)}.fo-folie .note.knapp{color:var(--warn)}
.fo-folie .achse{display:grid;grid-template-columns:180px 1fr 120px;font-size:16px;color:var(--muted);margin-top:4px}.fo-folie .achse div{position:relative;height:20px;margin:0 14px}.fo-folie .achse span{position:absolute;transform:translateX(-50%)}.fo-folie .achse.oben{margin:0 0 2px;font-weight:700}
.fo-folie .leg{display:flex;gap:6px 16px;font-size:13px;color:var(--muted);margin-top:8px;flex-wrap:wrap}.fo-folie .leg span{display:inline-flex;align-items:center;gap:6px}.fo-folie .skala .ein.klein{width:12px;height:12px;margin-left:-6px}.fo-folie .leg .dot,.fo-folie .leg .ein{position:static;margin:0!important;box-shadow:none}.fo-folie .leg .dot{width:12px;height:12px}
.fo-folie .leiter{display:flex;gap:6px;margin:4px 0 12px}.fo-folie .stufe{flex:1;border-radius:10px;padding:8px 10px;font-size:13px;border:1px solid var(--line);color:var(--muted)}.fo-folie .stufe b{display:block;font-size:15.5px;color:var(--ink);line-height:1.2}
.fo-folie .stufe.ok{background:var(--ok-soft);border-color:var(--ok)}.fo-folie .stufe.ok b::before{content:"✓ ";color:var(--ok)}
.fo-folie .stufe.ausgl{background:var(--warn-soft);border-color:var(--warn)}.fo-folie .stufe.ziel{border-color:var(--warn);border-style:dashed}
.fo-folie .gruende{font-size:16px;line-height:1.45;padding-left:18px}.fo-folie .gruende li::marker{color:var(--muted)}.fo-folie .hk{color:var(--err);font-weight:700}
.fo-folie .fz{display:grid;grid-template-columns:auto 1fr;gap:20px;align-items:center}
.fo-folie .fz.mitmon{grid-template-columns:185px minmax(0,1fr);align-items:end;gap:14px}.fo-folie .fz.mitmon .fzleg{gap:3px 10px;font-size:13.5px}.fo-folie .fz.mitmon .zahl{font-size:42px;display:flex;align-items:baseline;gap:10px}.fo-folie .fz.mitmon .zahl small{display:inline;margin:0}
.fo-folie .zahl{font-family:var(--f-display);font-size:52px;font-weight:700;line-height:1}.fo-folie .zahl small{font-size:17px;font-family:var(--f-body);font-weight:400;color:var(--muted);display:block;margin-top:4px}
.fo-folie .balken{display:flex;height:22px;border-radius:11px;overflow:hidden;margin:6px 0 8px;background:var(--surface2)}.fo-folie .balken .e{background:var(--accent)}.fo-folie .balken .u{background:var(--err)}.fo-folie .balken .o{background:var(--warn)}
.fo-folie .fzleg{font-size:15px;color:var(--muted);display:flex;gap:16px;flex-wrap:wrap}.fo-folie .fzleg b{color:var(--ink)}.fo-folie .q{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px}
.fo-folie .asv{display:grid;grid-template-columns:40px 1fr;row-gap:12px;align-items:center;font-size:16px}
.fo-folie .stufen{display:flex;gap:5px}.fo-folie .st{flex:1;text-align:center;border-radius:8px;padding:5px 0;border:1px solid var(--line);color:var(--muted);font-family:var(--f-display);font-size:18px;position:relative}
.fo-folie .st.p{background:var(--accent);color:var(--bg);border-color:var(--accent);font-weight:700}.fo-folie .st sup{position:absolute;top:-9px;right:4px;font-family:var(--f-body);font-size:12px;line-height:1;color:var(--muted);background:var(--surface);padding:1px 4px;border-radius:4px;border:1px solid var(--line)}
.fo-folie .notiz{grid-column:2;padding:12px 18px;border-left:5px solid var(--accent)}.fo-folie.mitnotiz .links{grid-row:2/span 2}.fo-folie .notiz h2{font-size:19px;margin-bottom:4px}
.fo-folie .notiz .txt{font-size:15px;line-height:1.35;white-space:pre-wrap;}
.fo-folie.mitnotiz{gap:16px 36px}.fo-folie.mitnotiz .karte:not(.notiz){padding:14px 20px}.fo-folie.mitnotiz h2{margin-bottom:6px}.fo-folie.mitnotiz .gruende{font-size:15px;line-height:1.35}.fo-folie.mitnotiz .leiter{margin:2px 0 8px}.fo-folie.mitnotiz .rechts{gap:12px}.fo-folie.mitnotiz .zahl{font-size:44px}.fo-folie.mitnotiz .asv{row-gap:8px}
.fo-notizfeld{display:none;padding:8px 14px;background:#1d1b19;border-bottom:1px solid #38342f;color:#efe8da;font:13px var(--f-body)}.fo-notizfeld.auf{display:block}
.fo-notizfeld textarea{width:100%;min-height:90px;font:14px var(--f-body);color:#efe8da;background:#22201d;border:1px solid #38342f;border-radius:8px;padding:8px;resize:vertical;box-sizing:border-box}.fo-notizfeld .hw{color:#aaa196;margin-top:4px}
.fo-folie.detail{grid-template-columns:minmax(0,1.35fr) minmax(0,1fr)}
.fo-folie .mx{width:100%;border-collapse:separate;border-spacing:0 3px;font-size:16px}.fo-folie .mx th{font-weight:400;color:var(--muted);font-size:13px;text-align:center;padding:2px 6px;vertical-align:bottom}
.fo-folie .mx th b{display:block;color:var(--ink);font-size:14.5px}.fo-folie .mx th.ok b{color:var(--ok)}.fo-folie .mx th.ausgl b{color:var(--warn)}.fo-folie .mx th.nein b{color:var(--err)}
.fo-folie .mx td{padding:5px 6px;border-bottom:1px dashed var(--line);text-align:center}.fo-folie .mx td:first-child{text-align:left;white-space:nowrap}.fo-folie .mx td.n{font-family:var(--f-display);font-weight:700;font-size:20px}
.fo-folie .mx td.c{font-variant-numeric:tabular-nums;color:var(--muted)}.fo-folie .mx td.c.erf::after{content:" ✓";color:var(--ok)}.fo-folie .mx td.c.unter{color:var(--err);font-weight:700}.fo-folie .mx td.c.unter.aus{color:var(--warn)}.fo-folie .mx td.c.ign{text-decoration:line-through}
.fo-folie .mx td.st{color:var(--muted)}.fo-folie .mx{table-layout:fixed}.fo-folie .mx td:first-child{white-space:normal}.fo-folie .stn{margin-top:10px;padding:8px 12px;border-left:4px solid var(--err);background:var(--err-soft);border-radius:6px;font-size:15px;line-height:1.35}
.fo-folie.detail{padding-bottom:64px}.fo-folie .zurueck{font:15px var(--f-body);color:var(--ink);background:var(--surface2);border:1px solid var(--line);border-radius:10px;padding:8px 16px;cursor:pointer;white-space:nowrap}.fo-folie .zurueck:hover{border-color:var(--accent)}.fo-druck .zurueck{display:none}
.fo-folie .erk{font-size:15.5px;line-height:1.42}.fo-folie .erk h3{font-family:var(--f-display);font-size:17px;margin:10px 0 3px}.fo-folie .erk h3:first-child{margin-top:0}.fo-folie .erk p,.fo-folie .erk li{color:var(--ink)}.fo-folie .erk ul{padding-left:18px}.fo-folie .erk .m{color:var(--muted)}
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
    faecher.push({f,k,name,kurs:["D","M","E","NW"].includes(k)&&x.kurse[k]?x.kurse[k].a:"",wert:v.wert,note:v.note,quelle:v.quelle,anzahl:v.anzahl,m:v.m,s:v.s,ein,soll:soll.get(k),st})}
  return {ziel,hakt,faecher};
}
function fehlzeiten(D,x){
  const t=D.ft&&D.ft.tage&&D.ft.tage.get(x.k),s=D.ft&&D.ft.stunden&&D.ft.stunden.get(x.k);const l=x.leb;
  let o=null;
  // WebUntis (Fehlzeiten-Ampel) zählt, LEB-online nur, wenn die Ampel nichts hat (wie in der Konferenz-Mappe ab 0.50.5)
  if(t)o={tage:t.entschuldigt+t.unentschuldigt+t.offen,ent:t.entschuldigt,offen:t.offen,unent:t.unentschuldigt,quelle:"WebUntis (Fehlzeiten-Ampel)"};
  else if(s)o={tage:0,ent:0,offen:0,unent:0,quelle:"WebUntis (Fehlzeiten-Ampel)"};
  else if(l&&l.fehltage!==""&&l.fehltage!=null){const g=+l.fehltage||0,u=+l.unent||0;o={tage:g,ent:Math.max(0,g-u),offen:0,unent:u,quelle:"LEB-online"}}
  if(!o)return null;
  if(s){o.std=s.std;o.ustd=s.unent;o.versp=s.versp}
  // Monate (Stunden entschuldigt/offen/unentschuldigt, Verspätungen mit Minuten) aus den Einzelzeilen der Ampel
  const zl=D.fzZeilen&&D.fzZeilen.zeilen?D.fzZeilen.zeilen.filter(z=>z.k===x.k):null;
  if(zl&&o.quelle!=="LEB-online"){
    const stand=(D.fzZeilen.stand||D.stand||new Date().toISOString()).slice(0,7);const [y,m]=stand.split("-").map(Number);const sj=m>=8?y:y-1;
    const monate=[];for(let i=0;i<12;i++){const mm=(7+i)%12+1,yy=mm>=8?sj:sj+1;const id=`${yy}-${String(mm).padStart(2,"0")}`;if(id>stand)break;monate.push(id)}
    o.monate=monate.map(id=>{const r={id,ent:0,offen:0,unent:0,versp:0,vmin:0};for(const z of zl){if(!z.iso.startsWith(id))continue;if(z.verspaetung){r.versp++;r.vmin+=z.min||0}else if(z.status==="entschuldigt")r.ent+=z.std;else if(z.status==="unentschuldigt")r.unent+=z.std;else r.offen+=z.std}return r});
    o.vmin=o.monate.reduce((a,r)=>a+r.vmin,0);
  }
  return o;
}
const MON=["Jan","Feb","Mär","Apr","Mai","Jun","Jul","Aug","Sep","Okt","Nov","Dez"];
const zahl1=n=>String(Math.round(n*10)/10).replace(".",",");
function monateSVG(monate){
  const W=320,H=112,unten=20,oben=30,bw=Math.min(28,(W/monate.length)*0.62),max=Math.max(4,...monate.map(r=>r.ent+r.offen+r.unent));
  const sk=(H-unten-oben)/max;const schritt=W/monate.length;let g="";
  monate.forEach((r,i)=>{const cx=schritt*i+schritt/2,x=cx-bw/2;let y=H-unten;
    for(const [v,c] of [[r.ent,"var(--accent)"],[r.offen,"var(--warn)"],[r.unent,"var(--err)"]]){if(!v)continue;const h=v*sk;y-=h;g+=`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${c}"/>`}
    const sum=r.ent+r.offen+r.unent;
    if(sum)g+=`<text x="${cx}" y="${(y-4).toFixed(1)}" text-anchor="middle" font-size="13" fill="var(--muted)">${zahl1(sum)}</text>`;
    if(r.versp)g+=`<text x="${cx}" y="${(sum?y-16:H-unten-4).toFixed(1)}" text-anchor="middle" font-size="12.5" fill="var(--warn)">⏱${r.versp}${r.vmin?" · "+r.vmin+"′":""}</text>`;
    g+=`<text x="${cx}" y="${H-4}" text-anchor="middle" font-size="13" fill="var(--muted)">${MON[+r.id.slice(5)-1]}</text>`});
  return `<svg class="mon" viewBox="0 0 ${W} ${H}" width="100%" style="overflow:visible"><line x1="0" x2="${W}" y1="${H-unten}" y2="${H-unten}" stroke="var(--line)"/>${g}</svg>`;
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
    // Einzelnoten in zwei Spuren: oben mündlich (○), unten schriftlich (■); gleiche Noten nebeneinander
    const spur=art=>{const l=v.ein.filter(n=>art==="s"?n.art==="s":n.art!=="s");const z={},c={};l.forEach(n=>c[n.note]=(c[n.note]||0)+1);
      return l.map(n=>{const i=z[n.note]=(z[n.note]||0)+1;return `<div class="ein ${art}${o.ziffern?"":" klein"}" style="left:calc(${X(n.note)} + ${((i-1)-(c[n.note]-1)/2)*23}px)" title="${art==="s"?"schriftlich":"mündlich"} ${n.note}${n.datum?" · "+e(datumDE(n.datum)):""}">${o.ziffern?n.note:""}</div>`}).join("")};
    const einz=o.einzel?spur("m")+spur("s"):"";
    const unter=v.quelle==="zeugnis"?"Zeugnis":v.quelle==="leb"?"LEB Ø "+f1(v.wert):`<span class="mm">○ ${v.m!=null?f1(v.m):"–"}</span> <span class="ss">■ ${v.s!=null?f1(v.s):"–"}</span>`;
    return `<div class="reihe"><div class="fach">${e(v.name)}${v.kurs?`<i>${e(v.kurs)}</i>`:""}</div><div class="skala">${[1,2,3,4,5,6].map(i=>`<div class="sp" style="left:${X(i)}"></div>`).join("")}
      ${v.soll?`<div class="zone" style="width:${X(v.soll)}"></div><div class="soll" style="left:${X(v.soll)}"></div>`:""}${einz}<div class="dot ${v.st}" style="left:${X(v.wert)}"></div>${o.schnittGraph?`<div class="wert ${v.st}" style="left:calc(${X(v.wert)} + 14px)">${f1(v.wert)}</div>`:""}</div>
      <div class="note ${v.st}">${o.schnittRechts&&v.quelle!=="zeugnis"?`<span class="schn">Ø ${f1(v.wert)}</span>`:""}${v.note}${o.teilSchnitte||v.quelle?`<small>${unter}</small>`:""}</div></div>`}).join("");
  const zielName=ziel?ziel.short:"";
  const notenKarte=`<div class="links karte"><h2>Noten aller Fächer <small>${zielName?`gestrichelt = nötig für ${e(zielName)}`:""}</small></h2>
    ${faecher.length?`<div class="achse oben"><div></div><div>${[1,2,3,4,5,6].map(i=>`<span style="left:${X(i)}">${i}</span>`).join("")}</div><div></div></div><div class="reihen">${reihen}</div>
    <div class="leg">${o.einzel?`<span><i class="ein">3</i>mündlich</span><span><i class="ein s">3</i>schriftlich</span>`:""}<span><i class="dot"></i>Fachschnitt</span><span><i class="dot hakt"></i>gefährdet Abschluss</span><span><i class="dot knapp"></i>knapp</span>${o.teilSchnitte?`<span>rechts: Note, Ø <span class="mm">○ mündl.</span> <span class="ss">■ schriftl.</span></span>`:""}</div>`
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
    abschluss=`<div class="karte abschluss" style="cursor:pointer" title="Klicken: Abschluss im Detail"><h2>Abschlussprognose <small>nach AVO-Sek I · Details: klicken</small></h2>${leiter||`<p style="font-size:18px;font-weight:700;margin-bottom:6px">${e(p.text.titel)}</p>`}<ul class="gruende">${gr.join("")}</ul></div>`}
  // Fehlzeiten
  const fz=fehlzeiten(D,x);
  const std=n=>String(Math.round(n*10)/10).replace(".",",");
  const fzLeg=fz?`<div class="fzleg"><span><i class="q" style="background:var(--accent)"></i><b>${fz.ent}</b> entsch.</span>${fz.offen?`<span><i class="q" style="background:var(--warn)"></i><b>${fz.offen}</b> offen</span>`:""}<span><i class="q" style="background:var(--err)"></i><b>${fz.unent}</b> unentsch.</span></div>`:"";
  const fzStd=fz&&(fz.std!=null||fz.versp)?`<div class="fzleg" style="margin-top:6px">${fz.std!=null?`<span><b>${std(fz.std)}</b> Std.${fz.ustd?` (${std(fz.ustd)} unentsch.)`:""}</span>`:""}${fz.versp?`<span><b>${fz.versp}×</b> zu spät${fz.vmin?` · ${fz.vmin} Min.`:""}</span>`:""}</div>`:"";
  const fzKarte=`<div class="karte"><h2>Fehlzeiten <small>${fz?e(fz.quelle)+(D.ft&&D.ft.stand&&fz.quelle!=="LEB-online"?" · Stand "+e(datumDE(D.ft.stand)):""):""}</small></h2>${!fz?`<p class="leer">Keine Fehlzeiten erfasst (Fehlzeiten-Ampel oder LEB-online).</p>`
    :fz.monate&&o.monate?`<div class="fz mitmon"><div><div class="zahl">${fz.tage}<small>Fehltage</small></div><div style="margin-top:6px">${fzLeg}</div>${fzStd}</div><div>${monateSVG(fz.monate)}<div class="fzleg" style="font-size:12.5px;justify-content:flex-end">Std. je Monat · ⏱ Verspätung, Min.</div></div></div>`
    :`<div class="fz"><div class="zahl">${fz.tage}<small>Fehltage</small></div><div>${fz.tage?`<div class="balken"><div class="e" style="flex:${fz.ent}"></div><div class="o" style="flex:${fz.offen}"></div><div class="u" style="flex:${fz.unent}"></div></div>`:""}${fzLeg}${fzStd}</div></div>`}</div>`;
  // AV/SV
  let asvKarte="";const a=o.asv?asvDaten(x):null;
  if(a){const zeile=(lab,w,m)=>`<b>${lab}</b><div class="stufen">${STUFEN.map(s=>`<div class="st${s===w?" p":""}">${s}${o.asvZahlen&&m[s]?`<sup>${m[s]}</sup>`:""}</div>`).join("")}</div>`;
    asvKarte=`<div class="karte"><h2>Arbeits- und Sozialverhalten <small>Prognose (${e(a.aus)})${o.asvZahlen&&(Object.keys(a.n.av).length||Object.keys(a.n.sv).length)?" · Zahl = Fachlehrkräfte":""}</small></h2><div class="asv">${zeile("AV",a.av,a.n.av)}${zeile("SV",a.sv,a.n.sv)}</div></div>`}
  const kurse=["D","M","E","NW"].filter(s=>x.kurse[s]&&x.kurse[s].a).map(s=>{const c=x.kurse[s];return `<div class="kurs ${e(c.a)}"><b>${e(c.a)}</b>${KURSNAME[s]}${o.kurswechsel&&c.n&&c.n!==c.a?`<i class="wechsel">nächstes Hj: ${e(c.n)}-Kurs</i>`:""}</div>`}).join("");
  const quellen=(D.quellen||[]).join(", ")||"Konferenz-Mappe";
  let notiz=o.notiz&&D.notiz?D.notiz(x.k):"";
  if(notiz&&o.namen){const ks=Object.keys(D.namen).sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));
    if(ks.length)notiz=notiz.replace(new RegExp("\\b("+ks.join("|")+")\\b","g"),k=>(D.namen[k]&&D.namen[k].vor)||k)}
  const notizKarte=notiz?`<div class="karte notiz"><h2>Notizen</h2><div class="txt">${e(notiz)}</div></div>`:"";
  return `<div class="fo-folie${hell?" hell":""}${notizKarte?" mitnotiz":""}"><header><div><h1>${e(titel)}</h1><div class="sub">Klasse ${e(klasse)}${o.namen&&titel!==x.k?" · "+e(x.k):""}${D.stand?" · Stand "+e(datumDE(D.stand)):""}</div></div>${kurse?`<div class="kurse">${kurse}</div>`:""}</header>
    ${notenKarte}<div class="rechts">${abschluss}${fzKarte}${asvKarte}</div>${notizKarte}
    <footer><span>Quellen: ${e(quellen)} · x,5 zugunsten des Kindes gerundet · Prognose ohne mündliches Prüfungsfach</span><span>Schulassistenz · vertraulich</span></footer></div>`;
}

/* ---------- Abschluss im Detail (zweite Seite je Kind) ---------- */
function detailHTML(D,x,o,hell){
  const n=D.namen[x.k]||{};const titel=o.namen&&(n.vor||n.nach)?[n.vor,n.nach].filter(Boolean).join(" "):x.k;const klasse=String(D.gid).split("-")[0];
  const p=x.p,r=p&&p.r;
  const kopf=`<header><div><h1>${e(titel)}</h1><div class="sub">Abschluss im Detail · Klasse ${e(klasse)}${D.stand?" · Stand "+e(datumDE(D.stand)):""}</div></div><button class="zurueck" title="Zurück zur Notenübersicht (Esc, Rücktaste oder D)">← Zurück zur Notenübersicht</button></header>`;
  const fuss=`<footer><span>Nach AVO-Sek I (IGS Niedersachsen), Regeln wie im Abschluss-Check · Prognose aus den aktuellen Fachschnitten, ohne mündliches Prüfungsfach</span><span>Schulassistenz · vertraulich</span></footer>`;
  if(!r||r.incomplete||!r.levels){
    const g=p?p.text.gruende:["Für dieses Kind gibt es keine Prognose (nur Jahrgang 9 und 10)."];
    return `<div class="fo-folie detail${hell?" hell":""}">${kopf}<div class="karte" style="grid-column:1/-1"><h2>Warum keine Prognose?</h2><ul class="gruende">${g.map(x=>`<li>${e(x)}</li>`).join("")}</ul></div>${fuss}</div>`}
  const ids=r.jg===10?["H16b","S13","S14","S15"]:["H16a"];const L=ids.map(id=>r.levels.find(l=>l.id===id)).filter(Boolean);
  const status=l=>{const ok=r.reached&&r.levels.indexOf(l)>=r.levels.indexOf(r.reached);return ok?(l.comp&&l.comp.c1?["ok","erreicht*"]:["ok","erreicht"]):r.konferenz.includes(l)?["ausgl","mit Ausgleich"]:["nein",l.structural?"Kurse fehlen":"nicht erreicht"]};
  const kurz={H16a:"Hauptschul&shy;abschluss",H16b:"Haupt&shy;schul&shy;abschluss",S13:"Sek I – HS",S14:"Real&shy;schul&shy;abschluss",S15:"Erweiterter Sek I"};
  const kopfZ=`<tr><th></th><th>Note</th>${L.map(l=>{const [c,t]=status(l);return `<th class="${c}"><b>${kurz[l.id]}</b>${t}</th>`}).join("")}</tr>`;
  const zeilen=r.subs.map((s,i)=>`<tr><td>${e(s.fld?`${s.n} (${s.level})`:s.n)}</td><td class="n">${s.grade}</td>${L.map(l=>{
      if(l.structural)return `<td class="st">–</td>`;
      const row=(l.rows||[]).find(y=>y.k===s.k);if(!row)return "<td></td>";
      const aus=r.konferenz.includes(l)||(l.comp&&l.comp.rank>=1);
      return `<td class="c${row.ignored?" ign":row.def>0?" unter"+(aus?" aus":""):" erf"}" title="${e(row.why)}">≤ ${row.soll}</td>`}).join("")}</tr>`).join("");
  const mx=`<div class="karte links"><h2>Nötige Noten je Abschluss <small>✓ erfüllt · rot = darunter · gelb = mit Ausgleich</small></h2><table class="mx"><colgroup><col style="width:${L.length>1?235:320}px"><col style="width:60px">${L.map(()=>"<col>").join("")}</colgroup>${kopfZ}${zeilen}</table>${L.filter(l=>l.structural).map(l=>`<div class="stn"><b>${kurz[l.id].replace(/&shy;/g,"")}:</b> ${e(l.structural)}</div>`).join("")}
    <p class="leg" style="margin-top:10px">Zeiger auf eine Zelle zeigt den Grund (z. B. „einer der 3 E-Kurse“). * = eine Note eine Stufe unter Soll, unschädlich (§ 23 Abs. 3).</p></div>`;
  // Erklärung
  const t=r.target,er=[];
  if(r.reached)er.push(`<h3>Erreicht: ${e(r.reached.name)} (${e(r.reached.par)})</h3><p>${e(r.reached.comp&&r.reached.comp.rank<3?r.reached.comp.text:"Alle Fächer erfüllen die nötigen Noten.")}</p>`);
  else er.push(`<h3>Zurzeit kein Abschluss sicher</h3>`);
  for(const l of r.konferenz)er.push(`<h3>${e(l.short)} mit Ausgleich (${e(l.comp.par||l.par)})</h3><p>${e(l.comp.text)}</p><p class="m">Ausgleich ist eine Entscheidung der Klassenkonferenz.</p>`);
  if(t){er.push(`<h3>Nächster Abschluss: ${e(t.name)} (${e(t.par)})</h3>`);
    if(t.structural)er.push(`<p>${e(t.structural)}</p>`);
    else{const d=(t.rows||[]).filter(y=>y.def>0&&!y.ignored);
      if(d.length)er.push(`<ul>${d.map(y=>`<li><b>${e(y.fld?`${y.n} (${y.level})`:y.n)}</b>: ${y.grade} statt höchstens ${y.soll} – ${e(y.why)}</li>`).join("")}</ul>`);
      if(t.comp&&t.comp.rank===0&&d.length)er.push(`<p class="m">Ausgleich: ${e(t.comp.text)}</p>`);
      if(t.avg)er.push(`<p>Schnitt der Fächer ohne Kurs${t.avg.cnt>(r.subs.filter(s=>!s.fld).length)?" (mit guten E-Kursen)":""}: ${e(t.avg.text)} ${t.avg.ok?"✓ (nötig ≤ 3,00)":"– nötig ≤ 3,00"}</p>`);
      if(r.hints.length)er.push(`<p><b>Was reicht:</b> eine Notenstufe besser in ${e(r.hints.map(s=>s.n).join(" oder "))}.</p>`);
      else if(d.length)er.push(`<p class="m">Eine einzelne Verbesserung um eine Stufe reicht nicht.</p>`)}}
  else if(r.reached)er.push(`<h3>Höchster Abschluss erreicht</h3>`);
  const sch=r.schranke;
  er.push(`<h3>Prüfungsfächer (§ 1 Abs. 3)</h3><p>${sch.subs.map(s=>`${e(s.n)} ${s.grade}`).join(", ")}: ${sch.ok?"höchstens eines schlechter als 4 ✓":"mehr als eines schlechter als 4 – zurzeit kein Abschluss"}</p>`);
  if(r.missing&&r.missing.length)er.push(`<p class="m">Ohne Note: ${e(r.missing.join(", "))}</p>`);
  return `<div class="fo-folie detail${hell?" hell":""}">${kopf}${mx}<div class="rechts"><div class="karte erk" style="flex:1 0 auto"><h2>Erklärung</h2>${er.join("")}</div></div>${fuss}</div>`;
}

/* ---------- Ansicht ---------- */
let D=null,idx=0,over=null,detail=false;
function skalieren(){if(!over)return;const b=over.querySelector(".fo-buehne"),s=over.querySelector(".fo-skal");if(!b||!s)return;
  const f=Math.min(b.clientWidth/1600,b.clientHeight/900)*0.98;s.style.zoom=f}
const seite=(x,o,hell)=>detail?detailHTML(D,x,o,hell):folieHTML(D,x,o,hell);
function folieNeu(){const o=opt();over.querySelector(".fo-skal").innerHTML=seite(D.out[idx],o,o.hell);skalieren()}
function zeichnen(){
  const o=opt();const x=D.out[idx];const nt=over.querySelector("#fo-nt");if(nt&&D.notiz)nt.value=D.notiz(x.k);
  over.querySelector(".fo-skal").innerHTML=seite(x,o,o.hell);over.querySelector(".fo-buehne").scrollTop=0;const db=over.querySelector("#fo-det");if(db)db.textContent=detail?"← Zur Notenübersicht":"Detail";
  over.querySelector(".fo-nr").textContent=`${idx+1} / ${D.out.length}`;
  const sel=over.querySelector("#fo-kind");sel.value=x.k;
  for(const k of Object.keys(OPT_STD)){const c=over.querySelector(`[data-opt="${k}"]`);if(c)c.checked=!!o[k]}
  skalieren();
}
function blaettern(d){idx=(idx+d+D.out.length)%D.out.length;zeichnen()}
function taste(ev){if(!over)return;if(ev.key==="ArrowRight"||ev.key==="PageDown"||ev.key===" "){ev.preventDefault();blaettern(1)}else if(ev.key==="ArrowLeft"||ev.key==="PageUp"){ev.preventDefault();blaettern(-1)}
  else if(ev.key==="Escape"&&!document.fullscreenElement){if(detail){detail=false;zeichnen()}else schliessen()}else if(ev.key==="Backspace"&&detail&&!/INPUT|TEXTAREA|SELECT/.test((ev.target&&ev.target.tagName)||"")){ev.preventDefault();detail=false;zeichnen()}else if(ev.key==="d"||ev.key==="D"){detail=!detail;zeichnen()}else if(ev.key==="f"||ev.key==="F")vollbild()}
function vollbild(){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else over.requestFullscreen().catch(()=>{})}
function schliessen(){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});if(over)over.remove();over=null;document.removeEventListener("keydown",taste);window.removeEventListener("resize",skalieren)}
function drucken(alle){
  const o=opt();const d=document.createElement("div");d.className="fo-druck";
  d.innerHTML=(alle?D.out:[D.out[idx]]).map(x=>detail?detailHTML(D,x,o,true):folieHTML(D,x,o,true)+(o.detailDruck?detailHTML(D,x,o,true):"")).join("");
  document.body.appendChild(d);const weg=()=>{d.remove();window.removeEventListener("afterprint",weg)};window.addEventListener("afterprint",weg);
  setTimeout(()=>{window.print();setTimeout(weg,1500)},50);
}
async function zeigen(daten,startK){
  D=daten;detail=false;if(D&&!D.fzZeilen&&window.saFehlzeiten&&saFehlzeiten.zeilen){try{D.fzZeilen=await saFehlzeiten.zeilen(D.gid)}catch{}}
  if(!D||!D.out||!D.out.length){{const m="Noch keine Kinder in der Konferenz-Mappe. Erst die Konferenz-Mappe füllen, dann gibt es Folien.";typeof toast==="function"?toast(m,true):alert(m)}return}
  idx=Math.max(0,D.out.findIndex(x=>x.k===startK));
  if(over)over.remove();over=document.createElement("div");over.className="fo-over";
  const opts=[["einzel","Einzelnoten im Graphen"],["ziffern","Ziffern in den Einzelnoten"],["schnittGraph","Ø im Graphen"],["schnittRechts","Ø rechts bei der Note"],["teilSchnitte","Ø mündl./schriftl."],["kurswechsel","Kurswechsel"],["monate","Fehlzeiten in den Monaten"],["asv","AV/SV"],["asvZahlen","AV/SV-Zahlen der Lehrkräfte"],["notiz","Notizen"],["namen","Namen"],["hell","hell"],["detailDruck","Detailseite mitdrucken"]];
  over.innerHTML=`<div class="fo-bar"><b>${e(D.gid)}</b><button id="fo-zur" title="voriges Kind (←)">‹</button><select id="fo-kind">${D.out.map(x=>{const n=D.namen[x.k]||{};return `<option value="${e(x.k)}">${e(x.k)}${n.nach?" · "+e([n.vor,n.nach].filter(Boolean).join(" ")):""}</option>`}).join("")}</select><button id="fo-vor" title="nächstes Kind (→)">›</button><span class="nr fo-nr"></span>
    <details class="fo-opt"><summary>Anzeigen ▾</summary><div class="pop">${opts.map(([k,t])=>`<label><input type="checkbox" data-opt="${k}"> ${t}</label>`).join("")}</div></details><span class="sp"></span>
    <button id="fo-det" title="Ausführliche Erklärung der Abschlussprognose (Taste D)">Detail</button><button id="fo-nz" title="Notiz zu diesem Kind schreiben oder einfügen">Notiz</button><button id="fo-voll" title="Vollbild (F)">Vollbild</button><button id="fo-druck" title="Dieses Kind drucken oder als PDF speichern, hell, A4 quer">Drucken</button><button id="fo-alle" class="pr" title="Alle Kinder, eine Seite je Kind">Alle drucken</button><button id="fo-zu" title="Schließen (Esc)">✕</button></div>
    <div class="fo-notizfeld"><textarea id="fo-nt" placeholder="Bemerkungen, Empfehlung zu Abschluss oder Kursumstufung, Fördervorschläge … (selbst schreiben oder Text von der KI einfügen; Kürzel werden auf der Folie durch Vornamen ersetzt)"></textarea><div class="hw" id="fo-nhw">Wird beim Tippen in der Konferenz-Mappe gespeichert (Schülerdaten-Ordner). Leer = auf der Folie ausgeblendet.</div></div>
    <div class="fo-buehne"><div class="fo-skal"></div></div>`;
  document.body.appendChild(over);
  over.querySelector("#fo-zur").onclick=()=>blaettern(-1);over.querySelector("#fo-vor").onclick=()=>blaettern(1);
  over.querySelector("#fo-kind").onchange=ev=>{idx=D.out.findIndex(x=>x.k===ev.target.value);zeichnen()};
  over.querySelectorAll("[data-opt]").forEach(c=>c.onchange=()=>{optSet(c.dataset.opt,c.checked);zeichnen()});
  over.querySelector("#fo-voll").onclick=vollbild;over.querySelector("#fo-det").onclick=()=>{detail=!detail;zeichnen()};
  over.querySelector("#fo-nz").onclick=()=>{const f=over.querySelector(".fo-notizfeld");f.classList.toggle("auf");if(f.classList.contains("auf"))over.querySelector("#fo-nt").focus();skalieren()};
  let nzTimer=null;const nt=over.querySelector("#fo-nt");
  nt.addEventListener("input",()=>{const k=D.out[idx].k,t=nt.value;clearTimeout(nzTimer);nzTimer=setTimeout(async()=>{try{await D.notizSetzen(k,t);over.querySelector("#fo-nhw").textContent="Gespeichert."}catch(err){over.querySelector("#fo-nhw").textContent="Speichern ging nicht: "+(err.message||err)}folieNeu()},500)});
  nt.addEventListener("keydown",ev=>ev.stopPropagation());over.querySelector("#fo-zu").onclick=schliessen;
  over.querySelector("#fo-druck").onclick=()=>drucken(false);over.querySelector("#fo-alle").onclick=()=>drucken(true);
  over.querySelector(".fo-buehne").addEventListener("click",ev=>{if(ev.target.closest(".zurueck")){detail=false;zeichnen();return}if(detail)return;if(ev.target.closest(".abschluss")){detail=true;zeichnen();return}if(ev.target.closest(".fo-folie")){const r=ev.currentTarget.getBoundingClientRect();blaettern(ev.clientX>r.left+r.width/2?1:-1)}});
  document.addEventListener("keydown",taste);window.addEventListener("resize",skalieren);document.addEventListener("fullscreenchange",skalieren);
  zeichnen();
}
window.saFolie={zeigen,_test:{folieHTML,detailHTML,kindDaten,asvDaten,fehlzeiten}};
})();
