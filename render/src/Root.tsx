import React from 'react';
import {Composition} from 'remotion';
import {KitSheet} from './KitSheet';
import {LifeStory, LifeStoryProbe} from './LifeStory';
import probeItems from './data/probe_items.json';
import planMeta from './data/edit_plan.json';
import {Calibration} from './Calibration';
import {CalibrationHQ} from './CalibrationHQ';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="LifeStory" component={LifeStory} durationInFrames={(planMeta as any).total_frames} fps={30} width={2560} height={1440} />
    <Composition id="LifeStoryProbe" component={LifeStoryProbe} durationInFrames={Math.max(1, (probeItems as any[]).length)} fps={30} width={1920} height={1080} />
    <Composition id="KitSheet" component={KitSheet} durationInFrames={1} fps={30} width={1920} height={1080} />
    <Composition id="Calibration" component={Calibration} durationInFrames={150} fps={30} width={854} height={480} />
    <Composition id="CalibrationHD" component={Calibration} durationInFrames={150} fps={30} width={1920} height={1080} />
    <Composition id="CalibrationHQ" component={CalibrationHQ} durationInFrames={150} fps={30} width={3840} height={2160} defaultProps={{heroSrc: null, posterPrintSrc: null}} />
    <Composition id="CalibrationHQ1080" component={CalibrationHQ} durationInFrames={150} fps={30} width={1920} height={1080} defaultProps={{heroSrc: null, posterPrintSrc: null}} />
  </>
);
