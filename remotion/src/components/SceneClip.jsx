import React from 'react';
import { AbsoluteFill, OffthreadVideo, useCurrentFrame } from 'remotion';

export const SceneClip = ({ src }) => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill>
      <OffthreadVideo
        src={src}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
        }}
      />
    </AbsoluteFill>
  );
};
