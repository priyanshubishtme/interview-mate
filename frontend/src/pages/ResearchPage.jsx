import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { checkHealth } from '../lib/api';
import {
  clearProfileMemory,
  getProgressSummary,
  getTopWeakKeywords,
  loadProfile,
  saveProfile,
} from '../lib/profile';

const RESEARCH_PAPERS = [
  {
    id: 'mach-2013',
    num: '01',
    authors: 'Hoque, M. E. et al. (2013) · MIT Media Lab',
    title: 'MACH: My Automated Conversation coacH',
    venue: 'ACM UbiComp ’13, pp. 697–706',
    doi: 'https://doi.org/10.1145/2493432.2493502',
    summary:
      'In a study of 90 undergraduates, practicing with a 3D virtual interviewer plus post-session visual analytics (smiling, pace, fillers, head gestures) improved expert-rated interview performance.',
    application: 'Drives the 3D interviewer, local audio/video tracking, and post-session debrief.',
  },
  {
    id: 'roediger-2006',
    num: '02',
    authors: 'Roediger, H. L., & Karpicke, J. D. (2006)',
    title: 'Test-Enhanced Learning: Taking Memory Tests Improves Long-Term Retention',
    venue: 'Psychological Science, 17(3), 249–255',
    doi: 'https://doi.org/10.1111/j.1467-9280.2006.01693.x',
    summary:
      'Actively retrieving knowledge from memory without notes produces stronger retention than passive re-reading, countering the illusion of competence.',
    application: 'Keeps live mock questions unspoiled while Questions serves as a separate prep sheet.',
  },
  {
    id: 'ericsson-1993',
    num: '03',
    authors: 'Ericsson, K. A., Krampe, R. T., & Tesch-Römer, C. (1993)',
    title: 'The Role of Deliberate Practice in the Acquisition of Expert Performance',
    venue: 'Psychological Review, 100(3), 363–406',
    doi: 'https://doi.org/10.1037/0033-295X.100.3.363',
    summary:
      'Improvement requires goal-directed repetition paired with immediate diagnostic feedback and targeted correction of weak sub-skills.',
    application: 'Powers zero-base concept auditing and local coaching memory across sessions.',
  },
  {
    id: 'mccarthy-2004',
    num: '04',
    authors: 'McCarthy, J. M., & Goffin, R. D. (2004)',
    title: 'Measuring Job Interview Anxiety: Beyond Weak Knees and Sweaty Palms',
    venue: 'Personnel Psychology, 57(3), 607–637',
    doi: 'https://doi.org/10.1111/j.1744-6570.2004.00002.x',
    summary:
      'Interview anxiety spans communication, appearance, social, performance, and behavioral dimensions and reduces verbal fluency under evaluation.',
    application: 'Supports keeping video strictly local and framing scores as calm practice signals.',
  },
  {
    id: 'bandura-1977',
    num: '05',
    authors: 'Bandura, A. (1977)',
    title: 'Self-Efficacy: Toward a Unifying Theory of Behavioral Change',
    venue: 'Psychological Review, 84(2), 191–215',
    doi: 'https://doi.org/10.1037/0033-295X.84.2.191',
    summary:
      'Mastery experiences — successfully navigating realistic challenges — are the strongest source of confidence when real stakes arrive.',
    application: 'Guides progressive practice (Junior → Senior, 5m → 20m) tracked in History.',
  },
];

const API_KEYS_TABLE = [
  {
    env: 'GEMINI_API_KEY',
    req: 'Recommended (free)',
    role: 'Resume-grounded questions, natural follow-ups, semantic grading & fallback STT.',
    source: 'aistudio.google.com/apikey',
  },
  {
    env: 'GROQ_API_KEY',
    req: 'Optional backup',
    role: 'Backup LLM (Llama 3.3) & Whisper transcription if Gemini hits rate limits.',
    source: 'console.groq.com/keys',
  },
  {
    env: 'OPENROUTER_API_KEY',
    req: 'Optional backup',
    role: 'Tertiary fallback routing to free-tier community models.',
    source: 'openrouter.ai/keys',
  },
  {
    env: 'Edge TTS · MediaPipe · IndexedDB',
    req: 'No key needed',
    role: '6 neural voices, webcam gaze/posture analysis, PDF/DOCX parsing & WebM vault.',
    source: 'Built in',
  },
];

export default function ResearchPage({ onNavigate, onStatusChange }) {
  const [profile, setProfile] = useState(() => loadProfile());
  const [nameDraft, setNameDraft] = useState(() => loadProfile().display_name || '');
  const [roleDraft, setRoleDraft] = useState(() => loadProfile().target_role || 'Full-Stack Engineer');
  const [goalDraft, setGoalDraft] = useState(() => loadProfile().goals || '');
  const [savedToast, setSavedToast] = useState(false);

  const [health, setHealth] = useState(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const pingBackend = async () => {
    setCheckingHealth(true);
    try {
      const h = await checkHealth();
      setHealth({ ok: true, ...h });
    } catch (err) {
      setHealth({ ok: false, error: err.message || 'Backend unreachable' });
    } finally {
      setCheckingHealth(false);
    }
  };

  useEffect(() => {
    onStatusChange?.('ready');
    pingBackend();
  }, [onStatusChange]);

  const handleSaveProfile = (e) => {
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

  const handleResetMemory = () => {
    const empty = clearProfileMemory();
    setProfile(empty);
    setNameDraft('');
    setRoleDraft('Full-Stack Engineer');
    setGoalDraft('');
  };

  const weakKeywords = getTopWeakKeywords(profile, 8);
  const progress = getProgressSummary(profile);

  return (
    <main className="qt-page overflow-x-clip px-5 pb-24 pt-28">
      <div className="film-grain pointer-events-none fixed inset-0" />
      <article className="relative z-10 mx-auto max-w-6xl space-y-12">
        {/* Two-tone homepage-cohesive header */}
        <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="qt-chip">
              <BookOpen size={12} className="text-[var(--data-secondary)]" aria-hidden="true" />
              Evidence · Coaching Memory · API Keys
            </span>
            <h1 className="qt-display mt-3">
              <span className="text-white">Backed by research.</span>{' '}
              <span className="text-[#A8A4B3]">Built transparently.</span>
            </h1>
            <p className="qt-body mt-3 max-w-[62ch]">
              Five peer-reviewed studies shape how InterviewMate trains recall, calm delivery, and feedback — paired with private local coaching memory and plain-English API setup.
            </p>
          </div>
          <nav className="flex flex-wrap gap-5 text-[0.875rem] text-[var(--text-muted)]" aria-label="Page sections">
            {[
              ['#evidence-papers', 'Papers'],
              ['#ai-memory', 'Coaching memory'],
              ['#api-key-guide', 'API keys'],
            ].map(([href, label]) => (
              <a key={href} href={href} className="underline underline-offset-4 hover:text-white">
                {label}
              </a>
            ))}
          </nav>
        </header>

        {/* Balanced 2x3 Grid (5 studies + Honest Limitations companion card) */}
        <section id="evidence-papers" className="scroll-mt-24">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="qt-h2">Peer-reviewed foundations</h2>
            <span className="qt-caption">5 studies · direct DOI links</span>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {RESEARCH_PAPERS.map((paper) => (
              <article key={paper.id} className="qt-panel flex flex-col justify-between gap-4 p-6">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-mono text-[0.75rem] text-[var(--data-secondary)]">{paper.num}</span>
                    <a
                      href={paper.doi}
                      target="_blank"
                      rel="noreferrer"
                      className="qt-caption inline-flex items-center gap-1 text-[var(--status-success)] underline underline-offset-4 hover:text-white"
                    >
                      DOI <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  </div>
                  <h3 className="mt-2.5 text-[1.0625rem] font-medium leading-[1.35] text-white">
                    {paper.title}
                  </h3>
                  <p className="qt-caption mt-1">{paper.authors} · <span className="italic">{paper.venue}</span></p>
                  <p className="qt-body mt-3">{paper.summary}</p>
                </div>
                <p className="qt-caption border-t border-[var(--border-subtle)] pt-3 text-white">
                  In InterviewMate: <span className="text-[var(--text-secondary)]">{paper.application}</span>
                </p>
              </article>
            ))}

            {/* 6th Balanced Slot: Honest Limitations */}
            <article className="qt-panel flex flex-col justify-between gap-5 p-6">
              <div>
                <span className="font-mono text-[0.75rem] text-[var(--status-warning)]">LIMITATIONS</span>
                <h3 className="mt-2.5 text-[1.0625rem] font-medium text-white">
                  What this tool does — and does not — claim
                </h3>
                <ul className="mt-3 space-y-2.5">
                  <li className="qt-body">Measures observable practice signals only (pace, fillers, pauses, framing, concept coverage).</li>
                  <li className="qt-body">Low-stakes repetition reduces anxiety and sharpens spoken recall under pressure.</li>
                  <li className="qt-body">Never guarantees a job offer or judges emotion, honesty, intelligence, or personality.</li>
                </ul>
              </div>
              <button type="button" onClick={() => onNavigate('setup')} className="qt-btn-primary self-start">
                Start a practice session
              </button>
            </article>
          </div>
        </section>

        {/* Side-by-side: Personal Coaching Memory + API Key Live Check */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div id="ai-memory" className="qt-panel scroll-mt-24 space-y-5 p-6 sm:p-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="qt-h2">Personal coaching memory</h2>
              <span className="qt-caption">Local only · no login</span>
            </div>

            <dl className="grid grid-cols-3 gap-3 border-y border-[var(--border-subtle)] py-4">
              <div>
                <dt className="qt-caption">Start → Now</dt>
                <dd className="mt-1 text-[1.125rem] font-medium tabular-nums text-white">
                  {progress.first ? `${progress.first.overall} → ${progress.latest.overall}` : '—'}
                </dd>
              </div>
              <div>
                <dt className="qt-caption">Sessions</dt>
                <dd className="mt-1 text-[1.125rem] font-medium tabular-nums text-white">{progress.sessionCount}</dd>
              </div>
              <div>
                <dt className="qt-caption">Best</dt>
                <dd className="mt-1 text-[1.125rem] font-medium tabular-nums text-white">
                  {progress.best !== null ? `${progress.best}/100` : '—'}
                </dd>
              </div>
            </dl>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="profile-name" className="qt-caption block">Your name</label>
                  <input id="profile-name" type="text" value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} placeholder="e.g. Priyanshu" className="qt-input mt-1.5" />
                </div>
                <div>
                  <label htmlFor="profile-role" className="qt-caption block">Target role</label>
                  <input id="profile-role" type="text" value={roleDraft} onChange={(e) => setRoleDraft(e.target.value)} placeholder="Full-Stack Engineer" className="qt-input mt-1.5" />
                </div>
              </div>
              <div>
                <label htmlFor="profile-goal" className="qt-caption block">Coaching goal (added to AI prompts)</label>
                <input id="profile-goal" type="text" value={goalDraft} onChange={(e) => setGoalDraft(e.target.value)} placeholder="e.g. Slow down and explain trade-offs clearly" className="qt-input mt-1.5" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-3">
                  <button type="submit" className="qt-btn-primary">Save AI Memory Profile</button>
                  {savedToast && (
                    <span className="qt-caption inline-flex items-center gap-1 text-[var(--status-success)]">
                      <CheckCircle2 size={14} aria-hidden="true" /> Saved locally!
                    </span>
                  )}
                </div>
                <button type="button" onClick={handleResetMemory} className="qt-btn-secondary">Reset</button>
              </div>
            </form>

            {(weakKeywords.length > 0 || profile.last_focus_note) && (
              <p className="qt-caption border-t border-[var(--border-subtle)] pt-3">
                {weakKeywords.length > 0 && `Watchlist: ${weakKeywords.map((w) => `${w.keyword} (×${w.count})`).join(', ')}. `}
                {profile.last_focus_note}
              </p>
            )}
          </div>

          <div id="api-key-guide" className="qt-panel scroll-mt-24 flex flex-col justify-between gap-5 p-6 sm:p-7">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="qt-h2">API keys &amp; backend status</h2>
                <button type="button" onClick={pingBackend} disabled={checkingHealth} className="qt-btn-secondary min-h-[40px]">
                  <RefreshCw size={14} className={checkingHealth ? 'animate-spin' : ''} aria-hidden="true" />
                  Check Live Key Status
                </button>
              </div>

              <p className="qt-body">
                Keys stay strictly inside <code className="text-white">backend/.env</code> (or Render env vars) — never in frontend JS or GitHub.
              </p>

              {health && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-black/30 p-4">
                  {!health.ok ? (
                    <p className="qt-caption flex items-center gap-2 text-[var(--status-danger)]">
                      <AlertTriangle size={15} aria-hidden="true" />
                      Backend unreachable ({health.error}). Start FastAPI on port 8000.
                    </p>
                  ) : health.llm_providers?.length > 0 ? (
                    <p className="qt-caption flex items-center gap-2 text-[var(--status-success)]">
                      <CheckCircle2 size={15} aria-hidden="true" />
                      Live AI Active — {health.llm_providers.join(', ')} ({health.latencyMs} ms)
                    </p>
                  ) : (
                    <p className="qt-caption flex items-center gap-2 text-[var(--status-warning)]">
                      <AlertTriangle size={15} aria-hidden="true" />
                      Offline Fallback Mode Active (No API Key Detected) · {health.latencyMs} ms. Neural voices &amp; local scoring still run.
                    </p>
                  )}
                </div>
              )}

              <ol className="qt-caption list-decimal space-y-2 pl-5 text-[var(--text-secondary)]">
                <li>Create a free key at aistudio.google.com/apikey.</li>
                <li>Copy <code className="text-white">backend/.env.example</code> to <code className="text-white">backend/.env</code>.</li>
                <li>Add <code className="text-white">GEMINI_API_KEY=your_key</code> and restart uvicorn.</li>
                <li>Click Check Live Key Status above to verify green Live AI status.</li>
              </ol>
            </div>

            <div className="overflow-x-auto border-t border-[var(--border-subtle)] pt-4">
              <table className="w-full min-w-[420px] border-collapse text-left text-[0.8125rem]">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-1.5 pr-3 font-medium">Key / Service</th>
                    <th className="py-1.5 pr-3 font-medium">Need</th>
                    <th className="py-1.5 font-medium">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                  {API_KEYS_TABLE.map((row) => (
                    <tr key={row.env}>
                      <td className="py-2 pr-3 font-mono text-white">{row.env}</td>
                      <td className="py-2 pr-3">{row.req}</td>
                      <td className="py-2 text-[var(--status-success)]">{row.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </article>
    </main>
  );
}
