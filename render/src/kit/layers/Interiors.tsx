// Interiors as depth planes: the room (back wall, windows, furniture) -> window light shaft -> dust in the air ->
// a room-specific foreground piece in front of the characters (desk edge, plant, bars, counter, rope, rail, ...).
import React from 'react';
import type {Layer} from '../Parallax';
import type {SceneArgs} from './City';
import {Interior, Room, TOD} from '../Scene';
import {OUT} from '../Character';
import {Bokeh, DustInLight, LightShaft} from './common';

const P = (d: string, fill: string, sw = 5) => <path d={d} fill={fill} stroke={OUT} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round" />;
const WIN: Partial<Record<Room, [number, number, number, number]>> = {apartment: [1180, 160, 520, 420], office: [1240, 140, 480, 400], motel: [1180, 200, 460, 360],
  hospital: [1240, 160, 460, 360], coffee: [1100, 180, 700, 420], houseboat: [1440, 220, 380, 300], station: [1300, 120, 420, 300]};

const Plant: React.FC<{x: number; f: number; s?: number}> = ({x, f, s = 1}) => (
  <g transform={`translate(${x} 1160) scale(${s})`}>
    {[-60, -25, 10, 40, 75].map((a, i) => <g key={i} transform={`rotate(${a + Math.sin(f / 40 + i) * 2})`}>{P('M 0,-150 C 30,-260 30,-380 0,-470 C -30,-380 -30,-260 0,-150 Z', i % 2 ? '#3f7a44' : '#2f6436')}</g>)}
    {P('M -110,-160 L 110,-160 L 86,40 L -86,40 Z', '#b8643a')}
    <path d="M -110,-160 L 110,-160" stroke={OUT} strokeWidth={10} />
  </g>
);
const DeskEdge: React.FC<{color: string; y?: number}> = ({color, y = 1000}) => (
  <g>{P(`M -500,${y} L 2420,${y} L 2420,${y + 500} L -500,${y + 500} Z`, color)}<rect x={-500} y={y} width={2920} height={18} fill="#ffffff" opacity={0.12} /></g>
);
const Steam: React.FC<{x: number; y: number; f: number}> = ({x, y, f}) => (
  <g opacity={0.5}>{[0, 1, 2].map((i) => { const t = ((f + i * 20) % 60) / 60;
    return <path key={i} d={`M ${x + (i - 1) * 14},${y - t * 140} q 16,-26 0,-52 q -16,-26 0,-52`} fill="none" stroke="#f4efe6" strokeWidth={7} strokeLinecap="round" opacity={1 - t} />; })}</g>
);
const Cup: React.FC<{x: number; y: number; f: number}> = ({x, y, f}) => (
  <g>{P(`M ${x - 46},${y - 70} L ${x + 46},${y - 70} L ${x + 36},${y} L ${x - 36},${y} Z`, '#f2ece0')}<path d={`M ${x + 44},${y - 56} q 34,6 20,36 q -8,12 -24,8`} fill="none" stroke={OUT} strokeWidth={6} /><Steam x={x} y={y - 80} f={f} /></g>
);
const Lantern: React.FC<{f: number}> = ({f}) => { const a = Math.sin(f / 28) * 6;
  return (
    <g transform={`rotate(${a} 220 -200)`}>
      <line x1={220} y1={-200} x2={220} y2={150} stroke={OUT} strokeWidth={5} />
      <g style={{mixBlendMode: 'screen'}}><radialGradient id="lanG"><stop offset="0" stopColor="#ffcf7a" stopOpacity="0.6" /><stop offset="1" stopColor="#ff9a40" stopOpacity="0" /></radialGradient><circle cx={220} cy={220} r={260} fill="url(#lanG)" /></g>
      {P('M 180,150 L 260,150 L 270,290 L 170,290 Z', '#ffd27a')}{P('M 170,140 L 270,140 L 262,160 L 178,160 Z', '#3a2a20')}{P('M 166,290 L 274,290 L 262,306 L 178,306 Z', '#3a2a20')}
    </g>
  );
};
const Beams: React.FC<{f: number}> = ({f}) => (
  <g style={{mixBlendMode: 'screen'}}>
    {['#ff4fa8', '#4fd8ff', '#ffd24f', '#9a6aff'].map((c, i) => { const a = Math.sin(f / (40 + i * 7) + i * 1.7) * 32;
      return <path key={i} transform={`rotate(${a} ${300 + i * 440} -60)`} d={`M ${300 + i * 440},-60 L ${300 + i * 440 - 120},1200 L ${300 + i * 440 + 120},1200 Z`} fill={c} opacity={0.16} />; })}
  </g>
);
const Rope: React.FC = () => (
  <g>
    {[200, 1720].map((x) => <g key={x}>{P(`M ${x - 26},1120 L ${x + 26},1120 L ${x + 16},880 L ${x - 16},880 Z`, '#c8a040')}<circle cx={x} cy={866} r={26} fill="#e0b850" stroke={OUT} strokeWidth={5} /></g>)}
    <path d="M 226,900 Q 960,1080 1694,900" fill="none" stroke={OUT} strokeWidth={30} strokeLinecap="round" /><path d="M 226,900 Q 960,1080 1694,900" fill="none" stroke="#b8242a" strokeWidth={20} strokeLinecap="round" />
  </g>
);
const Reflections: React.FC<{f: number}> = ({f}) => (
  <g opacity={0.08}>{[0, 1, 2].map((i) => <path key={i} d={`M ${200 + i * 700 + Math.sin(f / 60) * 20},-200 L ${360 + i * 700},-200 L ${-40 + i * 700},1300 L ${-200 + i * 700},1300 Z`} fill="#ffffff" />)}</g>
);

const FOREGROUND: Partial<Record<Room, (f: number) => React.ReactNode>> = {
  office: (f) => <g><DeskEdge color="#5a3a24" y={1010} /><Plant x={-20} f={f} s={1.15} /></g>,
  motel: (f) => <g><Plant x={1960} f={f} s={1.0} /></g>,
  apartment: (f) => <g><Plant x={-30} f={f} s={1.2} /></g>,
  station: (f) => <g><DeskEdge color="#5a5a62" y={1020} />{P('M 1500,1030 L 1760,1010 L 1772,1040 L 1512,1060 Z', '#f2f0ea', 4)}<Cup x={1760} y={1020} f={f} /></g>,
  cell: () => <g>{[-30, 1950].map((x) => <rect key={x} x={x - 22} y={-500} width={44} height={2100} fill="#4a4a52" stroke={OUT} strokeWidth={5} />)}<rect x={-500} y={-60} width={2920} height={40} fill="#4a4a52" stroke={OUT} strokeWidth={5} /></g>,
  store: (f) => <g>{P('M -500,260 L 120,260 L 120,1500 L -500,1500 Z', '#8a6a4a')}{Array.from({length: 4}).map((_, i) => <g key={i}>{['#e0604a', '#4a8ae0', '#f2c94c'].map((c, k) => P(`M ${-60 + k * 56},${400 + i * 200} L ${-14 + k * 56},${400 + i * 200} L ${-14 + k * 56},${330 + i * 200} L ${-60 + k * 56},${330 + i * 200} Z`, c, 3))}</g>)}<DustInLight f={f} seed="stf" n={6} /></g>,
  coffee: (f) => <g><DeskEdge color="#6a4228" y={1015} /><Cup x={1650} y={1020} f={f} /></g>,
  bank: () => <Rope />,
  hospital: () => <g><rect x={-500} y={990} width={2920} height={26} rx={13} fill="#c8d0d6" stroke={OUT} strokeWidth={5} />{[260, 960, 1660].map((x) => <rect key={x} x={x - 12} y={990} width={24} height={300} fill="#a8b0b6" stroke={OUT} strokeWidth={4} />)}<rect x={-40} y={-300} width={20} height={1500} fill="#9aa4aa" stroke={OUT} strokeWidth={4} /></g>,
  bar: (f) => <g><DeskEdge color="#4a2a1a" y={1005} />{P('M 1640,1010 L 1700,1010 L 1694,900 L 1646,900 Z', '#d8f0f4')}<Steam x={1670} y={890} f={f} /></g>,
  party: (f) => <Bokeh f={f} seed="pty" n={20} colors={['#ff4fa8', '#4fd8ff', '#ffd24f', '#9a6aff']} size={0.7} />,
  penthouse: (f) => <Reflections f={f} />,
  houseboat: (f) => <Lantern f={f} />,
};

export const roomLayers = (room: Room, tod: TOD, style: 'vice' | 'liberty', f: number): Layer[] => {
  const night = tod === 'night', w = WIN[room], roll = room === 'houseboat' ? Math.sin(f / 70) * 0.7 : 0;
  const L: Layer[] = [
    {d: 0.9, name: 'room', node: <g transform={`rotate(${roll} 960 540) translate(-110 -70) scale(1.115 1.13)`}><Interior room={room} tod={tod} style={style} /></g>},
  ];
  if (room === 'party') L.push({d: 0.95, name: 'beams', node: <Beams f={f} />});
  if (w && !night) L.push({d: 0.96, name: 'shaft', node: <LightShaft x={w[0] + w[2] / 2} y={w[1] + w[3] / 2} w={w[2] * 0.8} len={900} angle={24} f={f} color={tod === 'sunset' ? '#ffc890' : '#fff2d0'} id={`${room}${tod}`} />});
  if (night && room !== 'party') L.push({d: 0.96, name: 'glow', node: <g style={{mixBlendMode: 'screen'}}><radialGradient id={`ng${room}`}><stop offset="0" stopColor="#ffb870" stopOpacity="0.22" /><stop offset="1" stopColor="#ff8040" stopOpacity="0" /></radialGradient><circle cx={room === 'motel' ? 960 : 480} cy={420} r={720} fill={`url(#ng${room})`} /></g>});
  L.push({d: 1.1, name: 'air', node: <DustInLight f={f} seed={`da${room}`} n={night ? 12 : 22} color={night ? '#ffe0b0' : '#fff6e0'} />, blur: 0.8});
  const fg = FOREGROUND[room]; if (fg) L.push({d: 1.3, name: 'fg', node: fg(f)});
  return L;
};

export const ROOMS_A: Record<string, (a: SceneArgs) => Layer[]> = Object.fromEntries(
  (['apartment', 'office', 'cell', 'motel', 'hospital', 'store', 'coffee', 'bank', 'party', 'station', 'houseboat', 'penthouse', 'bar'] as Room[]).map((r) =>
    [r, (a: SceneArgs) => roomLayers(r, ((a.parts[2] as TOD) || 'day'), (a.parts[3] === 'liberty' ? 'liberty' : 'vice'), a.f)]),
);
