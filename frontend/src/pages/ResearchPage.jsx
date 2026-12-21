import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import ResearchFigure from '../components/charts/ResearchDiagrams';
import {
  getApiBaseUrl,
  getApiKeyStatus,
  getLocalByokSnapshot,
  hasRememberedByokKeys,
  isLocalHost,
  saveApiKeys,
  saveSessionByokKeys,
  setByokPersistence,
  testApiKeys,
} from '../lib/api';
import { loadProfile } from '../lib/profile';
import { loadReports } from '../lib/storage';
import { formatBytes, listSessions } from '../lib/vault';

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
      'In a randomized study of 90 students, practicing with a 3D virtual interviewer plus post-session visual analytics improved counselor-rated interview performance.',
    whyItWorks: [
      'Most candidates rely on vague impressions after practice instead of concrete timing, posture, and phrasing data.',
      'MIT Media Lab showed that pairing an automated 3D interviewer with objective post-call analytics (pace, fillers, expressions, head nods) led to higher ratings from career counselors than standard prep alone.',
      'Timestamped visual feedback turns fuzzy anxiety into one actionable adjustment per session.',
    ],
    howWeUseIt: [
      'A full-screen 3D pixel interviewer speaks aloud with WordBoundary lip-sync and stays attentive while listening.',
      'MediaPipe WASM computes gaze, posture, and framing locally inside your browser — zero video uploaded.',
      'Report & History link each metric to exact questions and one concrete next fix.',
    ],
    takeaway:
      'Replay 60 seconds of one saved session and focus on a single habit (e.g., silent pause instead of “um”) before retrying.',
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
      'Actively recalling ideas from memory outperforms passive re-reading, avoiding the illusion of competence created by familiar notes.',
    whyItWorks: [
      'Silently re-reading your resume creates familiarity, which feels like mastery even when spoken recall breaks down under follow-up questions.',
      'Roediger and Karpicke demonstrated that practice testing produced stronger delayed retention than spending equal time re-studying passages.',
      'Spoken retrieval strengthens the exact pathway used inside real technical interviews.',
    ],
    howWeUseIt: [
      'Live mock calls keep upcoming questions hidden until spoken aloud — voice-only, with no text editor box.',
      'Question Prep lives in its own separate page (?view=questions) so live calls remain unspoiled.',
      'Smart follow-ups push you to retrieve trade-offs and measurable outcomes on the fly.',
    ],
    takeaway:
      'Skim tricky concepts inside Questions, close it, then take the live mock call cold to test real spoken recall.',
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
      'Durable skill growth comes from goal-directed repetition paired with immediate diagnostic feedback targeting the weakest sub-skill.',
    whyItWorks: [
      'Repeating ten unmeasured mock calls locks in the same vague answers instead of sharpening weak areas.',
      'Deliberate practice splits performance into observable sub-skills, gives honest diagnostic feedback immediately after each rep, and targets gaps directly.',
    ],
    howWeUseIt: [
      'Zero-base grading starts every turn at 0/100 and rewards concrete mechanisms, reasoning, and verified concepts.',
      'Each review tags Matched vs. Missing expected keywords clearly so gaps are obvious at a glance.',
      'Candidate Profile tracks recurring missed concepts across sessions so you drill what matters most.',
    ],
    takeaway:
      'Before your next call, open Profile and explain your top 3 recurring missed concepts aloud in one crisp sentence each.',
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
      'Interview anxiety spans communication, appearance, social, performance, and behavioral dimensions, directly affecting verbal fluency under scrutiny.',
    whyItWorks: [
      'Strong engineers still blank out or rush above 190 WPM when evaluation pressure saturates working memory.',
      'Breaking anxiety into concrete observable factors helps candidates rehearse in a calm environment before real stakes arrive.',
    ],
    howWeUseIt: [
      'Zero video uploads: webcam processing stays in browser RAM, removing the discomfort of storing video on remote servers.',
      'Observable signal framing: reports never diagnose personality, honesty, or emotion — only pace, fillers, framing, and concept coverage.',
    ],
    takeaway:
      'Start with a 5-minute Junior warm-up purely to normalize hearing your voice aloud before tackling a 20-minute Senior loop.',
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
      'Mastery experiences — successfully completing realistic, progressively harder tasks — are the most durable source of confidence.',
    whyItWorks: [
      'Empty affirmations collapse during a hard follow-up question. Grounded confidence comes from proof that you have navigated realistic pressure.',
      'Bandura places direct mastery experiences at the top of the drivers of self-efficacy.',
    ],
    howWeUseIt: [
      'Difficulty ladder: progress cleanly from 5-min Junior warm-ups to 10-min Mid and 20-min Senior interviews.',
      'History & Profile plot your real score progression chart so growth is tangible across sessions.',
    ],
    takeaway:
      'Complete 3 short sessions across a week and watch your pace, filler rate, and concept coverage climb together.',
  },
  {
    id: 'zero-base-engine',
    num: '06',
    tag: 'System Transparency',
    readTime: '3 min read',
    authors: 'InterviewMate Engineering Notes',
    title: 'How Zero-Base Scoring & the Dual AI Brain Work',
    venue: 'Open-Source Architecture',
    doi: null,
    summary:
      'How InterviewMate avoids inflated scores, handles missing API keys gracefully, and routes live LLMs with transparent fallback layers.',
    whyItWorks: [
      'Many mock tools award 75–85/100 for polite grammar even when an answer is vague or off-topic.',
      'Starting from 0/100 makes every earned point verifiable against concept hits, trade-offs, and measurable delivery gauges.',
    ],
    howWeUseIt: [
      'Live AI mode (Gemini → Groq → OpenRouter): custom resume-grounded plans, contextual follow-ups, semantic grading, and server voice STT.',
      'Offline mode (0 keys): deterministic resume parsing, 7 role banks, metric-aware follow-ups, stem-aware keyword checking, and free Edge neural voices.',
    ],
    takeaway:
      'Upload or paste a free Gemini key in the API Keys panel below whenever you want live LLM follow-ups and server STT backup.',
  },
];

function parseDotEnvText(raw) {
  const out = {};
  String(raw || '')
    .split(/\r?\n/)
    .forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) return;
      const eq = trimmed.indexOf('=');
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed
        .slice(eq + 1)
        .trim()
        .replace(/^["']|["']$/g, '');
      if (key === 'GEMINI_API_KEY' && val) out.gemini_api_key = val;
      if (key === 'GROQ_API_KEY' && val) out.groq_api_key = val;
      if (key === 'OPENROUTER_API_KEY' && val) out.openrouter_api_key = val;
    });
  return out;
}

export default function ResearchPage({ onNavigate, onStatusChange }) {
  const [selectedArticleId, setSelectedArticleId] = useState(null);
  const [keyStatus, setKeyStatus] = useState(null);
  const [localByok, setLocalByok] = useState(() => getLocalByokSnapshot());
  const [vaultStats, setVaultStats] = useState({ count: 0, videoCount: 0, bytes: 0 });
  const [statusError, setStatusError] = useState('');
  const [checkingBackend, setCheckingBackend] = useState(false);
  const [geminiDraft, setGeminiDraft] = useState('');
  const [groqDraft, setGroqDraft] = useState('');
  const [openrouterDraft, setOpenrouterDraft] = useState('');
  const [savingKeys, setSavingKeys] = useState(false);
  const [testingKeys, setTestingKeys] = useState(false);
  const [keyMode, setKeyMode] = useState(() => (isLocalHost() ? 'backend_env' : 'browser_session'));
  const [rememberInBrowser, setRememberInBrowser] = useState(() => hasRememberedByokKeys());
  const [feedback, setFeedback] = useState(null); // { kind: 'ok'|'warn'|'err', text }
  const envInputRef = useRef(null);
  const runningLocal = isLocalHost();

  const refreshLocalSnapshot = () => {
    setLocalByok(getLocalByokSnapshot());
    listSessions()
      .then((list) => {
        setVaultStats({
          count: list.length,
          videoCount: list.filter((s) => s.has_video).length,
          bytes: list.reduce((sum, s) => sum + (s.video_size_bytes || 0), 0),
        });
      })
      .catch(() => {});
  };

  const loadStatus = async () => {
    refreshLocalSnapshot();
    setStatusError('');
    setCheckingBackend(true);
    try {
      const res = await getApiKeyStatus();
      setKeyStatus(res);
    } catch (err) {
      const msg = err.message || 'Backend unreachable.';
      setStatusError(
        runningLocal
          ? `${msg} — verify FastAPI is running on port 8000.`
          : `${msg} — if Render free tier was sleeping, wait ~30s and click Refresh. Browser-saved keys still stay safe in your browser.`,
      );
    } finally {
      setCheckingBackend(false);
    }
  };

  useEffect(() => {
    onStatusChange?.('ready');
    loadStatus();
  }, [onStatusChange]);

  const openArticle = (id) => {
    setSelectedArticleId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEnvFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseDotEnvText(text);
    const found = [];
    if (parsed.gemini_api_key) {
      setGeminiDraft(parsed.gemini_api_key);
      found.push('GEMINI_API_KEY');
    }
    if (parsed.groq_api_key) {
      setGroqDraft(parsed.groq_api_key);
      found.push('GROQ_API_KEY');
    }
    if (parsed.openrouter_api_key) {
      setOpenrouterDraft(parsed.openrouter_api_key);
      found.push('OPENROUTER_API_KEY');
    }
    setFeedback(
      found.length
        ? {
            kind: 'ok',
            text: `Loaded ${found.join(', ')} from ${file.name}. Click Save Keys to activate.`,
          }
        : {
            kind: 'warn',
            text: `No GEMINI_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY found in ${file.name}.`,
          },
    );
    e.target.value = '';
  };

  const handleSaveKeys = async (e) => {
    e.preventDefault();
    const hasNewDraft = Boolean(geminiDraft.trim() || groqDraft.trim() || openrouterDraft.trim());
    if (!hasNewDraft) {
      if (keyMode === 'browser_session' && setByokPersistence(rememberInBrowser)) {
        refreshLocalSnapshot();
        setFeedback({
          kind: 'ok',
          text: rememberInBrowser
            ? 'Moved your existing personal key into browser localStorage (persists across restarts).'
            : 'Moved your existing personal key into browser sessionStorage (clears when tab closes).',
        });
        return;
      }
      setFeedback({
        kind: 'warn',
        text: 'Paste at least one API key or upload a .env file first.',
      });
      return;
    }
    setSavingKeys(true);
    setFeedback(null);
    try {
      if (keyMode === 'browser_session') {
        saveSessionByokKeys(
          {
            ...(geminiDraft.trim() ? { gemini: geminiDraft.trim() } : {}),
            ...(groqDraft.trim() ? { groq: groqDraft.trim() } : {}),
            ...(openrouterDraft.trim() ? { openrouter: openrouterDraft.trim() } : {}),
          },
          rememberInBrowser,
        );
        refreshLocalSnapshot();
        setGeminiDraft('');
        setGroqDraft('');
        setOpenrouterDraft('');
        setFeedback({
          kind: 'ok',
          text: rememberInBrowser
            ? 'Saved in browser localStorage (your device only). Checking backend status...'
            : 'Saved in browser sessionStorage (this tab only). Checking backend status...',
        });
        // Check backend asynchronously without pretending local browser save failed!
        getApiKeyStatus()
          .then((res) => {
            setKeyStatus(res);
            setStatusError('');
            setFeedback({
              kind: 'ok',
              text: rememberInBrowser
                ? 'Confirmed: your key is saved in browser localStorage and recognized by the backend.'
                : 'Confirmed: your key is active in browser sessionStorage and recognized by the backend.',
            });
          })
          .catch((err) => {
            setFeedback({
              kind: 'warn',
              text: `Saved in your browser (${rememberInBrowser ? 'localStorage' : 'sessionStorage'}), but backend check returned: ${err.message}. Click Refresh once the backend is awake.`,
            });
          });
      } else {
        const res = await saveApiKeys({
          ...(geminiDraft.trim() ? { gemini_api_key: geminiDraft.trim() } : {}),
          ...(groqDraft.trim() ? { groq_api_key: groqDraft.trim() } : {}),
          ...(openrouterDraft.trim() ? { openrouter_api_key: openrouterDraft.trim() } : {}),
        });
        setKeyStatus(res);
        refreshLocalSnapshot();
        setGeminiDraft('');
        setGroqDraft('');
        setOpenrouterDraft('');
        setFeedback({ kind: 'ok', text: res.message || 'API keys saved to local backend/.env.' });
      }
    } catch (err) {
      setFeedback({ kind: 'err', text: err.message || 'Failed to save API keys.' });
    } finally {
      setSavingKeys(false);
    }
  };

  const handleClearKey = async (provider) => {
    setSavingKeys(true);
    setFeedback(null);
    try {
      const localInfo = localByok[provider];
      const serverInfo = keyStatus?.providers?.[provider];
      if (localInfo?.configured || serverInfo?.source === 'browser_session') {
        saveSessionByokKeys({ [provider]: null }, rememberInBrowser);
        refreshLocalSnapshot();
        getApiKeyStatus()
          .then((r) => setKeyStatus(r))
          .catch(() => {});
        setFeedback({
          kind: 'ok',
          text: `Removed your personal ${provider.toUpperCase()} key from this browser.`,
        });
      } else {
        const res = await saveApiKeys({ clear_provider: provider });
        setKeyStatus(res);
        setFeedback({
          kind: 'ok',
          text: `Cleared ${provider.toUpperCase()} key from backend/.env.`,
        });
      }
    } catch (err) {
      setFeedback({ kind: 'err', text: err.message || 'Failed to clear key.' });
    } finally {
      setSavingKeys(false);
    }
  };

  const handleTestKeys = async () => {
    setTestingKeys(true);
    setFeedback(null);
    try {
      const res = await testApiKeys();
      setFeedback({
        kind: res.ok ? 'ok' : 'warn',
        text: res.message,
      });
    } catch (err) {
      setFeedback({ kind: 'err', text: err.message || 'Connection test failed.' });
    } finally {
      setTestingKeys(false);
    }
  };

  const selectedArticle = RESEARCH_ARTICLES.find((a) => a.id === selectedArticleId) || null;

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

          {/* Conceptual Scientific Figure */}
          <ResearchFigure articleId={selectedArticle.id} />

          <section className="space-y-4">
            <h2 className="qt-h2">Why it works</h2>
            {selectedArticle.whyItWorks.map((para, i) => (
              <p key={i} className="qt-body max-w-[65ch]">
                {para}
              </p>
            ))}
          </section>

          <section className="qt-panel space-y-3 p-6 sm:p-7">
            <h2 className="qt-h2">How InterviewMate applies this</h2>
            <ul className="space-y-2.5">
              {selectedArticle.howWeUseIt.map((item, i) => (
                <li key={i} className="qt-body flex items-start gap-2.5 max-w-[65ch]">
                  <CheckCircle2
                    size={17}
                    className="mt-1 shrink-0 text-[var(--status-success)]"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="border-l-2 border-[var(--interactive)] pl-5">
            <p className="qt-caption uppercase tracking-[0.1em] text-[var(--interactive)]">
              Practical takeaway
            </p>
            <p className="qt-body mt-1.5 max-w-[65ch] text-white">{selectedArticle.takeaway}</p>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-8">
            <button
              type="button"
              onClick={() => setSelectedArticleId(null)}
              className="qt-btn-secondary"
            >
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
              Evidence · Scientific Figures · API Keys
            </span>
            <h1 className="qt-display mt-3">
              <span className="text-white">Grounded in research.</span>{' '}
              <span className="text-[#A8A4B3]">Transparent by design.</span>
            </h1>
            <p className="qt-body mt-3 max-w-[62ch]">
              Explore clickable peer-reviewed summaries with conceptual diagrams, and configure
              optional free-tier API keys directly below without editing files by hand.
            </p>
          </div>
          <nav
            className="flex flex-wrap gap-5 text-[0.875rem] text-[var(--text-muted)]"
            aria-label="Page sections"
          >
            <a href="#evidence-papers" className="underline underline-offset-4 hover:text-white">
              Articles
            </a>
            <a href="#api-keys" className="underline underline-offset-4 hover:text-white">
              API Keys
            </a>
          </nav>
        </header>

        {/* Balanced 2x3 Clickable Article Library */}
        <section id="evidence-papers" className="scroll-mt-24">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="qt-h2">Research articles &amp; figures</h2>
            <span className="qt-caption">
              Click any card to read the article &amp; view its diagram
            </span>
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
                  <p className="qt-body mt-3 text-[0.95rem]">{article.summary}</p>
                </div>

                <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5">
                  <span className="inline-flex items-center gap-1.5 text-[0.875rem] font-medium text-white group-hover:text-[var(--interactive)]">
                    Read article &amp; figure <ArrowRight size={14} aria-hidden="true" />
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

        {/* Dedicated API Keys Upload & Live Status Manager (Strictly inside Research, NOT Profile!) */}
        <section id="api-keys" className="qt-panel scroll-mt-24 space-y-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <span className="qt-chip">
                <KeyRound size={12} className="text-[#E1F534]" aria-hidden="true" />
                Your Personal API Key (BYOK)
              </span>
              <h2 className="qt-h2">Use your own free API key</h2>
              <p className="qt-body max-w-[65ch] text-[0.95rem]">
                Every user brings their own free key. When you apply your key here, InterviewMate
                uses <strong>your key solely for your own requests</strong> — it is stored only in
                your browser and never saved on the shared server or exposed to other visitors.
              </p>

              <div className="inline-flex flex-wrap gap-1.5 rounded-[10px] border border-white/10 bg-black/40 p-1">
                <button
                  type="button"
                  onClick={() => setKeyMode('browser_session')}
                  className={`rounded-[7px] px-3 py-1.5 text-[12px] font-medium transition ${
                    keyMode === 'browser_session'
                      ? 'bg-[#E1F534] text-[#111114]'
                      : 'text-[#C8C6D2] hover:text-white'
                  }`}
                >
                  My Browser Key (Per-User)
                </button>
                {runningLocal && (
                  <button
                    type="button"
                    onClick={() => setKeyMode('backend_env')}
                    className={`rounded-[7px] px-3 py-1.5 text-[12px] font-medium transition ${
                      keyMode === 'backend_env'
                        ? 'bg-[#CBA6E8] text-[#111114]'
                        : 'text-[#C8C6D2] hover:text-white'
                    }`}
                  >
                    Local backend/.env
                  </button>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={loadStatus}
                disabled={checkingBackend}
                className="qt-btn-secondary min-h-[40px]"
              >
                <RefreshCw
                  size={14}
                  className={checkingBackend ? 'animate-spin' : ''}
                  aria-hidden="true"
                />
                {checkingBackend ? 'Checking...' : 'Refresh'}
              </button>
              <button
                type="button"
                onClick={handleTestKeys}
                disabled={testingKeys}
                className="qt-btn-secondary min-h-[40px] border-[var(--status-success)]/45 text-[var(--status-success)]"
              >
                <ShieldCheck size={14} aria-hidden="true" />
                {testingKeys ? 'Testing...' : 'Test Live AI'}
              </button>
            </div>
          </div>

          {statusError && (
            <p className="qt-caption flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-[var(--status-danger)]">
              <AlertTriangle size={15} aria-hidden="true" /> {statusError}
            </p>
          )}

          {/* Always render REAL provider status from browser + backend (never disappears when backend sleeps!) */}
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ['gemini', 'Gemini (Primary · Free)', 'aistudio.google.com/apikey'],
              ['groq', 'Groq (Backup + Whisper)', 'console.groq.com/keys'],
              ['openrouter', 'OpenRouter (Fallback)', 'openrouter.ai/keys'],
            ].map(([id, title, url]) => {
              const localInfo = localByok[id] || {};
              const serverInfo = keyStatus?.providers?.[id] || {};
              const configured = Boolean(localInfo.configured || serverInfo.configured);
              const hint = localInfo.configured ? localInfo.hint : serverInfo.hint;
              const locationLabel = localInfo.configured
                ? `Saved in browser ${localInfo.storage}`
                : serverInfo.source === 'server_env'
                  ? runningLocal
                    ? 'Local backend/.env'
                    : 'Server Env Var (Render)'
                  : 'Not configured';
              return (
                <div
                  key={id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-black/35 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[0.9rem] font-medium text-white">{title}</span>
                    {configured && (
                      <button
                        type="button"
                        onClick={() => handleClearKey(id)}
                        aria-label={`Clear ${id} key`}
                        className="text-[var(--text-muted)] hover:text-[var(--status-danger)]"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                  <p
                    className={`mt-1.5 text-[12px] font-mono ${configured ? 'text-[var(--status-success)]' : 'text-[var(--text-muted)]'}`}
                  >
                    {configured ? `Active ${hint || ''}` : 'Not set'}
                  </p>
                  <p className="mt-1 text-[11px] text-[#C8C6D2]">{locationLabel}</p>
                  <p className="qt-caption mt-0.5">{url}</p>
                </div>
              );
            })}
          </div>

          {/* Real Live Data & Storage Location Transparency Table */}
          <div className="rounded-xl border border-white/10 bg-[#0d0c13] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#CBA6E8]">
                Where your real data lives right now
              </span>
              <span className="text-[11px] text-[#9A97A6]">
                Mode:{' '}
                <strong className="text-white">
                  {runningLocal ? 'Localhost Dev' : 'Deployed (Vercel + Render)'}
                </strong>{' '}
                · API: <code className="text-[#C8C6D2]">{getApiBaseUrl()}</code>
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left text-[0.8rem]">
                <thead>
                  <tr className="border-b border-white/10 text-[#9A97A6]">
                    <th className="py-1.5 pr-3 font-medium">Data</th>
                    <th className="py-1.5 pr-3 font-medium">Live Count</th>
                    <th className="py-1.5 pr-3 font-medium">Stored In Browser?</th>
                    <th className="py-1.5 font-medium">Stored In Render?</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-[#C8C6D2]">
                  <tr>
                    <td className="py-2 pr-3 text-white">Personal API Key</td>
                    <td className="py-2 pr-3 tabular-nums">
                      {Object.values(localByok).filter((x) => x.configured).length} browser key(s)
                    </td>
                    <td className="py-2 pr-3 text-[#5FD6A8]">
                      Yes (localStorage or sessionStorage)
                    </td>
                    <td className="py-2 text-[#9A97A6]">No — passed per request only</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 text-white">Reports &amp; Scores</td>
                    <td className="py-2 pr-3 tabular-nums">{loadReports().length} report(s)</td>
                    <td className="py-2 pr-3 text-[#5FD6A8]">Yes (localStorage)</td>
                    <td className="py-2 text-[#9A97A6]">No (0 saved on server)</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 text-white">Account &amp; Profile</td>
                    <td className="py-2 pr-3">
                      {loadProfile().display_name || 'Anonymous'} (
                      {loadProfile().sessions?.length || 0} sessions)
                    </td>
                    <td className="py-2 pr-3 text-[#5FD6A8]">Yes (localStorage)</td>
                    <td className="py-2 text-[#9A97A6]">No (0 saved on server)</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 text-white">Video Recordings (.webm)</td>
                    <td className="py-2 pr-3 tabular-nums">
                      {vaultStats.videoCount} video(s) · {formatBytes(vaultStats.bytes)}
                    </td>
                    <td className="py-2 pr-3 text-[#5FD6A8]">Yes (IndexedDB, max 3)</td>
                    <td className="py-2 text-[#9A97A6]">No (0 bytes uploaded)</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-white/[0.08] pt-3">
              {[
                'Per-User HTTPS BYOK Headers',
                'X-Frame-Options: DENY',
                'nosniff · Referrer-Policy',
                'Per-IP Rate Limiting (429)',
                'Non-Root Docker Container',
                '0 Video Bytes Uploaded',
              ].map((badge) => (
                <span
                  key={badge}
                  className="inline-flex items-center gap-1 rounded-md border border-[#5FD6A8]/25 bg-[#5FD6A8]/[0.07] px-2 py-0.5 text-[11px] text-[#5FD6A8]"
                >
                  <ShieldCheck size={11} aria-hidden="true" /> {badge}
                </span>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleSaveKeys}
            className="space-y-4 border-t border-[var(--border-subtle)] pt-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="qt-caption">
                Active chain:{' '}
                <span className="text-white">
                  {keyStatus?.active_providers?.length
                    ? keyStatus.active_providers.join(' → ')
                    : 'Offline fallback (Edge TTS & local rubric active)'}
                </span>
              </p>
              <div>
                <input
                  ref={envInputRef}
                  type="file"
                  accept=".env,.txt"
                  onChange={handleEnvFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => envInputRef.current?.click()}
                  className="qt-btn-secondary min-h-[38px] text-[0.875rem]"
                >
                  <Upload size={14} aria-hidden="true" /> Import .env File
                </button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label htmlFor="key-gemini" className="qt-caption block">
                  GEMINI_API_KEY
                </label>
                <input
                  id="key-gemini"
                  type="password"
                  autoComplete="off"
                  value={geminiDraft}
                  onChange={(e) => setGeminiDraft(e.target.value)}
                  placeholder="AIza..."
                  className="qt-input mt-1.5 font-mono text-[0.875rem]"
                />
              </div>
              <div>
                <label htmlFor="key-groq" className="qt-caption block">
                  GROQ_API_KEY (optional)
                </label>
                <input
                  id="key-groq"
                  type="password"
                  autoComplete="off"
                  value={groqDraft}
                  onChange={(e) => setGroqDraft(e.target.value)}
                  placeholder="gsk_..."
                  className="qt-input mt-1.5 font-mono text-[0.875rem]"
                />
              </div>
              <div>
                <label htmlFor="key-openrouter" className="qt-caption block">
                  OPENROUTER_API_KEY (optional)
                </label>
                <input
                  id="key-openrouter"
                  type="password"
                  autoComplete="off"
                  value={openrouterDraft}
                  onChange={(e) => setOpenrouterDraft(e.target.value)}
                  placeholder="sk-or-..."
                  className="qt-input mt-1.5 font-mono text-[0.875rem]"
                />
              </div>
            </div>

            <div className="space-y-3 pt-1">
              {keyMode === 'browser_session' && (
                <label className="flex w-fit cursor-pointer items-center gap-2.5 text-[12.5px] text-[#C8C6D2]">
                  <input
                    type="checkbox"
                    checked={rememberInBrowser}
                    onChange={(e) => setRememberInBrowser(e.target.checked)}
                    className="h-4 w-4 accent-[#E1F534]"
                  />
                  <span>Remember my key in this browser (uncheck on shared/public computers)</span>
                </label>
              )}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <button type="submit" disabled={savingKeys} className="qt-btn-primary">
                  {savingKeys
                    ? 'Saving...'
                    : keyMode === 'browser_session'
                      ? rememberInBrowser
                        ? 'Save My Personal Key'
                        : 'Use Key for This Tab'
                      : 'Save Keys to backend/.env'}
                </button>
                <span className="qt-caption max-w-md text-right">
                  {keyMode === 'browser_session'
                    ? 'Your requests use your own key exclusively over HTTPS headers — never stored on the server or shared with anyone else.'
                    : 'Localhost only: writes directly to backend/.env on your computer (ignored by Git).'}
                </span>
              </div>
            </div>

            {feedback && (
              <p
                className={`qt-caption flex items-center gap-2 rounded-xl border px-4 py-2.5 ${
                  feedback.kind === 'ok'
                    ? 'border-[#5FD6A8]/35 bg-[#5FD6A8]/10 text-[#5FD6A8]'
                    : feedback.kind === 'err'
                      ? 'border-rose-400/35 bg-rose-500/10 text-[var(--status-danger)]'
                      : 'border-amber-400/35 bg-amber-500/10 text-[var(--status-warning)]'
                }`}
              >
                {feedback.kind === 'ok' ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                <span>{feedback.text}</span>
              </p>
            )}
          </form>
        </section>

        {/* Honest Limitations Strip */}
        <section className="qt-panel flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-[65ch]">
            <p className="qt-caption uppercase tracking-[0.1em] text-[var(--status-warning)]">
              Honest Limitations
            </p>
            <p className="qt-body mt-1 text-[0.95rem]">
              Observable practice signals only (pace, fillers, pauses, framing, concept coverage).
              Never claims to measure emotion, honesty, or personality, and never guarantees hiring
              outcomes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('setup')}
            className="qt-btn-primary shrink-0"
          >
            Start practice session
          </button>
        </section>
      </article>
    </main>
  );
}
