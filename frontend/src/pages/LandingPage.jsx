import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  EyeOff,
  FileText,
  HardDrive,
  Lock,
  Mic,
  Paperclip,
  Send,
  Server,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import Logo from '../components/Logo';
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

/** Isolated memoized component so typing every 44ms NEVER re-renders LandingPage or ParticleBust! */
const SelfTypingInput = memo(function SelfTypingInput({ onNavigate }) {
  const [typedText, setTypedText] = useState('');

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

  return (
    <>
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
    </>
  );
});

export default function LandingPage({ onNavigate, onStatusChange }) {
  const trackRef = useRef(null);
  const stageRef = useRef(null);
  const panelRef = useRef(null);
  const panelRingRef = useRef(null);
  const heroTitleRef = useRef(null);
  const heroCopyRef = useRef(null);
  const bustLayerRef = useRef(null);
  const howItWorksRef = useRef(null);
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
  const [pulseCount, setPulseCount] = useState(0);
  const [timeframe, setTimeframe] = useState('Week');
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 900 : false,
  );
  const [prefersReduced, setPrefersReduced] = useState(false);

  const handleBustClick = useCallback(() => {
    setPulseCount((c) => c + 1);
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

  // === Native-Thread Friendly, Zero-Reflow 120fps Damped Scroll Engine ===
  // Lets native browser scrolling run untouched (no wheel hijack stutter!),
  // while smoothly damping progress into GPU clip-path + transform refs + WebGL ref.
  useEffect(() => {
    if (isMobile || prefersReduced) return undefined;

    let rafId = null;
    let smoothP = 0;
    let lastTime = performance.now();

    const applyFrame = (p) => {
      // 5-chapter continuous choreography: Hero -> How It Works -> Showcase -> Resume AI -> Scoring
      const howEnter = easeOut((p - 0.07) / 0.05);
      const howExit = 1 - easeOut((p - 0.21) / 0.05);
      const howOp = howEnter * howExit;

      const shrink = easeInOut((p - 0.24) / 0.09);
      const expand = easeInOut((p - 0.49) / 0.11);
      const dissolve = p < 0.79 ? clamp((p - 0.72) / 0.07) : 0;
      const reform = p >= 0.79 ? 1 - easeOut((p - 0.79) / 0.08) : 0;
      const mirror = p >= 0.78 ? 1 : 0;

      scrollStateRef.current.zoomProgress = expand * 0.92;
      scrollStateRef.current.shiftX = expand * (-0.54 + mirror * 1.18);
      scrollStateRef.current.dissolve = dissolve;
      scrollStateRef.current.reform = reform;

      const activeShrink = shrink * (1 - expand);
      if (stageRef.current) {
        stageRef.current.style.backgroundColor = activeShrink > 0.04 ? '#110F18' : '#000000';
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

      if (bustLayerRef.current) {
        const bustAlpha = Math.max(0.24, 1 - howOp * 0.76);
        bustLayerRef.current.style.opacity = bustAlpha.toFixed(3);
      }

      const heroFade = 1 - easeOut((p - 0.02) / 0.06);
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
        scrollHintRef.current.style.opacity = clamp(1 - p * 18).toFixed(3);
      }

      if (howItWorksRef.current) {
        howItWorksRef.current.style.opacity = howOp.toFixed(3);
        howItWorksRef.current.style.transform = `translate3d(-50%, calc(-50% + ${(1 - howEnter) * 28 - (1 - howExit) * 22}px), 0)`;
        howItWorksRef.current.style.pointerEvents = howOp > 0.25 ? 'auto' : 'none';
      }

      const showcaseOp = easeOut((p - 0.27) / 0.05) * (1 - easeOut((p - 0.46) / 0.05));
      if (showcaseTitleRef.current) {
        showcaseTitleRef.current.style.opacity = showcaseOp.toFixed(3);
        showcaseTitleRef.current.style.transform = `translate3d(0, ${(1 - showcaseOp) * 14}px, 0)`;
      }

      const drift = expand * 75;
      const outOp = 1 - expand;
      const setFloat = (el, start, txMul, tyBase) => {
        if (!el) return;
        const enter = easeOut((p - start) / 0.05);
        const op = enter * outOp;
        el.style.opacity = op.toFixed(3);
        el.style.transform = `translate3d(${drift * txMul}px, ${(1 - enter) * 18 + drift * tyBase}px, 0)`;
        el.style.pointerEvents = op > 0.25 ? 'auto' : 'none';
      };

      setFloat(floatLeftRef.current, 0.28, -1, 0);
      setFloat(floatTopRightRef.current, 0.29, 1, -0.35);
      setFloat(floatChartRef.current, 0.30, 1, 0);
      setFloat(floatToastRef.current, 0.32, 1, 0.4);

      if (floatInputRef.current) {
        const enter = easeOut((p - 0.31) / 0.05);
        const op = enter * outOp;
        floatInputRef.current.style.opacity = op.toFixed(3);
        floatInputRef.current.style.transform = `translate3d(-50%, ${(1 - enter) * 18 + drift * 0.7}px, 0)`;
        floatInputRef.current.style.pointerEvents = op > 0.25 ? 'auto' : 'none';
      }

      const barGrowth = easeOut((p - 0.30) / 0.08);
      const barTargets = [38, 48, 55, 62, 70, 78, 90];
      barRefs.current.forEach((bar, i) => {
        if (bar) {
          bar.style.transform = `scaleY(${Math.max(0.02, (barTargets[i] / 100) * barGrowth)})`;
        }
      });

      const featAOp = easeOut((p - 0.55) / 0.06) * (1 - easeOut((p - 0.71) / 0.05));
      if (featureARef.current) {
        featureARef.current.style.opacity = featAOp.toFixed(3);
        featureARef.current.style.transform = `translate3d(0, calc(-50% + ${(1 - featAOp) * 24}px), 0)`;
        featureARef.current.style.pointerEvents = featAOp > 0.25 ? 'auto' : 'none';
      }

      const featBOp = easeOut((p - 0.80) / 0.06);
      if (featureBRef.current) {
        featureBRef.current.style.opacity = featBOp.toFixed(3);
        featureBRef.current.style.transform = `translate3d(0, calc(-50% + ${(1 - featBOp) * 24}px), 0)`;
        featureBRef.current.style.pointerEvents = featBOp > 0.25 ? 'auto' : 'none';
      }
    };

    const tick = (now) => {
      const dt = Math.min(50, now - lastTime);
      lastTime = now;
      const el = trackRef.current;
      if (el) {
        const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
        const rect = el.getBoundingClientRect();
        const targetP = clamp(-rect.top / scrollable, 0, 1);
        const weight = 1 - Math.pow(1 - 0.13, dt / 16.67);
        smoothP += (targetP - smoothP) * weight;
        if (Math.abs(targetP - smoothP) < 0.0001) smoothP = targetP;
        applyFrame(smoothP);
      }
      rafId = requestAnimationFrame(tick);
    };

    applyFrame(0);
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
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

        <HowItWorksCards onNavigate={onNavigate} />
        <PrivacyAndFaqSection onNavigate={onNavigate} />
        <SiteFooter onNavigate={onNavigate} />
      </main>
    );
  }

  return (
    <div className="bg-black text-white">
      <div ref={trackRef} className="relative" style={{ height: '480vh' }}>
        <div
          ref={stageRef}
          className="sticky top-0 h-screen w-full overflow-hidden transition-colors duration-300"
          style={{ backgroundColor: '#000000' }}
        >
          <div id="showcase" className="pointer-events-none absolute top-[34%] h-px w-px" />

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

            <div
              ref={heroTitleRef}
              className="gpu-layer pointer-events-none absolute inset-x-0 top-[10%] flex justify-center overflow-hidden px-4"
            >
              <h1 className="pixel-greeting select-none text-[clamp(80px,13.4vw,204px)] text-[#A8A4B3]/65">
                INTERVIEW
              </h1>
            </div>

            {/* Interactive 3D Depth-Grid Portrait Bust (click for pixel shockwave!) */}
            <div ref={bustLayerRef} className="absolute inset-0 transition-opacity duration-200">
              <ParticleBust
                persona={persona}
                mode="landing"
                state="ready"
                scrollStateRef={scrollStateRef}
                onCharacterClick={handleBustClick}
                className="h-full w-full"
              />
            </div>

            <div
              ref={heroCopyRef}
              className="gpu-layer absolute bottom-8 left-8 z-20 max-w-lg space-y-3 rounded-[20px] bg-black/55 p-5 backdrop-blur-md sm:bottom-10 sm:left-10"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F]/80 px-2.5 py-1 text-[11px] font-medium text-white">
                  <Sparkles size={12} className="text-[#E1F534]" />
                  {pulseCount > 0 ? `Pulse synced ×${pulseCount}` : 'Click character for pulse'}
                </span>
                <div className="flex rounded-[8px] bg-[#1b1a22] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setPersona('female')}
                    className={`rounded-[6px] px-2.5 py-0.5 transition ${
                      persona === 'female' ? 'bg-[#CBA6E8] font-medium text-[#111114]' : 'text-[#A8A4B3] hover:text-white'
                    }`}
                  >
                    Female
                  </button>
                  <button
                    type="button"
                    onClick={() => setPersona('male')}
                    className={`rounded-[6px] px-2.5 py-0.5 transition ${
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
                  className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-[8px] bg-[#E1F534] px-4 py-2 text-[13px] font-medium text-[#111114] transition hover:brightness-95 active:scale-[0.98]"
                >
                  Start Mock Interview <ArrowUpRight size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('history')}
                  className="shrink-0 whitespace-nowrap rounded-[8px] bg-[#3A383F]/70 px-4 py-2 text-[13px] text-white transition hover:bg-[#3A383F]"
                >
                  Local Vault
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const el = trackRef.current;
                    if (!el) return;
                    const y = el.offsetTop + (el.offsetHeight - window.innerHeight) * 0.145;
                    window.scrollTo({ top: y, behavior: 'smooth' });
                  }}
                  className="shrink-0 whitespace-nowrap rounded-[8px] border border-white/15 px-3.5 py-2 text-[13px] text-[#D4D0DE] transition hover:border-white/35 hover:text-white"
                >
                  How It Works ↓
                </button>
              </div>
            </div>

            {/* Chapter 1: How It Works — Positioned at the very starting right after Hero */}
            <div
              ref={howItWorksRef}
              id="how-it-works"
              className="gpu-layer absolute left-1/2 top-1/2 z-20 w-[min(1080px,92vw)]"
              style={{ opacity: 0, pointerEvents: 'none', transform: 'translate3d(-50%, -50%, 0)' }}
            >
              <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="rounded-[8px] bg-[#3A383F]/90 px-2.5 py-1 text-[11px] font-medium text-[#E1F534]">
                    Step-by-Step · How It Works
                  </span>
                  <h2 className="mt-3 text-[clamp(28px,3.6vw,44px)] font-normal leading-[1.08] tracking-[-0.03em]">
                    <span className="block text-white">Four calm steps.</span>
                    <span className="block text-[#A8A4B3]">Built like a real video interview.</span>
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('setup')}
                  className="inline-flex items-center gap-2 rounded-[8px] bg-[#E1F534] px-4 py-2.5 text-[13px] font-medium text-[#111114] transition hover:brightness-95"
                >
                  Start Setup <ArrowUpRight size={15} />
                </button>
              </div>
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ['01', 'Upload Resume', 'Parse PDF/DOCX or paste text so every question stays grounded in your actual projects.'],
                  ['02', 'Device & Audio Check', 'Verify webcam, live mic meter, speaker chime, lighting, and face framing before entry.'],
                  ['03', 'Full-Screen Call', 'Converse hands-free with your female or male 3D pixel interviewer and live captions.'],
                  ['04', 'Scored Report & Vault', 'Review decoded vocal/body telemetry, factual verdicts, and local IndexedDB video replay.'],
                ].map(([num, title, desc]) => (
                  <div
                    key={num}
                    className="rounded-[16px] border border-white/12 bg-[#111018]/90 p-5 backdrop-blur-md"
                  >
                    <span className="font-mono text-[12px] font-medium text-[#E1F534]">{num}</span>
                    <h3 className="mt-1.5 text-[16px] font-medium text-white">{title}</h3>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#B4B0BF]">{desc}</p>
                  </div>
                ))}
              </div>
            </div>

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

          {/* Showcase Title cleanly positioned ABOVE the rounded 57%x55% black card (never overlaps face!) */}
          <div
            ref={showcaseTitleRef}
            className="gpu-layer pointer-events-none absolute inset-x-0 top-[10.5%] flex flex-col items-center text-center"
            style={{ opacity: 0 }}
          >
            <h2 className="text-[clamp(22px,2.4vw,32px)] font-normal leading-[1.12] tracking-[-0.03em]">
              <span className="text-white">Everything you need for </span>
              <span className="text-[#A8A4B3]">calm, focused interview reps.</span>
            </h2>
          </div>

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
            <SelfTypingInput onNavigate={onNavigate} />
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

          {/* Clickable Chapter Progress Rail (scoped to sticky stage!) */}
          <div className="absolute right-5 top-1/2 z-40 hidden -translate-y-1/2 flex-col gap-2.5 lg:flex">
            {[
              [0.0, 'Hero'],
              [0.145, 'How It Works'],
              [0.37, 'Showcase'],
              [0.64, 'Resume AI'],
              [0.88, 'Scoring'],
            ].map(([frac, title]) => (
              <button
                key={title}
                type="button"
                title={title}
                onClick={() => {
                  const el = trackRef.current;
                  if (!el) return;
                  const y = el.offsetTop + (el.offsetHeight - window.innerHeight) * frac;
                  window.scrollTo({ top: y, behavior: 'smooth' });
                }}
                className="group flex items-center justify-end gap-2"
              >
                <span className="rounded bg-black/75 px-1.5 py-0.5 text-[10px] text-[#A8A4B3] opacity-0 transition group-hover:opacity-100">
                  {title}
                </span>
                <span className="h-2 w-2 rounded-full bg-white/30 transition group-hover:scale-125 group-hover:bg-[#E1F534]" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <PrivacyAndFaqSection onNavigate={onNavigate} />

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}

const PRIVACY_PILLARS = [
  {
    icon: EyeOff,
    badge: '100% On Your Device',
    accent: 'text-[#5FD6A8]',
    title: 'Zero Video or Raw Audio Uploaded',
    body: 'Your camera feed never leaves Chrome or Edge. Face framing, lighting checks, eye contact %, and posture symmetry run locally via MediaPipe WASM in browser memory.',
    bullets: [
      'Webcam frames are analyzed locally at ~8–10 fps — zero video upload endpoints exist.',
      'Full-screen studio + camera recordings (.webm) are written directly into your browser IndexedDB.',
      'Inspect, download, or permanently wipe any local recording inside Local Vault anytime.',
    ],
  },
  {
    icon: Server,
    badge: 'API Transparency',
    accent: 'text-[#CBA6E8]',
    title: 'Exact Data Sent to External APIs',
    body: 'Only lightweight text travels over HTTPS so the AI can plan resume-grounded questions, synthesize spoken audio, and grade factual accuracy.',
    bullets: [
      'To Backend LLM (Gemini / Groq / OpenRouter free tier): extracted resume text, job role, and your spoken text transcripts + aggregate metric numbers.',
      'To Microsoft Edge TTS (no API key): only the interviewer question sentence to stream spoken MP3 audio.',
      'No raw video frames, face landmarks arrays, or personal API keys ever sit in frontend JS.',
    ],
  },
  {
    icon: Lock,
    badge: 'Beginner-Friendly Budget',
    accent: 'text-[#E1F534]',
    title: 'Minimal Keys & Honest Fallbacks',
    body: 'Designed so students and job seekers can run full video interviews with zero paid subscriptions or credit cards.',
    bullets: [
      '0 keys required for local testing: offline resume parser, deterministic scorer & neural voices still work.',
      '1 free Google AI Studio key (GEMINI_API_KEY) stored solely in backend/.env unlocks live adaptive follow-ups.',
      'If any metric cannot be reliably measured (e.g. camera occluded), the report flags it as Unmeasured.',
    ],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Is my webcam video or screen recording ever uploaded or stored on any server?',
    a: 'No. Your webcam stream stays exclusively inside your browser tab. MediaPipe extracts numeric percentages (face visible %, gaze %, posture %, headroom %) on-device, and the recorded WebM video is saved solely in your own browser IndexedDB storage — up to 3 recent recordings, downloadable or deletable with one click.',
  },
  {
    q: 'How does the report verify whether my answers are factually right or nonsense?',
    a: 'Technical Depth and Relevance evaluate your spoken transcript against both the exact question asked and your resume/role context. Each question receives an explicit verdict (Correct, Partially Correct, or Off-topic / Incorrect) along with cited answer evidence. Off-topic filler or unrelated answers are strictly graded down.',
  },
  {
    q: 'How are Confidence and Body Language calculated so they do not feel vague?',
    a: 'Confidence decodes measurable speech signals directly in the report card: Speaking Pace (WPM), Filler Word count & rate, Long Pauses (>2.5s), and Voice Steadiness CV. Body Language displays your exact Camera Eye Contact %, Posture Alignment %, Headroom Framing %, and Posture Shifts — labeled strictly as practice feedback, never psychological judgment.',
  },
  {
    q: 'Which API keys do I need, and are there free-tier rate limits?',
    a: 'Only one free Google Gemini API key (GEMINI_API_KEY) in backend/.env is needed for full AI question generation, live follow-ups, and coaching audits. Edge neural voices, PDF/DOCX parsing, MediaPipe tracking, and IndexedDB recording require zero keys. Free Gemini keys support generous per-minute requests, and InterviewMate falls back automatically to Groq, OpenRouter, or deterministic local mode if limits are hit.',
  },
  {
    q: 'What happens if my browser blocks microphone SpeechRecognition or fullscreen exits?',
    a: 'InterviewMate uses continuous Web Speech Recognition so you can speak naturally without pressing keys. If speech recognition is unavailable or blocked on a browser, an emergency text response bar unlocks automatically. Exiting fullscreen pauses cleanly with a one-click re-enter prompt so you never lose your session.',
  },
];

function HowItWorksCards({ onNavigate }) {
  return (
    <section id="how-it-works" className="border-t border-white/10 bg-[#07060b] px-5 py-14 text-white">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="rounded-[8px] bg-[#3A383F]/85 px-2.5 py-1 text-[11px] font-medium text-[#E1F534]">
              Step-by-Step · How It Works
            </span>
            <h2 className="mt-3 text-[28px] font-normal leading-[1.1] tracking-[-0.03em]">
              <span className="block text-white">Four calm steps.</span>
              <span className="block text-[#A8A4B3]">Built like a real video interview.</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('setup')}
            className="inline-flex items-center gap-2 rounded-[8px] bg-[#E1F534] px-4 py-2 text-[13px] font-medium text-[#111114]"
          >
            Start Setup <ArrowUpRight size={15} />
          </button>
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2">
          {[
            ['01', 'Upload Resume', 'Parse PDF/DOCX or paste text so every question stays grounded in your real work.'],
            ['02', 'Device & Audio Check', 'Live mic meter, speaker chime, lighting & face framing gate before entry.'],
            ['03', 'Full-Screen Call', 'Female or male 3D pixel interviewer speaks aloud with live captions.'],
            ['04', 'Report & Local Vault', 'Decoded vocal/body metrics, factual verdicts, and local WebM video replay.'],
          ].map(([num, title, desc]) => (
            <div key={num} className="rounded-[16px] border border-white/10 bg-[#121118] p-5">
              <span className="font-mono text-[12px] text-[#E1F534]">{num}</span>
              <h3 className="mt-1 text-[16px] font-medium text-white">{title}</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-[#A8A4B3]">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function PrivacyAndFaqSection({ onNavigate }) {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <section className="border-t border-white/10 bg-[#07060b] px-6 py-24 text-white">
      <div className="mx-auto max-w-6xl space-y-20">
        {/* Zero Video Upload & Exact External API Flow */}
        <div>
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#5FD6A8]/12 px-2.5 py-1 text-[11px] font-medium text-[#5FD6A8]">
                <ShieldCheck size={13} /> Zero Video Upload Architecture
              </span>
              <h2 className="mt-3 text-[clamp(26px,3.4vw,40px)] font-normal leading-[1.1] tracking-[-0.03em]">
                <span className="block text-white">Your camera never hits a server.</span>
                <span className="block text-[#A8A4B3]">Here is the exact boundary of every byte.</span>
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="inline-flex items-center gap-2 rounded-[9px] border border-white/15 bg-white/5 px-4 py-2.5 text-[13px] text-white transition hover:bg-white/10"
            >
              <HardDrive size={14} className="text-[#5FD6A8]" /> Inspect Local Vault
            </button>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {PRIVACY_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <article
                  key={pillar.title}
                  className="flex flex-col rounded-[20px] border border-white/10 bg-[#121118] p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] ${pillar.accent}`}>
                      <Icon size={14} /> {pillar.badge}
                    </span>
                  </div>
                  <h3 className="mt-3 text-[18px] font-medium tracking-tight text-white">{pillar.title}</h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#B4B0BF]">{pillar.body}</p>
                  <ul className="mt-4 space-y-2 border-t border-white/8 pt-4 text-[12px] leading-relaxed text-[#9CA3AF]">
                    {pillar.bullets.map((line) => (
                      <li key={line} className="flex items-start gap-2">
                        <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#5FD6A8]" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </div>

        {/* Interactive Frequently Asked Questions */}
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <span className="rounded-[8px] bg-[#3A383F]/85 px-2.5 py-1 text-[11px] font-medium text-[#CBA6E8]">
              Questions & Clarity
            </span>
            <h2 className="mt-3 text-[clamp(24px,3vw,36px)] font-normal leading-[1.12] tracking-[-0.03em]">
              <span className="block text-white">Frequently asked</span>
              <span className="block text-[#A8A4B3]">before you hit record.</span>
            </h2>
            <p className="mt-3 text-[13px] leading-relaxed text-[#9CA3AF]">
              Plain-English answers on privacy, API quotas, speech recognition fallback, and how objective rubric scores work.
            </p>
          </div>

          <div className="space-y-3 lg:col-span-8">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className={`rounded-[16px] border transition ${
                    isOpen ? 'border-[#E1F534]/35 bg-[#16151E]' : 'border-white/10 bg-[#111017] hover:border-white/20'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                    aria-expanded={isOpen}
                  >
                    <span className="text-[14.5px] font-medium text-white">{item.q}</span>
                    <ChevronDown
                      size={17}
                      className={`shrink-0 text-[#9CA3AF] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#E1F534]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-white/8 px-5 pb-4 pt-3 text-[13px] leading-relaxed text-[#C7C3D0]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Clean Pre-Footer Callout Banner (Moved cleanly out of Footer dock) */}
        <div className="relative overflow-hidden rounded-[24px] border border-white/12 bg-gradient-to-br from-[#191624] via-[#121118] to-[#0B0B0F] p-7 sm:p-10">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#E1F534]">
                <Sparkles size={13} /> Ready When You Are
              </span>
              <h3 className="mt-2 text-[clamp(24px,3vw,34px)] font-normal leading-[1.15] tracking-[-0.03em] text-white">
                Practice a real call — not a text box.
              </h3>
              <p className="mt-2 text-[13.5px] text-[#B4B0BF]">
                Upload your resume, pass a 15-second cam & mic check, and get an honest evidence-backed debrief saved privately on your machine.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="inline-flex items-center gap-2 rounded-[10px] border border-white/15 bg-black/45 px-5 py-3 text-[13px] text-white transition hover:border-white/30"
              >
                <HardDrive size={14} className="text-[#5FD6A8]" /> Open Local Vault
              </button>
              <button
                type="button"
                onClick={() => onNavigate('setup')}
                className="inline-flex items-center gap-2 rounded-[10px] bg-[#E1F534] px-5 py-3 text-[13px] font-medium text-[#111114] transition hover:brightness-95"
              >
                Configure Mock Interview <ArrowUpRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function SiteFooter({ onNavigate }) {
  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-[#040406] px-6 pb-10 pt-16 text-white">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{ background: 'linear-gradient(90deg, transparent, #CBA6E8, #E1F534, transparent)' }}
      />
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 border-b border-white/10 pb-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <Logo size={32} showText />
            <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-[#9CA3AF]">
              Free-tier-first AI video interview simulator with local MediaPipe face/posture telemetry, Edge neural voices, and browser-only WebM recording.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#5FD6A8]/25 bg-[#5FD6A8]/10 px-3 py-1.5 text-[11.5px] text-[#5FD6A8]">
              <ShieldCheck size={14} /> Zero video uploaded · Local IndexedDB storage
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 text-[13px] sm:grid-cols-3 md:col-span-7">
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-[#9CA3AF]">Workflow</div>
              <ul className="mt-3 space-y-2.5 text-[#D6D2E0]">
                <li>
                  <button type="button" onClick={() => onNavigate('setup')} className="hover:text-[#E1F534]">
                    Setup & Resume
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('check')} className="hover:text-[#E1F534]">
                    Device Gate
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('report')} className="hover:text-[#E1F534]">
                    Coaching Report
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-[#9CA3AF]">Storage</div>
              <ul className="mt-3 space-y-2.5 text-[#D6D2E0]">
                <li>
                  <button type="button" onClick={() => onNavigate('history')} className="hover:text-[#E1F534]">
                    Local Recording Vault
                  </button>
                </li>
                <li>
                  <span className="text-[#9CA3AF]">Up to 3 local videos</span>
                </li>
                <li>
                  <span className="text-[#9CA3AF]">JSON & Print PDF export</span>
                </li>
              </ul>
            </div>

            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-[#9CA3AF]">Free Stack</div>
              <ul className="mt-3 space-y-2.5 text-[#9CA3AF]">
                <li>1 optional Gemini key</li>
                <li>0 keys for Edge TTS</li>
                <li>0 keys for MediaPipe</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Restrained Architectural Wordmark */}
        <div className="select-none overflow-hidden py-8 text-center">
          <p className="pixel-greeting text-[clamp(34px,9vw,120px)] tracking-[-0.04em] text-white/[0.045]">
            INTERVIEWMATE
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 text-[11px] text-[#9CA3AF]">
          <span>© {new Date().getFullYear()} InterviewMate · Private by architecture</span>
          <span>Keyboard shortcuts: S Setup · C Device Check · R Report</span>
        </div>
      </div>
    </footer>
  );
}
