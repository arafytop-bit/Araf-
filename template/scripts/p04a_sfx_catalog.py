"""Phase 2 / SFX library audition: listen to every file with an audio-text model + measurements, write a catalog.

usage: python -I template/scripts/p04a_sfx_catalog.py [library_dir] [out_dir]     (defaults: work/sfx_lib/raw, work/sfx_lib)
1. decode every file once (ffmpeg) to a 48 kHz float32 cache; the library is untrusted data (paths are arguments only)
2. measure: duration, lead silence, attack peak time (onset_ms), attack and tail times, centroid, flatness, a
   rising-energy slope (risers), loudness (LUFS, or RMS dBFS for very short clips), peak, clipping, bandwidth, width
3. score against 4-6 written descriptions per category with laion/larger_clap_general (CLAP trained on sound-effect
   libraries); fuse with feature gates (e.g. a UI pop is short with a sharp attack, a riser gets louder)
4. quality 1-5 from bandwidth, clipping, noise floor, lossless source and duplicates
Out: <out>/catalog.json {"files": [...], "by_category": {cat: [paths best-first]}}, <out>/catalog.md
"""
import os, sys, json, hashlib, subprocess
import numpy as np

LIB = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else 'work/sfx_lib/raw')
OUT = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else 'work/sfx_lib')
CACHE = os.path.join(OUT, 'cache'); os.makedirs(CACHE, exist_ok=True)
SR = 48000

PROMPTS = {
    'whoosh_soft': ['a soft airy whoosh transition', 'a gentle swoosh of air passing by', 'a smooth subtle whoosh'],
    'whoosh_hard': ['a powerful cinematic whoosh', 'a loud heavy swoosh transition', 'a deep bass whoosh hit'],
    'whoosh_whip': ['a fast whip pan swish', 'a quick sharp whoosh like a camera whip', 'a short fast swoosh'],
    'swish_tiny': ['a tiny quick swish', 'a very short light air swipe', 'a small fast flick sound'],
    'riser': ['a rising build up sound effect', 'a synth riser swelling in pitch and volume into a reveal', 'a tension riser getting louder'],
    'reverse': ['a reverse whoosh sucking inward', 'a reversed swell rushing in', 'a reverse suction sound'],
    'impact_deep': ['a deep cinematic boom impact', 'a low heavy thud hit', 'a big bass impact'],
    'impact_hit': ['a punchy hit sound effect', 'a sharp cinematic hit', 'an electric impact hit'],
    'explosion': ['an explosion', 'a big blast explosion', 'a bomb exploding'],
    'pop_ui': ['a short cute pop sound', 'a bubble pop user interface sound', 'a soft UI pop up blip'],
    'click': ['a mouse click', 'a short button click', 'a crisp tiny click'],
    'ding_notify': ['a phone notification ding', 'a message alert ping', 'a bright notification chime'],
    'chime_bright': ['a bright magical chime', 'a sparkling success jingle', 'a shiny bell chime'],
    'cash': ['a cash register cha-ching', 'coins and a cash register', 'a money sound effect'],
    'typing': ['typing on a keyboard', 'fast keyboard typing', 'phone keyboard taps'],
    'ticking': ['a clock ticking', 'fast ticking timer', 'tick tock'],
    'paper': ['paper rustling', 'paper being torn', 'paper sliding'],
    'door': ['a door opening', 'a door closing', 'a door lock click'],
    'car_door': ['a car door closing', 'a car window rolling'],
    'glass': ['glass shattering', 'a window breaking into shards'],
    'fire': ['a fire whoosh', 'flames burning'],
    'water': ['an underwater whoosh', 'a water splash'],
    'shutter': ['a camera shutter click', 'a digital camera taking a photo'],
    'keys': ['jingling keys', 'keys rattling'],
    'radio': ['a police radio beep', 'a radio switching on', 'a walkie talkie squelch'],
    'slowmo': ['a slow motion sound effect', 'time slowing down', 'a beat slowing down'],
    'bell': ['a boxing ring bell', 'a bell ding ding'],
    'gun': ['a gun being reloaded', 'a pistol cocking'],
    'lightning': ['a lightning strike thunder crack', 'an electric zap'],
    'magic': ['a magical portal sound', 'a fantasy sparkle transition'],
    'ui_data': ['computer data processing beeps', 'a sci-fi interface loading sound', 'digital text appearing on a screen'],
    'wind': ['wind blowing', 'a gust of wind'],
    'rain': ['rain falling'],
    'swoosh_sword': ['a sword slash', 'a blade swing hit'],
}

def decode(path):
    key = hashlib.sha1(path.encode()).hexdigest()[:16]; dst = os.path.join(CACHE, key + '.f32')
    if not os.path.exists(dst):
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
        open(dst, 'wb').write(raw)
    x = np.fromfile(dst, np.float32)
    return x.reshape(-1, 2) if len(x) else np.zeros((1, 2), np.float32), dst

def features(st):
    import pyloudnorm as pyln
    m = st.mean(1); n = len(m); hop = 480
    env = np.array([np.sqrt((m[i:i + hop] ** 2).mean()) for i in range(0, max(1, n - hop), hop)] or [0.0]) + 1e-9
    edb = 20 * np.log10(env); pk = int(np.argmax(env)); peak_db = float(20 * np.log10(np.abs(st).max() + 1e-9))
    above = np.nonzero(edb > edb.max() - 40)[0]; lead = float(above[0] * hop / SR) if len(above) else 0.0
    a10 = np.nonzero(env > 0.1 * env.max())[0]; a90 = np.nonzero(env > 0.9 * env.max())[0]
    attack = float(((a90[0] if len(a90) else pk) - (a10[0] if len(a10) else 0)) * hop / SR)
    tail_i = np.nonzero(edb[pk:] < edb.max() - 40)[0]; tail = float((tail_i[0] if len(tail_i) else len(edb) - pk) * hop / SR)
    spec = np.abs(np.fft.rfft(m[:min(n, SR * 4)] * np.hanning(min(n, SR * 4)))) + 1e-12; fr = np.fft.rfftfreq(min(n, SR * 4), 1 / SR)
    cen = float((spec * fr).sum() / spec.sum()); flat = float(np.exp(np.log(spec).mean()) / spec.mean())
    cs = np.cumsum(spec ** 2); bw = float(fr[np.searchsorted(cs, 0.99 * cs[-1])])
    t = np.arange(len(env)); rise = float(np.corrcoef(t[:pk + 1], env[:pk + 1])[0, 1]) if pk > 3 else 0.0
    rising = float(pk / max(1, len(env)))    # where in the file the loudest moment sits (risers peak late)
    dur = n / SR
    try:
        L = pyln.Meter(SR).integrated_loudness(st if dur >= 0.45 else np.pad(st, ((0, int(0.45 * SR) - n), (0, 0))))
    except Exception:
        L = -70.0
    if not np.isfinite(L): L = float(20 * np.log10(np.sqrt((m ** 2).mean()) + 1e-9))
    side = float(np.sqrt(((st[:, 0] - st[:, 1]) ** 2).mean()) / (np.sqrt(((st[:, 0] + st[:, 1]) ** 2).mean()) + 1e-9))
    clip = float((np.abs(st) > 0.999).mean())
    return dict(dur_s=round(dur, 3), lead_s=round(lead, 3), onset_ms=round(pk * hop / SR * 1000, 1), attack_s=round(attack, 3), tail_s=round(tail, 3),
                centroid_hz=round(cen), flatness=round(flat, 4), bandwidth_hz=round(bw), rise_corr=round(rise, 3), peak_pos=round(rising, 3),
                lufs=round(float(L), 2), peak_db=round(peak_db, 2), width=round(side, 3), clip_frac=round(clip, 5))

def main():
    files = sorted(os.path.join(LIB, f) for f in os.listdir(LIB) if f.lower().endswith(('.wav', '.mp3', '.aac', '.m4a', '.ogg', '.flac')))
    recs, audio = [], []
    for p in files:
        st, cache = decode(p)
        r = dict(path=p, cache=cache, name=os.path.basename(p)); r.update(features(st)); recs.append(r)
        audio.append(st.mean(1)[:SR * 10])
    # duplicates: same length (10 ms) and loudness within 0.2 LU
    for i, r in enumerate(recs):
        r['dup_of'] = next((q['path'] for q in recs[:i] if abs(q['dur_s'] - r['dur_s']) < 0.01 and abs(q['lufs'] - r['lufs']) < 0.2), None)
    import torch
    from transformers import ClapModel, ClapProcessor
    torch.set_num_threads(int(os.environ.get('OMP_NUM_THREADS', '2')))
    proc = ClapProcessor.from_pretrained('laion/larger_clap_general'); model = ClapModel.from_pretrained('laion/larger_clap_general').eval()
    cats = list(PROMPTS)
    with torch.no_grad():
        te = []
        for c in cats:
            t = proc(text=PROMPTS[c], return_tensors='pt', padding=True); e = model.get_text_features(**t); e = e / e.norm(dim=-1, keepdim=True); te.append(e.mean(0))
        te = torch.stack(te); te = te / te.norm(dim=-1, keepdim=True)
        ae = []
        for i in range(0, len(audio), 8):
            b = proc(audios=[a.astype(np.float32) for a in audio[i:i + 8]], sampling_rate=SR, return_tensors='pt'); e = model.get_audio_features(**b)
            ae.append(e / e.norm(dim=-1, keepdim=True))
        ae = torch.cat(ae)
        S = (ae @ te.T).numpy()
    Z = (S - S.mean(0)) / (S.std(0) + 1e-6)           # z-score per category across the library
    for i, r in enumerate(recs):
        z = Z[i].copy(); d = r['dur_s']
        def bump(c, v): z[cats.index(c)] += v
        if d < 0.45 and r['attack_s'] < 0.02: bump('pop_ui', 0.8); bump('click', 0.6)
        if d > 1.2: bump('pop_ui', -1.5); bump('click', -1.5)
        if r['peak_pos'] > 0.6 and r['rise_corr'] > 0.6 and d > 1.0: bump('riser', 1.0); bump('reverse', 0.5)
        if r['centroid_hz'] < 900 and r['tail_s'] > 0.4: bump('impact_deep', 0.6)
        if 0.25 < d < 1.3 and r['flatness'] > 0.05: bump('whoosh_whip', 0.4)
        if d > 1.6: bump('whoosh_whip', -0.8); bump('swish_tiny', -1.2)
        if d < 0.6: bump('swish_tiny', 0.5)
        name = r['name'].lower()
        for c, keys in {'cash': ['cash', 'kaching'], 'typing': ['typing', 'keyboard'], 'ticking': ['tick', 'clock'], 'glass': ['glass'], 'explosion': ['explosion'],
                        'door': ['door'], 'car_door': ['car door', 'car window'], 'keys': ['keys'], 'shutter': ['shutter', 'camera'], 'radio': ['radio'],
                        'bell': ['bell'], 'gun': ['gun'], 'lightning': ['lightning'], 'rain': ['rain'], 'wind': ['wind'], 'slowmo': ['slow motion', 'slowing'],
                        'riser': ['build up', 'riser'], 'reverse': ['reverse'], 'ding_notify': ['notification', 'ding', 'message', 'alert'], 'paper': ['paper'],
                        'swoosh_sword': ['sword'], 'fire': ['fire'], 'water': ['underwater'], 'pop_ui': ['pop', 'bubble', 'bloop'], 'click': ['click', 'button']}.items():
            if any(k in name for k in keys): bump(c, 1.2)      # filenames are a weak extra vote, never the only one
        order = np.argsort(-z)
        r['category'] = cats[order[0]]; r['clap_top'] = [[cats[j], round(float(S[i, j]), 3)] for j in order[:3]]; r['fit'] = round(float(z[order[0]]), 3)
        q = 3
        q += 1 if r['bandwidth_hz'] > 14000 else -1 if r['bandwidth_hz'] < 8000 else 0
        q += -1 if r['clip_frac'] > 0.001 else 0
        q += 1 if r['name'].lower().endswith('.wav') else 0
        q += -1 if '(mp3_160k)' in r['name'].lower() else 0
        r['quality'] = int(max(1, min(5, q)))
        r['desc'] = ''
    by = {}
    for r in sorted(recs, key=lambda r: (-r['quality'], -r['fit'])):
        if r['dup_of']: continue
        by.setdefault(r['category'], []).append(r['path'])
    json.dump(dict(files=recs, by_category=by, model='laion/larger_clap_general'), open(os.path.join(OUT, 'catalog.json'), 'w'), indent=1)
    lines = ['# SFX catalog', '']
    for c in cats:
        lst = by.get(c, [])
        lines.append(f'## {c} ({len(lst)})')
        for p in lst[:4]:
            r = next(x for x in recs if x['path'] == p)
            lines.append(f"- {r['name']}: {r['dur_s']} s, attack peak {r['onset_ms']} ms, {r['lufs']} LUFS, q{r['quality']}, clap {r['clap_top'][0]}")
        lines.append('')
    open(os.path.join(OUT, 'catalog.md'), 'w').write('\n'.join(lines))
    print(json.dumps({c: len(v) for c, v in by.items()}))

if __name__ == '__main__':
    main()
