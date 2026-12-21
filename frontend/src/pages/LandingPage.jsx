import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  FileText,
  HardDrive,
  Mic,
  Paperclip,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import ParticleBust from '../components/ParticleBust';

const TYPING_PROMPTS = [
  'Walk me through your FastAPI caching architecture...',
  'Run a 10-minute React & backend mock...',
  'Quiz me on projects straight from my resume...',
];

const CHART_SERIES = {
  Day: [46, 68, 58, 84, 74, 65, 92],
  Week: [58, 64, 71, 68, 79, 85, 90],
  Month: [50, 58, 64, 72, 76, 83, 88],
};

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function easeOut(t) {
  const c = clamp(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOut(t) {
  const c = clamp(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export default function LandingPage({ onNavigate, onStatusChange }) {
  const trackRef = useRef(null);
  const stageRef = useRef(null);
  const panelRef = useRef(null);
  const panelRingRef = useRef(null);
  const heroTitleRef = useRef(null);
  const heroCopyRef = useRef(null);
  const showcaseTitleRef = useRef(null);
  const featureARef = useRef(null);
  const featureBRef = useRef(null);
  const scrollHintRef = useRef(null);
  const floatLeftRef = useRef(null);
  const floatTopRightRef = useRef(null);
  const floatChartRef = useRef(null);
  const floatInputRef = useRef(null);
  const floatToastRef = useRef(null);
  const barRefs = useRef([]);

  const scrollStateRef = useRef({ zoomProgress: 0, shiftX: 0, dissolve: 0, reform: 0 });

  const [persona, setPersona] = useState('female');
  const [timeframe, setTimeframe] = useState('Week');
  const [typedText, setTypedText] = useState('');
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 900 : false,
  );
  const [prefersReduced, setPrefersReduced] = useState(false);

  // Self-typing prompt inside Showcase
  useEffect(() => {
    let pIdx = 0;
    let cIdx = 0;
    let del = false;
    let tid;

    const tick = () => {
      const target = TYPING_PROMPTS[pIdx];
      if (!del) {
        cIdx += 1;
        setTypedText(target.slice(0, cIdx));
        if (cIdx >= target.length) {
          del = true;
          tid = setTimeout(tick, 1800);
          return;
        }
        tid = setTimeout(tick, 44);
      } else {
        cIdx -= 1;
        setTypedText(target.slice(0, cIdx));
        if (cIdx <= 0) {
          del = false;
          pIdx = (pIdx + 1) % TYPING_PROMPTS.length;
          tid = setTimeout(tick, 350);
          return;
        }
        tid = setTimeout(tick, 24);
      }
    };
    tid = setTimeout(tick, 500);
    return () => clearTimeout(tid);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 's' || e.key === 'S') onNavigate('setup');
      if (e.key === 'c' || e.key === 'C') onNavigate('check');
      if (e.key === 'r' || e.key === 'R') onNavigate('report');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onNavigate]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReduced(mq.matches);
    const onResize = () => setIsMobile(window.innerWidth < 900);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (onStatusChange) onStatusChange('ready');
  }, [onStatusChange]);

  // === Lenis-style Desktop Wheel Smoothing + Zero-Reflow GPU Choreography ===
  useEffect(() => {
    if (isMobile || prefersReduced) return undefined;

    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    let targetY = window.scrollY;
    let smoothY = window.scrollY;
    let lastWheelAt = 0;

    const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const onWheel = (e) => {
      if (!isFinePointer || e.ctrlKey) return;
      e.preventDefault();
      const delta = e.deltaMode === 1 ? e.deltaY * 34 : e.deltaY;
      targetY = clamp(targetY + delta * 0.85, 0, maxScroll());
      lastWheelAt = performance.now();
    };

    if (isFinePointer) {
      window.addEventListener('wheel', onWheel, { passive: false });
    }

    let rafId = null;
    let lastTime = performance.now();

    const applyFrame = (p) => {
      // Unhurried 660vh keyframes:
      // 0.00-0.12 Hero
      // 0.12-0.24 Shrink -> 0.24-0.44 Showcase
      // 0.44-0.56 Expand & Zoom Left -> 0.56-0.70 Feature A
      // 0.70-0.83 Dissolve & Pixel Reform Right -> 0.83-1.00 Feature B
      const shrink = easeInOut((p - 0.11) / 0.13);
      const expand = easeInOut((p - 0.44) / 0.12);
      const dissolve = p < 0.77 ? clamp((p - 0.69) / 0.08) : 0;
      const reform = p >= 0.77 ? 1 - easeOut((p - 0.77) / 0.11) : 0;
      const mirror = p >= 0.76 ? 1 : 0;

      scrollStateRef.current.zoomProgress = expand * 0.92;
      scrollStateRef.current.shiftX = expand * (-0.54 + mirror * 1.18);
      scrollStateRef.current.dissolve = dissolve;
      scrollStateRef.current.reform = reform;

      const activeShrink = shrink * (1 - expand);
      if (stageRef.current) {
        stageRef.current.style.backgroundColor = activeShrink > 0.04 ? '#12101A' : '#000000';
      }

      const insetX = activeShrink * 21.5;
      const insetY = activeShrink * 22.5;
      const radius = activeShrink * 24;
      if (panelRef.current) {
        panelRef.current.style.clipPath = `inset(${insetY}% ${insetX}% round ${radius}px)`;
      }
      if (panelRingRef.current) {
        panelRingRef.current.style.opacity = activeShrink.toFixed(3);
        panelRingRef.current.style.inset = `${insetY}% ${insetX}%`;
        panelRingRef.current.style.borderRadius = `${radius}px`;
      }

      const heroFade = 1 - easeOut((p - 0.04) / 0.10);
      if (heroTitleRef.current) {
        heroTitleRef.current.style.opacity = heroFade.toFixed(3);
        heroTitleRef.current.style.transform = `translate3d(0, ${(1 - heroFade) * -32}px, 0)`;
      }
      if (heroCopyRef.current) {
        heroCopyRef.current.style.opacity = heroFade.toFixed(3);
        heroCopyRef.current.style.transform = `translate3d(0, ${(1 - heroFade) * 24}px, 0)`;
        heroCopyRef.current.style.pointerEvents = heroFade > 0.18 ? 'auto' : 'none';
      }
      if (scrollHintRef.current) {
        scrollHintRef.current.style.opacity = clamp(1 - p * 16).toFixed(3);
      }

      const showcaseOp = easeOut((p - 0.21) / 0.07) * (1 - easeOut((p - 0.42) / 0.06));
      if (showcaseTitleRef.current) {
        showcaseTitleRef.current.style.opacity = showcaseOp.toFixed(3);
        showcaseTitleRef.current.style.transform = `translate3d(0, ${(1 - showcaseOp) * 14}px, 0)`;
      }

      const drift = expand * 75;
      const outOp = 1 - expand;
      const setFloat = (el, start, txMul, tyBase) => {
        if (!el) return;
        const enter = easeOut((p - start) / 0.06);
        const op = enter * outOp;
        el.style.opacity = op.toFixed(3);
        el.style.transform = `translate3d(${drift * txMul}px, ${(1 - enter) * 18 + drift * tyBase}px, 0)`;
        el.style.pointerEvents = op > 0.25 ? 'auto' : 'none';
      };

      setFloat(floatLeftRef.current, 0.23, -1, 0);
      setFloat(floatTopRightRef.current, 0.26, 1, -0.35);
      setFloat(floatChartRef.current, 0.29, 1, 0);
      setFloat(floatToastRef.current, 0.34, 1, 0.4);

      if (floatInputRef.current) {
        const enter = easeOut((p - 0.32) / 0.06);
        const op = enter * outOp;
        floatInputRef.current.style.opacity = op.toFixed(3);
        floatInputRef.current.style.transform = `translate3d(-50%, ${(1 - enter) * 18 + drift * 0.7}px, 0)`;
        floatInputRef.current.style.pointerEvents = op > 0.25 ? 'auto' : 'none';
      }

      const barGrowth = easeOut((p - 0.28) / 0.11);
      const barTargets = [38, 48, 55, 62, 70, 78, 90];
      barRefs.current.forEach((bar, i) => {
        if (bar) {
          bar.style.transform = `scaleY(${Math.max(0.02, (barTargets[i] / 100) * barGrowth)})`;
        }
      });

      const featAOp = easeOut((p - 0.52) / 0.07) * (1 - easeOut((p - 0.68) / 0.06));
      if (featureARef.current) {
        featureARef.current.style.opacity = featAOp.toFixed(3);
        featureARef.current.style.transform = `translate3d(0, calc(-50% + ${(1 - featAOp) * 24}px), 0)`;
        featureARef.current.style.pointerEvents = featAOp > 0.25 ? 'auto' : 'none';
      }

      const featBOp = easeOut((p - 0.79) / 0.07);
      if (featureBRef.current) {
        featureBRef.current.style.opacity = featBOp.toFixed(3);
        featureBRef.current.style.transform = `translate3d(0, calc(-50% + ${(1 - featBOp) * 24}px), 0)`;
        featureBRef.current.style.pointerEvents = featBOp > 0.25 ? 'auto' : 'none';
      }
    };

    const tick = (now) => {
      const dt = Math.min(50, now - lastTime);
      lastTime = now;

      if (isFinePointer) {
        // Re-sync targetY if user dragged scrollbar / pressed PgDn / clicked anchor
        if (now - lastWheelAt > 260 && Math.abs(window.scrollY - smoothY) > 3) {
          targetY = window.scrollY;
        }
        const k = 1 - Math.pow(1 - 0.09, dt / 16.67);
        smoothY += (targetY - smoothY) * k;
        if (Math.abs(targetY - smoothY) < 0.4) smoothY = targetY;
        if (Math.abs(window.scrollY - smoothY) >= 0.5) {
          window.scrollTo(0, smoothY);
        }
      } else {
        smoothY = window.scrollY;
      }

      const el = trackRef.current;
      if (el) {
        const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
        const topOffset = el.offsetTop;
        const p = clamp((smoothY - topOffset) / scrollable, 0, 1);
        applyFrame(p);
      }
      rafId = requestAnimationFrame(tick);
    };

    applyFrame(0);
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (isFinePointer) window.removeEventListener('wheel', onWheel);
    };
  }, [isMobile, prefersReduced]);

  const series = CHART_SERIES[timeframe];

  if (isMobile || prefersReduced) {
    return (
      <main className="bg-black text-white">
        <section className="relative flex min-h-screen flex-col justify-between overflow-hidden px-5 pb-12 pt-24">
          <div className="pixel-greeting text-center text-[13vw] text-[#A8A4B3]/70">INTERVIEW</div>
          <div className="relative mx-auto -mt-8 h-[360px] w-full max-w-md">
            <ParticleBust persona={persona} mode="interview" state="ready" className="h-full w-full" />
          </div>
          <div className="space-y-3">
            <span className="inline-block rounded-[8px] bg-[#3A383F]/80 px-2.5 py-1 text-[11px] font-medium">
              AI Video Mock · v1.0
            </span>
            <p className="max-w-md text-[22px] leading-snug tracking-tight">
              <span className="block text-white">Speak aloud to an AI interviewer.</span>
              <span className="block text-white">Questions grounded in your resume.</span>
              <span className="block text-[#A8A4B3]">Private video & local recordings.</span>
            </p>
            <button
              type="button"
              onClick={() => onNavigate('setup')}
              className="mt-2 inline-flex items-center gap-2 rounded-[8px] bg-[#E1F534] px-5 py-2.5 text-[14px] font-medium text-[#111114]"
            >
              Start Interview <ArrowUpRight size={16} />
            </button>
          </div>
        </section>

        <SiteFooter onNavigate={onNavigate} />
      </main>
    );
  }

  return (
    <div className="bg-black text-white">
      <div ref={trackRef} className="relative" style={{ height: '660vh' }}>
        <div
          ref={stageRef}
          className="sticky top-0 h-screen w-full overflow-hidden transition-colors duration-300"
          style={{ backgroundColor: '#000000' }}
        >
          <div id="showcase" className="pointer-events-none absolute top-[20%] h-px w-px" />
          <div id="feature-a" className="pointer-events-none absolute top-[58%] h-px w-px" />

          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 68% 60% at 50% 50%, rgba(203,166,232,0.12) 0%, transparent 70%)',
            }}
          />

          <div
            ref={panelRef}
            className="gpu-layer absolute inset-0 overflow-hidden"
            style={{
              background:
                'radial-gradient(ellipse 72% 62% at 50% 42%, #13101b 0%, #060509 55%, #000000 100%)',
            }}
          >
            <div className="film-grain absolute inset-0" />

            {/* Giant stair-stepped Hero Greeting behind bust */}
            <div
              ref={heroTitleRef}
              className="gpu-layer pointer-events-none absolute inset-x-0 top-[10%] flex justify-center overflow-hidden px-4"
            >
              <h1 className="pixel-greeting select-none text-[clamp(80px,13.4vw,204px)] text-[#A8A4B3]/65">
                INTERVIEW
              </h1>
            </div>

            {/* 3D Depth-Grid Portrait Bust */}
            <div className="absolute inset-0">
              <ParticleBust
                persona={persona}
                mode="landing"
                state="ready"
                scrollStateRef={scrollStateRef}
                className="h-full w-full"
              />
            </div>

            {/* Hero Bottom-Left Copy + quick Persona preview switch */}
            <div ref={heroCopyRef} className="gpu-layer absolute bottom-10 left-10 max-w-md space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F]/80 px-2.5 py-1 text-[11px] font-medium text-white">
                  <Sparkles size={12} className="text-[#E1F534]" /> AI Video Interviewer
                </span>
                <div className="flex rounded-[8px] bg-[#1b1a22] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setPersona('female')}
                    className={`rounded-[6px] px-2 py-0.5 transition ${
                      persona === 'female' ? 'bg-[#CBA6E8] font-medium text-[#111114]' : 'text-[#A8A4B3] hover:text-white'
                    }`}
                  >
                    Female
                  </button>
                  <button
                    type="button"
                    onClick={() => setPersona('male')}
                    className={`rounded-[6px] px-2 py-0.5 transition ${
                      persona === 'male' ? 'bg-[#E1F534] font-medium text-[#111114]' : 'text-[#A8A4B3] hover:text-white'
                    }`}
                  >
                    Male
                  </button>
                </div>
              </div>
              <p className="text-[22px] font-normal leading-[1.28] tracking-[-0.02em]">
                <span className="block text-white">Speak aloud to a real AI interviewer.</span>
                <span className="block text-white">Questions grounded in your resume.</span>
                <span className="block text-[#A8A4B3]">Private video & local recordings.</span>
              </p>
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('setup')}
                  className="inline-flex items-center gap-2 rounded-[8px] bg-[#E1F534] px-4 py-2 text-[13px] font-medium text-[#111114] transition hover:brightness-95 active:scale-[0.98]"
                >
                  Start Mock Interview <ArrowUpRight size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('history')}
                  className="rounded-[8px] bg-[#3A383F]/70 px-4 py-2 text-[13px] text-white transition hover:bg-[#3A383F]"
                >
                  Local Vault
                </button>
              </div>
            </div>

            {/* Showcase Inner Headline */}
            <div
              ref={showcaseTitleRef}
              className="gpu-layer pointer-events-none absolute inset-x-0 top-[25%] flex flex-col items-center text-center"
              style={{ opacity: 0 }}
            >
              <span className="rounded-[8px] bg-[#3A383F]/80 px-2.5 py-1 text-[11px] font-medium text-white">
                Studio Flow
              </span>
              <h2 className="mt-2.5 text-[clamp(24px,2.7vw,36px)] font-normal leading-[1.12] tracking-[-0.03em]">
                <span className="block text-white">Everything you need for</span>
                <span className="block text-[#A8A4B3]">calm, focused interview reps.</span>
              </h2>
            </div>

            {/* Feature A: Right column (Portrait zoomed left) */}
            <div
              ref={featureARef}
              className="gpu-layer absolute right-[6%] top-1/2 flex w-[41%] max-w-[490px] flex-col gap-4"
              style={{ opacity: 0, pointerEvents: 'none' }}
            >
              <span className="w-fit rounded-[8px] bg-[#3A383F]/80 px-2.5 py-1 text-[11px] font-medium text-white">
                Resume Intelligence
              </span>
              <h2 className="text-[clamp(28px,3.1vw,42px)] font-normal leading-[1.1] tracking-[-0.03em]">
                <span className="block text-white">Questions from your resume.</span>
                <span className="block text-[#A8A4B3]">Never invented facts.</span>
              </h2>
              <p className="text-[14px] leading-relaxed text-[#A8A4B3]">
                Upload a PDF or DOCX. InterviewMate extracts your real projects and builds a natural
                spoken arc with follow-ups — blocking missing resumes by default.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {['Introduction', 'Resume Projects', 'Technical', 'Behavioral', 'Follow-ups'].map((chip) => (
                  <span
                    key={chip}
                    className="rounded-[8px] bg-[#3A383F]/75 px-2.5 py-1 text-[11px] text-white/90"
                  >
                    {chip}
                  </span>
                ))}
              </div>

              <div className="dark-card p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-[#A8A4B3]">Answer depth trend</p>
                    <p className="text-[18px] font-medium tabular-nums text-white">
                      {series[series.length - 1]}/100
                    </p>
                  </div>
                  <div className="flex rounded-[8px] bg-black/60 p-0.5 text-[11px]">
                    {['Day', 'Week', 'Month'].map((tf) => (
                      <button
                        key={tf}
                        type="button"
                        onClick={() => setTimeframe(tf)}
                        className={`rounded-[6px] px-2.5 py-1 transition ${
                          timeframe === tf ? 'bg-[#3A383F] text-white' : 'text-[#A8A4B3] hover:text-white'
                        }`}
                      >
                        {tf}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-4 flex h-24 items-end gap-2">
                  {series.map((val, i) => (
                    <div
                      key={i}
                      className="flex-1 rounded-t-[5px] transition-all duration-300"
                      style={{
                        height: `${val}%`,
                        backgroundColor: i === series.length - 1 ? '#E1F534' : '#CBA6E8',
                        opacity: i === series.length - 1 ? 1 : 0.72,
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Feature B: Left column (Re-formed glowing pixel close-up sits cleanly on right half!) */}
            <div
              ref={featureBRef}
              className="gpu-layer absolute left-[6%] top-1/2 flex w-[41%] max-w-[490px] flex-col gap-4"
              style={{ opacity: 0, pointerEvents: 'none' }}
            >
              <span className="w-fit rounded-[8px] bg-[#3A383F]/80 px-2.5 py-1 text-[11px] font-medium text-white">
                Observable Feedback
              </span>
              <h2 className="text-[clamp(28px,3.1vw,42px)] font-normal leading-[1.1] tracking-[-0.03em]">
                <span className="block text-white">Backed by exact moments.</span>
                <span className="block text-[#A8A4B3]">Honest when unmeasured.</span>
              </h2>
              <p className="text-[14px] leading-relaxed text-[#A8A4B3]">
                Four rubric scores — Confidence, Technical Depth, Body Language, and Relevance — each
                paired with quoted moments, one concrete fix, and local replay.
              </p>

              <div className="dark-card p-4">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-white">Speaking pace & signals</span>
                  <span className="tabular-nums text-[#5FD6A8]">142 WPM target</span>
                </div>
                <div className="mt-3 flex h-20 items-end gap-1.5">
                  {[48, 62, 74, 88, 70, 92, 78, 84, 66, 80, 95, 76].map((h, i) => (
                    <div
                      key={i}
                      className="flex-1 rounded-t-[3px]"
                      style={{
                        height: `${h}%`,
                        backgroundColor: i === 10 ? '#E1F534' : '#CBA6E8',
                        opacity: i === 10 ? 1 : 0.65,
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="dark-card p-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-[42px] font-normal leading-none tracking-[-0.04em] tabular-nums text-white">
                    86<span className="text-[#A8A4B3]">%</span>
                  </span>
                  <span className="text-[12px] text-[#A8A4B3]">Sample composite score</span>
                </div>
                <div className="mt-3 flex gap-[3px]">
                  {Array.from({ length: 36 }).map((_, i) => (
                    <span
                      key={i}
                      className="h-5 flex-1 rounded-full"
                      style={{
                        backgroundColor:
                          i < 31 ? (i >= 27 ? '#E1F534' : '#CBA6E8') : 'rgba(255,255,255,0.12)',
                      }}
                    />
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[#5FD6A8]">
                    <ShieldCheck size={13} /> Saved locally in IndexedDB
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('setup')}
                    className="rounded-[8px] bg-[#E1F534] px-3.5 py-1.5 text-[12px] font-medium text-[#111114]"
                  >
                    Launch Session
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div
            ref={panelRingRef}
            className="pointer-events-none absolute border border-[#CBA6E8]/25"
            style={{ opacity: 0 }}
          />

          {/* === 5 Clean Showcase Floating Panels === */}
          <div
            ref={floatLeftRef}
            className="gpu-layer absolute left-[4.5%] top-[24%] flex w-[230px] flex-col gap-2.5"
            style={{ opacity: 0, pointerEvents: 'none' }}
          >
            <div className="glass-pill flex items-center gap-3 rounded-[16px] p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#CBA6E8]/20 text-[#CBA6E8]">
                <FileText size={16} />
              </div>
              <div>
                <p className="text-[12px] font-medium text-white">Resume.pdf</p>
                <p className="text-[11px] text-[#A8A4B3]">Grounded facts only</p>
              </div>
            </div>
            <div className="glass-pill flex items-center gap-3 rounded-[16px] p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E1F534]/20 text-[#E1F534]">
                <Mic size={16} />
              </div>
              <div>
                <p className="text-[12px] font-medium text-white">Device Gate</p>
                <p className="text-[11px] text-[#5FD6A8]">Camera & mic passed</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('setup')}
              className="inline-flex w-fit items-center gap-1.5 rounded-[8px] border border-white/15 bg-[#161618] px-3 py-1.5 text-[12px] text-white transition hover:border-[#E1F534]/60"
            >
              <Upload size={13} className="text-[#E1F534]" /> Add resume
            </button>
          </div>

          <div
            ref={floatTopRightRef}
            className="gpu-layer glass-pill absolute right-[5%] top-[18%] flex items-center gap-1.5 rounded-[12px] p-1.5 text-[12px]"
            style={{ opacity: 0, pointerEvents: 'none' }}
          >
            {[
              ['S', 'Setup', () => onNavigate('setup')],
              ['C', 'Check', () => onNavigate('check')],
              ['R', 'Report', () => onNavigate('report')],
            ].map(([key, label, fn]) => (
              <button
                key={key}
                type="button"
                onClick={fn}
                className="flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-white transition hover:bg-white/10"
              >
                <span>{label}</span>
                <kbd className="rounded-[4px] bg-black/50 px-1.5 py-0.5 text-[10px] text-[#A8A4B3]">
                  {key}
                </kbd>
              </button>
            ))}
          </div>

          <div
            ref={floatChartRef}
            className="gpu-layer glass-pill absolute right-[4.5%] top-[33%] w-[235px] rounded-[16px] p-4"
            style={{ opacity: 0, pointerEvents: 'none' }}
          >
            <div className="flex items-center justify-between text-[11px] text-[#A8A4B3]">
              <span>Weekly confidence</span>
              <span className="tabular-nums text-[#E1F534]">+14%</span>
            </div>
            <div className="mt-3 flex h-24 items-end gap-2">
              {Array.from({ length: 7 }).map((_, i) => (
                <div
                  key={i}
                  ref={(el) => {
                    barRefs.current[i] = el;
                  }}
                  className="h-full flex-1 origin-bottom rounded-t-[4px]"
                  style={{
                    backgroundColor: i === 6 ? '#E1F534' : '#CBA6E8',
                    transform: 'scaleY(0.1)',
                  }}
                />
              ))}
            </div>
          </div>

          <div
            ref={floatInputRef}
            className="gpu-layer glass-pill absolute bottom-[12%] left-1/2 flex w-[min(460px,80vw)] items-center gap-2 rounded-[12px] px-3.5 py-2.5 text-[13px]"
            style={{ opacity: 0, pointerEvents: 'none', transform: 'translate3d(-50%, 0, 0)' }}
          >
            <Paperclip size={15} className="shrink-0 text-[#A8A4B3]" />
            <span className="flex-1 truncate text-white/95">
              {typedText}
              <span className="ml-0.5 inline-block h-4 w-[1.5px] animate-pulse bg-[#E1F534] align-middle" />
            </span>
            <button
              type="button"
              onClick={() => onNavigate('check')}
              aria-label="Test microphone"
              className="flex h-7 w-7 items-center justify-center rounded-[8px] text-white/85 hover:bg-white/10"
            >
              <Mic size={14} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('setup')}
              aria-label="Start mock"
              className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#E1F534] text-[#111114]"
            >
              <Send size={13} />
            </button>
          </div>

          <div
            ref={floatToastRef}
            className="gpu-layer glass-pill absolute bottom-[13%] right-[4.5%] flex items-center gap-2 rounded-[10px] px-3 py-2 text-[12px] text-white"
            style={{ opacity: 0, pointerEvents: 'none' }}
          >
            <CheckCircle2 size={15} className="text-[#5FD6A8]" />
            <span>Resume verified · 0 invented facts</span>
          </div>

          <div
            ref={scrollHintRef}
            className="gpu-layer pointer-events-none absolute bottom-6 right-8 flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[#A8A4B3]"
          >
            <span>Scroll to explore</span>
            <span className="inline-block h-6 w-px bg-gradient-to-b from-[#E1F534] to-transparent" />
          </div>
        </div>
      </div>

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}

function SiteFooter({ onNavigate }) {
  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-[#050508] px-6 pb-12 pt-20 text-white">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{ background: 'linear-gradient(90deg, transparent, #CBA6E8, #E1F534, transparent)' }}
      />
      <div className="mx-auto max-w-6xl">
        {/* Top Hero Closing Strip */}
        <div className="flex flex-col items-start justify-between gap-8 border-b border-white/10 pb-14 md:flex-row md:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F]/75 px-2.5 py-1 text-[11px] text-[#5FD6A8]">
              <ShieldCheck size={13} /> Zero Subscriptions · Local Video Privacy
            </span>
            <h2 className="mt-4 text-[clamp(30px,4vw,46px)] font-normal leading-[1.08] tracking-[-0.03em]">
              <span className="block text-white">Ready for your calmest rep?</span>
              <span className="block text-[#A8A4B3]">Start free in under 60 seconds.</span>
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('setup')}
              className="inline-flex items-center gap-2 rounded-[10px] bg-[#E1F534] px-5 py-3 text-[13px] font-medium text-[#111114] transition hover:brightness-95"
            >
              Start Interview <ArrowUpRight size={15} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="inline-flex items-center gap-2 rounded-[10px] bg-[#161618] px-5 py-3 text-[13px] text-white transition hover:bg-[#232329]"
            >
              <HardDrive size={14} /> Open Local Vault
            </button>
          </div>
        </div>

        {/* Clean 4-column Architectural Grid */}
        <div className="grid gap-10 py-12 sm:grid-cols-2 md:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#E1F534]" />
              <span className="text-[15px] font-medium tracking-tight">InterviewMate</span>
            </div>
            <p className="text-[13px] leading-relaxed text-[#A8A4B3]">
              Real-time AI video mock coach built with FastAPI, Three.js, MediaPipe, and free-tier
              neural speech.
            </p>
          </div>

          <div className="space-y-2.5 text-[13px]">
            <p className="text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">Product Flow</p>
            <div className="flex flex-col items-start gap-2">
              <button type="button" onClick={() => onNavigate('setup')} className="text-white/85 hover:text-[#E1F534]">
                1. Role & Resume Setup
              </button>
              <button type="button" onClick={() => onNavigate('check')} className="text-white/85 hover:text-[#E1F534]">
                2. Camera & Audio Check
              </button>
              <button type="button" onClick={() => onNavigate('report')} className="text-white/85 hover:text-[#E1F534]">
                3. Evidence Report
              </button>
              <button type="button" onClick={() => onNavigate('history')} className="text-white/85 hover:text-[#E1F534]">
                4. Local Recordings Vault
              </button>
            </div>
          </div>

          <div className="space-y-2.5 text-[13px]">
            <p className="text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">Free Tier & Keys</p>
            <ul className="space-y-2 text-[#A8A4B3]">
              <li>1 key needed: `GEMINI_API_KEY`</li>
              <li>0 keys for `edge-tts` voices</li>
              <li>0 keys for MediaPipe tracking</li>
              <li>0 keys for local IndexedDB vault</li>
            </ul>
          </div>

          <div className="space-y-2.5 text-[13px]">
            <p className="text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">Privacy Guarantee</p>
            <p className="leading-relaxed text-[#A8A4B3]">
              Video frames and `.webm` recordings stay strictly inside your browser — zero server
              uploads, instant delete anytime.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-[11px] text-[#A8A4B3]">
          <span>© {new Date().getFullYear()} InterviewMate · Minimal-key free-tier architecture</span>
          <span>Keyboard: S Setup · C Device Check · R Report</span>
        </div>
      </div>
    </footer>
  );
}
