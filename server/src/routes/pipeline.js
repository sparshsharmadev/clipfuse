import { Router } from 'express';
import path from 'path';
import fs from 'fs';
import { jobStore } from '../utils/jobStore.js';
import { runPipeline } from '../pipeline/orchestrator.js';

export const pipelineRouter = Router();

/**
 * POST /api/generate
 * Submit a prompt to kick off the full pipeline.
 */
pipelineRouter.post('/generate', (req, res) => {
  const { prompt } = req.body;

  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  if (prompt.length > 500) {
    return res.status(400).json({ error: 'Prompt must be 500 characters or fewer' });
  }

  const job = jobStore.createJob(prompt.trim());
  console.log(`\n🚀 New pipeline job: ${job.id}`);
  console.log(`   Prompt: "${prompt.substring(0, 80)}..."`);

  // Kick off pipeline in background (don't await)
  runPipeline(job.id).catch((err) => {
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
    'Access-Control-Allow-Origin': '*',
  });

  // Send current state immediately
  res.write(`data: ${JSON.stringify(job)}\n\n`);

  // Listen for updates
  const onUpdate = (updatedJob) => {
    res.write(`data: ${JSON.stringify(updatedJob)}\n\n`);

    // Close connection when terminal state reached
    if (updatedJob.status === 'completed' || updatedJob.status === 'failed') {
      setTimeout(() => res.end(), 500);
    }
  };

  jobStore.on(`job:${jobId}`, onUpdate);

  // Clean up on client disconnect
  req.on('close', () => {
    jobStore.off(`job:${jobId}`, onUpdate);
  });
});

/**
 * GET /api/download/:jobId
 * Download the final MP4 for a completed job.
 */
pipelineRouter.get('/download/:jobId', (req, res) => {
  const { jobId } = req.params;
  const job = jobStore.getJob(jobId);

  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  if (job.status !== 'completed' || !job.outputPath) {
    return res.status(400).json({ error: 'Video is not ready yet' });
  }

  if (!fs.existsSync(job.outputPath)) {
    return res.status(404).json({ error: 'Video file not found on disk' });
  }

  const filename = `ai-video-${jobId.substring(0, 8)}.mp4`;
  res.download(job.outputPath, filename);
});

/**
 * GET /api/health
 * Quick health check.
 */
pipelineRouter.get('/health', async (req, res) => {
  try {
    const wan2gpHealth = await fetch(`${process.env.WAN2GP_API_URL}/health`, {
      headers: { 'X-API-Key': process.env.WAN2GP_API_KEY },
    });
    const wan2gpData = await wan2gpHealth.json();

    res.json({
      status: 'ok',
      wan2gp: wan2gpData,
      geminiKeyPresent: !!process.env.GEMINI_API_KEY,
    });
  } catch (error) {
    res.json({
      status: 'degraded',
      error: error.message,
      geminiKeyPresent: !!process.env.GEMINI_API_KEY,
    });
  }
});
