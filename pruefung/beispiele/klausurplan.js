// Beispiel für --vorher: WebUntis sperrt die Prüfungen (403), der Kasten auf „Heute“ zeigt den Klausurplan aus einem nachgebauten IServ
// (echte Hintergrundteile webuntis-bg.js und iserv-bg.js). window.KP_FALL: "" (Normalfall), "aus" (IServ antwortet nicht), "leer" (keine Klausuren).
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/klausurplan.js
(async()=>{
const FALL=window.KP_FALL||"",WU="https://schule.webuntis.com",IS="https://schule.example";
const tag=n=>{const d=new Date();d.setDate(d.getDate()+n);return isoTag(d)};const mo=(7-((new Date().getDay()+6)%7))%7+7;   // Montag in ein bis zwei Wochen
const alle=["10a","10b","10c","10d"];
const k=(n,t,kl,von,bis)=>({id:"e"+n+t,title:`${t} (Klausur) - ${kl.map(x=>"Klasse "+x).join(", ")}`,start:`${tag(mo+n)}T${von}:00+01:00`,end:`${tag(mo+n)}T${bis}:00+01:00`,allDay:false,editable:false,plugin:"exam-plan",displayFields:[{label:"Gruppen",text:kl.map(x=>"Klasse "+x).join(", ")},{label:"Sichtbar",text:"ja"},{label:"Beschreibung",text:"geheime Beschreibung"}]});
window.KP_PLAN=[k(0,"Englischarbeit 3",alle,"08:00","09:30"),k(1,"Mathearbeit Nr. 3 E-Kurse",alle,"08:00","09:30"),k(1,"Deutscharbeit 3",["10d"],"10:00","11:30"),k(2,"Nawi-Arbeit Nr. 3",alle,"08:00","09:30"),
  k(3,"Donaudampfschifffahrtsgesellschaftskapitänsprüfung mit sehr langer Bezeichnung",alle,"08:00","09:30"),k(8,"Mathearbeit",["7a","7b"],"08:00","09:30"),k(9,"Klausur Bio",["11a"],"08:00","09:30")];
const antw=(b,s)=>new Response(b,{status:s||200,headers:{"content-type":"application/json"}});const echt=window.fetch.bind(window);window.KP_LOG=[];
window.fetch=async(u,o)=>{u=String(u);if(!u.startsWith(WU)&&!u.startsWith(IS))return echt(u,o);KP_LOG.push(u);const p=new URL(u).pathname;
  if(/token\/new$/.test(p))return antw("aa."+btoa(JSON.stringify({person_id:1}))+".cc");
  if(/v1\/exams$/.test(p))return antw("",403);
  if(/calendar\/api\/plugin$/.test(p)){if(FALL==="aus")throw new TypeError("nicht erreichbar");return antw(JSON.stringify(FALL==="leer"?[]:KP_PLAN))}
  return antw("",404)};
const horcher=[],rt=chrome.runtime,altOn=rt.onMessage,altUrl=rt.getURL;rt.getURL=p=>"chrome-extension://test/"+(p||"");rt.onMessage={addListener:f=>horcher.push(f)};
for(const f of ["../webuntis-bg.js","../iserv-bg.js"])await new Promise((ok,nein)=>{const s=document.createElement("script");s.src=f;s.onload=ok;s.onerror=nein;document.head.appendChild(s)});rt.onMessage=altOn;rt.getURL=altUrl;
rt.sendMessage=m=>new Promise(ok=>{const u=rt.getURL;rt.getURL=p=>"chrome-extension://test/"+(p||"");let nimmt=false;for(const h of horcher)if(h(m,{url:"chrome-extension://test/start.html"},ok)===true)nimmt=true;rt.getURL=u;if(!nimmt)ok({ok:false})});
store.set("wu-host",WU);store.set("is-host",IS);store.set("wu-direkt",{pruefungen:true});
ordner.zustand="an";ordner.gruppen=[{id:"10d-inf",gruppeText:"",akten:[]},{id:"10-mathe-e",gruppeText:"",akten:[]},{id:"11a-bio",gruppeText:"",akten:[]}];
location.hash="#heute";await saUntis.holen();await new Promise(r=>setTimeout(r,500));const s=document.querySelector("#untis");if(s)s.scrollIntoView();
})();
