// Beispiel für --vorher: „Als Nächstes“ mit Kalender-Stichtagen (Bewertungsstopp, Fehlzeiten-Stichtag, Warnbriefe),
// 6 Lerngruppen mit 21 Kunstkürzeln, LEB-Stand und Fehlzeiten-Stand (nur Kunstkürzel, nie echte Daten).
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html \
//           --speicher pruefung/beispiele/stichtage-speicher.json --vorher pruefung/beispiele/stichtage-als-naechstes.js
// Fälle über window.NX_FALL (erste Zeile einer Kopie): "normal" (Standard), "danach" (Stichtage vorbei),
// window.MIT_KL5=true: Lerngruppe 5a statt 11a (LEG-Stopp und LEG-Konferenzen erscheinen), "leer" (keine Lerngruppen, kein LEB-Stand), "fehler" (Fehlzeiten-Datei nicht lesbar).
(async()=>{
const fall=window.NX_FALL||"normal";
const tag=n=>{const d=new Date();d.setDate(d.getDate()+n);d.setHours(0,0,0,0);return d};
const lang="Naturwissenschaften-Wahlpflichtkurs-Leistungsüberprüfungsgruppe";
const gruppen=fall==="leer"?[]:(window.MIT_KL5?["5a-bio","10d-inf","10-ma-e","10-nawi-e","10-wpk-nawi","13-che-ea"]:["10d-inf","10-ma-e","10-nawi-e","10-wpk-nawi","11a-bio","13-che-ea"]).map((id,j)=>({id,gruppeText:id+(j===3?"\nfach: "+lang:""),
  akten:Array.from({length:j===0?21:12+j},(_,i)=>({kuerzel:"I"+String(i+1).padStart(2,"0"),text:i%3?"":"2026-11-20 | Mitarbeit: 2\n2026-12-01 | Mitarbeit: 3"}))}));
ordner.zustand="an";ordner.gruppen=gruppen;
const nf=async()=>{throw new DOMException("nicht da","NotFoundError")};ordnerHandle={name:"test",kind:"directory",getDirectoryHandle:nf,getFileHandle:nf,values:async function*(){},entries:async function*(){}};
const v=fall==="danach"?-20:0;  // „danach“: alle Termine 20 Tage früher
const ev=(n,titel)=>({titel,start:tag(n+v),ende:tag(n+v+1),ganz:true});
kalDateien.push({id:"test-kal",name:"Schulkalender (Test)",events:[
  ev(5,"Fehltage-Stopp 1. Halbjahr (Zeugnis)"),ev(9,"Blaue Briefe: Mitteilung Versetzung gefährdet bis heute abgeben"),
  ev(12,"Bewertungsstopp 1. Halbjahr – alle Noten in LEB-online"),ev(3,"KA 2 MA E"),ev(15,"Zeugniskonferenz Jg. 10"),
  ev(7,"Notenstopp Jahrgang 9"),ev(14,"Notenstopp 12/13"),ev(4,"Ausgabe Abiturzeugnisse"),
  ev(2,"Eintragen mind. einer Note in NotenPlus"),ev(6,"Bewertungs- und Eintragungsstopp in ILEplus für LEG"),ev(8,"LEG-Konferenzen 5-8")]});  // mind. eine Note: eigener Schritt; LEG = Jg 5–8: keine Karte  // Jg 9: keine Karte; 12/13: ohne LEB
store.set("fz-klassenleitung",fall==="leer"?[]:["10d-inf"]);
if(window.saFehlzeiten)saFehlzeiten.zeilen=async gid=>{if(fall==="fehler")throw new Error("Datei nicht lesbar");
  const z=[];for(let i=1;i<=21;i++)z.push({k:"I"+String(i).padStart(2,"0"),iso:"2026-12-0"+(1+i%8),std:2,min:0,status:i%5===0?"offen":"entschuldigt",verspaetung:false});
  return {stand:"2026-12-07",quelle:"WebUntis",zeilen:z}};
saErkennung.naechstes();await new Promise(r=>setTimeout(r,700));
document.querySelector("#naechstes")?.scrollIntoView();
})();
