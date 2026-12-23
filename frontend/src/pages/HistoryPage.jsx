import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileJson,
  HardDrive,
  Play,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { getProgressSummary, loadProfile } from '../lib/profile';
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

function ProgressAreaChart({ points }) {
  const data = points.slice(-12);
  if (data.length === 0) {
    return (
      <p className="qt-body mt-4 text-[var(--text-muted)]">
        Complete your first scored interview to plot your score progression here.
      </p>
    );
  }

  const W = 680;
  const H = 188;
  const padL = 48;
  const padR = 24;
  const padT = 22;
  const padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const xFor = (i) =>
    data.length === 1 ? padL + innerW / 2 : padL + (i / (data.length - 1)) * innerW;
  const yFor = (v) => padT + innerH - (Math.max(0, Math.min(100, v)) / 100) * innerH;
  const linePath = data
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(pt.overall).toFixed(1)}`)
    .join(' ');
  const areaPath =
    data.length >= 2
      ? `${linePath} L ${xFor(data.length - 1).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${xFor(0).toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';

  return (
    <div className="mt-3 w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-[188px] min-w-[540px] w-full max-w-[680px]"
        role="img"
        aria-label="Interview score progression chart"
      >
        <defs>
          <linearGradient id="histAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#CBA6E8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#CBA6E8" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 50, 100].map((tick) => (
          <g key={tick}>
            <line
              x1={padL}
              y1={yFor(tick)}
              x2={W - padR}
              y2={yFor(tick)}
              stroke="rgba(255,255,255,0.09)"
              strokeDasharray={tick === 50 ? '3 4' : undefined}
            />
            <text x={padL - 10} y={yFor(tick) + 4} textAnchor="end" fontSize="11" fill="#9A97A6">
              {tick}
            </text>
          </g>
        ))}
        {areaPath && <path d={areaPath} fill="url(#histAreaGrad)" />}
        {data.length >= 2 && (
          <path
            d={linePath}
            fill="none"
            stroke="#CBA6E8"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {data.map((pt, i) => {
          const cx = xFor(i);
          const cy = yFor(pt.overall);
          const isLast = i === data.length - 1;
          return (
            <g key={pt.session_id || i}>
              <circle
                cx={cx}
                cy={cy}
                r={isLast ? 5.5 : 3.5}
                fill={isLast ? '#5FD6A8' : '#CBA6E8'}
              />
              <text x={cx} y={cy - 11} textAnchor="middle" fontSize="11" fill="#F4F4F6">
                {pt.overall}
              </text>
              <text x={cx} y={H - 8} textAnchor="middle" fontSize="11" fill="#9A97A6">
                {new Date(pt.date).toLocaleDateString(undefined, {
                  day: 'numeric',
                  month: 'numeric',
                })}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function HistoryPage({ section, onPage, onOpenReport, onStartNew, onStatusChange }) {
  const showProgress = section === 'progress';
  const setShowProgress = (value) => onPage(value ? 'progress' : 'sessions');
  const [query, setQuery] = useState('');
  const [sessions, setSessions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [videoUrl, setVideoUrl] = useState(null);
  const [videoErr, setVideoErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);
  const [quota, setQuota] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const urlRef = useRef(null);

  const revokeUrl = () => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
  };

  const selectSession = async (sessionId) => {
    revokeUrl();
    setVideoUrl(null);
    setVideoErr('');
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
        navigator.storage?.estimate
          ? navigator.storage.estimate().catch(() => null)
          : Promise.resolve(null),
      ]);
      setSessions(list);
      setQuota(q);
      if (list.length === 0) {
        revokeUrl();
        setVideoUrl(null);
        setSelected(null);
      } else {
        const target =
          keepId && list.some((s) => s.session_id === keepId) ? keepId : list[0].session_id;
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
    vid.muted = false;
    vid.volume = 1;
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
  const scoredPoints = (profile.sessions || []).filter((pt) => typeof pt.overall === 'number');
  const dimAverages = [
    ['technical_depth', 'Technical Depth', '#CBA6E8'],
    ['relevance', 'Role Relevance', '#E1F534'],
    ['confidence', 'Speech delivery', '#5FD6A8'],
    ['body_language', 'Body Language', '#F5B942'],
  ].map(([key, label, color]) => {
    const vals = sessions
      .map((s) => s.report?.dimensions?.[key])
      .filter((d) => d?.measured && typeof d.score === 'number')
      .map((d) => d.score);
    const avg = vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
    return { key, label, color, avg };
  });
  const quotaFreeLabel =
    quota && quota.quota && quota.usage !== undefined
      ? formatBytes(Math.max(0, quota.quota - quota.usage))
      : 'Browser-managed';
  const results = sessions.filter((s) =>
    [
      s.role,
      s.company,
      s.created_at,
      ...(s.turns || []).flatMap((t) => [t.question_text, t.answer_text]),
    ]
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase().trim()),
  );
  const selectedDims = Object.entries(selected?.report?.dimensions || {});
  const confSignals = selected?.report?.dimensions?.confidence?.signals || {};
  const bodySignals = selected?.report?.dimensions?.body_language?.signals || {};
  const integritySummary = selected?.report?.integrity_summary || {};

  return (
    <main className="qt-page qt-page-mint px-5 pb-12 pt-6">
      <div className="film-grain pointer-events-none fixed inset-0" />
      <div className="relative z-10 mx-auto max-w-6xl space-y-8">
        <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="qt-display">Interview history</h1>
            <p className="qt-body mt-2">
              Review saved answers and replay recordings, including sessions ended early with End
              &amp; save.
            </p>{' '}
          </div>

          <div className="flex flex-wrap items-center gap-3">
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
              <div className="flex items-center gap-2" role="group" aria-label="Confirm delete all">
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-rose-600 px-4 text-[0.95rem] font-medium text-white"
                >
                  <AlertTriangle size={15} aria-hidden="true" /> Confirm delete all
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="qt-btn-secondary"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </header>

        <nav className="flex gap-2">
          <button
            className={!showProgress ? 'qt-btn-primary' : 'qt-btn-secondary'}
            onClick={() => setShowProgress(false)}
          >
            Sessions ({sessions.length})
          </button>
          <button
            className={showProgress ? 'qt-btn-primary' : 'qt-btn-secondary'}
            onClick={() => setShowProgress(true)}
          >
            Progress &amp; storage
          </button>
        </nav>
        {showProgress && (
          <>
            <section className="qt-panel p-6 space-y-4">
              <div>
                <h2 className="qt-h2">Your local storage</h2>
                <p className="qt-body mt-2">
                  This browser keeps your reports, transcripts and up to three recent videos.
                  Download videos before clearing site data.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  ['Saved sessions', sessions.length],
                  ['Recordings', videoCount],
                  ['Recording storage', formatBytes(totalBytes)],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-white/5 p-4">
                    <p className="qt-caption">{label}</p>
                    <p className="text-2xl font-semibold mt-2 tabular-nums">{value}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-2" aria-label={videoCount + ' of 3 recording slots used'}>
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className={
                      'h-1.5 flex-1 rounded-full ' +
                      (i < videoCount ? 'bg-[#64e0ba]' : 'bg-white/10')
                    }
                  />
                ))}
              </div>
              <p className="qt-caption">
                {videoCount} of 3 recording slots used. The oldest video is removed when a fourth is
                saved.
              </p>
              <p className="qt-caption">
                Estimated browser space remaining · {quotaFreeLabel}. Progress uses up to 30 recent
                sessions.
              </p>
            </section>

            <section className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
              <div className="qt-panel p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="qt-h2 inline-flex items-center gap-2">
                    <TrendingUp
                      size={18}
                      className="text-[var(--data-secondary)]"
                      aria-hidden="true"
                    />
                    Score over time
                  </h2>
                  {progress.first && (
                    <p className="qt-caption tabular-nums">
                      {progress.first.overall} → {progress.latest.overall}/100
                      {progress.delta !== null && scoredPoints.length >= 2 && (
                        <span
                          className={`ml-2 ${progress.delta >= 0 ? 'text-[var(--status-success)]' : 'text-[var(--status-danger)]'}`}
                        >
                          ({progress.delta >= 0 ? '+' : ''}
                          {progress.delta} pts)
                        </span>
                      )}
                    </p>
                  )}
                </div>
                <ProgressAreaChart points={scoredPoints} />
                <p className="qt-caption">
                  Last 12 scored sessions, oldest first. The change above compares your first and
                  latest scored sessions in this profile. Unscored sessions are excluded.
                </p>
                <div className="mt-4 space-y-3">
                  {['technical', 'relevance', 'confidence', 'body_language'].map((k, i) => {
                    const vals = scoredPoints.filter((p) => Number.isFinite(p[k])).slice(-12);
                    if (!vals.length) return null;
                    return (
                      <div key={k}>
                        <div className="flex justify-between text-sm">
                          <span>{dimAverages[i].label}</span>
                          <span>
                            {vals[0][k]} → {vals.at(-1)[k]}
                          </span>
                        </div>
                        <div className="mt-1 flex h-12 gap-1 items-end">
                          {vals.map((v) => (
                            <span
                              key={v.session_id}
                              className="flex-1 max-w-12 bg-white/5 h-full flex items-end"
                              role="img"
                              aria-label={new Date(v.date).toLocaleDateString() + ' score ' + v[k]}
                              title={
                                new Date(v.date).toLocaleString() +
                                ' · ' +
                                v.role +
                                ' · ' +
                                v[k] +
                                '/100'
                              }
                            >
                              <span
                                style={{
                                  height: v[k] + '%',
                                  backgroundColor: dimAverages[i].color,
                                  width: '100%',
                                }}
                              />
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="qt-panel flex flex-col justify-between gap-4 p-6">
                <div>
                  <h2 className="qt-h2">Dimension Averages</h2>
                  <p className="qt-caption mt-1">Across your saved local sessions</p>
                </div>
                <div className="space-y-3">
                  {dimAverages.map((row) => (
                    <div key={row.key}>
                      <div className="flex justify-between text-[12px]">
                        <span className="text-[#C8C6D2]">{row.label}</span>
                        <span className="tabular-nums text-white">
                          {row.avg !== null ? `${row.avg}/100` : '—'}
                        </span>
                      </div>
                      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: row.avg !== null ? `${row.avg}%` : '0%',
                            backgroundColor: row.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}
        {!showProgress &&
          (loading ? (
            <div className="grid gap-6 lg:grid-cols-[290px_1fr]" aria-busy="true">
              <div className="qt-panel h-48 p-5">
                <div className="qt-skeleton h-4 w-3/4" />
              </div>
              <div className="qt-panel h-80 p-5">
                <div className="qt-skeleton h-full w-full" />
              </div>
            </div>
          ) : sessions.length === 0 ? (
            <section className="qt-panel p-12 text-center">
              <h2 className="qt-h2">No saved sessions yet</h2>
              <p className="qt-body mx-auto mt-2 max-w-[54ch]">
                Complete a mock interview with recording enabled to replay both voices, check
                delivery metrics, and inspect transcripts here.
              </p>
              <button type="button" onClick={onStartNew} className="qt-btn-primary mt-6">
                Start a recorded interview
              </button>
            </section>
          ) : (
            <div className="grid items-start gap-6 lg:grid-cols-[300px_1fr]">
              <aside
                aria-label="Saved sessions list"
                className="space-y-3 lg:max-h-[78vh] lg:overflow-y-auto lg:sticky lg:top-24"
              >
                <p className="qt-caption">Saved sessions (max 3 videos)</p>
                <input
                  type="search"
                  aria-label="Search saved interviews"
                  className="qt-input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Role, company or transcript"
                />
                <p role="status" className="qt-caption">
                  {results.length} {results.length === 1 ? 'match' : 'matches'}
                </p>
                {results.map((s) => {
                  const active = selected?.session_id === s.session_id;
                  return (
                    <div
                      key={s.session_id}
                      role="button"
                      tabIndex={0}
                      onClick={() => selectSession(s.session_id)}
                      onKeyDown={(e) =>
                        (e.key === 'Enter' || e.key === ' ') && selectSession(s.session_id)
                      }
                      className={`qt-panel cursor-pointer p-4 transition ${
                        active ? 'border-[var(--interactive)]' : 'hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-[1rem] font-medium text-white">{s.role}</p>
                        <span className="text-[1rem] font-medium tabular-nums text-white">
                          {s.report?.overall_score ?? '—'}
                        </span>
                      </div>
                      <p className="qt-caption mt-1">
                        {dateFmt.format(new Date(s.created_at))} · {fmtDuration(s.duration_sec)}
                      </p>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="qt-caption">
                          {s.has_video ? formatBytes(s.video_size_bytes) : 'Transcript only'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(s.session_id);
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded px-2 text-[0.75rem] text-[var(--status-danger)] hover:bg-white/5"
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
                  {videoUrl && !videoErr ? (
                    <video
                      key={videoUrl}
                      src={videoUrl}
                      controls
                      playsInline
                      preload="metadata"
                      onLoadedMetadata={handleVideoLoadedMetadata}
                      onError={() =>
                        setVideoErr(
                          'This browser could not decode the recorded WebM video. Try downloading it below.',
                        )
                      }
                      className="aspect-video w-full rounded-xl bg-black object-contain"
                    />
                  ) : (
                    <div className="flex aspect-video flex-col items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-black/40 p-6 text-center text-[var(--text-muted)]">
                      <Play size={26} aria-hidden="true" />
                      <p className="qt-body mt-2">
                        {videoErr || 'Video was not recorded or was pruned beyond the 3-video cap.'}
                      </p>
                    </div>
                  )}

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-5">
                    <div className="qt-caption flex flex-wrap items-center gap-3">
                      <span>{fmtDuration(selected.duration_sec)}</span>
                      <span>·</span>
                      <span>{selected.recording_quality || '720p Standard'}</span>
                      <span>·</span>
                      <span
                        className={`inline-flex items-center gap-1 ${(integritySummary.total_violations || 0) > 0 ? 'text-[var(--status-warning)]' : 'text-[var(--status-success)]'}`}
                      >
                        {(integritySummary.total_violations || 0) > 0 ? (
                          <ShieldAlert size={13} aria-hidden="true" />
                        ) : (
                          <ShieldCheck size={13} aria-hidden="true" />
                        )}
                        {integritySummary.status || 'Proctored'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {selected.video_blob && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadBlob(
                              selected.video_blob,
                              `interviewmate-${selected.session_id.slice(0, 8)}.${selected.video_blob.type.includes('mp4') ? 'mp4' : 'webm'}`,
                            )
                          }
                          className="qt-btn-secondary min-h-[40px]"
                        >
                          <Download size={15} aria-hidden="true" /> Video
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const { video_blob, ...metaOnly } = selected;
                          downloadJson(
                            metaOnly,
                            `interviewmate-data-${selected.session_id.slice(0, 8)}.json`,
                          );
                        }}
                        className="qt-btn-secondary min-h-[40px]"
                      >
                        <FileJson size={15} aria-hidden="true" /> JSON
                      </button>
                      {selected.report && (
                        <button
                          type="button"
                          onClick={() => onOpenReport(selected.report)}
                          className="qt-btn-primary min-h-[40px]"
                        >
                          Open Full Report
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    role="tablist"
                    aria-label="Session details"
                    className="mt-4 flex gap-6 border-b border-[var(--border-subtle)]"
                  >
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
                        className={`min-h-[44px] border-b-2 text-[0.95rem] transition ${
                          activeTab === id
                            ? 'border-[var(--interactive)] text-white'
                            : 'border-transparent text-[var(--text-muted)] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {activeTab === 'overview' && (
                    <div className="mt-5 space-y-6">
                      <div className="grid gap-5 sm:grid-cols-2">
                        <div>
                          <p className="qt-caption">Vocal delivery</p>
                          <p className="qt-body mt-1 tabular-nums text-white">
                            {confSignals.wpm ?? '—'} WPM · {confSignals.fillers ?? '—'} fillers ·{' '}
                            {confSignals.long_pauses ?? '—'} pauses
                          </p>
                        </div>
                        <div>
                          <p className="qt-caption">Body language</p>
                          <p className="qt-body mt-1 tabular-nums text-white">
                            Gaze{' '}
                            {bodySignals.eye_contact_pct != null
                              ? `${bodySignals.eye_contact_pct}%`
                              : '—'}{' '}
                            · Posture{' '}
                            {bodySignals.posture_pct != null ? `${bodySignals.posture_pct}%` : '—'}{' '}
                            · Framing{' '}
                            {bodySignals.framing_pct != null ? `${bodySignals.framing_pct}%` : '—'}
                          </p>
                        </div>
                      </div>

                      {selectedDims.length > 0 && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          {selectedDims.map(([key, d]) => (
                            <div
                              key={key}
                              className="rounded-xl border border-[var(--border-subtle)] bg-black/25 p-4"
                            >
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-[0.95rem] text-white">{d.label}</span>
                                <span className="text-[1rem] font-medium tabular-nums text-white">
                                  {d.measured && d.score !== null ? `${d.score}/100` : 'Unmeasured'}
                                </span>
                              </div>
                              <p className="qt-caption mt-1">{d.rubric_anchor}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'transcript' && (
                    <ol className="mt-4 divide-y divide-[var(--border-subtle)]">
                      {(selected.turns || []).length === 0 ? (
                        <li className="qt-body py-5 text-[var(--text-muted)]">
                          No answers captured in this session.
                        </li>
                      ) : (
                        selected.turns.map((t, idx) => (
                          <li key={idx} className="py-5">
                            <div className="qt-caption flex justify-between">
                              <span>
                                {t.is_followup
                                  ? 'Follow-up'
                                  : `Q${idx + 1} · ${String(t.category || '').replace('_', ' ')}`}
                              </span>
                              <span className="tabular-nums">{fmtDuration(t.started_at_sec)}</span>
                            </div>
                            <p className="qt-body mt-2 text-white">{t.question_text}</p>
                            <p className="qt-body mt-2 border-l-2 border-[var(--border-strong)] pl-4 italic">
                              {t.answer_text || '(No spoken answer captured)'}
                            </p>
                          </li>
                        ))
                      )}
                    </ol>
                  )}

                  {activeTab === 'log' && (
                    <ul className="mt-4 divide-y divide-[var(--border-subtle)]">
                      {(selected.detection_log || []).length === 0 ? (
                        <li className="qt-body py-5 text-[var(--text-muted)]">
                          No events recorded.
                        </li>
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
                            <li
                              key={idx}
                              className="flex items-baseline justify-between gap-4 py-3"
                            >
                              <span
                                className={`qt-body ${isViolation ? 'text-[var(--status-danger)]' : ''}`}
                              >
                                {ev.detail}
                              </span>
                              <span className="qt-caption shrink-0 tabular-nums">
                                {fmtDuration(ev.time_sec)}
                              </span>
                            </li>
                          );
                        })
                      )}
                    </ul>
                  )}
                </section>
              )}
            </div>
          ))}
      </div>
    </main>
  );
}
