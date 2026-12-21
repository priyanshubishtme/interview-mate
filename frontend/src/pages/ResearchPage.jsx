import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  ExternalLink,
  Info,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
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
    badge: 'Automated Coaching',
    authors: 'Hoque, M. E., Courgeon, M., Martin, J.-C., Mutlu, B., & Picard, R. W. (2013)',
    title: 'MACH: My Automated Conversation coacH',
    venue: 'ACM UbiComp ’13, pp. 697–706 (MIT Media Lab)',
    doi: 'https://doi.org/10.1145/2493432.2493502',
    finding:
      'In a study of 90 undergraduates, practicing with a 3D virtual interviewer plus post-session visual analytics (smiling, speaking rate, fillers, head gestures) led to measurable improvements in expert-rated interview performance compared to controls.',
    mapping:
      'Drives InterviewMate’s animated 3D pixel interviewer, local camera/audio signal tracking, and timestamped post-session coaching report.',
  },
  {
    id: 'roediger-2006',
    badge: 'Retrieval Practice',
    authors: 'Roediger, H. L., & Karpicke, J. D. (2006)',
    title: 'Test-Enhanced Learning: Taking Memory Tests Improves Long-Term Retention',
    venue: 'Psychological Science, 17(3), 249–255',
    doi: 'https://doi.org/10.1111/j.1467-9280.2006.01693.x',
    finding:
      'Actively retrieving knowledge from memory (being tested without notes) produces substantially stronger long-term recall than passive re-studying, countering the “illusion of competence.”',
    mapping:
      'Explains why speaking cold aloud in InterviewMate beats silently reading resume bullets or memorized scripts — and why we enforce hands-free free recall.',
  },
  {
    id: 'ericsson-1993',
    badge: 'Deliberate Practice',
    authors: 'Ericsson, K. A., Krampe, R. T., & Tesch-Römer, C. (1993)',
    title: 'The Role of Deliberate Practice in the Acquisition of Expert Performance',
    venue: 'Psychological Review, 100(3), 363–406',
    doi: 'https://doi.org/10.1037/0033-295X.100.3.363',
    finding:
      'Skill gains require goal-directed repetition paired with immediate diagnostic feedback and targeted correction of weak sub-skills — not sheer repetition alone.',
    mapping:
      'Powers our zero-base keyword audit (showing exact missing concepts + strong outlines) and Personal AI Memory that drills recurring weak spots next session.',
  },
  {
    id: 'mccarthy-2004',
    badge: 'Anxiety & Fluency',
    authors: 'McCarthy, J. M., & Goffin, R. D. (2004)',
    title: 'Measuring Job Interview Anxiety: Beyond Weak Knees and Sweaty Palms',
    venue: 'Personnel Psychology, 57(3), 607–637',
    doi: 'https://doi.org/10.1111/j.1744-6570.2004.00002.x',
    finding:
      'Job interview anxiety is multi-dimensional (communication, appearance, social, performance, behavioral) and interferes with verbal fluency and composure under evaluation.',
    mapping:
      'Guides our calm, private, zero-upload practice environment and supportive framing (observable practice signals, never harsh judgments of personality).',
  },
  {
    id: 'bandura-1977',
    badge: 'Confidence & Self-Efficacy',
    authors: 'Bandura, A. (1977)',
    title: 'Self-Efficacy: Toward a Unifying Theory of Behavioral Change',
    venue: 'Psychological Review, 84(2), 191–215',
    doi: 'https://doi.org/10.1037/0033-295X.84.2.191',
    finding:
      'Mastery experiences — successfully navigating realistic challenges — are the strongest source of self-efficacy (confidence in executing a task when it counts).',
    mapping:
      'Supports progressive sessions (5m → 10m → 20m; Junior → Senior) tracked from Starting Score to Latest Score inside History & Local Memory.',
  },
];

const API_KEYS_TABLE = [
  {
    env: 'GEMINI_API_KEY',
    req: 'Recommended (Free)',
    role: 'Primary AI brain: resume-grounded questions, natural follow-ups, strict semantic answer grading, and fallback audio transcription when browser captions fail.',
    where: 'aistudio.google.com/apikey',
  },
  {
    env: 'GROQ_API_KEY',
    req: 'Optional Backup',
    role: 'Automatic backup LLM (Llama 3.3) + Whisper STT if Gemini hits free-tier rate limits.',
    where: 'console.groq.com/keys',
  },
  {
    env: 'OPENROUTER_API_KEY',
    req: 'Optional Backup',
    role: 'Tertiary fallback routing to free-tier community models.',
    where: 'openrouter.ai/keys',
  },
  {
    env: 'Edge TTS / MediaPipe / IndexedDB',
    req: '0 Keys Needed',
    role: 'All 6 neural interviewer voices, webcam face/gaze/posture tracking, PDF/DOCX parsing, and local WebM video recording run with zero API keys.',
    where: 'Built-in / Free',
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
    if (onStatusChange) onStatusChange('ready');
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
    setTimeout(() => setSavedToast(false), 2200);
  };

  const handleResetMemory = () => {
    const empty = clearProfileMemory();
    setProfile(empty);
    setNameDraft('');
    setRoleDraft('Full-Stack Engineer');
    setGoalDraft('');
  };

  const summary = getProgressSummary(profile);
  const weakKeywords = getTopWeakKeywords(profile, 8);

  return (
    <main
      className="min-h-screen px-5 pb-24 pt-24 text-white"
      style={{
        background:
          'radial-gradient(ellipse 65% 42% at 50% 0%, rgba(203,166,232,0.11) 0%, transparent 65%), #000000',
      }}
    >
      <div className="mx-auto max-w-6xl space-y-16">
        {/* Hero */}
        <header className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F]/80 px-2.5 py-1 text-[11px] font-medium text-[#E1F534]">
              <BookOpen size={12} /> Evidence, AI Memory &amp; API Key Guide
            </span>
            <h1 className="mt-3 text-[clamp(30px,4vw,44px)] font-normal leading-[1.08] tracking-[-0.03em] text-white">
              Why realistic practice works — backed by research.
            </h1>
            <p className="mt-2.5 text-[14px] leading-relaxed text-[#A8A4B3]">
              Every design choice in InterviewMate draws on peer-reviewed findings in automated conversation coaching, retrieval practice, deliberate practice, and interview anxiety — paired with your private local coaching memory and transparent API setup.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              ['#evidence-papers', 'Research Papers'],
              ['#ai-memory', 'Personal AI Memory'],
              ['#api-key-guide', 'API Key Guide'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="rounded-[9px] border border-white/12 bg-[#14131A] px-3.5 py-2 text-[12px] text-[#D8D4E3] transition hover:border-[#E1F534]/50 hover:text-white"
              >
                {label}
              </a>
            ))}
          </div>
        </header>

        {/* Section 1: Peer-Reviewed Research Cards */}
        <section id="evidence-papers" className="scroll-mt-24 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#CBA6E8]">
                Peer-Reviewed Foundations
              </p>
              <h2 className="mt-1 text-[clamp(22px,2.8vw,30px)] font-normal tracking-[-0.02em] text-white">
                How this site builds skill &amp; confidence
              </h2>
            </div>
            <span className="text-[12px] text-[#9CA3AF]">5 verified studies with direct DOI links</span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {RESEARCH_PAPERS.map((paper) => (
              <article key={paper.id} className="dark-card flex flex-col justify-between gap-4 p-6">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full border border-[#CBA6E8]/30 bg-[#CBA6E8]/12 px-2.5 py-0.5 text-[10.5px] font-medium text-[#E4CCF7]">
                      {paper.badge}
                    </span>
                    <a
                      href={paper.doi}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-[#5FD6A8] hover:underline"
                    >
                      DOI <ExternalLink size={11} />
                    </a>
                  </div>
                  <h3 className="mt-3 text-[16px] font-medium leading-snug text-white">{paper.title}</h3>
                  <p className="mt-1 text-[11.5px] text-[#9CA3AF]">
                    {paper.authors} · <em>{paper.venue}</em>
                  </p>
                  <p className="mt-3 text-[13px] leading-relaxed text-[#D0CCD9]">{paper.finding}</p>
                </div>
                <div className="rounded-[11px] border border-[#E1F534]/20 bg-[#E1F534]/[0.05] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#EAE8F2]">
                  <span className="font-semibold text-[#E1F534]">In InterviewMate: </span>
                  {paper.mapping}
                </div>
              </article>
            ))}

            {/* Honest Scope & Limitations Card */}
            <article className="flex flex-col justify-between rounded-[16px] border border-white/12 bg-[#121118] p-6">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 text-[10.5px] font-medium text-amber-200">
                  <Info size={11} /> Honest Limitations
                </span>
                <h3 className="mt-3 text-[16px] font-medium text-white">What InterviewMate does — and does not — claim</h3>
                <ul className="mt-3 space-y-2 text-[12.5px] leading-relaxed text-[#B8B4C4]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#5FD6A8]" />
                    <span>Measurable practice feedback on speaking pace, fillers, pauses, camera framing, and keyword coverage.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#5FD6A8]" />
                    <span>Low-stakes repetition designed to reduce evaluation anxiety and sharpen retrieval under pressure.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Info size={14} className="mt-0.5 shrink-0 text-amber-300" />
                    <span>Never guarantees a job offer or judges emotion, honesty, intelligence, or personality.</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('setup')}
                className="mt-5 inline-flex w-fit items-center gap-2 rounded-[9px] bg-[#E1F534] px-4 py-2 text-[12.5px] font-medium text-[#111114]"
              >
                Start an Evidence-Backed Session <ArrowRight size={14} />
              </button>
            </article>
          </div>
        </section>

        {/* Section 2: Personal AI Training Memory (Local Profile — No Login Required) */}
        <section id="ai-memory" className="scroll-mt-24 grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#5FD6A8]">
              <Brain size={14} /> Personal AI Training Memory
            </p>
            <h2 className="text-[clamp(22px,2.8vw,30px)] font-normal leading-[1.15] tracking-[-0.02em] text-white">
              Tailors future mocks to your exact progress.
            </h2>
            <p className="text-[13px] leading-relaxed text-[#A8A4B3]">
              Because InterviewMate is privacy-first (zero cloud login required), your personal profile and AI memory live directly in your browser. After every session, your scores, weakest rubric dimension, and recurring missed keywords are remembered and sent safely with your next session prompt so the AI drills what you need most.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="dark-card p-3.5">
                <p className="text-[10px] uppercase tracking-[0.12em] text-[#9CA3AF]">Starting → Latest</p>
                <p className="mt-1 flex items-baseline gap-1.5 text-[20px] font-normal tabular-nums text-white">
                  <span>{summary.first?.overall ?? '—'}</span>
                  <span className="text-[13px] text-[#9CA3AF]">→</span>
                  <span className="text-[#E1F534]">{summary.latest?.overall ?? '—'}</span>
                </p>
                {summary.delta !== null && summary.sessionCount >= 2 && (
                  <p className={`text-[11px] ${summary.delta >= 0 ? 'text-[#5FD6A8]' : 'text-rose-300'}`}>
                    {summary.delta >= 0 ? '+' : ''}
                    {summary.delta} pts change
                  </p>
                )}
              </div>
              <div className="dark-card p-3.5">
                <p className="text-[10px] uppercase tracking-[0.12em] text-[#9CA3AF]">Sessions Remembered</p>
                <p className="mt-1 flex items-center gap-2 text-[20px] font-normal tabular-nums text-white">
                  {summary.sessionCount}
                  <TrendingUp size={15} className="text-[#5FD6A8]" />
                </p>
                <p className="text-[11px] text-[#9CA3AF]">Best score: {summary.best ?? '—'}</p>
              </div>
            </div>
          </div>

          <div className="dark-card space-y-5 p-6 lg:col-span-7">
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="profile-name" className="block text-[11px] uppercase tracking-[0.12em] text-[#9CA3AF]">
                    Your Name (AI greets you)
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="e.g. Priyanshu"
                    className="mt-1.5 w-full rounded-[10px] border border-white/12 bg-[#0b0b0f] px-3.5 py-2.5 text-[13.5px] text-white outline-none focus:border-[#E1F534]"
                  />
                </div>
                <div>
                  <label htmlFor="profile-role" className="block text-[11px] uppercase tracking-[0.12em] text-[#9CA3AF]">
                    Primary Target Role
                  </label>
                  <input
                    id="profile-role"
                    type="text"
                    value={roleDraft}
                    onChange={(e) => setRoleDraft(e.target.value)}
                    placeholder="e.g. Full-Stack Engineer"
                    className="mt-1.5 w-full rounded-[10px] border border-white/12 bg-[#0b0b0f] px-3.5 py-2.5 text-[13.5px] text-white outline-none focus:border-[#E1F534]"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="profile-goal" className="block text-[11px] uppercase tracking-[0.12em] text-[#9CA3AF]">
                  Personal Coaching Goal (injected into AI prompt)
                </label>
                <input
                  id="profile-goal"
                  type="text"
                  value={goalDraft}
                  onChange={(e) => setGoalDraft(e.target.value)}
                  placeholder="e.g. Slow down to 140 WPM and explain trade-offs clearly"
                  className="mt-1.5 w-full rounded-[10px] border border-white/12 bg-[#0b0b0f] px-3.5 py-2.5 text-[13.5px] text-white outline-none focus:border-[#CBA6E8]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-[9px] bg-[#E1F534] px-4 py-2 text-[12.5px] font-medium text-[#111114]"
                  >
                    <Sparkles size={13} /> Save AI Memory Profile
                  </button>
                  {savedToast && <span className="text-[12px] text-[#5FD6A8]">Saved locally!</span>}
                </div>
                <button
                  type="button"
                  onClick={handleResetMemory}
                  className="inline-flex items-center gap-1 text-[11.5px] text-[#9CA3AF] hover:text-rose-300"
                >
                  <Trash2 size={12} /> Reset Memory
                </button>
              </div>
            </form>

            <div className="space-y-2.5 border-t border-white/10 pt-4">
              <p className="text-[10.5px] uppercase tracking-[0.12em] text-[#9CA3AF]">
                AI Memory Snapshot — Recurring Weak Concepts
              </p>
              {weakKeywords.length === 0 ? (
                <p className="text-[12px] text-[#9CA3AF]">
                  Complete a mock interview to populate recurring missed concepts and automatic coaching focus.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {weakKeywords.map((item) => (
                    <span
                      key={item.keyword}
                      className="rounded-md border border-rose-400/25 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-200"
                    >
                      {item.keyword} <span className="font-mono opacity-75">×{item.count}</span>
                    </span>
                  ))}
                </div>
              )}
              {profile.last_focus_note && (
                <p className="rounded-[10px] bg-[#0b0b0f] px-3.5 py-2 text-[12px] text-[#D4D0DF]">
                  <span className="font-medium text-[#CBA6E8]">Next AI Drill Focus: </span>
                  {profile.last_focus_note}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Section 3: Plain-English API Key Guide + Live Backend Status */}
        <section id="api-key-guide" className="scroll-mt-24 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#E1F534]">
                <KeyRound size={14} /> API Key Explained Simply
              </p>
              <h2 className="mt-1 text-[clamp(22px,2.8vw,30px)] font-normal tracking-[-0.02em] text-white">
                What the API key does &amp; how to add it safely
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#A8A4B3]">
                An API key is a private passcode that lets your <strong>FastAPI backend server</strong> call a free AI model (Google Gemini) on your behalf. It stays strictly inside <code>backend/.env</code> (or Render env vars) — never inside frontend code or GitHub.
              </p>
            </div>
            <button
              type="button"
              onClick={pingBackend}
              disabled={checkingHealth}
              className="inline-flex items-center gap-1.5 rounded-[9px] border border-white/15 bg-[#14131A] px-3.5 py-2 text-[12px] text-white hover:bg-[#1e1d26]"
            >
              <RefreshCw size={13} className={checkingHealth ? 'animate-spin' : ''} /> Check Live Key Status
            </button>
          </div>

          {/* Live Health Card */}
          <div
            className={`flex flex-wrap items-center justify-between gap-4 rounded-[16px] border p-4 text-[12.5px] ${
              health?.ok
                ? health.demo_mode
                  ? 'border-amber-400/30 bg-amber-950/20'
                  : 'border-[#5FD6A8]/30 bg-[#0d1614]'
                : 'border-rose-400/30 bg-rose-950/20'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <ShieldCheck
                size={18}
                className={
                  health?.ok
                    ? health.demo_mode
                      ? 'text-amber-300'
                      : 'text-[#5FD6A8]'
                    : 'text-rose-300'
                }
              />
              <div>
                <p className="font-medium text-white">
                  {health === null
                    ? 'Checking backend status...'
                    : !health.ok
                      ? 'Backend unreachable'
                      : health.demo_mode
                        ? 'Offline Fallback Mode Active (No API Key Detected)'
                        : `Live AI Active (${(health.providers || []).join(', ')})`}
                </p>
                <p className="text-[11.5px] text-[#B8B4C4]">
                  {health?.ok
                    ? `Latency: ${health.latencyMs}ms · STT fallback: ${health.stt_fallback_enabled ? 'Enabled' : 'Browser STT'} · Add GEMINI_API_KEY in backend/.env to enable live adaptive LLM.`
                    : health?.error || 'Start FastAPI on port 8000 to verify keys.'}
                </p>
              </div>
            </div>
          </div>

          {/* Role Table */}
          <div className="dark-card overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[12.5px]">
              <thead className="border-b border-white/10 bg-white/[0.03] text-[10.5px] uppercase tracking-[0.12em] text-[#9CA3AF]">
                <tr>
                  <th className="px-5 py-3">Key / Service</th>
                  <th className="px-4 py-3">Required?</th>
                  <th className="px-4 py-3">Exact Role</th>
                  <th className="px-5 py-3">Where to Get It</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-[#D0CCD9]">
                {API_KEYS_TABLE.map((row) => (
                  <tr key={row.env}>
                    <td className="px-5 py-3.5 font-mono text-[12px] text-[#E1F534]">{row.env}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-white">{row.req}</td>
                    <td className="px-4 py-3.5 leading-relaxed">{row.role}</td>
                    <td className="px-5 py-3.5 font-mono text-[11.5px] text-[#5FD6A8]">{row.where}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 4-Step Setup Box */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Step 1', 'Get Free Key', 'Sign in to Google AI Studio (aistudio.google.com/apikey) and click “Create API key”. No credit card needed.'],
              ['Step 2', 'Open backend/.env', 'Copy backend/.env.example to backend/.env (already git-ignored so GitHub never sees your key).'],
              ['Step 3', 'Paste GEMINI_API_KEY', 'Add GEMINI_API_KEY=your_key_here and restart uvicorn. On Render, paste it into Dashboard → Environment.'],
              ['Step 4', 'Verify Green Status', 'Click “Check Live Key Status” above — it switches from Offline Fallback to Live AI Active immediately.'],
            ].map(([num, title, desc]) => (
              <div key={num} className="dark-card space-y-1.5 p-4">
                <span className="font-mono text-[11px] font-medium text-[#CBA6E8]">{num}</span>
                <h3 className="text-[14.5px] font-medium text-white">{title}</h3>
                <p className="text-[12px] leading-relaxed text-[#A8A4B3]">{desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
