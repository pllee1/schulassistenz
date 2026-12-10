"""Erzeugt Probedateien mit ERFUNDENEN Namen (aus der Demo-Kürzelliste der 10d) für den Pseudonymisierer.
Aufruf: python3 demo/material.py <zielordner>"""
import sys, os
from docx import Document
from openpyxl import Workbook

VOR = ["Mila","Jonas","Leni","Elias","Ida","Noah","Frieda","Paul-Luca","Emma","Ben","Lotta","Finn","Hanna","Mats","Marie","Theo","Ella","Anton","Juna","Karl","Nele","Ole","Lia","Emil","Romy","Linus","Merle","Jakob","Pia","Levi","Mara","Tom","Greta","Henri","Zoe","Milan","Alma","Moritz","Lina","Vincent","Clara","Jannik","Selma","Oskar","Wilma","Bruno","Luisa","Matteo","Edda","Jona"]
NACH = ["Ahornfeld","Birkenhain","Dachsberg","Eichenrode","Feldlerch","Ginsterwald","Habichtsee","Immenhof-Brandt","Kranichtal","Lindenmoor","Mohnwiese","Nesselbach","Otterbusch","Pappelgrund","Quellenstein","Rabeneck","Schlehdorn","Tannenbühl","Ulmenkamp","Vogelsang-Wiederhold","Weidenbruch","Zaunkönig","Apfelgarten","Buchenhang","Distelfink","Erlengrund","Fuchsbau","Grünspecht","Holunderweg","Igelkamp","Kiefernhöhe","Lerchenfeld","Mistelberg","Nussbaum-Kerner","Ortolanweg","Pfauenhof","Rosenhecke","Sanddorn","Thymianweg","Wacholder","Brombeerhof","Dohlenstein","Eschenweg","Falkenried","Hagebutt","Kastanienhof","Lavendelgrund","Moorlinde","Schwalbenkamp","Wiesengrund"]
name = lambda i: (VOR[i % len(VOR)], NACH[(i * 3) % len(NACH)])   # 10d: start 0, wie demo-modus.js
ziel = sys.argv[1]; os.makedirs(ziel, exist_ok=True)
a, b, c = name(6), name(12), name(3)
d = Document()
d.add_heading("Rückmeldung zum Elterngespräch", 1)
d.add_paragraph(f"Liebe Frau {a[1]},")
d.add_paragraph(f"vielen Dank für das Gespräch am Dienstag. Wie besprochen, zeichnen Sie das Hausaufgabenheft von {a[0]} ab jetzt wöchentlich ab. "
                f"{a[0]} {a[1]} hat sich in Informatik zuletzt deutlich gesteigert, vor allem im Projekt mit {b[0]} {b[1]}.")
d.add_paragraph(f"Zur Klassenarbeit: {a[0]} hat 18 von 30 Punkten erreicht (Note 3). Die Nachschreibarbeit von {c[0]} {c[1]} findet am Montag statt.")
d.add_paragraph("Im Januar schauen wir gemeinsam, ob die Vereinbarung hilft.")
d.add_paragraph("Viele Grüße")
d.core_properties.author = "Demo"
d.save(os.path.join(ziel, f"Elternbrief_{a[1]}.docx"))
wb = Workbook(); ws = wb.active; ws.title = "Klassenarbeit 1"
ws.append(["Vorname", "Nachname", "Aufgabe 1", "Aufgabe 2", "Aufgabe 3", "Punkte", "Note"])
import random; random.seed(7)
for i in range(21):
    v, n = name(i); p = [random.randint(3, 10), random.randint(2, 10), random.randint(0, 10)]
    s = sum(p); note = 1 if s >= 27 else 2 if s >= 23 else 3 if s >= 19 else 4 if s >= 15 else 5 if s >= 8 else 6
    ws.append([v, n, *p, s, note])
wb.properties.creator = "Demo"
wb.save(os.path.join(ziel, "Klassenarbeit-1_10d_Ergebnisse.xlsx"))
with open(os.path.join(ziel, "LIESMICH.txt"), "w", encoding="utf-8") as f:
    f.write("Probedateien für den Pseudonymisierer. Alle Namen sind erfunden (Demo-Kürzelliste der 10d).\n"
            "Werkzeuge › Pseudonymisierer › „Meine Kürzellisten von der Startseite übernehmen“, dann Reiter 2 und eine Datei hineinziehen.\n")
print("Material:", os.listdir(ziel))
