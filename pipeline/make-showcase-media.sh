#!/bin/sh
set -eu
out=${1:-showcase-demo}
mkdir -p "$out"
# Simulated statements from a fictional equipment delivery, not people or case evidence.
printf '%s\n' 'The delivery truck stopped at the gate. The gate was open.' > "$out/account-a.reference.txt"
printf '%s\n' 'The delivery truck stopped at the gate. The gate was closed.' > "$out/account-b.reference.txt"
(
  cd "$out"
  for n in a b; do
    voice=slt
    if [ "$n" = b ]; then voice=rms; fi
    ffmpeg -nostdin -hide_banner -loglevel error -y -f lavfi \
      -i "flite=textfile=account-$n.reference.txt:voice=$voice" \
      -f lavfi -i "color=c=0x122334:s=640x360:r=24" \
      -map 1:v:0 -map 0:a:0 -af "atempo=0.88,adelay=500,apad=pad_dur=0.5" -c:v libx264 -pix_fmt yuv420p \
      -c:a aac -shortest -movflags +faststart "account-$n.mp4"
  done
)
