#!/usr/bin/env bash
# One command, new video: your takes + transcript (project.json) and the creative beats (beats.py) in, a checked
# MP4 out. Every timestamp comes from the alignment and the edit plan; nothing in this chain is typed by hand.
#
#   bash template/run.sh [template/input/project.json] [template/input/beats.py]
#
# Steps: 1 assemble + process the voice -> 2 align words (two methods + tie-break) -> 1b tighten pauses (only when
#        project.json allows it) -> 3/4 structure map + edit plan -> 4b pacing + camera -> 4c sound design from your
#        SFX library (when one is given) -> 4d captions .srt -> 6 music bed, SFX, mix, master -> probe render +
#        layout checks -> 7 full render + mux -> 8 checks on the MP4 -> contact sheet + report
#
#   SFX_DIR=<folder of sound effects>   catalogue that library once (CLAP audition) and design the SFX from it;
#                                        without it (and without an existing work/sfx_lib/catalog.json) the mix
#                                        uses the built-in synthesized effects
set -euo pipefail
cd "$(dirname "$0")/.."
PROJ=${1:-template/input/project.json}
BEATS=${2:-template/input/beats.py}
export CHROME=${CHROME:-/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell}

python3 template/scripts/p01_assemble_audio.py "$PROJ"
python3 template/scripts/p02_align.py
python3 template/scripts/p02b_tiebreak.py
# pauses: shortened inside real silence only, and only when the project says so (words are never touched)
if python3 -c "import json,sys; sys.exit(0 if json.load(open('$PROJ')).get('pause_trimming') else 1)"; then
  GAP=$(python3 -c "import json; print(json.load(open('$PROJ')).get('pause_gap_s', 0.25))")
  TGAP=$(python3 -c "import json; print(json.load(open('$PROJ')).get('title_gap_s', 1.0))")
  python3 template/scripts/p01b_tighten.py --gap "$GAP" --title-gap "$TGAP" --project "$PROJ" --in-place
fi
python3 template/scripts/p03_plan.py "$BEATS"
python3 template/scripts/p03b_camera.py
if [ -n "${SFX_DIR:-}" ] && [ ! -f work/sfx_lib/catalog.json ]; then python3 -I template/scripts/p04a_sfx_catalog.py "$SFX_DIR" work/sfx_lib; fi
if [ -f work/sfx_lib/catalog.json ]; then python3 template/scripts/p03c_sfx.py; fi
python3 template/scripts/p03d_srt.py
PROJECT="$PROJ" python3 template/scripts/p04_audio.py
rm -f work/p2/checks/report.json
(cd render && rm -rf ../work/p2/probe && npx remotion render src/index.ts LifeStoryProbe ../work/p2/probe \
   --sequence --image-format=png --concurrency=4 --browser-executable="$CHROME" --log=error)
python3 template/scripts/p05_check.py plan
python3 template/scripts/p05_check.py probe        # safe areas + overflow, before spending the full render
rm -rf work/p2/render
bash template/render_full.sh
python3 template/scripts/p05_check.py video
python3 template/scripts/p05_check.py audio
[ -n "${REFERENCE_MP4:-}" ] && python3 template/scripts/p06_contact.py "$REFERENCE_MP4"   # output vs reference sheet
python3 template/scripts/p07_report.py                                                  # delivery report from the logs
echo "final video: work/p2/final.mp4    checks: work/p2/checks/report.md    report: work/p2/REPORT.md"
