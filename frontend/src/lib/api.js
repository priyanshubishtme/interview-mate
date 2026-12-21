const _RAW_API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const API_BASE =
  _RAW_API_BASE && !/^https?:\/\//i.test(_RAW_API_BASE)
    ? `https://${_RAW_API_BASE}`
    : _RAW_API_BASE;
const TIMEOUT_MS = 22000;
const BYOK_STORAGE_KEY = 'interviewmate_byok_session_v1';
const BYOK_LOCAL_KEY = 'interviewmate_byok_device_v1';

function _safeParse(raw) {
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/** Reads the user's own API keys (session tab overrides device-remembered keys). */
export function readSessionByokKeys() {
  try {
    const remembered = _safeParse(localStorage.getItem(BYOK_LOCAL_KEY));
    const tabOnly = _safeParse(sessionStorage.getItem(BYOK_STORAGE_KEY));
    return { ...remembered, ...tabOnly };
  } catch {
    return {};
  }
}

export function hasRememberedByokKeys() {
  try {
    const raw = _safeParse(localStorage.getItem(BYOK_LOCAL_KEY));
    return Object.keys(raw).length > 0;
  } catch {
    return false;
  }
}

/**
 * Saves the current user's personal API keys strictly in their own browser.
 * When `persistInBrowser` is true, remembers keys in localStorage for future visits;
 * otherwise stores them in sessionStorage (cleared automatically on tab close).
 */
export function saveSessionByokKeys(partial, persistInBrowser = false) {
  const cur = readSessionByokKeys();
  const next = { ...cur };
  for (const k of ['gemini', 'groq', 'openrouter']) {
    if (partial[k] === null || partial[k] === '') delete next[k];
    else if (typeof partial[k] === 'string' && partial[k].trim()) next[k] = partial[k].trim();
  }
  try {
    if (Object.keys(next).length === 0) {
      sessionStorage.removeItem(BYOK_STORAGE_KEY);
      localStorage.removeItem(BYOK_LOCAL_KEY);
    } else if (persistInBrowser) {
      localStorage.setItem(BYOK_LOCAL_KEY, JSON.stringify(next));
      sessionStorage.removeItem(BYOK_STORAGE_KEY);
    } else {
      sessionStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(next));
      localStorage.removeItem(BYOK_LOCAL_KEY);
    }
  } catch {
    // ignore storage errors
  }
  return next;
}

export function clearSessionByokKeys() {
  try {
    sessionStorage.removeItem(BYOK_STORAGE_KEY);
    localStorage.removeItem(BYOK_LOCAL_KEY);
  } catch {
    // ignore
  }
}

export function getApiBaseUrl() {
  if (API_BASE) return API_BASE;
  return isLocalHost() ? 'http://127.0.0.1:8000 (via Vite /api proxy)' : '(VITE_API_URL not set)';
}

/** Returns exact masked local browser BYOK status without needing the backend to respond. */
export function getLocalByokSnapshot() {
  const result = {
    gemini: { configured: false, hint: null, storage: null },
    groq: { configured: false, hint: null, storage: null },
    openrouter: { configured: false, hint: null, storage: null },
  };
  const mask = (v) => {
    const c = (v || '').trim();
    if (!c) return null;
    return c.length <= 6 ? '••••' : `••••${c.slice(-4)}`;
  };
  try {
    const local = _safeParse(localStorage.getItem(BYOK_LOCAL_KEY));
    const tab = _safeParse(sessionStorage.getItem(BYOK_STORAGE_KEY));
    for (const k of ['gemini', 'groq', 'openrouter']) {
      if (tab[k]) {
        result[k] = { configured: true, hint: mask(tab[k]), storage: 'sessionStorage' };
      } else if (local[k]) {
        result[k] = { configured: true, hint: mask(local[k]), storage: 'localStorage' };
      }
    }
  } catch {
    // ignore storage access issues
  }
  return result;
}

export function setByokPersistence(persistInBrowser) {
  const cur = readSessionByokKeys();
  if (Object.keys(cur).length === 0) return false;
  try {
    if (persistInBrowser) {
      localStorage.setItem(BYOK_LOCAL_KEY, JSON.stringify(cur));
      sessionStorage.removeItem(BYOK_STORAGE_KEY);
    } else {
      sessionStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(cur));
      localStorage.removeItem(BYOK_LOCAL_KEY);
    }
    return true;
  } catch {
    return false;
  }
}

export function buildByokHeaders() {
  const keys = readSessionByokKeys();
  const headers = {};
  if (keys.gemini) headers['X-Gemini-Api-Key'] = keys.gemini;
  if (keys.groq) headers['X-Groq-Api-Key'] = keys.groq;
  if (keys.openrouter) headers['X-OpenRouter-Api-Key'] = keys.openrouter;
  return headers;
}

export function isLocalHost() {
  if (typeof window === 'undefined') return false;
  return ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
}

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs || TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE}${url}`, {
      ...options,
      headers: {
        ...buildByokHeaders(),
        ...(options.headers || {}),
      },
      signal: controller.signal,
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { detail: text };
    }
    if (!res.ok) {
      throw new Error(data?.detail || `Request failed (${res.status})`);
    }
    return data;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(
        `Request timed out reaching ${API_BASE || window.location.origin}${url}. If Render free tier is waking up, wait ~30s and retry.`,
        { cause: err },
      );
    }
    if (err.name === 'TypeError' && /fetch/i.test(err.message || '')) {
      const target = `${API_BASE || window.location.origin}${url}`;
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      throw new Error(
        `Cannot reach backend (${target}). Check: (1) Render is Live, (2) Vercel VITE_API_URL is your exact Render https:// URL, (3) Render CORS_ORIGINS includes ${origin}.`,
        { cause: err },
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkHealth() {
  const start = performance.now();
  const data = await fetchJson('/api/health', { timeoutMs: 5000 });
  const latencyMs = Math.round(performance.now() - start);
  return { ...data, latencyMs };
}

export async function parseResumeFile(file) {
  const form = new FormData();
  form.append('file', file);
  return fetchJson('/api/resume/parse', {
    method: 'POST',
    body: form,
  });
}

export async function parseResumeText(text) {
  return fetchJson('/api/resume/parse-text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
}

export async function previewQuestions(config, resume) {
  return fetchJson('/api/interview/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ config, resume }),
    timeoutMs: 55000,
  });
}

export async function startInterview(config, resume, customQuestions = null) {
  return fetchJson('/api/interview/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      config,
      resume,
      custom_questions:
        Array.isArray(customQuestions) && customQuestions.length > 0 ? customQuestions : null,
    }),
    timeoutMs: 55000,
  });
}

export async function submitTurn(payload) {
  return fetchJson('/api/interview/turn', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    timeoutMs: 55000,
  });
}

export async function finishInterview(payload) {
  return fetchJson('/api/interview/finish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    timeoutMs: 58000,
  });
}

export async function synthesizeTTS(text, voice) {
  return fetchJson('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice }),
    timeoutMs: 18000,
  });
}

export async function transcribeFallbackAudio(blob) {
  const form = new FormData();
  form.append('file', blob, 'answer.webm');
  return fetchJson('/api/stt', {
    method: 'POST',
    body: form,
    timeoutMs: 28000,
  });
}

export function getActiveUserKeyProviders() {
  const keys = readSessionByokKeys();
  const out = [];
  if (keys.gemini) out.push('gemini');
  if (keys.groq) out.push('groq');
  if (keys.openrouter) out.push('openrouter');
  return out;
}

export async function getApiKeyStatus() {
  // Generous 35s timeout so Render free-tier cold starts never falsely error!
  return fetchJson('/api/settings/keys', { timeoutMs: 35000 });
}

export async function saveApiKeys(payload) {
  return fetchJson('/api/settings/keys', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    timeoutMs: 25000,
  });
}

export async function testApiKeys() {
  return fetchJson('/api/settings/keys/test', {
    method: 'POST',
    timeoutMs: 35000,
  });
}
