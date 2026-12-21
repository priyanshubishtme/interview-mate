import { synthesizeTTS } from './api';

export function isSpeechRecognitionSupported() {
  return Boolean(
    typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition),
  );
}

/**
 * Bulletproof audio speaker using backend edge-tts (with WordBoundary lip-sync timings)
 * + automatic browser SpeechSynthesis fallback.
 * Includes guaranteed completion safety timers so an interview can NEVER freeze in 'speaking'.
 */
export function createSpeaker() {
  let audioEl = null;
  let audioCtx = null;
  let rafId = null;
  let safetyTimer = null;
  let cancelled = false;
  let finishCallback = null;

  function stop(onMouthUpdate) {
    cancelled = true;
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
    if (finishCallback) {
      const cb = finishCallback;
      finishCallback = null;
      cb();
    }
  }

  async function speak(text, { voice, onStart, onMouthUpdate, onEnd, onProvider } = {}) {
    stop(onMouthUpdate);
    cancelled = false;
    if (onStart) onStart();

    // 1. Try neural edge-tts with exact WordBoundary timings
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
        if (audioCtx.state === 'suspended') {
          await Promise.race([
            audioCtx.resume(),
            new Promise((r) => setTimeout(r, 350)),
          ]);
        }
        const source = audioCtx.createMediaElementSource(audioEl);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        freqData = new Uint8Array(analyser.frequencyBinCount);
        source.connect(analyser);
        analyser.connect(audioCtx.destination);
      } catch {
        // Play natively without Web Audio if AudioContext fails
      }

      const words = Array.isArray(tts.words) ? tts.words : [];
      const estDurationMs = Math.max(
        4000,
        (words.length > 0 ? (words[words.length - 1].end + 2.5) * 1000 : text.split(/\s+/).length * 480 + 2500),
      );

      return await new Promise((resolve) => {
        let done = false;
        const cleanup = () => {
          if (done) return;
          done = true;
          finishCallback = null;
          if (safetyTimer) {
            clearTimeout(safetyTimer);
            safetyTimer = null;
          }
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
          URL.revokeObjectURL(url);
          if (onMouthUpdate) onMouthUpdate(0);
          if (onEnd) onEnd();
          resolve();
        };

        finishCallback = cleanup;
        safetyTimer = setTimeout(cleanup, estDurationMs + 3000);
        audioEl.onended = cleanup;
        audioEl.onerror = cleanup;

        const tick = () => {
          if (cancelled || done || !audioEl) return;
          const t = audioEl.currentTime;
          let energy = 0;

          if (analyser && freqData) {
            analyser.getByteFrequencyData(freqData);
            let sum = 0;
            const limit = Math.min(freqData.length, 32);
            for (let i = 2; i < limit; i++) sum += freqData[i];
            energy = Math.min(1, sum / (limit * 110));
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

        audioEl
          .play()
          .then(() => {
            if (!cancelled && !done) rafId = requestAnimationFrame(tick);
          })
          .catch(() => {
            // Autoplay blocked -> switch seamlessly to browser SpeechSynthesis or resolve
            cleanup();
          });
      });
    } catch {
      if (cancelled) return;
      if (onProvider) onProvider('browser-tts fallback');

      if (typeof window === 'undefined' || !window.speechSynthesis) {
        if (onEnd) onEnd();
        return;
      }

      return await new Promise((resolve) => {
        let finished = false;
        const finishOnce = () => {
          if (finished) return;
          finished = true;
          finishCallback = null;
          if (safetyTimer) {
            clearTimeout(safetyTimer);
            safetyTimer = null;
          }
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
          if (onMouthUpdate) onMouthUpdate(0);
          if (onEnd) onEnd();
          resolve();
        };

        finishCallback = finishOnce;
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 1.0;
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
          if (cancelled || finished) return;
          pulsePhase += 0.24;
          const val = 0.22 + Math.abs(Math.sin(pulsePhase)) * 0.58;
          if (onMouthUpdate) onMouthUpdate(val);
          rafId = requestAnimationFrame(animateMouth);
        };

        const estMs = Math.max(3500, Math.min(20000, text.split(/\s+/).length * 460 + 2500));
        safetyTimer = setTimeout(finishOnce, estMs);

        utter.onstart = () => {
          if (!cancelled && !finished) rafId = requestAnimationFrame(animateMouth);
        };
        utter.onend = finishOnce;
        utter.onerror = finishOnce;

        try {
          rafId = requestAnimationFrame(animateMouth);
          window.speechSynthesis.speak(utter);
        } catch {
          finishOnce();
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
