/* schulassistenz · Freie Räume und gemeinsame Freistunden (Werkzeuge › „Raum und Termin finden“, ab Helfer 0.65)
   Räume: welche Räume an einem Tag in den gewählten Stunden frei sind. Freistunden: wann in einer Woche die Lehrkraft selbst, Kolleginnen, Kollegen und
   Klassen gleichzeitig frei haben. Grundlage ist der Stundenplan in WebUntis samt Vertretungen; ausgefallene Stunden zählen als frei.
   Der Helfer liest nur. Einen Raum buchen kann er nicht. Von Lehrkräften kommt nur das Kürzel an, nie der Name. */
(function(){
"use strict";
if(!window.saWuMehr)return;
const W=saWuMehr;
let G=null,A=null,jetzt=null,wo=0;            // G = Stundenraster und Ferien, A = Räume, Kürzel, Klassen; wo = Woche ab heute
let tag="",von=0,bis=0,suche="",alles=false;  // Auswahl „Freie Räume“
const tage=new Map(),personen=new Map();      // je Tag alle Räume bzw. je Woche und Person die belegten Zeiten, nur solange die Seite offen ist
const mehr=(n,ein,viele)=>`${n} ${n===1?ein:viele}`,sicht=()=>store.get("rz-sicht","raum")==="zeit"?"zeit":"raum";
const plus=(iso,n)=>{const d=new Date(iso+"T12:00:00");d.setDate(d.getDate()+n);return isoTag(d)},wt=iso=>new Date(iso+"T12:00:00").getDay();
const frei_=iso=>G&&G.ferien.find(f=>f.von<=iso&&iso<=f.bis);
const uhrJetzt=()=>new Date().toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Berlin"});
const ueber=(e,s)=>e.von<s.bis&&e.bis>s.von;
const stdText=(a,b)=>a===b?`${a}. Std.`:`${a}.–${b}. Std.`;
const da=()=>$("#rz");

/* ---------- Rechnen ---------- */
/* Orte, an denen nur Aufsicht geführt wird, stehen in WebUntis auch als Räume */
const aufsichtsort=(r,l)=>/aufsicht|pausen?hof|(^|[\s.])hof\b|\bbus\b|\bflur\b|^früh|^mittag|^pause|^jg\b/i.test(`${r.name} ${r.lang||""}`)||(l.length>0&&l.every(e=>e.aufsicht));
/* → [{r, frei:[Stundennummern], bis, danach, ort}] der Räume, die in allen gewählten Stunden frei sind */
function freieRaeume(raeume,belegt,stunden,a,b){
  const aus=[];for(const r of raeume){const l=belegt[r.id]||[],ist=stunden.map(s=>!l.some(e=>ueber(e,s))),i0=stunden.findIndex(s=>s.nr===a),i1=stunden.findIndex(s=>s.nr===b);
    if(i0<0||i1<i0||!ist.slice(i0,i1+1).every(Boolean))continue;let e=i1;while(ist[e+1])e++;
    aus.push({r,frei:stunden.filter((_,i)=>ist[i]).map(s=>s.nr),bis:e===stunden.length-1?"":stunden[e].bis,ort:aufsichtsort(r,l)})}return aus;
}
/* Für jeden Tag und jede Stunde: wer ist belegt? Ist niemand belegt, haben alle frei. leute: [{t (Beschriftung), l (belegte Zeiten der Woche)}] */
function gemeinsam(tl,stunden,leute,mindest){
  return tl.map(t=>{const z=stunden.map(s=>({nr:s.nr,von:s.von,bis:s.bis,wer:leute.map(p=>{const e=p.l.find(e=>e.tag===t&&ueber(e,s));return e?{t:p.t,was:e.bereit?"Bereitschaft":e.aufsicht?"Aufsicht":e.was}:null}).filter(Boolean)}));
    for(let i=0;i<z.length;){if(z[i].wer.length){i++;continue}let j=i;while(j<z.length&&!z[j].wer.length)j++;for(let k=i;k<j;k++)z[k].lang=j-i;for(let k=i;k<j;k++)z[k].passt=j-i>=mindest;i=j}
    return {tag:t,z}});
}
const vorbei=(t,s)=>t<heuteISO()||(t===heuteISO()&&s.bis<=uhrJetzt());
/* Zusammenhängende freie Stunden als Liste: [{tag,a,b,von,bis}] */
function bloecke(plan){
  const aus=[];for(const d of plan){if(frei_(d.tag))continue;let b=null;for(const s of d.z){if(s.passt&&!vorbei(d.tag,s)){if(b&&b.b===s.nr-1){b.b=s.nr;b.bis=s.bis}else aus.push(b={tag:d.tag,a:s.nr,b:s.nr,von:s.von,bis:s.bis})}else b=null}}return aus;
}

/* ---------- Holen ---------- */
async function lauf(fn,nochmal){   // ein Abruf mit Fortschritt, Abbrechen und Fehlermeldung
  const host=await W.hostOder($("#rz-box"));if(!host)return;
  if(jetzt)jetzt.stopp();const l=jetzt=W.lauf(host),melde=t=>{if(jetzt===l&&da())W.melden($("#rz-box"),t,l)};
  try{await fn(l,melde);if(jetzt===l&&da()){jetzt=null;zeichnen()}}
  catch(e){if(jetzt===l&&da())W.fehlerZeigen($("#rz-box"),e,host,nochmal,"In WebUntis wurde nichts geändert.")}
  finally{if(jetzt===l)jetzt=null}
}
async function grund(l,melde){
  if(G&&A)return;melde("Frage WebUntis nach Stundenraster, Räumen und Kürzeln …");
  const h=heuteISO(),[g,a]=await Promise.all([l.ruf("wu-mehr","raster",{}),l.ruf("wu-mehr","auswahl",{von:h,bis:plus(h,28)})]);   // vier Wochen, damit auch in den Ferien alles aufgeführt ist
  if(!g.stunden.length)throw W.fehler("aufbau","WebUntis nennt keine Unterrichtszeiten.");
  G=g;A=a;if(!tag){let t=h;for(let i=0;i<60&&(wt(t)%6===0||frei_(t)||(t===h&&uhrJetzt()>=g.stunden[g.stunden.length-1].bis));i++)t=plus(t,1);tag=t;
    const s=t===h&&g.stunden.find(s=>s.bis>uhrJetzt())||g.stunden[0];von=von||s.nr;bis=bis||s.nr}
  if(!wo){const m=montagVon(tag);wo=Math.max(0,Math.round((new Date(m+"T12:00:00")-new Date(montagVon(heuteISO())+"T12:00:00"))/6048e5))}
}
const montagVon=iso=>{const d=wt(iso);return plus(iso,d===0?1:d===6?2:1-d)};   // am Wochenende die kommende Woche
async function raeumeHolen(){
  await lauf(async(l,melde)=>{await grund(l,melde);const t=tag;if(frei_(t))return;
    const b={},ids=A.raeume.map(r=>r.id);for(let i=0;i<ids.length;i+=40){melde(`Prüfe die Räume am ${W.tagLang(t)}: ${i} von ${ids.length} …`);Object.assign(b,(await l.ruf("wu-mehr","belegt",{art:"ROOM",ids:ids.slice(i,i+40),von:t,bis:t})).belegt)}
    tage.set(t,{stand:Date.now(),belegt:b})},raeumeHolen);
}
const dabei=()=>(store.get("rz-dabei",[])||[]).filter(x=>x&&x.name&&/^(TEACHER|CLASS)$/.test(x.art)),mitMir=()=>store.get("rz-ich",true)!==false;
function leute(){   // wer gemeinsam frei haben soll, mit der Nummer aus WebUntis
  const l=mitMir()?[{art:"TEACHER",id:Number(A.ich),t:"ich"}]:[];
  for(const x of dabei()){const y=(x.art==="CLASS"?A.klassen:A.lehrkraefte).find(y=>y.name===x.name);if(y&&!(x.art==="TEACHER"&&y.id===Number(A.ich)&&mitMir()))l.push({art:x.art,id:y.id,t:x.name})}return l;
}
const woche=()=>plus(montagVon(heuteISO()),7*wo);
async function zeitHolen(neu){
  await lauf(async(l,melde)=>{await grund(l,melde);const mo=woche(),fr=plus(mo,4);
    for(const art of ["TEACHER","CLASS"]){const x=leute().filter(p=>p.art===art&&(neu||!personen.has([art,p.id,mo].join("|"))));if(!x.length)continue;
      melde(`Lese ${x.length===1?"einen Stundenplan":x.length+" Stundenpläne"} ab ${W.tagLang(mo)} …`);
      const b=(await l.ruf("wu-mehr","belegt",{art,ids:x.map(p=>p.id),von:mo,bis:fr})).belegt;for(const p of x)personen.set([art,p.id,mo].join("|"),{stand:Date.now(),l:b[p.id]||[]})}},()=>zeitHolen(neu));
}

/* ---------- Anzeigen ---------- */
function raumHTML(){
  if(frei_(tag))return `<p class="lg-leer">Am ${W.tagLang(tag)} ist schulfrei (${esc(frei_(tag).name)}). Wähle einen anderen Tag.</p>`;
  const d=tage.get(tag);if(!d)return `<p class="lg-leer">Wähle Tag und Stunden und klicke auf „Freie Räume suchen“. Der Helfer schaut dann in die Pläne aller ${A.raeume.length} Räume, das dauert wenige Sekunden.</p>`;
  const stern=new Set(store.get("rz-stern",[])||[]),weg=new Set(store.get("rz-weg",[])||[]),l=freieRaeume(A.raeume,d.belegt,G.stunden,von,bis),q=suche.trim().toLowerCase();
  const verborgen=l.filter(x=>x.ort||weg.has(x.r.name)),zeig=(alles?l:l.filter(x=>!verborgen.includes(x))).filter(x=>!q||`${x.r.name} ${x.r.lang}`.toLowerCase().includes(q)).sort((x,y)=>stern.has(y.r.name)-stern.has(x.r.name)||x.r.name.localeCompare(y.r.name,"de",{numeric:true}));
  const wann=`${W.tagLang(tag)}, ${stdText(von,bis)}`;
  return `<p role="status"><b>${mehr(l.length-verborgen.length,"Raum ist","Räume sind")} frei</b> am ${wann} <span class="note">Stand heute ${W.uhr(d.stand)}. Gebucht ist damit nichts, bitte trage den Raum wie gewohnt ein.</span></p>
    <div class="rz-zeile"><label class="r-skala">Raum suchen <input type="search" id="rz-suche" value="${esc(suche)}" placeholder="z. B. NaWi oder 2" autocomplete="off"></label>${verborgen.length?`<label class="r-skala"><input type="checkbox" id="rz-alles"${alles?" checked":""}> Aufsichtsorte und Ausgeblendete zeigen (${verborgen.length})</label>`:""}</div>
    ${zeig.length?`<div class="fz-tab-wrap rz-wrap"><table class="fz-tab rz-tab"><thead><tr><th>Raum</th><th>Frei</th><th>An diesem Tag frei in Stunde</th><th></th></tr></thead><tbody>${zeig.map(x=>`<tr><td><b>${esc(x.r.name)}</b>${x.r.lang&&x.r.lang!==x.r.name?`<div class="nm">${esc(x.r.lang)}</div>`:""}</td><td>${x.bis?`bis ${esc(x.bis)} Uhr`:"bis Unterrichtsende"}</td><td>${esc(spannen(x.frei))}</td>
      <td class="rz-kn"><button class="btn small ghost" data-stern="${esc(x.r.name)}" aria-pressed="${stern.has(x.r.name)}" title="${stern.has(x.r.name)?"Nicht mehr oben zeigen":"Immer oben zeigen"}" aria-label="${esc(x.r.name)} ${stern.has(x.r.name)?"nicht mehr oben zeigen":"immer oben zeigen"}">${stern.has(x.r.name)?"★":"☆"}</button><button class="btn small ghost" data-weg="${esc(x.r.name)}" title="${weg.has(x.r.name)?"Wieder in der Liste zeigen":"Diesen Raum in Zukunft nicht mehr vorschlagen. Zurückholen kannst du ihn über das Kästchen oben."}">${weg.has(x.r.name)?"Einblenden":"Ausblenden"}</button></td></tr>`).join("")}</tbody></table></div>`
      :`<p class="lg-leer">${q&&l.length?`Kein freier Raum passt zu „${esc(suche)}“.`:`Am ${wann} ist kein Raum frei. Wähle weniger Stunden oder eine andere Zeit.`}</p>`}`;
}
const spannen=l=>{const a=[];for(const n of l){const z=a[a.length-1];if(z&&z[1]===n-1)z[1]=n;else a.push([n,n])}return a.map(([x,y])=>x===y?String(x):`${x}–${y}`).join(", ")};
const MIN={1:"mindestens 1 Stunde",2:"mindestens 2 Stunden am Stück",3:"mindestens 3 Stunden am Stück"},mindest=()=>MIN[store.get("rz-min",1)]?Number(store.get("rz-min",1)):1;
function plan(){
  const mo=woche(),l=leute(),d=l.map(p=>({t:p.t,d:personen.get([p.art,p.id,mo].join("|"))}));if(!l.length||d.some(x=>!x.d))return null;
  const tl=[0,1,2,3,4].map(i=>plus(mo,i));
  return {ohne:tl.every(frei_)?[]:l.filter((_,i)=>!d[i].d.l.length),stand:Math.min(...d.map(x=>x.d.stand)),t:gemeinsam(tl,G.stunden,d.map(x=>({t:x.t,l:x.d.l})),mindest())};
}
const zeitText=(b,wer)=>`Gemeinsam frei (${wer}), Woche ab ${datumDE(woche())}:\n`+b.map(x=>`- ${W.tagLang(x.tag)}, ${stdText(x.a,x.b)} (${x.von} bis ${x.bis} Uhr)`).join("\n");
const werText=()=>leute().map(p=>p.art==="CLASS"?"Klasse "+p.t:p.t).join(", ");
function zeitHTML(){
  if(!leute().length)return `<p class="lg-leer">Noch niemand gewählt. Setze den Haken bei „Ich“ oder füge ein Kürzel oder eine Klasse hinzu.</p>`;
  const p=plan();if(!p)return `<p class="lg-leer">Klicke auf „Freistunden suchen“. Der Helfer liest dann die Stundenpläne dieser Woche.</p>`;
  const b=bloecke(p.t),kurz=x=>`${x.t}${x.was?` (${x.was})`:""}`;
  const zelle=(d,s)=>{const f=frei_(d.tag);if(f)return `<td class="nm">schulfrei</td>`;if(vorbei(d.tag,s))return `<td class="nm">vorbei</td>`;
    if(s.passt)return `<td class="rz-ok"><button class="btn small" data-slot="${d.tag}|${s.nr}" title="Freie Räume für diese Stunde suchen">✓ frei</button></td>`;
    return `<td class="nm"${s.wer.length?` title="${esc(s.wer.map(kurz).join(", "))}"`:""}>${s.wer.length?esc(s.wer.slice(0,4).map(x=>x.t).join(", "))+(s.wer.length>4?` und ${s.wer.length-4} weitere`:""):"zu kurz"}</td>`};
  return `<p role="status"><b>${b.length?`Gemeinsam frei: ${b.map(x=>`${W.tagLang(x.tag).slice(0,2)} ${stdText(x.a,x.b)}`).join(" · ")}`:"In dieser Woche gibt es keine gemeinsame freie Zeit."}</b> <span class="note">Stand heute ${W.uhr(p.stand)}. In den übrigen Feldern steht, wer Unterricht, Aufsicht oder Bereitschaft hat.</span></p>
    ${p.ohne.length?`<div class="fz-warn">Ohne Stunden im Plan dieser Woche: ${esc(p.ohne.map(x=>x.art==="CLASS"?"Klasse "+x.t:x.t==="ich"?"du selbst":x.t).join(", "))}. Der Helfer zählt das als frei. Frage lieber nach, ob jemand in der Schule ist.</div>`:""}
    ${b.length?"":`<p class="note">Versuche eine andere Woche${mindest()>1?", eine kürzere Dauer":""} oder weniger Beteiligte.</p>`}
    <div class="fz-tab-wrap rz-wrap"><table class="fz-tab rz-plan"><thead><tr><th>Stunde</th>${p.t.map(d=>`<th>${W.tagLang(d.tag).slice(0,-4)}</th>`).join("")}</tr></thead><tbody>${G.stunden.map((s,i)=>`<tr><th scope="row">${s.nr}.<div class="nm">${s.von}–${s.bis}</div></th>${p.t.map(d=>zelle(d,d.z[i])).join("")}</tr>`).join("")}</tbody></table></div>
    <div class="actions">${b.length?`<button class="btn ghost" id="rz-kopie" title="Liste der freien Zeiten zum Einfügen in eine Nachricht">Zeiten kopieren</button>`:""}<span class="toast" id="rz-toast" role="status"></span></div>`;
}
function zeichnen(){
  const slot=$("#panel-slot"),s=sicht(),bereit=!!(G&&A),seg=(id,t,tipp)=>`<button class="btn small ${s===id?"primary":"ghost"}" data-rz="${id}" aria-pressed="${s===id}" title="${tipp}">${t}</button>`;
  const opt=(id,w)=>`<select id="${id}">${G.stunden.map(x=>`<option value="${x.nr}"${x.nr===w?" selected":""}>${x.nr}. (${x.von}–${x.bis})</option>`).join("")}</select>`;
  const raum=()=>`<div class="rz-zeile"><button class="btn small ghost" data-tag="-1" aria-label="Tag zurück" title="Tag zurück">‹</button><label class="r-skala">Tag <input type="date" id="rz-tag" value="${esc(tag)}" min="${heuteISO()}"></label><span class="note">${["So","Mo","Di","Mi","Do","Fr","Sa"][wt(tag)]}</span><button class="btn small ghost" data-tag="1" aria-label="Tag weiter" title="Tag weiter">›</button>
      <label class="r-skala">von Stunde ${opt("rz-von",von)}</label><label class="r-skala">bis Stunde ${opt("rz-bis",bis)}</label><button class="btn ${tage.has(tag)?"ghost":"primary"}" id="rz-los">${tage.has(tag)?"Neu suchen":"Freie Räume suchen"}</button></div>`;
  const zeit=()=>{const kn=dabei();return `<div class="rz-zeile"><button class="btn small ghost" data-wo="-1" aria-label="Woche zurück" title="Woche zurück"${wo<=0?" disabled":""}>‹</button><b>Woche ab ${W.tagLang(woche())}</b><button class="btn small ghost" data-wo="1" aria-label="Woche weiter" title="Woche weiter">›</button>
      <label class="r-skala">Dauer <select id="rz-min">${Object.entries(MIN).map(([k,t])=>`<option value="${k}"${+k===mindest()?" selected":""}>${t}</option>`).join("")}</select></label><button class="btn ${plan()?"ghost":"primary"}" id="rz-los">${plan()?"Neu lesen":"Freistunden suchen"}</button></div>
    <div class="rz-zeile" role="group" aria-label="Wer soll gemeinsam frei haben?"><label class="r-skala"><input type="checkbox" id="rz-ich"${mitMir()?" checked":""}> Ich</label>${kn.map((x,i)=>{const kennt=(x.art==="CLASS"?A.klassen:A.lehrkraefte).some(y=>y.name===x.name);return `<span class="rz-chip${kennt?"":" fehlt"}">${x.art==="CLASS"?"Klasse ":""}${esc(x.name)}${kennt?"":" (steht nicht mehr in WebUntis)"} <button class="btn small ghost" data-raus="${i}" aria-label="${esc(x.name)} entfernen" title="Entfernen">✕</button></span>`}).join("")}
      <label class="r-skala">Dazu <input id="rz-neu" list="rz-liste" placeholder="Kürzel oder Klasse" autocomplete="off" spellcheck="false"></label><datalist id="rz-liste">${A.klassen.map(k=>`<option value="${esc(k.name)}">Klasse</option>`).join("")}${A.lehrkraefte.filter(k=>k.id!==Number(A.ich)).map(k=>`<option value="${esc(k.name)}">Lehrkraft</option>`).join("")}</datalist><button class="btn small ghost" id="rz-dazu">Hinzufügen</button><span class="note" id="rz-neu-info" role="status"></span></div>`};
  slot.innerHTML=`<div class="panel" id="rz" role="region" aria-label="Raum und Termin finden"><div class="p-kopf"><h4>Raum und Termin finden</h4><span class="sp"></span><button class="btn ghost small" id="p-close">Schließen</button></div>
    <div class="seg" role="group" aria-label="Was suchst du?">${seg("raum","Freier Raum","Welche Räume sind an einem Tag in bestimmten Stunden frei?")}${seg("zeit","Gemeinsame Freistunde","Wann haben du, Kolleginnen, Kollegen oder eine Klasse gleichzeitig frei?")}</div>
    <p class="note">${s==="raum"?"Zum Beispiel für ein Elterngespräch oder eine Nachschreibarbeit. Grundlage ist der Stundenplan in WebUntis samt Vertretungen, ausgefallene Stunden zählen als frei.":"Zum Beispiel für ein Tutorengespräch oder eine Absprache. Ein Klick auf eine freie Stunde sucht gleich die freien Räume dazu."}</p>
    ${bereit?s==="raum"?raum():zeit():""}<div id="rz-box"></div><div id="rz-erg">${bereit?s==="raum"?raumHTML():zeitHTML():""}</div>
    ${bereit?`<p class="note"><button class="linkbtn" id="rz-std" title="Löscht ★, ausgeblendete Räume und die gewählten Kürzel">Auf Standard zurücksetzen</button></p>`:""}</div>`;
  const an=(id,ev,fn)=>{const x=$(id);if(x)x.addEventListener(ev,fn)},alle=(q,fn)=>slot.querySelectorAll(q).forEach(x=>x.addEventListener("click",()=>fn(x))),wieder=q=>{zeichnen();const x=q&&slot.querySelector(q);if(x)x.focus()};
  an("#p-close","click",()=>{if(jetzt){jetzt.stopp();jetzt=null}slot.innerHTML=""});
  alle("[data-rz]",x=>{if(jetzt){jetzt.stopp();jetzt=null}store.set("rz-sicht",x.dataset.rz);wieder(`[data-rz="${x.dataset.rz}"]`);if(!G)starten()});
  const tagSetzen=t=>{if(!t||t<heuteISO())return;tag=t};
  alle("[data-tag]",x=>{let t=plus(tag,+x.dataset.tag);while(wt(t)%6===0)t=plus(t,+x.dataset.tag);tagSetzen(t);wieder(`[data-tag="${x.dataset.tag}"]`)});an("#rz-tag","change",e=>{tagSetzen(e.target.value);wieder("#rz-tag")});
  an("#rz-von","change",e=>{von=+e.target.value;if(bis<von)bis=von;wieder("#rz-von")});an("#rz-bis","change",e=>{bis=+e.target.value;if(von>bis)von=bis;wieder("#rz-bis")});
  an("#rz-los","click",()=>s==="raum"?raeumeHolen():zeitHolen(true));an("#rz-alles","change",e=>{alles=e.target.checked;wieder("#rz-alles")});
  an("#rz-suche","input",e=>{suche=e.target.value;const p=e.target.selectionStart;zeichnen();const x=$("#rz-suche");if(x){x.focus();x.setSelectionRange(p,p)}});
  const um=(key,name)=>{const l=new Set(store.get(key,[])||[]);if(l.has(name))l.delete(name);else l.add(name);store.set(key,[...l])};
  alle("[data-stern]",x=>{um("rz-stern",x.dataset.stern);wieder(`[data-stern="${CSS.escape(x.dataset.stern)}"]`)});alle("[data-weg]",x=>{um("rz-weg",x.dataset.weg);wieder("#rz-alles")});
  alle("[data-wo]",x=>{wo=Math.max(0,wo+ +x.dataset.wo);wieder(`[data-wo="${x.dataset.wo}"]`);if(leute().length)zeitHolen()});an("#rz-min","change",e=>{store.set("rz-min",+e.target.value);wieder("#rz-min")});
  const geaendert=q=>{const war=[...personen.keys()].length>0;wieder(q);if(war&&leute().length&&!plan())zeitHolen()};
  an("#rz-ich","change",e=>{store.set("rz-ich",e.target.checked);geaendert("#rz-ich")});alle("[data-raus]",x=>{store.set("rz-dabei",dabei().filter((_,i)=>i!==+x.dataset.raus));geaendert("#rz-neu")});
  const dazu=()=>{const t=$("#rz-neu").value.trim(),info=m=>{$("#rz-neu-info").textContent=m};if(!t)return info("Bitte ein Kürzel oder eine Klasse eintippen.");const f=(l,art)=>{const y=l.find(y=>y.name===t)||l.find(y=>y.name.toLowerCase()===t.toLowerCase());return y&&{art,name:y.name}},x=f(A.klassen,"CLASS")||f(A.lehrkraefte,"TEACHER");
    if(!x)return info(`„${t}“ kennt WebUntis nicht. Bitte ein Lehrkraft-Kürzel oder eine Klasse wie im Stundenplan eintippen.`);if(dabei().some(y=>y.name===x.name&&y.art===x.art))return info(`${x.name} ist schon dabei.`);
    store.set("rz-dabei",[...dabei(),x].slice(0,30));geaendert("#rz-neu")};
  an("#rz-dazu","click",dazu);an("#rz-neu","keydown",e=>{if(e.key==="Enter"){e.preventDefault();dazu()}});
  alle("[data-slot]",x=>{const [t,n]=x.dataset.slot.split("|");tag=t;von=bis=+n;if(mindest()>1){const b=bloecke(plan().t).find(b=>b.tag===t&&b.a<=von&&von<=b.b);if(b)bis=Math.min(b.b,von+mindest()-1)}store.set("rz-sicht","raum");zeichnen();if(tage.has(tag))$("#rz-los").focus();else raeumeHolen()});
  an("#rz-kopie","click",async()=>{$("#rz-toast").textContent=await W.kopieren(zeitText(bloecke(plan().t),werText()))});
  an("#rz-std","click",()=>{const b=$("#rz-std");if(!b.dataset.sicher){b.dataset.sicher="1";b.textContent="Wirklich zurücksetzen? Nochmal klicken";return}for(const k of ["rz-stern","rz-weg","rz-dabei"])store.set(k,[]);store.set("rz-ich",true);store.set("rz-min",1);suche="";alles=false;wieder("[data-rz]")});
}
const starten=()=>lauf(grund,starten);
function zeigen(opt){if(opt&&opt.sicht)store.set("rz-sicht",opt.sicht);if(jetzt){jetzt.stopp();jetzt=null}zeichnen();if(!G)starten();const s=$("#panel-slot");s.scrollIntoView({block:"nearest",behavior:"smooth"})}
const css=document.createElement("style");css.textContent=`
#rz{display:grid;gap:10px;grid-template-columns:minmax(0,1fr)}#rz .seg{display:flex;flex-wrap:wrap;gap:4px}#rz-box:empty{display:none}#rz-erg{display:grid;gap:8px;grid-template-columns:minmax(0,1fr)}.rz-zeile{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}
#rz input[type=date],#rz input[type=search],#rz-neu{font:inherit;font-size:13px;padding:5px 7px;border-radius:6px;border:1px solid var(--line);background:var(--surface);color:var(--ink);color-scheme:dark}#rz-neu{width:13em}
.rz-wrap{overflow:auto;max-height:60vh}.rz-tab,.rz-plan{overflow-wrap:anywhere}.rz-tab td,.rz-plan td{white-space:normal;vertical-align:top}.rz-tab thead th,.rz-plan thead th{position:sticky;top:0;background:var(--surface2);z-index:1}.rz-kn{white-space:nowrap}.rz-kn .btn+.btn{margin-left:6px}
.rz-plan{table-layout:fixed;min-width:560px}.rz-plan th:first-child{width:7.5em;text-align:left}.rz-plan th .nm{white-space:nowrap;font-weight:400}.rz-plan .rz-ok .btn{border-color:var(--ok);color:var(--ok);background:transparent;width:100%}.rz-chip{display:inline-flex;gap:4px;align-items:center;border:1px solid var(--line);border-radius:99px;padding:2px 4px 2px 10px;font-size:13px;overflow-wrap:anywhere}.rz-chip .btn{border:0;min-width:24px;min-height:24px;padding:0}.rz-chip.fehlt{border-color:var(--warn)}
@media (max-height:520px),(max-width:760px){.rz-wrap{max-height:none}.rz-tab thead th,.rz-plan thead th{position:static}}`;document.head.appendChild(css);
window.saRaumzeit={zeigen,_test:{freieRaeume,gemeinsam,aufsichtsort,spannen,lage:()=>({G,A,tag,von,bis,wo}),setzen:x=>{if("wo" in x)wo=x.wo}}};
})();
