// The wanted-poster scene as depth planes: wall (d 0.9) -> paper and print (d 1, the subject plane, so the poster's
// list items stay glued to it) -> drifting dust in front (d 1.35). The look is the calibrated Phase-1.5 poster.
import React from 'react';
import {random, staticFile} from 'remotion';
import type {Layer} from '../Parallax';
import type {SceneArgs} from './City';
import {Character} from '../Character';
import {CAST} from '../cast';

export const POSTER_IMAGES = ['hq/wall.png', 'hq/paper_main.png'].map((p) => staticFile(p));
// paper and print scaled about the pin (0.92) so the REWARD line clears the platform caption band
export const POSTER_T = 'translate(962 40) scale(0.92) translate(-962 -40)';

const Wall: React.FC = () => (
  <g>
    <image href={POSTER_IMAGES[0]} x={-427 * 2.2482 - 120} y={-240 * 2.2482 - 60} width={1708 * 2.2482 + 240} height={960 * 2.2482 + 120} preserveAspectRatio="none" />
    {/* warm key light from upper left, falling off toward the corners */}
    <radialGradient id="posterKey" cx="0.42" cy="0.35" r="0.75"><stop offset="0" stopColor="#ffd9a0" stopOpacity="0.16" /><stop offset="1" stopColor="#1a0800" stopOpacity="0.42" /></radialGradient>
    <rect x={-400} y={-300} width={2720} height={1680} fill="url(#posterKey)" />
  </g>
);

export const PosterPaper: React.FC<{f: number; marks: number}> = ({marks}) => (
  <g transform={POSTER_T}>
    <image href={POSTER_IMAGES[1]} x={610} y={34} width={709} height={1004} preserveAspectRatio="none" style={{filter: 'drop-shadow(10px 18px 6px rgba(18,4,0,0.8))'}} />
    <circle cx={962} cy={70} r={12} fill="#3e3846" stroke="#141016" strokeWidth={3} />
    <rect x={662} y={84} width={603} height={900} fill="none" stroke="#120400" strokeWidth={4.5} /><rect x={674} y={96} width={579} height={876} fill="none" stroke="#120400" strokeWidth={2.2} />
    <text x={962} y={196} textAnchor="middle" fontFamily="Bitter" fontWeight={900} fontSize={104} fill="#120400" letterSpacing="0.09em">WANTED</text>
    <line x1={716} x2={1210} y1={216} y2={216} stroke="#120400" strokeWidth={3.4} />
    <g filter="url(#printTone)"><clipPath id="pbox"><rect x={742} y={232} width={442} height={300} /></clipPath><rect x={742} y={232} width={442} height={300} fill="#e8d2a0" /><g clipPath="url(#pbox)"><g transform="translate(962 372) scale(0.6)"><Character lk={CAST.lucia} expr="smirk" pose="down" /></g></g></g>
    <rect x={742} y={232} width={442} height={300} fill="none" stroke="#120400" strokeWidth={3.4} />
    <text x={962} y={596} textAnchor="middle" fontFamily="Bitter" fontWeight={900} fontSize={56} fill="#120400" letterSpacing="0.03em">LUCIA CAMINOS</text>
    <text x={962} y={640} textAnchor="middle" fontFamily="Bitter" fontWeight={900} fontSize={22} fill="#120400" letterSpacing="0.3em">WANTED FOR</text>
    <line x1={716} x2={860} y1={633} y2={633} stroke="#120400" strokeWidth={2.2} /><line x1={1064} x2={1210} y1={633} y2={633} stroke="#120400" strokeWidth={2.2} />
    <line x1={716} x2={1214} y1={900} y2={900} stroke="#3a2410" strokeWidth={2} />
    <text x={790} y={944} fontFamily="Bitter" fontWeight={800} fontSize={26} fill="#2e1004" letterSpacing="0.32em">REWARD</text>
    <text x={1010} y={952} fontFamily="Bitter" fontWeight={900} fontSize={52} fill="#7a1a0a">{'$ ' + '?'.repeat(Math.max(1, marks))}</text>
  </g>
);

// slow dust drifting through the key light, three sizes; never over the poster's text block for long
const Dust: React.FC<{f: number}> = ({f}) => (
  <g>
    {Array.from({length: 26}).map((_, i) => {
      const r = 2 + random(`pd${i}`) * 5, sp = 0.15 + random(`pv${i}`) * 0.35;
      const x = (random(`px${i}`) * 2600 - 340 + f * sp * 1.6) % 2600 - 340, y = random(`py${i}`) * 1300 - 100 - (f * sp * 0.6) % 160;
      const tw = 0.35 + 0.35 * Math.sin(f / (20 + random(`pt${i}`) * 30) + i);
      return <circle key={i} cx={x} cy={y} r={r} fill="#ffe6bc" opacity={tw * 0.55} />;
    })}
  </g>
);

// `marks` (number of "?" on the reward line) is filled in by the film from the plan; default 4
export const POSTER_SCENES: Record<string, (a: SceneArgs & {marks?: number}) => Layer[]> = {
  poster: ({f, marks}) => [
    {d: 0.9, name: 'wall', node: <Wall />},
    {d: 1.0, name: 'paper', node: <PosterPaper f={f} marks={marks ?? 4} />},
    {d: 1.35, name: 'dust', node: <Dust f={f} />, blur: 1.2},
  ],
};
