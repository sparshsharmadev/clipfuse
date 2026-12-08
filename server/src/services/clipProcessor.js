import ffmpeg from 'fluent-ffmpeg';
import ffmpegStatic from 'ffmpeg-static';
import fs from 'fs';
import path from 'path';
import { LIMITS } from '../../../shared/constants.js';

// Point fluent-ffmpeg to the static binary
ffmpeg.setFfmpegPath(ffmpegStatic);

/**
 * Process a single raw clip: re-encode, normalize resolution, trim to target duration.
 */
export function processClip(inputPath, outputPath, {
  duration = LIMITS.CLIP_DURATION_SECONDS,
  width = 1280,
  height = 720,
  fit = 'contain',
  clipAudio = true,
} = {}) {
  return new Promise((resolve, reject) => {
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    if (!fs.existsSync(inputPath)) {
      return reject(new Error(`Input file not found: ${inputPath}`));
    }
    const stats = fs.statSync(inputPath);
    if (stats.size === 0) {
      return reject(new Error(`Input file is empty: ${inputPath}`));
    }

    const resizeFilter = fit === 'cover'
      ? `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1`
      : `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black,setsar=1`;
    const videoFilter = `${resizeFilter},fps=${LIMITS.FPS},tpad=stop_mode=clone:stop_duration=${duration}`;
    const audioOptions = clipAudio ? [
      '-map 0:a:0?',
      '-c:a aac',
      '-ac 2',
      '-b:a 160k',
      '-af aresample=48000:async=1:first_pts=0,apad',
    ] : ['-an'];

    ffmpeg(inputPath)
      .outputOptions([
        '-map 0:V:0',
        '-c:v libx264',
        '-preset fast',
        '-crf 23',
        '-pix_fmt yuv420p',
        `-t ${duration}`,
        `-vf ${videoFilter}`,
        ...audioOptions,
        '-movflags +faststart',
      ])
      .output(outputPath)
      .on('start', (cmd) => {
        console.log(`🔧 Processing: ${path.basename(inputPath)}`);
      })
      .on('end', () => {
        console.log(`✅ Processed → ${path.basename(outputPath)}`);
        resolve(outputPath);
      })
      .on('error', (err) => {
        console.error(`❌ FFmpeg error on ${path.basename(inputPath)}:`, err.message);
        reject(err);
      })
      .run();
  });
}

/**
 * Process all raw clips in parallel (limited concurrency).
 */
export async function processAllClips(rawClipPaths, processedDir, onProgress, options) {
  if (!fs.existsSync(processedDir)) fs.mkdirSync(processedDir, { recursive: true });

  const processedPaths = [];
  const CONCURRENCY = 3;

  for (let i = 0; i < rawClipPaths.length; i += CONCURRENCY) {
    const batch = rawClipPaths.slice(i, i + CONCURRENCY);

    const results = await Promise.all(
      batch.map((rawPath, batchIdx) => {
        const num = String(i + batchIdx + 1).padStart(2, '0');
        const outPath = path.join(processedDir, `scene_${num}.mp4`);
        return processClip(rawPath, outPath, options);
      })
    );

    processedPaths.push(...results);

    if (onProgress) {
      onProgress({
        processed: processedPaths.length,
        total: rawClipPaths.length,
      });
    }
  }

  console.log(`\n✅ All ${processedPaths.length} clips processed`);
  return processedPaths;
}
