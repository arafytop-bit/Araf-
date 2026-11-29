"""Phase 2 / step 4c: retention-heavy sound design from the user's SFX library (catalog from p04a_sfx_catalog.py).

usage: python template/scripts/p03c_sfx.py [plan.json] [catalog.json]     (defaults: work/p2/edit_plan.json in place,
       work/sfx_lib/catalog.json; mirrored to render/src/data/edit_plan.json when run in place)
Writes plan['sfx_rich'] = [{f, path, gain_db, sync: 'peak'|'onset', pre_s, post_s, pan, event}]:
the file's attack peak (catalog onset_ms) lands on f for 'peak' cues; 'onset' cues start at f.
Every cut gets a whoosh (a whip whoosh on whip pans) and every reframe a quieter swish; tags, labels and bubbles
pop; notes type; counters tick; stamps get a reverse whoosh into an impact on the slam frame; chapter cards get a
riser into the card and a hit on its text; story actions get their sound (shutter, glass, fire, splash, phone,
cash, police radio, slow motion on the bullet); exteriors get a low wind bed. Variants rotate, and no file repeats
within 20 s of itself.
"""
import sys, json, re

SRC = sys.argv[1] if len(sys.argv) > 1 else 'work/p2/edit_plan.json'
CAT = sys.argv[2] if len(sys.argv) > 2 else 'work/sfx_lib/catalog.json'
P = json.load(open(SRC)); C = json.load(open(CAT)); FPS = P['fps']
FILES = {r['path']: r for r in C['files']}
def pool(cat, dmin=0.0, dmax=99.0, n=8, onset_max=99.0):
    out = [p for p in C['by_category'].get(cat, []) if dmin <= FILES[p]['dur_s'] <= dmax and FILES[p]['onset_ms'] / 1000 <= onset_max and FILES[p]['lufs'] > -40]
    return out[:n]
def named(*prefixes):     # measured picks from this library by file name (prefix match); [] when the library lacks them
    return [r['path'] for pre in prefixes for r in C['files'] if r['name'].startswith(pre)]
# CLAP put whooshes into several story-action classes (fire, water, radio, ...): those actions use name-verified files
# first and fall back to the class pool for another library
POOLS = {
    'cut': pool('whoosh_soft', 0.3, 3.5, 6, 1.3) + pool('swish_tiny', 0.15, 1.6, 3),
    'whip': pool('whoosh_whip', 0.3, 1.6, 8, 0.6),
    'reframe': pool('swish_tiny', 0.15, 1.6, 4) + pool('whoosh_whip', 0.3, 1.2, 4, 0.5),
    'pop': pool('pop_ui', 0.08, 0.9, 8),
    'click': pool('click', 0.05, 0.6, 4),
    # stamp slams want a fast attack and a low body: measured picks (attack <= 0.08 s, attack peak <= 0.3 s)
    'impact': [r['path'] for r in C['files'] if r['name'] in ('Car Door.wav', '23 Whip Hit.wav')] or pool('impact_hit', 0.3, 4.0, 3, 0.8),
    'boom': [r['path'] for r in C['files'] if r['name'] in ('Explosion 1.wav',)] or pool('explosion', 0.5, 6.0, 2, 0.3),
    'reverse': pool('reverse', 0.4, 2.2, 8, 1.6),
    'riser': pool('riser', 1.0, 11.0, 6) + pool('reverse', 1.2, 4.0, 4),
    'typing': pool('typing', 0.5, 30.0, 4),
    'ticking': named('ES_Designed, Fast High Pitch Clock Ticking') or pool('ticking', 0.4, 30.0, 4),
    'chime': pool('chime_bright', 0.3, 4.0, 5),
    'ding': pool('ding_notify', 0.2, 3.0, 8),
    # the CLAP 'paper' class also caught whooshes: page / scroll moments use the measured paper rustle (its loudest
    # stretch sits at the catalog onset, 2.6 s), falling back to the class pool for other libraries
    'paper': [r['path'] for r in C['files'] if r['name'] in ('Paper movement.wav',)] or pool('paper', 0.2, 4.0, 5),
    'cash': pool('cash', 0.3, 6.0, 3),
    'shutter': named('Soundkrampf - Retro Devices - Digital Camera Shutter') or pool('shutter', 0.1, 3.0, 2),
    'glass': pool('glass', 0.3, 6.0, 3),
    'fire': named('WHOOSH FIRE') or pool('fire', 0.3, 8.0, 3),
    'water': named('Air Woosh Underwater.mp3') or pool('water', 0.3, 6.0, 3),
    'radio': named('radio beep', 'radio switch') or pool('radio', 0.2, 3.0, 4),
    'slowmo': pool('slowmo', 0.5, 8.0, 3),
    'gun': pool('gun', 0.2, 3.0, 2),
    'wind': pool('wind', 2.0, 120.0, 3),
    'lightning': pool('lightning', 0.3, 6.0, 3),
}
last_use = {}
rot = {k: 0 for k in POOLS}
cues = []
def add(kind, f, gain, event, sync='peak', pre=None, post=None, pan=0.0):
    lst = POOLS.get(kind) or []
    if not lst or f < 0 or f >= P['total_frames']: return
    for k in range(len(lst)):                                  # rotate variants; never the same file within 20 s
        p = lst[(rot[kind] + k) % len(lst)]
        if f - last_use.get(p, -10 ** 9) >= 20 * FPS: break
    rot[kind] += 1; last_use[p] = f
    cues.append(dict(f=int(f), path=p, gain_db=gain, sync=sync, pre_s=pre, post_s=post, pan=pan, event=event))

chap_starts = [c['start_f'] for c in P['chapters']]
def under_card(f): return any(c['start_f'] - 2 <= f < c['end_f'] for c in P['chapters'])
# cuts, whips, reframes
for i, sh in enumerate(P['shots']):
    if i and not under_card(sh['start_f']):
        tr = sh.get('trans', {})
        if tr.get('kind') == 'whip': add('whip', sh['start_f'], -9, 'whip', pre=0.6, post=0.6, pan=0.5 * tr.get('dir', 1))
        else: add('cut', sh['start_f'], -19 if not sh.get('cut_in') else -15, 'cut', pre=0.45, post=0.6)
    for s in (sh.get('subs') or [])[1:]:
        add('reframe', s['f'], -24, 'reframe', pre=0.3, post=0.4)
# elements
for e in P['elements']:
    t, f0 = e['type'], e['start_f']
    if t in ('tag', 'bubble'): add('pop', f0, -13, t, pre=0.05, post=0.5)
    elif t == 'label': add('pop', f0, -15, t, pre=0.05, post=0.5)
    elif t == 'stamp': add('reverse', f0 + 2, -15, 'stamp-in', pre=0.7, post=0.05); add('impact', f0 + 2, -8, 'stamp', pre=0.03, post=0.9)
    elif t == 'list': add('impact', f0 + 1, -13, 'list', pre=0.03, post=0.7)
    elif t == 'note': add('typing', f0 + 5, -17, 'note', sync='onset', post=min(1.6, len(e['text']) / FPS + 0.3))
    elif t == 'counter': add('ticking', f0, -17, 'counter', sync='onset', post=min(1.2, (e['end_f'] - f0) / FPS))
    elif t == 'stars': add('ding', f0, -12, 'stars', pre=0.05, post=1.2)
    elif t == 'banner': add('chime', f0 + 1, -11, 'banner', pre=0.05, post=1.6); add('reframe', f0, -18, 'banner-sweep', pre=0.3, post=0.3)
    elif t == 'title': add('reverse', f0 + 6, -16, 'title', pre=1.2, post=0.2)
    elif t == 'choice': add('click', f0 + 2, -12, 'choice', pre=0.02, post=0.4)
    elif t == 'end': add('chime', f0 + 2, -12, 'end', pre=0.05, post=2.0); add('paper', f0, -8, 'end-page', pre=0.25, post=1.0)
    elif t == 'cta' and e.get('extra') == 'comment':
        for k in range(3): add('pop', f0 + 8 + 9 * k, -17, 'cta-row', pre=0.03, post=0.4)
    elif t == 'cta' and e.get('extra') == 'join':
        add('paper', f0, -8, 'scroll', pre=0.25, post=1.0)
        if e.get('press_f'): add('click', e['press_f'], -9, 'subscribe-press', pre=0.02, post=0.4); add('chime', e['press_f'] + 3, -14, 'subscribed', pre=0.05, post=1.2)
# chapter cards: riser into the card text, a hit when it lands; the storybook gets a page sound
for c in P['chapters']:
    land = c['start_f'] + 11
    add('riser', land, -14, 'card-riser', pre=1.6, post=0.15)
    add('boom', land, -11, 'card-hit', pre=0.05, post=1.8)
    if c.get('storybook'): add('paper', c['start_f'] + 2, -6, 'book', pre=0.25, post=1.2)
# story actions from shot fx and props
for sh in P['shots']:
    f0 = sh['start_f']
    for fx in sh['fx']:
        if fx == 'flash': add('shutter', f0 + 2, -9, 'flash', pre=0.02, post=0.6)
        elif fx == 'glass': add('glass', f0 + 2, -8, 'glass', pre=0.05, post=2.0)
        elif fx == 'fire' and sh is next(s for s in P['shots'] if s['beat'] == sh['beat']): add('fire', f0 + 2, -12, 'fire', pre=0.3, post=2.5)
        elif fx == 'splash': add('water', f0 + 6, -10, 'splash', pre=0.1, post=1.5)
        elif fx == 'rewind': add('reverse', f0 + 10, -11, 'rewind', pre=1.2, post=0.2)
    kinds = {p['kind'] + ':' + (p['arg'] or '') for p in sh['props']}
    first_of_beat = sh is next(s for s in P['shots'] if s['beat'] == sh['beat'])
    if first_of_beat and any(k.startswith('phone') for k in kinds): add('ding', f0 + 6, -15, 'phone', pre=0.03, post=1.0)
    if first_of_beat and any(k.startswith('money') for k in kinds): add('cash', f0 + 8, -13, 'cash', pre=0.05, post=1.5)
    if first_of_beat and 'car:police' in kinds: add('radio', f0 + 12, -17, 'police-radio', pre=0.05, post=1.0)
    if first_of_beat and any(c['pose'] == 'gun' for c in sh['chars']): add('gun', f0 + 10, -17, 'gun', pre=0.05, post=1.0)
    if sh['bg'] in ('bridge', 'mangroves') or sh['bg'].startswith('sea'):
        add('wind', f0, -30, 'ambience', sync='onset', post=(sh['end_f'] - f0) / FPS + 0.3)
# the bullet: slow motion on the word
for w in P['words']:
    if re.sub(r'\W', '', w['t'].lower()) == 'bullet': add('slowmo', w['s'], -12, 'bullet', pre=0.4, post=2.0)
cues.sort(key=lambda c: c['f'])
P['sfx_rich'] = cues
from collections import Counter
mins = P['total_frames'] / FPS / 60
print(json.dumps({'cues': len(cues), 'per_min': round(len(cues) / mins, 1), 'by_event': Counter(c['event'] for c in cues).most_common(12),
                  'empty_pools': [k for k, v in POOLS.items() if not v]}))
json.dump(P, open(SRC, 'w'), indent=0, ensure_ascii=False)
if SRC == 'work/p2/edit_plan.json':
    json.dump(P, open('render/src/data/edit_plan.json', 'w'), ensure_ascii=False)
