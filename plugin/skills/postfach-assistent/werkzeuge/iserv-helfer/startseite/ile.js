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
const ILE_AUS_LIVE=["a","f","i","d","t"];          // Nachteilsausgleich nicht aus Unterrichtsbeobachtung
// Vorschlag, wenn in der Live-Beobachtung „→ ILE“ angetippt wird; im Freigabe-Schritt änderbar
function ileVorschlag(e){if(e.kat==="!"||e.kat==="N")return "a";if((e.kat==="AV"||e.kat==="SV")&&e.st==="-")return "f";if(e.kat==="AV"||e.kat==="SV"||e.kat==="*")return "d";if(e.kat==="MM")return "i";return ""}
/* Vorschlag mit Grund für die Freigabe (Helfer entscheidet nichts selbst; ein Klick übernimmt).
   Notizen nach Stichworten, AV−/SV− ab dem 3. gleichgerichteten Eintrag in 14 Tagen (Akte + heute), Stärken ab dem 3. Eintrag. */
const ILE_STICHWORTE=[
  [/attest|diagnose|\blrs\b|legasthen|dyskalkul|förderbedarf|foerderbedarf|nachteilsausgleich|ads\b|adhs|autis/i,"d","lerneinschraenkung_text","Stichwort zu Förderbedarf/Attest"],
  [/tutor|gesprächsthema|gespraechsthema|ins gespräch|ansprechen beim/i,"t","gespraechsthemen","Thema fürs Tutorengespräch"],
  [/eltern|mutter|vater|telefon|anruf|angerufen|mail an|absprache|vereinbar|elterngespräch|schulleitung|beratungslehr|sozialarbeit/i,"a","ausgangslage","Absprache oder Kontakt, gehört in eine Aktennotiz"],
  [/\bag\b|wettbewerb|schülerfirma|schuelerfirma|streitschlicht|schülervertret|sanitäter|klassensprecher|hilft (anderen|mitschüler|geduldig)|tutor(in)? für|pate/i,"d","engagement","Besonderes Engagement"],
];
function ileEmpfehlung(e,akteText,heute,alle){
  if(!ileGeeignet(e))return null;
  const t=String(e.text||"");
  for(const [re,form,feld,grund] of ILE_STICHWORTE)if(re.test(t)&&(e.kat==="N"||e.kat==="!"||e.kat==="*"||e.kat==="AV"||e.kat==="SV"))return {form,feld,grund};
  if(e.kat==="!")return {form:"a",feld:"ausgangslage",grund:"Auffälligkeit („!“)"};
  if(e.kat==="AV"||e.kat==="SV"){
    const neg=e.st==="-",grenze=(()=>{const d=new Date((heute||"")+"T12:00");d.setDate(d.getDate()-14);return isNaN(d)?"":d.toISOString().slice(0,10)})();
    let n=0;const tage=new Set();
    for(const z of String(akteText||"").split("\n")){const m=z.match(/^\s*-\s*(\d{4}-\d{2}-\d{2})\s*\|[^|]*\|\s*(AV|SV)\s*([+\-−])/);if(!m||m[1]<grenze||m[1]>=heute)continue;if(m[2]===e.kat&&((m[3]!=="+")===neg)){n++;tage.add(m[1])}}
    n+=(alle||[]).filter(x=>x.k===e.k&&x.kat===e.kat&&x.st===e.st).length;tage.add(heute);
    if(n>=3&&tage.size>=2)return neg?{form:"f",feld:"ausgangslage",grund:`${n}× ${e.kat}− in 14 Tagen`}:{form:"d",feld:"engagement",grund:`${n}× ${e.kat}+ in 14 Tagen`};
    return null}
  if(e.kat==="*"){let n=(String(akteText||"").match(/\|\s*Stärke\/Fortschritt/g)||[]).length+(alle||[]).filter(x=>x.k===e.k&&x.kat==="*").length;if(n>=3)return {form:"d",feld:"engagement",grund:`${n}× Stärke/Fortschritt in der Akte`};return null}
  return null}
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
      <h3>Schon vorgemerkt für ${esc(kind)} (${l.length})</h3>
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
      const p=notizPruefen(t);if(p){meldung=p;art="warn";return zeichnen()}
      try{await ileDazu([{k:kind,gid,fach:fach||"",form,feld,datum:$d("#ile-d").value||heuteISO(),was:"Eintrag",text:t,prio:!!($d("#ile-prio")&&$d("#ile-prio").checked),quelle:"frei"}]);
        store.set("ile-letzte",{form,feld});store.set(entwurfKey,null);text="";meldung=`Vorgemerkt: ${ILE_FORMEN[form].titel} für ${kind} (${hhmm(new Date())}).`}
      catch(e){meldung="Vormerken ging nicht. Bitte nochmal versuchen; der Text bleibt stehen.";art="warn"}
      zeichnen()});
    d.querySelectorAll("[data-weg]").forEach(b=>ileZweimal(b,async()=>{try{await ileSpeichern((await ileListe()).filter(x=>x.id!==b.dataset.weg));meldung="Gelöscht."}catch(e){meldung="Löschen ging nicht.";art="warn"}zeichnen()},"Wirklich löschen?"));
    const t=$d("#ile-text");if(t&&document.activeElement!==t&&!d.dataset.f){d.dataset.f="1";t.focus()}
  }
  d.addEventListener("click",ev=>{if(ev.target===d)zu()});
  await zeichnen();
}
window.saIleDialog=ileDialog;
