/* schulassistenz · Termine erkennen (Probe für „Als Nächstes“)
   Gehört zum Plugin und wird bei Updates ersetzt. Wird nach dem Hauptskript geladen und nutzt dessen Funktionen
   (kalListe, evRelevant, ordner, ALLE, oeffne, store, esc, $, isoTag, datumDE …).

   Nur Ansicht: liest die Termine der eingeschalteten Kalender (IServ, WebUntis-Abo, Kalenderdateien) und
   planung/aufgaben.md, ordnet jedem Termin eine Art zu (Klassenarbeit, Konferenz, Wandertag …), sucht die passende
   Lerngruppe und schlägt den nächsten Schritt vor. Es wird nichts gespeichert und nichts an Claude geschickt;
   Termintitel bleiben in diesem Fenster. */
(function(){
"use strict";
if(typeof kalListe!=="function")return;

/* ---------- Arten von Terminen ---------- */
/* Reihenfolge zählt: die erste passende Art gewinnt. */
const ARTEN=[
  {id:"mitarbeit",name:"Mitarbeitsnote (Quartal)",farbe:"warn",muster:/^Mitarbeitsnote( \d\. Quartal)? (vor den |bis zum )/,nurIntern:true},
  {id:"konf-zeugnis",name:"Zeugnis-/Klassenkonferenz",farbe:"warn",
   muster:/zeugniskonferenz|klassenkonferenz|\b(leg|leb)[- ]?konferenz|p(ä|ae)d(agogische|\.)?\s*konf|notenkonferenz|versetzungskonferenz|\bzk\b/i},
  /* Stichtage (ab 0.57): Fehlzeiten-Stichtag und Warnbriefe vor dem Bewertungsstopp prüfen, weil ihre Titel oft
     „bis Bewertungsstopp“ o. Ä. enthalten. */
  {id:"fehlstopp",name:"Fehlzeiten-Stichtag",farbe:"warn",
   muster:/fehl(tage|zeiten|stunden)\s*[-–]?\s*(stopp?|schluss|ende|abschluss|stichtag)|(stichtag|stopp?|schluss)\s*(f(ü|ue)r\s*)?(die\s*)?fehl(tage|zeiten|stunden)|fehl(tage|zeiten)\s*(bis|eintragen|abschlie(ß|ss)en|z(ä|ae)hlen)/i},
  {id:"warnung",name:"Warnbriefe (Versetzung gefährdet)",farbe:"warn",
   muster:/blaue[rn]?\s*brief|warnbrief|versetzungswarnung|\bwarnungen\b|\bmahnungen\b|versetzung\s*gef(ä|ae)hrdet|gef(ä|ae)hrdete?\s*versetzung|versetzungsgef(ä|ae)hrdung|gef(ä|ae)hrdungs(mitteilung|anzeige|schreiben)|leistungsabfall|abschluss\s*gef(ä|ae)hrdet/i},
  {id:"notenschluss",name:"Bewertungsstopp",farbe:"warn",
   muster:/notenschluss|bewertungs\s*[-–]?\s*(stopp?|schluss|ende)|noten\s*[-–]?\s*stopp?\b|noteneingabe|notenabgabe|zeugnisnoten|noten\s*(eintragen|abgeben)|eintragen\s+(mind(\.|estens)?\s+)?(einer|aller|der)\s+noten?\b|eintragungs\s*[-–]?\s*stopp?|leb[- ]?(schluss|abgabe|eingabe)/i},
  {id:"zeugnisausgabe",name:"Zeugnisausgabe",farbe:"",muster:/zeugnisausgabe|ausgabe\s+(der\s+)?\S*zeugnisse|zeugnisse\s*(ausgeben|ausgabe)|zeugnistag|^\s*zeugnisse\b/i},
  {id:"pruefung",name:"Abschluss-/Abiturprüfung",farbe:"warn",
   muster:/abitur|abiprüfung|abschlussprüfung|mündliche\s*prüfung|präsentationsprüfung|prüfungstag|nachprüfung/i},
  {id:"klassenarbeit",name:"Klassenarbeit / Klausur",farbe:"warn",
   muster:/\bka\s*\d|\bka\b|klassenarbeit|klausur(?!tagung)|lernkontrolle|lernzielkontrolle|\blzk\b|vergleichsarbeit|\bvera\b|\barbeit\s*\d/i},
  {id:"test",name:"Test / Referat",farbe:"",
   muster:/\btest\b|\btests\b|referat|präsentation|vortrag|abfrage|vokabeltest|hausaufgabenüberprüfung/i},
  {id:"konferenz",name:"Konferenz / Besprechung",farbe:"",
   muster:/konferenz|dienstbesprechung|\bdb\b|fachgruppe|fachschaft|\bfk\b|steuergruppe|teamsitzung|besprechung|schulvorstand|arbeitskreis|\bag\s+[a-zäöü]/i},
  {id:"eltern",name:"Elternsprechtag / Elternabend",farbe:"",
   muster:/elternsprechtag|elternabend|elternsprechabend|elterngespräch|elternversammlung|klassenpflegschaft|schulelternrat|elternrat/i},
  {id:"ausflug",name:"Wandertag / Exkursion / Fahrt",farbe:"",
   muster:/wandertag|exkursion|ausflug|klassenfahrt|studienfahrt|kursfahrt|abschlussfahrt|skifahrt|schullandheim|museum|theaterbesuch|unterrichtsgang|lerngang|betriebsbesichtigung/i},
  {id:"projekt",name:"Projekttag / Sondertag",farbe:"",
   muster:/projekttag|projektwoche|sportfest|bundesjugendspiele|sponsorenlauf|schulfest|tag der offenen tür|berufsorientierung|\bbo[- ]?tag|praktikum|girls.?day|boys.?day|zukunftstag|methodentag|bewerbungstraining|berufsberatung|berufsinformation|\bbiz\b|infoveranstaltung|informationsveranstaltung|infoabend|informationsabend/i},
  {id:"frei",name:"Unterrichtsfrei",farbe:"ok",
   muster:/ferien|feiertag|brückentag|beweglicher\s*ferientag|unterrichtsfrei|studientag|schulfrei|pädagogischer\s*tag|neujahr|karfreitag|ostermontag|ostersonntag|pfingst|himmelfahrt|fronleichnam|tag der arbeit|maifeiertag|tag der deutschen einheit|reformationstag|allerheiligen|heiligabend|silvester/i},
  {id:"fortbildung",name:"Fortbildung",farbe:"",muster:/fortbildung|schilf|\bfobi\b|workshop|seminar|tagung/i},
  {id:"aufsicht",name:"Aufsicht / Vertretung",farbe:"",muster:/aufsicht|pausenaufsicht|vertretung|bereitschaft|präsenz/i},
  {id:"frist",name:"Frist / Abgabe",farbe:"",muster:/\bfrist\b|abgabe|deadline|einreichen|rückmeldung bis/i},
];

/* ---------- Lerngruppe aus dem Titel erkennen ---------- */
/* Fächer mit üblichen Abkürzungen. Jede Zeile ist eine Gruppe gleichbedeutender Wörter. */
const FACH_GRUPPEN=[
  ["ma","mat","mathe","mathematik"],
  ["nawi","nw","naturwissenschaft","naturwissenschaften","naturwiss"],
  ["inf","info","informatik","if"],
  ["bio","bi","biologie"],
  ["che","ch","chem","chemie"],
  ["phy","ph","physik"],
  ["de","deu","deutsch"],
  ["en","eng","englisch"],
  ["ek","erdkunde","geo","geographie","geografie"],
  ["ge","gesch","geschichte"],
  ["po","pol","politik","pw","powi"],
  ["gl","gesellschaftslehre"],
  ["sp","spo","sport"],["mu","mus","musik"],["ku","kun","kunst"],
  ["re","rel","reli","religion","ru","rk","ev"],["wn","wun","werte","werteundnormen"],
  ["fr","frz","franz","französisch"],["la","lat","latein"],["sn","spa","spanisch"],
  ["wi","wirt","wirtschaft"],["tc","tech","technik"],["ast","astronomie"],
  ["wpk"]];
const FACH={};FACH_GRUPPEN.forEach(g=>g.forEach(w=>{FACH[w]=g}));
const LEIST_ENDE=/^(.{2,}?)(klassenarbeit|arbeit|klausur|test|lernkontrolle|kontrolle|lzk|ka)$/;
const woerter=t=>{const w=String(t||"").toLowerCase().replace(/\b(\d{1,2})([a-f])\b/g,"$1 $2 $1$2").split(/[^a-zäöüß0-9]+/).filter(Boolean);
  const plus=[];w.forEach(x=>{const m=x.match(LEIST_ENDE);if(m&&FACH[m[1]])plus.push(m[1],m[2])});return w.concat(plus)};
function gruppeInfo(g){
  const t=g.gruppeText||"";const feld=n=>((t.match(new RegExp("^"+n+":\\s*(.+)$","mi"))||[])[1]||"").trim();
  const teile=g.id.toLowerCase().split(/[-_ ]+/);
  const m=g.id.match(/^(\d{1,2})([a-f])?/i);
  const jg=+(feld("jahrgang")||(m&&m[1])||0),klasse=m&&m[2]?(m[1]+m[2]).toLowerCase():"";
  const fachW=new Set();[...teile,...woerter(feld("fach"))].forEach(x=>(FACH[x]||[]).forEach(w=>fachW.add(w)));
  const rest=teile.filter(x=>!/^\d/.test(x)&&!FACH[x]);  // z. B. e (E-Kurs), ea, wpk
  if(/e-?kurs/i.test(feld("kurs")))rest.push("e");if(/\bwpk\b/i.test(g.id))rest.push("wpk");
  return {id:g.id,jg,klasse,fachW,rest:[...new Set(rest)],oberstufe:jg>=11};
}
function gruppeErkennen(titel){
  const w=woerter(titel),ws=new Set(w);if(!w.length)return null;
  const zahlen=w.filter(x=>/^(5|6|7|8|9|10|11|12|13)$/.test(x)).map(Number);
  const klassen=w.filter(x=>/^(5|6|7|8|9|10|11|12|13)[a-f]$/.test(x));
  const kand=[];
  for(const g of (ordner.gruppen||[]).map(gruppeInfo)){
    if(zahlen.length&&g.jg&&!zahlen.includes(g.jg))continue;
    if(klassen.length&&g.klasse&&!klassen.includes(g.klasse))continue;
    const fach=[...g.fachW].some(x=>ws.has(x));
    if(!fach&&!(g.klasse&&klassen.includes(g.klasse)))continue;
    let p=fach?2:0;if(g.klasse&&klassen.includes(g.klasse))p+=2;if(g.jg&&zahlen.includes(g.jg))p+=1;
    p+=g.rest.filter(x=>ws.has(x)).length;
    kand.push({g,p,fach})}
  if(!kand.length)return null;
  kand.sort((a,b)=>b.p-a.p);
  if(kand.length>1&&kand[0].p===kand[1].p)return {mehrdeutig:kand.filter(k=>k.p===kand[0].p).map(k=>k.g.id)};
  return {id:kand[0].g.id,oberstufe:kand[0].g.oberstufe,nurKlasse:!kand[0].fach};
}
function bezugText(titel,gr,leistung){
  if(gr&&gr.id)return gr.nurKlasse&&leistung?`Klasse ${(gr.id.match(/^\d{1,2}[a-f]/i)||[gr.id])[0]} (anderes Fach)`:gr.id;
  if(gr&&gr.mehrdeutig)return "unklar: "+gr.mehrdeutig.join(" / ");
  const jg=typeof kfJahrgaenge==="function"?[...kfJahrgaenge(titel)].sort((a,b)=>a-b):[];
  const kl=[...String(titel).matchAll(/(?<![\d])(5|6|7|8|9|10|11|12|13)\s?([a-f])(?![a-zäöüß])/gi)].map(m=>m[1]+m[2].toLowerCase());
  if(kl.length)return "Klasse "+[...new Set(kl)].join(", ");
  const sp=String(titel).match(/(?<![\d.])\b(5|6|7|8|9|10|11|12)\s*[-–]\s*(6|7|8|9|10|11|12|13)\b(?![.:]\d)/);
  if(sp&&+sp[1]<+sp[2])return `Jg. ${sp[1]}–${sp[2]}`;
  if(jg.length)return "Jg. "+jg.join(", ");
  return "";
}
const nummer=t=>{const m=String(t).match(/(?:\bka|klassenarbeit|klausur|arbeit)\s*(?:nr\.?\s*)?(\d{1,2})\b(?![.:]\d)/i)||String(t).match(/\b(\d)\.\s*(?:ka|klassenarbeit|klausur|arbeit)\b/i);return m?+m[1]:null};

/* ---------- Jahrgänge im Titel (für Stichtage, ab 0.57.1) ----------
   „Jahrgang 9“, „9-11“, „12/13“, „9 + 10“, „Prüflinge 9/10“. Datum (9.10.) und Uhrzeit (10 Uhr) zählen nicht. */
function titelJahrgaenge(titel){
  const t=String(titel||"").replace(/\b\d{1,2}\.\d{1,2}\.(\d{2,4})?/g," ").replace(/\b\d{1,2}([:.]\d{2})?\s*uhr\b/gi," ").replace(/(?<![\d])(5|6|7|8|9|10|11|12|13)\s?[a-f](?![a-zäöüß])/gi," ");
  const jg=new Set(typeof kfJahrgaenge==="function"?kfJahrgaenge(t):[]);const add=n=>{if(n>=5&&n<=13)jg.add(n)};
  for(const m of t.matchAll(/(?<![\d.:,])\b(5|6|7|8|9|10|11|12|13)((?:\s*(?:[-–\/+,&]|und|bis)\s*(?:5|6|7|8|9|10|11|12|13)\b)+)(?![.:]\d)/gi)){
    const nums=[+m[1],...m[2].match(/\d{1,2}/g).map(Number)];
    if(nums.length===2&&/[-–]|bis/.test(m[2])&&nums[0]<nums[1])for(let n=nums[0];n<=nums[1];n++)add(n);else nums.forEach(add)}
  if(!jg.size&&/\bLEG\b|\bLEB[- ]?konferenz/i.test(t))[5,6,7,8].forEach(add);   // Lernentwicklungsgespräche/-berichte statt Noten: Jg 5–8
  return [...jg].sort((a,b)=>a-b);
}
const LEG=/\bLEG\b|\bLEB[- ]?konferenz|ile\s*-?\s*plus/i;   // Jg 5–8: Lernentwicklung statt Noten, kein Noten-Stopp für die Mitarbeitsnote
const MIND_EINE=/mind(\.|estens)?\s+(eine[rn]?)\s+note/i;   // „Eintragen mind. einer Note in NotenPlus“: Zwischenstand, kein Zeugnis-Stopp
function meineJahrgaenge(){return new Set((ordner.gruppen||[]).map(g=>gruppeInfo(g).jg).filter(Boolean))}
const STICHTAG_ARTEN=new Set(["notenschluss","fehlstopp","warnung","konf-zeugnis","zeugnisausgabe"]);

/* ---------- Nächster Schritt je Art und Zeitpunkt ---------- */
function akteZaehlen(gid,nr){
  const g=(ordner.gruppen||[]).find(x=>x.id===gid);if(!g||!nr)return null;
  const re=new RegExp("\\|\\s*Klausur\\s*"+nr+"\\s*:","i");
  return {mit:g.akten.filter(a=>re.test(a.text)).length,alle:g.akten.length};
}
function schritt(art,t,tage){
  const gid=t.gruppe&&t.gruppe.id,ob=t.gruppe&&t.gruppe.oberstufe;
  const S=(text,kachel,vor,leb)=>({text,kachel,vor:vor||(gid?{gruppe:gid}:{}),leb:leb&&gid&&!ob?leb:null});
  switch(art){
    case "klassenarbeit":case "test":if(t.gruppe&&t.gruppe.nurKlasse)return S("Anderes Fach in deiner Klasse. Nur zur Info (Belastung der Klasse)","",{});
    }
  switch(art){
    case "klassenarbeit":{
      if(tage>14)return S("Klausur entwerfen (Erwartungshorizont, Notenschlüssel)","pruefung");
      if(tage>0)return S("Klausur fertigstellen, Druck und Nachschreibtermin klären","pruefung");
      const z=akteZaehlen(gid,t.nr);
      if(!z||!z.mit)return S(`Korrigieren${t.nr?` (Klausur ${t.nr})`:""}`,"korrektur");
      if(z.mit<z.alle)return S(`Noten in den Akten: ${z.mit} von ${z.alle}. Fehlende nachtragen`,"notenuebersicht");
      return ob?S("Noten vollständig in den Akten (Oberstufe, nicht in LEB)",""):S(`Noten vollständig in den Akten → nach LEB-online übertragen`,"notenuebersicht",null,t.nr?"ka:Nr. "+t.nr:null)}
    case "mitarbeit":{const m=t._mm;if(!m)return S("","");
      const seit=`seit ${datumDE(m.ab)}`;
      const vor=m.wenig?`${m.wenig} von ${m.alle} mit weniger als 2 Mitarbeitseinträgen ${seit}${m.ohne?` (${m.ohne} ohne)`:""}. `:`Alle haben mindestens 2 Einträge ${seit}. `;
      return S(vor+(ob?"Note festsetzen.":"Note festsetzen, dann nach LEB-online."),"beob-note",null,"mm")}
    case "test":return tage>0?S("Angesagt. Danach Noten eintragen",""):S("Noten eintragen (Live-Beobachtung oder Notenübersicht)","notenuebersicht");
    case "konf-zeugnis":if(LEG.test(t.titel||""))return tage>21?S("Vormerken. Ab 3 Wochen vorher Lernentwicklung und Tischvorlage vorbereiten",""):tage>=0?S("Lernentwicklungsberichte und Tischvorlage vorbereiten","konferenz"):S("Beschlüsse in die Akten übernehmen","dokument");
      return tage>21?S("Vormerken. Ab 3 Wochen vorher Zeugnisnoten vorbereiten",""):tage>=0?S("Zeugnisnoten und Tischvorlage vorbereiten","konferenz"):S("Beschlüsse in die Akten übernehmen","dokument");
    /* Stichtage: Aufgabe richtet sich nach dem Abstand (ab 0.57). Notenübersicht › „Zeugnis nach LEB“ geht ohne KI. */
    case "notenschluss":if(MIND_EINE.test(t.titel||""))return tage>=0?S("Je Lerngruppe mindestens eine Note in LEB-online (Noten PLUS) eintragen","notenuebersicht",{}):S("Vorbei. Steht in jeder Lerngruppe mindestens eine Note in LEB-online?","notenuebersicht",{});
      if(t.jg&&t.jg.length&&t.jg.every(n=>n<=8)&&/\bLEG\b|ile\s*-?\s*plus|\bLEB\b/i.test(t.titel||"")){   // Jg 5–8: Lernentwicklung in ILE PLUS statt Zeugnisnoten
        const g=(ordner.gruppen||[]).find(x=>t.jg.includes(gruppeInfo(x).jg));const z=g?{gid:g.id,reiter:"akten",titel:`Akten ${g.id} öffnen`}:null;
        return tage>=0?{...S("ILE-PLUS-Einträge (Lernentwicklung) bis zum Stopp vervollständigen","",{}),ziel:z}:{...S("Vorbei. Sind alle ILE-PLUS-Einträge vollständig?","",{}),ziel:z}}
      if(t.nurOberstufe)return tage>=0?S("Oberstufe: Noten festlegen und rechtzeitig eintragen (nicht in LEB-online)","notenuebersicht",{}):S("Vorbei. Sind alle Oberstufen-Noten eingetragen?","notenuebersicht",{});
      return tage>14?S("Notenlücken prüfen: fehlen Klausuren, Tests oder Mitarbeitsnoten?","notenuebersicht",{})
      :tage>3?S("Zeugnisnoten festlegen und in LEB-online eintragen (Notenübersicht › „Zeugnis nach LEB“)","notenuebersicht",{})
      :tage>=0?S("Letzte Tage: alle Zeugnisnoten in LEB-online eintragen und prüfen","notenuebersicht",{})
      :S("Vorbei. Stehen alle Noten in LEB-online?","notenuebersicht",{});
    case "fehlstopp":return tage>7?S("Offene Entschuldigungen jetzt einsammeln, damit bis zum Stichtag alles in WebUntis steht","fehlzeiten-ampel",{})
      :tage>=0?S("Fehlzeiten frisch aus WebUntis holen und offene Entschuldigungen klären","fehlzeiten-ampel",{})
      :S("Fehltage stehen fest: frisch holen, dann in LEB-online eintragen (die Konferenz-Mappe füllt sie im Bewertungsformular vor)","fehlzeiten-ampel",{});
    case "warnung":return tage>=0?S("Gefährdete Kinder finden (Noten 5 und 6, Abschluss-Check) und Mitteilungen an die Eltern vorbereiten","notenuebersicht",{})
      :S("Vorbei. Sind alle Mitteilungen verschickt?","brief",{});
    case "zeugnisausgabe":return S(tage>=0?"Zeugnisse prüfen, Bemerkungen fertig?":"Vorbei","");
    case "pruefung":return S(tage>=0?"Prüfung vorbereiten (Aufgaben, Protokoll)":"Protokoll ablegen",tage>=0?"pruefung":"dokument");
    case "konferenz":return tage>=0?S("Tagesordnung und Unterlagen im Postfach suchen","postfach",{}):S("Protokoll/Beschlüsse sichten","dokument",{});
    case "eltern":{const gespr=/sprechtag|sprechabend|gespräch/i.test(t.titel);
      if(tage>=0)return gespr?S("Gespräche vorbereiten (Akte, Noten, Fehlzeiten)","eltern"):S("Vormerken. Themen und Unterlagen für den Elternabend sammeln","",{});
      return gespr?S("Gesprächsprotokolle schreiben","eltern-protokoll"):S("Vorbei","",{})}
    case "ausflug":return tage>21?S("Exkursion planen (Ort, Anfahrt, Kosten)","exkursion"):tage>=0?S("Elternbrief und Rücklauf","exkursion-elternbrief"):S("Rücklauf und Geld abrechnen","exkursion-ruecklauf");
    case "projekt":return S(tage>=0?"Vormerken, Woche anpassen":"Vorbei",tage>=0?"woche":"",{});
    case "frei":return S(tage>=0?"Unterrichtsfrei":"Vorbei","",{});
    case "fortbildung":return S(tage>=0?"Vertretung/Material für ausfallende Stunden klären":"Unterlagen ablegen",tage>=0?"woche":"",{});
    case "frist":return S(tage>=0?"Frist vormerken":"Abgelaufen. Erledigt?","",{});
    default:return S("","",{});
  }
}


/* ---------- Mündliche Mitarbeitsnote vor den Ferien ---------- */
/* Ferien aus meine-einstellungen.js (ferien) und aus Kalenderterminen mit „Ferien“ im Titel.
   Je Ferienbeginn in den nächsten 3 Wochen: eine Erinnerung je Lerngruppe, Zeitraum seit den letzten Ferien. */
const plusT=(iso,n)=>{const d=new Date(iso+"T12:00");d.setDate(d.getDate()+n);return isoTag(d)};
function ferienListe(){
  const l=[];
  (Array.isArray(E.ferien)?E.ferien:[]).forEach(x=>{const [a,b]=Array.isArray(x)?[x[0],x[1]||x[0]]:[x,x];if(/^\d{4}-\d{2}-\d{2}$/.test(a))l.push({von:a,bis:b,name:"Ferien"})});
  for(const k of kalListe()){if(!k.an)continue;for(const e of (k.events||[])){
    if(!e.start||!/ferien/i.test(e.titel||"")||/feiertag|beweglich/i.test(e.titel||""))continue;
    let bis=e.ende?new Date(e.ende):new Date(e.start);if(e.ganz&&e.ende)bis.setDate(bis.getDate()-1);
    l.push({von:isoTag(e.start),bis:isoTag(bis<e.start?e.start:bis),name:(e.titel||"Ferien").trim()})}}
  // gleiche oder überlappende Ferien zusammenfassen, Kalendername bevorzugen
  l.sort((a,b)=>a.von.localeCompare(b.von));const out=[];
  for(const f of l){const o=out.find(x=>f.von<=plusT(x.bis,3)&&f.bis>=plusT(x.von,-3));
    if(o){if(f.bis>o.bis)o.bis=f.bis;if(f.von<o.von)o.von=f.von;if(o.name==="Ferien")o.name=f.name}else out.push({...f})}
  return out;
}
/* Quartale richten sich nach den großen Ferien (mind. 5 Tage): Herbst-, Weihnachts-, Osterferien.
   Quartal n endet mit dem letzten Ferientag, so dass Noten aus den Ferien noch zum alten Quartal zählen.
   Ohne drei bekannte große Ferien: null (dann gelten feste Monate). */
const tageZw=(a,b)=>Math.round((new Date(b+"T12:00")-new Date(a+"T12:00"))/864e5);
function grosseFerien(sj){const j=+sj;return ferienListe().filter(f=>tageZw(f.von,f.bis)>=4&&f.von>=`${j}-08-15`&&f.von<=`${j+1}-06-30`)}
/* Notenschluss zum Halbjahr (1.12.–15.2.) und am Schuljahresende (15.4.–31.7.): Kalendertermin („Notenschluss“,
   „Noteneingabe“ …) oder notenschluss in meine-einstellungen.js (Datum oder Liste).
   Das 2. Quartal endet am Halbjahres-Notenschluss, das 4. am Notenschluss zum Schuljahresende. */
/* jg (ab 0.57.1): Stichtag für diesen Jahrgang bevorzugen („Notenstopp 12/13“ gilt nicht für Jg 10), dann Stichtage ohne Jahrgang. */
function notenschluss(sj,halbjahr,jg){
  const j=+sj,a=halbjahr?`${j}-12-01`:`${j+1}-04-15`,b=halbjahr?`${j+1}-02-15`:`${j+1}-07-31`,l=[],mitJg=[];
  [].concat(E.bewertungsstopp||[],E.notenschluss||[]).forEach(x=>{if(/^\d{4}-\d{2}-\d{2}$/.test(String(x)))l.push(String(x))});
  const ns=ARTEN.find(x=>x.id==="notenschluss").muster,fs=ARTEN.find(x=>x.id==="fehlstopp").muster;  // „Fehlzeiten bis Bewertungsstopp“ ist kein Bewertungsstopp
  for(const k of kalListe()){if(!k.an)continue;for(const e of (k.events||[]))if(e.start&&ns.test(e.titel||"")&&!fs.test(e.titel||"")&&!MIND_EINE.test(e.titel||"")&&!LEG.test(e.titel||"")){
    const tj=titelJahrgaenge(e.titel);(tj.length?mitJg:l).push({d:isoTag(e.start),tj})}}
  const rein=x=>{const d=typeof x==="string"?x:x.d;return d>=a&&d<=b};const letzt=arr=>arr.filter(rein).map(x=>typeof x==="string"?x:x.d).sort().pop()||"";
  // Stopps für fremde Jahrgänge zählen nie (z. B. „Notenstopp Jahrgang 9“ ohne eigene Lerngruppe in Jg 9)
  if(!jg){const mj=meineJahrgaenge();return letzt([...l,...mitJg.filter(x=>!mj.size||x.tj.some(n=>mj.has(n)))])}
  return letzt(mitJg.filter(x=>x.tj.includes(jg)))||letzt(l)||"";
}
function quartale(sj){
  const j=+sj;if(!j)return null;const g=grosseFerien(sj).slice(0,3),ns=notenschluss(sj),hj=notenschluss(sj,true);
  if(g.length<3&&!ns&&!hj)return null;
  const e=g.length<3?[`${j}-10-31`,`${j+1}-01-31`,`${j+1}-04-30`]:[g[0].bis,g[1].bis,g[2].bis];
  if(hj)e[1]=hj;
  const ende4=ns||`${j+1}-07-31`;
  return [[`${j}-08-01`,e[0]],[plusT(e[0],1),e[1]],[plusT(e[1],1),e[2]],[plusT(e[2],1),ende4]];
}
function schuljahrVon(iso){const [y,m]=iso.split("-").map(Number);return m>=8?y:y-1}
function letzterSchultag(iso){let d=plusT(iso,-1);for(let i=0;i<4;i++){const w=new Date(d+"T12:00").getDay();if(w!==0&&w!==6)break;d=plusT(d,-1)}return d}
/* Anlässe für die Mitarbeitsnote: vor Herbst- und Osterferien; 2. und 4. Quartal zum Notenschluss
   (ohne bekannten Notenschluss: vor den Weihnachts- bzw. Sommerferien). */
function mmAnlaesse(){
  const fl=ferienListe().filter(f=>tageZw(f.von,f.bis)>=4),out=[];
  fl.forEach((f,i)=>{const sj=schuljahrVon(f.von);
    if(f.von>=`${sj+1}-06-01`&&notenschluss(sj))return;  // Sommer: stattdessen Notenschluss
    if(f.von>=`${sj}-12-01`&&f.von<=`${sj+1}-02-15`&&notenschluss(sj,true))return;  // Weihnachten/Halbjahr: stattdessen Halbjahres-Notenschluss
    const name=/ferien/i.test(f.name)?f.name.replace(/^\s*(die\s+)?/i,""):"Ferien";
    out.push({tag:letzterSchultag(f.von),grenze:f.von,sj,titelEnde:`vor den ${name}`,quelle:"Erinnerung (Ferienbeginn "+datumDE(f.von)+")",vorher:i>0?plusT(fl[i-1].bis,1):plusT(f.von,-70)})});
  const jetzt=schuljahrVon(isoTag(new Date()));
  // je Lerngruppe der Stichtag ihres Jahrgangs (z. B. Jg 10 „Bewertungsstopp 9-11“, Jg 13 „Notenstopp 12/13“)
  [jetzt,jetzt-1].forEach(sj=>[true,false].forEach(h=>{const je={};
    for(const g of (ordner.gruppen||[])){const jgG=gruppeInfo(g).jg,ns=jgG?notenschluss(sj,h,jgG):notenschluss(sj,h);if(ns)(je[ns]||(je[ns]=new Set())).add(g.id)}
    for(const [ns,gids] of Object.entries(je))out.push({tag:ns,grenze:plusT(ns,1),sj,gids,titelEnde:h?"bis zum Bewertungsstopp (Halbjahr)":"bis zum Bewertungsstopp",quelle:"Erinnerung (Bewertungsstopp "+datumDE(ns)+")",vorher:plusT(ns,-70)})}));
  return out;
}
function ferienErinnerungen(von,bis,immer){
  const heute=isoTag(new Date()),out=[];
  for(const x of mmAnlaesse()){
    const tage=tageZw(heute,x.tag);
    if((!immer&&(tage>21||tage<-2))||new Date(x.tag+"T12:00")<von||new Date(x.tag+"T12:00")>bis)continue;
    const q=quartale(x.sj);const qn=q?q.findIndex(r=>x.tag>=r[0]&&x.tag<=r[1])+1:0;
    const ab=q&&qn?q[qn-1][0]:x.vorher;
    for(const g of (ordner.gruppen||[])){
      if(x.gids&&!x.gids.has(g.id))continue;
      const info=gruppeInfo(g);let wenig=0,ohne=0;
      g.akten.forEach(a=>{const n=(typeof notenAusAkte==="function"?notenAusAkte(a.text).mm:[]).filter(e=>!e.alt&&e.d>=ab&&e.d<x.grenze).length;if(n<2)wenig++;if(!n)ohne++});
      out.push({iso:x.tag,zeit:"",titel:`Mitarbeitsnote${qn?` ${qn}. Quartal`:""} ${x.titelEnde}`,quelle:x.quelle,weg:false,
        _mm:{ab,wenig,ohne,alle:g.akten.length},_gruppe:{id:g.id,oberstufe:info.oberstufe}})}
  }
  return out;
}

/* ---------- Termine sammeln ---------- */
function termineSammeln(von,bis,auchGefiltert){
  const out=[];
  for(const k of kalListe()){
    if(!k.an)continue;
    for(const e of (k.events||[])){
      if(!e.start||e.start<von||e.start>bis)continue;
      if(typeof istAus==="function"&&istAus(e))continue;
      const rel=typeof evRelevant==="function"?evRelevant(e,k):true;
      if(!rel&&!auchGefiltert)continue;
      out.push({iso:isoTag(e.start),zeit:e.ganz?"":hhmm(e.start),titel:e.titel||"",quelle:k.name||"Kalender",weg:!rel})}}
  for(const a of (ordner.aufgaben||[])){
    if(!a.datum)continue;const d=new Date(a.datum+"T12:00");if(d<von||d>bis)continue;
    if(/erledigt/i.test(a.status||""))continue;
    out.push({iso:a.datum,zeit:a.zeit||"",titel:(a.art?a.art+": ":"")+a.was,quelle:"Aufgaben (aufgaben.md)",weg:false})}
  // gleiche Termine aus mehreren Kalendern nur einmal
  const seen=new Set();
  return out.filter(t=>{const s=t.iso+"|"+t.titel.toLowerCase().trim();if(seen.has(s))return false;seen.add(s);return true})
    .sort((a,b)=>(a.iso+a.zeit).localeCompare(b.iso+b.zeit));
}
function erkennen(t){
  let art=t._mm?ARTEN.find(a=>a.id==="mitarbeit"):ARTEN.find(a=>!a.nurIntern&&a.muster.test(t.titel));
  // Zusammengesetzte Wörter wie „Mathearbeit“, „Bioklausur“, „Info-LK 2“
  if(!art||["konferenz","frist","projekt"].includes(art.id)){const w=woerter(t.titel);
    if(w.some(x=>{const m=x.match(LEIST_ENDE);return m&&FACH[m[1]]&&/arbeit|klausur|ka|kontrolle|lzk/.test(m[2])})||/\blk\s*\d/i.test(t.titel))art=ARTEN.find(a=>a.id==="klassenarbeit");
    else if(w.some(x=>{const m=x.match(LEIST_ENDE);return m&&FACH[m[1]]&&m[2]==="test"}))art=ARTEN.find(a=>a.id==="test")}
  t.art=art||null;t.gruppe=t._gruppe||gruppeErkennen(t.titel);t.nr=art&&art.id==="klassenarbeit"?nummer(t.titel):null;
  const heute=new Date();heute.setHours(0,0,0,0);
  t.tage=Math.round((new Date(t.iso+"T00:00")-heute)/864e5);
  if(art&&STICHTAG_ARTEN.has(art.id)){t.jg=titelJahrgaenge(t.titel);t.nurOberstufe=t.jg.length>0&&t.jg.every(n=>n>=11)}
  t.schritt=art?schritt(art.id,t,t.tage):null;
  return t;
}

/* ---------- Ansicht ---------- */
function zeigen(){
  const slot=$("#panel-slot");
  const zr=store.get("erk-zeitraum","2-8"),alle=store.get("erk-alle",true),gef=store.get("erk-gefiltert",false);
  const [zv,zn]=zr.split("-").map(Number);
  const von=new Date();von.setHours(0,0,0,0);von.setDate(von.getDate()-7*zv);
  const bis=new Date();bis.setHours(23,59,59,0);bis.setDate(bis.getDate()+7*zn);
  const roh=[...termineSammeln(von,bis,gef),...ferienErinnerungen(von,bis,true)].sort((a,b)=>(a.iso+a.zeit).localeCompare(b.iso+b.zeit)).map(erkennen);
  // Mitarbeitsnote: eine Zeile für alle Lerngruppen
  const liste=[],mmZ={};
  for(const t of roh){if(!t._mm){liste.push(t);continue}
    if(!mmZ[t.iso]){mmZ[t.iso]={...t,gruppen:[],gruppe:{id:"alle Lerngruppen"},nr:null};liste.push(mmZ[t.iso])}mmZ[t.iso].gruppen.push(t)}
  Object.values(mmZ).forEach(z=>{const off=z.gruppen.filter(g=>g._mm.wenig);
    z.schritt={text:off.length?`Lücken (weniger als 2 Mitarbeitseinträge): ${off.map(g=>`${g._gruppe.id} ${g._mm.wenig}`).join(", ")}. Note festsetzen, Mittelstufe dann nach LEB-online.`:"Alle Lerngruppen haben genug Einträge. Note festsetzen, Mittelstufe dann nach LEB-online.",kachel:"beob-note",vor:{},leb:null}});
  const kalZahl=kalListe().filter(k=>k.an&&(k.events||[]).length).length;
  const zaehl={};liste.forEach(t=>{const n=t.art?t.art.name:"nicht erkannt";zaehl[n]=(zaehl[n]||0)+1});
  const erkannt=liste.filter(t=>t.art).length;
  const filt=store.get("erk-filter","alle");
  const meine=t=>!!(t.gruppe&&(t.gruppe.mehrdeutig||(t.gruppe.id&&!t.gruppe.nurKlasse&&t.gruppe.id!=="alle Lerngruppen")));
  const leistung=t=>!!(t.art&&/^(klassenarbeit|test)$/.test(t.art.id));
  const passt=t=>(alle||t.art)&&(filt==="alle"||(filt==="meine"&&(meine(t)||t._mm||t.gruppe&&t.gruppe.id==="alle Lerngruppen"))||(filt==="klausuren"&&leistung(t)&&meine(t)));
  const zeilen=liste.filter(passt).map((t,i)=>{
    const mein=leistung(t)&&meine(t);
    const tagTxt=t.tage===0?"heute":t.tage>0?`in ${t.tage} T.`:`vor ${-t.tage} T.`;
    const k=t.schritt&&t.schritt.kachel?ALLE.find(x=>x.id===t.schritt.kachel):null;
    const bez=bezugText(t.titel,t.gruppe,!!(t.art&&/^(klassenarbeit|test)$/.test(t.art.id)))+(t.nr?` · Nr. ${t.nr}`:"");
    return `<tr${t.art?"":' style="opacity:.6"'}${mein?' class="erk-mein"':""}${t.weg?' title="Vom Kalenderfilter ausgeblendet"':""}>
      <td style="white-space:nowrap">${esc(datumDE(t.iso))}${t.zeit?` ${esc(t.zeit)}`:""}<br><span class="note">${tagTxt}</span></td>
      <td>${esc(t.titel)}<br><span class="note">${esc(t.quelle)}${t.weg?" · gefiltert":""}</span></td>
      <td>${mein?`<span class="chip erk-meine" style="white-space:nowrap">Meine</span> `:""}${t.art?`<span class="chip ${t.art.farbe}" style="white-space:nowrap">${esc(t.art.name)}</span>`:'<span class="note">nicht erkannt</span>'}</td>
      <td>${bez?esc(bez):'<span class="note">–</span>'}</td>
      <td>${t.schritt&&t.schritt.text?esc(t.schritt.text):""}${k?`<br><button class="btn ghost small" data-erk="${i}">${esc(k.titel)}</button>`:""}${t.schritt&&t.schritt.leb&&typeof window.saLebOeffnen==="function"?` <button class="btn ghost small" data-erk-leb="${i}">Nach LEB-online</button>`:""}</td></tr>`});
  const sichtbar=liste.filter(passt);
  slot.innerHTML=`<div class="panel"><h4>Termine erkennen (Probe)</h4>
    <p class="note">Nur Ansicht: Termine aus den eingeschalteten Kalendern${(ordner.aufgaben||[]).length?" und aus aufgaben.md":""} werden einer Art zugeordnet, mit deiner Lerngruppe verknüpft und bekommen einen Vorschlag für den nächsten Schritt. Gespeichert oder an die KI geschickt wird nichts.</p>
    <div class="fields">
      <label style="flex:0 1 340px">Zeitraum<select id="erk-zr">
        ${[["2-8","2 Wochen zurück bis 8 Wochen voraus"],["0-4","nächste 4 Wochen"],["4-12","4 Wochen zurück bis 12 Wochen voraus"],["20-40","ganzes Schuljahr (soweit geladen)"]].map(([v,l])=>`<option value="${v}"${v===zr?" selected":""}>${l}</option>`).join("")}</select></label>
      <label style="flex:0 1 260px">Anzeigen<select id="erk-filter">${[["alle","alle Termine"],["meine","nur meine Lerngruppen"],["klausuren","nur meine Klausuren und Tests"]].map(([v,l])=>`<option value="${v}"${v===filt?" selected":""}>${l}</option>`).join("")}</select></label>
    </div>
    <p class="note" style="display:flex;gap:18px;flex-wrap:wrap;margin-top:6px"><span style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" id="erk-alle"${alle?" checked":""}><label for="erk-alle">auch nicht erkannte zeigen</label></span><span style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" id="erk-gef"${gef?" checked":""}><label for="erk-gef">auch vom Kalenderfilter ausgeblendete</label></span></p>
    <p class="note" style="margin:8px 0">${liste.length} Termine aus ${kalZahl} Kalender${kalZahl===1?"":"n"}, davon ${erkannt} erkannt. ${Object.entries(zaehl).sort((a,b)=>b[1]-a[1]).map(([n,z])=>`<span class="chip"><b>${z}</b> ${esc(n)}</span>`).join(" ")}</p>
    ${kalZahl?"":`<p class="note">Noch keine Termine geladen. Bitte erst im Kalender (Knopf „Kalender“ oben) IServ verbinden oder aktualisieren.</p>`}
    <div class="r-tab-wrap erk-tab" id="erk-tab" style="height:${Math.max(200,+store.get("erk-hoehe",460)||460)}px"><table class="r-tab"><thead><tr><th>Wann</th><th>Termin</th><th>Erkannt als</th><th>Bezug</th><th>Nächster Schritt</th></tr></thead><tbody>${zeilen.join("")}</tbody></table></div>
    <p class="note" style="margin-top:8px">Liste scrollt in sich; an der Ecke unten rechts ziehen, um sie größer oder kleiner zu machen (bleibt gespeichert). Falsch erkannt oder fehlt eine Art? Sag der KI, welcher Termin (Art und Titelmuster reichen, keine Namen), dann wird die Erkennung angepasst.</p>
    <div class="actions"><button class="btn ghost" id="erk-zu">Schließen</button></div></div>`;
  $("#erk-zr").addEventListener("change",e=>{store.set("erk-zeitraum",e.target.value);zeigen();nxBald()});
  $("#erk-alle").addEventListener("change",e=>{store.set("erk-alle",e.target.checked);zeigen()});
  $("#erk-filter").addEventListener("change",e=>{store.set("erk-filter",e.target.value);zeigen()});
  $("#erk-gef").addEventListener("change",e=>{store.set("erk-gefiltert",e.target.checked);zeigen()});
  $("#erk-zu").addEventListener("click",()=>slot.innerHTML="");
  const tab=$("#erk-tab");if(tab&&window.ResizeObserver){let tm=null;new ResizeObserver(()=>{clearTimeout(tm);tm=setTimeout(()=>{if(tab.isConnected&&tab.offsetHeight>0)store.set("erk-hoehe",tab.offsetHeight)},300)}).observe(tab)}
  slot.querySelectorAll("[data-erk]").forEach(b=>b.addEventListener("click",()=>{
    const t=sichtbar[+b.dataset.erk];const k=ALLE.find(x=>x.id===t.schritt.kachel);if(!k)return;
    const vor={...t.schritt.vor};
    if(k.typ==="claude"&&(k.felder||[]).includes("thema")&&!vor.thema)vor.thema=`${typeof titelSicher==="function"?titelSicher(t.titel):t.art.name} am ${datumDE(t.iso)}`;  // Titel ohne Namen
    oeffne(k,vor)}));
  slot.querySelectorAll("[data-erk-leb]").forEach(b=>b.addEventListener("click",()=>{
    const t=sichtbar[+b.dataset.erkLeb];if(typeof window.saLebOeffnen==="function")window.saLebOeffnen(t.gruppe.id,t.schritt.leb,{sofort:true})}));
  slot.scrollIntoView({behavior:"smooth",block:"start"});
}

/* ---------- „Als Nächstes“: kompakter Kasten über der Wochenansicht ----------
   Zeigt nur Termine mit einem konkreten nächsten Schritt, höchstens 4 Karten, Überfälliges zuerst.
   Mitarbeitsnoten aller Lerngruppen werden zu einer Karte zusammengefasst. „Erledigt“ und „Später“ merkt sich der Browser. */
const NX_ARTEN=new Set(["klassenarbeit","test","mitarbeit","konf-zeugnis","notenschluss","fehlstopp","warnung","eltern","ausflug","pruefung"]);
const NX_KURZ={klassenarbeit:"Klassenarbeit",test:"Test/Referat",mitarbeit:"Mitarbeitsnote","konf-zeugnis":"Konferenz",notenschluss:"Bewertungsstopp",fehlstopp:"Fehlzeiten-Stichtag",warnung:"Warnbriefe",eltern:"Eltern",ausflug:"Ausflug",pruefung:"Prüfung"};
/* Stichtage erscheinen 3 Wochen vorher (andere Termine 2 Wochen) und bleiben bis 2 Wochen danach. */
const NX_DREI_WOCHEN=new Set(["ausflug","mitarbeit","notenschluss","fehlstopp","warnung"]);
const nxWeg=()=>store.get("nx-weg",{})||{};
const nxKey=t=>t._key||t.iso+"|"+(t._mm?"mitarbeit":t.titel.toLowerCase().trim());
function nxAusgeblendet(t){const w=nxWeg()[nxKey(t)];if(!w)return false;if(w==="erledigt")return true;return isoTag(new Date())<w}
function nxSetzen(key,wert){const w=nxWeg();
  const heute=isoTag(new Date());for(const k in w)if(w[k]!=="erledigt"&&w[k]<=heute||k.slice(0,10)<plusT(heute,-120))delete w[k];  // aufräumen
  w[key]=wert;store.set("nx-weg",w)}
/* LEB-online-Bearbeitungsstand (ab 0.46): der Helfer merkt beim Öffnen der Zeugnis-Listen bzw. beim Sammeln, welche Fächer
   und Klassenbewertungen noch offen sind (ohne Namen, chrome.storage.local saLebStatus). */
let lebStatus=null,lebEintrag=null;   // lebEintrag: „Wer hat schon eingetragen?“ (ab 0.65), je Klasse und Halbjahr, ohne Namen
const eintragNeu=o=>Object.values(o||{}).filter(e=>e&&Array.isArray(e.zeilen)).sort((a,b)=>b.zeit-a.zeit)[0]||null;
try{chrome.storage.local.get(["saLebStatus","saLebEintrag"]).then(v=>{lebStatus=v.saLebStatus||null;lebEintrag=eintragNeu(v.saLebEintrag);nxBald()}).catch(()=>{});
  chrome.storage.onChanged.addListener((c,a)=>{if(a!=="local")return;if(c.saLebStatus){lebStatus=c.saLebStatus.newValue||null;nxBald()}if(c.saLebEintrag){lebEintrag=eintragNeu(c.saLebEintrag.newValue);nxBald()}})}catch{}
const lebNoten=x=>x.von?`${x.status==="angefangen"?"angefangen":"offen"}: ${x.noten||0} von ${x.von} Noten eingetragen`:x.status==="angefangen"?"angefangen":"offen";
function lebKarte(){
  const frisch=x=>x&&x.zeit&&Date.now()-x.zeit<=14*864e5?x:null;const e=frisch(lebEintrag),s=frisch(lebStatus)||(e?{zeit:e.zeit,klasse:e.klasse,halbjahr:e.halbjahr}:null);if(!s)return null;
  const hj=s.halbjahr||String(((s.kb&&Object.keys(s.kb).filter(k=>/^[12]$/.test(k)))||[]).slice(-1)[0]||"");
  // Der Stand der ganzen Klasse zählt vor den Statusbildern, solange er höchstens einen Tag älter ist
  const f=e&&e.zeit>s.zeit-864e5?e.zeilen.filter(z=>z.da<z.von).map(z=>({fach:z.fach+(z.teil?` ${z.teil}`:""),status:z.da?"angefangen":"offen",noten:z.da,von:z.von})).concat(e.ohneWpk?[{fach:"Wahlpflichtkurs (nicht zu sehen)",status:"offen",noten:0,von:e.ohneWpk}]:[]):(s.faecher||[]).filter(x=>x.status!=="fertig");const kb=(s.kb&&s.kb[hj])||{};const kOffen=(kb.offen||0)+(kb.angefangen||0)+(kb["?"]||0);
  const ku=(s.kurse||[]).filter(x=>(x.status||[])[(+hj||1)-1]&&x.status[(+hj||1)-1]!=="fertig");
  if(!f.length&&!kOffen&&!ku.length)return null;
  const iso=isoTag(new Date(s.zeit));
  return {_leb:true,iso,tage:Math.round((new Date(iso+"T12:00")-new Date(isoTag(new Date())+"T12:00"))/864e5),titel:`LEB-online ${s.klasse||(e&&e.klasse)||""} ${hj?hj+". Hj":""}`.replace(/\s+/g," ").trim(),art:{id:"leb",name:"LEB-online"},f,kOffen,kGesamt:(s.kb&&s.kb.gesamt)||0,ku};
}
/* Fehlzeiten-Stichtag: Klassen, für die die Fehltage ins Zeugnis gehen (Klassenleitung aus der Fehlzeiten-Ampel,
   sonst alle Lerngruppen mit Klasse im Namen). Stand und offene Entschuldigungen kommen aus dem gespeicherten
   Fehlzeiten-Stand (nur Kürzel, Zählung ohne Namen). */
function fzKlassen(){
  const da=new Set((ordner.gruppen||[]).map(g=>g.id));
  const mk=window.saKlasse&&saKlasse.meine();if(mk)return {gids:[mk.id],ausAmpel:true};   // „Meine Klasse“ in ⚙ (ab 0.57)
  const kl=(store.get("fz-klassenleitung",[])||[]).filter(g=>da.has(g));
  if(kl.length)return {gids:kl,ausAmpel:true};
  return {gids:(ordner.gruppen||[]).filter(g=>gruppeInfo(g).klasse).map(g=>g.id).slice(0,4),ausAmpel:false};
}
const fzInfo={};
function fzLaden(gids){
  if(!window.saFehlzeiten||typeof saFehlzeiten.zeilen!=="function")return;
  for(const gid of gids){const alt=fzInfo[gid];if(alt&&(alt.laedt||Date.now()-alt.zeit<5*60e3))continue;
    fzInfo[gid]={laedt:true,zeit:Date.now()};
    saFehlzeiten.zeilen(gid).then(s=>{
      const z=(s&&s.zeilen)||[];const offen=new Set(z.filter(x=>x.status==="offen"&&!x.verspaetung).map(x=>x.k));
      fzInfo[gid]={zeit:Date.now(),da:!!(s&&z.length),stand:(s&&s.stand)||"",offen:offen.size}})
    .catch(()=>{fzInfo[gid]={zeit:Date.now(),fehler:true}})  // Datei nicht lesbar: Karte sagt „Stand nicht lesbar“
    .finally(()=>nxBald())}
}
function fzZeile(gid){
  const f=fzInfo[gid];
  if(!window.saFehlzeiten)return {ok:false,text:"Die Fehlzeiten-Ampel ist auf diesem Gerät nicht geladen."};
  if(!f||f.laedt)return {ok:false,text:"Fehlzeiten-Stand lädt …"};
  if(f.fehler)return {ok:false,text:"Fehlzeiten-Stand nicht lesbar. Ampel öffnen und neu holen."};
  if(!f.da)return {ok:false,text:"noch keine Fehlzeiten geholt"};
  const alt=f.stand?tageZw(f.stand,isoTag(new Date())):99;
  const st=f.stand?`Stand ${datumDE(f.stand).slice(0,6)}${alt>1?` (${alt} Tage alt)`:alt===1?" (gestern)":" (heute)"}`:"Stand unbekannt";
  return {ok:alt<=1&&!f.offen,text:`${st} · ${f.offen?`${f.offen} ${f.offen===1?"Kind":"Kinder"} mit offener Entschuldigung`:"keine offenen Entschuldigungen"}`};
}
/* Fristwächter (ab 0.64): offene Fehlzeiten, die WebUntis in den nächsten 5 Tagen selbst auf „nicht entschuldigt“ stellt, und Krankmeldungen
   aus IServ, die in WebUntis noch fehlen. Aus dem gespeicherten Stand der eigenen Klasse(n), nur Kürzel. */
const fzFrist={};
function fristKarten(){
  if(!window.saFehlzeiten||typeof saFehlzeiten.fristen!=="function"||ordner.zustand!=="an")return [];
  const heute=isoTag(new Date()),out=[];
  for(const gid of fzKlassen().gids){const alt=fzFrist[gid];
    if(!alt||(!alt.laedt&&Date.now()-alt.zeit>5*60e3)){fzFrist[gid]={...(alt||{}),laedt:true,zeit:Date.now()};
      saFehlzeiten.fristen(gid).then(d=>{fzFrist[gid]={zeit:Date.now(),d}}).catch(()=>{fzFrist[gid]={zeit:Date.now(),d:null}}).finally(()=>{if(JSON.stringify((alt||{}).d||null)!==JSON.stringify(fzFrist[gid].d||null))nxBald()})}   // nicht lesbar: keine Karte, die Ampel selbst meldet den Fehler
    const d=alt&&alt.d;if(!d||(!d.frist.length&&!d.krank.length))continue;
    const iso=d.frist.length?d.frist[0].kippt:heute;
    out.push({_fzFrist:true,iso,tage:Math.round((new Date(iso+"T12:00")-new Date(heute+"T12:00"))/864e5),titel:`Fehlzeiten ${gid} in WebUntis nachtragen`,art:{id:"fz-frist",name:"Fehlzeiten"},gid,d,_key:d.frist.length?undefined:`${d.stand}|krankmeldungen ${gid}`})}
  return out.filter(t=>!nxAusgeblendet(t));
}
/* ILE PLUS (ab 0.56, nur bei eingeschaltetem Schalter): Karte „ILE PLUS offen“ (vorgemerkt, noch nicht in LEB gespeichert),
   wenn etwas älter als eine Woche ist oder ein Zeugnis-/Konferenztermin bzw. Bewertungsstopp in zwei Wochen kommt;
   Karte „Fördermaßnahme … überprüfen“ ab einer Woche vor dem Überprüfungstermin (Ende laut LEB, sonst Beginn + 6 Wochen). */
let ileMerkNx=[];
try{chrome.storage.local.get("saLebIle").then(v=>{ileMerkNx=(v.saLebIle&&v.saLebIle.eintraege)||[];nxBald()}).catch(()=>{});
  chrome.storage.onChanged.addListener((c,a)=>{if(a==="local"&&c.saLebIle){ileMerkNx=(c.saLebIle.newValue&&c.saLebIle.newValue.eintraege)||[];nxBald()}})}catch{}
function ileKarten(roh){
  if(typeof ileAn!=="function"||!ileAn())return [];
  const heute=isoTag(new Date()),tg=iso=>Math.round((new Date(iso+"T12:00")-new Date(heute+"T12:00"))/864e5),out=[];
  const w=ileMerkNx.filter(ileWartet);
  if(w.length){const alt=w.map(x=>x.datum||isoTag(new Date(x.angelegt||Date.now()))).sort()[0];
    const bald=roh.find(t=>t.art&&/^(konf-zeugnis|notenschluss)$/.test(t.art.id)&&t.tage>=0&&t.tage<=14);
    if(bald||tg(alt)<=-7){const kinder={};w.forEach(x=>{const s=x.gid+"|"+x.k;(kinder[s]||(kinder[s]={k:x.k,gid:x.gid,n:0,gef:0})).n++;if(x.status==="gefuellt")kinder[s].gef++});
      out.push({_ile:true,iso:alt,tage:tg(alt),titel:"ILE PLUS offen",art:{id:"ile",name:"ILE PLUS"},kinder:Object.values(kinder).sort((a,b)=>b.n-a.n||a.k.localeCompare(b.k)),n:w.length,bald})}}
  for(const u of ileUeberpruefungen(ileMerkNx)){const t=tg(u.faellig);if(t>7||t<-60)continue;
    out.push({_ilePruef:true,iso:u.faellig,tage:t,titel:`Fördermaßnahme ${u.k} überprüfen`,art:{id:"ile-pruef",name:"Überprüfung"},u})}
  return out.filter(t=>!nxAusgeblendet(t))}
function nxKarten(){
  // Rückblick folgt der Auswahl „Zeitraum“ der Terminliste (höchstens 2 Wochen), voraus höchstens 3 Wochen
  const [zv,zn]=String(store.get("erk-zeitraum","2-8")).split("-").map(Number);
  const zurueck=Math.min(14,7*(zv||0)),voraus=Math.min(21,7*(zn||3));
  const von=new Date();von.setHours(0,0,0,0);von.setDate(von.getDate()-zurueck);
  const bis=new Date();bis.setHours(23,59,59,0);bis.setDate(bis.getDate()+voraus);
  const roh=[...termineSammeln(von,bis,false),...ferienErinnerungen(von,bis)].map(erkennen);
  const liste=roh.filter(t=>{
    if(!t.art||!NX_ARTEN.has(t.art.id)||!t.schritt||!(t.schritt.kachel||t.schritt.leb||t.schritt.ziel))return false;
    if(t.art.id==="test"&&t.tage>0)return false;               // angesagt, noch nichts zu tun
    if(t.tage>(NX_DREI_WOCHEN.has(t.art.id)?21:14))return false;
    if(t.tage<-zurueck||t.tage>voraus)return false;
    if(t.jg&&t.jg.length){const mj=meineJahrgaenge();if(mj.size&&!t.jg.some(n=>mj.has(n)))return false}   // Stichtag nur für andere Jahrgänge
    return !nxAusgeblendet(t)});
  // Mitarbeitsnoten je Termin zusammenfassen
  const karten=[],mm={};
  for(const t of liste){
    if(t._mm){const k=t.iso;if(!mm[k]){mm[k]={...t,gruppen:[]};karten.push(mm[k])}mm[k].gruppen.push(t);continue}
    karten.push(t)}
  // Bewertungsstopp sammelt, was bis dahin fertig sein muss: Mitarbeitsnote (gleicher Tag) und LEB-Stand
  const lk=lebKarte();let lebDrin=false;
  for(const t of karten.filter(x=>x.art&&x.art.id==="notenschluss"&&!MIND_EINE.test(x.titel||"")&&!x.schritt.ziel)){
    const m=karten.find(x=>x._mm&&x.iso===t.iso);
    if(m){const passt=g=>!(t.jg&&t.jg.length)||t.jg.includes(gruppeInfo((ordner.gruppen||[]).find(x=>x.id===g._gruppe.id)||{id:g._gruppe.id,gruppeText:""}).jg);
      t.gruppen=m.gruppen.filter(passt);if(!t.gruppen.length)t.gruppen=null;t.mmTitel=m.titel;karten.splice(karten.indexOf(m),1)}
    if(!t.nurOberstufe){t.leb=lk||"unbekannt";lebDrin=true}}
  for(const t of karten.filter(x=>x.art&&x.art.id==="fehlstopp")){t.klassen=fzKlassen();fzLaden(t.klassen.gids)}
  karten.sort((a,b)=>{const ua=a.tage<0?0:1,ub=b.tage<0?0:1;return ua-ub||(ua===0?a.tage-b.tage:a.tage-b.tage)});
  try{const ik=ileKarten(roh);if(ik.length){karten.push(...ik);karten.sort((a,b)=>{const ua=a.tage<0?0:1,ub=b.tage<0?0:1;return ua-ub||a.tage-b.tage})}}catch(e){console.warn("ILE-Karten:",e)}   // Karte fehlt nur, Rest läuft
  try{const fk=fristKarten();if(fk.length){karten.push(...fk);karten.sort((a,b)=>{const ua=a.tage<0?0:1,ub=b.tage<0?0:1;return ua-ub||a.tage-b.tage})}}catch(e){console.warn("Fristwächter:",e)}   // Karte fehlt nur, Rest läuft
  if(lk&&!lebDrin&&!nxAusgeblendet(lk))karten.unshift(lk);
  return karten;
}
function nxTag(t){return t.tage===0?"heute":t.tage===1?"morgen":t.tage>0?`in ${t.tage} Tagen`:t.tage===-1?"gestern":`vor ${-t.tage} Tagen`}
function naechstes(){
  const sec=$("#naechstes");if(!sec)return;
  if(ordner.zustand!=="an"&&!kalListe().some(k=>(k.events||[]).length)){sec.hidden=true;return}
  sec.hidden=false;
  const zu=store.get("nx-zu",false);
  const alle=nxKarten(),karten=alle,mehr=0;
  const kopf=`<div class="nx-kopf"><h3 id="nx-h" class="klapp-t" role="button" tabindex="0" aria-expanded="${!zu}" data-klapp="nx">Als Nächstes</h3>${alle.length?`<span class="nx-zahl">${alle.length}</span>`:""}<span class="sp"></span>
    ${alle.length>3?`<span class="note nx-hinweis">seitlich scrollen ›</span>`:""}<button class="linkbtn" id="nx-alle">Alle Termine ansehen</button>
    <button class="btn ghost small" id="nx-zu" aria-expanded="${!zu}">${zu?"Einblenden":"Ausblenden"}</button></div>`;
  sec.classList.toggle("zu",!!zu);
  if(zu){sec.innerHTML=kopf;nxVerdrahten(sec,[]);return}
  const karte=(t,i)=>{
    const dringend=t._ile?!!t.bald:t.tage<=3;
    const kopfz=t._ile?`ILE PLUS · ältester Eintrag ${t.tage===0?"heute":nxTag(t)}`:`${esc(t.art.id==="notenschluss"&&MIND_EINE.test(t.titel||"")?"Noten-Stichtag":NX_KURZ[t.art.id]||t.art.name)} · ${nxTag(t)}`;
    const wt=new Date(t.iso+"T12:00").toLocaleDateString("de-DE",{weekday:"short"}).replace(".","");
    const datum=`${wt} ${datumDE(t.iso).slice(0,6)}${t.zeit?`, ${t.zeit}`:""}`;
    const mein=!t._mm&&/^(klassenarbeit|test)$/.test(t.art.id)&&t.gruppe&&(t.gruppe.mehrdeutig||(t.gruppe.id&&!t.gruppe.nurKlasse));
    let titel,text,knoepfe="";
    if(t._leb){
      titel=esc(t.titel);
      const teile=[];if(t.f.length)teile.push(`${t.f.length} ${t.f.length===1?"Zeugnisfach":"Zeugnisfächer"} nicht fertig`);
      if(t.kOffen)teile.push(`Klassenbewertung: ${t.kOffen}${t.kGesamt?" von "+t.kGesamt:""} Kinder offen`);if(t.ku.length)teile.push(`${t.ku.length} eigene Kurse offen`);
      text=esc(teile.join(" · "))+` <span class="note">(Stand beim letzten Öffnen in LEB-online)</span>`;
      knoepfe=`<div class="nx-gruppen">${[...t.f.map(x=>`<span class="nx-gr offen" title="${lebNoten(x)}">${esc(x.fach)}${x.status==="angefangen"?" ·":""}</span>`),...t.ku.map(x=>`<span class="nx-gr offen">${esc(x.name)}</span>`)].join("")}</div>`;
    }else if((t.art.id==="notenschluss"&&!MIND_EINE.test(t.titel||"")&&!t.schritt.ziel)||t.art.id==="fehlstopp"){
      // Stichtag mit Prüfliste: ✓ erledigt, ○ offen (nie nur Farbe)
      titel=esc(t.titel);text=esc(t.schritt.text);
      const punkt=(ok,inhalt)=>`<li class="${ok?"ok":"offen"}"><span class="nx-haken" role="img" aria-label="${ok?"erledigt":"offen"}" title="${ok?"erledigt":"offen"}">${ok?"✓":"○"}</span><span>${inhalt}</span></li>`;
      const li=[];
      if(t.art.id==="notenschluss"){
        if(t.gruppen){const off=t.gruppen.filter(g=>g._mm.wenig).length;
          li.push(punkt(!off,`Mitarbeitsnote: ${off?`${off} von ${t.gruppen.length} Lerngruppen mit Lücken`:"alle Lerngruppen mit genug Einträgen"}<div class="nx-gruppen">${t.gruppen.map((g,j)=>`<button class="nx-gr${g._mm.wenig?" offen":""}" data-nx-mm="${i}|${j}" title="${g._mm.wenig?`${g._mm.wenig} von ${g._mm.alle} mit weniger als 2 Mitarbeitseinträgen. Klick: mündliche Note vorschlagen`:"genug Einträge. Klick: mündliche Note vorschlagen"}">${esc(g._gruppe.id)}${g._mm.wenig?` · ${g._mm.wenig}`:" ✓"}</button>`).join("")}</div>`))}
        if(t.leb==="unbekannt")li.push(punkt(false,`LEB-online: Stand unbekannt. <span class="note">Öffne einmal die Zeugnis-Liste in LEB-online, dann steht hier, was noch offen ist.</span>`));
        else if(t.leb){const L=t.leb,teile=[];if(L.f.length)teile.push(`${L.f.length} ${L.f.length===1?"Zeugnisfach":"Zeugnisfächer"}`);if(L.ku.length)teile.push(`${L.ku.length} ${L.ku.length===1?"Kurs":"Kurse"}`);if(L.kOffen)teile.push(`Klassenbewertung ${L.kOffen}${L.kGesamt?" von "+L.kGesamt:""} Kinder`);
          li.push(punkt(false,`LEB-online offen: ${esc(teile.join(", "))} <span class="note">(Stand ${esc(datumDE(L.iso).slice(0,6))})</span><div class="nx-gruppen">${[...L.f.map(x=>`<span class="nx-gr offen" title="${lebNoten(x)}">${esc(x.fach)}${x.status==="angefangen"?" ·":""}</span>`),...L.ku.map(x=>`<span class="nx-gr offen">${esc(x.name)}</span>`)].join("")}</div>`))}
        else if(!t.nurOberstufe)li.push(punkt(true,"LEB-online: nichts offen (Stand beim letzten Öffnen)"));
      }else{
        const kl=t.klassen||{gids:[]};
        if(!kl.gids.length)li.push(punkt(false,`Keine Klasse gefunden. <span class="note">Leg unter ⚙ „Meine Klasse“ fest, dann steht hier der Stand.</span>`));
        kl.gids.forEach(gid=>{const z=fzZeile(gid);li.push(punkt(z.ok,`<button class="nx-gr${z.ok?"":" offen"}" data-nx-fz="${esc(gid)}" title="Fehlzeiten-Ampel für ${esc(gid)} öffnen (dort „Frisch holen“)">${esc(gid)}</button> ${esc(z.text)}`))});
        if(kl.gids.length&&!kl.ausAmpel)li.push(`<li class="nx-tipp note">Nur deine eigene Klasse zeigen: unter ⚙ „Meine Klasse“ festlegen.</li>`);
        if(t.tage<0)li.push(punkt(false,"Fehltage in LEB-online eintragen (Konferenz-Mappe füllt sie im Bewertungsformular vor, du speicherst)"));
      }
      const k=t.schritt.kachel?ALLE.find(x=>x.id===t.schritt.kachel):null;
      const k2=t.art.id==="fehlstopp"&&t.tage<0?ALLE.find(x=>x.id==="konferenz-mappe"):null;
      knoepfe=`<ul class="nx-check">${li.join("")}</ul><div class="nx-knoepfe">${k?`<button class="btn primary small" data-nx="${i}">${esc(k.titel)}</button>`:""}${k2?`<button class="btn ghost small" data-nx-k="${i}|konferenz-mappe">${esc(k2.titel)}</button>`:""}</div>`;
    }else if(t._ile){
      titel=esc(t.titel);
      text=`${t.n} ${t.n===1?"Eintrag wartet":"Einträge warten"} auf LEB-online${t.bald?`, ${esc(NX_KURZ[t.bald.art.id]||t.bald.art.name)} ${nxTag(t.bald)}`:""}. Kürzel anklicken öffnet das Kind in LEB-online.`;
      knoepfe=`<div class="nx-gruppen">${t.kinder.map((x,j)=>`<button class="nx-gr offen" data-nx-ile="${i}|${j}" title="${esc(x.gid)}: ${x.n} vorgemerkt${x.gef?`, davon ${x.gef} schon ins Formular gefüllt`:""}. Öffnet ILE PLUS dieses Kindes in LEB-online.">${esc(x.k)} · ${x.n}</button>`).join("")}</div>`;
    }else if(t._fzFrist){
      const f=t.d.frist,kr=t.d.krank,kn=l=>new Set(l.map(x=>x.k)).size,ki=n=>n===1?"1 Kind":n+" Kinder";
      titel=esc(t.titel);
      text=[f.length?`${f.length} offene ${f.length===1?"Fehlzeit läuft":"Fehlzeiten laufen"} bald ab (${ki(kn(f))}), die erste ${nxTag(t)}.`:"",kr.length?`${kr.length} ${kr.length===1?"Krankmeldung":"Krankmeldungen"} aus IServ ${kr.length===1?"ist":"sind"} in WebUntis noch nicht entschuldigt (${ki(kn(kr))}).`:""].filter(Boolean).join(" ")+` <span class="note">(Stand ${esc(datumDE(t.d.stand).slice(0,6))})</span>`;
      knoepfe=`<div class="nx-knoepfe"><button class="btn primary small" data-nx-fz="${esc(t.gid)}">Liste ansehen</button></div>`;
    }else if(t._ilePruef){
      const u=t.u,n=ileBeobSeit(u.gid,u.k,u.beginn).length;
      titel=esc(t.titel)+` <span class="nx-bez">${esc(u.gid)}</span>`;
      text=`Begonnen am ${esc(datumDE(u.beginn))}${u.ausLeb?", Ende laut LEB-online":""}. ${n?`${n} ${n===1?"Beobachtung":"Beobachtungen"} seit Beginn liegen bereit.`:"Seit Beginn noch keine Beobachtung in der Akte."}`;
      knoepfe=`<div class="nx-knoepfe"><button class="btn primary small" data-nx-ilep="${i}">Beobachtungen ansehen</button><button class="btn ghost small" data-nx-ilel="${i}">In LEB-online öffnen</button></div>`;
    }else if(t._mm){
      titel=esc(t.titel.replace(/^Mitarbeitsnote\s*/,"").replace(/^(\d\. Quartal)\s*/,"$1, "));
      const offen=t.gruppen.filter(g=>g._mm.wenig).length;
      text=offen?`${offen} von ${t.gruppen.length} Lerngruppen mit Lücken (weniger als 2 Einträge)`:"Alle Lerngruppen haben genug Einträge";
      knoepfe=`<div class="nx-gruppen">${t.gruppen.map((g,j)=>`<button class="nx-gr${g._mm.wenig?" offen":""}" data-nx-mm="${i}|${j}" title="${g._mm.wenig?`${g._mm.wenig} von ${g._mm.alle} mit weniger als 2 Einträgen`:"genug Einträge"}">${esc(g._gruppe.id)}${g._mm.wenig?` · ${g._mm.wenig}`:""}</button>`).join("")}</div>`;
    }else{
      titel=esc(t.titel)+(t.gruppe&&t.gruppe.id&&!t.titel.toLowerCase().includes(t.gruppe.id)?` <span class="nx-bez">${esc(t.gruppe.id)}</span>`:"");
      text=esc(t.schritt.text);
      const k=t.schritt.kachel?ALLE.find(x=>x.id===t.schritt.kachel):null;
      knoepfe=`<div class="nx-knoepfe">${k?`<button class="btn primary small" data-nx="${i}">${esc(k.titel)}</button>`:""}${t.schritt.ziel?`<button class="btn primary small" data-nx-ziel="${i}" title="Dort stehen die vorgemerkten ILE-PLUS-Einträge je Kind">${esc(t.schritt.ziel.titel)}</button>`:""}${t.schritt.leb&&typeof window.saLebOeffnen==="function"?`<button class="btn ghost small" data-nx-leb="${i}">Nach LEB-online</button>`:""}</div>`;
    }
    return `<article class="nx-karte${dringend?" dringend":""}${t.tage<0&&!t._ile?" vorbei":""}${mein?" mein":""}">
      <div class="nx-zeile"><span class="nx-art"${NX_DREI_WOCHEN.has(t.art.id)&&!t._mm?' title="Stichtag aus deinem Kalender. Die Karte erscheint drei Wochen vorher und bleibt bis zwei Wochen danach."':""}>${kopfz}</span><span class="sp"></span>
        <button class="nx-mini" data-nx-spaeter="${i}" title="Eine Woche ausblenden">Später</button>
        <button class="nx-mini" data-nx-fertig="${i}" title="Erledigt, nicht mehr zeigen">✓</button></div>
      <div class="nx-datum">${mein?`<span class="nx-meine">Meine</span>`:""}<span>${esc(datum)}</span></div>
      <div class="nx-titel">${titel}</div><div class="nx-text">${text}</div>${knoepfe}</article>`};
  sec.innerHTML=kopf+(karten.length?`<div class="nx-liste">${karten.map(karte).join("")}</div>`:`<p class="note">Nichts Dringendes in den nächsten zwei Wochen.</p>`)
    +(mehr>0?`<button class="linkbtn nx-mehr" id="nx-mehr">${mehr} weitere</button>`:"");
  nxVerdrahten(sec,karten);
}
function nxVerdrahten(sec,karten){
  const q=(sel,f)=>sec.querySelectorAll(sel).forEach(b=>b.addEventListener("click",()=>f(b)));
  q("#nx-alle",()=>zeigen());q("#nx-mehr",()=>zeigen());
  q("#nx-zu",()=>{store.set("nx-zu",!store.get("nx-zu",false));naechstes()});
  q("[data-nx]",b=>{const t=karten[+b.dataset.nx];const k=ALLE.find(x=>x.id===t.schritt.kachel);if(!k)return;
    const vor={...t.schritt.vor};if(k.typ==="claude"&&(k.felder||[]).includes("thema")&&!vor.thema)vor.thema=`${typeof titelSicher==="function"?titelSicher(t.titel):t.art.name} am ${datumDE(t.iso)}`;
    oeffne(k,vor);$("#panel-slot").scrollIntoView({behavior:"smooth",block:"start"})});
  q("[data-nx-leb]",b=>{const t=karten[+b.dataset.nxLeb];if(typeof window.saLebOeffnen==="function")window.saLebOeffnen(t.gruppe.id,t.schritt.leb,{sofort:true})});
  q("[data-nx-ziel]",b=>{const z=karten[+b.dataset.nxZiel].schritt.ziel;if(window.saAnsicht&&saAnsicht.gruppe)saAnsicht.gruppe(z.gid,z.reiter)});
  q("[data-nx-k]",b=>{const id=b.dataset.nxK.split("|")[1];const k=ALLE.find(x=>x.id===id);if(k){oeffne(k,{});$("#panel-slot").scrollIntoView({behavior:"smooth",block:"start"})}});
  q("[data-nx-fz]",b=>{const gid=b.dataset.nxFz;store.set("fz-gruppe",gid);
    if(window.saAnsicht&&saAnsicht.gruppe)saAnsicht.gruppe(gid,"fehlzeiten");else if(window.saFehlzeiten)saFehlzeiten.zeigen(gid)});
  q("[data-nx-mm]",b=>{const [i,j]=b.dataset.nxMm.split("|").map(Number);const g=karten[i].gruppen[j];
    const k=ALLE.find(x=>x.id==="beob-note");if(k){oeffne(k,{gruppe:g._gruppe.id});$("#panel-slot").scrollIntoView({behavior:"smooth",block:"start"})}});
  q("[data-nx-ile]",b=>{const [i,j]=b.dataset.nxIle.split("|").map(Number);ileLebOeffnen(karten[i].kinder[j].k)});
  q("[data-nx-ilep]",b=>ilePruefDialog(karten[+b.dataset.nxIlep].u));
  q("[data-nx-ilel]",b=>ileLebOeffnen(karten[+b.dataset.nxIlel].u.k));
  q("[data-nx-spaeter]",b=>{nxSetzen(nxKey(karten[+b.dataset.nxSpaeter]),plusT(isoTag(new Date()),7));naechstes()});
  q("[data-nx-fertig]",b=>{nxSetzen(nxKey(karten[+b.dataset.nxFertig]),"erledigt");naechstes()});
}
// neu zeichnen, wann immer die Wochenansicht neu gezeichnet wird (Kalender geladen, Ordner verbunden …)
let nxT=null;const nxBald=()=>{clearTimeout(nxT);nxT=setTimeout(()=>{try{naechstes()}catch(e){console.warn("Als Nächstes:",e)}},150)};
if(typeof renderWoche==="function"){const alt=renderWoche;window.renderWoche=renderWoche=function(){const r=alt.apply(this,arguments);nxBald();return r}}
nxBald();
const knopf=$("#w-erkennen");if(knopf)knopf.addEventListener("click",zeigen);
window.saErkennung={fzNeu:gid=>{delete fzFrist[gid];delete fzInfo[gid];nxBald()},zeigen,naechstes,quartale,notenschluss,_test:{titelJahrgaenge,ileKarten,mmAnlaesse,ferienListe,ferienErinnerungen,ARTEN,gruppeErkennen,gruppeInfo,nummer,erkennen,schritt,woerter}};
})();
