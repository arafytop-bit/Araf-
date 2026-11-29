// Street scene planes (2.5D). Owned by one agent; see SPEC.md for the contract. Registry: background string -> planes.
import React from 'react';
import type {Layer} from '../Parallax';
export type SceneArgs = {parts: string[]; f: number};       // parts = the background string split on ':'
export const STREET_SCENES: Record<string, (a: SceneArgs) => Layer[]> = {};
