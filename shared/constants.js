export const PIPELINE_STAGES = {
  IDLE: 'idle',
  DECOMPOSING: 'decomposing',
  GENERATING_CLIPS: 'generating_clips',
  PROCESSING_CLIPS: 'processing_clips',
  COMPOSING: 'composing',
  COMPLETE: 'complete',
  ERROR: 'error',
};

export const STAGE_LABELS = {
  idle: 'Waiting to start',
  decomposing: 'Analyzing prompt & writing scenes',
  generating_clips: 'Generating video clips',
  processing_clips: 'Processing & normalizing clips',
  composing: 'Composing final video',
  complete: 'Video ready!',
  error: 'Pipeline failed',
};

export const LIMITS = {
  MAX_PROMPT_LENGTH: 500,
  SCENE_COUNT: 4,
  CLIP_DURATION_SECONDS: 8,
  MAX_RETRY_ATTEMPTS: 3,
  TRANSITION_DURATION_FRAMES: 15,
  FPS: 30,
};

export const ASPECT_RATIOS = {
  '16:9': { label: 'Landscape', width: 1280, height: 720 },
  '9:16': { label: 'Portrait', width: 720, height: 1280 },
  '1:1': { label: 'Square', width: 720, height: 720 },
};

export const SCENE_COUNTS = [3, 4, 6];
export const TARGET_DURATIONS = [150, 180];
export const TRANSITIONS = {
  dissolve: { label: 'Dissolve', frames: LIMITS.TRANSITION_DURATION_FRAMES },
  cut: { label: 'Hard cut', frames: 0 },
};

export const DEFAULT_RENDER_SETTINGS = {
  aspectRatio: '16:9',
  sceneCount: LIMITS.SCENE_COUNT,
  transition: 'dissolve',
  clipAudio: true,
  targetDuration: null,
};

export function formatVideoRuntime(seconds) {
  if (seconds < 60) return `${seconds} s`;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function isRenderSettings(settings) {
  return Boolean(
    settings &&
    typeof settings.aspectRatio === 'string' &&
    Object.hasOwn(ASPECT_RATIOS, settings.aspectRatio) &&
    (SCENE_COUNTS.includes(settings.sceneCount) ||
      (settings.sceneCount === undefined && TARGET_DURATIONS.includes(settings.targetDuration))) &&
    typeof settings.transition === 'string' &&
    Object.hasOwn(TRANSITIONS, settings.transition) &&
    (settings.clipAudio === undefined || typeof settings.clipAudio === 'boolean') &&
    (settings.targetDuration == null || TARGET_DURATIONS.includes(settings.targetDuration))
  );
}

export function getRenderOutput(settings = DEFAULT_RENDER_SETTINGS) {
  const { aspectRatio, transition, clipAudio = DEFAULT_RENDER_SETTINGS.clipAudio, targetDuration = null } = settings;
  const { width, height } = ASPECT_RATIOS[aspectRatio];
  const transitionFrames = TRANSITIONS[transition].frames;
  const clipFrames = LIMITS.CLIP_DURATION_SECONDS * LIMITS.FPS;
  const sceneFrames = clipFrames - transitionFrames;
  const sceneCount = targetDuration === null
    ? settings.sceneCount
    : Math.ceil((targetDuration * LIMITS.FPS - transitionFrames) / sceneFrames);
  const seconds = targetDuration ?? (sceneCount * sceneFrames + transitionFrames) / LIMITS.FPS;

  return { width, height, seconds, sceneCount, transitionFrames, clipAudio, targetDuration, sceneInterval: sceneFrames / LIMITS.FPS };
}
