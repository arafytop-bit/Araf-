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
import {Cam, Layer, ParallaxStage, layerTransform, toScreen} from './kit/Parallax';
import {sceneLayers} from './kit/layers';
import {POSTER_SCENES, POSTER_T as POSTER_PAPER_T} from './kit/layers/Poster';
import {GradeOverlay, rimFilterDefs, rimFilter, ContactShadow} from './kit/Grade';
import {ImpactFrame, SpeedLines, LightSweep, ProgressPips, KeywordPop} from './kit/Retention';
import {SAFE, textW, fitSize} from './kit/Elements';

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

const BUBBLES: any[] = PL.elements.filter((e: any) => e.type === 'bubble');
const SLAMS: number[] = (PL.punches ?? []).map((p: any) => p.f);
const saccade = (f: number, seed: string) => {     // gaze holds 1.5-3.3 s, then darts in 2 frames
  const per = 45 + Math.floor(random(seed + 'p') * 55), k = Math.floor(f / per), u = Math.min(1, (f % per) / 2);
  const g = (j: number) => [random(`${seed}x${j}`) * 1.6 - 0.8, random(`${seed}y${j}`) * 0.8 - 0.4];
  const a = g(k - 1), b = g(k); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
};
// emphasis beats from the narration: stressed words (long words, sentence ends) send a decaying pulse through the hero
const STRESS: number[] = PL.words.filter((w: any) => w.t.replace(/[^A-Za-z]/g, '').length >= 6 || /[.!?]$/.test(w.t)).map((w: any) => w.s);
const pulseAt = (f: number, onsets: number[], tau = 3.5) => {
  let lo = 0, hi = onsets.length - 1, k = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (onsets[m] <= f) { k = m; lo = m + 1; } else hi = m - 1; }
  let p = 0; for (let j = k; j >= 0 && f - onsets[j] < 14; j--) p = Math.max(p, Math.exp(-(f - onsets[j]) / tau));
  return p;
};
const HERO = String(PL.shots[0]?.chars?.[0]?.id ?? '').replace(/(Kid|Teen|Prison)$/, '');
const isHero = (id: string) => !!HERO && id.startsWith(HERO);
const Chars: React.FC<{sh: any; f: number}> = ({sh, f}) => (
  <g>{sh.chars.map((c: any, i: number) => {
    const sz = SIZE[c.size] ?? SIZE.med, x = SLOT[c.slot] ?? 960, seed = `${c.id}${i}`;
    const breathe = Math.sin(f / 30 * Math.PI * 2 * 0.22 + i) * 3, sway = 1.1 * Math.sin(f / 70 + i * 1.9);
    const blink = ((f + Math.floor(random(`bl${seed}`) * 90)) % 112) < 3;
    const b = BUBBLES.find((e: any) => f >= e.start_f && f < e.start_f + (e.end_f - e.start_f) * 0.75 && (e.extra ?? sh.chars[0]?.slot) === c.slot);
    const tk = b ? f - b.start_f : 0, talk = b ? Math.max(0, 0.3 + 0.35 * Math.sin(tk * 0.95) + 0.25 * Math.sin(tk * 2.3)) : 0;
    const sl = SLAMS.find((p) => f - p >= 0 && f - p < 9 && p >= sh.start_f), k = sl !== undefined ? f - sl : -1;
    const pulse = k >= 0 ? 1 + 0.05 * Math.exp(-k / 2.5) * Math.cos(k * 1.3) : 1;
    const te = f - sh.start_f, enter = sh.cut_in && te < 8 ? 70 * Math.pow(1 - te / 8, 3) : 0;
    const lk = CAST[c.id] ?? CAST.lucia, hero = isHero(c.id), ph = random(`ph${seed}`) * 6.28;
    const beat = Math.max(hero ? pulseAt(f, STRESS) : 0.35 * pulseAt(f, STRESS), k >= 0 ? Math.exp(-k / 2.5) : 0);
    const head = {tilt: 3.2 * Math.sin(f / 30 * 0.45 * 6.283 + ph) + (hero ? -2.5 * beat : 0) + (b ? 2 * Math.sin(tk * 0.4) : 0), nod: -5 * beat + 1.4 * Math.sin(f / 30 * 0.7 * 6.283 + ph), brow: 5 * beat};
    const arm = {t: f / 30 + ph, amp: hero ? 1 : 0.55, beat};
    const bounce = -6 * beat * (hero ? 1 : 0.5);
    return <g key={i} transform={`translate(${x} ${sz.y + breathe + enter + bounce}) rotate(${sway} 0 420) scale(${sz.s * pulse} ${sz.s * (2 - pulse)})`}><g filter={rimFilter(sh.bg, x)}><Character lk={lk} expr={c.expr} pose={c.pose} flip={c.flip} blink={blink} look={saccade(f, seed)} talk={talk} head={head} arm={arm} /></g></g>;
  })}</g>
);

const FX: React.FC<{fx: string[]; t: number; f: number}> = ({fx, t, f}) => (
  <g>
    {fx.includes('siren') && <g style={{mixBlendMode: 'screen'}}>
      <radialGradient id="swR"><stop offset="0" stopColor="#ff2a3a" stopOpacity="0.55" /><stop offset="1" stopColor="#ff2a3a" stopOpacity="0" /></radialGradient>
      <radialGradient id="swB"><stop offset="0" stopColor="#2a5aff" stopOpacity="0.55" /><stop offset="1" stopColor="#2a5aff" stopOpacity="0" /></radialGradient>
      <ellipse cx={960 + Math.sin(f / 8) * 1000} cy={260} rx={820} ry={640} fill="url(#swR)" opacity={0.42} />
      <ellipse cx={960 - Math.sin(f / 8) * 1000} cy={300} rx={820} ry={640} fill="url(#swB)" opacity={0.42} />
    </g>}
    {fx.includes('fire') && <g style={{mixBlendMode: 'screen'}}><linearGradient id="fireG" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ff7a20" stopOpacity="0.75" /><stop offset="1" stopColor="#ff3a10" stopOpacity="0" /></linearGradient><rect x={0} y={420} width={1920} height={660} fill="url(#fireG)" />{Array.from({length: 14}).map((_, i) => <path key={i} d={`M ${i * 145},1080 q ${30 + Math.sin(f / 5 + i) * 20},${-180 - Math.sin(f / 7 + i * 2) * 60} 70,-${260 + Math.cos(f / 6 + i) * 70} q 20,${120} 70,${260}`} fill={i % 2 ? '#ffb030' : '#ff6a20'} opacity={0.55} />)}{Array.from({length: 26}).map((_, i) => { const y = 1080 - ((f * (2 + random(`ey${i}`) * 3) + random(`eo${i}`) * 1080) % 1080); return <circle key={`e${i}`} cx={random(`ex${i}`) * 1920 + Math.sin(f / 10 + i) * 20} cy={y} r={2 + random(`er${i}`) * 3} fill="#ffd27a" opacity={y / 1080} />; })}</g>}
    {fx.includes('flash') && t < 3 && <rect x={0} y={0} width={1920} height={1080} fill="#fff6e6" opacity={[0.92, 0.6, 0.28][t]} />}
    {fx.includes('rewind') && <g>{Array.from({length: 18}).map((_, i) => <rect key={i} x={0} y={((i * 67 + f * 23) % 1140) - 30} width={1920} height={6 + (i % 3) * 4} fill="#ffffff" opacity={0.12} />)}<rect x={0} y={(f * 41) % 1080} width={1920} height={40} fill="#ffffff" opacity={0.08} /></g>}
    {fx.includes('splash') && t < 40 && <g>{[0, 1, 2].map((k) => <ellipse key={k} cx={960} cy={900} rx={(t + k * 6) * 22} ry={(t + k * 6) * 7} fill="none" stroke="#e8f6ff" strokeWidth={10 - k * 3} opacity={Math.max(0, 1 - (t + k * 6) / 40)} />)}</g>}
  </g>
);

// ---------------- camera: framing -> planned move -> settle / punch / whip (all from the plan) ----------------
type Fr = {kind: string; focus: string | null};
const segAt = (sh: any, f: number) => {
  const subs = sh.subs?.length ? sh.subs : [{f: sh.start_f, frame: sh.frame, move: {type: 'static', amount: 0}}];
  let k = 0; for (let i = 0; i < subs.length; i++) if (subs[i].f <= f) k = i;
  return {sub: subs[k], s0: subs[k].f as number, s1: (k + 1 < subs.length ? subs[k + 1].f : sh.end_f) as number};
};
// keep every prop whole and its text above the caption band; keep heads in frame
function propWindow(sh: any, cx: number, cy: number, z: number, headTopY: number) {
  const xs = [...sh.props.map((p: any) => p.x), ...sh.chars.map((k: any) => SLOT[k.slot] ?? 960)], x0 = Math.min(cx, ...xs) - 230, x1 = Math.max(cx, ...xs) + 230;
  const yb = Math.max(...sh.props.map((p: any) => p.y + 125 * p.s)), top = Math.min(headTopY, ...sh.props.map((p: any) => p.y - 250 * p.s));
  z = Math.max(1.04, Math.min(z, 1920 / (x1 - x0), (SAFE_Y1 - 100) / Math.max(1, yb - top)));
  cx = Math.min(x0 + 960 / z, Math.max(x1 - 960 / z, cx));
  cy = Math.max(cy, yb - (SAFE_Y1 - 10 - 540) / z); cy = Math.min(cy, top + (540 - 90) / z);
  return {cx, cy, z};
}
function baseCam(sh: any, fr: Fr): Cam {
  if (sh.bg === 'poster') return {cx: 960, cy: 540, z: 1.0};     // the wanted poster is a locked-off push (reference)
  const chars = sh.chars ?? [];
  if ((fr.kind === 'close' || fr.kind === 'push') && fr.focus) {
    const c = chars.find((k: any) => k.slot === fr.focus); const sz = SIZE[c?.size ?? 'med'] ?? SIZE.med;
    const z = fr.kind === 'push' ? 1.3 : (c?.size === 'close' ? 1.14 : 1.5), cx = SLOT[fr.focus] ?? 960, cy = sz.y + 40;
    return sh.props?.length ? propWindow(sh, cx, cy, z, sz.y - 190 * sz.s) : {cx, cy, z};
  }
  if (fr.kind === 'two' && chars.length >= 2) {
    const a = SLOT[chars[0].slot] ?? 600, b = SLOT[chars[1].slot] ?? 1320, sz = SIZE[chars[0].size] ?? SIZE.med;
    return {cx: (a + b) / 2, cy: sz.y + 60, z: Math.max(1.1, Math.min(1.32, 1920 / (Math.abs(b - a) + 780)))};
  }
  if (fr.kind === 'tight') return sh.props?.length ? propWindow(sh, 960, 540, 1.22, 540) : {cx: 960 + (sh.id % 2 ? 90 : -90), cy: 520, z: 1.22};
  return {cx: 960, cy: 540, z: 1.08};       // wide / hold: slightly in, so camera moves have room
}
const ease = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, u)));
const SHOTS: any[] = PL.shots;
const nextShot = (sh: any) => SHOTS[sh.id + 1];
// top labels (Elements.tsx Label geometry): text bottom on screen and half width, for the camera's make-room tilt
// measured lazily: canvas text metrics are only right once the real fonts are loaded (kept from then on)
const fontsIn = () => typeof document !== 'undefined' && !!document.fonts && document.fonts.check('800 64px "Alegreya Sans"');
function lazyFonts<T>(make: () => T): () => T { let v: T | null = null; return () => { if (v) return v; const r = make(); if (fontsIn()) v = r; return r; }; }
const LABEL_ROOM_ALL = lazyFonts(() => PL.elements.filter((e: any) => e.type === 'label').map((e: any) => {
  const size = fitSize(e.text, 'Alegreya Sans', 800, 64, 1400, 0.03), w = textW(e.text, 'Alegreya Sans', 800, size, 0.03);
  const y = Math.max(160, SAFE.y0 + 8 + 0.76 * size + 0.15 * w / 2);
  return {s: e.start_f as number, e: e.end_f as number, bottom: y + 0.22 * size + 8 + 0.02 * w, hw: w / 2 + 16};
}) as {s: number; e: number; bottom: number; hw: number}[]);
type CamState = {cam: Cam; whipX: number; smear: number; shake: number[]; aperture: number; fg: Cam};
function camAt(sh: any, f: number): CamState {
  const {sub, s0, s1} = segAt(sh, f), b0 = baseCam(sh, sub.frame ?? {kind: 'wide', focus: null}); let {cx, cy, z} = b0;
  const u = ease((f - s0) / Math.max(1, s1 - s0)), m = sh.bg === 'poster' ? {type: 'static', amount: 0} : (sub.move ?? {type: 'static', amount: 0});
  if (m.type === 'truckR') cx += m.amount * (u - 0.5) / z; else if (m.type === 'truckL') cx -= m.amount * (u - 0.5) / z;
  else if (m.type === 'dollyIn') z *= 1 + m.amount * u; else if (m.type === 'dollyOut') z *= 1 + m.amount * (1 - u);
  else if (m.type === 'craneUp') cy -= m.amount * (u - 0.5) / z; else if (m.type === 'craneDown') cy += m.amount * (u - 0.5) / z;
  z *= 1 + 0.004 * (f - s0) / 30;                                              // R10 idle push, gentle under the moves
  const t = f - sh.start_f;
  if (sh.cut_in && t < 4) z *= 1.22 - 0.22 * (1 - Math.pow(1 - t / 4, 2));      // R10 cut-in settle
  const shake = [0, 0];
  for (const p of PL.punches ?? []) { const k = f - p.f;                         // punch-in + decaying shake on stamp slams
    if (k >= 0 && k < 6) { z *= 1 + p.amp * [0.085, 0.055, 0.03, 0.015, 0.006, 0][k]; const d = p.amp * Math.exp(-k * 0.6);
      shake[0] += d * 9 * Math.sin(k * 2.7 + p.f); shake[1] += d * 6 * Math.cos(k * 3.1 + p.f); } }
  let whipX = 0, smear = 0; const nx = nextShot(sh);
  if (nx?.trans?.kind === 'whip' && f >= sh.end_f - 3) { const k = f - (sh.end_f - 3); whipX = -nx.trans.dir * [40, 130, 260][k]; smear = [20, 60, 110][k]; z *= [1.04, 1.1, 1.2][k]; }
  if (sh.trans?.kind === 'whip' && t < 3) { whipX = sh.trans.dir * [240, 100, 30][t]; smear = [110, 50, 16][t]; z *= [1.18, 1.08, 1.03][t]; }
  if (sh.bg !== 'poster') {    // make room for a top label: just before it lands the camera tilts up (and, when a prop
    // must also stay above the caption band, eases out) so no head or hair tip touches the text
    const yb = sh.props?.length ? Math.max(...sh.props.map((p: any) => p.y + 125 * p.s)) : -1e9;
    for (const L of LABEL_ROOM_ALL()) {
      if (f < L.s - 14 || f >= L.e + 8) continue;
      const w = Math.min(ease((f - (L.s - 14)) / 8), ease((L.e + 8 - f) / 8)), B = L.bottom + 24, Y1 = SAFE_Y1 - 10;
      let ht = 1e9;   // highest hair tip (world y) of a character under the label
      for (const c of sh.chars ?? []) {
        const sz = SIZE[c.size] ?? SIZE.med, top = sz.y - 225 * sz.s, [hx] = toScreen({cx, cy, z}, SLOT[c.slot] ?? 960, top);
        if (Math.abs(hx - 960) <= L.hw + 150 * sz.s * z) ht = Math.min(ht, top);
      }
      if (ht > 1e8 || w <= 0) continue;
      const zFit = yb > ht ? Math.max(1, (Y1 - B) / (yb - ht)) : z, z2 = Math.min(z, zFit);
      const cy2 = Math.min(cy, ht - (B - 540) / z2);
      z = z + (z2 - z) * w; cy = cy + (cy2 - cy) * w;
    }
  }
  if (sh.props?.length) {      // after every move: prop bodies (and the text printed on them) stay above the caption band
    const yb = Math.max(...sh.props.map((p: any) => p.y + 125 * p.s));
    cy = Math.max(cy, yb - (SAFE_Y1 - 10 - 540) / z);
  }
  cx = Math.min(1920 - 960 / z, Math.max(960 / z, cx)); cy = Math.min(1080 - 540 / z, Math.max(540 / z, cy));
  const kind = sub.frame?.kind ?? 'wide';
  const aperture = kind === 'close' ? 2.4 : kind === 'push' ? 1.8 : kind === 'two' ? 1.2 : 0;
  // foreground planes: the same camera minus 90 % of the framing offset (see ParallaxStage fgCam); when a face sits
  // near a frame edge in this set-up, the dressing is pushed further out (a wider foreground zoom) so it never covers it
  let edge = 1e9;
  for (const c of sh.chars ?? []) { const sz = SIZE[c.size] ?? SIZE.med, hx = 960 + b0.z * ((SLOT[c.slot] ?? 960) - b0.cx), hw = 150 * sz.s * b0.z;
    edge = Math.min(edge, hx - hw, 1920 - hx - hw); }
  const boost = edge < 420 ? 1 + 0.45 * Math.min(1, (420 - edge) / 420) : 1;
  return {cam: {cx, cy, z}, whipX, smear, shake, aperture, fg: {cx: cx - 0.9 * (b0.cx - 960), cy: cy - 0.9 * (b0.cy - 540), z: z * boost}};
}
// a point above a character's head, in screen space at frame f (for arrows and bubble tails)
function headTop(sh: any, f: number, c: any, gap = 28) {
  const sz = SIZE[c.size] ?? SIZE.med, st = camAt(sh, f);
  const [x, y] = toScreen(st.cam, SLOT[c.slot] ?? 960, sz.y - 175 * sz.s - gap);
  return [x + st.whipX + st.shake[0], y + st.shake[1]];
}
const GOLD = /(LATER|AGO|YEARS?|MONTHS?|WEEKS?|\bAGE\b|REWIND|RATING|\/10|◀◀|\b(19|20)\d\d\b)/;
const firstTitle = (PL.elements.find((e: any) => e.type === 'title')?.text ?? '') as string;
// "you, age N" under the storybook picture: the first name tag after the card that carries an age
const storyAge = (f: number) => { const e = PL.elements.find((x: any) => x.type === 'tag' && x.start_f >= f && /AGE\s*\d+/i.test(x.extra ?? '')); return e ? e.extra.toLowerCase() : undefined; };

const TAGID: Record<string, string[]> = {lucia: ['LUCIA'], luciaKid: ['LUCIA'], jason: ['JASON'], dad: ['DAD'], mom: ['MOM', 'MIA'], cal: ['CAL'], brian: ['BRIAN'], joe: ['JOE'], kat: ['KAT'], mattia: ['MATTIA'], burim: ['BURIM'], mendez: ['MÉNDEZ', 'MENDEZ'], raul: ['RAUL'], abe: ['ABE'], valentina: ['VALENTINA'], andres: ['ANDRÉS', 'ANDRES'], kordell: ['KORDELL'], giorgio: ['GIORGIO'], camila: ['CAMILA'], danica: ['DANICA'], vicki: ['VICKI'], dunk: ['DUNK']};
const tagMatch = (text: string, id: string) => (TAGID[id] ?? []).some((n) => text.toUpperCase().includes(n)) || (text.includes('TOMÁS') && id.startsWith('lucia'));
// off-poster list rows sit in the lower band (y 640-880): below the chin line of every framing (faces span ~y 215-565
// on screen), above the platform caption band
const LIST_Y0 = 640;
const stampPos = (e: any): [number, number] => { const sh = findShot(e.start_f), c0 = sh.chars?.[0], side = c0 ? (SLOT[c0.slot] ?? 960) : 960, free = (sh.chars?.length ?? 0) === 1 && side !== 960;
  return [free ? (side > 960 ? 620 : 1300) : 960, free ? 560 : 740]; };
const CUTS = new Set<number>([...PL.shots.map((s: any) => s.start_f), ...PL.chapters.map((c: any) => c.start_f), PL.total_frames]);
const ElementLayer: React.FC<{f: number; only?: number; probeP?: boolean}> = ({f, only, probeP}) => {
  const act = only !== undefined ? [PL.elements[only]] : PL.elements.filter((e: any) => f >= e.start_f && f < e.end_f);
  return (
    <g>{act.map((e: any, i: number) => {
      const t = f - e.start_f, left = CUTS.has(e.end_f) ? 1e6 : e.end_f - f;
      const sh = findShot(e.start_f); const c0 = sh.chars?.[0];
      const onPoster = sh.bg === 'poster';
      switch (e.type) {
        case 'tag': {   // beside its character's head in the set, tracked through the camera (screen point every frame)
          const cs = findShot(f), who = (e.who && cs.chars?.find((c: any) => c.slot === e.who)) || cs.chars?.find((c: any) => tagMatch(e.text, c.id)) || cs.chars?.[0];
          const sx = who ? (SLOT[who.slot] ?? 960) : 960, big = who?.size === 'close', wsz = SIZE[who?.size] ?? SIZE.med;
          let wx = big ? (sx >= 960 ? Math.max(420, sx - 560) : Math.min(1500, sx + 560)) : Math.min(1540, Math.max(380, sx + (sx > 960 ? -330 : 330)));
          let wy = big ? 300 : 200;
          // beside the head on the frame's inner side, unless another character stands there: then right above the head
          const crowded = (cs.chars ?? []).some((c: any) => c !== who && Math.abs((SLOT[c.slot] ?? 960) - wx) < 260);
          if (crowded) { wx = sx; wy = wsz.y - 175 * wsz.s - 70; }
          const st = camAt(cs, f); let [tx, ty] = toScreen(st.cam, wx, wy);
          // keep a side tag clear of its character's head, and every tag inside the title-safe box (rotation included)
          const [hx] = toScreen(st.cam, sx, 0); if (!crowded && Math.abs(tx - hx) < 300) tx = hx + (hx > 960 ? -1 : 1) * 300;
          ty = Math.min(SAFE.y1 - 70, Math.max(SAFE.y0 + 62, ty + st.shake[1]));
          return <NameTag key={i} t={t} left={left} text={e.text} sub={e.extra} x={tx + st.whipX + st.shake[0]} y={ty} />; }
        case 'label': { const gold = GOLD.test(e.text.toUpperCase()); const cs = findShot(f);
          const tops = (cs.chars ?? []).map((c: any) => headTop(cs, f, c)).filter((p: number[]) => p[0] > SAFE.x0 + 40 && p[0] < SAFE.x1 - 40);
          const tgt = tops.length ? tops.reduce((a: number[], b: number[]) => (Math.abs(b[0] - 960) < Math.abs(a[0] - 960) ? b : a)) : null;
          return <Label key={i} t={t} left={left} text={e.text} x={960} y={160} gold={gold} target={!onPoster ? tgt : null} />; }
        case 'stamp': { const [sx, sy] = stampPos(e); return <Stamp key={i} t={t} left={left} text={e.text} x={sx} y={sy} />; }
        case 'bubble': { const cs = findShot(f); const who = cs.chars?.find((c: any) => c.slot === e.extra) ?? cs.chars?.[0];
          const tip = who ? headTop(cs, f, who, 18) : [960, 420]; return <Bubble key={i} t={t} left={left} text={e.text} tip={tip} side={tip[0] < 960 ? 1 : -1} />; }
        case 'list': { if (!onPoster) return <ListItem key={i} t={t} left={left} text={e.text} icon={e.extra} x={190} y={LIST_Y0 + e.index * Math.min(110, 240 / Math.max(1, (e.of ?? 3) - 1))} />;
          const step = Math.min(74, 148 / Math.max(1, (e.of ?? 3) - 1));   // rows between WANTED FOR and the REWARD rule
          const st = camAt(findShot(f), f);
          return <g key={i} transform={`translate(${st.whipX + st.shake[0]} ${st.shake[1]}) ${layerTransform(st.cam, 1)}`}><g transform={POSTER_PAPER_T}>{probeP && <rect x={674} y={96} width={579} height={876} fill="#000" />}<g transform="translate(962 0) scale(0.8) translate(-962 0)"><ListItem t={t} left={left} text={e.text} icon={e.extra} x={720 / 0.8 - 120} y={(712 + e.index * step) / 0.8} onPaper /></g></g></g>; }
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

const rewardMarksAt = (f: number) => 1 + PL.elements.filter((e: any) => e.type === 'list' && findShot(e.start_f).bg === 'poster' && f >= e.start_f && f < e.end_f && f - e.start_f >= 6).length;
// the scene: depth planes + props and characters on the subject plane, under the plan's camera
const MODALS: any[] = PL.elements.filter((e: any) => e.type === 'cta' && e.extra === 'comment');
const modalAt = (f: number) => { const e = MODALS.find((x) => f >= x.start_f - 2 && f < x.end_f + 6); if (!e) return 0;
  return Math.min(1, (f - e.start_f + 3) / 9, (e.end_f + 6 - f) / 8); };
const Stage: React.FC<{sh: any; f: number}> = ({sh, f}) => {
  const st = camAt(sh, f), parts = sh.bg.split(':'), md = modalAt(f);
  const planes: Layer[] = (sh.bg === 'poster' ? POSTER_SCENES.poster({parts, f, marks: rewardMarksAt(f)}) : sceneLayers(sh.bg, f)) ?? [{d: 1, name: 'bg', node: <Background bg={sh.bg} f={f} />}];
  const shadows = sh.bg === 'poster' || sh.bg === 'black' ? null : sh.chars.map((c: any, i: number) => { const sz = SIZE[c.size] ?? SIZE.med;
    return <ContactShadow key={i} x={SLOT[c.slot] ?? 960} y={1010} w={460 * sz.s} bg={sh.bg} opacity={0.75} />; });
  const layers: Layer[] = [...planes, {d: 1, name: 'cast', node: <g>{rimFilterDefs(sh.bg)}{shadows}{sh.props.map((p: any, i: number) => <Prop key={i} p={p} f={f} />)}<Chars sh={sh} f={f} /></g>}];
  // the visiting-room partition stands in the set between the two seats (world space), so close-ups never cut a face
  if (sh.fx.includes('glass')) layers.push({d: 1, name: 'glass', node: <g><rect x={900} y={-40} width={120} height={1160} fill="#bfe0f0" opacity={0.28} stroke="#130b01" strokeWidth={6} /><path d="M 920,80 L 990,10 M 930,240 L 1010,160" stroke="#ffffff" strokeWidth={10} opacity={0.4} /></g>});
  const base = `translate(${(st.whipX + st.shake[0]).toFixed(2)} ${st.shake[1].toFixed(2)})`;
  return (
    <g>
      {/* keep the poster bitmaps decoded and mounted (an <image> does not hold the frame while it loads) */}
      <g display="none"><image href={IMAGES[0]} width={10} height={10} /><image href={IMAGES[1]} width={10} height={10} /></g>
      {/* whip pans: horizontal-only motion blur (feGaussianBlur with an x radius and no y radius) */}
      {st.smear > 1 && <defs><filter id={`whip${f}`} x="-15%" y="0%" width="130%" height="100%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={`${(st.smear * 0.42).toFixed(1)} 0`} edgeMode="duplicate" /></filter></defs>}
      <g transform={base} filter={st.smear > 1 ? `url(#whip${f})` : undefined} style={md > 0.02 ? {filter: `blur(${(7 * md).toFixed(2)}px)`} : undefined}><ParallaxStage cam={st.cam} fgCam={st.fg} layers={layers} aperture={st.smear > 1 ? 0 : st.aperture} /></g>
    </g>
  );
};

// ---------------- retention pattern interrupts, all derived from the plan ----------------
// punch-in speed lines on every stamp slam; a hit flash on the punchline stamps that follow a music dip; a light sweep
// through every whip pan; a burst behind gold time-jump labels; chapter-progress pips for 2 s after each numbered card
const STAMPS: any[] = PL.elements.filter((e: any) => e.type === 'stamp');
const DIP_F = new Set<number>((PL.music_dips ?? []).map((d: any) => d.f + 14));
const IMPACTS = STAMPS.filter((e) => DIP_F.has(e.start_f)).map((e) => ({f: e.start_f + 2, pos: stampPos(e)}));
const SPEED: {f: number; pos: number[]}[] = (PL.punches ?? []).map((p: any) => { const e = STAMPS.find((x) => x.start_f + 2 === p.f); return {f: p.f as number, pos: e ? stampPos(e) : [960, 540]}; });
const SWEEPS = SHOTS.filter((s) => s.trans?.kind === 'whip').map((s) => ({f: s.start_f - 7, dir: s.trans.dir as number}));
const PIP_GAP = 26, NUMBERED: any[] = PL.chapters.filter((c: any) => c.numeral);
const pipPos = (f0: number): [number, number] | null => {        // top-left unless a top element shows then; else bottom centre
  const act = PL.elements.filter((e: any) => e.start_f < f0 + 60 && e.end_f > f0);
  if (!act.some((e: any) => ['label', 'tag', 'title', 'banner', 'stars', 'counter'].includes(e.type))) return [SAFE.x0 + 40, SAFE.y0 + 44];
  if (!act.some((e: any) => ['list', 'stamp', 'note', 'cta', 'choice', 'end', 'bubble'].includes(e.type))) return [960 - (NUMBERED.length - 1) * PIP_GAP / 2, SAFE.y1 - 46];
  return null;
};
const PIPS = NUMBERED.map((c: any, k: number) => ({f: c.end_f as number, index: k, pos: pipPos(c.end_f)})).filter((p) => p.pos);
const POPS = lazyFonts(() => PL.elements.filter((e: any) => e.type === 'label' && GOLD.test(e.text.toUpperCase())).map((e: any) => {
  const size = fitSize(e.text, 'Alegreya Sans', 800, 64, 1400, 0.03), w = textW(e.text, 'Alegreya Sans', 800, size, 0.03);
  const y = Math.max(160, SAFE.y0 + 8 + 0.76 * size + 0.15 * w / 2);
  return {f: e.start_f as number, text: e.text as string, size, y: y - 0.35 * size};
}) as {f: number; text: string; size: number; y: number}[]);
const near = <T extends {f: number}>(list: T[], f: number, before: number, after: number) => list.filter((p) => f >= p.f - before && f < p.f + after);
const RetentionFX: React.FC<{f: number}> = ({f}) => (
  <g>
    {near(SWEEPS, f, 0, 14).map((s, i) => <LightSweep key={`w${i}`} t={f - s.f} dir={s.dir} strength={0.55} />)}
    {near(SPEED, f, 0, 5).map((s, i) => <SpeedLines key={`s${i}`} t={f - s.f} cx={s.pos[0]} cy={s.pos[1]} seed={s.f} />)}
    {near(POPS(), f, 0, 16).map((p, i) => <KeywordPop key={`p${i}`} t={f - p.f} x={960} y={p.y} text={p.text} size={p.size} />)}
    {near(PIPS, f, 0, 60).map((p, i) => <ProgressPips key={`c${i}`} t={f - p.f} index={p.index} total={NUMBERED.length} x={p.pos![0]} y={p.pos![1]} />)}
    {near(IMPACTS, f, 0, 2).map((s, i) => <ImpactFrame key={`i${i}`} t={f - s.f} cx={s.pos[0]} cy={s.pos[1]} mode="flash" strength={0.6} />)}
  </g>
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
        {scene && <Stage sh={sh} f={f} />}
        {!P && <FX fx={sh.fx} t={t} f={f} />}
        {!P && <Dust f={f} />}
        {!P && <GradeOverlay bg={sh.bg} f={f} cam={camAt(sh, f).cam} />}
        {!P && <RetentionFX f={f} />}
        {!P && modalAt(f) > 0.02 && <rect x={0} y={0} width={1920} height={1080} fill="#08060e" opacity={0.38 * modalAt(f)} />}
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
