import { useEffect, useRef, useState } from 'react';
import { DEFAULT_RENDER_SETTINGS, isRenderSettings } from '../../../shared/constants.js';

const STORAGE_KEY = 'clipfuse.workspace.v1';
const EMPTY_WORKSPACE = { draft: '', jobs: [], settings: { ...DEFAULT_RENDER_SETTINGS, targetDuration: 150 } };

function readWorkspace() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (typeof saved?.draft === 'string' && Array.isArray(saved.jobs)) {
      return { ...saved, settings: isRenderSettings(saved.settings) ? saved.settings : DEFAULT_RENDER_SETTINGS };
    }
  } catch {
    // A blocked storage origin can still use the studio in memory.
  }
  return EMPTY_WORKSPACE;
}

export function usePipeline() {
  const [workspace, setWorkspace] = useState(readWorkspace);
  const [isSubmitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [connectionMessage, setConnectionMessage] = useState('');
  const submission = useRef(false);
  const activeJob = workspace.jobs.find((job) => job.status === 'running');
  const activeId = activeJob?.id;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Keep the current workspace usable if local storage is unavailable.
    }
  }, [workspace]);

  useEffect(() => {
    if (!activeId) return;

    const updateJob = (updates) => {
      setWorkspace((current) => ({
        ...current,
        jobs: current.jobs.map((job) => job.id === activeId ? { ...job, ...updates } : job),
      }));
    };

    const events = new EventSource(`/api/status/${encodeURIComponent(activeId)}`);
    events.onopen = () => setConnectionMessage('');
    events.onmessage = (event) => {
      let data;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }
      const finished = data.status === 'completed' || data.status === 'failed';
      updateJob({
        status: finished ? data.status : 'running',
        stage: data.stage,
        progress: data.progress,
        message: data.message,
        scenes: data.scenes,
        error: data.error,
      });
      if (finished) events.close();
    };
    events.onerror = () => {
      if (events.readyState === EventSource.CLOSED) {
        updateJob({
          status: 'failed',
          error: 'The server could not find this render. You can start again from its brief.',
        });
        setConnectionMessage('');
      } else {
        setConnectionMessage('Reconnecting to the render…');
      }
    };
    return () => events.close();
  }, [activeId]);

  function setDraft(draft) {
    setSubmitError(null);
    setWorkspace((current) => ({ ...current, draft }));
  }

  function setSettings(settings) {
    setSubmitError(null);
    setWorkspace((current) => ({ ...current, settings }));
  }

  async function generate() {
    const prompt = workspace.draft.trim();
    const { settings } = workspace;
    if (!prompt || submission.current || activeId) return;
    submission.current = true;
    setSubmitting(true);
    setSubmitError(null);
    setConnectionMessage('');

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, settings }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.jobId) {
        setSubmitError({
          message: data?.error || 'Could not start the render. Try again in a moment.',
          needsProviders: data?.code === 'PROVIDERS_NOT_CONFIGURED',
        });
        return;
      }

      setWorkspace((current) => ({
        ...current,
        jobs: [{
          id: data.jobId,
          prompt,
          settings,
          status: 'running',
          stage: 'decomposing',
          progress: 0,
          message: 'Planning your scenes…',
          scenes: [],
          createdAt: new Date().toISOString(),
        }, ...current.jobs],
      }));
    } catch {
      setSubmitError({ message: 'Could not connect to the server. Your brief is saved.' });
    } finally {
      submission.current = false;
      setSubmitting(false);
    }
  }

  return {
    draft: workspace.draft,
    settings: workspace.settings,
    jobs: workspace.jobs,
    activeJob,
    connectionMessage,
    isSubmitting,
    submitError,
    clearSubmitError: () => setSubmitError(null),
    setDraft,
    setSettings,
    generate,
  };
}
