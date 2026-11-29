// Merge of all scene-plane registries. Key = first part of the background string (city, street, room, sea, ...).
import {CITY_SCENES} from './City';
import {STREET_SCENES} from './Street';
import {ROOMS_A} from './Interiors';
import {ROOMS_B} from './InteriorsB';
import {NATURE_SCENES} from './Nature';
import {POSTER_SCENES} from './Poster';
import type {Layer} from '../Parallax';
import type {SceneArgs} from './City';
const room = (a: SceneArgs) => { const b = ROOMS_A[a.parts[1]] ?? ROOMS_B[a.parts[1]]; return b ? b(a) : []; };
export const SCENES: Record<string, (a: SceneArgs) => Layer[]> = {
  ...CITY_SCENES, ...STREET_SCENES, ...NATURE_SCENES, ...POSTER_SCENES, room,
  penthouse: (a) => (ROOMS_B.penthouse ? ROOMS_B.penthouse({parts: ['room', 'penthouse', 'night', 'vice'], f: a.f}) : []),
};
export const sceneLayers = (bg: string, f: number): Layer[] | null => {
  const parts = bg.split(':'); const b = SCENES[parts[0]]; const L = b ? b({parts, f}) : null; return L && L.length ? L : null;
};
