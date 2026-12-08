import React from 'react';
import { AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame } from 'remotion';

export const SceneClip = ({ src, durationFrames, fadeInFrames, fadeOutFrames }) => {
  const frame = useCurrentFrame();
  const volume = Math.max(0, Math.min(
    1,
    frame / (fadeInFrames - 1),
    (durationFrames - 1 - frame) / (fadeOutFrames - 1),
  ));

  return (
    <AbsoluteFill>
      <OffthreadVideo
        src={staticFile(src)}
        volume={volume}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
        }}
      />
    </AbsoluteFill>
  );
};
