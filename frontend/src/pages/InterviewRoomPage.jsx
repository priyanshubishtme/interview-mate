import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Captions,
  Check,
  Loader2,
  Lock,
  Maximize2,
  Mic,
  MicOff,
  PhoneOff,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import EdgeCaseBanner from '../components/EdgeCaseBanner';
import Logo from '../components/Logo';
import ParticleBust from '../components/ParticleBust';
import {
  checkHealth,
  finishInterview,
  startInterview,
  submitTurn,
  transcribeFallbackAudio,
} from '../lib/api';
import { createSpeechTurnTracker, isTrailingIncomplete } from '../lib/audioMetrics';
import { clearPrewarm, getPrewarmPromise } from '../lib/prewarmer';
import { createSpeaker, isSpeechRecognitionSupported, prefetchTTS } from '../lib/speech';
import { summarizeResume } from '../components/Roadmap';
import { saveReport } from '../lib/storage';
import { formatBytes, saveSessionRecord } from '../lib/vault';
import {
  loadPhoneDetector,
  createPhoneMonitor,
  analyzeFrame,
  createVisionTurnAggregator,
  loadVisionModels,
} from '../lib/vision';

function fmtTimer(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function InterviewRoomPage({
  setupData,
  initialStream = null,
  recordingMode = 'screen',
  recordingQuality = 'standard',
  onFinished,
  onExit,
  onStatusChange,
  onMetaChange,
}) {
  const stageContainerRef = useRef(null);
  const videoRef = useRef(null);
  const brightCanvasRef = useRef(document.createElement('canvas'));
  const streamRef = useRef(null);
  const modelsRef = useRef(null);
  const recognitionRef = useRef(null);
  const turnRecorderRef = useRef(null);
  const turnAudioChunksRef = useRef([]);
  const compositorRef = useRef({
    recorder: null,
    chunks: [],
    bytes: 0,
    rafId: null,
    startTimer: null,
    audioCtx: null,
    mixDest: null,
  });
  const detectionLogRef = useRef([]);
  const integrityEventsRef = useRef([]);
  const checks = useRef({ faceSamples: 0, phoneSamples: 0, audioVisualSamples: 0 });
  const enteredFsOnceRef = useRef(
    typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  );
  const fsExitCountRef = useRef(0);
  const prevDimRef = useRef(false);
  const speakerRef = useRef(null);
  const mouthOpenRef = useRef(0);
  const micLevelRef = useRef(0);
  const speechTrackerRef = useRef(createSpeechTurnTracker());
  const visionTrackerRef = useRef(createVisionTurnAggregator());
  const voicedNoWordsFramesRef = useRef(0);
  const sttRestartCountRef = useRef(0);
  const startClockRef = useRef(Date.now());
  const noFaceSinceRef = useRef(null);
  const noFaceWarningRef = useRef(false);
  const lastSilenceIntRef = useRef(-1);
  const lastRecordedUiBytesRef = useRef(0);
  const turnStartSecRef = useRef(0);
  const finishingRef = useRef(false);
  const autoSendEnabledRef = useRef(false);
  const autoSendPausedRef = useRef(false);
  const liveSpokenRef = useRef('');
  const handleSubmitAnswerRef = useRef(null);
  const sttBlockedRef = useRef(!isSpeechRecognitionSupported());
  const proctorLockedRef = useRef(false);
  const phaseRef = useRef('initializing');
  const finalTranscriptRef = useRef('');
  const historyRef = useRef([]);
  const sttDisabledRef = useRef(!isSpeechRecognitionSupported());
  const sttFallbackEnabledRef = useRef(false);
  const setupRef = useRef(setupData);
  setupRef.current = setupData;
  const initialStreamRef = useRef(initialStream);

  const [phase, setPhase] = useState('initializing');
  phaseRef.current = phase;

  const [session, setSession] = useState(null);
  const [qIndex, setQIndex] = useState(0);
  const [followupsUsed, setFollowupsUsed] = useState(0);
  const [isFollowup, setIsFollowup] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState('');
  const [captionText, setCaptionText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [finalAnswer, setFinalAnswer] = useState('');
  const [phoneState, setPhoneState] = useState('starting');
  const [analysisStage, setAnalysisStage] = useState('');
  const [visionReady, setVisionReady] = useState(false);
  const [warning, setWarning] = useState('');
  const warningTimer = useRef(null);
  const [fallbackTypedText, setFallbackTypedText] = useState('');
  const [sttBlocked, setSttBlocked] = useState(!isSpeechRecognitionSupported());
  sttBlockedRef.current = sttBlocked;
  const [sttNotice, setSttNotice] = useState('');
  const [showCaptions, setShowCaptions] = useState(true);
  const [micMuted, setMicMuted] = useState(false);
  const [micBars, setMicBars] = useState(() => new Array(10).fill(14));
  const [history, setHistory] = useState([]);
  historyRef.current = history;
  const [elapsedSec, setElapsedSec] = useState(0);
  const timeLimit = (setupData?.config?.length_minutes || 10) * 60;
  const timeLeft = Math.max(0, Math.ceil(timeLimit - elapsedSec));
  const expiredRef = useRef(false);
  const [noFaceWarning, setNoFaceWarning] = useState(false);
  noFaceWarningRef.current = noFaceWarning;
  const [faceLiveOk, setFaceLiveOk] = useState(false);
  const [silenceSec, setSilenceSec] = useState(0);
  const [autoSendEnabled, setAutoSendEnabled] = useState(false);
  autoSendEnabledRef.current = autoSendEnabled;
  const [autoSendCountdown, setAutoSendCountdown] = useState(null); // null | { leftSec: number, pct: number, extended: boolean }
  const [thinkingSec, setThinkingSec] = useState(0);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceProvider, setVoiceProvider] = useState('');
  const [audioBlockedFn, setAudioBlockedFn] = useState(null);
  const [bannerError, setBannerError] = useState(null);
  const [cameraError, setCameraError] = useState('');
  const [isRecordingLocal, setIsRecordingLocal] = useState(false);
  const [recordedBytes, setRecordedBytes] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  );
  const [confirmExit, setConfirmExit] = useState(false);
  const [integrityCount, setIntegrityCount] = useState(0);
  const [proctorLock, setProctorLock] = useState(null); // { mode: 'f11_locked' | 'fs_paused' | 'max_violations', title, reason }
  proctorLockedRef.current = Boolean(proctorLock);

  const captionStateRef = useRef({ label: 'AI Interviewer', text: '' });
  captionStateRef.current = {
    label: phase === 'listening' ? 'Your Answer' : 'AI Interviewer',
    text:
      phase === 'listening'
        ? `${finalAnswer} ${interimText}`.trim() || fallbackTypedText || 'Listening...'
        : captionText,
  };

  const totalQ = session?.questions?.length || 6;
  const persona =
    setupData?.config?.persona ||
    (/Andrew|Guy|Ryan/i.test(setupData?.config?.voice || '') ? 'male' : 'female');
  const isCompact = recordingQuality === 'compact';

  const logEvent = useCallback((type, detail) => {
    detectionLogRef.current.push({
      time_sec: Number(((Date.now() - startClockRef.current) / 1000).toFixed(1)),
      type,
      detail,
    });
  }, []);

  const logIntegrity = useCallback((type, detail) => {
    const ev = {
      time_sec: Number(((Date.now() - startClockRef.current) / 1000).toFixed(1)),
      type,
      detail,
    };
    clearTimeout(warningTimer.current);
    setWarning(detail);
    warningTimer.current = setTimeout(() => setWarning(''), 6000);
    integrityEventsRef.current.push(ev);
    detectionLogRef.current.push(ev);
    setIntegrityCount(integrityEventsRef.current.length);
  }, []);

  useEffect(() => {
    const mapped =
      phase === 'speaking'
        ? 'speaking'
        : phase === 'listening'
          ? 'listening'
          : phase === 'thinking' || phase === 'initializing' || phase === 'finishing'
            ? 'thinking'
            : 'ready';
    if (onStatusChange) onStatusChange(mapped);
  }, [phase, onStatusChange]);

  useEffect(() => {
    if (onMetaChange) {
      onMetaChange({
        questionLabel: `Q${Math.min(qIndex + 1, totalQ)}/${totalQ}`,
        elapsedLabel: fmtTimer(timeLeft),
      });
    }
  }, [qIndex, totalQ, timeLeft, onMetaChange]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (turnRecorderRef.current && turnRecorderRef.current.state !== 'inactive') {
      try {
        turnRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
  }, []);

  useEffect(() => {
    const requestExit = () => {
      if (!proctorLockedRef.current && !finishingRef.current) setConfirmExit(true);
    };
    window.addEventListener('room-exit-request', requestExit);
    return () => window.removeEventListener('room-exit-request', requestExit);
  }, []);
  // === Strict Proctoring & F11 Exit / Lockdown Monitor ===
  useEffect(() => {
    const tickId = setInterval(() => {
      if (!finishingRef.current) {
        setElapsedSec((Date.now() - startClockRef.current) / 1000);
      }
    }, 1000);

    const onKeyDown = (e) => {
      if (finishingRef.current) return;

      // F11 -> Immediate controlled exit & session lock (blocks further edits/answers!)
      if (e.key === 'F11') {
        e.preventDefault();
        e.stopPropagation();
        stopListening();
        if (speakerRef.current)
          speakerRef.current.stop(() => {
            mouthOpenRef.current = 0;
          });
        if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
        logIntegrity(
          'f11_violation',
          'F11 pressed during proctored interview — session locked immediately',
        );
        setConfirmExit(false);
        setProctorLock({
          mode: 'f11_locked',
          title: 'Interview Exited & Locked (F11 Detected)',
          reason:
            'You pressed F11 during a proctored fullscreen session. All inputs and edits are now blocked and this event has been logged in your final report.',
        });
        return;
      }

      // If locked, block every other key except tab/enter on submit button
      if (proctorLockedRef.current) {
        if (e.key !== 'Tab' && e.key !== 'Enter') {
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }

      // Block DevTools / View Source / common cheat shortcuts and log them
      const lower = (e.key || '').toLowerCase();
      if (
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(lower)) ||
        ((e.ctrlKey || e.metaKey) && lower === 'u')
      ) {
        e.preventDefault();
        logIntegrity('shortcut_blocked', `Blocked shortcut (${e.key}) during interview`);
      }
    };

    const onFullscreenChange = () => {
      const nowFs = Boolean(document.fullscreenElement);
      setIsFullscreen(nowFs);
      if (nowFs) {
        enteredFsOnceRef.current = true;
        return;
      }
      if (!enteredFsOnceRef.current || finishingRef.current || proctorLockedRef.current) return;

      fsExitCountRef.current += 1;
      stopListening();
      if (speakerRef.current)
        speakerRef.current.stop(() => {
          mouthOpenRef.current = 0;
        });
      logIntegrity(
        'fullscreen_exit',
        `Fullscreen exited (#${fsExitCountRef.current}) — interview paused`,
      );
      if (fsExitCountRef.current >= 2) {
        setProctorLock({
          mode: 'max_violations',
          title: 'Session Locked (Repeated Fullscreen Exit)',
          reason:
            'Fullscreen was exited twice during this session. Further editing is blocked — submit now to view your report and activity log.',
        });
      } else {
        setProctorLock({
          mode: 'fs_paused',
          title: 'Fullscreen Exited — Interview Paused',
          reason:
            'Leaving fullscreen pauses the call and logs an integrity event. Re-enter fullscreen to resume (1 warning remaining) or submit your session now.',
        });
      }
    };

    const onVisibility = () => {
      if (document.hidden && !finishingRef.current) {
        logIntegrity('tab_hidden', 'Interview tab became hidden or the window was minimized');
      }
    };

    const onBlur = () => {
      if (!finishingRef.current && !proctorLockedRef.current) {
        logIntegrity('window_blur', 'Focus left the interview window');
      }
    };

    const onCopy = (e) => {
      if (!finishingRef.current) {
        e.preventDefault();
        logIntegrity('copy_blocked', 'Copy attempt blocked during interview');
      }
    };

    const onPaste = (e) => {
      if (!finishingRef.current) {
        e.preventDefault();
        logIntegrity('paste_blocked', 'Paste attempt blocked during interview');
      }
    };

    const onContextMenu = (e) => {
      if (!finishingRef.current) {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('copy', onCopy);
    document.addEventListener('paste', onPaste);
    document.addEventListener('contextmenu', onContextMenu);

    return () => {
      clearTimeout(warningTimer.current);
      clearInterval(tickId);
      window.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('contextmenu', onContextMenu);
      if (onMetaChange) onMetaChange(null);
    };
  }, [logIntegrity, onMetaChange, stopListening]);

  const startListening = useCallback(() => {
    if (proctorLockedRef.current || finishingRef.current) return;
    stopListening();
    setBannerError(null);
    finalTranscriptRef.current = '';
    setFinalAnswer('');
    setInterimText('');
    setFallbackTypedText('');
    turnRecorderRef.current = null;
    turnAudioChunksRef.current = [];
    setSilenceSec(0);
    setAutoSendCountdown(null);
    autoSendPausedRef.current = false;
    turnStartSecRef.current = (Date.now() - startClockRef.current) / 1000;
    voicedNoWordsFramesRef.current = 0;
    sttRestartCountRef.current = 0;
    speechTrackerRef.current.start();
    visionTrackerRef.current.reset();
    phaseRef.current = 'listening';
    setPhase('listening');

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec && !sttDisabledRef.current) {
      try {
        const launchRecognizer = () => {
          if (
            phaseRef.current !== 'listening' ||
            sttDisabledRef.current ||
            proctorLockedRef.current
          )
            return;
          const rec = new SpeechRec();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = setupRef.current.recognitionLanguage || 'en-IN';

          rec.onresult = (event) => {
            let newFinals = '';
            let interim = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const txt = event.results[i][0]?.transcript || '';
              if (event.results[i].isFinal) newFinals += `${txt} `;
              else interim += txt;
            }
            const command = newFinals
              .trim()
              .toLowerCase()
              .replace(/[.!?]+$/, '');
            if (!finalTranscriptRef.current && command === 'repeat question') {
              speakQuestionRef.current(promptRef.current);
              return;
            }
            if (command === 'finish answer' && finalTranscriptRef.current) {
              setInterimText('');
              requestAnimationFrame(() => handleSubmitAnswerRef.current?.());
              return;
            }
            if (newFinals) {
              finalTranscriptRef.current = `${finalTranscriptRef.current} ${newFinals}`.trim();
              setFinalAnswer(finalTranscriptRef.current);
            }
            setInterimText(interim.trim());
            voicedNoWordsFramesRef.current = 0;
            sttRestartCountRef.current = 0;
            speechTrackerRef.current.markTranscriptActivity();
            autoSendPausedRef.current = false;
            setAutoSendCountdown(null);
            setSilenceSec(0);
          };

          rec.onerror = (ev) => {
            if (ev.error === 'no-speech' || ev.error === 'aborted') return;
            sttDisabledRef.current = true;
            setSttBlocked(true);
            if (ev.error === 'not-allowed') {
              setSttNotice(
                'Microphone permission blocked — allow microphone access in your browser bar, then click Retry Mic.',
              );
            } else if (
              sttFallbackEnabledRef.current &&
              streamRef.current?.getAudioTracks().length
            ) {
              setSttNotice(
                'Live captions unavailable — transmitting spoken audio to server transcription when you finish.',
              );
              try {
                const cloned = new MediaStream(
                  streamRef.current.getAudioTracks().map((t) => t.clone()),
                );
                turnAudioChunksRef.current = [];
                const mr = new MediaRecorder(cloned);
                mr.ondataavailable = (e) => {
                  if (e.data && e.data.size > 0) turnAudioChunksRef.current.push(e.data);
                };
                mr.onstop = () => cloned.getTracks().forEach((t) => t.stop());
                mr.start(500);
                turnRecorderRef.current = mr;
              } catch {
                // ignore
              }
            } else {
              setSttNotice(
                'Browser speech-to-text unavailable — open this call in Chrome/Edge or add GEMINI_API_KEY in backend/.env for server voice transcription.',
              );
            }
          };

          rec.onend = () => {
            if (
              recognitionRef.current === rec &&
              phaseRef.current === 'listening' &&
              !sttDisabledRef.current &&
              !proctorLockedRef.current
            ) {
              sttRestartCountRef.current += 1;
              if (sttRestartCountRef.current <= 12) {
                setTimeout(launchRecognizer, 180);
              } else {
                setSttBlocked(true);
                setSttNotice(
                  'Voice recognition stopped responding — switch to typing below or click Use Mic to retry.',
                );
              }
            }
          };

          recognitionRef.current = rec;
          try {
            rec.start();
          } catch {
            sttDisabledRef.current = true;
            setSttBlocked(true);
            setSttNotice(
              'Voice recognition could not start — click Retry Mic or open in Chrome/Edge.',
            );
          }
        };

        launchRecognizer();
        return;
      } catch {
        sttDisabledRef.current = true;
      }
    }

    setSttBlocked(true);
    if (sttFallbackEnabledRef.current && streamRef.current?.getAudioTracks().length) {
      setSttNotice(
        'Voice transmit active — your audio is transcribed on the server when you click Finish Answer.',
      );
      try {
        const cloned = new MediaStream(streamRef.current.getAudioTracks().map((t) => t.clone()));
        turnAudioChunksRef.current = [];
        const mr = new MediaRecorder(cloned);
        mr.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) turnAudioChunksRef.current.push(e.data);
        };
        mr.onstop = () => cloned.getTracks().forEach((t) => t.stop());
        mr.start(500);
        turnRecorderRef.current = mr;
      } catch {
        // ignore
      }
    } else {
      setSttNotice('Type your answer or enable browser dictation.');
    }
  }, [stopListening]);

  const promptRef = useRef('');
  const speakQuestion = useCallback(
    async (text) => {
      if (proctorLockedRef.current || finishingRef.current) return;
      stopListening();
      promptRef.current = text;
      setCurrentQuestion(text);
      setCaptionText(text);
      setInterimText('');
      phaseRef.current = 'speaking';
      setPhase('speaking');

      if (!speakerRef.current) speakerRef.current = createSpeaker();
      logEvent(
        'interviewer_speaking',
        `Interviewer speaking: "${text.slice(0, 56)}${text.length > 56 ? '...' : ''}"`,
      );

      const res = await speakerRef.current.speak(text, {
        voice: setupRef.current?.config?.voice || 'en-US-AriaNeural',
        mixDest: compositorRef.current?.mixDest || null,
        onProvider: (p) => setVoiceProvider(p || ''),
        onLoading: () => {
          if (!finishingRef.current && phaseRef.current === 'speaking') setVoiceLoading(true);
        },
        onAudioPlay: () => {
          setVoiceLoading(false);
          setAudioBlockedFn(null);
        },
        onPlayBlocked: (resumeFn) => {
          setVoiceLoading(false);
          setAudioBlockedFn(() => resumeFn);
          logEvent(
            'audio_autoplay_blocked',
            'Browser blocked autoplay — waiting for user click to enable voice',
          );
        },
        onMouthUpdate: (val) => {
          mouthOpenRef.current = val;
        },
        onEnd: () => {
          setVoiceLoading(false);
          setAudioBlockedFn(null);
          if (
            !finishingRef.current &&
            !proctorLockedRef.current &&
            phaseRef.current === 'speaking'
          ) {
            logEvent('candidate_listening', 'Listening for candidate response');
            startListening();
          }
        },
      });
      setVoiceLoading(false);
      setAudioBlockedFn(null);
      if (
        !res?.interrupted &&
        !finishingRef.current &&
        !proctorLockedRef.current &&
        phaseRef.current === 'speaking'
      ) {
        startListening();
      }
    },
    [logEvent, startListening, stopListening],
  );

  const speakQuestionRef = useRef(speakQuestion);
  speakQuestionRef.current = speakQuestion;
  const stopListeningRef = useRef(stopListening);
  stopListeningRef.current = stopListening;

  useEffect(() => {
    finishingRef.current = false;
    phaseRef.current = 'initializing';
    prevDimRef.current = false;
    noFaceSinceRef.current = null;
    detectionLogRef.current = [];
    integrityEventsRef.current = [];
    fsExitCountRef.current = 0;
    setIntegrityCount(0);
    setRecordedBytes(0);
    compositorRef.current = {
      recorder: null,
      chunks: [],
      bytes: 0,
      rafId: null,
      startTimer: null,
      audioCtx: null,
      mixDest: null,
    };

    let cancelled = false;
    checks.current = { faceSamples: 0, phoneSamples: 0, audioVisualSamples: 0 };
    const trackListeners = new AbortController();
    let visionTimer = null;
    let phoneTimer, detector;
    let lastVideoTime = -1;
    const monitor = createPhoneMonitor();
    function stopPhone() {
      clearInterval(phoneTimer);
      detector?.close();
      detector = null;
    }
    async function startPhone() {
      try {
        const model = await loadPhoneDetector();
        if (cancelled || finishingRef.current) {
          model.close();
          return;
        }
        detector = model;
        phoneTimer = setInterval(() => {
          const video = videoRef.current;
          if (finishingRef.current || cancelled) {
            stopPhone();
            return;
          }
          if (
            document.hidden ||
            proctorLockedRef.current ||
            !video ||
            video.readyState < 2 ||
            video.paused ||
            video.currentTime === lastVideoTime
          ) {
            monitor([]);
            setPhoneState('paused');
            return;
          }
          try {
            lastVideoTime = video.currentTime;
            const { detections } = detector.detectForVideo(video, performance.now());
            checks.current.phoneSamples++;
            setPhoneState('on');
            if (monitor(detections))
              logIntegrity(
                'possible_phone',
                'Possible phone in three consecutive camera checks. Review the recording.',
              );
          } catch {
            stopPhone();
            setPhoneState('unavailable');
          }
        }, 1500);
      } catch {
        if (!cancelled) setPhoneState('unavailable');
      }
    }
    let micRaf = null;
    let audioCtx = null;
    let openedFreshStream = false;

    const boot = async () => {
      startClockRef.current = Date.now();
      const approved = setupRef.current?.approvedQuestions || null;
      // Reuse the session already pre-warmed on Device Check for 0.0s instant start!
      const prewarmed = getPrewarmPromise(setupRef.current);
      const interviewPromise =
        prewarmed || startInterview(setupRef.current.config, setupRef.current.resume, approved);
      checkHealth()
        .then((h) => {
          sttFallbackEnabledRef.current = Boolean(h?.stt_fallback_enabled);
        })
        .catch(() => {});

      let stream = null;
      const handed = initialStreamRef.current;
      if (handed && handed.getTracks().some((t) => t.readyState === 'live')) {
        stream = handed;
      } else {
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: {
                width: { ideal: isCompact ? 640 : 1280 },
                height: { ideal: isCompact ? 360 : 720 },
                facingMode: 'user',
              },
              audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            });
            openedFreshStream = true;
            break;
          } catch (err) {
            if (attempt === 0 && (err.name === 'NotReadableError' || err.name === 'AbortError')) {
              await new Promise((r) => setTimeout(r, 250));
              continue;
            }
            if (!cancelled) {
              setCameraError(
                err.name === 'NotAllowedError'
                  ? 'Camera/mic blocked — type your response below or allow access.'
                  : 'Camera unavailable — body language will be marked Not measured.',
              );
              setSttBlocked(true);
            }
          }
        }
      }

      if (cancelled) {
        if (openedFreshStream && stream) stream.getTracks().forEach((t) => t.stop());
        return;
      }

      if (stream) {
        streamRef.current = stream;
        for (const track of stream.getTracks()) {
          track.addEventListener(
            'ended',
            () => {
              if (cancelled || finishingRef.current) return;
              const camera = track.kind === 'video';
              if (camera) {
                stopPhone();
                setPhoneState('unavailable');
                setVisionReady(false);
                setCameraError('Camera disconnected. Face monitoring stopped.');
              } else {
                micLevelRef.current = 0;
                setSttNotice('Microphone disconnected. Type your answer to continue.');
              }
              logIntegrity(
                camera ? 'camera_disconnected' : 'mic_disconnected',
                camera ? 'Camera stream ended' : 'Microphone stream ended',
              );
            },
            { signal: trackListeners.signal },
          );
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        if (cancelled) return;
        // Connect the recorder mix before playing an already cached opening.
        if (recordingMode !== 'off' && window.MediaRecorder) {
          {
            if (cancelled) return;
            try {
              const recW = isCompact ? 960 : 1280;
              const recH = isCompact ? 540 : 720;
              const recCanvas = document.createElement('canvas');
              recCanvas.width = recW;
              recCanvas.height = recH;
              const ctx = recCanvas.getContext('2d');

              let lastDraw = 0;
              const renderFrame = (now) => {
                if (cancelled) return;
                if (now - lastDraw >= (isCompact ? 66 : 48)) {
                  lastDraw = now;
                  ctx.fillStyle = '#06050a';
                  ctx.fillRect(0, 0, recW, recH);

                  const webglCanvas = stageContainerRef.current?.querySelector('canvas');
                  if (webglCanvas && webglCanvas.width > 0 && webglCanvas.height > 0) {
                    const scale = Math.min(recW / webglCanvas.width, recH / webglCanvas.height);
                    const dw = webglCanvas.width * scale;
                    const dh = webglCanvas.height * scale;
                    ctx.drawImage(webglCanvas, (recW - dw) / 2, (recH - dh) / 2, dw, dh);
                  }

                  const vid = videoRef.current;
                  if (vid && vid.readyState >= 2) {
                    ctx.save();
                    const pw = Math.round(recW * 0.19);
                    const ph = Math.round(pw * 0.75);
                    const pad = Math.round(recW * 0.022);
                    const px = recW - pw - pad;
                    const py = recH - ph - pad;
                    ctx.beginPath();
                    ctx.roundRect(px, py, pw, ph, 14);
                    ctx.clip();
                    ctx.translate(px + pw, py);
                    ctx.scale(-1, 1);
                    ctx.drawImage(vid, 0, 0, pw, ph);
                    ctx.restore();
                  }

                  const cap = captionStateRef.current;
                  if (cap.text) {
                    const boxW = Math.round(recW * 0.65);
                    const boxH = Math.round(recH * 0.13);
                    const bx = Math.round(recW * 0.08);
                    const by = recH - boxH - Math.round(recH * 0.04);
                    ctx.fillStyle = 'rgba(0,0,0,0.74)';
                    ctx.beginPath();
                    ctx.roundRect(bx, by, boxW, boxH, 12);
                    ctx.fill();
                    ctx.fillStyle = '#CBA6E8';
                    ctx.font = `600 ${Math.round(recW * 0.01)}px Inter, sans-serif`;
                    ctx.fillText(cap.label.toUpperCase(), bx + 20, by + 22);
                    ctx.fillStyle = '#FFFFFF';
                    ctx.font = `400 ${Math.round(recW * 0.013)}px Inter, sans-serif`;
                    const words = cap.text.split(/\s+/);
                    let line1 = '';
                    let line2 = '';
                    for (const w of words) {
                      if (ctx.measureText(`${line1} ${w}`).width < boxW - 44 && !line2) {
                        line1 = line1 ? `${line1} ${w}` : w;
                      } else if (ctx.measureText(`${line2} ${w}`).width < boxW - 44) {
                        line2 = line2 ? `${line2} ${w}` : w;
                      }
                    }
                    ctx.fillText(line1, bx + 20, by + Math.round(boxH * 0.56));
                    if (line2) ctx.fillText(line2, bx + 20, by + Math.round(boxH * 0.84));
                  }
                }
                compositorRef.current.rafId = requestAnimationFrame(renderFrame);
              };
              compositorRef.current.rafId = requestAnimationFrame(renderFrame);

              const canvasStream = recCanvas.captureStream(isCompact ? 15 : 20);
              // Mix candidate mic + decoded AI interviewer voice into ONE recording track (never outputs to speakers)
              let recordAudioTracks = stream.getAudioTracks();
              try {
                const mixCtx = new (window.AudioContext || window.webkitAudioContext)();
                const mixDest = mixCtx.createMediaStreamDestination();
                if (stream.getAudioTracks().length > 0) {
                  const micSrc = mixCtx.createMediaStreamSource(stream);
                  micSrc.connect(mixDest);
                }
                compositorRef.current.audioCtx = mixCtx;
                compositorRef.current.mixDest = mixDest;
                recordAudioTracks = mixDest.stream.getAudioTracks();
              } catch {
                recordAudioTracks = stream.getAudioTracks();
              }
              const combined = new MediaStream([
                ...canvasStream.getVideoTracks(),
                ...recordAudioTracks,
              ]);

              const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
                ? 'video/webm;codecs=vp8,opus'
                : MediaRecorder.isTypeSupported('video/webm')
                  ? 'video/webm'
                  : '';
              const recOpts = {
                ...(mime ? { mimeType: mime } : {}),
                videoBitsPerSecond: isCompact ? 480_000 : 950_000,
                audioBitsPerSecond: isCompact ? 48_000 : 64_000,
              };
              const rec = new MediaRecorder(combined, recOpts);
              compositorRef.current.chunks = [];
              compositorRef.current.bytes = 0;
              rec.ondataavailable = (ev) => {
                if (ev.data && ev.data.size > 0) {
                  compositorRef.current.chunks.push(ev.data);
                  compositorRef.current.bytes += ev.data.size;
                  if (compositorRef.current.bytes - lastRecordedUiBytesRef.current >= 40_000) {
                    lastRecordedUiBytesRef.current = compositorRef.current.bytes;
                    setRecordedBytes(compositorRef.current.bytes);
                  }
                }
              };
              rec.start(1000);
              compositorRef.current.recorder = rec;
              setIsRecordingLocal(true);
              logEvent(
                'recording_started',
                `Local ${isCompact ? '540p Compact' : '720p Standard'} studio recording started`,
              );
            } catch {
              logEvent('recording_skipped', 'Local video recorder unavailable');
            }
          }
        }

        // Real-time Web Audio analyzer -> 10-band meter + character listening glow!
        try {
          audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          const src = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          const timeBuf = new Uint8Array(analyser.fftSize);
          const freqBuf = new Uint8Array(analyser.frequencyBinCount);

          let lastBarUpdate = 0;
          let lastCountdown = 0;
          const tickMic = (now) => {
            if (cancelled) return;
            analyser.getByteTimeDomainData(timeBuf);
            let sumSq = 0;
            for (let i = 0; i < timeBuf.length; i++) {
              const v = (timeBuf[i] - 128) / 128;
              sumSq += v * v;
            }
            const rms = Math.sqrt(sumSq / timeBuf.length);
            micLevelRef.current = Math.min(1, rms * 8);
            const idleSec = speechTrackerRef.current.pushLevel(rms);
            if (phaseRef.current === 'listening') {
              const sInt = Math.floor(idleSec);
              if (sInt !== lastSilenceIntRef.current) {
                lastSilenceIntRef.current = sInt;
                setSilenceSec(sInt);
              }
              // Detect real spoken mic audio with ZERO transcribed words -> notify user cleanly (voice-only!)
              if (!sttBlockedRef.current && !liveSpokenRef.current && rms > 0.025) {
                voicedNoWordsFramesRef.current += 1;
                if (voicedNoWordsFramesRef.current >= 140) {
                  setSttBlocked(true);
                  setSttNotice(
                    sttFallbackEnabledRef.current
                      ? 'Captions stalled. Retry the microphone or type your answer.'
                      : 'Mic hears audio, but browser speech-to-text returned no words. Click Retry Mic or use Chrome/Edge.',
                  );
                }
              }
              // Smart VAD + semantic continuation auto-endpointing (hands-free voice mode only)
              if (
                autoSendEnabledRef.current &&
                !autoSendPausedRef.current &&
                !sttBlockedRef.current &&
                !proctorLockedRef.current
              ) {
                const spokenNow = liveSpokenRef.current;
                const wc = spokenNow ? spokenNow.split(/\s+/).filter(Boolean).length : 0;
                if (wc >= 4 && idleSec >= 1.1) {
                  const extended = isTrailingIncomplete(spokenNow);
                  const targetSec = extended ? 4.8 : 3.2;
                  const rem = Math.max(0, targetSec - idleSec);
                  const pct = Math.min(
                    100,
                    ((idleSec - 1.1) / Math.max(0.1, targetSec - 1.1)) * 100,
                  );
                  if (now - lastCountdown > 90) {
                    lastCountdown = now;
                    setAutoSendCountdown({ leftSec: Math.ceil(rem), pct, extended });
                  }
                  if (idleSec >= targetSec && handleSubmitAnswerRef.current) {
                    setAutoSendCountdown(null);
                    handleSubmitAnswerRef.current();
                  }
                } else {
                  setAutoSendCountdown(null);
                }
              } else {
                setAutoSendCountdown(null);
              }
              if (now - lastBarUpdate > 75) {
                lastBarUpdate = now;
                analyser.getByteFrequencyData(freqBuf);
                const bars = [];
                for (let b = 0; b < 10; b++) {
                  const raw = freqBuf[b * 3 + 1] || 0;
                  bars.push(Math.max(14, Math.min(100, Math.round((raw / 165) * 100))));
                }
                setMicBars(bars);
              }
            }
            micRaf = requestAnimationFrame(tickMic);
          };
          micRaf = requestAnimationFrame(tickMic);
        } catch {
          // silent
        }
      }

      // Defer MediaPipe WASM compilation slightly so Q1 neural voice starts speaking instantaneously
      const visionBootTimer = setTimeout(() => {
        if (cancelled) return;
        startPhone();
        loadVisionModels()
          .then((models) => {
            if (!cancelled) {
              modelsRef.current = models;
              if (models.faceLandmarker) setVisionReady(true);
              if (!models.faceLandmarker)
                setCameraError(
                  'Face tracking unavailable. Face events and framing scores are disabled.',
                );
            }
          })
          .catch(() => {
            if (!cancelled)
              setCameraError('Face tracking could not start. Focus monitoring remains available.');
          });
      }, 600);
      compositorRef.current.visionBootTimer = visionBootTimer;

      let lastFrame = -1,
        lastSampleTime = 0;
      let multiple = 0,
        unexpectedAudio = 0;
      visionTimer = setInterval(() => {
        if (
          cancelled ||
          document.hidden ||
          finishingRef.current ||
          !videoRef.current ||
          !modelsRef.current ||
          proctorLockedRef.current
        )
          return;
        const video = videoRef.current;
        if (
          video.readyState < 2 ||
          video.paused ||
          video.currentTime === lastFrame ||
          !streamRef.current
            ?.getVideoTracks()
            .some((t) => t.readyState === 'live' && t.enabled && !t.muted)
        )
          return;
        lastFrame = video.currentTime;
        if (Date.now() - lastSampleTime > 1400) {
          multiple = 0;
          unexpectedAudio = 0;
          noFaceSinceRef.current = null;
        }
        const sample = analyzeFrame(
          videoRef.current,
          modelsRef.current,
          brightCanvasRef.current,
          performance.now(),
        );
        if (!sample || finishingRef.current) return;
        if (sample.faceCount === undefined) return;
        lastSampleTime = Date.now();
        checks.current.faceSamples++;
        const checkSound =
          phaseRef.current === 'listening' &&
          streamRef.current
            .getAudioTracks()
            .some((t) => t.readyState === 'live' && t.enabled && !t.muted) &&
          (sample.faceCount === 0 || (sample.faceCount === 1 && Number.isFinite(sample.lipGap)));
        if (checkSound) checks.current.audioVisualSamples++;
        multiple = sample.faceCount > 1 ? multiple + 1 : 0;
        if (multiple === 4)
          logIntegrity('multiple_faces', 'Multiple faces in view. Please check your surroundings.');
        // This is an audio/visual mismatch, never proof of a second speaker.
        unexpectedAudio =
          checkSound &&
          micLevelRef.current > 0.22 &&
          (sample.faceCount === 0 || sample.lipGap < 0.025)
            ? unexpectedAudio + 1
            : 0;
        if (unexpectedAudio === 5)
          logIntegrity(
            'audio_without_mouth_motion',
            'Sustained audio with no visible speech. Check background noise and camera framing.',
          );
        if (phaseRef.current === 'listening' && sample.faceCount <= 1)
          visionTrackerRef.current.push(sample);
        if (sample.brightness !== null && sample.brightness < 45 && !prevDimRef.current) {
          prevDimRef.current = true;
          logEvent('dim_lighting', `Dim lighting (${sample.brightness}/255)`);
        } else if (sample.brightness !== null && sample.brightness >= 55 && prevDimRef.current) {
          prevDimRef.current = false;
          logEvent('lighting_ok', `Lighting recovered (${sample.brightness}/255)`);
        }
        if (sample.faceDetected) {
          if (noFaceSinceRef.current) logEvent('face_recovered', 'Face centered in frame');
          noFaceSinceRef.current = null;
          setNoFaceWarning(false);
          setFaceLiveOk(sample.framingOk);
        } else {
          setFaceLiveOk(false);
          if (!noFaceSinceRef.current) noFaceSinceRef.current = Date.now();
          if (Date.now() - noFaceSinceRef.current > 2500) {
            if (!noFaceWarningRef.current)
              logIntegrity('face_lost', 'No face detected for over 2.5 seconds');
            setNoFaceWarning(true);
          }
        }
      }, 450);

      try {
        const res = await interviewPromise;
        if (cancelled) return;
        setSession(res);
        setQIndex(0);
        setFollowupsUsed(0);
        setIsFollowup(false);
        const firstText = `${res.opening_message} ${res.questions[0]?.text || ''}`.trim();
        // Pre-warm Q2 in background while Q1 plays (avoid duplicate request for Q1!)
        const v = setupRef.current?.config?.voice || 'en-US-AriaNeural';
        if (res.questions[1]?.text) prefetchTTS(res.questions[1].text, v);
        await speakQuestionRef.current(firstText);
      } catch (err) {
        if (cancelled) return;
        setBannerError({
          kind: 'error',
          title: 'Could not start interview',
          message:
            err.message || 'Check that FastAPI is running on port 8000 and your resume is loaded.',
        });
        setPhase('error');
      }
    };

    queueMicrotask(() => {
      if (!cancelled) boot();
    });

    return () => {
      cancelled = true;
      trackListeners.abort();
      finishingRef.current = true;
      stopListeningRef.current();
      if (speakerRef.current)
        speakerRef.current.stop(() => {
          mouthOpenRef.current = 0;
        });
      stopPhone();
      if (visionTimer) clearInterval(visionTimer);
      if (compositorRef.current.visionBootTimer)
        clearTimeout(compositorRef.current.visionBootTimer);
      if (micRaf) cancelAnimationFrame(micRaf);
      if (audioCtx) audioCtx.close().catch(() => {});
      if (compositorRef.current.startTimer) clearTimeout(compositorRef.current.startTimer);
      if (compositorRef.current.rafId) cancelAnimationFrame(compositorRef.current.rafId);
      if (compositorRef.current.recorder && compositorRef.current.recorder.state !== 'inactive') {
        try {
          compositorRef.current.recorder.stop();
        } catch {
          // ignore
        }
      }
      if (compositorRef.current.audioCtx) {
        compositorRef.current.audioCtx.close().catch(() => {});
      }
      if (openedFreshStream && streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [logEvent, recordingMode, isCompact]);

  const handleFinishSession = useCallback(
    async (turnsToScore) => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      stopListening();
      if (speakerRef.current)
        speakerRef.current.stop(() => {
          mouthOpenRef.current = 0;
        });
      phaseRef.current = 'finishing';
      setAnalysisStage('Finalizing your recording…');
      setPhase('finishing');
      setProctorLock(null);
      setCaptionText('Finalizing local recording & grading answers against rubric...');

      if (compositorRef.current.startTimer) clearTimeout(compositorRef.current.startTimer);
      if (compositorRef.current.rafId) cancelAnimationFrame(compositorRef.current.rafId);

      let videoBlob = null;
      const rec = compositorRef.current.recorder;
      if (rec && rec.state !== 'inactive') {
        videoBlob = await new Promise((resolve) => {
          rec.onstop = () => {
            setTimeout(() => {
              const type = rec.mimeType || 'video/webm';
              resolve(
                compositorRef.current.chunks.length
                  ? new Blob(compositorRef.current.chunks, { type })
                  : null,
              );
            }, 140);
          };
          try {
            rec.requestData();
            rec.stop();
          } catch {
            resolve(null);
          }
        });
      } else if (compositorRef.current.chunks.length) {
        videoBlob = new Blob(compositorRef.current.chunks, { type: 'video/webm' });
      }
      setIsRecordingLocal(false);

      const totalDurationSec = (Date.now() - startClockRef.current) / 1000;
      const sessionId = session?.session_id || `local-${Date.now()}`;
      let backupSaved = false;
      try {
        await saveSessionRecord(
          {
            session_id: sessionId,
            role: setupRef.current.config.role,
            company: setupRef.current.config.company,
            difficulty: setupRef.current.config.difficulty,
            length_minutes: setupRef.current.config.length_minutes,
            duration_sec: totalDurationSec,
            recording_type: videoBlob ? 'studio_composite' : 'none',
            recording_quality: isCompact ? '540p Compact' : '720p Standard',
            video_blob: videoBlob,
            turns: turnsToScore,
            integrity_events: integrityEventsRef.current,
            report: null,
          },
          { maxVideosToKeep: 3 },
        );
        backupSaved = true;
      } catch {
        // Report creation remains available even when browser storage is full.
      }
      try {
        setAnalysisStage('Analysing ' + turnsToScore.length + ' responses against the rubric…');
        const report = await finishInterview({
          session_id: sessionId,
          config: setupRef.current.config,
          resume: setupRef.current.resume,
          turns: turnsToScore,
          total_duration_sec: totalDurationSec,
          integrity_events: integrityEventsRef.current,
        });
        setAnalysisStage('Saving your report in this browser…');
        report.monitoring = { ...checks.current };
        report.resume_analysis = summarizeResume(
          setupRef.current.resume,
          setupRef.current.config,
          turnsToScore,
          setupRef.current.atsTerms,
        );
        saveReport(report);
        clearPrewarm();
        try {
          await saveSessionRecord(
            {
              session_id: report.session_id,
              role: report.role,
              company: setupRef.current.config.company,
              difficulty: report.difficulty,
              length_minutes: report.length_minutes,
              duration_sec: totalDurationSec,
              recording_type: videoBlob ? 'studio_composite' : 'none',
              recording_quality: isCompact ? '540p Compact' : '720p Standard',
              video_blob: videoBlob,
              tts_voice: setupRef.current?.config?.voice || 'default',
              turns: turnsToScore,
              detection_log: detectionLogRef.current,
              integrity_events: integrityEventsRef.current,
              report,
            },
            { maxVideosToKeep: 3 },
          );
        } catch {
          report.storage_warning =
            'The recording and full session could not be saved. Download your report before closing this page.';
          videoBlob = null;
        }
        onFinished(report, Boolean(videoBlob));
      } catch (err) {
        finishingRef.current = false;
        setBannerError({
          kind: 'error',
          title: 'Scoring failed',
          message: backupSaved
            ? 'Your recording and submitted answers were saved in History. Scoring failed. ' +
              (err.message || '')
            : 'Scoring and local backup failed. Keep this page open and retry. ' +
              (err.message || ''),
        });
        setPhase('error');
      }
    },
    [isCompact, onFinished, session, stopListening],
  );

  const handleResumeFromFullscreenPause = async () => {
    try {
      await document.documentElement.requestFullscreen?.();
    } catch {
      // allow retry
    }
    if (!document.fullscreenElement) return;
    proctorLockedRef.current = false;
    setProctorLock(null);
    if (phaseRef.current === 'thinking' || phaseRef.current === 'initializing') return;
    logEvent('fullscreen_restored', 'Re-entered fullscreen — session resumed');
    startListening();
  };

  const handleSubmitAnswer = async () => {
    if (!session || proctorLockedRef.current || phaseRef.current !== 'listening') return;
    setAutoSendCountdown(null);
    const recorder = turnRecorderRef.current;
    const speechMetrics = speechTrackerRef.current.finish(liveSpokenRef.current);
    const recordingDone =
      recorder?.state === 'recording'
        ? new Promise((resolve) => {
            recorder.addEventListener('stop', resolve, { once: true });
            setTimeout(resolve, 1500);
          })
        : null;
    stopListening();
    phaseRef.current = 'thinking';
    setPhase('thinking');
    setThinkingSec(0);
    setBannerError(null);

    let answerText = `${finalTranscriptRef.current} ${interimText}`.trim();
    if (fallbackTypedText.trim()) {
      answerText = fallbackTypedText.trim();
    }

    if (recordingDone) await recordingDone;
    if (!answerText && turnAudioChunksRef.current.length > 0 && sttFallbackEnabledRef.current) {
      try {
        if (recorder && recorder.state !== 'inactive') {
          await new Promise((r) => setTimeout(r, 150));
        }
        const blob = new Blob(turnAudioChunksRef.current, {
          type: recorder?.mimeType || 'audio/webm',
        });
        if (blob.size > 1200) {
          const sttRes = await transcribeFallbackAudio(blob);
          answerText = sttRes.text || '';
        }
      } catch {
        // ignore
      }
    }

    if (fallbackTypedText.trim())
      Object.assign(speechMetrics, {
        measured: false,
        wpm: null,
        word_count: 0,
        unmeasured_reason: 'Typed response',
      });
    else if (answerText && !liveSpokenRef.current) {
      const metrics = speechTrackerRef.current.finish(answerText);
      const duration = speechMetrics.duration_sec;
      Object.assign(speechMetrics, metrics, {
        duration_sec: duration,
        measured: metrics.word_count >= 10 && duration >= 4,
        wpm:
          duration >= 4 && metrics.word_count >= 10
            ? Math.round((metrics.word_count * 60) / duration)
            : null,
      });
    }
    if (!answerText && expiredRef.current) {
      await handleFinishSession(historyRef.current);
      return;
    }
    if (!answerText && sttBlocked && recorder) {
      startListening();
      setSttNotice('No transcript received. Try again or type your answer.');
      return;
    }

    const visionMetrics = visionTrackerRef.current.finish();
    const curQ = session.questions[qIndex];

    const followupChecks = [
      [/measure that result/i, ['measure', 'compare', 'baseline', 'result']],
      [/own personally/i, ['built', 'tested', 'result', 'verified']],
      [/boundary case/i, ['input', 'time', 'empty', 'test']],
      [/what failure/i, ['failure', 'monitor', 'test', 'risk']],
    ].find(([pattern]) => pattern.test(currentQuestion))?.[1];
    const newTurn = {
      turn_id: `t${history.length + 1}`,
      question_id: curQ?.id || `q${qIndex + 1}`,
      category: curQ?.category || 'technical',
      is_followup: isFollowup,
      question_text: currentQuestion,
      answer_text: answerText,
      started_at_sec: Number(turnStartSecRef.current.toFixed(2)),
      ended_at_sec: Number(((Date.now() - startClockRef.current) / 1000).toFixed(2)),
      expected_keywords: isFollowup
        ? followupChecks ||
          (curQ?.expected_keywords || []).filter((word) =>
            currentQuestion.toLowerCase().includes(word.toLowerCase()),
          )
        : curQ?.expected_keywords || [],
      ideal_answer_hint: isFollowup
        ? 'Answer the follow-up directly. Describe one decision and how you validated it.'
        : curQ?.ideal_answer_hint || '',
      speech_metrics: speechMetrics,
      vision_metrics: visionMetrics,
    };

    const nextHistory = [...history, newTurn];
    setHistory(nextHistory);
    finalTranscriptRef.current = '';
    setFinalAnswer('');
    setInterimText('');
    setFallbackTypedText('');

    if (expiredRef.current || Date.now() - startClockRef.current >= timeLimit * 1000) {
      await handleFinishSession(nextHistory);
      return;
    }
    let decision;
    try {
      decision = await submitTurn({
        session_id: session.session_id,
        config: setupRef.current.config,
        resume: setupRef.current.resume,
        plan: session.questions,
        current_question_index: qIndex,
        followups_used_on_current: followupsUsed,
        history: nextHistory,
        latest_answer: answerText || '(no spoken answer)',
      });
    } catch {
      const next = session.questions[qIndex + 1];
      logEvent('routing_fallback', 'Used the prepared question list after a connection issue.');
      decision = next
        ? { action: 'next_question', question_index: qIndex + 1, spoken_text: next.text }
        : { action: 'finish' };
    }
    if (!finishingRef.current) {
      if (expiredRef.current || Date.now() - startClockRef.current >= timeLimit * 1000)
        await handleFinishSession(nextHistory);
      else await advance(decision, nextHistory);
    }
  };
  async function advance(decision, nextHistory) {
    if (decision.action === 'finish') {
      await handleFinishSession(nextHistory);
      return;
    }

    if (decision.action === 'followup') {
      setFollowupsUsed((c) => c + 1);
      setIsFollowup(true);
    } else {
      setQIndex(decision.question_index);
      setFollowupsUsed(0);
      setIsFollowup(false);
      const upcoming = session.questions[decision.question_index + 1];
      if (upcoming?.text) {
        prefetchTTS(upcoming.text, setupRef.current?.config?.voice || 'en-US-AriaNeural');
      }
    }
    await speakQuestion(decision.spoken_text);
  }

  const toggleMute = () => {
    if (proctorLockedRef.current) return;
    const next = !micMuted;
    setMicMuted(next);
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const toggleFullscreen = () => {
    if (proctorLockedRef.current) return;
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const liveSpoken = `${finalAnswer} ${interimText}`.trim();
  liveSpokenRef.current = liveSpoken;
  handleSubmitAnswerRef.current = handleSubmitAnswer;
  useEffect(() => {
    if (!session || timeLeft > 0 || expiredRef.current || finishingRef.current || phase === 'error')
      return;
    expiredRef.current = true;
    setConfirmExit(false);
    if (phaseRef.current === 'listening' && !proctorLockedRef.current)
      handleSubmitAnswerRef.current();
    else if (phaseRef.current !== 'thinking') handleFinishSession(historyRef.current);
    // An answer already in transit finishes through handleSubmitAnswer.
  }, [session, timeLeft, phase, handleFinishSession]);

  useEffect(() => {
    if (phase !== 'thinking') return undefined;
    const started = Date.now();
    const id = setInterval(() => {
      setThinkingSec(((Date.now() - started) / 1000).toFixed(1));
    }, 100);
    return () => clearInterval(id);
  }, [phase]);

  return (
    <div className="grid h-[100dvh] w-full grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-black text-white select-none">
      {phase === 'finishing' && (
        <div
          className="fixed inset-0 z-[80] bg-black/95 grid place-items-center p-5"
          role="status"
          aria-live="polite"
        >
          <div className="qt-panel p-8 text-center space-y-4">
            <Loader2 className="animate-spin text-[#e1f534] mx-auto" />
            <h2 className="qt-h2">Preparing your report</h2>
            <p>{analysisStage}</p>
          </div>
        </div>
      )}
      {/* Row 1: Minimal Floating Studio Status Bar + Live Proctoring Indicator */}
      <header className="live-header z-30">
        <div className="inline-flex flex-wrap items-center gap-2 rounded-[10px] border border-white/10 bg-black/60 px-2.5 py-1 text-[10px] sm:text-[11px]">
          <span>Phone · {phoneState}</span>
          {integrityCount > 0 ? (
            <>
              <ShieldAlert size={13} className="text-amber-300" />
              <span className="text-amber-200">
                {integrityCount} proctor event{integrityCount === 1 ? '' : 's'}
              </span>
            </>
          ) : null}
          {visionReady &&
          streamRef.current?.getVideoTracks().some((track) => track.readyState === 'live') ? (
            <>
              <ShieldCheck size={13} className="text-[#5FD6A8]" />
              <span className="text-[#C7C3D0]">Face checks on</span>
            </>
          ) : (
            <>
              <ShieldAlert size={13} className="text-amber-300" />
              <span className="text-amber-200">
                {cameraError || visionReady ? 'Face checks unavailable' : 'Starting face checks…'}
              </span>
            </>
          )}
        </div>

        <div className="glass-pill order-first mx-auto flex w-full items-center justify-center gap-3 rounded-[10px] px-3 py-1.5 text-[12px] ">
          <Logo size={18} />
          <span className="h-3.5 w-px bg-white/15" />
          <span className="font-medium tabular-nums text-[#E1F534]">
            Q{Math.min(qIndex + 1, totalQ)}/{totalQ}
          </span>
          <span className="h-3.5 w-px bg-white/15" />
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                phase === 'listening' || phase === 'speaking' ? 'status-dot-pulse' : ''
              }`}
              style={{
                backgroundColor:
                  phase === 'listening' ? '#5FD6A8' : phase === 'speaking' ? '#CBA6E8' : '#F5B942',
              }}
            />
            <span>
              {phase === 'speaking'
                ? voiceLoading
                  ? 'Preparing Voice...'
                  : 'Interviewer Speaking'
                : phase === 'listening'
                  ? autoSendCountdown
                    ? `Pause · Sending in ${autoSendCountdown.leftSec}s`
                    : 'Your turn'
                  : phase === 'thinking'
                    ? `Next prompt (${thinkingSec}s)`
                    : phase === 'finishing'
                      ? 'Scoring'
                      : 'Preparing'}
            </span>
          </span>
          <span className="h-3.5 w-px bg-white/15" />
          <span
            title="Time remaining"
            className={'tabular-nums ' + (timeLeft <= 60 ? 'text-rose-300' : 'text-[#A8A4B3]')}
          >
            {fmtTimer(timeLeft)} left
          </span>
        </div>

        <div className="inline-flex flex-wrap items-center gap-2 rounded-[10px] border border-white/10 bg-black/60 px-2.5 py-1 text-[10px] sm:text-[11px]">
          {isRecordingLocal ? (
            <>
              <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
              <span className="tabular-nums text-rose-200">
                {isCompact ? '540p' : '720p'} · {formatBytes(recordedBytes)}
              </span>
            </>
          ) : (
            <span className="text-[#9CA3AF]">Rec Off</span>
          )}
        </div>
      </header>

      {/* Row 2: Main Video Stage — Calm Studio Ambient Atmosphere */}
      <div
        ref={stageContainerRef}
        className="relative min-h-0 overflow-hidden"
        style={{
          background:
            phase === 'speaking'
              ? 'radial-gradient(ellipse 62% 54% at 50% 48%, rgba(203,166,232,0.16) 0%, rgba(16,13,26,0.9) 55%, #000000 100%)'
              : phase === 'listening'
                ? 'radial-gradient(ellipse 62% 54% at 50% 48%, rgba(95,214,168,0.13) 0%, rgba(10,16,15,0.9) 55%, #000000 100%)'
                : 'radial-gradient(ellipse 58% 50% at 50% 48%, rgba(245,185,66,0.09) 0%, rgba(14,13,18,0.92) 55%, #000000 100%)',
        }}
      >
        <div className="film-grain absolute inset-0" />
        {/* Soft feathered studio aura reflecting active speaker (no sharp edge) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{
            background:
              phase === 'speaking'
                ? 'radial-gradient(circle at 50% 46%, rgba(203,166,232,0.18) 0%, rgba(203,166,232,0.06) 32%, transparent 62%)'
                : phase === 'listening'
                  ? 'radial-gradient(circle at 50% 46%, rgba(95,214,168,0.15) 0%, rgba(95,214,168,0.05) 32%, transparent 62%)'
                  : 'radial-gradient(circle at 50% 46%, rgba(245,185,66,0.11) 0%, rgba(245,185,66,0.03) 32%, transparent 62%)',
            opacity: phase === 'initializing' ? 0.35 : 0.95,
          }}
        />

        <ParticleBust
          persona={persona}
          mode="interview"
          state={
            phase === 'speaking'
              ? 'speaking'
              : phase === 'thinking' || phase === 'finishing'
                ? 'thinking'
                : 'listening'
          }
          mouthOpenRef={mouthOpenRef}
          micLevelRef={micLevelRef}
          className="h-full w-full"
        />

        <div className="pointer-events-auto absolute inset-x-0 top-2 z-30 mx-auto flex max-w-xl flex-col gap-2 px-4">
          {bannerError && (
            <EdgeCaseBanner
              kind={bannerError.kind}
              title={bannerError.title}
              message={bannerError.message}
              actionLabel={
                phase === 'error' ? (session ? 'Retry scoring' : 'Retry start') : undefined
              }
              onAction={() => {
                if (phase === 'error') {
                  if (session) {
                    handleFinishSession(historyRef.current);
                    return;
                  }
                  setBannerError(null);
                  setPhase('initializing');
                  startInterview(
                    setupRef.current.config,
                    setupRef.current.resume,
                    setupRef.current?.approvedQuestions || null,
                  )
                    .then(async (res) => {
                      setSession(res);
                      setQIndex(0);
                      setFollowupsUsed(0);
                      setIsFollowup(false);
                      const firstText =
                        `${res.opening_message} ${res.questions[0]?.text || ''}`.trim();
                      await speakQuestionRef.current(firstText);
                    })
                    .catch((err) => {
                      setBannerError({
                        kind: 'error',
                        title: 'Could not start interview',
                        message: err.message || 'Check your connection and retry.',
                      });
                      setPhase('error');
                    });
                } else {
                  setBannerError(null);
                }
              }}
              secondaryLabel={
                phase === 'error' ? 'Back to Setup' : history.length > 0 ? 'End & Score' : undefined
              }
              onSecondary={() => (phase === 'error' ? onExit() : handleFinishSession(history))}
            />
          )}
          {cameraError && <EdgeCaseBanner kind="permission" message={cameraError} />}
        </div>

        {/* Bottom-right "You" Camera PiP */}
        <div className="absolute top-3 lg:top-auto lg:bottom-4 right-3 z-20 w-[100px] overflow-hidden rounded-[16px] border border-white/15 bg-[#111114] shadow-2xl sm:w-[145px] lg:w-[204px]">
          <div className="relative aspect-[4/3] w-full bg-[#09090b]">
            <video
              ref={videoRef}
              muted
              playsInline
              autoPlay
              className="h-full w-full -scale-x-100 object-cover"
            />
            <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-[6px] bg-black/75 px-2 py-0.5 text-[11px] backdrop-blur-sm">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: noFaceWarning ? '#F5B942' : faceLiveOk ? '#5FD6A8' : '#A8A4B3',
                }}
              />
              <span>You</span>
            </div>
            {noFaceWarning && (
              <div className="absolute inset-x-1.5 top-1.5 rounded-[6px] bg-[#1d1609]/92 px-2 py-1 text-center text-[10px] text-[#FDE68A]">
                Face not visible
              </div>
            )}
          </div>
        </div>

        {/* Sleek Floating Studio HUD Ribbon (Airy, non-clunky live captions & mic stream!) */}
        {warning && !proctorLock && (
          <div
            role="alert"
            className="absolute inset-x-4 top-3 z-40 mx-auto w-fit rounded-xl bg-amber-100 px-4 py-2 text-sm text-black"
          >
            {warning}
          </div>
        )}
        {(showCaptions || phase === 'listening' || audioBlockedFn) && !proctorLock && (
          <div className="pointer-events-auto absolute inset-x-0 bottom-3 z-20 flex max-h-[90%] overflow-y-auto justify-center px-4 lg:px-[210px]">
            {phase === 'speaking' && (
              <div className="glass-hud max-w-2xl rounded-[18px] px-5 py-3.5 text-center">
                <div className="mb-1 flex flex-wrap items-center justify-center gap-2 text-[12px] text-[#CBA6E8]">
                  <Volume2 size={13} />
                  <span>
                    {audioBlockedFn
                      ? 'Audio paused by browser'
                      : voiceLoading
                        ? 'Preparing voice...'
                        : `AI Interviewer speaking${voiceProvider ? ` · ${voiceProvider}` : ''}`}
                  </span>
                  {isFollowup && (
                    <span className="rounded bg-[#CBA6E8]/20 px-1.5 py-0.5 text-[11px]">
                      Follow-up
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="qt-caption underline"
                  onClick={() => {
                    speakerRef.current?.stop(() => {
                      mouthOpenRef.current = 0;
                    });
                    setVoiceLoading(false);
                    setAudioBlockedFn(null);
                    startListening();
                  }}
                >
                  Answer now
                </button>
                <p className="caption-slide text-[16px] leading-relaxed text-white">
                  {captionText}
                </p>
                {audioBlockedFn && (
                  <div className="mt-3 flex justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        const fn = audioBlockedFn;
                        setAudioBlockedFn(null);
                        fn?.();
                      }}
                      className="qt-btn-primary text-[14px]"
                    >
                      <Volume2 size={16} /> Click to Enable Interviewer Voice
                    </button>
                  </div>
                )}
              </div>
            )}

            {phase === 'listening' && (
              <div className="glass-hud w-full max-w-2xl space-y-2.5 rounded-[20px] px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <p className="max-h-28 overflow-y-auto text-[13px] leading-snug text-[#C8C6D2]">
                    {currentQuestion}
                  </p>
                  <button
                    type="button"
                    onClick={() => speakQuestion(currentQuestion)}
                    title="Replay question aloud"
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] text-[#C8C6D2] transition hover:bg-white/15 hover:text-white"
                  >
                    <RotateCcw size={11} /> Replay
                  </button>
                </div>

                {autoSendCountdown && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10.5px] text-[#E1F534]">
                      <span>
                        {autoSendCountdown.extended
                          ? `Detected trailing thought · waiting (${autoSendCountdown.leftSec}s)`
                          : `Advancing naturally in ${autoSendCountdown.leftSec}s...`}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          autoSendPausedRef.current = true;
                          setAutoSendCountdown(null);
                        }}
                        className="underline hover:text-white"
                      >
                        Keep talking
                      </button>
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-[#E1F534] transition-all duration-100"
                        style={{ width: `${autoSendCountdown.pct}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#5FD6A8]/12 px-3">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#5FD6A8]" />
                    <span className="inline-flex h-3.5 items-end gap-[2px]">
                      {micBars.slice(0, 6).map((h, i) => (
                        <span
                          key={i}
                          className="w-[2.5px] rounded-full bg-[#5FD6A8] transition-all duration-75"
                          style={{ height: `${Math.max(22, h)}%` }}
                        />
                      ))}
                    </span>
                  </div>

                  {sttBlocked && (
                    <textarea
                      className="qt-input"
                      aria-label="Typed answer"
                      value={fallbackTypedText}
                      onChange={(e) => setFallbackTypedText(e.target.value)}
                      placeholder="Dictation unavailable? Type here instead. Speech metrics will be skipped."
                    />
                  )}
                  {sttBlocked ? (
                    <div className="flex min-w-[200px] flex-1 flex-wrap items-center justify-between gap-2 text-[13px]">
                      <span className="leading-snug text-amber-200">
                        {sttNotice || 'Speak aloud — transmitting voice.'}
                      </span>
                      {isSpeechRecognitionSupported() && (
                        <button
                          type="button"
                          onClick={() => {
                            sttDisabledRef.current = false;
                            setSttBlocked(false);
                            setSttNotice('');
                            startListening();
                          }}
                          className="shrink-0 rounded-md border border-white/20 bg-white/10 px-2.5 py-1 text-[11.5px] text-white hover:bg-white/20"
                        >
                          Retry Mic
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="min-w-0 basis-[60%] grow sm:basis-0 break-words max-h-32 overflow-y-auto text-[15px] leading-snug text-white">
                      {liveSpoken || (
                        <span className="text-[#9A97A6]">
                          {silenceSec >= 8
                            ? 'Take your time. Finish when you’re ready.'
                            : 'Speak at your own pace. Select Finish answer when ready.'}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Quiet optional fallback only — natural pause auto-advances hands-free! */}
                  <div className="flex shrink-0 items-center gap-1.5 ml-auto justify-end max-sm:w-full">
                    {!sttBlocked && (
                      <button
                        type="button"
                        onClick={() => {
                          setAutoSendEnabled((v) => !v);
                          setAutoSendCountdown(null);
                        }}
                        title="Toggle automatic end-of-speech turn-taking"
                        className={`rounded-full px-2.5 py-1 text-[10.5px] transition ${
                          autoSendEnabled
                            ? 'bg-[#5FD6A8]/12 text-[#5FD6A8]'
                            : 'bg-white/[0.06] text-[#9A97A6] hover:text-white'
                        }`}
                      >
                        {autoSendEnabled ? 'Auto' : 'Manual'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSubmitAnswer}
                      title="Advance immediately instead of waiting for silence"
                      className={`inline-flex min-h-10 items-center gap-1 rounded-full px-4 text-[13px] transition ${
                        !autoSendEnabled || sttBlocked
                          ? 'bg-[#E1F534] font-medium text-[#111114] hover:brightness-95'
                          : 'border border-white/15 bg-white/[0.06] text-[#C8C6D2] hover:bg-white/15 hover:text-white'
                      }`}
                    >
                      <Check size={12} />{' '}
                      {fallbackTypedText
                        ? 'Submit'
                        : sttBlocked && !sttFallbackEnabledRef.current
                          ? 'Skip'
                          : 'Finish answer'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {(phase === 'initializing' || phase === 'thinking' || phase === 'finishing') && (
              <div className="glass-hud inline-flex items-center gap-2.5 rounded-full px-5 py-2.5 text-[13px] text-[#D4D0DC]">
                <Loader2 size={15} className="animate-spin text-[#E1F534]" />
                <span>
                  {phase === 'initializing'
                    ? 'Preparing interview room & warming voice...'
                    : phase === 'thinking'
                      ? `Preparing the next question (${thinkingSec}s)...`
                      : 'Saving local video & grading answers...'}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Strict Proctoring / F11 Lockdown Overlay Modal */}
        {proctorLock && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-lg">
            <div className="w-full max-w-md rounded-[22px] border border-rose-400/35 bg-[#15121A] p-7 text-center shadow-2xl">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-300">
                {proctorLock.mode === 'fs_paused' ? (
                  <AlertTriangle size={22} />
                ) : (
                  <Lock size={22} />
                )}
              </div>
              <h2 className="mt-4 text-[19px] font-medium text-white">{proctorLock.title}</h2>
              <p className="mt-2 text-[13px] leading-relaxed text-[#C7C3D0]">
                {proctorLock.reason}
              </p>

              <div className="mt-4 max-h-28 space-y-1 overflow-y-auto rounded-[12px] border border-white/10 bg-black/50 p-3 text-left text-[11px]">
                {integrityEventsRef.current.slice(-4).map((ev, i) => (
                  <div key={i} className="flex justify-between gap-2 text-rose-200">
                    <span>{ev.detail}</span>
                    <span className="shrink-0 font-mono text-[#9CA3AF]">
                      {fmtTimer(ev.time_sec)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                {proctorLock.mode === 'fs_paused' && (
                  <button
                    type="button"
                    onClick={handleResumeFromFullscreenPause}
                    className="rounded-[10px] bg-[#E1F534] px-4 py-2.5 text-[13px] font-medium text-[#111114]"
                  >
                    Re-enter Fullscreen & Resume
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleFinishSession(historyRef.current)}
                  className="rounded-[10px] bg-rose-500 px-5 py-2.5 text-[13px] font-medium text-white hover:bg-rose-400"
                >
                  End & Submit Report
                </button>
              </div>
            </div>
          </div>
        )}

        {confirmExit && !proctorLock && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="dark-card max-w-sm space-y-4 p-6 text-center">
              <p className="text-[18px] text-white">End interview now?</p>
              <p className="text-[13px] text-[#A8A4B3]">
                {history.length > 0
                  ? `You answered ${history.length} questions. Save your responses and prepare the report?`
                  : 'No answers submitted yet.'}
                {isRecordingLocal ? ' The recording so far will be saved to History.' : ''}
              </p>
              <div className="flex justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmExit(false)}
                  className="rounded-[8px] bg-[#2a2931] px-4 py-2 text-[13px] text-white"
                >
                  Continue
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmExit(false);
                    handleFinishSession(historyRef.current);
                  }}
                  className="rounded-[8px] bg-rose-500 px-4 py-2 text-[13px] font-medium text-white"
                >
                  End & save
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Row 3: Clean Bottom Studio Dock */}
      <footer className="z-30 flex items-center justify-between gap-3 border-t border-white/10 bg-[#08080a] px-5 py-3">
        <div className="hidden items-center gap-2 sm:flex">
          {(session?.questions || []).map((q, idx) => (
            <span
              key={q.id}
              title={q.category}
              className={`h-2 rounded-full transition-all ${
                idx < qIndex
                  ? 'w-2 bg-[#5FD6A8]'
                  : idx === qIndex
                    ? 'w-6 bg-[#E1F534]'
                    : 'w-2 bg-white/20'
              }`}
            />
          ))}
          {isRecordingLocal && (
            <span className="ml-2 inline-flex items-center gap-1.5 rounded-[6px] bg-rose-500/15 px-2 py-0.5 text-[10px] font-medium uppercase text-rose-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
              REC Local
            </span>
          )}
        </div>

        <div className="mx-auto flex items-center gap-2">
          <button
            type="button"
            disabled={Boolean(proctorLock)}
            onClick={toggleMute}
            aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
            className={`flex h-9 w-9 items-center justify-center rounded-[10px] transition disabled:opacity-40 ${
              micMuted
                ? 'bg-rose-500/20 text-rose-300'
                : 'bg-[#1e1e22] text-white hover:bg-[#2a2a30]'
            }`}
          >
            {micMuted ? <MicOff size={16} /> : <Mic size={16} />}
          </button>

          <button
            type="button"
            onClick={() => setShowCaptions((v) => !v)}
            title="Toggle subtitles"
            className={`flex h-9 w-9 items-center justify-center rounded-[10px] transition ${
              showCaptions ? 'bg-[#CBA6E8]/20 text-[#CBA6E8]' : 'bg-[#1e1e22] text-[#A8A4B3]'
            }`}
          >
            <Captions size={16} />
          </button>

          <button
            type="button"
            disabled={Boolean(proctorLock)}
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className={`inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[12px] transition disabled:opacity-40 ${
              isFullscreen
                ? 'bg-[#5FD6A8]/20 text-[#5FD6A8]'
                : 'bg-[#1e1e22] text-white hover:bg-[#2a2a30]'
            }`}
          >
            <Maximize2 size={14} /> {isFullscreen ? 'Fullscreen On' : 'Fullscreen'}
          </button>
        </div>

        <button
          type="button"
          disabled={Boolean(proctorLock)}
          onClick={() => setConfirmExit(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-rose-500/20 px-3.5 text-[12px] font-medium text-rose-200 hover:bg-rose-500/30 disabled:opacity-40"
        >
          <PhoneOff size={14} /> End
        </button>
      </footer>
    </div>
  );
}
