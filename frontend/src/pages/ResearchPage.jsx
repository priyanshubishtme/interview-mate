import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  ExternalLink,
  KeyRound,
  CheckCircle2,
} from 'lucide-react';
import ArchitectureDiagram from '../components/charts/ArchitectureDiagram';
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

const rehearsal = {
  'mach-2013': [
    'The replay sounds rushed',
    'I built the feature and ran tests and then we shipped it.',
    'I owned the release. I ran a rollback test before we shipped.',
    'Play both versions once. Can you hear the decision without reading the transcript?',
  ],
  'roediger-2006': [
    'You recognize a solution but cannot explain it',
    'I remember this uses a map.',
    'I store each value as a key. For each new value I check whether its complement is already there.',
    'Close your notes. Trace the algorithm for [3, 4, 6] and a target of 10. Check your answer, then repeat tomorrow.',
  ],
  'ericsson-1993': [
    'Your result is hard to find',
    'We did a lot of testing.',
    'I replayed the failing request against the fix. This time the duplicate was rejected.',
    'Record the same story twice. Change only the evidence sentence and check which version a listener can verify.',
  ],
  'mccarthy-2004': [
    'You freeze at an ambiguous question',
    'I am not sure where to start.',
    'Could I check whether we care more about read speed or fresh data? That changes the design I would choose.',
    'Pause for one breath. Name one missing constraint. Ask a specific question, then state the assumption you will use.',
  ],
  'bandura-1977': [
    'A long answer feels out of reach',
    'I need to explain the whole project.',
    'I designed the retry logic. Let me show you the failure it prevents.',
    'First rehearse just that opening. Add an example on the second attempt and a trade-off on the third.',
  ],
  'zero-base-engine': [
    'A keyword match needs checking',
    'I would use a left join.',
    'I start with customers and left join orders on customer ID. A customer without orders stays in the result with null order fields.',
    'Predict the output for one customer with two orders and one with none. Verify that the query returns three rows.',
  ],
};
function KeyPanel() {
  const [testing, setTesting] = useState(false);
  const [checks, setChecks] = useState([]);
  const [bank, setBank] = useState(isBankOnly);
  const [message, setMessage] = useState('');
  const [active, setActive] = useState(getActiveUserKeyProviders);
  const [showKeys, setShowKeys] = useState(false);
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
          disabled={testing}
          onChange={(e) => {
            setBankOnly(e.target.checked);
            setBank(e.target.checked);
            setActive(getActiveUserKeyProviders());
            setMessage('');
            setChecks([]);
            setShowKeys(false);
          }}
        />{' '}
        Bank-only mode
      </label>
      <p className="qt-caption">
        Clears personal keys and skips AI and server transcription. Resume parsing still uses the
        API.
      </p>
      {!localKeysAllowed() ? (
        <p>Open the app and API on localhost to use personal keys.</p>
      ) : (
        <>
          <p className="qt-body">
            Optional · Keys stay in tab memory until refresh, sign-out or removal.
          </p>
          <form
            key={String(bank)}
            autoComplete="off"
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              try {
                saveSessionByokKeys(Object.fromEntries(new FormData(e.currentTarget)));
                setActive(getActiveUserKeyProviders());
                setBank(false);
                e.currentTarget.reset();
                setMessage('');
                setChecks([]);
                setShowKeys(false);
              } catch (err) {
                setMessage(err.message);
              }
            }}
          >
            <p className="qt-caption">
              Applying replaces the active set. Leave a provider blank to remove it.
            </p>
            <div className="grid gap-3 md:grid-cols-3">
              {['gemini', 'groq', 'openrouter'].map((k) => (
                <label key={k} className="capitalize">
                  {k}
                  <input
                    type={showKeys ? 'text' : 'password'}
                    name={k}
                    autoComplete="new-password"
                    placeholder={active.includes(k) ? 'Active in memory' : 'Optional key'}
                    className="qt-input mt-2"
                  />
                </label>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showKeys}
                onChange={(e) => setShowKeys(e.target.checked)}
              />{' '}
              Show keys while editing
            </label>
            <div className="flex flex-wrap gap-3">
              <button className="qt-btn-primary" disabled={testing}>
                Apply keys
              </button>
              <button
                type="button"
                className="qt-btn-secondary"
                disabled={bank || testing}
                onClick={async (event) => {
                  if (
                    [...new FormData(event.currentTarget.form).values()].some((v) =>
                      String(v).trim(),
                    )
                  ) {
                    setMessage('Apply your keys before testing.');
                    return;
                  }
                  try {
                    setTesting(true);
                    setChecks([]);
                    setMessage('Checking providers…');
                    const result = await testApiKeys();
                    setChecks(result.diagnostics || []);
                    setMessage(
                      result.diagnostics?.length ? 'Provider check complete.' : result.message,
                    );
                  } catch (e) {
                    setMessage(e.message);
                  } finally {
                    setTesting(false);
                  }
                }}
              >
                {testing ? 'Testing…' : 'Test providers'}
              </button>
              <button
                type="reset"
                disabled={testing}
                className="qt-btn-secondary"
                onClick={() => {
                  clearSessionByokKeys();
                  setActive([]);
                  setMessage('');
                  setChecks([]);
                  setShowKeys(false);
                }}
              >
                Clear keys
              </button>
            </div>
            <ul className="space-y-2">
              {checks.map((item) => (
                <li
                  key={item.provider}
                  className="flex justify-between rounded-xl bg-white/5 p-3 text-sm"
                >
                  <span className="capitalize">{item.provider}</span>
                  <span className={item.ok ? 'text-emerald-300' : 'text-amber-300'}>
                    {item.ok
                      ? 'Connected · ' + item.latency_ms + ' ms'
                      : 'Failed · Check credentials and quota'}
                  </span>
                </li>
              ))}
            </ul>
            <p role="status">
              {message}{' '}
              {bank
                ? 'Bank-only mode active.'
                : active.length
                  ? 'Active personal keys · ' + active.join(', ')
                  : 'No personal keys active.'}
            </p>
          </form>
        </>
      )}
    </section>
  );
}
export default function ResearchPage({ initialSection, onNavigate, onStatusChange }) {
  const page =
    initialSection === 'key-security'
      ? 'Key security'
      : initialSection === 'api-keys'
        ? 'API keys'
        : initialSection === 'data-flow'
          ? 'Data flow'
          : 'Research';
  const setPage = (name) =>
    onNavigate('research', name === 'Research' ? null : name.toLowerCase().replace(' ', '-'));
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
        <article className="relative z-10 mx-auto max-w-6xl space-y-8 reader">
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

          <section className="qt-panel p-6 sm:p-8 space-y-4">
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

          <ResearchFigure articleId={selectedArticle.id} />
          <section className="speech-example">
            <p className="eyebrow">Try it aloud</p>
            <h2 className="qt-h2">{rehearsal[selectedArticle.id][0]}</h2>
            {['First take', 'Revision', 'Your drill'].map((label, i) => (
              <div key={label}>
                <span>{label}</span>
                <p>{rehearsal[selectedArticle.id][i + 1]}</p>
              </div>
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
        </article>
      </main>
    );
  }

  return (
    <main className="qt-page px-5 pb-12 pt-6">
      <div className="film-grain pointer-events-none fixed inset-0" />
      <article className="relative z-10 mx-auto max-w-6xl space-y-6">
        <header>
          <h1 className="qt-display">Research &amp; settings</h1>
        </header>
        <nav className="flex flex-wrap gap-2" aria-label="Research sections">
          {['Research', 'API keys', 'Key security'].map((name) => (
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
        {page === 'Key security' && (
          <section className="qt-panel p-6 space-y-5">
            <ShieldCheck size={32} className="text-emerald-300" />
            <h2 className="qt-h2">Where your keys go</h2>
            {[
              [
                '01',
                'Your tab',
                'Personal keys require a local app and API. Applying a key clears the field and keeps the value in memory. Refreshing, signing out, clearing keys or switching to bank-only mode removes it.',
              ],
              [
                '02',
                'Local API',
                'Interview requests and provider tests use headers. Only Gemini and Groq keys can also accompany transcription requests. Keys stay out of resume uploads, the question library, reports and recordings.',
              ],
              [
                '03',
                'Provider',
                'The local server contacts the selected provider over the internet. Resume text, answers and job details can leave your device. Transcription may send audio.',
              ],
              [
                '04',
                'Your controls',
                'Masking hides characters on screen. Browser developer tools can still inspect headers. Use a trusted browser, limit provider spending and revoke any exposed key with the provider.',
              ],
            ].map(([i, title, body]) => (
              <div key={i} className="border-t border-white/10 pt-4">
                <h3 className="font-semibold">
                  <span className="text-[#cba6e8] mr-3">{i}</span>
                  {title}
                </h3>
                <p className="qt-body mt-2 max-w-prose">{body}</p>
              </div>
            ))}
          </section>
        )}
        {page === 'Data flow' && <ArchitectureDiagram />}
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
            {(!search ||
              'data flow architecture privacy video audio resume keys storage'.includes(
                search.toLowerCase().trim(),
              )) && (
              <button className="resource-row mb-5" onClick={() => setPage('Data flow')}>
                <span className="eyebrow">Architecture</span>
                <span>
                  <b>How your data moves</b>
                  <small>Trace video, audio, resume text and API requests.</small>
                </span>
                <ArrowRight size={18} />
              </button>
            )}
            {search &&
              !'data flow architecture privacy video audio resume keys storage'.includes(
                search.toLowerCase().trim(),
              ) &&
              !RESEARCH_ARTICLES.some((a) =>
                JSON.stringify(a).toLowerCase().includes(search.toLowerCase().trim()),
              ) && <p>No matching articles. Try “feedback” or “speech”.</p>}
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="qt-h2">Research articles</h2>
            </div>

            <div className="space-y-3">
              {RESEARCH_ARTICLES.filter((article) =>
                JSON.stringify(article).toLowerCase().includes(search.toLowerCase().trim()),
              ).map((article) => (
                <button
                  key={article.id}
                  className="resource-row"
                  onClick={() => openArticle(article.id)}
                >
                  <span className="eyebrow">{article.tag}</span>
                  <span>
                    <b>{article.summary}</b>
                    <small>
                      {article.title} · {article.authors}
                    </small>
                  </span>
                  <span className="inline-flex gap-2 items-center text-sm text-[#e1f534]">
                    Read full article <ArrowRight size={16} />
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </article>
    </main>
  );
}
