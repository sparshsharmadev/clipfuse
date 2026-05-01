import React from 'react';
import { usePipeline } from './hooks/usePipeline';
import Header from './components/Header';
import PromptInput from './components/PromptInput';
import PipelineProgress from './components/PipelineProgress';
import VideoPreview from './components/VideoPreview';

export default function App() {
  const pipeline = usePipeline();

  return (
    <div className="app">
      <div className="app-content">
        <Header />

        {pipeline.phase === 'input' && (
          <PromptInput onSubmit={pipeline.startPipeline} />
        )}

        {pipeline.phase === 'processing' && (
          <PipelineProgress
            stage={pipeline.stage}
            progress={pipeline.progress}
            message={pipeline.message}
            currentScene={pipeline.currentScene}
            totalScenes={pipeline.totalScenes}
            scenes={pipeline.scenes}
          />
        )}

        {pipeline.phase === 'complete' && (
          <VideoPreview jobId={pipeline.jobId} onReset={pipeline.reset} />
        )}

        {pipeline.phase === 'error' && (
          <div className="error-card glass-card fade-in">
            <div className="error-icon">!</div>
            <h2>Something went wrong</h2>
            <p className="error-message">{pipeline.error}</p>
            <button className="btn btn-primary" onClick={pipeline.reset}>
              Try Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
