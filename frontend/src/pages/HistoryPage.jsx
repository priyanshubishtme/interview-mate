import React, { useEffect, useRef, useState } from 'react';
import {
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

function fmtTime(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function ProgressLineChart({ points }) {
  const data = points.slice(-12);
  if (data.length === 0) {
    return (
      <p className="py-6 text-[13.5px] leading-relaxed text-[#8F8C99]">
        Complete your first scored interview to plot your score progression over time.
      </p>
    );
  }

  const W = 680;
  const H = 176;
  const padL = 46;
  const padR = 24;
  const padT = 22;
  const padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const xFor = (i) => (data.length === 1 ? padL + innerW / 2 : padL + (i / (data.length - 1)) * innerW);
  const yFor = (v) => padT + innerH - (Math.max(0, Math.min(100, v)) / 100) * innerH;

  const linePath = data.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(pt.overall).toFixed(1)}`).join(' ');

  return (
    <div className="mt-3 w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-[170px] w-full max-w-[680px]" role="img" aria-label="Interview score progression chart">
        {[0, 50, 100].map((tick) => (
          <g key={tick}>
            <line
              x1={padL}
              y1={yFor(tick)}
              x2={W - padR}
              y2={yFor(tick)}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray={tick === 50 ? '3 4' : undefined}
            />
            <text x={padL - 8} y={yFor(tick) + 4} textAnchor="end" fontSize="10" fill="#8F8C99">
              {tick}
            </text>
          </g>
        ))}

        {data.length >= 2 && (
          <path d={linePath} fill="none" stroke="#E1F534" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        )}

        {data.map((pt, i) => {
          const cx = xFor(i);
          const cy = yFor(pt.overall);
          const isLast = i === data.length - 1;
          return (
            <g key={pt.session_id || i}>
              <circle cx={cx} cy={cy} r={isLast ? 4.5 : 3.2} fill={isLast ? '#E1F534' : '#C8B4DC'} />
              <text x={cx} y={cy - 9} textAnchor="middle" fontSize="10.5" fill="#EDEDEC">
                {pt.overall}
              </text>
              <text x={cx} y={H - 8} textAnchor="middle" fontSize="10" fill="#8F8C99">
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

  // Chromium WebM seekability fix for Infinity duration on live-recorded blobs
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
    <main className="min-h-screen bg-[#09090B] px-6 pb-28 pt-28 text-[#EDEDEC]">
      <div className="mx-auto max-w-[1040px]">
        {/* Editorial Header */}
        <header className="border-b border-white/10 pb-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[12px] text-[#9E9BA8]">On-Device IndexedDB Vault · 0 bytes uploaded</p>
              <h1 className="mt-2 text-[clamp(30px,4vw,42px)] font-normal leading-[1.12] tracking-[-0.03em] text-white">
                Local Recordings &amp; History
              </h1>
              <p className="mt-2 max-w-[62ch] text-[14.5px] leading-[1.68] text-[#B8B5C0]">
                Recordings (up to 3 recent videos), transcripts, and proctoring logs live strictly inside your browser storage. Clearing site data wipes them.
              </p>
            </div>

            {sessions.length > 0 && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="text-[12.5px] text-rose-300 underline decoration-rose-300/35 underline-offset-4 hover:text-rose-200"
              >
                Clear all recordings
              </button>
            )}
            {confirmClear && (
              <div className="flex items-center gap-3 text-[12.5px]">
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="rounded-[6px] bg-rose-500 px-3 py-1.5 font-medium text-white"
                >
                  Confirm delete all
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="text-[#9E9BA8] hover:text-white"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {/* Single inline summary row — no 4 chunky KPI cards */}
          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-2 border-t border-white/10 pt-4 text-[13px] text-[#B8B5C0]">
            <div>
              <span className="text-white tabular-nums">{sessions.length}</span> saved ({videoCount} video{videoCount === 1 ? '' : 's'})
            </div>
            <div>
              <span className="text-white tabular-nums">{formatBytes(totalBytes)}</span> used
            </div>
            <div>
              Free browser quota: <span className="text-white tabular-nums">{quotaFreeLabel}</span>
            </div>
            <div>
              Quality options: <span className="text-white">720p Standard / 540p Compact</span>
            </div>
          </dl>
        </header>

        {/* Progress Trend + Personal AI Memory (flat horizontal band) */}
        <section className="grid gap-8 border-b border-white/10 py-10 lg:grid-cols-[1.35fr_0.65fr]">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[18px] font-normal text-white">Interview Progress (Start → Now)</h2>
              {progress.first && (
                <span className="text-[13px] tabular-nums text-[#C2BFC9]">
                  Started {progress.first.overall}/100 · Now {progress.latest.overall}/100
                  {progress.delta !== null && scoredPoints.length >= 2 && (
                    <span className={`ml-2 ${progress.delta >= 0 ? 'text-[#5FD6A8]' : 'text-rose-300'}`}>
                      {progress.delta >= 0 ? '+' : ''}
                      {progress.delta} pts since start
                    </span>
                  )}
                </span>
              )}
            </div>
            <ProgressLineChart points={scoredPoints} />
          </div>

          <div className="space-y-2.5 lg:border-l lg:border-white/10 lg:pl-7">
            <h2 className="text-[13px] font-medium text-[#C8B4DC]">Personal AI Memory</h2>
            <p className="text-[14.5px] text-white">
              {profile.display_name ? `Training profile: ${profile.display_name}` : 'Local coaching profile active'}
            </p>
            {profile.goals && (
              <p className="text-[13px] leading-relaxed text-[#E1F534]/90">
                Goal: {profile.goals}
              </p>
            )}
            <p className="text-[13px] leading-[1.65] text-[#A8A5B2]">
              {profile.last_focus_note || 'Recurring missed concepts and weak rubric dimensions are remembered locally to guide future mock sessions.'}
            </p>
            {weakKw.length > 0 && (
              <p className="pt-1 text-[12px] text-[#8F8C99]">
                <span className="text-rose-300">Watchlist: </span>
                {weakKw.map((w) => `${w.keyword} (×${w.count})`).join(', ')}
              </p>
            )}
            <p className="pt-1 text-[11.5px] text-[#6E6B78]">Editable in the Research tab.</p>
          </div>
        </section>

        {/* Session Archive */}
        {loading ? (
          <p className="py-12 text-[14px] text-[#8F8C99]">Loading local vault...</p>
        ) : sessions.length === 0 ? (
          <section className="py-16">
            <p className="text-[18px] text-white">No saved sessions yet</p>
            <p className="mt-2 max-w-[54ch] text-[14px] leading-relaxed text-[#A8A5B2]">
              Complete a mock interview with recording turned on. Your video, transcript, and proctoring timeline will appear here privately inside your browser.
            </p>
            <button
              type="button"
              onClick={onStartNew}
              className="mt-6 rounded-[8px] bg-[#E1F534] px-5 py-2.5 text-[13px] font-medium text-[#111114]"
            >
              Start a recorded interview
            </button>
          </section>
        ) : (
          <div className="grid gap-10 pt-10 lg:grid-cols-[270px_1fr]">
            {/* Left Flat Session Index */}
            <aside aria-label="Saved sessions list">
              <p className="mb-3 text-[11.5px] uppercase tracking-[0.08em] text-[#8F8C99]">
                Sessions (max 3 videos)
              </p>
              <ul className="divide-y divide-white/10 border-t border-white/10">
                {sessions.map((s) => {
                  const active = selected?.session_id === s.session_id;
                  return (
                    <li key={s.session_id} className={`py-3.5 ${active ? 'border-l-2 border-[#E1F534] pl-3' : 'pl-3'}`}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => selectSession(s.session_id)}
                        onKeyDown={(e) => e.key === 'Enter' && selectSession(s.session_id)}
                        className="cursor-pointer"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className={`text-[14.5px] ${active ? 'font-medium text-white' : 'text-[#C8C5D0]'}`}>
                            {s.role}
                          </span>
                          <span className="font-mono text-[14px] text-[#E1F534]">
                            {s.report?.overall_score ?? '—'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11.5px] text-[#8F8C99]">
                          {new Date(s.created_at).toLocaleString()} · {fmtTime(s.duration_sec)}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-[11.5px] text-[#8F8C99]">
                          <span>{s.has_video ? formatBytes(s.video_size_bytes) : 'Transcript only'}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(s.session_id);
                            }}
                            className="inline-flex items-center gap-1 text-rose-300 hover:text-rose-200"
                          >
                            <Trash2 size={11} /> Delete
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </aside>

            {/* Right Clean Player + Tabbed Session Details */}
            {selected && (
              <section className="min-w-0 space-y-6">
                <div>
                  {videoUrl ? (
                    <video
                      ref={videoElRef}
                      key={videoUrl}
                      src={videoUrl}
                      controls
                      preload="metadata"
                      onLoadedMetadata={handleVideoLoadedMetadata}
                      className="aspect-video w-full rounded-[8px] bg-black object-contain"
                    />
                  ) : (
                    <div className="flex aspect-video flex-col items-center justify-center rounded-[8px] border border-white/10 bg-white/[0.02] text-[#8F8C99]">
                      <Play size={26} />
                      <p className="mt-2 text-[13px]">Video was not recorded or was pruned beyond the 3-video cap.</p>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4 text-[12.5px]">
                    <div className="flex flex-wrap items-center gap-3 text-[#9E9BA8]">
                      <span>{fmtTime(selected.duration_sec)}</span>
                      <span>·</span>
                      <span>{selected.recording_quality || '720p Standard'}</span>
                      <span>·</span>
                      <span className={`inline-flex items-center gap-1 ${(integritySummary.total_violations || 0) > 0 ? 'text-amber-200' : 'text-[#5FD6A8]'}`}>
                        {(integritySummary.total_violations || 0) > 0 ? <ShieldAlert size={12} /> : <ShieldCheck size={12} />}
                        {integritySummary.status || 'Proctored'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-[12.5px]">
                      {selected.video_blob && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadBlob(
                              selected.video_blob,
                              `interviewmate-${selected.session_id.slice(0, 8)}.webm`,
                            )
                          }
                          className="inline-flex items-center gap-1 text-[#D4D0DC] underline decoration-white/25 underline-offset-4 hover:text-white"
                        >
                          <Download size={12} /> Video (.webm)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const { video_blob, ...metaOnly } = selected;
                          downloadJson(metaOnly, `interviewmate-data-${selected.session_id.slice(0, 8)}.json`);
                        }}
                        className="inline-flex items-center gap-1 text-[#D4D0DC] underline decoration-white/25 underline-offset-4 hover:text-white"
                      >
                        <FileJson size={12} /> JSON
                      </button>
                      {selected.report && (
                        <button
                          type="button"
                          onClick={() => onOpenReport(selected.report)}
                          className="rounded-[6px] bg-[#E1F534] px-3 py-1.5 font-medium text-[#111114]"
                        >
                          Open Full Report
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Calm Underline Tabs */}
                <div className="flex gap-6 border-b border-white/10 text-[13.5px]">
                  {[
                    ['overview', 'Signals & Scores'],
                    ['transcript', `Transcript (${selected.turns?.length || 0})`],
                    ['log', `Proctoring Log (${selected.detection_log?.length || 0})`],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTab(id)}
                      className={`border-b-2 pb-2.5 transition ${
                        activeTab === id ? 'border-[#E1F534] text-white' : 'border-transparent text-[#8F8C99] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {activeTab === 'overview' && (
                  <div className="space-y-6 text-[13.5px]">
                    <div className="grid gap-6 sm:grid-cols-2">
                      <div>
                        <p className="text-[11.5px] uppercase tracking-[0.06em] text-[#8F8C99]">Vocal delivery</p>
                        <p className="mt-1.5 leading-relaxed text-[#D4D0DC] tabular-nums">
                          Pace: <span className="text-white">{confSignals.wpm ?? '—'} WPM</span> · Fillers:{' '}
                          <span className="text-white">{confSignals.fillers ?? '—'}</span> · Pauses &gt;2.5s:{' '}
                          <span className="text-white">{confSignals.long_pauses ?? '—'}</span>
                        </p>
                      </div>
                      <div>
                        <p className="text-[11.5px] uppercase tracking-[0.06em] text-[#8F8C99]">Body language</p>
                        <p className="mt-1.5 leading-relaxed text-[#D4D0DC] tabular-nums">
                          Eye contact:{' '}
                          <span className="text-white">{bodySignals.eye_contact_pct != null ? `${bodySignals.eye_contact_pct}%` : '—'}</span> · Posture:{' '}
                          <span className="text-white">{bodySignals.posture_pct != null ? `${bodySignals.posture_pct}%` : '—'}</span> · Framing:{' '}
                          <span className="text-white">{bodySignals.framing_pct != null ? `${bodySignals.framing_pct}%` : '—'}</span>
                        </p>
                      </div>
                    </div>

                    {selectedDims.length > 0 && (
                      <table className="w-full border-collapse text-left text-[13.5px]">
                        <tbody className="divide-y divide-white/10 border-t border-white/10">
                          {selectedDims.map(([key, d]) => (
                            <tr key={key}>
                              <td className="py-3 pr-4 text-white">{d.label}</td>
                              <td className="py-3 pr-4 font-mono text-white">
                                {d.measured && d.score !== null ? `${d.score}/100` : 'Unmeasured'}
                              </td>
                              <td className="py-3 text-[#9E9BA8]">{d.rubric_anchor}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}

                {activeTab === 'transcript' && (
                  <ol className="divide-y divide-white/10">
                    {(selected.turns || []).map((t, idx) => (
                      <li key={idx} className="py-4 text-[13.5px]">
                        <div className="flex justify-between text-[12px] text-[#8F8C99]">
                          <span>{t.is_followup ? 'Follow-up' : `Q${idx + 1} · ${String(t.category || '').replace('_', ' ')}`}</span>
                          <span className="tabular-nums">{fmtTime(t.started_at_sec)}</span>
                        </div>
                        <p className="mt-1.5 text-white">{t.question_text}</p>
                        <p className="mt-2 border-l-2 border-white/20 pl-3 italic text-[#C8C5D0]">
                          {t.answer_text || '(No spoken answer captured)'}
                        </p>
                        <p className="mt-1.5 text-[11.5px] text-[#8F8C99] tabular-nums">
                          {t.speech_metrics?.word_count || 0} words · {t.speech_metrics?.filler_count || 0} fillers · eye{' '}
                          {t.vision_metrics?.eye_contact_ratio != null ? `${Math.round(t.vision_metrics.eye_contact_ratio * 100)}%` : 'n/a'}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}

                {activeTab === 'log' && (
                  <ul className="divide-y divide-white/8 text-[13px]">
                    {(selected.detection_log || []).length === 0 ? (
                      <li className="py-4 text-[#8F8C99]">No events recorded for this session.</li>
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
                          <li key={idx} className="flex items-baseline justify-between gap-4 py-2.5">
                            <span className={isViolation ? 'text-rose-200' : 'text-[#C8C5D0]'}>{ev.detail}</span>
                            <span className="shrink-0 font-mono text-[11.5px] text-[#8F8C99]">
                              {fmtTime(ev.time_sec)}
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
        )}
      </div>
    </main>
  );
}
