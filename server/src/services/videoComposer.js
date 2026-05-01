import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Compose all processed clips into a final video using Remotion.
 */
export async function composeVideo(clipPaths, scenes, outputPath, onProgress) {
  const remotionEntry = path.resolve(__dirname, '../../../remotion/src/index.jsx');

  if (!fs.existsSync(remotionEntry)) {
    throw new Error(`Remotion entry point not found: ${remotionEntry}`);
  }

  // Ensure all clips exist
  for (const cp of clipPaths) {
    if (!fs.existsSync(cp)) {
      throw new Error(`Clip file missing: ${cp}`);
    }
  }

  console.log('📦 Bundling Remotion project...');
  if (onProgress) onProgress({ phase: 'bundling', progress: 0 });

  const bundleLocation = await bundle({
    entryPoint: remotionEntry,
    onProgress: (pct) => {
      if (onProgress) onProgress({ phase: 'bundling', progress: Math.round(pct * 100) });
    },
  });

  console.log('🎯 Preparing composition props...');

  const clips = clipPaths.map((clipPath, i) => {
    // Use file:// URL to avoid dependency on the server being reachable via HTTP during render
    const fileUrl = pathToFileURL(clipPath).href;

    return {
      src: fileUrl,
      textOverlay: scenes[i]?.textOverlay || '',
      sceneNumber: i + 1,
    };
  });

  const FPS = 30;
  const CLIP_DURATION_FRAMES = 8 * FPS; // 8 seconds per clip
  const TRANSITION_FRAMES = 15; // 0.5s transition overlap
  const totalFrames = (clips.length * CLIP_DURATION_FRAMES) - ((clips.length - 1) * TRANSITION_FRAMES);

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
    composition.width = 1280;
    composition.height = 720;

    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    await renderMedia({
      composition,
      serveUrl: bundleLocation,
      codec: 'h264',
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
  }
}
