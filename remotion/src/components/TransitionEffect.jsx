import React from 'react';
import { AbsoluteFill, useCurrentFrame, interpolate } from 'remotion';

export const TransitionEffect = ({ children, type = 'fadeIn', durationFrames = 15 }) => {
  const frame = useCurrentFrame();

  let style = {};

  if (type === 'fadeIn') {
    const opacity = interpolate(frame, [0, durationFrames], [0, 1], {
      extrapolateRight: 'clamp',
    });
    style = { opacity };
  }

  if (type === 'fadeOut') {
    // Not commonly used, but available
    const opacity = interpolate(frame, [0, durationFrames], [1, 0], {
      extrapolateRight: 'clamp',
    });
    style = { opacity };
  }

  return (
    <AbsoluteFill style={style}>
      {children}
    </AbsoluteFill>
  );
};
