"""Phase 2 / step 2: word timing. The transcript is the truth for the words; the audio is the truth for timing.

usage: python template/scripts/p02_align.py [--skip-whisper]
Method 1 (primary): torchaudio MMS_FA (wav2vec2 CTC) forced alignment of the exact transcript, per take / per scratch
  sentence (windows known from p01's segments.json).
Method 2 (cross-check): Whisper medium.en word timestamps on the whole narration, matched to transcript words by
  sequence alignment.
Words where the methods disagree by > 2 frames are inspected against the audio's energy onset (nearest rise within
+-150 ms of each candidate); the onset-supported time wins and the decision is logged.
Output: work/p2/words.json (one clock: frame = round(seconds * 30)), work/p2/align_report.json
"""
import sys, json, re, unicodedata, difflib
import numpy as np, soundfile as sf, librosa, torch, torchaudio
from num2words import num2words
FPS = 30
torch.set_num_threads(4)
T = json.load(open('work/p2/transcript_clean.json')); sents = T['sentences']
SEG = json.load(open('work/p2/vo/segments.json'))
A = json.load(open('work/p2/vo/assembly.json'))
x48, SR = sf.read('work/p2/vo/narration.wav', dtype='float32')
x = librosa.resample(x48, orig_sr=SR, target_sr=16000); sr = 16000

def translit(s):
    return ''.join(c for c in unicodedata.normalize('NFKD', s) if not unicodedata.combining(c))

bundle = torchaudio.pipelines.MMS_FA
model = bundle.get_model(with_star=False); model.eval()
DICT = bundle.get_dict(star=None); tok = bundle.get_tokenizer(); aligner = bundle.get_aligner()

def norm(w):
    w = translit(w).lower().replace('’', "'").replace('$', '')
    out = []
    for p in re.split(r'[-\s/]+', w):
        p2 = re.sub(r"[^a-z0-9']", '', p).strip("'")
        if not p2: continue
        if re.fullmatch(r'\d+', p2):
            n = int(p2); s = num2words(n, to='year') if (len(p2) == 4 and 1800 <= n <= 2099) else num2words(n)
            out += re.sub(r"[^a-z' ]", ' ', s.replace('-', ' ')).split()
        else:
            p3 = ''.join(ch for ch in p2 if ch in DICT)
            if p3: out.append(p3)
    return out

# display words per sentence
words = []
for s in sents:
    for w in s['text'].split():
        words.append(dict(i=len(words), sent=s['i'], text=w, norm=norm(w)))

def emissions(t0, t1):
    """wav2vec2 emissions for [t0, t1], computed in 20 s windows with 1 s context each side, then concatenated."""
    seg = x[int(t0*sr):int(t1*sr)]; CH, OV = 20*sr, sr; out = []
    for s0 in range(0, len(seg), CH):
        a0, b0 = max(0, s0-OV), min(len(seg), s0+CH+OV)
        with torch.inference_mode():
            e, _ = model(torch.from_numpy(seg[a0:b0])[None])
        r = e.shape[1]/(b0-a0); lo = int(round((s0-a0)*r)); hi = lo + int(round(min(CH, len(seg)-s0)*r))
        out.append(e[0, lo:hi])
    em = torch.cat(out, 0)
    return torch.log_softmax(em, -1), len(seg)/em.shape[0]/sr

def align_window(t0, t1, wlist):
    """MMS_FA over audio [t0, t1] for exactly the words spoken in it -> per-word (start, end) seconds."""
    em, ratio = emissions(t0, t1)
    toks, owner = [], []
    for wi, w in enumerate(wlist):
        for p in w['norm']:
            toks.append(p); owner.append(wi)
    spans = aligner(em, tok(toks))
    res = {}
    for k, sp in enumerate(spans):
        wi = owner[k]; s0 = t0 + sp[0].start*ratio; e0 = t0 + sp[-1].end*ratio
        res[wi] = (min(res[wi][0], s0), max(res[wi][1], e0)) if wi in res else (s0, e0)
    return res

# windows: scratch sentences one by one; each take as one block with exactly the sentences it covers
blocks = []
take_first = [s['first_sentence'] for s in SEG['segments'] if s['kind'] == 'take'] + [len(sents)]
k_take = 0
for s in SEG['segments']:
    if s['kind'] == 'scratch':
        blocks.append((s['start_s'], s['end_s'], [s['sentence']]))
    elif s['kind'] == 'take':
        a_, b_ = take_first[k_take], take_first[k_take+1]; k_take += 1
        blocks.append((s['start_s'], s['end_s'], list(range(a_, b_))))
m1 = {}
for (t0, t1, sl) in blocks:
    wl = [w for w in words if w['sent'] in sl and w['norm']]
    r = align_window(max(0, t0-0.05), min(len(x)/sr, t1+0.05), wl)
    for kk, v in r.items(): m1[wl[kk]['i']] = v
print('method 1 aligned', len(m1), 'of', sum(1 for w in words if w['norm']), 'words')

# method 2: whisper word timestamps
m2 = {}
if '--skip-whisper' not in sys.argv:
    import whisper
    wm = whisper.load_model('medium.en')
    prompt = ("Lucia Caminos, Jason Duval, Tomás, Leonida, Bohan, Liberty City, RydeMe, MoneyShift, Little Cuba, Hamlet Correctional, Kat, Mattia, "
              "Burim, Otaria, Grassrivers, Méndez, Pete Galecki, Vice City, Port Gellhorn, Vicki, Dunk, Hank's, Raul Bautista, Sinfrontera, Fleeca, "
              "Abe Gonzalez, Valentina, Andrés de León, Kordell Grant, Giorgio Gallo, Camila Fuentes, Rocco, Danica Howard, BuckMe, Mia, Brian, Cal.")
    res = wm.transcribe(x, language='en', word_timestamps=True, initial_prompt=prompt, condition_on_previous_text=True, temperature=0.0, verbose=None)
    ww = [dict(t=w['word'].strip(), s=w['start'], e=w['end']) for sg in res['segments'] for w in sg.get('words', [])]
    json.dump(ww, open('work/p2/whisper_words.json', 'w'), indent=0)
    a = [' '.join(w['norm']) for w in words]; b = [' '.join(norm(w['t'])) for w in ww]
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    for blk in sm.get_matching_blocks():
        for j in range(blk.size): m2[words[blk.a+j]['i']] = (ww[blk.b+j]['s'], ww[blk.b+j]['e'])
    print('method 2 matched', len(m2), 'words')

# energy onsets for arbitration
hop = 160
env = librosa.feature.rms(y=x, frame_length=400, hop_length=hop)[0]; db = 20*np.log10(env+1e-9)
rise = np.maximum(0, np.diff(db, prepend=db[0]))
def onset_near(t, rad=0.15):
    i0, i1 = max(0, int((t-rad)*sr/hop)), min(len(rise)-1, int((t+rad)*sr/hop))
    if i1 <= i0: return None
    j = i0 + int(np.argmax(rise[i0:i1])); return j*hop/sr, rise[j]

flag = []; decided = 0
for w in words:
    if w['i'] not in m1:
        continue
    s1, e1 = m1[w['i']]
    w.update(start_s=round(s1, 3), end_s=round(e1, 3), method='mms')
    if w['i'] in m2:
        s2, e2 = m2[w['i']]; d = round((s2 - s1)*FPS, 1)
        w.update(whisper_start_s=round(s2, 3), diff_f=d)
        if abs(d) > 2:
            o1, o2 = onset_near(s1), onset_near(s2)
            # keep MMS unless the whisper time sits on a clearly stronger onset and MMS has none nearby
            pick = 'mms'
            if o2 and (not o1 or (abs(o2[0]-s2) < 0.04 and o2[1] > 1.5*o1[1] and abs(o1[0]-s1) > 0.06)):
                pick = 'whisper'; w.update(start_s=round(s2, 3), method='whisper(onset)'); decided += 1
            flag.append(dict(i=w['i'], word=w['text'], sent=w['sent'], mms_s=round(s1, 3), whisper_s=round(s2, 3), diff_f=d, kept=pick))
# words without norm tokens (pure punctuation) or unaligned: interpolate
last = 0.0
for k, w in enumerate(words):
    if 'start_s' not in w:
        nxt = next((v['start_s'] for v in words[k+1:] if 'start_s' in v), last + 0.2)
        w.update(start_s=round(last, 3), end_s=round(nxt, 3), method='interp')
    last = w['end_s']
for w in words:
    w['start_f'] = int(round(w['start_s']*FPS)); w['end_f'] = int(round(w['end_s']*FPS))
json.dump(words, open('work/p2/words.json', 'w'), indent=0, ensure_ascii=False)
diffs = np.array([abs(w['diff_f']) for w in words if 'diff_f' in w])
rep = dict(n_words=len(words), method1=len(m1), method2=len(m2), median_abs_diff_f=float(np.median(diffs)) if len(diffs) else None,
           share_within_2f=float((diffs <= 2).mean()) if len(diffs) else None, flagged_gt_2f=len(flag), switched_to_whisper=decided, flagged=flag)
json.dump(rep, open('work/p2/align_report.json', 'w'), indent=1, ensure_ascii=False)
print({k: v for k, v in rep.items() if k != 'flagged'})
