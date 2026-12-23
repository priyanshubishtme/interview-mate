const _RAW_API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const API_BASE =
  _RAW_API_BASE && !/^https?:\/\//i.test(_RAW_API_BASE)
    ? `https://${_RAW_API_BASE}`
    : _RAW_API_BASE;
const TIMEOUT_MS = 22000;
// Legacy storage is deliberately retired. Never rehydrate an old secret.
try {
  localStorage.removeItem('interviewmate_byok_device_v1');
  sessionStorage.removeItem('interviewmate_byok_session_v1');
} catch {
  /* storage blocked */
}
let keys = {};
let bankOnly = false;
let revision = 0;
if (typeof window !== 'undefined') window.addEventListener?.('pagehide', clearSessionByokKeys);
export function getPracticeRevision() {
  return revision;
}
export function isBankOnly() {
  return bankOnly;
}
export function setBankOnly(value) {
  if (value) keys = {};
  bankOnly = value;
  revision++;
}

export function localKeysAllowed() {
  return (
    isLocalHost() &&
    (!API_BASE || /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(API_BASE))
  );
}
export function saveSessionByokKeys(values) {
  if (!localKeysAllowed()) throw new Error('Personal keys require a local app and local API.');
  const next = {};
  for (const name of ['gemini', 'groq', 'openrouter']) {
    const value = values[name]?.trim();
    if (value && !/^[!-~]{8,300}$/.test(value)) throw new Error('Check the key format.');
    if (value) next[name] = value;
  }
  keys = next;
  setBankOnly(false);
}
export function clearSessionByokKeys() {
  keys = {};
  revision++;
}
function readSessionByokKeys() {
  return !bankOnly && localKeysAllowed() ? { ...keys } : {};
}
// Only send the providers required by the exact operation. Public bank, health,
// parsing and synthesis requests must never carry personal credentials.
function buildByokHeaders(url) {
  if (bankOnly) return { 'X-Practice-Mode': 'bank' };
  if (
    ![
      '/api/interview/start',
      '/api/interview/preview',
      '/api/interview/turn',
      '/api/interview/finish',
      '/api/settings/keys/test',
      '/api/stt',
    ].includes(url)
  )
    return {};
  const keys = readSessionByokKeys();
  const headers = {};
  if (keys.gemini) headers['X-Gemini-Api-Key'] = keys.gemini;
  if (keys.groq) headers['X-Groq-Api-Key'] = keys.groq;
  if (keys.openrouter && url !== '/api/stt') headers['X-OpenRouter-Api-Key'] = keys.openrouter;
  return headers;
}

export function isLocalHost() {
  if (typeof window === 'undefined') return false;
  return ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
}

export async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs || TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE}${url}`, {
      ...options,
      redirect: 'error',
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: {
        ...buildByokHeaders(url),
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
  const providers = getActiveUserKeyProviders();
  if (providers.length)
    return {
      ...data,
      llm_providers: providers,
      demo_mode: false,
      stt_fallback_enabled: providers.some((p) => p === 'gemini' || p === 'groq'),
      latencyMs,
    };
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

export async function testApiKeys() {
  return fetchJson('/api/settings/keys/test', {
    method: 'POST',
    timeoutMs: 35000,
  });
}

export const getBanks = () => fetchJson('/api/interview/banks');
