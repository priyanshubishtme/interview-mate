import { accountKey } from '../lib/account';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Film,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import RubricRadarChart from '../components/charts/RubricRadarChart';
import ScoreRing, { getScoreBand } from '../components/charts/ScoreRing';
import SignalGauge from '../components/charts/SignalGauge';
import TurnTrajectoryChart from '../components/charts/TurnTrajectoryChart';
import { downloadJson, loadReports } from '../lib/storage';

const numFmt = new Intl.NumberFormat(undefined);

function formatDuration(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function formatSignalsCompact(signals) {
  if (!signals || typeof signals !== 'object') return '';
  const map = {
    wpm: (v) => `${numFmt.format(v)} WPM`,
    fillers: (v) => `${numFmt.format(v)} fillers`,
    filler_rate_pct: (v) => `${v}% filler`,
    long_pauses: (v) => `${v} pauses`,
    voice_steadiness_cv: (v) => `CV ${Number(v).toFixed(2)}`,
    face_visible_pct: (v) => `${v}% visible`,
    eye_contact_pct: (v) => `${v}% gaze`,
    posture_pct: (v) => `${v}% posture`,
    framing_pct: (v) => `${v}% framed`,
    head_stability_pct: (v) => `${v}% steady`,
    fidget_shifts: (v) => `${v} shifts`,
    answers_checked: (v) => `${v} checked`,
    keywords_matched: (v) => `${v} matched`,
    correct_answers: (v) => `${v} strong`,
    off_topic_or_wrong: (v) => `${v} off-topic`,
    concept_hit_pct: (v) => `${v}% hits`,
    total_words: (v) => `${v} words`,
    active_speech_sec: (v) => `${Number(v).toFixed(1)}s voiced`,
  };
  return Object.entries(signals)
    .filter(([, v]) => v !== null && v !== undefined && v !== '')
    .slice(0, 4)
    .map(([k, v]) => (map[k] ? map[k](v) : `${k.replace(/_/g, ' ')}: ${v}`))
    .join(' · ');
}

export default function ReportPage({
  section,
  onPage,
  activeReport,
  justFinished = false,
  savedWithVideo = false,
  onDismissPopup,
  onSelectReport,
  onOpenHistory,
  onPracticeAgain,
  onStatusChange,
}) {
  const page =
    ['Overview', 'Answers', 'Scoring', 'Delivery'].find((item) => item.toLowerCase() === section) ||
    'Overview';
  const setPage = (name) => onPage(name.toLowerCase());
  const [showMethod, setShowMethod] = useState(false);
  const [qaFilter, setQaFilter] = useState('all'); // 'all' | 'needs_work' | 'strong'
  const [copiedSummary, setCopiedSummary] = useState(false);
  const savedReports = useMemo(() => loadReports(), [activeReport?.session_id]);

  const previousReport = useMemo(() => {
    if (!activeReport) return null;
    const idx = savedReports.findIndex((r) => r.session_id === activeReport.session_id);
    if (idx >= 0 && savedReports[idx + 1]) return savedReports[idx + 1];
    return savedReports.find((r) => r.session_id !== activeReport.session_id) || null;
  }, [activeReport, savedReports]);

  const handleCopySummary = async () => {
    if (!activeReport) return;
    const dims = activeReport.dimensions || {};
    const lines = [
      `# Rehearse Lift Report — ${activeReport.role} (${activeReport.difficulty})`,
      `Overall: **${activeReport.overall_score ?? 'Unmeasured'}/100** | Duration: ${formatDuration(activeReport.total_duration_sec)}`,
      '',
      activeReport.overall_summary || '',
      '',
      '## Dimensions',
      ...['technical_depth', 'relevance', 'confidence', 'body_language']
        .map((k) => {
          const d = dims[k];
          if (!d) return null;
          return `- **${d.label}:** ${d.measured && d.score !== null ? `${d.score}/100` : 'Unmeasured'} — Fix: ${d.one_fix || '—'}`;
        })
        .filter(Boolean),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  useEffect(() => {
    onStatusChange?.('ready');
  }, [onStatusChange]);

  useEffect(() => {
    if (!justFinished) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onDismissPopup?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [justFinished, onDismissPopup]);

  if (!activeReport) {
    return (
      <main className="qt-page qt-page-report overflow-x-clip px-5 pb-24 pt-28">
        <div className="film-grain pointer-events-none fixed inset-0" />
        <div className="relative z-10 mx-auto max-w-5xl">
          <span className="qt-chip">
            <Sparkles size={12} className="text-[var(--data-secondary)]" aria-hidden="true" />
            Coaching Debrief
          </span>
          <h1 className="qt-display mt-3">
            <span className="text-white">No report selected.</span>{' '}
            <span className="text-[#A8A4B3]">Pick a session below.</span>
          </h1>
          <p className="qt-body mt-3 max-w-[62ch]">
            Finish a live mock interview or open a saved session to explore your animated radar
            chart, turn-by-turn trajectory, delivery gauges, and exact scoring math.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" onClick={() => onPracticeAgain?.()} className="qt-btn-primary">
              Start mock interview <ArrowRight size={16} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => onOpenHistory?.()} className="qt-btn-secondary">
              <Film size={16} aria-hidden="true" /> Open local recordings
            </button>
          </div>

          {savedReports.length > 0 && (
            <section className="mt-12">
              <h2 className="qt-h2 mb-4">Recent local reports</h2>
              <ul className="grid gap-4 sm:grid-cols-2">
                {savedReports.slice(0, 6).map((item) => (
                  <li key={item.session_id}>
                    <button
                      type="button"
                      onClick={() => onSelectReport?.(item)}
                      className="qt-panel flex w-full items-center justify-between gap-4 p-5 text-left transition hover:border-white/25"
                    >
                      <div>
                        <p className="text-[1rem] font-medium text-white">
                          {item.role || 'Mock Interview'}
                        </p>
                        <p className="qt-caption mt-1">
                          {item.difficulty} · {formatDuration(item.total_duration_sec)} ·{' '}
                          {item.question_reviews?.length || 0} Qs
                        </p>
                      </div>
                      <span className="text-[1.125rem] font-medium tabular-nums text-white">
                        {item.overall_score ?? '—'}/100
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>
    );
  }

  const band = getScoreBand(activeReport.overall_score);
  const dimensionOrder = ['technical_depth', 'relevance', 'confidence', 'body_language'];
  const dimensions = activeReport.dimensions || {};
  const confSignals = dimensions.confidence?.signals || {};
  const bodySignals = dimensions.body_language?.signals || {};
  const reviews = Array.isArray(activeReport.question_reviews) ? activeReport.question_reviews : [];
  const integrityEvents = Array.isArray(activeReport.integrity_events)
    ? activeReport.integrity_events
    : [];
  const integritySummary = activeReport.integrity_summary || {
    status: integrityEvents.length > 0 ? 'Warnings Logged' : 'Clean Proctored Session',
    total_violations: integrityEvents.length,
    f11_violations: 0,
    fullscreen_exits: 0,
    tab_switches: 0,
    blocked_actions: 0,
  };
  const hasViolations = (integritySummary.total_violations || 0) > 0;

  return (
    <main className="qt-page qt-page-report overflow-x-clip px-5 pb-24 pt-28 print:bg-white print:pt-6 print:text-black">
      <div className="film-grain pointer-events-none fixed inset-0 print:hidden" />

      {justFinished && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-md print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-done-title"
        >
          <div className="qt-panel max-h-[90dvh] overflow-y-auto w-full max-w-md p-7 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="qt-caption">Session complete</p>
                <h2 id="report-done-title" className="qt-h2 mt-1">
                  Your debrief is ready
                </h2>
              </div>
              <button
                type="button"
                onClick={onDismissPopup}
                aria-label="Close summary dialog"
                className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            <div className="my-5 flex items-center justify-center border-y border-[var(--border-subtle)] py-5">
              <ScoreRing score={activeReport.overall_score} size={132} />
            </div>
            <p className="qt-caption text-center text-[var(--text-secondary)]">
              {savedWithVideo
                ? 'AI + mic video saved privately in IndexedDB.'
                : 'Transcript and report saved privately in your browser.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" onClick={onDismissPopup} className="qt-btn-primary flex-1">
                Open report
              </button>
              <button type="button" onClick={() => onOpenHistory?.()} className="qt-btn-secondary">
                History
              </button>
            </div>
          </div>
        </div>
      )}

      <article className="relative z-10 mx-auto max-w-6xl space-y-6">
        {/* Compact Animated Hero Band */}
        <header className="qt-panel p-5 sm:p-7">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="qt-chip">{activeReport.role || 'Mock Interview'}</span>
                <span className="qt-caption">
                  {activeReport.difficulty || 'mid'} ·{' '}
                  {formatDuration(activeReport.total_duration_sec)} ·{' '}
                  {activeReport.provider || 'offline_fallback'}
                </span>
              </div>
              <h1 className="qt-display print:text-black">
                <span className="text-white">Interview report</span>{' '}
              </h1>
              <p className="qt-body max-w-[60ch] text-[0.95rem] print:text-neutral-700">
                {activeReport.overall_summary || band.summary}
              </p>
            </div>

            <div className="shrink-0">
              <ScoreRing
                score={activeReport.overall_score}
                size={126}
                label={
                  previousReport &&
                  typeof activeReport.overall_score === 'number' &&
                  typeof previousReport.overall_score === 'number'
                    ? `${activeReport.overall_score - previousReport.overall_score >= 0 ? '+' : ''}${
                        activeReport.overall_score - previousReport.overall_score
                      } pts vs last (${previousReport.overall_score})`
                    : 'Answer quality'
                }
              />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4 print:hidden">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onPracticeAgain?.()}
                className="qt-btn-primary min-h-[40px]"
              >
                Practice again
              </button>
              <button
                type="button"
                onClick={() => onOpenHistory?.()}
                className="qt-btn-secondary min-h-[40px]"
              >
                Replay Video
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadJson(
                    activeReport,
                    `interview-report-${(activeReport.session_id || 'session').slice(0, 8)}.json`,
                  )
                }
                className="qt-btn-secondary min-h-[40px]"
              >
                <Download size={14} aria-hidden="true" /> JSON
              </button>
              <button
                type="button"
                onClick={handleCopySummary}
                className="qt-btn-secondary min-h-[40px]"
              >
                {copiedSummary ? (
                  <Check size={14} className="text-[#5FD6A8]" aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                {copiedSummary ? 'Copied' : 'Copy Summary'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="qt-btn-secondary min-h-[40px]"
              >
                <Printer size={14} aria-hidden="true" /> PDF
              </button>
            </div>
            <div className="flex items-center gap-4">
              <span
                className={`inline-flex items-center gap-1.5 text-[12px] ${hasViolations ? 'text-[var(--status-danger)]' : 'text-[var(--status-success)]'}`}
              >
                {hasViolations ? (
                  <ShieldAlert size={14} aria-hidden="true" />
                ) : (
                  <ShieldCheck size={14} aria-hidden="true" />
                )}
                {integritySummary.status}
              </span>
              <button
                type="button"
                onClick={() => setShowMethod((v) => !v)}
                className="qt-caption underline underline-offset-4 hover:text-white"
              >
                {showMethod ? 'Hide method' : 'Weights'}
              </button>
            </div>
          </div>

          {showMethod && (
            <p className="qt-caption mt-3 border-l-2 border-[var(--data-secondary)] pl-3 text-[var(--text-secondary)]">
              {activeReport.scoring_method === 'content_v2'
                ? '55% technical depth and 45% relevance, normalized over measured dimensions. Speech and camera coaching never affect the total.'
                : 'Earlier report using the original scoring method.'}
              {activeReport.demo_mode
                ? ' Local estimates measure word and concept coverage. They cannot verify factual correctness.'
                : ' AI feedback can be wrong. Verify important claims.'}
            </p>
          )}
          {integrityEvents.length > 0 && (
            <ul className="mt-3 space-y-1 border-t border-[var(--border-subtle)] pt-2.5">
              {integrityEvents.map((ev, i) => (
                <li
                  key={i}
                  className="qt-caption flex justify-between gap-4 text-[var(--status-danger)]"
                >
                  <span>{ev.detail}</span>
                  <span className="shrink-0 tabular-nums">{formatDuration(ev.time_sec)}</span>
                </li>
              ))}
            </ul>
          )}
        </header>

        <nav
          className="grid grid-cols-2 sm:grid-cols-4 gap-2 print:hidden"
          aria-label="Report sections"
        >
          {['Overview', 'Answers', 'Scoring', 'Delivery'].map((name) => (
            <button
              key={name}
              aria-pressed={page === name}
              onClick={() => setPage(name)}
              className={page === name ? 'qt-btn-primary' : 'qt-btn-secondary'}
            >
              {name}
            </button>
          ))}
        </nav>
        <div className={page === 'Overview' ? 'space-y-6' : 'hidden print:block'}>
          <section
            className="grid gap-5 lg:grid-cols-12"
            aria-label="Visual score charts and signal gauges"
          >
            <div className="qt-panel flex flex-col justify-between p-5 lg:col-span-5">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <h2 className="text-[1rem] font-medium text-white">Dimension profile</h2>
                <span className="qt-caption">vs. 75 benchmark</span>
              </div>
              <RubricRadarChart dimensions={dimensions} />
            </div>

            <div className="qt-panel flex flex-col justify-between p-5 lg:col-span-7">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <h2 className="text-[1rem] font-medium text-white">Turn scores</h2>
                <span className="qt-caption">
                  {reviews.length} evaluated turn{reviews.length === 1 ? '' : 's'}
                </span>
              </div>
              <TurnTrajectoryChart reviews={reviews} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-12 lg:grid-cols-4">
              <SignalGauge
                label="Speaking Pace"
                value={confSignals.wpm}
                unit=" WPM"
                min={60}
                max={220}
                idealMin={120}
                idealMax={160}
                hint="Target 120–160 WPM"
              />
              <SignalGauge
                label="Filler Rate"
                value={confSignals.filler_rate_pct}
                unit="%"
                min={0}
                max={12}
                idealMin={0}
                idealMax={1.2}
                hint="Target ≤ 1.2%"
              />
              <SignalGauge
                label="Camera Gaze"
                value={bodySignals.eye_contact_pct}
                unit="%"
                min={0}
                max={100}
                idealMin={75}
                idealMax={100}
                hint="Target ≥ 75%"
              />
              <SignalGauge
                label="Posture Alignment"
                value={bodySignals.posture_pct}
                unit="%"
                min={0}
                max={100}
                idealMin={80}
                idealMax={100}
                hint="Target ≥ 80%"
              />
            </div>
          </section>

          <TurnSignals
            reviews={reviews}
            onAnswer={() => {
              setQaFilter('all');
              setPage('Answers');
            }}
          />
        </div>
        <div className={page === 'Delivery' ? '' : 'hidden print:block'}>
          <Reflection key={activeReport.session_id} report={activeReport} />
        </div>
        <div className={page === 'Scoring' ? '' : 'hidden print:block'}>
          <section aria-labelledby="score-breakdown-heading">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="score-breakdown-heading" className="qt-h2 print:text-black">
                Dimension highlights
              </h2>
              <p className="qt-caption">Observable practice signals — never judgments of emotion</p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {dimensionOrder.map((key) => {
                const d = dimensions[key];
                if (!d) return null;
                const measured = d.measured && d.score !== null && d.score !== undefined;
                const dBand = getScoreBand(measured ? d.score : null);
                const formula = Array.isArray(d.formula_breakdown) ? d.formula_breakdown : [];
                const signalsText = formatSignalsCompact(d.signals);
                const evidenceList = Array.isArray(d.evidence) ? d.evidence : [];

                const prevDim = previousReport?.dimensions?.[key];
                const delta =
                  measured && prevDim?.measured && typeof prevDim.score === 'number'
                    ? Number(d.score) - Number(prevDim.score)
                    : null;
                return (
                  <div key={key} className="qt-panel flex flex-col justify-between gap-3 p-5">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-[1rem] font-medium text-white print:text-black">
                            {d.label}
                          </h3>
                          <p className="qt-caption mt-0.5">
                            {measured ? d.rubric_anchor : 'Not guessed'}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="flex items-baseline justify-end gap-1">
                            <span className="text-[1.5rem] font-medium leading-none tabular-nums text-white">
                              {measured ? d.score : '—'}
                            </span>
                            {measured && <span className="qt-caption">/100</span>}
                          </p>
                          {delta !== null && (
                            <p
                              className={`text-[11px] tabular-nums ${delta > 0 ? 'text-[#5FD6A8]' : delta < 0 ? 'text-[#FF8A9B]' : 'text-[#9A97A6]'}`}
                            >
                              {delta > 0 ? `↑ +${delta}` : delta < 0 ? `↓ ${delta}` : '→ 0'} vs last
                            </p>
                          )}
                        </div>
                      </div>

                      <div
                        className="h-2 w-full overflow-hidden rounded-full bg-white/10"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: measured ? `${Math.max(4, d.score)}%` : '0%',
                            backgroundColor: dBand.bar,
                          }}
                        />
                      </div>

                      {signalsText && (
                        <p className="qt-caption text-[var(--text-secondary)]">{signalsText}</p>
                      )}

                      {!measured && (
                        <p className="qt-caption text-[var(--status-warning)]">
                          {d.unmeasured_reason ||
                            'Insufficient signal was captured to score this dimension honestly.'}
                        </p>
                      )}

                      {d.one_fix && (
                        <p className="qt-caption text-white">
                          Fix: <span className="text-[var(--text-secondary)]">{d.one_fix}</span>
                        </p>
                      )}
                    </div>

                    {(d.why_it_mattered || evidenceList.length > 0 || formula.length > 0) && (
                      <details className="border-t border-[var(--border-subtle)] pt-2.5">
                        <summary className="qt-caption cursor-pointer underline underline-offset-4 hover:text-white">
                          Details &amp; exact scoring math
                        </summary>
                        <div className="mt-3 space-y-2.5">
                          {d.why_it_mattered && (
                            <p className="qt-caption text-[var(--text-secondary)]">
                              {d.why_it_mattered}
                            </p>
                          )}
                          {evidenceList.length > 0 && (
                            <ul className="list-disc space-y-1 pl-4">
                              {evidenceList.slice(0, 3).map((ev, i) => (
                                <li key={i} className="qt-caption text-[var(--text-secondary)]">
                                  {ev}
                                </li>
                              ))}
                            </ul>
                          )}
                          {formula.length > 0 && (
                            <div className="overflow-x-auto pt-1">
                              <table className="w-full min-w-[320px] border-collapse text-left text-[0.78rem]">
                                <thead>
                                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                                    <th className="py-1 pr-2 font-medium">Factor</th>
                                    <th className="py-1 pr-2 font-medium">Wt</th>
                                    <th className="py-1 pr-2 font-medium">Actual</th>
                                    <th className="py-1 text-right font-medium">Score</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                                  {formula.map((row, idx) => (
                                    <tr key={idx}>
                                      <td className="py-1 pr-2 text-white">
                                        {row.metric || row.factor}
                                      </td>
                                      <td className="py-1 pr-2 tabular-nums">{row.weight}</td>
                                      <td className="py-1 pr-2 tabular-nums">{row.actual}</td>
                                      <td className="py-1 text-right tabular-nums text-white">
                                        {row.score}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </details>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Question-by-Question Review with Key Moments Jumps & Filters */}
        </div>
        <div className={page === 'Answers' ? '' : 'hidden print:block'}>
          <section aria-labelledby="qa-review-heading">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="qa-review-heading" className="qt-h2 print:text-black">
                  Question-by-question review
                </h2>
                {reviews.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 print:hidden">
                    {reviews.map((q, idx) => (
                      <button
                        key={`jump-${q.question_id || idx}`}
                        type="button"
                        onClick={() => {
                          setQaFilter('all');
                          setTimeout(() => {
                            document
                              .getElementById(`question-review-${q.question_id}`)
                              ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }, 40);
                        }}
                        className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-[#C8C6D2] transition hover:border-[#E1F534]/50 hover:text-white"
                      >
                        {formatDuration(q.timestamp_sec)} Q{idx + 1}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 rounded-[9px] border border-white/10 bg-black/35 p-1 text-[12px] print:hidden">
                {[
                  ['all', `All (${reviews.length})`],
                  [
                    'needs_work',
                    `Needs Work (${reviews.filter((q) => (q.score ?? 0) < 70).length})`,
                  ],
                  ['strong', `Strong (${reviews.filter((q) => (q.score ?? 0) >= 70).length})`],
                ].map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setQaFilter(id)}
                    className={`rounded-[6px] px-2.5 py-1 transition ${
                      qaFilter === id
                        ? 'bg-[#E1F534] font-medium text-[#111114]'
                        : 'text-[#9A97A6] hover:text-white'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {reviews.length === 0 ? (
              <p className="qt-panel qt-body p-6 text-[var(--text-muted)]">
                No answers were submitted before this session ended.
              </p>
            ) : (
              <ol className="space-y-4">
                {reviews
                  .filter((q) =>
                    qaFilter === 'needs_work'
                      ? (q.score ?? 0) < 70
                      : qaFilter === 'strong'
                        ? (q.score ?? 0) >= 70
                        : true,
                  )
                  .map((q, idx) => {
                    const verdictText = q.correctness_verdict || q.verdict || 'Reviewed';
                    const vLower = String(verdictText).toLowerCase();
                    const isBad =
                      vLower.includes('incorrect') ||
                      vLower.includes('off-topic') ||
                      vLower.includes('unanswered');
                    const isMid =
                      vLower.includes('partial') ||
                      vLower.includes('weak') ||
                      vLower.includes('incomplete');
                    const VIcon = isBad ? XCircle : isMid ? AlertTriangle : CheckCircle2;
                    const vColor = isBad
                      ? 'text-[var(--status-danger)]'
                      : isMid
                        ? 'text-[var(--status-warning)]'
                        : 'text-[var(--status-success)]';
                    const matched = Array.isArray(q.matched_keywords) ? q.matched_keywords : [];
                    const missing = Array.isArray(q.missing_keywords) ? q.missing_keywords : [];

                    return (
                      <li
                        key={q.question_id || idx}
                        id={`question-review-${q.question_id}`}
                        className="qt-panel p-6"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[0.75rem] text-[var(--data-secondary)]">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span className="qt-caption tabular-nums">
                              {formatDuration(q.timestamp_sec)}
                            </span>
                          </div>
                          <p
                            className={`inline-flex items-center gap-1.5 text-[0.95rem] tabular-nums ${vColor}`}
                          >
                            <VIcon size={15} aria-hidden="true" />
                            <span className="text-white">{q.score ?? '—'}/100</span>
                            <span>· {verdictText}</span>
                          </p>
                        </div>

                        <div className="mt-4 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
                          <div>
                            <h3 className="text-[1.0625rem] font-medium leading-[1.4] text-white print:text-black">
                              {q.question_text}
                            </h3>
                            <blockquote className="mt-3 border-l-2 border-[var(--border-strong)] pl-4 qt-body italic">
                              {q.answer_snippet ||
                                q.answer_excerpt ||
                                '(No spoken answer captured)'}
                            </blockquote>
                            {q.speech?.measured && (
                              <p className="qt-caption mt-3">
                                {q.speech.wpm} words/min · {q.speech.filler_count} fillers ·{' '}
                                {q.speech.long_pauses} long pauses.{' '}
                                {q.speech.wpm > 160
                                  ? 'Pause after the main idea before giving an example.'
                                  : q.speech.filler_count
                                    ? 'Replace one filler with a silent breath.'
                                    : 'Replay the recording and check that the main point is clear on first listen.'}
                              </p>
                            )}
                          </div>

                          <div className="space-y-2.5 lg:border-l lg:border-[var(--border-subtle)] lg:pl-6">
                            <p className="qt-body text-[0.95rem]">
                              <span className="text-white">Verdict note: </span>
                              {q.evidence_note ||
                                q.reason ||
                                'Evaluated against expected concepts.'}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {matched.map((kw) => (
                                <span
                                  key={`m-${kw}`}
                                  className="rounded-md border border-[#5FD6A8]/30 bg-[#5FD6A8]/10 px-2 py-0.5 text-[11px] text-[#5FD6A8]"
                                >
                                  ✓ {kw}
                                </span>
                              ))}
                              {missing.map((kw) => (
                                <span
                                  key={`x-${kw}`}
                                  className="rounded-md border border-[#FF8A9B]/30 bg-[#FF8A9B]/10 px-2 py-0.5 text-[11px] text-[#FF8A9B]"
                                >
                                  ✕ {kw}
                                </span>
                              ))}
                            </div>
                            {(q.reference_answer || q.ideal_answer_hint) && (
                              <p className="qt-caption text-[var(--text-secondary)]">
                                <span className="text-white">Strong outline: </span>
                                {q.reference_answer || q.ideal_answer_hint}
                              </p>
                            )}
                            {(q.one_fix || q.improvement) && (
                              <p className="qt-caption text-white">
                                Improve next:{' '}
                                <span className="text-[var(--text-secondary)]">
                                  {q.one_fix || q.improvement}
                                </span>
                              </p>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
              </ol>
            )}
          </section>
        </div>
      </article>
    </main>
  );
}

function Reflection({ report }) {
  const key = accountKey('reflection_' + report.session_id);
  const [values, setValues] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) || {};
    } catch {
      return {};
    }
  });
  const [error, setError] = useState(false);
  return (
    <section className="qt-panel space-y-4 p-6">
      <h2 className="qt-h2">Confidence and clarity check</h2>
      <p className="qt-body">
        Replay one answer in History. Can you hear the main point on the first listen? Mark words
        you had to replay. Record the same answer again using shorter sentences and a pause before
        the result.
      </p>
      <p className="qt-caption">
        Your own ratings · 1 low to 5 high · excluded from the score. Pace and camera movement
        cannot establish personality, confidence or pronunciation.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        {report.confidence_before && <span>Before practice · {report.confidence_before}/5</span>}
        {['Confidence now', 'Speech clarity'].map((label) => (
          <label key={label}>
            {label}
            <select
              className="qt-input mt-2"
              value={values[label] || ''}
              onChange={(e) => {
                const next = { ...values, [label]: e.target.value };
                setValues(next);
                try {
                  localStorage.setItem(key, JSON.stringify(next));
                } catch {
                  setError(true);
                }
              }}
            >
              <option value="">Rate yourself</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {error && <p>Storage unavailable. Your ratings will reset when you leave.</p>}
    </section>
  );
}

function TurnSignals({ reviews, onAnswer }) {
  if (!reviews.length) return null;
  const spoken = reviews.filter((q) => q.speech?.measured);
  const weakest = reviews.reduce((low, q) => (q.score < low.score ? q : low));
  const words = spoken.reduce((sum, q) => sum + q.speech.word_count, 0);
  const seconds = spoken.reduce((sum, q) => sum + q.speech.duration_sec, 0);
  const fillers = spoken.reduce((sum, q) => sum + q.speech.filler_count, 0);
  const pauses = spoken.reduce((sum, q) => sum + q.speech.long_pauses, 0);
  const max = Math.max(180, ...spoken.map((q) => q.speech.wpm || 0));
  return (
    <section className="qt-panel p-6 space-y-5">
      <h2 className="qt-h2">What to practice next</h2>
      <p className="qt-body">
        Start with answer {reviews.indexOf(weakest) + 1} · {weakest.score}/100
      </p>
      <p>{weakest.question_text}</p>
      <p className="qt-body">{weakest.evidence_note}</p>
      <p className="text-[#e1f534]">{weakest.one_fix}</p>
      <h3 className="font-medium">Concept coverage and pace by answer</h3>
      <p className="qt-caption">
        Lavender shows expected concepts mentioned. Green shows words per minute on a scale up to{' '}
        {Math.ceil(max)}. A missing bar means no usable signal or zero matches. Mentioning a term
        does not prove correctness.
      </p>
      {reviews.map((q, i) => {
        const n = q.expected_keywords?.length || 0;
        const hits =
          q.matched_keywords?.filter((k) => q.expected_keywords?.includes(k)).length || 0;
        const pace = q.speech?.measured ? q.speech.wpm : null;
        return (
          <div
            className="grid grid-cols-[2rem_1fr] sm:grid-cols-[2rem_1fr_1fr] items-center gap-3 text-xs"
            key={i}
          >
            <a onClick={onAnswer} href={'#question-review-' + q.question_id} className="underline">
              Q{i + 1}
            </a>
            {[
              [n ? hits / n : 0, n ? hits + '/' + n : '—', '#cba6e8'],
              [pace / max, pace ? Math.round(pace) + ' wpm' : '—', '#5fd6a8'],
            ].map(([fraction, label, color]) => (
              <div key={color} className="col-start-2 flex gap-3 items-center sm:col-auto">
                <div className="h-2 flex-1 rounded bg-white/10">
                  <div
                    className="h-2 rounded"
                    style={{ width: Math.min(100, fraction * 100) + '%', backgroundColor: color }}
                  />
                </div>
                <span className="w-16">{label}</span>
              </div>
            ))}
          </div>
        );
      })}
      <p className="qt-body">
        {words
          ? words +
            ' words in ' +
            Math.round(seconds) +
            ' seconds · ' +
            fillers +
            ' possible fillers · ' +
            pauses +
            ' pauses over 2.5 seconds. ' +
            (fillers / words > 0.03
              ? 'Try a silent breath in place of a filler.'
              : (words * 60) / seconds > 160
                ? 'Slow down before technical terms and numbers.'
                : 'Listen for a clear ending to each sentence.')
          : 'No measured speech yet. Give a longer spoken response with working captions to see delivery trends.'}
      </p>
    </section>
  );
}
