import React, { useState } from 'react';
import { DEFAULT_RENDER_SETTINGS, formatVideoRuntime, getRenderOutput, TRANSITIONS } from '../../../shared/constants.js';
import Icon from './Icon';

const STATUS_LABELS = { running: 'Rendering', completed: 'Ready', failed: 'Failed' };
const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function JobStatus({ status }) {
  return <span className={`job-status job-status--${status}`}>{STATUS_LABELS[status]}</span>;
}

export function JobList({ jobs, compact = false, onCreate }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const matching = jobs.filter((job) =>
    (filter === 'all' || job.status === filter) && job.prompt.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="library-panel panel">
      {!compact && jobs.length > 0 && (
        <div className="library-tools">
          <label className="search-field">
            <Icon name="search" />
            <input type="search" aria-label="Search renders" placeholder="Search briefs…" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <select aria-label="Filter by status" value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="all">All statuses</option>
            <option value="running">Rendering</option>
            <option value="completed">Ready</option>
            <option value="failed">Failed</option>
          </select>
        </div>
      )}
      {(compact || jobs.length > 0) && (
        <div className="job-list-heading" aria-hidden="true"><span>Brief</span><span>Status</span><span>Created</span></div>
      )}
      {matching.length ? (
        <ul className="job-list">
          {matching.map((job) => (
            <li key={job.id}>
              <a className="job-row" href={`#library/${job.id}`}>
                <strong className="job-title">{job.prompt}</strong>
                <JobStatus status={job.status} />
                <time className="job-created" dateTime={job.createdAt}>{dateFormat.format(new Date(job.createdAt))}</time>
                <Icon name="northeast" size={15} />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty-state">
          <div>
            <h3>{jobs.length ? 'No matching renders' : 'No renders yet'}</h3>
            <p>{jobs.length ? 'Try another search or status.' : 'Your videos will appear here after you start a render.'}</p>
          </div>
          {!compact && !jobs.length && <button className="button button--secondary" onClick={onCreate}>Open studio <Icon name="arrow" size={16} /></button>}
        </div>
      )}
    </div>
  );
}

export function RenderProgress({ job, connectionMessage }) {
  const steps = [
    ['decomposing', 'Plan scenes'],
    ['generating_clips', 'Generate clips'],
    ['processing_clips', 'Process clips'],
    ['composing', 'Assemble video'],
  ];
  const stage = steps.findIndex(([key]) => key === job.stage);
  const progress = Math.min(100, Math.max(0, job.progress || 0));

  return (
    <div className="render-progress">
      <div className="progress-note" role="status">
        <span>{connectionMessage || job.message || 'Preparing the render…'}</span>
        <strong>{progress}%</strong>
      </div>
      <progress aria-label="Current stage progress" max="100" value={progress} />
      <ol className="steps" aria-label="Render stages">
        {steps.map(([key, label], index) => (
          <li key={key} className={index <= stage ? 'step-active' : ''} aria-current={index === stage ? 'step' : undefined}>
            <span>{index < stage ? <Icon name="check" size={12} /> : index + 1}</span>
            {label}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function JobDetail({ job, connectionMessage, onReuse }) {
  const [playbackError, setPlaybackError] = useState(false);
  const download = `/api/download/${encodeURIComponent(job.id)}`;
  const settings = job.settings ?? DEFAULT_RENDER_SETTINGS;
  const { width, height, sceneCount, targetDuration } = getRenderOutput(settings);

  return (
    <>
      <a className="text-link back-link" href="#library"><Icon name="back" size={16} /> All renders</a>
      <section className="panel job-detail">
        <div className="panel-heading detail-heading">
          <div><h1>Render details</h1><p>{dateFormat.format(new Date(job.createdAt))}</p></div>
          <JobStatus status={job.status} />
        </div>
        <ul className="render-facts" aria-label="Render settings">
          <li>{settings.aspectRatio} · {width} × {height}</li>
          <li>{sceneCount} scenes</li>
          {targetDuration !== null && <li>{formatVideoRuntime(targetDuration)}</li>}
          <li>{TRANSITIONS[settings.transition].label}</li>
          {settings.clipAudio !== undefined && <li>{settings.clipAudio ? 'Clip audio' : 'Muted'}</li>}
        </ul>
        {job.status === 'completed' && (
          playbackError ? (
            <p className="inline-error" role="alert">The video preview could not load. Try downloading the MP4.</p>
          ) : (
            <video controls playsInline preload="metadata" src={download} aria-label="Rendered video" onError={() => setPlaybackError(true)} />
          )
        )}
        {job.status === 'running' && <RenderProgress job={job} connectionMessage={connectionMessage} />}
        {job.status === 'failed' && <p className="inline-error" role="alert">{job.error || 'This render could not complete.'}</p>}
        <div className="detail-brief"><h2>Creative brief</h2><p>{job.prompt}</p></div>
        {job.scenes?.length > 0 && (
          <details className="scene-details">
            <summary>Scene plan · {job.scenes.length} scenes</summary>
            <ol>{job.scenes.map((scene, index) => <li key={index}>{scene.description}</li>)}</ol>
          </details>
        )}
        <div className="detail-actions">
          <button className="button button--secondary" onClick={() => onReuse(job)}>Reuse brief <Icon name="arrow" size={16} /></button>
          {job.status === 'completed' && <a className="button button--primary" href={download} download><Icon name="download" /> Download MP4</a>}
        </div>
      </section>
    </>
  );
}
