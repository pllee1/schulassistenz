#!/bin/bash
# schulassistenz für den Mac: Schulassistenz-Helfer einrichten und aktuell halten.
# Gegenstück zu einrichten.cmd / Neuer-PC-einrichten.cmd / schulassistenz-update.ps1 unter Windows.
#
# Erstes Einrichten (Terminal öffnen, diese Zeile einfügen, Enter):
#   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/pllee1/schulassistenz/main/updater/mac/schulassistenz-mac.sh)"
#
# Aufrufe:
#   schulassistenz-mac.sh             einrichten (wie oben; mehrfach starten schadet nicht)
#   schulassistenz-mac.sh jetzt       sofort aktualisieren
#   schulassistenz-mac.sh update      Update ohne Ausgabe (läuft alle 2 Stunden und bei der Anmeldung über launchd)
#   schulassistenz-mac.sh entfernen   automatische Updates ausschalten
#
# Wo was liegt:
#   ~/Schulassistenz-Helfer/                                  der Helfer (diesen Ordner lädt Chrome)
#   ~/Library/Application Support/schulassistenz-update/      dieses Skript, Protokoll, Stand
#   ~/Library/LaunchAgents/de.schulassistenz.update.plist     Zeitplan
# Der Helfer liegt bewusst nicht im Datenordner: macOS lässt Hintergrund-Aufgaben nicht ohne Weiteres in
# „Dokumente“ oder in Cloud-Ordner (OneDrive) schreiben. Den Datenordner aktualisiert das Skript nur, wenn es darf.
# Lädt nur herunter, lädt nichts hoch. Speichert kein Passwort. Läuft mit der Bash 3.2 von macOS.

set -u
export LC_ALL=en_US.UTF-8 2>/dev/null

REPO="pllee1/schulassistenz"
BRANCH="main"
APP="$HOME/Library/Application Support/schulassistenz-update"
HELFER="$HOME/Schulassistenz-Helfer"
LABEL="de.schulassistenz.update"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG="$APP/update.log"
STAND="$APP/letzter-stand.txt"
DO_DATEI="$APP/datenordner.txt"
HELFER_QUELLE="plugin/skills/postfach-assistent/werkzeuge/iserv-helfer"
MODUS="${1:-einrichten}"
ERW_SEITE="chrome://extensions"
INTERAKTIV=1; [ "$MODUS" = "update" ] && INTERAKTIV=0

mkdir -p "$APP" 2>/dev/null
if [ -f "$APP/quelle.txt" ]; then
  q="$(tr -d ' \r\n' < "$APP/quelle.txt")"
  case "$q" in */*) echo "$q" | grep -Eq '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$' && REPO="$q" ;; esac
fi

# ---------- Ausgabe ----------
if [ -t 1 ]; then C_T=$'\033[36m'; C_OK=$'\033[32m'; C_H=$'\033[33m'; C_R=$'\033[31m'; C_0=$'\033[0m'; else C_T=""; C_OK=""; C_H=""; C_R=""; C_0=""; fi
log() {
  printf '%s  %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$1" >> "$LOG" 2>/dev/null
  [ "$INTERAKTIV" = 1 ] && printf '%s\n' "$1"
  return 0
}
titel() { printf '\n%s%s%s\n' "$C_T" "$1" "$C_0"; }
ok()    { printf '  %sok%s  %s\n' "$C_OK" "$C_0" "$1"; }
hin()   { printf '  %s->%s  %s\n' "$C_H" "$C_0" "$1"; }
info()  { printf '      %s\n' "$1"; }
frage() { # frage "Text" Standard(j|n) -> 0 = ja
  local z="[J/n]"; [ "$2" = "n" ] && z="[j/N]"
  local a=""
  printf '  ?   %s %s ' "$1" "$z"
  read -r a < /dev/tty || a=""
  a="$(printf '%s' "$a" | tr '[:upper:]' '[:lower:]')"
  [ -z "$a" ] && { [ "$2" = "j" ]; return; }
  case "$a" in j*|y*) return 0 ;; *) return 1 ;; esac
}
kurzlog() { if [ -f "$LOG" ] && [ "$(wc -l < "$LOG")" -gt 400 ]; then tail -n 300 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"; fi; }
json_text() { printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' | tr -d '\n\r'; }

# ---------- Stand für die Startseite (Einrichtung › „Automatische Updates“) ----------
stand_schreiben() { # ok|fehler  Meldung  Datenordner-Zustand
  # Auch in eine Helfer-Fassung im Datenordner (falls Chrome den Helfer von dort lädt)
  local sha="" ziel do_ord inhalt
  [ -f "$STAND" ] && sha="$(head -c 7 "$STAND")"
  inhalt="$(printf '{"system":"mac","geprueft":"%s","stand":"%s","ok":%s,"meldung":"%s","datenordner":"%s"}' \
    "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" "$sha" "$([ "$1" = ok ] && echo true || echo false)" "$(json_text "$2")" "$3")"
  do_ord="$(datenordner)"
  for ziel in "$HELFER" "${do_ord:+$do_ord/werkzeuge/iserv-helfer}"; do
    [ -n "$ziel" ] && [ -f "$ziel/manifest.json" ] || continue
    printf '%s\n' "$inhalt" > "$ziel/update-stand.json.tmp" 2>/dev/null && mv -f "$ziel/update-stand.json.tmp" "$ziel/update-stand.json" 2>/dev/null
  done
  return 0
}

# ---------- Dateien abgleichen: nur Geänderte ersetzen, nie löschen ----------
GESPERRT='(^|/)(meine-einstellungen\.js|nicht-ersetzen\.txt|quelle\.txt)$|^(profil|planung|lerngruppen|kuerzellisten|ausgaben|archiv|material)/'
NEU=0; FEHLER=0; NEU_LISTE=""
datei_setzen() { # Quelle  Ziel  Anzeigename
  if [ -f "$2" ] && cmp -s "$1" "$2"; then return 0; fi
  if mkdir -p "$(dirname "$2")" 2>/dev/null && cp -f "$1" "$2.sa-neu" 2>/dev/null && mv -f "$2.sa-neu" "$2" 2>/dev/null; then
    NEU=$((NEU + 1)); NEU_LISTE="$NEU_LISTE, $3"
  else
    rm -f "$2.sa-neu" 2>/dev/null
    FEHLER=$((FEHLER + 1)); log "Fehler bei $3 (kein Schreibrecht?)"
  fi
}
ordner_setzen() { # Quellordner  Zielordner  Präfix für Anzeige/Sperrliste  Ausnahmen-Datei
  local von="$1" nach="$2" pre="$3" aus="$4" f rel relk manifest=""
  [ -d "$von" ] || return 0
  while IFS= read -r -d '' f; do
    rel="${f#"$von"/}"
    relk="$(printf '%s' "$pre$rel" | tr '[:upper:]' '[:lower:]')"
    printf '%s' "$relk" | grep -Eq "$GESPERRT" && continue
    if [ -n "$aus" ] && [ -f "$aus" ] && grep -v '^#' "$aus" | tr '[:upper:]' '[:lower:]' | tr '\\' '/' | sed -e 's#^/##' -e 's/[[:space:]]*$//' | grep -Fxq "$relk"; then continue; fi
    if [ "$rel" = "manifest.json" ]; then manifest="$f"; continue; fi   # zuletzt, damit der Helfer erst neu lädt, wenn alles da ist
    datei_setzen "$f" "$nach/$rel" "$pre$rel"
  done < <(find "$von" -type f ! -name '.DS_Store' -print0)
  [ -n "$manifest" ] && datei_setzen "$manifest" "$nach/manifest.json" "${pre}manifest.json"
  return 0
}

datenordner() { [ -f "$DO_DATEI" ] && head -n 1 "$DO_DATEI" | tr -d '\r'; }

TMP_ORD=""
aufraeumen() { rmdir "$APP/.sperre" 2>/dev/null; [ -n "$TMP_ORD" ] && rm -rf "$TMP_ORD"; TMP_ORD=""; return 0; }
trap aufraeumen EXIT
aktualisieren() { # $1 = 1: auch ohne neuen Stand alles prüfen. Nur ein Lauf gleichzeitig.
  if ! mkdir "$APP/.sperre" 2>/dev/null; then
    # Eine ältere Sperre (abgestürzter Lauf) nach 30 Minuten aufheben
    if [ -n "$(find "$APP/.sperre" -maxdepth 0 -mmin +30 2>/dev/null)" ]; then rmdir "$APP/.sperre" 2>/dev/null; mkdir "$APP/.sperre" 2>/dev/null || return 0; else return 0; fi
  fi
  local r=0
  _aktualisieren "$1" || r=$?
  aufraeumen
  return $r
}
_aktualisieren() {
  local erzwingen="$1" sha="" alt="" tmp qr do_ord do_zustand="aus" i
  kurzlog
  for i in 1 2 3 4; do
    sha="$(curl -fsS --max-time 20 -H 'Accept: application/vnd.github.sha' -H 'User-Agent: schulassistenz-update' "https://api.github.com/repos/$REPO/commits/$BRANCH" 2>/dev/null | tr -d '\r\n ')"
    [ -n "$sha" ] && break
    [ "$INTERAKTIV" = 1 ] && break
    sleep $((15 * i))
  done
  alt="$(cat "$STAND" 2>/dev/null)"
  do_ord="$(datenordner)"
  if [ -n "$sha" ] && [ "$sha" = "$alt" ] && [ "$erzwingen" != 1 ] && [ -f "$HELFER/manifest.json" ]; then
    stand_schreiben ok "" "$( [ -n "$do_ord" ] && echo unveraendert || echo aus )"; return 0
  fi
  if [ -z "$sha" ]; then
    log "GitHub nicht erreichbar. Internetverbindung prüfen; es wird später erneut versucht."
    stand_schreiben fehler "GitHub war nicht erreichbar." "aus"; return 1
  fi

  tmp="$(mktemp -d "${TMPDIR:-/tmp}/sa-update.XXXXXX")"; TMP_ORD="$tmp"
  if ! curl -fsSL --max-time 300 -H 'User-Agent: schulassistenz-update' -o "$tmp/repo.zip" "https://codeload.github.com/$REPO/zip/refs/heads/$BRANCH"; then
    log "Herunterladen hat nicht geklappt."; stand_schreiben fehler "Herunterladen hat nicht geklappt." "aus"; return 1
  fi
  if ! unzip -q "$tmp/repo.zip" -d "$tmp/x"; then
    log "Die heruntergeladene Datei war beschädigt."; stand_schreiben fehler "Download beschädigt." "aus"; return 1
  fi
  qr="$(find "$tmp/x" -mindepth 1 -maxdepth 1 -type d | head -n 1)"
  if [ -z "$qr" ] || [ ! -f "$qr/$HELFER_QUELLE/manifest.json" ]; then
    log "Im Download fehlt der Helfer."; stand_schreiben fehler "Download unvollständig." "aus"; return 1
  fi

  NEU=0; FEHLER=0; NEU_LISTE=""
  # 1) Das Skript selbst (für die nächsten Läufe)
  if [ -f "$qr/updater/mac/schulassistenz-mac.sh" ]; then
    datei_setzen "$qr/updater/mac/schulassistenz-mac.sh" "$APP/schulassistenz-mac.sh" "schulassistenz-mac.sh"
    chmod +x "$APP/schulassistenz-mac.sh" 2>/dev/null
  fi
  # 2) Der Helfer in ~/Schulassistenz-Helfer
  local f0=$FEHLER
  ordner_setzen "$qr/$HELFER_QUELLE" "$HELFER" "" ""
  local helfer_fehler=$((FEHLER - f0))
  # 3) Datenordner, wenn bekannt (nach updater/zuordnung.txt, wie unter Windows)
  if [ -n "$do_ord" ] && [ -d "$do_ord/werkzeuge" ]; then
    local vor=$FEHLER zeile von nach
    while IFS= read -r zeile || [ -n "$zeile" ]; do
      zeile="$(printf '%s' "$zeile" | tr -d '\r')"
      case "$zeile" in ''|'#'*) continue ;; *'=>'*) ;; *) continue ;; esac
      von="$(printf '%s' "${zeile%%=>*}" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"
      nach="$(printf '%s' "${zeile#*=>}" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"
      case "$nach" in /*|*..*) continue ;; esac
      case "$nach" in *.cmd|*.ps1) continue ;; esac            # Windows-Dateien braucht der Mac nicht
      # Den Helfer nur dann auch im Datenordner pflegen, wenn er dort schon liegt (z. B. von der KI bereitgestellt)
      if [ "$von" = "$HELFER_QUELLE/" ] && [ ! -f "$do_ord/werkzeuge/iserv-helfer/manifest.json" ]; then continue; fi
      case "$von" in
        */) ordner_setzen "$qr/${von%/}" "$do_ord/${nach%/}" "${nach%/}/" "$do_ord/werkzeuge/updater/nicht-ersetzen.txt" ;;
        *)  [ -f "$qr/$von" ] || continue
            printf '%s' "$(printf '%s' "$nach" | tr '[:upper:]' '[:lower:]')" | grep -Eq "$GESPERRT" && continue
            datei_setzen "$qr/$von" "$do_ord/$nach" "$nach" ;;
      esac
    done < "$qr/updater/zuordnung.txt"
    if [ "$FEHLER" -gt "$vor" ]; then do_zustand="fehler"; else do_zustand="ok"; fi
  fi

  local ver=""
  ver="Helfer $(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$qr/$HELFER_QUELLE/manifest.json" | head -n 1)"
  if [ "$NEU" -gt 0 ]; then log "Aktualisiert ($ver): ${NEU_LISTE#, }"; elif [ "$INTERAKTIV" = 1 ]; then log "Alles aktuell ($ver)."; fi
  if [ "$helfer_fehler" -eq 0 ]; then
    printf '%s' "$sha" > "$STAND"
    if [ "$do_zustand" = "fehler" ]; then
      stand_schreiben ok "Der Datenordner ließ sich nicht aktualisieren (macOS erlaubt es im Hintergrund nicht). Der Helfer ist aktuell." "$do_zustand"
    else stand_schreiben ok "" "$do_zustand"; fi
  else
    stand_schreiben fehler "Einzelne Dateien des Helfers ließen sich nicht ersetzen." "$do_zustand"; return 1
  fi
  return 0
}

zeitplan_an() {
  mkdir -p "$HOME/Library/LaunchAgents"
  cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$APP/schulassistenz-mac.sh</string><string>update</string></array>
  <key>RunAtLoad</key><true/>
  <key>StartInterval</key><integer>7200</integer>
  <key>ProcessType</key><string>Background</string>
  <key>LowPriorityIO</key><true/>
  <key>StandardOutPath</key><string>/dev/null</string>
  <key>StandardErrorPath</key><string>/dev/null</string>
</dict>
</plist>
EOF
  launchctl bootout "gui/$(id -u)/$LABEL" >/dev/null 2>&1 || launchctl unload "$PLIST" >/dev/null 2>&1
  if launchctl bootstrap "gui/$(id -u)" "$PLIST" >/dev/null 2>&1 || launchctl load -w "$PLIST" >/dev/null 2>&1; then return 0; fi
  return 1
}

# ---------- Chrome / Edge ----------
browser_finden() {
  BROWSER=""; BROWSER_BIN=""; BROWSER_DATEN=""; ERW_SEITE=""
  local a
  for a in "/Applications/Google Chrome.app" "$HOME/Applications/Google Chrome.app"; do
    if [ -x "$a/Contents/MacOS/Google Chrome" ]; then BROWSER="Chrome"; BROWSER_BIN="$a/Contents/MacOS/Google Chrome"; BROWSER_DATEN="$HOME/Library/Application Support/Google/Chrome"; ERW_SEITE="chrome://extensions"; return 0; fi
  done
  for a in "/Applications/Microsoft Edge.app" "$HOME/Applications/Microsoft Edge.app"; do
    if [ -x "$a/Contents/MacOS/Microsoft Edge" ]; then BROWSER="Edge"; BROWSER_BIN="$a/Contents/MacOS/Microsoft Edge"; BROWSER_DATEN="$HOME/Library/Application Support/Microsoft Edge"; ERW_SEITE="edge://extensions"; return 0; fi
  done
  return 1
}
helfer_geladen() { # sucht den Helfer-Ordner in den Profil-Einstellungen von Chrome/Edge
  [ -d "$BROWSER_DATEN" ] || return 1
  local p
  for p in "$BROWSER_DATEN"/Default "$BROWSER_DATEN"/Profile*; do
    [ -d "$p" ] || continue
    grep -Fqs "\"$HELFER\"" "$p/Secure Preferences" "$p/Preferences" 2>/dev/null && return 0
  done
  return 1
}

profil_wert() { # Datei Schlüssel -> Wert aus profil.md (Zeile "  schluessel: wert")
  [ -f "$1" ] || return 0
  sed -n "s/^[[:space:]]*$2:[[:space:]]*\\([^#]*\\).*/\\1/p" "$1" | head -n 1 | sed -e 's/[[:space:]]*$//' -e "s/^[\"']//" -e "s/[\"']$//" | grep -v '<'
}

# ================= Aufrufe =================
if [ "$(uname -s)" != "Darwin" ]; then echo "Dieses Skript ist für den Mac. Unter Windows: Neuer-PC-einrichten.cmd im Datenordner."; exit 1; fi

case "$MODUS" in
  update) aktualisieren 0; exit $? ;;
  jetzt)  aktualisieren 1; r=$?; [ $r -eq 0 ] && echo "Fertig. Offene IServ-Tabs einmal neu laden (⌘R)."; exit $r ;;
  entfernen)
    launchctl bootout "gui/$(id -u)/$LABEL" >/dev/null 2>&1 || launchctl unload "$PLIST" >/dev/null 2>&1
    rm -f "$PLIST"
    echo "Automatische Updates sind auf diesem Mac ausgeschaltet."
    echo "Der Helfer bleibt in $HELFER. Wer ihn ganz entfernen will: in $ERW_SEITE entfernen, dann den Ordner löschen."
    exit 0 ;;
  einrichten) ;;
  *) echo "Unbekannter Aufruf: $MODUS (einrichten | jetzt | update | entfernen)"; exit 1 ;;
esac

OFFEN=""
offen() { OFFEN="$OFFEN
  - $1"; }

printf '%sschulassistenz: Mac einrichten%s\n' "$C_T" "$C_0"
info "Mehrfach starten schadet nicht: Es ändert nur, was noch fehlt."

# ---------- 1. Helfer holen ----------
titel "1. Schulassistenz-Helfer holen"
command -v curl >/dev/null && command -v unzip >/dev/null || { hin "curl oder unzip fehlt. Das ist ungewöhnlich; bitte macOS aktualisieren."; exit 1; }
if aktualisieren 1; then
  v="$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$HELFER/manifest.json" 2>/dev/null | head -n 1)"
  ok "Helfer $v liegt in $HELFER"
else
  hin "Der Helfer ließ sich nicht holen. Internet prüfen und diese Zeile noch einmal starten."; exit 1
fi

# ---------- 2. Datenordner ----------
titel "2. Datenordner"
DO="${SA_DATENORDNER:-}"
[ -z "$DO" ] && DO="$(datenordner)"
if [ -n "$DO" ] && [ -d "$DO/werkzeuge" -o -d "$DO/profil" ]; then
  ok "Datenordner: $DO"
else
  info "Der Datenordner ist der Ordner mit profil/ und werkzeuge/ (Profil, Planung, Einstellungen)."
  info "Gibt es ihn schon (von der KI angelegt oder über OneDrive von einem anderen Rechner), zieh ihn jetzt"
  info "aus dem Finder in dieses Fenster und drück Enter. Noch keinen? Einfach Enter: Die Startseite legt ihn später an."
  printf '  ?   Datenordner: '
  read -r DO < /dev/tty || DO=""
  DO="$(printf '%s' "$DO" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' -e "s/^'//" -e "s/'$//" -e 's/\\ / /g')"
  DO="${DO%/}"
  if [ -n "$DO" ] && [ -d "$DO" ]; then
    [ -d "$DO/werkzeuge" ] || [ -d "$DO/profil" ] || hin "In diesem Ordner fehlen profil/ und werkzeuge/. Ich nehme ihn trotzdem; prüf, ob es der richtige ist."
    ok "Datenordner: $DO"
  elif [ -n "$DO" ]; then hin "Diesen Ordner gibt es nicht: $DO"; DO=""
  else info "übersprungen"; fi
fi
if [ -n "$DO" ]; then
  printf '%s\n' "$DO" > "$DO_DATEI"
  if [ -d "$DO/werkzeuge" ]; then
    INTERAKTIV=0; aktualisieren 1 >/dev/null 2>&1; INTERAKTIV=1
    if grep -q '"datenordner":"fehler"' "$HELFER/update-stand.json" 2>/dev/null; then
      hin "Werkzeuge im Datenordner ließen sich nicht aktualisieren. Fragt macOS nach dem Zugriff auf Ordner, bitte „Erlauben“."
    else ok "Werkzeuge im Datenordner sind aktuell"; fi
  fi
  case "$DO" in *CloudStorage/OneDrive*|*OneDrive*) info "OneDrive: Rechtsklick auf den Datenordner › „Immer auf diesem Gerät behalten“, damit alles offline da ist." ;; esac
else rm -f "$DO_DATEI"; fi

# ---------- 3. Automatische Updates ----------
titel "3. Automatische Updates"
if zeitplan_an; then
  ok "Update bei jeder Anmeldung und alle 2 Stunden"
  info "macOS meldet dazu einmal „Hintergrundobjekt hinzugefügt“ (bash). Das ist dieser Zeitplan."
else hin "Zeitplan ließ sich nicht anlegen. Updates gehen dann von Hand: diese Zeile wieder starten."; offen "Automatische Updates (Zeile noch einmal starten)"; fi

# ---------- 4. IServ im Finder (optional, für die KI-App) ----------
titel "4. IServ im Finder (optional)"
WEB=""
[ -n "$DO" ] && WEB="$(profil_wert "$DO/profil/profil.md" schuelerdaten_web)"
info "Die Startseite liest die Schülerdaten auf IServ über den Helfer, dafür ist hier nichts nötig."
info "Nur wenn die KI-App direkt im IServ-Ordner lesen soll, verbindest du IServ im Finder."
if [ -n "$WEB" ]; then
  BASIS="$(printf '%s' "$WEB" | sed -n 's#^\(https://[^/]*/webdav/Files\).*#\1#p')"
  if [ -n "$BASIS" ] && frage "IServ-Ordner „Eigene“ jetzt im Finder verbinden ($BASIS)?" n; then
    info "macOS fragt gleich nach IServ-Benutzername und Passwort. „Im Schlüsselbund sichern“ ist freiwillig."
    if osascript -e "mount volume \"$BASIS\"" >/dev/null 2>&1; then
      ok "Verbunden. Der Ordner erscheint im Finder links unter „Orte“."
      info "Nach einem Neustart: Finder › Gehe zu › Mit Server verbinden (⌘K) › $BASIS"
    else hin "Verbinden hat nicht geklappt. Finder › Gehe zu › Mit Server verbinden (⌘K) › $BASIS"; fi
  fi
else
  info "Bei Bedarf: Finder › Gehe zu › Mit Server verbinden (⌘K) › https://<eure-iserv-adresse>/webdav/Files"
fi

# ---------- 5. Helfer in Chrome laden ----------
titel "5. Schulassistenz-Helfer in Chrome"
if ! browser_finden; then
  hin "Google Chrome ist nicht installiert. Bitte Chrome installieren (google.com/chrome) und diese Zeile noch einmal starten."
  offen "Chrome installieren, dann Helfer laden"
elif helfer_geladen; then
  ok "Der Helfer ist in $BROWSER schon geladen. Neue Fassungen lädt er von selbst."
else
  printf '%s' "$HELFER" | pbcopy 2>/dev/null && KOPIERT=1 || KOPIERT=0
  ( "$BROWSER_BIN" "$ERW_SEITE" >/dev/null 2>&1 & ) 2>/dev/null
  info "$BROWSER öffnet jetzt die Erweiterungen (sonst $ERW_SEITE in die Adresszeile eingeben). Dort:"
  info "  a) oben rechts „Entwicklermodus“ einschalten"
  info "  b) „Entpackte Erweiterung laden“ klicken"
  if [ "$KOPIERT" = 1 ]; then info "  c) im Fenster ⌘⇧G drücken, mit ⌘V einfügen, Enter, dann „Auswählen“"
  else info "  c) im Fenster ⌘⇧G drücken, $HELFER eintippen, Enter, dann „Auswählen“"; fi
  info "     (der Ordner heißt „Schulassistenz-Helfer“ und liegt in deinem Benutzerordner)"
  info "  d) Puzzle-Symbol oben rechts › beim Schulassistenz-Helfer die Pinnnadel setzen"
  printf '  ?   Enter drücken, wenn der Helfer geladen ist '
  read -r _ < /dev/tty
  sleep 2
  if helfer_geladen; then ok "Helfer erkannt"; else hin "Noch nicht erkannt (Chrome speichert das manchmal erst später). Falls er fehlt: Schritte oben wiederholen."; fi
fi

# ---------- 6. Zum Schluss ----------
titel "6. Noch zwei Dinge von Hand"
info "Startseite: auf das Heft-Symbol des Helfers klicken. Beim ersten Mal führt sie in 5 Schritten durch die Einrichtung."
[ -n "$DO" ] && info "  - „Datenordner verbinden“: im Fenster ⌘⇧G, Pfad einfügen (liegt gleich in der Zwischenablage), Enter"
info "Claude-App: unter „Ordner“ den Datenordner freigeben${DO:+:}"
[ -n "$DO" ] && info "  - $DO"
[ -n "$DO" ] && printf '%s' "$DO" | pbcopy 2>/dev/null

echo
if [ -n "$OFFEN" ]; then printf '%sNoch offen:%s%s\n' "$C_H" "$C_0" "$OFFEN"
else printf '%sFertig. Ab jetzt hält sich der Helfer auf diesem Mac von selbst aktuell.%s\n' "$C_OK" "$C_0"; fi
info "Protokoll: $LOG"
