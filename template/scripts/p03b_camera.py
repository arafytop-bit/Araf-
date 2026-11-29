"""Phase 2 / step 4b: pacing + camera plan (retention pass). Adds keys to the edit plan, never changes its timing.

usage: python template/scripts/p03b_camera.py [plan.json] [out.json]      (defaults: work/p2/edit_plan.json in place,
       also mirrored to render/src/data/edit_plan.json when run in place)
Per shot:
- `subs`: reframes inside long shots so a new picture arrives every ~1.5-2 s. A reframe lands 1 frame before a word
  onset (never inside a word), >= 36 f after the previous one and >= 24 f before the cut, and never within 6 f of an
  element appearing. Each sub has a framing different from the one before (wide, close on a character, two-shot,
  tight) and a camera move (truckL/truckR/dollyIn/dollyOut/craneUp/craneDown) so every plane shows parallax. A speech
  bubble gets its speaker framed.
- `trans`: how the shot is entered: 'cut', or 'whip' (dir +1/-1) at beat boundaries inside a chapter, every 3rd beat.
Plan level: `punches` = camera punch-in + shake on every stamp slam (element start + 2).
"""
import sys, json, random

SRC = sys.argv[1] if len(sys.argv) > 1 else 'work/p2/edit_plan.json'
DST = sys.argv[2] if len(sys.argv) > 2 else SRC
P = json.load(open(SRC)); FPS = P['fps']
SEG, MIN_SEG, TAIL = 50, 36, 24
onsets = sorted(w['s'] for w in P['words'])
el_starts = [e['start_f'] for e in P['elements']]
chap = [(c['start_f'], c['end_f']) for c in P['chapters']]
def near_el(f): return any(abs(f - s) <= 6 for s in el_starts)
def in_chap(f): return any(a - 6 <= f < b + 6 for a, b in chap)
MOVES = ['truckR', 'dollyIn', 'truckL', 'craneUp', 'dollyOut', 'truckR', 'craneDown', 'truckL']

def framings(sh):
    ch = sh['chars']
    if not ch: return [{'kind': 'hold', 'focus': None}, {'kind': 'tight', 'focus': None}]
    if len(ch) == 1: return [{'kind': 'wide', 'focus': None}, {'kind': 'close', 'focus': ch[0]['slot']}, {'kind': 'push', 'focus': ch[0]['slot']}]
    out = [{'kind': 'close', 'focus': c['slot']} for c in ch] + [{'kind': 'two', 'focus': None}, {'kind': 'wide', 'focus': None}]
    return out

stats = dict(subs=0, whips=0)
prev_beat = None; beats_seen = 0
for i, sh in enumerate(P['shots']):
    rnd = random.Random(1000 + sh['id'])
    s0, s1 = sh['start_f'], sh['end_f']
    starts = [s0]
    if sh['bg'] != 'poster' and s1 - s0 > SEG + MIN_SEG:
        last = s0
        while True:
            cands = [o - 1 for o in onsets if last + MIN_SEG <= o - 1 <= s1 - TAIL and not near_el(o - 1) and not in_chap(o - 1)]
            if not cands: break
            pick = min(cands, key=lambda c: abs(c - (last + SEG)))
            if pick - last > SEG * 1.9 and len(cands) > 1:
                pick = min(cands, key=lambda c: abs(c - (last + SEG)))
            starts.append(pick); last = pick
            if s1 - last < SEG + TAIL: break
    opts = framings(sh); cur = sh.get('frame') or opts[0]
    subs = []
    for k, f in enumerate(starts):
        seg_end = starts[k + 1] if k + 1 < len(starts) else s1
        if k == 0:
            fr = cur
        else:
            choices = [o for o in opts if o != subs[-1]['frame']] or opts
            fr = choices[(sh['id'] + k) % len(choices)]
        # a speech bubble that appears in this segment frames its speaker
        for e in P['elements']:
            if e['type'] == 'bubble' and f <= e['start_f'] < seg_end and sh['chars']:
                spk = e.get('extra') or sh['chars'][0]['slot']
                if any(c['slot'] == spk for c in sh['chars']):
                    want = {'kind': 'close', 'focus': spk}
                    fr = want if (not subs or subs[-1]['frame'] != want) else {'kind': 'two' if len(sh['chars']) > 1 else 'push', 'focus': spk}
        mv = MOVES[(sh['id'] * 3 + k) % len(MOVES)]
        amt = {'truckR': 70 + rnd.random() * 50, 'truckL': 70 + rnd.random() * 50, 'dollyIn': 0.05 + rnd.random() * 0.03, 'dollyOut': 0.04 + rnd.random() * 0.03,
               'craneUp': 30 + rnd.random() * 20, 'craneDown': 30 + rnd.random() * 20}[mv]
        subs.append({'f': f, 'frame': fr, 'move': {'type': mv, 'amount': round(amt, 3)}})
    sh['subs'] = subs; stats['subs'] += len(subs) - 1
    # transitions into the shot
    sh['trans'] = {'kind': 'cut'}
    if sh['beat'] != prev_beat:
        beats_seen += 1
        prev = P['shots'][i - 1] if i else None
        same_chapter = prev is not None and not any(prev['end_f'] <= a <= sh['start_f'] + 1 for a, b in chap)
        if same_chapter and beats_seen % 3 == 0 and sh['bg'] != 'poster' and prev['bg'] != 'poster' and not sh.get('cut_in_skip') and not in_chap(sh['start_f']):
            sh['trans'] = {'kind': 'whip', 'dir': 1 if beats_seen % 2 else -1}; sh['cut_in'] = False; stats['whips'] += 1
    prev_beat = sh['beat']
P['punches'] = [{'f': e['start_f'] + 2, 'amp': 1.0 if e['type'] == 'stamp' else 0.5} for e in P['elements'] if e['type'] == 'stamp']
mins = P['total_frames'] / FPS / 60
cuts = len(P['shots']) - 1
changes = sorted({sh['start_f'] for sh in P['shots']} | {s['f'] for sh in P['shots'] for s in sh['subs']} | {e['start_f'] for e in P['elements']})
gaps = [b - a for a, b in zip(changes, changes[1:])]
print(json.dumps(dict(cuts_per_min=round(cuts / mins, 1), reframes=stats['subs'], whips=stats['whips'], punches=len(P['punches']),
                      visual_changes_per_min=round(len(changes) / mins, 1), median_gap_s=round(sorted(gaps)[len(gaps) // 2] / FPS, 2))))
json.dump(P, open(DST, 'w'), indent=0, ensure_ascii=False)
if DST == SRC == 'work/p2/edit_plan.json':
    json.dump(P, open('render/src/data/edit_plan.json', 'w'), ensure_ascii=False)
    # layout probes for the diegetic text of every camera segment (first and last frame of each reframe)
    import os
    pi = 'render/src/data/probe_items.json'
    items = [it for it in (json.load(open(pi)) if os.path.exists(pi) else []) if it['k'] != 'scene']
    for sh in P['shots']:
        subs = sh['subs']; fs = set()
        for k, sb in enumerate(subs):
            fs.add(sb['f']); fs.add((subs[k + 1]['f'] if k + 1 < len(subs) else sh['end_f']) - 1)
        items += [dict(k='scene', i=sh['id'], f=f, m='T') for f in sorted(fs)]
    json.dump(items, open(pi, 'w'))
