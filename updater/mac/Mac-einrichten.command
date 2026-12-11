#!/bin/bash
# schulassistenz: diesen Mac einrichten (Doppelklick). Liegt im Datenordner unter werkzeuge/updater/mac/.
# Öffnet sich nichts? Terminal öffnen, "bash " tippen, diese Datei ins Fenster ziehen, Enter.
HIER="$(cd "$(dirname "$0")" && pwd)"
DO="$(cd "$HIER/../../.." 2>/dev/null && pwd)"          # werkzeuge/updater/mac -> Datenordner
[ -d "$DO/werkzeuge" ] || DO=""
SA_DATENORDNER="$DO" /bin/bash "$HIER/schulassistenz-mac.sh" einrichten
echo
read -r -p "Enter drücken zum Schließen " _
