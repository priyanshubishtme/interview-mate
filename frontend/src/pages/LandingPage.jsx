import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  FileText,
  Mic,
  Paperclip,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import ParticleBust from '../components/ParticleBust';

const TYPING_PROMPTS = [
  'Ask about my FastAPI caching project...',
  'Run a 10 min mid-level React mock...',
  'Grill me on SQL indexing trade-offs...',
];

const CHART_SERIES = {
  Day: [42, 68, 54, 84, 72, 60, 91],
  Week: [58, 64, 71, 68, 79, 84, 88],
  Month: [48, 56, 62, 70, 74, 81, 86],
};

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function easeOut(t) {
  return 1 - Math.pow(1 - clamp(t), 3);
}

export default function LandingPage({ onNavigate, onStatusChange }) {
  const trackRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [timeframe, setTimeframe] = useState('Week');
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 900 : false,
  );
  const [prefersReduced, setPrefersReduced] = useState(false);

  // Self-typing command input state
  const [typedText, setTypedText] = useState('');
  useEffect(() => {
    let promptIdx = 0;
    let charIdx = 0;
    let deleting = false;
    let timeoutId;

    const step = () => {
      const target = TYPING_PROMPTS[promptIdx];
      if (!deleting) {
        charIdx += 1;
        setTypedText(target.slice(0, charIdx));
        if (charIdx >= target.length) {
          deleting = true;
          timeoutId = setTimeout(step, 1800);
          return;
        }
        timeoutId = setTimeout(step, 46);
      } else {
        charIdx -= 1;
        setTypedText(target.slice(0, charIdx));
        if (charIdx <= 0) {
          deleting = false;
          promptIdx = (promptIdx + 1) % TYPING_PROMPTS.length;
          timeoutId = setTimeout(step, 380);
          return;
        }
        timeoutId = setTimeout(step, 26);
      }
    };
    timeoutId = setTimeout(step, 600);
    return () => clearTimeout(timeoutId);
  }, []);

  // Keyboard shortcuts (S = Setup, C = Check, R = Report)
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

  // Frame-rate-independent inertia smooth scrolling over the sticky story track
  useEffect(() => {
    if (isMobile || prefersReduced) return undefined;
    let rafId = null;
    let smoothP = 0;
    let last = performance.now();

    const update = (now) => {
      const dt = Math.min(50, now - last);
      last = now;
      const el = trackRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
        const targetP = clamp(-rect.top / scrollable, 0, 1);
        const weight = 1 - Math.pow(1 - 0.082, dt / 16.67);
        smoothP += (targetP - smoothP) * weight;
        if (Math.abs(targetP - smoothP) < 0.0002) smoothP = targetP;
        setProgress(smoothP);
      }
      rafId = requestAnimationFrame(update);
    };
    rafId = requestAnimationFrame(update);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isMobile, prefersReduced]);

  // Derived scroll choreography phases
  const phases = useMemo(() => {
    // 0.00 - 0.14: Hero
    // 0.10 - 0.24: Transition 1 (shrink black screen to 57% x 55% panel revealing #E8E4EE)
    const shrink = easeOut((progress - 0.08) / 0.15);
    // 0.22 - 0.42: Showcase hold (floating panels enter sequentially)
    // 0.42 - 0.56: Transition 2 (panels drift outward & blur, panel expands full black, zoom to face left)
    const expand = easeOut((progress - 0.42) / 0.14);
    // 0.56 - 0.72: Feature A hold
    // 0.72 - 0.86: Transition 3 (dissolve particles and reassemble on right)
    const dissolveIn = clamp((progress - 0.72) / 0.075);
    const dissolveOut = clamp((progress - 0.795) / 0.075);
    const dissolve = progress < 0.795 ? dissolveIn : 1 - dissolveOut;
    const mirror = progress >= 0.795 ? easeOut((progress - 0.795) / 0.09) : 0;

    // Panel geometry interpolation: 100% -> 57%x55% -> 100%
    const activeShrink = shrink * (1 - expand);
    const panelW = 100 - activeShrink * 43; // 100% -> 57% -> 100%
    const panelH = 100 - activeShrink * 45; // 100% -> 55% -> 100%
    const panelR = activeShrink * 24;

    // Bust transform: center -> zoomed left (-1) -> dissolve -> zoomed right (+1)
    const zoomProgress = expand * 0.95;
    const shiftX = expand * (-0.52 + mirror * 1.04);

    // Floating panels visibility window
    const showShowcasePanels = shrink > 0.45 && expand < 0.92;
    const panelFadeOut = 1 - expand;
    const panelDrift = expand * 90;

    return {
      heroFade: 1 - easeOut((progress - 0.04) / 0.11),
      shrink,
      expand,
      activeShrink,
      panelW,
      panelH,
      panelR,
      zoomProgress,
      shiftX,
      dissolve,
      mirror,
      showShowcasePanels,
      panelFadeOut,
      panelDrift,
      showcaseTitleOp: easeOut((progress - 0.19) / 0.08) * (1 - easeOut((progress - 0.40) / 0.08)),
      featureAOp: easeOut((progress - 0.50) / 0.08) * (1 - easeOut((progress - 0.70) / 0.07)),
      featureBOp: easeOut((progress - 0.83) / 0.08),
      barGrow: easeOut((progress - 0.24) / 0.12),
    };
  }, [progress]);

  const series = CHART_SERIES[timeframe];

  // Simplified stacked experience for mobile or reduced motion
  if (isMobile || prefersReduced) {
    return (
      <main className="bg-black text-white">
        {/* Hero */}
        <section className="relative flex min-h-screen flex-col justify-between overflow-hidden px-5 pb-12 pt-24">
          <div className="pixel-greeting text-center text-[13vw] text-[#A19DAA]/80">INTERVIEW</div>
          <div className="relative mx-auto -mt-10 h-[360px] w-full max-w-md">
            <ParticleBust mode="interview" state="ready" className="h-full w-full" />
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="rounded-[8px] bg-[#3A383F]/85 px-2.5 py-1 text-[11px] font-medium text-white">
                AI Video Mock
              </span>
              <span className="text-[11px] text-[#A19DAA]">v1.0 · Free-tier first</span>
            </div>
            <p className="max-w-md text-[22px] leading-snug tracking-tight">
              <span className="block text-white">A calm, real video interview.</span>
              <span className="block text-white">Grounded in your resume.</span>
              <span className="block text-[#A19DAA]">Video never leaves your browser.</span>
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

        {/* Showcase stacked on off-white */}
        <section id="showcase" className="bg-[#E8E4EE] px-4 py-14 text-[#111114]">
          <div className="mx-auto max-w-lg rounded-[24px] bg-black p-6 text-center text-white">
            <span className="inline-block rounded-[8px] bg-[#3A383F]/85 px-3 py-1 text-[11px] text-white">
              Live Studio
            </span>
            <h2 className="mt-3 text-[28px] leading-tight tracking-tight">
              <span className="block text-white">Built for real calls.</span>
              <span className="block text-[#A19DAA]">Not text chat boxes.</span>
            </h2>
          </div>
          <div className="mx-auto mt-4 grid max-w-lg gap-3">
            <div className="dark-card p-4 text-white">
              <p className="text-[12px] text-[#A19DAA]">Resume Grounding</p>
              <p className="mt-1 text-[15px]">Upload PDF or DOCX — zero invented projects.</p>
              <button
                type="button"
                onClick={() => onNavigate('setup')}
                className="mt-3 inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F]/85 px-3 py-1.5 text-[12px]"
              >
                <Upload size={13} /> Add resume
              </button>
            </div>
            <div className="dark-card p-4 text-white">
              <p className="text-[12px] text-[#A19DAA]">Practice Readiness</p>
              <div className="mt-3 flex h-24 items-end gap-2">
                {CHART_SERIES.Week.map((v, idx) => (
                  <div
                    key={idx}
                    className="flex-1 rounded-t-[4px]"
                    style={{
                      height: `${v}%`,
                      backgroundColor: idx === 6 ? '#E1F534' : '#CBA6E8',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Feature A & B stacked */}
        <section id="feature-a" className="bg-black px-5 py-14">
          <div className="mx-auto max-w-lg space-y-4">
            <span className="rounded-[8px] bg-[#3A383F]/85 px-3 py-1 text-[11px] text-white">
              Feature 01
            </span>
            <h2 className="text-[30px] leading-tight tracking-tight">
              <span className="block text-white">Resume-based questions.</span>
              <span className="block text-[#A19DAA]">Natural spoken follow-ups.</span>
            </h2>
            <p className="text-[14px] text-[#A19DAA]">
              Covers introduction, real resume projects, technical depth, behavioral stories, and Q&A closing.
            </p>
            <div className="dark-card p-5">
              <div className="flex items-end justify-between">
                <span className="text-[36px] tracking-tight tabular-nums text-white">84%</span>
                <span className="text-[12px] text-[#5FD6A8]">Observable signals</span>
              </div>
              <div className="mt-3 flex gap-1">
                {Array.from({ length: 28 }).map((_, i) => (
                  <span
                    key={i}
                    className="h-4 flex-1 rounded-full"
                    style={{ backgroundColor: i < 23 ? (i > 19 ? '#E1F534' : '#CBA6E8') : '#2a2930' }}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
    );
  }

  // --- Full Desktop Scroll Choreography ---
  return (
    <div className="bg-black text-white">
      <div ref={trackRef} className="relative" style={{ height: '480vh' }}>
        {/* Background canvas transitions seamlessly from black to #E8E4EE off-white */}
        <div
          className="sticky top-0 h-screen w-full overflow-hidden"
          style={{
            backgroundColor: phases.activeShrink > 0.08 ? '#E8E4EE' : '#000000',
          }}
        >
          {/* Off-white Showcase anchor */}
          <div id="showcase" className="pointer-events-none absolute top-[14%] h-px w-px" />
          <div id="feature-a" className="pointer-events-none absolute top-[56%] h-px w-px" />

          {/* Shrinking / Expanding Black Panel with rich atmospheric studio background */}
          <div
            className="absolute left-1/2 top-1/2 overflow-hidden"
            style={{
              width: `${phases.panelW}%`,
              height: `${phases.panelH}%`,
              borderRadius: `${phases.panelR}px`,
              transform: 'translate(-50%, -50%)',
              background:
                'radial-gradient(ellipse 75% 65% at 50% 42%, #15111e 0%, #07060b 55%, #000000 100%)',
            }}
          >
            {/* Subtle film grain inside black stage */}
            <div className="film-grain absolute inset-0" />

            {/* Giant stair-stepped Hero Greeting behind bust */}
            <div
              className="pointer-events-none absolute inset-x-0 top-[11%] flex justify-center overflow-hidden px-4"
              style={{
                opacity: phases.heroFade,
                filter: `blur(${(1 - phases.heroFade) * 14}px)`,
                transform: `translateY(${(1 - phases.heroFade) * -28}px)`,
              }}
            >
              <h1 className="pixel-greeting select-none text-[clamp(76px,13.2vw,200px)] text-[#A19DAA]/75">
                INTERVIEW
              </h1>
            </div>

            {/* Signature Three.js 3D Particle Bust (in front of hero greeting) */}
            <div className="absolute inset-0">
              <ParticleBust
                mode="landing"
                state={phases.featureAOp > 0.4 ? 'speaking' : 'ready'}
                zoomProgress={phases.zoomProgress}
                shiftX={phases.shiftX}
                dissolve={phases.dissolve}
                className="h-full w-full"
              />
            </div>

            {/* Hero Bottom-Left Description */}
            <div
              className="absolute bottom-10 left-10 max-w-md space-y-3"
              style={{
                opacity: phases.heroFade,
                filter: `blur(${(1 - phases.heroFade) * 8}px)`,
                transform: `translateY(${(1 - phases.heroFade) * 20}px)`,
                pointerEvents: phases.heroFade > 0.2 ? 'auto' : 'none',
              }}
            >
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F]/85 px-2.5 py-1 text-[11px] font-medium text-white">
                  <Sparkles size={12} className="text-[#E1F534]" /> AI Video Interviewer
                </span>
                <span className="text-[11px] text-[#A19DAA]">v1.0 · Free-tier first</span>
              </div>
              <p className="text-[22px] font-normal leading-[1.28] tracking-[-0.02em]">
                <span className="block text-white">Speak aloud to a real AI interviewer.</span>
                <span className="block text-white">Questions grounded in your resume.</span>
                <span className="block text-[#A19DAA]">Private video analysis inside your browser.</span>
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
                  onClick={() => onNavigate('check')}
                  className="rounded-[8px] bg-[#3A383F]/75 px-4 py-2 text-[13px] text-white transition hover:bg-[#3A383F]"
                >
                  Test Camera & Mic
                </button>
              </div>
            </div>

            {/* Section 2: Showcase Inner Headline */}
            <div
              className="pointer-events-none absolute inset-x-0 top-10 flex flex-col items-center text-center"
              style={{
                opacity: phases.showcaseTitleOp,
                transform: `translateY(${(1 - phases.showcaseTitleOp) * 14}px)`,
              }}
            >
              <span className="rounded-[8px] bg-[#3A383F]/85 px-2.5 py-1 text-[11px] font-medium text-white">
                Studio Flow
              </span>
              <h2 className="mt-3 text-[clamp(26px,3.1vw,42px)] font-normal leading-[1.12] tracking-[-0.03em]">
                <span className="block text-white">Everything you need for</span>
                <span className="block text-[#A19DAA]">calm, focused interview reps.</span>
              </h2>
            </div>

            {/* Section 3: Feature A (Right half — face close-up on left half) */}
            <div
              className="absolute right-[6%] top-1/2 flex w-[41%] max-w-[500px] -translate-y-1/2 flex-col gap-4"
              style={{
                opacity: phases.featureAOp,
                transform: `translateY(calc(-50% + ${(1 - phases.featureAOp) * 28}px))`,
                pointerEvents: phases.featureAOp > 0.3 ? 'auto' : 'none',
              }}
            >
              <span className="w-fit rounded-[8px] bg-[#3A383F]/85 px-2.5 py-1 text-[11px] font-medium text-white">
                Resume Intelligence
              </span>
              <h2 className="text-[clamp(28px,3.2vw,44px)] font-normal leading-[1.1] tracking-[-0.03em]">
                <span className="block text-white">Questions from your resume.</span>
                <span className="block text-[#A19DAA]">Never invented facts.</span>
              </h2>
              <p className="text-[14px] leading-relaxed text-[#A19DAA]">
                Upload a PDF or DOCX. InterviewMate builds a tailored arc — intro, your real projects,
                technical depth, behavioral stories, and closing — with live spoken follow-ups.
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

              {/* Bar chart card with Day/Week/Month switch */}
              <div className="dark-card p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-[#A19DAA]">Answer depth trend</p>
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
                          timeframe === tf ? 'bg-[#3A383F] text-white' : 'text-[#A19DAA] hover:text-white'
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
                      className="flex-1 rounded-t-[5px] transition-all duration-500"
                      style={{
                        height: `${val}%`,
                        backgroundColor: i === series.length - 1 ? '#E1F534' : '#CBA6E8',
                        opacity: i === series.length - 1 ? 1 : 0.72,
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Progress bar card with 2 small buttons */}
              <div className="dark-card flex items-center justify-between gap-4 p-4">
                <div className="flex-1">
                  <div className="flex justify-between text-[12px]">
                    <span className="text-white">Question plan ready</span>
                    <span className="tabular-nums text-[#E1F534]">6 / 6</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full w-full rounded-full bg-[#E1F534]" />
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('setup')}
                    className="rounded-[8px] bg-[#3A383F] px-2.5 py-1.5 text-[11px] text-white transition hover:bg-[#4c4952]"
                  >
                    Upload
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('check')}
                    className="rounded-[8px] bg-[#E1F534] px-2.5 py-1.5 text-[11px] font-medium text-[#111114]"
                  >
                    Start
                  </button>
                </div>
              </div>
            </div>

            {/* Section 4: Feature B (Mirrored — left text/cards, face close-up on right half) */}
            <div
              className="absolute left-[6%] top-1/2 flex w-[41%] max-w-[500px] -translate-y-1/2 flex-col gap-4"
              style={{
                opacity: phases.featureBOp,
                transform: `translateY(calc(-50% + ${(1 - phases.featureBOp) * 28}px))`,
                pointerEvents: phases.featureBOp > 0.3 ? 'auto' : 'none',
              }}
            >
              <span className="w-fit rounded-[8px] bg-[#3A383F]/85 px-2.5 py-1 text-[11px] font-medium text-white">
                Observable Feedback
              </span>
              <h2 className="text-[clamp(28px,3.2vw,44px)] font-normal leading-[1.1] tracking-[-0.03em]">
                <span className="block text-white">Backed by exact moments.</span>
                <span className="block text-[#A19DAA]">Honest when unmeasured.</span>
              </h2>
              <p className="text-[14px] leading-relaxed text-[#A19DAA]">
                Four rubric scores — Confidence, Technical Depth, Body Language, and Relevance — each with
                a quoted timestamp and one concrete fix.
              </p>

              {/* Time-based bar chart */}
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

              {/* Large percentage with thin tick marks */}
              <div className="dark-card p-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-[44px] font-normal leading-none tracking-[-0.04em] tabular-nums text-white">
                    84<span className="text-[#A19DAA]">%</span>
                  </span>
                  <span className="text-[12px] text-[#A19DAA]">Sample composite score</span>
                </div>
                <div className="mt-3 flex gap-[3px]">
                  {Array.from({ length: 36 }).map((_, i) => (
                    <span
                      key={i}
                      className="h-5 flex-1 rounded-full"
                      style={{
                        backgroundColor:
                          i < 30 ? (i >= 26 ? '#E1F534' : '#CBA6E8') : 'rgba(255,255,255,0.12)',
                      }}
                    />
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[#5FD6A8]">
                    <ShieldCheck size={13} /> Raw video stays local
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('setup')}
                    className="rounded-[8px] bg-[#E1F534] px-3 py-1.5 text-[12px] font-medium text-[#111114]"
                  >
                    Launch Your Session
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* === 5 Floating Showcase Panels overlapping the rounded black panel === */}
          {phases.showShowcasePanels && (
            <>
              {/* Left: Two resume/role cards + Add resume pill */}
              <div
                className="absolute left-[5%] top-[24%] flex w-[235px] flex-col gap-2.5"
                style={{
                  opacity: easeOut((progress - 0.20) / 0.06) * phases.panelFadeOut,
                  transform: `translate3d(${-phases.panelDrift}px, ${(1 - easeOut((progress - 0.20) / 0.06)) * 22}px, 0)`,
                  filter: `blur(${phases.expand * 10}px)`,
                }}
              >
                <div className="glass-pill flex items-center gap-3 rounded-[16px] p-3 text-white">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#CBA6E8]/20 text-[#CBA6E8]">
                    <FileText size={18} />
                  </div>
                  <div>
                    <p className="text-[12px] font-medium">Resume.pdf</p>
                    <p className="text-[11px] text-[#D4D0DC]">3 projects · 8 skills</p>
                  </div>
                </div>
                <div className="glass-pill flex items-center gap-3 rounded-[16px] p-3 text-white">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#E1F534]/20 text-[#E1F534]">
                    <Mic size={18} />
                  </div>
                  <div>
                    <p className="text-[12px] font-medium">Device Gate</p>
                    <p className="text-[11px] text-[#5FD6A8]">Camera & mic ready</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('setup')}
                  className="inline-flex w-fit items-center gap-1.5 rounded-[8px] bg-[#161618] px-3 py-1.5 text-[12px] text-white transition hover:bg-[#232327]"
                >
                  <Upload size={13} className="text-[#E1F534]" /> Add resume
                </button>
              </div>

              {/* Top right: Quick actions with keyboard shortcuts */}
              <div
                className="glass-pill absolute right-[6%] top-[18%] flex items-center gap-2 rounded-[12px] p-2 text-[12px]"
                style={{
                  opacity: easeOut((progress - 0.24) / 0.06) * phases.panelFadeOut,
                  transform: `translate3d(${phases.panelDrift}px, ${(1 - easeOut((progress - 0.24) / 0.06)) * 18}px, 0)`,
                  filter: `blur(${phases.expand * 10}px)`,
                }}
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
                    <kbd className="rounded-[4px] bg-black/50 px-1.5 py-0.5 text-[10px] text-[#D4D0DC]">
                      {key}
                    </kbd>
                  </button>
                ))}
              </div>

              {/* Right: Weekly bar chart whose bars grow from zero */}
              <div
                className="glass-pill absolute right-[5%] top-[34%] w-[240px] rounded-[16px] p-4"
                style={{
                  opacity: easeOut((progress - 0.28) / 0.06) * phases.panelFadeOut,
                  transform: `translate3d(${phases.panelDrift}px, ${(1 - easeOut((progress - 0.28) / 0.06)) * 22}px, 0)`,
                  filter: `blur(${phases.expand * 10}px)`,
                }}
              >
                <div className="flex items-center justify-between text-[11px] text-[#D4D0DC]">
                  <span>Weekly confidence</span>
                  <span className="tabular-nums text-[#E1F534]">+14%</span>
                </div>
                <div className="mt-3 flex h-24 items-end gap-2">
                  {[36, 48, 52, 61, 68, 74, 88].map((v, i) => (
                    <div
                      key={i}
                      className="flex-1 rounded-t-[4px] transition-all duration-300"
                      style={{
                        height: `${v * phases.barGrow}%`,
                        backgroundColor: i === 6 ? '#E1F534' : '#CBA6E8',
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Bottom centre: Self-typing command input */}
              <div
                className="glass-pill absolute bottom-[12%] left-1/2 flex w-[min(460px,82vw)] -translate-x-1/2 items-center gap-2 rounded-[12px] px-3 py-2.5 text-[13px]"
                style={{
                  opacity: easeOut((progress - 0.31) / 0.06) * phases.panelFadeOut,
                  transform: `translate(-50%, ${phases.panelDrift * 0.7}px)`,
                  filter: `blur(${phases.expand * 10}px)`,
                }}
              >
                <Paperclip size={15} className="shrink-0 text-[#D4D0DC]" />
                <span className="flex-1 truncate text-white/95">
                  {typedText}
                  <span className="ml-0.5 inline-block h-4 w-[1.5px] animate-pulse bg-[#E1F534] align-middle" />
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('check')}
                  aria-label="Test mic"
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

              {/* Bottom right: Confirmation toast with check icon */}
              <div
                className="glass-pill absolute bottom-[14%] right-[5%] flex items-center gap-2 rounded-[10px] px-3 py-2 text-[12px] text-white"
                style={{
                  opacity: easeOut((progress - 0.34) / 0.06) * phases.panelFadeOut,
                  transform: `translate3d(${phases.panelDrift}px, ${(1 - easeOut((progress - 0.34) / 0.06)) * 16}px, 0)`,
                  filter: `blur(${phases.expand * 10}px)`,
                }}
              >
                <CheckCircle2 size={15} className="text-[#5FD6A8]" />
                <span>Resume parsed · 0 invented facts</span>
              </div>
            </>
          )}

          {/* Subtle scroll hint at very top */}
          {progress < 0.05 && (
            <div className="pointer-events-none absolute bottom-6 right-8 flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[#A19DAA]">
              <span>Scroll to explore</span>
              <span className="inline-block h-6 w-px bg-gradient-to-b from-[#E1F534] to-transparent" />
            </div>
          )}
        </div>
      </div>

      {/* Clean Closing Footer */}
      <footer className="border-t border-white/10 bg-black px-8 py-16">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div>
            <h2 className="text-[32px] font-normal tracking-[-0.03em]">
              <span className="block text-white">Ready for a calm, honest rep?</span>
              <span className="block text-[#A19DAA]">No sign-up. Free-tier first. Local video.</span>
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('setup')}
              className="inline-flex items-center gap-2 rounded-[8px] bg-[#E1F534] px-5 py-2.5 text-[14px] font-medium text-[#111114] transition hover:brightness-95"
            >
              Setup Interview <ArrowUpRight size={16} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="rounded-[8px] bg-[#161618] px-5 py-2.5 text-[14px] text-white transition hover:bg-[#232328]"
            >
              Local Recordings
            </button>
            <button
              type="button"
              onClick={() => onNavigate('report')}
              className="rounded-[8px] bg-[#161618] px-5 py-2.5 text-[14px] text-white transition hover:bg-[#232328]"
            >
              View Reports
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
