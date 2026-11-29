// Interior rooms, part A (2.5D). Owned by one agent; see SPEC.md. Keys = room names (parts[1] of 'room:<room>:<tod>:<style>').
import React from 'react';
import type {Layer} from '../Parallax';
import type {SceneArgs} from './City';
export const ROOMS_A: Record<string, (a: SceneArgs) => Layer[]> = {};
