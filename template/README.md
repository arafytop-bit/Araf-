# "What If You Were Born as …" template

New voiceover + exact transcript + a beats file in, a finished video out, in the format measured from the
reference (see `analysis/blueprint.json` for the measurements and the transfer rules R1–R14). Every cut,
on-screen element, SFX and music change is computed from the word alignment. No file in this chain holds a
hand-typed timestamp.

```bash
bash template/run.sh template/input/project.json template/input/beats.py
# -> work/p2/final.mp4 (H.264 yuv420p 1920x1080 30 fps, AAC 48 kHz) and work/p2/checks/report.md
```

On a 4-core machine with no GPU a 12-minute video takes about 1 h 15 min. Alignment and the mix take about
10 min, and the render (4 chunks) about 50 min.

## Inputs (`template/input/`)

| File | What it holds |
|---|---|
| `project.json` | `takes`: your voice files, in script order. `transcript`: path to the exact script. `cold_open_last_sentence`: index of the last hook sentence (a short title beat follows it). `pause_trimming`: `false` keeps every pause you recorded. |
| `transcript.txt` | The words exactly as spoken. Lines like `[Mid-roll ask]` and `[Back to the story]` are section markers and are not read. |
| `beats.py` | Creative direction only: which scene, characters, props and on-screen elements each run of sentences gets. A beat starts at the sentence whose opening words are given in `at`. Elements name their keyword, never a time. |

### `beats.py` vocabulary

Each beat is one call: `B(at, bg, chars, props, el, fx, ch, mood)`.

- **`bg`** (background) is one of:
  - `city:<liberty|vice>:<day|sunset|dusk|night|grey>`
  - `street:…`
  - `room:<apartment|office|cell|motel|hospital|store|coffee|bank|party|station|houseboat|penthouse|bar>:<tod>:<style>`
  - `sea:<tod>`, `bridge`, `mangroves`, `poster` or `black`
- **`chars`** (characters) are strings of the form `'id:expr:pose@slot/size'`, with a trailing `!` to flip.
  - Ids: the cast in `render/src/kit/cast.ts`.
  - Expressions: neutral, smirk, smile, angry, shocked, sad, determined, worried, laugh.
  - Poses: down, fists, crossed, phone, baby, hold, cuffed, bat, handsup, wave, point, gun.
  - Slots: LL, L, C, R, RR.
  - Sizes: close, med, wide.
- **`props`** are strings of the form `'kind[:arg]@x,y,scale'`. Kinds: car, phone, monitor, coffee, bag, statue, drive, boat, plane, money, dog, trunk, letter, photo.
- **`el`** (elements) are tuples `(type, keyword, text[, extra])`. The keyword is the first word of the transcript that starts with it, searched inside the beat.
  - Types: title, tag, label, stamp, bubble, list, counter, banner, stars, note, cta, choice, end.
  - `None` means the element starts with the beat; `'@start'` starts it 4 frames into the beat.
- **`fx`** (effects): siren, flash, fire, rewind, splash, glass.
- **`ch`** (chapter): shows a chapter card before the beat. `'PROLOGUE'` gives the storybook open.
- **`mood`**: picks the music cue. Values: hook, calm, tender, tense, sad, hopeful, playful, heist, action, finale.

## Steps

| Step | Script | Output |
|---|---|---|
| 1. Assemble and process the voice | `p01_assemble_audio.py` | `work/p2/vo/narration.wav`. Everything applied is logged in `work/p2/vo/processing.json`. |
| 2. Align (two methods + tie-break) | `p02_align.py`, `p02b_tiebreak.py` | `work/p2/words.json`. The decisions are in `align_report.json` and `align_tiebreak.json`. |
| 3–4. Structure map + edit plan | `p03_plan.py` | `work/p2/edit_plan.json`, `work/p2/structure_map.md` and the probe list |
| 6. Music bed, SFX, mix, master | `p04_audio.py` (with `master.py`) | `work/p2/audio/mix.wav` and `mix_report.json` |
| 7. Render + mux | `render_full.sh` (Remotion composition `LifeStory`, then `p04b_mux.py`) | `work/p2/final.mp4` |
| 8. Checks | `p05_check.py plan\|probe\|video\|audio`, `p06_contact.py <reference.mp4>` | `work/p2/checks/report.md` and the contact sheet |
| 9. Report | `p07_report.py` | `work/p2/REPORT.md` (voice processing, alignment, structure map, mix, checks, differences) |

**Step 1, voice processing.** Your voice is never cut, stretched or pitch-shifted.
- Silence is only added: between takes (the reference's median sentence pause) and in the narration-free gap
  where each chapter card plays.
- Processing is gain, high-pass, EQ toward the reference voice's spectrum, gentle compression and a −1 dBFS
  limiter.
- A de-esser is added only if sibilance exceeds the reference's.

**Step 2, alignment.**
- Primary: torchaudio MMS_FA forced alignment on the exact transcript.
- Cross-check: Whisper medium.en.
- Every word where the two disagree by more than 2 frames is re-aligned by a third model,
  wav2vec2-base-960h. If the third model agrees with the forced alignment, that time is confirmed. If it sides
  with Whisper instead, the word moves to the mean of those two times.

**Step 6, mix and master.**
- The music bed sits 14.6 LU under the voice, with 3 dB of ducking under speech.
- The bed is widened toward the reference's stereo image (side/mid).
- The master is two-pass loudnorm to −14 LUFS followed by a 4×-oversampled limiter.
- `p04b_mux.py` encodes the AAC, decodes it and measures the true peak. If the encode overshoots −1 dBTP, it
  re-masters with a lower ceiling and encodes again.

**Steps 3–4, the plan.**
- Shots: one shot per sentence, and the cut lands 3 frames before the first word (R1, R2).
- Short follow-on sentences share a shot.
- Elements land on their keyword with the measured per-type offset (R4). If the keyword is the last word before
  a fast cut, the element moves back up to 3 words in the same sentence so it stays readable (at least 16
  frames). Every such move is printed and stored on the element.
- Chapter cards (72 frames, fade through black) sit in narration-free time (R11).
- Nothing starts under a card.
- Every cut changes the picture. Consecutive shots of a beat never share a framing: wide, close-up on each
  character in turn, or a tight reframe for props-only beats. The wanted poster is one continuous push-in.
- Every SFX records the frame it lands on: its onset, or the end of a riser or swell.

## Checks (`p05_check.py`) and what "pass" means

- **plan**: every element starts on its keyword + offset; every shot follows R1/R2; every stamp, list,
  counter and banner has its SFX on the right frame.
- **probe**: renders every element alone at its ghost, overshoot and settled frames, as text-only and
  no-text passes, plus each shot's own text at its first and last frame and every chapter card. Pixel checks:
  - No text in the player's areas: y < 80, y > 918 (captions, progress bar and controls), or the top-right card
    corner. The numbers live in `render/src/data/safe_area.json`.
  - No overlay text outside the 5% side margins.
  - No text spilling out of its panel.
- **video**:
  - Codec, pixel format, size, fps and frame count.
  - Every planned cut shows on its frame (±1).
  - No unplanned jumps.
  - No black frames outside chapter cards.
  - No one-frame flashes or glitches (a frame unlike both its neighbours).
  - Every element is absent the frame before its planned frame and present on it.
- **audio**:
  - Integrated loudness within ±1 LU of the reference (−14.08 LUFS).
  - True peak ≤ −1 dBTP.
  - Stereo image against the reference.
  - The AAC track lines up with the master mix (A/V sync).
  - Every SFX placed on its exact sample and audible from its frame. Risers and swells must peak on their frame.
- `p06_contact.py <reference.mp4>` puts the output next to the reference at matching moments (same element
  type, both settled).

## Replacing the scratch opening narration

If the takes don't cover the start of the script, p01 voices the missing sentences with a clearly labelled
scratch narrator. It uses Kokoro-82M (Apache-2.0) and picks the stock voice closest in pitch; it never clones
your voice. To replace it, add your take at the front of `takes` in `project.json` and run
`bash template/run.sh` again. Everything downstream (timing, cuts, elements, mix) is recomputed from the new
audio.
