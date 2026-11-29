"""Phase 2 / step 1b: tighten the pauses between sentences (only when the project allows it).

usage: python template/scripts/p01b_tighten.py [--gap 0.25] [--title-gap 1.0] [--out-suffix _tight]
Reads work/p2/vo/narration.wav + work/p2/words.json. Every silence between the last word of a sentence and the
first word of the next one that is longer than --gap is shortened to --gap. It keeps half of the target after the
last word and half before the next word, removes the middle, and joins with an 8 ms crossfade. Words are never
touched: no sample inside a word moves relative to its neighbours, and nothing is stretched or pitch-shifted. A gap
is only cut inside its longest truly silent stretch (10 ms frames below -55 dBFS, 30 ms margins), so a syllable
that decays past its aligned end is never clipped. The pause after the cold open keeps --title-gap for the hero title. Word times are shifted by
exactly the audio removed before them.
Outputs: work/p2/vo/narration<suffix>.wav, work/p2/words<suffix>.json, work/p2/vo/tighten.json (every decision).
"""
import sys, json, argparse
import numpy as np, soundfile as sf

ap = argparse.ArgumentParser()
ap.add_argument('--gap', type=float, default=0.25); ap.add_argument('--title-gap', type=float, default=1.0)
ap.add_argument('--out-suffix', default='_tight'); ap.add_argument('--project', default='template/input/project.json')
ap.add_argument('--in-place', action='store_true', help='keep *_untrimmed copies, then overwrite narration.wav and words.json')
a = ap.parse_args()
FPS = 30
P = json.load(open(a.project))
x, sr = sf.read('work/p2/vo/narration.wav', dtype='float32')
if x.ndim > 1: x = x.mean(1)
W = json.load(open('work/p2/words.json'))
cold_last = P.get('cold_open_last_sentence')

by = {}
for w in W: by.setdefault(w['sent'], []).append(w)
ks = sorted(by)
cuts = []      # (remove_from_sample, remove_to_sample)
log = []
xf = int(0.008 * sr)
for s0, s1 in zip(ks, ks[1:]):
    end, start = by[s0][-1]['end_s'], by[s1][0]['start_s']
    gap = start - end
    target = a.title_gap if s0 == cold_last else a.gap
    if gap <= target + 0.02:
        log.append(dict(after_sentence=s0, gap_s=round(gap, 3), kept_s=round(gap, 3), action='kept (already short)')); continue
    # cut only inside real silence: the longest run of 10 ms frames below -55 dBFS between the two words (aligned
    # word ends can sit ~0.2 s before the decay of the last syllable ends), keeping 30 ms margins inside the run
    seg = x[int(end * sr):int(start * sr)]; hop = int(0.01 * sr)
    env = np.array([20 * np.log10(np.sqrt((seg[i:i + hop] ** 2).mean()) + 1e-9) for i in range(0, max(0, len(seg) - hop + 1), hop)])
    best, run, bi = (0, 0), 0, 0
    for i, v in enumerate(env):
        if v < -55: run += 1
        else: run = 0
        if run > best[1]: best = (i - run + 1, run)
    run_s = best[1] * 0.01; rem = min(gap - target, run_s - 0.06)
    if rem < 0.04:
        log.append(dict(after_sentence=s0, gap_s=round(gap, 3), kept_s=round(gap, 3), action='kept (no silent stretch long enough)')); continue
    q0 = end + best[0] * 0.01; r0 = int(round((q0 + (run_s - rem) / 2) * sr)); r1 = r0 + int(round(rem * sr))
    cuts.append((r0, r1)); log.append(dict(after_sentence=s0, gap_s=round(gap, 3), kept_s=round(gap - rem, 3), removed_s=round(rem, 3), action='tightened'))

# rebuild the audio with crossfaded joins
out = []; prev = 0
for r0, r1 in cuts:
    out.append(x[prev:r0]); prev = r1
out.append(x[prev:])
y = out[0]
for seg in out[1:]:
    n = min(xf, len(y), len(seg))
    ramp = np.linspace(0, 1, n, dtype=np.float32)
    y = np.concatenate([y[:-n], y[-n:] * (1 - ramp) + seg[:n] * ramp, seg[n:]]) if n else np.concatenate([y, seg])
# each join also removes n crossfade samples: account for them in the time shift
removed_before = []     # (sample position in the original, cumulative removed samples after it)
cum = 0
for r0, r1 in cuts:
    cum += (r1 - r0) + xf
    removed_before.append((r0, cum))
def shift(t):
    s = int(round(t * sr)); c = 0
    for r0, cm in removed_before:
        if s >= r0: c = cm
        else: break
    return (s - c) / sr
W2 = []
for w in W:
    v = dict(w); v['start_s'] = round(shift(w['start_s']), 4); v['end_s'] = round(shift(w['end_s']), 4)
    v['start_f'] = int(round(v['start_s'] * FPS)); v['end_f'] = int(round(v['end_s'] * FPS)); W2.append(v)
if a.in_place:
    import shutil
    shutil.copy('work/p2/vo/narration.wav', 'work/p2/vo/narration_untrimmed.wav'); shutil.copy('work/p2/words.json', 'work/p2/words_untrimmed.json')
    a.out_suffix = ''
sf.write(f'work/p2/vo/narration{a.out_suffix}.wav', y, sr, subtype='PCM_24')
json.dump(W2, open(f'work/p2/words{a.out_suffix}.json', 'w'), indent=0, ensure_ascii=False)
summ = dict(target_gap_s=a.gap, title_gap_s=a.title_gap, gaps=len(log), tightened=len(cuts), kept=sum(l['action'].startswith('kept') for l in log), mean_gap_after_s=round(float(np.mean([l['kept_s'] for l in log])), 3),
            before_s=round(len(x) / sr, 2), after_s=round(len(y) / sr, 2), removed_s=round((len(x) - len(y)) / sr, 2))
json.dump(dict(summary=summ, gaps=log), open('work/p2/vo/tighten.json', 'w'), indent=1)
print(json.dumps(summ))
