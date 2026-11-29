// Shared 2.5D pieces: drifting clouds, haze bands, sun glow + rays, bokeh, dust in light, foreground palms and
// lamp posts, window light shafts. All drawn in 1920x1080 world units; foreground pieces overscan.
import React from 'react';
import {random} from 'remotion';
import {OUT} from '../Character';
import {Palm} from '../Scene';

const rnd = (k: string) => random(k);

export const Clouds: React.FC<{f: number; tod: string; seed?: string; n?: number}> = ({f, tod, seed = 'c', n = 7}) => {
  const col = tod === 'night' ? '#2a3064' : tod === 'sunset' ? '#f4a07a' : tod === 'dusk' ? '#9a5a8a' : tod === 'grey' ? '#c0c4cc' : '#f4f8fc';
  const op = tod === 'night' ? 0.5 : 0.75;
  return (
    <g opacity={op}>
      {Array.from({length: n}).map((_, i) => {
        const w = 220 + rnd(`${seed}w${i}`) * 260, y = 60 + rnd(`${seed}y${i}`) * 320, sp = 0.15 + rnd(`${seed}s${i}`) * 0.25;
        const x = ((rnd(`${seed}x${i}`) * 2700 + f * sp) % 2700) - 400;
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <ellipse cx={0} cy={0} rx={w / 2} ry={w * 0.13} fill={col} />
            <ellipse cx={-w * 0.18} cy={-w * 0.08} rx={w * 0.22} ry={w * 0.12} fill={col} />
            <ellipse cx={w * 0.12} cy={-w * 0.1} rx={w * 0.26} ry={w * 0.15} fill={col} />
          </g>
        );
      })}
    </g>
  );
};

export const HazeBand: React.FC<{y0: number; y1: number; color: string; opacity: number; id: string}> = ({y0, y1, color, opacity, id}) => (
  <g>
    <linearGradient id={`hz_${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity="0" /><stop offset="0.7" stopColor={color} stopOpacity={opacity} /><stop offset="1" stopColor={color} stopOpacity={opacity * 0.6} /></linearGradient>
    <rect x={-400} y={y0} width={2720} height={y1 - y0} fill={`url(#hz_${id})`} />
  </g>
);

export const SunGlow: React.FC<{x: number; y: number; tod: string; f: number; id: string}> = ({x, y, tod, f, id}) => {
  const warm = tod === 'sunset' || tod === 'dusk';
  if (tod === 'night' || tod === 'grey') return null;
  const rot = f * 0.03;
  return (
    <g style={{mixBlendMode: 'screen'}}>
      <radialGradient id={`sg_${id}`}><stop offset="0" stopColor={warm ? '#ffd090' : '#ffffff'} stopOpacity={warm ? 0.6 : 0.3} /><stop offset="1" stopColor={warm ? '#ff8a50' : '#ffffff'} stopOpacity="0" /></radialGradient>
      <circle cx={x} cy={y} r={warm ? 700 : 480} fill={`url(#sg_${id})`} />
      <g transform={`rotate(${rot} ${x} ${y})`} opacity={warm ? 0.11 : 0.06}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const a = (i / 9) * Math.PI * 2, w = 0.05 + (i % 3) * 0.02;
          return <path key={i} d={`M ${x},${y} L ${x + 2200 * Math.cos(a - w)},${y + 2200 * Math.sin(a - w)} L ${x + 2200 * Math.cos(a + w)},${y + 2200 * Math.sin(a + w)} Z`} fill="#fff0d0" />; })}
      </g>
    </g>
  );
};

export const Bokeh: React.FC<{f: number; seed: string; n?: number; colors?: string[]; size?: number; y0?: number; y1?: number}> = ({f, seed, n = 14, colors = ['#ffd9a0', '#ff9ad0', '#9ad8ff'], size = 1, y0 = -100, y1 = 1180}) => (
  <g style={{mixBlendMode: 'screen'}}>
    {Array.from({length: n}).map((_, i) => {
      const r = (18 + rnd(`${seed}r${i}`) * 46) * size, sp = 0.2 + rnd(`${seed}v${i}`) * 0.4;
      const x = ((rnd(`${seed}x${i}`) * 2900 + f * sp) % 2900) - 500, y = y0 + rnd(`${seed}y${i}`) * (y1 - y0) + Math.sin(f / 40 + i) * 12;
      const op = 0.1 + 0.1 * (0.5 + 0.5 * Math.sin(f / 30 + i * 1.7));
      return <circle key={i} cx={x} cy={y} r={r} fill={colors[i % colors.length]} opacity={op} />;
    })}
  </g>
);

export const DustInLight: React.FC<{f: number; seed: string; n?: number; color?: string}> = ({f, seed, n = 24, color = '#fff2d6'}) => (
  <g>
    {Array.from({length: n}).map((_, i) => {
      const sp = 0.1 + rnd(`${seed}s${i}`) * 0.3, x = ((rnd(`${seed}x${i}`) * 2500 + f * sp * 1.4) % 2500) - 290;
      const y = rnd(`${seed}y${i}`) * 1100 - 10 + Math.sin(f / (25 + i) + i) * 18, r = 1.6 + rnd(`${seed}r${i}`) * 3.6;
      return <circle key={i} cx={x} cy={y} r={r} fill={color} opacity={0.25 + 0.3 * (0.5 + 0.5 * Math.sin(f / 22 + i))} />;
    })}
  </g>
);

// a soft shaft of light from a window, slowly breathing
export const LightShaft: React.FC<{x: number; y: number; w: number; len: number; angle: number; f: number; color?: string; id: string}> = ({x, y, w, len, angle, f, color = '#fff0c8', id}) => {
  const op = 0.16 + 0.04 * Math.sin(f / 45);
  return (
    <g style={{mixBlendMode: 'screen'}} transform={`rotate(${angle} ${x} ${y})`}>
      <linearGradient id={`ls_${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity={op} /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient>
      <path d={`M ${x - w / 2},${y} L ${x + w / 2},${y} L ${x + w * 0.9},${y + len} L ${x - w * 0.9},${y + len} Z`} fill={`url(#ls_${id})`} />
    </g>
  );
};

// big palms framing the shot from the edges (foreground plane, overscanned)
export const ForegroundPalms: React.FC<{f: number; night?: boolean; side?: 'both' | 'left' | 'right'}> = ({f, night, side = 'both'}) => {
  const sw = Math.sin(f / 50) * 1.6;
  return (
    <g>
      {side !== 'right' && <g transform={`rotate(${sw} -60 1300)`}><Palm x={-60} y={1320} s={2.1} night={night} /></g>}
      {side !== 'left' && <g transform={`rotate(${-sw} 2000 1300)`}><Palm x={2000} y={1340} s={2.0} lean={-1} night={night} /></g>}
    </g>
  );
};

export const LampPost: React.FC<{x: number; f: number; night?: boolean; s?: number}> = ({x, f, night, s = 1.5}) => (
  <g transform={`translate(${x} 1150) scale(${s})`}>
    {night && <g style={{mixBlendMode: 'screen'}}><radialGradient id={`lp${x}`}><stop offset="0" stopColor="#ffd890" stopOpacity={0.55 + 0.05 * Math.sin(f / 9)} /><stop offset="1" stopColor="#ffb050" stopOpacity="0" /></radialGradient><circle cx={60} cy={-640} r={260} fill={`url(#lp${x})`} /></g>}
    <rect x={-14} y={-640} width={28} height={700} fill="#2a2a32" stroke={OUT} strokeWidth={5} />
    <path d="M 0,-630 Q 0,-690 60,-690 L 110,-690" fill="none" stroke="#2a2a32" strokeWidth={14} strokeLinecap="round" />
    <path d="M 70,-690 L 150,-690 L 136,-656 L 84,-656 Z" fill={night ? '#ffe2a0' : '#3a3a44'} stroke={OUT} strokeWidth={4} />
  </g>
);

// leaves and fronds poking in from the frame corners (mangroves, gardens)
export const CornerLeaves: React.FC<{f: number; color?: string; dark?: string}> = ({f, color = '#2f6a3a', dark = '#1e4a28'}) => {
  const leaf = (x: number, y: number, a: number, s: number, k: number) => (
    <g key={k} transform={`translate(${x} ${y}) rotate(${a + Math.sin(f / 35 + k) * 3}) scale(${s})`}>
      <path d="M 0,0 C 60,-40 200,-50 300,0 C 200,40 60,40 0,0 Z" fill={k % 2 ? color : dark} stroke={OUT} strokeWidth={5} />
      <path d="M 10,0 L 280,0" stroke={OUT} strokeWidth={3} opacity={0.5} />
    </g>
  );
  return <g>{[leaf(-120, 1080, -40, 1.6, 0), leaf(-160, 960, -15, 1.4, 1), leaf(-100, 140, 30, 1.3, 2), leaf(2040, 1060, -140, 1.6, 3), leaf(2080, 920, -165, 1.4, 4), leaf(2020, 120, 150, 1.2, 5)]}</g>;
};
