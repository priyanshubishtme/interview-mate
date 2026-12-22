import { printSheet } from '../lib/printSheet';
import React, { useState } from 'react';
import { getBanks } from '../lib/api';
const links = [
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
export default function Guide() {
  const [query, setQuery] = useState('');
  const [company, setCompany] = useState('');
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
    .filter(([name]) => !company || company === name)
    .map(([name, items]) => [
      name,
      items.filter((row) =>
        [name, ...row].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
      ),
    ])
    .filter(([, items]) => items.length > 0);

  const exportBank = () => {
    const payload = {
      title: 'Rehearslyft company practice questions',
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
    <section className="qt-panel space-y-6 p-6" aria-labelledby="practice-guide-heading">
      <header className="space-y-2">
        <span className="qt-chip">In-app question bank · sample outlines · source notes</span>
        <h2 id="practice-guide-heading" className="qt-h2">
          Practice guide
        </h2>
        <p className="qt-body max-w-[70ch]">
          Study the prompts and answer outlines here. The company drills are original practice
          exercises based on public role themes, not leaked or employer-certified questions.
        </p>
      </header>

      <div className="grid gap-5 md:grid-cols-3">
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
            '03 · When you’re unsure',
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
          <strong>System design.</strong> Sketch a service that sends appointment reminders. Explain
          how you prevent duplicate sends. Pause and describe what happens if a worker stops halfway
          through.
        </p>
        <p>
          <strong>Frontend.</strong> Talk through an autocomplete field. Explain how a keyboard user
          selects a result and how you keep a slow response from replacing a newer one.
        </p>
        <p>
          <strong>Project story.</strong> Record a minute about a missed deadline. Replay it and
          listen for your own decision and its outcome. If either is missing, say that sentence
          again with a concrete example.
        </p>
      </section>
      <div className="space-y-4 border-t border-white/10 pt-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="qt-h2">Company question bank</h3>
            <p className="qt-caption mt-1">
              Numbered prompts with answer outlines, shown directly on this page.
            </p>
          </div>
          {visibleBanks.length > 0 && (
            <button
              className="qt-btn-secondary"
              onClick={() => printSheet('Company practice questions', visibleBanks)}
            >
              Print / Save PDF
            </button>
          )}
          {banks && (
            <button type="button" className="qt-btn-secondary" onClick={exportBank}>
              Export visible questions · JSON
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {['', ...Object.keys(banks || {})].map((name) => (
            <button
              key={name || 'all'}
              type="button"
              aria-pressed={company === name}
              className={company === name ? 'qt-btn-primary' : 'qt-btn-secondary'}
              onClick={() => setCompany(name)}
            >
              {name || 'All companies'}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="qt-input"
          aria-label="Search company drills"
          placeholder="Search company questions or topics"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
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
              className="space-y-3 rounded-xl border border-white/10 p-4 sm:p-5"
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
                    className="rounded-lg border border-white/10 bg-black/25 p-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="shrink-0 font-mono text-sm text-[#e1f534]">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 space-y-2">
                        <p className="font-medium text-white">{question}</p>
                        <p className="qt-body">Answer outline: {hint}</p>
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
      </div>

      <details className="border-t border-white/10 pt-4">
        <summary className="cursor-pointer text-sm font-medium text-[#e1f534]">
          Official guidance and public source notes
        </summary>
        <p className="qt-caption mt-3 max-w-[75ch]">
          These references inform the practice themes. The sample questions and outlines above are
          displayed locally and are not copied from employer assessments.
        </p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {links.map(([name, url]) => (
            <li key={url}>
              <a
                className="text-sm text-[#e1f534] underline underline-offset-4"
                href={url}
                target="_blank"
                rel="noreferrer"
              >
                {name} ↗
              </a>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
