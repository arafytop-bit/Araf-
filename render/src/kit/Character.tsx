// Parametric vector character (front view, bust / half body) in the reference's look: bold warm-black contour,
// 3-tone cel shading (base, shadow, highlight), small hard highlights, hair as locks with strand lines.
// Local units: head centre at (0, 0); head ~280 tall; bust bottom at y = 430. Scale with a parent transform.
import React from 'react';

export const OUT = '#130b01';
export type Expr = 'neutral' | 'smirk' | 'smile' | 'angry' | 'shocked' | 'sad' | 'determined' | 'worried' | 'laugh';
export type Pose = 'down' | 'fists' | 'crossed' | 'point' | 'phone' | 'baby' | 'handsup' | 'bat' | 'gun' | 'hold' | 'wave' | 'cuffed';
export type Look = {
  skin: string; skinShade: string; hair: string; hairShade: string; hairHi: string; iris: string; lips: string;
  hairStyle: 'ponytail' | 'puffs' | 'short' | 'curly' | 'slick' | 'bob' | 'buzz' | 'bald' | 'long' | 'cap' | 'wavy' | 'bun';
  jaw: 'soft' | 'square' | 'round' | 'child';
  facial?: 'stubble' | 'mustache' | 'beard' | 'goatee' | 'none';
  outfit: 'tank_denim' | 'tshirt' | 'shirt_tie' | 'suit' | 'hawaiian' | 'police' | 'jacket' | 'hoodie' | 'dress' | 'scrubs' | 'inmate' | 'polo' | 'baby';
  top: string; topShade: string; accent?: string; acc?: ('hoops' | 'glasses' | 'shades' | 'chain' | 'badge' | 'earring' | 'scar' | 'freckles' | 'tattoo')[];
  hat?: string; age?: 'child' | 'adult' | 'old'; mask?: boolean;
};

const SW = 7, SWI = 3.4;   // contour / interior stroke widths (head ~280 units ~ 300 px at 1080p -> ~7.5 px contour)
const P = (d: string, fill: string, sw = SW, extra: any = {}) => <path d={d} fill={fill} stroke={OUT} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round" {...extra} />;
const L = (d: string, sw = SWI, col = OUT, op = 1) => <path d={d} fill="none" stroke={col} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" opacity={op} />;

function face(j: Look['jaw']) {
  if (j === 'square') return 'M -96,-70 C -98,-138 -58,-182 0,-184 C 58,-182 98,-138 96,-70 C 96,-20 92,38 70,74 C 52,100 26,112 0,112 C -26,112 -52,100 -70,74 C -92,38 -96,-20 -96,-70 Z';
  if (j === 'round') return 'M -98,-66 C -100,-136 -58,-180 0,-182 C 58,-180 100,-136 98,-66 C 98,-12 86,46 58,80 C 40,100 20,106 0,106 C -20,106 -40,100 -58,80 C -86,46 -98,-12 -98,-66 Z';
  if (j === 'child') return 'M -104,-56 C -106,-138 -62,-186 0,-188 C 62,-186 106,-138 104,-56 C 104,-6 90,44 60,74 C 42,92 22,98 0,98 C -22,98 -42,92 -60,74 C -90,44 -104,-6 -104,-56 Z';
  return 'M -90,-66 C -92,-136 -54,-178 0,-180 C 54,-178 92,-136 90,-66 C 89,-14 78,42 50,78 C 34,98 17,106 0,106 C -17,106 -34,98 -50,78 C -78,42 -89,-14 -90,-66 Z';
}

const Eye: React.FC<{x: number; side: 1 | -1; lk: Look; e: string; look?: number[]}> = ({x, side, lk, e, look}) => {
  const open = e === 'shocked' ? 1.35 : e === 'angry' || e === 'determined' ? 0.72 : e === 'laugh' ? 0.35 : e === 'sad' ? 0.85 : 1;
  const w = lk.jaw === 'child' ? 30 : 26, h = 13 * open;
  const ix = x + (e === 'smirk' ? side * -2 : 0) + (look ? look[0] * 7 : 0), iy = -37 + (look ? look[1] * 3 : 0);   // eye darts
  const almond = `M ${x - w},${-34} Q ${x},${-34 - h * 1.6} ${x + w},${-34} Q ${x},${-34 + h * 0.9} ${x - w},${-34} Z`;
  return (
    <g>
      <path d={almond} fill="#f4efe6" />
      <clipPath id={`eye${side}${x}`}><path d={almond} /></clipPath>
      <g clipPath={`url(#eye${side}${x})`}>
        <circle cx={ix} cy={iy} r={lk.jaw === 'child' ? 14 : 12} fill={lk.iris} stroke={OUT} strokeWidth={2} />
        <circle cx={ix} cy={iy} r={5.5} fill={OUT} />
        <circle cx={ix + 4} cy={iy - 4} r={3.2} fill="#ffffff" />
        <path d={`M ${x - w},${-34 - h * 1.2} L ${x + w},${-34 - h * 1.2} L ${x + w},${-34 - h * 0.55} Q ${x},${-34 - h * 1.05} ${x - w},${-34 - h * 0.55} Z`} fill={lk.skinShade} opacity={0.55} />
      </g>
      {L(`M ${x - w - 3},${-33} Q ${x},${-34 - h * 1.75} ${x + w + 4},${-35}`, 5.2)}
      {L(`M ${x - w + 6},${-31} Q ${x},${-34 + h * 0.95} ${x + w - 4},${-32}`, 2, OUT, 0.7)}
      {lk.jaw !== 'child' && L(`M ${x - w + 4},${-50 - h * 0.9} Q ${x},${-56 - h * 1.1} ${x + w - 2},${-50 - h * 0.85}`, 2, OUT, 0.35)}
    </g>
  );
};

function brows(e: string, lk: Look) {
  const th = lk.jaw === 'child' ? 5 : lk.jaw === 'soft' ? 6.5 : 9;
  const y = -66;
  const tilt: Record<string, number> = {neutral: 0, smirk: 4, smile: -3, angry: 12, shocked: -10, sad: -9, determined: 8, worried: -8, laugh: -4};
  const t = tilt[e] ?? 0;
  const b = (s: number) => {
    const x0 = s * 14, x1 = s * 62; const lift = e === 'smirk' && s === 1 ? -7 : 0;
    return `M ${x0},${y + t + lift} Q ${(x0 + x1) / 2},${y - 10 + lift} ${x1},${y - t * 0.4 + lift + 4}`;
  };
  return <g>{L(b(-1), th, lk.hairShade)}{L(b(1), th, lk.hairShade)}</g>;
}

function mouth(e: string, lk: Look) {
  const y = 52;
  const lip = lk.lips;
  switch (e) {
    case 'smile': return <g>{P(`M -30,${y - 2} Q 0,${y + 22} 30,${y - 2} Q 0,${y + 6} -30,${y - 2} Z`, '#ffffff', 3.5)}{L(`M -34,${y - 4} Q 0,${y + 26} 34,${y - 4}`, 4.5)}</g>;
    case 'laugh': return P(`M -32,${y - 6} Q 0,${y - 2} 32,${y - 6} Q 26,${y + 30} 0,${y + 32} Q -26,${y + 30} -32,${y - 6} Z`, '#5a1a14', 4.5);
    case 'smirk': return <g>{L(`M -22,${y + 2} Q 4,${y + 8} 28,${y - 8}`, 4.5)}{L(`M 26,${y - 12} Q 31,${y - 7} 30,${y - 2}`, 2.5)}</g>;
    case 'shocked': return P(`M -14,${y} Q 0,${y - 14} 14,${y} Q 14,${y + 22} 0,${y + 24} Q -14,${y + 22} -14,${y} Z`, '#3a0e0a', 4);
    case 'angry': return <g>{P(`M -30,${y + 4} L 30,${y + 4} L 26,${y + 16} L -26,${y + 16} Z`, '#f4efe6', 3.5)}{L(`M -30,${y + 10} L 30,${y + 10}`, 2)}</g>;
    case 'sad': return L(`M -24,${y + 10} Q 0,${y - 4} 24,${y + 10}`, 4.5);
    case 'worried': return L(`M -22,${y + 6} Q -8,${y} 0,${y + 4} Q 10,${y + 8} 22,${y + 2}`, 4.2);
    case 'determined': return L(`M -24,${y + 4} Q 0,${y + 1} 24,${y + 4}`, 5);
    default: return <g>{P(`M -26,${y} Q 0,${y - 6} 26,${y} Q 0,${y + 14} -26,${y} Z`, lip, 3.2)}{L(`M -26,${y} Q 0,${y + 3} 26,${y}`, 2.4)}</g>;
  }
}

function hairBack(lk: Look) {
  const c = lk.hair;
  switch (lk.hairStyle) {
    case 'ponytail': return P('M -104,-60 C -110,-170 -40,-214 18,-206 C 92,-196 116,-120 104,-40 L 92,40 C 70,-40 60,-110 0,-128 C -60,-110 -78,-30 -96,40 Z', c);
    case 'long': case 'wavy': return P('M -112,-70 C -118,-186 -40,-224 10,-218 C 96,-210 124,-130 112,-50 C 120,40 132,140 118,240 L 78,250 C 92,150 70,60 64,-20 L -64,-20 C -72,60 -92,150 -78,250 L -120,240 C -134,140 -122,40 -112,-70 Z', c);
    case 'bob': return P('M -112,-60 C -116,-182 -40,-218 6,-214 C 92,-206 120,-130 112,-50 C 116,10 122,60 110,96 L 72,96 C 80,40 70,0 64,-20 L -64,-20 C -70,0 -80,40 -72,96 L -110,96 C -122,60 -116,10 -112,-60 Z', c);
    case 'curly': return <g>{[[-100, -120, 46], [-60, -175, 52], [10, -192, 56], [76, -170, 52], [108, -112, 46], [-116, -50, 40], [118, -46, 40], [-108, 20, 38], [112, 22, 38], [-92, 80, 34], [96, 82, 34]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={c} stroke={OUT} strokeWidth={SW} />)}</g>;
    case 'puffs': return <g><circle cx={-110} cy={-150} r={62} fill={c} stroke={OUT} strokeWidth={SW} /><circle cx={110} cy={-150} r={62} fill={c} stroke={OUT} strokeWidth={SW} /></g>;
    case 'bun': return <circle cx={0} cy={-206} r={52} fill={c} stroke={OUT} strokeWidth={SW} />;
    default: return null;
  }
}

function hairFront(lk: Look) {
  const c = lk.hair, s = lk.hairShade, hi = lk.hairHi;
  const strands = (ds: string[]) => ds.map((d, i) => <g key={i}>{L(d, 3, s, 0.9)}</g>);
  switch (lk.hairStyle) {
    case 'ponytail': return <g>
      {P('M -96,-62 C -102,-168 -30,-206 20,-198 C 88,-188 106,-118 96,-62 C 80,-104 50,-132 14,-128 C -24,-140 -70,-118 -96,-62 Z', c)}
      {P('M 70,-170 C 150,-196 196,-150 186,-60 C 180,10 196,80 168,150 C 160,90 140,30 130,-20 C 122,-80 104,-128 70,-150 Z', c)}
      {strands(['M -70,-120 Q -30,-176 30,-178', 'M -40,-150 Q 10,-180 70,-164', 'M 150,-140 Q 176,-60 166,40'])}
      {L('M -20,-186 Q 30,-196 66,-176', 5, hi, 0.8)}
    </g>;
    case 'puffs': return <g>{P('M -102,-60 C -104,-160 -40,-196 0,-196 C 40,-196 104,-160 102,-60 C 70,-110 40,-130 0,-128 C -40,-130 -70,-110 -102,-60 Z', c)}{L('M -40,-160 Q 0,-176 40,-160', 4, hi, 0.7)}</g>;
    case 'short': return <g>{P('M -100,-58 C -110,-160 -50,-204 4,-200 C 70,-200 108,-160 100,-60 C 92,-100 76,-124 50,-136 C 30,-118 -10,-122 -40,-138 C -66,-128 -90,-100 -100,-58 Z', c)}{strands(['M -60,-150 Q -20,-184 30,-176', 'M 0,-190 Q 50,-188 80,-150'])}</g>;
    case 'buzz': return P('M -94,-66 C -98,-160 -46,-194 0,-194 C 46,-194 98,-160 94,-66 C 80,-120 48,-150 0,-150 C -48,-150 -80,-120 -94,-66 Z', c, 4);
    case 'slick': return <g>{P('M -96,-62 C -104,-170 -36,-208 10,-204 C 80,-200 110,-150 98,-64 C 90,-116 60,-150 20,-152 C -20,-150 -70,-128 -96,-62 Z', c)}{strands(['M -70,-110 Q -20,-170 60,-160', 'M -50,-90 Q 0,-150 80,-130', 'M -80,-80 Q -40,-130 20,-140'])}{L('M -30,-180 Q 20,-192 64,-172', 5, hi, 0.85)}</g>;
    case 'curly': return <g>{[[-70, -150, 40], [-20, -170, 44], [34, -168, 42], [80, -140, 38]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={c} stroke={OUT} strokeWidth={SW} />)}{[[-40, -184], [30, -186]].map(([x, y], i) => <circle key={'h' + i} cx={x} cy={y} r={10} fill={hi} opacity={0.6} />)}</g>;
    case 'long': case 'wavy': case 'bob': return <g>{P('M -100,-56 C -108,-168 -36,-206 8,-202 C 84,-196 110,-130 100,-56 C 86,-104 60,-136 26,-140 C 10,-112 -30,-104 -58,-110 C -76,-98 -90,-80 -100,-56 Z', c)}{strands(['M -70,-120 Q -20,-176 40,-176', 'M 20,-170 Q 70,-160 92,-110'])}{L('M -10,-188 Q 40,-194 74,-170', 5, hi, 0.8)}</g>;
    case 'bun': return P('M -94,-60 C -100,-168 -40,-200 0,-200 C 40,-200 100,-168 94,-60 C 80,-112 50,-140 0,-142 C -50,-140 -80,-112 -94,-60 Z', c);
    case 'cap': return <g>{P('M -104,-80 C -108,-176 -44,-214 2,-214 C 50,-214 108,-176 104,-80 Z', lk.hat ?? '#2a2a2e')}{P('M -110,-82 C -60,-100 80,-104 170,-70 C 120,-58 40,-56 -110,-70 Z', lk.hat ?? '#2a2a2e')}{L('M -40,-200 Q 0,-212 40,-200', 3, '#ffffff', 0.25)}</g>;
    default: return null;
  }
}

function facialHair(lk: Look) {
  const c = lk.hairShade;
  switch (lk.facial) {
    case 'stubble': return <g opacity={0.55}>{P('M -86,-6 C -80,50 -50,104 0,110 C 50,104 80,50 86,-6 C 70,40 40,62 0,64 C -40,62 -70,40 -86,-6 Z', c, 0)}</g>;
    case 'beard': return P('M -92,-10 C -88,60 -54,124 0,130 C 54,124 88,60 92,-10 C 70,34 46,40 30,36 Q 0,28 -30,36 C -46,40 -70,34 -92,-10 Z', c, 5);
    case 'goatee': return P('M -26,66 Q 0,62 26,66 L 20,104 Q 0,116 -20,104 Z', c, 4);
    case 'mustache': return P('M -40,38 Q -20,22 0,32 Q 20,22 40,38 Q 30,48 0,42 Q -30,48 -40,38 Z', c, 4);
    default: return null;
  }
}

function torso(lk: Look) {
  const t = lk.top, ts = lk.topShade, a = lk.accent ?? '#f2f0ea';
  const shoulders = lk.jaw === 'child' ? 'M -150,430 C -150,300 -120,220 -40,190 L 40,190 C 120,220 150,300 150,430 Z' : lk.jaw === 'soft' ? 'M -200,430 C -200,300 -160,226 -52,196 L 52,196 C 160,226 200,300 200,430 Z' : 'M -230,430 C -232,290 -186,222 -62,192 L 62,192 C 186,222 232,290 230,430 Z';
  const neck = lk.jaw === 'square' ? 'M -46,90 L -50,214 L 50,214 L 46,90 Z' : 'M -36,86 L -40,210 L 40,210 L 36,86 Z';
  // lower body continues below the bust (for medium/wide framing): main colour, open-front strip for jackets
  const hw = lk.jaw === 'child' ? 150 : lk.jaw === 'soft' ? 196 : 226;
  const lower = [P(`M ${-hw},400 L ${-hw + 8},940 L ${hw - 8},940 L ${hw},400 Z`, lk.outfit === 'inmate' ? '#d9772e' : lk.outfit === 'dress' ? lk.top : lk.top),
    ...(['tank_denim', 'jacket', 'suit'].includes(lk.outfit) ? [P('M -64,400 L -66,940 L 66,940 L 64,400 Z', lk.outfit === 'suit' ? (lk.accent ?? '#e8e4dc') : (lk.accent ?? '#f2f0ea'), SWI)] : []),
    <rect key="lsh" x={hw * 0.45} y={400} width={hw * 0.55} height={540} fill={OUT} opacity={0.1} />];
  const body: React.ReactNode[] = [...lower, P(neck, lk.skin), P('M -44,150 Q 0,190 44,150 L 44,206 L -44,206 Z', lk.skinShade, 0)];
  switch (lk.outfit) {
    case 'tank_denim': body.push(P(shoulders, t), P('M -64,196 C -40,250 40,250 64,196 L 70,430 L -70,430 Z', a), P('M -230,430 L -200,280 L -64,196 L -88,430 Z', t, SW), P('M 230,430 L 200,280 L 64,196 L 88,430 Z', t, SW),
      L('M -64,196 L -88,430', SWI), L('M 64,196 L 88,430', SWI), L('M -150,300 L -170,420', 2.5, ts), L('M 150,300 L 170,420', 2.5, ts), <path key="st" d="M -120,250 L -96,420 M 120,250 L 96,420" stroke="#c4a778" strokeWidth={2.5} strokeDasharray="7 6" fill="none" />); break;
    case 'shirt_tie': body.push(P(shoulders, t), P('M -60,196 L 0,280 L 60,196 L 40,190 L 0,236 L -40,190 Z', a), P('M -14,236 L 14,236 L 22,420 L 0,440 L -22,420 Z', lk.accent ?? '#7a1c18'), L('M -120,280 Q -110,360 -126,430', 2.5, ts)); break;
    case 'suit': body.push(P(shoulders, t), P('M -60,196 L 0,300 L 60,196 Z', a), P('M -12,240 L 12,240 L 18,400 L -18,400 Z', lk.accent ?? '#1d1d24'), P('M -64,196 L -10,330 L -120,240 Z', ts, SWI), P('M 64,196 L 10,330 L 120,240 Z', ts, SWI)); break;
    case 'hawaiian': body.push(P(shoulders, t), P('M -60,196 L 0,276 L 60,196 L 30,190 L 0,230 L -30,190 Z', lk.skin), ...[[-140, 300], [-90, 380], [120, 290], [160, 380], [60, 360], [-30, 330]].map(([x, y], i) => <g key={'f' + i} transform={`translate(${x} ${y})`}><circle r={14} fill={a} stroke={OUT} strokeWidth={2.5} /><circle r={5} fill="#f2c94c" /></g>)); break;
    case 'police': body.push(P(shoulders, t), P('M -60,196 L 0,272 L 60,196 L 40,190 L 0,236 L -40,190 Z', ts), P('M -150,290 L -100,284 L -96,320 L -146,324 Z', ts, SWI), <g key="b" transform="translate(110 300)"><path d="M 0,-24 L 18,-10 L 14,16 L 0,26 L -14,16 L -18,-10 Z" fill="#d8b04a" stroke={OUT} strokeWidth={3.5} /></g>); break;
    case 'inmate': body.push(P(shoulders, '#d9772e'), P('M -50,196 L 0,250 L 50,196 Z', lk.skin), L('M -150,300 L -130,430', 2.5, '#a8571c'), L('M 150,300 L 130,430', 2.5, '#a8571c')); break;
    case 'hoodie': body.push(P(shoulders, t), P('M -110,204 C -60,260 60,260 110,204 C 80,240 -80,240 -110,204 Z', ts, SWI), L('M -20,250 L -24,330 M 20,250 L 24,330', 3)); break;
    case 'dress': body.push(P(shoulders, lk.skin), P('M -160,300 C -100,280 100,280 160,300 L 180,430 L -180,430 Z', t), L('M -80,282 L -80,240 M 80,282 L 80,240', 6, t)); break;
    case 'scrubs': body.push(P(shoulders, t), P('M -60,196 L 0,262 L 60,196 Z', ts)); break;
    case 'polo': body.push(P(shoulders, t), P('M -56,196 L -20,240 L 0,226 L 20,240 L 56,196 Z', ts, SWI)); break;
    case 'jacket': body.push(P(shoulders, t), P('M -64,196 C -40,240 40,240 64,196 L 60,430 L -60,430 Z', a), P('M -64,196 L -40,430 L -96,430 Z', t, SWI), P('M 64,196 L 40,430 L 96,430 Z', t, SWI), L('M -170,320 Q -160,380 -176,430', 2.5, ts)); break;
    case 'baby': body.push(P('M -150,430 C -150,300 -110,220 0,210 C 110,220 150,300 150,430 Z', t)); break;
    default: body.push(P(shoulders, t), P('M -56,196 Q 0,240 56,196', 'none', SWI));
  }
  // cel shadow on the torso (one side)
  body.push(<path key="sh" d={`${shoulders.replace('Z', '')}`} fill="none" />);
  return body;
}

// ---------- arms for half-body poses (drawn over the torso) ----------
// anim: t = seconds, amp = 0..1 idle gesture strength, beat = 0..1 emphasis pulse (narration stresses, stamps)
export type ArmAnim = {t: number; amp: number; beat: number};
function arms(pose: string, lk: Look, A: ArmAnim = {t: 0, amp: 0, beat: 0}) {
  const osc = (hz: number, ph = 0) => Math.sin(A.t * hz * Math.PI * 2 + ph);
  const rot = (p: number[], c: number[], deg: number) => { const r = deg * Math.PI / 180, dx = p[0] - c[0], dy = p[1] - c[1]; return [c[0] + dx * Math.cos(r) - dy * Math.sin(r), c[1] + dx * Math.sin(r) + dy * Math.cos(r)]; };
  // Bust convention: the upper arms are part of the torso silhouette; gestures are forearms + hands rising in front
  // of the body from below the frame (or raised beside the head for hands-up / wave / point / gun).
  const sleeve = lk.outfit === 'dress' ? lk.skin : lk.outfit === 'inmate' ? '#d9772e' : lk.top;
  const fold = lk.topShade;
  const hand = (x: number, y: number, r = 30, fist = true, rot = 0) => <g transform={`rotate(${rot} ${x} ${y})`}><ellipse cx={x} cy={y} rx={r} ry={r * (fist ? 0.88 : 1.18)} fill={lk.skin} stroke={OUT} strokeWidth={SW} />{fist ? <g>{L(`M ${x - r * 0.5},${y - r * 0.22} L ${x + r * 0.5},${y - r * 0.22}`, 2.4, OUT, 0.5)}{L(`M ${x - r * 0.45},${y + r * 0.18} L ${x + r * 0.45},${y + r * 0.18}`, 2.4, OUT, 0.4)}</g> : L(`M ${x - r * 0.32},${y - r * 0.95} L ${x - r * 0.32},${y - r * 0.15} M ${x},${y - r * 1.05} L ${x},${y - r * 0.15} M ${x + r * 0.32},${y - r * 0.95} L ${x + r * 0.32},${y - r * 0.15}`, 2.2, OUT, 0.45)}</g>;
  // tapered limb: polygon between two round caps (w0 -> w1) with an outline
  const limb = (pts: number[][], w0: number, w1: number, col = sleeve) => {
    const out: React.ReactNode[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; const t0 = w0 + (w1 - w0) * i / (pts.length - 1), t1 = w0 + (w1 - w0) * (i + 1) / (pts.length - 1);
      const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy) || 1, nx = -dy / n * 0.5, ny = dx / n * 0.5;
      const d = `M ${x0 + nx * t0},${y0 + ny * t0} L ${x1 + nx * t1},${y1 + ny * t1} L ${x1 - nx * t1},${y1 - ny * t1} L ${x0 - nx * t0},${y0 - ny * t0} Z`;
      out.push(<g key={i}><circle cx={x0} cy={y0} r={t0 / 2 + SW / 2} fill={OUT} /><circle cx={x1} cy={y1} r={t1 / 2 + SW / 2} fill={OUT} /><path d={d} fill={OUT} stroke={OUT} strokeWidth={SW} strokeLinejoin="round" /></g>);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; const t0 = w0 + (w1 - w0) * i / (pts.length - 1), t1 = w0 + (w1 - w0) * (i + 1) / (pts.length - 1);
      const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy) || 1, nx = -dy / n * 0.5, ny = dx / n * 0.5;
      out.push(<g key={'f' + i}><circle cx={x0} cy={y0} r={t0 / 2} fill={col} /><circle cx={x1} cy={y1} r={t1 / 2} fill={col} /><path d={`M ${x0 + nx * t0},${y0 + ny * t0} L ${x1 + nx * t1},${y1 + ny * t1} L ${x1 - nx * t1},${y1 - ny * t1} L ${x0 - nx * t0},${y0 - ny * t0} Z`} fill={col} /></g>);
    }
    return <g>{out}</g>;
  };
  const m = A.amp, b = A.beat;
  switch (pose) {
    case 'fists': {   // guard: hands bob alternately, the lead hand jabs up on a beat
      const d1 = -10 * m * osc(0.9) - 26 * b, d2 = -10 * m * osc(0.9, Math.PI) - 8 * b, x1 = -86 + 6 * b, x2 = 86;
      return <g>{limb([[-150, 470], [x1, 210 + d1]], 66, 54)}{limb([[150, 470], [x2, 210 + d2]], 66, 54)}{L('M -128,360 q 14,8 30,0', 2.6, fold)}{L('M 98,360 q 14,8 30,0', 2.6, fold)}{hand(x1 + 6, 176 + d1, 38, true, -10 - 8 * b)}{hand(x2 - 6, 176 + d2, 38, true, 10)}</g>; }
    case 'crossed': {   // breathing rise and a shrug on beats
      const d = -4 * osc(0.25) * (0.5 + m) - 10 * b;
      return <g transform={`translate(0 ${d})`}>{limb([[-170, 420], [120, 372]], 56, 50)}{hand(128, 366, 26)}{limb([[170, 440], [-112, 396]], 56, 50)}{hand(-120, 392, 26)}{L('M -40,388 q 10,10 24,6', 2.6, fold)}</g>; }
    case 'phone': {   // phone tilts and bobs, thumb taps
      const tl = -10 + 4 * m * osc(0.35) - 6 * b, dy = -5 * m * osc(0.5), tap = Math.max(0, osc(2.2)) * 5 * m;
      return <g>{limb([[170, 480], [90, 320 + dy]], 64, 52)}<g transform={`translate(56 ${250 + dy}) rotate(${tl})`}><rect x={-38} y={-70} width={76} height={136} rx={13} fill="#1c1c22" stroke={OUT} strokeWidth={5} /><rect x={-30} y={-60} width={60} height={112} rx={7} fill="#7fd6ff" /><rect x={-22} y={-48} width={44} height={10} rx={4} fill="#ffffff" opacity={0.7} /></g>{hand(84, 312 + dy - tap, 32, true, -20)}</g>; }
    case 'baby': {   // rocking
      const r = 5 * osc(0.4) * (0.4 + m);
      return <g transform={`rotate(${r} 0 330)`}>{limb([[-180, 480], [-60, 380]], 64, 52)}{limb([[180, 480], [60, 396]], 64, 52)}<g transform="translate(0 320)"><ellipse rx={134} ry={80} fill="#e8eef6" stroke={OUT} strokeWidth={SW} /><circle cx={-46} cy={-22} r={48} fill={lk.skin} stroke={OUT} strokeWidth={5} /><path d="M -62,-24 q 6,-6 12,0 M -38,-24 q 6,-6 12,0" stroke={OUT} strokeWidth={3} fill="none" /><path d="M -52,-6 q 6,5 12,0" stroke={OUT} strokeWidth={3} fill="none" />{L('M 0,-36 Q 64,-56 108,-12', 3, '#b9c4d2')}</g>{hand(-58, 384, 28)}{hand(62, 398, 28)}</g>; }
    case 'hold': {
      const d = -6 * m * osc(0.8) - 14 * b;
      return <g>{limb([[-170, 480], [-50, 350 + d]], 64, 52)}{limb([[170, 480], [50, 350 + d]], 64, 52)}{hand(-46, 344 + d, 30)}{hand(46, 344 + d, 30)}</g>; }
    case 'cuffed': {   // struggling against the cuffs
      const dx = (5 + 6 * b) * osc(1.6) * (0.5 + m), dy = -4 * Math.abs(osc(1.6)) * (0.5 + m);
      return <g transform={`translate(${dx} ${dy})`}>{limb([[-170, 480], [-40, 412]], 62, 50)}{limb([[170, 480], [40, 412]], 62, 50)}<g transform="translate(0 412)"><circle cx={-34} r={22} fill="none" stroke="#b8bcc6" strokeWidth={9} /><circle cx={34} r={22} fill="none" stroke="#b8bcc6" strokeWidth={9} /><path d="M -12,0 L 12,0" stroke="#b8bcc6" strokeWidth={6} /></g>{hand(-44, 416, 26)}{hand(44, 416, 26)}</g>; }
    case 'bat': {   // the bat sways, swings a little on beats
      const r = 4 * osc(0.5) * (0.5 + m) - 9 * b;
      return <g transform={`rotate(${r} 120 470)`}>{limb([[-170, 480], [80, 290]], 64, 52)}{limb([[170, 480], [116, 270]], 64, 52)}<path d="M 96,300 L 330,-110" stroke={OUT} strokeWidth={40} strokeLinecap="round" /><path d="M 96,300 L 330,-110" stroke="#c89a5a" strokeWidth={26} strokeLinecap="round" /><path d="M 246,30 L 326,-104" stroke="#e0b880" strokeWidth={7} strokeLinecap="round" opacity={0.7} />{hand(96, 284, 32)}{hand(122, 252, 32)}</g>; }
    case 'handsup': {   // raised hands tremble, lift higher on beats
      const dx = 3 * osc(3.1) * (0.5 + m), dy = -3 * osc(2.7) - 12 * b;
      return <g>{limb([[-190, 230], [-270, 120 + dy / 2], [-250 - dx, -10 + dy]], 66, 52)}{limb([[190, 230], [270, 120 + dy / 2], [250 + dx, -10 + dy]], 66, 52)}{hand(-250 - dx, -40 + dy, 36, false, -6)}{hand(250 + dx, -40 + dy, 36, false, 6)}</g>; }
    case 'wave': {   // a real wave: the forearm swings about the elbow
      const ang = 20 * osc(1.4) * (0.6 + m), el = [290, 160], hp = rot([300, 40], el, ang), hh = rot([302, 10], el, ang);
      return <g>{limb([[196, 232], el, hp], 66, 52)}{hand(hh[0], hh[1], 36, false, 6 + ang)}</g>; }
    case 'point': {   // pointing thrusts along the arm on beats
      const k = 10 * m * osc(0.7) + 34 * b, ux = 0.86, uy = -0.51, ex = ux * k, ey = uy * k;
      return <g>{limb([[196, 236], [300 + ex * 0.4, 250 + ey * 0.4], [400 + ex, 190 + ey]], 66, 52)}{hand(410 + ex, 182 + ey, 28, true, -30)}<path d={`M ${426 + ex},${168 + ey} L ${478 + ex},${138 + ey}`} stroke={OUT} strokeWidth={24} strokeLinecap="round" /><path d={`M ${426 + ex},${168 + ey} L ${478 + ex},${138 + ey}`} stroke={lk.skin} strokeWidth={13} strokeLinecap="round" /></g>; }
    case 'gun': {   // steady aim, recoil on beats
      const dy = 3 * osc(0.6) * (0.5 + m), rc = -18 * b, rr = -12 - 10 * b;
      return <g>{limb([[196, 240], [300 + rc * 0.4, 290 + dy], [380 + rc, 250 + dy]], 66, 52)}<g transform={`translate(${404 + rc} ${236 + dy}) rotate(${rr})`}><rect x={-12} y={-20} width={92} height={28} rx={4} fill="#26262c" stroke={OUT} strokeWidth={5} /><rect x={-8} y={4} width={28} height={46} rx={4} fill="#26262c" stroke={OUT} strokeWidth={5} /></g>{hand(390 + rc, 250 + dy, 32)}</g>; }
    default: return null;
  }
}

// look: pupil offset (-1..1, -1..1); talk: mouth open amount 0..1 (overrides the expression's mouth while > 0.12)
// head: tilt (deg, about the neck), nod (px), brow lift (px); arm: gesture animation for the pose
export const Character: React.FC<{lk: Look; expr?: Expr | string; pose?: Pose | string; flip?: boolean; blink?: boolean; look?: number[]; talk?: number; head?: {tilt: number; nod: number; brow: number}; arm?: ArmAnim}> = ({lk, expr = 'neutral', pose = 'down', flip = false, blink = false, look, talk = 0, head, arm}) => {
  const hx = head ? `rotate(${head.tilt.toFixed(2)} 0 128) translate(0 ${head.nod.toFixed(2)})` : undefined;
  const ex = lk.jaw === 'child' ? 44 : 38;
  const acc = lk.acc ?? [];
  return (
    <g transform={flip ? 'scale(-1 1)' : undefined}>
      <g transform={hx}>{hairBack(lk)}</g>
      <g transform="translate(0 -50) scale(1 1.12)">{torso(lk)}</g>
      <g transform={hx}>
      {/* ears */}
      {P('M -92,-40 C -116,-46 -120,0 -94,10', lk.skin)}{P('M 92,-40 C 116,-46 120,0 94,10', lk.skin)}
      {P(face(lk.jaw), lk.skin)}
      {/* cel shadow: right side of the face + under the hair line */}
      <path d={face(lk.jaw)} fill="none" />
      <clipPath id="faceClip"><path d={face(lk.jaw)} /></clipPath>
      <g clipPath="url(#faceClip)">
        <path d="M 40,-200 C 70,-120 86,-20 56,60 C 40,96 20,110 0,120 L 140,140 L 140,-200 Z" fill={lk.skinShade} opacity={0.75} />
        <path d="M -120,-120 C -60,-104 60,-104 120,-120 L 120,-200 L -120,-200 Z" fill={lk.skinShade} opacity={0.6} />
        {acc.includes('freckles') && [[-50, 4], [-40, 12], [-60, 14], [50, 4], [40, 12], [60, 14]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2.6} fill={lk.skinShade} />)}
      </g>
      {facialHair(lk)}
      {blink ? <g>{L(`M ${-ex - 26},-34 Q ${-ex},-26 ${-ex + 26},-34`, 5)}{L(`M ${ex - 26},-34 Q ${ex},-26 ${ex + 26},-34`, 5)}</g> : <g><Eye x={-ex} side={-1} lk={lk} e={expr} look={look} /><Eye x={ex} side={1} lk={lk} e={expr} look={look} /></g>}
      <g transform={head && head.brow ? `translate(0 ${(-head.brow).toFixed(2)})` : undefined}>{brows(expr, lk)}</g>
      {/* nose */}
      {L('M -2,-24 C -6,0 -14,14 -10,22 Q 2,30 14,22', 3.6)}
      <path d="M -10,22 Q 2,30 14,22 L 12,14 Z" fill={lk.skinShade} opacity={0.5} />
      {talk > 0.12 && !lk.mask ? <g><path d={`M -20,50 Q 0,${44 - 2 * talk} 20,50 Q 18,${56 + 20 * talk} 0,${58 + 22 * talk} Q -18,${56 + 20 * talk} -20,50 Z`} fill="#3a0e0a" stroke={OUT} strokeWidth={4} strokeLinejoin="round" /><path d={`M -10,${54 + 16 * talk} Q 0,${50 + 12 * talk} 10,${54 + 16 * talk}`} fill="none" stroke="#c8504a" strokeWidth={5} strokeLinecap="round" opacity={talk > 0.4 ? 1 : 0} /></g> : mouth(expr, lk)}
      {/* cheek blush for laugh/smile children */}
      {(lk.jaw === 'child') && <g opacity={0.35}><ellipse cx={-62} cy={20} rx={18} ry={10} fill="#e0705a" /><ellipse cx={62} cy={20} rx={18} ry={10} fill="#e0705a" /></g>}
      {lk.age === 'old' && <g opacity={0.55}>{L('M -40,-100 Q 0,-110 40,-100', 2.4)}{L('M -30,-88 Q 0,-96 30,-88', 2.2)}{L('M -34,14 Q -44,40 -36,62', 2.4)}{L('M 34,14 Q 44,40 36,62', 2.4)}</g>}
      {hairFront(lk)}
      {lk.mask && <g><path d={face(lk.jaw)} fill="#1c1c22" stroke={OUT} strokeWidth={SW} /><path d="M -96,-130 C -60,-200 60,-200 96,-130 L 96,-70 L -96,-70 Z" fill="#1c1c22" /><rect x={-72} y={-60} width={144} height={50} rx={24} fill={lk.skin} stroke={OUT} strokeWidth={5} /><Eye x={-38} side={-1} lk={lk} e={expr} /><Eye x={38} side={1} lk={lk} e={expr} />{L('M -60,40 Q 0,60 60,40', 3, '#3a3a44')}</g>}
      {acc.includes('hoops') && <g><circle cx={-102} cy={22} r={16} fill="none" stroke="#e2b13c" strokeWidth={5} /><circle cx={102} cy={22} r={16} fill="none" stroke="#e2b13c" strokeWidth={5} /></g>}
      {acc.includes('earring') && <circle cx={102} cy={16} r={6} fill="#e2b13c" stroke={OUT} strokeWidth={2} />}
      {acc.includes('glasses') && <g fill="none" stroke={OUT} strokeWidth={5}><rect x={-ex - 34} y={-60} width={66} height={46} rx={12} /><rect x={ex - 32} y={-60} width={66} height={46} rx={12} /><path d={`M ${-ex + 32},-40 L ${ex - 32},-40`} /></g>}
      {acc.includes('shades') && <g><path d={`M ${-ex - 40},-56 L ${ex + 40},-56 L ${ex + 34},-22 Q ${ex},-12 ${8},-30 L -8,-30 Q ${-ex},-12 ${-ex - 34},-22 Z`} fill="#141418" stroke={OUT} strokeWidth={5} /><path d={`M ${-ex - 20},-48 L ${-ex + 4},-48`} stroke="#ffffff" strokeWidth={4} opacity={0.5} /></g>}
      {acc.includes('scar') && L('M 40,-20 L 64,30', 3, '#8a3a2a')}
      </g>
      {acc.includes('chain') && L('M -70,200 Q 0,290 70,200', 7, '#e2b13c')}
      <g transform="translate(0 -50) scale(1 1.12)">{arms(pose, lk, arm)}</g>
    </g>
  );
};
