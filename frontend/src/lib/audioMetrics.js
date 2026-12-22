const FILLER_REGEXES = [
  { key: 'um', re: /\b(um+|umm+)\b/gi },
  { key: 'uh', re: /\b(uh+|uhh+|er+)\b/gi },
  { key: 'like', re: /(?:^|,)\s*like\s*,/gi },
  { key: 'you know', re: /\byou know\b/gi },
  { key: 'basically', re: /\bbasically\b/gi },
  { key: 'actually', re: /\bactually\b/gi },
  { key: 'literally', re: /\bliterally\b/gi },
];

export function countFillers(text) {
  const counts = {};
  let total = 0;
  for (const { key, re } of FILLER_REGEXES) {
    const matches = text.match(re);
    if (matches && matches.length > 0) {
      counts[key] = matches.length;
      total += matches.length;
    }
  }
  return { total, counts };
}

/**
 * Checks whether a spoken transcript trails off mid-thought so smart endpointing
 * waits longer instead of cutting the candidate off prematurely.
 */
export function isTrailingIncomplete(text = '') {
  const clean = String(text)
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:]+$/, '');
  if (!clean) return false;
  const words = clean.split(/\s+/);
  const last = words[words.length - 1] || '';
  const continuations = new Set([
    'and',
    'or',
    'but',
    'because',
    'so',
    'then',
    'if',
    'when',
    'where',
    'while',
    'which',
    'that',
    'to',
    'of',
    'in',
    'with',
    'for',
    'the',
    'a',
    'an',
    'um',
    'uh',
    'like',
    'well',
    'also',
    'actually',
    'basically',
  ]);
  return continuations.has(last);
}

export function createSpeechTurnTracker() {
  let startTime = 0;
  let lastVoiceTime = 0;
  let inSilence = false;
  let silenceStart = 0;
  let longPauses = 0;
  let longestPause = 0;
  let hasSpokenAny = false;
  let noiseFloor = 0.006;
  let levelSamples = 0;
  const voicedRms = [];

  return {
    start() {
      const now = performance.now();
      startTime = now;
      lastVoiceTime = now;
      inSilence = false;
      silenceStart = 0;
      longPauses = 0;
      longestPause = 0;
      hasSpokenAny = false;
      noiseFloor = 0.006;
      levelSamples = 0;
      voicedRms.length = 0;
    },
    markTranscriptActivity() {
      const now = performance.now();
      if (inSilence && hasSpokenAny) {
        const pauseSec = (now - silenceStart) / 1000;
        if (pauseSec >= 2.5) {
          longPauses += 1;
          if (pauseSec > longestPause) longestPause = pauseSec;
        }
      }
      inSilence = false;
      hasSpokenAny = true;
      lastVoiceTime = now;
    },
    pushLevel(rms) {
      const now = performance.now();
      levelSamples += 1;
      // Adaptive noise floor calibration during quiet background frames
      if (levelSamples <= 30 || rms < noiseFloor * 1.4) {
        noiseFloor = noiseFloor * 0.92 + Math.min(0.02, rms) * 0.08;
      }
      const threshold = Math.max(0.015, Math.min(0.052, noiseFloor * 2.6));

      if (rms > threshold) {
        voicedRms.push(rms);
        if (inSilence && hasSpokenAny) {
          const pauseSec = (now - silenceStart) / 1000;
          if (pauseSec >= 2.5) {
            longPauses += 1;
            if (pauseSec > longestPause) longestPause = pauseSec;
          }
          inSilence = false;
        }
        hasSpokenAny = true;
        lastVoiceTime = now;
      } else if (!inSilence && now - lastVoiceTime > 850) {
        inSilence = true;
        silenceStart = lastVoiceTime;
      }
      return (now - lastVoiceTime) / 1000;
    },
    finish(answerText) {
      const durationSec = Math.max(0.1, (performance.now() - startTime) / 1000);
      const words = answerText.trim() ? answerText.trim().split(/\s+/).filter(Boolean) : [];
      const wordCount = words.length;
      const { total: fillerCount, counts: fillerWords } = countFillers(answerText);

      let volumeCv = null;
      if (voicedRms.length >= 12) {
        const mean = voicedRms.reduce((a, b) => a + b, 0) / voicedRms.length;
        if (mean > 0.005) {
          const variance = voicedRms.reduce((s, v) => s + (v - mean) ** 2, 0) / voicedRms.length;
          volumeCv = Number((Math.sqrt(variance) / mean).toFixed(3));
        }
      }

      const measured = wordCount >= 10 && durationSec >= 4;
      return {
        duration_sec: Number(durationSec.toFixed(2)),
        word_count: wordCount,
        wpm: measured ? Number(((wordCount / durationSec) * 60).toFixed(1)) : null,
        filler_count: fillerCount,
        filler_words: fillerWords,
        long_pauses: longPauses,
        longest_pause_sec: Number(longestPause.toFixed(2)),
        volume_cv: volumeCv,
        measured,
        unmeasured_reason: measured ? null : 'Answer too brief to measure speaking pace reliably.',
      };
    },
  };
}
