// Beispiel für --vorher: Lerngruppe aus WebUntis anlegen und mit WebUntis abgleichen (ab Helfer 0.65). Datenordner im Browser-Speicher (OPFS), WebUntis nachgebaut (wu-nachbau.js).
// window.KW_FALL: "" (Abgleich mit Zu- und Abgängen), "form" (Neue Lerngruppe, ausgefüllt), "wahl" (Kurs wählen), "formneu" (vor dem Holen), "gleich" (keine Änderung),
// "extrem" (40 Kinder, viele Zugänge, Namen offen), "abgemeldet", "recht", "eingetragen" (nach dem Eintragen), "angelegt"
// Aufruf: (cat pruefung/beispiele/wu-nachbau.js; echo "window.KW_FALL='form';"; cat pruefung/beispiele/kursliste.js) > /tmp/x.js; node pruefung/oberflaeche.mjs …/startseite/start.html --vorher /tmp/x.js
(async()=>{
const FALL=window.KW_FALL||"",form=/^(form|wahl|formneu|angelegt|extremform)$/.test(FALL),extrem=/^extrem/.test(FALL),warte=ms=>new Promise(r=>setTimeout(r,ms)),bis=async f=>{for(let i=0;i<200&&!f();i++)await warte(50)},$1=s=>document.querySelector(s);
const w=await wuNachbau({fall:FALL===""||FALL==="eingetragen"?"wechsel":FALL,n:extrem?40:21});
const r=await navigator.storage.getDirectory();for await(const n of r.keys())await r.removeEntry(n,{recursive:true});
const sch=async(d,n,t)=>{const f=await d.getFileHandle(n,{create:true}),s=await f.createWritable();await s.write(t);await s.close()};
await r.getDirectoryHandle("profil",{create:true});const lg=await r.getDirectoryHandle("lerngruppen",{create:true}),kl=await r.getDirectoryHandle("kuerzellisten",{create:true});
if(!form){   // vorhandene Lerngruppe: M06 ohne zweiten Vornamen, M07 mit Tippfehler, letztes Kürzel ohne Namen; extrem: nur die ersten 20 Kinder eingetragen
  const g=await lg.getDirectoryHandle("10-ma-e",{create:true}),n=extrem?20:w.kinder.length+(FALL==="gleich"?0:1),ks=Array.from({length:n},(_,i)=>"M"+String(i+1).padStart(2,"0"));
  await sch(g,"gruppe.md",`---\nlerngruppe: 10-ma-e\nfach: Mathematik\njahrgang: 10\nkurs: E-Kurs\nschuljahr: 2026/27\nanzahl: ${n}\nkuerzel: [${ks.join(", ")}]\nloeschen_ab: 2028-07-31\n---\n## Leistungen\n`);
  for(const k of ks)await sch(g,k+".md",`---\nkuerzel: ${k}\nlerngruppe: 10-ma-e\nloeschen_ab: 2028-07-31\n---\n## Leistungen\n${k==="M01"?"- 2026-11-02 | Klassenarbeit | Note 2\n":""}`);
  await sch(kl,"Kuerzelliste-10-ma-e.csv","\uFEFFVorname;Nachname;Kürzel;Schüler-Code\r\n"+ks.map((k,i)=>{const x=w.kinder[i]||{vor:"",nach:""};return `${i===5&&FALL!=="gleich"?x.vor.split(" ")[0]:x.vor};${i===6&&FALL!=="gleich"?x.nach.replace("Testnachname","Testnachnahme"):x.nach};${k};${i<3?"AB"+i:""}`}).join("\r\n")+"\r\n")}
ordnerHandle=r;await ordnerLesen(r);ordner.zustand="an";ordner.profil={...(ordner.profil||{}),freigabe:"erteilt"};window.freigabe=()=>"erteilt";renderOrdner();await warte(600);
if(form){location.hash="#lerngruppen";await warte(500);zeigeNeueGruppe();if(FALL==="formneu")return;$1("#kw-holen").click();await bis(()=>$1("[data-q],[data-wm-neu]"));if(FALL==="wahl")return;
  [...document.querySelectorAll("[data-q]")].find(b=>/Ma E/.test(b.textContent)).click();await bis(()=>$1("#kw-namen"));if(FALL==="extremform")$1("#kw-namen").open=true;if(FALL==="angelegt"){$1("#ng-go").click();await bis(()=>/ist angelegt/.test(($1(".nm-toast")||{}).textContent))}}
else{location.hash="#gruppe/10-ma-e/namen";await bis(()=>$1("#kw-ab"));$1("#kw-ab").click();await bis(()=>$1(".kw-erg,[data-q],[data-wm-neu]"));
  if(FALL==="eingetragen"){$1("#kw-ein").click();await bis(()=>/eingetragen/.test(($1(".nm-toast")||{}).textContent))}}
await warte(300);
})();
