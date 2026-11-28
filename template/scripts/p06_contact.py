"""Phase 2 / step 8b: contact sheet of the output next to the reference at matching moments (same element type,
both settled). Reference frames come from the blueprint's text track; ours from the edit plan. The sheet is for
review only and contains reference frames, so it is written outside the repository's tracked files.

usage: python template/scripts/p06_contact.py <reference.mp4> [output.mp4] [sheet.png]
"""
import sys, os, json
import numpy as np, cv2

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
REF_MP4 = sys.argv[1]
OUT_MP4 = sys.argv[2] if len(sys.argv) > 2 else 'work/p2/final.mp4'
SHEET = sys.argv[3] if len(sys.argv) > 3 else 'work/p2/checks/contact_vs_reference.png'
B = json.load(open('analysis/blueprint.json')); P = json.load(open('work/p2/edit_plan.json'))
TT = B['text_track']; E = P['elements']

def ref_f(cls, text=None, dt=10):
    e = next(e for e in TT if e['cls'] == cls and (text is None or text in e['text']))
    f1 = e['f1'] if e['f1'] is not None else e['f0'] + 2 * dt
    return min(e['f0'] + dt, f1 - 1)

def our_f(typ, text=None, dt=12, nth=0):
    cands = [e for e in E if e['type'] == typ and (text is None or text in e['text'])]
    e = cands[min(nth, len(cands) - 1)]
    return min(e['start_f'] + dt, e['end_f'] - 1)

chap = [c for c in P['chapters'] if not c['storybook']][0]; book = next(c for c in P['chapters'] if c['storybook'])
PAIRS = [
    ('Hook: hero + name', 60, our_f('title', dt=40)),
    ('Poster + crimes list', ref_f('list_line', 'BANKS', 14), our_f('list', 'HER OWN MENTOR', 20)),
    ('Storybook open', ref_f('title', 'The Life of', 7), (book['start_f'] + book['end_f']) // 2),
    ('Chapter card', ref_f('chapter_card', 'Blackwater', 20), (chap['start_f'] + chap['end_f']) // 2),
    ('Name tag', ref_f('name_tag', 'BEATRICE', 12), our_f('tag', 'MOM')),
    ('Gold label', ref_f('label', 'SMALL-TIME', 12), our_f('label')),
    ('Red stamp', ref_f('stamp', 'TROUBLE', 12), our_f('stamp', 'JASON STAYS', 10)),
    ('Speech bubble', ref_f('bubble', 'I watched', 25), our_f('bubble')),
    ('List on a scene', ref_f('list_line', '3. ', 20), our_f('list', "HANK'S", 40)),
    ('Counter', ref_f('counter', '$5,000', 8), our_f('counter', dt=25)),
    ('Note / handwriting', ref_f('handwriting', 'BLACKWATER', 26), our_f('note', dt=30)),
    ('End screen', ref_f('ui', 'subscribe', 100), P['total_frames'] - 30),
]

def grab(path, f, size=(480, 270)):
    cap = cv2.VideoCapture(path); cap.set(cv2.CAP_PROP_POS_FRAMES, f); ok, im = cap.read(); cap.release()
    if not ok: im = np.zeros((size[1], size[0], 3), np.uint8)
    return cv2.resize(im, size, interpolation=cv2.INTER_AREA)

def tag(im, txt, col):
    cv2.rectangle(im, (0, 0), (im.shape[1], 26), (16, 12, 10), -1)
    cv2.putText(im, txt, (8, 19), cv2.FONT_HERSHEY_SIMPLEX, 0.52, col, 1, cv2.LINE_AA)
    return im

tiles = []
for name, rf, of in PAIRS:
    tiles.append(tag(grab(REF_MP4, rf), f'REFERENCE  {name}  f{rf}', (170, 200, 255)))
    tiles.append(tag(grab(OUT_MP4, of), f'OURS  {name}  f{of}', (140, 255, 170)))
rows = [np.hstack(tiles[i:i + 4]) for i in range(0, len(tiles), 4)]
os.makedirs(os.path.dirname(SHEET), exist_ok=True)
cv2.imwrite(SHEET, np.vstack(rows))
json.dump([dict(moment=n, reference_f=r, ours_f=o) for n, r, o in PAIRS], open(os.path.splitext(SHEET)[0] + '.json', 'w'), indent=1)
print(SHEET)
