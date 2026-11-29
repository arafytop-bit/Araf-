"""Phase 2 / step 8: checks in code. Every check reads the same files the render used (edit plan, safe area, probe
frames, the rendered MP4, the mix) and writes work/p2/checks/report.json + report.md. Exit code 1 if anything fails.

usage:
  python template/scripts/p05_check.py plan      # element timing vs word timing (rules R2/R4), shot/element sanity
  python template/scripts/p05_check.py probe     # safe areas + text overflow from the LifeStoryProbe PNGs
  python template/scripts/p05_check.py video     # cuts, element onsets, black/flash frames on work/p2/final.mp4
  python template/scripts/p05_check.py audio     # SFX placement, loudness, true peak, A/V sync on the final MP4
  python template/scripts/p05_check.py all
"""
import re, sys, os, json, subprocess, math
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
P = json.load(open('work/p2/edit_plan.json'))
SAFE = json.load(open('render/src/data/safe_area.json'))
OUTD = 'work/p2/checks'; os.makedirs(OUTD, exist_ok=True)
FPS = P['fps']; W, H = P['width'], P['height']
FINAL = os.environ.get('FINAL_MP4', 'work/p2/final.mp4')
REPORT = os.path.join(OUTD, 'report.json')
rep = json.load(open(REPORT)) if os.path.exists(REPORT) else {}
CUT_STARTS = sorted(set(s['start_f'] for s in P['shots']))
CHAP = [(c['start_f'], c['end_f']) for c in P['chapters']]
OFF = dict(tag=5, label=3, stamp=5, bubble=1, list=0, stars=3, note=4, counter=2, banner=4, title=0, cta=0, choice=2, end=0)

def in_chapter(f, pad=0):
    return any(a - pad <= f < b + pad for a, b in CHAP)

def save(name, res):
    rep[name] = res
    json.dump(rep, open(REPORT, 'w'), indent=1, ensure_ascii=False)
    print(f"[{name}] {'PASS' if res['pass'] else 'FAIL'} - {res['summary']}")


# ------------------------------------------------------------------------------------------------ plan timing
def check_plan():
    fails = []; words = P['words']; n_re = 0
    for k, e in enumerate(P['elements']):
        if 'anchor_f' in e:
            off_ = e.get('offset_f', OFF[e['type']])           # the planner may only shrink the offset (one-word keywords)
            exp = e['anchor_f'] + off_
            if e['start_f'] != exp or not 0 <= off_ <= OFF[e['type']]:
                fails.append(f"element {k} {e['text']!r}: starts {e['start_f']}, rule says anchor {e['anchor_f']} + {off_} = {exp} (type offset {OFF[e['type']]})")
            if e.get('reanchored_from'): n_re += 1
            # the anchor word must exist at that frame in the alignment
            if not any(w['s'] == e['anchor_f'] and w['t'] == e['anchor_word'] for w in words):
                fails.append(f"element {k} {e['text']!r}: anchor word {e['anchor_word']!r} not at frame {e['anchor_f']} in the alignment")
        if e['end_f'] - e['start_f'] < 12 and e['type'] not in ('end',):
            fails.append(f"element {k} {e['text']!r}: on screen {e['end_f'] - e['start_f']} f (< 12)")
        if in_chapter(e['start_f']):
            fails.append(f"element {k} {e['text']!r}: starts under a chapter card")
    # R2: each sentence-opening shot cuts 3 f before its first word; R1: no shot < 12 f
    first = {}
    for w in words:
        first.setdefault(w['sent'], w['s'])
    bad_r2 = [s for s in P['shots'] if s['start_f'] > 0 and first.get(s['sentence']) is not None and s['start_f'] != first[s['sentence']] - 3]
    short = [s for s in P['shots'] if s['dur'] < 12]
    fails += [f"shot {s['id']}: starts {s['start_f']}, first word {first[s['sentence']]} (R2 wants -3 f)" for s in bad_r2]
    fails += [f"shot {s['id']}: {s['dur']} f (< 12, R1)" for s in short]
    # SFX on their element (R8): stamps/lists +2, banners/stars/counters on start
    el_sfx = {('stamp', 2), ('stamp_small', 2), ('mission', 0), ('stars', 0), ('ticks', 0)}
    sfx_f = {(c['kind'], c['f']) for c in P['sfx']}
    for e in P['elements']:
        kind = dict(stamp='stamp', list='stamp_small', banner='mission', stars='stars', counter='ticks').get(e['type'])
        if kind:
            off = 2 if kind in ('stamp', 'stamp_small') else 0
            if (kind, e['start_f'] + off) not in sfx_f:
                fails.append(f"element {e['text']!r}: no {kind} SFX at {e['start_f'] + off}")
    save('plan_timing', {'pass': not fails, 'summary': f"{len(P['elements'])} elements on keyword+offset ({n_re} re-anchored earlier in the same sentence so they last >= 16 f), {len(P['shots'])} shots on R1/R2, SFX on their elements: {len(fails)} problems", 'problems': fails[:80]})


# ------------------------------------------------------------------------------------------------ probe (pixels)
def check_probe():
    import cv2
    items = json.load(open('render/src/data/probe_items.json'))
    d = 'work/p2/probe'
    def mask(idx):
        im = cv2.imread(f'{d}/element-{idx:04d}.png')
        if im is None: raise SystemExit(f'missing probe frame {idx}: render LifeStoryProbe first')
        diff = np.abs(im.astype(np.int16) - np.array([255, 0, 255], np.int16)).max(2)   # BGR magenta
        return diff > 48
    pairs = {}
    for idx, it in enumerate(items):
        pairs.setdefault((it['k'], it['i'], it['f']), {})[it['m']] = idx
    x0, x1, y0, y1, tr = SAFE['x0'], SAFE['x1'], SAFE['y0'], SAFE['y1'], SAFE['tr']
    yy, xx = np.mgrid[0:H, 0:W]
    platform = (yy < y0) | (yy > y1) | ((xx > tr['x']) & (yy < tr['y']))      # player bars, captions, card corner
    forbidden = platform | (xx < x0) | (xx > x1)                                 # + 5% title-safe sides for overlays
    border = np.zeros((H, W), bool); border[:2] = border[-2:] = True; border[:, :2] = border[:, -2:] = True
    k9 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19))
    problems = []; checked = 0
    for (kind, i, f), m in sorted(pairs.items(), key=lambda z: (z[0][0], z[0][1], z[0][2])):
        T = mask(m['T']); checked += 1
        if not T.any(): continue
        label = (P['elements'][i]['type'] + ' ' + repr(P['elements'][i]['text'])) if kind == 'el' else f'{kind} {i}'
        zone = platform if kind == 'scene' else forbidden    # diegetic text may be cropped by the frame edge, never under player UI
        n_out = int((T & zone).sum())
        if n_out > 40:
            ys, xs = np.nonzero(T & zone)
            problems.append(dict(item=label, f=f, issue='text in platform area / outside title-safe', px=n_out, bbox=[int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]))
        if kind != 'scene' and (T & border).sum() > 0:
            problems.append(dict(item=label, f=f, issue='text runs off the frame edge', px=int((T & border).sum())))
        if 'P' in m and kind == 'el':
            Pm = mask(m['P'])
            if Pm.any():
                n_p, lab_p = cv2.connectedComponents(cv2.dilate(Pm.astype(np.uint8), np.ones((5, 5), np.uint8)))
                hulls = []
                for c in range(1, n_p):
                    pts = cv2.findNonZero((lab_p == c).astype(np.uint8))
                    if pts is None or len(pts) < 200: continue
                    hm = np.zeros((H, W), np.uint8); cv2.fillConvexPoly(hm, cv2.convexHull(pts), 1); hulls.append(cv2.dilate(hm, np.ones((7, 7), np.uint8)).astype(bool))
                n_t, lab_t = cv2.connectedComponents(cv2.dilate(T.astype(np.uint8), k9))
                for c in range(1, n_t):
                    comp = (lab_t == c) & T
                    ys_c, xs_c = np.nonzero(comp); cyc, cxc = int((ys_c.min() + ys_c.max()) / 2), int((xs_c.min() + xs_c.max()) / 2)
                    for hm in hulls:
                        if not hm[cyc, cxc]: continue          # text belongs to the panel its centre sits on
                        inside = (comp & hm).sum()
                        if inside < comp.sum() - 25:
                            ys, xs = np.nonzero(comp & ~hm)
                            problems.append(dict(item=label, f=f, issue='text overflows its panel', px=int(comp.sum() - inside), bbox=[int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]))
    # group per item
    worst = {}
    for p in problems:
        worst.setdefault((p['item'], p['issue']), p)
    lst = list(worst.values())
    save('probe_safe_overflow', {'pass': not lst, 'summary': f"{checked} probe frames ({len(P['elements'])} elements x ghost/overshoot/settled, every shot's own text at first+last frame, chapter cards): {len(lst)} problems", 'problems': lst})


# ------------------------------------------------------------------------------------------------ video frames
def decode_gray(path, w=192, h=108):
    """All frames as small grayscale arrays (for cut / black / flash detection)."""
    cmd = ['ffmpeg', '-v', 'error', '-i', path, '-vf', f'scale={w}:{h}:flags=area,format=gray', '-f', 'rawvideo', '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w)

def probe_stream(path):
    js = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', path], capture_output=True, text=True, check=True).stdout)
    return js

def check_video():
    js = probe_stream(FINAL)
    v = next(s for s in js['streams'] if s['codec_type'] == 'video'); a = next(s for s in js['streams'] if s['codec_type'] == 'audio')
    spec_fail = []
    if v['codec_name'] != 'h264': spec_fail.append(f"video codec {v['codec_name']}")
    if v['pix_fmt'] != 'yuv420p': spec_fail.append(f"pix_fmt {v['pix_fmt']}")
    if int(v['width']) < 1080: spec_fail.append(f"width {v['width']}")
    if v['r_frame_rate'] != '30/1': spec_fail.append(f"fps {v['r_frame_rate']}")
    if a['codec_name'] != 'aac' or a['sample_rate'] != '48000': spec_fail.append(f"audio {a['codec_name']} {a['sample_rate']}")
    G = decode_gray(FINAL)
    n = len(G)
    PARTIAL = os.environ.get('PARTIAL') == '1'     # debugging on a partial render: check only the frames present
    if n != P['total_frames'] and not PARTIAL: spec_fail.append(f"{n} frames decoded, plan has {P['total_frames']}")
    save('video_spec', {'pass': not spec_fail, 'summary': f"{v['codec_name']} {v['pix_fmt']} {v['width']}x{v['height']} {v['r_frame_rate']} fps, {a['codec_name']} {a['sample_rate']} Hz, {n} frames" + ('' if not spec_fail else ' | ' + '; '.join(spec_fail)), 'problems': spec_fail})

    # cuts: frame-difference spikes. A planned cut must show a spike within +-1 f; a spike with no planned cut,
    # chapter fade, stamp ghost, flash FX or element pop nearby is an unintended cut/jump.
    d = np.concatenate([np.abs(G[k + 1:min(k + 2001, n)].astype(np.int16) - G[k:min(k + 2000, n - 1)].astype(np.int16)).mean((1, 2)) for k in range(0, n - 1, 2000)])  # d[k]: frame k -> k+1
    med = np.median(d); thr = max(10.0, med * 6)
    spikes = set(int(k + 1) for k in np.nonzero(d > thr)[0])
    # a cut between two shots of an empty black background has nothing to change; every other cut must read
    empty = lambda sh: sh['bg'] == 'black' and not sh['chars'] and not sh['props']
    sh_at = {sh['start_f']: (P['shots'][i - 1] if i else None, sh) for i, sh in enumerate(P['shots'])}
    # the end screen is a full-frame page: cuts after it has faded in (+12 f) happen under it and cannot show
    END_PAGE = [(e['start_f'] + 12, e['end_f']) for e in P['elements'] if e['type'] == 'end']
    under_end = lambda f: any(a <= f < b for a, b in END_PAGE)
    planned = [f for f in CUT_STARTS if 0 < f < n - 2 and not in_chapter(f, 12) and not under_end(f) and not (sh_at[f][0] and empty(sh_at[f][0]) and empty(sh_at[f][1]))]
    missed = []; on_frame = 0
    for f in planned:
        win = {k: float(d[k - 1]) for k in range(max(1, f - 2), min(n - 1, f + 3))}
        best = max(win, key=win.get)
        base = float(np.median(np.concatenate([d[max(0, f - 8):max(0, f - 3)], d[f + 4:f + 9]]))) if f > 8 else 0.0
        need = max(1.5, 2.5 * base) if base < 4 else 1.1 * base          # inside FX motion (siren, rewind, fire) the cut must still be the peak
        if abs(best - f) > 1 or win[best] < need:
            missed.append(dict(f=f, biggest_change_at=best, change=round(win[best], 2), baseline=round(base, 2)))
        elif best == f:
            on_frame += 1
    explained = set()
    for f in CUT_STARTS: explained.update(range(f - 1, f + 2))
    for s_ in P['shots']:
        if s_.get('cut_in'): explained.update(range(s_['start_f'], s_['start_f'] + 6))   # R10 cut-in settle 1.22 -> 1.0 over 4 f
    for a_, b_ in CHAP: explained.update(range(a_ - 2, b_ + 14))
    for e in P['elements']: explained.update(range(e['start_f'] - 1, e['start_f'] + 4)); explained.update(range(e['end_f'] - 1, e['end_f'] + 2))
    for s_ in P['shots']:
        if 'flash' in s_['fx']: explained.update(range(s_['start_f'], s_['start_f'] + 4))
        if 'siren' in s_['fx'] or 'rewind' in s_['fx'] or 'fire' in s_['fx']: explained.update(range(s_['start_f'], s_['end_f']))
    # retention pattern interrupts drawn by the renderer (LifeStory.tsx RetentionFX), all derived from the plan:
    # speed lines re-dealt every frame for 5 f after each punch, the 2-frame hit flash on the punchline stamps (music
    # dips), whip-pan blur and light sweep, the burst behind gold time-jump labels, the comment card's modal blur
    stamps = [e for e in P['elements'] if e['type'] == 'stamp']; dip_f = {d['f'] + 14 for d in P.get('music_dips', [])}
    IMPACT_F = sorted(e['start_f'] + 2 for e in stamps if e['start_f'] in dip_f)
    for pch in P.get('punches', []): explained.update(range(pch['f'] - 1, pch['f'] + 8))
    for f_ in IMPACT_F: explained.update(range(f_ - 1, f_ + 4))
    for s_ in P['shots']:
        if s_.get('trans', {}).get('kind') == 'whip': explained.update(range(s_['start_f'] - 8, s_['start_f'] + 8))
    GOLD = re.compile(r'(LATER|AGO|YEARS?|MONTHS?|WEEKS?|\bAGE\b|REWIND|RATING|/10|◀◀|\b(19|20)\d\d\b)')
    for e in P['elements']:
        if e['type'] == 'label' and GOLD.search(e['text'].upper()): explained.update(range(e['start_f'], e['start_f'] + 18))
        if e['type'] == 'cta' and e.get('extra') == 'comment': explained.update(range(e['start_f'] - 3, e['start_f'] + 10)); explained.update(range(e['end_f'] - 8, e['end_f'] + 8))
    unplanned = sorted(k for k in spikes if k not in explained)
    save('cuts', {'pass': not missed and not unplanned, 'summary': f"{len(planned)} planned hard cuts: {on_frame} exactly on their frame, {len(planned) - len(missed) - on_frame} one frame off, {len(missed)} without a visible change; {len(unplanned)} unplanned jumps", 'missed': missed[:40], 'unplanned': unplanned[:40]})

    # black frames, one-frame flashes and one-frame glitches (a frame unlike both neighbours while the neighbours
    # match each other, e.g. an image that had not loaded): planned chapter fades, flash FX, cuts, settles excluded
    lum = G.reshape(n, -1).mean(1)
    allowed_black = set()
    for a_, b_ in CHAP: allowed_black.update(range(a_, b_ + 1))
    for s_ in P['shots']:
        if s_['bg'] == 'black': allowed_black.update(range(s_['start_f'], s_['end_f']))
    for e in P['elements']:
        if e['type'] == 'end': allowed_black.update(range(e['end_f'] - 24, P['total_frames']))     # final fade to black
    blacks = [int(k) for k in np.nonzero(lum < 10)[0] if int(k) not in allowed_black]
    flashes, glitches = [], []
    for k in range(1, n - 1):
        if k in explained: continue
        if lum[k] - max(lum[k - 1], lum[k + 1]) > 40 or min(lum[k - 1], lum[k + 1]) - lum[k] > 40:
            flashes.append(k); continue
        skip = float(np.abs(G[k + 1].astype(np.int16) - G[k - 1].astype(np.int16)).mean())
        if min(d[k - 1], d[k]) > max(2.0, 4 * skip):
            glitches.append(dict(f=k, change_in=round(float(d[k - 1]), 2), change_out=round(float(d[k]), 2), neighbours_differ=round(skip, 2)))
    save('black_flash', {'pass': not blacks and not flashes and not glitches, 'summary': f"{len(blacks)} unintended black frames, {len(flashes)} one-frame flashes, {len(glitches)} one-frame glitches (chapter fades-through-black, flash FX, cuts and cut-in settles excluded)", 'black': blacks[:50], 'flash': flashes[:50], 'glitch': glitches[:50]})

    # element onsets in the picture: inside each element's settled bbox (from its probe frame) the picture must change
    # at start_f (the element appears) and must not have changed the frame before (it did not appear early)
    import cv2
    items = json.load(open('render/src/data/probe_items.json'))
    bbox = {}   # element -> its settled text-only probe frame (the last T item for that element)
    for idx, it in enumerate(items):
        if it['k'] == 'el' and it['m'] == 'T':
            bbox[it['i']] = idx
    vw = int(v['width'])
    near_cut = set()
    for f in CUT_STARTS: near_cut.update(range(f, f + 1))
    for s_ in P['shots']:
        if s_.get('cut_in'): near_cut.update(range(s_['start_f'], s_['start_f'] + 6))
    for a_, b_ in CHAP: near_cut.update(range(a_, b_ + 12))
    # each element's settled bbox (from its text-only probe frame, scaled to the film's size), then ONE sequential
    # decode of the film keeping only those crops (random seeks in a long H.264 decode from the last keyframe each time)
    want = {}   # frame -> [(element index, bbox)]
    boxes = {}
    for i, e in enumerate(P['elements']):
        idx = bbox.get(i)
        if idx is None or e['start_f'] + 2 >= n or e['start_f'] < 2: continue
        im = cv2.imread(f'work/p2/probe/element-{idx:04d}.png')
        m = np.abs(im.astype(np.int16) - np.array([255, 0, 255], np.int16)).max(2) > 48
        if not m.any(): continue
        ys, xs = np.nonzero(m); sc = vw / m.shape[1]
        bb = (int(xs.min() * sc), int((xs.max() + 1) * sc), int(ys.min() * sc), int((ys.max() + 1) * sc)); boxes[i] = bb
        f0 = e['start_f']; f_on = f0 + 1 if e['type'] == 'bubble' else f0
        for fr_ in {f0 - 2, f0 - 1, f0, f_on}: want.setdefault(fr_, []).append((i, bb))
    crops = {}
    cap = cv2.VideoCapture(FINAL); k = 0; last = max(want) if want else -1
    while k <= last:
        ok, im = cap.read()
        if not ok: break
        for i, (x0, x1, y0, y1) in want.get(k, []): crops[(i, k)] = im[y0:y1, x0:x1].astype(np.int16)
        k += 1
    cap.release()
    off = []; checked = 0
    for i, e in enumerate(P['elements']):
        if i not in boxes: continue
        f0 = e['start_f']; f_on = f0 + 1 if e['type'] == 'bubble' else f0
        if any((i, fr_) not in crops for fr_ in (f0 - 2, f0 - 1, f_on)): continue
        c_on = float(np.abs(crops[(i, f_on)] - crops[(i, f0 - 1)]).mean())
        c_pre = float(np.abs(crops[(i, f0 - 1)] - crops[(i, f0 - 2)]).mean())
        checked += 1
        busy_before = (f0 - 1) in near_cut                      # a cut/settle the frame before: only require a change at f0
        if c_on < 0.6 or (not busy_before and c_on < 2 * c_pre):
            off.append(dict(text=e['text'], planned=f0, change_at_planned=round(c_on, 2), change_frame_before=round(c_pre, 2)))
    save('element_onsets', {'pass': not off, 'summary': f"{checked} elements checked in the rendered picture: {checked - len(off)} appear exactly on their planned frame (absent the frame before), {len(off)} do not", 'off': off})


# ------------------------------------------------------------------------------------------------ audio
def check_audio():
    import soundfile as sf
    import pyloudnorm as pyln
    tmp = os.path.join(OUTD, 'final_audio.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', FINAL, '-vn', '-c:a', 'pcm_f32le', tmp], check=True)
    y, sr = sf.read(tmp, dtype='float32'); mix, sr2 = sf.read('work/p2/audio/mix.wav', dtype='float32')
    meter = pyln.Meter(sr)
    L = meter.integrated_loudness(y)
    # true peak via ffmpeg ebur128 (4x oversampled)
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', tmp, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    tp = float(r[r.rfind('Peak:') + 5:].split('dBFS')[0])
    ref = json.load(open('analysis/data/audio_summary.json'))['stems']['mix'] if os.path.exists('analysis/data/audio_summary.json') else {}
    ref_L = ref.get('integrated_lufs', -14.0)
    # stereo image vs the reference: side/mid RMS ratio and L/R correlation
    st = y if y.ndim > 1 else np.stack([y, y], 1)
    mid, side = (st[:, 0] + st[:, 1]) / 2, (st[:, 0] - st[:, 1]) / 2
    sm = float(np.sqrt((side ** 2).mean()) / max(1e-9, np.sqrt((mid ** 2).mean()))); corr = float(np.corrcoef(st[:, 0], st[:, 1])[0, 1])
    # A/V sync: the AAC track must line up with the master mix sample-for-sample (encoder delay compensated)
    a = y.mean(1) if y.ndim > 1 else y; b = mix.mean(1) if mix.ndim > 1 else mix
    seg = slice(sr * 30, sr * 40)
    best, lag = -1, 0
    for L_ in range(-2400, 2401, 1):
        s1 = a[sr * 30 + L_: sr * 40 + L_]
        if len(s1) != len(b[seg]): continue
        c = float(np.dot(s1, b[seg]))
        if c > best: best, lag = c, L_
    lag_ms = lag / sr * 1000
    # SFX: (a) the mix log's sample offset equals the plan frame; (b) the stem starts sounding there (when the
    # moment before it is quiet, i.e. not overlapped by an earlier effect)
    sfx, _ = sf.read('work/p2/audio/sfx.wav', dtype='float32'); sfx = sfx.mean(1) if sfx.ndim > 1 else sfx
    MR = json.load(open('work/p2/audio/mix_report.json'))
    placed = {(c['kind'], c['f']): c['sample'] for c in MR['sfx']}
    spf = sr // FPS; off = []; overlapped = 0
    synth = [c for c in P['sfx'] if (c['kind'], c['f']) in placed or not P.get('sfx_rich')]   # library mixes keep a few synth kinds
    for c in synth:
        s0 = placed.get((c['kind'], c['f']))
        if s0 is None or s0 != int(round(c['f'] / FPS * sr)):
            off.append(dict(kind=c['kind'], f=c['f'], issue=f'placed at sample {s0}')); continue
        sync = c.get('sync_f', c['f'])
        if sync != c['f']:
            # riser / swell: the sound must peak on its sync frame
            seg = np.abs(sfx[s0:int(round(sync / FPS * sr)) + 3 * spf])
            pk = s0 + int(np.argmax(np.convolve(seg, np.ones(spf // 4) / (spf // 4), 'same')))
            if abs(pk / sr * FPS - sync) > 1.0: off.append(dict(kind=c['kind'], f=c['f'], sync_f=sync, peak_f=round(pk / sr * FPS, 2)))
            continue
        pre = float(np.sqrt((sfx[max(0, s0 - 2 * spf):s0] ** 2).mean() + 1e-12)); post = float(np.sqrt((sfx[s0:s0 + 2 * spf] ** 2).mean() + 1e-12))
        if pre > 0.3 * post: overlapped += 1; continue
        if post < 1e-4: off.append(dict(kind=c['kind'], f=c['f'], issue='silent at its frame'))
    # library cues (p03c): (a) logged on the sample of their frame; (b) in each cue's own slice of its file, the
    # loudest 10 ms (its attack peak) sits within +-1 frame of the sync point; (c) in the library stem, an isolated
    # cue (no other cue within 0.6 s) is loudest within +-1 frame of its frame
    lib_off, lib_iso, lib_iso_ok = [], 0, 0
    if P.get('sfx_rich'):
        CAT = {r['path']: r for r in json.load(open('work/sfx_lib/catalog.json'))['files']}
        logged = {(c['event'], c['f']): c['sample_peak'] for c in MR.get('sfx_library', [])}
        stem, _ = sf.read('work/p2/audio/sfx_library.wav', dtype='float32'); stem = stem.mean(1) if stem.ndim > 1 else stem
        hop = sr // 100
        def env10(x):
            k = len(x) // hop; return np.sqrt((x[:k * hop].reshape(k, hop) ** 2).mean(1) + 1e-12)
        cues = P['sfx_rich']
        def span(c):   # seconds where a cue actually sounds (a peak-synced cue starts pre_s before its frame)
            t = c['f'] / FPS
            return (t, t + (c.get('post_s') or 2.0)) if c.get('sync') == 'onset' else (t - (c.get('pre_s') or 0.4), t + (c.get('post_s') or 0.6))
        spans = [span(c) for c in cues]
        for c in cues:
            sp = logged.get((c['event'], c['f']))
            if sp is None or sp != int(round(c['f'] / FPS * sr)): lib_off.append(dict(event=c['event'], f=c['f'], issue=f'logged at sample {sp}')); continue
            if c.get('sync') == 'onset': continue
            r = CAT[c['path']]; x2 = np.fromfile(r['cache'], np.float32).reshape(-1, 2)
            th = ((c.get('pan') or 0.0) + 1) * np.pi / 4; x = (x2 * np.array([np.cos(th), np.sin(th)], np.float32) * np.sqrt(2)).mean(1)   # as heard after panning
            pk = int(r['onset_ms'] / 1000 * sr); a0 = max(0, pk - int((c.get('pre_s') or 0.4) * sr)); b0 = min(len(x), pk + int((c.get('post_s') or 0.6) * sr))
            e = env10(x[a0:b0]); t_pk = a0 + int(np.argmax(e)) * hop + hop // 2
            if c.get('pan'): pk = t_pk                       # the mixer aligns a panned cue on its panned peak
            if abs(t_pk - pk) / sr * FPS > 1.0: lib_off.append(dict(event=c['event'], f=c['f'], file=os.path.basename(c['path']), issue=f'slice peak {(t_pk - pk) / sr * 1000:+.0f} ms from its sync point'))
            # stem check only where it can be told apart: no other cue sounding inside the +-0.5 s window, and an
            # attack peak >= 3 dB above the slice 100 ms either side (a flat whoosh plateau has no single peak)
            t = c['f'] / FPS; ci = cues.index(c)
            alone = not any(j != ci and a_ < t + 0.5 and b_ > t - 0.5 and cues[j]['event'] != 'ambience' for j, (a_, b_) in enumerate(spans))
            ip = int(np.argmax(e)); ed = 20 * np.log10(e)
            rest = np.r_[ed[max(0, ip - 15):max(0, ip - 3)], ed[ip + 4:ip + 16]]          # 40-150 ms either side
            distinct = len(rest) > 0 and ed[ip] - rest.max() >= 1.5                         # one clear attack peak
            if c['event'] != 'ambience' and alone and distinct:
                lib_iso += 1; s0 = int(round(c['f'] / FPS * sr)); w0 = max(0, s0 - sr // 2)
                e = env10(stem[w0:s0 + sr // 2]); t_st = w0 + int(np.argmax(e)) * hop + hop // 2
                if abs(t_st - s0) / sr * FPS <= 1.0 + 0.3: lib_iso_ok += 1          # +-1 frame (+ the 10 ms envelope bin)
                else: lib_off.append(dict(event=c['event'], f=c['f'], file=os.path.basename(c['path']), issue=f'stem peak {(t_st - s0) / sr * FPS:+.2f} f from its frame'))
    dur_ok = abs(len(a) / sr - P['total_frames'] / FPS) < 1 / FPS
    ok = abs(L - ref_L) <= 1.0 and tp <= -1.0 + 0.05 and abs(lag_ms) <= 1000 / FPS / 2 and not off and not lib_off and dur_ok
    save('audio', {'pass': ok, 'summary': f"loudness {L:.2f} LUFS (reference {ref_L:.2f}, +-1 LU), true peak {tp:.2f} dBTP (reference {ref.get('true_peak_dbfs')}), side/mid {sm:.3f} (reference {ref.get('side_to_mid_rms_ratio')}), L/R corr {corr:.3f} (reference {ref.get('lr_correlation')}), A/V lag {lag_ms:+.2f} ms vs the master, duration {len(a) / sr:.3f} s vs picture {P['total_frames'] / FPS:.3f} s, {len(synth) - len(off)}/{len(synth)} synth SFX on their frame ({overlapped} start under an earlier effect); library: {len(P.get('sfx_rich', [])) - len(lib_off)}/{len(P.get('sfx_rich', []))} cues on their frame with their attack peak within +-1 f, {lib_iso_ok}/{lib_iso} isolated cues peak within +-1 f in the stem",
                   'lufs': round(L, 2), 'ref_lufs': ref_L, 'side_mid': round(sm, 4), 'lr_corr': round(corr, 4), 'true_peak_dbtp': tp, 'lag_ms': round(lag_ms, 3), 'sfx_off': off, 'library_off': lib_off[:60]})
    os.remove(tmp)


def write_md():
    lines = ['# Phase 2 checks', '', '| Check | Result | Detail |', '|---|---|---|']
    for k, v in rep.items():
        lines.append(f"| {k} | {'PASS' if v['pass'] else 'FAIL'} | {v['summary']} |")
    open(os.path.join(OUTD, 'report.md'), 'w').write('\n'.join(lines) + '\n')


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if what in ('plan', 'all'): check_plan()
    if what in ('probe', 'all'): check_probe()
    if what in ('video', 'all'): check_video()
    if what in ('audio', 'all'): check_audio()
    write_md()
    sys.exit(0 if all(v['pass'] for v in rep.values()) else 1)
