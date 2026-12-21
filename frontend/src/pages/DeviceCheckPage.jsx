import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Mic,
  RefreshCw,
  Sun,
  Volume2,
  Wifi,
  XCircle,
} from 'lucide-react';
import EdgeCaseBanner from '../components/EdgeCaseBanner';
import { checkHealth } from '../lib/api';
import { playTestChime } from '../lib/speech';
import { analyzeFrame, loadVisionModels, measureBrightness } from '../lib/vision';

export default function DeviceCheckPage({ setupData, onBack, onStartRoom, onStatusChange }) {
  const videoRef = useRef(null);
  const brightCanvasRef = useRef(document.createElement('canvas'));
  const streamRef = useRef(null);
  const modelsRef = useRef(null);

  const [cameraOk, setCameraOk] = useState(false);
  const [micOk, setMicOk] = useState(false);
  const [speakerOk, setSpeakerOk] = useState(false);
  const [lightingState, setLightingState] = useState({ ok: false, label: 'Checking...', brightness: null });
  const [faceState, setFaceState] = useState({ ok: false, label: 'Loading tracker...' });
  const [netState, setNetState] = useState({ ok: false, label: 'Checking...', latencyMs: null, demoMode: false });
  const [micLevel, setMicLevel] = useState(0);
  const [micPeak, setMicPeak] = useState(0);
  const [recordingMode, setRecordingMode] = useState('camera'); // 'camera' | 'screen' | 'off'
  const [permissionError, setPermissionError] = useState('');

  useEffect(() => {
    if (onStatusChange) onStatusChange('ready');
  }, [onStatusChange]);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const requestDevices = async () => {
    setPermissionError('');
    stopStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;

      const hasVideo = stream.getVideoTracks().length > 0;
      const hasAudio = stream.getAudioTracks().length > 0;
      setCameraOk(hasVideo);
      setMicOk(hasAudio);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      // Live mic meter
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const src = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);

      let active = true;
      const sampleMic = () => {
        if (!active || !streamRef.current) {
          audioCtx.close().catch(() => {});
          return;
        }
        analyser.getByteFrequencyData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i];
        const norm = Math.min(100, Math.round((sum / buf.length / 80) * 100));
        setMicLevel(norm);
        setMicPeak((prev) => Math.max(prev, norm));
        requestAnimationFrame(sampleMic);
      };
      requestAnimationFrame(sampleMic);

      return () => {
        active = false;
      };
    } catch (err) {
      setCameraOk(false);
      setMicOk(false);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setPermissionError(
          'Camera or microphone permission was denied. Click the lock/camera icon in your browser address bar, set Camera & Microphone to Allow, then click Retry.',
        );
      } else if (err.name === 'NotFoundError') {
        setPermissionError('No camera or microphone was found on this device. Connect one and click Retry.');
      } else {
        setPermissionError(`Could not access camera/mic: ${err.message}`);
      }
      return () => {};
    }
  };

  // Run device check + backend latency ping
  useEffect(() => {
    let cleanupMic = null;
    requestDevices().then((fn) => {
      cleanupMic = fn;
    });

    checkHealth()
      .then((res) => {
        setNetState({
          ok: true,
          latencyMs: res.latencyMs,
          demoMode: res.demo_mode,
          label: `Connected · ${res.latencyMs}ms${res.demo_mode ? ' (offline demo LLM)' : ''}`,
        });
      })
      .catch(() => {
        setNetState({
          ok: false,
          latencyMs: null,
          demoMode: false,
          label: 'Backend unreachable — start FastAPI on :8000',
        });
      });

    loadVisionModels()
      .then((models) => {
        modelsRef.current = models;
      })
      .catch(() => {
        setFaceState({ ok: false, label: 'Tracker unavailable (lighting check active)' });
      });

    return () => {
      if (cleanupMic) cleanupMic();
      stopStream();
    };
  }, []);

  // Periodic brightness & face-position check (100% local in browser)
  useEffect(() => {
    if (!cameraOk) return undefined;
    const id = setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;
      const bright = measureBrightness(video, brightCanvasRef.current);
      if (bright !== null) {
        if (bright < 52) {
          setLightingState({ ok: false, brightness: bright, label: `Dim (${bright}/255) — add front light` });
        } else if (bright > 225) {
          setLightingState({ ok: false, brightness: bright, label: `Overexposed (${bright}/255)` });
        } else {
          setLightingState({ ok: true, brightness: bright, label: `Good lighting (${bright}/255)` });
        }
      }

      if (modelsRef.current?.faceLandmarker) {
        const res = analyzeFrame(video, modelsRef.current, brightCanvasRef.current, performance.now());
        if (!res?.faceDetected) {
          setFaceState({ ok: false, label: 'No face detected — center yourself' });
        } else if (!res.framingOk) {
          setFaceState({ ok: false, label: 'Adjust distance inside oval' });
        } else {
          setFaceState({ ok: true, label: 'Centered & clearly visible' });
        }
      }
    }, 650);
    return () => clearInterval(id);
  }, [cameraOk]);

  const canStart = cameraOk && micOk;

  const handleStart = () => {
    if (!canStart) return;
    stopStream();
    onStartRoom(recordingMode);
  };

  const handleTestSpeaker = () => {
    const ok = playTestChime();
    setSpeakerOk(ok);
  };

  return (
    <main
      className="min-h-screen px-5 pb-20 pt-24 text-white"
      style={{
        background:
          'radial-gradient(ellipse 65% 45% at 50% 0%, rgba(203,166,232,0.10) 0%, transparent 65%), #000000',
      }}
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F]/85 px-2.5 py-1 text-[11px] font-medium text-white">
              Step 2 of 2 · Pre-Flight Check
            </span>
            <h1 className="mt-3 text-[clamp(30px,4vw,44px)] font-normal leading-[1.08] tracking-[-0.03em]">
              <span className="block text-white">Check your setup.</span>
              <span className="block text-[#A19DAA]">Camera and mic must pass before starting.</span>
            </h1>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#161618] px-3.5 py-2 text-[13px] text-white hover:bg-[#232327]"
          >
            <ArrowLeft size={14} /> Edit Role / Resume
          </button>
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
          {/* Camera preview with oval framing guide */}
          <div className="dark-card relative overflow-hidden p-3">
            <div className="relative aspect-video w-full overflow-hidden rounded-[12px] bg-[#0b0b0d]">
              <video
                ref={videoRef}
                muted
                playsInline
                autoPlay
                className="h-full w-full -scale-x-100 object-cover"
              />
              {!cameraOk && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[#A19DAA]">
                  <Camera size={32} />
                  <p className="text-[13px]">Waiting for camera access...</p>
                </div>
              )}

              {/* Subtle framing guide */}
              {cameraOk && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div
                    className={`h-[70%] w-[38%] rounded-full border-2 border-dashed transition-colors ${
                      faceState.ok ? 'border-[#5FD6A8]/80' : 'border-white/30'
                    }`}
                  />
                </div>
              )}

              {/* Overlay status badge */}
              <div className="glass-pill absolute bottom-3 left-3 flex items-center gap-2 rounded-[8px] px-2.5 py-1 text-[11px]">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: cameraOk ? '#5FD6A8' : '#FB7185' }}
                />
                <span>{setupData?.config?.role || 'Candidate preview'} · Local only</span>
              </div>
            </div>

            {/* Live Mic Level Meter */}
            <div className="mt-4 flex items-center gap-3 px-1">
              <Mic size={16} className={micOk ? 'text-[#5FD6A8]' : 'text-[#A19DAA]'} />
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full transition-all duration-75"
                  style={{
                    width: `${micLevel}%`,
                    backgroundColor: micLevel > 12 ? '#E1F534' : '#CBA6E8',
                  }}
                />
              </div>
              <span className="w-16 text-right text-[11px] tabular-nums text-[#A19DAA]">
                Peak {micPeak}%
              </span>
            </div>
          </div>

          {/* 5-point checklist card */}
          <div className="flex flex-col gap-4">
            <div className="dark-card space-y-3 p-5">
              {[
                {
                  icon: Camera,
                  title: 'Camera',
                  required: true,
                  ok: cameraOk,
                  detail: cameraOk ? 'Video feed active (never uploaded)' : 'Blocked or missing',
                },
                {
                  icon: Mic,
                  title: 'Microphone',
                  required: true,
                  ok: micOk,
                  detail: micOk ? (micPeak > 10 ? 'Voice level detected' : 'Speak briefly to verify level') : 'Blocked or missing',
                },
                {
                  icon: Volume2,
                  title: 'Speaker test',
                  required: false,
                  ok: speakerOk,
                  detail: speakerOk ? 'Test chime played' : 'Click to test audio output',
                  action: (
                    <button
                      type="button"
                      onClick={handleTestSpeaker}
                      className="rounded-[6px] bg-[#3A383F] px-2.5 py-1 text-[11px] text-white hover:bg-[#4b4852]"
                    >
                      Play chime
                    </button>
                  ),
                },
                {
                  icon: Sun,
                  title: 'Lighting & face position',
                  required: false,
                  ok: lightingState.ok && faceState.ok,
                  detail: `${lightingState.label} · ${faceState.label}`,
                },
                {
                  icon: Wifi,
                  title: 'Internet & backend',
                  required: false,
                  ok: netState.ok,
                  detail: netState.label,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start justify-between gap-3 rounded-[12px] bg-black/70 p-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <Icon size={16} className="mt-0.5 shrink-0 text-[#CBA6E8]" />
                      <div>
                        <p className="text-[13px] font-medium text-white">
                          {item.title}{' '}
                          {item.required && (
                            <span className="ml-1 text-[10px] uppercase tracking-[0.06em] text-[#E1F534]">
                              Required
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#A19DAA]">{item.detail}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.action}
                      {item.ok ? (
                        <CheckCircle2 size={17} className="shrink-0 text-[#5FD6A8]" />
                      ) : (
                        <XCircle
                          size={17}
                          className={`shrink-0 ${item.required ? 'text-rose-400' : 'text-[#A19DAA]'}`}
                        />
                      )}
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={requestDevices}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-[8px] bg-[#3A383F]/60 px-3 py-2 text-[12px] text-white/90 transition hover:bg-[#3A383F]"
              >
                <RefreshCw size={13} /> Re-check devices
              </button>
            </div>

            {/* Local Recording Preference */}
            <div className="dark-card p-4">
              <p className="text-[11px] uppercase tracking-[0.08em] text-[#A19DAA]">
                Local Recording (stored only in browser)
              </p>
              <div className="mt-2.5 grid grid-cols-3 gap-2 text-[12px]">
                {[
                  ['camera', 'Camera + Mic'],
                  ['screen', 'Screen + Mic'],
                  ['off', 'Off'],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setRecordingMode(val)}
                    className={`rounded-[8px] border px-2 py-2 text-center transition ${
                      recordingMode === val
                        ? 'border-[#E1F534] bg-[#E1F534]/10 text-white'
                        : 'border-white/10 bg-[#0b0b0e] text-[#A19DAA] hover:border-white/25'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-[#A19DAA]">
                Saved privately in IndexedDB — view, download, or delete anytime in History.
              </p>
            </div>

            <button
              type="button"
              disabled={!canStart}
              onClick={handleStart}
              className={`flex w-full items-center justify-center gap-2 rounded-[10px] px-6 py-3.5 text-[14px] font-medium transition ${
                canStart
                  ? 'bg-[#E1F534] text-[#111114] hover:brightness-95 active:scale-[0.99]'
                  : 'cursor-not-allowed bg-[#232328] text-[#7c7886]'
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
