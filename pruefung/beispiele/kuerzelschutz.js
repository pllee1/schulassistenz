// Beispiel für --vorher: Kürzelschutz (verschlüsselte Kürzellisten, ab Helfer 0.54) mit Kunstdaten in echter Größe.
// Legt im Browser-Speicher (OPFS) einen Datenordner an: Lerngruppen mit 21 und 40 Kindern, lange Namen, 14 Kürzellisten.
// Aufruf: node pruefung/oberflaeche.mjs plugin/skills/postfach-assistent/werkzeuge/iserv-helfer/startseite/start.html --vorher pruefung/beispiele/kuerzelschutz.js
// Zustand wählen mit einer ersten Zeile window.ZUSTAND="…" in einer Kopie:
//   "angebot" (Standard): lesbare Listen, noch kein Schlüssel · "geprueft": verschlüsselt, lesbare Fassungen liegen noch daneben
//   "gesperrt": verschlüsselte Listen von einem anderen PC, hier fehlt der Schlüssel · "bearbeiten": Editor einer verschlüsselten Liste (40 Kinder)
(async()=>{
const Z=window.ZUSTAND||"angebot";
const warte=ms=>new Promise(r=>setTimeout(r,ms));
const r=await navigator.storage.getDirectory();
for await(const n of r.keys())await r.removeEntry(n,{recursive:true});
const sch=async(d,n,t)=>{const f=await d.getFileHandle(n,{create:true});const w=await f.createWritable();await w.write(t);await w.close()};
await r.getDirectoryHandle("profil",{create:true});
const lg=await r.getDirectoryHandle("lerngruppen",{create:true}),kl=await r.getDirectoryHandle("kuerzellisten",{create:true});
const gruppen=[["10d","I",21],["10-mathe-e","M",40],["10-nawi-e","N",20],["13-chemie-ea","C",11],["11a-bio","B",17],["10-wpk-nawi","W",12],["vertretung-8c","V",28],["9b-informatik-ag-zusatzkurs-mit-sehr-langem-namen","A",24],["7a","S",30],["7b","T",29],["8a","U",27],["8b","R",26],["12-bio-ga","G",22],["12-che-ga","H",18]];
for(const [id,pre,n] of gruppen){const g=await lg.getDirectoryHandle(id,{create:true});const ks=Array.from({length:n},(_,i)=>pre+String(i+1).padStart(2,"0"));
  await sch(g,"gruppe.md",`---\nlerngruppe: ${id}\nfach: Test\nschuljahr: 2026/27\nkuerzel: [${ks.join(", ")}]\nloeschen_ab: 2028-07-31\n---\n`);
  for(const k of ks)await sch(g,k+".md",`---\nkuerzel: ${k}\nlerngruppe: ${id}\nloeschen_ab: 2028-07-31\n---\n`);
  await sch(kl,`Kuerzelliste-${id}.csv`,"﻿Vorname;Nachname;Kürzel;Schüler-Code\r\n"+ks.map((k,i)=>`Testvorname-Annemarie-Charlotte${i+1};Testnachname-Leistungsüberprüfungsergebnis${i+1};${k};`).join("\r\n")+"\r\n")}
await sch(kl,"helfer-personen.json",JSON.stringify({hinweis:"Test",ich:"Testlehrkraft"}));
const s=await r.getDirectoryHandle("sicherungen",{create:true});
if(Z==="gesperrt"){   // Listen eines „anderen PCs“: eigener Schlüssel, Notfall-Passwort „anderer PC Testsatz“
  const te=new TextEncoder(),b64=u=>btoa(String.fromCharCode(...u));
  const roh=crypto.getRandomValues(new Uint8Array(32)),salz=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const pk=await crypto.subtle.deriveKey({name:"PBKDF2",salt:salz,iterations:1000,hash:"SHA-256"},await crypto.subtle.importKey("raw",te.encode("anderer PC Testsatz"),"PBKDF2",false,["deriveKey"]),{name:"AES-GCM",length:256},false,["encrypt"]);
  const dek=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},pk,roh));const key=await crypto.subtle.importKey("raw",roh,{name:"AES-GCM"},false,["encrypt"]);
  const kopf=te.encode(JSON.stringify({v:1,programm:"schulassistenz",art:"kuerzelliste",huelle:{salz:b64(salz),iv:b64(iv),dek:b64(dek),iter:1000}}));
  const namen=[];for await(const [n] of kl.entries())namen.push(n);
  for(const n of namen){const klar=new Uint8Array(await (await (await kl.getFileHandle(n)).getFile()).arrayBuffer());const iv2=crypto.getRandomValues(new Uint8Array(12));
    const c=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv:iv2,additionalData:kopf},key,klar));const len=new Uint8Array(4);new DataView(len.buffer).setUint32(0,kopf.length,true);
    await sch(kl,n+".sakl",new Blob([te.encode("SAKL1\n"),len,kopf,iv2,c]));await kl.removeEntry(n)}}
ordnerHandle=r;await ordnerLesen(r);ordner.zustand="an";renderOrdner();await warte(1500);
if(Z==="geprueft"||Z==="bearbeiten"){const b=document.querySelector("#kl-box");
  b.querySelector("#kl-pw").value=b.querySelector("#kl-pw2").value="Ein langer Testsatz 2026";b.querySelector("#kl-ein").click();
  for(let i=0;i<60&&!/Lesbare Fassungen/.test(b.innerText);i++)await warte(500)}
if(Z==="bearbeiten"){const g=ordner.gruppen.find(x=>x.id==="10-mathe-e");location.hash="#gruppe/10-mathe-e/akten";await warte(800);await kuerzellisteBearbeiten(g);await warte(800)}
if(Z==="gesperrt")await warte(800);
})();
