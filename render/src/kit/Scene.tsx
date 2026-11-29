// Vector scene kit (1920x1080 space): skies, skylines, ground, interiors, special locations and props.
// Same look as the characters: warm-black outline, flat fills with one cel-shadow tone, sparse texture strokes.
import React from 'react';
import {random} from 'remotion';
import {OUT} from './Character';

const SW = 5;
const P = (d: string, fill: string, sw = SW, extra: any = {}) => <path d={d} fill={fill} stroke={OUT} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round" {...extra} />;
const R = (x: number, y: number, w: number, h: number, fill: string, sw = SW, rx = 0) => <rect x={x} y={y} width={w} height={h} rx={rx} fill={fill} stroke={OUT} strokeWidth={sw} strokeLinejoin="round" />;
const rnd = (k: string) => random(k);

export type TOD = 'day' | 'sunset' | 'dusk' | 'night' | 'grey';
const SKY: Record<TOD, string[]> = {
  day: ['#5aa8e0', '#8cc8ec', '#cfe8f2'], sunset: ['#3a1e4e', '#b8446a', '#f08a50', '#f8c070'], dusk: ['#1e2450', '#5a3a78', '#c45a78', '#f0a070'],
  night: ['#0c1028', '#1a2048', '#2a2a5a'], grey: ['#7a8494', '#a8b0bc', '#c8ccd2'],
};
export const Sky: React.FC<{tod: TOD; sun?: [number, number]; id?: string}> = ({tod, sun, id = 's'}) => {
  const st = SKY[tod];
  return (
    <g>
      <defs><linearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">{st.map((c, i) => <stop key={i} offset={i / (st.length - 1)} stopColor={c} />)}</linearGradient>
        <radialGradient id={`sunG${id}`}><stop offset="0" stopColor="#fff4d0" stopOpacity="0.9" /><stop offset="1" stopColor="#ffb060" stopOpacity="0" /></radialGradient></defs>
      <rect x={-200} y={-200} width={2320} height={1480} fill={`url(#sky${id})`} />
      {tod === 'night' && Array.from({length: 70}).map((_, i) => <circle key={i} cx={rnd(`st${i}`) * 1920} cy={rnd(`sy${i}`) * 560} r={0.8 + rnd(`sr${i}`) * 1.8} fill="#fff6dc" opacity={0.4 + rnd(`so${i}`) * 0.6} />)}
      {tod === 'night' && <g><circle cx={sun?.[0] ?? 1500} cy={sun?.[1] ?? 200} r={60} fill="#f4ecd0" stroke={OUT} strokeWidth={SW} /><circle cx={(sun?.[0] ?? 1500) + 22} cy={(sun?.[1] ?? 200) - 10} r={50} fill="#d8ceb0" opacity={0.35} /></g>}
      {(tod === 'sunset' || tod === 'dusk' || tod === 'day') && sun && <g><circle cx={sun[0]} cy={sun[1]} r={300} fill={`url(#sunG${id})`} style={{mixBlendMode: 'screen'}} /><circle cx={sun[0]} cy={sun[1]} r={tod === 'day' ? 70 : 96} fill={tod === 'day' ? '#fff6d8' : '#ffe0a0'} stroke={OUT} strokeWidth={SW} /></g>}
      {tod === 'grey' && Array.from({length: 6}).map((_, i) => <ellipse key={i} cx={rnd(`cl${i}`) * 1920} cy={80 + rnd(`cy${i}`) * 260} rx={180 + rnd(`cw${i}`) * 160} ry={40 + rnd(`ch${i}`) * 30} fill="#d8dce2" opacity={0.55} />)}
    </g>
  );
};

export const Palm: React.FC<{x: number; y: number; s?: number; lean?: number; night?: boolean}> = ({x, y, s = 1, lean = 1, night}) => {
  const trunk = night ? '#3a2a3a' : '#8a5a34', leaf = night ? '#1e3a3a' : '#2e7a4a', leaf2 = night ? '#16302e' : '#226038';
  return (
    <g transform={`translate(${x} ${y}) scale(${s * lean} ${s})`}>
      {P('M -14,0 C -10,-120 10,-240 60,-360 L 78,-352 C 34,-236 18,-120 14,0 Z', trunk)}
      {[-300, -220, -140, -60].map((yy, i) => <path key={i} d={`M ${-10 + (yy + 300) * -0.1 + 40},${yy - 40} l 24,8`} stroke={OUT} strokeWidth={3} opacity={0.5} />)}
      {[[0, -1], [40, -0.6], [80, 0.1], [-60, -0.4], [-110, 0.2], [130, 0.5]].map(([a, c], i) => (
        <g key={i} transform={`translate(66 -356) rotate(${a})`}>{P(`M 0,0 C 60,-40 140,-30 200,${30 + c * 30} C 140,0 70,10 0,0 Z`, i % 2 ? leaf2 : leaf, 4)}{[40, 80, 120, 160].map((t) => <path key={t} d={`M ${t},${-4 - t * 0.08} l 14,${16 + t * 0.06}`} stroke={OUT} strokeWidth={2.5} opacity={0.55} />)}</g>
      ))}
    </g>
  );
};

// procedural skyline: 'liberty' (brick, fire escapes, water towers) or 'vice' (pastel art deco + palms)
export const Skyline: React.FC<{style: 'liberty' | 'vice'; y?: number; night?: boolean; seed?: string; far?: boolean}> = ({style, y = 760, night, seed = 'k', far}) => {
  const n = far ? 14 : 9; const els: React.ReactNode[] = [];
  const pal = style === 'vice' ? (night ? ['#3a2a5a', '#2e3a5e', '#4a2a4e', '#28304e'] : ['#f2c6c8', '#bfe4dc', '#f6deb0', '#c8d4f0', '#f4b8a0']) : (night ? ['#2a1e28', '#32242a', '#261c24'] : ['#a8543e', '#8e4634', '#b86a4a', '#7a6a66']);
  let x = -60;
  for (let i = 0; i < n; i++) {
    const w = (far ? 110 : 170) + rnd(`${seed}w${i}`) * (far ? 90 : 140), h = (far ? 220 : 260) + rnd(`${seed}h${i}`) * (far ? 300 : 380);
    const col = pal[Math.floor(rnd(`${seed}c${i}`) * pal.length)], top = y - h;
    const g: React.ReactNode[] = [R(x, top, w, h + 40, col, far ? 3.5 : SW)];
    g.push(<rect key="sh" x={x + w * 0.72} y={top} width={w * 0.28} height={h + 40} fill={OUT} opacity={0.14} />);
    if (style === 'vice' && !far) {
      g.push(P(`M ${x + 10},${top} L ${x + w / 2},${top - 40} L ${x + w - 10},${top} Z`, col, 4));
      g.push(<rect key="st" x={x + 8} y={top + 30} width={w - 16} height={10} fill={night ? '#ff4fa8' : '#6ac8c0'} opacity={0.85} />);
    }
    if (style === 'liberty' && !far && rnd(`${seed}t${i}`) > 0.6) g.push(<g key="wt"><rect x={x + w * 0.3} y={top - 70} width={46} height={52} fill="#6a4a34" stroke={OUT} strokeWidth={4} /><path d={`M ${x + w * 0.3 - 4},${top - 70} L ${x + w * 0.3 + 23},${top - 96} L ${x + w * 0.3 + 50},${top - 70} Z`} fill="#5a3a28" stroke={OUT} strokeWidth={4} /><path d={`M ${x + w * 0.3 + 6},${top - 18} L ${x + w * 0.3 + 6},${top} M ${x + w * 0.3 + 40},${top - 18} L ${x + w * 0.3 + 40},${top}`} stroke={OUT} strokeWidth={4} /></g>);
    const cols = Math.max(2, Math.floor(w / (far ? 34 : 48))), rows = Math.floor(h / (far ? 44 : 62));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const lit = night ? rnd(`${seed}l${i}${r}${c}`) > 0.55 : false;
      g.push(<rect key={`w${r}${c}`} x={x + 14 + c * (w - 28) / cols} y={top + 60 + r * (far ? 44 : 62)} width={(w - 28) / cols - 10} height={far ? 22 : 32} fill={lit ? '#ffd88a' : night ? '#1a1830' : style === 'vice' ? '#8ab8d0' : '#3a2a2a'} opacity={far ? 0.7 : 0.95} />);
    }
    if (style === 'liberty' && !far && rnd(`${seed}f${i}`) > 0.4) for (let r = 1; r < rows; r += 2) g.push(<path key={`fe${r}`} d={`M ${x + 10},${top + 60 + r * 62 + 40} L ${x + w * 0.6},${top + 60 + r * 62 + 40} M ${x + 10},${top + 60 + r * 62 + 40} L ${x + w * 0.6},${top + 60 + (r + 1) * 62 + 40}`} stroke={OUT} strokeWidth={3} opacity={0.6} />);
    els.push(<g key={i}>{g}</g>);
    x += w + (style === 'vice' ? 20 + rnd(`${seed}g${i}`) * 50 : 4);
  }
  return <g opacity={far ? 0.75 : 1}>{els}</g>;
};

export const Street: React.FC<{y?: number; night?: boolean; sand?: boolean}> = ({y = 780, night, sand}) => (
  <g>
    {R(-60, y, 2040, 360, sand ? '#e8c890' : night ? '#2a2836' : '#c8b8a4', SW)}
    {!sand && <g>{R(-60, y + 90, 2040, 300, night ? '#1e1c28' : '#4a4652', SW)}{[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x={i * 320 + 40} y={y + 210} width={160} height={14} fill={night ? '#c8b060' : '#f2e2a0'} />)}</g>}
  </g>
);

// ---------- interiors ----------
export type Room = 'apartment' | 'office' | 'cell' | 'motel' | 'hospital' | 'store' | 'coffee' | 'bank' | 'party' | 'station' | 'houseboat' | 'penthouse' | 'bar';
const WALL: Record<Room, string> = {apartment: '#d8a878', office: '#8a6a52', cell: '#9a9a94', motel: '#7aa098', hospital: '#c8d8d4', store: '#e8dcc0', coffee: '#c87a4a', bank: '#b8a070', party: '#2a2440', station: '#8a9aa8', houseboat: '#a8805a', penthouse: '#1e2438', bar: '#5a3a2a'};
export const Interior: React.FC<{room: Room; tod?: TOD; style?: 'liberty' | 'vice'}> = ({room, tod = 'day', style = 'vice'}) => {
  const wall = WALL[room]; const night = tod === 'night';
  const win = (x: number, y: number, w: number, h: number) => (
    <g><clipPath id={`win${room}${x}`}><rect x={x} y={y} width={w} height={h} /></clipPath>
      <g clipPath={`url(#win${room}${x})`}><g transform={`translate(${x} ${y}) scale(${w / 1920} ${h / 1080})`}><Sky tod={tod} id={`w${room}${x}`} sun={tod === 'sunset' ? [1400, 600] : undefined} /><Skyline style={style} y={1080} night={night} seed={`w${room}`} far /></g></g>
      <rect x={x} y={y} width={w} height={h} fill="none" stroke={OUT} strokeWidth={10} /><path d={`M ${x + w / 2},${y} L ${x + w / 2},${y + h} M ${x},${y + h / 2} L ${x + w},${y + h / 2}`} stroke={room === 'penthouse' ? '#3a4060' : '#e8e0d0'} strokeWidth={room === 'penthouse' ? 4 : 12} /></g>
  );
  const els: React.ReactNode[] = [R(-60, -60, 2040, 900, wall, 0)];
  // wall texture: vertical paper stripes / panels
  for (let i = 0; i < 24; i++) els.push(<rect key={`ws${i}`} x={i * 84} y={-60} width={6} height={900} fill={OUT} opacity={room === 'party' || room === 'penthouse' ? 0.05 : 0.04} />);
  els.push(R(-60, 820, 2040, 320, room === 'cell' ? '#6a6a66' : room === 'party' ? '#1a1628' : '#8a5a3a', SW), <rect key="fl" x={-60} y={820} width={2040} height={26} fill={OUT} opacity={0.2} />);
  switch (room) {
    case 'apartment': els.push(win(1180, 160, 520, 420), R(160, 600, 620, 220, '#7a5a8a', SW, 30), R(140, 560, 120, 260, '#6a4a7a', SW, 30), R(680, 560, 120, 260, '#6a4a7a', SW, 30), <g key="lamp">{R(900, 420, 20, 400, '#3a2a20', 4)}{P('M 860,420 L 960,420 L 940,340 L 880,340 Z', '#f2d690')}</g>, R(260, 220, 200, 150, '#f2e8d0', SW)); break;
    case 'office': els.push(win(1240, 140, 480, 400), R(120, 160, 360, 560, '#6a4a32', SW), ...[0, 1, 2, 3].map((i) => <rect key={`sh${i}`} x={130} y={200 + i * 130} width={340} height={10} fill={OUT} opacity={0.5} />), R(560, 640, 900, 180, '#5a3a24', SW)); break;
    case 'cell': els.push(R(1300, 520, 520, 120, '#7a7a74', SW), R(1300, 480, 160, 60, '#e8e4dc', SW, 20), ...Array.from({length: 11}).map((_, i) => <g key={`bar${i}`}><rect x={i * 180 - 20} y={-60} width={34} height={1200} fill="#5a5a60" stroke={OUT} strokeWidth={SW} /><rect x={i * 180 - 12} y={-60} width={8} height={1200} fill="#ffffff" opacity={0.2} /></g>), <rect key="bh" x={-60} y={140} width={2040} height={30} fill="#5a5a60" stroke={OUT} strokeWidth={SW} />); break;
    case 'motel': els.push(win(1180, 200, 460, 360), R(140, 600, 700, 220, '#d8c8a8', SW, 10), R(140, 540, 700, 80, '#b84a4a', SW, 10), R(900, 560, 120, 260, '#6a4a32', SW), P('M 920,560 L 1000,560 L 990,480 L 930,480 Z', '#f2d690')); break;
    case 'hospital': els.push(win(1240, 160, 460, 360), R(200, 560, 900, 140, '#e8eef0', SW, 20), R(200, 700, 40, 140, '#9aa4aa', 4), R(1060, 700, 40, 140, '#9aa4aa', 4), R(1150, 300, 220, 160, '#2a3a3a', SW, 12), <path key="ecg" d="M 1170,390 L 1220,390 L 1240,340 L 1260,430 L 1280,390 L 1350,390" stroke="#5aff9a" strokeWidth={5} fill="none" />); break;
    case 'store': els.push(...[0, 1, 2].map((i) => <g key={`sh${i}`}>{R(80, 180 + i * 200, 900, 24, '#8a6a4a', 4)}{Array.from({length: 12}).map((_, k) => R(100 + k * 72, 110 + i * 200, 52, 70, ['#e0604a', '#4a8ae0', '#f2c94c', '#5ab07a'][(k + i) % 4], 3, 6))}</g>), R(1100, 520, 760, 300, '#d8c8a8', SW), R(1500, 420, 160, 100, '#3a3a40', SW, 8)); break;
    case 'coffee': els.push(win(1100, 180, 700, 420), R(80, 560, 900, 260, '#6a4228', SW), R(100, 160, 520, 300, '#2a2a2a', SW, 10), ...[0, 1, 2, 3].map((i) => <rect key={`mn${i}`} x={130} y={200 + i * 60} width={300 + (i % 2) * 120} height={14} fill="#f2e8d0" opacity={0.75} />), R(700, 470, 120, 90, '#c8c4bc', 4, 8)); break;
    case 'bank': els.push(<g key="vault"><circle cx={1300} cy={430} r={330} fill="#9a9aa4" stroke={OUT} strokeWidth={SW + 2} /><circle cx={1300} cy={430} r={250} fill="#b8b8c2" stroke={OUT} strokeWidth={SW} /><circle cx={1300} cy={430} r={70} fill="#7a7a84" stroke={OUT} strokeWidth={SW} />{[0, 60, 120, 180, 240, 300].map((a) => <rect key={a} x={1290} y={180} width={20} height={130} fill="#8a8a94" stroke={OUT} strokeWidth={4} transform={`rotate(${a} 1300 430)`} />)}</g>, ...Array.from({length: 7}).map((_, i) => R(100, 120 + i * 100, 360, 80, '#c8b078', 4, 6))); break;
    case 'party': els.push(...Array.from({length: 4}).map((_, i) => win(120 + i * 450, 120, 400, 560)), ...Array.from({length: 26}).map((_, i) => <circle key={`bk${i}`} cx={rnd(`pb${i}`) * 1920} cy={rnd(`pc${i}`) * 300} r={10 + rnd(`pr${i}`) * 26} fill={['#ffd88a', '#ff8ac8', '#8ad8ff'][i % 3]} opacity={0.35} />)); break;
    case 'penthouse': els.push(...Array.from({length: 3}).map((_, i) => win(100 + i * 600, 80, 560, 700)), R(300, 640, 760, 180, '#e8e0d0', SW, 20)); break;
    case 'station': els.push(R(100, 200, 500, 300, '#e8e4dc', SW), ...[0, 1, 2].map((i) => <rect key={`ps${i}`} x={140 + i * 150} y={240} width={120} height={200} fill="#f2f0ea" stroke={OUT} strokeWidth={3} />), R(1100, 560, 760, 260, '#5a5a62', SW), <g key="flag"><rect x={1500} y={140} width={260} height={160} fill="#3a4e78" stroke={OUT} strokeWidth={SW} /><path d="M 1630,170 L 1648,210 L 1690,212 L 1656,238 L 1668,280 L 1630,256 L 1592,280 L 1604,238 L 1570,212 L 1612,210 Z" fill="#d8b04a" stroke={OUT} strokeWidth={3} /></g>); break;
    case 'houseboat': els.push(win(1000, 220, 380, 300), win(1440, 220, 380, 300), R(120, 600, 700, 220, '#6a5a4a', SW, 10), ...[0, 1, 2, 3, 4, 5].map((i) => <rect key={`pl${i}`} x={-60} y={i * 150} width={2040} height={6} fill={OUT} opacity={0.15} />)); break;
    case 'bar': els.push(R(0, 560, 1920, 260, '#4a2a1a', SW), ...Array.from({length: 14}).map((_, i) => R(120 + i * 120, 300, 40, 110, ['#5aa07a', '#b8643a', '#e8c070', '#7a4ac0'][i % 4], 3, 8)), R(80, 400, 1760, 20, '#3a2010', 4), <g key="neon"><text x={1000} y={301} textAnchor="middle" fontFamily="Patua One" fontSize={52} fill="#ff6ab8" stroke="#ffd0ec" strokeWidth={2} style={{filter: 'drop-shadow(0 0 12px #ff3aa0)'}}>RUSTY ANCHOR</text></g>); break;
  }
  return <g>{els}</g>;
};

// ---------- special locations ----------
export const Sea: React.FC<{y?: number; night?: boolean}> = ({y = 700, night}) => (
  <g>{R(-60, y, 2040, 500, night ? '#16264a' : '#2a9ab0', SW)}{Array.from({length: 22}).map((_, i) => <path key={i} d={`M ${rnd(`wv${i}`) * 1920},${y + 40 + rnd(`wy${i}`) * 320} q 30,-14 60,0 q 30,14 60,0`} stroke={night ? '#4a6aa0' : '#bff0f0'} strokeWidth={4} fill="none" opacity={0.7} />)}</g>
);
export const Bridge: React.FC<{night?: boolean}> = ({night = true}) => (
  <g>
    {R(-60, 640, 2040, 120, '#5a5a6a', SW)}{R(-60, 600, 2040, 40, '#7a7a8a', SW)}
    {[200, 1720].map((x) => <g key={x}>{R(x - 40, 120, 80, 520, '#6a6a7a', SW)}{Array.from({length: 9}).map((_, i) => <path key={i} d={`M ${x},${140 + i * 10} L ${x + (x < 900 ? 1 : -1) * (140 + i * 90)},600`} stroke="#9a9aaa" strokeWidth={4} />)}</g>)}
    {Array.from({length: 40}).map((_, i) => <rect key={i} x={i * 52} y={604} width={6} height={32} fill={OUT} opacity={0.4} />)}
  </g>
);
export const Mangroves: React.FC = () => (
  <g>{R(-60, 760, 2040, 400, '#5a7a5a', SW)}{Array.from({length: 9}).map((_, i) => { const x = i * 240 + rnd(`mg${i}`) * 80; return <g key={i}>{P(`M ${x},760 L ${x + 10},560 L ${x + 30},560 L ${x + 40},760`, '#5a4a32', 4)}<ellipse cx={x + 20} cy={520} rx={140} ry={90} fill={i % 2 ? '#3a6a3a' : '#2e5a32'} stroke={OUT} strokeWidth={SW} /></g>; })}{Array.from({length: 16}).map((_, i) => <path key={'r' + i} d={`M ${rnd(`ri${i}`) * 1920},${800 + rnd(`rj${i}`) * 200} q 40,-10 80,0`} stroke="#9ac0a0" strokeWidth={4} fill="none" />)}</g>
);

// ---------- props ----------
export const Car: React.FC<{x: number; y: number; s?: number; color?: string; police?: boolean; flip?: boolean; trunkOpen?: boolean}> = ({x, y, s = 1, color = '#c83a2e', police, flip, trunkOpen}) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
    {P('M -300,-40 C -290,-90 -240,-100 -170,-104 L -110,-170 C -90,-190 80,-192 110,-170 L 190,-104 C 260,-100 300,-80 306,-40 L 300,20 L -300,20 Z', police ? '#f2f0ea' : color)}
    {police && <path d="M -300,-20 L 300,-20 L 300,20 L -300,20 Z" fill="#1e2a44" />}
    {P('M -92,-158 L -40,-158 L -40,-106 L -150,-106 Z', '#8ac8e0', 4)}{P('M -20,-158 L 92,-158 L 160,-106 L -20,-106 Z', '#8ac8e0', 4)}
    <path d="M -280,-50 L 290,-50" stroke={OUT} strokeWidth={3} opacity={0.4} />
    {[-180, 190].map((cx) => <g key={cx}><circle cx={cx} cy={20} r={52} fill="#26262c" stroke={OUT} strokeWidth={SW} /><circle cx={cx} cy={20} r={24} fill="#b8bcc6" stroke={OUT} strokeWidth={4} /></g>)}
    {police && <g><rect x={-40} y={-196} width={80} height={24} rx={8} fill="#3a6ae0" stroke={OUT} strokeWidth={4} /><rect x={-40} y={-196} width={40} height={24} rx={8} fill="#e03a3a" stroke={OUT} strokeWidth={4} /></g>}
    {trunkOpen && P('M 200,-104 L 300,-104 L 330,-220 L 250,-230 Z', police ? '#f2f0ea' : color)}
    <ellipse cx={290} cy={-60} rx={14} ry={10} fill="#fff2b0" stroke={OUT} strokeWidth={3} /><rect x={-306} y={-70} width={16} height={22} fill="#e04a3a" stroke={OUT} strokeWidth={3} />
  </g>
);
export const Plane: React.FC<{x: number; y: number; s?: number; rot?: number; sea?: boolean}> = ({x, y, s = 1, rot = 0, sea}) => sea ? (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>{P('M -220,-20 C -200,-60 140,-70 220,-30 L 230,0 L -230,10 Z', '#f2f0ea')}{P('M -40,-50 L 120,-50 L 100,-40 L -40,-40 Z', '#e0503a', 4)}{P('M -300,-60 L 300,-60 L 300,-48 L -300,-48 Z', '#f2f0ea', 4)}{P('M 160,-40 L 250,-120 L 270,-110 L 220,-30 Z', '#e0503a', 4)}{P('M -160,30 L 160,30 L 150,50 L -150,50 Z', '#d8d8de', 4)}<path d="M -100,10 L -110,30 M 100,10 L 110,30" stroke={OUT} strokeWidth={5} /></g>
) : (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    {P('M -420,-30 C -380,-70 300,-80 400,-40 C 440,-24 440,16 400,24 C 300,40 -380,40 -420,10 Z', '#f2f0ea')}
    {P('M -80,-10 L 140,-10 L 60,140 L 10,140 Z', '#d8dce4')}{P('M 260,-40 L 380,-190 L 420,-190 L 360,-40 Z', '#3a6ab0')}
    {Array.from({length: 12}).map((_, i) => <circle key={i} cx={-300 + i * 52} cy={-18} r={9} fill="#5a8ac0" stroke={OUT} strokeWidth={3} />)}
    {P('M -420,-30 C -440,-20 -440,4 -420,10 L -380,-10 Z', '#8ac8e0', 4)}<path d="M -400,8 L 420,8" stroke="#3a6ab0" strokeWidth={10} />
  </g>
);
export const Phone: React.FC<{x: number; y: number; s?: number; rot?: number; app: 'rydeme' | 'buckme' | 'message' | 'map'; text?: string; stars?: number; amount?: string}> = ({x, y, s = 1, rot = 0, app, text, stars = 1, amount}) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    {R(-170, -330, 340, 660, '#1c1c22', 8, 46)}{R(-148, -296, 296, 596, app === 'rydeme' ? '#1e1e28' : app === 'buckme' ? '#0e3a2a' : '#f2f0ea', 0, 20)}
    {app === 'rydeme' && <g><text x={0} y={-200} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={800} fontSize={54} fill="#ff6a3a">RydeMe</text>{[0, 1, 2, 3, 4].map((i) => <path key={i} transform={`translate(${-104 + i * 52} -100) scale(1.3)`} d="M 0,-18 L 5,-6 L 18,-5 L 8,4 L 11,17 L 0,10 L -11,17 L -8,4 L -18,-5 L -5,-6 Z" fill={i < stars ? '#f2c94c' : '#3a3a48'} stroke={OUT} strokeWidth={2} />)}<text x={0} y={20} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={500} fontSize={30} fill="#c8c8d8">{text ?? '"baby screamed whole ride"'}</text><rect x={-110} y={120} width={220} height={70} rx={18} fill="#e03a3a" /><text x={0} y={168} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={800} fontSize={32} fill="#fff">CANCELLED</text></g>}
    {app === 'buckme' && <g><text x={0} y={-200} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={800} fontSize={54} fill="#5aff9a">BuckMe</text><text x={0} y={-120} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={500} fontSize={30} fill="#9ac8b0">FAMILY SAVINGS</text><text x={0} y={0} textAnchor="middle" fontFamily="Patua One" fontSize={84} fill="#ffffff">{amount ?? '$0.00'}</text><rect x={-120} y={80} width={240} height={14} rx={7} fill="#1e5a42" /><rect x={-120} y={80} width={60} height={14} rx={7} fill="#5aff9a" /></g>}
    {app === 'message' && <g><rect x={-130} y={-240} width={240} height={120} rx={24} fill="#d8dce4" /><text x={-110} y={-190} fontFamily="Alegreya Sans" fontWeight={800} fontSize={28} fill="#1e1e28">{text ?? ''}</text></g>}
  </g>
);
export const Bag: React.FC<{x: number; y: number; s?: number}> = ({x, y, s = 1}) => <g transform={`translate(${x} ${y}) scale(${s})`}>{P('M -200,-80 C -200,-140 200,-140 200,-80 L 210,80 C 210,110 -210,110 -210,80 Z', '#2a2a30')}{P('M -80,-130 C -80,-210 80,-210 80,-130', 'none', 14)}<path d="M -190,-40 L 190,-40" stroke="#8a8a94" strokeWidth={6} /><rect x={-30} y={-52} width={60} height={24} rx={6} fill="#b8bcc6" stroke={OUT} strokeWidth={3} /></g>;
export const Statue: React.FC<{x: number; y: number; s?: number}> = ({x, y, s = 1}) => <g transform={`translate(${x} ${y}) scale(${s})`}>{R(-70, 100, 140, 40, '#8a6a3a', 4)}{P('M -40,100 C -50,40 -30,-20 -20,-60 C -40,-80 -30,-120 0,-124 C 30,-120 40,-80 20,-60 C 30,-20 50,40 40,100 Z', '#d4a52e')}<path d="M -10,-110 C 0,-100 10,-110 10,-110" stroke={OUT} strokeWidth={3} fill="none" /><path d="M -20,-20 C 0,-10 20,-20 20,-20" stroke="#fff0a0" strokeWidth={5} opacity={0.7} /></g>;
export const Drive: React.FC<{x: number; y: number; s?: number; glow?: boolean}> = ({x, y, s = 1, glow}) => <g transform={`translate(${x} ${y}) scale(${s})`}>{glow && <circle r={180} fill="#5ad8ff" opacity={0.25} />}{R(-120, -70, 240, 140, '#3a3a44', 6, 18)}{R(-100, -50, 120, 100, '#26262c', 4, 10)}<circle cx={70} cy={0} r={14} fill="#5aff9a" stroke={OUT} strokeWidth={3} /><path d="M -90,-30 L 0,-30 M -90,0 L -10,0 M -90,30 L -30,30" stroke="#5a5a64" strokeWidth={5} /><path d="M 40,52 L 60,52 L 60,38 L 40,38 Z M 44,38 L 44,32 C 44,26 56,26 56,32 L 56,38" fill="none" stroke="#8a8a94" strokeWidth={3} /></g>;
export const AnkleMonitor: React.FC<{x: number; y: number; s?: number; blink?: boolean}> = ({x, y, s = 1, blink}) => <g transform={`translate(${x} ${y}) scale(${s})`}>{R(-120, -40, 240, 80, '#26262c', 6, 30)}{R(-60, -70, 120, 140, '#3a3a44', 6, 16)}<circle cx={0} cy={0} r={16} fill={blink ? '#ff3a3a' : '#5a1a1a'} stroke={OUT} strokeWidth={3} /></g>;
export const Money: React.FC<{x: number; y: number; s?: number; n?: number}> = ({x, y, s = 1, n = 3}) => <g transform={`translate(${x} ${y}) scale(${s})`}>{Array.from({length: n}).map((_, i) => <g key={i} transform={`translate(${i * 30 - n * 15} ${-i * 24})`}>{R(-120, -50, 240, 100, '#7ab060', 5, 8)}<circle r={30} fill="#5a9048" stroke={OUT} strokeWidth={3} /><text x={0} y={12} textAnchor="middle" fontFamily="Patua One" fontSize={36} fill="#d8f0b0">$</text><rect x={-20} y={-50} width={40} height={100} fill="#e8e0c0" stroke={OUT} strokeWidth={3} /></g>)}</g>;
export const Badge: React.FC<{x: number; y: number; s?: number}> = ({x, y, s = 1}) => <g transform={`translate(${x} ${y}) scale(${s})`}>{P('M 0,-120 L 100,-60 L 90,60 L 0,130 L -90,60 L -100,-60 Z', '#d8b04a')}{P('M 0,-60 L 18,-18 L 62,-16 L 28,12 L 40,56 L 0,30 L -40,56 L -28,12 L -62,-16 L -18,-18 Z', '#f2d880', 4)}</g>;
export const Cuffs: React.FC<{x: number; y: number; s?: number}> = ({x, y, s = 1}) => <g transform={`translate(${x} ${y}) scale(${s})`}><circle cx={-80} r={60} fill="none" stroke={OUT} strokeWidth={30} /><circle cx={-80} r={60} fill="none" stroke="#c8ccd6" strokeWidth={18} /><circle cx={80} r={60} fill="none" stroke={OUT} strokeWidth={30} /><circle cx={80} r={60} fill="none" stroke="#c8ccd6" strokeWidth={18} /><path d="M -20,0 L 20,0" stroke={OUT} strokeWidth={20} /><path d="M -20,0 L 20,0" stroke="#c8ccd6" strokeWidth={10} /></g>;
export const Dog: React.FC<{x: number; y: number; s?: number}> = ({x, y, s = 1}) => <g transform={`translate(${x} ${y}) scale(${s})`}>{P('M -160,0 C -170,-80 -60,-100 60,-90 C 120,-86 150,-40 150,0 L 140,90 L 110,90 L 100,20 L -110,20 L -120,90 L -150,90 Z', '#c89a5a')}{P('M 100,-90 C 120,-170 220,-170 240,-110 C 250,-70 210,-60 170,-70 L 140,-60 Z', '#c89a5a')}{P('M 150,-160 L 120,-220 L 180,-170 Z', '#8a5a2a', 4)}<circle cx={200} cy={-122} r={9} fill={OUT} /><ellipse cx={244} cy={-104} rx={14} ry={10} fill={OUT} />{P('M -160,-40 C -220,-70 -230,-120 -200,-140', 'none', 10)}<rect x={60} y={-96} width={60} height={26} rx={6} fill="#3a6ae0" stroke={OUT} strokeWidth={4} /><text x={90} y={-76} textAnchor="middle" fontFamily="Alegreya Sans" fontWeight={800} fontSize={16} fill="#fff">K9</text></g>;
export const Coffee: React.FC<{x: number; y: number; s?: number}> = ({x, y, s = 1}) => <g transform={`translate(${x} ${y}) scale(${s})`}>{P('M -70,-90 L 70,-90 L 56,90 L -56,90 Z', '#f2f0ea')}{R(-80, -110, 160, 26, '#6a4228', 4, 8)}{R(-66, -20, 132, 50, '#b8643a', 0)}{[[-30, -150], [0, -170], [30, -150]].map(([sx, sy], i) => <path key={i} d={`M ${sx},${sy + 40} q 14,-20 0,-40`} stroke="#ffffff" strokeWidth={5} fill="none" opacity={0.6} />)}</g>;
export const Letter: React.FC<{x: number; y: number; s?: number; rot?: number}> = ({x, y, s = 1, rot = 0}) => <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>{R(-200, -130, 400, 260, '#f2e6c8', 6)}{P('M -200,-130 L 0,20 L 200,-130', 'none', 5)}<circle cx={0} cy={20} r={34} fill="#a8282a" stroke={OUT} strokeWidth={4} /></g>;
export const Boat: React.FC<{x: number; y: number; s?: number; yacht?: boolean}> = ({x, y, s = 1, yacht}) => <g transform={`translate(${x} ${y}) scale(${s})`}>{P(yacht ? 'M -400,0 L 420,0 L 340,120 L -340,120 Z' : 'M -300,0 L 300,0 L 240,90 L -240,90 Z', '#f2f0ea')}{yacht ? <g>{P('M -260,0 L -200,-120 L 240,-120 L 300,0 Z', '#f2f0ea')}{P('M -140,-120 L -100,-200 L 140,-200 L 180,-120 Z', '#e8e6e0')}{Array.from({length: 7}).map((_, i) => <rect key={i} x={-180 + i * 60} y={-100} width={40} height={40} fill="#3a5a7a" stroke={OUT} strokeWidth={3} />)}<path d="M -400,40 L 400,40" stroke="#2a6ab0" strokeWidth={10} /><text x={-200} y={96} fontFamily="Alegreya Sans" fontWeight={800} fontSize={44} fill="#2a3a5a">OTARIA</text></g> : <g>{P('M -200,0 L -180,-160 L 200,-160 L 220,0 Z', '#c8a878')}{R(-150, -130, 120, 80, '#8ac8e0', 4)}{R(20, -130, 120, 80, '#8ac8e0', 4)}{P('M -230,-160 L 0,-230 L 250,-160 Z', '#8a4a3a')}</g>}</g>;
export const Trunk: React.FC<{x: number; y: number; s?: number}> = ({x, y, s = 1}) => <g transform={`translate(${x} ${y}) scale(${s})`}>{R(-420, -60, 840, 300, '#c83a2e', SW, 20)}{R(-380, -40, 760, 230, '#1a1214', SW, 14)}{P('M -420,-60 L -360,-340 L 360,-340 L 420,-60 Z', '#a82e24')}<g opacity={0.95}>{P('M -120,180 C -130,80 -40,30 30,40 C 110,50 140,120 120,180 Z', '#3a2a2a')}<path d="M -40,120 q 20,-12 40,0" stroke="#7a6a6a" strokeWidth={4} fill="none" /></g><text x={0} y={-160} textAnchor="middle" fontFamily="Patua One" fontSize={120} fill="#ffe08a" stroke={OUT} strokeWidth={6}>?!</text></g>;
export const Stars: React.FC<{x: number; y: number; n: number; of?: number; s?: number; flash?: boolean}> = ({x, y, n, of = 5, s = 1, flash}) => <g transform={`translate(${x} ${y}) scale(${s})`}>{Array.from({length: of}).map((_, i) => <path key={i} transform={`translate(${i * 74} 0)`} d="M 0,-34 L 10,-11 L 34,-10 L 15,6 L 21,32 L 0,18 L -21,32 L -15,6 L -34,-10 L -10,-11 Z" fill={i < n ? (flash ? '#ffffff' : '#f2f0ea') : '#3a3a44'} stroke={OUT} strokeWidth={5} opacity={i < n ? 1 : 0.55} />)}</g>;
export const Photo: React.FC<{x: number; y: number; s?: number; rot?: number; children?: React.ReactNode}> = ({x, y, s = 1, rot = 0, children}) => <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>{R(-180, -210, 360, 420, '#f2efe8', 6, 4)}<clipPath id={`ph${x}${y}`}><rect x={-150} y={-180} width={300} height={300} /></clipPath><rect x={-150} y={-180} width={300} height={300} fill="#c8d8e8" stroke={OUT} strokeWidth={4} /><g clipPath={`url(#ph${x}${y})`}>{children}</g></g>;
export const Siren: React.FC<{f: number; strength?: number}> = ({f, strength = 0.35}) => { const ph = Math.floor(f / 6) % 2; return <g style={{mixBlendMode: 'screen'}}><rect x={0} y={0} width={960} height={1080} fill={ph ? '#ff2a3a' : '#2a5aff'} opacity={strength * (0.6 + 0.4 * Math.sin(f / 2))} /><rect x={960} y={0} width={960} height={1080} fill={ph ? '#2a5aff' : '#ff2a3a'} opacity={strength * (0.6 + 0.4 * Math.cos(f / 2))} /></g>; };
