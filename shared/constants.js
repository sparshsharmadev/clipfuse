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
  MIN_SCENES: 10,
  MAX_SCENES: 15,
  TARGET_SCENES: 12,
  CLIP_DURATION_SECONDS: 8,
  MIN_VIDEO_DURATION_SECONDS: 90,
  MAX_VIDEO_DURATION_SECONDS: 180,
  MAX_RETRY_ATTEMPTS: 3,
  TRANSITION_DURATION_FRAMES: 15,
  FPS: 30,
};
