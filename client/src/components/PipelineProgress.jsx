import React from 'react';

const STAGES = [
  { key: 'decomposing', label: 'Scene Decomposition', icon: '🧠', desc: 'Gemini analyzes your prompt' },
  { key: 'generating_clips', label: 'Video Generation', icon: '🎬', desc: 'AI generates scene clips' },
  { key: 'processing_clips', label: 'Post-Processing', icon: '🔧', desc: 'FFmpeg normalizes clips' },
  { key: 'composing', label: 'Final Composition', icon: '🎞️', desc: 'Remotion stitches the video' },
];

export default function PipelineProgress({ stage, progress, message, currentScene, totalScenes, scenes }) {
  const currentIdx = STAGES.findIndex((s) => s.key === stage);

  return (
    <div className="progress-section fade-in">
      <div className="glass-card progress-card">
        <h2 className="progress-title">
          <span className="pulse-dot" />
          Generating Your Video
        </h2>

        <div className="stages-list">
          {STAGES.map((s, i) => {
            const isComplete = i < currentIdx;
            const isActive = s.key === stage;
            const isPending = i > currentIdx;

            return (
              <div
                key={s.key}
                className={`stage-item ${isComplete ? 'complete' : ''} ${isActive ? 'active' : ''} ${isPending ? 'pending' : ''}`}
              >
                <div className="stage-indicator">
                  {isComplete ? (
                    <span className="stage-check">✓</span>
                  ) : isActive ? (
                    <span className="stage-spinner" />
                  ) : (
                    <span className="stage-number">{i + 1}</span>
                  )}
                </div>

                <div className="stage-content">
                  <div className="stage-header">
                    <span className="stage-icon">{s.icon}</span>
                    <span className="stage-label">{s.label}</span>
                  </div>
                  <span className="stage-desc">{s.desc}</span>

                  {isActive && (
                    <div className="stage-progress-area">
                      <div className="progress-bar-track">
                        <div
                          className="progress-bar-fill"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <span className="progress-text">{progress}%</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Live status message */}
        <div className="live-message">
          <span className="live-dot" />
          {message || 'Starting pipeline...'}
        </div>

        {/* Scene list (shown after decomposition) */}
        {scenes && scenes.length > 0 && stage !== 'decomposing' && (
          <details className="scenes-details">
            <summary className="scenes-summary">
              📝 {scenes.length} Scenes Generated
            </summary>
            <div className="scenes-list">
              {scenes.map((scene, i) => (
                <div key={i} className="scene-item">
                  <span className="scene-num">#{scene.sceneNumber || i + 1}</span>
                  <span className="scene-desc">{scene.description}</span>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    </div>
  );
}
