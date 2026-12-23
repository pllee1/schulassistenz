// Beispiel für --vorher: Kasten „WebUntis“ auf „Heute“ mit neuem Stundenplan und offenen Klassenbuch-Stunden des ganzen Schuljahrs (ab Helfer 0.65).
// Nachgebautes WebUntis, echtes webuntis-bg.js. window.WU_FALL: "" (Normalfall), "leer" (alles eingetragen, kein neuer Plan).
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/webuntis-plan-offen.js
(async()=>{
const FALL=window.WU_FALL||"",WU="https://schule.webuntis.com",plus=(iso,n)=>{const d=new Date(iso+"T12:00");d.setDate(d.getDate()+n);return isoTag(d)};
const mo0=isoTag(montag(0)),WECHSEL=plus(mo0,7),FERIEN=[plus(mo0,-7)];   // neuer Plan ab nächster Woche, letzte Woche war frei
const st=(t,von,bis,fach,klasse,raum)=>({t,von,bis,fach,klasse,raum});
const ALT=[st(0,"08:00","08:45","NW","10d","C104"),st(0,"08:45","09:30","NW","10d","C104"),st(1,"09:50","10:35","MA","10a, 10b, 10c, 10d","A212"),st(1,"10:35","11:20","MA","10a, 10b, 10c, 10d","A212"),st(3,"11:40","12:25","INF","10d","PC2"),st(4,"08:00","08:45","BI","11a","C101")];
const NEU=[st(0,"08:00","08:45","NW","10d","C107"),st(0,"08:45","09:30","NW","10d","C107"),st(2,"09:50","10:35","MA","10a, 10b, 10c, 10d","A212"),st(2,"10:35","11:20","MA","10a, 10b, 10c, 10d","A212"),st(3,"11:40","12:25","INF","10d","PC2"),st(3,"12:25","13:10","Donaudampfschifffahrtsgesellschaftskunde","10a, 10d","Schwimmhalle Nord")];
const pos=(typ,v)=>[{current:{type:typ,status:"REGULAR",shortName:v},removed:null}];
const tage=(von,bis)=>{const aus=[];for(let d=von;d<=bis;d=plus(d,1)){const t=(new Date(d+"T12:00").getDay()+6)%7,w=plus(d,-t);
  const plan=FALL==="leer"||d<WECHSEL?ALT:NEU,l=FERIEN.includes(w)||t>4?[]:plan.filter(x=>x.t===t);
  // A-/B-Woche: Freitag 09:50 abwechselnd Chemie und nichts; Vertretung an einem Dienstag; Zusatzstunde
  const ab=Math.round((new Date(w+"T12:00")-new Date("2026-01-05T12:00"))/6048e5)%2===0&&t===4&&!FERIEN.includes(w)?[st(4,"09:50","10:35","CH","13","C105")]:[];
  aus.push({date:d,gridEntries:[...l,...ab].map(x=>({type:"NORMAL_TEACHING_PERIOD",status:"REGULAR",duration:{start:`${d}T${x.von}`,end:`${d}T${x.bis}`},position1:x.klasse.split(", ").flatMap(k=>pos("CLASS",k)),position2:pos("SUBJECT",x.fach),
    position3:d===plus(mo0,-21)&&x.von==="08:00"?[{current:{type:"ROOM",status:"CHANGED",shortName:"B001"},removed:{type:"ROOM",shortName:x.raum}}]:pos("ROOM",x.raum)})).concat(d===plus(mo0,15)?[{type:"NORMAL_TEACHING_PERIOD",status:"CHANGED",duration:{start:`${d}T13:30`,end:`${d}T14:15`},position1:pos("CLASS","8b"),position2:pos("SUBJECT","SP"),position3:[{current:{type:"TEACHER",status:"SUBSTITUTED",shortName:"xyz"},removed:null}]}]:[])})}
  return aus};
const SJ=[(new Date().getMonth()>=7?new Date().getFullYear():new Date().getFullYear()-1)+"-08-13"];SJ[1]=(+SJ[0].slice(0,4)+1)+"-07-07";
const kurse=[["NW","10d",14],["MA","10a, 10b, 10c, 10d",9],["BI","11a",3],["Donaudampfschifffahrtsgesellschaftskunde","10a, 10b, 10c, 10d, 9a, 9b",1]],offen=[];
if(FALL!=="leer")kurse.forEach(([f,k,n],i)=>{for(let j=0;j<n;j++){const d=plus(mo0,-7*j-7+i);if(d<SJ[0])continue;offen.push({period:{dtRange:{start:`${d}T08:00`,end:`${d}T08:45`},subject:{shortName:f},classes:k.split(", ").map(x=>({shortName:x}))},absCheckNeeded:true,absChecked:j%3!==0,topicNeeded:true,topicShort:j%3===0&&j?"steht":""})}});
const antw=(b,s)=>new Response(typeof b==="string"?b:JSON.stringify(b),{status:s||200,headers:{"content-type":"application/json"}}),echt=window.fetch.bind(window);window.WU_LOG=[];
window.fetch=async(u,o)=>{u=String(u);if(!u.startsWith(WU))return echt(u,o);const x=new URL(u);WU_LOG.push({weg:x.pathname.replace("/WebUntis/api/","")+(x.search?"?":""),von:x.searchParams.get("start"),body:o&&o.body?JSON.parse(o.body):null});
  if(/token\/new$/.test(x.pathname))return antw("aa."+btoa(JSON.stringify({person_id:1}))+".cc");
  if(/timetable\/entries$/.test(x.pathname))return antw({days:tage(x.searchParams.get("start"),x.searchParams.get("end"))});
  if(/classreg-overview\/meta$/.test(x.pathname))return antw({schoolYearStartDate:SJ[0],schoolYearEndDate:SJ[1]});
  if(/open-periods\/meta$/.test(x.pathname))return antw({defaultFilter:"TOPIC_OR_ABSENCE_OPEN",myClassIds:[]});
  if(/open-periods$/.test(x.pathname))return antw({total:400,periods:offen});
  return antw("",404)};
const horcher=[],rt=chrome.runtime,altOn=rt.onMessage,altUrl=rt.getURL;rt.onMessage={addListener:f=>horcher.push(f)};
await new Promise((ok,nein)=>{const s=document.createElement("script");s.src="../webuntis-bg.js";s.onload=ok;s.onerror=nein;document.head.appendChild(s)});rt.onMessage=altOn;
rt.sendMessage=m=>new Promise(ok=>{rt.getURL=p=>"chrome-extension://test/"+(p||"");let nimmt=false;for(const h of horcher)if(h(m,{url:"chrome-extension://test/start.html"},ok)===true)nimmt=true;rt.getURL=altUrl;if(!nimmt)ok({ok:false})});
store.set("wu-host",WU);store.set("wu-direkt",{plan:true,offen:true});store.set("wu-offen-auf",["BI · 11a"]);
ordner.zustand="an";ordner.gruppen=[{id:"10d-inf",gruppeText:"",akten:[]},{id:"11a-bio",gruppeText:"",akten:[]}];
location.hash="#heute";await saUntis.holen();await new Promise(r=>setTimeout(r,900));const s=document.querySelector("#untis");if(s)s.scrollIntoView();
})();
