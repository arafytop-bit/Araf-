// Before/after preview of the screen-space grade (kit/Grade.tsx): one background's depth planes under the LayerPreview
// test camera (truck right + slow dolly), 1-2 characters with rim light and contact shadows, GradeOverlay on top.
// grade: false renders the current film look (no rim, no shadow, the film's plain vignette) for comparison.
// rim / shadow / premium / overlay toggle the pieces separately (cost measurements).
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, cancelRender, continueRender, delayRender, useCurrentFrame} from 'remotion';
import {ParallaxStage, Layer} from '../kit/Parallax';
import {sceneLayers} from '../kit/layers';
import {POSTER_IMAGES} from '../kit/layers/Poster';
import {Character} from '../kit/Character';
import {CAST} from '../kit/cast';
import {useFontsReady} from '../lib/fontsStrict';
import {ContactShadow, GradeOverlay, PREMIUM_FILTER, premiumFilterDefs, rimFilter, rimFilterDefs} from '../kit/Grade';

const SLOT: Record<string, number> = {LL: 330, L: 600, C: 960, R: 1320, RR: 1590};
const SIZE: Record<string, {s: number; y: number}> = {close: {s: 1.28, y: 430}, med: {s: 0.92, y: 470}, wide: {s: 0.62, y: 560}};

let bitmapsReady = false;
const useBitmaps = (need: boolean) => {
  const [ready, setReady] = useState(bitmapsReady || !need);
  const [handle] = useState(() => (ready ? null : delayRender('poster bitmaps')));
  useEffect(() => {
    if (ready) return;
    Promise.all(POSTER_IMAGES.map((src) => new Promise<void>((res, rej) => { const im = new Image(); im.onload = () => im.decode().then(() => res(), () => res()); im.onerror = () => rej(new Error(src)); im.src = src; })))
      .then(() => { bitmapsReady = true; setReady(true); }).catch((e) => cancelRender(e));
  }, [ready]);
  useEffect(() => { if (ready && handle !== null) continueRender(handle); }, [ready, handle]);
};

type Props = {bg: string; chars?: string[]; grade?: boolean; rim?: boolean; shadow?: boolean; overlay?: boolean; premium?: boolean; zEnd?: number; aperture?: number; strength?: number};
export const GradePreview: React.FC<Props> = ({bg, chars = [], grade = true, rim = true, shadow = true, overlay = true, premium = false, zEnd = 1.12, aperture = 0, strength = 1}) => {
  useFontsReady();
  useBitmaps(bg === 'poster');
  const f = useCurrentFrame(), u = f / 89;
  const cam = {cx: 860 + 200 * u, cy: 540 - 20 * u, z: 1 + (zEnd - 1) * u};
  const cs = chars.map((c) => c.match(/(\w+):(\w+):(\w+)@(\w+)\/(\w+)/)).filter(Boolean).map((m) => ({id: m![1], expr: m![2], pose: m![3], x: SLOT[m![4]] ?? 960, sz: SIZE[m![5]] ?? SIZE.med}));
  const useRim = grade && rim, useShadow = grade && shadow;
  const layers: Layer[] = [...(sceneLayers(bg, f) ?? [])];
  layers.push({d: 1, name: 'chars', node: <g>
    {useShadow && cs.map((c, i) => <ContactShadow key={`s${i}`} x={c.x} y={Math.min(1000, c.sz.y + 470 * c.sz.s)} w={460 * c.sz.s} bg={bg} />)}
    {cs.map((c, i) => <g key={i} transform={`translate(${c.x} ${c.sz.y}) scale(${c.sz.s})`}><g filter={useRim ? rimFilter(bg, c.x) : undefined}><Character lk={CAST[c.id] ?? CAST.lucia} expr={c.expr} pose={c.pose} /></g></g>)}
  </g>});
  return (
    <AbsoluteFill style={{backgroundColor: '#ff00ff'}}>
      <svg viewBox="0 0 1920 1080" width="100%" height="100%">
        <defs>
          <filter id="printTone" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0 0 0 1 0" /><feComponentTransfer><feFuncR type="table" tableValues="0.165 0.85" /><feFuncG type="table" tableValues="0.086 0.706" /><feFuncB type="table" tableValues="0.039 0.478" /></feComponentTransfer></filter>
          {/* the film's current vignette (LifeStory 'vig'), used for the "before" */}
          <radialGradient id="vig0" cx="0.5" cy="0.5" r="0.72"><stop offset="0.55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#120500" stopOpacity="0.55" /></radialGradient>
        </defs>
        {useRim && rimFilterDefs(bg)}
        {premium && premiumFilterDefs()}
        <g filter={premium ? PREMIUM_FILTER : undefined}><ParallaxStage cam={cam} layers={layers} aperture={aperture} /></g>
        {grade && overlay ? <GradeOverlay bg={bg} f={f} cam={cam} strength={strength} /> : <rect x={0} y={0} width={1920} height={1080} fill="url(#vig0)" />}
      </svg>
    </AbsoluteFill>
  );
};
