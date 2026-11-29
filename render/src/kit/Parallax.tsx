// 2.5D multi-plane camera. Every scene is a stack of depth planes; one camera drives them all.
//   d = 0    infinitely far (never moves)      d = 0.1-0.3 sky, far skyline
//   d = 0.4-0.8 mid buildings, back walls     d = 1 the subject plane (characters, props on the floor)
//   d > 1    foreground (palms, railings, plants, lamp posts, bokeh) moving faster than the subject
// The camera is defined on the subject plane: look-at point (cx, cy) in 1920x1080 world units, zoom z (1 = full
// frame), roll in degrees. A plane at depth d sees a proportionally smaller move and zoom, which is the parallax.
import React from 'react';

export type Layer = {
  d: number;                  // depth (see above)
  node: React.ReactNode;      // drawn in 1920x1080 world units; planes with d > 1 must overscan (see SPEC.md)
  name?: string;
  blur?: number;              // extra fixed blur in px (1920-space), e.g. haze or a very near foreground
  blend?: React.CSSProperties['mixBlendMode'];
  opacity?: number;
};
export type Cam = {cx: number; cy: number; z: number; roll?: number};
export const CAM0: Cam = {cx: 960, cy: 540, z: 1};

export const layerTransform = (cam: Cam, d: number) => {
  const zd = 1 + (cam.z - 1) * d;
  const lx = 960 + (cam.cx - 960) * d, ly = 540 + (cam.cy - 540) * d;
  const roll = (cam.roll ?? 0) * Math.min(1, d);
  return `translate(960 540) rotate(${roll.toFixed(3)}) scale(${zd.toFixed(5)}) translate(${(-lx).toFixed(2)} ${(-ly).toFixed(2)})`;
};
// subject-plane screen mapping, for placing overlays on a character: screen = z * (world - c) + centre
export const toScreen = (cam: Cam, x: number, y: number, d = 1) => {
  const zd = 1 + (cam.z - 1) * d, lx = 960 + (cam.cx - 960) * d, ly = 540 + (cam.cy - 540) * d;
  return [960 + zd * (x - lx), 540 + zd * (y - ly)];
};
// convert an existing 2D camera (screen = s * world + t) to a Cam
export const camFromAffine = (s: number, tx: number, ty: number, roll = 0): Cam => ({cx: (960 - tx) / s, cy: (540 - ty) / s, z: s, roll});

// Depth of field: blur grows with |d - focus| * aperture (px in 1920-space). Keep total blurred planes per frame
// small (each blur is a full-frame raster pass on a CPU renderer).
// fgCam (optional) drives the foreground planes (d > 1): a camera with the shot's framing offset taken out and the
// moves kept, so frame dressing (palms, plants, lamp posts) hugs the frame edges on every set-up instead of sweeping
// across a face when the camera frames a character near the edge of the set.
export const ParallaxStage: React.FC<{cam: Cam; layers: Layer[]; focus?: number; aperture?: number; fgCam?: Cam}> = ({cam, layers, focus = 1, aperture = 0, fgCam}) => (
  <g>
    {[...layers].sort((a, b) => a.d - b.d).map((L, i) => {
      const b = (L.blur ?? 0) + aperture * Math.abs(L.d - focus);
      return (
        <g key={L.name ?? i} style={{filter: b >= 0.4 ? `blur(${b.toFixed(2)}px)` : undefined, mixBlendMode: L.blend}} opacity={L.opacity}>
          <g transform={layerTransform(L.d > 1 && fgCam ? fgCam : cam, L.d)}>{L.node}</g>
        </g>
      );
    })}
  </g>
);
