import { useState, useRef, useCallback } from 'react';

/**
 * Custom hook to manage the pipeline lifecycle via SSE.
 * Returns state and controls for the prompt-to-video flow.
 */
export function usePipeline() {
  const [state, setState] = useState({
    phase: 'input', // input | processing | complete | error
    jobId: null,
    stage: 'idle',
    progress: 0,
    message: '',
    scenes: [],
    currentScene: 0,
    totalScenes: 0,
    error: null,
  });

  const eventSourceRef = useRef(null);

  const startPipeline = useCallback(async (prompt) => {
    // Reset state
    setState({
      phase: 'processing',
      jobId: null,
      stage: 'idle',
      progress: 0,
      message: 'Submitting prompt...',
      scenes: [],
      currentScene: 0,
      totalScenes: 0,
      error: null,
    });

    try {
      // Submit prompt
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to start pipeline');
      }

      const { jobId } = await res.json();
      setState((prev) => ({ ...prev, jobId }));

      // Open SSE connection
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }

      const es = new EventSource(`/api/status/${jobId}`);
      eventSourceRef.current = es;

      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          setState((prev) => ({
            ...prev,
            stage: data.stage || prev.stage,
            progress: data.progress ?? prev.progress,
            message: data.message || prev.message,
            scenes: data.scenes || prev.scenes,
            currentScene: data.currentScene || prev.currentScene,
            totalScenes: data.totalScenes || prev.totalScenes,
            error: data.error || null,
            phase:
              data.status === 'completed' ? 'complete' :
              data.status === 'failed' ? 'error' :
              'processing',
          }));

          // Close on terminal states
          if (data.status === 'completed' || data.status === 'failed') {
            es.close();
          }
        } catch (e) {
          console.error('SSE parse error:', e);
        }
      };

      es.onerror = () => {
        // EventSource will auto-reconnect, but if it keeps failing:
        setState((prev) => ({
          ...prev,
          phase: 'error',
          error: 'Lost connection to server. Check if the server is running.',
        }));
        es.close();
      };
    } catch (err) {
      setState((prev) => ({
        ...prev,
        phase: 'error',
        error: err.message,
      }));
    }
  }, []);

  const reset = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setState({
      phase: 'input',
      jobId: null,
      stage: 'idle',
      progress: 0,
      message: '',
      scenes: [],
      currentScene: 0,
      totalScenes: 0,
      error: null,
    });
  }, []);

  return { ...state, startPipeline, reset };
}
