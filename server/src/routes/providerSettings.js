import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { getServerProviders, parseWanEndpoint } from '../services/providerConfig.js';

export const providerSettingsRouter = Router();

const COOKIE = 'clipfuse_providers';
const SESSION_AGE = 24 * 60 * 60 * 1000;
const LOOPBACK = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const sessions = new Map();

function sessionId(req) {
  const cookie = req.headers.cookie?.split(';').find((part) => part.trim().startsWith(`${COOKIE}=`));
  const id = cookie?.trim().slice(COOKIE.length + 1);
  return id && /^[A-Za-z0-9_-]{43}$/.test(id) ? id : null;
}

function getSession(req) {
  const id = sessionId(req);
  const session = sessions.get(id);
  if (session && session.expires <= Date.now()) {
    sessions.delete(id);
    return null;
  }
  return session ?? null;
}

function cookieOptions(req) {
  return { httpOnly: true, sameSite: 'strict', secure: req.secure, path: '/api' };
}

function saveSession(req, res, overrides) {
  if (!Object.keys(overrides).length) {
    sessions.delete(sessionId(req));
    res.clearCookie(COOKIE, cookieOptions(req));
    return;
  }

  const id = getSession(req) ? sessionId(req) : randomBytes(32).toString('base64url');
  const expires = Date.now() + SESSION_AGE;
  // Prune expired entries without keeping an extra timer alive.
  for (const [key, session] of sessions) {
    if (session.expires <= Date.now()) sessions.delete(key);
  }
  sessions.set(id, { overrides, expires });
  res.cookie(COOKIE, id, { ...cookieOptions(req), maxAge: SESSION_AGE });
}

function apiKey(value) {
  if (typeof value !== 'string') return null;
  const key = value.trim();
  return key.length <= 2048 && /^[\x21-\x7e]*$/.test(key) ? key : null;
}

function canSetWanEndpoint(req) {
  if (!LOOPBACK.has(process.env.HOST || '127.0.0.1') || !LOOPBACK.has(req.hostname)) return false;
  try {
    return LOOPBACK.has(new URL(req.get('Origin')).hostname);
  } catch {
    return false;
  }
}

export function resolveProviders(req) {
  const server = getServerProviders();
  const overrides = getSession(req)?.overrides ?? {};
  return {
    gemini: { ...server.gemini, ...overrides.gemini },
    wan2gp: { ...server.wan2gp, ...overrides.wan2gp },
  };
}

function settingsView(req, overrides = getSession(req)?.overrides ?? {}) {
  const server = getServerProviders();
  const gemini = { ...server.gemini, ...overrides.gemini };
  const wan2gp = { ...server.wan2gp, ...overrides.wan2gp };

  return {
    gemini: { configured: Boolean(gemini.apiKey), model: gemini.model, source: overrides.gemini ? 'browser' : 'server' },
    wan2gp: {
      configured: Boolean(wan2gp.url),
      url: wan2gp.url,
      model: wan2gp.model,
      keyPresent: Boolean(wan2gp.apiKey),
      source: overrides.wan2gp ? 'browser' : 'server',
      serverUrl: server.wan2gp.url,
    },
  };
}

providerSettingsRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

providerSettingsRouter.get('/', (req, res) => {
  res.json(settingsView(req));
});

providerSettingsRouter.put('/:provider', (req, res) => {
  const { provider } = req.params;
  const overrides = { ...getSession(req)?.overrides };
  const { apiKey: submittedKey = '', url = '' } = req.body ?? {};
  const key = apiKey(submittedKey);
  if (key === null) return res.status(400).json({ error: 'Enter a valid API key.' });

  if (provider === 'gemini') {
    if (!key) return res.status(400).json({ error: 'Enter your Gemini API key.' });
    overrides.gemini = { apiKey: key };
  } else if (provider === 'wan2gp') {
    const serverUrl = getServerProviders().wan2gp.url;
    const endpoint = url === '' ? serverUrl : parseWanEndpoint(url);
    if (!endpoint) return res.status(400).json({ error: 'Enter an HTTP or HTTPS Wan2GP endpoint URL without a query or embedded credentials.' });
    if (endpoint !== serverUrl && !canSetWanEndpoint(req)) {
      return res.status(403).json({ error: 'On a hosted install, the operator sets the Wan2GP URL. You can still save your own key for that endpoint.' });
    }

    // Never carry a key across endpoint changes, including keys set on the server.
    const previous = overrides.wan2gp;
    overrides.wan2gp = { url: endpoint, apiKey: key || (previous?.url === endpoint ? previous.apiKey : '') };
  } else {
    return res.status(404).json({ error: 'Unknown provider.' });
  }

  saveSession(req, res, overrides);
  return res.json(settingsView(req, overrides));
});

providerSettingsRouter.delete('/:provider', (req, res) => {
  const { provider } = req.params;
  if (provider !== 'gemini' && provider !== 'wan2gp') return res.status(404).json({ error: 'Unknown provider.' });

  const overrides = { ...getSession(req)?.overrides };
  delete overrides[provider];
  saveSession(req, res, overrides);
  return res.json(settingsView(req, overrides));
});
