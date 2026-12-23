// Beispiel für --vorher: WebUntis sperrt die Prüfungen (403), der Kasten auf „Heute“ zeigt den Klausurplan aus einem nachgebauten IServ
// (echte Hintergrundteile webuntis-bg.js und iserv-bg.js). window.KP_FALL: "" (Normalfall), "aus" (IServ antwortet nicht), "leer" (keine Klausuren), "abgemeldet" (WebUntis ohne Anmeldung). window.KP_WOCHE=true zeigt die Wochenansicht (ab 0.65).
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/klausurplan.js
(async()=>{
const FALL=window.KP_FALL||"",WU="https://schule.webuntis.com",IS="https://schule.example";
const tag=n=>{const d=new Date();d.setDate(d.getDate()+n);return isoTag(d)};const mo=(7-((new Date().getDay()+6)%7))%7+7;   // Montag in ein bis zwei Wochen
const alle=["10a","10b","10c","10d"];
const k=(n,t,kl,von,bis)=>({id:"e"+n+t,title:`${t} (Klausur) - ${kl.map(x=>"Klasse "+x).join(", ")}`,start:`${tag(mo+n)}T${von}:00+01:00`,end:`${tag(mo+n)}T${bis}:00+01:00`,allDay:false,editable:false,plugin:"exam-plan",displayFields:[{label:"Gruppen",text:kl.map(x=>"Klasse "+x).join(", ")},{label:"Sichtbar",text:"ja"},{label:"Beschreibung",text:"geheime Beschreibung"}]});
window.KP_PLAN=[k(0,"Englischarbeit 3",alle,"08:00","09:30"),k(1,"Mathearbeit Nr. 3 E-Kurse",alle,"08:00","09:30"),k(1,"Mathearbeit Nr. 3 G-Kurse",alle,"08:00","09:30"),k(1,"Deutscharbeit 3",["10d"],"10:00","11:30"),k(2,"Nawi-Arbeit Nr. 3",alle,"08:00","09:30"),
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
location.hash="#heute";
if(window.KP_WOCHE){   // Wochenansicht der Woche mit den Klassenarbeiten: Stundenplan, eigene Klasse 10d, dazu der Klausurplan noch einmal als eingebundener Kalender
  store.set("meine-klasse","10d-inf");wocheOffset=Math.round((montag(0)-new Date(tag(mo)+"T00:00"))/-6048e5);
  const z=(n,t)=>new Date(tag(mo+n)+"T"+t+":00");plan.events=[];[0,1,2,3,4].forEach(n=>[["08:00","09:30","NaWi 10d"],["09:50","11:20","Bio 11a"],["11:40","13:10","Informatik"]].slice(0,2+n%2).forEach(([a,b,t])=>plan.events.push({start:z(n,a),ende:z(n,b),titel:t,raum:"C104",info:""})));plan.quelle="Test";plan.stand=Date.now()}
if(FALL==="abgemeldet"){const f=window.fetch;window.fetch=async(u,o)=>String(u).startsWith(WU)?antw("",401):f(u,o)}
await saUntis.holen();await new Promise(r=>setTimeout(r,500));const s=document.querySelector(window.KP_WOCHE?"#woche-kl":"#untis");if(s)s.scrollIntoView();
})();
