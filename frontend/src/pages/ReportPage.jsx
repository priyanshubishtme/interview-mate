import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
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
  ShieldAlert,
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
      summary: 'Consistent technical accuracy, strong keyword coverage, and steady delivery.',
    };
  }
  if (n >= 65) {
    return {
      label: 'Solid Foundation',
      tone: 'text-[#E1F534] border-[#E1F534]/35 bg-[#E1F534]/12',
      bar: 'bg-[#E1F534]',
      icon: Award,
      summary: 'Good core concepts covered with targeted areas to strengthen.',
    };
  }
  if (n >= 40) {
    return {
      label: 'Developing',
      tone: 'text-amber-300 border-amber-400/35 bg-amber-400/12',
      bar: 'bg-amber-400',
      icon: AlertTriangle,
      summary: 'Partial coverage observed; review missing expected keywords below.',
    };
  }
  return {
    label: 'Needs Focus',
    tone: 'text-rose-300 border-rose-400/35 bg-rose-400/12',
    bar: 'bg-rose-400',
    icon: XCircle,
    summary: 'Most answers missed expected concepts, were too brief, or were off-topic.',
  };
}

function getVerdictStyle(verdict = '') {
  const v = String(verdict).toLowerCase();
  if (v.includes('unanswered') || v.includes('no substance') || v.includes('incorrect') || v.includes('off-topic')) {
    return { classes: 'border-rose-400/35 bg-rose-500/12 text-rose-200', Icon: XCircle };
  }
  if (v.includes('weak') || v.includes('incomplete') || v.includes('partial')) {
    return { classes: 'border-amber-400/35 bg-amber-500/12 text-amber-200', Icon: AlertTriangle };
  }
  if (v.includes('correct') || v.includes('strong') || v.includes('accurate')) {
    return { classes: 'border-[#5FD6A8]/35 bg-[#5FD6A8]/12 text-[#5FD6A8]', Icon: CheckCircle2 };
  }
  return { classes: 'border-[#CBA6E8]/35 bg-[#CBA6E8]/12 text-[#CBA6E8]', Icon: Info };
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
  answers_checked: { label: 'Answers Checked', suffix: '' },
  keywords_matched: { label: 'Keywords Hit', suffix: '' },
  correct_answers: { label: 'Correct Turns', suffix: '' },
  off_topic_or_wrong: { label: 'Missed / Off-Topic', suffix: '' },
  question_match_count: { label: 'Matched Turns', suffix: '' },
  off_topic_count: { label: 'Off-Topic Turns', suffix: '' },
  concept_hit_pct: { label: 'Concept Match', suffix: '%' },
  total_words: { label: 'Total Words', suffix: '' },
  active_speech_sec: { label: 'Active Speech', suffix: 's' },
};

const DIM_META = {
  confidence: {
    icon: Mic,
    accent: 'text-[#E1F534]',
    ring: 'border-[#E1F534]/25',
    subtitle: '30% pace · 30% fillers · 20% pauses · 20% steadiness',
  },
  technical_depth: {
    icon: BarChart3,
    accent: 'text-[#CBA6E8]',
    ring: 'border-[#CBA6E8]/25',
    subtitle: 'Zero-base earned score from keyword match & reasoning',
  },
  body_language: {
    icon: Eye,
    accent: 'text-[#5FD6A8]',
    ring: 'border-[#5FD6A8]/25',
    subtitle: '35% gaze · 25% posture · 15% stability · 15% framing · 10% calm',
  },
  relevance: {
    icon: Target,
    accent: 'text-sky-300',
    ring: 'border-sky-300/25',
    subtitle: 'Direct match to prompt keywords & target role',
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
      activeReport
        ? `Report · ${activeReport.role || 'Session'} (${activeReport.overall_score ?? '—'}/100)`
        : 'Report · No Session',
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
            Complete a mock interview or open one of your saved local sessions to inspect keyword matches, missing concepts, vocal/camera formulas, and proctoring logs.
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
                    {item.overall_score ?? '—'}/100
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
  const integrityEvents = Array.isArray(activeReport.integrity_events) ? activeReport.integrity_events : [];
  const integritySummary = activeReport.integrity_summary || {
    status: integrityEvents.length > 0 ? 'Warnings Logged' : 'Clean Proctored Session',
    total_violations: integrityEvents.length,
    f11_violations: 0,
    fullscreen_exits: 0,
    tab_switches: 0,
    blocked_actions: 0,
  };

  const handleMomentClick = (moment) => {
    setSelectedQuestionId(moment.question_id);
    const el = document.getElementById(`question-review-${moment.question_id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
                  <h2 className="text-xl font-normal text-white">Scorecard &amp; Local Vault Ready</h2>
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
                ? 'Your studio interview video (.webm), keyword audit, and proctoring timeline were saved privately inside your browser IndexedDB (never uploaded).'
                : 'Your keyword audit, report, and proctoring timeline were saved locally in browser storage.'}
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
                <div className="text-[11px] uppercase tracking-[0.2em] text-[#9CA3AF]">Zero-Base Rubric Math</div>
                <h2 className="mt-0.5 text-xl font-normal text-white">How Every Score Starts at 0 &amp; Earns Marks</h2>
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
                <strong className="text-[#CBA6E8]">Technical Depth (35%) &amp; Role Relevance (25%):</strong> Every question defines concrete <code>expected_keywords</code> and a reference strong answer. Blank/non-answers earn <strong>0–4/100</strong>; off-topic answers earn <strong>0–18/100</strong>; weak 1-liners earn <strong>20–40/100</strong>. Good camera posture alone is capped and cannot inflate a failed content score.
              </div>
              <div className="rounded-xl border border-white/10 bg-black/45 p-3.5">
                <strong className="text-[#E1F534]">Confidence (20% — Deterministic Audio):</strong> 30% Speaking Pace (120–160 WPM ideal) + 30% Filler Rate (≤ 1.2% ideal) + 20% Hesitation Pauses (&gt;2.5s) + 20% Vocal Steadiness CV (0.20–0.55). Marked <em>Unmeasured</em> if &lt;15 words or &lt;6s audio.
              </div>
              <div className="rounded-xl border border-white/10 bg-black/45 p-3.5">
                <strong className="text-[#5FD6A8]">Body Language (20% — On-Device MediaPipe):</strong> 35% Camera Eye Contact + 25% Posture Alignment + 15% Head Stability + 15% Safe Framing + 10% Calmness/Fidgets. Marked <em>Unmeasured</em> whenever face visibility is below 20%.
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
                  stroke={
                    activeReport.overall_score >= 70
                      ? '#5FD6A8'
                      : activeReport.overall_score >= 45
                        ? '#E1F534'
                        : '#FB7185'
                  }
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
                {reviews.length} question{reviews.length === 1 ? '' : 's'} audited
              </div>
              <button
                type="button"
                onClick={() => setShowRubricModal(true)}
                className="mt-1.5 inline-flex items-center gap-1 text-xs text-[#CBA6E8] underline-offset-4 hover:underline print:hidden"
              >
                <HelpCircle size={12} /> View zero-base scoring math
              </button>
            </div>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 print:hidden">
          <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
            <ShieldCheck size={14} className="shrink-0 text-[#5FD6A8]" />
            <span>
              {activeReport.disclaimer ||
                'Practice feedback based on observable speech, concept match, and local video signals.'}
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

      {/* Proctoring & Session Integrity Summary */}
      <section
        className={`mt-5 rounded-[18px] border p-4 sm:px-6 ${
          integritySummary.f11_violations > 0
            ? 'border-rose-400/35 bg-rose-950/20'
            : integritySummary.total_violations > 0
              ? 'border-amber-400/30 bg-amber-950/15'
              : 'border-[#5FD6A8]/25 bg-[#121616]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {integritySummary.total_violations > 0 ? (
              <ShieldAlert size={18} className={integritySummary.f11_violations > 0 ? 'text-rose-300' : 'text-amber-300'} />
            ) : (
              <ShieldCheck size={18} className="text-[#5FD6A8]" />
            )}
            <div>
              <div className="text-[11px] uppercase tracking-[0.16em] text-[#9CA3AF]">Proctoring &amp; Integrity Status</div>
              <div className="text-sm font-medium text-white">{integritySummary.status}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 text-xs tabular-nums text-[#C7C3D0]">
            <span>F11 Locks: <strong className="text-white">{integritySummary.f11_violations || 0}</strong></span>
            <span>Fullscreen Exits: <strong className="text-white">{integritySummary.fullscreen_exits || 0}</strong></span>
            <span>Tab/Focus Loss: <strong className="text-white">{integritySummary.tab_switches || 0}</strong></span>
            <span>Blocked Actions: <strong className="text-white">{integritySummary.blocked_actions || 0}</strong></span>
          </div>
        </div>
        {integrityEvents.length > 0 && (
          <div className="mt-3 max-h-28 space-y-1 overflow-y-auto border-t border-white/10 pt-2.5 text-[11.5px]">
            {integrityEvents.map((ev, i) => (
              <div key={i} className="flex justify-between gap-3 text-rose-200/95">
                <span>{ev.detail}</span>
                <span className="shrink-0 font-mono text-[#9CA3AF]">{formatTime(ev.time_sec)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Key Moments Jump Strip */}
      {moments.length > 0 && (
        <section className="mt-5 rounded-[18px] border border-white/10 bg-[#161618] p-4 sm:px-6 print:hidden">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-[0.2em] text-[#9CA3AF]">
              Key Moments Timeline · Click to jump to keyword audit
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

      {/* 4 Competency Cards with Formula Breakdown Table */}
      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#9CA3AF]">Decoded Rubric Formulas</div>
            <h2 className="mt-1 text-xl font-normal tracking-[-0.02em] text-white print:text-black">
              Observable Signals &amp; Competency Scores
            </h2>
          </div>
          <span className="text-xs text-[#9CA3AF]">Exact weights, measured values, and earned points</span>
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
            const breakdownRows = Array.isArray(dim.formula_breakdown) ? dim.formula_breakdown : [];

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
                        <p className="text-[11px] text-[#9CA3AF]">{meta.subtitle}</p>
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

                  {/* Bar */}
                  <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full transition-all ${
                        !measured
                          ? 'w-0 bg-white/20'
                          : dim.score >= 70
                            ? 'bg-[#5FD6A8]'
                            : dim.score >= 45
                              ? 'bg-[#E1F534]'
                              : 'bg-rose-400'
                      }`}
                      style={{ width: measured ? `${Math.max(2, Math.min(100, dim.score))}%` : '0%' }}
                    />
                  </div>

                  {!measured && dim.unmeasured_reason && (
                    <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-500/8 p-3 text-xs text-amber-200">
                      Not guessed because: {dim.unmeasured_reason}
                    </div>
                  )}

                  {/* Formula Weight Breakdown Table */}
                  {breakdownRows.length > 0 && (
                    <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-black/45">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-white/5 text-[9.5px] uppercase tracking-[0.12em] text-[#9CA3AF]">
                          <tr>
                            <th className="px-3 py-1.5">Factor</th>
                            <th className="px-2 py-1.5">Wt</th>
                            <th className="px-2 py-1.5">Actual</th>
                            <th className="px-2 py-1.5">Target</th>
                            <th className="px-3 py-1.5 text-right">Score</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 font-mono text-[#E5E3ED]">
                          {breakdownRows.map((row, idx) => (
                            <tr key={idx}>
                              <td className="px-3 py-1.5 font-sans text-[#D6D2E0]">{row.metric}</td>
                              <td className="px-2 py-1.5 text-[#9CA3AF]">{row.weight}</td>
                              <td className="px-2 py-1.5 text-white">{row.actual}</td>
                              <td className="px-2 py-1.5 text-[#9CA3AF]">{row.target}</td>
                              <td
                                className={`px-3 py-1.5 text-right font-semibold ${
                                  row.score >= 70
                                    ? 'text-[#5FD6A8]'
                                    : row.score >= 45
                                      ? 'text-[#E1F534]'
                                      : 'text-rose-300'
                                }`}
                              >
                                {row.score}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {breakdownRows.length === 0 && signalList.length > 0 && (
                    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {signalList.map((sig) => (
                        <div key={sig.key} className="rounded-xl border border-white/8 bg-black/45 px-3 py-2">
                          <div className="text-[10px] uppercase tracking-[0.1em] text-[#9CA3AF]">{sig.label}</div>
                          <div className="mt-0.5 font-mono text-sm text-white">{sig.value}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {dim.why_it_mattered && (
                    <div className="mt-4 rounded-xl border border-white/8 bg-black/35 p-3.5 text-xs leading-relaxed text-[#D6D2E0]">
                      <span className="font-medium text-white">Scoring rule: </span>
                      {dim.why_it_mattered}
                    </div>
                  )}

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

                {dim.one_fix && (
                  <div className="mt-4 rounded-xl border border-[#E1F534]/20 bg-[#E1F534]/[0.06] p-3.5 text-xs leading-relaxed text-[#EAE8F2]">
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E1F534]">
                      Coaching Adjustment
                    </div>
                    {dim.one_fix}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Question-by-Question Keyword Match & Reference Answer Audit */}
      <section className="mt-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#9CA3AF]">Question-by-Question Keyword Audit</div>
            <h2 className="mt-1 text-xl font-normal tracking-[-0.02em] text-white print:text-black">
              Matched Concepts, Missing Keywords &amp; Reference Answers
            </h2>
          </div>
          <span className="text-xs text-[#9CA3AF]">Every question starts at 0 and earns points strictly</span>
        </div>

        <div className="space-y-4">
          {reviews.map((rev, index) => {
            const verdict = rev.correctness_verdict || 'Reviewed';
            const verdictStyle = getVerdictStyle(verdict);
            const VerdictIcon = verdictStyle.Icon;
            const isSelected = selectedQuestionId === rev.question_id;
            const matched = Array.isArray(rev.matched_keywords) ? rev.matched_keywords : [];
            const missing = Array.isArray(rev.missing_keywords) ? rev.missing_keywords : [];
            const qScore = rev.score !== undefined && rev.score !== null ? rev.score : null;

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
                      {qScore !== null && (
                        <span
                          className={`rounded-md px-2 py-0.5 font-mono font-semibold ${
                            qScore >= 70
                              ? 'bg-[#5FD6A8]/15 text-[#5FD6A8]'
                              : qScore >= 45
                                ? 'bg-[#E1F534]/15 text-[#E1F534]'
                                : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {qScore}/100
                        </span>
                      )}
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

                {/* Answer vs Audit */}
                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-white/8 bg-black/45 p-4">
                    <div className="text-[10px] uppercase tracking-[0.16em] text-[#9CA3AF]">What You Answered</div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#E5E3ED]">
                      {rev.answer_snippet || '(No spoken answer captured for this question.)'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/8 bg-black/45 p-4">
                    <div className="text-[10px] uppercase tracking-[0.16em] text-[#9CA3AF]">Strict Evaluation</div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#D6D2E0]">{rev.evidence_note}</p>
                  </div>
                </div>

                {/* Expected Keyword Match Strip */}
                {(matched.length > 0 || missing.length > 0) && (
                  <div className="mt-3.5 grid gap-3 rounded-xl border border-white/8 bg-black/35 p-3.5 sm:grid-cols-2">
                    <div>
                      <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5FD6A8]">
                        Matched Concepts ({matched.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {matched.length === 0 ? (
                          <span className="text-[11px] text-[#9CA3AF]">None matched</span>
                        ) : (
                          matched.map((kw) => (
                            <span
                              key={kw}
                              className="inline-flex items-center gap-1 rounded-md border border-[#5FD6A8]/30 bg-[#5FD6A8]/12 px-2 py-0.5 text-[11px] text-[#5FD6A8]"
                            >
                              <CheckCircle2 size={10} /> {kw}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-rose-300">
                        Missing Expected Concepts ({missing.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {missing.length === 0 ? (
                          <span className="text-[11px] text-[#5FD6A8]">All expected concepts hit!</span>
                        ) : (
                          missing.map((kw) => (
                            <span
                              key={kw}
                              className="inline-flex items-center gap-1 rounded-md border border-rose-400/25 bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-200"
                            >
                              <XCircle size={10} /> {kw}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Reference Strong Answer Sketch */}
                {rev.reference_answer && (
                  <div className="mt-3 rounded-xl border border-sky-300/20 bg-sky-400/[0.05] px-4 py-3 text-xs leading-relaxed text-[#E2EEF7]">
                    <span className="mr-1.5 inline-flex items-center gap-1 font-semibold text-sky-300">
                      <BookOpen size={12} /> Strong Reference Outline:
                    </span>
                    <span>{rev.reference_answer}</span>
                  </div>
                )}

                {rev.one_fix && (
                  <div className="mt-3 rounded-xl border border-[#CBA6E8]/20 bg-[#CBA6E8]/[0.06] px-4 py-3 text-xs leading-relaxed text-[#E8E4EE]">
                    <span className="font-semibold text-[#CBA6E8]">How to fix next time: </span>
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
              Open Full Vault &amp; Videos →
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
                    <span className="font-mono text-[#E1F534]">{item.overall_score ?? '—'}/100</span>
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
