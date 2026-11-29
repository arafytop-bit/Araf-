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
// A glow is a tight core on the light source (radius r, y squash sy) plus an optional faint wide halo: big screen
// blooms over the whole frame read as haze and flatten the cartoon, so light stays on the source.
type Glow = {x: number; y: number; r: number; c: string; o: number; d?: number; sy?: number; halo?: number};
type Rim = {key: string; kick?: string; lx: number; k: number; w: number};
export type Look = {
  tone?: [string, string, number];           // soft-light vertical gradient: top (sky / ceiling), bottom (ground / floor), opacity; neutral across the face band
  burn?: [string, number];                   // color-burn with a near-white colour = per-channel black point (cool / teal shadows, more contrast)
  dodge?: [string, number];                  // color-dodge with a near-black colour = per-channel white point (warm / cool highlights)
  lift?: [string, number];                   // screen: a hint of colour in the blacks (keep tiny: it lowers contrast)
  desat?: number;                            // grey + saturation blend, strongest at the top and bottom, ~half across the face band
  glows: Glow[];                             // screen, world units; d = depth plane they sit on (tracked with cam)
  leak?: [string, string, number];           // slow drifting light leak: two colours, opacity
  vig: [string, number, number?, number?];   // multiply vignette: edge colour, inner radius (0..1), centre x, y (0..1, leans toward the key light)
  rim?: Rim;                                 // character rim light: key colour, optional opposite kicker, key light x, strength, band width
  shadow: string;                            // contact-shadow colour
};

const SUNS: Record<string, [number, number]> = {
  'city:sunset': [700, 600], 'city:dusk': [700, 600], 'city:day': [1600, 160], 'city:night': [1500, 180], 'city:grey': [1500, 180],
  'street:sunset': [800, 560], 'street:dusk': [700, 600], 'street:day': [1600, 160], 'street:night': [1500, 180], 'street:grey': [1500, 180],
  'sea:sunset': [1500, 380], 'sea:dusk': [1500, 380], 'sea:day': [1500, 380], 'sea:night': [1500, 180], 'mangroves:sunset': [1400, 520],
  'bridge:night': [300, 170],
};
const HORIZON: Record<string, [number, number]> = {city: [760, 0.28], street: [700, 0.24], sea: [700, 0.22], bridge: [640, 0.22], mangroves: [700, 0.3]};
const lean = (x: number, y: number, k = 0.3): [number, number] => [0.5 + (x / 1920 - 0.5) * k, 0.47 + (y / 1080 - 0.47) * k];
const exterior = (i: BgInfo): Look => {
  const sun = SUNS[`${i.fam}:${i.tod}`] ?? [1500, 200], [hy, hd] = HORIZON[i.fam] ?? [740, 0.28];
  const sunUp = sun[1] < hy - 120;   // sun disc visible above the skyline (sea, mangroves) vs behind it (city, street)
  switch (i.tod) {
    case 'sunset': return {
      tone: ['#ff8070', i.fam === 'mangroves' ? '#2f8a76' : '#2f7a9a', 0.28], burn: ['#eefaff', 0.8], dodge: ['#160a00', 1],
      glows: [...(sunUp ? [{x: sun[0], y: sun[1], r: 260, c: '#ffd080', o: 0.4, d: 0.16, halo: 0.12}] : []), {x: sun[0], y: hy - 30, r: 1250, sy: 0.2, c: '#ff9a5a', o: 0.2, d: hd}],
      leak: ['#ff9440', '#ff4f86', 0.17], vig: ['#946070', 0.46, ...lean(sun[0], sun[1], 0.2)],
      rim: {key: '#ffb468', kick: '#58c8f0', lx: sun[0], k: 0.55, w: 15}, shadow: '#2a0e1a',
    };
    case 'dusk': return {
      tone: ['#7a5ad8', '#40509a', 0.26], burn: ['#f0f2ff', 0.8], dodge: ['#0e0008', 1],
      glows: [...(sunUp ? [{x: sun[0], y: sun[1], r: 260, c: '#ff9ab0', o: 0.32, d: 0.16, halo: 0.1}] : []), {x: 960, y: hy - 30, r: 1400, sy: 0.2, c: '#ff7a8a', o: 0.18, d: hd}],
      leak: ['#ff6aa0', '#a070ff', 0.13], vig: ['#6a5282', 0.46],
      rim: {key: '#ff8ab8', kick: '#7ab0ff', lx: sun[0], k: 0.55, w: 15}, shadow: '#140824',
    };
    case 'night': return {
      tone: ['#2434b8', '#3c3c8a', 0.26], burn: ['#eef2ff', 0.85], dodge: ['#00020a', 1], lift: ['#0c0c40', 0.08],
      glows: [{x: 540, y: hy, r: 1100, sy: 0.26, c: '#ff3fa0', o: 0.26, d: hd}, {x: 1480, y: hy - 20, r: 950, sy: 0.26, c: '#36d6ff', o: 0.2, d: hd},
        ...(i.fam === 'bridge' || i.fam === 'sea' ? [{x: sun[0], y: sun[1], r: 150, c: '#e8f0ff', o: 0.3, d: 0.05, halo: 0.07}] : [])],
      leak: ['#ff3f9a', '#3fc8ff', 0.12], vig: ['#464684', 0.46],
      rim: {key: '#ff5ab8', kick: '#4ad8ff', lx: 540, k: 0.6, w: 15}, shadow: '#0a0624',
    };
    case 'grey': return {
      tone: ['#c0d0e0', '#56606c', 0.22], burn: ['#f0f6fa', 0.8], dodge: ['#00030a', 1], desat: 0.28,
      glows: [{x: 960, y: -80, r: 1500, sy: 0.3, c: '#e8eef4', o: 0.14, d: 0.1}],
      leak: ['#c8d8e8', '#e8e8f0', 0.06], vig: ['#646c76', 0.46],
      rim: {key: '#e8f0f8', lx: 960, k: 0.35, w: 14}, shadow: '#0c1014',
    };
    default: return {   // day
      tone: ['#a0d8ff', '#ffd8a8', 0.22], burn: ['#f6faff', 0.8], dodge: ['#0c0a06', 1],
      glows: [{x: sun[0], y: sun[1], r: 240, c: '#fff4d8', o: 0.36, d: 0.16, halo: 0.12}],
      leak: ['#ffe0b0', '#ffd4e0', 0.09], vig: ['#bcaca8', 0.56, ...lean(sun[0], sun[1], 0.15)],
      rim: {key: '#f6fbff', lx: sun[0], k: 0.38, w: 14}, shadow: '#20140a',
    };
  }
};

// interior key lights in world units (the room plane's transform applied): the window by day (all on the right, with
// the room's light shaft falling down-left), the warm lamp glow by night (Interiors.tsx night glow), the window then
// becoming the cool kicker
const ROOM_WIN: Record<string, [number, number]> = {
  apartment: [1496, 348], office: [1540, 314], motel: [1462, 359], hospital: [1529, 314], coffee: [1507, 371], houseboat: [1460, 348],
  station: [1574, 235], cell: [1500, 160], store: [960, 60], bank: [1340, 200], bar: [1400, 220], party: [960, 200], penthouse: [960, 260],
};
const ROOM_LAMP: Record<string, [number, number]> = {motel: [960, 470], apartment: [905, 360], party: [300, 260], penthouse: [480, 156], hospital: [960, 60], station: [960, 60], store: [960, 60], bank: [960, 80], cell: [1500, 200]};
// visible night light sources that get a tight bloom (room plane d 0.9): the motel bedside lamp, the apartment floor
// lamp, the penthouse pendants
const LAMPS: Record<string, [number, number, number][]> = {motel: [[960, 470, 190]], apartment: [[905, 360, 170]], penthouse: [[480, 156, 80], [1176, 156, 80], [1872, 156, 80]]};
const roomKey = (r: string, tod: Tod): [number, number] => (tod === 'night' ? ROOM_LAMP[r] ?? [480, 420] : ROOM_WIN[r] ?? [1500, 330]);

const interior = (i: BgInfo): Look => {
  const r = i.room ?? 'apartment', [kx, ky] = roomKey(r, i.tod), vc = lean(kx, ky, 0.35);
  if (i.tod === 'night') {
    if (r === 'party' || r === 'bar') return {
      tone: ['#5a36c8', '#5a2a8a', 0.2], burn: ['#f6f2ff', 0.8], lift: ['#140838', 0.05],
      glows: [{x: -20, y: 300, r: 420, sy: 1.3, c: '#ff3fa8', o: 0.22, d: 0.9}, {x: 1940, y: 260, r: 420, sy: 1.3, c: '#3fd0ff', o: 0.18, d: 0.9}],
      leak: ['#ff3fa0', '#40d0ff', 0.14], vig: ['#4a3064', 0.42],
      rim: {key: '#ff5ab8', kick: '#50d8ff', lx: 300, k: 0.6, w: 15}, shadow: '#0c0418',
    };
    if (r === 'hospital' || r === 'station' || r === 'store' || r === 'bank') return {   // fluorescent
      tone: ['#c8f8e8', '#3c5a74', 0.22], burn: ['#eefcf6', 0.8], dodge: ['#00060a', 1],
      glows: [{x: kx, y: ky - 60, r: 1100, sy: 0.25, c: '#e0fff6', o: 0.16}],
      leak: ['#a0ffe0', '#80c0ff', 0.06], vig: ['#566c6c', 0.44, ...vc],
      rim: {key: '#d8fff0', lx: kx, k: 0.4, w: 14}, shadow: '#061412',
    };
    if (r === 'cell') return {   // moonlight through bars
      tone: ['#a0b8ff', '#262c4c', 0.26], burn: ['#eef2ff', 0.85], dodge: ['#00040e', 1],
      glows: [{x: kx, y: ky, r: 300, c: '#c8d8ff', o: 0.2, d: 0.9}],
      leak: ['#8aa8ff', '#b0c0ff', 0.06], vig: ['#464c6c', 0.4, ...vc],
      rim: {key: '#c8d8ff', lx: kx, k: 0.5, w: 15}, shadow: '#04061a',
    };
    return {   // tungsten: amber lamp key, blue night fill, pools of light (motel, apartment, office, coffee, houseboat, penthouse)
      tone: ['#ff9a40', '#26387e', 0.26], burn: ['#eef2ff', 0.85], dodge: ['#0e0600', 1],
      glows: (LAMPS[r] ?? []).map(([x, y, rr]) => ({x, y, r: rr, c: '#ffc070', o: 0.42, d: 0.9})),
      leak: r === 'motel' ? ['#ff4fa0', '#ffa050', 0.14] : ['#ff9a40', '#ff6a50', 0.12], vig: ['#40303a', 0.3, ...vc],
      rim: {key: '#ffc078', kick: '#6a9aff', lx: kx, k: 0.55, w: 15}, shadow: '#1c0e06',
    };
  }
  if (i.tod === 'sunset' || i.tod === 'dusk') return {
    tone: ['#ffa870', '#3c6a8a', 0.24], burn: ['#f0faff', 0.8], dodge: ['#180a00', 1],
    glows: [{x: kx, y: ky, r: 300, c: '#ffbe72', o: 0.22, d: 0.9}],
    leak: ['#ff9440', '#ff6a70', 0.14], vig: ['#86606c', 0.44, ...vc],
    rim: {key: '#ffb46a', lx: kx, k: 0.55, w: 15}, shadow: '#240e12',
  };
  const cool = r === 'cell' || r === 'hospital' || r === 'station';
  return {   // daylight through the window
    tone: [cool ? '#d0e8ff' : '#ffc88a', '#5a80b0', 0.24], burn: ['#f4f8ff', 0.85], dodge: [cool ? '#020406' : '#080502', 1],
    glows: [{x: kx, y: ky, r: 300, c: cool ? '#f0f8ff' : '#fff2d4', o: 0.2, d: 0.9}],
    leak: ['#ffe2b0', '#fff0d8', 0.08], vig: ['#94807a', 0.42, ...vc],
    rim: {key: cool ? '#f0f8ff' : '#fff6e6', lx: kx, k: 0.38, w: 14}, shadow: '#1e140c',
  };
};

export const lookFor = (bg: string): Look => {
  const i = parseBg(bg);
  if (i.fam === 'black') return {
    dodge: ['#0e0600', 1], glows: [{x: 1560, y: -60, r: 700, sy: 0.6, c: '#ffcf96', o: 0.1, d: 0.35}], leak: ['#ff9a50', '#ff7040', 0.07], vig: ['#4a3c34', 0.42, 0.56, 0.44],
    rim: {key: '#ffd8a8', lx: 1500, k: 0.5, w: 15}, shadow: '#000000',
  };
  if (i.fam === 'poster') return {
    tone: ['#ffc890', '#4a2a1a', 0.16], burn: ['#f8f8f4', 0.8], dodge: ['#120800', 1],
    glows: [{x: 800, y: 340, r: 700, sy: 0.8, c: '#ffd8a0', o: 0.08, d: 0.9}], leak: ['#ffa050', '#ff7050', 0.1], vig: ['#7a5a48', 0.46, 0.46, 0.4],
    shadow: '#1a0c04',
  };
  const L = i.fam === 'room' ? interior(i) : exterior(i);
  if (i.style === 'liberty' && i.tod !== 'grey') return {...L, desat: 0.22, dodge: i.tod === 'night' ? L.dodge : ['#00040a', 1]};   // Liberty: greyer, cooler
  return L;
};

// ---------------------------------------------------------------- the overlay ----------------------------------------------------------------
const W = 1920, H = 1080;
const full = {x: 0, y: 0, width: W, height: H};
export const GradeOverlay: React.FC<{bg: string; f: number; cam?: Cam; strength?: number; vignette?: number; leak?: boolean}> = ({bg, f, cam, strength = 1, vignette = 1, leak = true}) => {
  const L = lookFor(bg), id = `gr_${slug(bg)}`, s = strength;
  const T = 2 * Math.PI;
  // light leak: two big soft blobs drifting slowly around opposite corners (periods 9-16 s), breathing opacity
  const lk: Glow[] = L.leak && leak ? [
    {x: -60 + 240 * Math.sin((T * f) / 330), y: 90 + 90 * Math.sin((T * f) / 470 + 1.3), r: 760, sy: 0.74, c: L.leak[0], o: L.leak[2] * (0.72 + 0.28 * Math.sin((T * f) / 260))},
    {x: 1990 + 200 * Math.sin((T * f) / 410 + 2), y: 960 + 110 * Math.sin((T * f) / 290), r: 700, sy: 0.74, c: L.leak[1], o: L.leak[2] * 0.8 * (0.65 + 0.35 * Math.sin((T * f) / 350 + 1))},
  ] : [];
  const place = (g: Glow) => { if (!cam) return g; const d = g.d ?? 0.6, [x, y] = toScreen(cam, g.x, g.y, d); return {...g, x, y, r: g.r * (1 + (cam.z - 1) * d)}; };
  const glows = [...L.glows.map(place), ...lk];
  const [vc, vx, vy] = [L.vig, L.vig[2] ?? 0.5, L.vig[3] ?? 0.47];
  return (
    <g pointerEvents="none">
      <defs>
        {L.tone && <linearGradient id={`${id}_tone`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={L.tone[0]} /><stop offset="0.3" stopColor={mix('#808080', L.tone[0], 0.35)} /><stop offset="0.48" stopColor="#808080" /><stop offset="0.66" stopColor={mix('#808080', L.tone[1], 0.4)} /><stop offset="1" stopColor={L.tone[1]} /></linearGradient>}
        {L.desat && <linearGradient id={`${id}_ds`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#808080" stopOpacity={L.desat} /><stop offset="0.42" stopColor="#808080" stopOpacity={L.desat * 0.4} /><stop offset="1" stopColor="#808080" stopOpacity={L.desat} /></linearGradient>}
        <radialGradient id={`${id}_vig`} cx={vx} cy={vy} r="0.78"><stop offset="0" stopColor="#ffffff" /><stop offset={vc[1]} stopColor="#ffffff" /><stop offset={(vc[1] + 1) / 2} stopColor={mix('#ffffff', vc[0], 0.42)} /><stop offset="1" stopColor={vc[0]} /></radialGradient>
        {glows.map((g, k) => <radialGradient key={k} id={`${id}_g${k}`}><stop offset="0" stopColor={g.c} stopOpacity={1} /><stop offset="0.3" stopColor={g.c} stopOpacity={0.5} /><stop offset="1" stopColor={g.c} stopOpacity={0} /></radialGradient>)}
        <radialGradient id={`${id}_h`}><stop offset="0" stopColor="#ffffff" stopOpacity={1} /><stop offset="1" stopColor="#ffffff" stopOpacity={0} /></radialGradient>
      </defs>
      {L.tone && <rect {...full} fill={`url(#${id}_tone)`} opacity={L.tone[2] * s} style={{mixBlendMode: 'soft-light'}} />}
      {L.burn && <rect {...full} fill={L.burn[0]} opacity={L.burn[1] * s} style={{mixBlendMode: 'color-burn'}} />}
      {L.dodge && <rect {...full} fill={L.dodge[0]} opacity={L.dodge[1] * s} style={{mixBlendMode: 'color-dodge'}} />}
      {L.lift && <rect {...full} fill={L.lift[0]} opacity={L.lift[1] * s} style={{mixBlendMode: 'screen'}} />}
      {L.desat && <rect {...full} fill={`url(#${id}_ds)`} opacity={s} style={{mixBlendMode: 'saturation'}} />}
      {vignette > 0 && <rect {...full} fill={`url(#${id}_vig)`} opacity={Math.min(1, vignette)} style={{mixBlendMode: 'multiply'}} />}
      {glows.length > 0 && <g style={{mixBlendMode: 'screen'}}>{glows.map((g, k) => {
        const sy = g.sy ?? 1;
        return <g key={k}>
          {g.halo ? <ellipse cx={g.x} cy={g.y} rx={g.r * 3.2} ry={g.r * 2.6 * sy} fill={`url(#${id}_g${k})`} opacity={g.halo * s} /> : null}
          <ellipse cx={g.x} cy={g.y} rx={g.r} ry={g.r * sy} fill={`url(#${id}_g${k})`} opacity={g.o * s} />
        </g>;
      })}</g>}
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
// Rim light from SourceAlpha only (no blur, no turbulence, no morphology): band = silhouette minus itself shifted away
// from the light (an edge band on the lit side, ~w character units, thinning out on edges that turn away), filled
// with the light colour, masked by the source's luminance (a steep ramp, so the warm-black line art (lum ~0.05) gets
// nothing and dark hair a little), and added:  out = src + k * rim * mask.  Dual looks add a weaker kicker of a
// second colour on the opposite side.  ~7 primitives (10 for dual), all per-pixel over the character's box only.
const rimDir = (side: 'L' | 'R', w: number, up = 0.35) => { const n = Math.hypot(1, up); const ux = side === 'L' ? -1 : 1; return [(-ux * w) / n, (up * w) / n]; };
export const rimFilterId = (bg: string, side: 'L' | 'R') => `gr_rim_${slug(bg)}_${side}`;
// luminance ramp in alpha: a = 8 * (lum - 0.055)
const LUM_MASK = '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.701 5.722 0.578 0 -0.44';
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
    const [kx, ky] = rimDir(other, r.w * 0.7, 0.15);
    return (
      <filter key={side} id={rimFilterId(bg, side)} x="-3%" y="-3%" width="106%" height="106%" colorInterpolationFilters="sRGB">
        {band(r.key, dx, dy, 'a')}
        {r.kick && band(r.kick, kx, ky, 'k')}
        {r.kick && <feComposite in="ca" in2="ck" operator="arithmetic" k1={0} k2={1} k3={0.75} k4={0} result="ca2" />}
        <feColorMatrix in="SourceGraphic" type="matrix" values={LUM_MASK} result="m" />
        <feComposite in={r.kick ? 'ca2' : 'ca'} in2="m" operator="in" result="rm" />
        <feComposite in="SourceGraphic" in2="rm" operator="arithmetic" k1={0} k2={1} k3={(r.k * strength).toFixed(3)} k4={0} />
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

// Soft contact shadow grounding a bust on the subject plane (draw it in the d = 1 layer before the characters).
// (x, y) = where the bust meets the floor line it stands on (busts run off the frame bottom, so use the visible floor
// line, ~900-1000 for med), w = bust width (~460 * size scale). The pool leans a little away from the scene's key light.
export const ContactShadow: React.FC<{x: number; y: number; w: number; bg?: string; opacity?: number}> = ({x, y, w, bg, opacity = 1}) => {
  const L = bg ? lookFor(bg) : null, c = L ? L.shadow : '#1a0c04', id = `gr_cs_${c.slice(1)}`;
  const lean = L?.rim ? Math.sign(x - L.rim.lx) * w * 0.12 : 0;
  return (
    <g pointerEvents="none">
      <radialGradient id={id}><stop offset="0" stopColor={c} stopOpacity={0.6} /><stop offset="0.5" stopColor={c} stopOpacity={0.3} /><stop offset="1" stopColor={c} stopOpacity={0} /></radialGradient>
      <ellipse cx={x + lean} cy={y} rx={w * 0.78} ry={w * 0.15} fill={`url(#${id})`} opacity={opacity} />
      <ellipse cx={x + lean * 0.5} cy={y + w * 0.02} rx={w * 0.56} ry={w * 0.07} fill={`url(#${id})`} opacity={opacity * 0.85} />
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
