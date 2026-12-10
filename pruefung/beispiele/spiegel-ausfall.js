// Beispiel für --vorher: Doppelsicherung bei IServ-Störung (ab Helfer 0.54.1) mit Kunstdaten in echter Größe.
// Ersetzt den Helfer durch ein IServ im Browser-Speicher (nur Kunstkürzel, 6 Lerngruppen bis 40 Kinder, lange Namen),
// verschlüsselt die Kürzellisten, schaltet die Doppelsicherung ein und spielt dann den Morgen nach:
//   window.ZUSTAND="anmelden" (Standard): IServ fragt nach der Anmeldung → Kasten mit „Mit der Sicherung weiterarbeiten“
//   window.ZUSTAND="ausfall": Anmeldung geklappt, IServ meldet „sudo_php failed“ → Startseite arbeitet aus dem Spiegel
//   window.ZUSTAND="ausfall-anmelden": im Spiegelbetrieb fragt IServ erneut nach der Anmeldung → bleibt im Spiegel
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/spiegel-ausfall.js
(async()=>{
const Z=window.ZUSTAND||"anmelden",w=ms=>new Promise(r=>setTimeout(r,ms));
const DAV=new Map();let modus="ok";
const b64=u=>{let x="";for(let i=0;i<u.length;i++)x+=String.fromCharCode(u[i]);return btoa(x)},ub=s=>Uint8Array.from(atob(s||""),c=>c.charCodeAt(0));
const alt=chrome.runtime.sendMessage;
chrome.runtime.sendMessage=async m=>{if(!m||m.cmd!=="dav")return alt(m);const url=m.url;
  if(m.op==="anmelden")return {ok:true,fenster:true};
  if(modus==="anmelden")return {ok:false,status:401,anmelden:true,fehler:"Bitte bei IServ anmelden"};
  if(modus==="ausfall")return {ok:false,status:403,ausfall:true,fehler:"IServ-Dateizugriff gestört (sudo_php failed.)"};
  if(m.op==="liste"){const p=url.replace(/\/?$/,"/"),s=new Map();
    for(const k of DAV.keys())if(k.startsWith(p)&&k!==p){const r=k.slice(p.length),i=r.indexOf("/"),n=decodeURIComponent(i<0?r:r.slice(0,i));if(n&&!s.has(n))s.set(n,{name:n,dir:i>=0,size:i>=0?0:DAV.get(k).length,mod:new Date().toUTCString()})}
    return s.size||DAV.has(p)?{ok:true,eintraege:[...s.values()]}:{ok:false,status:404,fehlt:true,fehler:"Nicht gefunden"}}
  if(m.op==="lesen")return DAV.has(url)?{ok:true,daten:b64(DAV.get(url))}:{ok:false,status:404,fehlt:true,fehler:"Nicht gefunden"};
  if(m.op==="schreiben"){DAV.set(url,ub(m.daten));return {ok:true,status:201}}
  if(m.op==="ordner"){DAV.set(url.replace(/\/?$/,"/"),new Uint8Array());return {ok:true}}
  if(m.op==="loeschen"){for(const k of [...DAV.keys()])if(k===url||k.startsWith(url.replace(/\/?$/,"/")))DAV.delete(k);return {ok:true}}};
document.documentElement.setAttribute("data-sa-helfer","0.54.1");
const r=await navigator.storage.getDirectory();for await(const n of r.keys())await r.removeEntry(n,{recursive:true});
await r.getDirectoryHandle("profil",{create:true});
E.schuelerdaten="https://iserv.test/webdav/Files/schulassistenz-daten";
const B=E.schuelerdaten+"/",te=new TextEncoder();DAV.set(B,new Uint8Array());
const put=(rel,t)=>DAV.set(B+rel.split("/").map(encodeURIComponent).join("/"),te.encode(t));
for(const [id,pre,n] of [["10d","I",21],["10-mathe-e","M",40],["10-nawi-e","N",20],["13-chemie-ea","C",11],["11a-bio","B",17],["9b-informatik-ag-zusatzkurs-mit-sehr-langem-namen","A",24]]){
  const ks=Array.from({length:n},(_,i)=>pre+String(i+1).padStart(2,"0"));
  put(`lerngruppen/${id}/gruppe.md`,`---\nlerngruppe: ${id}\nfach: Test\nschuljahr: 2026/27\nkuerzel: [${ks.join(", ")}]\nloeschen_ab: 2028-07-31\n---\n`);
  for(const k of ks)put(`lerngruppen/${id}/${k}.md`,`---\nkuerzel: ${k}\nlerngruppe: ${id}\nloeschen_ab: 2028-07-31\n---\nLange Notiz mit Leistungsüberprüfungsergebnisrückmeldung.\n`);
  put(`kuerzellisten/Kuerzelliste-${id}.csv`,"﻿Vorname;Nachname;Kürzel;Schüler-Code\r\n"+ks.map((k,i)=>`Testvorname-Annemarie-Charlotte${i+1};Testnachname-Leistungsüberprüfungsergebnis${i+1};${k};`).join("\r\n")+"\r\n")}
ordnerHandle=r;await sdStart(false);await ordnerLesen(r);ordner.zustand="an";renderOrdner();await w(1500);
const kb=document.querySelector("#kl-box");
if(kb&&kb.querySelector("#kl-pw")){kb.querySelector("#kl-pw").value=kb.querySelector("#kl-pw2").value="Ein langer Testsatz 2026";kb.querySelector("#kl-ein").click();
  for(let i=0;i<60&&!/Lesbare Fassungen/.test(kb.innerText);i++)await w(500);
  const weg=kb.querySelector("#kl-lesbar-weg")||[...kb.querySelectorAll("button")].find(b=>/Lesbare Fassungen löschen/.test(b.textContent));
  if(weg){weg.click();await w(300);weg.click();await w(1500)}
  const ok=[...kb.querySelectorAll("button")].find(b=>b.textContent.trim()==="OK");if(ok)ok.click()}
const sb=document.querySelector("#spiegel-box"),ein=sb&&sb.querySelector("#sp-ein");if(ein)ein.click();
for(let i=0;i<60&&!(saSpiegel.zustand().an&&saSpiegel.zustand().stand);i++)await w(500);
{const ok=document.querySelector("#sp-ok");if(ok)ok.click()}
modus="anmelden";await sdOeffnen();await w(500);
if(Z!=="anmelden"){modus="ausfall";await sdOeffnen();for(let i=0;i<40&&!saSpiegel.zustand().offline;i++)await w(250)}
if(Z==="ausfall-anmelden"){modus="anmelden";await saSpiegel.pruefen()}
await w(500);scrollTo(0,0);
})();
