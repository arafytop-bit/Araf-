// City skylines (vice | liberty, any time of day) as depth planes: sky, drifting clouds, sun glow and rays, far
// skyline in haze, near skyline, ground, and a foreground frame (palms in Vice City, lamp posts in Liberty City).
import React from 'react';
import type {Layer} from '../Parallax';
import {Sky, Skyline, TOD} from '../Scene';
import {Clouds, HazeBand, SunGlow, Bokeh, DustInLight, ForegroundPalms, LampPost} from './common';

export type SceneArgs = {parts: string[]; f: number};
export const HAZE: Record<string, string> = {day: '#d8ecf8', sunset: '#ffb080', dusk: '#c87aa0', night: '#5a3a8a', grey: '#b8bcc4'};
export const SUN = (tod: string): [number, number] => (tod === 'sunset' || tod === 'dusk' ? [700, 600] : tod === 'day' ? [1600, 160] : [1500, 180]);

export const CITY_SCENES: Record<string, (a: SceneArgs) => Layer[]> = {
  city: ({parts, f}) => {
    const style = (parts[1] === 'liberty' ? 'liberty' : 'vice') as 'vice' | 'liberty', tod = ((parts[2] as TOD) || 'day'), night = tod === 'night';
    const sun = SUN(tod), hz = HAZE[tod] ?? HAZE.day;
    const ground = night ? '#1e1c28' : style === 'vice' ? '#d8c8a8' : '#6a5a52';
    return [
      {d: 0.05, name: 'sky', node: <Sky tod={tod} sun={sun} id={`cs${tod}`} />},
      {d: 0.1, name: 'clouds', node: <Clouds f={f} tod={tod} seed={`cc${style}`} />},
      {d: 0.16, name: 'sun', node: <SunGlow x={sun[0]} y={sun[1]} tod={tod} f={f} id={`c${tod}`} />},
      {d: 0.28, name: 'far', node: <g><Skyline style={style} y={760} night={night} seed="far" far /><HazeBand y0={480} y1={800} color={hz} opacity={night ? 0.28 : 0.38} id={`cf${tod}`} /></g>},
      {d: 0.5, name: 'near', node: <g><Skyline style={style} y={860} night={night} seed="near" /><HazeBand y0={760} y1={900} color={hz} opacity={0.18} id={`cn${tod}`} /></g>},
      {d: 0.72, name: 'ground', node: <rect x={-500} y={930} width={2920} height={520} fill={ground} stroke="#130b01" strokeWidth={5} />},
      {d: 1.12, name: 'air', node: night ? <Bokeh f={f} seed={`cb${style}`} n={12} colors={['#ff6ab8', '#6ad8ff', '#ffd27a']} /> : <DustInLight f={f} seed="cd" n={16} />, blur: night ? 3 : 1},
      {d: 1.34, name: 'frame', node: style === 'vice' ? <ForegroundPalms f={f} night={night} /> : <g><LampPost x={-30} f={f} night={night} /><LampPost x={1990} f={f} night={night} /></g>},
    ];
  },
};
