import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Mic,
  Play,
  RefreshCw,
  Sun,
  Volume2,
  Wifi,
  XCircle,
} from 'lucide-react';
import EdgeCaseBanner from '../components/EdgeCaseBanner';
import { checkHealth } from '../lib/api';
import { forceRetryPrewarm, startPrewarm } from '../lib/prewarmer';
import {
  isSpeechRecognitionSupported,
  playTestChime,
  playVoicePreview,
  unlockAudio,
} from '../lib/speech';
import { analyzeFrame, loadVisionModels, measureBrightness } from '../lib/vision';

export default function DeviceCheckPage({ setupData, onBack, onStartRoom, onStatusChange }) {
  const videoRef = useRef(null);
  const waveCanvasRef = useRef(null);
  const brightCanvasRef = useRef(document.createElement('canvas'));
  const streamRef = useRef(null);
  const modelsRef = useRef(null);
  const micRecTimerRef = useRef(null);
  const micStatsRef = useRef({
    peak: 0,
    lastUiTs: 0,
    lastLabelTs: 0,
    label: 'Speak to test mic',
    rmsSmooth: 0,
  });
  const micClipUrlRef = useRef(null);

  const [cameraOk, setCameraOk] = useState(false);
  const [micOk, setMicOk] = useState(false);
  const [speakerOk, setSpeakerOk] = useState(false);
  const [lightingState, setLightingState] = useState({ ok: false, label: 'Checking lighting...' });
  const [faceState, setFaceState] = useState({ ok: false, label: 'Loading face tracker...' });
  const [netState, setNetState] = useState({ ok: false, label: 'Pinging backend...' });
  const [prepState, setPrepState] = useState({
    stage: 'idle',
    label: 'Queued — starts automatically with device check',
    provider: null,
    questionCount: 0,
    voicesReady: 0,
    voicesTotal: 3,
    ready: false,
    error: null,
  });
  const [micQuality, setMicQuality] = useState('Speak to test mic');
  const [micPeak, setMicPeak] = useState(0);
  const [micLevelNow, setMicLevelNow] = useState(0);
  const [testingMicClip, setTestingMicClip] = useState(false);
  const [testingVoice, setTestingVoice] = useState(false);
  const [voiceTestNote, setVoiceTestNote] = useState('');
  const [testingStt, setTestingStt] = useState(false);
  const [sttTestText, setSttTestText] = useState('');
  const [recordingMode, setRecordingMode] = useState('screen'); // 'screen' | 'off'
  const [recordingQuality, setRecordingQuality] = useState(
    (setupData?.config?.length_minutes || 10) >= 20 ? 'compact' : 'standard',
  );
  const [permissionError, setPermissionError] = useState('');

  useEffect(() => {
    if (onStatusChange) onStatusChange('ready');
    return () => {
      if (micClipUrlRef.current) {
        URL.revokeObjectURL(micClipUrlRef.current);
        micClipUrlRef.current = null;
      }
      if (micRecTimerRef.current) clearTimeout(micRecTimerRef.current);
    };
  }, [onStatusChange]);

  const deviceRequest = useRef(0);
  const micTestRef = useRef(null);
  const handedOffRef = useRef(false);

  const stopStream = () => {
    if (handedOffRef.current) return;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const requestDevices = async () => {
    const id = ++deviceRequest.current;
    setCameraOk(false);
    setMicOk(false);
    setPermissionError('');
    micStatsRef.current = {
      peak: 0,
      lastUiTs: 0,
      lastLabelTs: 0,
      label: 'Speak to test mic',
      rmsSmooth: 0,
    };
    setMicPeak(0);
    setMicLevelNow(0);
    setMicQuality('Speak to test mic');
    stopStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (id !== deviceRequest.current || handedOffRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;

      const hasVideo = stream.getVideoTracks().length > 0;
      const hasAudio = stream.getAudioTracks().length > 0;
      setCameraOk(hasVideo);
      setMicOk(hasAudio);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      if (id !== deviceRequest.current || handedOffRef.current) return;
      // Live real-time mic time-domain waveform & RMS quality analysis
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const src = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      const timeData = new Uint8Array(analyser.fftSize);

      let active = true;
      const renderWave = (now) => {
        if (!active || streamRef.current !== stream) {
          audioCtx.close().catch(() => {});
          return;
        }
        analyser.getByteTimeDomainData(timeData);

        let sumSq = 0;
        let maxAbs = 0;
        for (let i = 0; i < timeData.length; i++) {
          const v = (timeData[i] - 128) / 128;
          sumSq += v * v;
          const a = Math.abs(v);
          if (a > maxAbs) maxAbs = a;
        }
        const rms = Math.sqrt(sumSq / timeData.length);
        const stats = micStatsRef.current;
        // Exponential smoothing removes noisy frame-to-frame jitter
        stats.rmsSmooth = stats.rmsSmooth * 0.82 + rms * 0.18;
        const pct = Math.min(100, Math.round(stats.rmsSmooth * 360));
        if (pct > stats.peak) stats.peak = pct;

        // Draw oscilloscope imperatively on canvas — ZERO React re-renders per frame!
        const canvas = waveCanvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);
          // Calm baseline rule
          ctx.strokeStyle = 'rgba(255,255,255,0.08)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, h / 2);
          ctx.lineTo(w, h / 2);
          ctx.stroke();

          ctx.strokeStyle = stats.rmsSmooth > 0.028 ? '#5FD6A8' : '#CBA6E8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          const slice = w / timeData.length;
          for (let i = 0; i < timeData.length; i++) {
            const centered = (timeData[i] - 128) / 128;
            const y = h / 2 + centered * (h * 0.42);
            if (i === 0) ctx.moveTo(0, y);
            else ctx.lineTo(i * slice, y);
          }
          ctx.stroke();
        }

        // Throttle React UI updates to ~4 fps max + hysteresis so text NEVER flickers!
        if (now - stats.lastUiTs >= 250) {
          stats.lastUiTs = now;
          setMicLevelNow((prev) => (Math.abs(prev - pct) >= 3 ? pct : prev));
          setMicPeak((prev) => (stats.peak > prev ? stats.peak : prev));

          let nextLabel;
          if (maxAbs > 0.94) {
            nextLabel = 'Clipping — slightly lower mic gain';
          } else if (stats.rmsSmooth > 0.028) {
            nextLabel = 'Clear speech signal detected';
          } else if (stats.rmsSmooth > 0.01) {
            nextLabel = 'Quiet signal — speak a bit louder';
          } else if (stats.peak > 0) {
            nextLabel = 'Listening — speak to check level';
          } else {
            nextLabel = 'Speak to test mic';
          }

          if (nextLabel !== stats.label && now - stats.lastLabelTs >= 1100) {
            stats.label = nextLabel;
            stats.lastLabelTs = now;
            setMicQuality(nextLabel);
          }
        }

        requestAnimationFrame(renderWave);
      };
      requestAnimationFrame(renderWave);

      return () => {
        active = false;
      };
    } catch (err) {
      if (id !== deviceRequest.current) return;
      stopStream();
      setCameraOk(false);
      setMicOk(false);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setPermissionError(
          'Camera or microphone permission was denied. Allow access in your browser address bar, then click Retry.',
        );
      } else if (err.name === 'NotFoundError') {
        setPermissionError('No camera or microphone found. Connect your devices and click Retry.');
      } else {
        setPermissionError(`Could not access camera/mic: ${err.message}`);
      }
      return () => {};
    }
  };

  useEffect(() => {
    let cleanupMic = null;
    let alive = true;
    Promise.resolve()
      .then(() => (alive ? requestDevices() : null))
      .then((fn) => {
        cleanupMic = fn;
        if (alive) {
          loadVisionModels()
            .then((models) => {
              if (alive) {
                modelsRef.current = models;
                if (!models.faceLandmarker)
                  setFaceState({
                    ok: false,
                    label: 'Tracking unavailable. Check model downloads.',
                  });
              }
            })
            .catch(() => {
              if (alive)
                setFaceState({ ok: false, label: 'Tracker unavailable (lighting check active)' });
            });
        }
      });

    checkHealth()
      .then((res) => {
        if (!alive) return;
        setNetState({
          ok: true,
          label: `Connected · ${res.latencyMs}ms${res.demo_mode ? ' (offline demo LLM)' : ''}`,
        });
      })
      .catch(() => {
        if (!alive) return;
        setNetState({
          ok: false,
          label: 'Backend unreachable — start FastAPI on :8000',
        });
      });

    // Background pre-warm: generate tailored questions + cache Q1-Q3 neural MP3 voices
    // while the candidate checks camera/mic/speaker — so entering the room starts in 0.0s!
    if (setupData?.config) {
      startPrewarm(setupData, (next) => {
        if (alive) setPrepState(next);
      })?.catch(() => {});
    }

    return () => {
      alive = false;
      deviceRequest.current++;
      if (micTestRef.current) {
        const test = micTestRef.current;
        test.onstop = null;
        if (test.state !== 'inactive') test.stop();
        test.stream.getTracks().forEach((t) => t.stop());
        micTestRef.current = null;
      }
      if (cleanupMic) cleanupMic();
      stopStream();
    };
  }, []);

  useEffect(() => {
    if (!cameraOk) return undefined;
    const id = setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;
      const bright = measureBrightness(video, brightCanvasRef.current);
      if (bright !== null) {
        const rounded = Math.round(bright / 5) * 5;
        const nextLight =
          bright < 50
            ? { ok: false, label: `Dim (${rounded}/255) — add front light` }
            : bright > 228
              ? { ok: false, label: `Overexposed (${rounded}/255)` }
              : { ok: true, label: `Good lighting (${rounded}/255)` };
        setLightingState((prev) =>
          prev.ok === nextLight.ok && prev.label === nextLight.label ? prev : nextLight,
        );
      }
      if (modelsRef.current?.faceLandmarker) {
        const res = analyzeFrame(
          video,
          modelsRef.current,
          brightCanvasRef.current,
          performance.now(),
        );
        const nextFace =
          res?.faceCount > 1
            ? { ok: false, label: 'Multiple faces visible. Find a private space.' }
            : !res?.faceDetected
              ? { ok: false, label: 'Center your face in the oval' }
              : !res.framingOk
                ? { ok: false, label: 'Adjust distance inside oval' }
                : { ok: true, label: 'Centered & clearly visible' };
        setFaceState((prev) =>
          prev.ok === nextFace.ok && prev.label === nextFace.label ? prev : nextFace,
        );
      }
    }, 900);
    return () => clearInterval(id);
  }, [cameraOk]);

  // 3-second mic loopback recording so candidate confirms audio is truly captured & processed
  const handleMicLoopbackTest = () => {
    if (!streamRef.current || testingMicClip || !window.MediaRecorder) return;
    try {
      const audioStream = new MediaStream(streamRef.current.getAudioTracks().map((t) => t.clone()));
      const rec = new MediaRecorder(audioStream);
      micTestRef.current = rec;
      const chunks = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      rec.onstop = () => {
        micTestRef.current = null;
        audioStream.getTracks().forEach((t) => t.stop());
        setTestingMicClip(false);
        if (chunks.length > 0) {
          const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
          if (micClipUrlRef.current) URL.revokeObjectURL(micClipUrlRef.current);
          const url = URL.createObjectURL(blob);
          micClipUrlRef.current = url;
          const audio = new Audio(url);
          audio.play().catch(() => {});
        }
      };
      setTestingMicClip(true);
      rec.start();
      micRecTimerRef.current = setTimeout(() => {
        if (rec.state !== 'inactive') rec.stop();
      }, 2800);
    } catch {
      setTestingMicClip(false);
    }
  };

  const handleTestVoice = async () => {
    setTestingVoice(true);
    setVoiceTestNote('Playing interviewer voice...');
    try {
      await playVoicePreview(
        setupData?.config?.voice || 'en-US-AriaNeural',
        'Hi! If you can hear me clearly, your interviewer voice playback is working.',
      );
      setSpeakerOk(true);
      setVoiceTestNote('Voice played — confirm you heard it');
    } catch {
      setVoiceTestNote('Voice failed — check speaker output or browser audio');
    } finally {
      setTestingVoice(false);
    }
  };

  const handleTestStt = () => {
    if (testingStt) return;
    if (!isSpeechRecognitionSupported()) {
      setSttTestText(
        'Browser STT unsupported here — use Chrome/Edge or Type Answer during the call.',
      );
      return;
    }
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    try {
      const rec = new SpeechRec();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = 'en-US';
      setTestingStt(true);
      setSttTestText('Listening... say "Hello testing" now');
      rec.onresult = (ev) => {
        let txt = '';
        for (let i = 0; i < ev.results.length; i++) txt += `${ev.results[i][0]?.transcript || ''} `;
        setSttTestText(`Heard: "${txt.trim()}"`);
      };
      rec.onerror = (ev) => {
        setSttTestText(`Speech error: ${ev.error} (you can use Type Answer inside the room)`);
        setTestingStt(false);
      };
      rec.onend = () => setTestingStt(false);
      rec.start();
    } catch {
      setSttTestText(
        'Could not start speech test — try Chrome/Edge or Type Answer inside the room.',
      );
      setTestingStt(false);
    }
  };

  const canStart = cameraOk && micOk;

  const handleEnterRoom = () => {
    if (!canStart) return;
    // Unlock audio element synchronously on click gesture so AI voice ALWAYS plays after async TTS fetch!
    unlockAudio();
    // Synchronous user-gesture fullscreen request
    document.documentElement.requestFullscreen?.().catch(() => {});
    // Hand off the active MediaStream directly so Windows/Edge never hits webcam re-open locks!
    handedOffRef.current = true;
    const handoffStream = streamRef.current;
    streamRef.current = null;
    onStartRoom(recordingMode, handoffStream, recordingQuality);
  };

  return (
    <main className="qt-page overflow-x-clip px-5 pb-12 pt-24 text-white">
      <div className="film-grain pointer-events-none fixed inset-0" />
      <div className="relative z-10 mx-auto max-w-6xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F]/80 px-2.5 py-1 text-[11px] font-medium text-white">
              Pre-Flight Device &amp; Proctoring Check
            </span>
            <h1 className="mt-2 text-[clamp(24px,3vw,34px)] font-normal leading-[1.1] tracking-[-0.03em]">
              <span className="text-white">Verify camera, mic & audio.</span>{' '}
              <span className="text-[#A8A4B3]">Cam & mic must pass to start.</span>
            </h1>
          </div>
          <p className="qt-caption max-w-3xl">
            The room logs focus changes, fullscreen exits and possible extra faces. Background sound
            can trigger a warning. These events never affect your score. Voice transcription may use
            online services. Camera video stays in this browser.
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#161618] px-3.5 py-2 text-[12.5px] text-white hover:bg-[#232327]"
            >
              <ArrowLeft size={14} /> Edit Setup
            </button>
            <button
              type="button"
              disabled={!canStart}
              onClick={handleEnterRoom}
              className={`inline-flex items-center gap-2 rounded-[10px] px-5 py-2.5 text-[13px] font-medium transition ${
                canStart
                  ? 'bg-[#E1F534] text-[#111114] hover:brightness-95 active:scale-[0.99]'
                  : 'cursor-not-allowed bg-[#1e1e22] text-[#A8A4B3]'
              }`}
            >
              {canStart ? (
                <>
                  Enter Full-Screen Interview <ArrowRight size={15} />
                </>
              ) : (
                'Camera & Mic Required'
              )}
            </button>
          </div>
        </div>

        {permissionError && (
          <div className="mb-6">
            <EdgeCaseBanner
              kind="permission"
              title="Permission needed"
              message={permissionError}
              actionLabel="Retry Check"
              onAction={requestDevices}
            />
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          {/* Camera mirror + Real Audio Oscilloscope */}
          <div className="dark-card space-y-4 p-4">
            <div className="relative aspect-video w-full overflow-hidden rounded-[12px] bg-[#0a0a0d]">
              <video
                ref={videoRef}
                muted
                playsInline
                autoPlay
                className="h-full w-full -scale-x-100 object-cover"
              />
              {!cameraOk && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[#A8A4B3]">
                  <Camera size={32} />
                  <p className="text-[13px]">Waiting for camera access...</p>
                </div>
              )}
              {cameraOk && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div
                    className={`h-[70%] w-[38%] rounded-full border-2 border-dashed transition-colors ${
                      faceState.ok ? 'border-[#5FD6A8]/80' : 'border-white/30'
                    }`}
                  />
                </div>
              )}
              <div className="glass-pill absolute bottom-3 left-3 flex items-center gap-2 rounded-[8px] px-2.5 py-1 text-[11px]">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: cameraOk ? '#5FD6A8' : '#FB7185' }}
                />
                <span>{setupData?.config?.role} · Processed locally</span>
              </div>
            </div>

            {/* Live Processed Mic Oscilloscope + 3s Playback Test */}
            <div className="rounded-[12px] bg-[#0b0b0e] p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <div className="flex items-center gap-2">
                  <Mic size={15} className={micPeak > 10 ? 'text-[#5FD6A8]' : 'text-[#CBA6E8]'} />
                  <span className="text-white">{micQuality}</span>
                  <span className="text-[11px] tabular-nums text-[#A8A4B3]">
                    (Peak hold {micPeak}%)
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!micOk || testingStt}
                    onClick={handleTestStt}
                    className="inline-flex items-center gap-1.5 rounded-[8px] border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-white hover:bg-white/10 disabled:opacity-40"
                  >
                    <Mic size={11} className="text-[#5FD6A8]" />
                    {testingStt ? 'Listening...' : 'Test Speech-to-Text'}
                  </button>
                  <button
                    type="button"
                    disabled={!micOk || testingMicClip}
                    onClick={handleMicLoopbackTest}
                    className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F]/80 px-2.5 py-1 text-[11px] text-white hover:bg-[#494652] disabled:opacity-40"
                  >
                    <Play size={11} className="text-[#E1F534]" />
                    {testingMicClip ? 'Recording 3s...' : 'Record 3s & Hear Mic'}
                  </button>
                </div>
              </div>
              <canvas
                ref={waveCanvasRef}
                width={540}
                height={44}
                className="h-11 w-full rounded bg-black/50"
              />
              <div
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full transition-[width] duration-200"
                  style={{
                    width: `${micLevelNow}%`,
                    backgroundColor: micLevelNow > 30 ? '#5FD6A8' : '#CBA6E8',
                  }}
                />
              </div>
              {sttTestText && <p className="mt-2 text-[12px] text-[#5FD6A8]">{sttTestText}</p>}
            </div>
          </div>

          {/* 5-point Checklist + Local Single-Video Recording Picker */}
          <div className="flex flex-col gap-4">
            <div className="dark-card space-y-2.5 p-5">
              {[
                {
                  icon: Camera,
                  title: 'Camera',
                  required: true,
                  ok: cameraOk,
                  detail: cameraOk ? 'Active (stays in browser)' : 'Blocked or missing',
                },
                {
                  icon: Mic,
                  title: 'Microphone',
                  required: true,
                  ok: micOk,
                  detail: micOk
                    ? micPeak > 10
                      ? 'Audio processed cleanly'
                      : 'Speak briefly to see waveform'
                    : 'Blocked or missing',
                },
                {
                  icon: Volume2,
                  title: 'Speaker test',
                  required: false,
                  ok: speakerOk,
                  detail:
                    voiceTestNote ||
                    (speakerOk ? 'Audio output verified' : 'Hear chime & real AI voice'),
                  action: (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSpeakerOk(playTestChime())}
                        className="rounded-[6px] bg-[#3A383F] px-2.5 py-1 text-[11px] text-white hover:bg-[#4c4952]"
                      >
                        Play chime
                      </button>
                      <button
                        type="button"
                        disabled={testingVoice}
                        onClick={handleTestVoice}
                        className="rounded-[6px] bg-[#E1F534]/15 px-2.5 py-1 text-[11px] text-[#E1F534] hover:bg-[#E1F534]/25 disabled:opacity-50"
                      >
                        {testingVoice ? 'Playing...' : 'Test AI Voice'}
                      </button>
                    </div>
                  ),
                },
                {
                  icon: Sun,
                  title: 'Lighting & face',
                  required: false,
                  ok: lightingState.ok && faceState.ok,
                  detail: `${lightingState.label} · ${faceState.label}`,
                },
                {
                  icon: Wifi,
                  title: 'Backend & internet',
                  required: false,
                  ok: netState.ok,
                  detail: netState.label,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start justify-between gap-3 rounded-[10px] bg-[#0b0b0e] p-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <Icon size={15} className="mt-0.5 shrink-0 text-[#CBA6E8]" />
                      <div>
                        <p className="text-[13px] font-medium text-white">
                          {item.title}{' '}
                          {item.required && (
                            <span className="ml-1 text-[10px] uppercase tracking-[0.06em] text-[#E1F534]">
                              Required
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#A8A4B3]">{item.detail}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.action}
                      {item.ok ? (
                        <CheckCircle2 size={16} className="shrink-0 text-[#5FD6A8]" />
                      ) : (
                        <XCircle
                          size={16}
                          className={`shrink-0 ${item.required ? 'text-rose-400' : 'text-[#A8A4B3]'}`}
                        />
                      )}
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={requestDevices}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-[8px] bg-[#3A383F]/60 px-3 py-2 text-[12px] text-white/90 hover:bg-[#3A383F]"
              >
                <RefreshCw size={13} /> Re-check devices
              </button>
            </div>

            {/* Background Interview Pre-Warm Status Card (Questions + AI Voice cached ahead of time!) */}
            <div className="dark-card space-y-2.5 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      prepState.ready
                        ? 'bg-[#5FD6A8]'
                        : prepState.stage === 'error'
                          ? 'bg-rose-400'
                          : 'animate-pulse bg-[#E1F534]'
                    }`}
                  />
                  <p className="text-[13px] font-medium text-white">
                    {prepState.ready
                      ? 'Interview Ready · Instant Start'
                      : 'Preparing Interview Behind the Scenes'}
                  </p>
                </div>
                {prepState.provider && (
                  <span className="rounded-[6px] bg-white/[0.08] px-2 py-0.5 font-mono text-[10px] text-[#CBA6E8]">
                    {prepState.provider}
                  </span>
                )}
              </div>
              <p className="text-[11.5px] leading-snug text-[#C8C6D2]">{prepState.label}</p>
              {prepState.stage === 'error' && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[10.5px] text-rose-300">{prepState.error}</span>
                  <button
                    type="button"
                    onClick={() => forceRetryPrewarm(setupData, setPrepState)?.catch(() => {})}
                    className="rounded-[6px] bg-[#E1F534] px-2.5 py-1 text-[11px] font-medium text-[#111114]"
                  >
                    Retry Prep
                  </button>
                </div>
              )}
              {!prepState.ready && prepState.stage !== 'error' && (
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#E1F534] transition-all duration-500"
                    style={{
                      width:
                        prepState.stage === 'voice'
                          ? `${45 + Math.round((prepState.voicesReady / Math.max(1, prepState.voicesTotal)) * 55)}%`
                          : '30%',
                    }}
                  />
                </div>
              )}
            </div>

            <div className="dark-card space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[13px] font-medium text-white">Local Session Recording</p>
                  <p className="mt-0.5 text-[11px] text-[#A8A4B3]">
                    Saves AI interviewer + camera + audio to browser IndexedDB (never uploaded).
                  </p>
                </div>
                <div className="flex rounded-[8px] bg-[#0b0b0e] p-0.5 text-[12px]">
                  <button
                    type="button"
                    onClick={() => setRecordingMode('screen')}
                    className={`rounded-[6px] px-3 py-1 transition ${
                      recordingMode === 'screen'
                        ? 'bg-[#E1F534] font-medium text-[#111114]'
                        : 'text-[#A8A4B3]'
                    }`}
                  >
                    On
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecordingMode('off')}
                    className={`rounded-[6px] px-3 py-1 transition ${
                      recordingMode === 'off' ? 'bg-[#3A383F] text-white' : 'text-[#A8A4B3]'
                    }`}
                  >
                    Off
                  </button>
                </div>
              </div>

              {recordingMode === 'screen' && (
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setRecordingQuality('standard')}
                    className={`rounded-[9px] border px-2.5 py-2 text-left transition ${
                      recordingQuality === 'standard'
                        ? 'border-[#CBA6E8] bg-[#CBA6E8]/15 text-white'
                        : 'border-white/10 bg-[#0b0b0e] text-[#A8A4B3]'
                    }`}
                  >
                    <p className="font-medium text-white">Standard · 720p</p>
                    <p className="text-[10px] opacity-80">~950 kbps (~7 MB/min)</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecordingQuality('compact')}
                    className={`rounded-[9px] border px-2.5 py-2 text-left transition ${
                      recordingQuality === 'compact'
                        ? 'border-[#5FD6A8] bg-[#5FD6A8]/12 text-white'
                        : 'border-white/10 bg-[#0b0b0e] text-[#A8A4B3]'
                    }`}
                  >
                    <p className="font-medium text-white">Compact · 540p</p>
                    <p className="text-[10px] opacity-80">~480 kbps (~3.5 MB/min · 20m+)</p>
                  </button>
                </div>
              )}

              <p className="rounded-[8px] border border-amber-400/20 bg-amber-500/5 px-3 py-2 text-[11px] leading-snug text-amber-200">
                <strong>Proctored Mode:</strong> Interview runs fullscreen. Pressing{' '}
                <strong>F11</strong> exits &amp; locks the session immediately; tab switches, focus
                loss, and copy/paste are logged in your report.
              </p>
            </div>

            <button
              type="button"
              disabled={!canStart}
              onClick={handleEnterRoom}
              className={`flex w-full items-center justify-center gap-2 rounded-[10px] px-6 py-3.5 text-[14px] font-medium transition ${
                canStart
                  ? 'bg-[#E1F534] text-[#111114] hover:brightness-95 active:scale-[0.99]'
                  : 'cursor-not-allowed bg-[#1e1e22] text-[#A8A4B3]'
              }`}
            >
              {canStart ? (
                <>
                  Enter Full-Screen Interview <ArrowRight size={16} />
                </>
              ) : (
                'Camera & Mic Required to Start'
              )}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
