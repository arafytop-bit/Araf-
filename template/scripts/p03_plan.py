"""Phase 2 / step 3-4: structure map + edit plan.

usage: python template/scripts/p03_plan.py template/input/beats.py
Inputs : work/p2/words.json (frames), work/p2/transcript_clean.json, the beats file (creative direction, no timestamps)
Outputs: work/p2/edit_plan.json (+ render/src/data/edit_plan.json), work/p2/structure_map.md
Rules (analysis/blueprint.json transfer_rules): R1 one shot per sentence (>= 12 f); R2 cut 3 f before the first word;
R4 element on its keyword (+offset by type); R5 vocabulary by meaning; R8 SFX only on stamps/list/counters/chapters/
diegetic action; R9 music cue per section, dips before punchlines; R10 camera never still; R11 chapter cards in a
narration-free beat; R12 hook: frame 0 = hero portrait moving, first word at 0.4 s; R14 CTA placement from the script.
"""
import sys, os, json, re, importlib.util, unicodedata
FPS = 30; LEAD = 12; CH_GAP = 54; CH_CARD = 72
spec = importlib.util.spec_from_file_location('beats', sys.argv[1] if len(sys.argv) > 1 else 'template/input/beats.py')
bm = importlib.util.module_from_spec(spec); spec.loader.exec_module(bm); BEATS = bm.BEATS
W = json.load(open('work/p2/words.json')); T = json.load(open('work/p2/transcript_clean.json')); S = T['sentences']
def key(t):
    t = ''.join(c for c in unicodedata.normalize('NFKD', t) if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9' ]", '', t.lower().replace('’', "'")).strip()

# ---- beats -> sentence ranges (prefix match in order) ----
si = 0; starts = []
for b in BEATS:
    k = key(b['at'])
    while si < len(S) and not key(S[si]['text']).startswith(k):
        si += 1
    if si >= len(S): sys.exit(f'beat not found in transcript: {b["at"]}')
    starts.append(si); si += 1
for i, b in enumerate(BEATS):
    b['s0'] = starts[i]; b['s1'] = (starts[i+1] - 1) if i + 1 < len(BEATS) else len(S) - 1

# ---- sentence timing (original frames) and inserted gaps ----
sw = {}
for w in W:
    sw.setdefault(w['sent'], []).append(w)
sent_on = {k: v[0]['start_f'] for k, v in sw.items()}; sent_off = {k: v[-1]['end_f'] for k, v in sw.items()}
gaps = []   # (original frame of insertion = middle of the pause before sentence s, length)
for b in BEATS:
    if b['ch'] and b['s0'] > 0:
        s = b['s0']; mid = (sent_off[s-1] + sent_on[s]) // 2
        # R11: the card (72 f) sits in narration-free time: card + 3 f cut lead + 6 f breath after the last word
        need = CH_CARD + 3 + 6 - (sent_on[s] - sent_off[s-1])
        gaps.append(dict(before_sentence=s, at_orig_f=mid, len_f=max(CH_GAP + (18 if b['ch'] == 'PROLOGUE' else 0), need), chapter=b['ch']))
def shift(f):
    return f + LEAD + sum(g['len_f'] for g in gaps if g['at_orig_f'] <= f)
words = [dict(i=w['i'], sent=w['sent'], text=w['text'], start_f=shift(w['start_f']), end_f=shift(w['end_f'])) for w in W]
for k in sw:
    sent_on[k] = shift(sent_on[k]); sent_off[k] = shift(sent_off[k])
TOTAL = max(w['end_f'] for w in words) + 150   # end screen tail

# ---- shots ----
SLOT = {'LL': 330, 'L': 600, 'C': 960, 'R': 1320, 'RR': 1590}
def parse_char(c):
    m = re.match(r'(\w+):(\w+):(\w+)@(\w+)/(\w+)(!?)', c)
    return dict(id=m[1], expr=m[2], pose=m[3], slot=m[4], size=m[5], flip=bool(m[6]))
def parse_prop(p):
    m = re.match(r'([\w]+)(?::([^@]+))?@([\d.-]+),([\d.-]+),([\d.]+)', p)
    return dict(kind=m[1], arg=m[2], x=float(m[3]), y=float(m[4]), s=float(m[5]))
shots = []; chapters = []; roman = 0
ROM = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV']
for bi, b in enumerate(BEATS):
    chars = [parse_char(c) for c in b['chars']]; props = [parse_prop(p) for p in b['props']]
    if b['ch']:
        on = sent_on[b['s0']]
        g = next(g for g in gaps if g['before_sentence'] == b['s0']) if b['s0'] > 0 else None
        card_end = on - 3; card_start = max(0, card_end - CH_CARD)
        if b['ch'] != 'PROLOGUE': roman += 1
        chapters.append(dict(start_f=card_start, end_f=card_end, numeral=('' if b['ch'] == 'PROLOGUE' else ROM[roman]), title=b['ch'], storybook=b['ch'] == 'PROLOGUE'))
    sents = list(range(b['s0'], b['s1'] + 1))
    for k, s in enumerate(sents):
        start = 0 if (bi == 0 and k == 0) else sent_on[s] - 3
        shots.append(dict(beat=bi, sentence=s, start_f=start, bg=b['bg'], chars=chars, props=props, fx=b['fx'], frame=None, cut_in=(k == 0 and bi > 0 and not b['ch'] and b['bg'] != 'poster')))
for i, sh in enumerate(shots):
    sh['end_f'] = shots[i+1]['start_f'] if i + 1 < len(shots) else TOTAL
# R1: never < 12 f; ~9% of the reference's shots hold two sentence starts -> a short follow-on sentence (< 40 f) in the
# same beat shares the previous shot (never two merges in a row), which also brings the cut rate toward ~22/min
merged = []; last_merged = False
for sh in shots:
    d = sh['end_f'] - sh['start_f']
    poster_hold = sh['bg'] == 'poster'          # the wanted poster is one continuous push while its list stamps in
    if merged and sh['beat'] == merged[-1]['beat'] and (poster_hold or d < 12 or (d < 40 and not last_merged)):
        merged[-1]['end_f'] = sh['end_f']; last_merged = True
    else:
        merged.append(sh); last_merged = False
shots = merged
# framing, after merging: the first shot of a beat establishes; every later cut must change the picture, so
# consecutive shots never share a framing (a cut between identical framings only resets the push-in = a jump)
for bi, b in enumerate(BEATS):
    run = [sh for sh in shots if sh['beat'] == bi]
    for k, sh in enumerate(run):
        chars = sh['chars']
        if k == 0:
            sh['frame'] = dict(kind='wide' if chars and chars[0]['size'] != 'close' else 'hold', focus=None)
        elif not chars:
            sh['frame'] = dict(kind='tight' if k % 2 else 'hold', focus=None)        # props/background only: reframe
        elif len(chars) == 1:
            sh['frame'] = dict(kind='close', focus=chars[0]['slot']) if k % 2 else dict(kind='wide' if chars[0]['size'] != 'close' else 'hold', focus=None)
        else:
            sh['frame'] = dict(kind='close', focus=chars[(k - 1) % len(chars)]['slot'])
for i, sh in enumerate(shots):
    sh['id'] = i; sh['dur'] = sh['end_f'] - sh['start_f']

# ---- elements on keywords (R4/R5) ----
OFF = dict(tag=5, label=3, stamp=5, bubble=1, list=0, stars=3, note=4, counter=2, banner=4, title=0, cta=0, choice=2, end=0)
def find_word(anchor, s0, s1):
    a = key(anchor)
    for w in words:
        if s0 <= w['sent'] <= s1 and key(w['text']).startswith(a):
            return w
    return None
MIN_EL = 16   # an element shown < ~0.5 s reads as a flash (the reference's 10th-percentile dwell is 13 f)
def shot_at(f):
    return next((s for s in shots if s['start_f'] <= f < s['end_f']), shots[-1])
CARD_STARTS = sorted(c['start_f'] for c in chapters)
def span(typ, f0, bend):
    sh = shot_at(f0)
    bend = min([bend] + [c for c in CARD_STARTS if c > f0])   # nothing runs under a chapter card
    if typ in ('list', 'stars', 'cta', 'note'):
        return bend if typ != 'note' else min(bend, f0 + 90)
    if typ in ('title', 'end', 'choice', 'counter'):
        return bend
    return min(max(sh['end_f'], f0 + 40), bend)   # hold to the cut (reference: "out: hard cut"), >= 40 f inside a beat
els = []; reanchored = []
for bi, b in enumerate(BEATS):
    bshots = [sh for sh in shots if sh['beat'] == bi]; bstart, bend = bshots[0]['start_f'], bshots[-1]['end_f']
    li = 0
    for e in b['el']:
        typ, anchor, text = e[0], e[1], e[2]; extra = e[3] if len(e) > 3 else None
        if typ == 'cta' and extra is None: extra = text          # ('cta', anchor, 'comment' | 'join'): the kind rides in extra
        aw = None
        if anchor is None:
            f0 = bstart + 50 if bi == 0 else bstart + 8
        elif anchor == '@start':
            f0 = bstart + 4
        else:
            aw = find_word(anchor, b['s0'], b['s1'])
            if aw is None: sys.exit(f'anchor "{anchor}" not found in beat "{b["at"]}"')
            f0 = aw['start_f'] + OFF[typ]
        f1 = span(typ, f0, bend)
        el = dict(type=typ, text=text, extra=extra, start_f=f0, end_f=f1, beat=bi)
        if aw is not None:
            el.update(anchor_word=aw['text'], anchor_f=aw['start_f'], offset_f=OFF[typ])
            if f1 - f0 < MIN_EL:
                # keyword is the sentence's last word and the next sentence follows fast: move the element back to an
                # earlier word of the same sentence (at most 3 words) so it can be read; the move is recorded
                prev = [w for w in words if w['sent'] == aw['sent'] and w['i'] < aw['i']][-3:]
                for cw in reversed(prev):
                    g0 = cw['start_f'] + OFF[typ]; g1 = span(typ, g0, bend)
                    if g0 >= shot_at(f0)['start_f'] + 2:
                        el.update(start_f=g0, end_f=g1, anchor_word=cw['text'], anchor_f=cw['start_f'], reanchored_from=aw['text'])
                        if g1 - g0 >= MIN_EL: break
                if el['end_f'] - el['start_f'] < MIN_EL and OFF[typ] > 0:
                    # no earlier word in the sentence (a one-word sentence like "Dream."): land on the keyword's onset
                    # instead of onset + offset, so the element still reads (the offset only ever shrinks)
                    g0 = el['anchor_f']; g1 = span(typ, g0, bend)
                    if g0 >= shot_at(f0)['start_f'] + 2 and g1 - g0 > el['end_f'] - el['start_f']:
                        el.update(start_f=g0, end_f=g1, offset_f=0, offset_reduced_from=OFF[typ])
                reanchored.append(dict(text=text, keyword=aw['text'], now_on=el['anchor_word'], dur_f=el['end_f'] - el['start_f']))
        if typ == 'list': el['index'] = li; el['of'] = sum(1 for x in b['el'] if x[0] == 'list'); li += 1
        if typ == 'cta' and extra == 'join':      # the subscribe button is pressed on the word "subscribe..."
            pw = find_word('subscrib', b['s0'], b['s1'])
            if pw is not None and el['start_f'] <= pw['start_f'] < el['end_f']: el['press_f'] = pw['start_f']
        els.append(el)

# ---- SFX cues (R8) and music cues (R9/R11) ----
sfx = []
for e in els:
    t = e['type']
    if t == 'stamp': sfx.append(dict(kind='stamp', f=e['start_f'] + 2, gain_db=-6))
    elif t == 'list': sfx.append(dict(kind='stamp_small', f=e['start_f'] + 2, gain_db=-9))
    elif t == 'counter': sfx.append(dict(kind='ticks', f=e['start_f'], dur_f=24, gain_db=-14))
    elif t == 'stars': sfx.append(dict(kind='stars', f=e['start_f'], gain_db=-12))
    elif t == 'banner': sfx.append(dict(kind='mission', f=e['start_f'], gain_db=-8))
    elif t == 'title': sfx.append(dict(kind='swell', f=e['start_f'] - 27, gain_db=-12, sync_f=e['start_f']))   # 0.9 s swell lands on the title
    elif t == 'cta': sfx.append(dict(kind='pop', f=e['start_f'] + 10, gain_db=-12))
    elif t == 'note': sfx.append(dict(kind='scribble', f=e['start_f'], gain_db=-16))
for c in chapters:
    sfx.append(dict(kind='riser', f=c['start_f'] - 24, gain_db=-14, sync_f=c['start_f'])); sfx.append(dict(kind='boom', f=c['start_f'] + 6, gain_db=-5))
for sh in shots:
    for fx in sh['fx']:
        if fx == 'siren' and not any(s['kind'] == 'siren' and s['f'] >= sh['start_f'] - 90 for s in sfx[-6:]): sfx.append(dict(kind='siren', f=sh['start_f'], dur_f=min(sh['dur'], 150), gain_db=-20))
        if fx == 'flash': sfx.append(dict(kind='impact', f=sh['start_f'] + 2, gain_db=-8))
        if fx == 'fire': sfx.append(dict(kind='fire', f=sh['start_f'], dur_f=min(sh['dur'], 120), gain_db=-18))
        if fx == 'rewind': sfx.append(dict(kind='rewind', f=sh['start_f'], gain_db=-10))
        if fx == 'splash': sfx.append(dict(kind='splash', f=sh['start_f'] + 6, gain_db=-10))
    if any(p['kind'] == 'phone' for p in sh['props']): sfx.append(dict(kind='notify', f=sh['start_f'] + 6, gain_db=-16))
    if any(p['kind'] == 'money' for p in sh['props']): sfx.append(dict(kind='cash', f=sh['start_f'] + 8, gain_db=-14))
for c in sfx:
    c.setdefault('sync_f', c['f'])     # the frame the sound lands on: its onset, or the end of a riser/swell
sfx.sort(key=lambda s: s['f'])
music = []; mood = 'hook'
for bi, b in enumerate(BEATS):
    bstart = next(sh['start_f'] for sh in shots if sh['beat'] == bi)
    if b['ch']:
        bstart = next(c['start_f'] for c in chapters if c['title'] == b['ch'])
    if b['mood'] and (not music or b['mood'] != music[-1]['mood'] or b['ch']):
        music.append(dict(start_f=bstart, mood=b['mood']))
for i, m in enumerate(music):
    m['end_f'] = music[i+1]['start_f'] if i + 1 < len(music) else TOTAL
dips = [dict(f=e['start_f'] - 14, len_f=20) for e in els if e['type'] == 'stamp' and e['text'] in ('JASON STAYS', 'DENIED', 'NO', 'CUSTODY LOST', 'NO. AGAIN.', 'HER CHOICE', 'GONE', 'REFUSED')]

plan = dict(fps=FPS, width=1920, height=1080, total_frames=TOTAL, lead_in_f=LEAD, gaps=gaps, chapters=chapters, shots=shots, elements=els,
            sfx=sfx, music=music, music_dips=dips, words=[dict(t=w['text'], s=w['start_f'], e=w['end_f'], sent=w['sent']) for w in words])
json.dump(plan, open('work/p2/edit_plan.json', 'w'), indent=0, ensure_ascii=False)
json.dump(plan, open('render/src/data/edit_plan.json', 'w'), ensure_ascii=False)
# probe frames for p05_check.py: every element at its ghost (t=0), overshoot (t=6) and settled (t<=16) frames, every
# shot's diegetic text at its first and last frame, every chapter card mid-hold; T = text only, P = everything but text
probe = []
for k, e in enumerate(els):
    d = e['end_f'] - e['start_f']
    for t in sorted({0, min(6, d - 1), min(16, d - 1)}):
        probe += [dict(k='el', i=k, f=e['start_f'] + t, m=m) for m in 'TP']
for sh in shots:
    probe += [dict(k='scene', i=sh['id'], f=sh['start_f'], m='T'), dict(k='scene', i=sh['id'], f=sh['end_f'] - 1, m='T')]
for ci, c in enumerate(chapters):
    probe += [dict(k='chap', i=ci, f=(c['start_f'] + c['end_f']) // 2, m=m) for m in 'TP']
json.dump(probe, open('render/src/data/probe_items.json', 'w'))
if reanchored:
    print('re-anchored (keyword too late to read before the cut):', *[f"  {r['text']!r}: {r['keyword']} -> {r['now_on']} ({r['dur_f']} f)" for r in reanchored], sep='\n')
# structure map: the reference's sections (blueprint) next to this script's sections, with timing
REF = json.load(open('analysis/blueprint.json'))['structure'] if os.path.exists('analysis/blueprint.json') else []
def fn_of(name):
    n = name.lower()
    if 'hook' in n or 'cold open' in n: return 'Hook: who you are + the stakes (poster, crimes list), first word at 0.4 s'
    if 'prologue' in n or 'storybook' in n: return 'Storybook open + childhood: family, first lesson, the rule you live by'
    if 'end screen' in n or 'cta' in n: return 'End screen / CTA'
    if 'epilogue' in n: return 'How it ends / what is left behind'
    return 'Life chapter: one turning point, card + scenes + stamps'
ours = []   # (name, start_f, first sentence)
ours.append(('Cold open / hook', 0, S[BEATS[0]['s0']]['text']))
for bi, b in enumerate(BEATS):
    st = next(sh['start_f'] for sh in shots if sh['beat'] == bi)
    if b['ch']:
        c = next(c for c in chapters if c['title'] == b['ch'])
        ours.append(((c['numeral'] + ' ' + b['ch'].title()) if c['numeral'] else 'Storybook open + Prologue: Hands Up', c['start_f'], S[b['s0']]['text']))
    elif b['el'] and b['el'][0][0] == 'cta' and not any(o[0].startswith('Mid-roll') for o in ours):
        ours.append(('Mid-roll ask (your script)', st, S[b['s0']]['text']))
    elif b['el'] and b['el'][0][0] == 'end':
        ours.append(('End screen / choice', next(e['start_f'] for e in els if e['beat'] == bi and e['type'] == 'end'), S[b['s0']]['text']))
    elif ours[-1][0].startswith('Mid-roll') and not b['el'][:1] == [('cta',)] and b['el'] and b['el'][0][0] != 'cta' and ours[-1][1] < st:
        pass
ours.sort(key=lambda o: o[1])
# pair by function, not by position: hook<->hook, prologue<->prologue, k-th chapter<->k-th chapter, the reference's
# epilogue<->your last chapter, end<->end; your extra chapters and your mid-roll ask have no reference row
def kind(name):
    n = name.lower()
    return 'hook' if 'hook' in n else 'pro' if 'prologue' in n else 'end' if ('end screen' in n) else 'mid' if 'mid-roll' in n else 'ch'
R_ = [(r['section'], r['start_f'], r['end_f'] - r['start_f'] + 1) for r in REF]
r_by = {'hook': [r for r in R_ if kind(r[0]) == 'hook'], 'pro': [r for r in R_ if kind(r[0]) == 'pro'], 'end': [r for r in R_ if kind(r[0]) == 'end']}
r_ch = [r for r in R_ if kind(r[0]) == 'ch']; r_epi = [r for r in r_ch if 'epilogue' in r[0].lower()]; r_ch = [r for r in r_ch if r not in r_epi]
o_ch = [o for o in ours if kind(o[0]) == 'ch']
pair = {}
for o in ours:
    k = kind(o[0])
    if k in r_by and r_by[k]: pair[o] = r_by[k][0]
for i, o in enumerate(o_ch[:-1] if r_epi else o_ch):
    if i < len(r_ch): pair[o] = r_ch[i]
if r_epi and o_ch: pair[o_ch[-1]] = r_epi[0]
lines = ['| # | Your section | Your start | Your length | Your opening line | Reference section (same function) | Ref start | Ref length | Function |', '|---|---|---|---|---|---|---|---|---|']
for k, o in enumerate(ours):
    rr = pair.get(o); o_len = (ours[k + 1][1] if k + 1 < len(ours) else TOTAL) - o[1]
    fn = fn_of(rr[0]) if rr else ('Mid-roll ask (from your script; the reference has none)' if kind(o[0]) == 'mid' else 'Life chapter (extra: your script has more chapters than the reference)')
    lines.append('| {} | {} | {:.1f} s | {:.1f} s | {} | {} | {} | {} | {} |'.format(k + 1, o[0], o[1] / FPS, o_len / FPS, o[2][:56] + ('...' if len(o[2]) > 56 else ''),
                 rr[0] if rr else '-', f'{rr[1] / FPS:.1f} s' if rr else '-', f'{rr[2] / FPS:.1f} s' if rr else '-', fn))
ref_total = (REF[-1]['end_f'] + 1) / FPS if REF else 0
lines += ['', f'Reference: {len(REF)} sections, {ref_total:.1f} s. Yours: {len(ours)} sections, {TOTAL / FPS:.1f} s. Rows are paired by function: '
          'your extra chapters use the same chapter template (card, scenes, stamps), your mid-roll ask sits where your script puts it, and the '
          "reference's epilogue pairs with your final chapter."]
open('work/p2/structure_map.md', 'w').write('\n'.join(lines) + '\n')
print(f'{len(shots)} shots, {len(els)} elements, {len(chapters)} chapter cards, {len(sfx)} sfx, {len(music)} music cues; total {TOTAL} f = {TOTAL/FPS:.1f} s')
import statistics
print('median shot', statistics.median([s['dur'] for s in shots]), 'f; cuts/min', round(len(shots) / (TOTAL / FPS / 60), 1))
