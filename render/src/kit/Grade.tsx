// Screen-space cinematic grade and character lighting for the 2.5D scenes (see layers/SPEC.md).
//   <GradeOverlay bg f cam?/>  drawn over the finished 1920x1080 scene (after Stage, FX and dust, before any text):
//                              soft-light tone gradient -> screen shadow tint -> multiply highlight tint ->
//                              (optional colour/saturation cast) -> multiply vignette -> one screen group with the
//                              light blooms, horizon glow and a slow f-driven light leak. ~6 blended full-frame rects.
//   rimFilterDefs(bg)          <defs> with two cheap SVG rim-light filters (key light from the left / right);
//   rimFilter(bg, x)           -> 'url(#...)' for a character at world x (or undefined when the look has no rim).
//                              Put it on a <g> that wraps <Character/> inside the slot transform, so the filter's
//                              offsets are in character units and the rim scales with the bust and the camera.
//   <ContactShadow x y w bg?/> soft ellipse under a bust, on the subject plane, drawn before the characters.
//   premiumFilterDefs(bg?)     optional global saturation + per-channel curve filter (apply with PREMIUM_FILTER).
// Everything is a pure function of the background string and the frame; ids are namespaced per background.
import React from 'react';
import type {Cam} from './Parallax';
import {toScreen} from './Parallax';

type Tod = 'day' | 'sunset' | 'dusk' | 'night' | 'grey';
export type BgInfo = {fam: string; tod: Tod; style: 'vice' | 'liberty'; room?: string};
export const parseBg = (bg: string): BgInfo => {
  const p = bg.split(':'), fam = p[0];
  const tod = (v: string | undefined, d: Tod): Tod => (['day', 'sunset', 'dusk', 'night', 'grey'].includes(v ?? '') ? (v as Tod) : d);
  const sty = (v: string | undefined) => (v === 'liberty' ? 'liberty' : 'vice') as 'vice' | 'liberty';
  if (fam === 'city' || fam === 'street') return {fam, style: sty(p[1]), tod: tod(p[2], 'day')};
  if (fam === 'room') return {fam, room: p[1], tod: tod(p[2], 'day'), style: sty(p[3])};
  if (fam === 'sea') return {fam, tod: tod(p[1], 'day'), style: 'vice'};
  if (fam === 'bridge') return {fam, tod: 'night', style: 'vice'};
  if (fam === 'mangroves') return {fam, tod: 'sunset', style: 'vice'};
  if (fam === 'penthouse') return {fam: 'room', room: 'penthouse', tod: 'night', style: 'vice'};
  return {fam, tod: 'night', style: 'vice'};   // black, poster, unknown
};
const slug = (bg: string) => bg.replace(/[^a-z0-9]+/gi, '_');

// ---------------------------------------------------------------- looks ----------------------------------------------------------------
type Glow = {x: number; y: number; rx: number; ry: number; c: string; o: number; d?: number};
type Rim = {key: string; kick?: string; lx: number; k1: number; k3: number; w: number};
export type Look = {
  tone?: [string, string, string, number];   // soft-light vertical gradient: top, middle, bottom colour, opacity (#808080 = no change)
  lift?: [string, number];                   // screen: tints the shadows and the black line art (keep it dark)
  gain?: string;                             // multiply: tints the highlights (near-white colour)
  cast?: [string, number, 'saturation' | 'color'];   // non-separable: desaturate (grey + saturation) or unify the hue
  glows: Glow[];                             // screen blooms in world units; d = depth plane they sit on (tracked with cam)
  leak?: [string, string, number];           // slow drifting light leak: two colours, opacity
  vig: [string, number];                     // multiply vignette: edge colour, inner radius (0..1 of the half diagonal)
  rim?: Rim;                                 // character rim light: key colour, optional opposite kicker, key light x
  shadow: string;                            // contact-shadow colour
};

const SUNS: Record<string, [number, number]> = {
  'city:sunset': [700, 600], 'city:dusk': [700, 600], 'city:day': [1600, 160], 'city:night': [1500, 180], 'city:grey': [1500, 180],
  'street:sunset': [800, 560], 'street:dusk': [700, 600], 'street:day': [1600, 160], 'street:night': [1500, 180], 'street:grey': [1500, 180],
  'sea:sunset': [1500, 380], 'sea:dusk': [1500, 380], 'sea:day': [1500, 380], 'sea:night': [1500, 180], 'mangroves:sunset': [1400, 520],
  'bridge:night': [300, 170],
};
const HORIZON: Record<string, [number, number]> = {city: [760, 0.28], street: [700, 0.24], sea: [700, 0.22], bridge: [640, 0.22], mangroves: [700, 0.3]};
// where the main light of an interior comes from (window by day, lamp by night), world units on the back wall
const ROOM_KEY: Record<string, [number, number]> = {
  office: [420, 200], apartment: [380, 220], station: [480, 160], cell: [1500, 160], motel: [1500, 260], hospital: [960, 80], store: [960, 80],
  coffee: [400, 220], bank: [960, 120], party: [960, 200], houseboat: [1450, 260], penthouse: [1460, 300], bar: [1400, 220],
};

const exterior = (i: BgInfo): Look => {
  const sun = SUNS[`${i.fam}:${i.tod}`] ?? [1500, 200], [hy, hd] = HORIZON[i.fam] ?? [740, 0.28];
  switch (i.tod) {
    case 'sunset': return {
      tone: ['#ffa468', '#e6a090', i.fam === 'mangroves' ? '#3d8476' : '#3e7c92', 0.36], lift: ['#0e3046', 0.42], gain: '#fff0dc',
      glows: [{x: sun[0], y: sun[1], rx: 1180, ry: 860, c: '#ffac62', o: 0.34, d: 0.16}, {x: sun[0], y: hy, rx: 1500, ry: 240, c: '#ff8a5a', o: 0.16, d: hd}],
      leak: ['#ff9440', '#ff4f86', 0.13], vig: ['#9a6876', 0.48],
      rim: {key: '#ffb46a', kick: '#6ac8e8', lx: sun[0], k1: 1.45, k3: 0.12, w: 20}, shadow: '#2a0e1a',
    };
    case 'dusk': return {
      tone: ['#8a6ad0', '#c08aa0', '#4a5a9a', 0.34], lift: ['#140c40', 0.45], gain: '#fff0ee',
      glows: [{x: sun[0], y: sun[1], rx: 1200, ry: 700, c: '#ff7aa0', o: 0.28, d: 0.16}, {x: 960, y: hy, rx: 1700, ry: 260, c: '#ff8a7a', o: 0.16, d: hd}],
      leak: ['#ff6aa0', '#a070ff', 0.11], vig: ['#6a5080', 0.46],
      rim: {key: '#ff8ab8', kick: '#7ab0ff', lx: sun[0], k1: 1.4, k3: 0.12, w: 20}, shadow: '#140824',
    };
    case 'night': return {
      tone: ['#3a48aa', '#7458aa', '#c4509c', 0.34], lift: ['#0c1040', 0.42],
      glows: [{x: 540, y: hy, rx: 1150, ry: 300, c: '#ff3fa0', o: 0.26, d: hd}, {x: 1480, y: hy - 20, rx: 950, ry: 260, c: '#36d6ff', o: 0.2, d: hd}],
      leak: ['#ff3f9a', '#3fc8ff', 0.1], vig: ['#4a4a82', 0.45],
      rim: {key: '#ff58b8', kick: '#52d8ff', lx: 540, k1: 1.5, k3: 0.14, w: 20}, shadow: '#0a0624',
    };
    case 'grey': return {
      tone: ['#b8c8d8', '#8a8e94', '#5a6470', 0.26], lift: ['#0a1824', 0.38], gain: '#eef2f6', cast: ['#808080', 0.3, 'saturation'],
      glows: [{x: 960, y: -60, rx: 1500, ry: 420, c: '#e8eef4', o: 0.14, d: 0.1}],
      leak: ['#c8d8e8', '#e8e8f0', 0.05], vig: ['#646c76', 0.46],
      rim: {key: '#e8f0f8', lx: 960, k1: 0.8, k3: 0.08, w: 18}, shadow: '#0c1014',
    };
    default: return {   // day
      tone: ['#9ad2ff', '#8a8a86', '#ffd6a0', 0.22], lift: ['#0c2236', 0.22], gain: '#fffaf0',
      glows: [{x: sun[0], y: sun[1], rx: 1050, ry: 800, c: '#fff2d0', o: 0.3, d: 0.16}],
      leak: ['#ffe0b0', '#ffd4e0', 0.07], vig: ['#b8a8a6', 0.55],
      rim: {key: '#f2faff', lx: sun[0], k1: 0.9, k3: 0.1, w: 18}, shadow: '#20140a',
    };
  }
};

const interior = (i: BgInfo): Look => {
  const r = i.room ?? 'apartment', [kx, ky] = ROOM_KEY[r] ?? [420, 200];
  if (i.tod === 'night') {
    if (r === 'party' || r === 'bar') return {
      tone: ['#5a3ac0', '#a050b0', '#ff50a0', 0.34], lift: ['#14083a', 0.45],
      glows: [{x: 300, y: 260, rx: 900, ry: 700, c: '#ff3fa8', o: 0.24}, {x: 1650, y: 220, rx: 900, ry: 700, c: '#3fd0ff', o: 0.2}],
      leak: ['#ff3fa0', '#40d0ff', 0.13], vig: ['#4a3060', 0.42],
      rim: {key: '#ff5ab8', kick: '#50d8ff', lx: 300, k1: 1.5, k3: 0.14, w: 20}, shadow: '#0c0418',
    };
    if (r === 'hospital' || r === 'station' || r === 'store' || r === 'bank') return {   // fluorescent
      tone: ['#b8f8e0', '#90a8a0', '#40607a', 0.26], lift: ['#04242a', 0.42], gain: '#f0fff6',
      glows: [{x: kx, y: ky - 120, rx: 1300, ry: 460, c: '#d8fff4', o: 0.2}],
      leak: ['#a0ffe0', '#80c0ff', 0.05], vig: ['#5a7070', 0.45],
      rim: {key: '#d8fff0', lx: kx, k1: 1.0, k3: 0.1, w: 18}, shadow: '#061412',
    };
    if (r === 'cell') return {   // moonlight through bars
      tone: ['#a0b8ff', '#8890a8', '#2a3050', 0.3], lift: ['#060c30', 0.45], gain: '#e8eeff',
      glows: [{x: kx, y: ky, rx: 900, ry: 700, c: '#c8d8ff', o: 0.2}],
      leak: ['#8aa8ff', '#b0c0ff', 0.05], vig: ['#4a5070', 0.44],
      rim: {key: '#c8d8ff', lx: kx, k1: 1.2, k3: 0.12, w: 20}, shadow: '#04061a',
    };
    return {   // tungsten: amber key, blue night fill (motel, apartment, office, coffee, houseboat, penthouse)
      tone: ['#ffb46a', '#c89a80', '#3a4c8c', 0.3], lift: ['#0a1236', 0.42], gain: '#ffe8cc',
      glows: [{x: kx, y: ky, rx: 950, ry: 760, c: '#ffb060', o: 0.26}],
      leak: r === 'motel' ? ['#ff4fa0', '#ffa050', 0.12] : ['#ff9a40', '#ff6a50', 0.1], vig: ['#7a5a50', 0.42],
      rim: {key: '#ffc078', kick: '#6a9aff', lx: kx, k1: 1.4, k3: 0.12, w: 20}, shadow: '#1c0e06',
    };
  }
  if (i.tod === 'sunset' || i.tod === 'dusk') return {
    tone: ['#ffb070', '#d8a088', '#46708a', 0.32], lift: ['#0e2a40', 0.36], gain: '#fff0dc',
    glows: [{x: kx, y: ky + 80, rx: 1100, ry: 800, c: '#ffae62', o: 0.3}],
    leak: ['#ff9440', '#ff6a70', 0.12], vig: ['#8a6470', 0.46],
    rim: {key: '#ffb46a', lx: kx, k1: 1.4, k3: 0.12, w: 20}, shadow: '#240e12',
  };
  const cool = r === 'cell' || r === 'hospital' || r === 'station';
  return {   // daylight through the window
    tone: [cool ? '#e8f4ff' : '#ffe8c0', '#8a8a86', '#7a9ab8', 0.24], lift: ['#0a1c30', 0.26], gain: cool ? '#f6faff' : '#fff8ec',
    glows: [{x: kx, y: ky, rx: 1050, ry: 800, c: cool ? '#f0f8ff' : '#fff0d0', o: 0.26}],
    leak: ['#ffe2b0', '#fff0d8', 0.07], vig: ['#a8968c', 0.5],
    rim: {key: cool ? '#f0f8ff' : '#fff6e6', lx: kx, k1: 0.95, k3: 0.1, w: 18}, shadow: '#1e140c',
  };
};

export const lookFor = (bg: string): Look => {
  const i = parseBg(bg);
  if (i.fam === 'black') return {
    glows: [{x: 960, y: -80, rx: 900, ry: 700, c: '#ffcf96', o: 0.1, d: 0.35}], leak: ['#ff9a50', '#ff7040', 0.06], vig: ['#4a3c34', 0.4],
    rim: {key: '#ffd8a8', lx: 960, k1: 1.2, k3: 0.12, w: 18}, shadow: '#000000',
  };
  if (i.fam === 'poster') return {
    tone: ['#ffc890', '#a08870', '#4a2a1a', 0.22], lift: ['#1a0c04', 0.3], gain: '#fff2e0',
    glows: [{x: 800, y: 340, rx: 1000, ry: 800, c: '#ffd8a0', o: 0.12, d: 0.9}], leak: ['#ffa050', '#ff7050', 0.09], vig: ['#7a5a48', 0.45],
    shadow: '#1a0c04',
  };
  const L = i.fam === 'room' ? interior(i) : exterior(i);
  if (i.style === 'liberty' && i.tod !== 'grey') {   // Liberty City: cooler, greyer version of the same light
    return {...L, cast: ['#808080', 0.22, 'saturation'], lift: ['#0a1a2a', L.lift?.[1] ?? 0.3], gain: i.tod === 'night' ? L.gain : '#f2f4f8'};
  }
  return L;
};

// ---------------------------------------------------------------- the overlay ----------------------------------------------------------------
const W = 1920, H = 1080;
const full = {x: 0, y: 0, width: W, height: H};
export const GradeOverlay: React.FC<{bg: string; f: number; cam?: Cam; strength?: number; vignette?: number; leak?: boolean}> = ({bg, f, cam, strength = 1, vignette = 1, leak = true}) => {
  const L = lookFor(bg), id = `gr_${slug(bg)}`, s = strength;
  const T = 2 * Math.PI;
  // light leak: two big soft blobs drifting slowly around opposite corners (periods 9-16 s), breathing opacity
  const lk = L.leak && leak ? [
    {x: -120 + 240 * Math.sin((T * f) / 330), y: 110 + 90 * Math.sin((T * f) / 470 + 1.3), rx: 820, ry: 600, c: L.leak[0], o: L.leak[2] * (0.72 + 0.28 * Math.sin((T * f) / 260))},
    {x: 2040 + 200 * Math.sin((T * f) / 410 + 2), y: 930 + 110 * Math.sin((T * f) / 290), rx: 760, ry: 560, c: L.leak[1], o: L.leak[2] * 0.8 * (0.65 + 0.35 * Math.sin((T * f) / 350 + 1))},
  ] : [];
  const pos = (g: Glow) => (cam ? toScreen(cam, g.x, g.y, g.d ?? 0.6) : [g.x, g.y]);
  const glows = [...L.glows.map((g) => { const [x, y] = pos(g); const zd = cam ? 1 + (cam.z - 1) * (g.d ?? 0.6) : 1; return {...g, x, y, rx: g.rx * zd, ry: g.ry * zd}; }), ...lk];
  return (
    <g pointerEvents="none">
      <defs>
        {L.tone && <linearGradient id={`${id}_tone`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={L.tone[0]} /><stop offset="0.5" stopColor={L.tone[1]} /><stop offset="1" stopColor={L.tone[2]} /></linearGradient>}
        <radialGradient id={`${id}_vig`} cx="0.5" cy="0.47" r="0.76"><stop offset="0" stopColor="#ffffff" /><stop offset={L.vig[1]} stopColor="#ffffff" /><stop offset={(L.vig[1] + 1) / 2} stopColor={mix('#ffffff', L.vig[0], 0.42)} /><stop offset="1" stopColor={L.vig[0]} /></radialGradient>
        {glows.map((g, k) => <radialGradient key={k} id={`${id}_g${k}`}><stop offset="0" stopColor={g.c} stopOpacity={1} /><stop offset="0.38" stopColor={g.c} stopOpacity={0.45} /><stop offset="1" stopColor={g.c} stopOpacity={0} /></radialGradient>)}
      </defs>
      {L.tone && <rect {...full} fill={`url(#${id}_tone)`} opacity={L.tone[3] * s} style={{mixBlendMode: 'soft-light'}} />}
      {L.lift && <rect {...full} fill={L.lift[0]} opacity={L.lift[1] * s} style={{mixBlendMode: 'screen'}} />}
      {L.gain && <rect {...full} fill={L.gain} opacity={s} style={{mixBlendMode: 'multiply'}} />}
      {L.cast && <rect {...full} fill={L.cast[0]} opacity={L.cast[1] * s} style={{mixBlendMode: L.cast[2]}} />}
      {vignette > 0 && <rect {...full} fill={`url(#${id}_vig)`} opacity={Math.min(1, vignette)} style={{mixBlendMode: 'multiply'}} />}
      {glows.length > 0 && <g style={{mixBlendMode: 'screen'}}>{glows.map((g, k) => <ellipse key={k} cx={g.x} cy={g.y} rx={g.rx} ry={g.ry} fill={`url(#${id}_g${k})`} opacity={g.o * s} />)}</g>}
    </g>
  );
};

// hex colour mix (a -> b by t)
function mix(a: string, b: string, t: number) {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const rgb01 = (h: string) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3));

// ---------------------------------------------------------------- character lighting ----------------------------------------------------------------
// Rim light from SourceAlpha only (no blur, no turbulence): band = silhouette minus itself shifted away from the light
// (an edge band on the lit side, ~w character units thick, falling off naturally on edges that turn away), coloured with
// a colour matrix, then added as  out = src + k1 * src * rim + k3 * rim  (light x albedo, so the black line art stays
// dark), and clipped back to the silhouette. Dual looks add a kicker of the opposite colour on the other side.
const rimDir = (side: 'L' | 'R', w: number, up = 0.42) => { const n = Math.hypot(1, up); const ux = side === 'L' ? -1 : 1; return [(-ux * w) / n, (up * w) / n]; };
export const rimFilterId = (bg: string, side: 'L' | 'R') => `gr_rim_${slug(bg)}_${side}`;
export const rimFilterDefs = (bg: string, strength = 1): React.ReactElement => {
  const r = lookFor(bg).rim;
  if (!r) return <defs />;
  const band = (c: string, dx: number, dy: number, k: string) => [
    <feOffset key={`o${k}`} in="SourceAlpha" dx={dx.toFixed(2)} dy={dy.toFixed(2)} result={`o${k}`} />,
    <feComposite key={`b${k}`} in="SourceAlpha" in2={`o${k}`} operator="out" result={`b${k}`} />,
    <feColorMatrix key={`c${k}`} in={`b${k}`} type="matrix" values={`0 0 0 0 ${rgb01(c)[0]}  0 0 0 0 ${rgb01(c)[1]}  0 0 0 0 ${rgb01(c)[2]}  0 0 0 1 0`} result={`c${k}`} />,
  ];
  const one = (side: 'L' | 'R') => {
    const [dx, dy] = rimDir(side, r.w), other = side === 'L' ? 'R' : 'L';
    const [kx, ky] = rimDir(other, r.w * 0.75, 0.2);
    return (
      <filter key={side} id={rimFilterId(bg, side)} x="-4%" y="-4%" width="108%" height="108%" colorInterpolationFilters="sRGB">
        {band(r.key, dx, dy, 'a')}
        {r.kick && band(r.kick, kx, ky, 'k')}
        {r.kick && <feComposite in="ca" in2="ck" operator="arithmetic" k1={0} k2={1} k3={0.8} k4={0} result="ca2" />}
        <feComposite in="SourceGraphic" in2={r.kick ? 'ca2' : 'ca'} operator="arithmetic" k1={(r.k1 * strength).toFixed(3)} k2={1} k3={(r.k3 * strength).toFixed(3)} k4={0} result="lit" />
        <feComposite in="lit" in2="SourceAlpha" operator="in" />
      </filter>
    );
  };
  return <defs>{one('L')}{one('R')}</defs>;
};
// which filter a character at world x gets: the key light's side relative to the character
export const rimFilter = (bg: string, x: number): string | undefined => {
  const r = lookFor(bg).rim; if (!r) return undefined;
  return `url(#${rimFilterId(bg, r.lx < x ? 'L' : 'R')})`;
};

// soft contact shadow grounding a bust: (x, y) = bottom centre of the bust on the subject plane, w = bust width
export const ContactShadow: React.FC<{x: number; y: number; w: number; bg?: string; opacity?: number}> = ({x, y, w, bg, opacity = 1}) => {
  const c = bg ? lookFor(bg).shadow : '#1a0c04', id = `gr_cs_${c.slice(1)}`;
  return (
    <g pointerEvents="none">
      <radialGradient id={id}><stop offset="0" stopColor={c} stopOpacity={0.62} /><stop offset="0.45" stopColor={c} stopOpacity={0.34} /><stop offset="1" stopColor={c} stopOpacity={0} /></radialGradient>
      <ellipse cx={x} cy={y} rx={w * 0.72} ry={w * 0.13} fill={`url(#${id})`} opacity={opacity} />
      <ellipse cx={x} cy={y + w * 0.01} rx={w * 0.5} ry={w * 0.06} fill={`url(#${id})`} opacity={opacity * 0.8} />
    </g>
  );
};

// ---------------------------------------------------------------- optional global curve ----------------------------------------------------------------
// Mild saturation + per-channel S-curve (shadows a touch cooler, highlights a touch warmer). Colour-only primitives in
// sRGB, so Chrome runs it as one colour filter on the scene layer. Apply with <g filter={PREMIUM_FILTER}> around the
// scene (not the text). Region is the frame only (userSpaceOnUse 0..1920 x 0..1080 of the root svg).
export const PREMIUM_FILTER = 'url(#gr_premium)';
export const premiumFilterDefs = (sat = 1.08): React.ReactElement => (
  <defs>
    <filter id="gr_premium" filterUnits="userSpaceOnUse" x={0} y={0} width={W} height={H} colorInterpolationFilters="sRGB">
      <feColorMatrix type="saturate" values={sat.toFixed(3)} />
      <feComponentTransfer>
        <feFuncR type="table" tableValues="0 0.105 0.232 0.368 0.502 0.638 0.772 0.896 1" />
        <feFuncG type="table" tableValues="0 0.11 0.234 0.366 0.5 0.634 0.768 0.892 0.996" />
        <feFuncB type="table" tableValues="0.012 0.122 0.24 0.366 0.496 0.626 0.758 0.884 0.985" />
      </feComponentTransfer>
    </filter>
  </defs>
);
