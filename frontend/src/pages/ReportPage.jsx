import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Film,
  HardDrive,
  HelpCircle,
  Info,
  Mic,
  Printer,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  X,
  XCircle,
} from 'lucide-react';
import { downloadJson, loadReports } from '../lib/storage';

function formatTime(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function getReadinessBand(score) {
  if (score === null || score === undefined || Number.isNaN(Number(score))) {
    return {
      label: 'Insufficient Audio',
      tone: 'text-[#C7C3D0] border-white/20 bg-white/8',
      bar: 'bg-white/25',
      icon: Info,
      summary: 'No spoken answers were captured, so no composite score was guessed.',
    };
  }
  const n = Number(score);
  if (n >= 80) {
    return {
      label: 'Interview Ready',
      tone: 'text-[#5FD6A8] border-[#5FD6A8]/35 bg-[#5FD6A8]/12',
      bar: 'bg-[#5FD6A8]',
      icon: CheckCircle2,
      summary: 'Consistent technical accuracy, steady delivery, and well-aligned examples.',
    };
  }
  if (n >= 65) {
    return {
      label: 'Solid Foundation',
      tone: 'text-[#E1F534] border-[#E1F534]/35 bg-[#E1F534]/12',
      bar: 'bg-[#E1F534]',
      icon: Award,
      summary: 'Good core structure with targeted opportunities to sharpen depth and delivery.',
    };
  }
  if (n >= 45) {
    return {
      label: 'Developing',
      tone: 'text-amber-300 border-amber-400/35 bg-amber-400/12',
      bar: 'bg-amber-400',
      icon: AlertTriangle,
      summary: 'Partial coverage observed; focus on tighter question relevance and concrete proof.',
    };
  }
  return {
    label: 'Needs Focus',
    tone: 'text-rose-300 border-rose-400/35 bg-rose-400/12',
    bar: 'bg-rose-400',
    icon: XCircle,
    summary: 'Answers missed key requirements or lacked enough accurate technical detail.',
  };
}

function getVerdictStyle(verdict = '') {
  const v = String(verdict).toLowerCase();
  if (v.includes('incorrect') || v.includes('off-topic') || v.includes('unanswered') || v.includes('missing')) {
    return {
      classes: 'border-rose-400/35 bg-rose-500/12 text-rose-200',
      Icon: XCircle,
    };
  }
  if (v.includes('partial')) {
    return {
      classes: 'border-amber-400/35 bg-amber-500/12 text-amber-200',
      Icon: AlertTriangle,
    };
  }
  if (v.includes('correct') || v.includes('strong') || v.includes('accurate')) {
    return {
      classes: 'border-[#5FD6A8]/35 bg-[#5FD6A8]/12 text-[#5FD6A8]',
      Icon: CheckCircle2,
    };
  }
  return {
    classes: 'border-[#CBA6E8]/35 bg-[#CBA6E8]/12 text-[#CBA6E8]',
    Icon: Info,
  };
}

const SIGNAL_LABELS = {
  wpm: { label: 'Speaking Pace', suffix: ' WPM' },
  fillers: { label: 'Filler Count', suffix: '' },
  filler_rate_pct: { label: 'Filler Rate', suffix: '%' },
  long_pauses: { label: 'Long Pauses (>2.5s)', suffix: '' },
  voice_steadiness_cv: { label: 'Voice Steadiness (CV)', suffix: '' },
  face_visible_pct: { label: 'Face Visible', suffix: '%' },
  eye_contact_pct: { label: 'Camera Eye Contact', suffix: '%' },
  posture_pct: { label: 'Posture Alignment', suffix: '%' },
  framing_pct: { label: 'Headroom Framing', suffix: '%' },
  head_stability_pct: { label: 'Head Stability', suffix: '%' },
  fidget_shifts: { label: 'Posture Shifts', suffix: '' },
  question_keyword_hit_pct: { label: 'Prompt Overlap', suffix: '%' },
  role_resume_hit_pct: { label: 'Domain Relevance', suffix: '%' },
  avg_answer_words: { label: 'Avg Words / Turn', suffix: '' },
  turns_evaluated: { label: 'Turns Evaluated', suffix: '' },
  accurate_turns: { label: 'Accurate Turns', suffix: '' },
  off_topic_turns: { label: 'Off-Topic Turns', suffix: '' },
};

const DIM_META = {
  confidence: {
    icon: Mic,
    accent: 'text-[#E1F534]',
    ring: 'border-[#E1F534]/25',
    subtitle: 'Pace, fillers, pauses, and vocal steadiness',
  },
  technical_depth: {
    icon: BarChart3,
    accent: 'text-[#CBA6E8]',
    ring: 'border-[#CBA6E8]/25',
    subtitle: 'Factual accuracy, architecture reasoning, and metrics',
  },
  body_language: {
    icon: Eye,
    accent: 'text-[#5FD6A8]',
    ring: 'border-[#5FD6A8]/25',
    subtitle: 'On-device camera presence, framing, and posture',
  },
  relevance: {
    icon: Target,
    accent: 'text-sky-300',
    ring: 'border-sky-300/25',
    subtitle: 'Direct answer fit to the prompt and target job role',
  },
};

function formatSignalEntries(signals) {
  if (!signals || typeof signals !== 'object') return [];
  return Object.entries(signals)
    .filter(([, val]) => val !== null && val !== undefined && val !== '')
    .map(([key, val]) => {
      const meta = SIGNAL_LABELS[key] || {
        label: key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        suffix: '',
      };
      const formattedVal =
        typeof val === 'number'
          ? Number.isInteger(val)
            ? `${val}${meta.suffix}`
            : `${val.toFixed(2)}${meta.suffix}`
          : String(val);
      return { key, label: meta.label, value: formattedVal };
    });
}

export default function ReportPage({
  activeReport,
  justFinished = false,
  savedWithVideo = false,
  onDismissPopup,
  onSelectReport,
  onOpenHistory,
  onPracticeAgain,
  onStatusChange,
}) {
  const [selectedQuestionId, setSelectedQuestionId] = useState(null);
  const [showRubricModal, setShowRubricModal] = useState(false);

  const savedReports = useMemo(() => loadReports(), [activeReport?.session_id]);

  useEffect(() => {
    onStatusChange?.(
      activeReport ? `Report · ${activeReport.role || 'Session'} (${activeReport.overall_score}/100)` : 'Report · No Session',
    );
  }, [activeReport?.session_id, activeReport?.overall_score, activeReport?.role, onStatusChange]);

  if (!activeReport) {
    return (
      <main className="mx-auto min-h-screen max-w-5xl px-6 pb-24 pt-28 text-white">
        <div className="rounded-[24px] border border-white/10 bg-[#161618] p-10 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#3A383F]/70 text-[#CBA6E8]">
            <BarChart3 size={22} />
          </div>
          <h1 className="text-2xl font-normal tracking-[-0.02em] text-white">No interview report selected yet</h1>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#9CA3AF]">
            Complete a mock interview or pick one of your saved local sessions to inspect decoded vocal telemetry, camera body language metrics, and per-question correctness verdicts.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onPracticeAgain?.()}
              className="inline-flex items-center gap-2 rounded-[10px] bg-[#E1F534] px-5 py-2.5 text-sm font-medium text-black transition hover:brightness-95"
            >
              Start Mock Interview <ArrowRight size={15} />
            </button>
            <button
              type="button"
              onClick={() => onOpenHistory?.()}
              className="inline-flex items-center gap-2 rounded-[10px] border border-white/15 bg-white/5 px-5 py-2.5 text-sm text-white transition hover:bg-white/10"
            >
              <Film size={15} /> Open Recording Vault
            </button>
          </div>
        </div>

        {savedReports.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-xs uppercase tracking-[0.2em] text-[#9CA3AF]">Recent Saved Reports</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {savedReports.slice(0, 6).map((item) => (
                <button
                  key={item.session_id}
                  type="button"
                  onClick={() => onSelectReport?.(item)}
                  className="flex items-center justify-between rounded-[16px] border border-white/10 bg-[#161618] p-4 text-left transition hover:border-white/25"
                >
                  <div>
                    <div className="text-sm font-medium text-white">{item.role || 'Mock Interview'}</div>
                    <div className="mt-0.5 text-xs text-[#9CA3AF]">
                      {item.difficulty} · {formatTime(item.total_duration_sec)} · {item.question_reviews?.length || 0} Qs
                    </div>
                  </div>
                  <span className="rounded-lg bg-white/10 px-2.5 py-1 text-sm font-medium text-[#E1F534]">
                    {item.overall_score}/100
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
    );
  }

  const band = getReadinessBand(activeReport.overall_score);
  const BandIcon = band.icon;
  const dimensionOrder = ['technical_depth', 'relevance', 'confidence', 'body_language'];
  const dimensions = activeReport.dimensions || {};
  const reviews = Array.isArray(activeReport.question_reviews) ? activeReport.question_reviews : [];
  const moments = Array.isArray(activeReport.key_moments) ? activeReport.key_moments : [];

  const handleMomentClick = (moment) => {
    setSelectedQuestionId(moment.question_id);
    const el = document.getElementById(`question-review-${moment.question_id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-5 pb-28 pt-28 text-white print:bg-white print:pt-6 print:text-black">
      {/* Post-Interview Completion Modal */}
      {justFinished && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-md print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Interview saved and scored"
        >
          <div className="w-full max-w-lg rounded-[24px] border border-white/15 bg-[#161618] p-7 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5FD6A8]/15 text-[#5FD6A8]">
                  <Sparkles size={20} />
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-[0.2em] text-[#9CA3AF]">Session Complete</div>
                  <h2 className="text-xl font-normal text-white">Scorecard & Local Vault Ready</h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onDismissPopup}
                className="rounded-lg p-1.5 text-[#9CA3AF] transition hover:bg-white/10 hover:text-white"
                aria-label="Close summary modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 rounded-[16px] border border-white/10 bg-black/50 p-4">
              <div>
                <div className="text-[11px] uppercase tracking-[0.16em] text-[#9CA3AF]">Overall Score</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-3xl font-normal text-white">
                    {activeReport.overall_score !== null && activeReport.overall_score !== undefined
                      ? activeReport.overall_score
                      : '—'}
                  </span>
                  <span className="text-xs text-[#9CA3AF]">
                    {activeReport.overall_score !== null && activeReport.overall_score !== undefined
                      ? `/ 100 · ${band.label}`
                      : `· ${band.label}`}
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-[0.16em] text-[#9CA3AF]">Local Recording</div>
                <div className="mt-1 flex items-center gap-1.5 text-sm text-white">
                  <HardDrive size={14} className={savedWithVideo ? 'text-[#5FD6A8]' : 'text-amber-300'} />
                  <span>{savedWithVideo ? 'Video + Mic Saved' : 'Transcript & JSON Saved'}</span>
                </div>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#9CA3AF]">
              {savedWithVideo
                ? 'Your composite studio interview video (.webm) and full telemetry log were saved locally in IndexedDB (up to 3 recent recordings retained; zero video leaves your device).'
                : 'Your report, transcript, and detection timeline were saved in local browser storage. (Video file capture was unavailable or exited early.)'}
            </p>

            <div className="mt-6 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={onDismissPopup}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-[10px] bg-[#E1F534] px-4 py-2.5 text-sm font-medium text-black transition hover:brightness-95"
              >
                Inspect Report
              </button>
              <button
                type="button"
                onClick={() => {
                  onDismissPopup?.();
                  onOpenHistory?.();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-[10px] border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white transition hover:bg-white/10"
              >
                <Film size={15} /> Open Vault Video
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Scoring Transparency Modal */}
      {showRubricModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-md print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="How your interview was scored"
        >
          <div className="w-full max-w-2xl rounded-[24px] border border-white/15 bg-[#161618] p-7 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-[0.2em] text-[#9CA3AF]">Rubric Transparency</div>
                <h2 className="mt-0.5 text-xl font-normal text-white">How Observable Signals Map to Scores</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowRubricModal(false)}
                className="rounded-lg p-1.5 text-[#9CA3AF] hover:bg-white/10 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            <div className="mt-5 space-y-3 text-xs leading-relaxed text-[#C7C3D0]">
              <div className="rounded-xl border border-white/10 bg-black/45 p-3.5">
                <strong className="text-[#E1F534]">Confidence (Speech Delivery Telemetry):</strong> Weighted from speaking pace (ideal 115–155 WPM), filler-word density (um/uh/like per 100 words), extended silences (&gt;2.5s), and turn-to-turn steadiness CV.
              </div>
              <div className="rounded-xl border border-white/10 bg-black/45 p-3.5">
                <strong className="text-[#5FD6A8]">Body Language (Client-Side MediaPipe):</strong> Computed 100% locally in your browser from face visibility %, camera gaze alignment %, shoulder posture symmetry, headroom framing %, and erratic posture shifts. Unmeasured dims display "Unmeasured" instead of guessing.
              </div>
              <div className="rounded-xl border border-white/10 bg-black/45 p-3.5">
                <strong className="text-[#CBA6E8]">Technical Depth & Role Relevance:</strong> Checks factual correctness against the question, target domain terminology, concrete examples/numbers, and penalizes wrong or off-topic filler statements (`Off-topic / Incorrect`: 10–35).
              </div>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowRubricModal(false)}
                className="rounded-[10px] bg-white px-4 py-2 text-xs font-medium text-black"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Executive Summary Hero Card */}
      <section className="rounded-[24px] border border-white/10 bg-[#161618] p-6 sm:p-8 print:border-black/20 print:bg-white">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.16em]">
              <span className="rounded-[8px] bg-[#3A383F] px-2.5 py-1 text-white">
                {activeReport.role || 'Mock Interview'}
              </span>
              <span className="rounded-[8px] border border-white/15 px-2.5 py-1 text-[#C7C3D0]">
                {activeReport.difficulty || 'mid'} · {formatTime(activeReport.total_duration_sec)}
              </span>
              <span className="rounded-[8px] border border-white/15 px-2.5 py-1 text-[#9CA3AF]">
                Engine: {activeReport.provider || 'offline_fallback'}
              </span>
            </div>

            <h1 className="mt-4 text-[clamp(26px,3.2vw,38px)] font-normal leading-[1.12] tracking-[-0.03em] text-white print:text-black">
              Performance Coaching Report
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#C7C3D0] print:text-neutral-700">
              {activeReport.overall_summary || band.summary}
            </p>
            {activeReport.notice && (
              <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-xs text-amber-200">
                <Info size={14} /> {activeReport.notice}
              </div>
            )}
          </div>

          {/* Score Ring + Readiness Pill */}
          <div className="flex shrink-0 flex-col items-start gap-4 rounded-[20px] border border-white/10 bg-black/60 p-5 sm:flex-row sm:items-center lg:min-w-[300px]">
            <div className="relative flex h-24 w-24 items-center justify-center">
              <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="42" stroke="rgba(255,255,255,0.1)" strokeWidth="8" fill="none" />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  stroke="#E1F534"
                  strokeWidth="8"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={`${Math.max(0, Math.min(100, Number(activeReport.overall_score) || 0)) * 2.64} 264`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-normal tracking-tight text-white">
                  {activeReport.overall_score !== null && activeReport.overall_score !== undefined
                    ? activeReport.overall_score
                    : '—'}
                </span>
                <span className="text-[10px] uppercase tracking-widest text-[#9CA3AF]">
                  {activeReport.overall_score !== null && activeReport.overall_score !== undefined ? '/ 100' : 'N/A'}
                </span>
              </div>
            </div>

            <div>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${band.tone}`}>
                <BandIcon size={13} /> {band.label}
              </span>
              <div className="mt-2.5 text-xs text-[#9CA3AF]">
                {reviews.length} question{reviews.length === 1 ? '' : 's'} evaluated
              </div>
              <button
                type="button"
                onClick={() => setShowRubricModal(true)}
                className="mt-1.5 inline-flex items-center gap-1 text-xs text-[#CBA6E8] underline-offset-4 hover:underline print:hidden"
              >
                <HelpCircle size={12} /> How these scores were computed
              </button>
            </div>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 print:hidden">
          <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
            <ShieldCheck size={14} className="text-[#5FD6A8]" />
            <span>
              {activeReport.disclaimer ||
                'Practice feedback based on observable speech, content, and local video signals — not judgments of personality or emotion.'}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onOpenHistory?.()}
              className="inline-flex items-center gap-1.5 rounded-[9px] border border-white/15 bg-white/5 px-3.5 py-2 text-xs text-white transition hover:bg-white/10"
            >
              <Film size={13} className="text-[#5FD6A8]" /> Local Vault Video
            </button>
            <button
              type="button"
              onClick={() => downloadJson(activeReport, `interview-report-${activeReport.session_id || 'session'}.json`)}
              className="inline-flex items-center gap-1.5 rounded-[9px] border border-white/15 bg-white/5 px-3.5 py-2 text-xs text-white transition hover:bg-white/10"
            >
              <Download size={13} /> Export JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-[9px] border border-white/15 bg-white/5 px-3.5 py-2 text-xs text-white transition hover:bg-white/10"
            >
              <Printer size={13} /> Print / PDF
            </button>
            <button
              type="button"
              onClick={() => onPracticeAgain?.()}
              className="inline-flex items-center gap-1.5 rounded-[9px] bg-[#E1F534] px-4 py-2 text-xs font-medium text-black transition hover:brightness-95"
            >
              <RefreshCw size={13} /> Practice Again
            </button>
          </div>
        </div>
      </section>

      {/* Key Moments Jump Strip */}
      {moments.length > 0 && (
        <section className="mt-6 rounded-[18px] border border-white/10 bg-[#161618] p-4 sm:px-6 print:hidden">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-[0.2em] text-[#9CA3AF]">
              Key Moments Timeline · Click to jump to question evidence
            </span>
            <span className="text-xs text-[#9CA3AF]">{moments.length} timestamps</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {moments.map((m, idx) => {
              const active = selectedQuestionId === m.question_id;
              return (
                <button
                  key={`${m.question_id}-${idx}`}
                  type="button"
                  onClick={() => handleMomentClick(m)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs transition ${
                    active
                      ? 'border-[#E1F534] bg-[#E1F534]/15 text-[#E1F534]'
                      : 'border-white/12 bg-black/40 text-[#D6D2E0] hover:border-white/30'
                  }`}
                >
                  <Clock size={12} />
                  <span className="font-mono text-[11px] opacity-80">{formatTime(m.timestamp_sec)}</span>
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 4 Competency Cards with Inline Decoded Telemetry */}
      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#9CA3AF]">Decoded Rubric Breakdown</div>
            <h2 className="mt-1 text-xl font-normal tracking-[-0.02em] text-white print:text-black">
              Observable Signals & Competency Scores
            </h2>
          </div>
          <span className="text-xs text-[#9CA3AF]">Every score shows the exact telemetry or textual basis recorded</span>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {dimensionOrder.map((key) => {
            const dim = dimensions[key];
            if (!dim) return null;
            const meta = DIM_META[key] || {
              icon: Activity,
              accent: 'text-white',
              ring: 'border-white/15',
              subtitle: '',
            };
            const IconComp = meta.icon;
            const measured = dim.measured !== false && dim.score !== null && dim.score !== undefined;
            const signalList = formatSignalEntries(dim.signals);
            const evidenceList = Array.isArray(dim.evidence) ? dim.evidence : [];

            return (
              <article
                key={key}
                className={`flex flex-col justify-between rounded-[20px] border bg-[#161618] p-6 print:border-black/20 print:bg-white ${meta.ring}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className={`mt-0.5 rounded-xl bg-white/5 p-2.5 ${meta.accent}`}>
                        <IconComp size={18} />
                      </div>
                      <div>
                        <h3 className="text-base font-medium text-white print:text-black">{dim.label || key}</h3>
                        <p className="text-xs text-[#9CA3AF]">{meta.subtitle}</p>
                      </div>
                    </div>

                    <div className="text-right">
                      {measured ? (
                        <div className="flex items-baseline justify-end gap-1">
                          <span className="text-2xl font-normal text-white print:text-black">{dim.score}</span>
                          <span className="text-xs text-[#9CA3AF]">/100</span>
                        </div>
                      ) : (
                        <span className="inline-flex rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-xs text-[#9CA3AF]">
                          Unmeasured
                        </span>
                      )}
                      <div className="mt-1 inline-flex rounded-md bg-white/8 px-2 py-0.5 text-[11px] font-medium text-[#D6D2E0]">
                        {dim.rubric_anchor || (measured ? 'Evaluated' : 'Not Captured')}
                      </div>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full transition-all ${
                        !measured
                          ? 'w-0 bg-white/20'
                          : dim.score >= 80
                          ? 'bg-[#5FD6A8]'
                          : dim.score >= 60
                          ? 'bg-[#E1F534]'
                          : dim.score >= 45
                          ? 'bg-amber-400'
                          : 'bg-rose-400'
                      }`}
                      style={{ width: measured ? `${Math.max(4, Math.min(100, dim.score))}%` : '0%' }}
                    />
                  </div>

                  {/* Unmeasured honest explanation OR inline decoded signals */}
                  {!measured && dim.unmeasured_reason && (
                    <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-500/8 p-3 text-xs text-amber-200">
                      Not guessed because: {dim.unmeasured_reason}
                    </div>
                  )}

                  {signalList.length > 0 && (
                    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {signalList.map((sig) => (
                        <div key={sig.key} className="rounded-xl border border-white/8 bg-black/45 px-3 py-2">
                          <div className="text-[10px] uppercase tracking-[0.1em] text-[#9CA3AF]">{sig.label}</div>
                          <div className="mt-0.5 font-mono text-sm text-white print:text-black">{sig.value}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Why It Mattered */}
                  {dim.why_it_mattered && (
                    <div className="mt-4 rounded-xl border border-white/8 bg-black/35 p-3.5 text-xs leading-relaxed text-[#D6D2E0]">
                      <span className="font-medium text-white">Why this impacted your score: </span>
                      {dim.why_it_mattered}
                    </div>
                  )}

                  {/* Observed Evidence */}
                  {evidenceList.length > 0 && (
                    <ul className="mt-3.5 space-y-1.5 text-xs text-[#C7C3D0]">
                      {evidenceList.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#CBA6E8]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Actionable Next Adjustment */}
                {dim.one_fix && (
                  <div className="mt-4 rounded-xl border border-[#E1F534]/20 bg-[#E1F534]/[0.06] p-3.5 text-xs leading-relaxed text-[#EAE8F2]">
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E1F534]">
                      Coaching Recommendation
                    </div>
                    {dim.one_fix}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Per-Question Answer Correctness & Revision Breakdown */}
      <section className="mt-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#9CA3AF]">Question-by-Question Audit</div>
            <h2 className="mt-1 text-xl font-normal tracking-[-0.02em] text-white print:text-black">
              Factual Accuracy & Answer Quality Breakdown
            </h2>
          </div>
          <span className="text-xs text-[#9CA3AF]">Checks prompt fit, correctness, and concrete proof</span>
        </div>

        <div className="space-y-4">
          {reviews.map((rev, index) => {
            const verdict = rev.correctness_verdict || 'Reviewed';
            const verdictStyle = getVerdictStyle(verdict);
            const VerdictIcon = verdictStyle.Icon;
            const isSelected = selectedQuestionId === rev.question_id;

            return (
              <article
                key={rev.question_id || index}
                id={`question-review-${rev.question_id}`}
                className={`rounded-[20px] border bg-[#161618] p-6 transition ${
                  isSelected ? 'border-[#E1F534]/60 shadow-[0_0_0_1px_rgba(225,245,52,0.25)]' : 'border-white/10'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
                      <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-white">Q{index + 1}</span>
                      <span className="font-mono">{formatTime(rev.timestamp_sec)}</span>
                      {Array.isArray(rev.tags) &&
                        rev.tags.map((t, i) => (
                          <span key={i} className="rounded-full border border-white/12 px-2 py-0.5 text-[11px]">
                            {t}
                          </span>
                        ))}
                    </div>
                    <h3 className="mt-2.5 text-base font-medium leading-snug text-white print:text-black">
                      {rev.question_text}
                    </h3>
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${verdictStyle.classes}`}
                  >
                    <VerdictIcon size={13} /> {verdict}
                  </span>
                </div>

                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-white/8 bg-black/45 p-4">
                    <div className="text-[10px] uppercase tracking-[0.16em] text-[#9CA3AF]">What You Answered</div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#E5E3ED]">
                      {rev.answer_snippet || '(No spoken answer captured for this question.)'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/8 bg-black/45 p-4">
                    <div className="text-[10px] uppercase tracking-[0.16em] text-[#9CA3AF]">Accuracy & Evidence Audit</div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#D6D2E0]">{rev.evidence_note}</p>
                  </div>
                </div>

                {rev.one_fix && (
                  <div className="mt-3 rounded-xl border border-[#CBA6E8]/20 bg-[#CBA6E8]/[0.06] px-4 py-3 text-xs leading-relaxed text-[#E8E4EE]">
                    <span className="font-semibold text-[#CBA6E8]">How to strengthen this answer: </span>
                    {rev.one_fix}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Switch Between Saved Local Reports */}
      {savedReports.length > 1 && (
        <section className="mt-10 rounded-[20px] border border-white/10 bg-[#161618] p-5 print:hidden">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs uppercase tracking-[0.2em] text-[#9CA3AF]">Other Local Practice Sessions</h2>
            <button
              type="button"
              onClick={() => onOpenHistory?.()}
              className="text-xs text-[#E1F534] hover:underline"
            >
              Open Full Vault & Videos →
            </button>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-1">
            {savedReports.map((item) => {
              const current = item.session_id === activeReport.session_id;
              return (
                <button
                  key={item.session_id}
                  type="button"
                  onClick={() => onSelectReport?.(item)}
                  className={`min-w-[220px] shrink-0 rounded-xl border p-3 text-left transition ${
                    current
                      ? 'border-[#E1F534] bg-[#E1F534]/10'
                      : 'border-white/10 bg-black/40 hover:border-white/25'
                  }`}
                >
                  <div className="truncate text-xs font-medium text-white">{item.role || 'Interview'}</div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#9CA3AF]">
                    <span>{formatTime(item.total_duration_sec)}</span>
                    <span className="font-mono text-[#E1F534]">{item.overall_score}/100</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
