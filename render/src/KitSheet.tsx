import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Character, Expr, Pose} from './kit/Character';
import {CAST} from './kit/cast';
const ROWS: [string, Expr, Pose][][] = [
  [['lucia', 'smirk', 'down'], ['luciaKid', 'determined', 'fists'], ['jason', 'smile', 'crossed'], ['mom', 'smile', 'down'], ['dad', 'determined', 'fists'], ['raul', 'smirk', 'down'], ['lucia', 'determined', 'bat']],
  [['gunman', 'angry', 'gun'], ['brian', 'neutral', 'down'], ['mendez', 'angry', 'point'], ['giorgio', 'smirk', 'phone'], ['valentina', 'neutral', 'crossed'], ['abe', 'worried', 'down'], ['lucia', 'sad', 'baby']],
];
export const KitSheet: React.FC = () => (
  <AbsoluteFill style={{background: 'linear-gradient(#f3d9a4, #e2b06e)'}}>
    <svg viewBox="0 0 1920 1080" width="100%" height="100%">
      {ROWS.map((row, r) => row.map(([id, e, p], c) => (
        <g key={`${r}-${c}`} transform={`translate(${150 + c * 270} ${200 + r * 500}) scale(0.62)`}><Character lk={CAST[id]} expr={e} pose={p} /></g>
      )))}
    </svg>
  </AbsoluteFill>
);
