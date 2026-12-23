import { downloadWorkbook } from '../lib/workbook';
const topicOf = (q) =>
  q.includes('Example:')
    ? 'Coding'
    : /^(Tell me|Describe|What would)/.test(q)
      ? 'Behavioral'
      : /SQL|join|database|quer(y|ies)|schema|index |employees|customers|migration/i.test(q)
        ? 'Data and SQL'
        : 'Technical interview';

import React, { useState } from 'react';
import { getBanks } from '../lib/api';
const links = [
  [
    'TCS NQT · Community practice with worked solutions',
    'https://github.com/divyansh1502/Aptitude/blob/main/05-company-wise/tcs-nqt/previous-questions.md',
  ],
  [
    'Infosys · HackWithInfy sample and community Java solution',
    'https://github.com/itsmeheisenberg/HackWithInfy',
  ],
  [
    'Google · Technical internship interview guide',
    'https://services.google.com/fh/files/misc/preparing_for_google_technical_internship_interviews.pdf',
  ],
  [
    'Atlassian · Engineering interview guide',
    'https://www.atlassian.com/company/careers/resources/interviewing/engineering',
  ],
  [
    'Adobe · Preparing your resume and interview',
    'https://www.adobe.com/acrobat/resources/resume-preparation-research.html',
  ],
  [
    'Accenture · Skills interview',
    'https://www.accenture.com/ae-en/blogs/blogs-careers/getting-ready-for-the-skills-interview',
  ],
  [
    'Accenture · Behavioral interview',
    'https://www.accenture.com/bg-en/blogs/blogs-careers/how-to-prepare-for-a-behavioral-interview',
  ],
  [
    'Infosys · 2025 sample questions',
    'https://www.infosys.com/careers/hackwithinfy/2025/sample-questions_hwi.pdf',
  ],
  [
    'TCS iON · Cognitive assessment and sample test',
    'https://www.tcsion.com/hub/national-qualifier-test/cognitive-ability/',
  ],
  [
    'Infosys · 2024 sample problems',
    'https://www.infosys.com/careers/hackwithinfy/2024/images/sample-questions_hwi.pdf',
  ],
  [
    'Carnegie Mellon · Technical interviews',
    'https://www.cmu.edu/career/documents/quick-tips/quick_tips_technical_interviews_2024.pdf',
  ],
  [
    'Penn State · Technical interview tips',
    'https://ist.psu.edu/assets/uploads/documents/technical-interview-tips.pdf',
  ],
  [
    'Furman · STAR examples',
    'https://www.furman.edu/career-services/wp-content/uploads/sites/81/2021/11/STAR_Method_Interview_Preparation_Guide.pdf',
  ],
  [
    'UC Riverside · Interview workbook',
    'https://studentdocs.ucr.edu/career-center/uc-riverside_career-center_ace-the-interview.pdf',
  ],
  [
    'James Madison · Technical practice',
    'https://www.jmu.edu/career/students/career-prep/interviews/technical-interview.pdf',
  ],

  ['TCS NQT pattern and sections', 'https://www.tcs.com/careers/india/tcs-all-india-nqt-hiring'],
  [
    'TCS official sample question paper',
    'https://www.tcs.com/content/dam/global-tcs/en/pdfs/who-we-are/careers/tcs-smarthiring-sample-question-paper.pdf',
  ],
  [
    'Infosys HackWithInfy sample questions',
    'https://www.infosys.com/careers/hackwithinfy/2026/sample-questions_hwi.pdf',
  ],
  [
    'Cognizant official interview preparation guide',
    'https://careers.cognizant.com/media/1gjpizmr/interview-preparation-tips.pdf',
  ],
  [
    'Microsoft technical interview guidance',
    'https://careers.microsoft.com/v2/global/en/hiring-tips/technical-interviewing',
  ],
  [
    'Amazon software development topics',
    'https://www.amazon.jobs/content/en-gb/how-we-hire/interview-prep/software-development-topics',
  ],
  [
    'System Design Primer · scalability exercises',
    'https://github.com/donnemartin/system-design-primer',
  ],
  [
    'Front End Interview Handbook · UI engineering',
    'https://github.com/yangshun/front-end-interview-handbook',
  ],
  ['GitHub · Tech Interview Handbook', 'https://github.com/yangshun/tech-interview-handbook'],
  [
    'OPM · Structured interviews',
    'https://www.opm.gov/policy-data-oversight/assessment-and-selection/other-assessment-methods/structured-interviews/',
  ],
];
const plans = {
  Google:
    'Walk through an example before optimizing. Show the invariant that makes your algorithm correct.',
  Adobe:
    'Use an editing workflow to explain a data structure, then describe how you would test the output.',
  Atlassian:
    'Clarify the collaboration problem. Discuss consistency, offline edits and how a teammate would recover from a conflict.',
  TCS: 'Warm up with numerical, verbal and reasoning drills. Then explain one SQL query and your project contribution aloud.',
  Cognizant:
    'Trace an array problem, explain a join with and without matching rows, then rehearse a teamwork example.',
  Infosys:
    'Start with a brute-force approach. Identify repeated work, improve the complexity and test boundary cases.',
  Accenture:
    'Connect one skill to a client problem. Give the business impact and a concrete example of how you communicated a change.',
  Amazon:
    'Choose a customer problem you owned. State the trade-off and evidence. Then solve one data structure problem aloud.',
  Microsoft:
    'Clarify inputs before coding. Explain your data structure choice and test edge cases, then describe how you handled feedback.',
};
export default function Guide({ section, onPage }) {
  const [query, setQuery] = useState('');
  const [company, setCompany] = useState('TCS');
  const [topic, setTopic] = useState('');
  const [picked, setPicked] = useState([]);
  const [onlyPicked, setOnlyPicked] = useState(false);
  const mode =
    section === 'companies-resources'
      ? 'PDF library'
      : section === 'companies-speaking'
        ? 'Speaking guide'
        : 'Questions';
  const setMode = (name) => {
    if (name === 'PDF library') setQuery('');
    onPage(
      name === 'PDF library'
        ? 'companies-resources'
        : name === 'Speaking guide'
          ? 'companies-speaking'
          : 'companies',
    );
  };
  const [banks, setBanks] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  React.useEffect(() => {
    getBanks()
      .then(setBanks)
      .catch((e) => setError(e.message || 'Company practice questions are unavailable.'))
      .finally(() => setLoading(false));
  }, []);

  const visibleBanks = Object.entries(banks || {})
    .filter(([name]) => onlyPicked || !company || company === name)
    .map(([name, items]) => [
      name,
      items.filter((row) =>
        onlyPicked
          ? picked.includes(row[0])
          : (!topic || topicOf(row[0]) === topic) &&
            [name, ...row].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
      ),
    ])
    .filter(([, items]) => items.length > 0);

  const searchTerm = query.toLowerCase().trim();
  const relatedBanks = Object.entries(banks || {}).filter(
    ([name]) =>
      !searchTerm ||
      name.toLowerCase().includes(searchTerm) ||
      searchTerm.includes(name.toLowerCase()),
  );
  const exportBank = () => {
    const payload = {
      title: 'Rehearse Lift company practice questions',
      note: 'Original practice exercises. These are not employer-provided or leaked questions.',
      companies: Object.fromEntries(visibleBanks),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `company-practice-${(company || 'all').toLowerCase()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="qt-panel space-y-4 p-3 sm:p-6" aria-label="Company preparation">
      {mode !== 'Questions' && (
        <button className="text-sm text-[#cba6e8]" onClick={() => setMode('Questions')}>
          ← Company questions
        </button>
      )}
      {mode === 'Speaking guide' && (
        <>
          {' '}
          <section className="speech-example">
            <p className="eyebrow">One-minute rehearsal</p>
            <h2 className="qt-h2">Tell me about a problem you solved.</h2>
            <p className="qt-body">
              Read this example aloud. Pause between the three parts, then try it with your own
              facts.
            </p>
            {[
              [
                '0–10s',
                'Lead with the problem',
                'Customers were seeing duplicate bookings when a slow connection caused a retry. I owned the booking endpoint.',
              ],
              [
                '10–45s',
                'Show the decision',
                'I traced two requests with the same details. Disabling the button would miss retries from other clients, so I gave each booking a unique request ID and stored it with the result.',
              ],
              [
                '45–60s',
                'Give evidence',
                'I sent two requests at once in a test. Both returned the same booking, and the database contained one row.',
              ],
            ].map(([time, title, line]) => (
              <div key={time}>
                <span>{time}</span>
                <div>
                  <b>{title}</b>
                  <p>“{line}”</p>
                </div>
              </div>
            ))}
          </section>
          <h2 className="qt-h2">Speaking drills</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              [
                '01 · Explain a decision',
                'State your choice, one reason, one alternative and how you tested it. Finish with the result.',
              ],
              [
                '02 · Tell a story',
                'Give the situation and task briefly, explain your own actions, then name an outcome you can support.',
              ],
              [
                '03 · Pacing',
                'Give the conclusion in one sentence. Pause, explain one decision, then slow down for the outcome. Try the same answer in 60 seconds and then 30. Keep the evidence.',
              ],
              [
                '04 · Filler drill',
                'Record one minute. Mark each repeated “like”, “um” or “basically” during playback. Repeat with a silent breath at one transition. Keep natural pauses.',
              ],
              [
                '05 · STAR in practice',
                'Situation — A release broke search. Task — I owned the fix. Action — I reproduced the bug and added a regression test. Result — Search passed the failing case. Replace each detail with a true example of your own.',
              ],
              [
                '06 · When you’re unsure',
                'Say what you have not used, clarify the constraint, then explain a first approach and how you would verify it.',
              ],
            ].map(([title, body]) => (
              <div key={title} className="rounded-xl border border-white/10 bg-black/20 p-4">
                <h3 className="text-[#cba6e8]">{title}</h3>
                <p className="qt-body mt-2">{body}</p>
              </div>
            ))}
          </div>
          <section className="space-y-3">
            <h3 className="qt-h2">Rehearse aloud</h3>
            <p>
              <strong>System design.</strong> Sketch a service that sends appointment reminders.
              Explain how you prevent duplicate sends. Pause and describe what happens if a worker
              stops halfway through.
            </p>
            <p>
              <strong>Frontend.</strong> Talk through an autocomplete field. Explain how a keyboard
              user selects a result and how you keep a slow response from replacing a newer one.
            </p>
            <p>
              <strong>Project story.</strong> Record a minute about a missed deadline. Replay it and
              listen for your own decision and its outcome. If either is missing, say that sentence
              again with a concrete example.
            </p>
          </section>
        </>
      )}
      {mode === 'Questions' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex-1">
              <span className="sr-only">Choose company</span>
              <select
                aria-label="Choose company"
                className="qt-input"
                value={company}
                onChange={(e) => {
                  setOnlyPicked(false);
                  setCompany(e.target.value);
                  setQuery('');
                  setTopic('');
                }}
              >
                {['', ...Object.keys(banks || {})].map((name) => (
                  <option key={name} value={name}>
                    {name || 'All companies'}
                  </option>
                ))}
              </select>
            </label>
            <select
              className="qt-input sm:!w-auto"
              aria-label="Practice topic"
              value={topic}
              onChange={(e) => {
                setOnlyPicked(false);
                setTopic(e.target.value);
              }}
            >
              <option value="">All topics</option>
              {[
                ...new Set(
                  Object.entries(banks || {})
                    .filter(([c]) => !company || c === company)
                    .flatMap(([, items]) => items.map(([q]) => topicOf(q))),
                ),
              ].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-4 items-center flex-wrap">
            <button
              className="qt-btn-secondary"
              disabled={!onlyPicked && !picked.length}
              aria-pressed={onlyPicked}
              onClick={() => setOnlyPicked(!onlyPicked)}
            >
              {onlyPicked ? 'Return to bank' : 'Show selected (' + picked.length + ')'}
            </button>
            <button className="qt-btn-secondary" onClick={() => setMode('PDF library')}>
              PDF library
            </button>
            <button className="qt-btn-secondary" onClick={() => setMode('Speaking guide')}>
              Speaking guide
            </button>
          </div>
          <input
            type="search"
            className="qt-input"
            aria-label="Search company drills"
            placeholder="Search company questions or topics"
            value={query}
            onChange={(e) => {
              setOnlyPicked(false);
              setQuery(e.target.value);
            }}
          />
          <p className="qt-caption">
            Original drills based on public hiring themes. Find employer samples in the PDF library.
          </p>
          {loading && (
            <p className="qt-caption" role="status">
              Loading the local practice bank…
            </p>
          )}
          {error && (
            <p className="text-amber-200" role="status">
              {error} You can still use the guides and official source notes below.
            </p>
          )}
          {banks && visibleBanks.length === 0 && (
            <p className="qt-caption">No questions match this search.</p>
          )}
          <div className="space-y-5">
            {visibleBanks.map(([name, items]) => (
              <section
                key={name}
                className="space-y-3 sm:rounded-xl sm:border sm:border-white/10 sm:p-5"
                aria-label={`${name} questions`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-lg font-medium text-[#cba6e8]">{name}</h4>
                  <span className="qt-caption">{items.length} practice questions</span>
                </div>
                <p className="qt-body">
                  {plans[name] ||
                    'Practice the prompt aloud. State assumptions, test an edge case and summarize the trade-off.'}
                </p>
                <ol className="space-y-3">
                  {items.map(([question, hint, keywords], index) => (
                    <li
                      key={`${name}-${question}`}
                      className="rounded-2xl border border-white/10 bg-black/25 p-4 sm:p-6"
                    >
                      <div className="flex items-start gap-3">
                        <span className="shrink-0 font-mono text-sm text-[#e1f534]">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 space-y-2">
                          <label className="qt-caption flex gap-2 items-center">
                            <input
                              type="checkbox"
                              checked={picked.includes(question)}
                              onChange={(e) =>
                                setPicked(
                                  e.target.checked
                                    ? [...picked, question]
                                    : picked.filter((q) => q !== question),
                                )
                              }
                            />{' '}
                            Select · {topicOf(question)}
                          </label>
                          <h3 className="font-semibold text-lg leading-snug">{question}</h3>
                          <div className="answer-outline">
                            <b>Answer outline</b>
                            <p>{hint}</p>
                          </div>
                          {keywords?.length > 0 && (
                            <p className="qt-caption">Consider: {keywords.join(' · ')}</p>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
          <div className="flex gap-5 items-center flex-wrap border-t border-white/10 pt-3">
            <span className="qt-caption">Export visible questions</span>{' '}
            {visibleBanks.length > 0 && (
              <button
                className="text-sm text-[#e1f534] py-3"
                onClick={() =>
                  downloadWorkbook(
                    onlyPicked
                      ? 'Selected questions'
                      : (company || 'Companies') + ' - ' + (topic || 'All topics'),
                    visibleBanks.flatMap(([c, items]) =>
                      items.map(([q, a]) => [c + ' | ' + topicOf(q) + ' | ' + q, a]),
                    ),
                  )
                }
              >
                Save PDF
              </button>
            )}
            {visibleBanks.length > 0 && (
              <button type="button" className="text-sm text-[#e1f534] py-3" onClick={exportBank}>
                JSON
              </button>
            )}
          </div>{' '}
        </div>
      )}
      {mode === 'PDF library' && (
        <div>
          <h3 className="qt-h2">Company resources</h3>
          <p className="qt-body mt-3">
            Open original papers and guides on the publisher’s site. Search by company or topic.
          </p>
          <input
            type="search"
            aria-label="Find resources"
            className="qt-input mt-4"
            placeholder="Search sample papers and guides"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {relatedBanks.length === 1 && (
            <div className="flex items-center flex-wrap gap-3 p-4 rounded-xl bg-white/5 mt-4">
              <div className="flex-1 min-w-44">
                <h4 className="font-semibold">{relatedBanks[0][0]} practice workbook</h4>
                <p className="qt-caption">
                  {relatedBanks[0][1].length} original Rehearse Lift questions with answer outlines
                </p>
              </div>
              <button
                className="qt-btn-primary"
                onClick={() =>
                  downloadWorkbook(
                    relatedBanks[0][0] + ' practice',
                    relatedBanks[0][1].map(([q, a]) => [q, a]),
                  )
                }
              >
                Download workbook
              </button>
            </div>
          )}
          {!links.some(([name]) => name.toLowerCase().includes(query.toLowerCase().trim())) && (
            <p className="mt-3">No matching resources.</p>
          )}
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {links
              .filter(([name]) => name.toLowerCase().includes(query.toLowerCase().trim()))
              .map(([name, url]) => (
                <li key={url}>
                  <a
                    className="block rounded-xl border border-white/10 bg-black/20 p-4 text-sm hover:border-[#cba6e8]"
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <span className="block text-[#cba6e8] text-xs mb-2">
                      {url.endsWith('.pdf') ? 'PDF' : new URL(url).hostname}
                      {/www\.(tcs|tcsion|infosys)\.com/.test(url) &&
                        ' · Publisher may restrict access'}
                    </span>
                    {name} ↗
                  </a>
                </li>
              ))}
          </ul>{' '}
          <h4 className="font-semibold mt-6">Rehearse Lift workbooks</h4>
          <p className="qt-caption my-3">
            Choose a topic to preview the complete set or download a PDF with a separate answer key.
            These are original exercises.
          </p>
          {(relatedBanks.length ? relatedBanks : Object.entries(banks || {})).map(([c, items]) => (
            <section key={c} className="border-t border-white/10 py-4">
              <h4 className="text-[#cba6e8]">{c}</h4>
              <div className="grid sm:grid-cols-2 gap-2 mt-2">
                {[...new Set(items.map(([q]) => topicOf(q)))].map((t) => {
                  const rows = items.filter(([q]) => topicOf(q) === t);
                  return (
                    <div
                      key={t}
                      className="flex justify-between bg-white/5 rounded-lg px-4 py-3 gap-2"
                    >
                      <button
                        className="text-left"
                        onClick={() => {
                          setOnlyPicked(false);
                          setTopic(t);
                          setCompany(c);
                          setQuery('');
                          setMode('Questions');
                          window.scrollTo(0, 0);
                        }}
                      >
                        {t} ({rows.length})
                      </button>
                      <button
                        className="text-[#e1f534]"
                        aria-label={'Download ' + c + ' ' + t + ' PDF'}
                        onClick={() =>
                          downloadWorkbook(
                            c + ' - ' + t,
                            rows.map(([q, a]) => [q, a]),
                          )
                        }
                      >
                        PDF ↓
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
