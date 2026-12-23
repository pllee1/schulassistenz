// Beispiel für --vorher: Fehlzeiten-Ampel liest 21 Kunstkinder direkt aus einem nachgebauten WebUntis (echter Hintergrundteil webuntis-bg.js).
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/fehlzeiten-direkt.js
// window.FZD_FALL: "" (Normalfall), "abgemeldet", "kurs" (Klasse nicht freigegeben), "laeuft" (bleibt beim Lesen stehen), "aus" (Schalter aus: CSV-Bericht). Prüfung der Zahlen: fehlzeiten-direkt.mjs
(async()=>{
const FALL=window.FZD_FALL||"";const HOST="https://schule.webuntis.com";
const pad=n=>String(n).padStart(2,"0");const heute=new Date(isoTag(new Date())+"T12:00:00");const J=heute.getMonth()>=7?heute.getFullYear():heute.getFullYear()-1;
const vonZ=J+"0813",bisZ=(J+1)+"0707";
const namen={};for(let i=1;i<=21;i++)namen["I"+pad(i)]={vor:"Testvorname"+"abcdefghijklmnopqrstu"[i-1]+(i%5?"":" Zweitname"),nach:"Testnachname-"+"Abcdefghijklmnopqrstu"[i-1]+"doppelname"};
const kinder=Object.entries(namen).map(([k,n],i)=>({id:String(700+i),k,text:`${n.nach} ${n.vor}`}));
const tage=[];for(let d=new Date(`${J}-09-01T12:00:00`);d<=heute&&tage.length<70;d.setDate(d.getDate()+1))if(d.getDay()%6)tage.push(isoTag(d));
const ZEIT=["08:00 - 08:45","08:45 - 09:30","09:50 - 10:35","10:35 - 11:20","11:40 - 12:25","12:25 - 13:10"];
const de=i=>i.split("-").reverse().join(".");const zeilen=[];
// Eine Zeile je Schulstunde wie in WebUntis: Kind, Tag, Stunden (Nummern), Grund, Status
const q=(i,tag,std,grund,st,x)=>{for(const n of std)zeilen.push({kind:kinder[i].id,name:kinder[i].text,tag,zeit:ZEIT[n],fach:"Fach"+n,std:1,min:45,grund,st,zaehlt:true,...x})};
const GANZ=[0,1,2,3,4,5];
q(0,tage[0],GANZ,"krank","entsch. / 101");
q(0,tage[1],[0],"Verspätung","nicht entsch. / 102",{std:0,min:12});
q(1,tage[2],[3,4,5],"","offen");q(1,tage[3],GANZ,"","offen");q(1,tage[4],[0,1],"","offen");   // mehrtägig
q(2,tage[5],[0,1],"Attest liegt vor","Attest / 103");
q(2,tage[10],GANZ,"Verspätung","Attest / 106");q(2,tage[11],GANZ,"Verspätung","Attest / 106");q(2,tage[12],[0],"Verspätung","Attest / 106",{std:0,min:4});   // mehrtägig krank, Grund erst bei der Rückkehr eingetragen
q(3,tage[9],[0],"Verspätung","nicht entsch. / 107",{min:17});   // zu spät, WebUntis zählt trotzdem eine Stunde
q(3,tage[6],[0],"","nicht entsch. / 104");q(3,tage[7],[0],"","nicht entsch. / 104",{zaehlt:false});   // zweite zählt laut WebUntis nicht
q(3,tage[8],[0],"Praktikum","entsch. / 105",{std:8,zeit:"00:00 - 23:59",fach:""});   // Tag ohne Unterricht, eine Zeile mit 8 Stunden
for(let i=0;i<60&&i<tage.length;i++)q(4,tage[i],[0],"",i%3?"nicht entsch. / 9":i%2?"entsch. / 9":"offen");
for(let i=5;i<21;i++)for(let n=0;n<i;n++)q(i,tage[(i*7+n*3)%tage.length],n%2?GANZ:[0,1],n%4?"":"Eltern telefonisch",n%3?"nicht entsch. / 7":"entsch. / 8");
const KL=FALL==="kurs"?["KL12","9x"]:["KL11","10d"];
let filter={klasseOrStudentgroupId:KL[0],studentId:"703",subjectId:"-1",absenceReasonId:"-1",periodExcuseStatusId:"-2",withAbsences:true,withLateness:false,onlyExams:false,onlyOpen:true,z:{type:"CURRENT_DATE",startDate:+(J+"1201"),endDate:+(J+"1201")}};
window.FZD_LOG={filter:()=>filter,adressen:[],kinder,tage,zeilen,start:JSON.stringify(filter)};
const sel=(n,l)=>`<select name="${n}">${l.map(([w,t])=>`<option value="${w}"${w===filter[n]?' selected="selected"':""}>${t}</option>`).join("")}</select>`;
const seite=()=>{const f=filter;const s=z=>/^offen/.test(z.st)?"0":/^nicht/.test(z.st)?"-3":"-2",tz=z=>+z.tag.replace(/-/g,"");
  const l=zeilen.filter(z=>(f.studentId==="-1"||z.kind===f.studentId)&&(f.periodExcuseStatusId==="-1"||s(z)===f.periodExcuseStatusId)&&(z.std?f.withAbsences:f.withLateness)&&tz(z)>=f.z.startDate&&tz(z)<=f.z.endDate);
  const K=["Schüler*innen","Klasse","","Datum","Zeit","Fach","Lehrkraft","Fehltage","Fehlstd.","Fehlmin.","zählt","Abwesenheitsgrund","Status","Text"];
  return `<html><body><form method="post" action="/WebUntis/absencetimes.do"><input type="hidden" name="_csrf" value="marke-1">${sel("klasseOrStudentgroupId",[["-1","- Alle -"],KL])}${sel("studentId",[["-1","- Alle -"],...kinder.map(k=>[k.id,k.text])])}${sel("subjectId",[["-1","- Alle -"]])}${sel("absenceReasonId",[["-1","- Alle -"]])}${sel("periodExcuseStatusId",["-1","-2","-3","0","3","1","2"].map(x=>[x,x]))}
  ${["withAbsences","withLateness","onlyExams","onlyOpen"].map(n=>`<input type="checkbox" name="${n}" value="true"${f[n]?' checked="checked"':""}>`).join("")}
  <div data-dojo-type="grupet/widget/DateRangeEditor" data-dojo-props='config: {"min":0,"selectedDateRange":${JSON.stringify({name:"",id:-1,type:f.z.type,restrictToSchoolyear:true,endDate:f.z.endDate,startDate:f.z.startDate})},"required":false}'></div>
  <table><tr><td>Filter</td></tr></table>${l.length?`<table><thead><tr>${K.map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${l.map(z=>`<tr><td>${z.name}</td><td>10d</td><td></td><td>${de(z.tag)}</td><td>${z.zeit}</td><td><span>${z.fach}</span></td><td>Tst</td><td>0</td><td>${z.std}</td><td>${z.min}</td><td><input type="checkbox" disabled="disabled"${z.zaehlt?' checked="checked"':""}></td><td>${z.grund}</td><td>${z.st}</td><td>geheimer Text</td></tr>`).join("")}</tbody></table>`:""}</form></body></html>`};
const antw=(b,typ)=>new Response(b,{status:200,headers:{"content-type":typ||"application/json"}});const echt=window.fetch.bind(window);
window.fetch=async(u,o)=>{u=String(u);if(!u.startsWith(HOST))return echt(u,o);const x=new URL(u);FZD_LOG.adressen.push((o&&o.method||"GET")+" "+x.pathname);
  if(/token\/new$/.test(x.pathname))return FALL==="abgemeldet"?antw("<html>Login</html>","text/html"):antw("aa."+btoa(JSON.stringify({person_id:1}))+".cc","text/plain");
  if(/overview\/meta$/.test(x.pathname))return antw(JSON.stringify({classes:[{id:11,nameShort:"10d",name:"10d"}],schoolYearStartDate:+vonZ,schoolYearEndDate:+bisZ}));
  if(o&&o.method==="POST"){const b=new URLSearchParams(o.body);if(b.get("_csrf")!=="marke-1")return new Response("",{status:403});
    if(FALL==="laeuft")await new Promise(()=>{});
    for(const n of ["withAbsences","withLateness","onlyExams","onlyOpen"])filter[n]=b.get(n)==="true";
    for(const n of ["klasseOrStudentgroupId","studentId","subjectId","absenceReasonId","periodExcuseStatusId"])if(b.has(n))filter[n]=b.get(n);
    const z=JSON.parse(b.get("selectedDateRange"));filter.z={type:z.type,startDate:z.startDate,endDate:z.endDate}}
  return antw(seite(),"text/html")};
const horcher=[];const rt=chrome.runtime;const altOn=rt.onMessage,altUrl=rt.getURL;rt.getURL=p=>"chrome-extension://test/"+(p||"");rt.onMessage={addListener:f=>horcher.push(f)};
await new Promise((ok,nein)=>{const s=document.createElement("script");s.src="../webuntis-bg.js";s.onload=ok;s.onerror=nein;document.head.appendChild(s)});rt.onMessage=altOn;rt.getURL=altUrl;
const getURL="chrome-extension://test/";
rt.sendMessage=m=>new Promise(ok=>{const u=rt.getURL;rt.getURL=p=>getURL+(p||"");let nimmt=false;for(const h of horcher)if(h(m,{url:getURL+"start.html"},ok)===true)nimmt=true;rt.getURL=u;if(!nimmt)ok({ok:m.op!=="holen",seite:false,geoeffnet:false,wartet:false,lernen:true})});
document.documentElement.setAttribute("data-sa-helfer","0.62.0");store.set("wu-host",HOST);store.set("fz-direkt",FALL!=="aus");
ordner.zustand="an";ordner.gruppen=[{id:"10d-inf",gruppeText:"10d-inf",akten:Object.keys(namen).map(k=>({kuerzel:k,text:""}))}];
const nf=async()=>{throw new DOMException("nicht da","NotFoundError")};ordnerHandle={name:"test",kind:"directory",getDirectoryHandle:nf,getFileHandle:nf,values:async function*(){},entries:async function*(){}};window.namenLesen=async()=>namen;
location.hash="#gruppe/10d-inf/fehlzeiten";await new Promise(r=>setTimeout(r,700));
saFehlzeiten._test.setF({gid:"10d-inf",zeilen:null});store.set("namen-zeigen",false);
document.querySelector("#fz-holen").click();
const p=saFehlzeiten._test;for(let i=0;i<150;i++){await new Promise(r=>setTimeout(r,100));if(p.getF().neu||document.querySelector("#fz-nochmal")||(FALL&&i>25))break}
await new Promise(r=>setTimeout(r,300));
})();
