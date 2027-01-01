#!/bin/sh
# Renders the whole pour into site/pour, once lit for the white page and once for the black.
# One at a time and with breaks, so you can keep using the computer. Nothing on the site changes until all of it is done.
# Usage: sh render.sh SOMEWHERE_FOR_BIG_FILES   (run it again to carry on where it stopped)
cd "$(dirname "$0")" || exit 1
B=/Applications/Blender.app/Contents/MacOS/Blender; W=$1; mkdir -p "$W/light" "$W/dark" "$W/web"
$B --background --factory-startup --python pour.py -- track "$W/web" 180 > "$W/track.txt" 2>&1
for LOOK in light dark; do
  # Every 8th picture first, so problems show up early, then the ones in between.
  LEFT=$(python3 -c "
import os
seen=[]
for s in (8,4,2,1): seen+=[i for i in [*range(0,180,s),179] if i not in seen]
print(*[i for i in seen if not os.path.exists(f'$W/$LOOK/{i:03d}.png')],sep=',')")
  [ -z "$LEFT" ] || nice -n 15 $B --background --factory-startup --python pour.py -- $LOOK "$W/$LOOK" 180 1600 40 "$LEFT" > "$W/$LOOK.txt" 2>&1
done
grep -il "error\|traceback" "$W"/*.txt && exit 1
[ "$(ls "$W"/light/*.png "$W"/dark/*.png | wc -l)" -eq 360 ] || { echo "some pictures are missing"; exit 1; }
nice -n 15 python3 pack.py "$W" "$W/web" && cp -R "$W/web/" ../pour/ && du -sh ../pour/*
