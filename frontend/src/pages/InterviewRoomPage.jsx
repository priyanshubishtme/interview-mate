import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Captions,
  Check,
  FastForward,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  PhoneOff,
  RotateCcw,
  Send,
} from 'lucide-react';
import EdgeCaseBanner from '../components/EdgeCaseBanner';
import ParticleBust from '../components/ParticleBust';
import { checkHealth, finishInterview, startInterview, submitTurn, transcribeFallbackAudio } from '../lib/api';
import { createSpeechTurnTracker } from '../lib/audioMetrics';
import { createSpeaker, isSpeechRecognitionSupported } from '../lib/speech';
import { saveReport } from '../lib/storage';
import { saveSessionRecord } from '../lib/vault';
import { analyzeFrame, createVisionTurnAggregator, loadVisionModels } from '../lib/vision';

export default function InterviewRoomPage({
  setupData,
  initialStream = null,
  recordingMode = 'screen',
  onFinished,
  onExit,
  onStatusChange,
  onMetaChange,
}) {
  const videoRef = useRef(null);
  const brightCanvasRef = useRef(document.createElement('canvas'));
  const streamRef = useRef(null);
  const modelsRef = useRef(null);
  const recognitionRef = useRef(null);
  const turnRecorderRef = useRef(null);
  const turnAudioChunksRef = useRef([]);
  const sessionRecorderRef = useRef(null);
  const sessionChunksRef = useRef([]);
  const screenStreamRef = useRef(null);
  const detectionLogRef = useRef([]);
  const prevDimRef = useRef(false);
  const speakerRef = useRef(null);
  const mouthOpenRef = useRef(0);
  const speechTrackerRef = useRef(createSpeechTurnTracker());
  const visionTrackerRef = useRef(createVisionTurnAggregator());
  const startClockRef = useRef(Date.now());
  const noFaceSinceRef = useRef(null);
  const turnStartSecRef = useRef(0);
  const finishingRef = useRef(false);
  const phaseRef = useRef('initializing');
  const finalTranscriptRef = useRef('');
  const sttDisabledRef = useRef(!isSpeechRecognitionSupported());
  const setupRef = useRef(setupData);
  setupRef.current = setupData;
  const initialStreamRef = useRef(initialStream);
  const sttFallbackEnabledRef = useRef(false);

  const [phase, setPhase] = useState('initializing'); // initializing | speaking | listening | thinking | finishing | error
  phaseRef.current = phase;

  const [session, setSession] = useState(null);
  const [qIndex, setQIndex] = useState(0);
  const [followupsUsed, setFollowupsUsed] = useState(0);
  const [isFollowup, setIsFollowup] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState('');
  const [captionText, setCaptionText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [finalAnswer, setFinalAnswer] = useState('');
  const [typedDraft, setTypedDraft] = useState('');
  const [sttUnavailable, setSttUnavailable] = useState(!isSpeechRecognitionSupported());
  const [showCaptions, setShowCaptions] = useState(true);
  const [micMuted, setMicMuted] = useState(false);
  const [micBars, setMicBars] = useState(() => new Array(10).fill(14));
  const [history, setHistory] = useState([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [noFaceWarning, setNoFaceWarning] = useState(false);
  const [silenceSec, setSilenceSec] = useState(0);
  const [faceLiveOk, setFaceLiveOk] = useState(false);
  const [bannerError, setBannerError] = useState(null);
  const [cameraError, setCameraError] = useState('');
  const [isRecordingLocal, setIsRecordingLocal] = useState(false);
  const [actualRecLabel, setActualRecLabel] = useState('screen+cam');
  const [confirmExit, setConfirmExit] = useState(false);

  const totalQ = session?.questions?.length || 6;
  const persona =
    setupData?.config?.persona ||
    (/Andrew|Guy|Ryan/i.test(setupData?.config?.voice || '') ? 'male' : 'female');

  const logEvent = useCallback((type, detail) => {
    detectionLogRef.current.push({
      time_sec: Number(((Date.now() - startClockRef.current) / 1000).toFixed(1)),
      type,
      detail,
    });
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
    const s = Math.max(0, Math.floor(elapsedSec));
    const timerStr = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    if (onMetaChange) {
      onMetaChange({
        questionLabel: `Q${Math.min(qIndex + 1, totalQ)}/${totalQ}`,
        elapsedLabel: timerStr,
      });
    }
  }, [qIndex, totalQ, elapsedSec, onMetaChange]);

  useEffect(() => {
    const id = setInterval(() => {
      setElapsedSec((Date.now() - startClockRef.current) / 1000);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
      if (onMetaChange) onMetaChange(null);
    };
  }, [onMetaChange]);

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

  const startListening = useCallback(() => {
    stopListening();
    setBannerError(null);
    finalTranscriptRef.current = '';
    setFinalAnswer('');
    setInterimText('');
    setTypedDraft('');
    setSilenceSec(0);
    turnStartSecRef.current = (Date.now() - startClockRef.current) / 1000;
    speechTrackerRef.current.start();
    visionTrackerRef.current.reset();
    phaseRef.current = 'listening';
    setPhase('listening');

    // Record cloned turn audio track for Whisper fallback
    if (streamRef.current && window.MediaRecorder && streamRef.current.getAudioTracks().length > 0) {
      try {
        const clonedAudio = new MediaStream(streamRef.current.getAudioTracks().map((t) => t.clone()));
        turnAudioChunksRef.current = [];
        const mr = new MediaRecorder(clonedAudio);
        mr.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) turnAudioChunksRef.current.push(ev.data);
        };
        mr.onstop = () => clonedAudio.getTracks().forEach((t) => t.stop());
        mr.start(500);
        turnRecorderRef.current = mr;
      } catch {
        // continue cleanly
      }
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec && !sttDisabledRef.current) {
      try {
        const launchRecognizer = () => {
          if (phaseRef.current !== 'listening') return;
          const rec = new SpeechRec();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = 'en-US';

          rec.onresult = (event) => {
            let newFinals = '';
            let interim = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const txt = event.results[i][0]?.transcript || '';
              if (event.results[i].isFinal) newFinals += `${txt} `;
              else interim += txt;
            }
            if (newFinals) {
              finalTranscriptRef.current = `${finalTranscriptRef.current} ${newFinals}`.trim();
              setFinalAnswer(finalTranscriptRef.current);
            }
            setInterimText(interim.trim());
            setSilenceSec(0);
          };

          rec.onerror = (ev) => {
            if (ev.error === 'no-speech' || ev.error === 'aborted') return;
            if (ev.error === 'not-allowed') {
              setBannerError({
                kind: 'permission',
                title: 'Microphone blocked',
                message: 'Enable microphone permission or type your response below.',
              });
              setSttUnavailable(true);
            } else {
              sttDisabledRef.current = true;
              setSttUnavailable(true);
            }
          };

          rec.onend = () => {
            if (recognitionRef.current === rec && phaseRef.current === 'listening' && !sttDisabledRef.current) {
              setTimeout(launchRecognizer, 150);
            }
          };

          recognitionRef.current = rec;
          rec.start();
        };

        launchRecognizer();
        return;
      } catch {
        sttDisabledRef.current = true;
        setSttUnavailable(true);
      }
    }
    setSttUnavailable(true);
  }, [stopListening]);

  const speakQuestion = useCallback(
    async (text) => {
      stopListening();
      setCurrentQuestion(text);
      setCaptionText(text);
      setInterimText('');
      phaseRef.current = 'speaking';
      setPhase('speaking');

      if (!speakerRef.current) speakerRef.current = createSpeaker();
      logEvent('interviewer_speaking', `Interviewer speaking: "${text.slice(0, 56)}${text.length > 56 ? '...' : ''}"`);
      await speakerRef.current.speak(text, {
        voice: setupRef.current?.config?.voice || 'en-US-AriaNeural',
        onMouthUpdate: (val) => {
          mouthOpenRef.current = val;
        },
        onEnd: () => {
          if (!finishingRef.current && phaseRef.current === 'speaking') {
            logEvent('candidate_listening', 'Listening for candidate response');
            startListening();
          }
        },
      });
    },
    [logEvent, startListening, stopListening],
  );

  // Interrupt AI early & jump straight into listening
  const handleInterruptAndSpeak = () => {
    if (!speakerRef.current) return;
    speakerRef.current.stop(() => {
      mouthOpenRef.current = 0;
    });
    if (phaseRef.current === 'speaking') {
      startListening();
    }
  };

  const speakQuestionRef = useRef(speakQuestion);
  speakQuestionRef.current = speakQuestion;
  const stopListeningRef = useRef(stopListening);
  stopListeningRef.current = stopListening;

  useEffect(() => {
    let cancelled = false;
    let visionTimer = null;
    let micRaf = null;
    let audioCtx = null;
    let openedFreshStream = false;

    const boot = async () => {
      // Fire question generation + health check in parallel with camera/mic setup
      const interviewPromise = startInterview(setupRef.current.config, setupRef.current.resume);
      checkHealth()
        .then((h) => {
          sttFallbackEnabledRef.current = Boolean(h?.stt_fallback_enabled);
        })
        .catch(() => {});

      let stream = null;
      const handedStream = initialStreamRef.current;
      if (handedStream && handedStream.getTracks().some((t) => t.readyState === 'live')) {
        stream = handedStream;
      } else {
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
              audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            });
            openedFreshStream = true;
            break;
          } catch (err) {
            if (attempt === 0 && (err.name === 'NotReadableError' || err.name === 'AbortError')) {
              await new Promise((r) => setTimeout(r, 300));
              continue;
            }
            if (!cancelled) {
              setCameraError(
                err.name === 'NotAllowedError'
                  ? 'Camera/mic blocked — you can type your responses below.'
                  : 'Camera unavailable — body language metrics will be marked Not measured.',
              );
              setSttUnavailable(true);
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
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        // Local Recording: Screen + Camera PiP + Mic (or Camera+Mic fallback)
        if (recordingMode !== 'off' && window.MediaRecorder) {
          try {
            let recordStream = stream;
            let recTag = 'cam+mic';
            if (recordingMode === 'screen' && navigator.mediaDevices.getDisplayMedia) {
              try {
                const displayStream = await navigator.mediaDevices.getDisplayMedia({
                  video: { frameRate: 24 },
                  audio: true,
                });
                screenStreamRef.current = displayStream;
                recordStream = new MediaStream([
                  ...displayStream.getVideoTracks(),
                  ...stream.getAudioTracks(),
                ]);
                recTag = 'screen+cam+mic';
              } catch {
                recTag = 'cam+mic';
              }
            }
            setActualRecLabel(recTag);
            const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
              ? 'video/webm;codecs=vp9,opus'
              : MediaRecorder.isTypeSupported('video/webm')
                ? 'video/webm'
                : '';
            const rec = new MediaRecorder(recordStream, mime ? { mimeType: mime } : undefined);
            sessionChunksRef.current = [];
            rec.ondataavailable = (ev) => {
              if (ev.data && ev.data.size > 0) sessionChunksRef.current.push(ev.data);
            };
            rec.start(1000);
            sessionRecorderRef.current = rec;
            setIsRecordingLocal(true);
            logEvent('recording_started', `Local ${recTag} recording started`);
          } catch {
            logEvent('recording_skipped', 'Local recording unavailable; transcript & metrics still tracked');
          }
        }

        // Real-time Web Audio analyzer + 10-band visualizer
        try {
          audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          const src = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          const timeBuf = new Uint8Array(analyser.fftSize);
          const freqBuf = new Uint8Array(analyser.frequencyBinCount);

          let lastBarUpdate = 0;
          const tickMic = (now) => {
            if (cancelled) return;
            analyser.getByteTimeDomainData(timeBuf);
            let sumSq = 0;
            for (let i = 0; i < timeBuf.length; i++) {
              const v = (timeBuf[i] - 128) / 128;
              sumSq += v * v;
            }
            const rms = Math.sqrt(sumSq / timeBuf.length);
            const idleSec = speechTrackerRef.current.pushLevel(rms);
            if (phaseRef.current === 'listening') {
              setSilenceSec(Math.floor(idleSec));
              if (now - lastBarUpdate > 75) {
                lastBarUpdate = now;
                analyser.getByteFrequencyData(freqBuf);
                const bars = [];
                for (let b = 0; b < 10; b++) {
                  const raw = freqBuf[b * 3 + 1] || 0;
                  bars.push(Math.max(14, Math.min(100, Math.round((raw / 170) * 100))));
                }
                setMicBars(bars);
              }
            }
            micRaf = requestAnimationFrame(tickMic);
          };
          micRaf = requestAnimationFrame(tickMic);
        } catch {
          // continue cleanly without visualizer if AudioContext fails
        }
      }

      loadVisionModels()
        .then((models) => {
          modelsRef.current = models;
        })
        .catch(() => {});

      visionTimer = setInterval(() => {
        if (cancelled || !videoRef.current || !modelsRef.current) return;
        const sample = analyzeFrame(
          videoRef.current,
          modelsRef.current,
          brightCanvasRef.current,
          performance.now(),
        );
        if (!sample) return;
        visionTrackerRef.current.push(sample);
        if (sample.brightness !== null && sample.brightness < 45 && !prevDimRef.current) {
          prevDimRef.current = true;
          logEvent('dim_lighting', `Dim lighting (${sample.brightness}/255)`);
        } else if (sample.brightness !== null && sample.brightness >= 55 && prevDimRef.current) {
          prevDimRef.current = false;
          logEvent('lighting_ok', `Lighting recovered (${sample.brightness}/255)`);
        }
        if (sample.faceDetected) {
          if (noFaceSinceRef.current) logEvent('face_recovered', 'Face back in frame');
          noFaceSinceRef.current = null;
          setNoFaceWarning(false);
          setFaceLiveOk(sample.framingOk);
        } else {
          setFaceLiveOk(false);
          if (!noFaceSinceRef.current) noFaceSinceRef.current = Date.now();
          if (Date.now() - noFaceSinceRef.current > 2500) {
            if (!noFaceWarning) logEvent('face_lost', 'Face left frame (>2.5s)');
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
        await speakQuestionRef.current(firstText);
      } catch (err) {
        if (cancelled) return;
        setBannerError({
          kind: 'error',
          title: 'Could not start interview',
          message: err.message || 'Check that FastAPI is running on port 8000 and your resume is loaded.',
        });
        setPhase('error');
      }
    };

    boot();

    return () => {
      cancelled = true;
      finishingRef.current = true;
      stopListeningRef.current();
      if (speakerRef.current) speakerRef.current.stop(() => { mouthOpenRef.current = 0; });
      if (visionTimer) clearInterval(visionTimer);
      if (micRaf) cancelAnimationFrame(micRaf);
      if (audioCtx) audioCtx.close().catch(() => {});
      if (sessionRecorderRef.current && sessionRecorderRef.current.state !== 'inactive') {
        try {
          sessionRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
      if (openedFreshStream && streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [logEvent, recordingMode]);

  const handleFinishSession = useCallback(
    async (turnsToScore) => {
      finishingRef.current = true;
      stopListening();
      if (speakerRef.current) speakerRef.current.stop(() => { mouthOpenRef.current = 0; });
      phaseRef.current = 'finishing';
      setPhase('finishing');
      setCaptionText('Saving single local recording & scoring interview...');

      let videoBlob = null;
      if (sessionRecorderRef.current && sessionRecorderRef.current.state !== 'inactive') {
        videoBlob = await new Promise((resolve) => {
          const rec = sessionRecorderRef.current;
          rec.onstop = () => {
            const type = rec.mimeType || 'video/webm';
            resolve(sessionChunksRef.current.length ? new Blob(sessionChunksRef.current, { type }) : null);
          };
          try {
            rec.stop();
          } catch {
            resolve(null);
          }
        });
      } else if (sessionChunksRef.current.length) {
        videoBlob = new Blob(sessionChunksRef.current, { type: 'video/webm' });
      }
      setIsRecordingLocal(false);
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }

      try {
        const totalDurationSec = (Date.now() - startClockRef.current) / 1000;
        const report = await finishInterview({
          session_id: session?.session_id || 'local-session',
          config: setupRef.current.config,
          resume: setupRef.current.resume,
          turns: turnsToScore,
          total_duration_sec: totalDurationSec,
        });
        saveReport(report);
        try {
          await saveSessionRecord(
            {
              session_id: report.session_id,
              role: report.role,
              difficulty: report.difficulty,
              length_minutes: report.length_minutes,
              duration_sec: totalDurationSec,
              recording_type: videoBlob ? actualRecLabel : 'none',
              video_blob: videoBlob,
              tts_voice: setupRef.current?.config?.voice || 'default',
              turns: turnsToScore,
              detection_log: detectionLogRef.current,
              report,
            },
            { keepSingleVideo: true },
          );
        } catch {
          // non-blocking
        }
        onFinished(report, Boolean(videoBlob));
      } catch (err) {
        setBannerError({
          kind: 'error',
          title: 'Scoring failed',
          message: err.message || 'Your answers are safe here — click Retry.',
        });
        setPhase('error');
      }
    },
    [actualRecLabel, onFinished, session, stopListening],
  );

  const handleSubmitAnswer = async (manualOverride = null) => {
    if (!session) return;
    const recorder = turnRecorderRef.current;
    stopListening();
    phaseRef.current = 'thinking';
    setPhase('thinking');
    setBannerError(null);

    let answerText =
      manualOverride !== null
        ? manualOverride
        : `${finalTranscriptRef.current} ${interimText}`.trim() || typedDraft.trim();

    if (!answerText && turnAudioChunksRef.current.length > 0 && sttFallbackEnabledRef.current) {
      try {
        if (recorder && recorder.state !== 'inactive') {
          await new Promise((r) => setTimeout(r, 150));
        }
        const blob = new Blob(turnAudioChunksRef.current, { type: 'audio/webm' });
        if (blob.size > 1200) {
          const sttRes = await transcribeFallbackAudio(blob);
          answerText = sttRes.text || '';
        }
      } catch {
        // fallback STT error
      }
    }

    const speechMetrics = speechTrackerRef.current.finish(answerText);
    const visionMetrics = visionTrackerRef.current.finish();
    const curQ = session.questions[qIndex];

    const newTurn = {
      turn_id: `t${history.length + 1}`,
      question_id: curQ?.id || `q${qIndex + 1}`,
      category: curQ?.category || 'technical',
      is_followup: isFollowup,
      question_text: currentQuestion,
      answer_text: answerText,
      started_at_sec: Number(turnStartSecRef.current.toFixed(2)),
      ended_at_sec: Number(((Date.now() - startClockRef.current) / 1000).toFixed(2)),
      speech_metrics: speechMetrics,
      vision_metrics: visionMetrics,
    };

    const nextHistory = [...history, newTurn];
    setHistory(nextHistory);
    finalTranscriptRef.current = '';
    setFinalAnswer('');
    setInterimText('');
    setTypedDraft('');

    try {
      const decision = await submitTurn({
        session_id: session.session_id,
        config: setupRef.current.config,
        resume: setupRef.current.resume,
        plan: session.questions,
        current_question_index: qIndex,
        followups_used_on_current: followupsUsed,
        history: nextHistory,
        latest_answer: answerText || '(no spoken answer)',
      });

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
      }
      await speakQuestion(decision.spoken_text);
    } catch (err) {
      setBannerError({
        kind: 'error',
        title: 'API turn error',
        message: `${err.message}. Your transcript is preserved.`,
      });
      startListening();
    }
  };

  const toggleMute = () => {
    const next = !micMuted;
    setMicMuted(next);
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const liveSpoken = `${finalAnswer} ${interimText}`.trim();

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-black text-white">
      <div className="film-grain absolute inset-0" />

      <div className="relative flex-1">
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
          className="h-full w-full"
        />

        {/* Contextual banners (never annoying fullscreen error alarm!) */}
        <div className="pointer-events-auto absolute inset-x-0 top-20 z-30 mx-auto flex max-w-2xl flex-col gap-2 px-4">
          {bannerError && (
            <EdgeCaseBanner
              kind={bannerError.kind}
              title={bannerError.title}
              message={bannerError.message}
              actionLabel={phase === 'error' ? 'Back to Setup' : undefined}
              onAction={() => {
                if (phase === 'error') onExit();
                else setBannerError(null);
              }}
              secondaryLabel={history.length > 0 ? 'End & Score' : undefined}
              onSecondary={() => handleFinishSession(history)}
            />
          )}
          {cameraError && <EdgeCaseBanner kind="permission" message={cameraError} />}
          {phase === 'listening' && silenceSec >= 10 && !liveSpoken && !typedDraft && (
            <EdgeCaseBanner
              kind="silence"
              title="Taking a moment?"
              message="Speak your answer aloud (or type below if browser live captions are blocked), then click Submit Answer."
              actionLabel="Repeat Question"
              onAction={() => speakQuestion(currentQuestion)}
            />
          )}
        </div>

        {/* Bottom-right "You" camera card (recorded cleanly with screen capture!) */}
        <div className="absolute bottom-24 right-5 z-20 w-[180px] overflow-hidden rounded-[16px] border border-white/15 bg-[#111114] shadow-2xl sm:w-[220px]">
          <div className="relative aspect-[4/3] w-full bg-[#09090b]">
            <video ref={videoRef} muted playsInline autoPlay className="h-full w-full -scale-x-100 object-cover" />
            <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-[6px] bg-black/75 px-2 py-0.5 text-[11px] backdrop-blur-sm">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: noFaceWarning ? '#F5B942' : faceLiveOk ? '#5FD6A8' : '#A8A4B3' }}
              />
              <span>You</span>
            </div>
            {noFaceWarning && (
              <div className="absolute inset-x-1.5 top-1.5 rounded-[6px] bg-[#1d1609]/90 px-2 py-1 text-center text-[10px] text-[#FDE68A]">
                Face not visible
              </div>
            )}
          </div>
        </div>

        {/* Bottom-center Live Captions + Clear Turn Status */}
        {showCaptions && (
          <div className="pointer-events-none absolute inset-x-0 bottom-24 z-20 flex justify-center px-4 sm:px-[240px]">
            <div className="max-w-2xl overflow-hidden rounded-[14px] border border-white/10 bg-black/80 px-5 py-3 text-center backdrop-blur-md">
              <div className="mb-1 flex items-center justify-center gap-2 text-[10px] uppercase tracking-[0.12em] text-[#A8A4B3]">
                <span className={phase === 'listening' ? 'font-medium text-[#5FD6A8]' : ''}>
                  {phase === 'listening' ? 'Your Turn · Speak Now' : 'AI Interviewer'}
                </span>
                {isFollowup && phase !== 'listening' && (
                  <span className="rounded bg-[#CBA6E8]/20 px-1.5 py-0.5 text-[#CBA6E8]">Follow-up</span>
                )}
                {phase === 'listening' && !micMuted && (
                  <span className="inline-flex h-3 items-end gap-[2px]">
                    {micBars.map((h, i) => (
                      <span
                        key={i}
                        className="w-[2.5px] rounded-full bg-[#5FD6A8] transition-all duration-75"
                        style={{ height: `${Math.max(20, h)}%` }}
                      />
                    ))}
                  </span>
                )}
              </div>
              <p key={`${phase}-${currentQuestion.slice(0, 12)}`} className="caption-slide text-[14px] leading-relaxed text-white sm:text-[15px]">
                {phase === 'listening'
                  ? liveSpoken ||
                    typedDraft ||
                    (sttUnavailable
                      ? 'Browser speech-to-text unavailable here — type below or speak (audio still measured).'
                      : 'Microphone is listening — speak your answer naturally...')
                  : captionText}
              </p>
              {phase === 'listening' && silenceSec >= 5 && silenceSec < 10 && !liveSpoken && (
                <p className="mt-1 text-[11px] text-[#F5B942]">Take your time — click Submit Answer when done.</p>
              )}
            </div>
          </div>
        )}

        {/* Automatic inline transcript box shown ONLY when browser SpeechRecognition isn't returning text */}
        {sttUnavailable && phase === 'listening' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmitAnswer(typedDraft.trim() || liveSpoken);
            }}
            className="absolute bottom-44 left-1/2 z-30 flex w-[min(540px,92vw)] -translate-x-1/2 gap-2 rounded-[12px] border border-[#CBA6E8]/40 bg-[#161618]/95 p-2 backdrop-blur-md"
          >
            <input
              type="text"
              value={typedDraft}
              onChange={(e) => setTypedDraft(e.target.value)}
              placeholder="Live captions unavailable in this browser — type your answer here..."
              className="flex-1 bg-transparent px-2 text-[13px] text-white outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-[8px] bg-[#E1F534] px-3 py-1.5 text-[12px] font-medium text-[#111114]"
            >
              <Send size={13} /> Submit
            </button>
          </form>
        )}

        {/* Exit confirmation overlay */}
        {confirmExit && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="dark-card max-w-sm space-y-4 p-6 text-center">
              <p className="text-[18px] text-white">End interview now?</p>
              <p className="text-[13px] text-[#A8A4B3]">
                {history.length > 0
                  ? `You answered ${history.length} question(s). We can save your recording & generate your report right now.`
                  : 'You have not answered any questions yet. Exiting will return to Setup.'}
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
                    if (history.length > 0) handleFinishSession(history);
                    else onExit();
                  }}
                  className="rounded-[8px] bg-rose-500 px-4 py-2 text-[13px] font-medium text-white"
                >
                  {history.length > 0 ? 'End & Save Report' : 'Leave Room'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Clean Studio Control Bar (no weird keyboard/clutter buttons!) */}
      <div className="z-30 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#08080a]/95 px-5 py-3.5 backdrop-blur-md">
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
            <span className="ml-2 inline-flex items-center gap-1.5 rounded-[6px] bg-rose-500/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em] text-rose-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
              REC ({actualRecLabel})
            </span>
          )}
        </div>

        <div className="mx-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
            className={`flex h-10 w-10 items-center justify-center rounded-[10px] transition ${
              micMuted ? 'bg-rose-500/20 text-rose-300' : 'bg-[#1e1e22] text-white hover:bg-[#2a2a30]'
            }`}
          >
            {micMuted ? <MicOff size={17} /> : <Mic size={17} />}
          </button>

          <button
            type="button"
            onClick={() => setShowCaptions((v) => !v)}
            title="Toggle captions"
            className={`flex h-10 w-10 items-center justify-center rounded-[10px] transition ${
              showCaptions ? 'bg-[#CBA6E8]/20 text-[#CBA6E8]' : 'bg-[#1e1e22] text-[#A8A4B3]'
            }`}
          >
            <Captions size={17} />
          </button>

          {phase === 'speaking' ? (
            <button
              type="button"
              onClick={handleInterruptAndSpeak}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#3A383F] px-4 text-[13px] font-medium text-white transition hover:bg-[#494652]"
            >
              <FastForward size={15} className="text-[#E1F534]" /> Answer Now
            </button>
          ) : phase === 'listening' ? (
            <>
              <button
                type="button"
                onClick={() => speakQuestion(currentQuestion)}
                className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-[#1e1e22] px-3 text-[12px] text-[#A8A4B3] transition hover:text-white"
              >
                <RotateCcw size={13} /> Repeat
              </button>
              <button
                type="button"
                onClick={() => handleSubmitAnswer(null)}
                className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#E1F534] px-5 text-[13px] font-medium text-[#111114] transition hover:brightness-95"
              >
                <Check size={16} /> Submit Answer
              </button>
            </>
          ) : (
            <div className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#1e1e22] px-4 text-[13px] text-[#A8A4B3]">
              <Loader2 size={14} className="animate-spin text-[#E1F534]" />
              <span>
                {phase === 'initializing'
                  ? 'Preparing grounded questions...'
                  : phase === 'thinking'
                    ? 'Thinking of follow-up...'
                    : phase === 'finishing'
                      ? 'Saving recording & report...'
                      : 'Connecting...'}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
              else document.documentElement.requestFullscreen?.().catch(() => {});
            }}
            aria-label="Toggle fullscreen"
            className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#1e1e22] text-white/85 hover:bg-[#2a2a30]"
          >
            <Maximize2 size={16} />
          </button>
          <button
            type="button"
            onClick={() => setConfirmExit(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-rose-500/20 px-3.5 text-[12px] font-medium text-rose-200 transition hover:bg-rose-500/30"
          >
            <PhoneOff size={15} /> End
          </button>
        </div>
      </div>
    </div>
  );
}
