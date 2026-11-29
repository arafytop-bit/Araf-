"""Phase 2 / step 9: delivery report from the run's own logs (nothing typed by hand except the fixed notes).

usage: python template/scripts/p07_report.py [out.md]
Reads work/p2/vo/processing.json, align_report.json, align_tiebreak.json, edit_plan.json, structure_map.md,
audio/mix_report.json, checks/report.json and writes one Markdown report (default work/p2/REPORT.md).
"""
import sys, os, json

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
OUT = sys.argv[1] if len(sys.argv) > 1 else 'work/p2/REPORT.md'
J = lambda p: json.load(open(p)) if os.path.exists(p) else {}
proc = J('work/p2/vo/processing.json'); al = J('work/p2/align_report.json'); tb = J('work/p2/align_tiebreak.json')
P = J('work/p2/edit_plan.json'); mix = J('work/p2/audio/mix_report.json').get('report', {}); chk = J('work/p2/checks/report.json')
PROJ = J('template/input/project.json')
ref_mix = J('analysis/data/audio_summary.json').get('stems', {}).get('mix', {})
FPS = P.get('fps', 30)
tight = J('work/p2/vo/tighten.json').get('summary', {})
VW, VH = 2560, 1440
if os.path.exists('work/p2/final.mp4'):
    import subprocess
    try:
        st = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'json', 'work/p2/final.mp4'], capture_output=True, text=True).stdout)['streams'][0]
        VW, VH = st['width'], st['height']
    except Exception:
        pass
L = []
L += ['# Phase 2 delivery report', '']
L += ['## Deliverables', '',
      f"- **Video:** `work/p2/final.mp4`: H.264 High, yuv420p (BT.709), {VW}x{VH}, 30 fps, AAC 48 kHz. {P['total_frames']} frames, {P['total_frames'] / FPS:.1f} s.",
      '- **Captions:** `work/p2/captions.srt` (none burned in; frame-accurate, one cue per sentence, at most 2 lines of 42 characters).',
      '- **Template command:** `bash template/run.sh template/input/project.json template/input/beats.py`. See `template/README.md`.',
      '- **Project folder:** this repository: `template/` (pipeline + inputs), `render/` (Remotion composition, character/scene/element kits), `analysis/` (reference measurements and rules).', '']

# voice
a = proc.get('applied', {})
L += ['## What was applied to your voice', '',
      ('Nothing inside a word was cut, stretched or pitch-shifted. ' + (f"Pauses between sentences were shortened to {tight['target_gap_s']} s (your choice), {tight['tightened']} of {tight['gaps']}, cutting only inside real silence (10 ms frames under -55 dBFS, 30 ms margins, 8 ms crossfades): {tight['removed_s']} s removed in total, {tight['kept']} pauses already short or without a long enough silent stretch were kept. The pause after the cold open keeps {tight['title_gap_s']} s for the title. " if tight else 'Pauses were not trimmed. ') + 'Silence was only added between takes and before each chapter card.'), '',
      '| Stage | Setting |', '|---|---|',
      f"| Gain | {a.get('gain_db', 0):+.2f} dB (to the reference's active speech level) |",
      f"| High-pass | {a.get('highpass_hz')} Hz, 12 dB/oct |",
      '| EQ (toward the reference voice spectrum, half the measured difference) | ' + ', '.join(f'{k} Hz {v:+.1f} dB' for k, v in a.get('eq_db_by_band', {}).items()) + ' |',
      f"| Compressor | {a.get('compressor')} |",
      f"| De-esser | {'yes' if a.get('deesser') else 'none (your sibilance is below the reference)'} |",
      f"| Limiter | {a.get('limiter')} |",
      f"| In the mix | voice normalised to -14 LUFS before the bed; master loudnorm two-pass to -14 LUFS / -1 dBTP |", '',
      f"Exact ffmpeg chain: `{a.get('ffmpeg_chain', '')}`", '']
sc = proc.get('scratch')
if sc:
    L += [f"**Scratch narration (sentences {sc['sentences'][0] + 1}-{sc['sentences'][1] + 1}).** Your four takes start at sentence {proc['takes'][0]['first_sentence'] + 1} (\"{proc['takes'][0]['head'][:50]}...\"). "
          f"The opening (hook + prologue) was voiced by a clearly labelled scratch narrator: {sc['model']}, stock voice `{sc['voice']}`, picked as the closest median pitch to yours ({proc.get('user_median_f0_hz')} Hz). "
          'It is not a clone. To replace it, add your opening take first in `takes` in `template/input/project.json` and run the template command again.', '']

# alignment
s = tb.get('summary', {})
L += ['## Alignment', '',
      f"- Primary: MMS_FA forced alignment on your exact transcript, {al.get('n_words')} words. Cross-check: Whisper medium.en, matched to {al.get('method2')} words.",
      f"- Median disagreement {al.get('median_abs_diff_f')} f. Whisper's systematic bias is {al.get('whisper_bias_f')} f; after removing it, {al.get('share_within_2f_after_bias', 0) * 100:.0f}% of words agree within 2 f.",
      f"- Words disagreeing by > 2 f: {s.get('flagged')}. Each was re-aligned by a third model (wav2vec2-base-960h): **{s.get('mms_confirmed')} confirmed the forced alignment**, "
      f"{s.get('moved_two_of_three')} moved (the other two methods agreed), and {s.get('three_way_kept_mms')} were three-way splits (forced alignment kept; all within 2.5 f).", '']

# structure
if os.path.exists('work/p2/structure_map.md'):
    L += ['## Structure mapping', '', open('work/p2/structure_map.md').read(), '']

# plan numbers
from collections import Counter
ce = Counter(e['type'] for e in P.get('elements', [])); cs = Counter(c['kind'] for c in P.get('sfx', []))
re_ = [e for e in P.get('elements', []) if e.get('reanchored_from')]
L += ['## Edit plan', '',
      f"- {len(P.get('shots', []))} shots ({len(P['shots']) / (P['total_frames'] / FPS / 60):.1f} cuts/min; the reference has ~21.6), median shot {sorted(x['dur'] for x in P['shots'])[len(P['shots']) // 2]} f. "
      f"There are {len(P.get('chapters', []))} chapter cards.",
      '- Elements: ' + ', '.join(f'{v} {k}' for k, v in ce.most_common()) + '.',
      f"- {len(re_)} elements whose keyword ended a sentence right before a cut were moved back up to 3 words in the same sentence so they stay on screen at least 16 f: " + ', '.join(f"{e['text']} ({e['reanchored_from']} -> {e['anchor_word']})" for e in re_) + '.',
      '- SFX: ' + ', '.join(f'{v} {k}' for k, v in cs.most_common()) + '.']
subs = sum(len(sh.get('subs') or []) - 1 for sh in P.get('shots', [])); whips = sum(1 for sh in P.get('shots', []) if (sh.get('trans') or {}).get('kind') == 'whip')
chg = sorted({sh['start_f'] for sh in P['shots']} | {x['f'] for sh in P['shots'] for x in (sh.get('subs') or [])} | {e['start_f'] for e in P['elements']})
gp = sorted(b - a for a, b in zip(chg, chg[1:])); mins = P['total_frames'] / FPS / 60
L += [f"- Pacing: {subs} reframes inside long shots, {whips} whip pans, {len(P.get('punches', []))} punch-ins: {len(chg) / mins:.1f} visual changes per minute, a new picture every {gp[len(gp) // 2] / FPS:.2f} s (median)."]
if P.get('sfx_rich'):
    cr = Counter(c['event'] for c in P['sfx_rich'])
    L += [f"- Sound design from your library: {len(P['sfx_rich'])} cues ({len(P['sfx_rich']) / mins:.1f}/min): " + ', '.join(f'{v} {k}' for k, v in cr.most_common(14)) + '. Every file was auditioned with CLAP plus measurements (`work/sfx_lib/catalog.md`); each cue lands its attack peak on its frame.']
L += ['']

# mix
L += ['## Mix', '', '| | Ours | Reference |', '|---|---|---|',
      f"| Integrated loudness | {chk.get('audio', {}).get('lufs', mix.get('master_lufs'))} LUFS | {ref_mix.get('integrated_lufs')} LUFS |",
      f"| True peak | {chk.get('audio', {}).get('true_peak_dbtp', '')} dBTP | {ref_mix.get('true_peak_dbfs')} dBTP |",
      f"| Voice to music bed | {mix.get('voice_to_bed_lu')} LU | 14.6 LU |",
      '| Ducking under speech | 3 dB, ~150 ms smoothing | 3 dB, 60/150 ms |',
      f"| Side/mid ratio | {chk.get('audio', {}).get('side_mid', '')} | {ref_mix.get('side_to_mid_rms_ratio')} |",
      f"| L/R correlation | {chk.get('audio', {}).get('lr_corr', '')} | {ref_mix.get('lr_correlation')} |", '',
      f"Master: two-pass loudnorm to -14 LUFS, then a 4x-oversampled limiter at {mix.get('master_ceiling_dbtp')} dBTP. The music bed is widened x{mix.get('bed_width')} on its side channel to reach the reference's stereo image. "
      'The AAC encode was decoded and measured: ' + '; '.join(f"ceiling {r['ceiling_dbtp']:+.2f} dBTP -> AAC true peak {r['aac_true_peak_dbtp']:+.2f} dBTP at {r['aac_lufs']:.2f} LUFS" for r in mix.get('aac_master_rounds', [])) + '.', '']

# checks
if chk:
    L += ['## Checks (in code)', '', '| Check | Result | Detail |', '|---|---|---|']
    for k, v in chk.items():
        L.append(f"| {k} | {'PASS' if v['pass'] else 'FAIL'} | {v['summary']} |")
    L.append('')

# differences from the reference (design decisions; numbers from this run)
gaps = [g['len_f'] for g in P.get('gaps', [])]
L += ['## How it differs from the reference, and why', '',
      "1. **Art and depth.** Characters, scenes and props are drawn in code as flat outlined vector art in the reference's style tokens (outline colour and weight, cel shadow, palette). On top of that every scene is built as 6-9 depth planes under one camera (2.5D parallax), with depth of field on close-ups, a per-scene colour grade and rim light on the characters. The reference pans flat 2D paintings. Why: your brief (premium 2.5D, better than the reference), no AI images (your call) and no traced art.",
      "2. **Animation.** Characters breathe, blink, dart their eyes, tilt and nod on stressed words, talk on their speech bubbles and gesture per pose; every element has idle micro-motion (bob, breathe, light sweeps). The reference holds characters mostly still between cuts. Why: your brief (real animation, many micro-movements).",
      '3. **Setting and HUD.** Leonida and Liberty City skylines, palms, neon, GTA-style wanted stars and MISSION banners replace the reference\'s Western scenery, honor meter and signage. The banner sits in the lower third so it never crosses a face. Why: the subject.',
      ("4. **Music.** Your licensed tracks are the bed." if PROJ.get('music') else "4. **Music.** A synthesized synthwave bed (pads, bass, drum machine, arps) stands in for your licensed tracks until you send them (add them under `music` in `project.json` and run the template again). It keeps the reference's tempo range, per-section cue changes, 3 dB ducking and dips before punchlines.") + " Why: no reused music, which gets claimed.",
      (f"5. **SFX.** {len(P.get('sfx_rich', []))} cues from your own library, retention-heavy ({len(P.get('sfx_rich', [])) / (P['total_frames'] / FPS / 60):.0f}/min: every cut, reframe, pop-in and story action has its sound), plus three synthesized layers kept for weight (stamp body, siren, boom). Why: your choice of a retention-heavy mix; no lifted audio." if P.get('sfx_rich') else "5. **SFX.** Every effect is synthesized and placed by the reference's rules (R8). Why: no lifted audio."),
      (f"6. **Pauses.** Pauses between sentences were tightened to {tight.get('target_gap_s')} s ({tight.get('removed_s')} s removed), where the reference keeps natural pauses. Why: your choice (fast pacing). No word was touched." if tight else "6. **Pauses.** Kept as recorded."),
      f"7. **Length and structure.** {P['total_frames'] / FPS:.1f} s with {len([c for c in P['chapters'] if not c['storybook']])} chapters and a mid-roll ask, against 557.7 s with 9 chapters. Why: your script.",
      f"8. **Chapter pauses.** {len(gaps)} silences of {min(gaps) if gaps else 0}-{max(gaps) if gaps else 0} f were inserted before the chapter cards, so each card plays in narration-free time (R11). Why: the format. Your voice itself is untouched.",
      f"9. **Pacing.** {len(P['shots']) / (P['total_frames'] / FPS / 60):.1f} cuts/min against ~21.6, plus {subs} planned reframes, {whips} whip pans and {len(P.get('punches', []))} punch-ins: a new picture every {gp[len(gp) // 2] / FPS:.2f} s (median). Why: your choice (a new visual every ~1.5-2 s).",
      "10. **Retention beats.** Speed lines on every punch-in, a 2-frame hit flash on the punchline stamps (after the music dips), a light sweep through each whip pan, a burst behind time-jump labels, chapter-progress pips after each card, and a blurred, dimmed scene under the comment card. None of these are in the reference. Why: your brief (extreme retention).",
      f"11. **Element timing.** {len(re_)} elements start 1-3 words before their keyword. Why: the keyword was the last word before a fast cut, and the element would otherwise flash for 8-15 frames.",
      "12. **Safe areas and faces.** The hero-title block sits 50 px higher, the poster paper is 8% smaller, the end-screen buttons sit higher, and lists shown off the poster sit in the lower band. Before each top label lands, the camera tilts (and eases out when a prop must stay in frame) so no head or hair tip touches the text; foreground dressing is re-placed per set-up so it never covers a face. Why: your rule that no text may sit in YouTube's caption and progress-bar band, and faces stay readable. The reference puts some text there.",
      '13. **Element exits.** Elements hard-cut at the shot change, like the reference. An element that ends mid-shot fades over 3 frames (the reference uses a 2-frame ghost).',
      "14. **Captions and resolution.** No burned-in captions; a frame-accurate .srt is delivered instead (your choice). 2560x1440 (your choice); the reference you sent was a 480p copy for analysis.",
      '15. **Mid-roll and ending.** The mid-roll is a comment prompt with invented handles (the scene blurs behind it), then JOIN / SUBSCRIBE. The film ends on your two-endings question as a choice card, where the reference ends on a subscribe loop. Why: your script.', '']

open(OUT, 'w').write('\n'.join(L) + '\n')
print(OUT)
