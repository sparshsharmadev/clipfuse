import React, { useEffect, useRef, useState } from 'react';
import { DEFAULT_RENDER_SETTINGS, LIMITS } from '../../shared/constants.js';
import HomePage from './components/HomePage';
import Icon from './components/Icon';
import ProviderSettingsPage from './components/ProviderSettingsPage';
import PreviewMonitor, { SAMPLE_BRIEF } from './components/PreviewMonitor';
import { JobDetail, JobList, RenderProgress } from './components/RenderLibrary';
import RenderSettings from './components/RenderSettings';
import { usePipeline } from './hooks/usePipeline';
import './Studio.css';

const EXAMPLES = [
  ['Desert Run', SAMPLE_BRIEF],
  ['Tokyo noir', 'A late-night train crosses Tokyo. Start on rain reflecting neon signs, follow the train through the city, and end on a quiet platform.'],
  ['Alpine sunrise', 'An aerial tour of the Swiss Alps at dawn. Rise out of a misty valley as the sun catches the ridgeline and drifts over a still mountain lake.'],
  ['Product reveal', 'Reveal a sculptural desk lamp in a dark studio. Start with close-ups of brushed metal, then pull back as the lamp lights up the room.'],
];
const SIDEBAR_PREFERENCE = 'clipfuse.sidebar.compact';
const WORKSPACE_PAGES = [
  { route: 'studio', label: 'Studio', icon: 'edit' },
  { route: 'library', label: 'Library', icon: 'folder' },
  { route: 'settings', label: 'Settings', icon: 'settings' },
];

function readRoute() {
  const [page, id] = window.location.hash.slice(1).split('/');
  if (page === 'library') return { page, id };
  return { page: page === 'studio' || page === 'settings' ? page : 'home' };
}

function Sidebar({ page, compact, onToggle }) {
  const toggleLabel = compact ? 'Expand sidebar' : 'Collapse sidebar';

  return (
    <aside className="sidebar">
      <a href={import.meta.env.BASE_URL} className="brand">
        <span className="brand-mark"><Icon name="logo" size={22} /></span>
        <span className="brand-name">Clipfuse</span>
      </a>
      <nav id="workspace-nav" aria-label="Workspace" className="nav">
        <span className="nav-heading" aria-hidden="true">Workspace</span>
        {WORKSPACE_PAGES.map(({ route, label, icon }) => (
          <a key={route} href={`#${route}`} aria-current={page === route ? 'page' : undefined}>
            <Icon name={icon} /><span className="nav-label">{label}</span>
          </a>
        ))}
      </nav>
      <div className="sidebar-footer">
        <span className="sidebar-context">Local workspace</span>
        <button
          className="sidebar-toggle"
          type="button"
          aria-label={toggleLabel}
          aria-controls="workspace-nav"
          aria-expanded={!compact}
          onClick={onToggle}
        >
          <Icon name={compact ? 'expandSidebar' : 'collapseSidebar'} />
          <span className="sidebar-toggle-label" aria-hidden="true">{compact ? 'Expand' : 'Collapse'}</span>
        </button>
      </div>
    </aside>
  );
}

function Composer({ pipeline, briefRef }) {
  const { draft, setDraft, settings, setSettings, generate, isSubmitting, submitError, activeJob } = pipeline;
  const canGenerate = Boolean(draft.trim()) && !isSubmitting && !activeJob;
  const isApple = /Mac|iPhone|iPad/.test(navigator.platform);
  const shortcut = isApple ? '⌘ + Enter' : 'Ctrl + Enter';

  function useExample(event) {
    const example = EXAMPLES.find(([title]) => title === event.target.value);
    if (!example) return;
    setDraft(example[1]);
    briefRef.current?.focus();
  }

  return (
    <form
      className="panel composer"
      onSubmit={(event) => {
        event.preventDefault();
        generate();
      }}
      onKeyDown={(event) => {
        if (!event.nativeEvent.isComposing && event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          if (canGenerate) generate();
        }
      }}
    >
      <div className="editor-head">
        <label htmlFor="brief">Creative brief</label>
        <select className="example-select" aria-label="Use an example" value="" onChange={useExample}>
          <option value="">Use an example</option>
          {EXAMPLES.map(([title]) => <option value={title} key={title}>{title}</option>)}
        </select>
      </div>
      <div className="brief-field">
        <textarea
          id="brief"
          ref={briefRef}
          value={draft}
          maxLength={LIMITS.MAX_PROMPT_LENGTH}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Describe the setting, the action, and how the camera should move."
        />
        <span className="character-count">{draft.length} / {LIMITS.MAX_PROMPT_LENGTH}</span>
      </div>
      <RenderSettings settings={settings} onChange={setSettings} />
      {submitError && (
        <div className="inline-error" role="alert">
          <Icon name="info" size={16} />
          <div>{submitError.message}{submitError.needsProviders && <a className="setup-link" href="#settings">Open Settings</a>}</div>
        </div>
      )}
      <div className="composer-footer">
        <div className="composer-actions">
          <kbd aria-hidden="true">{shortcut}</kbd>
          <button
            className="button button--primary generate-button"
            type="submit"
            disabled={!canGenerate}
            aria-keyshortcuts={isApple ? 'Meta+Enter' : 'Control+Enter'}
          >
            {isSubmitting ? 'Starting…' : activeJob ? 'Rendering…' : 'Generate video'} <Icon name="arrow" size={16} />
          </button>
        </div>
      </div>
    </form>
  );
}

function Studio({ pipeline, briefRef }) {
  const { activeJob } = pipeline;
  const lastCompleted = pipeline.jobs.find((job) => job.status === 'completed');

  function useSample() {
    pipeline.setDraft(SAMPLE_BRIEF);
    briefRef.current?.focus();
  }

  return (
    <>
      <header className="page-heading studio-heading">
        <h1>Video studio</h1>
        {activeJob && <a className="text-link" href={`#library/${activeJob.id}`}>Render in progress <Icon name="arrow" size={15} /></a>}
      </header>
      <div className="studio-grid">
        <PreviewMonitor lastCompleted={lastCompleted} onUseSample={useSample} aspectRatio={pipeline.settings.aspectRatio} />
        <div className="studio-inspector">
          <Composer pipeline={pipeline} briefRef={briefRef} />
          <section className="recent" aria-labelledby="recent-title">
            <div className="section-heading">
              <h2 id="recent-title">Recent renders</h2>
              <a className="text-link" href="#library">Open library <Icon name="arrow" size={16} /></a>
            </div>
            {pipeline.jobs.length ? <JobList jobs={pipeline.jobs.slice(0, 4)} compact /> : <p className="studio-empty">No renders yet</p>}
          </section>
        </div>
      </div>
      {activeJob && (
        <section className="current-render" aria-labelledby="current-render-title">
          <div className="section-heading"><h2 id="current-render-title">Current render</h2><a className="text-link" href={`#library/${activeJob.id}`}>View render <Icon name="arrow" size={15} /></a></div>
          <RenderProgress job={activeJob} connectionMessage={pipeline.connectionMessage} />
        </section>
      )}
    </>
  );
}

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [sidebarCompact, setSidebarCompact] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_PREFERENCE) === 'true';
    } catch {
      return false;
    }
  });
  const pipeline = usePipeline();
  const briefRef = useRef(null);
  const focusOnStudio = useRef(false);
  const job = route.id && pipeline.jobs.find((record) => record.id === route.id);

  useEffect(() => {
    const handleHashChange = () => setRoute(readRoute());
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_PREFERENCE, String(sidebarCompact));
    } catch {
      // Keep the current workspace usable when local storage is unavailable.
    }
  }, [sidebarCompact]);

  useEffect(() => {
    const pageTitle = { studio: 'Studio', library: 'Library', settings: 'Settings' }[route.page];
    document.title = pageTitle ? `${pageTitle} | Clipfuse` : 'Clipfuse | Text-to-video studio';
    if (route.page !== 'home') window.scrollTo(0, 0);
    if (route.page === 'studio' && focusOnStudio.current) {
      focusOnStudio.current = false;
      briefRef.current?.focus();
    }
  }, [route.page, route.id]);

  function openStudio() {
    if (route.page === 'studio') {
      briefRef.current?.focus();
    } else {
      focusOnStudio.current = true;
      window.location.hash = 'studio';
    }
  }

  function reuseBrief(job) {
    pipeline.setDraft(job.prompt);
    pipeline.setSettings(job.settings ?? DEFAULT_RENDER_SETTINGS);
    openStudio();
  }

  if (route.page === 'home') return <HomePage />;

  return (
    <div className={['workspace', route.page === 'studio' && 'workspace--studio', sidebarCompact && 'workspace--compact'].filter(Boolean).join(' ')}>
      <Sidebar page={route.page} compact={sidebarCompact} onToggle={() => setSidebarCompact((compact) => !compact)} />
      <main className="main-content">
        {route.page === 'studio' ? (
          <Studio pipeline={pipeline} briefRef={briefRef} />
        ) : route.page === 'settings' ? (
          <ProviderSettingsPage onUpdate={pipeline.clearSubmitError} />
        ) : job ? (
          <JobDetail key={job.id} job={job} connectionMessage={pipeline.connectionMessage} onReuse={reuseBrief} />
        ) : (
          <section aria-labelledby="library-title">
            <header className="page-heading">
              <div><h1 id="library-title">Library</h1><p>Find previous renders and their briefs.</p></div>
              <button className="button button--primary" onClick={openStudio}><Icon name="plus" size={16} /> New video</button>
            </header>
            {route.id && <p className="inline-error" role="alert">This render is unavailable in this browser.</p>}
            <JobList jobs={pipeline.jobs} onCreate={openStudio} />
          </section>
        )}
      </main>
    </div>
  );
}
