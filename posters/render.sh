#!/bin/bash
# render.sh <folder with the html files> <output folder>: PNG pictures at twice the size, two at a time
D=$(cygpath -m "$1"); O=$(cygpath -m "$2"); mkdir -p "$2"; T=$(mktemp -d)
shot() { n=$(basename "$1" .html); "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --user-data-dir="$(cygpath -m $T)/$n" --hide-scrollbars --allow-file-access-from-files --window-size=1080,1350 --force-device-scale-factor=2 --screenshot="$O/$n.png" "file:///$D/$n.html" 2>/dev/null; }
i=0; for f in "$1"/*.html; do shot "$f" & i=$((i+1)); [ $((i % 2)) = 0 ] && wait; done; wait; rm -rf "$T"; ls "$2"
