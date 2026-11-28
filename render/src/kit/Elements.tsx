// On-screen element vocabulary (blueprint templates, measured physics): name tag, gold label, red stamp, speech
// bubble, list item, wanted stars, mission banner, counter, hero title, chapter card, storybook, things-to-remember
// note, CTA panels, choice dialog, end screen. All positions in the 1920x1080 frame (screen space).
import React from 'react';
import {Character, OUT} from './Character';
import {CAST} from './cast';
import {Stars} from './Scene';
import safeArea from '../data/safe_area.json';

// underdamped spring step (R6): omega0 0.65 rad/f, zeta 0.55 -> ~14% overshoot at +4..5 f, settled ~+8 f
export const spring = (t: number, w = 0.65, z = 0.55) => {
  if (t <= 0) return 0;
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z / Math.sqrt(1 - z * z)) * Math.sin(wd * t));
};
const pop = (t: number, s0 = 0.42) => s0 + (1 - s0) * spring(t);
// fade over the last n frames of an element; `left` = frames remaining (the first argument, frames elapsed, is unused)
const fadeOut = (_t: number, left: number, n = 3) => Math.max(0, Math.min(1, left / n));
const SH = 'drop-shadow(0px 5px 6px rgba(20,6,0,0.55))';
// piecewise-linear keyframes [[frame, value], ...] (blueprint templates are measured per frame)
const kf = (t: number, keys: number[][]) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, va] = keys[i - 1], [b, vb] = keys[i]; return va + (vb - va) * (t - a) / (b - a); }
  return keys[keys.length - 1][1];
};
const c01 = (v: number) => Math.max(0, Math.min(1, v));

// Text measurement with the real fonts, so panels always fit their text (no overflow by construction).
let CTX: CanvasRenderingContext2D | null = null;
export const textW = (text: string, family: string, weight: number, size: number, lsEm = 0, italic = false) => {
  if (typeof document === 'undefined') return text.length * size * (0.6 + lsEm);
  CTX = CTX ?? document.createElement('canvas').getContext('2d');
  CTX!.font = `${italic ? 'italic ' : ''}${weight} ${size}px "${family}"`;
  return CTX!.measureText(text).width + lsEm * size * text.length;
};
// largest font size <= size whose measured width fits maxW
export const fitSize = (text: string, family: string, weight: number, size: number, maxW: number, lsEm = 0, italic = false) =>
  Math.min(size, size * maxW / Math.max(1, textW(text, family, weight, size, lsEm, italic)));
// platform-safe box for any text (YouTube landscape): 5% side margins, top title bar, bottom 15% for captions,
// progress bar and controls, and the top-right card/teaser corner. The checker (p05) tests the same numbers.
export const SAFE: {x0: number; x1: number; y0: number; y1: number; tr: {x: number; y: number}} = safeArea;
const OVER = 1.16;   // spring overshoot headroom (~14% at +6 f)
export const clampX = (x: number, halfW: number) => Math.min(SAFE.x1 - halfW * OVER, Math.max(SAFE.x0 + halfW * OVER, x));

// ---- name tag (template name_tag): white rounded card, near-black caps + lowercase sub-line, no fade-in ----
export const NameTag: React.FC<{t: number; left: number; text: string; sub?: string; x: number; y: number}> = ({t, left, text, sub, x, y}) => {
  const s = kf(t, [[0, 0.35], [1, 0.7], [2, 0.93], [3, 1.06], [4, 1.12], [5, 1.13], [6, 1.1], [7, 1.06], [8, 1.01], [9, 1.0]]);
  const rot = Math.min(-2.5, -11.5 + t), op = fadeOut(t, left);       // +1 deg/frame, rests at -2.5 deg
  const main = text.toUpperCase(), lo = sub ? sub.toLowerCase() : '';
  const w = Math.max(textW(main, 'Alegreya Sans', 800, 42, 0.02), sub ? textW(lo, 'Alegreya Sans', 500, 19) : 0) + 116, h = sub ? 89 : 66;
  x = clampX(x, w / 2);
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} opacity={op} style={{filter: SH}}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={16} fill="#fbf9f4" stroke="#2a1d12" strokeOpacity={0.35} strokeWidth={2} />
      <text x={0} y={sub ? -4 : 14} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={800} fontSize={42} fill="#17120d" letterSpacing="0.02em">{main}</text>
      {sub && <text x={0} y={30} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={500} fontSize={19} fill="#4b4036">{lo}</text>}
    </g>
  );
};

// ---- label (template label_outlined + arrow_draw): white commentary / gold time-jump caps with a dark outline,
// followed by a hand-drawn white arrow to the referent (screen point `target`) ----
export const Label: React.FC<{t: number; left: number; text: string; x: number; y: number; size?: number; gold?: boolean; target?: number[] | null}> = ({t, left, text, x, y, size = 64, gold, target}) => {
  const s = kf(t, [[0, 0.38], [1, 0.67], [2, 0.85], [3, 0.96], [4, 1.0]]), rot = Math.min(-1, -12 + 1.1 * t), op = fadeOut(t, left);
  size = fitSize(text, 'Alegreya Sans', 800, size, 1400, 0.03);
  const w = textW(text, 'Alegreya Sans', 800, size, 0.03); x = clampX(x, w / 2 + 10);
  y = Math.max(y, SAFE.y0 + 8 + 0.76 * size + 0.15 * w / 2);      // the -12 deg entry tilt must not lift the far end into the top bar
  let arrow = null;
  if (target && !gold && t >= 3) {
    const u = c01((t - 3) / 10), p = 1 - Math.pow(1 - u, 2.2);       // draw-on 10 f, ease-out, starts at +3 f
    const dir = Math.abs(target[0] - x) < 90 ? 0 : Math.sign(target[0] - x);
    const S = dir ? [x + dir * Math.min(w / 2 + 18, 320), y + 6] : [x, y + 26], E = target;
    const C = [S[0] + (E[0] - S[0]) * 0.9, S[1] + (E[1] - S[1]) * 0.12];
    const L = Math.hypot(C[0] - S[0], C[1] - S[1]) + Math.hypot(E[0] - C[0], E[1] - C[1]);
    const tg = [E[0] - C[0], E[1] - C[1]], tl = Math.hypot(tg[0], tg[1]) || 1, ux = tg[0] / tl, uy = tg[1] / tl;
    const hd = (a: number) => [E[0] - 26 * (ux * Math.cos(a) - uy * Math.sin(a)), E[1] - 26 * (ux * Math.sin(a) + uy * Math.cos(a))];
    const h1 = hd(0.52), h2 = hd(-0.52);
    arrow = (
      <g className="probe-skip" style={{filter: SH}} fill="none" stroke="#fbf7ee" strokeWidth={6.5} strokeLinecap="round" strokeLinejoin="round">
        <path d={`M ${S[0]},${S[1]} Q ${C[0]},${C[1]} ${E[0]},${E[1]}`} strokeDasharray={L} strokeDashoffset={L * (1 - p)} />
        {u >= 1 && <path d={`M ${h1[0]},${h1[1]} L ${E[0]},${E[1]} L ${h2[0]},${h2[1]}`} />}
      </g>
    );
  }
  return (
    <g opacity={op}>
      <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} style={{filter: SH}}>
        <text x={0} y={0} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={800} fontSize={size} fill={gold ? '#ead999' : '#fbf7ee'} stroke={OUT} strokeWidth={11} paintOrder="stroke" letterSpacing="0.03em">{text}</text>
      </g>
      {arrow}
    </g>
  );
};

// ---- stamp (template stamp): red double rounded rectangle, 2 faint oversized ghost frames, slam, settle ----
export const Stamp: React.FC<{t: number; left: number; text: string; x: number; y: number}> = ({t, left, text, x, y}) => {
  const sc = kf(t, [[0, 1.8], [1, 1.5], [2, 1.12], [3, 1.0]]), op = kf(t, [[0, 0.25], [1, 0.45], [2, 1.0]]) * fadeOut(t, left);
  const fs = fitSize(text, 'Bitter', 900, 76, 1300, 0.06), w = textW(text, 'Bitter', 900, fs, 0.06) + 80;
  // one position for the whole life of the stamp, sized for the 1.8x ghost frames, tilted -7 deg
  x = clampX(x, w / 2 * 1.8 / OVER); y = Math.min(y, SAFE.y1 - 1.8 * (44 + 0.13 * (w / 2 - 40)) - 8);
  return (
    <g transform={`translate(${x} ${y}) rotate(-7) scale(${sc})`} opacity={op}>
      <g filter="url(#stampWear)">
        <rect x={-w / 2} y={-62} width={w} height={124} rx={18} fill="none" stroke="#cb231e" strokeWidth={12} />
        <rect x={-w / 2 + 14} y={-48} width={w - 28} height={96} rx={10} fill="none" stroke="#cb231e" strokeWidth={4} />
        <text x={0} y={26} textAnchor="middle" fontFamily="Bitter" fontWeight={900} fontSize={fs} fill="#cb231e" letterSpacing="0.06em">{text}</text>
      </g>
    </g>
  );
};

// ---- speech bubble (template speech_bubble): white rounded box, sentence case wrapped to ~14 chars/line, long thin
// tail to the speaker; scales and rotates about the tail tip ----
export const wrapLines = (text: string, max = 14) => {
  const out: string[] = []; let cur = '';
  for (const w of text.split(/\s+/)) { if (!cur || (cur + ' ' + w).length <= max) cur = cur ? cur + ' ' + w : w; else { out.push(cur); cur = w; } }
  if (cur) out.push(cur); return out;
};
export const Bubble: React.FC<{t: number; left: number; text: string; tip: number[]; side: number}> = ({t, left, text, tip, side}) => {
  const lines = wrapLines(text), fs = 44, lh = 50;
  const w = Math.max(...lines.map((l) => textW(l, 'Alegreya Sans', 800, fs))) + 76, h = lines.length * lh + 44;
  tip = [Math.max(SAFE.x0 + 40, Math.min(SAFE.x1 - 40, tip[0])), Math.max(SAFE.y0 + 140, Math.min(720, tip[1]))];   // speaker off-frame: point from the edge
  let x = tip[0] + side * (w / 2 + 30), y = tip[1] - h / 2 - 110;
  x = clampX(x, w / 2); y = Math.max(SAFE.y0 + 8 + h / 2 * 1.1, Math.min(y, SAFE.y1 - h / 2 - 10));
  // the bubble scales up to 1.1x about the tail tip: keep that scaled box inside the safe area too
  const k = 1.12, limR = tip[0] + (SAFE.x1 - 6 - tip[0]) / k, limL = tip[0] - (tip[0] - SAFE.x0 - 6) / k, limT = tip[1] - (tip[1] - SAFE.y0 - 6) / k;
  if (x + w / 2 > limR) x -= x + w / 2 - limR; if (x - w / 2 < limL) x += limL - (x - w / 2); if (y - h / 2 < limT) y += limT - (y - h / 2);
  if (x + w / 2 * k > SAFE.tr.x - 6 && y - h / 2 * k < SAFE.tr.y + 10) y = SAFE.tr.y + 10 + h / 2 * k;   // stay out of the card corner
  const tipY = Math.max(tip[1], y + h / 2 + 50), baseX = Math.max(x - w / 2 + 44, Math.min(x + w / 2 - 44, tip[0] - side * 10));
  const s = kf(t, [[0, 0.53], [1, 0.87], [2, 1.03], [3, 1.1], [4, 1.1], [5, 1.08], [6, 1.03], [7, 1.0]]), rot = Math.min(0, -8.3 + 8.3 * t / 7);
  return (
    <g transform={`translate(${tip[0]} ${tipY}) rotate(${rot}) scale(${s}) translate(${-tip[0]} ${-tipY})`} opacity={fadeOut(t, left)} style={{filter: SH}}>
      <path d={`M ${baseX - 15},${y + h / 2 - 4} L ${tip[0]},${tipY} L ${baseX + 15},${y + h / 2 - 4} Z`} fill="#fbf9f4" stroke={OUT} strokeWidth={5} strokeLinejoin="round" />
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={43} fill="#fbf9f4" stroke={OUT} strokeWidth={5} />
      <path d={`M ${baseX - 12},${y + h / 2 - 3} L ${baseX + 12},${y + h / 2 - 3}`} stroke="#fbf9f4" strokeWidth={8} />
      {lines.map((l, i) => <text key={i} x={x} y={y - h / 2 + 22 + (i + 1) * lh - 12} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={800} fontSize={fs} fill="#17120d">{l}</text>)}
    </g>
  );
};

const ICON: Record<string, string> = {
  car: 'M -34,6 L -26,-10 L 22,-10 L 32,6 L 38,8 L 38,18 L -38,18 L -38,8 Z M -24,18 a 8,8 0 1 0 16,0 M 12,18 a 8,8 0 1 0 16,0',
  plane: 'M -40,4 L 28,-4 L 40,0 L 28,6 Z M -8,0 L 6,-26 L 14,-26 L 10,0 Z M -8,4 L 6,26 L 14,26 L 10,4 Z M -38,2 L -44,-12 L -36,-12 L -30,0 Z',
  skull: 'M -24,0 C -24,-28 24,-28 24,0 L 18,10 L 18,22 L -18,22 L -18,10 Z M -12,-2 a 6,6 0 1 0 12,0 M 2,-2 a 6,6 0 1 0 12,0',
  fire: 'M 0,26 C -24,22 -26,0 -12,-12 C -12,0 -4,2 -2,-4 C -6,-16 4,-28 10,-30 C 8,-14 26,-4 22,12 C 20,22 10,26 0,26 Z',
  bank: 'M -32,-8 L 0,-28 L 32,-8 Z M -28,-4 L 28,-4 L 28,0 L -28,0 Z M -24,0 L -18,0 L -18,18 L -24,18 Z M -4,0 L 4,0 L 4,18 L -4,18 Z M 18,0 L 24,0 L 24,18 L 18,18 Z M -32,18 L 32,18 L 32,24 L -32,24 Z',
  waffle: 'M -26,-26 L 26,-26 L 26,26 L -26,26 Z M -26,-8 L 26,-8 M -26,10 L 26,10 M -8,-26 L -8,26 M 10,-26 L 10,26',
  bottle: 'M -8,-30 L 8,-30 L 8,-16 L 16,-4 L 16,28 L -16,28 L -16,-4 L -8,-16 Z',
  star: 'M 0,-28 L 8,-8 L 28,-8 L 12,6 L 18,26 L 0,14 L -18,26 L -12,6 L -28,-8 L -8,-8 Z',
  lock: 'M -20,-4 L 20,-4 L 20,26 L -20,26 Z M -12,-4 L -12,-14 C -12,-30 12,-30 12,-14 L 12,-4',
  bomb: 'M -4,-8 a 22,22 0 1 0 8,0 Z M 6,-14 L 14,-26 M 14,-26 L 22,-24',
  check: 'M -22,0 L -6,16 L 24,-18',
  heart: 'M 0,24 C -40,-4 -24,-34 0,-16 C 24,-34 40,-4 0,24 Z',
};

// ---- list item (template list_item_stamped_icon): Source Serif 4 caps fading in over 2 f; the red icon stamps in
// one frame later (1.75 -> 1.0 in 3 f); dotted rule under the row on paper ----
export const ListItem: React.FC<{t: number; left: number; text: string; icon?: string; x: number; y: number; onPaper?: boolean}> = ({t, left, text, icon = 'star', x, y, onPaper}) => {
  const ti = t - 1, sc = ti < 0 ? 0 : kf(ti, [[0, 1.75], [1, 1.62], [2, 1.23], [3, 1.0]]), iop = ti < 0 ? 0 : kf(ti, [[0, 0.35], [1, 1.0]]);
  const top = kf(t, [[0, 0.2], [1, 0.78], [2, 1.0]]), op = fadeOut(t, left);
  const col = onPaper ? '#1a0a02' : '#f6ead2', badge = '#a22e16', maxW = onPaper ? 440 : SAFE.x1 - x - 100;
  return (
    <g opacity={op}>
      {onPaper && <line x1={x - 44} x2={x + 76 + maxW} y1={y + 46} y2={y + 46} stroke="#5a3a20" strokeWidth={3} strokeDasharray="1 9" strokeLinecap="round" opacity={top} />}
      <g transform={`translate(${x} ${y}) scale(${sc})`} opacity={iop}><circle r={44} fill={onPaper ? 'none' : '#2a1a14'} stroke={badge} strokeWidth={6} /><path d={ICON[icon] ?? ICON.star} fill={icon === 'check' ? 'none' : badge} stroke={badge} strokeWidth={icon === 'check' ? 8 : 2} strokeLinecap="round" strokeLinejoin="round" /></g>
      <text x={x + 76} y={y + 18} opacity={top} fontFamily="Source Serif 4" fontWeight={900} fontSize={fitSize(text, 'Source Serif 4', 900, 54, maxW, 0.02)} fill={col} letterSpacing="0.02em" stroke={onPaper ? 'none' : OUT} strokeWidth={onPaper ? 0 : 8} paintOrder="stroke">{text}</text>
    </g>
  );
};
export const WantedStars: React.FC<{t: number; left: number; n: number}> = ({t, left, n}) => {
  const shown = Math.min(n, Math.floor(t / 5) + 1), flash = t < n * 5 + 20 && Math.floor(t / 4) % 2 === 0;
  return <g opacity={fadeOut(t, left)} style={{filter: SH}}><Stars x={1380} y={118} n={shown} s={0.9} flash={flash} /></g>;
};
export const Banner: React.FC<{t: number; left: number; text: string}> = ({t, left, text}) => {
  const wipe = Math.min(1, (t + 1) / 8), op = fadeOut(t, left, 8);   // first band visible on the planned frame
  return (
    <g opacity={op}>
      <clipPath id="bannerClip"><rect x={960 - 960 * wipe} y={300} width={1920 * wipe} height={260} /></clipPath>
      <g clipPath="url(#bannerClip)"><rect x={0} y={330} width={1920} height={200} fill="#0e0c10" opacity={0.86} />
        <text x={960} y={398} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={800} fontSize={34} fill="#e8c070" letterSpacing="0.4em">MISSION</text>
        <text x={960} y={490} textAnchor="middle" fontFamily="Bitter" fontWeight={900} fontSize={fitSize(text, 'Bitter', 900, 98, 1560, 0.05)} fill="#f8d77e" stroke={OUT} strokeWidth={8} paintOrder="stroke" letterSpacing="0.05em">{text}</text></g>
    </g>
  );
};

// ---- counter (template counter): Alegreya Sans number that pops like a name tag and ticks slow, then fast ----
export const Counter: React.FC<{t: number; left: number; text: string}> = ({t, left, text}) => {
  const m = text.match(/(\d+)/); const n = m ? parseInt(m[1], 10) : 0; const u = c01(t / 22);
  const txt = m ? text.replace(/\d+/, String(Math.max(1, Math.round(n * u * u)))) : text;
  const s = kf(t, [[0, 0.35], [1, 0.7], [2, 0.93], [3, 1.06], [4, 1.12], [5, 1.13], [6, 1.1], [7, 1.06], [8, 1.01], [9, 1.0]]);
  return <g opacity={fadeOut(t, left)} transform={`translate(960 860) scale(${s})`} style={{filter: SH}}><text textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={800} fontSize={fitSize(text, 'Alegreya Sans', 800, 112, 1300)} fill="#f8d77e" stroke={OUT} strokeWidth={10} paintOrder="stroke">{txt}</text></g>;
};

// ---- hero title (template hero_title): two lines of caps, staggered 3 f, tracking settles over 10 f, a rule drawn
// from its centre with a diamond, "(that's you)" fading in from +8 f ----
export const HeroTitle: React.FC<{t: number; left: number; text: string; sub?: string}> = ({t, left, text, sub}) => {
  const words = text.split(/\s+/), lines = words.length > 1 ? [words[0], words.slice(1).join(' ')] : [text];
  const X = 132, base = [700, 806], fs0 = 100;
  const fs = Math.min(...lines.map((l) => fitSize(l, 'Alegreya', 800, fs0, 900, 0.04)));
  const tr = 4.8 * (1 - (1 - Math.pow(1 - c01(t / 10), 3)));      // extra px per letter gap, eases to 0
  const bw = Math.max(...lines.map((l) => textW(l, 'Alegreya', 800, fs, 0.04))), cx = X + bw / 2;
  const rule = t < 3 ? 0 : kf(t - 3, [[0, 0.014], [1, 0.52], [2, 0.66], [3, 0.76], [4, 0.85], [5, 0.91], [6, 0.96], [7, 0.98], [8, 0.99], [9, 1.0]]);
  const rh = Math.min(bw / 2, 230), op = fadeOut(t, left, 10);
  const y0 = lines.length > 1 ? 0 : 106;
  return (
    <g opacity={op} style={{filter: 'drop-shadow(1px 3px 3px rgba(20,5,0,0.6))'}}>
      {lines.map((l, i) => <text key={i} x={X} y={base[i] + y0} opacity={c01((t - 3 * i + 1) / 8)} fontFamily="Alegreya" fontWeight={800} fontSize={fs} fill="#e7d5bc" stroke="#3f1f0e" strokeWidth={6.6} paintOrder="stroke" letterSpacing={`${0.04 * fs + tr}px`}>{l}</text>)}
      <line x1={cx - rh * rule} x2={cx + rh * rule} y1={842} y2={842} stroke="#c9a27a" strokeWidth={2.2} />
      {rule > 0.5 && <rect x={cx - 6} y={836} width={12} height={12} transform={`rotate(45 ${cx} 842)`} fill="#e3c08f" stroke="#3f1f0e" strokeWidth={1.5} />}
      {sub && <text x={cx} y={892} textAnchor="middle" fontFamily="Alegreya" fontStyle="italic" fontWeight={700} fontSize={40} fill="#d9c3a2" stroke="#3f1f0e" strokeWidth={3} paintOrder="stroke" opacity={c01((t - 8) / 6)}>{sub}</text>}
    </g>
  );
};

// ---- chapter card (template chapter_card, R11): scene fades to black, emblem + CHAPTER numeral (Patua One gold,
// tracked 0.4 em) + title (Grenze Gotisch cream), text fades in and out, scene fades back in; 72 f ----
const Emblem: React.FC<{x: number; y: number}> = ({x, y}) => (
  <g transform={`translate(${x} ${y})`} fill="none" stroke="#cfa65a">
    <circle r={47} strokeWidth={3.5} /><circle r={39} strokeWidth={1.5} />
    {Array.from({length: 12}).map((_, i) => <line key={i} x1={41 * Math.cos(i * Math.PI / 6)} y1={41 * Math.sin(i * Math.PI / 6)} x2={45 * Math.cos(i * Math.PI / 6)} y2={45 * Math.sin(i * Math.PI / 6)} strokeWidth={2} />)}
    <path d="M 0,-27 L 7.6,-10.5 L 25.7,-8.3 L 12.3,4 L 15.9,21.8 L 0,13 L -15.9,21.8 L -12.3,4 L -25.7,-8.3 L -7.6,-10.5 Z" fill="#cfa65a" stroke="none" />
  </g>
);
export const ChapterCard: React.FC<{t: number; dur: number; numeral: string; title: string}> = ({t, dur, numeral, title}) => {
  const black = t < 9 ? t / 9 : t > dur - 12 ? c01((dur - t) / 12) : 1;
  const tIn = 11, tOut = dur - 22, txt = t < tIn ? 0 : t < tIn + 7 ? (t - tIn) / 7 : t < tOut ? 1 : c01(1 - (t - tOut) / 7);
  const shown = title.toLowerCase().replace(/(^|\s)(\S)/g, (m: string, a: string, b: string) => a + b.toUpperCase());
  return (
    <g>
      <rect x={0} y={0} width={1920} height={1080} fill="#050302" opacity={black} />
      <g opacity={txt * black}>
        <Emblem x={960} y={410} />
        <text x={960} y={530} textAnchor="middle" fontFamily="Patua One" fontWeight={400} fontSize={34} fill="#cfa65a" letterSpacing="0.4em">{`CHAPTER ${numeral}`}</text>
        <text x={960} y={678} textAnchor="middle" fontFamily="Grenze Gotisch" fontWeight={800} fontSize={fitSize(shown, 'Grenze Gotisch', 800, 91, 1500)} fill="#efe5d4">{shown}</text>
      </g>
    </g>
  );
};

// ---- storybook (template storybook): leather book on a dark desk with a candle ----
const Candle: React.FC<{t: number; x: number; y: number}> = ({t, x, y}) => {
  const fl = 1 + 0.06 * Math.sin(t * 0.9) + 0.04 * Math.sin(t * 2.3 + 1);
  return (
    <g transform={`translate(${x} ${y})`}>
      <radialGradient id="candleGlow"><stop offset="0" stopColor="#ffcf7a" stopOpacity="0.45" /><stop offset="1" stopColor="#ff9a40" stopOpacity="0" /></radialGradient>
      <circle cx={0} cy={-150} r={230 * fl} fill="url(#candleGlow)" />
      <rect x={-22} y={-110} width={44} height={150} rx={6} fill="#efe2c4" stroke={OUT} strokeWidth={5} />
      <ellipse cx={0} cy={44} rx={56} ry={14} fill="#6a4a32" stroke={OUT} strokeWidth={5} />
      <path d={`M 0,${-118 - 48 * fl} C 16,${-140 - 20 * fl} 13,-122 0,-114 C -13,-122 -16,${-140 - 20 * fl} 0,${-118 - 48 * fl} Z`} fill="#ffd27a" stroke="#e07a20" strokeWidth={3} />
      <line x1={0} y1={-114} x2={0} y2={-106} stroke={OUT} strokeWidth={3} />
    </g>
  );
};
const BookPages: React.FC<{open: number; y?: number; children?: React.ReactNode}> = ({open, y = 540, children}) => (
  <g transform={`translate(1000 ${y})`}>
    <path d="M -700,-350 L 0,-322 L 700,-350 L 700,350 L 0,378 L -700,350 Z" fill="#5a2a18" stroke={OUT} strokeWidth={8} />
    <g transform={`scale(${0.2 + 0.8 * open} 1)`}><path d="M -660,-322 Q -330,-350 0,-302 L 0,360 Q -330,316 -660,342 Z" fill="#f2e2be" stroke={OUT} strokeWidth={5} /></g>
    <path d="M 660,-322 Q 330,-350 0,-302 L 0,360 Q 330,316 660,342 Z" fill="#f2e2be" stroke={OUT} strokeWidth={5} />
    <path d="M 0,-302 L 0,360" stroke="#c8b28a" strokeWidth={6} />
    <g opacity={open}>{children}</g>
  </g>
);
export const Storybook: React.FC<{t: number; dur: number; title: string; name: string; kid?: string; age?: string}> = ({t, dur, title, name, kid, age}) => {
  const open = c01(t / 22), a = Math.min(1, t / 6, (dur - t) / 10), ch = title === 'PROLOGUE' ? 'Hands Up' : title;
  const nm = name.toLowerCase().replace(/(^|\s)(\S)/g, (m: string, p: string, b: string) => p + b.toUpperCase());
  return (
    <g opacity={a}>
      <rect x={0} y={0} width={1920} height={1080} fill="#170c06" />
      <Candle t={t} x={170} y={760} />
      <BookPages open={open}>
        <text x={-330} y={-238} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={500} fontSize={20} fill="#8a6a44" letterSpacing="0.3em">WHAT IF YOU WERE BORN AS</text>
        <text x={-330} y={-40} textAnchor="middle" fontFamily="Grenze Gotisch" fontWeight={800} fontSize={50} fill="#5a2a18">Prologue</text>
        <text x={-330} y={50} textAnchor="middle" fontFamily="Alegreya" fontWeight={800} fontSize={fitSize(ch, 'Alegreya', 800, 70, 520)} fill="#2a140a">{ch}</text>
        <line x1={-470} x2={-190} y1={92} y2={92} stroke="#8a6a44" strokeWidth={2} /><rect x={-336} y={86} width={12} height={12} transform="rotate(45 -330 92)" fill="#c9a27a" />
        <text x={330} y={-238} textAnchor="middle" fontFamily="Alegreya" fontStyle="italic" fontWeight={700} fontSize={fitSize(`The Life of ${nm}`, 'Alegreya', 700, 32, 520, 0, true)} fill="#5a2a18">{`The Life of ${nm}`}</text>
        <clipPath id="bookPic"><rect x={180} y={-190} width={300} height={300} /></clipPath>
        <rect x={180} y={-190} width={300} height={300} fill="#d9c7a0" />
        <g clipPath="url(#bookPic)" filter="url(#printTone)"><g transform="translate(330 -50) scale(0.62)">{kid && CAST[kid] && <Character lk={CAST[kid]} expr="smile" pose="down" />}</g></g>
        <rect x={180} y={-190} width={300} height={300} fill="none" stroke="#3a2010" strokeWidth={6} />
        <text x={330} y={170} textAnchor="middle" fontFamily="Alegreya" fontStyle="italic" fontWeight={700} fontSize={32} fill="#2a140a">{`you, ${age ?? 'age 0'}`}</text>
        <line x1={250} x2={410} y1={184} y2={184} stroke="#a22e16" strokeWidth={3} strokeLinecap="round" />
      </BookPages>
    </g>
  );
};

// ---- things to remember (template things_to_remember): notebook page in a leather frame with a red pin and a
// ribbon; Arvo italic heading; the numbered caps line types on at ~1 char/frame ----
export const Note: React.FC<{t: number; left: number; text: string}> = ({t, left, text}) => {
  const s = pop(t, 0.6), op = Math.min(1, (t + 1) / 4) * fadeOut(t, left, 8);
  const line = `1. ${text.toUpperCase()}`, typed = line.slice(0, Math.max(0, Math.min(line.length, t - 5)));
  return (
    <g transform={`translate(420 742) rotate(-4) scale(${s * 0.9})`} opacity={op} style={{filter: SH}}>
      <rect x={-272} y={-140} width={544} height={280} rx={14} fill="#5a3420" stroke={OUT} strokeWidth={5} />
      <rect x={-252} y={-120} width={504} height={240} fill="#f4e8c8" stroke={OUT} strokeWidth={3} />
      {[-30, 10, 50, 90].map((yy) => <line key={yy} x1={-232} x2={232} y1={yy} y2={yy} stroke="#9ab0c8" strokeWidth={2} opacity={0.6} />)}
      <path d="M 196,118 L 196,176 L 211,162 L 226,176 L 226,118 Z" fill="#a22e16" stroke={OUT} strokeWidth={3} />
      <circle cx={0} cy={-128} r={13} fill="#c4302a" stroke={OUT} strokeWidth={3} /><circle cx={-4} cy={-132} r={4} fill="#f08a80" />
      <text x={-232} y={-66} fontFamily="Arvo" fontStyle="italic" fontWeight={700} fontSize={30} fill="#a22e16">THINGS TO REMEMBER</text>
      <text x={-232} y={2} fontFamily="Alegreya Sans" fontWeight={800} fontSize={fitSize(line, 'Alegreya Sans', 800, 40, 462)} fill="#1a1210">{typed}</text>
    </g>
  );
};

// ---- CTA (templates comment_panel, subscribe_scroll) ----
const Heart: React.FC<{x: number; y: number}> = ({x, y}) => <path transform={`translate(${x} ${y}) scale(0.8)`} d="M 0,10 C -18,-2 -12,-16 0,-8 C 12,-16 18,-2 0,10 Z" fill="#9a9aa8" />;
export const CTA: React.FC<{t: number; left: number; kind: string; press?: number}> = ({t, left, kind, press}) => {
  if (kind === 'comment') {
    // dark comment card centred top; dissolves in 8 f, rows fade in one by one every 9 f
    const op = c01((t + 1) / 8) * fadeOut(t, left, 11);
    const cs = [['@vicecity_kid', 'Jason next. Please.', '2.4K'], ['@leonida_local', 'Raul deserves his own one', '1.1K'], ['@hands_up_chin_down', 'Do Brian the smuggler', '864']];
    const q = 'Who should get the full-life treatment next?';
    return (
      <g opacity={op}>
        <rect x={430} y={110} width={1060} height={520} rx={26} fill="#16161c" stroke="#3a3a46" strokeWidth={4} />
        <text x={480} y={182} fontFamily="Alegreya Sans" fontWeight={800} fontSize={fitSize(q, 'Alegreya Sans', 800, 44, 960)} fill="#f2f0ea">{q}</text>
        {cs.map(([u, c, n], i) => { const a = c01((t - 8 - i * 9) / 5); return (
          <g key={u} opacity={a} transform={`translate(480 ${232 + i * 128})`}><circle cx={36} cy={40} r={36} fill={['#e0604a', '#4a8ae0', '#5ab07a'][i]} /><text x={96} y={28} fontFamily="Alegreya Sans" fontWeight={800} fontSize={28} fill="#9a9aa8">{u}</text><text x={96} y={76} fontFamily="Alegreya Sans" fontWeight={500} fontSize={fitSize(c, 'Alegreya Sans', 500, 40, 720)} fill="#f2f0ea">{c}</text><Heart x={868} y={66} /><text x={890} y={76} fontFamily="Alegreya Sans" fontWeight={800} fontSize={26} fill="#9a9aa8">{n}</text></g>); })}
      </g>
    );
  }
  // subscribe scroll: parchment unrolls downward (7 f) right of centre, JOIN, then a stamp handle presses SUBSCRIBE
  // on the planned word (press = frames from the element start), button turns SUBSCRIBED + bell; rolls up (10 f)
  const un = Math.min(c01((t + 1) / 7), c01(left / 10)), H = 470 * un, X = 1190, W = 440, Y = 170;
  const p = press ?? 60, k = t - p, pressed = k >= 2, hand = k < -4 ? -1 : k < 0 ? (k + 4) / 4 : k < 3 ? 1 : k < 8 ? 1 - (k - 3) / 5 : -1;
  return (
    <g>
      <clipPath id="scrollClip"><rect x={X - 10} y={Y} width={W + 20} height={H + 4} /></clipPath>
      <g clipPath="url(#scrollClip)" style={{filter: SH}}>
        <rect x={X} y={Y} width={W} height={470} fill="#efdcae" stroke={OUT} strokeWidth={5} />
        <text x={X + W / 2} y={Y + 62} textAnchor="middle" fontFamily="Alegreya" fontStyle="italic" fontWeight={700} fontSize={30} fill="#5a2a18">back the channel</text>
        <g opacity={c01((t - 6) / 4)} transform={`translate(${X + W / 2} ${Y + 132})`}><rect x={-120} y={-38} width={240} height={76} rx={38} fill="#e8c070" stroke={OUT} strokeWidth={5} /><text y={15} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={800} fontSize={42} fill="#1a1210">JOIN</text></g>
        <text x={X + W / 2} y={Y + 214} textAnchor="middle" fontFamily="Alegreya" fontStyle="italic" fontWeight={700} fontSize={fitSize('members keep this series going', 'Alegreya', 700, 26, W - 40, 0, true)} fill="#5a2a18" opacity={c01((t - 14) / 6)}>members keep this series going</text>
        <g transform={`translate(${X + W / 2} ${Y + 300}) scale(${pressed && k < 5 ? 0.94 : 1})`}>
          <rect x={-150} y={-38} width={300} height={76} rx={12} fill={pressed ? '#8c8478' : '#cb231e'} stroke={OUT} strokeWidth={5} />
          <text x={pressed ? -14 : 0} y={14} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={800} fontSize={pressed ? 34 : 38} fill="#ffffff">{pressed ? 'SUBSCRIBED' : 'SUBSCRIBE'}</text>
          {pressed && <path d="M 112,12 L 112,-6 C 112,-20 132,-20 132,-6 L 132,12 L 138,16 L 106,16 Z M 116,20 L 128,20" fill="#ffffff" stroke="#ffffff" strokeWidth={2} />}
        </g>
        <text x={X + W / 2} y={Y + 400} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={500} fontSize={fitSize("likes help more than you'd think", 'Alegreya Sans', 500, 26, W - 40)} fill="#3a2010" opacity={c01((t - p) / 6)}>likes help more than you'd think</text>
      </g>
      <rect x={X - 18} y={Y - 16} width={W + 36} height={28} rx={14} fill="#c8a86a" stroke={OUT} strokeWidth={5} />
      <rect x={X - 18} y={Y + H - 12} width={W + 36} height={28} rx={14} fill="#c8a86a" stroke={OUT} strokeWidth={5} />
      {hand >= 0 && <g transform={`translate(${X + W / 2} ${Y + 300 - 170 + 120 * hand})`}><rect x={-22} y={-150} width={44} height={120} rx={10} fill="#8a5a32" stroke={OUT} strokeWidth={5} /><rect x={-80} y={-36} width={160} height={36} rx={6} fill="#6a3a22" stroke={OUT} strokeWidth={5} /></g>}
    </g>
  );
};
export const Choice: React.FC<{t: number; left: number; text: string; f: number}> = ({t, left, text, f}) => {
  const op = Math.min(1, (t + 1) / 6) * fadeOut(t, left, 8), sel = Math.floor(f / 20) % 2;
  return (
    <g opacity={op} transform={`translate(960 540) scale(${pop(t, 0.7)})`}>
      <rect x={-460} y={-220} width={920} height={440} rx={20} fill="#0e0c10" stroke="#e8c070" strokeWidth={5} />
      <text x={0} y={-90} textAnchor="middle" fontFamily="Bitter" fontWeight={900} fontSize={fitSize(text, 'Bitter', 900, 92, 840)} fill="#f8d77e">{text}</text>
      {['YES', 'NO'].map((l, i) => <g key={l} transform={`translate(${i ? 190 : -190} 90)`}><rect x={-150} y={-56} width={300} height={112} rx={14} fill={sel === i ? '#e8c070' : '#2a2630'} stroke={OUT} strokeWidth={4} /><text y={22} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={800} fontSize={58} fill={sel === i ? '#1a1210' : '#e8e0d0'}>{l}</text></g>)}
    </g>
  );
};

// ---- end screen (template end_screen): the storybook again: your closing question and the comments ask on the
// left; "the next life", an empty dashed end-screen slot and a red wax seal on the right; fan-work disclaimer;
// cross-dissolve in 5 f, fade to black over the last 14 f ----
export const EndScreen: React.FC<{t: number; left: number; text: string; ask?: string}> = ({t, left, text, ask}) => {
  const op = c01((t + 1) / 5), blk = c01(1 - left / 14);
  const q = text.split(/(?<=\?)\s+/), askL = wrapLines(ask ?? 'Tell me in the comments.', 30);
  return (
    <g>
      <g opacity={op}>
        <rect x={0} y={0} width={1920} height={1080} fill="#170c06" />
        <Candle t={t} x={170} y={760} />
        <BookPages open={1} y={510}>
          {q.map((l, i) => <text key={i} x={-330} y={-150 + i * 72} textAnchor="middle" fontFamily="Alegreya" fontWeight={800} fontSize={fitSize(l, 'Alegreya', 800, 54, 540)} fill="#2a140a">{l}</text>)}
          <line x1={-450} x2={-210} y1={-150 + q.length * 72 - 24} y2={-150 + q.length * 72 - 24} stroke="#8a6a44" strokeWidth={2} />
          {askL.map((l, i) => <text key={i} x={-330} y={-150 + q.length * 72 + 34 + i * 40} textAnchor="middle" fontFamily="Alegreya" fontStyle="italic" fontWeight={700} fontSize={30} fill="#5a2a18">{l}</text>)}
          <text x={330} y={-238} textAnchor="middle" fontFamily="Alegreya" fontStyle="italic" fontWeight={700} fontSize={32} fill="#5a2a18">the next life</text>
          <rect x={120} y={-196} width={420} height={236} rx={10} fill="none" stroke="#8a6a44" strokeWidth={4} strokeDasharray="16 12" />
          <g transform="translate(330 164)"><circle r={58} fill="#9e1c16" stroke={OUT} strokeWidth={5} /><circle r={44} fill="none" stroke="#c84a3a" strokeWidth={3} /><path d="M -14,-22 L 24,0 L -14,22 Z" fill="#f4e4cc" /></g>
          <text x={330} y={262} textAnchor="middle" fontFamily="Alegreya" fontStyle="italic" fontWeight={700} fontSize={28} fill="#5a2a18">subscribe</text>
        </BookPages>
        <text x={1000} y={910} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={500} fontSize={18} fill="#b8a888">Unofficial fan work. Not affiliated with or endorsed by Rockstar Games or Take-Two Interactive.</text>
      </g>
      <rect x={0} y={0} width={1920} height={1080} fill="#000000" opacity={blk} />
    </g>
  );
};
