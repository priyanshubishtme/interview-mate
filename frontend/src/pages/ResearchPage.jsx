import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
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

const RESEARCH_ARTICLES = [
  {
    id: 'mach-2013',
    num: '01',
    tag: 'Automated Coaching',
    readTime: '3 min read',
    authors: 'Hoque, M. E. et al. (2013) · MIT Media Lab',
    title: 'MACH: My Automated Conversation coacH',
    venue: 'ACM UbiComp ’13, pp. 697–706',
    doi: 'https://doi.org/10.1145/2493432.2493502',
    summary:
      'In a study of 90 undergraduates, practicing with a 3D virtual interviewer paired with post-session analytics improved expert-rated interview performance.',
    whyItWorks: [
      'Most candidates never see how they actually come across on camera — they rely on vague feelings after a mock call rather than observable timing and expression data.',
      'MIT Media Lab’s randomized study split 90 students into groups: practicing with an automated 3D interviewer plus reviewing visual analytics (speaking rate, filler words, smiling, and head nods) led to measurably higher ratings from professional career counselors than standard preparation alone.',
      'Seeing specific timestamps removes guesswork, turning nervous self-criticism into concrete micro-adjustments.',
    ],
    howWeUseIt: [
      'The full-screen 3D pixel interviewer reacts while speaking (WordBoundary lip-sync) and leans subtly while listening, recreating social presence without human scheduling friction.',
      'MediaPipe runs locally inside your browser to measure framing, eye-contact proxy, posture alignment, and head stability without uploading video.',
      'After the call, the Report and History vault pair every signal with exact moments and one concrete fix.',
    ],
    takeaway: 'After each mock call, replay 60 seconds of your own recording and pick just ONE delivery habit (e.g., pause instead of “um”) to adjust in the next session.',
  },
  {
    id: 'roediger-2006',
    num: '02',
    tag: 'Retrieval Practice',
    readTime: '3 min read',
    authors: 'Roediger, H. L., & Karpicke, J. D. (2006)',
    title: 'Test-Enhanced Learning: Taking Memory Tests Improves Long-Term Retention',
    venue: 'Psychological Science, 17(3), 249–255',
    doi: 'https://doi.org/10.1111/j.1467-9280.2006.01693.x',
    summary:
      'Actively retrieving knowledge from memory without notes yields stronger retention than passive re-reading, countering the illusion of competence.',
    whyItWorks: [
      'When you silently read resume bullets or model answers, your brain recognizes the words and tricks you into feeling prepared — the “illusion of competence.”',
      'In controlled experiments, students who practiced recalling material aloud/from scratch outperformed students who repeatedly re-studied the exact same passage days later.',
      'Forced retrieval strengthens the exact neural pathways you rely on when an interviewer asks an unexpected follow-up.',
    ],
    howWeUseIt: [
      'Live mock interviews strictly hide upcoming questions until the interviewer speaks them aloud — no text box, no pre-spoiled script.',
      'Questions remain available in a completely separate Questions Prep window for study beforehand, separated from the live room.',
      'Voice-only answers force real spoken retrieval under natural time pressure.',
    ],
    takeaway: 'Use Questions to skim topics you might be shaky on, then close it and take the live call cold to test real recall.',
  },
  {
    id: 'ericsson-1993',
    num: '03',
    tag: 'Deliberate Practice',
    readTime: '4 min read',
    authors: 'Ericsson, K. A., Krampe, R. T., & Tesch-Römer, C. (1993)',
    title: 'The Role of Deliberate Practice in the Acquisition of Expert Performance',
    venue: 'Psychological Review, 100(3), 363–406',
    doi: 'https://doi.org/10.1037/0033-295X.100.3.363',
    summary:
      'Lasting skill gains come from goal-directed repetition paired with immediate diagnostic feedback and targeted correction of weak sub-skills.',
    whyItWorks: [
      'Doing ten unstructured mock calls where you keep giving the same vague answers reinforces habits rather than improving them.',
      'Expert performers break a skill into measurable sub-components, receive honest diagnostic feedback right after attempting a task, and target their weakest component in the very next repetition.',
    ],
    howWeUseIt: [
      'Every answer starts at 0/100 under our zero-base rubric and earns points strictly from expected concepts, reasoning, and measurable delivery.',
      'The report explicitly lists Matched Concepts vs. Missing Expected Concepts plus one concrete fix per turn.',
      'Local Personal AI Memory remembers recurring missed keywords and your weakest rubric dimension so the next mock drills what you need most.',
    ],
    takeaway: 'Before your second call, read the 3 most frequent keywords inside your History watchlist and practice explaining each in one clear sentence aloud.',
  },
  {
    id: 'mccarthy-2004',
    num: '04',
    tag: 'Interview Anxiety',
    readTime: '3 min read',
    authors: 'McCarthy, J. M., & Goffin, R. D. (2004)',
    title: 'Measuring Job Interview Anxiety: Beyond Weak Knees and Sweaty Palms',
    venue: 'Personnel Psychology, 57(3), 607–637',
    doi: 'https://doi.org/10.1111/j.1744-6570.2004.00002.x',
    summary:
      'Interview anxiety spans communication, appearance, social, performance, and behavioral dimensions and reduces verbal fluency under evaluation.',
    whyItWorks: [
      'Candidates frequently know the right technical answer yet blank out or rush at 190 WPM because evaluation anxiety drains working memory.',
      'McCarthy and Goffin showed interview anxiety isn’t just “nerves” — it specifically interferes with structured communication and composure when you feel judged.',
    ],
    howWeUseIt: [
      '100% private local processing: your webcam video never leaves your device, eliminating the self-consciousness of uploading recordings to a server.',
      'Supportive, observable framing: scores never label your personality, honesty, or emotion — only pace, fillers, framing, and concept coverage.',
    ],
    takeaway: 'Run one 5-minute Junior warm-up first purely to normalize hearing your voice aloud before jumping into a 20-minute Senior loop.',
  },
  {
    id: 'bandura-1977',
    num: '05',
    tag: 'Confidence & Mastery',
    readTime: '3 min read',
    authors: 'Bandura, A. (1977)',
    title: 'Self-Efficacy: Toward a Unifying Theory of Behavioral Change',
    venue: 'Psychological Review, 84(2), 191–215',
    doi: 'https://doi.org/10.1037/0033-295X.84.2.191',
    summary:
      'Mastery experiences — successfully navigating realistic challenges — are the strongest source of self-efficacy when real stakes arrive.',
    whyItWorks: [
      'Pep talks and positive affirmations fade fast when an interviewer asks a tough follow-up. Real confidence comes from concrete evidence that you have handled similar situations before.',
      'Bandura’s research ranks “mastery experiences” (completing progressively harder tasks yourself) as the single strongest driver of self-efficacy.',
    ],
    howWeUseIt: [
      'Progressive difficulty ladder: start at 5 min Junior, step up to 10 min Mid, then tackle 20 min Senior technical deep dives.',
      'History plots your exact Starting Score → Latest Score progression chart so you see concrete proof of growth over time.',
    ],
    takeaway: 'Track at least 3 sessions across a week inside History — seeing a real trend from 42 → 67 → 79 builds calm, grounded confidence.',
  },
  {
    id: 'zero-base-engine',
    num: '06',
    tag: 'InterviewMate Deep Dive',
    readTime: '3 min read',
    authors: 'InterviewMate Engineering Notes',
    title: 'How Zero-Base Scoring & the Dual AI Brain Work',
    venue: 'System Architecture · Open Source',
    doi: null,
    summary:
      'A transparent look at how InterviewMate grades answers fairly from 0/100, prevents inflated scores, and combines live LLMs with smart offline fallbacks.',
    whyItWorks: [
      'Many mock interview apps hand out 75–85/100 just for speaking polite English, even when the candidate gives vague buzzwords or completely off-topic replies.',
      'Zero-base grading flips that default: every turn starts at 0/100 and earns points only for verified technical concepts, project depth, reasoning, and measurable outcomes.',
    ],
    howWeUseIt: [
      'Live AI mode (with GEMINI_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY in backend/.env): the LLM generates tailored questions, probes your exact spoken answer with natural follow-ups, performs semantic grading, and enables server voice transcription (/api/stt).',
      'Offline fallback mode (0 keys required): extracts facts from your PDF/DOCX, draws from 7 role-specific banks, reacts to metrics/keywords in follow-ups, runs stem-aware keyword verification, and streams free Microsoft Edge neural voices.',
    ],
    takeaway: 'Add a free Google AI Studio key (GEMINI_API_KEY) whenever you want deep semantic follow-ups and automatic server transcription backup.',
  },
];

const API_KEYS_TABLE = [
  {
    env: 'GEMINI_API_KEY',
    req: 'Recommended (free)',
    role: 'Primary LLM + follow-ups + grading + audio transcription fallback.',
    source: 'aistudio.google.com/apikey',
  },
  {
    env: 'GROQ_API_KEY',
    req: 'Optional backup',
    role: 'Backup LLM (Llama 3.3) & Whisper STT if Gemini hits limits.',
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
    role: '6 neural voices, webcam gaze/posture analysis & WebM vault.',
    source: 'Built in',
  },
];

export default function ResearchPage({ onNavigate, onStatusChange }) {
  const [selectedArticleId, setSelectedArticleId] = useState(null);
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

  const openArticle = (id) => {
    setSelectedArticleId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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

  const selectedArticle = RESEARCH_ARTICLES.find((a) => a.id === selectedArticleId) || null;
  const weakKeywords = getTopWeakKeywords(profile, 8);
  const progress = getProgressSummary(profile);

  // Full Dedicated Article Reading View!
  if (selectedArticle) {
    return (
      <main className="qt-page overflow-x-clip px-5 pb-24 pt-28">
        <div className="film-grain pointer-events-none fixed inset-0" />
        <article className="relative z-10 mx-auto max-w-3xl space-y-8">
          <button
            type="button"
            onClick={() => setSelectedArticleId(null)}
            className="qt-btn-secondary min-h-[40px]"
          >
            <ArrowLeft size={15} aria-hidden="true" /> Back to Research Articles
          </button>

          <header className="space-y-4 border-b border-[var(--border-subtle)] pb-8">
            <div className="flex flex-wrap items-center gap-3">
              <span className="qt-chip">{selectedArticle.tag}</span>
              <span className="qt-caption inline-flex items-center gap-1">
                <Clock size={12} aria-hidden="true" /> {selectedArticle.readTime}
              </span>
            </div>
            <h1 className="qt-display">{selectedArticle.title}</h1>
            <p className="qt-caption">
              {selectedArticle.authors} · <span className="italic">{selectedArticle.venue}</span>
            </p>
            {selectedArticle.doi && (
              <a
                href={selectedArticle.doi}
                target="_blank"
                rel="noreferrer"
                className="qt-btn-secondary mt-2 min-h-[40px] border-[var(--status-success)]/40 text-[var(--status-success)]"
              >
                Open original paper (DOI) <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
          </header>

          <section className="space-y-4">
            <h2 className="qt-h2">Why it works</h2>
            {selectedArticle.whyItWorks.map((para, i) => (
              <p key={i} className="qt-body max-w-[65ch]">{para}</p>
            ))}
          </section>

          <section className="qt-panel space-y-3 p-6 sm:p-7">
            <h2 className="qt-h2">How InterviewMate applies this</h2>
            <ul className="space-y-2.5">
              {selectedArticle.howWeUseIt.map((item, i) => (
                <li key={i} className="qt-body flex items-start gap-2.5 max-w-[65ch]">
                  <CheckCircle2 size={17} className="mt-1 shrink-0 text-[var(--status-success)]" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="border-l-2 border-[var(--interactive)] pl-5">
            <p className="qt-caption uppercase tracking-[0.1em] text-[var(--interactive)]">Practical takeaway</p>
            <p className="qt-body mt-1.5 max-w-[65ch] text-white">{selectedArticle.takeaway}</p>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-8">
            <button type="button" onClick={() => setSelectedArticleId(null)} className="qt-btn-secondary">
              <ArrowLeft size={15} aria-hidden="true" /> All articles
            </button>
            <button type="button" onClick={() => onNavigate('setup')} className="qt-btn-primary">
              Try it in a live mock <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </article>
      </main>
    );
  }

  return (
    <main className="qt-page overflow-x-clip px-5 pb-24 pt-28">
      <div className="film-grain pointer-events-none fixed inset-0" />
      <article className="relative z-10 mx-auto max-w-6xl space-y-12">
        <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="qt-chip">
              <BookOpen size={12} className="text-[var(--data-secondary)]" aria-hidden="true" />
              Evidence · Articles · Memory · API Keys
            </span>
            <h1 className="qt-display mt-3">
              <span className="text-white">Backed by research.</span>{' '}
              <span className="text-[#A8A4B3]">Built transparently.</span>
            </h1>
            <p className="qt-body mt-3 max-w-[62ch]">
              Click any article below to read why it works, how InterviewMate applies it, and the practical habit to try on your next mock call.
            </p>
          </div>
          <nav className="flex flex-wrap gap-5 text-[0.875rem] text-[var(--text-muted)]" aria-label="Page sections">
            {[
              ['#evidence-papers', 'Articles'],
              ['#ai-memory', 'Coaching memory'],
              ['#api-key-guide', 'API keys'],
            ].map(([href, label]) => (
              <a key={href} href={href} className="underline underline-offset-4 hover:text-white">
                {label}
              </a>
            ))}
          </nav>
        </header>

        {/* Balanced 2x3 Clickable Research Article Library */}
        <section id="evidence-papers" className="scroll-mt-24">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="qt-h2">Research articles &amp; deep dives</h2>
            <span className="qt-caption">Click any article to read why &amp; how it works</span>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {RESEARCH_ARTICLES.map((article) => (
              <article
                key={article.id}
                role="button"
                tabIndex={0}
                onClick={() => openArticle(article.id)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && openArticle(article.id)}
                className="qt-panel group flex cursor-pointer flex-col justify-between gap-4 p-6 transition hover:border-[var(--interactive)]/60"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="qt-caption font-mono text-[var(--data-secondary)]">
                      {article.num} · {article.tag}
                    </span>
                    <span className="qt-caption inline-flex items-center gap-1">
                      <Clock size={12} aria-hidden="true" /> {article.readTime}
                    </span>
                  </div>
                  <h3 className="mt-3 text-[1.125rem] font-medium leading-[1.35] text-white group-hover:text-[var(--interactive)]">
                    {article.title}
                  </h3>
                  <p className="qt-caption mt-1">{article.authors}</p>
                  <p className="qt-body mt-3">{article.summary}</p>
                </div>

                <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5">
                  <span className="inline-flex items-center gap-1.5 text-[0.875rem] font-medium text-white group-hover:text-[var(--interactive)]">
                    Read article <ArrowRight size={14} aria-hidden="true" />
                  </span>
                  {article.doi && (
                    <a
                      href={article.doi}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="qt-caption inline-flex items-center gap-1 text-[var(--status-success)] underline underline-offset-4 hover:text-white"
                    >
                      DOI <ExternalLink size={11} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Honest Limitations */}
        <section className="qt-panel flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="max-w-[65ch]">
            <p className="qt-caption uppercase tracking-[0.1em] text-[var(--status-warning)]">Honest Limitations</p>
            <p className="qt-body mt-1.5">
              InterviewMate reports observable practice signals only (pace, fillers, pauses, framing, concept coverage). It never guarantees a job offer or claims to judge emotion, honesty, intelligence, or personality.
            </p>
          </div>
          <button type="button" onClick={() => onNavigate('setup')} className="qt-btn-primary shrink-0">
            Start practice session
          </button>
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
                <li>Click Check Live Key Status above to confirm green Live AI status.</li>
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
