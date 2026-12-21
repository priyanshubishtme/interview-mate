import { startInterview } from './api';
import { prefetchTTS } from './speech';

// Keeps ONE active background pre-warm job while the user checks their camera/mic.
// Entering InterviewRoom consumes the ready session immediately (0.0s wait!).
let activeJob = null; // { key, promise, result, status }

function buildJobKey(setupData) {
  const cfg = setupData?.config || {};
  const raw = setupData?.resume?.raw_text || '';
  return [
    cfg.role || '',
    cfg.difficulty || '',
    cfg.length_minutes || 10,
    cfg.focus || 'balanced',
    cfg.voice || 'en-US-AriaNeural',
    raw.length,
    raw.slice(0, 60),
    Array.isArray(setupData?.approvedQuestions) ? setupData.approvedQuestions.length : 0,
  ].join('::');
}

export function startPrewarm(setupData, onProgress = null) {
  if (!setupData?.config) return null;
  const key = buildJobKey(setupData);

  if (activeJob && activeJob.key === key) {
    if (onProgress && activeJob.status) onProgress(activeJob.status);
    return activeJob.promise;
  }

  const emit = (status) => {
    if (activeJob && activeJob.key === key) activeJob.status = status;
    onProgress?.(status);
  };

  emit({
    stage: 'questions',
    label: 'Preparing tailored interview questions in background...',
    provider: null,
    questionCount: 0,
    voicesReady: 0,
    voicesTotal: 3,
    ready: false,
    error: null,
  });

  const voice = setupData.config.voice || 'en-US-AriaNeural';
  const promise = startInterview(
    setupData.config,
    setupData.resume,
    setupData.approvedQuestions || null,
  )
    .then((session) => {
      if (activeJob && activeJob.key === key) activeJob.result = session;

      const qs = Array.isArray(session?.questions) ? session.questions : [];
      const firstSpoken = `${session.opening_message || ''} ${qs[0]?.text || ''}`.trim();
      const ttsQueue = [firstSpoken, qs[1]?.text || '', qs[2]?.text || ''].filter(Boolean);
      const totalVoices = ttsQueue.length;

      emit({
        stage: 'voice',
        label: `Questions ready (${qs.length}). Pre-warming AI voice (0/${totalVoices})...`,
        provider: session.provider || 'offline_fallback',
        questionCount: qs.length,
        voicesReady: 0,
        voicesTotal: totalVoices,
        ready: false,
        error: null,
      });

      // Pre-warm Q1/Q2/Q3 MP3 audio + lip-sync timestamps in background WITHOUT blocking start!
      let done = 0;
      ttsQueue.forEach((line) => {
        prefetchTTS(line, voice).finally(() => {
          done += 1;
          const allDone = done >= totalVoices;
          emit({
            stage: allDone ? 'ready' : 'voice',
            label: allDone
              ? `Ready for instant start (${qs.length} Qs · ${totalVoices} voices cached)`
              : `Pre-warming AI voice (${done}/${totalVoices})...`,
            provider: session.provider || 'offline_fallback',
            questionCount: qs.length,
            voicesReady: done,
            voicesTotal: totalVoices,
            ready: allDone,
            error: null,
          });
        });
      });

      return session;
    })
    .catch((err) => {
      const msg = err?.message || 'Could not reach backend yet.';
      emit({
        stage: 'error',
        label: 'Background prep paused — you can retry or wait for backend wake-up.',
        provider: null,
        questionCount: 0,
        voicesReady: 0,
        voicesTotal: 3,
        ready: false,
        error: msg,
      });
      if (activeJob && activeJob.key === key) activeJob = null;
      throw err;
    });

  activeJob = { key, promise, result: null, status: null };
  return promise;
}

export function clearPrewarm() {
  activeJob = null;
}

export function getPrewarmPromise(setupData) {
  if (!setupData?.config) return null;
  const key = buildJobKey(setupData);
  if (activeJob && activeJob.key === key) {
    return activeJob.promise;
  }
  return null;
}

export function forceRetryPrewarm(setupData, onProgress = null) {
  clearPrewarm();
  return startPrewarm(setupData, onProgress);
}
