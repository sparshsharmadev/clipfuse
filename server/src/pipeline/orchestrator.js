import path from 'path';
import { rename, rm } from 'node:fs/promises';
import { fileURLToPath } from 'url';
import { jobStore } from '../utils/jobStore.js';
import { decomposePrompt } from '../services/sceneDecomposer.js';
import { getServerProviders } from '../services/providerConfig.js';
import { generateAllClips } from '../services/videoGenerator.js';
import { processAllClips } from '../services/clipProcessor.js';
import { composeVideo } from '../services/videoComposer.js';
import { DEFAULT_RENDER_SETTINGS, getRenderOutput } from '../../../shared/constants.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_BASE = path.resolve(__dirname, '../../output');

export function getRenderedVideoPath(jobId) {
  return path.join(OUTPUT_BASE, jobId, 'final.mp4');
}

/**
 * Run the full pipeline for a given job.
 * Updates job state at each stage so SSE clients receive live progress.
 */
export async function runPipeline(jobId, providers = getServerProviders()) {
  const job = jobStore.getJob(jobId);
  if (!job) throw new Error(`Job ${jobId} not found`);

  const jobDir = path.join(OUTPUT_BASE, jobId);
  const rawDir = path.join(jobDir, 'raw');
  const processedDir = path.join(jobDir, 'processed');
  const stagedPath = path.join(jobDir, 'rendering.mp4');
  const finalPath = getRenderedVideoPath(jobId);
  const settings = job.settings ?? DEFAULT_RENDER_SETTINGS;
  const output = getRenderOutput(settings);

  try {
    // ── Stage 1: Scene Decomposition ──
    jobStore.updateJob(jobId, {
      status: 'running',
      stage: 'decomposing',
      progress: 0,
      message: 'Analyzing your prompt and writing scene descriptions...',
    });

    const scenes = await decomposePrompt(job.prompt, output.sceneCount, settings.aspectRatio, providers.gemini);

    jobStore.updateJob(jobId, {
      scenes,
      totalScenes: scenes.length,
      progress: 100,
      message: `Created ${scenes.length} scene descriptions`,
    });

    // ── Stage 2: Video Clip Generation ──
    jobStore.updateJob(jobId, {
      stage: 'generating_clips',
      progress: 0,
      message: `Generating ${scenes.length} video clips...`,
    });

    const rawClipPaths = await generateAllClips(scenes, rawDir, (progress) => {
      const pct = Math.round(((progress.completedScenes || 0) / scenes.length) * 100);
      jobStore.updateJob(jobId, {
        progress: pct,
        currentScene: progress.sceneNumber || progress.completedScenes || 0,
        message: progress.status === 'all_complete'
          ? `All ${scenes.length} clips generated!`
          : `${progress.completedScenes ?? 0} of ${scenes.length} clips generated`,
      });
    }, providers.wan2gp);

    // ── Stage 3: FFmpeg Processing ──
    jobStore.updateJob(jobId, {
      stage: 'processing_clips',
      progress: 0,
      message: 'Normalizing clips (resolution, framerate, codec)...',
    });

    const processedPaths = await processAllClips(rawClipPaths, processedDir, (progress) => {
      const pct = Math.round((progress.processed / progress.total) * 100);
      jobStore.updateJob(jobId, {
        progress: pct,
        message: `Processing clip ${progress.processed} of ${progress.total}...`,
      });
    }, { ...output, fit: settings.aspectRatio === '16:9' ? 'contain' : 'cover' });

    // ── Stage 4: Remotion Composition ──
    jobStore.updateJob(jobId, {
      stage: 'composing',
      progress: 0,
      message: 'Assembling the final video...',
    });

    await composeVideo(processedPaths, scenes, stagedPath, (progress) => {
      jobStore.updateJob(jobId, {
        progress: progress.progress,
        message: progress.phase === 'bundling'
          ? `Preparing composition engine... ${progress.progress}%`
          : `Rendering final video... ${progress.progress}%`,
      });
    }, output);
    await rename(stagedPath, finalPath);

    // ── Complete ──
    jobStore.updateJob(jobId, {
      status: 'completed',
      stage: 'complete',
      progress: 100,
      message: 'Your video is ready!',
      outputPath: finalPath,
    });

    console.log(`\n🎉 Pipeline complete for job ${jobId}`);

  } catch (error) {
    console.error(`\n❌ Pipeline failed for job ${jobId}:`, error.message);
    jobStore.updateJob(jobId, {
      status: 'failed',
      stage: 'error',
      error: 'Video generation failed. Your prompt is ready to edit or try again.',
    });
  } finally {
    await rm(stagedPath, { force: true }).catch((error) => {
      console.warn('Could not remove staging video:', error.message);
    });
  }
}
