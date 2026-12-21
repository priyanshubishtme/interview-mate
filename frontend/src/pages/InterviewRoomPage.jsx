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

function isWindowFullscreen() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  return (
    Boolean(document.fullscreenElement) ||
    window.innerHeight >= window.screen.height - 8
  );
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
  const wasFullscreenRef = useRef(isWindowFullscreen());
  const setupRef = useRef(setupData);
  setupRef.current = setupData;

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
  const [showTypedBox, setShowTypedBox] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [micMuted, setMicMuted] = useState(false);
  const [micBars, setMicBars] = useState(() => new Array(10).fill(12));
  const [history, setHistory] = useState([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [ttsProvider, setTtsProvider] = useState('');
  const [sttNotice, setSttNotice] = useState('');
  const [fullscreenExitedWarning, setFullscreenExitedWarning] = useState(false);
  const [noFaceWarning, setNoFaceWarning] = useState(false);
  const [silenceSec, setSilenceSec] = useState(0);
  const [faceLiveOk, setFaceLiveOk] = useState(false);
  const [bannerError, setBannerError] = useState(null);
  const [cameraError, setCameraError] = useState('');
  const [isRecordingLocal, setIsRecordingLocal] = useState(false);

  const totalQ = session?.questions?.length || 6;
  const persona = setupData?.config?.persona || (/Andrew|Guy|Ryan/i.test(setupData?.config?.voice || '') ? 'male' : 'female');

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

  // Truthful Fullscreen tracking (zero false alarms on F11 or non-gesture entry!)
  useEffect(() => {
    const checkFs = () => {
      const active = isWindowFullscreen();
      if (active) {
        wasFullscreenRef.current = true;
        setFullscreenExitedWarning(false);
      } else if (wasFullscreenRef.current) {
        setFullscreenExitedWarning(true);
        logEvent('fullscreen_exit', 'Exited fullscreen mode');
      }
    };
    document.addEventListener('fullscreenchange', checkFs);
    window.addEventListener('resize', checkFs);
    return () => {
      document.removeEventListener('fullscreenchange', checkFs);
      window.removeEventListener('resize', checkFs);
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
      if (onMetaChange) onMetaChange(null);
    };
  }, [logEvent, onMetaChange]);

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
    setSilenceSec(0);
    turnStartSecRef.current = (Date.now() - startClockRef.current) / 1000;
    speechTrackerRef.current.start();
    visionTrackerRef.current.reset();
    phaseRef.current = 'listening';
    setPhase('listening');

    // Always capture crisp per-turn audio clip on a cloned track for STT fallback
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
        // continue with live SpeechRecognition / typed box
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
              const text = event.results[i][0]?.transcript || '';
              if (event.results[i].isFinal) {
                newFinals += `${text} `;
              } else {
                interim += text;
              }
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
                title: 'Microphone permission needed',
                message: 'Enable microphone access in Chrome/Edge or use the typed answer box below.',
              });
              setShowTypedBox(true);
            } else {
              // e.g., network / service-not-allowed in Brave or restricted environments
              sttDisabledRef.current = true;
              setSttNotice('Browser live-caption service unavailable here — audio is still processed and Whisper/text fallback is ready.');
              setShowTypedBox(true);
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
      }
    }

    // No SpeechRecognition support -> keep typed box handy + Whisper fallback if Groq key exists
    setShowTypedBox(true);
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
    [logEvent, startListening, stopListening],
  );

  // Store latest callbacks in refs so main boot effect runs EXACTLY ONCE!
  const speakQuestionRef = useRef(speakQuestion);
  speakQuestionRef.current = speakQuestion;
  const stopListeningRef = useRef(stopListening);
  stopListeningRef.current = stopListening;

  useEffect(() => {
    let cancelled = false;
    let visionTimer = null;
    let micRaf = null;
    let audioCtx = null;

    const boot = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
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

        // Local WebM session recording (at most 1 video kept locally in IndexedDB)
        if (recordingMode !== 'off' && window.MediaRecorder) {
          try {
            let recordStream = stream;
            if (recordingMode === 'screen' && navigator.mediaDevices.getDisplayMedia) {
              const displayStream = await navigator.mediaDevices.getDisplayMedia({
                video: { frameRate: 24 },
                audio: true,
              });
              screenStreamRef.current = displayStream;
              recordStream = new MediaStream([
                ...displayStream.getVideoTracks(),
                ...stream.getAudioTracks(),
              ]);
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
            logEvent('recording_skipped', 'Local recording skipped; audio/transcript metrics still saved');
          }
        }

        // Real-time Web Audio RMS + 10-band visualizer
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
                bars.push(Math.max(12, Math.min(100, Math.round((raw / 180) * 100))));
              }
              setMicBars(bars);
            }
          }
          micRaf = requestAnimationFrame(tickMic);
        };
        micRaf = requestAnimationFrame(tickMic);
      } catch (err) {
        setCameraError(
          err.name === 'NotAllowedError'
            ? 'Camera/microphone permission was denied. You can still reply via text below.'
            : 'Camera unavailable — body language metrics will be marked Not measured.',
        );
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
          if (noFaceSinceRef.current) logEvent('face_recovered', 'Face centered in frame');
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
        const res = await startInterview(setupRef.current.config, setupRef.current.resume);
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
          message: err.message || 'Check that FastAPI is running on port 8000 and your resume is uploaded.',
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
      if (streamRef.current) {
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
              recording_type: videoBlob ? recordingMode : 'none',
              video_blob: videoBlob,
              tts_voice: setupRef.current?.config?.voice || ttsProvider || 'default',
              turns: turnsToScore,
              detection_log: detectionLogRef.current,
              report,
            },
            { keepSingleVideo: true },
          );
        } catch {
          // non-blocking
        }
        onFinished(report);
      } catch (err) {
        setBannerError({
          kind: 'error',
          title: 'Scoring failed',
          message: err.message || 'Your transcript is preserved — click Retry.',
        });
        setPhase('error');
      }
    },
    [onFinished, recordingMode, session, stopListening, ttsProvider],
  );

  const handleSubmitAnswer = async (manualOverride = null) => {
    if (!session) return;

    // Wait briefly for final audio chunk if turnRecorder is active
    const recorder = turnRecorderRef.current;
    stopListening();
    phaseRef.current = 'thinking';
    setPhase('thinking');
    setBannerError(null);

    let answerText =
      manualOverride !== null
        ? manualOverride
        : `${finalTranscriptRef.current} ${interimText}`.trim() || typedDraft.trim();

    if (!answerText && turnAudioChunksRef.current.length > 0) {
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
        // fallback whisper unavailable -> keep blank or typed draft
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

        {/* Contextual banners (never false fullscreen alarm!) */}
        <div className="pointer-events-auto absolute inset-x-0 top-20 z-30 mx-auto flex max-w-2xl flex-col gap-2 px-4">
          {fullscreenExitedWarning && (
            <EdgeCaseBanner
              kind="fullscreen"
              title="Fullscreen exited"
              message="Return to fullscreen for a distraction-free mock interview."
              actionLabel="Re-enter Fullscreen"
              onAction={() => document.documentElement.requestFullscreen?.().catch(() => {})}
            />
          )}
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
              secondaryLabel={history.length > 0 ? 'End & Report' : undefined}
              onSecondary={() => handleFinishSession(history)}
            />
          )}
          {cameraError && <EdgeCaseBanner kind="permission" message={cameraError} />}
          {sttNotice && (
            <div className="rounded-[10px] border border-[#CBA6E8]/30 bg-[#17131e]/90 px-3 py-1.5 text-center text-[11px] text-[#E4CCF7]">
              {sttNotice}
            </div>
          )}
          {phase === 'listening' && silenceSec >= 10 && !liveSpoken && !typedDraft && (
            <EdgeCaseBanner
              kind="silence"
              title="Need a moment?"
              message="Click Repeat Question if you want to hear it again, or type/speak when ready."
              actionLabel="Repeat Question"
              onAction={() => speakQuestion(currentQuestion)}
            />
          )}
          {session?.demo_mode && phase === 'listening' && history.length === 0 && (
            <div className="rounded-[10px] bg-[#3A383F]/65 px-3 py-1.5 text-center text-[11px] text-[#E4CCF7] backdrop-blur-md">
              Offline demo mode — add <code className="text-[#E1F534]">GEMINI_API_KEY</code> in{' '}
              <code>backend/.env</code> for live follow-ups & grading.
            </div>
          )}
        </div>

        {/* Bottom-right rounded "You" camera card */}
        <div className="absolute bottom-24 right-5 z-20 w-[180px] overflow-hidden rounded-[16px] border border-white/15 bg-[#111114] shadow-2xl sm:w-[220px]">
          <div className="relative aspect-[4/3] w-full bg-[#09090b]">
            <video ref={videoRef} muted playsInline autoPlay className="h-full w-full -scale-x-100 object-cover" />
            <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-[6px] bg-black/70 px-2 py-0.5 text-[11px] backdrop-blur-sm">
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

        {/* Bottom-center Live Captions + Live Audio Waveform Bars */}
        {showCaptions && (
          <div className="pointer-events-none absolute inset-x-0 bottom-24 z-20 flex justify-center px-4 sm:px-[240px]">
            <div className="max-w-2xl overflow-hidden rounded-[14px] border border-white/10 bg-black/78 px-5 py-3 text-center backdrop-blur-md">
              <div className="mb-1 flex items-center justify-center gap-2 text-[10px] uppercase tracking-[0.12em] text-[#A8A4B3]">
                <span>{phase === 'listening' ? 'Listening (Live Voice)' : 'AI Interviewer'}</span>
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
                  ? liveSpoken || typedDraft || 'Listening — speak naturally (or click Keyboard to type/edit)...'
                  : captionText}
              </p>
              {phase === 'listening' && silenceSec >= 5 && silenceSec < 10 && !liveSpoken && (
                <p className="mt-1 text-[11px] text-[#F5B942]">Take your time — click Done Speaking when finished.</p>
              )}
            </div>
          </div>
        )}

        {/* Inline Typed / Edit Transcript Fallback Box */}
        {showTypedBox && phase === 'listening' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmitAnswer(typedDraft.trim() || liveSpoken);
            }}
            className="absolute bottom-44 left-1/2 z-30 flex w-[min(540px,92vw)] -translate-x-1/2 gap-2 rounded-[12px] border border-white/15 bg-[#161618]/95 p-2 backdrop-blur-md"
          >
            <input
              type="text"
              value={typedDraft}
              onChange={(e) => setTypedDraft(e.target.value)}
              placeholder={liveSpoken ? `Add or override: "${liveSpoken.slice(0, 36)}..."` : 'Type your answer here...'}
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
      </div>

      {/* Bottom Studio Controls */}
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
              REC ({recordingMode})
            </span>
          )}
          {ttsProvider && (
            <span className="ml-1 inline-flex items-center gap-1 text-[11px] text-[#A8A4B3]">
              <Volume2 size={12} /> {ttsProvider}
            </span>
          )}
        </div>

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
            title="Replay question"
            className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#1e1e22] text-white transition hover:bg-[#2a2a30] disabled:opacity-40"
          >
            <RotateCcw size={16} />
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

          <button
            type="button"
            onClick={() => setShowTypedBox((v) => !v)}
            title="Type or edit answer"
            className={`flex h-10 w-10 items-center justify-center rounded-[10px] transition ${
              showTypedBox ? 'bg-[#CBA6E8]/20 text-[#CBA6E8]' : 'bg-[#1e1e22] text-[#A8A4B3]'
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
            <div className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#1e1e22] px-4 text-[13px] text-[#A8A4B3]">
              {(phase === 'initializing' || phase === 'thinking' || phase === 'finishing') && (
                <Loader2 size={14} className="animate-spin text-[#E1F534]" />
              )}
              <span>
                {phase === 'initializing'
                  ? 'Preparing grounded questions...'
                  : phase === 'speaking'
                    ? 'Interviewer speaking...'
                    : phase === 'thinking'
                      ? 'Evaluating & preparing next...'
                      : phase === 'finishing'
                        ? 'Generating report...'
                        : 'Ready'}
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
