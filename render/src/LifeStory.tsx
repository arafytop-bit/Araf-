// Data-driven life-story composition: everything (cuts, camera, characters, elements, chapter cards, FX) comes from
// edit_plan.json, which the template's p03_plan.py builds from the word alignment. No timestamps live in this file.
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, cancelRender, continueRender, delayRender, random, staticFile, useCurrentFrame} from 'remotion';
import plan from './data/edit_plan.json';
import {useFontsReady} from './lib/fontsStrict';
import probeItems from './data/probe_items.json';
import safeArea from './data/safe_area.json';
import {Character} from './kit/Character';
import {CAST} from './kit/cast';
import {Sky, Skyline, Palm, Street, Interior, Sea, Bridge, Mangroves, Car, Plane, Phone, Bag, Statue, Drive, AnkleMonitor, Money, Dog, Coffee, Letter, Boat, Trunk, Photo, Siren, TOD} from './kit/Scene';
import {NameTag, Label, Stamp, Bubble, ListItem, WantedStars, Banner, Counter, HeroTitle, ChapterCard, Storybook, Note, CTA, Choice, EndScreen} from './kit/Elements';

const PL: any = plan;
// Bitmaps are SVG <image>s, which do not hold the frame while they load: fetch + decode them all before any tab
// captures its first frame, and keep the poster's images mounted (display:none when unused) so they never reload.
const IMAGES = ['hq/wall.png', 'hq/paper_main.png', 'hq/dither_tile.png'].map((p) => staticFile(p));
let imagesReady = false; let imagesPromise: Promise<void> | null = null;
const preloadImages = () => {
  imagesPromise = imagesPromise ?? Promise.all(IMAGES.map((src) => new Promise<void>((res, rej) => {
    const im = new Image();
    im.onload = () => { im.decode().then(() => res(), () => res()); };
    im.onerror = () => rej(new Error('image failed to load: ' + src));
    im.src = src;
  }))).then(() => { imagesReady = true; });
  return imagesPromise;
};
const useImagesReady = () => {
  const [ready, setReady] = useState(imagesReady);
  const [handle] = useState(() => (imagesReady ? null : delayRender('scene bitmaps')));
  useEffect(() => { if (!ready) preloadImages().then(() => setReady(true)).catch((e) => cancelRender(e)); }, [ready]);
  useEffect(() => { if (ready && handle !== null) continueRender(handle); }, [ready, handle]);
  return ready;
};
const SAFE_Y1 = (safeArea as any).y1 as number;
const SLOT: Record<string, number> = {LL: 330, L: 600, C: 960, R: 1320, RR: 1590};
const SIZE: Record<string, {s: number; y: number}> = {close: {s: 1.28, y: 430}, med: {s: 0.92, y: 470}, wide: {s: 0.62, y: 560}};

function findShot(f: number) {
  const sh = PL.shots; let lo = 0, hi = sh.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (sh[m].start_f <= f) lo = m; else hi = m - 1; }
  return sh[lo];
}

const Background: React.FC<{bg: string; f: number}> = ({bg, f}) => {
  const [kind, a, b, c] = bg.split(':');
  const tod = (k: string | undefined, d: TOD): TOD => (k as TOD) || d;
  switch (kind) {
    case 'city': { const t = tod(b, 'day'), night = t === 'night'; return (<g><Sky tod={t} sun={t === 'sunset' || t === 'dusk' ? [700, 600] : t === 'day' ? [1600, 160] : [1500, 180]} id="c" /><Skyline style={a as any} y={760} night={night} seed="far" far /><Atmos tod={t} sun={t === 'sunset' || t === 'dusk' ? [700, 600] : [1600, 160]} hy={760} /><Skyline style={a as any} y={860} night={night} seed="near" />{R0(night, a)}{a === 'vice' && <g><Palm x={180} y={1000} s={1.25} night={night} /><Palm x={1760} y={1010} s={1.1} lean={-1} night={night} /></g>}</g>); }
    case 'street': { const t = tod(b, 'day'), night = t === 'night'; return (<g><Sky tod={t} sun={t === 'sunset' ? [800, 560] : [1600, 160]} id="st" /><Skyline style={a as any} y={700} night={night} seed="sfar" far /><Atmos tod={t} sun={t === 'sunset' ? [800, 560] : [1600, 160]} hy={700} /><Skyline style={a as any} y={790} night={night} seed="snear" /><Street y={790} night={night} />{a === 'vice' && <g><Palm x={140} y={860} s={1.05} night={night} /><Palm x={1800} y={860} s={0.95} lean={-1} night={night} /></g>}</g>); }
    case 'room': return <Interior room={a as any} tod={tod(b, 'day')} style={(c as any) || 'vice'} />;
    case 'penthouse': return <Interior room="penthouse" tod="night" style="vice" />;
    case 'sea': { const t = tod(a, 'day'); return (<g><Sky tod={t} sun={t === 'night' ? [1500, 180] : [1500, 380]} id="sea" /><Skyline style="vice" y={700} night={t === 'night'} seed="seafar" far /><Atmos tod={t} sun={t === 'night' ? [1500, 180] : [1500, 380]} hy={700} /><Sea y={700} night={t === 'night'} /></g>); }
    case 'bridge': return (<g><Sky tod="night" sun={[300, 170]} id="br" /><Skyline style="vice" y={640} night seed="brf" far /><Sea y={640} night /><Bridge /></g>);
    case 'mangroves': return (<g><Sky tod="sunset" sun={[1400, 520]} id="mg" /><Atmos tod="sunset" sun={[1400, 520]} hy={760} /><Mangroves /></g>);
    case 'poster': return <PosterScene f={f} />;   // bitmaps are drawn by PosterBitmaps (always mounted)
    default: return (<g><rect x={-60} y={-60} width={2040} height={1200} fill="#0b0705" /><radialGradient id="spot"><stop offset="0" stopColor="#3a2418" /><stop offset="1" stopColor="#0b0705" /></radialGradient><ellipse cx={960} cy={560} rx={760} ry={520} fill="url(#spot)" /></g>);
  }
};
const Atmos: React.FC<{tod: string; sun: number[]; hy: number}> = ({tod, sun, hy}) => {
  if (tod === 'night') return <g><linearGradient id="hzN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5a3a8a" stopOpacity="0" /><stop offset="1" stopColor="#ff4fa8" stopOpacity="0.22" /></linearGradient><rect x={-60} y={hy - 260} width={2040} height={260} fill="url(#hzN)" style={{mixBlendMode: 'screen'}} /></g>;
  const warm = tod === 'sunset' || tod === 'dusk';
  return (
    <g style={{mixBlendMode: 'screen'}}>
      <radialGradient id={`glow${tod}`}><stop offset="0" stopColor={warm ? '#ffc070' : '#ffffff'} stopOpacity={warm ? 0.55 : 0.25} /><stop offset="1" stopColor={warm ? '#ff8a50' : '#ffffff'} stopOpacity="0" /></radialGradient>
      <circle cx={sun[0]} cy={sun[1]} r={warm ? 620 : 420} fill={`url(#glow${tod})`} />
      {warm && [100, 118, 136, 64, 80].map((a, i) => { const r0 = 140, r1 = 1600, w = 3.2; const p = (ang: number, r: number) => `${sun[0] + r * Math.cos(ang * Math.PI / 180)},${sun[1] - r * Math.sin(ang * Math.PI / 180)}`; return <path key={i} d={`M ${p(a - 1, r0)} L ${p(a - w, r1)} L ${p(a + w, r1)} L ${p(a + 1, r0)} Z`} fill="#ffe0b0" opacity={0.09} />; })}
      <linearGradient id={`hz${tod}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={warm ? '#ff9a60' : '#ffffff'} stopOpacity="0" /><stop offset="1" stopColor={warm ? '#ff9a60' : '#ffffff'} stopOpacity={warm ? 0.32 : 0.22} /></linearGradient>
      <rect x={-60} y={hy - 220} width={2040} height={220} fill={`url(#hz${tod})`} />
    </g>
  );
};
const R0 = (night: boolean, style: string) => <rect x={-60} y={940} width={2040} height={200} fill={night ? '#1e1c28' : style === 'vice' ? '#d8c8a8' : '#6a5a52'} stroke="#130b01" strokeWidth={5} />;

// the paper is scaled about its pin (0.92) so the REWARD line sits above the platform caption band; poster lists use
// the same transform (ElementLayer) so they move with the paper under the camera
export const POSTER_T = 'translate(962 40) scale(0.92) translate(-962 -40)';
const PosterBitmaps: React.FC<{on: boolean}> = ({on}) => (
  <g display={on ? 'inline' : 'none'}>
    <image href={IMAGES[0]} x={-427 * 2.2482} y={-240 * 2.2482} width={1708 * 2.2482} height={960 * 2.2482} preserveAspectRatio="none" />
    <g transform={POSTER_T}><image href={IMAGES[1]} x={610} y={34} width={709} height={1004} preserveAspectRatio="none" style={{filter: 'drop-shadow(10px 18px 6px rgba(18,4,0,0.8))'}} /></g>
  </g>
);
const rewardMarks = (f: number) => 1 + PL.elements.filter((e: any) => e.type === 'list' && findShot(e.start_f).bg === 'poster' && f >= e.start_f && f < e.end_f && f - e.start_f >= 6).length;
const PosterScene: React.FC<{f: number}> = ({f}) => (
  <g>
    <g transform={POSTER_T}>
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
    <text x={1010} y={952} fontFamily="Bitter" fontWeight={900} fontSize={52} fill="#7a1a0a">{'$ ' + '?'.repeat(rewardMarks(f))}</text>
    </g>
  </g>
);

const Prop: React.FC<{p: any; f: number}> = ({p, f}) => {
  const {kind, arg, x, y, s} = p;
  switch (kind) {
    case 'car': return arg === 'police' ? <Car x={x} y={y} s={s} police /> : <Car x={x} y={y} s={s} color={arg || '#c83a2e'} />;
    case 'palm': return <Palm x={x} y={y} s={s} />;
    case 'phone': return <Phone x={x} y={y} s={s} app={arg || 'message'} amount="$212.00" />;
    case 'monitor': return <AnkleMonitor x={x} y={y} s={s} blink={Math.floor(f / 15) % 2 === 0} />;
    case 'coffee': return <Coffee x={x} y={y} s={s} />;
    case 'bag': return <Bag x={x} y={y} s={s} />;
    case 'statue': return <Statue x={x} y={y} s={s} />;
    case 'drive': return <Drive x={x} y={y} s={s} glow={arg === 'glow'} />;
    case 'boat': return <Boat x={x} y={y + Math.sin(f / 20) * 4} s={s} yacht={arg === 'yacht'} />;
    case 'plane': return <Plane x={x} y={y} s={s} sea={arg === 'sea'} rot={-4} />;
    case 'money': return <Money x={x} y={y} s={s} />;
    case 'dog': return <Dog x={x} y={y} s={s} />;
    case 'trunk': return <Trunk x={x} y={y} s={s} />;
    case 'letter': return <Letter x={x} y={y} s={s} rot={-6} />;
    case 'photo': return <Photo x={x} y={y} s={s} rot={4}><g transform="translate(-20 20) scale(0.5)"><Character lk={CAST.lucia} expr="smile" /></g><g transform="translate(90 40) scale(0.42)"><Character lk={CAST.jason} expr="smile" /></g></Photo>;
    default: return null;
  }
};

const Chars: React.FC<{chars: any[]; f: number}> = ({chars, f}) => (
  <g>{chars.map((c, i) => {
    const sz = SIZE[c.size] ?? SIZE.med; const x = SLOT[c.slot] ?? 960;
    const breathe = Math.sin(f / 30 * Math.PI * 2 * 0.22 + i) * 3;
    const blink = ((f + Math.floor(random(`bl${c.id}${i}`) * 90)) % 112) < 3;
    const lk = CAST[c.id] ?? CAST.lucia;
    return <g key={i} transform={`translate(${x} ${sz.y + breathe}) scale(${sz.s})`}><Character lk={lk} expr={c.expr} pose={c.pose} flip={c.flip} blink={blink} /></g>;
  })}</g>
);

const FX: React.FC<{fx: string[]; t: number; f: number}> = ({fx, t, f}) => (
  <g>
    {fx.includes('siren') && <Siren f={f} strength={0.2} />}
    {fx.includes('fire') && <g style={{mixBlendMode: 'screen'}}><linearGradient id="fireG" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ff7a20" stopOpacity="0.75" /><stop offset="1" stopColor="#ff3a10" stopOpacity="0" /></linearGradient><rect x={0} y={420} width={1920} height={660} fill="url(#fireG)" />{Array.from({length: 14}).map((_, i) => <path key={i} d={`M ${i * 145},1080 q ${30 + Math.sin(f / 5 + i) * 20},${-180 - Math.sin(f / 7 + i * 2) * 60} 70,-${260 + Math.cos(f / 6 + i) * 70} q 20,${120} 70,${260}`} fill={i % 2 ? '#ffb030' : '#ff6a20'} opacity={0.55} />)}</g>}
    {fx.includes('flash') && t < 3 && <rect x={0} y={0} width={1920} height={1080} fill="#fff6e6" opacity={[0.92, 0.6, 0.28][t]} />}
    {fx.includes('rewind') && <g>{Array.from({length: 18}).map((_, i) => <rect key={i} x={0} y={((i * 67 + f * 23) % 1140) - 30} width={1920} height={6 + (i % 3) * 4} fill="#ffffff" opacity={0.12} />)}<rect x={0} y={(f * 41) % 1080} width={1920} height={40} fill="#ffffff" opacity={0.08} /></g>}
    {fx.includes('splash') && t < 40 && <g>{[0, 1, 2].map((k) => <ellipse key={k} cx={960} cy={900} rx={(t + k * 6) * 22} ry={(t + k * 6) * 7} fill="none" stroke="#e8f6ff" strokeWidth={10 - k * 3} opacity={Math.max(0, 1 - (t + k * 6) / 40)} />)}</g>}
    {fx.includes('glass') && <g><rect x={900} y={0} width={120} height={1080} fill="#bfe0f0" opacity={0.28} stroke="#130b01" strokeWidth={6} /><path d="M 920,80 L 990,10 M 930,240 L 1010,160" stroke="#ffffff" strokeWidth={10} opacity={0.4} /></g>}
  </g>
);

function camNums(sh: any, f: number) {
  const t = f - sh.start_f;
  // R10 idle push-in ~1.2 %/s; on long holds it eases out toward +7 % instead of growing without limit
  const pz = 0.012 * t / 30, push = pz <= 0.048 ? pz : 0.048 + 0.022 * Math.tanh((pz - 0.048) / 0.022);
  let s = 1 + push, cx = 960, cy = 540;
  if (sh.frame?.kind === 'close' && sh.frame.focus) {
    const c = sh.chars.find((k: any) => k.slot === sh.frame.focus);
    const already = c && c.size === 'close';
    const sz = SIZE[c?.size ?? 'med'] ?? SIZE.med;
    let z = already ? 1.08 : 1.5; cx = SLOT[sh.frame.focus] ?? 960; cy = sz.y + 40;
    if (sh.props?.length) {
      // a close-up never crops a scene prop: the window holds every prop's body, keeps the prop's lowest part (where
      // its text sits) above the caption band, and keeps the focus character's head in frame
      const xs = [...sh.props.map((p: any) => p.x), ...sh.chars.map((k: any) => SLOT[k.slot] ?? 960)], x0 = Math.min(cx, ...xs) - 230, x1 = Math.max(cx, ...xs) + 230;
      const yb = Math.max(...sh.props.map((p: any) => p.y + 125 * p.s));
      const top = Math.min(sz.y - 190 * sz.s, ...sh.props.map((p: any) => p.y - 250 * p.s));   // head / prop tops
      z = Math.max(1.0, Math.min(z, 1920 / (x1 - x0), (SAFE_Y1 - 100) / Math.max(1, yb - top)));
      cx = Math.min(x0 + 960 / z, Math.max(x1 - 960 / z, cx));
      cy = Math.max(cy, yb - (SAFE_Y1 - 10 - 540) / z); cy = Math.min(cy, top + (540 - 90) / z);
    }
    s *= z;
  } else if (sh.frame?.kind === 'tight') {
    // props/background-only beats: a tighter reframe on the props (never below 1.12x, so the cut always reads)
    let z = 1.18;
    if (sh.props?.length) {
      const xs = sh.props.map((p: any) => p.x), x0 = Math.min(...xs) - 260, x1 = Math.max(...xs) + 260;
      const yb = Math.max(...sh.props.map((p: any) => p.y + 125 * p.s)), top = Math.min(...sh.props.map((p: any) => p.y - 250 * p.s));
      z = Math.max(1.12, Math.min(z, 1920 / (x1 - x0), (SAFE_Y1 - 100) / Math.max(1, yb - top)));
      cx = (x0 + x1) / 2; cy = Math.max(540, yb - (SAFE_Y1 - 10 - 540) / z); cy = Math.min(cy, top + (540 - 90) / z);
    }
    s *= z;
  }
  if (sh.cut_in && t < 4) s *= 1.22 - 0.22 * (1 - Math.pow(1 - t / 4, 2));   // cut-in settle (4 f)
  const tx = 960 - cx * s, ty = 540 - cy * s;
  return {s, tx: Math.min(0, Math.max(1920 - 1920 * s, tx)), ty: Math.min(0, Math.max(1080 - 1080 * s, ty))};
}
function camera(sh: any, f: number) { const c = camNums(sh, f); return `translate(${c.tx} ${c.ty}) scale(${c.s})`; }
// a point above a character's head, in screen space at frame f (for arrows and bubble tails)
function headTop(sh: any, f: number, c: any, gap = 28) {
  const sz = SIZE[c.size] ?? SIZE.med, wx = SLOT[c.slot] ?? 960, wy = sz.y - 175 * sz.s - gap, k = camNums(sh, f);
  return [k.s * wx + k.tx, k.s * wy + k.ty];
}
const GOLD = /(LATER|AGO|YEARS?|MONTHS?|WEEKS?|\bAGE\b|REWIND|RATING|\/10|◀◀|\b(19|20)\d\d\b)/;
const firstTitle = (PL.elements.find((e: any) => e.type === 'title')?.text ?? '') as string;
// "you, age N" under the storybook picture: the first name tag after the card that carries an age
const storyAge = (f: number) => { const e = PL.elements.find((x: any) => x.type === 'tag' && x.start_f >= f && /AGE\s*\d+/i.test(x.extra ?? '')); return e ? e.extra.toLowerCase() : undefined; };

const TAGID: Record<string, string[]> = {lucia: ['LUCIA'], luciaKid: ['LUCIA'], jason: ['JASON'], dad: ['DAD'], mom: ['MOM', 'MIA'], cal: ['CAL'], brian: ['BRIAN'], joe: ['JOE'], kat: ['KAT'], mattia: ['MATTIA'], burim: ['BURIM'], mendez: ['MÉNDEZ', 'MENDEZ'], raul: ['RAUL'], abe: ['ABE'], valentina: ['VALENTINA'], andres: ['ANDRÉS', 'ANDRES'], kordell: ['KORDELL'], giorgio: ['GIORGIO'], camila: ['CAMILA'], danica: ['DANICA'], vicki: ['VICKI'], dunk: ['DUNK']};
const tagMatch = (text: string, id: string) => (TAGID[id] ?? []).some((n) => text.toUpperCase().includes(n)) || (text.includes('TOMÁS') && id.startsWith('lucia'));
const CUTS = new Set<number>([...PL.shots.map((s: any) => s.start_f), ...PL.chapters.map((c: any) => c.start_f), PL.total_frames]);
const ElementLayer: React.FC<{f: number; only?: number; probeP?: boolean}> = ({f, only, probeP}) => {
  const act = only !== undefined ? [PL.elements[only]] : PL.elements.filter((e: any) => f >= e.start_f && f < e.end_f);
  return (
    <g>{act.map((e: any, i: number) => {
      const t = f - e.start_f, left = CUTS.has(e.end_f) ? 1e6 : e.end_f - f;
      const sh = findShot(e.start_f); const c0 = sh.chars?.[0]; const side = c0 ? (SLOT[c0.slot] ?? 960) : 960;
      const onPoster = sh.bg === 'poster';
      switch (e.type) {
        case 'tag': { const who = sh.chars?.find((c: any) => tagMatch(e.text, c.id)) ?? c0; const sx = who ? (SLOT[who.slot] ?? 960) : 960; const big = who?.size === 'close';
          const tx = big ? (sx >= 960 ? Math.max(420, sx - 560) : Math.min(1500, sx + 560)) : Math.min(1540, Math.max(380, sx + (sx > 960 ? -330 : 330)));
          return <NameTag key={i} t={t} left={left} text={e.text} sub={e.extra} x={tx} y={big ? 300 : 200} />; }
        case 'label': { const gold = GOLD.test(e.text.toUpperCase()); const cs = findShot(f); const who = cs.chars?.[0];
          return <Label key={i} t={t} left={left} text={e.text} x={960} y={160} gold={gold} target={who && !onPoster ? headTop(cs, f, who) : null} />; }
        case 'stamp': { const n = sh.chars?.length ?? 0; const free = n === 1 && side !== 960;
          return <Stamp key={i} t={t} left={left} text={e.text} x={free ? (side > 960 ? 620 : 1300) : 960} y={free ? 560 : 740} />; }
        case 'bubble': { const cs = findShot(f); const who = cs.chars?.find((c: any) => c.slot === e.extra) ?? cs.chars?.[0];
          const tip = who ? headTop(cs, f, who, 18) : [960, 420]; return <Bubble key={i} t={t} left={left} text={e.text} tip={tip} side={tip[0] < 960 ? 1 : -1} />; }
        case 'list': { if (!onPoster) return <ListItem key={i} t={t} left={left} text={e.text} icon={e.extra} x={190} y={300 + e.index * 140} />;
          const step = Math.min(74, 148 / Math.max(1, (e.of ?? 3) - 1));   // rows between WANTED FOR and the REWARD rule
          return <g key={i} transform={camera(findShot(f), f)}><g transform={POSTER_T}>{probeP && <rect x={674} y={96} width={579} height={876} fill="#000" />}<g transform="translate(962 0) scale(0.8) translate(-962 0)"><ListItem t={t} left={left} text={e.text} icon={e.extra} x={720 / 0.8 - 120} y={(712 + e.index * step) / 0.8} onPaper /></g></g></g>; }
        case 'stars': return <WantedStars key={i} t={t} left={left} n={parseInt(e.text, 10)} />;
        case 'banner': return <Banner key={i} t={t} left={left} text={e.text} />;
        case 'counter': return <Counter key={i} t={t} left={left} text={e.text} />;
        case 'title': return <HeroTitle key={i} t={t} left={left} text={e.text} sub={e.extra} />;
        case 'note': return <Note key={i} t={t} left={left} text={e.text} />;
        case 'cta': return <CTA key={i} t={t} left={e.end_f - f} kind={e.extra} press={e.press_f !== undefined ? e.press_f - e.start_f : undefined} />;
        case 'choice': return <Choice key={i} t={t} left={left} text={e.text} f={f} />;
        case 'end': return <EndScreen key={i} t={t} left={e.end_f - f} text={e.text} ask={e.extra} />;
        default: return null;
      }
    })}</g>
  );
};

const Dust: React.FC<{f: number}> = ({f}) => (
  <g style={{mixBlendMode: 'screen'}}>{Array.from({length: 22}).map((_, i) => {
    const x = (random(`dx${i}`) * 1920 + f * (0.3 + random(`dv${i}`) * 0.5)) % 1920, y = random(`dy${i}`) * 1080 - (f * 0.15 * random(`du${i}`)) % 200;
    const r = 4 + random(`dr${i}`) * 7, op = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(f / 25 + i));
    return <g key={i} opacity={op}><circle cx={x} cy={y} r={r * 1.8} fill="#ffe4bc" opacity={0.12} /><circle cx={x} cy={y} r={r * 0.6} fill="#fff6e0" opacity={0.7} /></g>;
  })}</g>
);

// One frame of the film. `probe` (checks only) renders a single element, the scene's own text, or a chapter card on
// magenta, in text-only (T) or no-text (P) mode, so p05_check.py can measure safe areas and overflow in pixels.
type Probe = {k: 'el' | 'scene' | 'chap'; i: number; f: number; m: 'T' | 'P'};
const Frame: React.FC<{f: number; probe?: Probe}> = ({f, probe}) => {
  useFontsReady(); useImagesReady();
  const sh = findShot(f); const t = f - sh.start_f;
  const chap = PL.chapters.find((c: any) => f >= c.start_f && f < c.end_f);
  const P = probe, scene = !P || P.k === 'scene', els = !P || P.k === 'el', chapOn = !P || P.k === 'chap';
  return (
    <AbsoluteFill style={{backgroundColor: P ? '#ff00ff' : '#0b0705'}}>
      {P && <style>{P.m === 'T' ? '.pr * {visibility: hidden} .pr text, .pr text * {visibility: visible}' : '.pr text, .pr .probe-skip, .pr .probe-skip * {visibility: hidden}'}</style>}
      <svg className={P ? 'pr' : undefined} viewBox="0 0 1920 1080" width="100%" height="100%">
        <defs>
          <filter id="printTone" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0 0 0 1 0" /><feComponentTransfer><feFuncR type="table" tableValues="0.165 0.85" /><feFuncG type="table" tableValues="0.086 0.706" /><feFuncB type="table" tableValues="0.039 0.478" /></feComponentTransfer></filter>
          <filter id="stampWear" x="-10%" y="-20%" width="120%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={1} seed={4} result="n" /><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.4 0 0 0 2.15" result="m" /><feComposite in="SourceGraphic" in2="m" operator="in" /></filter>
          <radialGradient id="vig" cx="0.5" cy="0.5" r="0.72"><stop offset="0.55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#120500" stopOpacity="0.55" /></radialGradient>
        </defs>
        {scene && <g transform={camera(sh, f)}>
          <PosterBitmaps on={sh.bg === 'poster'} />
          <Background bg={sh.bg} f={f} />
          {sh.props.map((p: any, i: number) => <Prop key={i} p={p} f={f} />)}
          <Chars chars={sh.chars} f={f} />
        </g>}
        {!P && <FX fx={sh.fx} t={t} f={f} />}
        {!P && <Dust f={f} />}
        {!P && <rect x={0} y={0} width={1920} height={1080} fill="url(#vig)" />}
        {els && <ElementLayer f={f} only={P ? P.i : undefined} probeP={P?.m === 'P'} />}
        {chapOn && chap && (chap.storybook ? <Storybook t={f - chap.start_f} dur={chap.end_f - chap.start_f} title={chap.title} name={firstTitle} kid={findShot(chap.end_f).chars?.[0]?.id} age={storyAge(chap.end_f)} /> : <ChapterCard t={f - chap.start_f} dur={chap.end_f - chap.start_f} numeral={chap.numeral} title={chap.title} />)}
        {!P && <defs><pattern id="ditherP" patternUnits="userSpaceOnUse" width={1024 / 2} height={1024 / 2}><image href={IMAGES[2]} width={1024 / 2} height={1024 / 2} /></pattern></defs>}
        {!P && <rect x={0} y={0} width={1920} height={1080} fill="url(#ditherP)" style={{mixBlendMode: 'overlay'}} opacity={0.6} />}
      </svg>
    </AbsoluteFill>
  );
};

export const LifeStory: React.FC = () => <Frame f={useCurrentFrame()} />;
export const LifeStoryProbe: React.FC = () => { const it = (probeItems as any[])[useCurrentFrame()]; return it ? <Frame f={it.f} probe={it} /> : null; };
