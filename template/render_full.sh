#!/usr/bin/env bash
# Full render of the LifeStory composition (H.264 CRF 16, yuv420p, BT.709 limited range, no audio), lossless concat,
# then mux the master mix as AAC 48 kHz. Resumable: finished chunks are kept.
#
# Speed: headless Chrome rasterises every tab of one browser in a single GPU process (software GL), so one render
# with --concurrency=4 keeps ~1.5 cores busy. Separate render processes each get their own browser and rasteriser,
# so this bundles once and runs PAR single-worker renders side by side (measured: 2x faster on 4 cores). Chunks
# run in film order, so the first minutes finish first.
#   CHUNKS (default 8) and PAR (default: number of cores) can be set in the environment.
set -euo pipefail
B=${CHROME:-/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell}
OUT=work/p2/render; mkdir -p $OUT
TOTAL=$(python3 -c "import json;print(json.load(open('work/p2/edit_plan.json'))['total_frames'])")
N=${CHUNKS:-8}; PAR=${PAR:-$(nproc)}; STEP=$(( (TOTAL + N - 1) / N ))
ROOT=$(pwd)
(cd render && npx remotion bundle src/index.ts --out-dir="$ROOT/$OUT/bundle" --log=error)
render_chunk() {
  local i=$1 A Z
  A=$(( i*STEP )); Z=$(( (i+1)*STEP - 1 )); [ $Z -ge $TOTAL ] && Z=$((TOTAL-1))
  [ -f $OUT/chunk$i.mp4 ] && return 0
  (cd render && npx remotion render "$ROOT/$OUT/bundle" LifeStory "$ROOT/$OUT/chunk$i.tmp.mp4" --frames=$A-$Z --codec=h264 \
    --crf=16 --pixel-format=yuv420p --color-space=bt709 --muted --concurrency=1 --browser-executable=$B --log=error)
  mv $OUT/chunk$i.tmp.mp4 $OUT/chunk$i.mp4
  echo "CHUNK_DONE $i"
}
running=0
for i in $(seq 0 $((N-1))); do
  render_chunk $i &
  running=$((running+1))
  if [ $running -ge $PAR ]; then wait -n; running=$((running-1)); fi
done
wait
for i in $(seq 0 $((N-1))); do [ -f $OUT/chunk$i.mp4 ] || { echo "chunk $i missing"; exit 1; }; done
: > $OUT/list.txt; for i in $(seq 0 $((N-1))); do echo "file 'chunk$i.mp4'" >> $OUT/list.txt; done
ffmpeg -v error -y -f concat -safe 0 -i $OUT/list.txt -c copy $OUT/video.mp4
python3 template/scripts/p04b_mux.py $OUT/video.mp4 work/p2/final.mp4     # AAC 48 kHz, true peak verified after encoding
echo RENDER_DONE
