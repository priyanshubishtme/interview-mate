import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Trash2, TrendingUp, User } from 'lucide-react';
import {
  clearProfileMemory,
  getProgressSummary,
  getTopWeakKeywords,
  loadProfile,
  saveProfile,
} from '../lib/profile';

/**
 * Clean Candidate Profile & Personal Progress page.
 * Intentionally separated from API key configuration (which lives inside Research).
 */
export default function ProfilePage({ onNavigate, onStatusChange }) {
  const [profile, setProfile] = useState(() => loadProfile());
  const [nameDraft, setNameDraft] = useState(() => loadProfile().display_name || '');
  const [roleDraft, setRoleDraft] = useState(() => loadProfile().target_role || 'Full-Stack Engineer');
  const [goalDraft, setGoalDraft] = useState(() => loadProfile().goals || '');
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    onStatusChange?.('ready');
  }, [onStatusChange]);

  const handleSave = (e) => {
    e.preventDefault();
    const next = saveProfile({
      display_name: nameDraft.trim(),
      target_role: roleDraft.trim() || 'Full-Stack Engineer',
      goals: goalDraft.trim(),
    });
    setProfile(next);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2400);
  };

  const handleReset = () => {
    const empty = clearProfileMemory();
    setProfile(empty);
    setNameDraft('');
    setRoleDraft('Full-Stack Engineer');
    setGoalDraft('');
  };

  const progress = getProgressSummary(profile);
  const weakKeywords = getTopWeakKeywords(profile, 10);
  const scored = (profile.sessions || []).filter((s) => typeof s.overall === 'number').slice(-10);

  return (
    <main className="qt-page overflow-x-clip px-5 pb-24 pt-28">
      <div className="film-grain pointer-events-none fixed inset-0" />
      <div className="relative z-10 mx-auto max-w-5xl space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="qt-chip">
              <User size={12} className="text-[#CBA6E8]" aria-hidden="true" />
              Local Candidate Profile · No Login Required
            </span>
            <h1 className="qt-display mt-3">
              <span className="text-white">{profile.display_name || 'Candidate profile'}.</span>{' '}
              <span className="text-[#A8A4B3]">Track growth privately.</span>
            </h1>
            <p className="qt-body mt-2 max-w-[60ch]">
              Set your target role and focus goal, check your Start → Now score trend, and review recurring concepts to sharpen. Stored strictly in your browser.
            </p>
          </div>
          <button type="button" onClick={() => onNavigate('setup')} className="qt-btn-primary">
            Start mock <ArrowRight size={15} />
          </button>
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
              <p className={`qt-caption mt-1 ${progress.delta >= 0 ? 'text-[#5FD6A8]' : 'text-[#FF8A9B]'}`}>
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
          {/* Edit Profile Preferences */}
          <form onSubmit={handleSave} className="qt-panel space-y-5 p-6 sm:p-7">
            <h2 className="qt-h2">Goals &amp; preferences</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-name" className="qt-caption block">Display name</label>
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
                <label htmlFor="prof-role" className="qt-caption block">Default target role</label>
                <input
                  id="prof-role"
                  type="text"
                  value={roleDraft}
                  onChange={(e) => setRoleDraft(e.target.value)}
                  placeholder="Full-Stack Engineer"
                  className="qt-input mt-1.5"
                />
              </div>
            </div>
            <div>
              <label htmlFor="prof-goal" className="qt-caption block">Current focus goal</label>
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
                <button type="submit" className="qt-btn-primary">Save Profile</button>
                {savedToast && (
                  <span className="qt-caption inline-flex items-center gap-1 text-[#5FD6A8]">
                    <CheckCircle2 size={14} /> Saved!
                  </span>
                )}
              </div>
              <button type="button" onClick={handleReset} className="qt-btn-secondary text-[var(--status-danger)]">
                <Trash2 size={14} /> Reset Local Profile
              </button>
            </div>
          </form>

          {/* Study Watchlist + Mini Progress Bars */}
          <div className="space-y-6">
            <div className="qt-panel p-6">
              <h2 className="qt-h2 inline-flex items-center gap-2">
                <TrendingUp size={17} className="text-[#5FD6A8]" aria-hidden="true" />
                Recent scores
              </h2>
              {scored.length === 0 ? (
                <p className="qt-caption mt-3">Finish a scored interview to visualize your progress bars here.</p>
              ) : (
                <div className="mt-4 flex h-24 items-end gap-2">
                  {scored.map((s, i) => (
                    <div key={s.session_id || i} className="flex flex-1 flex-col items-center gap-1">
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
                <p className="qt-caption">No recurring missed keywords yet — they appear automatically after scored interviews.</p>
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
                Looking for API keys? Configure Gemini, Groq, or OpenRouter keys inside the <button type="button" onClick={() => onNavigate('research')} className="underline underline-offset-4 hover:text-white">Research</button> page.
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
