// Development compositions only (never part of the film's bundle). Each preview file is owned by one work package.
import React from 'react';
import {Composition} from 'remotion';
import {LayerPreview} from './LayerPreview';
import {AtmosPreview} from './AtmosPreview';
import {TransitionPreview} from './TransitionPreview';
import {CharacterPreview} from './CharacterPreview';
import {PropsPreview} from './PropsPreview';
import {Thumbnails} from './Thumbnails';
import {RetentionPreview, FilmFrames} from './RetentionPreview';
import {GradePreview} from './GradePreview';

export const DevRoot: React.FC = () => (
  <>
    <Composition id="LayerPreview" component={LayerPreview as any} durationInFrames={90} fps={30} width={1920} height={1080}
      defaultProps={{bg: 'city:vice:sunset', chars: ['lucia:smirk:down@R/med'], aperture: 0, zEnd: 1.12}} />
    <Composition id="AtmosPreview" component={AtmosPreview as any} durationInFrames={120} fps={30} width={1920} height={1080} defaultProps={{}} />
    <Composition id="TransitionPreview" component={TransitionPreview as any} durationInFrames={60} fps={30} width={1920} height={1080} defaultProps={{}} />
    <Composition id="CharacterPreview" component={CharacterPreview as any} durationInFrames={120} fps={30} width={1920} height={1080} defaultProps={{}} />
    <Composition id="PropsPreview" component={PropsPreview as any} durationInFrames={90} fps={30} width={1920} height={1080} defaultProps={{}} />
    <Composition id="GradePreview" component={GradePreview as any} durationInFrames={90} fps={30} width={1920} height={1080}
      defaultProps={{bg: 'city:vice:sunset', chars: ['lucia:smirk:down@R/med'], grade: true}} />
    <Composition id="RetentionPreview" component={RetentionPreview as any} durationInFrames={4} fps={30} width={1920} height={1080} defaultProps={{}} />
    <Composition id="FilmFrames" component={FilmFrames as any} durationInFrames={16} fps={30} width={1920} height={1080} defaultProps={{frames: [0]}} />
    <Composition id="Thumbnails" component={Thumbnails as any} durationInFrames={3} fps={30} width={1280} height={720} defaultProps={{}} />
  </>
);
