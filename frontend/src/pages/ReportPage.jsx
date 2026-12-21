import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Download,
  Film,
  Printer,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { downloadJson, loadReports } from '../lib/storage';

function formatTime(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function getReadinessBand(score) {
  if (score === null || score === undefined || Number.isNaN(Number(score))) {
    return {
      label: 'Insufficient audio',
      color: 'text-[#C8C5D0]',
      summary: 'Too little spoken audio was captured to calculate a fair overall score, so no number was guessed.',
    };
  }
  const n = Number(score);
  if (n >= 80) {
    return {
      label: 'Interview ready',
      color: 'text-[#5FD6A8]',
      summary: 'You hit expected technical concepts consistently with steady pacing and clear reasoning.',
    };
  }
  if (n >= 65) {
    return {
      label: 'Solid foundation',
      color: 'text-[#E1F534]',
      summary: 'Your answers covered most core ideas. Tightening the missed concepts below will push you past 80.',
    };
  }
  if (n >= 40) {
    return {
      label: 'Developing',
      color: 'text-amber-300',
      summary: 'Partial coverage across questions. Focus on naming concrete mechanisms, trade-offs, and measurable outcomes.',
    };
  }
  return {
    label: 'Needs focus',
    color: 'text-rose-300',
    summary: 'Most answers missed expected concepts, were too brief, or drifted off-topic. Review each question line by line below.',
  };
}

function formatSignalSummary(signals) {
  if (!signals || typeof signals !== 'object') return '—';
  const labels = {
    wpm: (v) => `${v} WPM`,
    fillers: (v) => `${v} fillers`,
    filler_rate_pct: (v) => `${v}% filler rate`,
    long_pauses: (v) => `${v} pause${v === 1 ? '' : 's'} >2.5s`,
    voice_steadiness_cv: (v) => `CV ${Number(v).toFixed(2)}`,
    face_visible_pct: (v) => `${v}% visible`,
    eye_contact_pct: (v) => `${v}% gaze`,
    posture_pct: (v) => `${v}% posture`,
    framing_pct: (v) => `${v}% framing`,
    head_stability_pct: (v) => `${v}% stability`,
    fidget_shifts: (v) => `${v} shifts`,
    answers_checked: (v) => `${v} checked`,
    keywords_matched: (v) => `${v} keywords`,
    correct_answers: (v) => `${v} correct`,
    off_topic_or_wrong: (v) => `${v} off-topic`,
    concept_hit_pct: (v) => `${v}% concepts`,
    total_words: (v) => `${v} words`,
    active_speech_sec: (v) => `${Number(v).toFixed(1)}s voiced`,
  };
  const parts = Object.entries(signals)
    .filter(([, v]) => v !== null && v !== undefined && v !== '')
    .map(([k, v]) => (labels[k] ? labels[k](v) : `${k.replace(/_/g, ' ')}: ${v}`));
  return parts.length > 0 ? parts.join(' · ') : '—';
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
  const [showRubric, setShowRubric] = useState(false);
  const savedReports = useMemo(() => loadReports(), [activeReport?.session_id]);

  useEffect(() => {
    onStatusChange?.(
      activeReport
        ? `Report · ${activeReport.role || 'Session'} (${activeReport.overall_score ?? '—'}/100)`
        : 'ready',
    );
  }, [activeReport?.session_id, activeReport?.overall_score, activeReport?.role, onStatusChange]);

  if (!activeReport) {
    return (
      <main className="min-h-screen bg-[#09090B] px-6 pb-28 pt-28 text-[#EDEDEC]">
        <div className="mx-auto max-w-[780px]">
          <p className="text-[12px] text-[#9E9BA8]">Performance Debrief</p>
          <h1 className="mt-2 text-[clamp(28px,3.8vw,38px)] font-normal tracking-[-0.03em] text-white">
            No report selected
          </h1>
          <p className="mt-3 max-w-[60ch] text-[15px] leading-[1.68] text-[#B8B5C0]">
            Complete a mock interview or open one of your saved local sessions to read your full scorecard, matched concepts, and vocal/camera signal breakdown.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onPracticeAgain?.()}
              className="inline-flex items-center gap-2 rounded-[8px] bg-[#E1F534] px-4 py-2 text-[13px] font-medium text-[#111114]"
            >
              Start mock interview <ArrowRight size={14} />
            </button>
            <button
              type="button"
              onClick={() => onOpenHistory?.()}
              className="inline-flex items-center gap-2 rounded-[8px] border border-white/20 px-4 py-2 text-[13px] text-white hover:bg-white/5"
            >
              <Film size={14} /> Open recording history
            </button>
          </div>

          {savedReports.length > 0 && (
            <section className="mt-12 border-t border-white/10 pt-8">
              <h2 className="mb-4 text-[13px] text-[#9E9BA8]">Recent reports</h2>
              <ul className="divide-y divide-white/10">
                {savedReports.slice(0, 8).map((item) => (
                  <li key={item.session_id}>
                    <button
                      type="button"
                      onClick={() => onSelectReport?.(item)}
                      className="flex w-full items-baseline justify-between gap-4 py-3.5 text-left transition hover:text-white"
                    >
                      <div>
                        <span className="text-[15px] text-white">{item.role || 'Mock Interview'}</span>
                        <span className="ml-3 text-[12.5px] text-[#8F8C99]">
                          {item.difficulty} · {formatTime(item.total_duration_sec)} · {item.question_reviews?.length || 0} Qs
                        </span>
                      </div>
                      <span className="font-mono text-[14px] text-[#E1F534]">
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

  const band = getReadinessBand(activeReport.overall_score);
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
    <main className="min-h-screen bg-[#09090B] px-6 pb-28 pt-28 text-[#EDEDEC] print:bg-white print:pt-6 print:text-black">
      {/* Calm Post-Interview Summary Modal */}
      {justFinished && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Interview saved and scored"
        >
          <div className="w-full max-w-md rounded-[14px] border border-white/15 bg-[#121216] p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11.5px] text-[#9E9BA8]">Session finished</p>
                <h2 className="mt-1 text-[22px] font-normal text-white">Your debrief is ready</h2>
              </div>
              <button type="button" onClick={onDismissPopup} className="text-[#8F8C99] hover:text-white" aria-label="Close">
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 border-y border-white/10 py-4">
              <div className="flex items-baseline gap-2.5">
                <span className="text-[38px] font-normal leading-none tabular-nums text-white">
                  {activeReport.overall_score ?? '—'}
                </span>
                <span className="text-[14px] text-[#9E9BA8]">
                  {activeReport.overall_score !== null && activeReport.overall_score !== undefined ? '/ 100' : ''} ·{' '}
                  <span className={band.color}>{band.label}</span>
                </span>
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-[#B8B5C0]">
                {savedWithVideo
                  ? 'Local recording (video + mic) and transcript were saved inside your browser IndexedDB.'
                  : 'Transcript and full report saved locally in your browser.'}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onDismissPopup}
                className="flex-1 rounded-[8px] bg-[#E1F534] px-4 py-2.5 text-[13px] font-medium text-[#111114]"
              >
                Inspect Report
              </button>
              <button
                type="button"
                onClick={() => onOpenHistory?.()}
                className="rounded-[8px] border border-white/20 px-4 py-2.5 text-[13px] text-white hover:bg-white/5"
              >
                Open Vault
              </button>
            </div>
          </div>
        </div>
      )}

      <article className="mx-auto max-w-[920px]">
        {/* Editorial Document Header */}
        <header className="border-b border-white/10 pb-9">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-[12.5px] text-[#9E9BA8]">
            <span>
              {activeReport.role || 'Mock Interview'} · {activeReport.difficulty || 'mid'} · {formatTime(activeReport.total_duration_sec)}
            </span>
            <span>Engine: {activeReport.llm_provider || 'offline_fallback'}</span>
          </div>

          <div className="mt-4 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-[clamp(30px,4vw,42px)] font-normal leading-[1.12] tracking-[-0.03em] text-white print:text-black">
                Interview debrief
              </h1>
              <p className="mt-3 max-w-[60ch] text-[15px] leading-[1.68] text-[#C2BFC9] print:text-neutral-700">
                {activeReport.executive_summary || band.summary}
              </p>
            </div>

            <div className="shrink-0 sm:text-right">
              <div className="flex items-baseline gap-1.5 sm:justify-end">
                <span className="text-[52px] font-normal leading-none tracking-[-0.04em] tabular-nums text-white print:text-black">
                  {activeReport.overall_score ?? '—'}
                </span>
                {activeReport.overall_score !== null && activeReport.overall_score !== undefined && (
                  <span className="text-[15px] text-[#8F8C99]">/100</span>
                )}
              </div>
              <p className={`mt-1 text-[13px] font-medium ${band.color}`}>{band.label}</p>
            </div>
          </div>

          <p className="mt-5 text-[12.5px] leading-relaxed text-[#8F8C99]">
            {activeReport.executive_summary && activeReport.executive_summary !== band.summary ? `${band.summary} ` : ''}
            Confidence and body language are observable practice signals (pace, fillers, pauses, gaze proxy, framing), not judgments of personality or emotion.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-4 text-[13px] print:hidden">
            <button
              type="button"
              onClick={() => onPracticeAgain?.()}
              className="rounded-[8px] bg-[#E1F534] px-4 py-2 font-medium text-[#111114]"
            >
              Practice again
            </button>
            <button
              type="button"
              onClick={() => onOpenHistory?.()}
              className="text-[#D4D0DC] underline decoration-white/25 underline-offset-4 hover:text-white"
            >
              Local Vault Video
            </button>
            <button
              type="button"
              onClick={() => downloadJson(activeReport, `interview-report-${(activeReport.session_id || 'session').slice(0, 8)}.json`)}
              className="inline-flex items-center gap-1 text-[#D4D0DC] underline decoration-white/25 underline-offset-4 hover:text-white"
            >
              <Download size={12} /> Export JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 text-[#D4D0DC] underline decoration-white/25 underline-offset-4 hover:text-white"
            >
              <Printer size={12} /> Print / PDF
            </button>
            <button
              type="button"
              onClick={() => setShowRubric((v) => !v)}
              className="text-[#9E9BA8] underline decoration-white/20 underline-offset-4 hover:text-white"
            >
              {showRubric ? 'Hide scoring method' : 'How scores are calculated'}
            </button>
          </div>

          {showRubric && (
            <div className="mt-6 border-l-2 border-[#E1F534]/50 pl-4 text-[13px] leading-[1.68] text-[#B8B5C0]">
              <p>
                <strong className="text-white">Zero-base scoring:</strong> Every answer starts at 0/100 and earns points only from verified concepts, factual match, and measurable delivery. Empty, off-topic, or nonsensical responses receive 0–10/100.
              </p>
              <p className="mt-1.5">
                <strong className="text-white">Overall weights:</strong> Technical Depth (35%), Relevance (30%), Confidence (20%), Body Language (15%) — re-weighted automatically over measured dimensions only so unmeasured signals are never guessed.
              </p>
            </div>
          )}
        </header>

        {/* Integrity Line (clean single horizontal note) */}
        <section className="border-b border-white/10 py-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3 text-[13px]">
            <p className={`inline-flex items-center gap-2 font-medium ${hasViolations ? 'text-rose-200' : 'text-[#5FD6A8]'}`}>
              {hasViolations ? <ShieldAlert size={14} /> : <ShieldCheck size={14} />}
              {integritySummary.status}
            </p>
            <p className="tabular-nums text-[12px] text-[#8F8C99]">
              F11 locks: {integritySummary.f11_violations || 0} · Fullscreen exits: {integritySummary.fullscreen_exits || 0} · Focus loss: {integritySummary.tab_switches || 0} · Blocked actions: {integritySummary.blocked_actions || 0}
            </p>
          </div>
          {integrityEvents.length > 0 && (
            <ul className="mt-2.5 space-y-1 text-[12.5px] text-[#B8B5C0]">
              {integrityEvents.map((ev, i) => (
                <li key={i} className="flex justify-between gap-4">
                  <span>{ev.detail}</span>
                  <span className="shrink-0 font-mono text-[11.5px] text-[#8F8C99]">{formatTime(ev.time_sec)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Scorecard Breakdown — Clean Editorial Rows (NO 4-card soup!) */}
        <section className="border-b border-white/10 py-12">
          <h2 className="mb-6 text-[22px] font-normal tracking-[-0.02em] text-white print:text-black">
            Score breakdown &amp; reasoning
          </h2>

          <div className="divide-y divide-white/10 border-t border-white/10">
            {dimensionOrder.map((key) => {
              const d = dimensions[key];
              if (!d) return null;
              const measured = d.measured && d.score !== null && d.score !== undefined;
              const formula = Array.isArray(d.formula_breakdown) ? d.formula_breakdown : [];
              const signalsText = formatSignalSummary(d.signals);
              const evidenceList = Array.isArray(d.evidence) ? d.evidence : [];

              return (
                <div key={key} className="py-7">
                  <div className="grid gap-4 md:grid-cols-[200px_1fr]">
                    <div>
                      <h3 className="text-[16px] font-medium text-white print:text-black">{d.label}</h3>
                      <p className="mt-1 flex items-baseline gap-1.5">
                        <span className={`text-[28px] font-normal leading-none tabular-nums ${measured ? 'text-white' : 'text-[#8F8C99]'}`}>
                          {measured ? d.score : 'Unmeasured'}
                        </span>
                        {measured && <span className="text-[12px] text-[#8F8C99]">/100</span>}
                      </p>
                      <p className="mt-1 text-[12px] text-[#9E9BA8]">
                        {measured ? d.rubric_anchor : 'Not guessed'}
                      </p>
                    </div>

                    <div className="space-y-2.5 text-[14px] leading-[1.68] text-[#C2BFC9] print:text-neutral-800">
                      {!measured ? (
                        <p>{d.not_measured_reason || 'Insufficient signal was captured to score this dimension honestly.'}</p>
                      ) : (
                        <p>{d.explanation || evidenceList[0] || `Scored ${d.score}/100 against observed signals.`}</p>
                      )}

                      {signalsText !== '—' && (
                        <p className="text-[12.5px] text-[#8F8C99]">
                          <span className="text-[#C8C5D0]">Measured signals: </span>
                          {signalsText}
                        </p>
                      )}

                      {(() => {
                        const extraEvidence = d.explanation ? evidenceList.slice(0, 3) : evidenceList.slice(1, 4);
                        return extraEvidence.length > 0 ? (
                          <ul className="list-disc space-y-1 pl-4 text-[13px] text-[#A8A5B2]">
                            {extraEvidence.map((ev, i) => (
                              <li key={i}>{ev}</li>
                            ))}
                          </ul>
                        ) : null;
                      })()}

                      {d.fix && (
                        <p className="pt-1 text-[13.5px] text-[#EDEDEC]">
                          <span className="text-[#E1F534]">Next fix: </span>
                          {d.fix}
                        </p>
                      )}

                      {formula.length > 0 && (
                        <details className="pt-1">
                          <summary className="cursor-pointer text-[12px] text-[#8F8C99] hover:text-white">
                            Show exact scoring math
                          </summary>
                          <table className="mt-2.5 w-full border-collapse text-[12.5px]">
                            <thead>
                              <tr className="border-b border-white/10 text-left text-[11px] uppercase tracking-[0.05em] text-[#8F8C99]">
                                <th className="py-1.5 pr-3 font-medium">Factor</th>
                                <th className="py-1.5 pr-3 font-medium">Weight</th>
                                <th className="py-1.5 pr-3 font-medium">Actual</th>
                                <th className="py-1.5 pr-3 font-medium">Target</th>
                                <th className="py-1.5 text-right font-medium">Score</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/8 text-[#B8B5C0]">
                              {formula.map((row, idx) => (
                                <tr key={idx}>
                                  <td className="py-1.5 pr-3 text-white">{row.factor}</td>
                                  <td className="py-1.5 pr-3 tabular-nums">{row.weight}</td>
                                  <td className="py-1.5 pr-3 tabular-nums">{row.actual}</td>
                                  <td className="py-1.5 pr-3">{row.target}</td>
                                  <td className="py-1.5 text-right font-mono text-white">{row.score}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </details>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Question-by-Question Editorial Review */}
        <section className="pt-12">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[22px] font-normal tracking-[-0.02em] text-white print:text-black">
              Question-by-question review
            </h2>
            <span className="text-[12.5px] text-[#8F8C99]">{reviews.length} answer{reviews.length === 1 ? '' : 's'} evaluated</span>
          </div>

          {reviews.length === 0 ? (
            <p className="text-[14px] text-[#8F8C99]">No question turns were recorded in this session.</p>
          ) : (
            <ol className="divide-y divide-white/10 border-t border-white/10">
              {reviews.map((q, idx) => {
                const vLower = String(q.verdict || '').toLowerCase();
                const verdictColor =
                  vLower.includes('incorrect') || vLower.includes('off-topic') || vLower.includes('unanswered')
                    ? 'text-rose-300'
                    : vLower.includes('partial') || vLower.includes('weak') || vLower.includes('incomplete')
                      ? 'text-amber-300'
                      : 'text-[#5FD6A8]';
                const matched = Array.isArray(q.matched_keywords) ? q.matched_keywords : [];
                const missing = Array.isArray(q.missing_keywords) ? q.missing_keywords : [];

                return (
                  <li key={q.question_id || idx} id={`question-review-${q.question_id}`} className="py-8">
                    <div className="flex flex-wrap items-baseline justify-between gap-3">
                      <div className="flex items-baseline gap-3 text-[12.5px]">
                        <span className="font-mono text-[#9E9BA8]">{String(idx + 1).padStart(2, '0')}</span>
                        <span className="capitalize text-[#C8B4DC]">{String(q.category || '').replace('_', ' ')}</span>
                        <span className="tabular-nums text-[#8F8C99]">{formatTime(q.timestamp_sec)}</span>
                      </div>
                      <p className="text-[13px] tabular-nums">
                        <span className="font-medium text-white">{q.score ?? '—'}/100</span>
                        <span className={`ml-2 ${verdictColor}`}>{q.verdict}</span>
                      </p>
                    </div>

                    <h3 className="mt-2.5 max-w-[68ch] text-[17.5px] font-normal leading-[1.45] text-white print:text-black">
                      {q.question_text}
                    </h3>

                    <blockquote className="mt-3.5 max-w-[68ch] border-l-2 border-white/20 pl-4 text-[14px] italic leading-[1.65] text-[#C8C5D0]">
                      {q.answer_excerpt || '(No spoken answer captured)'}
                    </blockquote>

                    <div className="mt-4 max-w-[68ch] space-y-2 text-[13.5px] leading-[1.65] text-[#B8B5C0]">
                      <p>
                        <span className="text-white">Why this score: </span>
                        {q.reason || 'Evaluated against expected role concepts and technical specificity.'}
                      </p>
                      <p>
                        <span className="text-[#5FD6A8]">Matched Concepts ({matched.length}): </span>
                        {matched.length > 0 ? matched.join(', ') : 'None matched'}
                      </p>
                      {missing.length > 0 && (
                        <p>
                          <span className="text-rose-300">Missing Expected Concepts ({missing.length}): </span>
                          {missing.join(', ')}
                        </p>
                      )}
                      {q.ideal_answer_hint && (
                        <p>
                          <span className="text-[#C8B4DC]">Strong Reference Outline: </span>
                          {q.ideal_answer_hint}
                        </p>
                      )}
                      {q.improvement && (
                        <p>
                          <span className="text-[#E1F534]">How to improve: </span>
                          {q.improvement}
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
