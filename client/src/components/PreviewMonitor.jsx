import React, { useRef, useState } from 'react';
import { ASPECT_RATIOS, getRenderOutput, LIMITS } from '../../../shared/constants.js';
import Icon from './Icon';

const BASE = import.meta.env.BASE_URL;
const SAMPLE_LENGTH = 12;
const SAMPLE_FPS = 24;
const RULER_MARKS = [0, .25, .5, .75, 1];
const SAMPLE_SHOTS = ['Canyon pass', 'Tracking shot', 'Switchback', 'Blue hour'];

export const SAMPLE_BRIEF = 'A copper sports car cuts through a desert at dusk. Open on a wide canyon road, follow the car through a tight bend, cut to an overhead switchback, and end as its tail lights disappear into the canyon.';

function timecode(seconds, fps) {
  const total = Math.floor(seconds);
  const clock = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  if (!fps) return clock;
  const frame = Math.min(fps - 1, Math.floor((seconds - total) * fps + 0.0001));
  return `${clock}:${String(frame).padStart(2, '0')}`;
}

function Player({ job, guideRatio }) {
  const playerRef = useRef(null);
  const theaterRef = useRef(null);
  const timelineRef = useRef(null);
  const output = getRenderOutput(job?.settings);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(job ? output.seconds : SAMPLE_LENGTH);
  const [failed, setFailed] = useState(false);

  const sample = !job;
  const fps = sample ? SAMPLE_FPS : LIMITS.FPS;
  const interval = sample
    ? SAMPLE_LENGTH / SAMPLE_SHOTS.length
    : output.sceneInterval;
  const shots = sample ? SAMPLE_SHOTS : job.scenes?.map((_, index) => `Scene ${index + 1}`) ?? [];
  const activeShot = Math.min(shots.length - 1, Math.floor(current / interval));
  const played = duration > 0 ? Math.min(100, 100 * current / duration) : 0;
  const url = sample ? `${BASE}studio/desert-run.webm` : `/api/download/${encodeURIComponent(job.id)}`;
  const guide = guideRatio ? ASPECT_RATIOS[guideRatio] : null;
  const longTimeline = shots.length > 8;

  function updatePosition(time) {
    setCurrent(time);
    const timeline = timelineRef.current;
    if (!longTimeline || !timeline || duration <= 0) return;

    const playhead = timeline.scrollWidth * time / duration;
    const left = timeline.scrollLeft;
    const visible = timeline.clientWidth;
    if (playhead < left || playhead > left + visible * .9) {
      timeline.scrollLeft = Math.max(0, playhead - visible * .2);
    }
  }

  function seek(time) {
    if (failed) return;
    const target = Math.max(0, Math.min(time, duration));
    playerRef.current.currentTime = target;
    updatePosition(target);
  }

  function stepFrame(direction) {
    const player = playerRef.current;
    player.pause();
    seek((Math.round(player.currentTime * fps) + direction) / fps);
  }

  function togglePlayback() {
    const player = playerRef.current;
    if (player.paused) {
      player.play().catch((error) => {
        if (error.name !== 'AbortError') setFailed(true);
      });
    } else {
      player.pause();
    }
  }

  return (
    <>
      <div className="monitor-theater" ref={theaterRef}>
        <div className="monitor-frame">
          <video
            ref={playerRef}
            src={url}
            poster={sample ? `${BASE}studio/desert-1.webp` : undefined}
            aria-label={sample ? 'Desert Run sample sequence' : 'Latest video'}
            playsInline
            preload="metadata"
            onLoadedMetadata={(event) => {
              if (Number.isFinite(event.currentTarget.duration)) setDuration(event.currentTarget.duration);
            }}
            onTimeUpdate={(event) => updatePosition(event.currentTarget.currentTime)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onError={() => setFailed(true)}
          />
          {!failed && guide && (
            <div className="frame-guide" style={{ width: `${100 * (guide.width / guide.height) / (16 / 9)}%` }} aria-hidden="true">
              <span>{guideRatio}</span>
            </div>
          )}
          {failed && <p className="monitor-error" role="alert">{sample ? 'The sample could not load.' : 'The preview could not load. Open the render to download the file.'}</p>}
        </div>
        <div className="monitor-controls">
          <div className="transport" role="group" aria-label="Playback">
            <button className="icon-button" type="button" aria-label="Previous frame" title="Previous frame" onClick={() => stepFrame(-1)} disabled={failed}>
              <Icon name="previousFrame" size={15} />
            </button>
            <button className="icon-button play-button" type="button" aria-label={playing ? 'Pause preview' : 'Play preview'} title={playing ? 'Pause preview' : 'Play preview'} onClick={togglePlayback} disabled={failed}>
              <Icon name={playing ? 'pause' : 'play'} size={16} />
            </button>
            <button className="icon-button" type="button" aria-label="Next frame" title="Next frame" onClick={() => stepFrame(1)} disabled={failed}>
              <Icon name="nextFrame" size={15} />
            </button>
          </div>
          <span className="timecode" aria-hidden="true">{timecode(current, fps)} <span>/ {timecode(duration, fps)}</span></span>
          {document.fullscreenEnabled && (
            <button
              className="icon-button"
              type="button"
              title="Full screen"
              aria-label="Full screen"
              onClick={() => {
                const fullscreen = document.fullscreenElement
                  ? document.exitFullscreen()
                  : theaterRef.current.requestFullscreen();
                fullscreen.catch(() => {});
              }}
              disabled={failed}
            >
              <Icon name="expand" size={16} />
            </button>
          )}
        </div>
        <section className="sequence" aria-labelledby="sequence-title">
          <div className="sequence-heading">
            <h3 id="sequence-title">Timeline</h3>
            <span>{shots[activeShot] ?? 'Full render'}</span>
          </div>
          <div className="timeline-scroll" ref={timelineRef}>
            <div className="timeline" style={{ '--playhead': `${played}%`, minWidth: longTimeline ? shots.length * 82 : undefined }}>
              <div className="timeline-ruler">
                <div className="ruler-labels" aria-hidden="true">
                  {RULER_MARKS.map((fraction) => <span key={fraction}>{timecode(duration * fraction)}</span>)}
                </div>
                <input
                  type="range"
                  aria-label="Seek preview"
                  aria-valuetext={timecode(current, fps)}
                  min="0"
                  max={duration}
                  step="0.01"
                  value={Math.min(current, duration)}
                  onChange={(event) => seek(Number(event.target.value))}
                  disabled={failed}
                />
              </div>
              {shots.length > 0 && (
                <ol className="shot-strip" aria-label={sample ? 'Sample shots' : 'Rendered scenes'}>
                  {shots.map((title, index) => (
                    <li key={index} style={{ flexGrow: index === shots.length - 1 ? Math.max(1 / fps, duration - index * interval) : interval }}>
                      <button type="button" aria-label={`Seek to ${title}`} aria-pressed={index === activeShot} disabled={failed} onClick={() => seek(index * interval)}>
                        {sample && <img src={`${BASE}studio/desert-${index + 1}.webp`} alt="" />}
                        <span className="shot-caption"><span>{title}</span></span>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
              <div className="timeline-playhead" aria-hidden="true" />
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

export default function PreviewMonitor({ lastCompleted, onUseSample, aspectRatio }) {
  const [showSample, setShowSample] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const job = showSample ? null : lastCompleted;
  const canShowGuide = !job && aspectRatio !== '16:9';

  return (
    <section className="panel monitor" aria-labelledby="monitor-title">
      <div className="monitor-heading">
        <div>
          <h2 id="monitor-title">{job ? 'Latest render' : 'Desert Run'}</h2>
          <p>{job ? 'Rendered preview' : 'Sample preview'}</p>
        </div>
        <div className="monitor-actions">
          {canShowGuide && (
            <button className="button button--secondary guide-button" type="button" aria-pressed={showGuide} onClick={() => setShowGuide(!showGuide)}>
              Framing guide
            </button>
          )}
          {lastCompleted && (
            <div className="source-select" role="group" aria-label="Preview source">
              <button type="button" aria-pressed={!showSample} onClick={() => setShowSample(false)}>Latest</button>
              <button type="button" aria-pressed={showSample} onClick={() => setShowSample(true)}>Sample</button>
            </div>
          )}
          {!lastCompleted && <button className="button button--secondary" type="button" onClick={onUseSample}>Use brief <Icon name="arrow" size={14} /></button>}
        </div>
      </div>
      <Player key={job?.id ?? 'sample'} job={job} guideRatio={canShowGuide && showGuide ? aspectRatio : null} />
      {job && <a className="monitor-link text-link" href={`#library/${job.id}`}>Open render <Icon name="arrow" size={15} /></a>}
    </section>
  );
}
