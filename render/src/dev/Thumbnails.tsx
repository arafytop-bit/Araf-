// Owned by one agent (see kit/layers/SPEC.md). YouTube thumbnails for "What If You Were Born as Lucia Caminos":
// 1280x720, frame 0 / 1 / 2 = three designs. Only the project's own drawn assets: the kit's characters and the
// procedurally generated poster paper / wood wall plates in public/hq.
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, cancelRender, continueRender, delayRender, random, staticFile, useCurrentFrame} from 'remotion';
import {Character, OUT} from '../kit/Character';
import {CAST} from '../kit/cast';
import {fitSize} from '../kit/Elements';
import {useFontsReady} from '../lib/fontsStrict';

type P = Record<string, unknown>;
const str = (v: unknown, d: string) => (typeof v === 'string' ? v : d);

// ---------- id scoping: Character uses fixed ids (faceClip, eye{side}{x}); two characters with different jaws or
// expressions in one document would share the first one's clip shapes, so each character gets its own id prefix ----
const Scoped: React.FC<{uid: string; children: React.ReactNode}> = ({uid, children}) => {
  const ref = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    const g = ref.current; if (!g) return;
    const map = new Map<string, string>();
    g.querySelectorAll('[id]').forEach((el) => { if (!el.id.startsWith(uid + '-')) { const nid = `${uid}-${el.id}`; map.set(el.id, nid); el.id = nid; } });
    if (!map.size) return;
    g.querySelectorAll('*').forEach((el) => {
      for (const a of ['clip-path', 'filter', 'mask', 'fill']) {
        const m = el.getAttribute(a)?.match(/^url\(#(.+)\)$/);
        if (m && map.has(m[1])) el.setAttribute(a, `url(#${map.get(m[1])})`);
      }
    });
  });
  return <g ref={ref}>{children}</g>;
};
const Who: React.FC<{uid: string; id: string; x: number; y: number; s: number; expr: string; pose?: string; flip?: boolean}> = ({uid, id, x, y, s, expr, pose = 'down', flip}) => (
  <Scoped uid={uid}><g transform={`translate(${x} ${y}) scale(${s})`}><Character lk={CAST[id]} expr={expr} pose={pose} flip={flip} /></g></Scoped>
);

// ---------- bitmaps (held until the <image> itself has loaded, so no frame is captured without them) ----------
const Bitmap: React.FC<{href: string; x: number; y: number; w: number; h: number; style?: React.CSSProperties}> = ({href, x, y, w, h, style}) => {
  const [handle] = useState(() => delayRender('thumb bitmap ' + href));
  useEffect(() => { const t = setTimeout(() => cancelRender(new Error('bitmap timeout: ' + href)), 60000); return () => clearTimeout(t); }, []);
  return <image href={staticFile(href)} x={x} y={y} width={w} height={h} preserveAspectRatio="none" style={style}
    onLoad={() => continueRender(handle)} onError={() => cancelRender(new Error('bitmap failed: ' + href))} />;
};

// ---------- shared graphic vocabulary ----------
// big thumbnail words: flat fill, heavy warm-black outline, hard offset shadow (printed-sticker look)
const Words: React.FC<{text: string; x: number; y: number; size: number; fill: string; maxW?: number; family?: string; weight?: number; ls?: number;
  anchor?: 'start' | 'middle' | 'end'; rot?: number; sw?: number; ring?: string}> = ({text, x, y, size, fill, maxW, family = 'Patua One', weight = 400, ls = 0.02, anchor = 'middle', rot = 0, sw, ring}) => {
  const fs = maxW ? fitSize(text, family, weight, size, maxW, ls) : size;
  const w = sw ?? fs * 0.15;
  const t = {x: 0, y: 0, textAnchor: anchor, fontFamily: family, fontWeight: weight, fontSize: fs, letterSpacing: `${ls}em`, strokeLinejoin: 'round' as const};
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <text {...t} dx={fs * 0.03} dy={fs * 0.075} fill={OUT} stroke={OUT} strokeWidth={w}>{text}</text>
      {ring && <text {...t} fill="none" stroke={ring} strokeWidth={w * 2.1}>{text}</text>}
      {ring && <text {...t} fill="none" stroke={OUT} strokeWidth={w * 2.1 + 6} style={{display: 'none'}}>{text}</text>}
      <text {...t} fill={fill} stroke={OUT} strokeWidth={w} paintOrder="stroke">{text}</text>
    </g>
  );
};
const STAR = 'M 0,-34 L 10,-11 L 34,-10 L 15,6 L 21,32 L 0,18 L -21,32 L -15,6 L -34,-10 L -10,-11 Z';
// GTA-style wanted level: white stars, warm-black outline, soft glow
const WantedRow: React.FC<{x: number; y: number; n?: number; s?: number; gap?: number; glow?: string}> = ({x, y, n = 5, s = 1, gap = 80, glow = '#ffffff'}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {Array.from({length: n}).map((_, i) => <path key={'g' + i} d={STAR} transform={`translate(${i * gap} 0) scale(1.35)`} fill={glow} opacity={0.22} style={{filter: 'blur(9px)'}} />)}
    {Array.from({length: n}).map((_, i) => <path key={i} d={STAR} transform={`translate(${i * gap} 0)`} fill="#fbf7ee" stroke={OUT} strokeWidth={6} strokeLinejoin="round" />)}
  </g>
);
// filters: outer halo (sticker outline + glow) and a two-sided inner rim light
const Halo: React.FC<{id: string; color: string; r: number; blur: number; glowOp?: number; glow?: string}> = ({id, color, r, blur, glowOp = 0.9, glow}) => (
  <filter id={id} x="-25%" y="-25%" width="150%" height="150%" colorInterpolationFilters="sRGB">
    <feMorphology in="SourceAlpha" operator="dilate" radius={r} result="dil" />
    <feFlood floodColor={color} result="c1" /><feComposite in="c1" in2="dil" operator="in" result="ring" />
    <feFlood floodColor={glow ?? color} result="c2" /><feComposite in="c2" in2="dil" operator="in" result="ring2" />
    <feGaussianBlur in="ring2" stdDeviation={blur} result="gb" />
    <feComponentTransfer in="gb" result="gl"><feFuncA type="linear" slope={glowOp} /></feComponentTransfer>
    <feMerge><feMergeNode in="gl" /><feMergeNode in="ring" /><feMergeNode in="SourceGraphic" /></feMerge>
  </filter>
);
const Rim: React.FC<{id: string; left?: string; right?: string; w: number; inset: number; op?: number}> = ({id, left, right, w, inset, op = 0.9}) => (
  <filter id={id} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
    <feMorphology in="SourceAlpha" operator="erode" radius={inset} result="in" />
    {left && <g><feOffset in="in" dx={w} dy={w * 0.25} result="oL" /><feComposite in="in" in2="oL" operator="out" result="bL" /><feGaussianBlur in="bL" stdDeviation={1.2} result="bLb" />
      <feFlood floodColor={left} floodOpacity={op} /><feComposite in2="bLb" operator="in" result="rL" /></g>}
    {right && <g><feOffset in="in" dx={-w} dy={w * 0.25} result="oR" /><feComposite in="in" in2="oR" operator="out" result="bR" /><feGaussianBlur in="bR" stdDeviation={1.2} result="bRb" />
      <feFlood floodColor={right} floodOpacity={op} /><feComposite in2="bRb" operator="in" result="rR" /></g>}
    <feMerge><feMergeNode in="SourceGraphic" />{left && <feMergeNode in="rL" />}{right && <feMergeNode in="rR" />}</feMerge>
  </filter>
);
const Vignette: React.FC<{id: string; op?: number; r?: number; cx?: number; cy?: number}> = ({id, op = 0.6, r = 0.75, cx = 0.5, cy = 0.5}) => (
  <g><radialGradient id={id} cx={cx} cy={cy} r={r}><stop offset="0.5" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#0a0302" stopOpacity={op} /></radialGradient>
    <rect x={0} y={0} width={1280} height={720} fill={`url(#${id})`} /></g>
);
const Specks: React.FC<{seed: string; n: number; x0: number; x1: number; y0: number; y1: number; color?: string}> = ({seed, n, x0, x1, y0, y1, color = '#ffe8c0'}) => (
  <g style={{mixBlendMode: 'screen'}}>{Array.from({length: n}).map((_, i) => {
    const x = x0 + random(`${seed}x${i}`) * (x1 - x0), y = y0 + random(`${seed}y${i}`) * (y1 - y0), r = 2 + random(`${seed}r${i}`) * 4;
    return <g key={i}><circle cx={x} cy={y} r={r * 2.6} fill={color} opacity={0.12} /><circle cx={x} cy={y} r={r * 0.7} fill="#fffaf0" opacity={0.75} /></g>;
  })}</g>
);
// anger mark (the reference thumbnail's "vein" symbol): four red brackets around a centre
const Anger: React.FC<{x: number; y: number; s?: number; rot?: number}> = ({x, y, s = 1, rot = 0}) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    {[0, 90, 180, 270].map((a) => <g key={a} transform={`rotate(${a})`}>
      <path d="M 9,-34 Q 9,-9 34,-9" fill="none" stroke={OUT} strokeWidth={20} strokeLinecap="round" />
      <path d="M 9,-34 Q 9,-9 34,-9" fill="none" stroke="#e8302a" strokeWidth={11} strokeLinecap="round" />
    </g>)}
  </g>
);
// a flat building silhouette strip (few lit windows) for skylines behind the characters
const Silhouette: React.FC<{seed: string; x0: number; x1: number; base: number; hMin: number; hMax: number; fill: string; lit: string[]; litP?: number; deco?: boolean; tower?: boolean}> = ({seed, x0, x1, base, hMin, hMax, fill, lit, litP = 0.3, deco, tower}) => {
  const els: React.ReactNode[] = []; let x = x0, i = 0;
  while (x < x1) {
    const w = 60 + random(`${seed}w${i}`) * 90, h = hMin + random(`${seed}h${i}`) * (hMax - hMin), top = base - h;
    els.push(<rect key={'b' + i} x={x} y={top} width={w} height={h + 400} fill={fill} stroke={OUT} strokeWidth={2.5} />);
    if (deco && random(`${seed}d${i}`) > 0.5) els.push(<path key={'d' + i} d={`M ${x + 8},${top} L ${x + w / 2},${top - 26} L ${x + w - 8},${top} Z`} fill={fill} stroke={OUT} strokeWidth={2.5} />);
    if (tower && random(`${seed}t${i}`) > 0.62) els.push(<g key={'t' + i}><rect x={x + w * 0.3} y={top - 40} width={28} height={30} fill={fill} stroke={OUT} strokeWidth={2.5} /><path d={`M ${x + w * 0.3 - 3},${top - 40} L ${x + w * 0.3 + 14},${top - 56} L ${x + w * 0.3 + 31},${top - 40} Z`} fill={fill} stroke={OUT} strokeWidth={2.5} /></g>);
    for (let r = 0; r < Math.floor(h / 26); r++) for (let c = 0; c < Math.floor((w - 12) / 18); c++)
      if (random(`${seed}l${i}_${r}_${c}`) < litP) els.push(<rect key={`w${i}_${r}_${c}`} x={x + 9 + c * 18} y={top + 12 + r * 26} width={9} height={13} fill={lit[(r + c + i) % lit.length]} opacity={0.85} />);
    x += w + 4 + random(`${seed}g${i}`) * 16; i++;
  }
  return <g>{els}</g>;
};
const PalmSil: React.FC<{x: number; y: number; s?: number; lean?: number; fill: string}> = ({x, y, s = 1, lean = 1, fill}) => (
  <g transform={`translate(${x} ${y}) scale(${s * lean} ${s})`}>
    <path d="M -14,0 C -10,-120 10,-240 60,-360 L 78,-352 C 34,-236 18,-120 14,0 Z" fill={fill} stroke={OUT} strokeWidth={4} strokeLinejoin="round" />
    {[[0, -1], [40, -0.6], [80, 0.1], [-60, -0.4], [-110, 0.2], [130, 0.5], [-160, 0.6]].map(([a, c], i) => (
      <path key={i} transform={`translate(66 -356) rotate(${a})`} d={`M 0,0 C 60,-40 140,-30 200,${30 + c * 30} C 140,0 70,10 0,0 Z`} fill={fill} stroke={OUT} strokeWidth={4} strokeLinejoin="round" />
    ))}
  </g>
);

// =====================================================================================================
// 1. SPLIT (the format's own thumbnail grammar): "AGE 6" kid in grey Liberty City | "MOST WANTED" at a
//    Vice City sunset. Cold vs hot halves, two faces, the adult one dominant.
// =====================================================================================================
const ThumbSplit: React.FC<{p: P}> = ({p}) => {
  const kidE = str(p.kid, 'angry'), adultE = str(p.adult, 'smirk');
  const t0 = 556, t1 = 498;                                  // divider x at the top / bottom
  const L = `M -20,-20 L ${t0},-20 L ${t1},740 L -20,740 Z`, R = `M ${t0},-20 L 1300,-20 L 1300,740 L ${t1},740 Z`;
  const sun = [742, 548];
  return (
    <g>
      <defs>
        <clipPath id="s1L"><path d={L} /></clipPath><clipPath id="s1R"><path d={R} /></clipPath>
        <linearGradient id="s1sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#170a36" /><stop offset="0.3" stopColor="#4c1764" /><stop offset="0.55" stopColor="#b8306e" /><stop offset="0.72" stopColor="#ff6a56" /><stop offset="0.84" stopColor="#ffab55" /><stop offset="1" stopColor="#ffd47a" />
        </linearGradient>
        <radialGradient id="s1sun"><stop offset="0" stopColor="#fff6d8" stopOpacity="1" /><stop offset="0.25" stopColor="#ffd890" stopOpacity="0.85" /><stop offset="1" stopColor="#ff7a50" stopOpacity="0" /></radialGradient>
        <linearGradient id="s1wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#243150" /><stop offset="1" stopColor="#3c4d74" /></linearGradient>
        <radialGradient id="s1pool" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#ffe2a8" stopOpacity="0.55" /><stop offset="1" stopColor="#ffd890" stopOpacity="0" /></radialGradient>
        <linearGradient id="s1win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8a96a8" /><stop offset="1" stopColor="#c4cad2" /></linearGradient>
        <Halo id="s1haloA" color="#ffe6a6" r={5} blur={16} glow="#ffb46a" glowOp={0.95} />
        <Halo id="s1haloK" color="#cfe4ff" r={4} blur={12} glow="#9ac4ff" glowOp={0.7} />
      </defs>
      {/* ---- right: Vice City sunset ---- */}
      <g clipPath="url(#s1R)">
        <rect x={400} y={-20} width={900} height={760} fill="url(#s1sky)" />
        {[96, 112, 128, 150, 70, 54, 34].map((a, i) => { const r0 = 120, r1 = 1300, w = 2.6 + (i % 3); const pt = (ang: number, r: number) => `${sun[0] + r * Math.cos(ang * Math.PI / 180)},${sun[1] - r * Math.sin(ang * Math.PI / 180)}`;
          return <path key={i} d={`M ${pt(a - 0.8, r0)} L ${pt(a - w, r1)} L ${pt(a + w, r1)} L ${pt(a + 0.8, r0)} Z`} fill="#ffe8c0" opacity={0.13} />; })}
        <circle cx={sun[0]} cy={sun[1]} r={360} fill="url(#s1sun)" style={{mixBlendMode: 'screen'}} />
        <circle cx={sun[0]} cy={sun[1]} r={92} fill="#fff1c8" />
        <Silhouette seed="s1far" x0={480} x1={1300} base={600} hMin={60} hMax={190} fill="#7a2a6a" lit={['#ffd0e0', '#ffe2a0']} litP={0.12} deco />
        <rect x={400} y={590} width={900} height={150} fill="#5a1c58" />
        <PalmSil x={1236} y={720} s={1.05} lean={-1} fill="#2a0c30" />
        <PalmSil x={600} y={760} s={0.8} fill="#3a1240" />
        <Specks seed="s1sp" n={14} x0={560} x1={1280} y0={40} y1={600} />
        <g filter="url(#s1haloA)"><Who uid="s1a" id="lucia" x={905} y={392} s={1.36} expr={adultE} pose="down" /></g>
      </g>
      {/* ---- left: Liberty City, age 6 ---- */}
      <g clipPath="url(#s1L)">
        <rect x={-20} y={-20} width={600} height={760} fill="url(#s1wall)" />
        {Array.from({length: 14}).map((_, i) => <rect key={i} x={i * 44} y={-20} width={5} height={760} fill="#ffffff" opacity={0.05} />)}
        <g><rect x={34} y={196} width={190} height={250} fill="url(#s1win)" stroke={OUT} strokeWidth={6} />
          <Silhouette seed="s1lib" x0={34} x1={224} base={446} hMin={60} hMax={170} fill="#6a5a5e" lit={['#ffe0a0']} litP={0.1} tower />
          <rect x={34} y={196} width={190} height={250} fill="none" stroke={OUT} strokeWidth={8} /><path d="M 129,196 L 129,446 M 34,321 L 224,321" stroke="#d8d2c4" strokeWidth={9} /><path d="M 129,196 L 129,446 M 34,321 L 224,321" stroke={OUT} strokeWidth={2} opacity={0.5} /></g>
        <ellipse cx={300} cy={420} rx={300} ry={300} fill="url(#s1pool)" />
        <rect x={-20} y={640} width={600} height={100} fill="#2a2030" stroke={OUT} strokeWidth={5} />
        <g filter="url(#s1haloK)"><Who uid="s1k" id="luciaKid" x={292} y={448} s={1.02} expr={kidE} pose="fists" /></g>
        <Anger x={432} y={232} s={1.1} rot={10} />
      </g>
      <Vignette id="s1vig" op={0.5} r={0.8} />
      {/* divider */}
      <path d={`M ${t0},-20 L ${t1},740`} stroke={OUT} strokeWidth={20} /><path d={`M ${t0},-20 L ${t1},740`} stroke="#fbf7ee" strokeWidth={11} />
      <Words text="AGE 6" x={268} y={128} size={112} fill="#fbf7ee" maxW={440} />
      <Words text="MOST WANTED" x={915} y={104} size={96} fill="#ff4a26" maxW={650} />
    </g>
  );
};

// =====================================================================================================
// 2. BRIDGE DILEMMA: "JUMP OR STAY?" Night bridge, cops at both ends (red left, blue right), Lucia rim-lit,
//    Jason behind her with his hands up, five stars.
// =====================================================================================================
const ThumbBridge: React.FC<{p: P}> = ({p}) => {
  const e = str(p.lucia, 'determined'), je = str(p.jason, 'sad');
  return (
    <g>
      <defs>
        <linearGradient id="s2sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#04061a" /><stop offset="0.55" stopColor="#141a44" /><stop offset="0.75" stopColor="#2c2458" /><stop offset="1" stopColor="#0a0e26" /></linearGradient>
        <linearGradient id="s2sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#101a3e" /><stop offset="1" stopColor="#04081a" /></linearGradient>
        <radialGradient id="s2red" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#ff1a2a" stopOpacity="0.95" /><stop offset="0.45" stopColor="#d01030" stopOpacity="0.45" /><stop offset="1" stopColor="#800018" stopOpacity="0" /></radialGradient>
        <radialGradient id="s2blue" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#2a6aff" stopOpacity="0.95" /><stop offset="0.45" stopColor="#1a40d8" stopOpacity="0.45" /><stop offset="1" stopColor="#0a1880" stopOpacity="0" /></radialGradient>
        <radialGradient id="s2lb" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#ffffff" stopOpacity="1" /><stop offset="0.2" stopColor="#ffffff" stopOpacity="0.6" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" /></radialGradient>
        <Rim id="s2rim" left="#ff3040" right="#3a86ff" w={15} inset={9} op={0.95} />
        <Halo id="s2halo" color="#0a0410" r={3} blur={22} glow="#b8c8ff" glowOp={0.35} />
      </defs>
      <rect x={-20} y={-20} width={1320} height={760} fill="url(#s2sky)" />
      {Array.from({length: 40}).map((_, i) => <circle key={i} cx={random(`s2st${i}`) * 1280} cy={random(`s2sy${i}`) * 380} r={0.8 + random(`s2sr${i}`) * 1.6} fill="#fff6dc" opacity={0.35 + random(`s2so${i}`) * 0.5} />)}
      <Silhouette seed="s2city" x0={-20} x1={1300} base={548} hMin={50} hMax={210} fill="#1c1840" lit={['#ffd88a', '#ff8ac8', '#8ad8ff']} litP={0.22} deco />
      <rect x={-20} y={540} width={1320} height={200} fill="url(#s2sea)" />
      {Array.from({length: 16}).map((_, i) => { const x = random(`s2wx${i}`) * 1280, y = 560 + random(`s2wy${i}`) * 150; return <rect key={i} x={x} y={y} width={40 + random(`s2ww${i}`) * 90} height={3} fill={x < 640 ? '#ff4a5a' : '#5a8aff'} opacity={0.5} />; })}
      {/* bridge: tower + cables + deck */}
      <g>
        {Array.from({length: 7}).map((_, i) => <path key={i} d={`M 1150,${60 + i * 26} L ${1080 - i * 150},604`} stroke="#3a3c62" strokeWidth={4} />)}
        <rect x={1118} y={-20} width={64} height={640} fill="#2a2c4a" stroke={OUT} strokeWidth={5} /><rect x={1160} y={-20} width={22} height={640} fill={OUT} opacity={0.25} />
        <rect x={1110} y={150} width={80} height={26} fill="#2a2c4a" stroke={OUT} strokeWidth={5} />
        <rect x={-20} y={596} width={1320} height={44} fill="#2a2c48" stroke={OUT} strokeWidth={5} />
        <rect x={-20} y={570} width={1320} height={10} fill="#3a3c5e" stroke={OUT} strokeWidth={3} />
        {Array.from({length: 34}).map((_, i) => <rect key={i} x={i * 40} y={578} width={5} height={20} fill={OUT} opacity={0.6} />)}
      </g>
      {/* police light bars at both ends of the deck */}
      {[[70, '#ff2a3a'], [1220, '#3a7aff'], [150, '#3a7aff'], [1150, '#ff2a3a']].map(([x, c], i) => <g key={i}><circle cx={x as number} cy={566} r={60} fill={c as string} opacity={0.55} style={{mixBlendMode: 'screen', filter: 'blur(6px)'}} /><circle cx={x as number} cy={566} r={9} fill="#ffffff" /></g>)}
      <rect x={-20} y={-20} width={1320} height={760} fill="#0c1030" opacity={0.18} />
      <Who uid="s2j" id="jason" x={318} y={486} s={0.74} expr={je} pose="handsup" />
      <rect x={-20} y={-20} width={1320} height={760} fill="#0a0c28" opacity={0.22} />
      <ellipse cx={-80} cy={380} rx={760} ry={640} fill="url(#s2red)" style={{mixBlendMode: 'screen'}} />
      <ellipse cx={1360} cy={380} rx={760} ry={640} fill="url(#s2blue)" style={{mixBlendMode: 'screen'}} />
      <g filter="url(#s2halo)"><g filter="url(#s2rim)"><Who uid="s2l" id="lucia" x={838} y={404} s={1.3} expr={e} pose="down" /></g></g>
      <Vignette id="s2vig" op={0.75} r={0.75} />
      <WantedRow x={886} y={74} s={0.92} gap={80} />
      <Words text="JUMP" x={252} y={158} size={150} fill="#ffd23a" maxW={470} />
      <Words text="OR STAY?" x={262} y={278} size={104} fill="#fbf7ee" maxW={480} />
    </g>
  );
};

// =====================================================================================================
// 3. WANTED POSTER: the film's poster (procedural paper plate, Bitter Black) with Lucia in full colour, and a
//    red-circled "$????" bounty beside it. Wood wall, police washes.
// =====================================================================================================
const ThumbPoster: React.FC<{p: P}> = ({p}) => {
  const e = str(p.poster, 'smirk');
  const ink = '#1d0901';
  return (
    <g>
      <defs>
        <radialGradient id="s3red" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#ff1a2a" stopOpacity="0.7" /><stop offset="1" stopColor="#800018" stopOpacity="0" /></radialGradient>
        <radialGradient id="s3blue" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#2a6aff" stopOpacity="0.7" /><stop offset="1" stopColor="#0a1880" stopOpacity="0" /></radialGradient>
        <linearGradient id="s3photo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff7a4a" /><stop offset="1" stopColor="#ffc46a" /></linearGradient>
        <clipPath id="s3box"><rect x={-214} y={-206} width={428} height={418} /></clipPath>
      </defs>
      <Bitmap href="hq/wall.png" x={-60} y={-40} w={1400} h={787} />
      <rect x={-20} y={-20} width={1320} height={760} fill="#0a0402" opacity={0.55} />
      <ellipse cx={-60} cy={200} rx={620} ry={560} fill="url(#s3red)" style={{mixBlendMode: 'screen'}} />
      <ellipse cx={1340} cy={260} rx={620} ry={560} fill="url(#s3blue)" style={{mixBlendMode: 'screen'}} />
      <g transform="translate(452 362) rotate(-4)">
        <Bitmap href="hq/paper_main.png" x={-282} y={-400} w={564} h={800} style={{filter: 'drop-shadow(10px 16px 8px rgba(10,2,0,0.85))'}} />
        <rect x={-250} y={-368} width={500} height={760} fill="none" stroke={ink} strokeWidth={3.6} />
        <rect x={-241} y={-359} width={482} height={760} fill="none" stroke={ink} strokeWidth={1.8} />
        <text x={0} y={-252} textAnchor="middle" fontFamily="Bitter" fontWeight={900} fontSize={fitSize('WANTED', 'Bitter', 900, 112, 440, 0.09)} fill={ink} letterSpacing="0.09em">WANTED</text>
        <line x1={-214} x2={214} y1={-228} y2={-228} stroke={ink} strokeWidth={3} />
        <rect x={-214} y={-206} width={428} height={418} fill="url(#s3photo)" />
        <g clipPath="url(#s3box)">
          <circle cx={-120} cy={120} r={150} fill="#fff2c8" opacity={0.6} />
          <Who uid="s3l" id="lucia" x={0} y={-6} s={1.14} expr={e} pose="down" />
        </g>
        <rect x={-214} y={-206} width={428} height={418} fill="none" stroke={ink} strokeWidth={4} />
        <text x={0} y={272} textAnchor="middle" fontFamily="Bitter" fontWeight={900} fontSize={fitSize('LUCIA CAMINOS', 'Bitter', 900, 54, 420, 0.03)} fill={ink} letterSpacing="0.03em">LUCIA CAMINOS</text>
      </g>
      <WantedRow x={830} y={206} s={0.86} gap={84} />
      <g transform="translate(1012 420) rotate(-7)">
        <ellipse cx={0} cy={-6} rx={238} ry={112} fill="none" stroke={OUT} strokeWidth={22} />
        <path d="M -200,-60 C -120,-130 150,-128 228,-40 C 270,20 200,96 40,104 C -120,110 -250,70 -238,-4 C -230,-50 -150,-96 -60,-112" fill="none" stroke="#ff2a1e" strokeWidth={13} strokeLinecap="round" />
      </g>
      <Words text="$????" x={1012} y={466} size={150} fill="#ff3324" family="Bitter" weight={900} maxW={400} ls={0.02} rot={-7} />
      <Vignette id="s3vig" op={0.7} r={0.78} />
    </g>
  );
};

export const Thumbnails: React.FC<P> = (p) => {
  useFontsReady();
  const f = useCurrentFrame();
  const design = typeof p.design === 'number' ? p.design : f;
  return (
    <AbsoluteFill style={{backgroundColor: '#0b0705'}}>
      <svg viewBox="0 0 1280 720" width="100%" height="100%">
        {design === 0 && <ThumbSplit p={p} />}
        {design === 1 && <ThumbBridge p={p} />}
        {design === 2 && <ThumbPoster p={p} />}
      </svg>
    </AbsoluteFill>
  );
};
