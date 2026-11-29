"""Phase 2 / step 2b: third-method tie-break for words where the two aligners disagree by more than 2 frames.

usage: python template/scripts/p02b_tiebreak.py
Method 3: torchaudio WAV2VEC2_ASR_BASE_960H (a different acoustic model and vocabulary from MMS_FA) force-aligns
every sentence that holds a flagged word, on the exact transcript. Per flagged word:
  - method 3 within 2 f of MMS               -> MMS confirmed
  - method 3 within 2 f of Whisper (not MMS) -> two of three agree against MMS: the word moves to their mean
  - otherwise (three-way disagreement)        -> MMS kept (exact-transcript forced alignment is the primary)
Writes work/p2/words.json (method field updated; the previous file is kept as words_pre_tiebreak.json) and
work/p2/align_tiebreak.json (every decision).
"""
import json, os, shutil
import numpy as np, soundfile as sf, librosa, torch, torchaudio

FPS = 30
torch.set_num_threads(2)
W = json.load(open('work/p2/words.json'))
if any(w.get('method') in ('mms+w2v', 'w2v+whisper') for w in W) and os.path.exists('work/p2/words_pre_tiebreak.json'):
    W = json.load(open('work/p2/words_pre_tiebreak.json'))      # re-run: decide again from the two-method result
else:
    shutil.copy('work/p2/words.json', 'work/p2/words_pre_tiebreak.json')   # fresh output of p02
x48, SR = sf.read('work/p2/vo/narration.wav', dtype='float32')
x = librosa.resample(x48 if x48.ndim == 1 else x48.mean(1), orig_sr=SR, target_sr=16000); sr = 16000
bundle = torchaudio.pipelines.WAV2VEC2_ASR_BASE_960H
model = bundle.get_model().eval(); labels = bundle.get_labels(); lab = {c: i for i, c in enumerate(labels)}

flag = [w for w in W if w.get('whisper_start_s') is not None and abs(w['start_s'] - w['whisper_start_s']) * FPS > 2]
sents = sorted(set(w['sent'] for w in flag))
by_sent = {}
for w in W:
    by_sent.setdefault(w['sent'], []).append(w)

def toks(norm_parts):
    out = []
    for part in norm_parts:
        for sub in part.replace('-', ' ').split():
            sub = ''.join(c for c in sub.upper() if c in lab and c not in '-|')
            if sub: out.append(sub)
    return out

decisions = []
w3 = {}
for s in sents:
    ws = by_sent[s]
    prev_end = by_sent[s - 1][-1]['end_s'] if s - 1 in by_sent else 0.0
    next_start = by_sent[s + 1][0]['start_s'] if s + 1 in by_sent else len(x) / sr
    t0 = max(ws[0]['start_s'] - 0.4, (prev_end + ws[0]['start_s']) / 2)
    t1 = min(ws[-1]['end_s'] + 0.4, (ws[-1]['end_s'] + next_start) / 2)
    seg = torch.from_numpy(x[int(t0 * sr):int(t1 * sr)]).unsqueeze(0)
    with torch.inference_mode():
        em, _ = model(seg)
    em = torch.log_softmax(em, -1)
    # transcript -> tokens, remembering which transcript word each sub-word belongs to
    seq, owner = [], []
    for wi, w in enumerate(ws):
        for k, sub in enumerate(toks(w['norm'])):
            if seq: seq.append(lab['|']); owner.append(-1)
            for c in sub:
                seq.append(lab[c]); owner.append(wi if k == 0 else -2)
    if not seq or em.shape[1] < len(seq):
        continue
    ali, sc = torchaudio.functional.forced_align(em, torch.tensor([seq], dtype=torch.int32), blank=0)
    spans = torchaudio.functional.merge_tokens(ali[0], sc[0].exp())   # one span per target token, in order
    ratio = seg.shape[1] / em.shape[1] / sr                            # seconds per emission frame
    starts = [sp.start for sp in spans]
    first_tok = {}
    for k, o in enumerate(owner):
        if o >= 0 and o not in first_tok and k < len(starts):
            first_tok[o] = t0 + starts[k] * ratio
    for wi, w in enumerate(ws):
        if wi in first_tok: w3[w['i']] = first_tok[wi]

n_conf = n_switch = n_three = 0
for w in flag:
    t3 = w3.get(w['i'])
    if t3 is None:
        decisions.append(dict(i=w['i'], word=w['text'], result='no method-3 time; MMS kept')); continue
    m, h = w['start_s'], w['whisper_start_s']
    d3m, d3h = (t3 - m) * FPS, (t3 - h) * FPS
    if abs(d3m) <= 2:
        res = 'MMS confirmed'; n_conf += 1
    elif abs(d3h) <= 2:
        new = (t3 + h) / 2; shift = new - m
        w['start_s'] = round(new, 3); w['start_f'] = int(round(new * FPS)); w['end_s'] = round(max(w['end_s'], new + 0.04), 3); w['end_f'] = max(w['end_f'], w['start_f'] + 1)
        w['method'] = 'w2v+whisper'; res = f'moved {shift * FPS:+.1f} f (method 3 and Whisper agree)'; n_switch += 1
    else:
        res = 'three-way disagreement; MMS kept'; n_three += 1
    if w['method'] == 'mms' and res == 'MMS confirmed': w['method'] = 'mms+w2v'
    decisions.append(dict(i=w['i'], word=w['text'], sent=w['sent'], mms_s=m, whisper_s=h, w2v_s=round(t3, 3), d_w2v_mms_f=round(d3m, 1), result=res))

# keep word order monotonic inside each sentence
for s, ws in by_sent.items():
    for a, b in zip(ws, ws[1:]):
        if b['start_s'] < a['start_s'] + 0.02:
            b['start_s'] = round(a['start_s'] + 0.02, 3); b['start_f'] = int(round(b['start_s'] * FPS))
json.dump(W, open('work/p2/words.json', 'w'), indent=0, ensure_ascii=False)
summary = dict(flagged=len(flag), sentences_realigned=len(sents), mms_confirmed=n_conf, moved_two_of_three=n_switch, three_way_kept_mms=n_three,
               no_time=len(flag) - n_conf - n_switch - n_three)
json.dump(dict(summary=summary, decisions=decisions), open('work/p2/align_tiebreak.json', 'w'), indent=1, ensure_ascii=False)
print(json.dumps(summary))
