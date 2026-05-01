import fs from 'fs';
import path from 'path';
import { withRetry } from '../utils/retry.js';

const GPU_CONCURRENCY = 3;

/**
 * Make an authenticated request to the Wan2GP API.
 */
async function apiRequest(endpoint, options = {}) {
  const API_URL = process.env.WAN2GP_API_URL || 'http://69.197.178.2:8000';
  const API_KEY = process.env.WAN2GP_API_KEY;
  const url = `${API_URL}${endpoint}`;
  const headers = { 'X-API-Key': API_KEY, ...options.headers };
  const response = await fetch(url, { ...options, headers });
  
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Wan2GP API error (${response.status}) on ${endpoint}: ${text}`);
  }
  
  return response;
}

/**
 * Submit a video generation job to Wan2GP.
 */
async function submitJob(prompt, resolution = '1280x720') {
  const MODEL = process.env.WAN2GP_MODEL || 'ltx23_distilled_q6';
  const body = {
    prompt,
    resolution,
    model: MODEL,
    video_length: 193, // ~8 seconds at 24fps
    seed: -1,
    steps: -1,
  };

  const response = await apiRequest('/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  return response.json();
}

/**
 * Poll a job until completion or failure.
 * Includes internal retries for status checks to avoid failing on transient network issues.
 */
async function pollStatus(jobId, onProgress) {
  const MAX_WAIT = 15 * 60 * 1000; // 15 min
  const POLL_INTERVAL = 3000;
  const startTime = Date.now();

  while (Date.now() - startTime < MAX_WAIT) {
    try {
      const response = await apiRequest(`/status/${jobId}`);
      const status = await response.json();

      if (onProgress) onProgress(status);

      if (status.status === 'completed') return status;

      if (status.status === 'error' || status.status === 'failed') {
        throw new Error(`Video generation failed: ${status.error || 'Unknown error'}`);
      }
    } catch (err) {
      // If it's a "Video generation failed" error from the API, we should actually stop and throw
      if (err.message.includes('Video generation failed')) throw err;
      
      // Otherwise it might be a network error, log and continue polling
      console.warn(`⚠️  Status check failed for ${jobId}: ${err.message}. Retrying...`);
    }

    await new Promise(r => setTimeout(r, POLL_INTERVAL));
  }

  throw new Error('Video generation timed out after 15 minutes');
}

/**
 * Download a completed clip to disk.
 */
async function downloadClip(jobId, outputPath) {
  const response = await apiRequest(`/download/${jobId}`);
  const buffer = Buffer.from(await response.arrayBuffer());

  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  fs.writeFileSync(outputPath, buffer);
  console.log(`📥 Downloaded clip → ${path.basename(outputPath)}`);
  return outputPath;
}

/**
 * Generate a single video clip for a scene description.
 */
export async function generateClip(scene, outputDir, onProgress) {
  const num = String(scene.sceneNumber).padStart(2, '0');
  const clipPath = path.join(outputDir, `scene_${num}_raw.mp4`);

  return withRetry(async (attempt) => {
    console.log(`🎬 Generating scene ${scene.sceneNumber} (attempt ${attempt})...`);

    const prompt = [
      scene.description,
      `Style: ${scene.visualStyle}`,
      `Camera: ${scene.cameraMovement}`,
      'Cinematic quality, professional video, 4K detail',
    ].join('. ');

    const job = await submitJob(prompt);
    console.log(`   → Job ${job.job_id} queued (position: ${job.queue_position})`);

    await pollStatus(job.job_id, (status) => {
      if (onProgress) onProgress({ sceneNumber: scene.sceneNumber, jobId: job.job_id, status: status.status });
    });

    await downloadClip(job.job_id, clipPath);
    return clipPath;
  }, { maxAttempts: 3, label: `Scene ${scene.sceneNumber} generation` });
}

/**
 * Generate clips for all scenes with GPU-parallel batching.
 */
export async function generateAllClips(scenes, outputDir, onProgress) {
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const clipPaths = [];

  // Process in batches of GPU_CONCURRENCY (3 GPUs)
  for (let i = 0; i < scenes.length; i += GPU_CONCURRENCY) {
    const batch = scenes.slice(i, i + GPU_CONCURRENCY);
    console.log(`\n🔄 Batch ${Math.floor(i / GPU_CONCURRENCY) + 1}: scenes ${i + 1}-${Math.min(i + GPU_CONCURRENCY, scenes.length)}`);

    const batchResults = await Promise.all(
      batch.map((scene) =>
        generateClip(scene, outputDir, (progress) => {
          if (onProgress) {
            onProgress({
              ...progress,
              completedScenes: clipPaths.length,
              totalScenes: scenes.length,
            });
          }
        })
      )
    );

    clipPaths.push(...batchResults);

    if (onProgress) {
      onProgress({
        completedScenes: clipPaths.length,
        totalScenes: scenes.length,
        status: clipPaths.length === scenes.length ? 'all_complete' : 'batch_complete',
      });
    }
  }

  console.log(`\n✅ All ${clipPaths.length} clips generated`);
  return clipPaths;
}
