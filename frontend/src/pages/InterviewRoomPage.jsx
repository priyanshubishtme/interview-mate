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
  SlidersHorizontal,
} from 'lucide-react';
import EdgeCaseBanner from '../components/EdgeCaseBanner';
import Logo from '../components/Logo';
import ParticleBust from '../components/ParticleBust';
import { checkHealth, finishInterview, startInterview, submitTurn, transcribeFallbackAudio } from '../lib/api';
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
  initialStream = null,
  recordingMode = 'screen',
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
  const compositorRef = useRef({ recorder: null, chunks: [], timer: null, audioCtx: null });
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
  const sttFallbackEnabledRef = useRef(false);
  const setupRef = useRef(setupData);
  setupRef.current = setupData;
  const initialStreamRef = useRef(initialStream);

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
  const [manualText, setManualText] = useState('');
  const [inputMode, setInputMode] = useState('voice'); // 'voice' | 'hybrid' (voice + editable box)
  const [sttStatusNote, setSttStatusNote] = useState('');
  const [showCaptions, setShowCaptions] = useState(true);
  const [showOptions, setShowOptions] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [micBars, setMicBars] = useState(() => new Array(10).fill(14));
  const [history, setHistory] = useState([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [noFaceWarning, setNoFaceWarning] = useState(false);
  const [faceLiveOk, setFaceLiveOk] = useState(false);
  const [silenceSec, setSilenceSec] = useState(0);
  const [bannerError, setBannerError] = useState(null);
  const [cameraError, setCameraError] = useState('');
  const [isRecordingLocal, setIsRecordingLocal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  );
  const [confirmExit, setConfirmExit] = useState(false);

  // Refs synced for the canvas compositor
  const captionStateRef = useRef({ label: 'AI Interviewer', text: '' });
  captionStateRef.current = {
    label: phase === 'listening' ? 'Your Answer' : 'AI Interviewer',
    text:
      phase === 'listening'
        ? `${finalAnswer} ${interimText}`.trim() || manualText || 'Listening...'
        : captionText,
  };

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
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      clearInterval(id);
      document.removeEventListener('fullscreenchange', onFs);
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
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
    setManualText('');
    setSilenceSec(0);
    turnStartSecRef.current = (Date.now() - startClockRef.current) / 1000;
    speechTrackerRef.current.start();
    visionTrackerRef.current.reset();
    phaseRef.current = 'listening';
    setPhase('listening');

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

    // 1. Primary live voice transcription: run SpeechRecognition cleanly SOLO (no competing MediaRecorder!)
    if (SpeechRec && !sttDisabledRef.current) {
      try {
        const launchRecognizer = () => {
          if (phaseRef.current !== 'listening' || sttDisabledRef.current) return;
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
            sttDisabledRef.current = true;
            setInputMode('hybrid');
            if (ev.error === 'not-allowed') {
              setSttStatusNote('Microphone speech recognition blocked — type or fix permissions.');
            } else {
              setSttStatusNote(
                sttFallbackEnabledRef.current
                  ? 'Browser live captions blocked — recording audio for server transcription + optional text edit.'
                  : 'Browser speech service unavailable here — switch to Voice + Text mode below.',
              );
              // Start fallback audio turn recorder ONLY if SpeechRecognition failed and backend STT exists
              if (sttFallbackEnabledRef.current && streamRef.current?.getAudioTracks().length) {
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
              }
            }
          };

          rec.onend = () => {
            if (recognitionRef.current === rec && phaseRef.current === 'listening' && !sttDisabledRef.current) {
              setTimeout(launchRecognizer, 160);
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

    // 2. Fallback when Web Speech API isn't available
    setInputMode('hybrid');
    if (sttFallbackEnabledRef.current && streamRef.current?.getAudioTracks().length) {
      setSttStatusNote('Recording spoken answer for automatic server transcription (or type below).');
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
      setSttStatusNote('Browser speech-to-text unavailable here — type your response below.');
    }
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

      const res = await speakerRef.current.speak(text, {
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
      // Safety net if speak resolved normally without triggering onEnd
      if (!res?.interrupted && !finishingRef.current && phaseRef.current === 'speaking') {
        startListening();
      }
    },
    [logEvent, startListening, stopListening],
  );

  const handleSkipToSpeak = () => {
    if (speakerRef.current) {
      speakerRef.current.stop(() => {
        mouthOpenRef.current = 0;
      });
    }
    if (phaseRef.current === 'speaking') {
      logEvent('candidate_listening', 'Candidate skipped to answer');
      startListening();
    }
  };

  const speakQuestionRef = useRef(speakQuestion);
  speakQuestionRef.current = speakQuestion;
  const stopListeningRef = useRef(stopListening);
  stopListeningRef.current = stopListening;

  useEffect(() => {
    // Reset refs cleanly on mount so React.StrictMode double-mount never leaves stale cleanup flags!
    finishingRef.current = false;
    phaseRef.current = 'initializing';
    prevDimRef.current = false;
    noFaceSinceRef.current = null;
    detectionLogRef.current = [];
    compositorRef.current = { recorder: null, chunks: [], timer: null, audioCtx: null };

    let cancelled = false;
    let visionTimer = null;
    let micRaf = null;
    let audioCtx = null;
    let openedFreshStream = false;

    const boot = async () => {
      startClockRef.current = Date.now();
      const interviewPromise = startInterview(setupRef.current.config, setupRef.current.resume);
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
              video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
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
                  ? 'Camera/mic blocked — you can respond via the text box below.'
                  : 'Camera unavailable — body language will be marked Not measured.',
              );
              setInputMode('hybrid');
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

        // Zero-Popup In-Page Canvas Compositor Recording!
        // Composites AI Bust + Your Camera PiP + Captions + Mic Audio into ONE .webm
        // WITHOUT calling getDisplayMedia() so Fullscreen NEVER breaks!
        if (recordingMode !== 'off' && window.MediaRecorder) {
          try {
            const recCanvas = document.createElement('canvas');
            recCanvas.width = 1280;
            recCanvas.height = 720;
            const ctx = recCanvas.getContext('2d');

            const drawCompositorFrame = () => {
              ctx.fillStyle = '#06050a';
              ctx.fillRect(0, 0, 1280, 720);

              const webglCanvas = stageContainerRef.current?.querySelector('canvas');
              if (webglCanvas && webglCanvas.width > 0 && webglCanvas.height > 0) {
                const scale = Math.min(1280 / webglCanvas.width, 720 / webglCanvas.height);
                const dw = webglCanvas.width * scale;
                const dh = webglCanvas.height * scale;
                ctx.drawImage(webglCanvas, (1280 - dw) / 2, (720 - dh) / 2, dw, dh);
              }

              // Rounded bottom-right candidate PiP
              const vid = videoRef.current;
              if (vid && vid.readyState >= 2) {
                ctx.save();
                const pw = 240;
                const ph = 180;
                const px = 1280 - pw - 28;
                const py = 720 - ph - 28;
                ctx.beginPath();
                ctx.roundRect(px, py, pw, ph, 16);
                ctx.clip();
                ctx.translate(px + pw, py);
                ctx.scale(-1, 1);
                ctx.drawImage(vid, 0, 0, pw, ph);
                ctx.restore();
              }

              // Live 2-line wrapped caption overlay on recorded video
              const cap = captionStateRef.current;
              if (cap.text) {
                ctx.fillStyle = 'rgba(0,0,0,0.74)';
                ctx.beginPath();
                ctx.roundRect(140, 600, 820, 96, 12);
                ctx.fill();
                ctx.fillStyle = '#CBA6E8';
                ctx.font = '600 13px Inter, sans-serif';
                ctx.fillText(cap.label.toUpperCase(), 164, 624);
                ctx.fillStyle = '#FFFFFF';
                ctx.font = '400 17px Inter, sans-serif';
                const words = cap.text.split(/\s+/);
                let line1 = '';
                let line2 = '';
                for (const w of words) {
                  if (ctx.measureText(`${line1} ${w}`).width < 765 && !line2) {
                    line1 = line1 ? `${line1} ${w}` : w;
                  } else if (ctx.measureText(`${line2} ${w}`).width < 765) {
                    line2 = line2 ? `${line2} ${w}` : w;
                  }
                }
                ctx.fillText(line1, 164, 652);
                if (line2) ctx.fillText(line2, 164, 678);
              }
            };

            const compTimer = setInterval(drawCompositorFrame, 50); // 20 fps
            const canvasStream = recCanvas.captureStream(20);
            const recTracks = [...canvasStream.getVideoTracks(), ...stream.getAudioTracks()];
            const combined = new MediaStream(recTracks);

            const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
              ? 'video/webm;codecs=vp8,opus'
              : MediaRecorder.isTypeSupported('video/webm')
                ? 'video/webm'
                : '';
            const rec = new MediaRecorder(combined, mime ? { mimeType: mime } : undefined);
            compositorRef.current.chunks = [];
            rec.ondataavailable = (ev) => {
              if (ev.data && ev.data.size > 0) compositorRef.current.chunks.push(ev.data);
            };
            rec.start(1000);
            compositorRef.current.recorder = rec;
            compositorRef.current.timer = compTimer;
            if (!cancelled) {
              setIsRecordingLocal(true);
              logEvent('recording_started', 'Local AI + Camera + Mic recording started (in-page)');
            }
          } catch {
            logEvent('recording_skipped', 'Local video recorder unavailable');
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
      if (compositorRef.current.timer) clearInterval(compositorRef.current.timer);
      if (compositorRef.current.recorder && compositorRef.current.recorder.state !== 'inactive') {
        try {
          compositorRef.current.recorder.stop();
        } catch {
          // ignore
        }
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
      setCaptionText('Saving single local recording & building your report...');

      if (compositorRef.current.timer) clearInterval(compositorRef.current.timer);
      let videoBlob = null;
      const rec = compositorRef.current.recorder;
      if (rec && rec.state !== 'inactive') {
        videoBlob = await new Promise((resolve) => {
          rec.onstop = () => {
            const type = rec.mimeType || 'video/webm';
            resolve(
              compositorRef.current.chunks.length
                ? new Blob(compositorRef.current.chunks, { type })
                : null,
            );
          };
          try {
            rec.stop();
          } catch {
            resolve(null);
          }
        });
      } else if (compositorRef.current.chunks.length) {
        videoBlob = new Blob(compositorRef.current.chunks, { type: 'video/webm' });
      }
      setIsRecordingLocal(false);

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
              recording_type: videoBlob ? 'studio_composite' : 'none',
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
          message: err.message || 'Your transcript is safe — click Retry.',
        });
        setPhase('error');
      }
    },
    [onFinished, session, stopListening],
  );

  const handleSubmitAnswer = async () => {
    if (!session) return;
    const recorder = turnRecorderRef.current;
    stopListening();
    phaseRef.current = 'thinking';
    setPhase('thinking');
    setBannerError(null);

    let answerText = `${finalTranscriptRef.current} ${interimText}`.trim();
    if (manualText.trim()) {
      answerText = manualText.trim();
    }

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
        // ignore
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
    setManualText('');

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
        title: 'Turn API error',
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

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const liveSpoken = `${finalAnswer} ${interimText}`.trim();

  return (
    <div className="grid h-[100dvh] w-screen grid-rows-[auto_1fr_auto] overflow-hidden bg-black text-white">
      {/* Row 1: Compact Distraction-Free Top Bar */}
      <header className="z-30 flex items-center justify-between px-4 pt-3 pb-1">
        <div className="glass-pill mx-auto flex items-center gap-3 rounded-[10px] px-3 py-1.5 text-[12px]">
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
                ? 'Interviewer Speaking'
                : phase === 'listening'
                  ? 'Your Turn · Listening'
                  : phase === 'thinking'
                    ? 'Thinking'
                    : phase === 'finishing'
                      ? 'Scoring'
                      : 'Preparing'}
            </span>
          </span>
          <span className="h-3.5 w-px bg-white/15" />
          <span className="tabular-nums text-[#A8A4B3]">{fmtTimer(elapsedSec)}</span>
        </div>
      </header>

      {/* Row 2: Main Video Stage (`min-h-0` prevents pushing Row 3 off-screen!) */}
      <div ref={stageContainerRef} className="relative min-h-0 overflow-hidden">
        <div className="film-grain absolute inset-0" />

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

        {/* Top Error / Camera Alerts */}
        <div className="pointer-events-auto absolute inset-x-0 top-2 z-30 mx-auto flex max-w-xl flex-col gap-2 px-4">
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
        </div>

        {/* Bottom-right "You" Camera PiP */}
        <div className="absolute bottom-4 right-4 z-20 w-[160px] overflow-hidden rounded-[16px] border border-white/15 bg-[#111114] shadow-2xl sm:w-[210px]">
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

        {/* Lower-Center Active Conversation & Turn Card (always stays inside Row 2!) */}
        {showCaptions && (
          <div className="pointer-events-auto absolute inset-x-0 bottom-4 z-20 flex justify-center px-4 sm:px-[230px]">
            <div className="w-full max-w-2xl rounded-[16px] border border-white/12 bg-black/82 px-5 py-3.5 backdrop-blur-md">
              {/* Speaking State */}
              {phase === 'speaking' && (
                <div className="space-y-2.5 text-center">
                  <div className="flex items-center justify-center gap-2 text-[10px] uppercase tracking-[0.12em] text-[#CBA6E8]">
                    <span>AI Interviewer Speaking</span>
                    {isFollowup && <span className="rounded bg-[#CBA6E8]/20 px-1.5 py-0.5">Follow-up</span>}
                  </div>
                  <p className="caption-slide text-[14px] leading-relaxed text-white sm:text-[15px]">
                    {captionText}
                  </p>
                  <button
                    type="button"
                    onClick={handleSkipToSpeak}
                    className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F] px-3.5 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#494652]"
                  >
                    <FastForward size={13} className="text-[#E1F534]" /> Skip & Speak Now
                  </button>
                </div>
              )}

              {/* Listening / Candidate Turn State */}
              {phase === 'listening' && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-2 font-medium uppercase tracking-[0.09em] text-[#5FD6A8]">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#5FD6A8]" />
                      Your Turn — Speak Now
                    </span>
                    <div className="flex items-center gap-2">
                      {!micMuted && (
                        <span className="inline-flex h-3.5 items-end gap-[2px]">
                          {micBars.map((h, i) => (
                            <span
                              key={i}
                              className="w-[2.5px] rounded-full bg-[#5FD6A8] transition-all duration-75"
                              style={{ height: `${Math.max(20, h)}%` }}
                            />
                          ))}
                        </span>
                      )}
                      {silenceSec >= 6 && !liveSpoken && !manualText && (
                        <span className="text-[#F5B942]">Speak aloud or type below</span>
                      )}
                    </div>
                  </div>

                  {/* Current question reminder */}
                  <p className="text-[12px] text-[#A8A4B3]">{currentQuestion}</p>

                  {/* Live spoken transcript + optional/fallback editor */}
                  {inputMode === 'hybrid' ? (
                    <div className="space-y-1.5">
                      {sttStatusNote && <p className="text-[11px] text-[#CBA6E8]">{sttStatusNote}</p>}
                      <textarea
                        rows={2}
                        value={manualText || liveSpoken}
                        onChange={(e) => setManualText(e.target.value)}
                        placeholder="Speak into your mic or type/edit your answer here..."
                        className="w-full resize-none rounded-[10px] border border-white/15 bg-[#121216] p-2.5 text-[13px] text-white outline-none focus:border-[#E1F534]"
                      />
                    </div>
                  ) : (
                    <div className="rounded-[10px] bg-[#121216] px-3 py-2 text-[13px] text-white">
                      {liveSpoken || (
                        <span className="text-[#A8A4B3]">Listening to your microphone...</span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => speakQuestion(currentQuestion)}
                      className="inline-flex items-center gap-1 text-[12px] text-[#A8A4B3] hover:text-white"
                    >
                      <RotateCcw size={12} /> Repeat question
                    </button>
                    <button
                      type="button"
                      onClick={handleSubmitAnswer}
                      className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#E1F534] px-4 py-1.5 text-[12px] font-medium text-[#111114] transition hover:brightness-95"
                    >
                      <Check size={14} /> Submit Answer
                    </button>
                  </div>
                </div>
              )}

              {/* Initializing / Thinking / Finishing */}
              {(phase === 'initializing' || phase === 'thinking' || phase === 'finishing') && (
                <div className="flex items-center justify-center gap-2.5 py-2 text-[13px] text-[#A8A4B3]">
                  <Loader2 size={15} className="animate-spin text-[#E1F534]" />
                  <span>
                    {phase === 'initializing'
                      ? 'Preparing your resume-grounded interview...'
                      : phase === 'thinking'
                        ? 'Reviewing your answer & preparing next...'
                        : 'Saving local video recording & building report...'}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Options Mode Popover */}
        {showOptions && (
          <div className="glass-pill absolute bottom-4 left-4 z-30 w-64 space-y-2.5 rounded-[14px] p-3.5 text-[12px]">
            <p className="text-[10px] uppercase tracking-[0.09em] text-[#A8A4B3]">Interview Options Mode</p>
            <button
              type="button"
              onClick={() => setInputMode('voice')}
              className={`w-full rounded-[8px] px-3 py-2 text-left transition ${
                inputMode === 'voice' ? 'bg-[#E1F534] font-medium text-[#111114]' : 'bg-black/40 text-white'
              }`}
            >
              Voice Only (Hands-free captions)
            </button>
            <button
              type="button"
              onClick={() => setInputMode('hybrid')}
              className={`w-full rounded-[8px] px-3 py-2 text-left transition ${
                inputMode === 'hybrid' ? 'bg-[#E1F534] font-medium text-[#111114]' : 'bg-black/40 text-white'
              }`}
            >
              Voice + Text Editor Mode
            </button>
          </div>
        )}

        {confirmExit && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="dark-card max-w-sm space-y-4 p-6 text-center">
              <p className="text-[18px] text-white">End interview now?</p>
              <p className="text-[13px] text-[#A8A4B3]">
                {history.length > 0
                  ? `You answered ${history.length} question(s). Save your recording & view your report now?`
                  : 'You have not answered any questions yet.'}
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
                  {history.length > 0 ? 'End & Score' : 'Leave Room'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Row 3: Guaranteed-Visible Bottom Studio Dock (never clipped!) */}
      <footer className="z-30 flex items-center justify-between gap-3 border-t border-white/10 bg-[#08080a] px-5 py-3">
        <div className="hidden items-center gap-2 sm:flex">
          {(session?.questions || []).map((q, idx) => (
            <span
              key={q.id}
              title={q.category}
              className={`h-2 rounded-full transition-all ${
                idx < qIndex ? 'w-2 bg-[#5FD6A8]' : idx === qIndex ? 'w-6 bg-[#E1F534]' : 'w-2 bg-white/20'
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
            onClick={toggleMute}
            aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
            className={`flex h-9 w-9 items-center justify-center rounded-[10px] transition ${
              micMuted ? 'bg-rose-500/20 text-rose-300' : 'bg-[#1e1e22] text-white hover:bg-[#2a2a30]'
            }`}
          >
            {micMuted ? <MicOff size={16} /> : <Mic size={16} />}
          </button>

          <button
            type="button"
            onClick={() => setShowCaptions((v) => !v)}
            title="Toggle captions"
            className={`flex h-9 w-9 items-center justify-center rounded-[10px] transition ${
              showCaptions ? 'bg-[#CBA6E8]/20 text-[#CBA6E8]' : 'bg-[#1e1e22] text-[#A8A4B3]'
            }`}
          >
            <Captions size={16} />
          </button>

          <button
            type="button"
            onClick={() => setShowOptions((v) => !v)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[12px] transition ${
              showOptions ? 'bg-[#E1F534] font-medium text-[#111114]' : 'bg-[#1e1e22] text-white hover:bg-[#2a2a30]'
            }`}
          >
            <SlidersHorizontal size={14} /> Options
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className={`inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[12px] transition ${
              isFullscreen ? 'bg-[#5FD6A8]/20 text-[#5FD6A8]' : 'bg-[#1e1e22] text-white hover:bg-[#2a2a30]'
            }`}
          >
            <Maximize2 size={14} /> {isFullscreen ? 'Fullscreen On' : 'Fullscreen'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setConfirmExit(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-rose-500/20 px-3.5 text-[12px] font-medium text-rose-200 hover:bg-rose-500/30"
        >
          <PhoneOff size={14} /> End
        </button>
      </footer>
    </div>
  );
}
