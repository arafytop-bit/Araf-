// Exteriors as depth planes: the bridge (finale), mangroves, open sea, and a dark 'void' for text-only beats.
import React from 'react';
import {random} from 'remotion';
import type {Layer} from '../Parallax';
import type {SceneArgs} from './City';
import {Sky, Skyline, Sea, Bridge, Mangroves, TOD} from '../Scene';
import {OUT} from '../Character';
import {Clouds, HazeBand, SunGlow, Bokeh, DustInLight, CornerLeaves} from './common';
import {HAZE} from './City';

const Shimmer: React.FC<{y: number; f: number; x: number; color: string; n?: number}> = ({y, f, x, color, n = 18}) => (
  <g style={{mixBlendMode: 'screen'}}>
    {Array.from({length: n}).map((_, i) => { const yy = y + 20 + i * i * 2.4, w = 30 + i * 9, ph = Math.sin(f / 9 + i * 1.3);
      return <rect key={i} x={x - w / 2 + ph * (6 + i)} y={yy} width={w} height={3 + i * 0.25} rx={2} fill={color} opacity={0.18 + 0.22 * (0.5 + 0.5 * ph)} />; })}
  </g>
);
const Railing: React.FC = () => (
  <g>
    <rect x={-600} y={985} width={3120} height={30} rx={8} fill="#5a6274" stroke={OUT} strokeWidth={5} />
    <rect x={-600} y={1060} width={3120} height={20} rx={6} fill="#4a5262" stroke={OUT} strokeWidth={5} />
    {Array.from({length: 22}).map((_, i) => <rect key={i} x={-560 + i * 150} y={985} width={18} height={500} fill="#4a5262" stroke={OUT} strokeWidth={4} />)}
  </g>
);
const PoliceGlow: React.FC<{f: number}> = ({f}) => { const ph = Math.floor(f / 6) % 2;
  return (
    <g style={{mixBlendMode: 'screen'}}>
      <radialGradient id="pgR"><stop offset="0" stopColor="#ff2a3a" stopOpacity="0.5" /><stop offset="1" stopColor="#ff2a3a" stopOpacity="0" /></radialGradient>
      <radialGradient id="pgB"><stop offset="0" stopColor="#2a6aff" stopOpacity="0.5" /><stop offset="1" stopColor="#2a6aff" stopOpacity="0" /></radialGradient>
      <ellipse cx={1500} cy={690} rx={420} ry={150} fill={ph ? 'url(#pgR)' : 'url(#pgB)'} opacity={0.8} />
      <ellipse cx={1660} cy={700} rx={300} ry={110} fill={ph ? 'url(#pgB)' : 'url(#pgR)'} opacity={0.6} />
    </g>
  );
};
const Twinkle: React.FC<{f: number}> = ({f}) => (
  <g>{Array.from({length: 40}).map((_, i) => <circle key={i} cx={random(`tw${i}`) * 2300 - 190} cy={random(`ty${i}`) * 520 - 60} r={1.2 + random(`tr${i}`) * 1.6} fill="#fff6dc" opacity={0.25 + 0.5 * (0.5 + 0.5 * Math.sin(f / (8 + random(`tp${i}`) * 14) + i))} />)}</g>
);
const Fireflies: React.FC<{f: number}> = ({f}) => (
  <g style={{mixBlendMode: 'screen'}}>{Array.from({length: 22}).map((_, i) => { const x = random(`ffx${i}`) * 2200 - 140 + Math.sin(f / 40 + i) * 40, y = 450 + random(`ffy${i}`) * 520 + Math.cos(f / 33 + i) * 30;
    const on = 0.5 + 0.5 * Math.sin(f / 12 + i * 2.1); return <g key={i} opacity={on}><circle cx={x} cy={y} r={10} fill="#fff0a0" opacity={0.25} /><circle cx={x} cy={y} r={3} fill="#fffad0" /></g>; })}</g>
);
const Foam: React.FC<{f: number}> = ({f}) => (
  <g>{[0, 1, 2].map((k) => <path key={k} d={`M -600,${1010 + k * 38} ${Array.from({length: 26}).map((_, i) => `Q ${-560 + i * 130},${990 + k * 38 + Math.sin(f / 14 + i + k) * 10} ${-500 + i * 130},${1010 + k * 38}`).join(' ')} L 2520,1500 L -600,1500 Z`} fill={['#e8f6ff', '#bfe4f4', '#9ad0e8'][k]} opacity={0.75} stroke={OUT} strokeWidth={k ? 0 : 4} />)}</g>
);
const Void: React.FC<{f: number}> = ({f}) => (
  <g>
    <radialGradient id="voidG" cx="0.5" cy="0.45" r="0.8"><stop offset="0" stopColor="#3a2216" /><stop offset="0.6" stopColor="#170c08" /><stop offset="1" stopColor="#070403" /></radialGradient>
    <rect x={-400} y={-300} width={2720} height={1680} fill="url(#voidG)" />
  </g>
);
const Beam: React.FC<{f: number}> = ({f}) => (
  <g style={{mixBlendMode: 'screen'}} transform={`rotate(${-18 + Math.sin(f / 90) * 3} 1250 -200)`}>
    <linearGradient id="vbeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd9a8" stopOpacity="0.2" /><stop offset="1" stopColor="#ffd9a8" stopOpacity="0" /></linearGradient>
    <path d="M 1150,-200 L 1350,-200 L 1700,1300 L 800,1300 Z" fill="url(#vbeam)" />
  </g>
);

export const NATURE_SCENES: Record<string, (a: SceneArgs) => Layer[]> = {
  bridge: ({f}) => [
    {d: 0.05, name: 'sky', node: <g><Sky tod="night" sun={[300, 170]} id="brN" /><Twinkle f={f} /></g>},
    {d: 0.1, name: 'clouds', node: <Clouds f={f} tod="night" seed="brc" n={5} />},
    {d: 0.22, name: 'far', node: <g><Skyline style="vice" y={640} night seed="brf" far /><HazeBand y0={420} y1={660} color={HAZE.night} opacity={0.3} id="brh" /></g>},
    {d: 0.36, name: 'water', node: <g><Sea y={640} night /><Shimmer y={640} f={f} x={300} color="#f4ecd0" /></g>},
    {d: 0.5, name: 'police', node: <PoliceGlow f={f} />},
    {d: 0.78, name: 'bridge', node: <g transform="translate(-130 -40) scale(1.135 1.08)"><Bridge /></g>},
    {d: 1.12, name: 'air', node: <Bokeh f={f} seed="brb" n={10} colors={['#ff4a5a', '#5a8aff', '#ffd27a']} />, blur: 3},
    {d: 1.32, name: 'rail', node: <Railing />},
  ],
  mangroves: ({f}) => [
    {d: 0.05, name: 'sky', node: <Sky tod="sunset" sun={[1400, 520]} id="mgS" />},
    {d: 0.1, name: 'clouds', node: <Clouds f={f} tod="sunset" seed="mgc" n={6} />},
    {d: 0.16, name: 'sun', node: <SunGlow x={1400} y={520} tod="sunset" f={f} id="mg" />},
    {d: 0.7, name: 'swamp', node: <g transform="translate(-120 -60) scale(1.125 1.11)"><Mangroves /></g>},
    {d: 0.74, name: 'haze', node: <HazeBand y0={560} y1={900} color="#ffb080" opacity={0.22} id="mgh" />},
    {d: 1.1, name: 'fireflies', node: <Fireflies f={f} />},
    {d: 1.4, name: 'leaves', node: <CornerLeaves f={f} />},
  ],
  sea: ({parts, f}) => {
    const tod = ((parts[1] as TOD) || 'day'), night = tod === 'night', sun: [number, number] = night ? [1500, 180] : [1500, 380];
    return [
      {d: 0.05, name: 'sky', node: <g><Sky tod={tod} sun={sun} id={`sea${tod}`} />{night && <Twinkle f={f} />}</g>},
      {d: 0.1, name: 'clouds', node: <Clouds f={f} tod={tod} seed="sec" n={6} />},
      {d: 0.16, name: 'sun', node: <SunGlow x={sun[0]} y={sun[1]} tod={tod} f={f} id={`se${tod}`} />},
      {d: 0.22, name: 'coast', node: <g><Skyline style="vice" y={700} night={night} seed="seafar" far /><HazeBand y0={480} y1={720} color={HAZE[tod] ?? HAZE.day} opacity={0.35} id={`seh${tod}`} /></g>},
      {d: 0.55, name: 'water', node: <g transform="translate(-200 0) scale(1.21 1)"><Sea y={700} night={night} /><Shimmer y={700} f={f} x={sun[0]} color={night ? '#f4ecd0' : '#fff2c8'} /></g>},
      {d: 1.3, name: 'foam', node: <Foam f={f} />},
    ];
  },
  black: ({f}) => [
    {d: 0.08, name: 'void', node: <Void f={f} />},
    {d: 0.35, name: 'beam', node: <Beam f={f} />},
    {d: 0.5, name: 'far-bokeh', node: <Bokeh f={f} seed="vb1" n={12} colors={['#ffb870', '#ff8a5a']} size={0.8} />, blur: 4},
    {d: 1.25, name: 'dust', node: <DustInLight f={f} seed="vd" n={20} color="#ffd9a8" />, blur: 1.2},
  ],
};
