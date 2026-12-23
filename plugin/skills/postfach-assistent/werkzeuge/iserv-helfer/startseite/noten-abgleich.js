/* Schulassistenz-Startseite · Noten-Abgleich mit LEB-online (ab Helfer 0.65)
   Vergleicht die Noten aus den Akten mit den Leistungsüberprüfungen in LEB-online und zeigt nur die Abweichungen.
   Den Stand aus LEB-online liest leb.js, sobald du dort die Leistungsüberprüfungen einer Lerngruppe öffnest
   (chrome.storage.local saLebStand, nur Kürzel). Hier wird nur verglichen, nichts geschrieben.
   Nutzt aus start-a.js: esc, store, heuteISO, datumDE, komma, lebWerte, lebQuartal. */
(()=>{
const norm=t=>String(t||"").toLowerCase().replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss").replace(/(muendlich bis) \d{1,2}\.\d{1,2}\.\d{4}/,"$1").replace(/klausur|klassenarbeit|\bka\b/g,"ka").replace(/\b(nr|nummer)\b/g,"").replace(/[^a-z0-9]+/g," ").trim();
const iso=t=>{const m=String(t||"").match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);return m?`${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`:""};
const schluessel=e=>`${norm(e.bez)}|${e.art||0}`;
// Mehrere mündliche Leistungen heißen in LEB-online oft gleich („mündlich/ fachspezifisch“): deine Wahl gilt deshalb je Bezeichnung und Datum.
const wahlSchluessel=e=>`${schluessel(e)}|${iso(e.datum)}`;
const kleinsteKa=q=>+((q.key||"").match(/\d+/)||[0])[0];

/* Welche Leistung der Akte gehört zu dieser Leistungsüberprüfung? Ergebnis {id,q,ed} · "nie" (von dir abgewählt) · null (unklar, du wählst).
   Reihenfolge: deine Wahl, gleiche Bezeichnung, Nummer der Klassenarbeit, Quartal bzw. „mündlich bis …“, sonst gleicher Tag und gleiche Leistungsart. */
function zuordnen(e,quellen,sj,hand){
  const mm=quellen.find(q=>q.typ==="mm"),quartal=n=>{const v=lebQuartal(sj,null,n);return mm&&v?{id:"mm:"+n,q:mm,ed:{von:v[0],bis:v[1]}}:null};
  const h=hand&&(hand[wahlSchluessel(e)]||hand[schluessel(e)]);
  if(h==="nie")return "nie";
  if(h){if(/^mm:[1-4]$/.test(h)){const x=quartal(+h[3]);if(x)return x}else{const q=quellen.find(q=>q.id===h);if(q)return {id:q.id,q,ed:{}}}}
  const b=norm(e.bez);
  const gleich=quellen.find(q=>q.typ!=="mm"&&norm(q.titel)===b);if(gleich)return {id:gleich.id,q:gleich,ed:{}};
  if(e.art!==1){const nr=(b.match(/\bka (\d{1,2})\b/)||b.match(/^(\d{1,2}) (?:ka\b|(?:schriftliche )?arbeit)/)||b.match(/^(?:schriftliche )?arbeit (\d{1,2})\b/)||[])[1];
    if(nr){const q=quellen.find(q=>q.typ==="ka"&&kleinsteKa(q)===+nr);return q?{id:q.id,q,ed:{}}:null}}
  if(e.art!==2&&/muendl|mitarbeit|beteiligung|\bmm\b|quartal/.test(b)){
    const n=(b.match(/\b([1-4]) quartal/)||b.match(/quartal ([1-4])\b/)||b.match(/\bq ?([1-4])\b/)||[])[1];if(n)return quartal(+n);
    const bis=/bis/i.test(e.bez)&&iso(e.bez);if(bis&&mm)return {id:"mm:bis",q:mm,ed:{von:`${sj}-08-01`,bis}};
    return null}
  const tag=iso(e.datum);const am=tag?quellen.filter(q=>q.typ!=="mm"&&q.datum===tag&&(!e.art||q.art===e.art)):[];
  return am.length===1?{id:am[0].id,q:am[0],ed:{}}:null}

/* Mündliche Leistung ohne Quartal in der Bezeichnung: Das Datum legt eins nahe. Nur ein Vorschlag, denn oft wird erst nach Quartalsende eingetragen. */
function vorschlag(e,quellen,sj){
  const tag=iso(e.datum);if(!tag||e.art===2||!quellen.some(q=>q.typ==="mm")||!/^$|muendl|fachspez|mitarbeit|beteiligung|\bmm\b/.test(norm(e.bez)))return "";
  const n=[1,2,3,4].find(n=>{const v=lebQuartal(sj,null,n);return v&&v[0]<=tag&&tag<=v[1]});return n?"mm:"+n:""}

// Genau auf der Hälfte (2,5) sind beide Nachbarnoten richtig gerundet, das ist keine Abweichung.
const passt=(leb,a)=>leb===a.note||(a.genau!=null&&Math.abs(Math.abs(a.genau-leb)-0.5)<0.005);

function rechnen(stand,quellen,daten,sj,hand){
  const kinder=daten.map(d=>d.k),aus={je:[],unklar:[],nurAkte:[],ohne:[],fremd:0,gleich:0,n:0,unlesbar:0};const benutzt=new Set(),gesehen=new Set();let mmBis="";
  for(const e of stand.liste){
    const z=zuordnen(e,quellen,sj,hand);if(z==="nie")continue;
    if(!z){aus.unklar.push(e);continue}
    benutzt.add(z.id);if(z.id==="mm:bis"&&z.ed.bis>mmBis)mmBis=z.ed.bis;
    if(!e.werte){aus.unlesbar++;continue}
    aus.fremd=Math.max(aus.fremd,e.fremd||0);
    const w=lebWerte(z.q,daten,z.ed),x={e,z,anders:[],lebLeer:[],akteLeer:[],inAkte:0,inLeb:0};
    for(const k of kinder){if(!(k in e.werte))continue;gesehen.add(k);
      const l=e.werte[k],a=w[k]&&w[k].note!=null?w[k]:null;if(a)x.inAkte++;if(l)x.inLeb++;
      if(!l){if(a)x.lebLeer.push({k,a,l});continue}
      if(!a)x.akteLeer.push({k,l});else if(passt(l,a))aus.gleich++;else x.anders.push({k,a,l})}
    aus.n+=x.anders.length+x.lebLeer.length+x.akteLeer.length;aus.je.push(x)}
  if(gesehen.size)aus.ohne=kinder.filter(k=>!gesehen.has(k));
  // Leistungen, die nur in der Akte stehen: Klassenarbeiten, Tests und die mündliche Note abgeschlossener Quartale
  quellen.filter(q=>q.typ!=="mm"&&!benutzt.has(q.id)).forEach(q=>aus.nurAkte.push({q,ed:{},titel:q.titel,n:Object.values(lebWerte(q,daten,{})).filter(w=>w.note!=null).length}));
  const mm=quellen.find(q=>q.typ==="mm");
  if(mm&&!aus.unklar.some(e=>e.art!==2))[1,2,3,4].forEach(n=>{const v=lebQuartal(sj,null,n);if(!v||v[1]>=heuteISO()||benutzt.has("mm:"+n)||mmBis>=v[1])return;
    const m=Object.values(lebWerte(mm,daten,{von:v[0],bis:v[1]})).filter(w=>w.note!=null).length;if(m)aus.nurAkte.push({q:mm,ed:{von:v[0],bis:v[1]},titel:`mündlich ${n}. Quartal`,n:m})});
  return aus}

/* Stand der Lerngruppe: über die gelernte Zuordnung, sonst die Liste in LEB-online, in der fast alle Kürzel dieser Lerngruppe vorkommen (nur wenn eindeutig). */
function standFinden(alle,gid,kinder){
  if(!alle)return null;if(alle[gid])return alle[gid];
  const t=Object.entries(alle).filter(([k,s])=>/^(kurse|klassen):\d+$/.test(k)&&(s.liste||[]).some(e=>e.werte&&kinder.length>=3&&kinder.filter(x=>x in e.werte).length>=kinder.length*0.8&&(e.fremd||0)<=kinder.length*0.25));
  return t.length===1?t[0][1]:null}

const anz=(n,e,m)=>`${n} ${n===1?e:m}`;
const VIELE=x=>x>=4;   // so viele gleiche Lücken stehen in einer Zeile statt einzeln in der Tabelle
function html(o){   // {stand,quellen,daten,sj,hand,name:k=>"",reihe,offen}
  const s=o.stand,r=rechnen(s,o.quellen,o.daten,o.sj,o.hand);
  const zeit=new Date(s.zeit).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Berlin"}),tage=Math.floor((Date.now()-s.zeit)/864e5);
  const rang=new Map(o.reihe.map((k,i)=>[k,i])),zl=[],block=[];
  r.je.forEach((x,i)=>{const t=x.e.bez||"ohne Bezeichnung",l=[...x.anders.map(y=>({...y,was:"andere Note"}))];
    if(VIELE(x.lebLeer.length)&&x.lebLeer.length>=x.inAkte/2)block.push({t:`<strong>${esc(t)}</strong>: ${x.inLeb?`in LEB-online fehlen noch ${x.lebLeer.length} von ${x.inAkte} Noten`:`in LEB-online steht noch keine Note, in der Akte sind es ${x.inAkte}`}.`,i});
    else l.push(...x.lebLeer.map(y=>({...y,was:y.l===0?"in LEB-online „nicht abgefragt“":"fehlt in LEB-online"})));
    if(VIELE(x.akteLeer.length)&&x.akteLeer.length>=x.inLeb/2)block.push({t:`<strong>${esc(t)}</strong>: in LEB-online stehen ${x.inLeb} Noten, ${x.inAkte?`${x.akteLeer.length} davon fehlen in der Akte`:"in der Akte noch keine"}.`});
    else l.push(...x.akteLeer.map(y=>({...y,was:"fehlt in der Akte"})));
    l.sort((a,b)=>rang.get(a.k)-rang.get(b.k)).forEach((y,j)=>zl.push(`<tr>${j?"":`<td class="na-l" rowspan="${l.length}">${esc(t)}${x.anders.length+x.lebLeer.length?`<br><button type="button" class="btn ghost small na-nach" data-i="${i}" title="Öffnet „Nach LEB-online“ mit genau dieser Leistung. Überschrieben wird dort nur, was du anhakst.">Nach LEB-online</button>`:""}</td>`}<td class="m">${esc(y.k)}</td>${o.name?`<td>${esc(o.name(y.k))}</td>`:""}<td class="m">${y.a?`<b>${y.a.note}</b>`:"–"}</td><td class="m">${y.l?`<b>${y.l}</b>`:"–"}</td><td>${y.was}${y.a&&y.a.info&&y.was==="andere Note"?` <span class="sub">(Akte: ${esc(y.a.info)})</span>`:""}</td></tr>`))});
  const wahl=v=>`<option value="">bitte wählen</option>${o.quellen.filter(q=>q.typ!=="mm").map(q=>`<option value="${esc(q.id)}">${esc(q.titel)}</option>`).join("")}${o.quellen.some(q=>q.typ==="mm")?[1,2,3,4].filter(n=>{const v=lebQuartal(o.sj,null,n);return v&&v[0]<=heuteISO()}).map(n=>`<option value="mm:${n}"${v==="mm:"+n?" selected":""}>Mündliche Note, ${n}. Quartal</option>`).join(""):""}<option value="nie">nicht vergleichen</option>`;
  const offenN=r.n+r.nurAkte.length,abgewaehlt=Object.keys(o.hand||{}).length;
  const kopf=r.je.length?(r.n?anz(r.n,"Abweichung","Abweichungen"):`keine Abweichung ✓`):r.unlesbar?"Noten nicht lesbar":"noch nichts zu vergleichen";
  return `<details class="n-abgl${r.n?" anders":r.je.length?" gleich":""}" id="n-abgl"${o.offen??(offenN>0)?" open":""}><summary><strong>Abgleich mit LEB-online: ${kopf}</strong> <span class="sub">Stand ${esc(zeit)}${tage>=7?` · ${tage} Tage alt`:""}</span></summary>
    ${s.liste.some(e=>e.werte)?"":`<p>Dieser Stand kommt noch aus einer älteren Fassung oder deine Kürzelliste war nicht geladen. Öffne in LEB-online einmal die Leistungsüberprüfungen dieser Lerngruppe, dann wird verglichen.</p>`}
    ${block.length?`<ul>${block.map(b=>`<li>${b.t}${b.i!=null?` <button type="button" class="btn ghost small na-nach" data-i="${b.i}" title="Öffnet „Nach LEB-online“ mit genau dieser Leistung">Nach LEB-online</button>`:""}</li>`).join("")}</ul>`:""}
    ${zl.length?`<div class="r-tab-wrap na-wrap"><table class="r-tab n-tab"><thead><tr><th>Leistung in LEB-online</th><th>Kürzel</th>${o.name?"<th>Name (nur hier)</th>":""}<th>Akte</th><th>LEB</th><th>Was ist anders?</th></tr></thead><tbody>${zl.join("")}</tbody></table></div>`:""}
    ${r.nurAkte.length?`<p><strong>Nur in deinen Akten:</strong> ${r.nurAkte.map((x,i)=>`${esc(x.titel)} (${anz(x.n,"Note","Noten")}) <button type="button" class="btn ghost small na-neu" data-i="${i}" title="Öffnet „Nach LEB-online“ mit dieser Leistung">Nach LEB-online</button>`).join(" · ")}</p>`:""}
    ${r.unklar.length?`<div class="na-unklar"><strong>Was ist das in deiner Akte?</strong>${r.unklar.some(e=>vorschlag(e,o.quellen,o.sj))?`<span class="sub">Das Quartal ist nach dem Datum vorgeschlagen. Stimmt es, klicke auf „Übernehmen“.</span>`:""}${r.unklar.map(e=>{const v=vorschlag(e,o.quellen,o.sj);return `<div class="na-frage"><label><span>${esc(e.bez||"ohne Bezeichnung")}${e.datum?` (${esc(e.datum)})`:""}</span><select class="na-wahl" data-s="${esc(wahlSchluessel(e))}">${wahl(v)}</select></label>${v?`<button type="button" class="btn ghost small na-passt" title="Vergleicht diese Leistung mit dem gewählten Quartal">Übernehmen</button>`:""}</div>`}).join("")}</div>`:""}
    ${r.ohne.length?`<p>In LEB-online nicht gefunden: ${esc(r.ohne.join(", "))}. Entweder steht das Kind dort in einem anderen Kurs, oder der Name in der Kürzelliste ist anders geschrieben.</p>`:""}
    ${r.fremd?`<p>${anz(r.fremd,"Kind steht","Kinder stehen")} in LEB-online, aber nicht in deiner Kürzelliste.</p>`:""}
    ${r.unlesbar?`<p>${anz(r.unlesbar,"Leistung ließ","Leistungen ließen")} sich in LEB-online nicht lesen. Öffne die Liste dort noch einmal.</p>`:""}
    <p class="sub">In LEB-online eingetragen: ${s.liste.map(e=>`${esc(e.bez||"ohne Bezeichnung")}${e.datum?` (${esc(e.datum)})`:""}${e.von!=null?`, ${e.noten} von ${e.von} Noten`:""}`).join(" · ")}</p>
    <p class="sub">${r.gleich?`${anz(r.gleich,"Note stimmt","Noten stimmen")} überein. `:""}Verglichen werden ganze Noten, wie sie nach LEB-online gehen; genau x,5 zählt in beide Richtungen als gleich. Der Stand erneuert sich, sobald du in LEB-online die Leistungsüberprüfungen dieser Lerngruppe öffnest. Er bleibt auf diesem PC und enthält nur Kürzel.</p>
    <div class="actions"><button type="button" class="btn ghost small" id="na-oeffnen" title="Schaltet deinen offenen LEB-Tab auf die Leistungsüberprüfungen dieser Lerngruppe. Ist keiner offen, öffnet sich die Anmeldung und danach geht es von allein weiter.">In LEB-online öffnen</button>${abgewaehlt?`<button type="button" class="btn ghost small" id="na-std" title="Vergisst, was du bei „Was ist das in deiner Akte?“ gewählt hast">Auf Standard zurücksetzen</button>`:""}</div></details>`}

/* Knöpfe des Kastens. o wie bei html, dazu: nach({q,ed,bez,art}) öffnet „Nach LEB-online“, sagen(text,fehler), neu() zeichnet neu, gid */
function verdrahten(slot,o){
  const d=slot.querySelector("#n-abgl");if(!d)return;const r=rechnen(o.stand,o.quellen,o.daten,o.sj,o.hand);
  d.querySelector("summary").addEventListener("click",()=>setTimeout(()=>store.set("leb-abgleich-auf",d.open)));   // nicht „toggle“: das meldet Chrome auch beim Zeichnen
  d.querySelectorAll(".na-nach").forEach(b=>b.addEventListener("click",()=>{const x=r.je[+b.dataset.i];o.nach({q:x.z.q.id,von:x.z.ed.von,bis:x.z.ed.bis,bez:x.e.bez,art:x.e.art||x.z.q.art})}));
  d.querySelectorAll(".na-neu").forEach(b=>b.addEventListener("click",()=>{const x=r.nurAkte[+b.dataset.i];o.nach({q:x.q.id,von:x.ed.von,bis:x.ed.bis,bez:x.titel,art:x.q.art})}));
  const waehlen=s=>{store.set("leb-zuord-"+o.gid,{...(o.hand||{}),[s.dataset.s]:s.value});o.neu()};
  d.querySelectorAll(".na-wahl").forEach(s=>s.addEventListener("change",()=>{if(s.value)waehlen(s)}));
  d.querySelectorAll(".na-passt").forEach(b=>b.addEventListener("click",()=>{const s=b.parentElement.querySelector(".na-wahl");if(s.value)waehlen(s)}));
  const std=d.querySelector("#na-std");if(std)std.addEventListener("click",()=>{store.set("leb-zuord-"+o.gid,{});o.neu()});
  d.querySelector("#na-oeffnen").addEventListener("click",()=>oeffnen(o))}
async function oeffnen(o){let r=null;try{r=await chrome.runtime.sendMessage({cmd:"leb-oeffnen",gruppe:o.gid})}catch{}   // ohne Helfer: Meldung unten
  if(!r||!r.ok)o.sagen((r&&r.fehler)||"LEB-online ließ sich nicht öffnen. Bitte LEB-online selbst öffnen, anmelden und dort Noten PLUS anklicken.",true);else o.sagen(`LEB-online öffnet sich. ${r.hinweis||""} Wenn du hierher zurückkommst, ist der Abgleich neu.`)}

// Kommt aus LEB-online ein neuer Stand, zeichnet sich die offene Notenübersicht neu (nicht, während dort etwas bearbeitet wird).
let beiNeu=null;
try{chrome.storage.onChanged.addListener((c,a)=>{if(a==="local"&&c.saLebStand&&beiNeu)beiNeu()})}catch{}   // Startseite ohne Helfer: kein Speicher, dann gibt es auch keinen Abgleich
window.saNotenAbgleich={html,verdrahten,oeffnen,standFinden,beiNeu:f=>{beiNeu=f},_test:{zuordnen,rechnen,passt,vorschlag}};
})();
