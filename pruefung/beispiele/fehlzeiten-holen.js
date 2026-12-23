// Beispiel für --vorher: Fehlzeiten-Ampel holt 21 Kunstkinder aus einem nachgebauten WebUntis (echter Hintergrundteil webuntis-bg.js).
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/fehlzeiten-holen.js
// window.FZ_FALL: "" (Klasse 10d), "kurs" (10-nawi-e, zwei Unterrichtsnummern), "wahl" (Lerngruppe passt zu keinem Kurs), "falsch" (Kurs ohne Kinder der
// Lerngruppe), "abgemeldet", "recht" (Bericht gesperrt), "laeuft" (bleibt beim Bericht stehen), "abweichung" (Gegenprobe stimmt nicht), "viele" (40 Kinder),
// "krank" (Regeln: Gründe und IServ-Krankmeldung zählen als entschuldigt), "krankweg" (IServ abgemeldet), "krankkurs" (Krankmeldungen im Kurs), "leer" (nichts geholt). Prüfung der Zahlen: fehlzeiten-holen.mjs
(async()=>{
const FALL=window.FZ_FALL||"";const HOST="https://schule.webuntis.com";const N=FALL==="viele"?40:21;
const pad=n=>String(n).padStart(2,"0");const heute=new Date(isoTag(new Date())+"T12:00:00");const J=heute.getMonth()>=7?heute.getFullYear():heute.getFullYear()-1;
const vonI=J+"-08-13",bisI=(J+1)+"-07-07";const buchst=i=>"abcdefghijklmnopqrstu"[i%21]+(i>20?"abcdefghijklmnopqrstu"[i-21]:"");
const KRANK=/^krank/.test(FALL),GID=FALL==="kurs"||FALL==="falsch"||FALL==="krankkurs"?"10-nawi-e":FALL==="wahl"?"10-theater":"10d-inf",KZ=GID==="10d-inf"?"I":"N";
const namen={};for(let i=1;i<=N;i++)namen[KZ+pad(i)]={vor:"Testvorname"+buchst(i-1)+(i%5?"":" Zweitname"),nach:"Testnachname-"+buchst(i-1).toUpperCase()+"doppelname"};
const kinder=Object.values(namen).map(n=>`${n.nach} ${n.vor}`);
const tage=[];for(let d=new Date(`${J}-09-01T12:00:00`);d<=heute&&tage.length<70;d.setDate(d.getDate()+1))if(d.getDay()%6)tage.push(isoTag(d));
const de=i=>i.split("-").reverse().join(".");
/* Klassenbericht: je Schulstunde eine Zeile. ganz = ganzer Fehltag (6 Stunden, die erste Zeile trägt „Fehltage“ 1) */
const klasse=[];const k1=(i,tag,std,grund,st,x)=>{for(let n=0;n<std;n++)klasse.push({kind:kinder[i],tag,std:1,min:45,grund,st,ft:std===6&&!n?1:0,...x})};
k1(0,tage[0],6,"krank","entsch.");k1(0,tage[1],1,"Verspätung","nicht entsch.",{std:0,min:12});
k1(1,tage[2],6,"","offen");k1(1,tage[3],2,"","offen");
k1(2,tage[5],2,"Attest liegt vor","Attest");k1(2,tage[10],6,"Verspätung","Attest");
k1(3,tage[6],1,"","nicht entsch.",{min:17});               // verkürzte Stunde: 17 Minuten, WebUntis zählt 1 Fehlstunde
k1(3,tage[7],1,"Verspätung","nicht entsch.",{min:17});      // dasselbe mit Grund „Verspätung“
k1(4,tage[8],6,"Eltern telefonisch","nicht entsch.");k1(4,tage[9],2,"Eltern telefonisch","offen");k1(4,tage[12],3,"","nicht entsch.");   // Regel: gilt als entschuldigt
for(let i=5;i<N;i++)for(let n=0;n<i%22;n++)k1(i,tage[(i*7+n*3)%tage.length],n%2?6:2,n%4?"":"Eltern telefonisch",n%3?"nicht entsch.":"entsch.");
/* Gründe, die nach Pauls Regel vom 23.12.2026 als entschuldigt zählen, und Stunden, für die eine Krankmeldung in IServ vorliegt */
const krank=[],melde=(i,von,bis,x)=>krank.push({sickUser:{forename:Object.values(namen)[i].vor,surname:Object.values(namen)[i].nach,mainCourse:{name:"10d"}},sickFromDateAsString:von,sickTillDateAsString:bis||von,sickFromLessonNumber:1,sickTillLessonNumber:8,type:null,status:"closed",note:"geheime Notiz",...x});
if(KRANK){for(let i=klasse.length-1;i>=0;i--){const n=kinder.indexOf(klasse[i].kind);if(n>4&&n<9)klasse.splice(i,1)}   // vier Kinder ohne Zufallszeilen
  k1(5,tage[11],6,"Krankheit ","nicht entsch.");k1(5,tage[12],3,"Krank entlassen","offen");k1(5,tage[13],2,"Vergessen","nicht entsch.");
  k1(6,tage[20],6,"","nicht entsch.");k1(6,tage[21],6,"","nicht entsch.");melde(6,tage[20],tage[21]);
  k1(7,tage[22],6,"","nicht entsch.");melde(7,tage[22],"",{sickTillLessonNumber:4});                            // nur 1. bis 4. Stunde gemeldet
  k1(7,tage[24],2,"","nicht entsch.");melde(7,tage[24],"",{type:"exeat"});                                     // Beurlaubung: keine Krankmeldung
  const vor=n=>{const d=new Date(heute);d.setDate(d.getDate()-n);while(!(d.getDay()%6))d.setDate(d.getDate()-1);return isoTag(d)};
  k1(8,vor(12),6,"","offen");melde(8,vor(12));k1(8,vor(1),2,"","offen");melde(8,tage[30]);                      // tage[30]: krankgemeldet, in WebUntis nichts
  for(let i=0;i<40;i++)krank.push({sickUser:{forename:"Fremd"+i,surname:"Kind"},sickFromDateAsString:tage[3],sickTillDateAsString:tage[3],sickFromLessonNumber:1,sickTillLessonNumber:8,type:null});
  klasse.forEach(z=>{z.erl=z.st==="offen"?"":z.st==="nicht entsch."?(d=>{d.setDate(d.getDate()+15);return isoTag(d)})(new Date(z.tag+"T12:00:00")):z.tag})}
klasse.forEach((z,i)=>{let n=1;for(let j=i-1;j>=0&&klasse[j].kind===z.kind&&klasse[j].tag===z.tag;j--)n++;z.nr=n});
/* Kursbericht: keine Statusspalte, dafür „Unentsch.“ und „Erledigt“. Zwei Unterrichtsnummern (Stundenplanwechsel) */
const kurs={501:[],502:[]};const k2=(nr,i,tag,std,min,uStd,uMin,erl,x)=>kurs[nr].push({kind:kinder[i],tag,std,min,uStd,uMin,erl,grund:"",zaehlt:"true",...x});
k2(501,0,tage[0],1,45,0,0,tage[4]);k2(501,0,tage[1],1,45,1,45,tage[9]);k2(501,0,tage[2],1,45,1,45,"");k2(501,1,tage[0],0,12,0,12,tage[3],{grund:"Verspätung"});
k2(501,1,tage[5],1,45,0,0,tage[6],{zaehlt:"false",grund:"Schulveranstaltung"});k2(502,0,tage[20],1,45,1,45,tage[25],{grund:"Eltern telefonisch"});k2(502,2,tage[21],1,17,1,17,tage[26]);
if(FALL==="krankkurs"){melde(0,tage[1]);melde(0,tage[2],"",{sickTillLessonNumber:3})}
for(let i=3;i<N;i++)for(let n=0;n<i%9;n++)k2(n%2?502:501,i,tage[(i*5+n*4)%tage.length],1,45,n%3?1:0,n%3?45:0,n%5?tage[30]:"");
const tab=z=>z.map(r=>r.join("\t")).join("\n")+"\n";
const berichte={AbsencePerStudent:()=>tab([["Schüler*innen","Externe Id","Text","Klasse","Datum","Wochentag","Fehlstd.","Fehlmin.","Lehrkraft","Fach","Abwesenheitsgrund","Text","ENr","Erledigt","Abwesenheit zählt","Entschuldigungstext","Stundennr.","Status","Fehltage"],
    ...klasse.map((z,i)=>[z.kind,"4711"+i,"geheim","10d",de(z.tag),"Mo",z.std,z.min,"Tst","Ma",z.grund,"geheimer Text","1",z.erl?de(z.erl):"","true","geheim",z.nr,z.st,z.ft])]),
  AbsentDays:()=>tab([["Schüler*innen","Externe Id","Text","Klasse","Datum","Fehltage","unent.","Schultage"],...klasse.filter(z=>z.ft).slice(FALL==="abweichung"?2:0).map(z=>[z.kind,"4711","","10d",de(z.tag),1,1,86])]),
  AbsencePerLesson:nr=>tab([["Schüler*innen","Datum","Fehlstd.","Unentsch. Fehlstd.","Fehlmin.","Unentsch. Fehlmin.","Zeit","Abwesenheitsgrund","ENr","Erledigt","Abwesenheit zählt"],...(kurs[nr]||[]).map(z=>[z.kind,de(z.tag),z.std,z.uStd,z.min,z.uMin,"08:00-08:45",z.grund,"",z.erl?de(z.erl):"",z.zaehlt])])};
/* Stundenplan: NaWi G (Nummer 501, ab Woche 9 502), WPK NaWi, Ma E zweimal (Parallelkurs), eine Vertretung */
const el=(t,k)=>({current:{type:t,shortName:k,status:"REGULAR"}});const plan=[["Mo","NaWi G","NaG_10",["10a","10b","10c","10d"],n=>n<9?501:502],["Di","WPK NaWi","WPNW_10",["10a","10b","10c","10d"],()=>601],["Mi","Ma E","MaE_10_Tst",["10a","10b","10c","10d"],()=>701],["Do","Ma E","MaE_10_Soc",["10a","10b","10c","10d"],()=>702]];
const wo={Mo:0,Di:1,Mi:2,Do:3};const antw=(b,typ,st)=>new Response(b,{status:st||200,headers:{"content-type":typ||"application/json"}});const js=o=>antw(JSON.stringify(o));const echt=window.fetch.bind(window);
window.FZ_LOG={adressen:[],methoden:new Set(),klasse,kurs,kinder,tage};let nr=0;const offen={};
window.fetch=async(u,o)=>{u=String(u);
  if(u.startsWith("https://schule.example/")){FZ_LOG.iserv=(FZ_LOG.iserv||[]).concat(u.slice(22));return FALL==="krankweg"?antw("<html>Anmelden</html>","text/html"):js(krank)}
  if(!u.startsWith(HOST))return echt(u,o);const x=new URL(u),q=x.searchParams;FZ_LOG.adressen.push(x.pathname+x.search);FZ_LOG.methoden.add(o&&o.method||"GET");
  if(/token\/new$/.test(x.pathname))return FALL==="abgemeldet"?antw("<html>Login</html>","text/html"):antw("aa."+btoa(JSON.stringify({person_id:1}))+".cc","text/plain");
  if(/overview\/meta$/.test(x.pathname))return js({schoolYearStartDate:+vonI.replace(/-/g,""),schoolYearEndDate:+bisI.replace(/-/g,"")});
  if(/open-periods\/meta$/.test(x.pathname))return js({myClassIds:[11],classes:[{id:11,shortName:"10d"},{id:12,shortName:"9x"}]});
  if(/timetable\/entries$/.test(x.pathname)){const mo=q.get("start"),n=Math.round((new Date(mo)-new Date(J+"-08-10"))/6048e5);
    return js({days:plan.filter((p,i)=>i<3||n%3===0).map(p=>{const d=new Date(mo+"T12:00:00");d.setDate(d.getDate()+wo[p[0]]);const t=isoTag(d);return {date:t,gridEntries:[{type:"NORMAL_TEACHING_PERIOD",status:n===4&&p[0]==="Di"?"CANCELLED":"REGULAR",duration:{start:t+"T08:00",end:t+"T09:30"},position1:[el("SUBJECT",p[1])],position2:[el("CLASS","10a")]},
      ...(p[0]==="Mo"?[{type:"NORMAL_TEACHING_PERIOD",status:"CHANGED",duration:{start:t+"T10:00",end:t+"T10:45"},position1:[el("SUBJECT","De")],position2:[el("TEACHER","Xyz")]}]:[])]}})})}
  if(/calendar-entry\/detail$/.test(x.pathname)){const t=q.get("startDateTime").slice(0,10),p=plan.find(p=>wo[p[0]]===(new Date(t+"T12:00:00").getDay()+6)%7),n=Math.round((new Date(t)-new Date(J+"-08-10"))/6048e5-.45);
    if(!/T08:00$/.test(q.get("startDateTime")))FZ_LOG.vertretung=true;
    return js({calendarEntries:[{type:"NORMAL_TEACHING_PERIOD",subject:{shortName:p[1]},klasses:p[3].map(shortName=>({shortName})),lesson:{lessonId:p[4](n)},mainStudentGroup:{name:p[2]},students:[{displayName:kinder[0]}]}]})}
  if(/reports\.do$/.test(x.pathname)){
    if(q.has("msgId")){if(FALL==="laeuft")await new Promise(()=>{});const b=offen[q.get("msgId")];if(!b)return antw("",null,404);if(!b.n++)return js({data:{finished:false,messageId:+q.get("msgId"),reportParams:b.p}});return antw(berichte[b.name](b.lsid),"text/csv")}
    if(FALL==="recht")return antw("",null,403);
    const id=++nr,p="format=csv&name="+q.get("name");offen[id]={n:0,p,name:q.get("name"),lsid:q.get("lsid")};return js({data:{finished:false,messageId:id,reportParams:p}})}
  return antw("",null,404)};
const horcher=[];const rt=chrome.runtime;const altOn=rt.onMessage,altUrl=rt.getURL;rt.getURL=p=>"chrome-extension://test/"+(p||"");rt.onMessage={addListener:f=>horcher.push(f)};
if(!window.wudFehlzeiten)await new Promise((ok,nein)=>{const s=document.createElement("script");s.src="../webuntis-bg.js";s.onload=ok;s.onerror=nein;document.head.appendChild(s)});
if(KRANK&&!window.isdLesen)for(const src of ["../pseudo.js","../iserv-bg.js"])await new Promise((ok,nein)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=nein;document.head.appendChild(s)});
if(KRANK){const liste=[];for(const [k,n] of Object.entries(namen))SAPseudo.addPerson(n.vor,n.nach,k,liste);await chrome.storage.local.set({liste});store.set("is-host","https://schule.example")}
rt.onMessage=altOn;rt.getURL=altUrl;
const getURL="chrome-extension://test/";
rt.sendMessage=m=>new Promise(ok=>{const u=rt.getURL;rt.getURL=p=>getURL+(p||"");let nimmt=false;for(const h of horcher)if(h(m,{url:getURL+"start.html"},ok)===true)nimmt=true;rt.getURL=u;if(!nimmt)ok({ok:m.op!=="holen",seite:false,geoeffnet:false,wartet:false,lernen:true})});
document.documentElement.setAttribute("data-sa-helfer","0.64.0");store.set("wu-host",HOST);
ordner.zustand="an";ordner.profil={text:"regeln:\n  fehlzeiten: {frist: 3, frist_einheit: schultage, eltern_ab_unentsch_std: 5, schwelle_zaehlt_ab: letzte_benachrichtigung, zaehlt_als_entschuldigt: [Eltern telefonisch"+(KRANK?", Krankheit, Krank entlassen":"")+"], "+(KRANK?"iserv_krankmeldung: ja, ":"")+"verspaetung_zaehlt: nein}\n"};
const informiert=(k,i)=>KZ==="I"&&i===7?`- ${tage[55]||tage[tage.length-1]} | Beleg | Eltern über Fehlzeiten informiert (unentschuldigt bis dahin: 8 Std.) | Quelle: Lehrkraft | bestätigt\n`:"";
ordner.gruppen=[{id:GID,gruppeText:GID,akten:Object.keys(namen).map((k,i)=>({kuerzel:k,text:informiert(k,i)}))}];
if(FALL==="falsch")for(const n of Object.values(namen)){n.vor="Andersvorname"+n.vor.slice(-1);n.nach="Andersnachname"+n.nach.slice(-1)+n.nach.length}
const nf=async()=>{throw new DOMException("nicht da","NotFoundError")};ordnerHandle={name:"test",kind:"directory",getDirectoryHandle:nf,getFileHandle:nf,values:async function*(){},entries:async function*(){}};window.namenLesen=async()=>namen;
if(KRANK){const ordnerImKopf=()=>{const m=new Map(),kind=(n,neu,opt)=>{if(!m.has(n)){if(!(opt&&opt.create))throw new DOMException("nicht da","NotFoundError");m.set(n,neu())}return m.get(n)};   // Datenordner nur im Speicher, damit „Stand speichern“ geht
    const datei=()=>{let text="";return {kind:"file",getFile:async()=>({text:async()=>text,arrayBuffer:async()=>new TextEncoder().encode(text).buffer,lastModified:0}),createWritable:async()=>({write:async x=>{text=typeof x==="string"?x:new TextDecoder().decode(x)},close:async()=>{}})}};
    return {kind:"directory",getDirectoryHandle:async(n,o)=>kind(n,ordnerImKopf,o),getFileHandle:async(n,o)=>kind(n,datei,o),values:async function*(){},entries:async function*(){}}};
  ordnerHandle=ordnerImKopf();window.sdSchreib=async()=>ordnerHandle}
location.hash=`#gruppe/${GID}/fehlzeiten`;await new Promise(r=>setTimeout(r,700));
saFehlzeiten._test.setF({gid:GID,zeilen:null});store.set("namen-zeigen",false);
if(FALL==="leer"){saFehlzeiten.zeigen(GID);await new Promise(r=>setTimeout(r,400));return}
document.querySelector("#fz-holen").click();
const p=saFehlzeiten._test;for(let i=0;i<200;i++){await new Promise(r=>setTimeout(r,100));if((p.getF().neu&&!document.querySelector("#fz-dstat"))||document.querySelector("#fz-nochmal,[data-q]")||(FALL==="laeuft"&&i>25))break}
await new Promise(r=>setTimeout(r,400));
})();
