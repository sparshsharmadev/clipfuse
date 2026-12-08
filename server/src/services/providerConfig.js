const GEMINI_DEFAULT = 'gemini-3.1-pro-preview';
const WAN2GP_DEFAULT = 'ltx23_distilled_q6';

export function parseWanEndpoint(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 2048) return null;

  try {
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) return null;
    return url.href.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function getServerProviders() {
  return {
    gemini: {
      apiKey: process.env.GEMINI_API_KEY?.trim() || '',
      model: process.env.GEMINI_MODEL?.trim() || GEMINI_DEFAULT,
    },
    wan2gp: {
      url: parseWanEndpoint(process.env.WAN2GP_API_URL),
      apiKey: process.env.WAN2GP_API_KEY?.trim() || '',
      model: process.env.WAN2GP_MODEL?.trim() || WAN2GP_DEFAULT,
    },
  };
}
