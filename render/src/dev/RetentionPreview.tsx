// Owned by the elements / retention work package. Preview compositions (dev bundle only):
//  RetentionPreview: frame k = contact sheet k: element idle layer (sheens, glints, ink splatter, caret, pulses) and
//                    the Retention overlays, each cell a crop of the 1920x1080 frame at a chosen local frame t.
//  FilmFrames:       LifeStory at arbitrary film frames (props.frames[k] on frame k), so one render covers many stills.
import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import {useFontsReady} from '../lib/fontsStrict';
import {NameTag, Label, Stamp, Bubble, ListItem, WantedStars, Banner, Counter, HeroTitle, ChapterCard, Storybook, Note, CTA, Choice, EndScreen} from '../kit/Elements';
import {ImpactFrame, SpeedLines, EmphasisZoomBlur, LightSweep, KeywordPop, ProgressPips} from '../kit/Retention';
import {LifeStory} from '../LifeStory';

const INK = '#130b01';
const Backdrop: React.FC<{kind?: string}> = ({kind = 'day'}) => {
  const night = kind === 'night';
  return (
    <g>
      <linearGradient id={`bd${kind}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={night ? '#1c1a3a' : '#6fb4dc'} /><stop offset="1" stopColor={night ? '#6a3a6a' : '#f3cf98'} /></linearGradient>
      <rect x={-100} y={-100} width={2120} height={1280} fill={`url(#bd${kind})`} />
      {[[80, 520, 260], [380, 600, 200], [1500, 480, 300], [1760, 560, 220]].map(([x, y, w], i) => <rect key={i} x={x} y={y} width={w} height={900 - y} fill={night ? '#2c2846' : '#e9d2b0'} stroke={INK} strokeWidth={5} />)}
      <rect x={-100} y={860} width={2120} height={320} fill={night ? '#2a2432' : '#c8a46c'} stroke={INK} strokeWidth={5} />
      <g transform="translate(1380 640)"><rect x={-70} y={0} width={140} height={260} rx={50} fill="#d24a3a" stroke={INK} strokeWidth={6} /><circle cx={0} cy={-60} r={70} fill="#e8b48a" stroke={INK} strokeWidth={6} /></g>
    </g>
  );
};
type Cell = {crop: number[]; node: React.ReactNode; note: string; bg?: string};
const Grid: React.FC<{cols: number; rows: number; cells: Cell[]}> = ({cols, rows, cells}) => {
  const cw = 1920 / cols, ch = 1080 / rows;
  return (
    <g>{cells.map((c, i) => {
      const col = i % cols, row = Math.floor(i / cols), [x, y, w, h] = c.crop, k = Math.min(cw / w, ch / h);
      return (
        <g key={i} transform={`translate(${col * cw} ${row * ch})`}>
          <clipPath id={`cell${i}`}><rect width={cw} height={ch} /></clipPath>
          <g clipPath={`url(#cell${i})`}>
            <g transform={`scale(${k}) translate(${-x} ${-y})`}><Backdrop kind={c.bg} />{c.node}</g>
            <text x={10} y={26} fontFamily="Alegreya Sans" fontWeight={800} fontSize={20} fill="#ffffff" stroke="#000000" strokeWidth={4} paintOrder="stroke">{c.note}</text>
          </g>
          <rect width={cw} height={ch} fill="none" stroke="#000000" strokeWidth={3} />
        </g>
      );
    })}</g>
  );
};
const L = 1e6;   // "left" for elements that end on a cut (no fade)
const sheets = (): {cols: number; rows: number; cells: Cell[]}[] => {
  const lab = [300, 40, 1280, 540], tagA = [440, 165, 640, 270], tagB = [1180, 65, 640, 270], stp = [520, 520, 880, 371], note = [140, 590, 560, 236];
  const full = [0, 0, 1920, 1080];
  return [
    {cols: 3, rows: 4, cells: [
      ...[12, 17, 22].map((t) => ({crop: lab, note: `label t=${t}`, node: <Label t={t} left={L} text="BOHAN, LIBERTY CITY" x={960} y={160} target={[1380, 552]} />})),
      ...[13, 17, 21].map((t) => ({crop: lab, note: `gold label t=${t}`, node: <Label t={t} left={L} text="TWO YEARS LATER" x={960} y={160} gold />})),
      ...[15, 19, 23].map((t) => ({crop: tagA, note: `tag t=${t}`, node: <NameTag t={t} left={L} text="DAD" sub="FIRST COACH" x={760} y={300} />})),
      ...[14, 18, 22].map((t) => ({crop: tagB, note: `tag (corner) t=${t}`, node: <NameTag t={t} left={L} text="LUCIA CAMINOS" sub="AGE 6" x={1540} y={200} />})),
    ]},
    {cols: 3, rows: 4, cells: [
      ...[2, 3, 4, 5, 6, 8].map((t) => ({crop: stp, note: `stamp t=${t}`, node: <Stamp t={t} left={L} text="HANDS UP" x={960} y={740} />})),
      ...[9, 16, 34].map((t) => ({crop: note, note: `note t=${t}`, node: <Note t={t} left={L} text="HANDS UP. CHIN DOWN." />})),
      {crop: [560, 120, 1000, 422], note: 'bubble t=12', node: <Bubble t={12} left={L} text="Give up ONE man?" tip={[1330, 520]} side={-1} />},
      {crop: [120, 230, 1000, 422], note: 'list t=10', node: <ListItem t={10} left={L} text="A STOLEN CAR" icon="car" x={190} y={300} />},
      {crop: [1300, 50, 500, 211], note: 'stars t=26', node: <WantedStars t={26} left={L} n={5} />},
    ]},
    {cols: 3, rows: 3, cells: [
      {crop: full, note: 'banner t=16', node: <Banner t={16} left={L} text="THE CARTEL HEIST" />},
      {crop: [360, 560, 1200, 675], note: 'counter t=25', node: <Counter t={25} left={L} text="FLOOR 1 → 30" />},
      {crop: [960, 110, 900, 506], note: 'cta join t=14 (ring)', node: <CTA t={14} left={200} kind="join" press={60} />},
      {crop: [380, 80, 1160, 652], note: 'cta comment t=24', bg: 'night', node: <CTA t={24} left={200} kind="comment" />},
      {crop: [440, 260, 1040, 585], note: 'choice t=30', node: <Choice t={30} left={L} text="END THIS?" f={20} />},
      {crop: full, note: 'end t=40', node: <EndScreen t={40} left={200} text="Did you jump? Or stand your ground?" ask="Tell me which ending you got." />},
      {crop: [60, 560, 1000, 562], note: 'hero title t=24', node: <HeroTitle t={24} left={L} text="LUCIA CAMINOS" sub="(that's you)" />},
      {crop: full, note: 'chapter t=30', node: <ChapterCard t={30} dur={72} numeral="III" title="THE KEYS" />},
      {crop: full, note: 'storybook t=40', node: <Storybook t={40} dur={72} title="PROLOGUE" name="LUCIA CAMINOS" kid="luciaKid" age="age 6" />},
    ]},
    {cols: 3, rows: 3, cells: [
      {crop: full, note: 'ImpactFrame t=0', node: <g><Stamp t={2} left={L} text="BUSTED" x={960} y={560} /><ImpactFrame t={0} cx={960} cy={560} /></g>},
      {crop: full, note: 'ImpactFrame t=1', node: <g><Stamp t={3} left={L} text="BUSTED" x={960} y={560} /><ImpactFrame t={1} cx={960} cy={560} /></g>},
      {crop: full, note: 'SpeedLines t=1', node: <SpeedLines t={1} cx={1380} cy={560} />},
      {crop: full, note: 'SpeedLines t=3', node: <SpeedLines t={3} cx={1380} cy={560} />},
      {crop: full, note: 'EmphasisZoomBlur t=1', bg: 'night', node: <EmphasisZoomBlur t={1} cx={1380} cy={560} />},
      {crop: full, note: 'EmphasisZoomBlur t=4', node: <EmphasisZoomBlur t={4} cx={1380} cy={560} />},
      {crop: full, note: 'LightSweep t=6', node: <LightSweep t={6} dir={1} />},
      {crop: [300, 20, 1320, 742], note: 'KeywordPop t=4 + gold label', node: <g><KeywordPop t={4} x={960} y={160 - 0.35 * 64} text="TWO YEARS LATER" /><Label t={4} left={L} text="TWO YEARS LATER" x={960} y={160} gold /></g>},
      {crop: [60, 50, 640, 360], note: 'ProgressPips t=20', node: <ProgressPips index={3} total={13} t={20} label="III" />},
    ]},
  ];
};
export const RetentionPreview: React.FC = () => {
  useFontsReady();
  const all = sheets(), sh = all[Math.min(all.length - 1, useCurrentFrame())];
  return (
    <AbsoluteFill style={{backgroundColor: '#202020'}}>
      <svg viewBox="0 0 1920 1080" width="100%" height="100%">
        <defs>
          <filter id="printTone" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0 0 0 1 0" /><feComponentTransfer><feFuncR type="table" tableValues="0.165 0.85" /><feFuncG type="table" tableValues="0.086 0.706" /><feFuncB type="table" tableValues="0.039 0.478" /></feComponentTransfer></filter>
          <filter id="stampWear" x="-10%" y="-20%" width="120%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={1} seed={4} result="n" /><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.4 0 0 0 2.15" result="m" /><feComposite in="SourceGraphic" in2="m" operator="in" /></filter>
        </defs>
        <Grid {...sh} />
      </svg>
    </AbsoluteFill>
  );
};
// LifeStory at film frame props.frames[k] on composition frame k (a Sequence shifted so its child sees that frame)
export const FilmFrames: React.FC<{frames: number[]}> = ({frames}) => {
  const k = useCurrentFrame(), f = frames[Math.min(frames.length - 1, k)] ?? 0;
  return <Sequence from={k - f} layout="none"><LifeStory /></Sequence>;
};
