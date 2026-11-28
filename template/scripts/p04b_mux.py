"""Final mux: picture (H.264 yuv420p BT.709) + master mix as AAC 48 kHz, with the true peak verified on the decoded
AAC. If the encode overshoots -1 dBTP, the mix is re-mastered with a lower ceiling (integrated loudness unchanged)
and encoded again, up to 4 times. A picture that is not yuv420p / BT.709 (older renders) is converted once.

usage: python template/scripts/p04b_mux.py [video.mp4] [out.mp4]
"""
import sys, os, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from master import master, true_peak, integrated

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); os.chdir(ROOT)
VID = sys.argv[1] if len(sys.argv) > 1 else 'work/p2/render/video.mp4'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'work/p2/final.mp4'
A = 'work/p2/audio'; TMP = 'work/p2/render/_aac.m4a'
rep = json.load(open(f'{A}/mix_report.json')); ceil = rep['report'].get('master_ceiling_dbtp', -1.5)
log = []
for rnd in range(5):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{A}/mix.wav', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', TMP], check=True)
    tp = true_peak(TMP); li = integrated(TMP); log.append(dict(ceiling_dbtp=ceil, aac_true_peak_dbtp=tp, aac_lufs=li))
    print(f'ceiling {ceil:+.2f} dBTP -> AAC true peak {tp:+.2f} dBTP, {li:.2f} LUFS')
    if tp <= -1.0: break
    ceil = round(ceil - (tp + 1.0) - 0.2, 2)
    master(f'{A}/mix_premaster.wav', f'{A}/mix.wav', ceil)
v = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=pix_fmt,color_space,color_range', '-of', 'json', VID], capture_output=True, text=True).stdout)['streams'][0]
if v.get('pix_fmt') == 'yuv420p' and v.get('color_space') == 'bt709':
    vargs = ['-c:v', 'copy']
else:   # full-range BT.601 (yuvj420p) from an older render: convert once to limited-range BT.709 yuv420p
    vargs = ['-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+bicubic,format=yuv420p',
             '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-profile:v', 'high', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', VID, '-i', TMP, '-map', '0:v', '-map', '1:a', *vargs, '-c:a', 'copy', '-movflags', '+faststart', '-shortest', OUT], check=True)
rep['report']['aac_master_rounds'] = log; rep['report']['master_ceiling_dbtp'] = ceil
json.dump(rep, open(f'{A}/mix_report.json', 'w'), indent=1)
os.remove(TMP); print(OUT)
