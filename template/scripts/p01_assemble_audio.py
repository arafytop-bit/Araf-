"""Phase 2 / step 1: assemble the narration and process it toward the reference voice.

usage: python template/scripts/p01_assemble_audio.py template/input/project.json

- Cleans the transcript (strips the outer [ ], keeps [Mid-roll ask] / [Back to the story] as markers).
- Orders the user's takes as listed, finds the sentence each take starts at (Whisper on its first 9 s).
- If the takes don't cover the start of the script, the missing sentences are voiced by a clearly labelled
  SCRATCH narrator (Kokoro-82M, Apache-2.0; voice chosen by closest median pitch to the user's takes; never a clone).
  Dropping the real take into project.json and re-running the template replaces it.
- The user's takes are never cut, stretched or pitch-shifted. Only silence is added between takes (to the
  reference's median sentence pause) and after the cold open (a title-card beat, scratch part only).
- Processing (logged to work/p2/vo/processing.json): high-pass, EQ toward the reference LTAS (only bands that
  differ by > 1.5 dB, clamped to +-4 dB), de-esser only if sibilance exceeds the reference by > 3 dB, gentle
  compression only if the level spread exceeds the reference by > 2 dB, gain to the reference's active RMS.
Outputs: work/p2/vo/narration.wav (48 kHz mono 24-bit), work/p2/vo/segments.json, work/p2/transcript_clean.json
"""
import sys, json, re, os, subprocess, difflib
import numpy as np, soundfile as sf, librosa

P = json.load(open(sys.argv[1]))
REPROCESS = '--reprocess' in sys.argv
OUT = 'work/p2/vo'; os.makedirs(OUT, exist_ok=True)
SR = 48000
REF = json.load(open('analysis/data/voice_stats.json'))

# ---------------- transcript ----------------
raw = open(P['transcript']).read().strip()
if raw.startswith('[') and raw.endswith(']'):
    raw = raw[1:-1]
markers = []
lines = [l.strip() for l in raw.split('\n') if l.strip()]
sents = []
for l in lines:
    m = re.fullmatch(r'\[(.+)\]', l)
    if m:
        markers.append(dict(marker=m.group(1), before_sentence=len(sents))); continue
    for s in re.split(r'(?<=[.!?])\s+(?=[A-Z"\'¿¡])', l):
        if s.strip():
            sents.append(dict(i=len(sents), text=s.strip(), para=len(lines)))
json.dump(dict(sentences=sents, markers=markers), open('work/p2/transcript_clean.json', 'w'), indent=1, ensure_ascii=False)
print(len(sents), 'sentences;', len(markers), 'markers:', [m['marker'] for m in markers])

def toks(t):
    return re.findall(r"[a-z0-9']+", t.lower().replace('’', "'").replace('é', 'e').replace('á', 'a'))

# ---------------- takes: find where each starts ----------------
import whisper, torch
torch.set_num_threads(4)
takes = []
wm = None if REPROCESS else whisper.load_model('medium.en')
for k, path in enumerate([] if REPROCESS else P['takes']):
    y, sr = librosa.load(path, sr=SR, mono=True)
    y16 = librosa.resample(y, orig_sr=SR, target_sr=16000)
    head = whisper.transcribe(wm, y16[:16000*9], language='en', temperature=0)['text']
    ht = toks(head)[:10]
    def score(i):
        st = toks(' '.join(s['text'] for s in sents[i:i+3]))[:10]
        return difflib.SequenceMatcher(None, ht, st).ratio() + (0.5 if st[:2] == ht[:2] else 0)   # must start where the take starts
    best = max(range(len(sents)), key=score)
    takes.append(dict(path=path, audio=y, first_sentence=best, head=head.strip()[:80]))
    print('take', k, 'starts at sentence', best, ':', sents[best]['text'][:60])
if REPROCESS:
    A = json.load(open(f'{OUT}/assembly.json')); first_covered = A['first_covered']
else:
    first_covered = takes[0]['first_sentence']

# ---------------- speech activity helpers ----------------
def active(y, thr_db=-40):
    f = librosa.feature.rms(y=y, frame_length=2048, hop_length=480)[0]
    db = 20*np.log10(f + 1e-9); return db > (db.max() + thr_db)
def trim_silence(y):
    a = active(y); idx = np.where(a)[0]
    s, e = idx[0]*480, min(len(y), (idx[-1]+2)*480)
    return y[max(0, s-int(0.03*SR)):min(len(y), e+int(0.08*SR))]

if REPROCESS:
    x, _ = sf.read(f'{OUT}/narration_raw.wav', dtype='float32'); seg = A['segments']; log = A['log']
    pieces = [x[int(sum(t['samples'] for t in seg[:j])):int(sum(t['samples'] for t in seg[:j+1]))] for j in range(len(seg))]
else:
    ref_pause = REF['pause_between_sentences_frames']['median']/30.0
    user = np.concatenate([trim_silence(t['audio']) for t in takes])
    f0 = librosa.pyin(librosa.resample(user[:SR*40], orig_sr=SR, target_sr=16000), fmin=60, fmax=400, sr=16000)[0]
    user_f0 = float(np.nanmedian(f0))
    log = dict(user_median_f0_hz=round(user_f0, 1), takes=[dict(file=os.path.basename(t['path']), first_sentence=t['first_sentence'], head=t['head']) for t in takes])

    # ---------------- scratch opening (only if the takes don't cover the start) ----------------
    pieces = []; seg = []
    if first_covered > 0:
        from kokoro_onnx import Kokoro
        K = Kokoro('work/p2/tts/kokoro-v1.0.onnx', 'work/p2/tts/voices-v1.0.bin')
        cands = ['am_michael', 'am_adam', 'am_eric', 'am_liam', 'am_echo', 'am_onyx', 'am_puck', 'am_fenrir']
        test = 'Your name is Lucia Caminos. You are a little girl in Bohan, Liberty City.'
        scores = {}
        for v in cands:
            a, s_ = K.create(test, voice=v, speed=1.0, lang='en-us')
            f = librosa.pyin(librosa.resample(a.astype(np.float32), orig_sr=s_, target_sr=16000), fmin=60, fmax=400, sr=16000)[0]
            scores[v] = float(np.nanmedian(f))
        voice = min(scores, key=lambda v: abs(12*np.log2(scores[v]/user_f0)))
        # speaking rate: words per second of speech in the user's takes vs the scratch voice
        words_user = sum(len(toks(s['text'])) for s in sents[first_covered:]); dur_user = active(user).sum()*480/SR
        a, s_ = K.create(' '.join(s['text'] for s in sents[first_covered:first_covered+6]), voice=voice, speed=1.0, lang='en-us')
        wps_k = sum(len(toks(s['text'])) for s in sents[first_covered:first_covered+6]) / (active(librosa.resample(a.astype(np.float32), orig_sr=s_, target_sr=SR)).sum()*480/SR)
        speed = float(np.clip((words_user/dur_user)/wps_k, 0.85, 1.25))
        log['scratch'] = dict(model='Kokoro-82M (ONNX), Apache-2.0', voice=voice, pitch_by_voice_hz={k: round(v, 1) for k, v in scores.items()}, speed=round(speed, 3),
                              sentences=[0, first_covered-1], note='SCRATCH narration for the missing opening; replace with the real take')
        hook_end = P.get('cold_open_last_sentence', None)
        for i in range(first_covered):
            a, s_ = K.create(sents[i]['text'], voice=voice, speed=speed, lang='en-us')
            a = trim_silence(librosa.resample(a.astype(np.float32), orig_sr=s_, target_sr=SR))
            pieces.append(a); seg.append(dict(kind='scratch', sentence=i, samples=len(a)))
            gap = P.get('title_beat_s', 1.6) if (hook_end is not None and i == hook_end) else ref_pause
            pieces.append(np.zeros(int(gap*SR), np.float32)); seg.append(dict(kind='gap', samples=int(gap*SR)))
    for k, t in enumerate(takes):
        a = trim_silence(t['audio']).astype(np.float32)
        pieces.append(a); seg.append(dict(kind='take', take=k, first_sentence=t['first_sentence'], samples=len(a)))
        pieces.append(np.zeros(int(ref_pause*SR), np.float32)); seg.append(dict(kind='gap', samples=int(ref_pause*SR)))
    x = np.concatenate(pieces)

    json.dump(dict(first_covered=first_covered, segments=seg, log=log), open(f'{OUT}/assembly.json', 'w'), indent=1, default=float)
    sf.write(f'{OUT}/narration_raw.wav', x, SR, subtype='PCM_24')
# ---------------- measure vs reference, decide processing ----------------
def bands_db(y):
    S = np.abs(librosa.stft(y, n_fft=4096, hop_length=1024))**2; fr = librosa.fft_frequencies(sr=SR, n_fft=4096)
    a = active(y)[:S.shape[1]] if len(active(y)) >= S.shape[1] else np.ones(S.shape[1], bool)
    P_ = S[:, a[:S.shape[1]]].mean(1)
    def b(lo, hi): return 10*np.log10(P_[(fr >= lo) & (fr < hi)].sum() + 1e-12)
    ref0 = b(600, 1200)
    return {k: b(*map(int, k.split('-'))) - ref0 for k in REF['ltas_db_rel_600_1200']}
def sibil(y):
    S = np.abs(librosa.stft(y, n_fft=2048, hop_length=512))**2; fr = librosa.fft_frequencies(sr=SR, n_fft=2048)
    r = 10*np.log10(S[(fr >= 5000) & (fr < 9000)].sum(0)+1e-12) - 10*np.log10(S[(fr >= 1000) & (fr < 3000)].sum(0)+1e-12)
    return float(np.median(r[active(y)[:len(r)]]))
def dyn(y):
    f = librosa.feature.rms(y=y, frame_length=2048, hop_length=480)[0]; db = 20*np.log10(f+1e-9); a = db > db.max()-40
    return float(np.median(db[a])), float(np.percentile(db[a], 90)-np.percentile(db[a], 10))
user_only = np.concatenate([p for p, s in zip(pieces, seg) if s['kind'] == 'take'])
ub = bands_db(user_only); us = sibil(user_only); ur, uspread = dyn(user_only)
# EQ: half of the measured difference toward the reference, at most +-3 dB, and the 1.2-5 kHz presence region
# limited to +-1.5 dB (the reference spectrum comes from a Demucs stem of a 128 kbps stream; matching it fully would muffle the voice)
eq = {}
for k, rv in REF['ltas_db_rel_600_1200'].items():
    lo, hi = map(int, k.split('-'))
    if hi > 8000 or lo < 80: continue
    d = 0.5*(rv - ub[k]); lim = 1.5 if 1200 <= lo < 5000 else 3.0
    d = float(np.clip(d, -lim, lim))
    if abs(d) >= 1.0: eq[k] = d
chain = ['highpass=f=90:poles=2']
if eq:
    pts = ';'.join(f"entry({int(np.sqrt(int(k.split('-')[0])*int(k.split('-')[1])))},{g:.1f})" for k, g in sorted(eq.items(), key=lambda kv: int(kv[0].split('-')[0])))
    chain.append(f"firequalizer=gain_entry='entry(20,0);{pts};entry(20000,0)':gain='0'".replace("gain='0'", "zero_phase=on"))
deess = us > REF['sibilance_5_9k_minus_1_3k_db']['median'] + 3
if deess: chain.append('deesser=i=0.4:m=0.5:f=0.5')
comp = uspread > REF['dynamics']['rms_active_p10_p90_spread_db'] + 2
log['measured_user'] = dict(ltas_rel_600_1200={k: round(v, 1) for k, v in ub.items()}, sibilance_db=round(us, 1), rms_active_dbfs=round(ur, 1), spread_db=round(uspread, 1))
log['reference'] = dict(ltas_rel_600_1200=REF['ltas_db_rel_600_1200'], sibilance_db=REF['sibilance_5_9k_minus_1_3k_db']['median'], rms_active_dbfs=REF['dynamics']['rms_active_dbfs_median'], spread_db=REF['dynamics']['rms_active_p10_p90_spread_db'])
log['applied'] = dict(highpass_hz=90, eq_db_by_band={k: round(v, 1) for k, v in eq.items()}, deesser=bool(deess), compressor=('2:1 at -22 dB' if comp else False))

# gain staging first (to the reference's active RMS), then EQ, then gentle leveling, then a -1 dBFS limiter
r0, _s = dyn(x); g = REF['dynamics']['rms_active_dbfs_median'] - r0
tgt = REF['dynamics']['rms_active_dbfs_median']
if comp: chain.append(f'acompressor=threshold={tgt-3:.0f}dB:ratio=2.5:attack=10:release=150:makeup=1')
chain.append('alimiter=limit=0.89:attack=3:release=60:level=disabled')
pre = f'volume={g:.2f}dB'
tmp = f'{OUT}/narration_eq.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{OUT}/narration_raw.wav', '-af', pre + ',' + ','.join(chain), '-ar', str(SR), '-c:a', 'pcm_s24le', tmp], check=True)
y, _ = sf.read(tmp, dtype='float32')
log['applied']['compressor'] = (f'2.5:1 at {tgt-3:.0f} dBFS, 10/150 ms' if comp else False)
log['applied']['limiter'] = '-1 dBFS'
log['applied']['gain_db'] = round(float(g), 2); log['applied']['ffmpeg_chain'] = pre + ',' + ','.join(chain)
sf.write(f'{OUT}/narration.wav', y, SR, subtype='PCM_24')
# segment offsets
off = 0
for s in seg:
    s['start_s'] = round(off/SR, 3); off += s['samples']; s['end_s'] = round(off/SR, 3)
json.dump(dict(sr=SR, duration_s=round(len(y)/SR, 3), segments=seg), open(f'{OUT}/segments.json', 'w'), indent=1, default=float)
json.dump(log, open(f'{OUT}/processing.json', 'w'), indent=1, default=float)
print(json.dumps(dict(duration_s=round(len(y)/SR, 1), scratch=log.get('scratch', {}).get('voice'), applied=log['applied']), indent=1))
