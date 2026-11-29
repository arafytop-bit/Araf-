// Street level (vice | liberty) as depth planes: sky, clouds, sun, far and near skylines, the street, then a lamp post
// or palms framing the edge and neon bokeh at night.
import React from 'react';
import type {Layer} from '../Parallax';
import {Sky, Skyline, Street, TOD} from '../Scene';
import {Clouds, HazeBand, SunGlow, Bokeh, DustInLight, ForegroundPalms, LampPost} from './common';
import {HAZE, SUN} from './City';
import type {SceneArgs} from './City';

export const STREET_SCENES: Record<string, (a: SceneArgs) => Layer[]> = {
  street: ({parts, f}) => {
    const style = (parts[1] === 'liberty' ? 'liberty' : 'vice') as 'vice' | 'liberty', tod = ((parts[2] as TOD) || 'day'), night = tod === 'night';
    const sun = tod === 'sunset' ? [800, 560] as [number, number] : SUN(tod), hz = HAZE[tod] ?? HAZE.day;
    return [
      {d: 0.05, name: 'sky', node: <Sky tod={tod} sun={sun} id={`ss${tod}`} />},
      {d: 0.1, name: 'clouds', node: <Clouds f={f} tod={tod} seed={`sc${style}`} n={5} />},
      {d: 0.16, name: 'sun', node: <SunGlow x={sun[0]} y={sun[1]} tod={tod} f={f} id={`s${tod}`} />},
      {d: 0.24, name: 'far', node: <g><Skyline style={style} y={700} night={night} seed="sfar" far /><HazeBand y0={430} y1={720} color={hz} opacity={night ? 0.25 : 0.35} id={`sf${tod}`} /></g>},
      {d: 0.44, name: 'near', node: <Skyline style={style} y={790} night={night} seed="snear" />},
      {d: 0.82, name: 'street', node: <g transform="translate(-480 0) scale(1.5 1)"><Street y={790} night={night} /></g>},
      {d: 1.12, name: 'air', node: night ? <Bokeh f={f} seed={`sb${style}`} n={14} colors={['#ff6ab8', '#6ad8ff', '#ffd27a', '#ff8a4a']} /> : <DustInLight f={f} seed="sd" n={14} />, blur: night ? 3 : 1},
      {d: 1.3, name: 'frame', node: <g>{style === 'vice' && <ForegroundPalms f={f} night={night} side="left" />}<LampPost x={1985} f={f} night={night} /></g>},
    ];
  },
};
