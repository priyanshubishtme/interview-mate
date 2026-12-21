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
  Sparkles,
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
      stroke: '#9A97A6',
      bar: '#9A97A6',
      Icon: Info,
      summary: 'Too little spoken audio was captured to calculate a fair score, so no number was guessed.',
    };
  }
  const n = Number(score);
  if (n >= 80) {
    return {
      label: 'Interview ready',
      color: 'text-[var(--status-success)]',
      stroke: '#5FD6A8',
      bar: '#5FD6A8',
      Icon: CheckCircle2,
      summary: 'Consistent technical accuracy and steady vocal delivery across evaluated turns.',
    };
  }
  if (n >= 65) {
    return {
      label: 'Solid foundation',
      color: 'text-[var(--status-success)]',
      stroke: '#5FD6A8',
      bar: '#5FD6A8',
      Icon: CheckCircle2,
      summary: 'Core concepts covered well. Tightening the missed items below will raise accuracy further.',
    };
  }
  if (n >= 40) {
    return {
      label: 'Developing',
      color: 'text-[var(--status-warning)]',
      stroke: '#F5B942',
      bar: '#F5B942',
      Icon: AlertTriangle,
      summary: 'Partial coverage observed. Name concrete mechanisms, trade-offs, and measurable outcomes.',
    };
  }
  return {
    label: 'Needs focus',
    color: 'text-[var(--status-danger)]',
    stroke: '#FF8A9B',
    bar: '#FF8A9B',
    Icon: XCircle,
    summary: 'Most answers missed expected concepts, were too brief, or drifted off-topic.',
  };
}

function ScoreRing({ score }) {
  const band = getBand(score);
  const measured = score !== null && score !== undefined && !Number.isNaN(Number(score));
  const val = measured ? Math.max(0, Math.min(100, Number(score))) : 0;
  const r = 46;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - val / 100);
  const BandIcon = band.Icon;

  return (
    <div className="flex items-center gap-5">
      <div className="relative h-[116px] w-[116px] shrink-0">
        <svg viewBox="0 0 116 116" className="h-full w-full -rotate-90" role="img" aria-label={measured ? `Overall score ${val} out of 100` : 'Score unmeasured'}>
          <circle cx="58" cy="58" r={r} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="7" />
          {measured && (
            <circle
              cx="58"
              cy="58"
              r={r}
              fill="none"
              stroke={band.stroke}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={offset}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[1.75rem] font-medium leading-none tabular-nums text-white">
            {measured ? val : '—'}
          </span>
          <span className="qt-caption mt-0.5">{measured ? '/ 100' : 'n/a'}</span>
        </div>
      </div>
      <div>
        <p className={`inline-flex items-center gap-1.5 text-[1rem] font-medium ${band.color}`}>
          <BandIcon size={16} aria-hidden="true" />
          <span>{band.label}</span>
        </p>
        <p className="qt-caption mt-1 max-w-[200px]">Zero-base strict rubric</p>
      </div>
    </div>
  );
}

function formatSignals(signals) {
  if (!signals || typeof signals !== 'object') return '';
  const map = {
    wpm: (v) => `${numFmt.format(v)} WPM`,
    fillers: (v) => `${numFmt.format(v)} fillers`,
    filler_rate_pct: (v) => `${v}% filler rate`,
    long_pauses: (v) => `${v} long pauses`,
    voice_steadiness_cv: (v) => `CV ${Number(v).toFixed(2)}`,
    face_visible_pct: (v) => `${v}% face visible`,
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
            Finish a live mock interview or open a saved local session to inspect your score ring, dimension bars, matched concepts, and exact scoring math.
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
                        <p className="text-[1rem] font-medium text-white">{item.role || 'Mock Interview'}</p>
                        <p className="qt-caption mt-1">
                          {item.difficulty} · {formatDuration(item.total_duration_sec)} · {item.question_reviews?.length || 0} Qs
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
    <main className="qt-page qt-page-report overflow-x-clip px-5 pb-24 pt-28 print:bg-white print:pt-6 print:text-black">
      <div className="film-grain pointer-events-none fixed inset-0 print:hidden" />

      {justFinished && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-md print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-done-title"
        >
          <div className="qt-panel w-full max-w-md p-7 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="qt-caption">Session complete</p>
                <h2 id="report-done-title" className="qt-h2 mt-1">Your debrief is ready</h2>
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
              <ScoreRing score={activeReport.overall_score} />
            </div>
            <p className="qt-body">
              {savedWithVideo
                ? 'Your video (interviewer + mic), transcript, and report are saved privately inside browser IndexedDB.'
                : 'Your transcript and report are saved privately in your browser.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" onClick={onDismissPopup} className="qt-btn-primary flex-1">
                Read full report
              </button>
              <button type="button" onClick={() => onOpenHistory?.()} className="qt-btn-secondary">
                Open vault
              </button>
            </div>
          </div>
        </div>
      )}

      <article className="relative z-10 mx-auto max-w-6xl space-y-8">
        {/* Hero Score Band */}
        <header className="qt-panel p-7 sm:p-9">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="qt-chip">{activeReport.role || 'Mock Interview'}</span>
                <span className="qt-caption">
                  {activeReport.difficulty || 'mid'} · {formatDuration(activeReport.total_duration_sec)} · Engine: {activeReport.provider || 'offline_fallback'}
                </span>
              </div>
              <h1 className="qt-display print:text-black">
                <span className="text-white">Interview debrief.</span>{' '}
                <span className="text-[#A8A4B3]">Scored from evidence.</span>
              </h1>
              <p className="qt-body max-w-[62ch] print:text-neutral-700">
                {activeReport.overall_summary || band.summary}
              </p>
            </div>

            <div className="shrink-0">
              <ScoreRing score={activeReport.overall_score} />
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-5 print:hidden">
            <div className="flex flex-wrap items-center gap-3">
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
                <Download size={15} aria-hidden="true" /> JSON
              </button>
              <button type="button" onClick={() => window.print()} className="qt-btn-secondary">
                <Printer size={15} aria-hidden="true" /> Print / PDF
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowMethod((v) => !v)}
              className="qt-caption min-h-[44px] underline underline-offset-4 hover:text-white"
            >
              {showMethod ? 'Hide scoring method' : 'Why this scoring?'}
            </button>
          </div>

          {showMethod && (
            <div className="mt-4 space-y-1.5 border-l-2 border-[var(--data-secondary)] pl-4">
              <p className="qt-body">
                Zero-base scoring: every answer starts at 0/100 and earns points strictly from expected concepts, reasoning, and measurable delivery.
              </p>
              <p className="qt-caption">
                Weights: Technical Depth 35% · Relevance 30% · Confidence 20% · Body Language 15% (re-weighted across measured dimensions only). Confidence &amp; body language are observable signals, never judgments of emotion or personality.
              </p>
            </div>
          )}
        </header>

        {/* Integrity Bar */}
        <section className="qt-panel px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className={`inline-flex items-center gap-2 text-[1rem] font-medium ${hasViolations ? 'text-[var(--status-danger)]' : 'text-[var(--status-success)]'}`}>
              {hasViolations ? <ShieldAlert size={18} aria-hidden="true" /> : <ShieldCheck size={18} aria-hidden="true" />}
              <span>{integritySummary.status}</span>
            </p>
            <p className="qt-caption tabular-nums">
              F11 locks: {integritySummary.f11_violations || 0} · Fullscreen exits: {integritySummary.fullscreen_exits || 0} · Focus loss: {integritySummary.tab_switches || 0} · Blocked actions: {integritySummary.blocked_actions || 0}
            </p>
          </div>
          {integrityEvents.length > 0 && (
            <ul className="mt-3 space-y-1 border-t border-[var(--border-subtle)] pt-2.5">
              {integrityEvents.map((ev, i) => (
                <li key={i} className="qt-caption flex justify-between gap-4 text-[var(--text-secondary)]">
                  <span>{ev.detail}</span>
                  <span className="shrink-0 tabular-nums">{formatDuration(ev.time_sec)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Balanced 2x2 Dimension Grid with Progress Bars */}
        <section aria-labelledby="score-breakdown-heading">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="score-breakdown-heading" className="qt-h2 print:text-black">Score breakdown and reasons</h2>
            <p className="qt-caption">Observable signals — never judgments of emotion or personality</p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {dimensionOrder.map((key) => {
              const d = dimensions[key];
              if (!d) return null;
              const measured = d.measured && d.score !== null && d.score !== undefined;
              const dBand = getBand(measured ? d.score : null);
              const formula = Array.isArray(d.formula_breakdown) ? d.formula_breakdown : [];
              const signalsText = formatSignals(d.signals);
              const evidenceList = Array.isArray(d.evidence) ? d.evidence : [];
              const extraEvidence = d.why_it_mattered ? evidenceList.slice(0, 2) : evidenceList.slice(1, 3);

              return (
                <div key={key} className="qt-panel flex flex-col justify-between gap-4 p-6">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-[1.0625rem] font-medium text-white print:text-black">{d.label}</h3>
                        <p className="qt-caption mt-0.5">{measured ? d.rubric_anchor : 'Not guessed'}</p>
                      </div>
                      <p className="flex items-baseline gap-1">
                        <span className="text-[1.625rem] font-medium leading-none tabular-nums text-white">
                          {measured ? d.score : 'Unmeasured'}
                        </span>
                        {measured && <span className="qt-caption">/100</span>}
                      </p>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: measured ? `${Math.max(4, d.score)}%` : '0%',
                          backgroundColor: dBand.bar,
                        }}
                      />
                    </div>

                    <p className="qt-body">
                      {!measured
                        ? d.unmeasured_reason || 'Insufficient signal was captured to score this dimension honestly.'
                        : d.why_it_mattered || evidenceList[0] || `Scored ${d.score}/100 against observed signals.`}
                    </p>

                    {signalsText && (
                      <p className="qt-caption">
                        Signals: <span className="text-[var(--text-secondary)]">{signalsText}</span>
                      </p>
                    )}

                    {extraEvidence.length > 0 && (
                      <ul className="list-disc space-y-1 pl-5">
                        {extraEvidence.map((ev, i) => (
                          <li key={i} className="qt-caption text-[var(--text-secondary)]">{ev}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3.5">
                    {d.one_fix && (
                      <p className="qt-caption text-white">
                        Next fix: <span className="text-[var(--text-secondary)]">{d.one_fix}</span>
                      </p>
                    )}
                    {formula.length > 0 && (
                      <details>
                        <summary className="qt-caption min-h-[32px] cursor-pointer underline underline-offset-4 hover:text-white">
                          Show exact scoring math
                        </summary>
                        <div className="mt-2 overflow-x-auto">
                          <table className="w-full min-w-[340px] border-collapse text-left text-[0.8125rem]">
                            <thead>
                              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                                <th className="py-1.5 pr-2 font-medium">Factor</th>
                                <th className="py-1.5 pr-2 font-medium">Wt</th>
                                <th className="py-1.5 pr-2 font-medium">Actual</th>
                                <th className="py-1.5 text-right font-medium">Score</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                              {formula.map((row, idx) => (
                                <tr key={idx}>
                                  <td className="py-1.5 pr-2 text-white">{row.metric || row.factor}</td>
                                  <td className="py-1.5 pr-2 tabular-nums">{row.weight}</td>
                                  <td className="py-1.5 pr-2 tabular-nums">{row.actual}</td>
                                  <td className="py-1.5 text-right tabular-nums text-white">{row.score}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </details>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Question-by-Question Review */}
        <section aria-labelledby="qa-review-heading">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="qa-review-heading" className="qt-h2 print:text-black">Question-by-question review</h2>
            <span className="qt-caption">{reviews.length} answer{reviews.length === 1 ? '' : 's'} evaluated</span>
          </div>

          {reviews.length === 0 ? (
            <p className="qt-panel qt-body p-6 text-[var(--text-muted)]">No answers were submitted before this session ended.</p>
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
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[0.75rem] text-[var(--data-secondary)]">{String(idx + 1).padStart(2, '0')}</span>
                        <span className="qt-caption tabular-nums">{formatDuration(q.timestamp_sec)}</span>
                      </div>
                      <p className={`inline-flex items-center gap-1.5 text-[0.95rem] tabular-nums ${vColor}`}>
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
                          {q.answer_snippet || q.answer_excerpt || '(No spoken answer captured)'}
                        </blockquote>
                      </div>

                      <div className="space-y-2.5 lg:border-l lg:border-[var(--border-subtle)] lg:pl-6">
                        <p className="qt-body">
                          <span className="text-white">Why this score: </span>
                          {q.evidence_note || q.reason || 'Evaluated against expected concepts.'}
                        </p>
                        <p className="qt-caption">
                          <span className="text-[var(--status-success)]">Matched ({matched.length}): </span>
                          <span className="text-[var(--text-secondary)]">{matched.length > 0 ? matched.join(', ') : 'None'}</span>
                        </p>
                        {missing.length > 0 && (
                          <p className="qt-caption">
                            <span className="text-[var(--status-danger)]">Missing ({missing.length}): </span>
                            <span className="text-[var(--text-secondary)]">{missing.join(', ')}</span>
                          </p>
                        )}
                        {(q.reference_answer || q.ideal_answer_hint) && (
                          <p className="qt-caption text-[var(--text-secondary)]">
                            <span className="text-white">Strong outline: </span>
                            {q.reference_answer || q.ideal_answer_hint}
                          </p>
                        )}
                        {(q.one_fix || q.improvement) && (
                          <p className="qt-caption text-white">
                            Improve next: <span className="text-[var(--text-secondary)]">{q.one_fix || q.improvement}</span>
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
      </article>
    </main>
  );
}
