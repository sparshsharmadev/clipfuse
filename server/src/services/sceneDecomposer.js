import { withRetry } from '../utils/retry.js';
import { getServerProviders } from './providerConfig.js';
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

const SYSTEM_PROMPT = `Plan a coherent short video from a creative brief. Each shot is generated independently and has eight seconds of screen time.

Write a compact continuity description with concrete details that must remain stable across the sequence, such as the main subject's appearance, setting, and palette. Plan one readable action and one camera movement per shot. Vary the framing when it helps the story. Start each shot with a clear subject and describe the closing image so the next cut has a natural connection. Preserve changes called for by the brief, such as time passing or a new location.

For longer sequences, develop the action through distinct beats with a clear opening, progression, and ending. Every shot should move the story forward or give the viewer new information.

Use concrete lighting, movement, and composition instead of quality buzzwords. Keep the shots free of baked-in captions and titles. Request an overlay only when the brief calls for on-screen text. If sound is relevant, describe a short, compatible ambience or sound cue. Return JSON only.`;

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Call Gemini API directly via fetch with a timeout.
 */
async function callGemini(userMessage, timeoutMs, { apiKey, model }) {
  if (!apiKey) throw new Error('A Gemini API key is required');
  const url = `${API_BASE}/models/${encodeURIComponent(model)}:generateContent`;

  const body = {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [
      {
        parts: [{ text: userMessage }],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.5,
    },
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: controller.signal,
      redirect: 'error',
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Gemini API error (${response.status})`);
    }

    const data = await response.json();

    if (!data.candidates || !data.candidates[0]?.content?.parts?.[0]?.text) {
      throw new Error('Gemini returned an empty response');
    }

    return data.candidates[0].content.parts[0].text;
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error(`Gemini API request timed out after ${timeoutMs / 1000}s`);
    }
    throw error;
  }
}

/**
 * Decompose a user prompt into structured scene descriptions using Gemini.
 * @param {string} prompt - The user's creative brief
 * @param {number} sceneCount - Number of scenes to generate
 * @param {string} aspectRatio - Aspect ratio of the finished video
 * @param {object} provider - Gemini credentials for this render
 * @returns {Promise<Array>} Array of scene objects
 */
export async function decomposePrompt(prompt, sceneCount, aspectRatio = '16:9', provider = getServerProviders().gemini) {
  const timeoutMs = sceneCount > 6 ? 180_000 : 60_000;
  const framing = aspectRatio === '16:9'
    ? 'Compose for a widescreen frame.'
    : `Keep essential action in the center of each widescreen shot so it reads clearly after cropping to ${aspectRatio}.`;

  return withRetry(async () => {
    const userPrompt = `Creative brief: ${JSON.stringify(prompt)}

${framing}

Return an object with a "continuity" string and a "scenes" array of exactly ${sceneCount} entries in story order. Each entry has "description", "visualStyle", "cameraMovement", "audioDirection", and "textOverlay" strings. Use empty strings for optional fields that do not apply.`;

    const plan = JSON.parse(await callGemini(userPrompt, timeoutMs, provider));
    const continuity = text(plan?.continuity);
    if (!continuity || !Array.isArray(plan.scenes) || plan.scenes.length !== sceneCount) {
      throw new Error(`Expected a continuity description and ${sceneCount} scenes`);
    }
    if (plan.scenes.some((scene) => !text(scene?.description))) {
      throw new Error('Every scene must include a visual description');
    }

    const scenes = plan.scenes.map((scene, i) => ({
      sceneNumber: i + 1,
      continuity,
      description: text(scene.description),
      visualStyle: text(scene.visualStyle),
      cameraMovement: text(scene.cameraMovement),
      audioDirection: text(scene.audioDirection),
      textOverlay: text(scene.textOverlay),
    }));

    console.log(`✅ Decomposed prompt into ${scenes.length} scenes`);
    return scenes;
  }, { maxAttempts: 3, label: 'Scene decomposition' });
}
