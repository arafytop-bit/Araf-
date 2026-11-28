#!/usr/bin/env bash
# Full render of the LifeStory composition in 4 chunks (H.264 CRF 16, yuv420p, BT.709 limited range, no audio),
# lossless concat, then mux the master mix as AAC 48 kHz. Resumable: finished chunks are kept.
set -euo pipefail
B=${CHROME:-/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell}
OUT=work/p2/render; mkdir -p $OUT
TOTAL=$(python3 -c "import json;print(json.load(open('work/p2/edit_plan.json'))['total_frames'])")
N=4; STEP=$(( (TOTAL + N - 1) / N ))
cd render
for i in $(seq 0 $((N-1))); do
  A=$(( i*STEP )); Z=$(( (i+1)*STEP - 1 )); [ $Z -ge $TOTAL ] && Z=$((TOTAL-1))
  [ -f ../$OUT/chunk$i.mp4 ] && continue
  npx remotion render src/index.ts LifeStory ../$OUT/chunk$i.tmp.mp4 --frames=$A-$Z --codec=h264 --crf=16 \
    --pixel-format=yuv420p --color-space=bt709 --muted --concurrency=4 --browser-executable=$B --log=error
  mv ../$OUT/chunk$i.tmp.mp4 ../$OUT/chunk$i.mp4
done
cd ..
: > $OUT/list.txt; for i in $(seq 0 $((N-1))); do echo "file 'chunk$i.mp4'" >> $OUT/list.txt; done
ffmpeg -v error -y -f concat -safe 0 -i $OUT/list.txt -c copy $OUT/video.mp4
python3 template/scripts/p04b_mux.py $OUT/video.mp4 work/p2/final.mp4     # AAC 48 kHz, true peak verified after encoding
echo RENDER_DONE
