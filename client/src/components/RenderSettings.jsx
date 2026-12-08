import React from 'react';
import { ASPECT_RATIOS, DEFAULT_RENDER_SETTINGS, formatVideoRuntime, getRenderOutput, SCENE_COUNTS, TARGET_DURATIONS, TRANSITIONS } from '../../../shared/constants.js';

export default function RenderSettings({ settings, onChange }) {
  const { width, height, seconds, sceneCount, targetDuration } = getRenderOutput(settings);

  function update(field, value) {
    onChange({ sceneCount: DEFAULT_RENDER_SETTINGS.sceneCount, ...settings, [field]: value });
  }

  return (
    <section className="output-panel" aria-labelledby="output-title">
      <div className="inspector-heading">
        <h2 id="output-title">Render settings</h2>
        <span className="output-runtime">{formatVideoRuntime(seconds)}</span>
      </div>
      <div className="settings-controls">
        <fieldset className="setting-group">
          <legend>Video length</legend>
          <div className="duration-options">
            {[null, ...TARGET_DURATIONS].map((duration) => (
              <label className="setting-option" key={duration ?? 'short'}>
                <input
                  type="radio"
                  name="video-length"
                  value={duration ?? 'short'}
                  checked={targetDuration === duration}
                  onChange={() => update('targetDuration', duration)}
                />
                <span>{duration === null ? 'Short' : formatVideoRuntime(duration)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="setting-group">
          <legend>Aspect ratio</legend>
          <div className="ratio-options">
            {Object.entries(ASPECT_RATIOS).map(([ratio, { label, width, height }]) => (
              <label className="setting-option ratio-option" key={ratio} title={label}>
                <input
                  type="radio"
                  name="aspect-ratio"
                  value={ratio}
                  aria-label={`${label} ${ratio}`}
                  checked={settings.aspectRatio === ratio}
                  onChange={() => update('aspectRatio', ratio)}
                />
                <span className="ratio-shape" style={{ aspectRatio: width / height }} aria-hidden="true" />
                <span>{ratio}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="settings-row">
          {targetDuration === null ? (
            <fieldset className="setting-group">
              <legend>Scenes</legend>
              <div className="count-options">
                {SCENE_COUNTS.map((count) => (
                  <label className="setting-option" key={count}>
                    <input
                      type="radio"
                      name="scene-count"
                      value={count}
                      aria-label={`${count} scenes`}
                      checked={settings.sceneCount === count}
                      onChange={() => update('sceneCount', count)}
                    />
                    <span>{count}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : (
            <div className="setting-group generated-clips">
              <span>Clip requests</span>
              <output>{sceneCount} clips</output>
            </div>
          )}
          <div className="setting-group transition-setting">
            <label htmlFor="render-transition">Transition</label>
            <select id="render-transition" value={settings.transition} onChange={(event) => update('transition', event.target.value)}>
              {Object.entries(TRANSITIONS).map(([value, { label }]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </div>
        </div>
        <label className="clip-audio-option">
          <input type="checkbox" checked={settings.clipAudio ?? true} onChange={(event) => update('clipAudio', event.target.checked)} />
          Keep clip audio
        </label>
      </div>
      <div className="output-summary" aria-live="polite">
        <span>{width} × {height}</span>
        {settings.aspectRatio !== '16:9' && <span>Center crop</span>}
        <span>MP4</span>
      </div>
    </section>
  );
}
