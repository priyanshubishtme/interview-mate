const FILLER_REGEXES = [
  { key: 'um', re: /\b(um+|umm+)\b/gi },
  { key: 'uh', re: /\b(uh+|uhh+|er+)\b/gi },
  { key: 'like', re: /\blike\b/gi },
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

export function createSpeechTurnTracker() {
  let startTime = 0;
  let lastVoiceTime = 0;
  let inSilence = false;
  let silenceStart = 0;
  let longPauses = 0;
  let longestPause = 0;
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
      voicedRms.length = 0;
    },
    pushLevel(rms) {
      const now = performance.now();
      if (rms > 0.035) {
        voicedRms.push(rms);
        if (inSilence) {
          const pauseSec = (now - silenceStart) / 1000;
          if (pauseSec >= 2.5) {
            longPauses += 1;
            if (pauseSec > longestPause) longestPause = pauseSec;
          }
          inSilence = false;
        }
        lastVoiceTime = now;
      } else if (!inSilence && now - lastVoiceTime > 900) {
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
