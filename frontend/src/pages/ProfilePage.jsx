import Account from '../components/Account';
import { accountKey } from '../lib/account';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Download, Trash2, TrendingUp, Upload } from 'lucide-react';
import {
  clearProfileMemory,
  getProgressSummary,
  getTopWeakKeywords,
  loadProfile,
  saveProfile,
} from '../lib/profile';
import { downloadJson, loadReports } from '../lib/storage';

const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function initialsOf(name) {
  const clean = (name || '').trim();
  if (!clean) return 'IM';
  return clean
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

/**
 * Local-First Candidate Account, Goals, Backup/Restore & Session History.
 * Intentionally separated from API key management (which lives inside Research).
 */
export default function ProfilePage({ onAccountChange, onNavigate, onOpenReport, onStatusChange }) {
  const [profile, setProfile] = useState(() => loadProfile());
  const [reports, setReports] = useState(() => loadReports());
  const [nameDraft, setNameDraft] = useState(() => loadProfile().display_name || '');
  const [emailDraft, setEmailDraft] = useState(() => loadProfile().email || '');
  const [roleDraft, setRoleDraft] = useState(
    () => loadProfile().target_role || 'Full-Stack Engineer',
  );
  const [companyDraft, setCompanyDraft] = useState(() => loadProfile().target_company || '');
  const [goalDraft, setGoalDraft] = useState(() => loadProfile().goals || '');
  const [savedToast, setSavedToast] = useState('');
  const importRef = useRef(null);

  useEffect(() => {
    onStatusChange?.('ready');
    setReports(loadReports());
  }, [onStatusChange]);

  const handleSave = (e) => {
    e.preventDefault();
    const next = saveProfile({
      display_name: nameDraft.trim(),
      email: emailDraft.trim(),
      target_role: roleDraft.trim() || 'Full-Stack Engineer',
      target_company: companyDraft.trim(),
      goals: goalDraft.trim(),
    });
    setProfile(next);
    setSavedToast('Account saved locally.');
    setTimeout(() => setSavedToast(''), 2400);
  };

  const handleExportBackup = () => {
    downloadJson(
      {
        version: 1,
        exported_at: new Date().toISOString(),
        profile: loadProfile(),
        reports: loadReports(),
      },
      `interviewmate-backup-${new Date().toISOString().slice(0, 10)}.json`,
    );
    setSavedToast('Backup downloaded.');
    setTimeout(() => setSavedToast(''), 2400);
  };

  const handleImportBackup = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed.profile && typeof parsed.profile === 'object') {
        const next = saveProfile(parsed.profile);
        setProfile(next);
        setNameDraft(next.display_name || '');
        setEmailDraft(next.email || '');
        setRoleDraft(next.target_role || 'Full-Stack Engineer');
        setCompanyDraft(next.target_company || '');
        setGoalDraft(next.goals || '');
      }
      if (Array.isArray(parsed.reports)) {
        localStorage.setItem(
          accountKey('interviewmate_reports_v1'),
          JSON.stringify(parsed.reports.slice(0, 15)),
        );
        setReports(loadReports());
      }
      setSavedToast('Account backup restored!');
      setTimeout(() => setSavedToast(''), 2600);
    } catch {
      setSavedToast('Invalid backup JSON file.');
      setTimeout(() => setSavedToast(''), 2600);
    } finally {
      e.target.value = '';
    }
  };

  const handleReset = () => {
    const empty = clearProfileMemory();
    setProfile(empty);
    setNameDraft('');
    setEmailDraft('');
    setRoleDraft('Full-Stack Engineer');
    setCompanyDraft('');
    setGoalDraft('');
    setSavedToast('Local profile cleared.');
    setTimeout(() => setSavedToast(''), 2400);
  };

  const progress = getProgressSummary(profile);
  const weakKeywords = getTopWeakKeywords(profile, 10);
  const scored = (profile.sessions || []).filter((s) => typeof s.overall === 'number').slice(-10);

  return (
    <main className="qt-page overflow-x-clip px-5 pb-24 pt-28">
      <div className="film-grain pointer-events-none fixed inset-0" />
      <div className="relative z-10 mx-auto max-w-5xl space-y-8">
        <Account onChange={onAccountChange} />
        <header className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#CBA6E8]/35 bg-[#CBA6E8]/15 text-[1.35rem] font-semibold text-white">
              {initialsOf(profile.display_name || nameDraft)}
            </div>
            <div>
              <span className="qt-caption uppercase tracking-[0.12em] text-[#5FD6A8]">
                Local Account · Zero Cloud Tracking
              </span>
              <h1 className="qt-display mt-0.5">
                <span className="text-white">{profile.display_name || 'Candidate account'}.</span>{' '}
                <span className="text-[#A8A4B3]">Track growth privately.</span>
              </h1>
              <p className="qt-caption mt-1">
                {profile.target_role || 'Full-Stack Engineer'}
                {profile.target_company ? ` · Targeting ${profile.target_company}` : ''}
                {profile.email ? ` · ${profile.email}` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <input
              ref={importRef}
              type="file"
              accept=".json"
              onChange={handleImportBackup}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="qt-btn-secondary min-h-[40px]"
            >
              <Upload size={14} /> Import
            </button>
            <button
              type="button"
              onClick={handleExportBackup}
              className="qt-btn-secondary min-h-[40px]"
            >
              <Download size={14} /> Backup
            </button>
            <button
              type="button"
              onClick={() => onNavigate('setup')}
              className="qt-btn-primary min-h-[40px]"
            >
              Start mock <ArrowRight size={15} />
            </button>
          </div>
        </header>

        {/* Stats Row */}
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="qt-panel p-5">
            <p className="qt-caption">Sessions Completed</p>
            <p className="mt-1.5 text-[2rem] font-medium leading-none tabular-nums text-white">
              {progress.sessionCount}
            </p>
          </div>
          <div className="qt-panel p-5">
            <p className="qt-caption">Start → Latest</p>
            <p className="mt-1.5 text-[2rem] font-medium leading-none tabular-nums text-white">
              {progress.first ? `${progress.first.overall} → ${progress.latest.overall}` : '—'}
            </p>
            {progress.delta !== null && scored.length >= 2 && (
              <p
                className={`qt-caption mt-1 ${progress.delta >= 0 ? 'text-[#5FD6A8]' : 'text-[#FF8A9B]'}`}
              >
                {progress.delta >= 0 ? '+' : ''}
                {progress.delta} pts change
              </p>
            )}
          </div>
          <div className="qt-panel p-5">
            <p className="qt-caption">Personal Best</p>
            <p className="mt-1.5 text-[2rem] font-medium leading-none tabular-nums text-[#E1F534]">
              {progress.best !== null ? `${progress.best}/100` : '—'}
            </p>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          {/* Edit Account Preferences */}
          <form onSubmit={handleSave} className="qt-panel space-y-5 p-6 sm:p-7">
            <h2 className="qt-h2">Account &amp; target goals</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-name" className="qt-caption block">
                  Display name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="e.g. Priyanshu"
                  className="qt-input mt-1.5"
                />
              </div>
              <div>
                <label htmlFor="prof-email" className="qt-caption block">
                  Email (optional, local only)
                </label>
                <input
                  id="prof-email"
                  type="email"
                  value={emailDraft}
                  onChange={(e) => setEmailDraft(e.target.value)}
                  placeholder="you@example.com"
                  className="qt-input mt-1.5"
                />
              </div>
              <div>
                <label htmlFor="prof-role" className="qt-caption block">
                  Default target role
                </label>
                <input
                  id="prof-role"
                  type="text"
                  value={roleDraft}
                  onChange={(e) => setRoleDraft(e.target.value)}
                  placeholder="Full-Stack Engineer"
                  className="qt-input mt-1.5"
                />
              </div>
              <div>
                <label htmlFor="prof-company" className="qt-caption block">
                  Target company (optional)
                </label>
                <input
                  id="prof-company"
                  type="text"
                  value={companyDraft}
                  onChange={(e) => setCompanyDraft(e.target.value)}
                  placeholder="e.g. Google, Atlassian"
                  className="qt-input mt-1.5"
                />
              </div>
            </div>
            <div>
              <label htmlFor="prof-goal" className="qt-caption block">
                Current focus goal
              </label>
              <input
                id="prof-goal"
                type="text"
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                placeholder="e.g. Slow down to 140 WPM and quantify project impact"
                className="qt-input mt-1.5"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
              <div className="flex items-center gap-3">
                <button type="submit" className="qt-btn-primary">
                  Save Account
                </button>
                {savedToast && (
                  <span className="qt-caption inline-flex items-center gap-1 text-[#5FD6A8]">
                    <CheckCircle2 size={14} /> {savedToast}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="qt-btn-secondary text-[var(--status-danger)]"
              >
                <Trash2 size={14} /> Reset
              </button>
            </div>
          </form>

          {/* Mini Progress Bars + Study Watchlist */}
          <div className="space-y-6">
            <div className="qt-panel p-6">
              <h2 className="qt-h2 inline-flex items-center gap-2">
                <TrendingUp size={17} className="text-[#5FD6A8]" aria-hidden="true" />
                Recent scores
              </h2>
              {scored.length === 0 ? (
                <p className="qt-caption mt-3">
                  Finish a scored interview to visualize your progress bars here.
                </p>
              ) : (
                <div className="mt-4 flex h-24 items-end gap-2">
                  {scored.map((s, i) => (
                    <div
                      key={s.session_id || i}
                      className="flex flex-1 flex-col items-center gap-1"
                    >
                      <span className="text-[10px] tabular-nums text-[#C8C6D2]">{s.overall}</span>
                      <div
                        className="w-full rounded-t-[4px]"
                        style={{
                          height: `${Math.max(8, (s.overall / 100) * 68)}px`,
                          backgroundColor: i === scored.length - 1 ? '#E1F534' : '#CBA6E8',
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="qt-panel space-y-3 p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="qt-h2">Concepts to review</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('questions')}
                  className="qt-caption underline underline-offset-4 hover:text-white"
                >
                  Open Prep Sheet
                </button>
              </div>
              {weakKeywords.length === 0 ? (
                <p className="qt-caption">
                  No recurring missed keywords yet — they appear automatically after scored
                  interviews.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {weakKeywords.map((w) => (
                    <span
                      key={w.keyword}
                      className="rounded-lg border border-white/12 bg-black/35 px-2.5 py-1 text-[12px] text-[#D4D0DE]"
                    >
                      {w.keyword} <span className="text-[#CBA6E8]">×{w.count}</span>
                    </span>
                  ))}
                </div>
              )}
              <p className="qt-caption border-t border-[var(--border-subtle)] pt-3">
                Looking for API keys? Configure Gemini, Groq, or OpenRouter keys inside the{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('research')}
                  className="underline underline-offset-4 hover:text-white"
                >
                  Research
                </button>{' '}
                page.
              </p>
            </div>
          </div>
        </div>

        {/* Saved Reports Table inside Account */}
        <section className="qt-panel p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="qt-h2">Saved interview reports</h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="qt-caption underline underline-offset-4 hover:text-white"
            >
              Open Local Video Vault
            </button>
          </div>
          {reports.length === 0 ? (
            <p className="qt-caption">
              No reports stored yet. Complete your first mock interview to see results here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-left text-[0.9rem]">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[0.75rem] text-[var(--text-muted)]">
                    <th className="py-2 pr-3 font-medium">Role</th>
                    <th className="py-2 pr-3 font-medium">Level</th>
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 pr-3 font-medium">Score</th>
                    <th className="py-2 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                  {reports.map((rep) => (
                    <tr key={rep.session_id}>
                      <td className="py-2.5 pr-3 text-white">{rep.role || 'Mock Interview'}</td>
                      <td className="py-2.5 pr-3 capitalize">{rep.difficulty || 'mid'}</td>
                      <td className="py-2.5 pr-3">
                        {rep.saved_at ? dateFmt.format(new Date(rep.saved_at)) : 'Recent'}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-white">
                        {rep.overall_score ?? '—'}/100
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenReport?.(rep)}
                          className="text-[0.85rem] text-[#E1F534] underline underline-offset-4 hover:text-white"
                        >
                          View Report
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
