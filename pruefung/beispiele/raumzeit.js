// Beispiel für --vorher: „Raum und Termin finden“ (ab Helfer 0.65) mit nachgebautem WebUntis (64 Räume, 69 Lehrkräfte-Kürzel, 10 Klassen; wu-nachbau.js).
// window.RZ_FALL: "" (freie Räume), "alle" (mit Aufsichtsorten, ★), "zeit" (gemeinsame Freistunde), "extrem" (30 Beteiligte), "voll" (nichts frei), "vollzeit", "neu" (vor der Suche),
// "ferien", "ausfall" (Server antwortet mit Fehler), "abgemeldet", "langsam" (Fortschritt), "niemandda" (niemand gewählt), "ohneplan" (ein Kürzel ohne jede Stunde)
// Aufruf: (cat pruefung/beispiele/wu-nachbau.js; echo "window.RZ_FALL='zeit';"; cat pruefung/beispiele/raumzeit.js) > /tmp/x.js; node pruefung/oberflaeche.mjs …/startseite/start.html --vorher /tmp/x.js
(async()=>{
const FALL=window.RZ_FALL||"",zeit=/^(zeit|extrem|vollzeit|niemandda|ohneplan)$/.test(FALL),warte=ms=>new Promise(r=>setTimeout(r,ms)),$1=s=>document.querySelector(s),bis=async f=>{for(let i=0;i<200&&!f();i++)await warte(50)};
const w=await wuNachbau({fall:FALL==="vollzeit"?"voll":FALL});
ordner.zustand="an";ordner.gruppen=[{id:"10d",gruppeText:"fach: Informatik",akten:[{kuerzel:"I01",text:""}]}];renderOrdner();location.hash="#heute";await warte(400);
store.set("rz-sicht",zeit?"zeit":"raum");store.set("rz-stern",FALL==="alle"?["206","112"]:[]);store.set("rz-weg",FALL==="alle"?["105"]:[]);store.set("rz-ich",FALL!=="niemandda");
store.set("rz-dabei",FALL==="extrem"?[...w.lehrer.slice(1,25).map(l=>({art:"TEACHER",name:l.name})),{art:"CLASS",name:"10d"},{art:"CLASS",name:"11a"},{art:"TEACHER",name:"Weg"}]:FALL==="ohneplan"?[{art:"TEACHER",name:"Def"},{art:"CLASS",name:"10d"}]:zeit&&FALL!=="niemandda"?[{art:"TEACHER",name:"Abc"},{art:"CLASS",name:"10d"}]:[]);
saRaumzeit.zeigen();await bis(()=>$1("#rz-los,[data-wm-neu]"));if(FALL==="neu"||!$1("#rz-los"))return;
if(FALL==="ferien"){const t=$1("#rz-tag");t.min="";t.value=t.value.slice(0,4)==="2026"?"2026-12-28":(new Date().getFullYear())+"-12-28";t.dispatchEvent(new Event("change"));await warte(200);return}
$1("#rz-los").click();await warte(100);await bis(()=>$1("#rz-erg table,#rz-erg .lg-leer:not(:empty)")&&!$1("[data-wm-ab]")||$1("[data-wm-neu]")||(FALL==="langsam"&&/ von /.test($1("#rz-box").textContent)));
if(FALL==="alle")$1("#rz-alles").click();await warte(200);
})();
