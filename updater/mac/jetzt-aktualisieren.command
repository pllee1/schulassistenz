#!/bin/bash
# schulassistenz: sofort aktualisieren (Doppelklick).
# Öffnet sich nichts? Terminal öffnen, "bash " tippen, diese Datei ins Fenster ziehen, Enter.
APP="$HOME/Library/Application Support/schulassistenz-update/schulassistenz-mac.sh"
[ -f "$APP" ] || APP="$(cd "$(dirname "$0")" && pwd)/schulassistenz-mac.sh"
/bin/bash "$APP" jetzt
echo
read -r -p "Enter drücken zum Schließen " _
