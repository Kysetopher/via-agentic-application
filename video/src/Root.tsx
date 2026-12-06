import React from 'react';
import { Composition } from 'remotion';
import { Walkthrough, TOTAL_FRAMES, FPS } from './Walkthrough';

export const Root: React.FC = () => (
  <>
    <Composition id="Walkthrough" component={Walkthrough} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1920} height={1080} defaultProps={{ captions: false }} />
    <Composition id="WalkthroughCaptions" component={Walkthrough} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1920} height={1080} defaultProps={{ captions: true }} />
  </>
);
