import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Captions,
  Check,
  Keyboard,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  PhoneOff,
  RotateCcw,
  Send,
  Volume2,
} from 'lucide-react';
import EdgeCaseBanner from '../components/EdgeCaseBanner';
import ParticleBust from '../components/ParticleBust';
import { finishInterview, startInterview, submitTurn, transcribeFallbackAudio } from '../lib/api';
import { createSpeechTurnTracker } from '../lib/audioMetrics';
import { createSpeaker, isSpeechRecognitionSupported } from '../lib/speech';
import { saveReport } from '../lib/storage';
import { saveSessionRecord } from '../lib/vault';
import { analyzeFrame, createVisionTurnAggregator, loadVisionModels } from '../lib/vision';

function fmtTimer(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function InterviewRoomPage({
  setupData,
  recordingMode = 'camera',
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
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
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

  const [phase, setPhase] = useState('initializing'); // initializing | speaking | listening | thinking | finishing | error
  phaseRef.current = phase;
  const [session, setSession] = useState(null); // { session_id, questions, provider, demo_mode, notice }
  const [qIndex, setQIndex] = useState(0);
  const [followupsUsed, setFollowupsUsed] = useState(0);
  const [isFollowup, setIsFollowup] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState('');
  const [captionText, setCaptionText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [finalAnswer, setFinalAnswer] = useState('');
  const [typedDraft, setTypedDraft] = useState('');
  const [showTypedBox, setShowTypedBox] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [micMuted, setMicMuted] = useState(false);
  const [history, setHistory] = useState([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [ttsProvider, setTtsProvider] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [noFaceWarning, setNoFaceWarning] = useState(false);
  const [silenceSec, setSilenceSec] = useState(0);
  const [faceLiveOk, setFaceLiveOk] = useState(false);
  const [bannerError, setBannerError] = useState(null);
  const [cameraError, setCameraError] = useState('');
  const [isRecordingLocal, setIsRecordingLocal] = useState(false);
  const [usingFallbackStt, setUsingFallbackStt] = useState(!isSpeechRecognitionSupported());

  const logEvent = useCallback((type, detail) => {
    detectionLogRef.current.push({
      time_sec: Number(((Date.now() - startClockRef.current) / 1000).toFixed(1)),
      type,
      detail,
    });
  }, []);

  const totalQ = session?.questions?.length || 6;

  // Sync status & top nav pill meta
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
        elapsedLabel: fmtTimer(elapsedSec),
      });
    }
  }, [qIndex, totalQ, elapsedSec, onMetaChange]);

  useEffect(() => {
    const id = setInterval(() => {
      setElapsedSec((Date.now() - startClockRef.current) / 1000);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active) logEvent('fullscreen_exit', 'Exited fullscreen mode');
    };
    document.addEventListener('fullscreenchange', onFs);
    document.documentElement.requestFullscreen?.().catch(() => setIsFullscreen(false));
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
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
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
  }, []);

  const startListening = useCallback(() => {
    setBannerError(null);
    setFinalAnswer('');
    setInterimText('');
    setSilenceSec(0);
    turnStartSecRef.current = (Date.now() - startClockRef.current) / 1000;
    speechTrackerRef.current.start();
    visionTrackerRef.current.reset();
    setPhase('listening');

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec && !usingFallbackStt) {
      try {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-US';

        let accumulated = '';
        rec.onresult = (event) => {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              accumulated += `${transcript} `;
            } else {
              interim += transcript;
            }
          }
          setFinalAnswer(accumulated.trim());
          setInterimText(interim.trim());
          setSilenceSec(0);
        };
        rec.onerror = (ev) => {
          if (ev.error === 'not-allowed') {
            setBannerError({
              kind: 'permission',
              title: 'Microphone blocked',
              message: 'Allow microphone access in browser settings or type your answer below.',
            });
          } else if (ev.error === 'network' || ev.error === 'service-not-allowed') {
            setUsingFallbackStt(true);
            setShowTypedBox(true);
          }
        };
        rec.onend = () => {
          // Keep live listening active until user clicks Done Speaking
          if (recognitionRef.current === rec) {
            try {
              rec.start();
            } catch {
              // ignore
            }
          }
        };
        recognitionRef.current = rec;
        rec.start();
        return;
      } catch {
        setUsingFallbackStt(true);
      }
    }

    // Fallback MediaRecorder for non-Chromium browsers
    if (streamRef.current && window.MediaRecorder) {
      try {
        audioChunksRef.current = [];
        const mr = new MediaRecorder(streamRef.current);
        mr.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        mr.start();
        mediaRecorderRef.current = mr;
      } catch {
        setShowTypedBox(true);
      }
    } else {
      setShowTypedBox(true);
    }
  }, [usingFallbackStt]);

  const speakQuestion = useCallback(
    async (text) => {
      stopListening();
      setCurrentQuestion(text);
      setCaptionText(text);
      setInterimText('');
      setPhase('speaking');

      if (!speakerRef.current) speakerRef.current = createSpeaker();
      logEvent('interviewer_speaking', `Interviewer speaking: "${text.slice(0, 56)}${text.length > 56 ? '...' : ''}"`);
      await speakerRef.current.speak(text, {
        voice: setupData?.config?.voice || 'en-US-AriaNeural',
        onProvider: (p) => setTtsProvider(p),
        onMouthUpdate: (val) => {
          mouthOpenRef.current = val;
        },
        onEnd: () => {
          if (!finishingRef.current) {
            logEvent('candidate_listening', 'Listening for candidate response');
            startListening();
          }
        },
      });
    },
    [logEvent, setupData?.config?.voice, startListening, stopListening],
  );

  // Initialize camera, MediaPipe, mic analyser, and question plan
  useEffect(() => {
    let cancelled = false;
    let visionTimer = null;
    let micRaf = null;
    let audioCtx = null;

    const boot = async () => {
      // 1. Camera + Mic stream
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        // Start optional local recording (100% browser memory -> IndexedDB, never uploaded!)
        if (recordingMode !== 'off' && window.MediaRecorder) {
          try {
            let recordStream = stream;
            if (recordingMode === 'screen' && navigator.mediaDevices.getDisplayMedia) {
              const displayStream = await navigator.mediaDevices.getDisplayMedia({
                video: { frameRate: 24 },
                audio: true,
              });
              screenStreamRef.current = displayStream;
              const combinedTracks = [
                ...displayStream.getVideoTracks(),
                ...stream.getAudioTracks(),
              ];
              recordStream = new MediaStream(combinedTracks);
            }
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
            logEvent('recording_started', `Local ${recordingMode} recording started`);
          } catch {
            logEvent('recording_skipped', 'Local recording permission declined; continuing without video capture');
          }
        }

        // Local RMS analyser for pause & voice steadiness signals
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const src = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);
        const buf = new Uint8Array(analyser.fftSize);
        const tickMic = () => {
          if (cancelled) return;
          analyser.getByteTimeDomainData(buf);
          let sumSq = 0;
          for (let i = 0; i < buf.length; i++) {
            const v = (buf[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / buf.length);
          const idleSec = speechTrackerRef.current.pushLevel(rms);
          if (phaseRef.current === 'listening') {
            setSilenceSec(Math.floor(idleSec));
          }
          micRaf = requestAnimationFrame(tickMic);
        };
        micRaf = requestAnimationFrame(tickMic);
      } catch (err) {
        setCameraError(
          err.name === 'NotAllowedError'
            ? 'Camera/microphone permission was denied. You can still complete the interview with text answers.'
            : 'Camera unavailable — body language metrics will be marked Not measured.',
        );
      }

      // 2. Load MediaPipe locally (non-blocking)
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
          logEvent('dim_lighting', `Dim lighting detected (${sample.brightness}/255)`);
        } else if (sample.brightness !== null && sample.brightness >= 55 && prevDimRef.current) {
          prevDimRef.current = false;
          logEvent('lighting_ok', `Lighting recovered (${sample.brightness}/255)`);
        }
        if (sample.faceDetected) {
          if (noFaceSinceRef.current) {
            logEvent('face_recovered', 'Candidate face back in frame');
          }
          noFaceSinceRef.current = null;
          setNoFaceWarning(false);
          setFaceLiveOk(sample.framingOk);
        } else {
          setFaceLiveOk(false);
          if (!noFaceSinceRef.current) noFaceSinceRef.current = Date.now();
          if (Date.now() - noFaceSinceRef.current > 2500) {
            if (!noFaceWarning) {
              logEvent('face_lost', 'Face left webcam frame (>2.5s)');
            }
            setNoFaceWarning(true);
          }
        }
      }, 450);

      // 3. Generate grounded question plan
      try {
        const res = await startInterview(setupData.config, setupData.resume);
        if (cancelled) return;
        setSession(res);
        setQIndex(0);
        setFollowupsUsed(0);
        setIsFollowup(false);
        const firstText = `${res.opening_message} ${res.questions[0]?.text || ''}`.trim();
        await speakQuestion(firstText);
      } catch (err) {
        if (cancelled) return;
        setBannerError({
          kind: 'error',
          title: 'Could not reach backend',
          message: err.message || 'Check that FastAPI is running on port 8000.',
        });
        setPhase('error');
      }
    };

    boot();

    return () => {
      cancelled = true;
      finishingRef.current = true;
      stopListening();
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
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [setupData, speakQuestion, stopListening]);

  const handleFinishSession = useCallback(
    async (turnsToScore) => {
      finishingRef.current = true;
      stopListening();
      if (speakerRef.current) speakerRef.current.stop(() => { mouthOpenRef.current = 0; });
      setPhase('finishing');
      setCaptionText('Saving local recording & scoring interview...');

      // Gracefully finalize local .webm recording blob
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
          config: setupData.config,
          resume: setupData.resume,
          turns: turnsToScore,
          total_duration_sec: totalDurationSec,
        });
        saveReport(report);
        // Save full recording + transcript + detection log into local IndexedDB vault
        try {
          await saveSessionRecord({
            session_id: report.session_id,
            role: report.role,
            difficulty: report.difficulty,
            length_minutes: report.length_minutes,
            duration_sec: totalDurationSec,
            recording_type: videoBlob ? recordingMode : 'none',
            video_blob: videoBlob,
            tts_voice: setupData?.config?.voice || ttsProvider || 'default',
            turns: turnsToScore,
            detection_log: detectionLogRef.current,
            report,
          });
        } catch {
          // non-blocking if IndexedDB is blocked in private mode
        }
        onFinished(report);
      } catch (err) {
        setBannerError({
          kind: 'error',
          title: 'Scoring request failed',
          message: err.message || 'Your answers are safe here — click Retry to generate your report.',
        });
        setPhase('error');
      }
    },
    [onFinished, session, setupData, stopListening],
  );

  const handleSubmitAnswer = async (manualOverride = null) => {
    if (!session) return;
    stopListening();
    setPhase('thinking');
    setBannerError(null);

    let answerText =
      manualOverride !== null ? manualOverride : `${finalAnswer} ${interimText}`.trim();

    // Try backend Whisper fallback if browser STT produced nothing and we recorded audio
    if (!answerText && audioChunksRef.current.length > 0 && usingFallbackStt) {
      try {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const sttRes = await transcribeFallbackAudio(blob);
        answerText = sttRes.text || '';
      } catch {
        // user can still type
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
    setFinalAnswer('');
    setInterimText('');
    setTypedDraft('');

    try {
      const decision = await submitTurn({
        session_id: session.session_id,
        config: setupData.config,
        resume: setupData.resume,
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
        message: `${err.message}. Your transcript is preserved — retry or end to view your report.`,
      });
      setPhase('listening');
    }
  };

  const toggleMute = () => {
    const next = !micMuted;
    setMicMuted(next);
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const activeLiveCaption =
    phase === 'listening'
      ? `${finalAnswer} ${interimText}`.trim() || 'Listening — speak your answer naturally...'
      : captionText;

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-black text-white">
      {/* Subtle film grain */}
      <div className="film-grain absolute inset-0" />

      {/* Center calm Particle Bust (NO scroll effects, NO mouse scatter!) */}
      <div className="relative flex-1">
        <ParticleBust
          mode="interview"
          state={phase === 'speaking' ? 'speaking' : phase === 'thinking' || phase === 'finishing' ? 'thinking' : 'listening'}
          mouthOpenRef={mouthOpenRef}
          className="h-full w-full"
        />

        {/* Top contextual banners (only shown on real edge cases) */}
        <div className="pointer-events-auto absolute inset-x-0 top-20 z-30 mx-auto flex max-w-2xl flex-col gap-2 px-4">
          {!isFullscreen && (
            <EdgeCaseBanner
              kind="fullscreen"
              title="Fullscreen exited"
              message="Stay in fullscreen for a distraction-free mock interview."
              actionLabel="Re-enter Fullscreen"
              onAction={() => document.documentElement.requestFullscreen?.().catch(() => {})}
            />
          )}
          {bannerError && (
            <EdgeCaseBanner
              kind={bannerError.kind}
              title={bannerError.title}
              message={bannerError.message}
              actionLabel={phase === 'finishing' || phase === 'error' ? 'Retry' : undefined}
              onAction={() => {
                if (history.length > 0 && phase === 'error') {
                  handleFinishSession(history);
                } else {
                  setBannerError(null);
                  startListening();
                }
              }}
              secondaryLabel="End & Report"
              onSecondary={() => handleFinishSession(history)}
            />
          )}
          {cameraError && (
            <EdgeCaseBanner kind="permission" message={cameraError} />
          )}
          {phase === 'listening' && silenceSec >= 10 && !finalAnswer && !interimText && (
            <EdgeCaseBanner
              kind="silence"
              title="Need a moment?"
              message="Would you like me to repeat the question, or click Done Speaking to move on?"
              actionLabel="Repeat question"
              onAction={() => speakQuestion(currentQuestion)}
            />
          )}
          {session?.demo_mode && phase === 'listening' && history.length === 0 && (
            <div className="rounded-[10px] bg-[#3A383F]/65 px-3 py-1.5 text-center text-[11px] text-[#E4CCF7] backdrop-blur-md">
              Offline demo mode — add a free <code className="text-[#E1F534]">GEMINI_API_KEY</code> in{' '}
              <code>backend/.env</code> for live LLM follow-ups & deep grading.
            </div>
          )}
        </div>

        {/* Bottom-right small rounded "You" camera card */}
        <div className="absolute bottom-24 right-5 z-20 w-[180px] overflow-hidden rounded-[16px] border border-white/15 bg-[#111114] shadow-2xl sm:w-[220px]">
          <div className="relative aspect-[4/3] w-full bg-[#09090b]">
            <video
              ref={videoRef}
              muted
              playsInline
              autoPlay
              className="h-full w-full -scale-x-100 object-cover"
            />
            <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-[6px] bg-black/70 px-2 py-0.5 text-[11px] backdrop-blur-sm">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: noFaceWarning ? '#F5B942' : faceLiveOk ? '#5FD6A8' : '#A19DAA' }}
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

        {/* Bottom-center Live Captions */}
        {showCaptions && (
          <div className="pointer-events-none absolute inset-x-0 bottom-24 z-20 flex justify-center px-4 sm:pr-[240px] sm:pl-[240px]">
            <div className="max-w-2xl overflow-hidden rounded-[14px] bg-black/75 px-5 py-3 text-center backdrop-blur-md">
              <div className="mb-1 flex items-center justify-center gap-2 text-[10px] uppercase tracking-[0.12em] text-[#A19DAA]">
                <span>{phase === 'listening' ? 'Your Answer (Live)' : 'AI Interviewer'}</span>
                {isFollowup && phase !== 'listening' && (
                  <span className="rounded bg-[#CBA6E8]/20 px-1.5 py-0.5 text-[#CBA6E8]">Follow-up</span>
                )}
              </div>
              <p key={`${phase}-${currentQuestion.slice(0, 12)}`} className="caption-slide text-[14px] leading-relaxed text-white sm:text-[15px]">
                {activeLiveCaption}
              </p>
              {phase === 'listening' && silenceSec >= 5 && silenceSec < 10 && !finalAnswer && (
                <p className="mt-1 text-[11px] text-[#F5B942]">Take your time — click Done when ready.</p>
              )}
            </div>
          </div>
        )}

        {/* Emergency typed-answer drawer */}
        {showTypedBox && phase === 'listening' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmitAnswer(typedDraft.trim() || `${finalAnswer} ${interimText}`.trim());
            }}
            className="absolute bottom-44 left-1/2 z-30 flex w-[min(520px,92vw)] -translate-x-1/2 gap-2 rounded-[12px] border border-white/15 bg-[#161618] p-2"
          >
            <input
              type="text"
              value={typedDraft}
              onChange={(e) => setTypedDraft(e.target.value)}
              placeholder="Type your answer if mic captions aren't working..."
              className="flex-1 bg-transparent px-2 text-[13px] text-white outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-[8px] bg-[#E1F534] px-3 py-1.5 text-[12px] font-medium text-[#111114]"
            >
              <Send size={13} /> Send
            </button>
          </form>
        )}
      </div>

      {/* Bottom Studio Control Bar */}
      <div className="z-30 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#0a0a0c]/95 px-5 py-3.5 backdrop-blur-md">
        {/* Progress dots */}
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
              REC Local ({recordingMode})
            </span>
          )}
          {ttsProvider && (
            <span className="ml-2 inline-flex items-center gap-1 text-[11px] text-[#A19DAA]">
              <Volume2 size={12} /> {ttsProvider}
            </span>
          )}
        </div>

        {/* Center primary action */}
        <div className="mx-auto flex items-center gap-2">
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
            onClick={() => speakQuestion(currentQuestion)}
            disabled={!currentQuestion || phase === 'thinking' || phase === 'finishing'}
            title="Replay current question"
            className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#1e1e22] text-white transition hover:bg-[#2a2a30] disabled:opacity-40"
          >
            <RotateCcw size={16} />
          </button>

          <button
            type="button"
            onClick={() => setShowCaptions((v) => !v)}
            title="Toggle live captions"
            className={`flex h-10 w-10 items-center justify-center rounded-[10px] transition ${
              showCaptions ? 'bg-[#CBA6E8]/20 text-[#CBA6E8]' : 'bg-[#1e1e22] text-[#A19DAA]'
            }`}
          >
            <Captions size={17} />
          </button>

          <button
            type="button"
            onClick={() => setShowTypedBox((v) => !v)}
            title="Type answer fallback"
            className={`flex h-10 w-10 items-center justify-center rounded-[10px] transition ${
              showTypedBox ? 'bg-[#CBA6E8]/20 text-[#CBA6E8]' : 'bg-[#1e1e22] text-[#A19DAA]'
            }`}
          >
            <Keyboard size={17} />
          </button>

          {phase === 'listening' ? (
            <button
              type="button"
              onClick={() => handleSubmitAnswer(null)}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#E1F534] px-5 text-[13px] font-medium text-[#111114] transition hover:brightness-95"
            >
              <Check size={16} /> Done Speaking
            </button>
          ) : (
            <div className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#1e1e22] px-4 text-[13px] text-[#A19DAA]">
              {(phase === 'initializing' || phase === 'thinking' || phase === 'finishing') && (
                <Loader2 size={14} className="animate-spin text-[#E1F534]" />
              )}
              <span>
                {phase === 'initializing'
                  ? 'Preparing questions...'
                  : phase === 'speaking'
                    ? 'Interviewer speaking...'
                    : phase === 'thinking'
                      ? 'Thinking of next step...'
                      : phase === 'finishing'
                        ? 'Scoring interview...'
                        : 'Ready'}
              </span>
            </div>
          )}
        </div>

        {/* Right: fullscreen & end call */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) document.exitFullscreen?.();
              else document.documentElement.requestFullscreen?.().catch(() => {});
            }}
            aria-label="Toggle fullscreen"
            className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#1e1e22] text-white/85 hover:bg-[#2a2a30]"
          >
            <Maximize2 size={16} />
          </button>
          <button
            type="button"
            onClick={() => {
              if (history.length > 0) handleFinishSession(history);
              else onExit();
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-rose-500/20 px-3.5 text-[12px] font-medium text-rose-200 transition hover:bg-rose-500/30"
          >
            <PhoneOff size={15} /> End
          </button>
        </div>
      </div>
    </div>
  );
}
