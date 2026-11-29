"""Phase 2 / step 6: narration timeline, original music, SFX and the final mix (all synthesized here; nothing sampled).

usage: python template/scripts/p04_audio.py
In : work/p2/vo/narration.wav, work/p2/edit_plan.json
Out: work/p2/audio/{narration_final,music,sfx,mix}.wav + work/p2/audio/mix_report.json
Reference targets (analysis/blueprint.json mix): voice ~ -14 LUFS, bed ~14.6 LU under the voice, ducking 3 dB
(60/150 ms), master -14 LUFS integrated, -1 dBTP. Music: one cue per section/mood, ~112-120 BPM, dips before punchlines.
"""
import sys, json, os, subprocess, numpy as np, soundfile as sf
SR = 48000; FPS = 30
P = json.load(open('work/p2/edit_plan.json')); OUT = os.environ.get('P04_OUT', 'work/p2/audio'); os.makedirs(OUT, exist_ok=True)
N = int(P['total_frames'] / FPS * SR)
f2s = lambda f: int(round(f / FPS * SR))
rng = np.random.default_rng(5)

# ---------------- narration on the final timeline (silence inserted only between sentences) ----------------
vo, sr = sf.read('work/p2/vo/narration.wav', dtype='float32'); assert sr == SR
out = np.zeros(N, np.float32); src = 0; dst = f2s(P['lead_in_f'])
for g in sorted(P['gaps'], key=lambda g: g['at_orig_f']):
    cut = f2s(g['at_orig_f']); seg = vo[src:cut]; out[dst:dst+len(seg)] = seg; dst += len(seg) + f2s(g['len_f']); src = cut
seg = vo[src:]; out[dst:dst+len(seg)] = seg[:N-dst]
sf.write(f'{OUT}/narration_final.wav', out, SR, subtype='PCM_24')
voice = out

# ---------------- synth helpers ----------------
def env_adsr(n, a, d, s, r):
    e = np.ones(n, np.float32) * s
    A = min(int(a*SR), n); D = min(int(d*SR), n - A); R = min(int(r*SR), n)
    if A: e[:A] = np.linspace(0, 1, A)
    if D: e[A:A+D] = np.linspace(1, s, D)
    if R: e[n-R:] *= np.linspace(1, 0, R)
    return e
def lp(x, fc):   # one-pole low-pass (applied twice)
    a = np.exp(-2*np.pi*fc/SR); y = np.empty_like(x); acc = 0.0
    for _ in range(2):
        acc = 0.0
        for i in range(len(x)):
            acc = (1-a)*x[i] + a*acc; y[i] = acc
        x = y.copy()
    return y
def lp_fast(x, fc):
    from scipy.signal import butter, sosfilt
    return sosfilt(butter(2, fc, 'low', fs=SR, output='sos'), x).astype(np.float32)
def hp_fast(x, fc):
    from scipy.signal import butter, sosfilt
    return sosfilt(butter(2, fc, 'high', fs=SR, output='sos'), x).astype(np.float32)
def bp_fast(x, lo, hi):
    from scipy.signal import butter, sosfilt
    return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x).astype(np.float32)
def saw(fr, n, ph=0.0):
    t = (np.arange(n)/SR*fr + ph) % 1.0; return (2*t - 1).astype(np.float32)
def note_hz(m): return 440.0 * 2**((m - 69)/12)
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def chord(name, octave=3):
    root = NOTE[name[0]] + (-1 if 'b' in name[1:2] else 0); minor = name.endswith('m') and not name.endswith('maj')
    base = 12*(octave+1) + root; return [base, base + (3 if minor else 4), base + 7, base + 12]

MOODS = {
    # hook and prologue follow the reference's opening cues: D major at 105.9 BPM (almost no bass), then G major at 120
    'hook':    dict(bpm=106, prog=['D', 'A', 'Bm', 'G'], bass='whole', drums='light', arp=True, pad=0.9),
    'calm':    dict(bpm=120, prog=['G', 'Em', 'C', 'D'], bass='whole', drums='light', arp=True, pad=0.8),
    'tender':  dict(bpm=104, prog=['F', 'C', 'Am', 'G'], bass='whole', drums=None, arp=False, pad=0.8, keys=True),
    'tense':   dict(bpm=120, prog=['Am', 'Am', 'F', 'E'], bass='8th', drums='hats', arp=False, pad=0.7),
    'sad':     dict(bpm=96, prog=['Am', 'F', 'Dm', 'E'], bass='whole', drums=None, arp=False, pad=0.85, keys=True),
    'hopeful': dict(bpm=116, prog=['C', 'G', 'Am', 'F'], bass='quarter', drums='light', arp=True, pad=0.8),
    'playful': dict(bpm=120, prog=['F', 'G', 'Em', 'Am'], bass='bounce', drums='full', arp=True, pad=0.6),
    'heist':   dict(bpm=120, prog=['Dm', 'Bb', 'F', 'C'], bass='8th', drums='full', arp=True, pad=0.7),
    'action':  dict(bpm=124, prog=['Em', 'C', 'D', 'Bm'], bass='8th', drums='full', arp=False, pad=0.7),
    'finale':  dict(bpm=120, prog=['Am', 'F', 'C', 'G'], bass='8th', drums='full', arp=True, pad=1.0),
}

def kick(n=int(0.4*SR)):
    t = np.arange(n)/SR; f = 45 + 80*np.exp(-t*30); return (np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-t*9)).astype(np.float32)
def snare(n=int(0.35*SR)):
    t = np.arange(n)/SR; nz = bp_fast(rng.standard_normal(n).astype(np.float32), 900, 7000)
    return (0.7*nz*np.exp(-t*14) + 0.4*np.sin(2*np.pi*190*t)*np.exp(-t*25)).astype(np.float32)
def hat(n=int(0.06*SR)):
    t = np.arange(n)/SR; return (hp_fast(rng.standard_normal(n).astype(np.float32), 7000) * np.exp(-t*70)).astype(np.float32)
KICK, SNARE, HAT = kick(), snare(), hat()

def cue(mood, n):
    M = MOODS.get(mood, MOODS['calm']); beat = 60/M['bpm']; bar = 4*beat
    L = np.zeros(n, np.float32); Rr = np.zeros(n, np.float32)
    nb = int(np.ceil(n / (bar*SR))) + 1
    for b in range(nb):
        ch = chord(M['prog'][b % len(M['prog'])]); b0 = int(b*bar*SR); bl = int(bar*SR)
        if b0 >= n: break
        m = min(bl, n - b0)
        # pad: detuned saws, filtered, slow envelope, stereo
        pad_l = np.zeros(m, np.float32); pad_r = np.zeros(m, np.float32)
        for k, nn in enumerate(ch[:3]):
            hz = note_hz(nn + 12)
            pad_l += saw(hz*1.003, m, 0.1*k) + saw(hz*0.997, m, 0.3*k)
            pad_r += saw(hz*1.004, m, 0.2*k) + saw(hz*0.996, m, 0.5*k)
        e = env_adsr(m, 0.35, 0.4, 0.8, 0.35)
        L[b0:b0+m] += lp_fast(pad_l, 1400) * e * 0.05 * M['pad']; Rr[b0:b0+m] += lp_fast(pad_r, 1400) * e * 0.05 * M['pad']
        # bass
        root = note_hz(ch[0] - 12)
        steps = {'8th': 8, 'quarter': 4, 'whole': 1, 'bounce': 8}[M['bass']]
        for s_ in range(steps):
            if M['bass'] == 'bounce' and s_ % 2 == 1 and s_ not in (3, 7): continue
            s0 = b0 + int(s_*bl/steps); sl = int(bl/steps * (0.85 if steps > 1 else 1.0))
            if s0 >= n: break
            sl = min(sl, n - s0); bnote = root * (2 if (M['bass'] == 'bounce' and s_ in (3, 7)) else 1)
            tone = lp_fast(saw(bnote, sl) + 0.5*np.sign(np.sin(2*np.pi*bnote*np.arange(sl)/SR)), 420) * env_adsr(sl, 0.005, 0.12, 0.6, 0.04)
            L[s0:s0+sl] += tone*0.11; Rr[s0:s0+sl] += tone*0.11
        # drums
        if M['drums']:
            for s_ in range(16):
                p0 = b0 + int(s_*bl/16)
                if p0 >= n: break
                def add(x, g):
                    k_ = min(len(x), n - p0); L[p0:p0+k_] += x[:k_]*g; Rr[p0:p0+k_] += x[:k_]*g
                if M['drums'] in ('full', 'light') and s_ in ((0, 8) if M['drums'] == 'light' else (0, 4, 8, 12)): add(KICK, 0.32)
                if M['drums'] == 'full' and s_ in (4, 12): add(SNARE, 0.16)
                if s_ % 2 == 0 and M['drums'] in ('full', 'hats', 'light'): add(HAT, 0.05 if s_ % 4 else 0.07)
        # arp / keys
        if M.get('arp'):
            for s_ in range(8):
                p0 = b0 + int(s_*bl/8); sl = int(bl/8)
                if p0 >= n: break
                sl = min(sl, n - p0); hz = note_hz(ch[s_ % 4] + 24)
                x = lp_fast(saw(hz, sl), 2600) * np.exp(-np.arange(sl)/SR*9)
                pan = 0.35 + 0.3*(s_ % 2); L[p0:p0+sl] += x*0.035*(1-pan); Rr[p0:p0+sl] += x*0.035*pan
        if M.get('keys'):
            for s_, idx in ((0, 0), (2, 2), (4, 1), (6, 3)):
                p0 = b0 + int(s_*bl/8); sl = min(int(bl/2), n - p0)
                if p0 >= n or sl <= 0: break
                hz = note_hz(ch[idx] + 12); t = np.arange(sl)/SR
                x = (np.sin(2*np.pi*hz*t) + 0.35*np.sin(4*np.pi*hz*t) + 0.12*np.sin(6*np.pi*hz*t)) * np.exp(-t*3.2)
                L[p0:p0+sl] += x*0.06; Rr[p0:p0+sl] += x*0.06
    return np.stack([L, Rr], 1)

# ---------------- music: the user's licensed tracks when project.json lists them, else the synthesized cues ----------
PROJ = json.load(open(os.environ.get('PROJECT', 'template/input/project.json'))) if os.path.exists(os.environ.get('PROJECT', 'template/input/project.json')) else {}
TRACKS = PROJ.get('music') or []
def load_track(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
def licensed_bed():
    # sections switch at the chapter cards (the narration-free seams), plus the start and the mid-roll ask
    bounds = sorted({0, *[c['start_f'] for c in P['chapters']], *[e['start_f'] for e in P['elements'] if e['type'] == 'cta'][:1], P['total_frames']})
    tr = [t if isinstance(t, dict) else {'file': t} for t in TRACKS]
    cache = {}; bed = np.zeros((N, 2), np.float32); used = []
    import pyloudnorm as _pl
    _m = _pl.Meter(SR)
    for k, (a, b) in enumerate(zip(bounds, bounds[1:])):
        sec_moods = [c['mood'] for c in P['music'] if a <= c['start_f'] < b]
        cand = [t for t in tr if set(t.get('moods', [])) & set(sec_moods)] or tr
        t = cand[k % len(cand)]
        if t['file'] not in cache:
            y = load_track(t['file']); y = y * 10 ** ((-20.0 - _m.integrated_loudness(y)) / 20); cache[t['file']] = y
        y = cache[t['file']]; s0, s1 = f2s(a), min(N, f2s(b) + int(0.6 * SR)); need = s1 - s0
        off = int(t.get('start_s', 0) * SR); x = y[off:]
        while len(x) < need:                                          # loop with a 1.5 s crossfade
            xf = int(1.5 * SR); r = np.linspace(0, 1, xf)[:, None]
            x = np.concatenate([x[:-xf], x[-xf:] * (1 - r) + y[:xf] * r, y[xf:]])
        x = x[:need].copy(); fi, fo = (1 if k == 0 else int(0.4 * SR)), int(1.0 * SR)
        x[:fi] *= np.linspace(0, 1, fi)[:, None]; x[-fo:] *= np.linspace(1, 0, fo)[:, None]
        bed[s0:s1] += x; used.append(dict(section=k, from_f=a, to_f=b, file=os.path.basename(t['file']), moods=sec_moods[:3]))
    return bed, used
music_used = None
if TRACKS:
    music, music_used = licensed_bed()
else:
  music = np.zeros((N, 2), np.float32)
  for c in P['music']:
    s0, s1 = f2s(c['start_f']), min(N, f2s(c['end_f']) + int(0.8*SR))
    x = cue(c['mood'], s1 - s0)
    fi, fo = int(0.5*SR), int(0.8*SR); x[:fi] *= np.linspace(0, 1, fi)[:, None]; x[-fo:] *= np.linspace(1, 0, fo)[:, None]
    music[s0:s1] += x
# drop-outs before punchlines (R9) and under chapter-card booms
g = np.ones(N, np.float32)
for d in P['music_dips']:
    a, b = f2s(d['f']), f2s(d['f'] + d['len_f']); g[max(0, a):b] = np.minimum(g[max(0, a):b], 0.25)
from scipy.ndimage import uniform_filter1d
g = uniform_filter1d(g, int(0.08*SR)); music *= g[:, None]

# ---------------- SFX ----------------
def soft_attack(x, ms=2.0):
    k = max(2, int(ms / 1000 * SR)); x = np.array(x, np.float32, copy=True); x[:k] *= 0.5 - 0.5*np.cos(np.linspace(0, np.pi, k)); return x
def sfx_sound(kind, dur_f=None):
    return soft_attack(_sfx_sound(kind, dur_f))
def _sfx_sound(kind, dur_f=None):
    n = int((dur_f / FPS if dur_f else 1.2) * SR); t = np.arange(n)/SR; nz = rng.standard_normal(n).astype(np.float32)
    if kind == 'stamp': return (0.9*np.sin(2*np.pi*(70 + 60*np.exp(-t*40))*t)*np.exp(-t*18) + 0.5*bp_fast(nz, 900, 7000)*np.exp(-t*60))[:int(0.4*SR)]
    if kind == 'stamp_small': return (0.6*np.sin(2*np.pi*110*t)*np.exp(-t*26) + 0.35*bp_fast(nz, 1500, 8000)*np.exp(-t*80))[:int(0.25*SR)]
    if kind == 'boom': return (np.sin(2*np.pi*np.cumsum(38 + 40*np.exp(-t*6))/SR)*np.exp(-t*2.2) + 0.25*lp_fast(nz, 200)*np.exp(-t*3))[:int(2.0*SR)]
    if kind == 'riser': n2 = int(0.8*SR); tt = np.arange(n2)/SR; return (bp_fast(rng.standard_normal(n2).astype(np.float32), 300, 5000) * (tt/0.8)**2 * 0.6)
    if kind == 'ticks':
        y = np.zeros(n, np.float32)
        for k in range(0, n, int(SR*3/FPS)): y[k:k+200] += np.sin(2*np.pi*3000*np.arange(200)/SR)*np.exp(-np.arange(200)/SR*400)
        return y
    if kind == 'stars': y = np.zeros(int(0.8*SR), np.float32); tt = np.arange(len(y))/SR; return (np.sin(2*np.pi*1320*tt) + 0.6*np.sin(2*np.pi*1760*tt))*np.exp(-tt*7)*0.6
    if kind == 'mission': tt = np.arange(int(1.4*SR))/SR; return lp_fast(sum(saw(note_hz(m), len(tt)) for m in (57, 60, 64, 69)), 2200)*np.exp(-tt*2.5)*0.35
    if kind == 'swell': n2 = int(0.9*SR); tt = np.arange(n2)/SR; return hp_fast(rng.standard_normal(n2).astype(np.float32), 2500)*(tt/0.9)**3*0.5
    if kind == 'pop': tt = np.arange(int(0.12*SR))/SR; return np.sin(2*np.pi*(400 + 4000*tt)*tt)*np.exp(-tt*30)
    if kind == 'scribble': n2 = int(0.6*SR); tt = np.arange(n2)/SR; return bp_fast(rng.standard_normal(n2).astype(np.float32), 2000, 6000)*(0.5 + 0.5*np.sin(2*np.pi*14*tt))*0.4
    if kind == 'siren': return np.sin(2*np.pi*np.cumsum(900 + 350*np.sin(2*np.pi*0.6*t))/SR)*0.5*env_adsr(n, 0.3, 0.1, 1, 0.4)
    if kind == 'impact': return (lp_fast(nz, 3000)*np.exp(-t*25) + np.sin(2*np.pi*60*t)*np.exp(-t*8))[:int(0.8*SR)]
    if kind == 'fire':
        crackle = np.convolve((rng.random(n) > 0.9993).astype(np.float32), np.exp(-np.arange(96)/SR*2500), 'same')   # 2 ms decaying pops
        return lp_fast(nz, 900)*0.4*env_adsr(n, 0.3, 0.1, 1, 0.5) + lp_fast(crackle, 5000)*0.5
    if kind == 'rewind': n2 = int(0.9*SR); tt = np.arange(n2)/SR; return bp_fast(rng.standard_normal(n2).astype(np.float32), 1500, 6000)*(0.6 + 0.4*np.sin(2*np.pi*(30 - 20*tt)*tt))*np.exp(-tt*1.5)*0.6
    if kind == 'splash': n2 = int(1.2*SR); tt = np.arange(n2)/SR; return bp_fast(rng.standard_normal(n2).astype(np.float32), 600, 4000)*np.exp(-tt*4)*0.8
    if kind == 'notify': tt = np.arange(int(0.35*SR))/SR; return (np.sin(2*np.pi*1568*tt)*np.exp(-tt*14) + np.sin(2*np.pi*2093*np.clip(tt - 0.09, 0, None))*np.exp(-np.clip(tt - 0.09, 0, None)*14)*(tt > 0.09))*0.5
    if kind == 'cash': tt = np.arange(int(0.7*SR))/SR; return (np.sin(2*np.pi*2600*tt) + 0.5*np.sin(2*np.pi*3900*tt))*np.exp(-tt*6)*0.4 + np.r_[bp_fast(rng.standard_normal(int(0.03*SR)).astype(np.float32), 3000, 9000), np.zeros(len(tt) - int(0.03*SR), np.float32)]*0.6
    return np.zeros(int(0.1*SR), np.float32)
sfx = np.zeros(N, np.float32); placed = []
RICH = P.get('sfx_rich') or []
# with the user's library cues, synthesized sounds remain only where the library has nothing better (sirens) or as a
# low layer under its hits (stamp thump, chapter-card boom)
SYNTH_KEEP = {'siren': 0.0, 'stamp': -4.0, 'boom': -3.0} if RICH else None
for c in P['sfx']:
    if SYNTH_KEEP is not None and c['kind'] not in SYNTH_KEEP: continue
    x = sfx_sound(c['kind'], c.get('dur_f')).astype(np.float32); p0 = f2s(c['f'])
    if p0 < 0 or p0 >= N: continue
    g = c.get('gain_db', -10) + (SYNTH_KEEP or {}).get(c['kind'], 0.0)
    k = min(len(x), N - p0); sfx[p0:p0+k] += x[:k] * 10**(g/20); placed.append(dict(kind=c['kind'], f=c['f'], sample=p0, len_samples=len(x)))

# ---------------- the user's SFX library: each cue's attack peak lands on its frame (catalog onset_ms) -------------
rich = np.zeros((N, 2), np.float32); rich_log = []
if RICH:
    CAT = {r['path']: r for r in json.load(open(os.environ.get('SFX_CATALOG', 'work/sfx_lib/catalog.json')))['files']}
    _cache = {}
    def lib(path):
        if path not in _cache:
            x = np.fromfile(CAT[path]['cache'], np.float32).reshape(-1, 2)
            pk = float(np.abs(x).max()) or 1.0; _cache[path] = x * (10 ** (-1 / 20) / pk)     # peak-normalized to -1 dBFS
        return _cache[path]
    for c in RICH:
        if c['path'] not in CAT: continue
        x = lib(c['path']); r = CAT[c['path']]
        if c.get('sync') == 'onset':
            a = int(r.get('lead_s', 0) * SR) if 'lead_s' in r else 0; b = min(len(x), a + int((c.get('post_s') or 2.0) * SR)); dst = f2s(c['f'])
        else:
            pk = int(r['onset_ms'] / 1000 * SR); a = max(0, pk - int((c.get('pre_s') or 0.4) * SR)); b = min(len(x), pk + int((c.get('post_s') or 0.6) * SR)); dst = f2s(c['f']) - (pk - a)
        seg = x[a:b].copy()
        if not len(seg): continue
        fi = min(len(seg), int(0.004 * SR)) if a > 0 else 0; fo = min(len(seg), max(int(0.03 * SR), int(0.12 * len(seg))))
        if fi: seg[:fi] *= np.linspace(0, 1, fi)[:, None]
        seg[-fo:] *= np.linspace(1, 0, fo)[:, None]
        pan = float(c.get('pan') or 0.0); th = (pan + 1) * np.pi / 4
        seg = seg * np.array([np.cos(th), np.sin(th)], np.float32) * np.sqrt(2) * 10 ** (c['gain_db'] / 20)
        if c.get('sync') != 'onset' and pan:
            # panning a stereo file weights one channel: align the loudest 10 ms of what is actually heard (the panned
            # mono sum, the catalog's measure for an unpanned cue) on the frame
            h = SR // 100; k = len(seg) // h
            if k: ev = np.sqrt((seg[:k * h].mean(1).reshape(k, h) ** 2).mean(1)); dst = f2s(c['f']) - (int(np.argmax(ev)) * h + h // 2)
        s0, s1 = max(0, dst), min(N, dst + len(seg))
        if s1 <= s0: continue
        rich[s0:s1] += seg[s0 - dst:s1 - dst]
        rich_log.append(dict(event=c['event'], f=c['f'], sample_peak=f2s(c['f']), file=os.path.basename(c['path'])))

# ---------------- mix: ducking under speech, levels toward the reference ----------------
import pyloudnorm as pyln
meter = pyln.Meter(SR)
def lufs(x): return meter.integrated_loudness(x if x.ndim > 1 else x)
speech = np.zeros(N, np.float32)
for w in P['words']:
    speech[f2s(w['s']):f2s(w['e'])] = 1
duck = 1 - (1 - 10**(-3/20)) * uniform_filter1d(speech, int(0.15*SR))      # 3 dB, ~60/150 ms smoothing
REF_MIX = json.load(open('analysis/data/audio_summary.json'))['stems']['mix']
def side_mid(x): return float(np.sqrt(((x[:, 0] - x[:, 1])**2).mean()) / max(1e-9, np.sqrt(((x[:, 0] + x[:, 1])**2).mean())))
WIDTH = float(os.environ.get('BED_WIDTH', '1.0' if TRACKS else '1.7'))   # side gain on the synthesized bed (tuned to the reference's side/mid); licensed mixes are left as mixed
mid_, side_ = (music[:, 0] + music[:, 1]) / 2, (music[:, 0] - music[:, 1]) / 2 * WIDTH
music = np.stack([mid_ + side_, mid_ - side_], 1).astype(np.float32)
v_l = lufs(voice); m_l = lufs(music + 1e-9)
vg = 10**((-14.0 - v_l)/20); voice_s = voice * vg
mg = 10**(((-14.0 - 13.1) - m_l)/20)   # pre-duck target; ducking brings the bed to ~14.6 LU under the voice
music_s = music * mg * duck[:, None]
mix = np.stack([voice_s, voice_s], 1) + music_s + np.stack([sfx, sfx], 1) * vg * 0.9 + rich
sf.write(f'{OUT}/mix_premaster.wav', mix, SR, subtype='PCM_24')
sf.write(f'{OUT}/music.wav', music_s, SR, subtype='PCM_24'); sf.write(f'{OUT}/sfx.wav', sfx * vg, SR, subtype='PCM_24'); sf.write(f'{OUT}/sfx_library.wav', rich, SR, subtype='PCM_24')
# master: two-pass loudnorm to -14 LUFS (linear gain), then a 4x-oversampled limiter at the ceiling (true-peak
# limiting). CEIL leaves headroom for the AAC encode; template/scripts/mux_final.sh measures the decoded AAC and
# re-masters with a lower ceiling if it still overshoots -1 dBTP.
CEIL = float(os.environ.get('MASTER_CEIL_DBTP', '-1.3'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from master import master
master(f'{OUT}/mix_premaster.wav', f'{OUT}/mix.wav', CEIL, SR)
m, _ = sf.read(f'{OUT}/mix.wav', dtype='float32')
rep = dict(voice_lufs_before=round(v_l, 2), music_bed_lufs=round(lufs(music_s + 1e-9), 2), voice_to_bed_lu=round(-14.0 - lufs(music_s + 1e-9), 2),
           master_lufs=round(lufs(m), 2), master_peak_dbfs=round(float(20*np.log10(np.abs(m).max() + 1e-9)), 2), master_ceiling_dbtp=CEIL,
           bed_width=WIDTH, master_side_mid=round(side_mid(m), 4), ref_side_mid=REF_MIX['side_to_mid_rms_ratio'], sfx_placed=len(placed), duration_s=round(N/SR, 2))
rep['library_cues'] = len(rich_log); rep['library_sfx_lufs'] = round(lufs(rich + 1e-9), 2) if RICH else None
json.dump(dict(report=rep, sfx=placed, sfx_library=rich_log, music_sections=music_used), open(f'{OUT}/mix_report.json', 'w'), indent=1)
print(json.dumps(rep))
