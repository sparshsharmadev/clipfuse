import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import { DEFAULT_RENDER_SETTINGS } from '../../../shared/constants.js';

class JobStore extends EventEmitter {
  constructor() {
    super();
    this.jobs = new Map();
    this.setMaxListeners(100);
  }

  createJob(prompt, settings = DEFAULT_RENDER_SETTINGS) {
    const id = uuidv4();
    const job = {
      id,
      prompt,
      settings: { ...settings },
      status: 'queued',
      stage: 'idle',
      progress: 0,
      message: '',
      scenes: [],
      currentScene: 0,
      totalScenes: 0,
      error: null,
      outputPath: null,
      createdAt: new Date().toISOString(),
    };
    this.jobs.set(id, job);
    return job;
  }

  updateJob(id, updates) {
    const job = this.jobs.get(id);
    if (!job) return null;
    Object.assign(job, updates);
    this.emit(`job:${id}`, { ...job });
    return job;
  }

  getJob(id) {
    return this.jobs.get(id) || null;
  }
}

export const jobStore = new JobStore();
