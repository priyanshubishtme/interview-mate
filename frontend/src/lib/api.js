const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const TIMEOUT_MS = 22000;
const BYOK_STORAGE_KEY = 'interviewmate_byok_session_v1';

export function readSessionByokKeys() {
  try {
    const raw = sessionStorage.getItem(BYOK_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveSessionByokKeys(partial) {
  const cur = readSessionByokKeys();
  const next = { ...cur };
  for (const k of ['gemini', 'groq', 'openrouter']) {
    if (partial[k] === null || partial[k] === '') delete next[k];
    else if (typeof partial[k] === 'string' && partial[k].trim()) next[k] = partial[k].trim();
  }
  try {
    if (Object.keys(next).length === 0) sessionStorage.removeItem(BYOK_STORAGE_KEY);
    else sessionStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function clearSessionByokKeys() {
  try {
    sessionStorage.removeItem(BYOK_STORAGE_KEY);
  } catch {
    // ignore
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
      throw new Error('Server request timed out. Please check your connection and try again.');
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
  });
}

export async function startInterview(config, resume, customQuestions = null) {
  return fetchJson('/api/interview/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      config,
      resume,
      custom_questions: Array.isArray(customQuestions) && customQuestions.length > 0 ? customQuestions : null,
    }),
  });
}

export async function submitTurn(payload) {
  return fetchJson('/api/interview/turn', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function finishInterview(payload) {
  return fetchJson('/api/interview/finish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    timeoutMs: 30000,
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

export async function getApiKeyStatus() {
  return fetchJson('/api/settings/keys', { timeoutMs: 6000 });
}

export async function saveApiKeys(payload) {
  return fetchJson('/api/settings/keys', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    timeoutMs: 10000,
  });
}

export async function testApiKeys() {
  return fetchJson('/api/settings/keys/test', {
    method: 'POST',
    timeoutMs: 20000,
  });
}
