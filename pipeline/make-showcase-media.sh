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
    if ffmpeg -filters 2>/dev/null | rg -q ' flite '; then
      voice=slt
      if [ "$n" = b ]; then voice=rms; fi
      ffmpeg -nostdin -hide_banner -loglevel error -y -f lavfi \
        -i "flite=textfile=account-$n.reference.txt:voice=$voice" -ar 16000 "account-$n.wav"
    elif command -v say >/dev/null 2>&1; then
      say -v Samantha -f "account-$n.reference.txt" -o "account-$n.aiff"
      ffmpeg -nostdin -v error -y -i "account-$n.aiff" -ar 16000 "account-$n.wav"
    else
      printf '%s\n' 'Provide two synthetic recordings or install FFmpeg with libflite.' >&2
      exit 1
    fi
    ffmpeg -nostdin -hide_banner -loglevel error -y -i "account-$n.wav" \
      -f lavfi -i "color=c=0x122334:s=640x360:r=24" \
      -map 1:v:0 -map 0:a:0 -t 30 -c:v libx264 -pix_fmt yuv420p \
      -c:a aac -shortest -movflags +faststart "account-$n.mp4"
  done
)
