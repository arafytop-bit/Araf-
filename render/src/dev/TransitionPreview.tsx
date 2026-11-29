// Owned by one agent (see kit/layers/SPEC.md). Preview composition for this work package.
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
export const TransitionPreview: React.FC<Record<string, unknown>> = () => { useCurrentFrame(); return <AbsoluteFill style={{backgroundColor: '#ff00ff'}} />; };
