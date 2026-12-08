import React from 'react';
import { AbsoluteFill, Sequence, useVideoConfig } from 'remotion';
import { SceneClip } from './components/SceneClip';
import { TransitionEffect } from './components/TransitionEffect';
import { TextOverlay } from './components/TextOverlay';

export const VideoComposition = ({ clips, clipDurationFrames, transitionFrames }) => {
  const { durationInFrames } = useVideoConfig();
  if (!clips || clips.length === 0) {
    return (
      <AbsoluteFill style={{ backgroundColor: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ color: '#fff', fontSize: 32 }}>No clips provided</span>
      </AbsoluteFill>
    );
  }

  const effectiveDuration = clipDurationFrames - transitionFrames;
  const joinedAudioFade = Math.max(2, transitionFrames);

  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      {clips.map((clip, index) => {
        const startFrame = index * effectiveDuration;
        const sceneFrames = Math.min(clipDurationFrames, durationInFrames - startFrame);
        if (sceneFrames <= 0) return null;

        const shot = (
          <SceneClip
            src={clip.src}
            durationFrames={sceneFrames}
            fadeInFrames={index > 0 ? joinedAudioFade : 2}
            fadeOutFrames={startFrame + sceneFrames < durationInFrames ? joinedAudioFade : 2}
          />
        );

        return (
          <React.Fragment key={index}>
            {/* Scene clip */}
            <Sequence from={startFrame} durationInFrames={sceneFrames} name={`Scene ${index + 1}`}>
              {/* Apply fade-in for all clips except the first */}
              {index > 0 && transitionFrames > 0 ? (
                <TransitionEffect type="fadeIn" durationFrames={transitionFrames}>
                  {shot}
                </TransitionEffect>
              ) : (
                shot
              )}

              {/* Text overlay if present */}
              {clip.textOverlay && (
                <TextOverlay
                  text={clip.textOverlay}
                  startFrame={transitionFrames}
                  durationFrames={sceneFrames - transitionFrames * 2}
                />
              )}
            </Sequence>
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};
