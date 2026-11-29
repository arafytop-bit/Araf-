// Interior rooms are all built by roomLayers in Interiors.tsx; this module keeps the 'penthouse' shortcut.
import type {Layer} from '../Parallax';
import type {SceneArgs} from './City';
import {roomLayers} from './Interiors';
export const ROOMS_B: Record<string, (a: SceneArgs) => Layer[]> = {penthouse: (a) => roomLayers('penthouse', 'night', 'vice', a.f)};
