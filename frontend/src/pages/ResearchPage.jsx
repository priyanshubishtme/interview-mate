import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  ExternalLink,
  KeyRound,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import ResearchFigure from '../components/charts/ResearchDiagrams';
import {
  localKeysAllowed,
  isBankOnly,
  setBankOnly,
  saveSessionByokKeys,
  clearSessionByokKeys,
  getActiveUserKeyProviders,
  testApiKeys,
} from '../lib/api';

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
      'In live practice you hear one question at a time. You can also type an answer if dictation fails.',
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
    authors: 'Rehearse Lift Engineering Notes',
    title: 'How Zero-Base Scoring & the Dual AI Brain Work',
    venue: 'Open-Source Architecture',
    doi: null,
    summary:
      'How Rehearse Lift avoids inflated scores, handles missing API keys gracefully, and routes live LLMs with transparent fallback layers.',
    whyItWorks: [
      'A transcript can include the expected words while the underlying claim is wrong.',
      'Review reasoning against the example and test the claim. Camera and delivery metrics have zero weight in the overall score.',
    ],
    howWeUseIt: [
      'Live AI mode (Gemini → Groq → OpenRouter): custom resume-grounded plans, contextual follow-ups, semantic grading, and server voice STT.',
      'Offline mode (0 keys): deterministic resume parsing, 7 role banks, metric-aware follow-ups, stem-aware keyword checking, and free Edge neural voices.',
    ],
    takeaway:
      'On localhost, paste a Gemini key in the API Keys panel below whenever you want live LLM follow-ups and server STT backup.',
  },
];

function KeyPanel() {
  const [bank, setBank] = useState(isBankOnly);
  const [message, setMessage] = useState('');
  const [active, setActive] = useState(getActiveUserKeyProviders);
  return (
    <section id="api-keys" className="qt-panel scroll-mt-24 space-y-5 p-6">
      <h2 className="qt-h2 flex gap-3 items-center">
        <KeyRound />
        Personal API keys
      </h2>
      <label className="block">
        <input
          type="checkbox"
          checked={bank}
          onChange={(e) => {
            setBankOnly(e.target.checked);
            setBank(e.target.checked);
            setActive(getActiveUserKeyProviders());
            setMessage('');
          }}
        />{' '}
        Use only the question bank and local scoring for this page session
      </label>
      <p className="qt-caption">
        This disables language models and server transcription, including server keys. Resume
        parsing still uses your backend. Browser dictation and Edge voice playback may use the
        internet.
      </p>
      {!localKeysAllowed() ? (
        <p>Open the app and API on localhost to use personal keys.</p>
      ) : (
        <>
          <p className="qt-body">
            Optional. Keys stay in this page’s memory until you refresh, sign out or clear them. The
            local backend contacts the selected providers with your resume, job and answers. Gemini
            or Groq can also receive audio for transcription. Browser dictation and Edge voices may
            use online services even without keys.
          </p>
          <form
            autoComplete="off"
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              try {
                saveSessionByokKeys(Object.fromEntries(new FormData(e.currentTarget)));
                setActive(getActiveUserKeyProviders());
                setBank(false);
                e.currentTarget.reset();
                setMessage('Key selection updated.');
              } catch (err) {
                setMessage(err.message);
              }
            }}
          >
            <div className="grid gap-3 md:grid-cols-3">
              {['gemini', 'groq', 'openrouter'].map((k) => (
                <label key={k} className="capitalize">
                  {k}
                  <input
                    type="password"
                    name={k}
                    autoComplete="new-password"
                    placeholder={active.includes(k) ? 'Active in memory' : 'Optional key'}
                    className="qt-input mt-2"
                  />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-3">
              <button className="qt-btn-primary">Replace active keys</button>
              <button
                type="button"
                className="qt-btn-secondary"
                onClick={async () => {
                  try {
                    setMessage((await testApiKeys()).message);
                  } catch (e) {
                    setMessage(e.message);
                  }
                }}
              >
                Test providers
              </button>
              <button
                type="reset"
                className="qt-btn-secondary"
                onClick={() => {
                  clearSessionByokKeys();
                  setActive([]);
                  setMessage('Personal keys cleared.');
                }}
              >
                Clear keys
              </button>
            </div>
            <p role="status">
              {message}{' '}
              {active.length
                ? 'Active personal keys · ' + active.join(', ')
                : 'No personal keys. Server settings apply unless bank-only mode is selected.'}
            </p>
          </form>
        </>
      )}
    </section>
  );
}
export default function ResearchPage({ initialSection, onNavigate, onStatusChange }) {
  const page =
    initialSection === 'api-keys'
      ? 'API keys'
      : initialSection === 'data-flow'
        ? 'Data flow'
        : 'Research';
  const setPage = (name) => onNavigate('research', name.toLowerCase().replace(' ', '-'));
  const [search, setSearch] = useState('');
  const [selectedArticleId, setSelectedArticleId] = useState(null);
  useEffect(() => {
    onStatusChange?.('ready');
  }, [onStatusChange]);
  function openArticle(id) {
    setSelectedArticleId(id);
    window.scrollTo(0, 0);
  }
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
            <h2 className="qt-h2">How Rehearse Lift applies this</h2>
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
      <article className="relative z-10 mx-auto max-w-5xl space-y-6">
        <header>
          <h1 className="qt-display">Research &amp; API keys</h1>
        </header>
        <nav className="flex flex-wrap gap-2" aria-label="Research sections">
          {['Research', 'Data flow', 'API keys'].map((name) => (
            <button
              key={name}
              className={page === name ? 'qt-btn-primary' : 'qt-btn-secondary'}
              aria-pressed={page === name}
              onClick={() => setPage(name)}
            >
              {name}
            </button>
          ))}
        </nav>
        {page === 'Data flow' && (
          <section className="space-y-4">
            <h2 className="qt-h2">Where your data goes</h2>
            <div className="qt-panel grid items-center gap-3 p-5 md:grid-cols-[1fr_auto_1fr_auto_1fr] text-sm">
              <div>
                <strong className="text-[#5fd6a8]">Your browser</strong>
                <p className="mt-2">Camera checks · IndexedDB recordings</p>
              </div>
              <span className="text-[#cba6e8]">↔</span>
              <div>
                <strong className="text-[#e1f534]">Interview server</strong>
                <p className="mt-2">Resume parsing · Questions · Scoring</p>
              </div>
              <span className="text-[#cba6e8]">↔</span>
              <div>
                <strong className="text-[#cba6e8]">Online services</strong>
                <p className="mt-2">Speech · Optional AI feedback</p>
              </div>
            </div>
            {[
              [
                'Resume & job',
                'Browser → Interview server',
                'The server extracts your resume and builds a plan. Bank mode uses local questions and scoring.',
              ],
              [
                'Camera & microphone',
                'Camera → Browser',
                'Face checks run on this device. Browser dictation may use an online service. Optional server transcription sends audio to Gemini or Groq.',
              ],
              [
                'Questions & voice',
                'Server → Selected provider',
                'With AI enabled, providers may receive resume details, role and answers. Edge receives the text it reads aloud. Personal keys stay in page memory and travel to the local server for requests.',
              ],
              [
                'Report & replay',
                'Browser → IndexedDB',
                'This browser stores transcripts, scores, events and up to three recordings per account. Drafts and report summaries also use local storage. Clearing site data removes your history.',
              ],
            ].map(([title, path, body]) => (
              <article
                className="grid gap-3 border-b border-white/10 py-5 md:grid-cols-[1fr_2fr]"
                key={title}
              >
                <div>
                  <h3>{title}</h3>
                  <p className="mt-2 text-sm text-[#cba6e8]">{path}</p>
                </div>
                <p className="qt-body">{body}</p>
              </article>
            ))}
          </section>
        )}
        {page === 'API keys' && <KeyPanel />}
        {page === 'Research' && (
          <section id="evidence-papers" className="scroll-mt-24">
            <input
              type="search"
              className="qt-input mb-5"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search evidence, metrics and coaching methods"
              aria-label="Search research"
            />
            {search &&
              !RESEARCH_ARTICLES.some((a) =>
                JSON.stringify(a).toLowerCase().includes(search.toLowerCase().trim()),
              ) && <p>No matching articles. Try “feedback” or “speech”.</p>}
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="qt-h2">Research articles &amp; figures</h2>
              <span className="qt-caption">
                Click any card to read the article &amp; view its diagram
              </span>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              {RESEARCH_ARTICLES.filter((article) =>
                JSON.stringify(article).toLowerCase().includes(search.toLowerCase().trim()),
              ).map((article) => (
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
        )}
      </article>
    </main>
  );
}
