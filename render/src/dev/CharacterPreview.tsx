// Rig test: nine poses gesturing with a beat every 20 frames (head tilt/nod, brows, arms).
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Character} from '../kit/Character';
import {CAST} from '../kit/cast';
const POSES = [['lucia', 'fists'], ['jason', 'crossed'], ['lucia', 'phone'], ['cal', 'wave'], ['lucia', 'point'], ['jason', 'handsup'], ['lucia', 'gun'], ['luciaPrison', 'cuffed'], ['mom', 'baby']];
export const CharacterPreview: React.FC<Record<string, unknown>> = () => {
  const f = useCurrentFrame(), beat = Math.exp(-((f % 20) / 3.5));
  return (
    <AbsoluteFill style={{backgroundColor: '#3a4a5a'}}>
      <svg viewBox="0 0 1920 1080" width="100%" height="100%">
        {POSES.map(([id, pose], i) => {
          const x = 220 + (i % 5) * 370, y = 260 + Math.floor(i / 5) * 520, ph = i * 1.3;
          return <g key={i} transform={`translate(${x} ${y}) scale(0.42)`}><Character lk={CAST[id] ?? CAST.lucia} expr="determined" pose={pose}
            head={{tilt: 3.2 * Math.sin(f / 30 * 2.8 + ph) - 2.5 * beat, nod: -5 * beat, brow: 5 * beat}} arm={{t: f / 30 + ph, amp: 1, beat}} look={[Math.sin(f / 9 + i), 0]} talk={i === 2 ? 0.5 + 0.4 * Math.sin(f) : 0} /></g>;
        })}
      </svg>
    </AbsoluteFill>
  );
};
