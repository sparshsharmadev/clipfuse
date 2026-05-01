import path from 'path';
import { fileURLToPath } from 'url';
import { jobStore } from '../utils/jobStore.js';
import { decomposePrompt } from '../services/sceneDecomposer.js';
import { generateAllClips } from '../services/videoGenerator.js';
import { processAllClips } from '../services/clipProcessor.js';
import { composeVideo } from '../services/videoComposer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_BASE = path.resolve(__dirname, '../../output');

/**
 * Run the full pipeline for a given job.
 * Updates job state at each stage so SSE clients receive live progress.
 */
export async function runPipeline(jobId) {
  const job = jobStore.getJob(jobId);
  if (!job) throw new Error(`Job ${jobId} not found`);

  const jobDir = path.join(OUTPUT_BASE, jobId);
  const rawDir = path.join(jobDir, 'raw');
  const processedDir = path.join(jobDir, 'processed');
  const finalPath = path.join(jobDir, 'final.mp4');

  try {
    // ── Stage 1: Scene Decomposition ──
    jobStore.updateJob(jobId, {
      status: 'running',
      stage: 'decomposing',
      progress: 0,
      message: 'Analyzing your prompt and writing scene descriptions...',
    });

    const scenes = await decomposePrompt(job.prompt, 4);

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
      message: `Generating ${scenes.length} video clips across 3 GPUs...`,
    });

    const rawClipPaths = await generateAllClips(scenes, rawDir, (progress) => {
      const pct = Math.round(((progress.completedScenes || 0) / scenes.length) * 100);
      jobStore.updateJob(jobId, {
        progress: pct,
        currentScene: progress.sceneNumber || progress.completedScenes || 0,
        message: progress.status === 'all_complete'
          ? `All ${scenes.length} clips generated!`
          : `Generating clip ${progress.completedScenes || 0 + 1} of ${scenes.length}...`,
      });
    });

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
    });

    // ── Stage 4: Remotion Composition ──
    jobStore.updateJob(jobId, {
      stage: 'composing',
      progress: 0,
      message: 'Stitching clips with transitions and text overlays...',
    });

    await composeVideo(processedPaths, scenes, finalPath, (progress) => {
      jobStore.updateJob(jobId, {
        progress: progress.progress,
        message: progress.phase === 'bundling'
          ? `Preparing composition engine... ${progress.progress}%`
          : `Rendering final video... ${progress.progress}%`,
      });
    });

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
      error: error.message,
      message: `Pipeline failed: ${error.message}`,
    });
  }
}
