import React, { useEffect, useState } from 'react';
import {
  Activity,
  Brain,
  CheckCircle2,
  Download,
  Eye,
  Printer,
  RotateCcw,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { downloadJson, loadReports } from '../lib/storage';

const DIM_META = {
  confidence: { icon: Activity, color: '#E1F534', softBg: 'rgba(225,245,52,0.12)' },
  technical_depth: { icon: Brain, color: '#CBA6E8', softBg: 'rgba(203,166,232,0.14)' },
  body_language: { icon: Eye, color: '#5FD6A8', softBg: 'rgba(95,214,168,0.14)' },
  relevance: { icon: Target, color: '#93C5FD', softBg: 'rgba(147,197,253,0.14)' },
};

function fmtTime(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function ReportPage({ activeReport, onSelectReport, onOpenHistory, onPracticeAgain, onStatusChange }) {
  const [history, setHistory] = useState(() => loadReports());
  const [selectedQid, setSelectedQid] = useState(null);

  useEffect(() => {
    if (onStatusChange) onStatusChange('ready');
    setHistory(loadReports());
  }, [activeReport, onStatusChange]);

  const report = activeReport || history[0] || null;

  if (!report) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-black px-5 text-center text-white">
        <h1 className="text-[36px] font-normal tracking-[-0.03em]">
          <span className="block text-white">No reports yet.</span>
          <span className="block text-[#A19DAA]">Complete a mock interview to see evidence-backed scores.</span>
        </h1>
        <button
          type="button"
          onClick={onPracticeAgain}
          className="mt-6 rounded-[8px] bg-[#E1F534] px-5 py-2.5 text-[14px] font-medium text-[#111114]"
        >
          Start Your First Interview
        </button>
      </main>
    );
  }

  const dims = Object.entries(report.dimensions || {});
  const totalTicks = 36;
  const overallFilled = report.overall_score !== null ? Math.round((report.overall_score / 100) * totalTicks) : 0;

  return (
    <main
      className="min-h-screen px-5 pb-20 pt-24 text-white print:bg-white print:text-black"
      style={{
        background:
          'radial-gradient(ellipse 65% 45% at 50% 0%, rgba(203,166,232,0.10) 0%, transparent 65%), #000000',
      }}
    >
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F]/85 px-2.5 py-1 text-[11px] font-medium text-white">
              <CheckCircle2 size={12} className="text-[#5FD6A8]" /> Interview Report · {report.difficulty}
            </span>
            <h1 className="mt-3 text-[clamp(30px,4vw,44px)] font-normal leading-[1.08] tracking-[-0.03em]">
              <span className="block text-white">{report.role}</span>
              <span className="block text-[#A19DAA]">
                Duration {fmtTime(report.total_duration_sec)} · Provider: {report.provider}
              </span>
            </h1>
          </div>

          <div className="flex flex-wrap gap-2 print:hidden">
            {onOpenHistory && (
              <button
                type="button"
                onClick={onOpenHistory}
                className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#161618] px-3.5 py-2 text-[12px] text-[#5FD6A8] hover:bg-[#232328]"
              >
                Local Recording & Vault
              </button>
            )}
            <button
              type="button"
              onClick={() => downloadJson(report, `interviewmate-${report.session_id.slice(0, 8)}.json`)}
              className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#161618] px-3.5 py-2 text-[12px] text-white hover:bg-[#232328]"
            >
              <Download size={14} /> JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#161618] px-3.5 py-2 text-[12px] text-white hover:bg-[#232328]"
            >
              <Printer size={14} /> Print / PDF
            </button>
            <button
              type="button"
              onClick={onPracticeAgain}
              className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#E1F534] px-4 py-2 text-[12px] font-medium text-[#111114]"
            >
              <RotateCcw size={14} /> Practice Again
            </button>
          </div>
        </div>

        {report.notice && (
          <div className="mb-6 rounded-[12px] border border-[#CBA6E8]/30 bg-[#17131e] px-4 py-3 text-[12px] text-[#E4CCF7]">
            {report.notice}
          </div>
        )}

        {/* Main 2-column layout (dark cards + right transcript rail) */}
        <div className="grid gap-6 lg:grid-cols-[1.55fr_0.9fr]">
          {/* Left column */}
          <div className="space-y-6">
            {/* Overall score + thin tick marks */}
            <div className="dark-card p-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-[12px] uppercase tracking-[0.08em] text-[#A19DAA]">
                    Composite Score
                  </p>
                  <p className="mt-1 text-[52px] font-normal leading-none tracking-[-0.04em] tabular-nums text-white">
                    {report.overall_score !== null ? (
                      <>
                        {report.overall_score}
                        <span className="text-[28px] text-[#A19DAA]">/100</span>
                      </>
                    ) : (
                      <span className="text-[28px] text-[#A19DAA]">Not measured</span>
                    )}
                  </p>
                </div>
                <div className="flex h-16 items-end gap-2">
                  {dims.map(([key, d]) => {
                    const h = d.measured && d.score !== null ? Math.max(12, d.score) : 8;
                    return (
                      <div key={key} className="flex flex-col items-center gap-1">
                        <div
                          className="w-6 rounded-t-[4px]"
                          style={{
                            height: `${(h / 100) * 56}px`,
                            backgroundColor: !d.measured
                              ? '#2a2930'
                              : key === 'confidence'
                                ? '#E1F534'
                                : '#CBA6E8',
                          }}
                        />
                        <span className="text-[9px] uppercase text-[#A19DAA]">
                          {d.label.slice(0, 4)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Thin tick marks row */}
              <div className="mt-5 flex gap-[3px]">
                {Array.from({ length: totalTicks }).map((_, i) => (
                  <span
                    key={i}
                    className="h-5 flex-1 rounded-full"
                    style={{
                      backgroundColor:
                        i < overallFilled
                          ? i >= overallFilled - 5
                            ? '#E1F534'
                            : '#CBA6E8'
                          : 'rgba(255,255,255,0.1)',
                    }}
                  />
                ))}
              </div>

              <p className="mt-4 text-[14px] leading-relaxed text-[#D4D0DC]">
                {report.overall_summary}
              </p>
            </div>

            {/* Key Moments row */}
            {report.key_moments?.length > 0 && (
              <div>
                <p className="mb-2.5 text-[12px] uppercase tracking-[0.08em] text-[#A19DAA]">
                  Key moments
                </p>
                <div className="flex flex-wrap gap-2">
                  {report.key_moments.map((km, idx) => {
                    const active = selectedQid === km.question_id;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedQid(active ? null : km.question_id)}
                        className={`inline-flex items-center gap-2 rounded-[8px] px-3 py-1.5 text-[12px] transition ${
                          active
                            ? 'bg-[#E1F534] font-medium text-[#111114]'
                            : 'bg-[#161618] text-white/90 hover:bg-[#232328]'
                        }`}
                      >
                        <span className={`tabular-nums ${active ? 'text-[#111114]' : 'text-[#CBA6E8]'}`}>
                          {fmtTime(km.timestamp_sec)}
                        </span>
                        <span>{km.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4 Dimension Cards */}
            <div className="grid gap-4 sm:grid-cols-2">
              {dims.map(([key, d]) => {
                const meta = DIM_META[key] || DIM_META.confidence;
                const Icon = meta.icon;
                return (
                  <div key={key} className="dark-card flex flex-col gap-3 p-5">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="flex h-9 w-9 items-center justify-center rounded-[10px]"
                          style={{ backgroundColor: meta.softBg, color: meta.color }}
                        >
                          <Icon size={17} />
                        </div>
                        <div>
                          <p className="text-[14px] font-medium text-white">{d.label}</p>
                          <p className="text-[11px] text-[#A19DAA]">
                            {d.measured ? 'Measured signal' : 'Unmeasured'}
                          </p>
                        </div>
                      </div>
                      <span
                        className="text-[24px] font-normal tabular-nums leading-none"
                        style={{ color: d.measured ? '#FFFFFF' : '#A19DAA' }}
                      >
                        {d.measured && d.score !== null ? d.score : '—'}
                      </span>
                    </div>

                    {!d.measured ? (
                      <div className="rounded-[10px] bg-black/70 p-3 text-[12px] text-[#FDE68A]">
                        <strong>Not measured:</strong> {d.unmeasured_reason}
                      </div>
                    ) : (
                      <>
                        {/* Compact progress bar */}
                        <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${d.score}%`, backgroundColor: meta.color }}
                          />
                        </div>
                        {d.evidence?.length > 0 && (
                          <ul className="space-y-1.5 text-[12px] leading-relaxed text-[#D4D0DC]">
                            {d.evidence.map((ev, i) => (
                              <li key={i}>• {ev}</li>
                            ))}
                          </ul>
                        )}
                      </>
                    )}

                    <div className="mt-auto rounded-[10px] border border-white/10 bg-black/60 p-2.5 text-[12px]">
                      <span className="text-[10px] uppercase tracking-[0.08em] text-[#E1F534]">
                        One concrete fix
                      </span>
                      <p className="mt-0.5 text-white/90">{d.one_fix}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Observable-signal disclaimer */}
            <p className="flex items-start gap-2 rounded-[12px] bg-[#161618] p-3.5 text-[12px] text-[#A19DAA]">
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[#5FD6A8]" />
              <span>{report.disclaimer}</span>
            </p>
          </div>

          {/* Right column: Question reviews + past sessions */}
          <aside className="space-y-4">
            <div className="dark-card space-y-3 p-5">
              <p className="text-[12px] uppercase tracking-[0.08em] text-[#A19DAA]">
                Question Breakdown ({report.question_reviews?.length || 0})
              </p>
              {(report.question_reviews || []).map((qr, i) => {
                const highlighted = selectedQid === qr.question_id;
                return (
                  <div
                    key={`${qr.question_id}-${i}`}
                    className={`rounded-[12px] border p-3.5 transition ${
                      highlighted
                        ? 'border-[#E1F534] bg-[#E1F534]/5'
                        : 'border-white/10 bg-black/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-[6px] bg-[#CBA6E8]/20 px-2 py-0.5 text-[10px] font-medium uppercase text-[#E4CCF7]">
                        Q{i + 1}
                      </span>
                      <span className="text-[11px] tabular-nums text-[#A19DAA]">
                        {fmtTime(qr.timestamp_sec)}
                      </span>
                    </div>
                    <p className="mt-2 text-[13px] font-medium text-white">{qr.question_text}</p>
                    <p className="mt-1.5 line-clamp-3 border-l-2 border-[#CBA6E8]/50 pl-2.5 text-[12px] text-[#D4D0DC]">
                      “{qr.answer_snippet}”
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {(qr.tags || []).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-[6px] bg-[#5FD6A8]/15 px-2 py-0.5 text-[10px] text-[#5FD6A8]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <p className="mt-2 text-[11px] text-[#A19DAA]">
                      <strong className="text-white/90">Fix:</strong> {qr.one_fix}
                    </p>
                  </div>
                );
              })}
            </div>

            {history.length > 1 && (
              <div className="dark-card p-4 print:hidden">
                <p className="mb-2 text-[11px] uppercase tracking-[0.08em] text-[#A19DAA]">
                  Saved Local Sessions
                </p>
                <div className="space-y-1.5">
                  {history.slice(0, 5).map((item) => (
                    <button
                      key={item.session_id}
                      type="button"
                      onClick={() => onSelectReport(item)}
                      className={`flex w-full items-center justify-between rounded-[8px] px-3 py-2 text-left text-[12px] transition hover:bg-white/10 ${
                        item.session_id === report.session_id
                          ? 'bg-white/10 text-[#E1F534]'
                          : 'text-white/85'
                      }`}
                    >
                      <span className="truncate">{item.role}</span>
                      <span className="tabular-nums">{item.overall_score ?? '—'}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
