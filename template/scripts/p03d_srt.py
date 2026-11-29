"""Phase 2 / step 3d: captions file (.srt) from the edit plan's word timing (frame-accurate, final timeline).

usage: python template/scripts/p03d_srt.py [work/p2/edit_plan.json] [work/p2/captions.srt]
One cue per sentence. A sentence longer than ~84 characters is split at word boundaries into cues of at most
2 lines x 42 characters. A cue starts on its first word and ends 0.2 s after its last word (at least 1 s on screen),
always 1 frame before the next cue.
"""
import sys, json

PLAN = sys.argv[1] if len(sys.argv) > 1 else 'work/p2/edit_plan.json'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'work/p2/captions.srt'
P = json.load(open(PLAN)); FPS = P['fps']; W = P['words']
MAXL, LINES = 42, 2

def tc(f):
    ms = int(round(f / FPS * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'

def wrap(words):
    lines, cur = [], ''
    for w in words:
        if cur and len(cur) + 1 + len(w) > MAXL: lines.append(cur); cur = w
        else: cur = (cur + ' ' + w).strip()
    if cur: lines.append(cur)
    return lines

sents = {}
for w in W: sents.setdefault(w['sent'], []).append(w)
cues = []
for k in sorted(sents):
    ws = sents[k]; chunk = []
    for w in ws:
        trial = chunk + [w]
        if chunk and len(wrap([x['t'] for x in trial])) > LINES:
            cues.append(chunk); chunk = [w]
        else:
            chunk = trial
    if chunk: cues.append(chunk)
out = []
for i, c in enumerate(cues):
    s = c[0]['s']; e = max(c[-1]['e'] + 6, s + FPS)
    if i + 1 < len(cues): e = min(e, cues[i + 1][0]['s'] - 1)
    out.append(f"{i + 1}\n{tc(s)} --> {tc(e)}\n" + '\n'.join(wrap([x['t'] for x in c])) + '\n')
open(OUT, 'w').write('\n'.join(out))
print(OUT, len(cues), 'cues')
