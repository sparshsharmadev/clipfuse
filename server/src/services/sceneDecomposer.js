import { withRetry } from '../utils/retry.js';


const MODEL = 'gemini-3.1-pro-preview';
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

const SYSTEM_PROMPT = `You are a professional video director and cinematographer. Given a creative brief, decompose it into individual scene descriptions for a short-form video.

Each scene will be rendered as a separate 8-second video clip by an AI video generation model. Your scene descriptions MUST be highly visual and specific — they are direct prompts for an AI video generator.

Rules:
1. Generate exactly the number of scenes requested
2. Each description should be 2-3 sentences focusing on VISUAL details only
3. Include specific camera movements, lighting, and composition details
4. Maintain narrative flow — scenes should tell a cohesive visual story
5. Include style keywords like "cinematic", "4K", "dramatic lighting"
6. If the prompt mentions a brand, weave the brand naturally into scenes
7. Think about pacing: start strong, build energy, end memorably
8. Descriptions must work as standalone prompts for AI video generation

Output ONLY valid JSON. No markdown, no explanation, no code fences.`;

/**
 * Call Gemini API directly via fetch with a timeout.
 */
async function callGemini(userMessage) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set');
  const url = `${API_BASE}/models/${MODEL}:generateContent?key=${apiKey}`;

  const body = {
    contents: [
      {
        parts: [{ text: userMessage }],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.8,
    },
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s timeout

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini API error (${response.status}): ${errorText.substring(0, 200)}`);
    }

    const data = await response.json();

    if (!data.candidates || !data.candidates[0]?.content?.parts?.[0]?.text) {
      throw new Error('Gemini returned an empty response');
    }

    return data.candidates[0].content.parts[0].text;
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error('Gemini API request timed out after 60s');
    }
    throw error;
  }
}

/**
 * Decompose a user prompt into structured scene descriptions using Gemini.
 * @param {string} prompt - The user's creative brief
 * @param {number} sceneCount - Number of scenes to generate (10-15)
 * @returns {Promise<Array>} Array of scene objects
 */
export async function decomposePrompt(prompt, sceneCount = 12) {
  return withRetry(async () => {
    const userPrompt = `${SYSTEM_PROMPT}

Creative brief: "${prompt}"

Generate exactly ${sceneCount} scenes. For each scene provide:
- sceneNumber (integer starting from 1)
- description (detailed visual description for AI video generation, 2-3 sentences)
- visualStyle (comma-separated style keywords, e.g. "cinematic, dramatic lighting, wide angle, bokeh")
- cameraMovement (e.g. "slow pan right", "static shot", "dolly forward", "aerial tracking shot")
- textOverlay (optional on-screen text, empty string if none — use sparingly for key moments only)

Respond with a JSON array of scene objects.`;

    const text = await callGemini(userPrompt);
    let scenes;

    try {
      scenes = JSON.parse(text);
    } catch {
      const match = text.match(/\[[\s\S]*\]/);
      if (match) {
        scenes = JSON.parse(match[0]);
      } else {
        throw new Error('Failed to parse Gemini response as JSON');
      }
    }

    if (!Array.isArray(scenes)) {
      throw new Error('Gemini response is not an array');
    }

    if (scenes.length < 3 || scenes.length > 20) {
      throw new Error(`Unexpected scene count: ${scenes.length}`);
    }

    // Normalize
    scenes = scenes.map((scene, i) => ({
      sceneNumber: scene.sceneNumber || i + 1,
      description: scene.description || '',
      visualStyle: scene.visualStyle || 'cinematic, high quality',
      cameraMovement: scene.cameraMovement || 'static shot',
      textOverlay: scene.textOverlay || '',
    }));

    console.log(`✅ Decomposed prompt into ${scenes.length} scenes`);
    return scenes;
  }, { maxAttempts: 3, label: 'Scene decomposition' });
}
