// Beispiel für --vorher: Fehlzeiten-Ampel liest 21 Kunstkinder direkt aus einem nachgebauten WebUntis (echter Hintergrundteil webuntis-bg.js).
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/fehlzeiten-direkt.js
// window.FZD_FALL: "" (Normalfall), "abgemeldet", "kurs" (Klasse nicht freigegeben), "laeuft" (bleibt beim Lesen stehen). Prüfung der Zahlen: fehlzeiten-direkt.mjs
(async()=>{
const FALL=window.FZD_FALL||"";const HOST="https://schule.webuntis.com";
const pad=n=>String(n).padStart(2,"0");const heute=new Date(isoTag(new Date())+"T12:00:00");const J=heute.getMonth()>=7?heute.getFullYear():heute.getFullYear()-1;
const vonZ=J+"0813",bisZ=(J+1)+"0707";
const namen={};for(let i=1;i<=21;i++)namen["I"+pad(i)]={vor:"Testvorname"+"abcdefghijklmnopqrstu"[i-1]+(i%5?"":" Zweitname"),nach:"Testnachname-"+"Abcdefghijklmnopqrstu"[i-1]+"doppelname"};
const kinder=Object.entries(namen).map(([k,n],i)=>({id:String(700+i),k,text:`${n.nach} ${n.vor}`}));
const tage=[];for(let d=new Date(`${J}-09-01T12:00:00`);d<=heute&&tage.length<70;d.setDate(d.getDate()+1))if(d.getDay()%6)tage.push(isoTag(d));
const R=[[800,845],[845,930],[950,1035],[1035,1120],[1140,1225],[1225,1310]];
const de=i=>i.split("-").reverse().join("."),q=(i,von,bis,b,e,grund,st)=>({kind:kinder[i].id,name:kinder[i].text,von,bis,b,e,grund,st});
const ab=[q(0,tage[0],tage[0],"08:00","13:10","krank","entsch. / 101"),   // 6 Std.
  q(0,tage[1],tage[1],"08:00","08:12","Verspätung","nicht entsch. / 102"),  // zu spät, 12 Min.
  q(1,tage[2],tage[4],"10:35","09:30","","offen"),                          // mehrtägig: 3 + 6 + 2 Std.
  q(2,tage[5],tage[5],"08:00","09:30","Attest liegt vor","Attest / 103"),   // 2 Std. entschuldigt
  q(3,tage[6],tage[6],"08:00","08:30","","nicht entsch. / 104")];           // 30 von 45 Min. = 1 Std.
for(let i=0;i<60&&i<tage.length;i++)ab.push(q(4,tage[i],tage[i],"08:00","08:45","",i%3?"nicht entsch. / 9":i%2?"entsch. / 9":"offen"));   // mehr als eine Seite
for(let i=5;i<21;i++)for(let n=0;n<i;n++)ab.push(q(i,tage[(i*7+n*3)%tage.length],tage[(i*7+n*3)%tage.length],"08:00",n%2?"13:10":"09:30",n%4?"":"Eltern telefonisch",n%3?"nicht entsch. / 7":"entsch. / 8"));
let filter={klasseOrStudentgroupId:FALL==="kurs"?"KL12":"KL11",studentId:"703",excuseStatusId:"-2",absenceReasonId:"-1",guardianNotified:"-1",z:{type:"CURRENT_MONTH",startDate:+(J+"1201"),endDate:+(J+"1231")}};
window.FZD_LOG={filter:()=>filter,adressen:[],kinder,tage,start:JSON.stringify(filter)};
const sel=(n,l)=>`<select name="${n}">${l.map(([w,t])=>`<option value="${w}"${w===filter[n]?' selected="selected"':""}>${t}</option>`).join("")}</select>`;
const seite=()=>{const f=filter;const s=z=>/^offen/.test(z.st)?"0":/^nicht/.test(z.st)?"-3":"-2";
  const l=ab.filter(z=>(f.studentId==="-1"||z.kind===f.studentId)&&(f.excuseStatusId==="-1"||s(z)===f.excuseStatusId)&&+z.von.replace(/-/g,"")>=f.z.startDate&&+z.von.replace(/-/g,"")<=f.z.endDate).slice(0,50);
  return `<html><body>${sel("klasseOrStudentgroupId",[["-1","- Auswahl -"],[FALL==="kurs"?"KL12":"KL11",FALL==="kurs"?"9x":"10d"]])}${sel("studentId",[["-1","- Alle -"],...kinder.map(k=>[k.id,k.text])])}${sel("excuseStatusId",["-1","-2","-3","0","3","1","2"].map(x=>[x,x]))}${sel("absenceReasonId",[["-1","alle"]])}${sel("guardianNotified",[["-1","alle"]])}
  <div data-dojo-type="grupet/widget/DateRangeEditor" data-dojo-props='config: {"min":0,"selectedDateRange":${JSON.stringify({name:"",id:-1,type:f.z.type,restrictToSchoolyear:true,endDate:f.z.endDate,startDate:f.z.startDate})},"required":false}'></div>
  <table><tr><td>Filter</td></tr></table><table><thead><tr>${["Auswahl","","Art","Benutzer","Schüler*innen","Klasse","Kl-Lehrkräfte","Von","Beginn","Bis","Ende","Grund","Status","Text","Benachrichtigt"].map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${l.map(z=>`<tr><td></td><td></td><td>Abwesenheit</td><td></td><td><span><span><div>${z.name}</div></span></span></td><td>10d</td><td></td><td>${de(z.von)}</td><td>${z.b}</td><td>${de(z.bis)}</td><td>${z.e}</td><td>${z.grund}</td><td>${z.st==="offen"?"<div><script>absenceListForm.excuseAbsence(1, -1);<\/script></div>":`<a>${z.st}</a>`}</td><td>geheimer Text</td><td></td></tr>`).join("")}</tbody></table></body></html>`};
const antw=(b,typ)=>new Response(b,{status:200,headers:{"content-type":typ||"application/json"}});const echt=window.fetch.bind(window);
window.fetch=async(u,o)=>{u=String(u);if(!u.startsWith(HOST))return echt(u,o);const x=new URL(u);FZD_LOG.adressen.push((o&&o.method||"GET")+" "+x.pathname);
  if(/token\/new$/.test(x.pathname))return FALL==="abgemeldet"?antw("<html>Login</html>","text/html"):antw("aa."+btoa(JSON.stringify({person_id:1}))+".cc","text/plain");
  if(/overview\/meta$/.test(x.pathname))return antw(JSON.stringify({classes:[{id:11,nameShort:"10d",name:"10d"}],schoolYearStartDate:+vonZ,schoolYearEndDate:+bisZ}));
  if(/overview$/.test(x.pathname))return antw(JSON.stringify({periods:tage.flatMap(t=>[...R.flatMap(([a,b])=>[{date:+t.replace(/-/g,""),startTime:a,endTime:b,subject:{el:{id:1}}},{date:+t.replace(/-/g,""),startTime:a,endTime:b,subject:{el:{id:2}}}]),{date:+t.replace(/-/g,""),startTime:0,endTime:2359,subject:null}])}));
  for(const [k,v] of x.searchParams){if(k==="selectedDateRange"){const z=JSON.parse(v);filter.z={type:z.type,startDate:z.startDate,endDate:z.endDate}}else filter[k]=v}
  if(FALL==="laeuft"&&filter.studentId==="708")await new Promise(()=>{});
  return antw(seite(),"text/html")};
const horcher=[];const rt=chrome.runtime;const altOn=rt.onMessage,altUrl=rt.getURL;rt.getURL=p=>"chrome-extension://test/"+(p||"");rt.onMessage={addListener:f=>horcher.push(f)};
await new Promise((ok,nein)=>{const s=document.createElement("script");s.src="../webuntis-bg.js";s.onload=ok;s.onerror=nein;document.head.appendChild(s)});rt.onMessage=altOn;rt.getURL=altUrl;
const getURL="chrome-extension://test/";
rt.sendMessage=m=>new Promise(ok=>{const u=rt.getURL;rt.getURL=p=>getURL+(p||"");let nimmt=false;for(const h of horcher)if(h(m,{url:getURL+"start.html"},ok)===true)nimmt=true;rt.getURL=u;if(!nimmt)ok({ok:m.op!=="holen",seite:false,geoeffnet:false,wartet:false,lernen:true})});
document.documentElement.setAttribute("data-sa-helfer","0.62.0");store.set("wu-host",HOST);
ordner.zustand="an";ordner.gruppen=[{id:"10d-inf",gruppeText:"10d-inf",akten:Object.keys(namen).map(k=>({kuerzel:k,text:""}))}];
const nf=async()=>{throw new DOMException("nicht da","NotFoundError")};ordnerHandle={name:"test",kind:"directory",getDirectoryHandle:nf,getFileHandle:nf,values:async function*(){},entries:async function*(){}};window.namenLesen=async()=>namen;
location.hash="#gruppe/10d-inf/fehlzeiten";await new Promise(r=>setTimeout(r,700));
saFehlzeiten._test.setF({gid:"10d-inf",zeilen:null});store.set("namen-zeigen",false);
document.querySelector("#fz-holen").click();
const p=saFehlzeiten._test;for(let i=0;i<150;i++){await new Promise(r=>setTimeout(r,100));if(p.getF().neu||document.querySelector("#fz-nochmal")||(FALL&&i>25))break}
await new Promise(r=>setTimeout(r,300));
})();
