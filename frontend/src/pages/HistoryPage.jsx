import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Brain,
  Database,
  Download,
  Eye,
  FileJson,
  HardDrive,
  Mic,
  Play,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Video,
} from 'lucide-react';
import { getProgressSummary, getTopWeakKeywords, loadProfile } from '../lib/profile';
import {
  clearAllSessions,
  deleteSessionById,
  downloadBlob,
  formatBytes,
  getSessionById,
  listSessions,
} from '../lib/vault';
import { downloadJson } from '../lib/storage';

function fmtTime(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function HistoryPage({ onOpenReport, onStartNew, onStatusChange }) {
  const videoElRef = useRef(null);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [videoUrl, setVideoUrl] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [quota, setQuota] = useState(null);

  useEffect(() => {
    if (onStatusChange) onStatusChange('ready');
    refresh();
    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((est) => setQuota(est))
        .catch(() => {});
    }
  }, [onStatusChange]);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  const refresh = async () => {
    setLoading(true);
    try {
      const list = await listSessions();
      setSessions(list);
      if (list.length > 0 && !selected) {
        selectSession(list[0].session_id);
      }
    } finally {
      setLoading(false);
    }
  };

  const selectSession = async (sessionId) => {
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
      setVideoUrl(null);
    }
    const full = await getSessionById(sessionId);
    setSelected(full);
    if (full?.video_blob && full.video_blob.size > 0) {
      setVideoUrl(URL.createObjectURL(full.video_blob));
    }
  };

  // Chromium WebM MediaRecorder duration=Infinity seekability fix
  const handleVideoLoadedMetadata = () => {
    const vid = videoElRef.current;
    if (!vid) return;
    if (vid.duration === Infinity || Number.isNaN(vid.duration)) {
      vid.currentTime = 1e10;
      const fixReset = () => {
        vid.ontimeupdate = null;
        vid.currentTime = 0;
      };
      vid.ontimeupdate = fixReset;
    }
  };

  const handleDelete = async (sessionId) => {
    await deleteSessionById(sessionId);
    if (selected?.session_id === sessionId) {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      setVideoUrl(null);
      setSelected(null);
    }
    const list = await listSessions();
    setSessions(list);
    if (list.length > 0) selectSession(list[0].session_id);
  };

  const handleClearAll = async () => {
    await clearAllSessions();
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(null);
    setSelected(null);
    setSessions([]);
    setConfirmClear(false);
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
    <main
      className="min-h-screen px-5 pb-20 pt-24 text-white"
      style={{
        background:
          'radial-gradient(ellipse 60% 42% at 50% 0%, rgba(95,214,168,0.08) 0%, transparent 65%), #000000',
      }}
    >
      <div className="mx-auto max-w-6xl">
        {/* Crisp Properly Styled Header */}
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F]/80 px-2.5 py-1 text-[11px] font-medium text-white">
              <HardDrive size={12} className="text-[#5FD6A8]" /> On-Device IndexedDB Vault
            </span>
            <h1 className="mt-3 text-[clamp(28px,3.6vw,40px)] font-normal leading-[1.12] tracking-[-0.03em] text-white">
              Local Recordings &amp; History
            </h1>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#A8A4B3]">
              Videos, transcripts, and proctoring logs are saved strictly inside your browser&apos;s local IndexedDB database — never sent to any server.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#5FD6A8]/25 bg-[#5FD6A8]/10 px-3 py-2 text-[12px] text-[#5FD6A8]">
              <ShieldCheck size={14} /> 0 bytes uploaded
            </span>
            {sessions.length > 0 && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 rounded-[8px] bg-rose-500/15 px-3 py-2 text-[12px] text-rose-200 hover:bg-rose-500/25"
              >
                <Trash2 size={14} /> Clear All
              </button>
            )}
            {confirmClear && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="rounded-[8px] bg-rose-500 px-3 py-2 text-[12px] font-medium text-white"
                >
                  Confirm Delete All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-[8px] bg-[#161618] px-3 py-2 text-[12px] text-[#A8A4B3]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Browser Storage & Quality Overview Strip */}
        <section className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="dark-card p-4">
            <p className="text-[10.5px] uppercase tracking-[0.14em] text-[#9CA3AF]">Saved Sessions</p>
            <p className="mt-1 text-[22px] font-normal tabular-nums text-white">{sessions.length}</p>
            <p className="text-[11px] text-[#A8A4B3]">{videoCount} with video · max 3 retained</p>
          </div>
          <div className="dark-card p-4">
            <p className="text-[10.5px] uppercase tracking-[0.14em] text-[#9CA3AF]">Vault Disk Usage</p>
            <p className="mt-1 text-[22px] font-normal tabular-nums text-[#E1F534]">{formatBytes(totalBytes)}</p>
            <p className="text-[11px] text-[#A8A4B3]">Free browser quota: {quotaFreeLabel}</p>
          </div>
          <div className="dark-card p-4">
            <p className="text-[10.5px] uppercase tracking-[0.14em] text-[#9CA3AF]">Recording Quality</p>
            <p className="mt-1 text-[16px] font-medium text-white">720p Std / 540p Compact</p>
            <p className="text-[11px] text-[#A8A4B3]">~7 MB/min or ~3.5 MB/min (20m+)</p>
          </div>
          <div className="dark-card p-4">
            <p className="flex items-center gap-1.5 text-[10.5px] uppercase tracking-[0.14em] text-[#9CA3AF]">
              <Database size={11} className="text-[#CBA6E8]" /> Storage Location
            </p>
            <p className="mt-1 text-[15px] font-medium text-white">IndexedDB · Local Only</p>
            <p className="text-[11px] text-[#A8A4B3]">Clearing browser site data wipes vault</p>
          </div>
        </section>

        {/* Starting-to-Latest Progress Trend Chart + AI Training Memory */}
        <section className="mb-6 grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="dark-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="flex items-center gap-1.5 text-[10.5px] uppercase tracking-[0.14em] text-[#5FD6A8]">
                  <TrendingUp size={13} /> Interview Progress (Start → Now)
                </p>
                <h2 className="mt-0.5 text-[16px] font-medium text-white">
                  {progress.first
                    ? `Started at ${progress.first.overall}/100 · Now ${progress.latest.overall}/100`
                    : 'Complete your first scored interview to plot your trend'}
                </h2>
              </div>
              {progress.delta !== null && scoredPoints.length >= 2 && (
                <span
                  className={`rounded-full px-3 py-1 text-[11.5px] font-medium tabular-nums ${
                    progress.delta >= 0
                      ? 'bg-[#5FD6A8]/15 text-[#5FD6A8]'
                      : 'bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {progress.delta >= 0 ? '+' : ''}
                  {progress.delta} pts since start
                </span>
              )}
            </div>

            {scoredPoints.length === 0 ? (
              <div className="mt-4 rounded-[10px] bg-[#0b0b0e] px-4 py-6 text-center text-[12px] text-[#9CA3AF]">
                Your session-by-session curve (Overall, Technical, Relevance, Confidence, Body Language) will appear here as you practice.
              </div>
            ) : (
              <div className="mt-4 flex h-28 items-end gap-2.5 rounded-[12px] bg-[#0b0b0e] px-4 pb-3 pt-5">
                {scoredPoints.slice(-12).map((pt, idx) => (
                  <div key={pt.session_id} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="font-mono text-[10px] text-[#E5E3ED]">{pt.overall}</span>
                    <div
                      className="w-full max-w-[34px] rounded-t-[6px] transition-all"
                      style={{
                        height: `${Math.max(10, pt.overall)}%`,
                        background:
                          idx === scoredPoints.slice(-12).length - 1
                            ? '#E1F534'
                            : 'linear-gradient(180deg, #CBA6E8 0%, rgba(203,166,232,0.45) 100%)',
                      }}
                    />
                    <span className="text-[9.5px] text-[#9CA3AF]">#{idx + 1}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="dark-card flex flex-col justify-between gap-3 p-5">
            <div>
              <p className="flex items-center gap-1.5 text-[10.5px] uppercase tracking-[0.14em] text-[#CBA6E8]">
                <Brain size={13} /> Personal AI Memory
              </p>
              <p className="mt-1.5 text-[13px] text-white">
                {profile.display_name ? `Training profile: ${profile.display_name}` : 'Local coaching profile active'}
              </p>
              {profile.goals && (
                <p className="mt-1 text-[11.5px] text-[#E1F534]/90">
                  Goal: {profile.goals}
                </p>
              )}
              <p className="mt-1 text-[12px] leading-relaxed text-[#A8A4B3]">
                {profile.last_focus_note || 'InterviewMate remembers missed concepts and weakest dimensions across sessions to personalize future mocks.'}
              </p>
              {weakKw.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {weakKw.map((w) => (
                    <span
                      key={w.keyword}
                      className="rounded border border-rose-400/25 bg-rose-500/10 px-2 py-0.5 text-[10.5px] text-rose-200"
                    >
                      {w.keyword} ×{w.count}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <p className="text-[10.5px] text-[#7F7B8E]">
              Stored in browser localStorage · Editable inside the Research tab.
            </p>
          </div>
        </section>

        {loading ? (
          <p className="text-[14px] text-[#A8A4B3]">Loading local vault...</p>
        ) : sessions.length === 0 ? (
          <div className="dark-card flex flex-col items-center justify-center p-14 text-center">
            <Video size={32} className="text-[#CBA6E8]" />
            <p className="mt-4 text-[18px] text-white">No saved sessions yet</p>
            <p className="mt-1 max-w-md text-[13px] text-[#A8A4B3]">
              Complete a mock interview with recording enabled. Up to 3 recent recordings, full transcripts,
              and live proctoring logs are stored privately inside your browser.
            </p>
            <button
              type="button"
              onClick={onStartNew}
              className="mt-6 rounded-[8px] bg-[#E1F534] px-5 py-2.5 text-[13px] font-medium text-[#111114]"
            >
              Start a Recorded Interview
            </button>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[0.78fr_1.45fr]">
            <aside className="dark-card space-y-2 p-4">
              <p className="mb-2 text-[11px] uppercase tracking-[0.08em] text-[#A8A4B3]">
                Saved Sessions (keeps up to 3 videos)
              </p>
              {sessions.map((s) => {
                const active = selected?.session_id === s.session_id;
                return (
                  <div
                    key={s.session_id}
                    onClick={() => selectSession(s.session_id)}
                    className={`cursor-pointer rounded-[12px] border p-3.5 transition ${
                      active ? 'border-[#E1F534] bg-[#E1F534]/5' : 'border-white/10 bg-[#0b0b0e] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[14px] font-medium text-white">{s.role}</p>
                        <p className="mt-0.5 text-[11px] text-[#A8A4B3]">
                          {new Date(s.created_at).toLocaleString()} · {fmtTime(s.duration_sec)}
                        </p>
                      </div>
                      <span className="tabular-nums text-[15px] font-medium text-[#E1F534]">
                        {s.report?.overall_score !== null && s.report?.overall_score !== undefined
                          ? s.report.overall_score
                          : '—'}
                      </span>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#A8A4B3]">
                      <span>
                        {s.has_video
                          ? `${s.recording_quality || 'Studio Video'} · ${formatBytes(s.video_size_bytes)}`
                          : 'Transcript & report only'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(s.session_id);
                        }}
                        className="inline-flex items-center gap-1 text-rose-300 hover:text-rose-200"
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </aside>

            {selected && (
              <section className="space-y-5">
                <div className="dark-card overflow-hidden p-4">
                  {videoUrl ? (
                    <video
                      ref={videoElRef}
                      key={videoUrl}
                      src={videoUrl}
                      controls
                      preload="metadata"
                      onLoadedMetadata={handleVideoLoadedMetadata}
                      className="aspect-video w-full rounded-[12px] bg-black object-contain"
                    />
                  ) : (
                    <div className="flex aspect-video flex-col items-center justify-center rounded-[12px] bg-[#0b0b0e] text-[#A8A4B3]">
                      <Play size={28} />
                      <p className="mt-2 text-[13px]">Video was not recorded or was auto-pruned beyond the 3-video cap.</p>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#A8A4B3]">
                      <span>
                        Duration: <span className="tabular-nums text-white">{fmtTime(selected.duration_sec)}</span>
                      </span>
                      <span>·</span>
                      <span>
                        Quality: <span className="text-white">{selected.recording_quality || '720p Standard'}</span>
                      </span>
                      <span>·</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] ${
                          (integritySummary.total_violations || 0) > 0
                            ? 'bg-amber-500/15 text-amber-200'
                            : 'bg-[#5FD6A8]/12 text-[#5FD6A8]'
                        }`}
                      >
                        {(integritySummary.total_violations || 0) > 0 ? (
                          <ShieldAlert size={11} />
                        ) : (
                          <ShieldCheck size={11} />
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
                              `interviewmate-${selected.session_id.slice(0, 8)}.webm`,
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F] px-3 py-1.5 text-[12px] text-white hover:bg-[#4c4952]"
                        >
                          <Download size={13} /> Download Video (.webm)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const { video_blob, ...metaOnly } = selected;
                          downloadJson(metaOnly, `interviewmate-data-${selected.session_id.slice(0, 8)}.json`);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F] px-3 py-1.5 text-[12px] text-white hover:bg-[#4c4952]"
                      >
                        <FileJson size={13} /> Export JSON
                      </button>
                      {selected.report && (
                        <button
                          type="button"
                          onClick={() => onOpenReport(selected.report)}
                          className="rounded-[8px] bg-[#E1F534] px-3 py-1.5 text-[12px] font-medium text-[#111114]"
                        >
                          Open Full Report
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Observed Delivery & Vision Telemetry Summary Row */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="dark-card space-y-2 p-4">
                    <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.08em] text-[#A8A4B3]">
                      <Mic size={13} className="text-[#E1F534]" /> Vocal Delivery Signals
                    </p>
                    <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                      <div className="rounded-[8px] bg-[#0b0b0e] p-2">
                        <p className="text-[16px] font-medium tabular-nums text-white">{confSignals.wpm ?? '—'}</p>
                        <p className="text-[10px] text-[#A8A4B3]">Avg WPM</p>
                      </div>
                      <div className="rounded-[8px] bg-[#0b0b0e] p-2">
                        <p className="text-[16px] font-medium tabular-nums text-white">{confSignals.fillers ?? '—'}</p>
                        <p className="text-[10px] text-[#A8A4B3]">Fillers</p>
                      </div>
                      <div className="rounded-[8px] bg-[#0b0b0e] p-2">
                        <p className="text-[16px] font-medium tabular-nums text-white">{confSignals.long_pauses ?? '—'}</p>
                        <p className="text-[10px] text-[#A8A4B3]">Pauses &gt;2.5s</p>
                      </div>
                    </div>
                  </div>

                  <div className="dark-card space-y-2 p-4">
                    <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.08em] text-[#A8A4B3]">
                      <Eye size={13} className="text-[#5FD6A8]" /> Video Body Language Signals
                    </p>
                    <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                      <div className="rounded-[8px] bg-[#0b0b0e] p-2">
                        <p className="text-[16px] font-medium tabular-nums text-white">
                          {bodySignals.eye_contact_pct != null ? `${bodySignals.eye_contact_pct}%` : '—'}
                        </p>
                        <p className="text-[10px] text-[#A8A4B3]">Eye Contact</p>
                      </div>
                      <div className="rounded-[8px] bg-[#0b0b0e] p-2">
                        <p className="text-[16px] font-medium tabular-nums text-white">
                          {bodySignals.posture_pct != null ? `${bodySignals.posture_pct}%` : '—'}
                        </p>
                        <p className="text-[10px] text-[#A8A4B3]">Posture</p>
                      </div>
                      <div className="rounded-[8px] bg-[#0b0b0e] p-2">
                        <p className="text-[16px] font-medium tabular-nums text-white">
                          {bodySignals.framing_pct != null ? `${bodySignals.framing_pct}%` : '—'}
                        </p>
                        <p className="text-[10px] text-[#A8A4B3]">Framing</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4-Dimension Score Strip */}
                {selectedDims.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {selectedDims.map(([key, d]) => (
                      <div key={key} className="dark-card p-3">
                        <p className="text-[11px] text-[#A8A4B3]">{d.label}</p>
                        <p className="mt-1 text-[20px] font-medium tabular-nums text-white">
                          {d.measured && d.score !== null ? `${d.score}/100` : 'Unmeasured'}
                        </p>
                        <p className="text-[10px] text-[#CBA6E8]">{d.rubric_anchor}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="dark-card max-h-[340px] space-y-2.5 overflow-y-auto p-4">
                    <p className="text-[11px] uppercase tracking-[0.08em] text-[#A8A4B3]">
                      Full Transcript ({selected.turns?.length || 0} turns)
                    </p>
                    {(selected.turns || []).map((t, idx) => (
                      <div key={idx} className="space-y-1 rounded-[10px] bg-[#0b0b0e] p-3 text-[12px]">
                        <div className="flex justify-between text-[10px] text-[#CBA6E8]">
                          <span>{t.is_followup ? 'Follow-up' : `Q${idx + 1} · ${t.category}`}</span>
                          <span className="tabular-nums text-[#A8A4B3]">{fmtTime(t.started_at_sec)}</span>
                        </div>
                        <p className="text-white/90">{t.question_text}</p>
                        <p className="border-l-2 border-[#5FD6A8]/60 pl-2 text-[#D4D0DC]">
                          {t.answer_text || '(No spoken answer)'}
                        </p>
                        <p className="text-[10px] text-[#A8A4B3] tabular-nums">
                          {t.speech_metrics?.word_count || 0} words · {t.speech_metrics?.filler_count || 0} fillers ·
                          eye {t.vision_metrics?.eye_contact_ratio != null ? `${Math.round(t.vision_metrics.eye_contact_ratio * 100)}%` : 'n/a'}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="dark-card max-h-[340px] space-y-2 overflow-y-auto p-4">
                    <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.08em] text-[#A8A4B3]">
                      <Activity size={13} className="text-[#5FD6A8]" /> Detection &amp; Proctoring Log (
                      {selected.detection_log?.length || 0})
                    </p>
                    {(selected.detection_log || []).length === 0 ? (
                      <p className="text-[12px] text-[#A8A4B3]">No events recorded for this session.</p>
                    ) : (
                      selected.detection_log.map((ev, idx) => {
                        const isViolation = ['f11_violation', 'fullscreen_exit', 'tab_hidden', 'window_blur', 'copy_blocked', 'paste_blocked', 'shortcut_blocked'].includes(ev.type);
                        return (
                          <div
                            key={idx}
                            className={`flex items-start justify-between gap-2 rounded-[8px] px-3 py-2 text-[11px] ${
                              isViolation ? 'border border-rose-400/20 bg-rose-950/25' : 'bg-[#0b0b0e]'
                            }`}
                          >
                            <span className={isViolation ? 'text-rose-200' : 'text-white/90'}>{ev.detail}</span>
                            <span className="shrink-0 tabular-nums text-[#CBA6E8]">
                              {fmtTime(ev.time_sec)}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
