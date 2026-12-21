import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileJson,
  Play,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { getProgressSummary, getTopWeakKeywords, loadProfile } from '../lib/profile';
import { downloadJson } from '../lib/storage';
import {
  clearAllSessions,
  deleteSessionById,
  downloadBlob,
  formatBytes,
  getSessionById,
  listSessions,
} from '../lib/vault';

const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function fmtDuration(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function ProgressLineChart({ points }) {
  const data = points.slice(-12);
  if (data.length === 0) {
    return (
      <p className="qt-body mt-3 text-[var(--text-muted)]">
        Complete your first scored interview to plot your score trend here.
      </p>
    );
  }

  const W = 680;
  const H = 180;
  const padL = 48;
  const padR = 24;
  const padT = 22;
  const padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const xFor = (i) => (data.length === 1 ? padL + innerW / 2 : padL + (i / (data.length - 1)) * innerW);
  const yFor = (v) => padT + innerH - (Math.max(0, Math.min(100, v)) / 100) * innerH;
  const linePath = data
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(pt.overall).toFixed(1)}`)
    .join(' ');

  return (
    <div className="mt-4 w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-[180px] w-full max-w-[680px]" role="img" aria-label="Interview score progression chart">
        {[0, 50, 100].map((tick) => (
          <g key={tick}>
            <line
              x1={padL}
              y1={yFor(tick)}
              x2={W - padR}
              y2={yFor(tick)}
              stroke="rgba(255,255,255,0.10)"
              strokeDasharray={tick === 50 ? '3 4' : undefined}
            />
            <text x={padL - 10} y={yFor(tick) + 4} textAnchor="end" fontSize="11" fill="#9A97A6">
              {tick}
            </text>
          </g>
        ))}

        {data.length >= 2 && (
          <path d={linePath} fill="none" stroke="#CBA6E8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        )}

        {data.map((pt, i) => {
          const cx = xFor(i);
          const cy = yFor(pt.overall);
          const isLast = i === data.length - 1;
          return (
            <g key={pt.session_id || i}>
              <circle cx={cx} cy={cy} r={isLast ? 5 : 3.5} fill={isLast ? '#5FD6A8' : '#CBA6E8'} />
              <text x={cx} y={cy - 10} textAnchor="middle" fontSize="11" fill="#F4F4F6">
                {pt.overall}
              </text>
              <text x={cx} y={H - 8} textAnchor="middle" fontSize="11" fill="#9A97A6">
                #{i + 1}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function HistoryPage({ onOpenReport, onStartNew, onStatusChange }) {
  const [sessions, setSessions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [videoUrl, setVideoUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);
  const [quota, setQuota] = useState(null);
  const [activeTab, setActiveTab] = useState('overview'); // overview | transcript | log
  const urlRef = useRef(null);
  const videoElRef = useRef(null);

  const revokeUrl = () => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
  };

  const selectSession = async (sessionId) => {
    revokeUrl();
    setVideoUrl(null);
    const full = await getSessionById(sessionId);
    setSelected(full);
    if (full?.video_blob && full.video_blob.size > 0) {
      const nextUrl = URL.createObjectURL(full.video_blob);
      urlRef.current = nextUrl;
      setVideoUrl(nextUrl);
    }
  };

  const refresh = async (keepId = null) => {
    setLoading(true);
    try {
      const [list, q] = await Promise.all([
        listSessions(),
        navigator.storage?.estimate ? navigator.storage.estimate().catch(() => null) : Promise.resolve(null),
      ]);
      setSessions(list);
      setQuota(q);
      if (list.length === 0) {
        revokeUrl();
        setVideoUrl(null);
        setSelected(null);
      } else {
        const target = keepId && list.some((s) => s.session_id === keepId) ? keepId : list[0].session_id;
        await selectSession(target);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    onStatusChange?.('ready');
    refresh();
    return () => revokeUrl();
  }, [onStatusChange]);

  const handleVideoLoadedMetadata = (e) => {
    const vid = e.currentTarget;
    if (vid.duration === Infinity || Number.isNaN(vid.duration)) {
      const fix = () => {
        vid.ontimeupdate = null;
        vid.currentTime = 0;
      };
      vid.ontimeupdate = fix;
      vid.currentTime = 1e10;
    }
  };

  const handleDelete = async (sessionId) => {
    await deleteSessionById(sessionId);
    await refresh(selected?.session_id === sessionId ? null : selected?.session_id);
  };

  const handleClearAll = async () => {
    await clearAllSessions();
    setConfirmClear(false);
    await refresh();
  };

  const totalBytes = sessions.reduce((sum, s) => sum + (s.video_size_bytes || 0), 0);
  const videoCount = sessions.filter((s) => s.has_video).length;
  const profile = loadProfile();
  const progress = getProgressSummary(profile);
  const weakKw = getTopWeakKeywords(profile, 6);
  const scoredPoints = (profile.sessions || []).filter((pt) => typeof pt.overall === 'number');
  const quotaFreeLabel =
    quota && quota.quota && quota.usage !== undefined
      ? formatBytes(Math.max(0, quota.quota - quota.usage))
      : 'Browser-managed';
  const selectedDims = Object.entries(selected?.report?.dimensions || {});
  const confSignals = selected?.report?.dimensions?.confidence?.signals || {};
  const bodySignals = selected?.report?.dimensions?.body_language?.signals || {};
  const integritySummary = selected?.report?.integrity_summary || {};

  return (
    <main className="qt-page px-6 pb-24 pt-28">
      <div className="mx-auto max-w-5xl">
        {/* Wayfinding & Header */}
        <header className="border-b border-[var(--border-subtle)] pb-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="qt-caption">History · On-device IndexedDB vault (0 bytes uploaded)</p>
              <h1 className="qt-display mt-3">Local Recordings &amp; History</h1>
              <p className="qt-body mt-3 max-w-[65ch]">
                Up to 3 recent recordings, transcripts, and proctoring logs live strictly in your browser storage. Clearing site data removes them permanently.
              </p>
            </div>

            {sessions.length > 0 && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="qt-btn-secondary border-[var(--status-danger)]/40 text-[var(--status-danger)]"
              >
                <Trash2 size={15} aria-hidden="true" /> Clear all
              </button>
            )}
            {confirmClear && (
              <div className="flex items-center gap-3" role="group" aria-label="Confirm delete all recordings">
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-rose-600 px-4 text-[1rem] font-medium text-white"
                >
                  <AlertTriangle size={15} aria-hidden="true" /> Confirm delete all
                </button>
                <button type="button" onClick={() => setConfirmClear(false)} className="qt-btn-secondary">
                  Cancel
                </button>
              </div>
            )}
          </div>

          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-2 border-t border-[var(--border-subtle)] pt-4">
            <div className="qt-caption">
              Saved sessions: <span className="text-[var(--text-primary)] tabular-nums">{sessions.length}</span> ({videoCount} video)
            </div>
            <div className="qt-caption">
              Vault used: <span className="text-[var(--text-primary)] tabular-nums">{formatBytes(totalBytes)}</span>
            </div>
            <div className="qt-caption">
              Free browser quota: <span className="text-[var(--text-primary)] tabular-nums">{quotaFreeLabel}</span>
            </div>
            <div className="qt-caption">
              Recording options: <span className="text-[var(--text-primary)]">720p Standard / 540p Compact</span>
            </div>
          </dl>
        </header>

        {/* Progress Trend + Personal AI Memory */}
        <section className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="qt-panel p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="qt-h2">Interview Progress (Start → Now)</h2>
              {progress.first && (
                <p className="qt-caption tabular-nums">
                  Started {progress.first.overall}/100 · Now {progress.latest.overall}/100
                  {progress.delta !== null && scoredPoints.length >= 2 && (
                    <span className={`ml-2 ${progress.delta >= 0 ? 'text-[var(--status-success)]' : 'text-[var(--status-danger)]'}`}>
                      ({progress.delta >= 0 ? '+' : ''}
                      {progress.delta} pts)
                    </span>
                  )}
                </p>
              )}
            </div>
            <ProgressLineChart points={scoredPoints} />
          </div>

          <div className="qt-panel space-y-3 p-6">
            <h2 className="qt-h2">Personal AI Memory</h2>
            <p className="qt-body text-[var(--text-primary)]">
              {profile.display_name ? `Training profile: ${profile.display_name}` : 'Local coaching profile active'}
            </p>
            {profile.goals && (
              <p className="qt-body">
                <span className="text-[var(--text-primary)]">Goal: </span>
                {profile.goals}
              </p>
            )}
            <p className="qt-caption">
              {profile.last_focus_note || 'Recurring missed concepts are remembered locally to guide future mocks.'}
            </p>
            {weakKw.length > 0 && (
              <p className="qt-caption">
                Watchlist: <span className="text-[var(--text-secondary)]">{weakKw.map((w) => `${w.keyword} (×${w.count})`).join(', ')}</span>
              </p>
            )}
          </div>
        </section>

        {/* Archive Browser */}
        {loading ? (
          <div className="mt-10 grid gap-6 lg:grid-cols-[280px_1fr]" aria-busy="true">
            <div className="qt-panel h-48 p-6"><div className="qt-skeleton h-4 w-3/4" /></div>
            <div className="qt-panel h-72 p-6"><div className="qt-skeleton h-full w-full" /></div>
          </div>
        ) : sessions.length === 0 ? (
          <section className="qt-panel mt-10 p-10 text-center">
            <h2 className="qt-h2">No saved sessions yet</h2>
            <p className="qt-body mx-auto mt-2 max-w-[55ch]">
              Complete a mock interview with local recording turned on to replay your video, inspect delivery signals, and read transcripts here.
            </p>
            <button type="button" onClick={onStartNew} className="qt-btn-primary mt-6">
              Start a recorded interview
            </button>
          </section>
        ) : (
          <div className="mt-10 grid gap-6 lg:grid-cols-[290px_1fr]">
            <aside aria-label="Saved sessions list" className="space-y-3">
              <p className="qt-caption">Saved sessions (max 3 videos)</p>
              {sessions.map((s) => {
                const active = selected?.session_id === s.session_id;
                return (
                  <div
                    key={s.session_id}
                    role="button"
                    tabIndex={0}
                    onClick={() => selectSession(s.session_id)}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && selectSession(s.session_id)}
                    className={`qt-panel cursor-pointer p-4 transition ${
                      active ? 'border-[var(--interactive)] bg-[var(--surface-hover)]' : 'hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[1rem] font-medium text-[var(--text-primary)]">{s.role}</p>
                      <span className="text-[1rem] font-medium tabular-nums text-[var(--text-primary)]">
                        {s.report?.overall_score ?? '—'}
                      </span>
                    </div>
                    <p className="qt-caption mt-1">
                      {dateFmt.format(new Date(s.created_at))} · {fmtDuration(s.duration_sec)}
                    </p>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="qt-caption">{s.has_video ? formatBytes(s.video_size_bytes) : 'Transcript only'}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(s.session_id);
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded px-2 text-[0.75rem] text-[var(--status-danger)] hover:bg-[var(--surface)]"
                      >
                        <Trash2 size={13} aria-hidden="true" /> Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </aside>

            {selected && (
              <section className="qt-panel min-w-0 p-6">
                {videoUrl ? (
                  <video
                    ref={videoElRef}
                    key={videoUrl}
                    src={videoUrl}
                    controls
                    preload="metadata"
                    onLoadedMetadata={handleVideoLoadedMetadata}
                    className="aspect-video w-full rounded-lg bg-black object-contain"
                  />
                ) : (
                  <div className="flex aspect-video flex-col items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-muted)]">
                    <Play size={26} aria-hidden="true" />
                    <p className="qt-body mt-2">Video was not recorded or was pruned past the 3-video cap.</p>
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-5">
                  <div className="qt-caption flex flex-wrap items-center gap-3">
                    <span>{fmtDuration(selected.duration_sec)}</span>
                    <span>·</span>
                    <span>{selected.recording_quality || '720p Standard'}</span>
                    <span>·</span>
                    <span className={`inline-flex items-center gap-1 ${(integritySummary.total_violations || 0) > 0 ? 'text-[var(--status-warning)]' : 'text-[var(--status-success)]'}`}>
                      {(integritySummary.total_violations || 0) > 0 ? <ShieldAlert size={13} aria-hidden="true" /> : <ShieldCheck size={13} aria-hidden="true" />}
                      {integritySummary.status || 'Proctored'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {selected.video_blob && (
                      <button
                        type="button"
                        onClick={() => downloadBlob(selected.video_blob, `interviewmate-${selected.session_id.slice(0, 8)}.webm`)}
                        className="qt-btn-secondary"
                      >
                        <Download size={15} aria-hidden="true" /> Video
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const { video_blob, ...metaOnly } = selected;
                        downloadJson(metaOnly, `interviewmate-data-${selected.session_id.slice(0, 8)}.json`);
                      }}
                      className="qt-btn-secondary"
                    >
                      <FileJson size={15} aria-hidden="true" /> JSON
                    </button>
                    {selected.report && (
                      <button type="button" onClick={() => onOpenReport(selected.report)} className="qt-btn-primary">
                        Open Full Report
                      </button>
                    )}
                  </div>
                </div>

                {/* Accessible tablist (§1.3) */}
                <div role="tablist" aria-label="Session details" className="mt-4 flex gap-6 border-b border-[var(--border-subtle)]">
                  {[
                    ['overview', 'Signals & Scores'],
                    ['transcript', `Transcript (${selected.turns?.length || 0})`],
                    ['log', `Proctoring Log (${selected.detection_log?.length || 0})`],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      role="tab"
                      type="button"
                      aria-selected={activeTab === id}
                      onClick={() => setActiveTab(id)}
                      className={`min-h-[44px] border-b-2 text-[1rem] transition ${
                        activeTab === id
                          ? 'border-[var(--interactive)] text-[var(--text-primary)]'
                          : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {activeTab === 'overview' && (
                  <div className="mt-5 space-y-6">
                    <div className="grid gap-6 sm:grid-cols-2">
                      <div>
                        <p className="qt-caption">Vocal delivery</p>
                        <p className="qt-body mt-1 tabular-nums">
                          Pace: {confSignals.wpm ?? '—'} WPM · Fillers: {confSignals.fillers ?? '—'} · Pauses &gt;2.5s: {confSignals.long_pauses ?? '—'}
                        </p>
                      </div>
                      <div>
                        <p className="qt-caption">Body language</p>
                        <p className="qt-body mt-1 tabular-nums">
                          Eye contact: {bodySignals.eye_contact_pct != null ? `${bodySignals.eye_contact_pct}%` : '—'} · Posture: {bodySignals.posture_pct != null ? `${bodySignals.posture_pct}%` : '—'} · Framing: {bodySignals.framing_pct != null ? `${bodySignals.framing_pct}%` : '—'}
                        </p>
                      </div>
                    </div>

                    {selectedDims.length > 0 && (
                      <table className="w-full border-collapse text-left text-[1rem]">
                        <tbody className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                          {selectedDims.map(([key, d]) => (
                            <tr key={key}>
                              <td className="py-3 pr-4 text-[var(--text-primary)]">{d.label}</td>
                              <td className="py-3 pr-4 tabular-nums text-[var(--text-primary)]">
                                {d.measured && d.score !== null ? `${d.score}/100` : 'Unmeasured'}
                              </td>
                              <td className="qt-caption py-3">{d.rubric_anchor}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}

                {activeTab === 'transcript' && (
                  <ol className="mt-4 divide-y divide-[var(--border-subtle)]">
                    {(selected.turns || []).length === 0 ? (
                      <li className="qt-body py-5 text-[var(--text-muted)]">No answers captured in this session.</li>
                    ) : (
                      selected.turns.map((t, idx) => (
                        <li key={idx} className="py-5">
                          <div className="qt-caption flex justify-between">
                            <span>{t.is_followup ? 'Follow-up' : `Q${idx + 1} · ${String(t.category || '').replace('_', ' ')}`}</span>
                            <span className="tabular-nums">{fmtDuration(t.started_at_sec)}</span>
                          </div>
                          <p className="qt-body mt-2 text-[var(--text-primary)]">{t.question_text}</p>
                          <p className="qt-body mt-2 border-l-2 border-[var(--border-strong)] pl-4 italic">
                            {t.answer_text || '(No spoken answer captured)'}
                          </p>
                          <p className="qt-caption mt-2 tabular-nums">
                            {t.speech_metrics?.word_count || 0} words · {t.speech_metrics?.filler_count || 0} fillers · eye {t.vision_metrics?.eye_contact_ratio != null ? `${Math.round(t.vision_metrics.eye_contact_ratio * 100)}%` : 'n/a'}
                          </p>
                        </li>
                      ))
                    )}
                  </ol>
                )}

                {activeTab === 'log' && (
                  <ul className="mt-4 divide-y divide-[var(--border-subtle)]">
                    {(selected.detection_log || []).length === 0 ? (
                      <li className="qt-body py-5 text-[var(--text-muted)]">No events recorded.</li>
                    ) : (
                      selected.detection_log.map((ev, idx) => {
                        const isViolation = [
                          'f11_violation',
                          'fullscreen_exit',
                          'tab_hidden',
                          'window_blur',
                          'copy_blocked',
                          'paste_blocked',
                          'shortcut_blocked',
                        ].includes(ev.type);
                        return (
                          <li key={idx} className="flex items-baseline justify-between gap-4 py-3">
                            <span className={`qt-body ${isViolation ? 'text-[var(--status-danger)]' : ''}`}>{ev.detail}</span>
                            <span className="qt-caption shrink-0 tabular-nums">{fmtDuration(ev.time_sec)}</span>
                          </li>
                        );
                      })
                    )}
                  </ul>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
