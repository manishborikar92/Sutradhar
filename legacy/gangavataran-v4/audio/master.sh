#!/bin/sh
# Master the code-made score: gentle bus compression, static gain to -14 LUFS, then a peak limiter (-2 dB ceiling, ~-1.5 dBTP)
set -e
IN=${1:-score_pre.wav}; OUT=${2:-master_mix.wav}
COMP="acompressor=threshold=-18dB:ratio=1.6:attack=30:release=350:makeup=2"
LIM="aresample=192000,alimiter=limit=0.8:attack=2:release=80:level=disabled,aresample=48000"
meas(){ ffmpeg -hide_banner -nostats -i "$IN" -af "$1,ebur128" -f null - 2>&1 | grep -E "^ +I:" | tail -1 | awk '{print $2}'; }
G=0
for i in 1 2 3; do
  I=$(meas "$COMP,volume=${G}dB,$LIM")
  G=$(python3 -c "print(round($G + (-14.0 - $I), 2))")
done
ffmpeg -v error -y -i "$IN" -af "$COMP,volume=${G}dB,$LIM" -ar 48000 -c:a pcm_s16le "$OUT"
echo "gain $G"
ffmpeg -hide_banner -nostats -i "$OUT" -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:|LRA:" | tail -3
