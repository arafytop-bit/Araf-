// Retention pattern interrupts: short screen-space overlays (1920x1080) for the beats that should jolt the eye: an
// impact frame for the biggest stamp slams, manga speed lines for punch-ins, a radial zoom-blur read for emphasis, a
// diagonal light sweep for transitions, a kinetic burst behind a keyword, and a tiny chapter-progress strip.
// Every component is a pure function of its local frame t (0 = the trigger frame), renders nothing outside its
// window and is cheap: one or two paths / rects with linear or radial gradients, at most one CSS blend mode, no SVG
// filters. Roots carry className="probe-skip" and draw no <text> (except ProgressPips' optional label, which sits
// inside the platform-safe box), so they never disturb the layout probe.
import React from 'react';
import {SAFE, spring, textW} from './Elements';

const W = 1920, H = 1080, TAU = Math.PI * 2, INK = '#130b01';
const c01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (u: number) => { const v = c01(u); return v * v * (3 - 2 * v); };
const easeOut = (u: number, p = 3) => 1 - Math.pow(1 - c01(u), p);
// deterministic hash noise in [0, 1)
const rnd = (seed: number, i: number) => { const v = Math.sin(seed * 12.9898 + i * 78.233 + 0.37) * 43758.5453; return v - Math.floor(v); };
const hashStr = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const n1 = (v: number) => v.toFixed(1);
// radius from (cx, cy) past the farthest frame corner: radial strokes drawn out to it always leave the frame
const reach = (cx: number, cy: number) => Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + 60;
// a wedge around (cx, cy) at angle a: its point at radius r0, its base (half-angle `half`) at radius r1
const wedge = (cx: number, cy: number, a: number, r0: number, r1: number, half: number) =>
  `M${n1(cx + r0 * Math.cos(a))},${n1(cy + r0 * Math.sin(a))}L${n1(cx + r1 * Math.cos(a - half))},${n1(cy + r1 * Math.sin(a - half))}L${n1(cx + r1 * Math.cos(a + half))},${n1(cy + r1 * Math.sin(a + half))}Z`;

/** ImpactFrame: a 2-frame high-contrast hit. Frame 0 inverts the whole picture (difference blend) with a hot core at
 *  (cx, cy) and dark edges; frame 1 is a warm white flash falling off to a dark rim; nothing from frame 2.
 *  Trigger: the contact frame of the biggest stamp slams (stamp start + 2 = the plan's punch frame, amp >= 1), and
 *  sparingly (one every ~10 s at most). mode 'flash' replaces the inversion with a second flash frame. */
export const ImpactFrame: React.FC<{t: number; cx?: number; cy?: number; mode?: 'invert' | 'flash'; strength?: number}> = ({t, cx = 960, cy = 540, mode = 'invert', strength = 1}) => {
  if (!(t >= 0 && t < 2)) return null;
  const k = Math.floor(t), id = `impact${k}_${Math.round(cx)}_${Math.round(cy)}`;
  if (k === 0 && mode === 'invert') return (
    <g className="probe-skip" pointerEvents="none">
      <rect x={0} y={0} width={W} height={H} fill="#ffffff" opacity={strength} style={{mixBlendMode: 'difference'}} />
      <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={1000}>
        <stop offset={0} stopColor="#ffffff" stopOpacity={0.5 * strength} />
        <stop offset={0.3} stopColor="#ffffff" stopOpacity={0.08 * strength} />
        <stop offset={1} stopColor="#000000" stopOpacity={0.4 * strength} />
      </radialGradient>
      <rect x={0} y={0} width={W} height={H} fill={`url(#${id})`} />
    </g>
  );
  const a = (k === 0 ? 0.88 : 0.55) * strength;
  return (
    <g className="probe-skip" pointerEvents="none">
      <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={1150}>
        <stop offset={0} stopColor="#fffaf0" stopOpacity={a} />
        <stop offset={0.5} stopColor="#fff0d8" stopOpacity={0.6 * a} />
        <stop offset={1} stopColor="#120500" stopOpacity={0.45 * strength} />
      </radialGradient>
      <rect x={0} y={0} width={W} height={H} fill={`url(#${id})`} />
    </g>
  );
};

/** SpeedLines: radial manga lines converging on (cx, cy) for punch-ins; `dur` 5 frames. The lines are re-dealt every
 *  frame (the flicker is what reads as speed), ink-outlined so they read on any background, slam in from the frame
 *  edge to within `clear` px of the subject on frame 1, then retract, thin out and fade. One path.
 *  Trigger: a camera punch-in (the plan's punch frames, i.e. stamp start + 2), centred on the stamp / subject; also
 *  on whip-pan arrivals. */
export const SpeedLines: React.FC<{t: number; cx: number; cy: number; n?: number; clear?: number; color?: string; dur?: number; seed?: number}> = ({t, cx, cy, n = 64, clear = 330, color = '#fffaf0', dur = 5, seed = 1}) => {
  if (!(t >= 0 && t < dur)) return null;
  const k = Math.floor(t), u = k / Math.max(1, dur - 1), R = reach(cx, cy), s = seed * 7.13 + k * 3.71;
  const depth = k === 0 ? 0.7 : 1 - 0.8 * smooth((u - 0.2) / 0.8), op = k === 0 ? 0.95 : 0.95 - 0.65 * u;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = TAU * (i + 0.8 * rnd(s, i)) / n, r0 = clear + (R - clear) * (1 - depth * (0.62 + 0.38 * rnd(s, i + 97)));
    d += wedge(cx, cy, a, r0, R, (7 + 22 * Math.pow(rnd(s, i + 41), 1.6)) / R * (1 - 0.4 * u));
  }
  return <g className="probe-skip" pointerEvents="none" opacity={op}><path d={d} fill={color} stroke={INK} strokeWidth={2.5} strokeLinejoin="round" /></g>;
};

/** EmphasisZoomBlur: a cheap radial "zoom blur" read for emphasis beats: ~70 hairline streaks radiating from
 *  (cx, cy), clear in the middle and brightest at the frame edge, rushing outward and fading over `dur` (8) frames,
 *  over a light edge darkening. One path + one rect, two radial gradients.
 *  Trigger: an emphasis word (a counter landing, the first frame of a dolly-in, a shouted bubble). */
export const EmphasisZoomBlur: React.FC<{t: number; cx?: number; cy?: number; dur?: number; n?: number; color?: string; seed?: number}> = ({t, cx = 960, cy = 540, dur = 8, n = 70, color = '#ffffff', seed = 2}) => {
  if (!(t >= 0 && t < dur)) return null;
  const u = t / dur, R = reach(cx, cy), env = Math.min(1, (t + 1) / 2) * (1 - smooth(u)), k2 = Math.floor(t / 2), s = seed * 5.3 + k2 * 2.9;
  const id = `zb${seed}_${k2}_${Math.round(cx)}_${Math.round(cy)}`;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = TAU * (i + rnd(s, i)) / n, r0 = R * (0.28 + 0.3 * rnd(s, i + 50) + 0.22 * easeOut(u));
    d += wedge(cx, cy, a, r0, R, 0.0016 + 0.0042 * rnd(s, i + 90));
  }
  return (
    <g className="probe-skip" pointerEvents="none" opacity={env}>
      <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={R}>
        <stop offset={0.25} stopColor={color} stopOpacity={0} />
        <stop offset={0.62} stopColor={color} stopOpacity={0.3} />
        <stop offset={1} stopColor={color} stopOpacity={0.62} />
      </radialGradient>
      <radialGradient id={id + 'v'} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={R}>
        <stop offset={0.45} stopColor="#000000" stopOpacity={0} />
        <stop offset={1} stopColor="#000000" stopOpacity={0.3} />
      </radialGradient>
      <rect x={0} y={0} width={W} height={H} fill={`url(#${id}v)`} />
      <path d={d} fill={`url(#${id})`} />
    </g>
  );
};

/** LightSweep: a broad "/" diagonal light band (screen blend) crossing the whole frame; dir 1 sweeps left -> right,
 *  -1 right -> left, over `dur` (14) frames. One rect, one gradient (soft glow + bright core).
 *  Trigger: transitions: start it ~dur/2 before a cut so its core crosses the frame on the cut (scene changes, a
 *  chapter card's exit, the storybook reveal, the hero title). */
export const LightSweep: React.FC<{t: number; dir?: number; dur?: number; color?: string; strength?: number; angle?: number}> = ({t, dir = 1, dur = 14, color = '#fff3dc', strength = 1, angle = 22}) => {
  if (!(t >= 0 && t < dur)) return null;
  const a = angle * Math.PI / 180, band = 360, slant = H / 2 * Math.tan(a), x0 = -1.15 * band / Math.cos(a) - slant, travel = W - 2 * x0;
  const u = smooth(t / Math.max(1, dur - 1)), bx = dir >= 0 ? x0 + travel * u : W - x0 - travel * u;
  const gx = Math.cos(a) * band, gy = Math.sin(a) * band, A = strength, id = `ls${dir >= 0 ? 'r' : 'l'}${Math.round(u * 1e4)}`;
  return (
    <g className="probe-skip" pointerEvents="none">
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={bx - gx} y1={H / 2 - gy} x2={bx + gx} y2={H / 2 + gy}>
        <stop offset={0} stopColor={color} stopOpacity={0} />
        <stop offset={0.3} stopColor={color} stopOpacity={0.12 * A} />
        <stop offset={0.46} stopColor={color} stopOpacity={0.34 * A} />
        <stop offset={0.5} stopColor={color} stopOpacity={0.7 * A} />
        <stop offset={0.54} stopColor={color} stopOpacity={0.34 * A} />
        <stop offset={0.7} stopColor={color} stopOpacity={0.12 * A} />
        <stop offset={1} stopColor={color} stopOpacity={0} />
      </linearGradient>
      <rect x={0} y={0} width={W} height={H} fill={`url(#${id})`} style={{mixBlendMode: 'screen'}} />
    </g>
  );
};

/** KeywordPop: an extra kinetic burst behind a keyword element (render it just before, i.e. under, the element): a
 *  soft flash, 12 tapered ink-outlined rays shooting off an ellipse around the word, and 10 dots flung outward;
 *  `dur` 16 frames. (x, y) = the word's visual centre (for a Label: its x and y - 0.35 * size); text + size (Alegreya
 *  Sans 800, as the labels) give the burst its width.
 *  Trigger: the keyword element's start frame (gold time-jump labels, the big stamps, a counter landing). */
export const KeywordPop: React.FC<{t: number; x: number; y: number; text: string; size?: number; color?: string; dur?: number}> = ({t, x, y, text, size = 64, color = '#ffd66b', dur = 16}) => {
  if (!(t >= 0 && t < dur)) return null;
  const seed = hashStr(text) * 977, u = t / dur, grow = easeOut(u, 3), fade = 1 - smooth((u - 0.5) / 0.5);
  const hw = Math.min(760, textW(text, 'Alegreya Sans', 800, size, 0.03) / 2) + 28, hh = size * 0.55 + 24;
  let rays = '';
  for (let i = 0; i < 12; i++) {
    const a = TAU * (i + 0.5 * rnd(seed, i)) / 12, ex = Math.cos(a) * hw, ey = Math.sin(a) * hh;
    let nx = Math.cos(a) / hw, ny = Math.sin(a) / hh; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;   // ellipse normal
    const off = 8 + 46 * grow, len = (52 + 60 * rnd(seed, i + 20)) * (0.35 + 0.65 * grow) * (1 - 0.5 * smooth((u - 0.4) / 0.6)), wd = (6.5 + 4.5 * rnd(seed, i + 40)) * (1 - 0.6 * u);
    const px = x + ex + nx * off, py = y + ey + ny * off, qx = px + nx * len, qy = py + ny * len;
    rays += `M${n1(px - ny * wd)},${n1(py + nx * wd)}L${n1(qx)},${n1(qy)}L${n1(px + ny * wd)},${n1(py - nx * wd)}Z`;
  }
  const dots = Array.from({length: 10}).map((_, i) => {
    const a = TAU * (i + 0.5 + 0.6 * rnd(seed, i + 60)) / 10, d = 1.05 + (0.35 + 0.6 * rnd(seed, i + 70)) * grow;
    return <circle key={i} cx={x + Math.cos(a) * (hw * d + 30 * grow)} cy={y + Math.sin(a) * (hh * d + 30 * grow)} r={(3 + 5 * rnd(seed, i + 80)) * (1 - 0.55 * u)} />;
  });
  const flash = 0.55 * (1 - smooth(t / 7));
  return (
    <g className="probe-skip" pointerEvents="none" opacity={fade}>
      {flash > 0.01 && <ellipse cx={x} cy={y} rx={hw * (1 + 0.12 * grow)} ry={hh * (1 + 0.3 * grow)} fill="#fff6e0" opacity={flash} />}
      <path d={rays} fill={color} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <g fill={color} stroke={INK} strokeWidth={2.5}>{dots}</g>
    </g>
  );
};

/** ProgressPips: a tiny chapter-progress strip shown for 2 s (`dur` 60 f) right after each chapter card: one diamond
 *  pip per chapter on a hairline rail over a soft dark pill; past chapters filled, the rail fills up to the current
 *  pip, which springs in gold with a ring and a slow glow pulse; optional small label (e.g. the numeral) after the
 *  pips. Default spot: top-left of the platform-safe box (clear of the title bar, the top-right card corner and the
 *  caption band). t = frames since the card ended (its end_f); index is 0-based (chapters[index]). */
export const ProgressPips: React.FC<{index: number; total: number; t: number; x?: number; y?: number; dur?: number; label?: string}> = ({index, total, t, x = SAFE.x0 + 40, y = SAFE.y0 + 44, dur = 60, label}) => {
  if (!(t >= 0 && t < dur) || total < 1) return null;
  const n = Math.max(1, Math.round(total)), cur = Math.max(0, Math.min(n - 1, Math.round(index))), gap = 26, pw = (n - 1) * gap;
  const a = Math.min(smooth((t + 1) / 8), smooth((dur - t) / 10)), slide = -10 * (1 - smooth((t + 1) / 8));
  const fill = smooth((t - 3) / 14), rail = cur * gap * fill, pk = t - (cur > 0 ? 16 : 6);     // the rail reaches the current pip at +17 f
  const ps = pk < 0 ? 0 : 0.55 + 0.45 * spring(pk, 0.7, 0.42), rq = pk < 0 ? 1 : pk / 16, glow = 0.3 + 0.18 * Math.sin(TAU * t / 30);
  const lw = label ? textW(label, 'Patua One', 400, 19, 0.3) + 20 : 0;
  const dia = (r: number) => `M 0,${-r} L ${r},0 L 0,${r} L ${-r},0 Z`;
  return (
    <g className="probe-skip" pointerEvents="none" opacity={a} transform={`translate(0 ${slide})`}>
      <rect x={x - 22} y={y - 18} width={pw + 44 + lw} height={36} rx={18} fill="#0b0705" opacity={0.5} />
      <line x1={x} x2={x + pw} y1={y} y2={y} stroke="#cfa65a" strokeOpacity={0.3} strokeWidth={2} />
      {rail > 0.5 && <line x1={x} x2={x + rail} y1={y} y2={y} stroke="#e8c070" strokeWidth={3} strokeLinecap="round" />}
      {Array.from({length: n}).map((_, i) => {
        const px = x + i * gap;
        if (i < cur) { const on = i * gap <= rail + 0.5; return <path key={i} transform={`translate(${px} ${y})`} d={dia(5.5)} fill={on ? '#e8c070' : '#0b0705'} stroke="#cfa65a" strokeWidth={1.5} />; }
        if (i > cur) return <path key={i} transform={`translate(${px} ${y})`} d={dia(4.5)} fill="none" stroke="#cfa65a" strokeOpacity={0.55} strokeWidth={1.5} />;
        return (
          <g key={i} transform={`translate(${px} ${y})`}>
            <path d={dia(4.5)} fill="none" stroke="#cfa65a" strokeOpacity={0.55} strokeWidth={1.5} />
            {ps > 0 && <circle r={13} fill="#f8d77e" opacity={glow * c01(pk / 6)} />}
            {rq < 1 && <circle r={8 + 14 * rq} fill="none" stroke="#f8d77e" strokeWidth={2.5 * (1 - rq)} opacity={0.9 * (1 - rq)} />}
            {ps > 0 && <path transform={`scale(${ps})`} d={dia(8.5)} fill="#f8d77e" stroke={INK} strokeWidth={1.5} />}
          </g>
        );
      })}
      {label && <text x={x + pw + 24} y={y + 7} fontFamily="Patua One" fontWeight={400} fontSize={19} fill="#e8c070" letterSpacing="0.3em">{label}</text>}
    </g>
  );
};
