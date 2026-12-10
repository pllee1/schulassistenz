// Beispiel für --vorher: geführte Einrichtung (Helfer 0.58) mit Kunstdaten in echter Größe.
// Schritt wählen mit einer ersten Zeile wie  window.EI_SCHRITT=2;  (Kopie der Datei), Standard 1. window.EI_LEER=true zeigt den Anfangszustand.
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/einrichtung.js --name einrichtung-1
(async()=>{
const n=window.EI_SCHRITT||1,leer=!!window.EI_LEER;
const lang="Gemeinschaftsschulverbundsoberstufenzentrum am Musterbergwaldrandweg";
const paket={art:"schulassistenz-schulpaket",version:1,erstellt:"2026-12-10",schule:"Testschule "+lang,bundesland:"Niedersachsen",
  adressen:{iserv:"https://testschule-mit-sehr-langem-namen.example.org",webuntis:"https://testschule-langername.webuntis.com",leb:"https://testschule.leb-server11.example"},
  schuelerdaten_ordner:"schulassistenz-daten",klassenbuch:"webuntis",ferien:[["2026-12-23","2027-01-08"]],empfohlen:{webuntis:["plan","pruefungen"],iserv:["mail"],stundenplan:true},
  hinweise:"Fehlzeiten tragen wir in WebUntis ein. Fragen bitte an die IServ-Administration im Raum Verwaltungsgebäudeerdgeschoss. "+"Sehr lange Hinweise sollen umbrechen und nicht abgeschnitten werden. ".repeat(3)};
// Antworten des Helfers (nur Kunstdaten)
const FA=["Mathematik","Informatik","Biologie","Chemie","Naturwissenschaften","Werte und Normen"],KL=["10d","11a","10WPK","13eA","9c","12Q1"];
const stunden=[];for(let w=0;w<5;w++)for(let i=0;i<16;i++)stunden.push({tag:"2026-12-"+String(7+w).padStart(2,"0"),von:"08:00",bis:"09:30",art:"NORMAL_TEACHING_PERIOD",status:"REGULAR",fach:FA[i%6]+(i>11?"-Arbeitsgemeinschaftszusatzkurs":""),klasse:KL[i%6]+(i%5===0?", "+KL[(i+1)%6]:""),raum:"R"+i});
// Kurs über vier Klassen (soll „Jg. 10 · WPK NaWi“ werden) und eine einzelne Vertretung (soll kein Vorschlag werden)
for(let w=0;w<5;w++)stunden.push({tag:"2026-12-"+String(7+w).padStart(2,"0"),von:"10:00",bis:"11:30",art:"NORMAL_TEACHING_PERIOD",status:"REGULAR",fach:"WPK NaWi",klasse:"10a, 10b, 10c, 10d",raum:"N1"});
stunden.push({tag:"2026-12-08",von:"12:00",bis:"12:45",art:"NORMAL_TEACHING_PERIOD",status:"CHANGED",fach:"Sp",klasse:"5d",raum:"TH"});
chrome.runtime.sendMessage=async m=>{
  if(m.cmd==="is-direkt"&&m.pruefen)return {ok:true,angemeldet:true};
  if(m.cmd==="wu-direkt"&&m.pruefen)return {ok:false,art:"abgemeldet",fehler:"Bitte in diesem Browser bei WebUntis anmelden."};
  if(m.cmd==="wu-direkt")return {ok:true,stand:Date.now(),daten:{stundenplan:stunden},fehler:{}};
  return {ok:true,stand:Date.now(),daten:{},fehler:{}};
};
if(!leer){
  store.set("schulpaket",paket);
  store.set("is-host",paket.adressen.iserv);
  if(n!==2)store.set("wu-host",paket.adressen.webuntis);
  if(n!==2)store.set("leb-host",paket.adressen.leb);
  await chrome.storage.local.set({saAdressen:{webuntis:{origin:paket.adressen.webuntis,zeit:Date.now(),angemeldet:false}}});
  store.set("einr-assi",{schritt:n-1,erledigt:{schule:true},tipps:true});
}else store.set("einr-assi",{schritt:0,erledigt:{},tipps:true});
if(n>=3&&!leer){ordner.zustand="an";ordner.profil={schule:paket.schule,freigabe:n===3?"offen":"erteilt"};ordner.gruppen=n===5?[{id:"10d-informatik",akten:[]}]:[];
  const nf=async()=>{throw new DOMException("nicht da","NotFoundError")};ordnerHandle={name:"schulassistenz",kind:"directory",getDirectoryHandle:nf,getFileHandle:nf,values:async function*(){},entries:async function*(){}};}
location.hash="#einrichten/"+n;
await new Promise(r=>setTimeout(r,1500));
if(window.EI_DIALOG==="paket"){saEinrichten.zeigePaketErstellen();await new Promise(r=>setTimeout(r,600));}
if(window.EI_DIALOG==="gruppe"){document.querySelector("[data-kurs]")?.click();await new Promise(r=>setTimeout(r,600));}
})();
