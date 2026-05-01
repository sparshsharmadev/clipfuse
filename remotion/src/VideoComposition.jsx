import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { SceneClip } from './components/SceneClip';
import { TransitionEffect } from './components/TransitionEffect';
import { TextOverlay } from './components/TextOverlay';

export const VideoComposition = ({ clips, clipDurationFrames, transitionFrames }) => {
  const frame = useCurrentFrame();

  if (!clips || clips.length === 0) {
    return (
      <AbsoluteFill style={{ backgroundColor: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ color: '#fff', fontSize: 32 }}>No clips provided</span>
      </AbsoluteFill>
    );
  }

  const effectiveDuration = clipDurationFrames - transitionFrames;

  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      {clips.map((clip, index) => {
        const startFrame = index * effectiveDuration;

        return (
          <React.Fragment key={index}>
            {/* Scene clip */}
            <Sequence from={startFrame} durationInFrames={clipDurationFrames} name={`Scene ${index + 1}`}>
              {/* Apply fade-in for all clips except the first */}
              {index > 0 ? (
                <TransitionEffect type="fadeIn" durationFrames={transitionFrames}>
                  <SceneClip src={clip.src} />
                </TransitionEffect>
              ) : (
                <SceneClip src={clip.src} />
              )}

              {/* Text overlay if present */}
              {clip.textOverlay && (
                <TextOverlay
                  text={clip.textOverlay}
                  startFrame={transitionFrames}
                  durationFrames={clipDurationFrames - transitionFrames * 2}
                />
              )}
            </Sequence>
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};
