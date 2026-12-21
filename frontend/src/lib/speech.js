import { synthesizeTTS } from './api';

const ttsCache = new Map();
const MAX_CACHE = 16;

function cacheKey(text, voice) {
  return `${voice || 'default'}::${String(text || '').trim()}`;
}

async function fetchTTSCached(text, voice) {
  const key = cacheKey(text, voice);
  if (ttsCache.has(key)) return ttsCache.get(key);
  const res = await Promise.race([
    synthesizeTTS(text, voice),
    new Promise((_, reject) => setTimeout(() => reject(new Error('TTS timeout')), 7000)),
  ]);
  if (ttsCache.size >= MAX_CACHE) {
    const oldest = ttsCache.keys().next().value;
    ttsCache.delete(oldest);
  }
  ttsCache.set(key, res);
  return res;
}

/** Pre-warms TTS audio + word boundaries so transitions & Repeat play instantaneously (0ms). */
export function prefetchTTS(text, voice) {
  if (!text || !text.trim()) return;
  const key = cacheKey(text, voice);
  if (ttsCache.has(key)) return;
  fetchTTSCached(text, voice).catch(() => {});
}

export function isSpeechRecognitionSupported() {
  return Boolean(
    typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition),
  );
}

/**
 * StrictMode-safe audio speaker with TTS cache & clear loading/playing callbacks:
 * - Uses monotonic run tokens so double-mount cleanup or barge-in interrupt NEVER stalls.
 * - Fires `onLoading` while synthesizing MP3 and `onAudioPlay` the moment speech begins.
 * - Optionally routes edge-tts audio into a MediaStreamAudioDestinationNode for local recording mix.
 */
export function createSpeaker() {
  let runToken = 0;
  let audioEl = null;
  let audioCtx = null;
  let rafId = null;
  let safetyTimer = null;
  let activeResolve = null;

  function stop(onMouthUpdate) {
    runToken += 1;
    if (safetyTimer) {
      clearTimeout(safetyTimer);
      safetyTimer = null;
    }
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (audioEl) {
      try {
        audioEl.onended = null;
        audioEl.onerror = null;
        audioEl.pause();
        audioEl.src = '';
      } catch {
        // ignore
      }
      audioEl = null;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (onMouthUpdate) onMouthUpdate(0);
    if (activeResolve) {
      const r = activeResolve;
      activeResolve = null;
      r({ interrupted: true });
    }
  }

  async function speak(
    text,
    { voice, mixDest = null, onLoading, onAudioPlay, onMouthUpdate, onEnd, onProvider } = {},
  ) {
    stop(onMouthUpdate);
    const myToken = runToken;
    const isCached = ttsCache.has(cacheKey(text, voice));
    if (!isCached && onLoading) onLoading();

    const finishNormally = () => {
      if (myToken !== runToken) return;
      if (safetyTimer) {
        clearTimeout(safetyTimer);
        safetyTimer = null;
      }
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (onMouthUpdate) onMouthUpdate(0);
      const r = activeResolve;
      activeResolve = null;
      if (onEnd) onEnd();
      if (r) r({ interrupted: false });
    };

    // 1. Cached or live neural edge-tts with 7s timeout fallback
    try {
      const tts = await fetchTTSCached(text, voice);
      if (myToken !== runToken) return { interrupted: true };
      if (onProvider) onProvider(`edge-tts (${tts.voice})`);

      const bin = atob(tts.audio_base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: tts.mime_type || 'audio/mpeg' });
      const url = URL.createObjectURL(blob);

      const el = new Audio(url);
      audioEl = el;
      let analyser = null;
      let freqData = null;

      try {
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') {
          await Promise.race([audioCtx.resume(), new Promise((r) => setTimeout(r, 250))]);
        }
        if (myToken !== runToken) {
          URL.revokeObjectURL(url);
          return { interrupted: true };
        }
        if (audioCtx.state === 'running') {
          const source = audioCtx.createMediaElementSource(el);
          analyser = audioCtx.createAnalyser();
          analyser.fftSize = 256;
          freqData = new Uint8Array(analyser.frequencyBinCount);
          source.connect(analyser);
          analyser.connect(audioCtx.destination);
          if (mixDest && mixDest.context === audioCtx) {
            source.connect(mixDest);
          }
        }
      } catch {
        // Native audio playback fallback
      }

      const words = Array.isArray(tts.words) ? tts.words : [];
      const estMs = Math.max(
        3500,
        Math.min(
          26000,
          words.length > 0 ? (words[words.length - 1].end + 2.2) * 1000 : text.split(/\s+/).length * 460 + 2500,
        ),
      );

      return await new Promise((resolve) => {
        activeResolve = resolve;
        const done = () => {
          URL.revokeObjectURL(url);
          finishNormally();
        };

        safetyTimer = setTimeout(done, estMs);
        el.onended = done;
        el.onerror = done;

        const tick = () => {
          if (myToken !== runToken || !audioEl) return;
          const t = el.currentTime;
          let energy = 0;

          if (analyser && freqData) {
            analyser.getByteFrequencyData(freqData);
            let sum = 0;
            const limit = Math.min(freqData.length, 32);
            for (let i = 2; i < limit; i++) sum += freqData[i];
            energy = Math.min(1, sum / (limit * 105));
          }

          let wordBoost = 0;
          const activeWord = words.find((w) => t >= w.start && t <= w.end);
          if (activeWord) {
            const p = (t - activeWord.start) / Math.max(0.05, activeWord.duration);
            wordBoost = Math.sin(Math.min(1, p) * Math.PI) * 0.9;
          }

          if (onMouthUpdate) onMouthUpdate(Math.min(1, Math.max(energy, wordBoost * 0.9)));
          rafId = requestAnimationFrame(tick);
        };

        el.play()
          .then(() => {
            if (myToken === runToken) {
              if (onAudioPlay) onAudioPlay();
              rafId = requestAnimationFrame(tick);
            }
          })
          .catch(() => {
            done();
          });
      });
    } catch {
      if (myToken !== runToken) return { interrupted: true };
      if (onProvider) onProvider('browser-tts');

      if (typeof window === 'undefined' || !window.speechSynthesis) {
        finishNormally();
        return { interrupted: false };
      }

      return await new Promise((resolve) => {
        activeResolve = resolve;
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 1.02;
        utter.pitch = 1.0;

        if (voice && window.speechSynthesis.getVoices) {
          const voices = window.speechSynthesis.getVoices();
          const wantFemale = /Aria|Sonia|Neerja/i.test(voice);
          const match = voices.find((v) =>
            wantFemale
              ? /female|aria|zira|samantha|sonia|neerja|google us english/i.test(v.name)
              : /male|andrew|guy|david|ryan|daniel/i.test(v.name),
          );
          if (match) utter.voice = match;
        }

        let pulsePhase = 0;
        const animateMouth = () => {
          if (myToken !== runToken) return;
          pulsePhase += 0.24;
          if (onMouthUpdate) onMouthUpdate(0.2 + Math.abs(Math.sin(pulsePhase)) * 0.55);
          rafId = requestAnimationFrame(animateMouth);
        };

        const estMs = Math.max(3000, Math.min(18000, text.split(/\s+/).length * 430 + 2000));
        safetyTimer = setTimeout(finishNormally, estMs);

        utter.onstart = () => {
          if (myToken === runToken) {
            if (onAudioPlay) onAudioPlay();
            if (!rafId) rafId = requestAnimationFrame(animateMouth);
          }
        };
        utter.onend = finishNormally;
        utter.onerror = finishNormally;

        try {
          if (onAudioPlay) onAudioPlay();
          rafId = requestAnimationFrame(animateMouth);
          window.speechSynthesis.speak(utter);
        } catch {
          finishNormally();
        }
      });
    }
  }

  return { speak, stop };
}

export function playVoicePreview(voice, text = 'Hi, I will be your interviewer today. Ready when you are.') {
  const speaker = createSpeaker();
  return speaker.speak(text, { voice });
}

export function playTestChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.11 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.38);
    });
    return true;
  } catch {
    return false;
  }
}
