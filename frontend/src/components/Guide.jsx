import { printSheet } from '../lib/printSheet';
import React, { useState } from 'react';
import { getBanks } from '../lib/api';
const links = [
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
  const [company, setCompany] = useState('TCS');
  const [mode, setMode] = useState('Questions');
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
      <div className="flex flex-wrap justify-between gap-2 text-xs sm:text-base sm:justify-start sm:gap-5 border-b border-white/10 pb-2">
        {['Questions', 'PDF library', 'Speaking guide'].map((name) => (
          <button
            key={name}
            aria-pressed={mode === name}
            className="py-2 text-white/60 aria-pressed:text-[#e1f534]"
            onClick={() => setMode(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {mode === 'Speaking guide' && (
        <>
          {' '}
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
                  setCompany(e.target.value);
                  setQuery('');
                }}
              >
                {['', ...Object.keys(banks || {})].map((name) => (
                  <option key={name} value={name}>
                    {name || 'All companies'}
                  </option>
                ))}
              </select>
            </label>
            {visibleBanks.length > 0 && (
              <button
                className="text-sm text-[#e1f534] py-3"
                onClick={() => printSheet('Company practice questions', visibleBanks)}
              >
                Save PDF
              </button>
            )}
            {visibleBanks.length > 0 && (
              <button type="button" className="text-sm text-[#e1f534] py-3" onClick={exportBank}>
                JSON
              </button>
            )}
          </div>
          <input
            type="search"
            className="qt-input"
            aria-label="Search company drills"
            placeholder="Search company questions or topics"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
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
      )}
      {mode === 'PDF library' && (
        <div>
          <h3 className="qt-h2">Sample papers and reference guides</h3>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {links.map(([name, url]) => (
              <li key={url}>
                <a
                  className="block rounded-xl border border-white/10 bg-black/20 p-4 text-sm hover:border-[#cba6e8]"
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                >
                  <span className="block text-[#cba6e8] text-xs mb-2">
                    {url.endsWith('.pdf') ? 'PDF' : new URL(url).hostname}
                  </span>
                  {name} ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
