"""Master: two-pass loudnorm to -14 LUFS (linear gain) + 4x-oversampled limiter at a true-peak ceiling."""
import json, subprocess

def master(premaster, out, ceil_dbtp=-1.5, sr=48000, lufs=-14.0):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', premaster, '-af', f'loudnorm=I={lufs}:TP={ceil_dbtp}:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True)
    js = json.loads(r.stderr[r.stderr.rfind('{'):r.stderr.rfind('}') + 1])
    af = (f"loudnorm=I={lufs}:TP={ceil_dbtp}:LRA=11:measured_I={js['input_i']}:measured_TP={js['input_tp']}:measured_LRA={js['input_lra']}:measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true,"
          f"aresample=192000,alimiter=limit={10 ** (ceil_dbtp / 20):.4f}:attack=1:release=50:level=disabled,aresample={sr}")
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', premaster, '-af', af, '-ar', str(sr), '-c:a', 'pcm_s24le', out], check=True)

def true_peak(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(r[r.rfind('Peak:') + 5:].split('dBFS')[0])

def integrated(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(r[r.rfind(' I:') + 3:].split('LUFS')[0])
