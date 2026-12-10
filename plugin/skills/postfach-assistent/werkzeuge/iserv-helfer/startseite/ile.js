/* Schulassistenz-Startseite · ILE PLUS vormerken (ab Helfer 0.56)
   Einträge der Live-Beobachtung (oder frei geschriebene) werden für ein ILE-PLUS-Formular in LEB-online vorgemerkt.
   Die Merkliste liegt nur in diesem Browser (chrome.storage.local saLebIle), nur mit Kürzeln. Der Helfer-Kasten in
   LEB-online (leb-zusatz.js, ILE PLUS › Anlegen) füllt daraus das Formular vor; speichern tut die Lehrkraft selbst. */
const ILE_FORMEN={
  a:{titel:"Aktennotiz",kurz:"Aktennotiz",info:"Kurzer Vermerk mit Titel, Datum und Priorität, zum Beispiel ein Vorfall, eine Absprache oder ein Anruf.",felder:{ausgangslage:"Vermerk"}},
  f:{titel:"Fördermaßnahme",kurz:"Förderung",info:"Geplante Förderung oder Forderung zu einem Fach, zum Arbeits- oder Sozialverhalten: Förderbereich, Maßnahme, Ziel, Zuständigkeit, Beginn und Ende, später die Überprüfung.",felder:{ausgangslage:"Vorrangiger Förderbereich (was beobachtet wurde)",massnahme:"Maßnahme",foerder_forderziel:"Förder-/Forderziel",zustaendigkeit:"Zuständigkeit",ergebnis:"Ergebnis der Überprüfung"}},
  i:{titel:"ILE (Lernentwicklung)",kurz:"Lernentwicklung",info:"Individuelle Lernentwicklung je Fach, vier Überprüfungen im Jahr (zwei je Halbjahr): ein Text, wie sich das Kind im Fach entwickelt.",felder:{leb_bemerkung:"Lernentwicklung"}},
  d:{titel:"ILE Details",kurz:"Details",info:"Grunddaten zum Kind für das Schuljahr: Forderangebote, besonderes Engagement, Förderbedarf bzw. Lerneinschränkung mit Attestdatum, beteiligte Fachkräfte.",felder:{engagement:"Besonderes Engagement",forderangebote:"Teilnahme an Forderangeboten",lerneinschraenkung_text:"Förderbedarf bzw. Lerneinschränkung",fachkraefte:"Schulische/außerschulische Fachkräfte"}},
  t:{titel:"Tutorengespräch",kurz:"Tutor",info:"Gespräch der Tutorin oder des Tutors mit dem Kind (und den Eltern): Einladung, Kontakt, Anwesende, Gesprächsthemen, was sich das Kind vornimmt, Gesprächsdatum.",felder:{gespraechsthemen:"Mögliche Gesprächsthemen",zielsetzung:"Vorhaben des Kindes",anwesende:"Anwesende"}},
  n:{titel:"Nachteilsausgleich",kurz:"NTA",info:"Hilfen bei festgestellter Lerneinschränkung (zum Beispiel mehr Zeit), mit Datum des Nachweises und einer Konkretisierung je Hilfestellung. Die Nummer der Hilfestellung wählst du in LEB selbst.",felder:{"konkretisierung[1]":"Konkretisierung"}},
};
// Löschen erst nach zweitem Klick (Checkliste Punkt 5)
const ileZweimal=(b,fn,frage)=>{let t=null;const alt=b.textContent;b.addEventListener("click",ev=>{if(!t){b.textContent=frage||"Wirklich? Nochmal klicken";b.classList.add("frage");t=setTimeout(()=>{t=null;b.textContent=alt;b.classList.remove("frage")},5000);return}clearTimeout(t);t=null;b.textContent=alt;b.classList.remove("frage");fn(ev)})};
/* Schalter (Paul, 10.12.: ILE PLUS ist noch in der Testphase): alles rund um ILE PLUS lässt sich ab- und anschalten.
   Startseite: store "ile-an"; LEB-online (leb-zusatz.js) liest chrome.storage.local saIleAn. Anfangs aus (Checkliste Punkt 23). */
function ileAn(){return store.get("ile-an",false)===true}
function ileSchalten(an){store.set("ile-an",!!an);try{chrome.storage.local.set({saIleAn:!!an})}catch(e){/* nur ohne Erweiterung (Prüfseite) */}}
function ileSchalterZeigen(){const k=$("#ile-einst");if(!k)return;
  k.innerHTML=`<h3>ILE PLUS (Testphase)</h3><p class="note">Schaltet alles rund um ILE PLUS in LEB-online an oder aus: „→ ILE“ und „ILE+“ in der Live-Beobachtung und bei den Akten, die Spalte „→ ILE PLUS“ bei der Freigabe und die Kästen auf den ILE-PLUS-Seiten in LEB-online. Vorgemerktes bleibt erhalten, wenn du ausschaltest.</p>
  <label class="wu-schalter"><input type="checkbox" id="ile-an"${ileAn()?" checked":""}><span><b>ILE PLUS im Helfer</b><br><span class="note">${ileAn()?"An. Ausschalten blendet alles wieder aus.":"Aus. Anschalten zeigt die ILE-PLUS-Knöpfe; in LEB-online wirkt es beim nächsten Laden der Seite."}</span></span></label>`;
  k.querySelector("#ile-an").addEventListener("change",e=>{ileSchalten(e.target.checked);ileSchalterZeigen();
    try{if(typeof R!=="undefined"&&R&&!$("#raster").hidden)rasterZeichnen()}catch(x){/* Live-Beobachtung zeichnet beim nächsten Öffnen neu */}
    toast(e.target.checked?"ILE PLUS ist an.":"ILE PLUS ist aus. Vorgemerktes bleibt erhalten.")})}
// Gleichstand mit LEB-online herstellen (falls der Schalter auf einem anderen Weg gesetzt wurde)
try{chrome.storage.local.set({saIleAn:ileAn()})}catch(e){/* Prüfseite ohne Erweiterung */}
document.addEventListener("DOMContentLoaded",ileSchalterZeigen);setTimeout(ileSchalterZeigen,0);
const ILE_AUS_LIVE=["a","f","i","d","t"];          // Nachteilsausgleich nicht aus Unterrichtsbeobachtung
// Vorschlag, wenn in der Live-Beobachtung „→ ILE“ angetippt wird; im Freigabe-Schritt änderbar
function ileVorschlag(e){if(e.kat==="!"||e.kat==="N")return "a";if((e.kat==="AV"||e.kat==="SV")&&e.st==="-")return "f";if(e.kat==="AV"||e.kat==="SV"||e.kat==="*")return "d";if(e.kat==="MM")return "i";return ""}
/* Vorschlag mit Grund für die Freigabe, ohne KI (ab 0.56). Der Helfer entscheidet nichts selbst; ein Klick übernimmt.
   Gesamtbild statt Einzelregel: Für jedes Kind werden alle Signale aus Akte und heutiger Stunde gewichtet (neuere zählen mehr,
   Halbwertszeit 3 Wochen) und je Formular zu Punkten verrechnet. Vorgeschlagen wird nur ein deutlich führendes Formular.
   Dazu lernt der Helfer aus den eigenen Entscheidungen (übernommen, geändert, verworfen), nur in diesem Browser (store ile-lernen). */
const ILE_THEMEN=[
  ["foerderbedarf",/attest|diagnose|\blrs\b|legasthen|dyskalkul|förderbedarf|foerderbedarf|nachteilsausgleich|\bad[hs]{1,2}\b|autis|sehbehind|hörbehind/i,"Hinweis auf Förderbedarf"],
  ["kontakt",/eltern|mutter|vater|telefon|anruf|angerufen|mail an|absprache|vereinbar|elterngespräch|schulleitung|beratungslehr|sozialarbeit|jugendamt/i,"Absprache oder Kontakt"],
  ["vorfall",/stört|wirft|beleidig|schlägt|schubst|tritt|verlässt|handy|respektlos|verweigert|droht|mobb|schwänz|lügt|zerstört|beschädigt/i,"Vorfall"],
  ["tutor",/tutor|gesprächsthema|gespraechsthema|ansprechen|nachfragen wie es/i,"Thema fürs Gespräch"],
  ["engagement",/\bag\b|wettbewerb|schülerfirma|schuelerfirma|streitschlicht|schülervertret|sanitäter|klassensprecher|hilft|unterstützt|organisiert|übernimmt verantwortung|pate/i,"Engagement"],
];
const ILE_STICHWORTE=ILE_THEMEN;   // ältere Bezeichnung
function ileThemen(t){return ILE_THEMEN.filter(([,re])=>re.test(String(t||""))).map(([n])=>n)}
// Akte-Zeile → {d, kat, st, text}
function ileAkteZeilen(akteText){const out=[];for(const z of String(akteText||"").split("\n")){const m=z.match(/^\s*-\s*(\d{4}-\d{2}-\d{2})\s*\|\s*Beobachtung\s*\|\s*([^|]*)/);if(!m)continue;const w=m[2];let kat="",st="";
  let x;if((x=w.match(/^(AV|SV)\s*([+\-−])/)))[kat,st]=[x[1],x[2]==="+"?"+":"-"];else if((x=w.match(/^MM\s*(?:Note\s*)?([^\s:(]+)/))){kat="MM";st=x[1]}
  else if(/^Auffälligkeit/.test(w))kat="!";else if(/^Stärke/.test(w))kat="*";else if(/^Notiz/.test(w))kat="N";else if(/^Anwesenheit/.test(w)){kat="A";st=/spät/.test(w)?"spät":"fehlt"}else continue;
  out.push({d:m[1],kat,st,text:w.replace(/^[^:]*:\s*/,"")})}return out}
const ileMMwert=st=>{const s=String(st||"");if(/^\+\+$/.test(s))return 2;if(/^\+$/.test(s))return 1;if(/^o$/.test(s))return 0;if(/^-$/.test(s))return -1;if(/^--$/.test(s))return -2;const n=parseFloat(s.replace(",","."));if(isNaN(n))return 0;return n<=6?(3.5-n)/1.25:(n-7.5)/3.75};
const ileMerkmal=e=>`${e.kat}${e.kat==="AV"||e.kat==="SV"?e.st:""}${ileThemen(e.text).map(t=>"#"+t).join("")}`;
function ileEmpfehlung(e,akteText,heute,alle){
  if(!ileGeeignet(e))return null;
  heute=heute||new Date().toISOString().slice(0,10);
  const tage=d=>Math.max(0,(new Date(heute+"T12:00")-new Date(d+"T12:00"))/864e5);
  const gew=d=>Math.pow(0.5,tage(d)/21);
  const H=[...ileAkteZeilen(akteText).filter(x=>x.d<heute&&tage(x.d)<=120),...(alle||[]).filter(x=>x.k===e.k).map(x=>({d:heute,kat:x.kat,st:x.st,text:x.text||""}))];
  const P={a:0,f:0,i:0,d:0,t:0},G={a:[],f:[],i:[],d:[],t:[]};let feldD="engagement",forder=false;
  const dazu=(f,n,g)=>{if(n<=0)return;P[f]+=n;if(g)G[f].push(g)};
  const th=ileThemen(e.text);
  // 1 der Eintrag selbst
  if(e.kat==="!")dazu("a",2.2,"Auffälligkeit („!“)");
  if(th.includes("kontakt"))dazu("a",3,"Absprache/Kontakt");
  if(th.includes("vorfall"))dazu("a",1.2,"Vorfall beschrieben");
  if(th.includes("foerderbedarf")){dazu("d",4,"Hinweis auf Förderbedarf");feldD="lerneinschraenkung_text"}
  if(th.includes("tutor"))dazu("t",3,"Thema fürs Tutorengespräch");
  if(th.includes("engagement")&&(e.kat==="*"||e.kat==="N"||(e.kat==="SV"&&e.st==="+"))){
    // mehrere klare Engagement-Signale in einem Eintrag (z. B. „Wettbewerb … organisiert … hilft“) zählen mehr
    const n=new Set((String(e.text||"").toLowerCase().match(new RegExp(ILE_THEMEN.find(x=>x[0]==="engagement")[1].source,"gi"))||[])).size;
    dazu("d",n>=2?2.5+0.25*Math.min(2,n-2):1.5,n>=2?"Engagement (mehrere Hinweise im Text)":"Engagement")}
  // 2 Verlauf: negative und positive Signale über die Wochen
  const neg=x=>(x.kat==="AV"||x.kat==="SV")&&x.st==="-"||x.kat==="!"||(x.kat==="MM"&&ileMMwert(x.st)<=-1);
  const pos=x=>(x.kat==="AV"||x.kat==="SV")&&x.st==="+"||x.kat==="*"||(x.kat==="MM"&&ileMMwert(x.st)>=1.5);
  const sNeg=H.filter(neg).reduce((s,x)=>s+gew(x.d),0),sPos=H.filter(pos).reduce((s,x)=>s+gew(x.d),0);
  const wochen=l=>new Set(l.map(x=>Math.floor(tage(x.d)/7))).size;
  const negL=H.filter(neg),posL=H.filter(pos);
  const jung=negL.filter(x=>tage(x.d)<=14).length,alt=negL.filter(x=>tage(x.d)>14&&tage(x.d)<=28).length;
  if(neg(e)&&sNeg>=2.2&&wochen(negL)>=2){dazu("f",sNeg,`${negL.length} schwierige Einträge über ${wochen(negL)} Wochen`);if(jung>alt+1)dazu("f",0.6,"zuletzt häufiger")}
  if(pos(e)&&sPos>=3&&wochen(posL)>=2){if(sPos>=4&&posL.filter(x=>x.kat==="MM"||x.kat==="AV").length>=3){forder=true;dazu("f",sPos-1,`${posL.length} starke Einträge, Forderung prüfen`)}else dazu("d",sPos-1.5,`${posL.length} positive Einträge über ${wochen(posL)} Wochen`)}
  // 3 Mischung: Fehlen/Verspätung + Schwierigkeiten → Tutorengespräch
  const abw=H.filter(x=>x.kat==="A"&&tage(x.d)<=28).length;
  if((neg(e)||e.kat==="N")&&abw>=3&&negL.filter(x=>tage(x.d)<=28).length>=2)dazu("t",1.5+0.3*abw,`${abw}× gefehlt/zu spät in 4 Wochen und Schwierigkeiten`);
  // 4 Mitarbeit am Quartalsende → ILE (Lernentwicklung), einmal je Kind
  if(e.kat==="MM"){const q=["10-31","01-31","04-30","07-31"].map(md=>{const y=+heute.slice(0,4);const c=`${md<"08"?y+(heute.slice(5)>md&&md<"08"?1:0):y}-${md}`;return c}).map(c=>tage(heute)-tage(c));
    const bisEnde=Math.min(...q.filter(x=>x>=0).concat([99]));const mm=H.filter(x=>x.kat==="MM");
    const erstes=(alle||[]).find(x=>x.k===e.k&&x.kat==="MM")===e;
    if(erstes&&bisEnde<=14&&mm.length>=4){const a=mm.slice(0,Math.floor(mm.length/2)),b=mm.slice(Math.floor(mm.length/2));const tr=(b.reduce((s,x)=>s+ileMMwert(x.st),0)/b.length)-(a.reduce((s,x)=>s+ileMMwert(x.st),0)/a.length);
      dazu("i",2.4+Math.min(1,Math.abs(tr)),`Quartalsende in ${Math.round(bisEnde)} Tagen, ${mm.length} Mitarbeitseinträge${Math.abs(tr)>=0.5?(tr>0?", steigend":", fallend"):""}`)}}
  // 5 aus eigenen Entscheidungen lernen
  const L=(store.get("ile-lernen",{})||{})[ileMerkmal(e)];
  if(L){const n=Object.values(L).reduce((s,x)=>s+x,0);for(const f of Object.keys(P))if(L[f])dazu(f,3*L[f]/(n+2),`so hast du es ${L[f]}× gemacht`);const nein=L["-"]||0;if(nein)for(const f of Object.keys(P))P[f]*=1-0.6*nein/(n+2)}
  const rang=Object.entries(P).sort((x,y)=>y[1]-x[1]);const [best,p1]=rang[0],p2=rang[1][1];
  if(p1<2.5||p1<1.4*p2)return null;
  const feld=best==="d"?feldD:Object.keys(ILE_FORMEN[best].felder)[0];
  return {form:best,feld,grund:G[best].slice(0,3).join(", ")+(forder&&best==="f"?" (Forderbedarf)":""),punkte:Math.round(p1*10)/10};
}
// Nach der Freigabe: Entscheidungen merken (je Merkmal: welches Formular oder „-“ für nicht nach ILE)
function ileLernen(eintraege){const L=store.get("ile-lernen",{})||{};for(const e of eintraege){if(!ileGeeignet(e))continue;const vorgeschlagen=e.ileVorschlag||"";const wahl=e.ile||"";
  if(!wahl&&!vorgeschlagen&&!e.ileNein)continue;const k=ileMerkmal(e);L[k]=L[k]||{};const z=wahl||"-";L[k][z]=Math.min(50,(L[k][z]||0)+1)}store.set("ile-lernen",L)}
const ileGeeignet=e=>e&&e.kat!=="A"&&e.kat!=="NO";
const ileTitel=f=>(ILE_FORMEN[f]||{}).titel||"";
function ileHilfeHTML(nur){return `<details class="ile-hilfe"><summary>ⓘ Was steckt hinter den ILE-PLUS-Formularen?</summary><dl>${Object.entries(ILE_FORMEN).filter(([f])=>!nur||nur.includes(f)).map(([f,x])=>`<dt>${esc(x.titel)}</dt><dd>${esc(x.info)}</dd>`).join("")}</dl><p class="note">Der Helfer füllt das Formular in LEB-online nur vor (ILE PLUS › Klassen › Kind › Anlegen). Speichern tust du dort selbst.</p></details>`}
function ileFormOptionen(wahl,nur){return Object.entries(ILE_FORMEN).filter(([f])=>!nur||nur.includes(f)).map(([f,x])=>`<option value="${f}" title="${esc(x.info)}"${f===wahl?" selected":""}>${esc(x.titel)}</option>`).join("")}

/* Merkliste */
async function ileListe(){try{const v=(await chrome.storage.local.get("saLebIle")).saLebIle;return Array.isArray(v&&v.eintraege)?v.eintraege:[]}catch(e){return []}}
async function ileSpeichern(l){await chrome.storage.local.set({saLebIle:{stand:Date.now(),eintraege:l}})}
async function ileDazu(neu){const l=await ileListe();for(const x of neu)l.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),status:"offen",angelegt:Date.now(),...x});await ileSpeichern(l);return l}
function ileZaehlen(l){const z={};l.filter(x=>x.status!=="erledigt").forEach(x=>z[x.form]=(z[x.form]||0)+1);return Object.entries(z).map(([f,n])=>`${ILE_FORMEN[f]?ILE_FORMEN[f].titel:f} ${n}`).join(", ")}

/* Freies Vormerken ohne Beobachtung: kleines Fenster (Esc schließt, Zurück oben rechts) */
async function ileDialog(gid,k,fach){
  const alt=document.getElementById("ile-dlg");if(alt)alt.remove();
  const kinder=((ordner.gruppen.find(g=>g.id===gid)||{}).akten||[]).map(a=>a.kuerzel);
  const merk=store.get("ile-letzte",{form:"a",feld:""});
  let form=ILE_FORMEN[merk.form]?merk.form:"a",feld="",kind=k||kinder[0]||"",meldung="",art="ok";
  const entwurfKey="ile-entwurf";const entwurf=store.get(entwurfKey,null);
  let text=entwurf&&entwurf.k===kind&&entwurf.gid===gid?entwurf.text:"";
  const d=document.createElement("div");d.id="ile-dlg";d.className="ile-dlg-hg";d.setAttribute("role","dialog");d.setAttribute("aria-modal","true");d.setAttribute("aria-labelledby","ile-dlg-t");
  document.body.appendChild(d);const fokusVorher=document.activeElement;
  const zu=()=>{if(text.trim()&&d.dataset.sicher!=="1"){d.dataset.sicher="1";meldung="Der Text ist noch nicht vorgemerkt. Nochmal schließen verwirft ihn nicht, er bleibt als Entwurf gesichert.";art="warn";zeichnen();return}
    d.remove();document.removeEventListener("keydown",esc_);if(fokusVorher&&fokusVorher.focus)fokusVorher.focus()};
  const esc_=ev=>{if(ev.key==="Escape"){ev.preventDefault();zu()}};document.addEventListener("keydown",esc_);
  async function zeichnen(){
    const fx=ILE_FORMEN[form];if(!fx.felder[feld])feld=merk.form===form&&fx.felder[merk.feld]?merk.feld:Object.keys(fx.felder)[0];
    const l=(await ileListe()).filter(x=>x.k===kind&&x.gid===gid&&x.status!=="erledigt");
    d.innerHTML=`<div class="ile-dlg"><div class="r-kopf"><h2 id="ile-dlg-t">Für ILE PLUS vormerken</h2><span class="uhr">${esc(gid)}${fach?" · "+esc(fach):""}</span><span class="sp"></span><button class="btn ghost small" id="ile-zu" title="Schließen (Esc)">Zurück</button></div>
      <p class="note">Was du hier schreibst, kommt nicht in die Akte, sondern in die Merkliste für LEB-online. Dort füllt der Helfer das gewählte Formular vor, du speicherst selbst. Nur Kürzel, keine Namen.</p>
      <div class="ile-raster">
        <label><span>Kind</span><select id="ile-k">${kinder.map(x=>`<option${x===kind?" selected":""}>${esc(x)}</option>`).join("")}</select></label>
        <label><span>Formular <span class="ile-i" title="${esc(fx.info)}" aria-hidden="true">ⓘ</span></span><select id="ile-f" aria-describedby="ile-f-info">${ileFormOptionen(form)}</select></label>
        <label><span>Feld</span><select id="ile-feld">${Object.entries(fx.felder).map(([n,t])=>`<option value="${esc(n)}"${n===feld?" selected":""}>${esc(t)}</option>`).join("")}</select></label>
        <label><span>Datum</span><input type="date" id="ile-d" value="${heuteISO()}"></label>
      </div>
      <p class="ile-info" id="ile-f-info">${esc(fx.info)}</p>
      <label class="ile-text"><span>Text</span><textarea id="ile-text" rows="4" placeholder="z. B. Absprache mit den Eltern am Telefon: …">${esc(text)}</textarea></label>
      ${form==="a"?`<label class="c"><input type="checkbox" id="ile-prio"> Priorität „Hoch“</label>`:""}
      <div class="actions"><button class="btn primary" id="ile-ok">Vormerken</button><span class="toast ${art==="warn"?"warn":""}" role="status" id="ile-st">${esc(meldung)}</span></div>
      <div class="ile-merk-kopf"><h3>Schon vorgemerkt für ${esc(kind)} (${l.length})</h3>${l.length?`<button class="btn ghost small" id="ile-leb" title="Schaltet den angemeldeten LEB-Tab auf ILE PLUS von ${esc(kind)}">In LEB-online öffnen</button>`:""}</div>
      ${l.length?`<ul class="ile-merk">${l.map(x=>`<li><span class="ile-tag">${esc(ileTitel(x.form))}</span> ${esc(datumDE(x.datum))}${x.status==="gefuellt"?` <span class="ile-ok" title="Schon einmal ins Formular gefüllt">✓ gefüllt</span>`:""}<br><span>${esc(x.text||x.was||"")}</span> <button class="btn ghost small" data-weg="${esc(x.id)}" aria-label="Vormerkung löschen">✕ Löschen</button></li>`).join("")}</ul>`:`<p class="note">Noch nichts. Schreib oben einen Text oder tippe in der Live-Beobachtung bei einem Eintrag auf „→ ILE“.</p>`}
      ${ileHilfeHTML()}</div>`;
    meldung="";art="ok";d.dataset.sicher="";
    const $d=s=>d.querySelector(s);
    $d("#ile-zu").addEventListener("click",zu);
    $d("#ile-k").addEventListener("change",e=>{kind=e.target.value;zeichnen()});
    $d("#ile-f").addEventListener("change",e=>{form=e.target.value;feld="";zeichnen()});
    $d("#ile-feld").addEventListener("change",e=>{feld=e.target.value});
    $d("#ile-text").addEventListener("input",e=>{text=e.target.value;store.set(entwurfKey,{gid,k:kind,text})});
    $d("#ile-ok").addEventListener("click",async()=>{
      const t=text.replace(/\s+/g," ").trim();if(!t){meldung="Bitte erst einen Text schreiben.";art="warn";return zeichnen()}
      let p="";try{p=notizPruefen(t,await namenLesen(gid).catch(()=>null))}catch(e){p="Die Namensprüfung ging nicht. Bitte nochmal auf „Vormerken“ klicken; der Text bleibt stehen."}if(p){meldung=p;art="warn";return zeichnen()}
      try{await ileDazu([{k:kind,gid,fach:fach||"",form,feld,datum:$d("#ile-d").value||heuteISO(),was:"Eintrag",text:t,prio:!!($d("#ile-prio")&&$d("#ile-prio").checked),quelle:"frei"}]);
        store.set("ile-letzte",{form,feld});store.set(entwurfKey,null);text="";meldung=`Vorgemerkt: ${ILE_FORMEN[form].titel} für ${kind} (${hhmm(new Date())}).`}
      catch(e){meldung="Vormerken ging nicht. Bitte nochmal versuchen; der Text bleibt stehen.";art="warn"}
      zeichnen()});
    if($d("#ile-leb"))$d("#ile-leb").addEventListener("click",()=>ileLebOeffnen(kind,(t,f)=>{const s=$d("#ile-st");s.textContent=t;s.classList.toggle("warn",!!f)}));
    d.querySelectorAll("[data-weg]").forEach(b=>ileZweimal(b,async()=>{try{await ileSpeichern((await ileListe()).filter(x=>x.id!==b.dataset.weg));meldung="Gelöscht."}catch(e){meldung="Löschen ging nicht.";art="warn"}zeichnen()},"Wirklich löschen?"));
    const t=$d("#ile-text");if(t&&document.activeElement!==t&&!d.dataset.f){d.dataset.f="1";t.focus()}
  }
  d.addEventListener("click",ev=>{if(ev.target===d)zu()});
  await zeichnen();
}
window.saIleDialog=ileDialog;

/* Intelligente Zuordnung mit Claude (ab 0.56): Auftrag mit den Einträgen der Stunde und den letzten Akten-Einträgen der Kinder
   (nur Kürzel). Claude antwortet je Eintrag mit Formular, Feld, sachlichem Text und Grund; die Antwort wird in der Freigabe eingefügt. */
function ileClaudeAuftrag(eintraege,gid,fach,datum,akteVon){
  const nr=[];eintraege.forEach((e,i)=>{if(ileGeeignet(e))nr.push(`${i+1} | ${e.k} | ${wasAkte(e)}${e.text?" | "+e.text.replace(/\|/g,"/"):""}`)});
  const kinder=[...new Set(eintraege.filter(ileGeeignet).map(e=>e.k))];
  const akte=kinder.map(k=>{const z=String(akteVon(k)||"").split("\n").filter(x=>/^\s*-\s*\d{4}-\d{2}-\d{2}/.test(x)).slice(-15).map(x=>"  "+x.replace(/\s*\|\s*Quelle:[^|]*\|\s*\S+\s*$/,"").replace(/^\s*-\s*/,""));return z.length?`${k}:\n${z.join("\n")}`:`${k}: (noch nichts)`}).join("\n");
  const formen=ILE_AUS_LIVE.map(f=>`- ${ILE_FORMEN[f].titel}: ${ILE_FORMEN[f].info} Felder: ${Object.values(ILE_FORMEN[f].felder).join("; ")}`).join("\n");
  return `Ordne die Beobachtungen meiner Stunde (${gid}${fach?", "+fach:""}, ${datumDE(datum)}) den ILE-PLUS-Formularen in LEB-online zu. Nur Kürzel, keine Namen.

Die meisten Einträge gehören NICHT nach ILE PLUS. Schlag nur vor, was dort wirklich hingehört: Vorfälle und Absprachen, die man festhalten muss, Muster über mehrere Wochen (dann Fördermaßnahme oder Forderung), Hinweise auf Förderbedarf, besonderes Engagement, Themen fürs Tutorengespräch, Lernentwicklung im Fach. Sieh dir dafür auch die Akte an (Häufungen, Entwicklung, schon Vorhandenes). Formuliere den Text sachlich und beobachtbar, ohne Deutungen oder Diagnosen, so dass ich ihn in LEB übernehmen kann. Kürzel bleiben Kürzel.

ILE-PLUS-Formulare:
${formen}

Einträge der Stunde (Nr | Kürzel | Was | Situation):
${nr.join("\n")||"(keine)"}

Letzte Einträge aus den Akten:
${akte||"(keine)"}

Antworte am Ende mit einem Codeblock, genau eine Zeile je Nr:
Nr | Formular: Aktennotiz, Fördermaßnahme, ILE, ILE Details, Tutorengespräch oder – | Feld: … | Text: … | Grund: …`}
function ileClaudeLesen(text){
  const aus={};const fm={aktennotiz:"a",fördermaßnahme:"f",foerdermassnahme:"f",fördermassnahme:"f",förderung:"f",ile:"i",lernentwicklung:"i","ile (lernentwicklung)":"i","ile details":"d",details:"d",tutorengespräch:"t",tutorengespraech:"t",nachteilsausgleich:"n"};
  for(const roh of String(text||"").split(/\r?\n/)){const z=roh.replace(/^\s*[-*•]\s*/,"").trim();const m=z.match(/^(\d{1,3})\s*\|(.*)$/);if(!m)continue;
    const e={};for(const t of m[2].split("|")){const p=t.match(/^\s*([^:]{2,20}):\s*([\s\S]*)$/);if(p)e[p[1].trim().toLowerCase()]=p[2].trim()}
    const f=fm[(e.formular||"").toLowerCase().replace(/\s+/g," ").trim()];const i=+m[1]-1;
    if(!f){aus[i]={nein:true,grund:e.grund||""};continue}
    const felder=ILE_FORMEN[f].felder,fl=(e.feld||"").toLowerCase();
    const feld=Object.keys(felder).find(n=>n===fl||felder[n].toLowerCase().startsWith(fl.slice(0,12))||fl.startsWith(felder[n].toLowerCase().slice(0,10)))||Object.keys(felder)[0];
    aus[i]={form:f,feld,text:(e.text||"").slice(0,3000),grund:"KI: "+(e.grund||"")}}
  return aus}

/* ILE PLUS offen (Paul, 10.12.): je Kind sehen, was noch auf LEB-online wartet, Direktlink ins Kind in ILE PLUS,
   Erinnerung an die Überprüfung von Fördermaßnahmen. Der Direktlink schaltet den angemeldeten LEB-Tab weiter
   (background.js leb-ile-oeffnen), nie ein neuer Tab mit gespeicherter Sitzung. */
const ileWartet=x=>x&&(x.status==="offen"||x.status==="gefuellt");
async function ileLebOeffnen(k,melde){melde=melde||((t,f)=>toast(t,f));
  try{const r=await chrome.runtime.sendMessage({cmd:"leb-ile-oeffnen",k});
    if(!r||!r.ok){melde((r&&r.fehler)||"LEB-online ließ sich nicht öffnen. Bitte LEB-online in einem Tab anmelden und nochmal klicken.",true);return false}
    melde(r.hinweis||`LEB-online zeigt jetzt ILE PLUS von ${k}. Dort „Anlegen“ wählen, der Helfer füllt vor.`,false);return true}
  catch(e){melde("Das geht nur im Helfer (Chrome-Erweiterung). Bitte LEB-online selbst öffnen.",true);return false}}
const ileDatumISO=s=>{const m=String(s||"").match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);return m?`${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`:""};
// Gespeicherte Fördermaßnahmen (Status erledigt) → je Maßnahme (eine Füllung) ein Überprüfungstermin: Ende laut LEB, sonst Beginn + 6 Wochen
function ileUeberpruefungen(l){const m={};
  for(const x of l||[]){if(x.form!=="f"||x.status!=="erledigt")continue;const key=x.fuellung||x.id;
    const beginn=ileDatumISO(x.lebDatum)||isoTag(new Date(x.erledigt||x.gefuellt||Date.now()));
    const ende=ileDatumISO(x.lebEnde);
    (m[key]||(m[key]={key,k:x.k,gid:x.gid,fach:x.fach||"",beginn,faellig:ende||isoTag(new Date(new Date(beginn+"T12:00").getTime()+42*864e5)),ausLeb:!!ende,n:0})).n++}
  return Object.values(m)}
function ileBeobSeit(gid,k,seit){const g=(ordner.gruppen||[]).find(x=>x.id===gid);const a=g&&g.akten.find(x=>x.kuerzel===k);
  return a?ileAkteZeilen(a.text).filter(z=>z.d>=seit&&z.kat!=="A"):[]}
const ILE_KAT={AV:"Arbeitsverhalten",SV:"Sozialverhalten",MM:"Mitarbeit","!":"Auffälligkeit","*":"Stärke",N:"Notiz"};
function ilePruefDialog(u){
  const alt=document.getElementById("ile-dlg");if(alt)alt.remove();
  const b=ileBeobSeit(u.gid,u.k,u.beginn);const fokusVorher=document.activeElement;
  const zeile=z=>`${datumDE(z.d)} ${ILE_KAT[z.kat]||z.kat}${z.kat==="AV"||z.kat==="SV"?(z.st==="+"?" +":" −"):z.kat==="MM"?" "+z.st:""}${z.text?": "+z.text:""}`;
  const plus=b.filter(z=>(z.kat==="AV"||z.kat==="SV")&&z.st==="+"||z.kat==="*").length,minus=b.filter(z=>(z.kat==="AV"||z.kat==="SV")&&z.st==="-"||z.kat==="!").length;
  const text=`Überprüfung Fördermaßnahme ${u.k} (seit ${datumDE(u.beginn)}): ${b.length} Beobachtungen, davon ${plus} positiv, ${minus} kritisch.\n`+b.map(z=>"- "+zeile(z)).join("\n");
  const d=document.createElement("div");d.id="ile-dlg";d.className="ile-dlg-hg";d.setAttribute("role","dialog");d.setAttribute("aria-modal","true");d.setAttribute("aria-labelledby","ile-dlg-t");
  d.innerHTML=`<div class="ile-dlg"><div class="r-kopf"><h2 id="ile-dlg-t">Fördermaßnahme ${esc(u.k)} überprüfen</h2><span class="uhr">${esc(u.gid)}${u.fach?" · "+esc(u.fach):""}</span><span class="sp"></span><button class="btn ghost small" id="ile-zu" title="Schließen (Esc)">Zurück</button></div>
    <p class="note">Begonnen ${esc(datumDE(u.beginn))}, ${u.ausLeb?"Ende laut LEB-online":"Überprüfung nach sechs Wochen"} am ${esc(datumDE(u.faellig))}. Die Überprüfung (Datum, Ergebnis, Weiterführung) trägst du in LEB-online in der Fördermaßnahme selbst ein.</p>
    <h3>Beobachtungen seit Beginn (${b.length}${b.length?`, ${plus} positiv, ${minus} kritisch`:""})</h3>
    ${b.length?`<ul class="ile-merk">${b.map(z=>`<li>${esc(zeile(z))}</li>`).join("")}</ul>`:`<p class="note">Seit Beginn steht nichts in der Akte von ${esc(u.k)}. Halte in der Live-Beobachtung fest, wie es läuft, oder schreib das Ergebnis direkt in LEB-online.</p>`}
    <div class="actions"><button class="btn primary" id="ile-kopie"${b.length?"":" disabled"} title="Kopiert die Liste (nur Kürzel) für das Feld „Ergebnis“">Für „Ergebnis“ kopieren</button><button class="btn ghost" id="ile-leb">In LEB-online öffnen</button><span class="toast" role="status" id="ile-st"></span></div></div>`;
  document.body.appendChild(d);
  const st=(t,f)=>{const s=d.querySelector("#ile-st");s.textContent=t;s.classList.toggle("warn",!!f)};
  const zu=()=>{d.remove();document.removeEventListener("keydown",esc_);if(fokusVorher&&fokusVorher.focus)fokusVorher.focus()};
  const esc_=ev=>{if(ev.key==="Escape"){ev.preventDefault();zu()}};document.addEventListener("keydown",esc_);
  d.addEventListener("click",ev=>{if(ev.target===d)zu()});
  d.querySelector("#ile-zu").addEventListener("click",zu);
  d.querySelector("#ile-kopie").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(text);st(`Kopiert (${hhmm(new Date())}). In LEB-online ins Feld „Ergebnis“ einfügen.`)}catch(e){st("Kopieren ging nicht. Bitte die Liste markieren und mit Strg+C kopieren.",true)}});
  d.querySelector("#ile-leb").addEventListener("click",()=>ileLebOeffnen(u.k,st));
  d.querySelector("#ile-zu").focus();
}
// Lerngruppe › Akten: Zahl je Kind (wartet auf LEB) und Zeile zum gewählten Kind
async function ileGruppeMarken(slot,gid){if(!ileAn()){slot.querySelectorAll(".ile-b").forEach(x=>x.remove());return []}const l=(await ileListe()).filter(x=>x.gid===gid&&ileWartet(x));const z={};l.forEach(x=>z[x.k]=(z[x.k]||0)+1);
  slot.querySelectorAll(".kid[data-k]").forEach(b=>{const k=b.dataset.k;if(!k)return;let s=b.querySelector(".ile-b");const n=z[k]||0;
    if(!n){if(s)s.remove();return}if(!s){s=document.createElement("span");s.className="ile-b";b.appendChild(s)}s.textContent="ILE "+n;s.title=`${n} für ILE PLUS vorgemerkt, noch nicht in LEB-online gespeichert`});
  return l}
async function ileKindZeile(p,gid,k,fach){if(!p)return;if(!ileAn()||!k){p.hidden=true;return}
  const l=(await ileListe()).filter(x=>x.gid===gid&&x.k===k&&ileWartet(x));
  if(!l.length){p.hidden=true;return}p.hidden=false;
  const gef=l.filter(x=>x.status==="gefuellt").length;
  p.innerHTML=`<b>ILE PLUS:</b> ${l.length} ${l.length===1?"Eintrag wartet":"Einträge warten"} auf LEB-online (${esc(ileZaehlen(l))})${gef?`, ${gef} davon schon ins Formular gefüllt, aber noch nicht gespeichert`:""}. <button class="btn ghost small" data-ile-leb>In LEB-online öffnen</button> <button class="btn ghost small" data-ile-sehen>Ansehen</button> <span class="toast" role="status"></span>`;
  const st=(t,f)=>{const s=p.querySelector(".toast");s.textContent=t;s.classList.toggle("warn",!!f)};
  p.querySelector("[data-ile-leb]").addEventListener("click",()=>ileLebOeffnen(k,st));
  p.querySelector("[data-ile-sehen]").addEventListener("click",()=>ileDialog(gid,k,fach))}
// Merkliste geändert (Dialog, LEB-Abgleich): Zahlen und Zeile in der offenen Lerngruppe nachziehen
try{chrome.storage.onChanged.addListener((c,a)=>{if(a!=="local"||!c.saLebIle&&!c.saIleAn)return;const box=document.getElementById("kids");if(!box||!box.dataset.gid)return;
  const gid=box.dataset.gid;ileGruppeMarken(box,gid).catch(()=>{});const b=box.querySelector('.kid[aria-pressed="true"]');ileKindZeile(document.getElementById("g-ile"),gid,b&&b.dataset.k,box.dataset.fach||"").catch(()=>{})})}catch(e){/* ohne Erweiterung (Prüfseite) */}
