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
    readTime: '2 min read',
    authors: 'Hoque, M. E. et al. (2013) · MIT Media Lab',
    title: 'MACH: My Automated Conversation coacH',
    venue: 'ACM UbiComp 2013',
    doi: 'https://www.media.mit.edu/publications/mach-my-automated-conversation-coach/',
    summary: 'How to turn a replay into useful feedback',
    whyItWorks: [
      'The MACH project explored a virtual conversation partner that could respond to a speaker and display feedback after practice. Its designers studied interview rehearsal. The study concerned their own system, participants and evaluation procedure. It does not validate a Rehearse Lift score.',
      'Consider the answer “We made the page faster.” A replay can reveal whether the listener ever heard who made the change or how it was checked. A speech-rate graph cannot answer either question. First listen for the claim, then use the transcript to locate the evidence.',
      'Listen to the first sentence without watching the video. If it gives the context but hides the decision, start the next take with the decision. Compare the two versions using the same prompt and check that the reason still makes sense.',
    ],
    howWeUseIt: [
      'Open a saved recording in History and find one project answer.',
      'Use the timestamps to compare the words with the audio. Correct any mistaken transcription before judging yourself.',
    ],
    takeaway:
      'Try “I cached the dashboard query because it ran on every refresh.” Follow with the measurement you actually made.',
  },
  {
    id: 'roediger-2006',
    num: '02',
    tag: 'Retrieval Practice',
    readTime: '2 min read',
    authors: 'Roediger, H. L., & Karpicke, J. D. (2006)',
    title: 'Test-Enhanced Learning: Taking Memory Tests Improves Long-Term Retention',
    venue: 'Psychological Science, 17(3), 249–255',
    doi: 'https://doi.org/10.1111/j.1467-9280.2006.01693.x',
    summary: 'Why closing your notes can expose a gap',
    whyItWorks: [
      'Roediger and Karpicke compared studying passages again with trying to recall them. On delayed tests, prior retrieval benefited recall. The result was about memory for the studied material. It does not say that reciting a prepared script improves hiring outcomes.',
      'Try explaining a left join without a query in front of you. Could you describe the output when a customer has no orders? If that case is missing, look it up and then close the reference before explaining it again.',
      'Change the example on your next attempt. Use departments without employees instead of customers without orders. Being able to explain which rows survive the join is more informative than remembering the exact words of the first explanation.',
    ],
    howWeUseIt: [
      'Start in Question prep, write down a prompt and close the answer outline.',
      'Give the answer aloud, check it against a worked example and repeat later with changed inputs.',
    ],
    takeaway:
      'Tomorrow, draw two tiny tables from memory and predict the result before running the query.',
  },
  {
    id: 'ericsson-1993',
    num: '03',
    tag: 'Deliberate Practice',
    readTime: '2 min read',
    authors: 'Ericsson, K. A., Krampe, R. T., & Tesch-Römer, C. (1993)',
    title: 'The Role of Deliberate Practice in the Acquisition of Expert Performance',
    venue: 'Psychological Review, 100(3), 363–406',
    doi: 'https://doi.org/10.1037/0033-295X.100.3.363',
    summary: 'Make each rehearsal test one skill',
    whyItWorks: [
      'Ericsson, Krampe and Tesch-Römer described practice organized specifically to improve performance. Their research on expertise did not establish a universal number of hours for mastering interviews. A practical adaptation is to isolate one difficult step and get informative feedback about that step.',
      'Suppose you can implement a sliding window but struggle to explain why it works. Repeating the entire interview spends most of your time on unrelated tasks. Instead, trace one input aloud, pointing out the condition that stays true after each update.',
      'Use a second input that challenges the condition. For example, if your approach relies on a sum increasing when you extend a window, try adding a negative number. A useful improvement is naming the assumption before the interviewer has to ask.',
    ],
    howWeUseIt: [
      'Choose a missed concept in Answers. Identify the exact sentence where the reasoning jumped ahead.',
      'Repeat the explanation and test it with an edge case. Check the reasoning independently of the score.',
    ],
    takeaway:
      'Finish with the sentence “This works because …” and name one condition under which it would fail.',
  },
  {
    id: 'mccarthy-2004',
    num: '04',
    tag: 'Interview Anxiety',
    readTime: '2 min read',
    authors: 'McCarthy, J. M., & Goffin, R. D. (2004)',
    title: 'Measuring Job Interview Anxiety: Beyond Weak Knees and Sweaty Palms',
    venue: 'Personnel Psychology, 57(3), 607–637',
    doi: 'https://doi.org/10.1111/j.1744-6570.2004.00002.x',
    summary: 'When an answer stalls, identify the obstacle',
    whyItWorks: [
      'McCarthy and Goffin investigated interview anxiety using a multidimensional questionnaire. Concerns about appearance, communication, interaction, performance and behaviour can be different experiences. A camera frame or speaking speed cannot tell us which concern a person has.',
      'Imagine a long pause after a system-design question. The speaker might be organizing requirements, waiting for audio, translating a term or feeling uncertain. Those explanations call for different responses. Review the actual recording before deciding what to practise.',
      'For an unclear prompt, ask “Should I optimize for the number of reads or for write latency?” For a missing fact, say “I have not used that feature. I would check its failure behaviour with a small test.” This lets the interviewer hear your reasoning without inventing an answer.',
    ],
    howWeUseIt: [
      'Compare a pause with the surrounding transcript. Treat device issues separately from answer quality.',
      'Try a short warm-up. Rehearse a clarification, a known fact and a way to verify what is uncertain.',
    ],
    takeaway: 'Practise asking for a moment to think, then state your first assumption aloud.',
  },
  {
    id: 'bandura-1977',
    num: '05',
    tag: 'Confidence & Mastery',
    readTime: '2 min read',
    authors: 'Bandura, A. (1977)',
    title: 'Self-Efficacy: Toward a Unifying Theory of Behavioral Change',
    venue: 'Psychological Review, 84(2), 191–215',
    doi: 'https://doi.org/10.1037/0033-295X.84.2.191',
    summary: 'Build confidence around a specific task',
    whyItWorks: [
      'Bandura described self-efficacy as a belief about being able to carry out a task. The paper discusses experience, observation, encouragement and physical reactions as possible sources of that belief. A technical score is not a direct measurement of it.',
      'Replace “I need to be confident” with a task you can check, such as “I can explain one difficult decision from my project without reading notes.” Try a familiar question first. Then ask a follow-up that changes one constraint.',
      'If the second attempt breaks down, find the missing step. Perhaps the first answer named the tool but never compared an alternative. Rehearse just that comparison and revisit the question on a different day. A lower score on a harder prompt need not mean you learned less.',
    ],
    howWeUseIt: [
      'Use the same role and difficulty for comparisons in History.',
      'Raise one constraint at a time, such as a tighter deadline or a larger input, while keeping the central project the same.',
    ],
    takeaway: 'Write down one thing you can now explain and the next follow-up you want to handle.',
  },
  {
    id: 'zero-base-engine',
    num: '06',
    tag: 'System Transparency',
    readTime: '2 min read',
    authors: 'Rehearse Lift Engineering Notes',
    title: 'Inside the Rehearse Lift scoring rubric',
    venue: 'Open-Source Architecture',
    doi: null,
    summary: 'What the score can and cannot tell you',
    whyItWorks: [
      'The local scorer compares the transcript with the expected concepts for the question. It also looks for signs of reasoning, role vocabulary, detail and examples. A keyword match can miss a synonym or reward a mistaken statement. A high result is a reason to inspect the answer, not a factual certificate.',
      'The overall score combines technical depth at 55% with relevance at 45%, normalized over measured dimensions. Two substantive answers are required for a session score. Individual responses remain available for review. With a configured language model, the server requests an assessment and falls back to the local rubric if it cannot use the result.',
      'Speech timing and camera observations are separate practice aids. They never lower the answer score. A face detector missing a frame is evidence about the image, not proof that the candidate left or used outside help.',
    ],
    howWeUseIt: [
      'Compare one actual answer with the expected concept list. Check the proposed correction with documentation or a small test.',
      'Use the Scoring tab for the formula and Delivery for coaching signals.',
    ],
    takeaway:
      'Keep the statement you can defend. Rewrite the unsupported claim with a checkable example.',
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
            setMessage(e.target.checked ? 'Personal keys cleared. Bank mode is active.' : '');
          }}
        />{' '}
        Use only the question bank and local scoring for this page session
      </label>
      <p className="qt-caption">
        Selecting this clears active personal keys and disables language models and server
        transcription, including server keys. Resume parsing still uses your backend. Browser
        dictation and Edge voice playback may use the internet.
      </p>
      {!localKeysAllowed() ? (
        <p>Open the app and API on localhost to use personal keys.</p>
      ) : (
        <>
          <p className="qt-body">
            Optional. Keys stay in this page’s memory until you refresh, sign out or clear them. The
            local backend contacts the selected providers with your resume, job and answers. Gemini
            or Groq can also receive audio for transcription. Browser dictation and Edge voices may
            use online services even without keys. Keys travel in request headers. Anyone with
            access to this page’s developer tools or a privileged extension could read them. Use a
            trusted browser and a restricted key. Clearing a key here does not revoke it at the
            provider.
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
                disabled={bank}
                onClick={async (event) => {
                  if (
                    [...new FormData(event.currentTarget.form).values()].some((v) =>
                      String(v).trim(),
                    )
                  ) {
                    setMessage('Apply your entries with Replace active keys before testing.');
                    return;
                  }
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
  const selectedArticleId = initialSection;
  useEffect(() => {
    onStatusChange?.('ready');
  }, [onStatusChange]);
  function openArticle(id) {
    onNavigate('research', id);
    window.scrollTo(0, 0);
  }
  const selectedArticle = RESEARCH_ARTICLES.find((a) => a.id === selectedArticleId) || null;

  if (selectedArticle) {
    return (
      <main className="qt-page research-detail px-5 pb-12 pt-6">
        <div className="film-grain pointer-events-none fixed inset-0" />
        <article className="relative z-10 mx-auto max-w-6xl space-y-8">
          <button
            type="button"
            onClick={() => onNavigate('research')}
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
            <h1 className="qt-display">{selectedArticle.summary}</h1>
            <p>{selectedArticle.title}</p>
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
                Read the source <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
          </header>

          {/* Conceptual Scientific Figure */}
          <ResearchFigure articleId={selectedArticle.id} />

          <section className="space-y-4">
            <h2 className="qt-h2">
              {selectedArticle.doi
                ? 'From the study to your next interview'
                : 'How the rubric works'}
            </h2>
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
              onClick={() => onNavigate('research')}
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
    <main className="qt-page px-5 pb-12 pt-6">
      <div className="film-grain pointer-events-none fixed inset-0" />
      <article className="relative z-10 mx-auto max-w-6xl space-y-6">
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
            <p className="qt-body">
              Follow each row from capture to its destination. The interview server runs on your
              machine only when you use the local backend. Bank mode still uses that server.
            </p>
            <div className="space-y-4" aria-label="Architecture by data type">
              {[
                [
                  'Camera and recording',
                  'Video and microphone → browser recorder',
                  'Local camera checks · MediaPipe downloads model files from Google',
                  'IndexedDB · up to three saved recordings. No video upload by this app.',
                ],
                [
                  'Voice and transcription',
                  'Microphone → browser dictation',
                  'The browser may contact its own speech service. If transcription fails and server transcription is enabled, an audio clip goes to the API.',
                  'Groq or Gemini can receive that clip. The spoken question text goes to Edge TTS for online playback.',
                ],
                [
                  'Resume and answers',
                  'PDF, DOCX or text → interview API',
                  'The server extracts resume text and prepares questions. Local bank mode skips language models.',
                  'With AI enabled, configured providers may receive resume text, job details, interview transcripts and coaching context.',
                ],
                [
                  'Personal API keys',
                  'Password fields → page memory',
                  'Localhost requests use private headers for AI operations and connection tests. No keys go in URLs or saved profiles.',
                  'The local API authenticates to each selected provider over HTTPS. Clear keys or reload to remove the browser copy.',
                ],
                [
                  'Feedback and history',
                  'Turn text, speech metrics, camera statistics and event times → API',
                  'The API returns the report. The browser stores the session in IndexedDB.',
                  'Local storage holds your setup draft, recent reports and progress. The question sheet uses session storage. Clearing site data deletes these copies.',
                ],
              ].map(([title, ...steps]) => (
                <section key={title} className="qt-panel p-5">
                  <h3 className="qt-h2 mb-4">{title}</h3>
                  <ol className="grid md:grid-cols-3 gap-6">
                    {steps.map((text, i) => (
                      <li
                        key={text}
                        className="relative rounded-xl border border-white/10 p-4 bg-black/30 text-sm leading-relaxed"
                      >
                        <strong className="mb-2 block text-[#cba6e8]">
                          {['Input', 'Processing', 'Destination'][i]}
                        </strong>
                        {text}
                        {i < 2 && (
                          <span
                            className="absolute left-1/2 top-full md:top-1/2 md:left-full md:pl-1 text-[#e1f534] rotate-90 md:rotate-0"
                            aria-hidden="true"
                          >
                            →
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
            <p className="qt-body">
              Local profiles separate history on this browser. They do not encrypt the database.
              Anyone with access to the browser profile or developer tools may be able to read it.
            </p>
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
                      {article.summary}
                    </h3>
                    <p className="qt-body mt-2">{article.title}</p>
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
                        Source <ExternalLink size={11} aria-hidden="true" />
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
