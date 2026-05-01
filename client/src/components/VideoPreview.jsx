import React from 'react';

export default function VideoPreview({ jobId, onReset }) {
  const downloadUrl = `/api/download/${jobId}`;

  return (
    <div className="preview-section fade-in">
      <div className="glass-card preview-card">
        <div className="preview-header">
          <div className="preview-badge">Complete</div>
          <h2 className="preview-title">Your video is ready</h2>
        </div>

        <div className="video-container">
          <video
            className="video-player"
            controls
            autoPlay
            src={downloadUrl}
          />
        </div>

        <div className="preview-actions">
          <a
            href={downloadUrl}
            download
            className="btn btn-primary btn-download"
            id="download-btn"
          >
            Download MP4
          </a>
          <button
            className="btn btn-secondary"
            onClick={onReset}
            id="new-video-btn"
          >
            New Video
          </button>
        </div>
      </div>
    </div>
  );
}
