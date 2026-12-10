/* Schulassistenz-Startseite · Meine Klasse (Tutor bzw. Klassenleitung), ab Helfer 0.57
   Die eigene Klasse ist eine Lerngruppe ohne Fach (gruppe.md: „art: klasse“) mit eigener Kürzelliste. Sie wird in ⚙ angelegt;
   die Namen können aus einer vorhandenen Kürzelliste übernommen werden (nur lokal kopiert, die Klasse bekommt eigene Kürzel).
   Fehlzeiten-Ampel, Fehltage-Stopp in „Als Nächstes“ und die Ampel-Voreinstellung nutzen dann diese Klasse.
   Welche Lerngruppe die Klasse ist, steht in gruppe.md (gilt auf jedem PC); store „meine-klasse“ merkt eine andere Wahl
   („-“ = bewusst keine). Der Hinweis auf „Heute“ lässt sich mit „Ich habe keine Klasse“ entfernen (store klasse-hinweis-weg). */
(function(){
"use strict";
if(typeof ordner==="undefined"||typeof store==="undefined")return;
const HW_WEG="klasse-hinweis-weg";
let einrT=null;const einrNeuBald=()=>{clearTimeout(einrT);einrT=setTimeout(()=>{if(typeof einrNeu==="function")einrNeu()},50)};
const istKlasse=g=>/^art:\s*klasse\s*$/mi.test(g.gruppeText||"");
function meineKlasse(){
  const gs=ordner.gruppen||[];const s=store.get("meine-klasse","");
  if(s==="-")return null;
  return gs.find(g=>g.id===s)||gs.find(istKlasse)||null;
}
/* Klassen aus LEB-online (leb-klassen.js merkt beim Öffnen von ILE PLUS bzw. Klassenbewertungen nur die Klassennamen) */
let lebKl=null;
function lebKlassen(){const l=lebKl||{};const ile=l.ile||[],kb=l.kb||[];const beide=ile.filter(k=>kb.includes(k));
  return [...new Set([...beide,...ile,...kb])]}
try{chrome.storage.local.get("saLebKlassen").then(v=>{lebKl=v.saLebKlassen||null;if(lebKl){hinweis();if(location.hash==="#einstellungen")abschnitt()}}).catch(()=>{})}catch{}  // ohne Helfer-Speicher: kein Vorschlag
const klasseAusId=id=>((String(id).match(/^(\d{1,2}[a-z])(?![a-z])/i)||[])[1]||"").toLowerCase();
const zweimal=(b,fn,frage)=>{let t=null;const alt=b.textContent;b.addEventListener("click",ev=>{
  if(!t){b.textContent=frage||"Wirklich? Nochmal klicken";b.classList.add("frage");t=setTimeout(()=>{t=null;b.textContent=alt;b.classList.remove("frage")},5000);return}
  clearTimeout(t);t=null;b.textContent=alt;b.classList.remove("frage");fn(ev)})};
// Meldung unten wie toast() der Startseite (ansicht.js hält ihre Funktionen privat)
function meldung(text,fehler){let t=$(".nm-toast");if(!t){t=document.createElement("div");t.className="nm-toast";t.setAttribute("role","status");document.body.appendChild(t)}
  t.textContent=text;t.classList.toggle("fehler",!!fehler);clearTimeout(t._z);t._z=setTimeout(()=>t.remove(),fehler?7000:3500)}
const geheZu_=h=>{if(window.saAnsicht&&saAnsicht.geheZu)saAnsicht.geheZu(h);else location.hash=h};
const gruppe_=(gid,r)=>{if(window.saAnsicht&&saAnsicht.gruppe)saAnsicht.gruppe(gid,r);else location.hash=`gruppe/${gid}/${r}`};

/* ---------- Hinweis auf „Heute“ ---------- */
function hinweis(){
  einrNeuBald();
  const box=$("#hinweise");if(!box)return;let h=$("#klasse-hw");
  const zeigen=location.hash!=="#einstellungen"&&ordner.zustand==="an"&&(ordner.gruppen||[]).length&&!meineKlasse()&&!store.get(HW_WEG,false);
  if(!zeigen){if(h)h.remove();return}
  if(h)return;
  h=document.createElement("div");h.id="klasse-hw";h.className="hw";
  const lk=lebKlassen();
  h.innerHTML=lk.length?`<span>In LEB-online (ILE PLUS) steht bei dir ${lk.length===1?"die Klasse "+esc(lk[0]):"die Klassen "+lk.map(esc).join(", ")}. Leg deine Klasse fest, dann laufen Fehlzeiten, Fehltage-Stopp und Konferenz über die ganze Klasse.</span>
    <button class="btn primary small" id="klasse-hw-los">Klasse festlegen</button>
    <button class="btn ghost small" id="klasse-hw-weg" title="Hinweis entfernen. „Meine Klasse“ findest du weiter unter ⚙.">Ich habe keine Klasse</button>`:`<span>Bist du Klassenleitung oder Tutor? Leg deine Klasse fest. Dann laufen Fehlzeiten, Fehltage-Stopp und Konferenz über die ganze Klasse, egal in welchem Fach du sie hast.</span>
    <button class="btn primary small" id="klasse-hw-los">Klasse festlegen</button>
    <button class="btn ghost small" id="klasse-hw-weg" title="Hinweis entfernen. „Meine Klasse“ findest du weiter unter ⚙.">Ich habe keine Klasse</button>`;
  box.appendChild(h);
  $("#klasse-hw-los").addEventListener("click",einstellungOeffnen);
  $("#klasse-hw-weg").addEventListener("click",()=>{store.set(HW_WEG,true);h.remove();meldung("Hinweis entfernt. „Meine Klasse“ kannst du jederzeit unter ⚙ festlegen.")});
}
function einstellungOeffnen(){
  geheZu_("einstellungen");
  setTimeout(()=>{const s=$("#einst-klasse-sec");if(s){s.scrollIntoView({block:"start",behavior:"smooth"});const f=s.querySelector("input,select,button");if(f)f.focus({preventScroll:true})}},120);
}

/* ---------- Abschnitt in ⚙ ---------- */
let anders=false;   // Formular trotz gewählter Klasse zeigen („Andere Klasse festlegen“)
function abschnitt(){
  const sec=$("#einst-klasse-sec");if(!sec)return;
  const kopf=`<h3>Meine Klasse</h3><p class="note">Bist du Klassenleitung oder Tutor, legst du hier deine Klasse fest. Sie bekommt eine eigene Liste ohne Fach. Fehlzeiten, Fehltage-Stopp und Konferenz laufen dann über die ganze Klasse.</p>`;
  if(ordner.zustand!=="an"){sec.innerHTML=kopf+`<p class="note">Dafür muss zuerst oben der Datenordner verbunden sein.</p>`;return}
  const mk=meineKlasse();
  if(mk&&!anders){
    const ks=mk.akten.map(a=>a.kuerzel).sort();
    sec.innerHTML=kopf+`<p><b>${esc(mk.id)}</b> · ${mk.akten.length} Kinder${ks.length?` · Kürzel ${esc(ks[0])} bis ${esc(ks[ks.length-1])}`:""}${istKlasse(mk)?"":` <span class="note">(Lerngruppe mit Fach, als Klasse gewählt)</span>`}</p>
      <div class="actions"><button class="btn primary small" id="mk-oeffnen">Klasse öffnen</button><button class="btn ghost small" id="mk-fz">Fehlzeiten der Klasse</button>
      <button class="btn ghost small" id="mk-anders">Andere Klasse festlegen</button><button class="btn ghost small" id="mk-weg" title="Die Lerngruppe und ihre Akten bleiben erhalten; sie gilt nur nicht mehr als deine Klasse.">Nicht mehr meine Klasse</button></div>`;
    $("#mk-oeffnen").addEventListener("click",()=>gruppe_(mk.id,"akten"));
    $("#mk-fz").addEventListener("click",()=>{store.set("fz-gruppe",mk.id);gruppe_(mk.id,"fehlzeiten")});
    $("#mk-anders").addEventListener("click",()=>{anders=true;abschnitt()});
    zweimal($("#mk-weg"),()=>{store.set("meine-klasse","-");abschnitt();hinweis();meldung(`${mk.id} gilt nicht mehr als deine Klasse. Akten und Liste bleiben erhalten.`)},"Wirklich? Nochmal klicken");
    return}
  const gs=ordner.gruppen||[];const sj=typeof schuljahrJetzt==="function"?schuljahrJetzt():"";
  const lk=lebKlassen();
  const vorschlag=lk[0]||(gs.map(g=>klasseAusId(g.id)).find(Boolean))||"";
  const quelleVor=g=>klasseAusId(g.id)&&klasseAusId(g.id)===vorschlag;
  const opt=gs.filter(g=>!istKlasse(g)).map(g=>`<option value="${esc(g.id)}"${quelleVor(g)?" selected":""}>${esc(g.id)} (${g.akten.length} Kinder)</option>`).join("");
  const schonDa=gs.filter(istKlasse);
  sec.innerHTML=kopf+`<div class="fields">
      <label style="flex:0 1 160px">Klasse<input id="mk-name" placeholder="z. B. 10d" value="${esc(vorschlag)}" maxlength="20"></label>
      <label style="flex:1 1 260px">Namen übernehmen aus<select id="mk-quelle"><option value="">keine, leere Liste anlegen</option>${opt}</select></label>
      <label style="flex:0 1 130px" id="mk-n-l">Anzahl Kinder<input id="mk-n" type="number" min="1" max="60" placeholder="z. B. 24"></label>
      <label style="flex:0 1 150px">Kürzel beginnen mit<input id="mk-pre" class="mono" maxlength="2" value="${esc(typeof praefixVorschlag==="function"?praefixVorschlag("K"):"K")}"></label>
    </div>
    <p class="note">${lk.length?`Aus LEB-online (ILE PLUS): ${lk.length>1?lk.map(k=>`<button class="btn ghost small" data-mk-leb="${esc(k)}">${esc(k)}</button>`).join(" "):`dort steht bei dir die Klasse <b>${esc(lk[0])}</b>.`}`:`Tipp: Öffne einmal ILE PLUS in LEB-online. Dann schlägt der Helfer hier deine Klasse vor.`}</p>
    <p class="note" id="mk-vorschau"></p><div class="guard" id="mk-guard" role="alert" hidden></div>
    <div class="actions"><button class="btn primary" id="mk-go">Klasse anlegen</button>
      ${anders?`<button class="btn ghost" id="mk-zurueck">Zurück</button>`:`<button class="btn ghost" id="mk-keine" title="Kein Hinweis mehr auf „Heute“.">Ich habe keine Klasse</button>`}</div>
    ${schonDa.length||gs.length?`<details class="mk-vorhanden"${schonDa.length?" open":""}><summary>Schon angelegt? Vorhandene Lerngruppe als Klasse nehmen</summary>
      <div class="fields"><label style="flex:1 1 260px">Lerngruppe<select id="mk-vorh">${gs.map(g=>`<option value="${esc(g.id)}"${istKlasse(g)?" selected":""}>${esc(g.id)} (${g.akten.length} Kinder)</option>`).join("")}</select></label></div>
      <div class="actions"><button class="btn ghost small" id="mk-vorh-ok">Als meine Klasse nehmen</button></div></details>`:""}
    <p class="note">Die Namen werden nur auf diesem Rechner aus der gewählten Kürzelliste kopiert. Die Klasse bekommt eigene Kürzel; die Akten deiner Fächer bleiben, wo sie sind.</p>`;
  const v=()=>({name:$("#mk-name").value.trim().toLowerCase().replace(/\s+/g,"-"),quelle:$("#mk-quelle").value,n:parseInt($("#mk-n").value,10),pre:$("#mk-pre").value.trim().toUpperCase()});
  const pruefe=()=>{
    const x=v();const q=gs.find(g=>g.id===x.quelle);if(q)x.n=q.akten.length;
    $("#mk-n-l").hidden=!!q;
    let w="";
    if(x.name&&!/^[a-z0-9äöü][a-z0-9äöü-]{1,30}$/.test(x.name))w="Klasse nur aus Kleinbuchstaben, Ziffern und Bindestrich, z. B. 10d.";
    else if(x.name&&gs.some(g=>g.id===x.name))w=`Eine Lerngruppe „${x.name}“ gibt es schon. Nimm sie unten als Klasse oder wähle einen anderen Namen, z. B. ${x.name}-klasse.`;
    else if(x.pre&&!/^[A-ZÄÖÜ]{1,2}$/.test(x.pre))w="Kürzel-Anfang: ein oder zwei Buchstaben.";
    else if(x.pre&&typeof belegtePraefixe==="function"&&belegtePraefixe().has(x.pre))w=`Kürzel mit ${x.pre} gibt es schon in einer anderen Lerngruppe. Bitte einen anderen Buchstaben wählen.`;
    $("#mk-guard").hidden=!w;$("#mk-guard").textContent=w;
    const ok=!w&&x.name&&x.pre&&x.n>0&&x.n<=60;
    $("#mk-go").disabled=!ok;
    $("#mk-vorschau").textContent=ok?`Legt an: Klasse ${x.name} mit ${x.n} Akten (${x.pre}01 bis ${x.pre}${String(x.n).padStart(2,"0")})${q?`, Namen aus ${q.id}`:", Namen trägst du danach ein"}.`:"";
  };
  sec.querySelectorAll("#mk-name,#mk-quelle,#mk-n,#mk-pre").forEach(i=>i.addEventListener("input",pruefe));
  sec.querySelectorAll("[data-mk-leb]").forEach(b=>b.addEventListener("click",()=>{const k=b.dataset.mkLeb;$("#mk-name").value=k;
    const q=gs.find(g=>!istKlasse(g)&&klasseAusId(g.id)===k);if(q)$("#mk-quelle").value=q.id;pruefe()}));
  pruefe();
  if($("#mk-zurueck"))$("#mk-zurueck").addEventListener("click",()=>{anders=false;abschnitt()});
  if($("#mk-keine"))$("#mk-keine").addEventListener("click",()=>{store.set(HW_WEG,true);hinweis();meldung("Gemerkt: keine eigene Klasse. Du kannst sie hier jederzeit festlegen.")});
  if($("#mk-vorh-ok"))$("#mk-vorh-ok").addEventListener("click",()=>{const id=$("#mk-vorh").value;if(!id)return;store.set("meine-klasse",id);anders=false;abschnitt();hinweis();meldung(`${id} ist jetzt deine Klasse.`)});
  $("#mk-go").addEventListener("click",async()=>{
    const x=v();const q=gs.find(g=>g.id===x.quelle);if(q)x.n=q.akten.length;
    $("#mk-go").disabled=true;$("#mk-vorschau").textContent="Lege an …";
    try{await anlegen(x,q,sj);anders=false;abschnitt();hinweis();meldung(`Klasse ${x.name} angelegt${q?`, Namen aus ${q.id} übernommen`:""}.`)}
    catch(e){$("#mk-guard").hidden=false;$("#mk-guard").textContent=`Die Klasse wurde nicht angelegt. ${(e&&e.message)||""} Deine anderen Lerngruppen sind nicht betroffen. Bitte prüfe, ob der Datenordner erreichbar ist, und versuche es noch einmal.`;$("#mk-go").disabled=false;$("#mk-vorschau").textContent=""}
  });
}
async function anlegen(x,q,sj){
  const root=await schreibRecht(),sd=await sdSchreib();
  const lg=await sd.getDirectoryHandle("lerngruppen",{create:true});
  if(await existiert(lg,x.name))throw new Error("Diese Lerngruppe gibt es schon.");
  // Namen der Quelle in Kürzel-Reihenfolge (nur lokal gelesen)
  let namen=[];
  if(q){const m=await namenLesen(q.id);namen=q.akten.map(a=>a.kuerzel).sort((a,b)=>a.localeCompare(b,"de",{numeric:true})).map(k=>m[k]||{vor:"",nach:""});
    if(!namen.some(n=>n.vor||n.nach))throw new Error(`In der Kürzelliste von ${q.id} stehen keine Namen.`)}
  const ks=Array.from({length:x.n},(_,i)=>x.pre+String(i+1).padStart(2,"0"));
  const ld=loeschDatum(sj);const jg=(x.name.match(/^(\d{1,2})/)||[])[1]||"";
  const gd=await lg.getDirectoryHandle(x.name,{create:true});
  await schreibe(gd,"gruppe.md",`---\nlerngruppe: ${x.name}\nart: klasse\nfach: Klassenleitung\njahrgang: ${jg}\nkurs: Klasse ${x.name}\nschuljahr: ${sj}\nanzahl: ${x.n}\nkuerzel: [${ks.join(", ")}]\nangelegt: ${heuteISO()}\nloeschen_ab: ${ld}\n---\n## Leistungen\n## Schwerpunkte\n## Unterricht\n## Termine\n`);
  for(const k of ks)await schreibe(gd,k+".md",kindAkte(k,x.name,sj,ld));
  const kl=await klOrdner(sd,{create:true});
  const zelle=v=>{v=String(v||"");return /[";\r\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const csv="﻿Vorname;Nachname;Kürzel;Schüler-Code\r\n"+ks.map((k,i)=>`${zelle((namen[i]||{}).vor)};${zelle((namen[i]||{}).nach)};${k};`).join("\r\n")+"\r\n";
  if(!(await existiert(kl,`Kuerzelliste-${x.name}.csv`)))await schreibe(kl,`Kuerzelliste-${x.name}.csv`,csv);
  store.set("meine-klasse",x.name);
  await ordnerLesen(root);renderOrdner();
}

/* ---------- Einhängen ---------- */
// ⚙ wird von ansicht.js (renderEinst) neu gefüllt; danach den eigenen Abschnitt zeichnen
const einstD=$("#einst-daten");if(einstD)new MutationObserver(()=>{try{abschnitt()}catch(e){console.warn("Meine Klasse:",e)}}).observe(einstD,{childList:true});
if(typeof renderOrdner==="function"){const alt=renderOrdner;renderOrdner=function(){const r=alt.apply(this,arguments);setTimeout(()=>{try{hinweis()}catch(e){console.warn("Meine Klasse:",e)}},0);return r}}
/* Punkt in „Einrichtung auf diesem PC“ (ganz am Anfang beim Einrichten gefragt) */
window.saKlassePunkte=()=>{
  if(ordner.zustand!=="an"||!(ordner.gruppen||[]).length)return [];
  const mk=meineKlasse(),keine=store.get(HW_WEG,false)||store.get("meine-klasse","")==="-";
  return [{id:"klasse",pflicht:false,ok:!!mk||keine,titel:"Eigene Klasse (Klassenleitung oder Tutor)",
    hilfe:mk?`Deine Klasse: ${mk.id} mit ${mk.akten.length} Kindern.`:!keine&&lebKlassen().length?`In LEB-online (ILE PLUS) steht bei dir ${lebKlassen().length===1?"die Klasse":"die Klassen"} ${lebKlassen().join(", ")}. Leg deine Klasse fest.`:keine?"Keine eigene Klasse. Du kannst sie unten unter „Meine Klasse“ jederzeit festlegen.":"Hast du eine eigene Klasse? Dann leg sie fest, damit Fehlzeiten, Fehltage-Stopp und Konferenz über die ganze Klasse laufen.",
    knopf:mk||keine?null:["Klasse festlegen",einstellungOeffnen]}];
};
const einrNeu=()=>{try{if(typeof renderEinrichtung==="function")renderEinrichtung()}catch(e){console.warn("Meine Klasse:",e)}};
setTimeout(hinweis,0);window.addEventListener("hashchange",()=>setTimeout(hinweis,0));
window.saKlasse={meine:meineKlasse,istKlasse,oeffnen:einstellungOeffnen,_test:{abschnitt,hinweis}};
})();
