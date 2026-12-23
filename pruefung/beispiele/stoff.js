// Beispiel für --vorher: Reiter „Stoff & Themen“ (ab Helfer 0.65) mit 21 Kunstkindern und nachgebautem WebUntis (wu-nachbau.js).
// window.ST_FALL: "" (Themenliste), "verpasst" (Übersicht der Kinder), "kind" (ein Kind gewählt), "kurs" (Verpasster Stoff im Kurs), "extrem" (40 Kinder, viele Fehlzeiten, Namen an),
// "neu" (noch nichts geholt), "leer" (kein Lehrstoff), "niemand" (niemand fehlte), "abgemeldet", "recht", "laeuft", "wahl" (Lerngruppe passt zu keinem Kurs), "ohnehaus" (Hausaufgaben gesperrt)
// Aufruf: (cat pruefung/beispiele/wu-nachbau.js; echo "window.ST_FALL='kind';"; cat pruefung/beispiele/stoff.js) > /tmp/x.js; node pruefung/oberflaeche.mjs …/startseite/start.html --vorher /tmp/x.js
(async()=>{
const FALL=window.ST_FALL||"",extrem=FALL==="extrem",verpasst=["verpasst","kind","kurs","extrem","niemand","ohnehaus"].includes(FALL),gid=FALL==="wahl"?"10-theater":FALL==="kurs"||!verpasst?"10-ma-e":"10d-inf";
const w=await wuNachbau({fall:FALL,n:extrem?40:21});
ordner.zustand="an";ordner.gruppen=[{id:gid,gruppeText:"fach: "+(gid==="10-ma-e"?"Mathematik":gid==="10-theater"?"Theater":"Informatik"),akten:Object.keys(w.namen).map(k=>({kuerzel:k,text:""}))}];window.namenLesen=async()=>w.namen;
store.set("st-sicht",verpasst?"verpasst":"themen");if(extrem){store.set("st-zeit-verpasst","jahr");store.set("st-namen",true)}else if(verpasst)store.set("st-zeit-verpasst","w4");
location.hash=`#gruppe/${gid}/stoff`;for(let i=0;i<100&&!document.querySelector("#st-holen");i++)await new Promise(r=>setTimeout(r,50));await new Promise(r=>setTimeout(r,300));if(FALL==="neu")return;
document.querySelector("#st-holen").click();
for(let i=0;i<100;i++){await new Promise(r=>setTimeout(r,60));if(document.querySelector("#st-erg .st-tab,#st-erg .st-kinder,[data-wm-neu],[data-q]")||(FALL==="laeuft"&&i>15)||(/leer|niemand/.test(FALL)&&/Stand heute/.test(document.querySelector(".st-leiste").textContent)))break}
if(FALL==="kind"||extrem||FALL==="ohnehaus"){const b=[...document.querySelectorAll(".st-kinder [data-kind]")];b[extrem?3:1].click()}

document.body.classList.add("druck-wm");   // wirkt nur in der Druckansicht, wie nach „Drucken“
await new Promise(r=>setTimeout(r,200));
})();
