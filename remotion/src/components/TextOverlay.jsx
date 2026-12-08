import React from 'react';
import { AbsoluteFill, useCurrentFrame, interpolate, spring, useVideoConfig } from 'remotion';

export const TextOverlay = ({ text, startFrame = 0, durationFrames = 180 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!text) return null;

  // Fade in
  const fadeIn = interpolate(frame - startFrame, [0, 15], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Fade out
  const fadeOut = interpolate(
    frame - startFrame,
    [durationFrames - 15, durationFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  // Slide up entrance
  const slideUp = spring({
    frame: frame - startFrame,
    fps,
    config: { damping: 20, stiffness: 80 },
  });

  const translateY = interpolate(slideUp, [0, 1], [30, 0]);
  const opacity = Math.min(fadeIn, fadeOut);

  if (frame < startFrame || frame > startFrame + durationFrames) return null;

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        paddingBottom: 80,
      }}
    >
      <div
        style={{
          opacity,
          transform: `translateY(${translateY}px)`,
          background: 'rgba(0, 0, 0, 0.65)',
          backdropFilter: 'blur(10px)',
          padding: '16px 40px',
          borderRadius: 12,
          border: '1px solid rgba(255, 255, 255, 0.15)',
          maxWidth: '90%',
          textAlign: 'center',
          overflowWrap: 'anywhere',
        }}
      >
        <span
          style={{
            color: '#ffffff',
            fontSize: 42,
            fontWeight: 700,
            fontFamily: 'Inter, system-ui, sans-serif',
            letterSpacing: '-0.02em',
            textShadow: '0 2px 8px rgba(0,0,0,0.5)',
          }}
        >
          {text}
        </span>
      </div>
    </AbsoluteFill>
  );
};
