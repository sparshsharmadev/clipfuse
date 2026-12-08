import { Router } from 'express';
import fs from 'fs';
import { validate as isUuid } from 'uuid';
import { jobStore } from '../utils/jobStore.js';
import { getRenderedVideoPath, runPipeline } from '../pipeline/orchestrator.js';
import { requestWan2gp } from '../services/videoGenerator.js';
import { providerSettingsRouter, resolveProviders } from './providerSettings.js';
import { DEFAULT_RENDER_SETTINGS, isRenderSettings, LIMITS } from '../../../shared/constants.js';

export const pipelineRouter = Router();
pipelineRouter.use('/settings/providers', providerSettingsRouter);

/**
 * POST /api/generate
 * Submit a prompt to kick off the full pipeline.
 */
pipelineRouter.post('/generate', (req, res) => {
  const { prompt, settings = DEFAULT_RENDER_SETTINGS } = req.body ?? {};

  if (typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'Describe your video before generating.' });
  }

  if (prompt.length > LIMITS.MAX_PROMPT_LENGTH) {
    return res.status(400).json({ error: `Use ${LIMITS.MAX_PROMPT_LENGTH} characters or fewer.` });
  }

  if (!isRenderSettings(settings)) {
    return res.status(400).json({ error: 'Choose a supported runtime, aspect ratio, scene count, transition, and audio setting.' });
  }

  const providers = resolveProviders(req);
  if (!providers.gemini.apiKey || !providers.wan2gp.url) {
    return res.status(503).json({
      error: 'Add a Gemini key and Wan2GP endpoint to start a render.',
      code: 'PROVIDERS_NOT_CONFIGURED',
    });
  }

  const {
    aspectRatio,
    sceneCount = DEFAULT_RENDER_SETTINGS.sceneCount,
    transition,
    clipAudio = DEFAULT_RENDER_SETTINGS.clipAudio,
    targetDuration = null,
  } = settings;
  const job = jobStore.createJob(prompt.trim(), { aspectRatio, sceneCount, transition, clipAudio, targetDuration });
  console.log(`\n🚀 New pipeline job: ${job.id}`);

  // Kick off pipeline in background (don't await)
  runPipeline(job.id, providers).catch((err) => {
    console.error('Pipeline crashed:', err);
  });

  res.json({ jobId: job.id, status: job.status });
});

/**
 * GET /api/status/:jobId
 * SSE endpoint — streams real-time pipeline progress.
 */
pipelineRouter.get('/status/:jobId', (req, res) => {
  const { jobId } = req.params;
  const job = jobStore.getJob(jobId);

  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  // Set up SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });

  // Send current state immediately
  const initialEvent = `data: ${JSON.stringify(job)}\n\n`;
  if (job.status === 'completed' || job.status === 'failed') {
    res.end(initialEvent);
    return;
  }
  res.write(initialEvent);

  // Listen for updates
  const onUpdate = (updatedJob) => {
    res.write(`data: ${JSON.stringify(updatedJob)}\n\n`);

    // Close connection when terminal state reached
    if (updatedJob.status === 'completed' || updatedJob.status === 'failed') {
      setTimeout(() => res.end(), 500);
    }
  };

  jobStore.on(`job:${jobId}`, onUpdate);
  const heartbeat = setInterval(() => res.write(': keepalive\n\n'), 15_000);

  // Clean up on client disconnect
  res.on('close', () => {
    clearInterval(heartbeat);
    jobStore.off(`job:${jobId}`, onUpdate);
  });
});

/**
 * GET /api/download/:jobId
 * Download the final MP4 for a completed job.
 */
pipelineRouter.get('/download/:jobId', (req, res) => {
  const { jobId } = req.params;
  if (!isUuid(jobId)) {
    return res.status(404).json({ error: 'Job not found' });
  }

  const job = jobStore.getJob(jobId);
  if (job && (job.status !== 'completed' || !job.outputPath)) {
    return res.status(400).json({ error: 'Video is not ready yet' });
  }

  const outputPath = job?.outputPath ?? getRenderedVideoPath(jobId);
  if (!fs.existsSync(outputPath)) {
    return res.status(404).json({ error: 'Video file not found on disk' });
  }

  const filename = `clipfuse-${jobId.substring(0, 8)}.mp4`;
  res.download(outputPath, filename);
});

/**
 * GET /api/health
 * Quick health check.
 */
pipelineRouter.get('/health', async (req, res) => {
  const providers = resolveProviders(req);
  try {
    const wan2gpHealth = await requestWan2gp('/health', {}, 5_000, providers.wan2gp);
    const wan2gpData = await wan2gpHealth.json();

    res.json({
      status: 'ok',
      wan2gp: wan2gpData,
      geminiKeyPresent: Boolean(providers.gemini.apiKey),
    });
  } catch (error) {
    res.json({
      status: 'degraded',
      error: error.message,
      geminiKeyPresent: Boolean(providers.gemini.apiKey),
    });
  }
});
