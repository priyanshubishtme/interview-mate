import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, RefreshCw } from 'lucide-react';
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
    authors: 'Hoque, M. E., Courgeon, M., Martin, J.-C., Mutlu, B., & Picard, R. W. (2013)',
    title: 'MACH: My Automated Conversation coacH',
    venue: 'ACM UbiComp ’13, pp. 697–706 (MIT Media Lab)',
    doi: 'https://doi.org/10.1145/2493432.2493502',
    summary:
      'In a controlled study of 90 undergraduates, practicing with a 3D virtual interviewer plus post-session feedback on smiling, pace, filler words, and head gestures improved expert-rated interview performance relative to controls.',
    application:
      'Informs the 3D interviewer, browser-local audio/video tracking, and post-session coaching debrief.',
  },
  {
    id: 'roediger-2006',
    num: '02',
    authors: 'Roediger, H. L., & Karpicke, J. D. (2006)',
    title: 'Test-Enhanced Learning: Taking Memory Tests Improves Long-Term Retention',
    venue: 'Psychological Science, 17(3), 249–255',
    doi: 'https://doi.org/10.1111/j.1467-9280.2006.01693.x',
    summary:
      'Actively retrieving knowledge from memory without notes yields stronger long-term retention than passive re-reading, countering the illusion of competence.',
    application:
      'Explains why live mock interviews keep questions unspoiled until the call begins, while Questions serves as a separate study sheet.',
  },
  {
    id: 'ericsson-1993',
    num: '03',
    authors: 'Ericsson, K. A., Krampe, R. T., & Tesch-Römer, C. (1993)',
    title: 'The Role of Deliberate Practice in the Acquisition of Expert Performance',
    venue: 'Psychological Review, 100(3), 363–406',
    doi: 'https://doi.org/10.1037/0033-295X.100.3.363',
    summary:
      'Improvement requires goal-directed repetition paired with immediate diagnostic feedback and focused practice on weak sub-skills rather than unstructured repetition.',
    application:
      'Drives zero-base concept auditing (highlighting exact missed concepts) and session-to-session coaching memory.',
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
    application:
      'Supports keeping video strictly local on your device and presenting feedback as calm, observable practice signals.',
  },
  {
    id: 'bandura-1977',
    num: '05',
    authors: 'Bandura, A. (1977)',
    title: 'Self-Efficacy: Toward a Unifying Theory of Behavioral Change',
    venue: 'Psychological Review, 84(2), 191–215',
    doi: 'https://doi.org/10.1037/0033-295X.84.2.191',
    summary:
      'Mastery experiences — successfully completing realistic challenges — are the strongest source of confidence when real stakes arrive.',
    application:
      'Guides progressive sessions (Junior → Senior, 5m → 20m) plotted from your starting score to latest session in History.',
  },
];

const API_KEYS_TABLE = [
  {
    env: 'GEMINI_API_KEY',
    req: 'Recommended (free)',
    role: 'Resume-grounded questions, natural follow-ups, semantic grading, and fallback audio transcription.',
    source: 'aistudio.google.com/apikey',
  },
  {
    env: 'GROQ_API_KEY',
    req: 'Optional backup',
    role: 'Automatic backup LLM (Llama 3.3) and Whisper transcription if Gemini reaches free-tier limits.',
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
    req: 'No key required',
    role: 'All 6 neural voices, webcam face/gaze/posture tracking, PDF/DOCX parsing, and local WebM recording.',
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
    <main className="qt-page px-6 pb-24 pt-28">
      <article className="mx-auto max-w-4xl">
        {/* Wayfinding & Opening */}
        <header className="border-b border-[var(--border-subtle)] pb-8">
          <p className="qt-caption">Research · Evidence, local coaching memory &amp; API setup</p>
          <h1 className="qt-display mt-3">Why realistic mock interviews work</h1>
          <p className="qt-body mt-4 max-w-[65ch]">
            Every core design choice in InterviewMate — spoken free recall, private on-device video signals, zero-base grading, and local progress memory — rests on peer-reviewed research in automated coaching, memory retention, and interview anxiety.
          </p>

          <nav className="mt-6 flex flex-wrap gap-x-6 gap-y-2" aria-label="Page sections">
            {[
              ['#evidence-papers', 'Research papers'],
              ['#limitations', 'Limitations'],
              ['#ai-memory', 'Coaching memory'],
              ['#api-key-guide', 'API keys'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="qt-caption inline-flex min-h-[36px] items-center underline underline-offset-4 hover:text-[var(--text-primary)]"
              >
                {label}
              </a>
            ))}
          </nav>
        </header>

        {/* Section 1: Peer-Reviewed Bibliography */}
        <section id="evidence-papers" className="scroll-mt-24 border-b border-[var(--border-subtle)] py-10">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="qt-h2">Peer-reviewed foundations</h2>
            <span className="qt-caption">5 cited studies · verified DOIs</span>
          </div>

          <ol className="space-y-4">
            {RESEARCH_PAPERS.map((paper) => (
              <li key={paper.id} className="qt-panel p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h3 className="max-w-[60ch] text-[1.0625rem] font-medium leading-[1.35] text-[var(--text-primary)]">
                    <span className="mr-2 font-mono text-[0.75rem] text-[var(--text-muted)]">{paper.num}</span>
                    {paper.title}
                  </h3>
                  <a
                    href={paper.doi}
                    target="_blank"
                    rel="noreferrer"
                    className="qt-caption inline-flex items-center gap-1 text-[var(--status-success)] underline underline-offset-4 hover:text-[var(--text-primary)]"
                  >
                    Read DOI <ExternalLink size={12} aria-hidden="true" />
                  </a>
                </div>
                <p className="qt-caption mt-1">
                  {paper.authors} · <span className="italic">{paper.venue}</span>
                </p>
                <p className="qt-body mt-3 max-w-[65ch]">{paper.summary}</p>
                <p className="qt-body mt-2 max-w-[65ch] text-[var(--text-primary)]">
                  In InterviewMate: <span className="text-[var(--text-secondary)]">{paper.application}</span>
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Section 2: Honest Limitations (§3 AI Uncertainty) */}
        <section id="limitations" className="scroll-mt-24 border-b border-[var(--border-subtle)] py-10">
          <h2 className="qt-h2">What the evidence does — and does not — claim</h2>
          <div className="mt-4 max-w-[65ch] space-y-3 border-l-2 border-[var(--border-strong)] pl-5">
            <p className="qt-body">
              Feedback is strictly based on observable practice signals: speaking pace, fillers, pauses, vocal steadiness, framing, gaze proxies, and expected technical concepts.
            </p>
            <p className="qt-body">
              It never guarantees a job offer, and it does not claim to judge emotion, honesty, intelligence, or personality.
            </p>
          </div>
          <button type="button" onClick={() => onNavigate('setup')} className="qt-btn-primary mt-6">
            Start a practice session
          </button>
        </section>

        {/* Section 3: Personal AI Coaching Memory */}
        <section id="ai-memory" className="scroll-mt-24 border-b border-[var(--border-subtle)] py-10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="qt-h2">Personal coaching memory</h2>
            <span className="qt-caption">Stored locally in browser localStorage · no login needed</span>
          </div>
          <p className="qt-body mt-3 max-w-[65ch]">
            Your past scores, weakest dimension, and recurring missed concepts stay on your device and quietly inform your next mock interview so coaching adapts over time.
          </p>

          <div className="qt-panel mt-6 p-6 sm:p-7">
            <dl className="mb-6 flex flex-wrap gap-x-10 gap-y-4 border-b border-[var(--border-subtle)] pb-5">
              <div>
                <dt className="qt-caption">Starting → Latest</dt>
                <dd className="mt-1 text-[1.25rem] font-medium tabular-nums text-[var(--text-primary)]">
                  {progress.first ? `${progress.first.overall} → ${progress.latest.overall}` : '—'}
                  {progress.delta !== null && progress.totalCount >= 2 && (
                    <span className={`ml-2 text-[0.75rem] ${progress.delta >= 0 ? 'text-[var(--status-success)]' : 'text-[var(--status-danger)]'}`}>
                      ({progress.delta >= 0 ? '+' : ''}
                      {progress.delta} pts)
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="qt-caption">Sessions remembered</dt>
                <dd className="mt-1 text-[1.25rem] font-medium tabular-nums text-[var(--text-primary)]">{progress.totalCount}</dd>
              </div>
              <div>
                <dt className="qt-caption">Best score</dt>
                <dd className="mt-1 text-[1.25rem] font-medium tabular-nums text-[var(--text-primary)]">
                  {progress.best !== null ? `${progress.best}/100` : '—'}
                </dd>
              </div>
            </dl>

            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="profile-name" className="qt-caption block">Your name (AI greets you)</label>
                  <input
                    id="profile-name"
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="e.g. Priyanshu"
                    className="qt-input mt-2"
                  />
                </div>
                <div>
                  <label htmlFor="profile-role" className="qt-caption block">Primary target role</label>
                  <input
                    id="profile-role"
                    type="text"
                    value={roleDraft}
                    onChange={(e) => setRoleDraft(e.target.value)}
                    placeholder="e.g. Full-Stack Engineer"
                    className="qt-input mt-2"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="profile-goal" className="qt-caption block">Personal coaching goal (included in future AI prompts)</label>
                <input
                  id="profile-goal"
                  type="text"
                  value={goalDraft}
                  onChange={(e) => setGoalDraft(e.target.value)}
                  placeholder="e.g. Slow down to 140 WPM and explain trade-offs clearly"
                  className="qt-input mt-2"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="flex items-center gap-3">
                  <button type="submit" className="qt-btn-primary">
                    Save AI Memory Profile
                  </button>
                  {savedToast && (
                    <span className="qt-caption flex items-center gap-1 text-[var(--status-success)]">
                      <CheckCircle2 size={14} aria-hidden="true" /> Saved locally!
                    </span>
                  )}
                </div>
                <button type="button" onClick={handleResetMemory} className="qt-btn-secondary">
                  Reset memory
                </button>
              </div>
            </form>

            {(weakKeywords.length > 0 || profile.last_focus_note) && (
              <div className="mt-6 space-y-2 border-t border-[var(--border-subtle)] pt-5">
                {weakKeywords.length > 0 && (
                  <p className="qt-caption">
                    Recurring missed concepts: <span className="text-[var(--text-secondary)]">{weakKeywords.map((item) => `${item.keyword} (×${item.count})`).join(', ')}</span>
                  </p>
                )}
                {profile.last_focus_note && (
                  <p className="qt-body">{profile.last_focus_note}</p>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Section 4: API Keys */}
        <section id="api-key-guide" className="scroll-mt-24 pt-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="qt-h2">API keys and live backend status</h2>
            <button type="button" onClick={pingBackend} disabled={checkingHealth} className="qt-btn-secondary">
              <RefreshCw size={15} className={checkingHealth ? 'animate-spin' : ''} aria-hidden="true" />
              Check Live Key Status
            </button>
          </div>
          <p className="qt-body mt-3 max-w-[65ch]">
            An API key lets your local FastAPI backend call a free LLM (Google Gemini) on your behalf. Keys stay solely in <code className="text-[var(--text-primary)]">backend/.env</code> (or Render environment variables), never in frontend code or GitHub.
          </p>

          {health && (
            <div className="qt-panel mt-5 p-4">
              {!health.ok ? (
                <p className="qt-body flex items-center gap-2 text-[var(--status-danger)]">
                  <AlertTriangle size={16} aria-hidden="true" />
                  Backend unreachable ({health.error}). Start FastAPI on port 8000.
                </p>
              ) : health.llm_providers?.length > 0 ? (
                <p className="qt-body flex items-center gap-2 text-[var(--status-success)]">
                  <CheckCircle2 size={16} aria-hidden="true" />
                  Live AI Active — {health.llm_providers.join(', ')} ({health.latencyMs} ms · voice: {health.tts_voice})
                </p>
              ) : (
                <p className="qt-body flex items-center gap-2 text-[var(--status-warning)]">
                  <AlertTriangle size={16} aria-hidden="true" />
                  Offline Fallback Mode Active (No API Key Detected) — {health.latencyMs} ms. Free Edge neural voices and local resume/keyword scoring still work.
                </p>
              )}
            </div>
          )}

          <div className="qt-panel mt-6 overflow-x-auto p-2 sm:p-4">
            <table className="w-full min-w-[600px] border-collapse text-left text-[0.9375rem]">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[0.75rem] uppercase tracking-[0.05em] text-[var(--text-muted)]">
                  <th className="py-2.5 pr-4 font-medium">Key / Service</th>
                  <th className="py-2.5 pr-4 font-medium">Requirement</th>
                  <th className="py-2.5 pr-4 font-medium">Role</th>
                  <th className="py-2.5 font-medium">Where to get it</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {API_KEYS_TABLE.map((row) => (
                  <tr key={row.env} className="align-top">
                    <td className="py-3.5 pr-4 font-mono text-[0.875rem] text-[var(--text-primary)]">{row.env}</td>
                    <td className="py-3.5 pr-4 text-[var(--text-secondary)]">{row.req}</td>
                    <td className="py-3.5 pr-4 leading-[1.55] text-[var(--text-secondary)]">{row.role}</td>
                    <td className="py-3.5 text-[var(--status-success)]">{row.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ol className="qt-body mt-7 max-w-[65ch] list-decimal space-y-2.5 pl-5">
            <li>Sign in to Google AI Studio (aistudio.google.com/apikey) and create a free API key.</li>
            <li>Copy <code className="text-[var(--text-primary)]">backend/.env.example</code> to <code className="text-[var(--text-primary)]">backend/.env</code> (git-ignored automatically).</li>
            <li>Add <code className="text-[var(--text-primary)]">GEMINI_API_KEY=your_key_here</code> and restart uvicorn (or add it under Render Environment Variables).</li>
            <li>Select <span className="text-[var(--text-primary)]">Check Live Key Status</span> above to confirm Live AI Active appears.</li>
          </ol>
        </section>
      </article>
    </main>
  );
}
