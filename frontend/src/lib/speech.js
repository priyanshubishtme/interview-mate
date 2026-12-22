import { synthesizeTTS } from './api';

const ttsCache = new Map();
const inFlight = new Map();
const MAX_CACHE = 20;

const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let sharedAudioEl = null;
let audioMode = 'idle'; // 'idle' | 'unlock' | 'speech'

function getSharedAudioEl() {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioEl) {
    sharedAudioEl = new Audio();
    sharedAudioEl.preload = 'auto';
    sharedAudioEl.playsInline = true;
    sharedAudioEl.volume = 1;
    sharedAudioEl.muted = false;
  }
  return sharedAudioEl;
}

export function unlockAudio() {
  try {
    const el = getSharedAudioEl();
    if (el && audioMode !== 'speech') {
      audioMode = 'unlock';
      el.src = SILENT_WAV;
      el.volume = 0;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (audioMode === 'unlock') {
            el.pause();
            el.volume = 1;
            el.currentTime = 0;
            audioMode = 'idle';
          }
        }).catch(() => {
          if (audioMode === 'unlock') {
            el.volume = 1;
            audioMode = 'idle';
          }
        });
      } else {
        el.volume = 1;
        audioMode = 'idle';
      }
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.getVoices();
    }
  } catch {
    // non-blocking
  }
}

function cacheKey(text, voice) {
  return `${voice || 'default'}::${String(text || '').trim()}`;
}

async function fetchTTSCached(text, voice) {
  const key = cacheKey(text, voice);
  if (ttsCache.has(key)) return ttsCache.get(key);
  if (inFlight.has(key)) return inFlight.get(key);

  const promise = Promise.race([
    synthesizeTTS(text, voice),
    new Promise((_, reject) => setTimeout(() => reject(new Error('TTS timeout')), 14000)),
  ])
    .then((res) => {
      if (ttsCache.size >= MAX_CACHE) {
        const oldest = ttsCache.keys().next().value;
        ttsCache.delete(oldest);
      }
      ttsCache.set(key, res);
      return res;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, promise);
  return promise;
}

export function prefetchTTS(text, voice) {
  if (!text || !text.trim()) return Promise.resolve(null);
  const key = cacheKey(text, voice);
  if (ttsCache.has(key)) return Promise.resolve(ttsCache.get(key));
  if (inFlight.has(key)) return inFlight.get(key).catch(() => null);
  return fetchTTSCached(text, voice).catch(() => null);
}

export function isSpeechRecognitionSupported() {
  return Boolean(
    typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition),
  );
}

/**
 * Dual-path reliable speaker:
 * 1) Live speakers: plays edge-tts MP3 directly on pre-unlocked HTMLAudioElement (zero AudioContext
 *    hijack risk — works reliably on Windows speakers, Bluetooth headsets, Chrome, Edge).
 * 2) Local recording mix (optional): separately decodes MP3 bytes into `mixDest` ONLY (never to
 *    speakers), so History `.webm` playback includes BOTH interviewer voice and candidate mic!
 */
export function createSpeaker() {
  let runToken = 0;
  let activeUrl = null;
  let activeRecSource = null;
  let rafId = null;
  let safetyTimer = null;
  let activeResolve = null;

  function clearUrl() {
    if (activeUrl) {
      try {
        URL.revokeObjectURL(activeUrl);
      } catch {
        // ignore
      }
      activeUrl = null;
    }
  }

  function stopRecMirror() {
    if (activeRecSource) {
      try {
        activeRecSource.stop();
        activeRecSource.disconnect();
      } catch {
        // ignore
      }
      activeRecSource = null;
    }
  }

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
    stopRecMirror();
    const el = getSharedAudioEl();
    if (el) {
      try {
        el.onended = null;
        el.onerror = null;
        el.pause();
      } catch {
        // ignore
      }
    }
    if (audioMode === 'speech') audioMode = 'idle';
    clearUrl();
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

  function mirrorIntoRecorder(bytes, mixDest, myToken) {
    if (!mixDest || !mixDest.context) return;
    try {
      const ctx = mixDest.context;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const copy = bytes.buffer.slice(0);
      ctx
        .decodeAudioData(copy)
        .then((audioBuf) => {
          if (myToken !== runToken) return;
          stopRecMirror();
          const src = ctx.createBufferSource();
          src.buffer = audioBuf;
          src.connect(mixDest); // ONLY recorder mix, NOT destination (no double audio!)
          activeRecSource = src;
          src.start(0);
        })
        .catch(() => {
          // non-blocking mirror failure
        });
    } catch {
      // non-blocking
    }
  }

  async function speakWithBrowserTTS(
    text,
    voice,
    myToken,
    { onAudioPlay, onMouthUpdate, finishNormally },
  ) {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      finishNormally();
      return { interrupted: false };
    }

    return await new Promise((resolve) => {
      const outer = activeResolve;
      activeResolve = (result) => {
        outer?.(result);
        resolve(result);
      };
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = voice?.slice(0, 5) || 'en-US';
      utter.rate = 1.0;
      utter.pitch = 1.0;

      if (voice && window.speechSynthesis.getVoices) {
        const voices = window.speechSynthesis.getVoices();
        const wantFemale = /Aria|Sonia|Neerja/i.test(voice);
        const voiceName = voice
          .split('-')
          .pop()
          .replace(/Neural$/i, '')
          .toLowerCase();
        const match =
          voices.find((v) => v.lang === utter.lang && v.name.toLowerCase().includes(voiceName)) ||
          voices.find((v) =>
            wantFemale
              ? /female|aria|zira|samantha|sonia|neerja|google us english/i.test(v.name)
              : /\bmale\b|andrew|guy|david|ryan|daniel/i.test(v.name),
          );
        if (match) utter.voice = match;
      }

      let pulsePhase = 0;
      const animateMouth = () => {
        if (myToken !== runToken) return;
        pulsePhase += 0.22;
        if (onMouthUpdate) onMouthUpdate(0.18 + Math.abs(Math.sin(pulsePhase)) * 0.56);
        rafId = requestAnimationFrame(animateMouth);
      };

      const estMs = Math.max(3200, Math.min(22000, text.split(/\s+/).length * 440 + 2200));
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
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utter);
        if (onAudioPlay) onAudioPlay();
        rafId = requestAnimationFrame(animateMouth);
      } catch {
        finishNormally();
      }
    });
  }

  async function speak(
    text,
    {
      voice,
      mixDest = null,
      onLoading,
      onAudioPlay,
      onPlayBlocked,
      onMouthUpdate,
      onEnd,
      onProvider,
      useDedicatedElement = false,
    } = {},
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
      stopRecMirror();
      if (audioMode === 'speech') audioMode = 'idle';
      clearUrl();
      if (onMouthUpdate) onMouthUpdate(0);
      const r = activeResolve;
      activeResolve = null;
      if (onEnd) onEnd();
      if (r) r({ interrupted: false });
    };

    try {
      const tts = await fetchTTSCached(text, voice);
      if (myToken !== runToken) return { interrupted: true };
      if (!tts?.audio_base64) throw new Error('Empty audio_base64');
      if (onProvider) onProvider(`edge-tts (${tts.voice})`);

      const bin = atob(tts.audio_base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: tts.mime_type || 'audio/mpeg' });
      const url = URL.createObjectURL(blob);
      activeUrl = url;

      const el = useDedicatedElement ? new Audio() : getSharedAudioEl();
      if (!useDedicatedElement) audioMode = 'speech';
      el.src = url;
      el.muted = false;
      el.volume = 1;
      el.playbackRate = 1;
      el.currentTime = 0;

      const words = Array.isArray(tts.words) ? tts.words : [];
      const estMs = Math.max(
        4000,
        Math.min(
          34000,
          words.length > 0
            ? (words[words.length - 1].end + 3.0) * 1000
            : text.split(/\s+/).length * 480 + 3000,
        ),
      );

      const startMouthLoop = () => {
        const tick = () => {
          if (myToken !== runToken || el.paused || el.ended) return;
          const t = el.currentTime;
          let level = 0;
          if (words.length > 0) {
            const activeWord = words.find((w) => t >= w.start && t <= w.end);
            if (activeWord) {
              const p = (t - activeWord.start) / Math.max(0.05, activeWord.duration);
              const envelope = Math.sin(Math.min(1, p) * Math.PI);
              const syllable = 0.65 + 0.35 * Math.abs(Math.sin(t * 21));
              level = Math.min(1, envelope * syllable);
            }
          } else {
            level = 0.25 + 0.45 * Math.abs(Math.sin(t * 14));
          }
          if (onMouthUpdate) onMouthUpdate(level);
          rafId = requestAnimationFrame(tick);
        };
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(tick);
      };

      return await new Promise((resolve) => {
        activeResolve = resolve;

        const armEndAndPlay = () => {
          if (safetyTimer) clearTimeout(safetyTimer);
          safetyTimer = setTimeout(finishNormally, estMs);
          el.onended = finishNormally;
          el.onerror = () => {
            if (myToken !== runToken) return;
            speakWithBrowserTTS(text, voice, myToken, {
              onAudioPlay,
              onMouthUpdate,
              finishNormally,
            });
          };
          // Mirror decoded MP3 into local recording mix (never to live speakers!)
          if (mixDest) mirrorIntoRecorder(bytes, mixDest, myToken);
          if (onAudioPlay) onAudioPlay();
          startMouthLoop();
        };

        el.play()
          .then(() => {
            if (myToken === runToken) armEndAndPlay();
          })
          .catch((err) => {
            if (myToken !== runToken) return;
            if (err && err.name === 'NotAllowedError' && onPlayBlocked) {
              if (safetyTimer) clearTimeout(safetyTimer);
              onPlayBlocked(() => {
                if (myToken !== runToken) return;
                el.play()
                  .then(() => {
                    if (myToken === runToken) armEndAndPlay();
                  })
                  .catch(() => {
                    speakWithBrowserTTS(text, voice, myToken, {
                      onAudioPlay,
                      onMouthUpdate,
                      finishNormally,
                    });
                  });
              });
            } else {
              if (onProvider) onProvider('browser-tts');
              speakWithBrowserTTS(text, voice, myToken, {
                onAudioPlay,
                onMouthUpdate,
                finishNormally,
              });
            }
          });
      });
    } catch {
      if (myToken !== runToken) return { interrupted: true };
      if (onProvider) onProvider('browser-tts');
      return await speakWithBrowserTTS(text, voice, myToken, {
        onAudioPlay,
        onMouthUpdate,
        finishNormally,
      });
    }
  }

  return { speak, stop };
}

export function playVoicePreview(
  voice,
  text = 'Hi, I will be your interviewer today. Ready when you are.',
) {
  unlockAudio();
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
