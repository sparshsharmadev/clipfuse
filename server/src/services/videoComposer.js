import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { getRenderOutput, LIMITS } from '../../../shared/constants.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Compose all processed clips into a final video using Remotion.
 */
export async function composeVideo(clipPaths, scenes, outputPath, onProgress, output = getRenderOutput()) {
  const remotionEntry = path.resolve(__dirname, '../../../remotion/src/index.jsx');
  if (!clipPaths.length) throw new Error('The render requires at least one clip');

  if (!fs.existsSync(remotionEntry)) {
    throw new Error(`Remotion entry point not found: ${remotionEntry}`);
  }

  // Ensure all clips exist
  for (const cp of clipPaths) {
    if (!fs.existsSync(cp)) {
      throw new Error(`Clip file missing: ${cp}`);
    }
  }

  const FPS = LIMITS.FPS;
  const CLIP_DURATION_FRAMES = LIMITS.CLIP_DURATION_SECONDS * FPS;
  const TRANSITION_FRAMES = output.transitionFrames;
  const availableFrames = CLIP_DURATION_FRAMES + (clipPaths.length - 1) * (CLIP_DURATION_FRAMES - TRANSITION_FRAMES);
  const totalFrames = output.targetDuration == null ? availableFrames : Math.round(output.targetDuration * FPS);
  if (totalFrames > availableFrames) throw new Error('The generated clips cannot fill the requested runtime');

  console.log('📦 Bundling Remotion project...');
  if (onProgress) onProgress({ phase: 'bundling', progress: 0 });

  const bundleLocation = await bundle({
    entryPoint: remotionEntry,
    publicDir: path.dirname(clipPaths[0]),
    onProgress: (pct) => {
      if (onProgress) onProgress({ phase: 'bundling', progress: Math.round(pct) });
    },
  });

  console.log('🎯 Preparing composition props...');

  const clips = clipPaths.map((clipPath, i) => ({
    src: path.basename(clipPath),
    textOverlay: scenes[i]?.textOverlay || '',
    sceneNumber: i + 1,
  }));

  const inputProps = {
    clips,
    fps: FPS,
    clipDurationFrames: CLIP_DURATION_FRAMES,
    transitionFrames: TRANSITION_FRAMES,
  };

  console.log(`🎬 Rendering final video (${totalFrames} frames, ~${Math.round(totalFrames / FPS)}s)...`);

  try {
    const composition = await selectComposition({
      serveUrl: bundleLocation,
      id: 'VideoComposition',
      inputProps,
    });

    // Override the duration
    composition.durationInFrames = totalFrames;
    composition.fps = FPS;
    composition.width = output.width;
    composition.height = output.height;

    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    await renderMedia({
      composition,
      serveUrl: bundleLocation,
      codec: 'h264',
      muted: !output.clipAudio,
      outputLocation: outputPath,
      inputProps,
      onProgress: ({ progress }) => {
        const pct = Math.round(progress * 100);
        if (pct % 10 === 0) console.log(`   Render: ${pct}%`);
        if (onProgress) onProgress({ phase: 'rendering', progress: pct });
      },
    });

    console.log(`\n✅ Final video rendered → ${outputPath}`);
    return outputPath;
  } catch (error) {
    console.error('❌ Remotion rendering failed:', error);
    throw new Error(`Remotion error: ${error.message}`);
  } finally {
    await fs.promises.rm(bundleLocation, { recursive: true, force: true }).catch((error) => {
      console.warn('Could not remove temporary Remotion bundle:', error.message);
    });
  }
}
