import fs from 'fs';
import path from 'path';
import { withRetry } from '../utils/retry.js';
import { getServerProviders } from './providerConfig.js';

/**
 * Make an authenticated request to the Wan2GP API.
 */
export async function requestWan2gp(endpoint, options = {}, timeoutMs = 20_000, provider = getServerProviders().wan2gp) {
  if (!provider.url) throw new Error('A Wan2GP endpoint is required');
  const url = `${provider.url}${endpoint}`;
  const headers = { ...options.headers };
  if (provider.apiKey) headers['X-API-Key'] = provider.apiKey;
  const response = await fetch(url, { ...options, headers, redirect: 'error', signal: AbortSignal.timeout(timeoutMs) });
  
  if (!response.ok) {
    throw new Error(`Wan2GP API error (${response.status}) on ${endpoint}`);
  }
  
  return response;
}

/**
 * Submit a video generation job to Wan2GP.
 */
async function submitJob(prompt, provider) {
  const body = {
    prompt,
    resolution: '1280x720',
    model: provider.model,
    video_length: 193, // ~8 seconds at 24fps
    seed: -1,
    steps: -1,
  };

  const response = await requestWan2gp('/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }, 20_000, provider);

  return response.json();
}

/**
 * Poll a job until completion or failure.
 * Includes internal retries for status checks to avoid failing on transient network issues.
 */
async function pollStatus(jobId, onProgress, provider) {
  const MAX_WAIT = 15 * 60 * 1000; // 15 min
  const POLL_INTERVAL = 3000;
  const startTime = Date.now();

  while (Date.now() - startTime < MAX_WAIT) {
    try {
      const response = await requestWan2gp(`/status/${encodeURIComponent(jobId)}`, {}, 20_000, provider);
      const status = await response.json();

      if (onProgress) onProgress(status);

      if (status.status === 'completed') return status;

      if (status.status === 'error' || status.status === 'failed') {
        throw new Error('Video generation failed on Wan2GP');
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
async function downloadClip(jobId, outputPath, provider) {
  const response = await requestWan2gp(`/download/${encodeURIComponent(jobId)}`, {}, 120_000, provider);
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
export async function generateClip(scene, outputDir, onProgress, provider = getServerProviders().wan2gp) {
  const num = String(scene.sceneNumber).padStart(2, '0');
  const clipPath = path.join(outputDir, `scene_${num}_raw.mp4`);

  const prompt = [
    scene.continuity && `Continuity: ${scene.continuity}`,
    scene.description,
    scene.visualStyle && `Visual style: ${scene.visualStyle}`,
    scene.cameraMovement && `Camera: ${scene.cameraMovement}`,
    scene.audioDirection && `Sound: ${scene.audioDirection}`,
    'A single continuous shot. Leave titles and captions for post-production.',
  ].filter(Boolean).join('\n');

  // A timed-out submission may already be running. Retry only when we have a job ID.
  const job = await submitJob(prompt, provider);
  if (typeof job?.job_id !== 'string' || !job.job_id.trim()) {
    throw new Error('Wan2GP accepted the request without returning a job ID');
  }

  await pollStatus(job.job_id, (status) => {
    if (onProgress) onProgress({ sceneNumber: scene.sceneNumber, status: status.status });
  }, provider);

  return withRetry(() => downloadClip(job.job_id, clipPath, provider), {
    label: `Scene ${scene.sceneNumber} download`,
  });
}

/**
 * Generate clips in batches sized for the configured GPU endpoint.
 */
export async function generateAllClips(scenes, outputDir, onProgress, provider = getServerProviders().wan2gp) {
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const clipPaths = [];
  const configured = Number(process.env.WAN2GP_CONCURRENCY);
  const concurrency = Number.isInteger(configured) && configured > 0 ? configured : 1;
  let completedScenes = 0;

  for (let i = 0; i < scenes.length; i += concurrency) {
    const batch = scenes.slice(i, i + concurrency);
    const results = await Promise.allSettled(batch.map(async (scene) => {
      const clipPath = await generateClip(scene, outputDir, (progress) => {
        onProgress?.({ ...progress, completedScenes });
      }, provider);
      completedScenes += 1;
      onProgress?.({
        completedScenes,
        status: completedScenes === scenes.length ? 'all_complete' : 'scene_complete',
      });
      return clipPath;
    }));
    for (const result of results) {
      if (result.status === 'rejected') throw result.reason;
      clipPaths.push(result.value);
    }
  }

  console.log(`\n✅ All ${clipPaths.length} clips generated`);
  return clipPaths;
}
