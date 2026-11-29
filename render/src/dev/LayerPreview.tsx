// Preview of one background's depth planes under a test camera move (truck left -> right + slow dolly in), with an
// optional character on the subject plane for scale. Frames 0, 45, 89 show the parallax.
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ParallaxStage, Layer} from '../kit/Parallax';
import {sceneLayers} from '../kit/layers';
import {Character} from '../kit/Character';
import {CAST} from '../kit/cast';
import {useFontsReady} from '../lib/fontsStrict';

const SLOT: Record<string, number> = {LL: 330, L: 600, C: 960, R: 1320, RR: 1590};
const SIZE: Record<string, {s: number; y: number}> = {close: {s: 1.28, y: 430}, med: {s: 0.92, y: 470}, wide: {s: 0.62, y: 560}};

export const LayerPreview: React.FC<{bg: string; chars?: string[]; aperture?: number; zEnd?: number}> = ({bg, chars = [], aperture = 0, zEnd = 1.12}) => {
  useFontsReady();
  const f = useCurrentFrame(), u = f / 89;
  const cam = {cx: 860 + 200 * u, cy: 540 - 20 * u, z: 1 + (zEnd - 1) * u};
  const layers: Layer[] = [...(sceneLayers(bg, f) ?? [])];
  layers.push({d: 1, name: 'chars', node: <g>{chars.map((c, i) => {
    const m = c.match(/(\w+):(\w+):(\w+)@(\w+)\/(\w+)/); if (!m) return null; const sz = SIZE[m[5]] ?? SIZE.med;
    return <g key={i} transform={`translate(${SLOT[m[4]] ?? 960} ${sz.y}) scale(${sz.s})`}><Character lk={CAST[m[1]] ?? CAST.lucia} expr={m[2]} pose={m[3]} /></g>;
  })}</g>});
  return (
    <AbsoluteFill style={{backgroundColor: '#ff00ff'}}>
      <svg viewBox="0 0 1920 1080" width="100%" height="100%">
        <defs><filter id="printTone" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0 0 0 1 0" /></filter></defs>
        <ParallaxStage cam={cam} layers={layers} aperture={aperture} />
      </svg>
    </AbsoluteFill>
  );
};
