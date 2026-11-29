// Interior rooms, part B (2.5D). Owned by one agent; see SPEC.md. Keys = room names; 'penthouse' is also used as a
// top-level background string ('penthouse' -> parts = ['penthouse']).
import React from 'react';
import type {Layer} from '../Parallax';
import type {SceneArgs} from './City';
export const ROOMS_B: Record<string, (a: SceneArgs) => Layer[]> = {};
