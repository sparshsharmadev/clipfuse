import React from 'react';
import { Composition } from 'remotion';
import { VideoComposition } from './VideoComposition';

export const Root = () => {
  return (
    <Composition
      id="VideoComposition"
      component={VideoComposition}
      durationInFrames={300} // overridden at render time
      fps={30}
      width={1280}
      height={720}
      defaultProps={{
        clips: [],
        fps: 30,
        clipDurationFrames: 240,
        transitionFrames: 15,
      }}
    />
  );
};
