import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Film,
  Info,
  Printer,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { downloadJson, loadReports } from '../lib/storage';

const numFmt = new Intl.NumberFormat(undefined);

function formatDuration(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function getBand(score) {
  if (score === null || score === undefined || Number.isNaN(Number(score))) {
    return {
      label: 'Insufficient audio',
      color: 'text-[var(--text-secondary)]',
      Icon: Info,
      summary: 'Too little spoken audio was captured to calculate a fair score, so no number was guessed.',
    };
  }
  const n = Number(score);
  if (n >= 80) {
    return {
      label: 'Interview ready',
      color: 'text-[var(--status-success)]',
      Icon: CheckCircle2,
      summary: 'Consistent technical accuracy and steady vocal delivery across evaluated turns.',
    };
  }
  if (n >= 65) {
    return {
      label: 'Solid foundation',
      color: 'text-[var(--status-success)]',
      Icon: CheckCircle2,
      summary: 'Core concepts covered well. Tightening the missed items below will raise accuracy further.',
    };
  }
  if (n >= 40) {
    return {
      label: 'Developing',
      color: 'text-[var(--status-warning)]',
      Icon: AlertTriangle,
      summary: 'Partial coverage observed. Name concrete mechanisms, trade-offs, and measurable outcomes.',
    };
  }
  return {
    label: 'Needs focus',
    color: 'text-[var(--status-danger)]',
    Icon: XCircle,
    summary: 'Most answers missed expected concepts, were too brief, or drifted off-topic.',
  };
}

function formatSignals(signals) {
  if (!signals || typeof signals !== 'object') return '';
  const map = {
    wpm: (v) => `${numFmt.format(v)} WPM`,
    fillers: (v) => `${numFmt.format(v)} fillers`,
    filler_rate_pct: (v) => `${v}% filler rate`,
    long_pauses: (v) => `${v} long pauses`,
    voice_steadiness_cv: (v) => `steadiness CV ${Number(v).toFixed(2)}`,
    face_visible_pct: (v) => `${v}% face visible`,
    eye_contact_pct: (v) => `${v}% eye contact`,
    posture_pct: (v) => `${v}% posture`,
    framing_pct: (v) => `${v}% framing`,
    head_stability_pct: (v) => `${v}% stability`,
    fidget_shifts: (v) => `${v} posture shifts`,
    answers_checked: (v) => `${v} checked`,
    keywords_matched: (v) => `${v} keywords matched`,
    correct_answers: (v) => `${v} correct`,
    off_topic_or_wrong: (v) => `${v} off-topic`,
    concept_hit_pct: (v) => `${v}% concept coverage`,
    total_words: (v) => `${v} words`,
    active_speech_sec: (v) => `${Number(v).toFixed(1)} s voiced`,
  };
  return Object.entries(signals)
    .filter(([, v]) => v !== null && v !== undefined && v !== '')
    .map(([k, v]) => (map[k] ? map[k](v) : `${k.replace(/_/g, ' ')}: ${v}`))
    .join(' · ');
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
  const [showMethod, setShowMethod] = useState(false);
  const savedReports = useMemo(() => loadReports(), [activeReport?.session_id]);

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
      <main className="qt-page px-6 pb-24 pt-28">
        <div className="mx-auto max-w-4xl">
          <p className="qt-caption">Report · Performance debrief</p>
          <h1 className="qt-display mt-3">No report selected</h1>
          <p className="qt-body mt-3 max-w-[65ch]">
            Finish a mock interview or select a saved local report below to review scores, reasons, matched concepts, and vocal/camera signals.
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
            <section className="mt-12 border-t border-[var(--border-subtle)] pt-8">
              <h2 className="qt-h2 mb-4">Recent local reports</h2>
              <ul className="space-y-3">
                {savedReports.slice(0, 8).map((item) => (
                  <li key={item.session_id}>
                    <button
                      type="button"
                      onClick={() => onSelectReport?.(item)}
                      className="qt-panel flex w-full items-center justify-between gap-4 p-5 text-left transition hover:bg-[var(--surface-hover)]"
                    >
                      <div>
                        <p className="text-[1rem] font-medium text-[var(--text-primary)]">{item.role || 'Mock Interview'}</p>
                        <p className="qt-caption mt-1">
                          {item.difficulty} · {formatDuration(item.total_duration_sec)} · {item.question_reviews?.length || 0} evaluated answers
                        </p>
                      </div>
                      <span className="text-[1.125rem] font-medium tabular-nums text-[var(--text-primary)]">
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

  const band = getBand(activeReport.overall_score);
  const BandIcon = band.Icon;
  const dimensionOrder = ['technical_depth', 'relevance', 'confidence', 'body_language'];
  const dimensions = activeReport.dimensions || {};
  const reviews = Array.isArray(activeReport.question_reviews) ? activeReport.question_reviews : [];
  const integrityEvents = Array.isArray(activeReport.integrity_events) ? activeReport.integrity_events : [];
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
    <main className="qt-page px-6 pb-24 pt-28 print:bg-white print:pt-6 print:text-black">
      {/* Peak-End completion dialog (§1) with Escape support (§1.3) */}
      {justFinished && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-done-title"
        >
          <div className="qt-panel w-full max-w-md p-7 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="qt-caption">Session complete</p>
                <h2 id="report-done-title" className="qt-h2 mt-1">Your interview debrief is ready</h2>
              </div>
              <button
                type="button"
                onClick={onDismissPopup}
                aria-label="Close summary dialog"
                className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="my-5 border-y border-[var(--border-subtle)] py-4">
              <p className="flex items-baseline gap-2">
                <span className="qt-display tabular-nums">{activeReport.overall_score ?? '—'}</span>
                <span className="qt-body text-[var(--text-muted)]">
                  {activeReport.overall_score !== null && activeReport.overall_score !== undefined ? '/ 100' : ''}
                </span>
              </p>
              <p className={`mt-1.5 flex items-center gap-1.5 text-[1rem] ${band.color}`}>
                <BandIcon size={16} aria-hidden="true" />
                <span>{band.label}</span>
              </p>
              <p className="qt-body mt-2">
                {savedWithVideo
                  ? 'Local video, audio, transcript, and report were saved inside browser IndexedDB.'
                  : 'Transcript and report were saved locally in your browser.'}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={onDismissPopup} className="qt-btn-primary flex-1">
                Read full report
              </button>
              <button type="button" onClick={() => onOpenHistory?.()} className="qt-btn-secondary">
                Open recordings
              </button>
            </div>
          </div>
        </div>
      )}

      <article className="mx-auto max-w-4xl">
        {/* Inverted Pyramid Summary (§1) */}
        <header className="border-b border-[var(--border-subtle)] pb-8">
          <p className="qt-caption">
            Report · {activeReport.role || 'Mock Interview'} · {activeReport.difficulty || 'mid'} · {formatDuration(activeReport.total_duration_sec)} · Engine: {activeReport.provider || 'offline_fallback'}
          </p>

          <div className="mt-4 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="qt-display print:text-black">Interview debrief</h1>
              <p className="qt-body mt-3 max-w-[62ch] print:text-neutral-700">
                {activeReport.overall_summary || band.summary}
              </p>
            </div>

            <div className="shrink-0 sm:text-right">
              <p className="flex items-baseline gap-1.5 sm:justify-end">
                <span className="qt-display tabular-nums print:text-black">{activeReport.overall_score ?? '—'}</span>
                {activeReport.overall_score !== null && activeReport.overall_score !== undefined && (
                  <span className="qt-caption">/ 100</span>
                )}
              </p>
              <p className={`mt-1 inline-flex items-center gap-1.5 text-[1rem] ${band.color}`}>
                <BandIcon size={16} aria-hidden="true" />
                <span>{band.label}</span>
              </p>
            </div>
          </div>

          <p className="qt-caption mt-5 max-w-[65ch]">
            {activeReport.overall_summary && activeReport.overall_summary !== band.summary ? `${band.summary} ` : ''}
            Uncertainty note: confidence and body language reflect observable practice signals (pace, fillers, pauses, gaze proxy, framing) — never personality, honesty, or emotion.
          </p>

          {/* One primary CTA + quiet secondary actions */}
          <div className="mt-6 flex flex-wrap items-center gap-3 print:hidden">
            <button type="button" onClick={() => onPracticeAgain?.()} className="qt-btn-primary">
              Practice again
            </button>
            <button type="button" onClick={() => onOpenHistory?.()} className="qt-btn-secondary">
              Local Vault Video
            </button>
            <button
              type="button"
              onClick={() => downloadJson(activeReport, `interview-report-${(activeReport.session_id || 'session').slice(0, 8)}.json`)}
              className="qt-btn-secondary"
            >
              <Download size={15} aria-hidden="true" /> Export JSON
            </button>
            <button type="button" onClick={() => window.print()} className="qt-btn-secondary">
              <Printer size={15} aria-hidden="true" /> Print / PDF
            </button>
            <button
              type="button"
              onClick={() => setShowMethod((v) => !v)}
              className="qt-caption min-h-[44px] px-2 underline underline-offset-4 hover:text-[var(--text-primary)]"
            >
              {showMethod ? 'Hide scoring method' : 'Why this scoring?'}
            </button>
          </div>

          {showMethod && (
            <div className="qt-panel mt-5 space-y-2 p-5">
              <p className="qt-body">
                <span className="text-[var(--text-primary)]">Zero-base scoring:</span> every answer starts at 0/100 and earns points strictly from matched concepts, factual accuracy, and measurable delivery. Empty or off-topic replies score 0–10/100.
              </p>
              <p className="qt-caption">
                Weights: Technical Depth 35% · Relevance 30% · Confidence 20% · Body Language 15% (automatically re-weighted over measured signals only).
              </p>
            </div>
          )}
        </header>

        {/* Integrity Status — colour + icon + text (§1.4) */}
        <section className="border-b border-[var(--border-subtle)] py-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className={`flex items-center gap-2 text-[1rem] font-medium ${hasViolations ? 'text-[var(--status-danger)]' : 'text-[var(--status-success)]'}`}>
              {hasViolations ? <ShieldAlert size={18} aria-hidden="true" /> : <ShieldCheck size={18} aria-hidden="true" />}
              <span>{integritySummary.status}</span>
            </p>
            <p className="qt-caption tabular-nums">
              F11 locks: {integritySummary.f11_violations || 0} · Fullscreen exits: {integritySummary.fullscreen_exits || 0} · Focus loss: {integritySummary.tab_switches || 0} · Blocked actions: {integritySummary.blocked_actions || 0}
            </p>
          </div>
          {integrityEvents.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {integrityEvents.map((ev, i) => (
                <li key={i} className="qt-caption flex justify-between gap-4 text-[var(--text-secondary)]">
                  <span>{ev.detail}</span>
                  <span className="shrink-0 tabular-nums">{formatDuration(ev.time_sec)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 4 Dimensions — Clean Single-Level Panels */}
        <section className="border-b border-[var(--border-subtle)] py-10" aria-labelledby="score-breakdown-heading">
          <h2 id="score-breakdown-heading" className="qt-h2 mb-6 print:text-black">Score breakdown and reasons</h2>
          <div className="space-y-4">
            {dimensionOrder.map((key) => {
              const d = dimensions[key];
              if (!d) return null;
              const measured = d.measured && d.score !== null && d.score !== undefined;
              const formula = Array.isArray(d.formula_breakdown) ? d.formula_breakdown : [];
              const signalsText = formatSignals(d.signals);
              const evidenceList = Array.isArray(d.evidence) ? d.evidence : [];
              const extraEvidence = d.why_it_mattered ? evidenceList.slice(0, 3) : evidenceList.slice(1, 4);

              return (
                <div key={key} className="qt-panel p-6">
                  <div className="grid gap-5 md:grid-cols-[190px_1fr]">
                    <div>
                      <h3 className="text-[1rem] font-medium text-[var(--text-primary)]">{d.label}</h3>
                      <p className="mt-2 flex items-baseline gap-1">
                        <span className="text-[1.75rem] font-medium leading-none tabular-nums text-[var(--text-primary)]">
                          {measured ? d.score : 'Unmeasured'}
                        </span>
                        {measured && <span className="qt-caption">/ 100</span>}
                      </p>
                      <p className="qt-caption mt-1">{measured ? d.rubric_anchor : 'Not guessed'}</p>
                    </div>

                    <div className="space-y-2.5">
                      <p className="qt-body max-w-[65ch]">
                        {!measured
                          ? d.unmeasured_reason || 'Insufficient signal was captured to score this dimension honestly.'
                          : d.why_it_mattered || evidenceList[0] || `Scored ${d.score}/100 against observed signals.`}
                      </p>

                      {signalsText && (
                        <p className="qt-caption">
                          Measured signals: <span className="text-[var(--text-secondary)]">{signalsText}</span>
                        </p>
                      )}

                      {extraEvidence.length > 0 && (
                        <ul className="list-disc space-y-1 pl-5">
                          {extraEvidence.map((ev, i) => (
                            <li key={i} className="qt-body max-w-[65ch]">{ev}</li>
                          ))}
                        </ul>
                      )}

                      {d.one_fix && (
                        <p className="qt-body max-w-[65ch] pt-1 text-[var(--text-primary)]">
                          Concrete next fix: {d.one_fix}
                        </p>
                      )}

                      {formula.length > 0 && (
                        <details className="pt-2">
                          <summary className="qt-caption min-h-[36px] cursor-pointer underline underline-offset-4 hover:text-[var(--text-primary)]">
                            Show exact scoring math
                          </summary>
                          <div className="mt-2 overflow-x-auto">
                            <table className="w-full min-w-[420px] border-collapse text-left text-[0.875rem]">
                              <thead>
                                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                                  <th className="py-2 pr-3 font-medium">Factor</th>
                                  <th className="py-2 pr-3 font-medium">Weight</th>
                                  <th className="py-2 pr-3 font-medium">Actual</th>
                                  <th className="py-2 pr-3 font-medium">Target</th>
                                  <th className="py-2 text-right font-medium">Score</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                                {formula.map((row, idx) => (
                                  <tr key={idx}>
                                    <td className="py-2 pr-3 text-[var(--text-primary)]">{row.metric || row.factor}</td>
                                    <td className="py-2 pr-3 tabular-nums">{row.weight}</td>
                                    <td className="py-2 pr-3 tabular-nums">{row.actual}</td>
                                    <td className="py-2 pr-3">{row.target}</td>
                                    <td className="py-2 text-right tabular-nums text-[var(--text-primary)]">{row.score}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </details>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Question-by-Question Review */}
        <section className="pt-10" aria-labelledby="qa-review-heading">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="qa-review-heading" className="qt-h2 print:text-black">Question-by-question review</h2>
            <span className="qt-caption">{reviews.length} answer{reviews.length === 1 ? '' : 's'} evaluated</span>
          </div>

          {reviews.length === 0 ? (
            <p className="qt-body text-[var(--text-muted)]">No answers were submitted before this session ended.</p>
          ) : (
            <ol className="space-y-4">
              {reviews.map((q, idx) => {
                const verdictText = q.correctness_verdict || q.verdict || 'Reviewed';
                const vLower = String(verdictText).toLowerCase();
                const isBad = vLower.includes('incorrect') || vLower.includes('off-topic') || vLower.includes('unanswered');
                const isMid = vLower.includes('partial') || vLower.includes('weak') || vLower.includes('incomplete');
                const VIcon = isBad ? XCircle : isMid ? AlertTriangle : CheckCircle2;
                const vColor = isBad
                  ? 'text-[var(--status-danger)]'
                  : isMid
                    ? 'text-[var(--status-warning)]'
                    : 'text-[var(--status-success)]';
                const matched = Array.isArray(q.matched_keywords) ? q.matched_keywords : [];
                const missing = Array.isArray(q.missing_keywords) ? q.missing_keywords : [];

                return (
                  <li key={q.question_id || idx} id={`question-review-${q.question_id}`} className="qt-panel p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="qt-caption">
                        {String(idx + 1).padStart(2, '0')} · {formatDuration(q.timestamp_sec)}
                      </p>
                      <p className={`inline-flex items-center gap-1.5 text-[1rem] tabular-nums ${vColor}`}>
                        <VIcon size={16} aria-hidden="true" />
                        <span className="text-[var(--text-primary)]">{q.score ?? '—'}/100</span>
                        <span>· {verdictText}</span>
                      </p>
                    </div>

                    <h3 className="mt-3 max-w-[65ch] text-[1.125rem] font-medium leading-[1.4] text-[var(--text-primary)]">
                      {q.question_text}
                    </h3>

                    <blockquote className="mt-4 max-w-[65ch] border-l-2 border-[var(--border-strong)] pl-4 qt-body italic">
                      {q.answer_snippet || q.answer_excerpt || '(No spoken answer captured)'}
                    </blockquote>

                    <div className="mt-4 max-w-[65ch] space-y-2 border-t border-[var(--border-subtle)] pt-4">
                      <p className="qt-body">
                        <span className="text-[var(--text-primary)]">Why this score: </span>
                        {q.evidence_note || q.reason || 'Evaluated against expected role concepts and specificity.'}
                      </p>
                      <p className="qt-caption">
                        <span className="text-[var(--status-success)]">Matched Concepts ({matched.length}): </span>
                        <span className="text-[var(--text-secondary)]">{matched.length > 0 ? matched.join(', ') : 'None matched'}</span>
                      </p>
                      {missing.length > 0 && (
                        <p className="qt-caption">
                          <span className="text-[var(--status-danger)]">Missing Expected Concepts ({missing.length}): </span>
                          <span className="text-[var(--text-secondary)]">{missing.join(', ')}</span>
                        </p>
                      )}
                      {(q.reference_answer || q.ideal_answer_hint) && (
                        <p className="qt-body">
                          <span className="text-[var(--text-primary)]">Strong Reference Outline: </span>
                          {q.reference_answer || q.ideal_answer_hint}
                        </p>
                      )}
                      {(q.one_fix || q.improvement) && (
                        <p className="qt-body text-[var(--text-primary)]">
                          How to improve: {q.one_fix || q.improvement}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </article>
    </main>
  );
}
