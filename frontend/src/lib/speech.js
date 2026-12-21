import { synthesizeTTS } from './api';

export function isSpeechRecognitionSupported() {
  return Boolean(
    typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition),
  );
}

/**
 * Plays interviewer speech via backend edge-tts (with exact WordBoundary timings for lip-sync).
 * Automatically falls back to browser window.speechSynthesis if edge-tts is unavailable.
 * Calls onMouthUpdate(0..1) on every animation frame while speaking.
 */
export function createSpeaker() {
  let audioEl = null;
  let audioCtx = null;
  let rafId = null;
  let cancelled = false;

  function stop(onMouthUpdate) {
    cancelled = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (audioEl) {
      try {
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
  }

  async function speak(text, { voice, onStart, onMouthUpdate, onEnd, onProvider } = {}) {
    stop(onMouthUpdate);
    cancelled = false;
    if (onStart) onStart();

    // 1. Try neural edge-tts with word boundaries
    try {
      const tts = await synthesizeTTS(text, voice);
      if (cancelled) return;
      if (onProvider) onProvider(`edge-tts (${tts.voice})`);

      const bin = atob(tts.audio_base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: tts.mime_type || 'audio/mpeg' });
      const url = URL.createObjectURL(blob);

      audioEl = new Audio(url);
      let analyser = null;
      let freqData = null;

      try {
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') await audioCtx.resume();
        const source = audioCtx.createMediaElementSource(audioEl);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        freqData = new Uint8Array(analyser.frequencyBinCount);
        source.connect(analyser);
        analyser.connect(audioCtx.destination);
      } catch {
        // Fall back to word-boundary envelope if AudioContext is blocked
      }

      const words = Array.isArray(tts.words) ? tts.words : [];

      return await new Promise((resolve) => {
        const cleanup = () => {
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
          URL.revokeObjectURL(url);
          if (onMouthUpdate) onMouthUpdate(0);
          if (onEnd) onEnd();
          resolve();
        };

        audioEl.onended = cleanup;
        audioEl.onerror = cleanup;

        const tick = () => {
          if (cancelled || !audioEl) return;
          const t = audioEl.currentTime;
          let energy = 0;

          if (analyser && freqData) {
            analyser.getByteFrequencyData(freqData);
            let sum = 0;
            const limit = Math.min(freqData.length, 32);
            for (let i = 2; i < limit; i++) sum += freqData[i];
            energy = Math.min(1, sum / (limit * 115));
          }

          // Blend exact WordBoundary pulse for crisp syllable lip-sync
          let wordBoost = 0;
          const activeWord = words.find((w) => t >= w.start && t <= w.end);
          if (activeWord) {
            const p = (t - activeWord.start) / Math.max(0.05, activeWord.duration);
            wordBoost = Math.sin(Math.min(1, p) * Math.PI) * 0.85;
          }

          if (onMouthUpdate) onMouthUpdate(Math.min(1, Math.max(energy, wordBoost * 0.9)));
          rafId = requestAnimationFrame(tick);
        };

        audioEl.play().then(() => {
          if (!cancelled) rafId = requestAnimationFrame(tick);
        }).catch(() => {
          cleanup();
        });
      });
    } catch {
      // 2. Automatic browser SpeechSynthesis fallback
      if (cancelled) return;
      if (onProvider) onProvider('browser-tts fallback');

      if (typeof window === 'undefined' || !window.speechSynthesis) {
        if (onEnd) onEnd();
        return;
      }

      return await new Promise((resolve) => {
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 1.0;
        utter.pitch = 1.0;

        let pulsePhase = 0;
        const animateMouth = () => {
          if (cancelled) return;
          pulsePhase += 0.22;
          const val = 0.2 + Math.abs(Math.sin(pulsePhase)) * 0.55;
          if (onMouthUpdate) onMouthUpdate(val);
          rafId = requestAnimationFrame(animateMouth);
        };

        utter.onstart = () => {
          if (!cancelled) rafId = requestAnimationFrame(animateMouth);
        };
        utter.onend = () => {
          if (rafId) cancelAnimationFrame(rafId);
          if (onMouthUpdate) onMouthUpdate(0);
          if (onEnd) onEnd();
          resolve();
        };
        utter.onerror = () => {
          if (rafId) cancelAnimationFrame(rafId);
          if (onMouthUpdate) onMouthUpdate(0);
          if (onEnd) onEnd();
          resolve();
        };
        window.speechSynthesis.speak(utter);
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
