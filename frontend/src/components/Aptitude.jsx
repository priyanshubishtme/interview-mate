import Trial from './Trial';
import { downloadWorkbook } from '../lib/workbook';

import React, { useState } from 'react';

import { drills, formulas, drillGroups } from '../lib/aptitude';
const routes = {
  Practice: 'aptitude',
  'Question list': 'aptitude-list',
  'Cheat sheet': 'aptitude-cheat',
};
const pages = Object.keys(routes);
const letters = 'ABCD';
const options = (c) => c.map((v, i) => letters[i] + '. ' + v).join('   ·   ');
export default function Aptitude({ section, onPage, onNavigate }) {
  const view = pages.find((name) => routes[name] === section) || 'Practice';
  const setView = (name) => onPage(routes[name]);
  const [formulaSearch, setFormulaSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [group, setGroup] = useState('');
  const [query, setQuery] = useState('');
  const bank = drillGroups[group] || drills;
  const subset = bank.filter(([t]) => !filter || t === filter);
  const visible =
    view === 'Question list'
      ? subset.filter(([t, q]) => (t + ' ' + q).toLowerCase().includes(query.trim().toLowerCase()))
      : subset;
  const selectedGroup =
    group ||
    Object.keys(drillGroups).find((subject) =>
      drillGroups[subject].some(([topic]) => topic === filter),
    );
  const name = filter || group || 'All topics';
  const page = pages.indexOf(view);
  const [answers, setAnswers] = useState({});
  const [index, setIndex] = useState(0);
  const [topic, question, choices, key, why] = drills[index];
  const picked = answers[index];

  const missed = drills.flatMap((d, i) => (answers[i] != null && answers[i] !== d[3] ? [i] : []));
  if (section?.startsWith('aptitude-test'))
    return (
      <Trial
        key={section}
        section={section}
        onPage={onPage}
        aptitude
        initialGroup={group}
        initialTopic={filter}
      />
    );
  return (
    <section className="qt-panel p-4 space-y-4 sm:p-6">
      {view === 'Practice' && (
        <div className="workspace-heading">
          <div>
            <h2 className="qt-h2">Quick quiz</h2>
            <p className="qt-body mt-1">Practise at your own pace and check each answer here.</p>
          </div>
          <button
            className="qt-btn-secondary"
            onClick={() =>
              onNavigate(
                'tests',
                { DSA: 'dsa', 'Language fundamentals': 'languages' }[selectedGroup] || 'aptitude',
                filter,
              )
            }
          >
            Configure timed test →
          </button>
        </div>
      )}
      {view !== 'Cheat sheet' && (
        <>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {['', ...Object.keys(drillGroups)].map((subject) => (
              <button
                key={subject}
                aria-pressed={group === subject}
                className="px-2 text-xs sm:text-base sm:px-4 py-2 border border-white/15 rounded-xl text-left aria-pressed:border-[#cba6e8] aria-pressed:bg-[#cba6e8]/10"
                onClick={() => {
                  setGroup(subject);
                  setFilter('');
                  setQuery('');
                  setIndex(drills.indexOf((drillGroups[subject] || drills)[0]));
                }}
              >
                {subject || 'All subjects'}{' '}
                <span className="qt-caption">{(drillGroups[subject] || drills).length}</span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-3">
            <select
              className="qt-input min-w-0 !text-sm sm:!w-auto"
              aria-label="Filter by topic"
              value={filter}
              onChange={(e) => {
                const topic = e.target.value;
                setFilter(topic);
                setQuery('');
                setIndex(drills.indexOf(bank.find((d) => !topic || d[0] === topic)));
              }}
            >
              <option value="">All topics</option>
              {[...new Set(bank.map((d) => d[0]))].sort().map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            {view === 'Question list' && (
              <input
                type="search"
                className="qt-input min-w-0 col-span-2 order-last sm:order-none sm:flex-1"
                aria-label="Search questions"
                placeholder="Search questions or topics"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            )}
            {view === 'Question list' && (
              <button
                className="qt-btn-secondary !text-xs !px-2 sm:!px-4"
                disabled={!visible.length}
                onClick={() =>
                  downloadWorkbook(
                    'Aptitude - ' + name,
                    visible.map(([t, q, c, k, w]) => [
                      t + ' | ' + q,
                      letters[k] + '. ' + c[k] + ' - ' + w,
                      c,
                    ]),
                  )
                }
              >
                Download PDF · {visible.length}
              </button>
            )}
          </div>
        </>
      )}
      {view === 'Cheat sheet' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            className="qt-input sm:col-span-2"
            type="search"
            aria-label="Search cheat sheet"
            placeholder="Find a formula, language or algorithm"
            value={formulaSearch}
            onChange={(e) => setFormulaSearch(e.target.value)}
          />
          {!formulas.some((row) =>
            row.join(' ').toLowerCase().includes(formulaSearch.trim().toLowerCase()),
          ) && <p>No matching topic.</p>}
          {formulas
            .filter((row) =>
              row.join(' ').toLowerCase().includes(formulaSearch.trim().toLowerCase()),
            )
            .map(([t, w], i) => (
              <article key={t + i} className="rounded-xl bg-white/5 p-4">
                <h3 className="text-[#cba6e8]">{t}</h3>
                <p className="mt-2">{w}</p>
              </article>
            ))}
        </div>
      )}
      {view === 'Question list' && (
        <ol>
          {!visible.length && (
            <li>
              No questions match this search.{' '}
              <button className="underline" onClick={() => setQuery('')}>
                Clear search
              </button>
            </li>
          )}
          {drills.map(
            ([t, q, c], i) =>
              visible.includes(drills[i]) && (
                <li key={q}>
                  <button
                    className="border-b border-white/10 py-4 text-left w-full hover:text-[#e1f534]"
                    onClick={() => {
                      setIndex(i);
                      setView('Practice');
                      window.scrollTo(0, 0);
                    }}
                  >
                    {i + 1}. {t} · {q}
                    <span className="block qt-caption mt-2">{options(c)}</span>
                  </button>
                </li>
              ),
          )}
        </ol>
      )}
      {view === 'Practice' && (
        <>
          <p className="qt-body">
            Allow 90 seconds per question. Write the units, estimate the answer, then check the
            explanation. Retry missed topics without looking at your notes.
          </p>
          <details>
            <summary className="cursor-pointer text-[#cba6e8]">
              Question {subset.indexOf(drills[index]) + 1} of {subset.length} · Jump to question
            </summary>
            <div className="flex flex-wrap gap-2 mt-3">
              {drills.map(
                ([t, , , k], i) =>
                  visible.includes(drills[i]) && (
                    <button
                      key={i}
                      aria-current={i === index ? 'step' : undefined}
                      onClick={() => setIndex(i)}
                      title={t}
                      className={
                        'rounded-lg border border-white/20 px-3 py-2 text-sm ' +
                        (i === index
                          ? 'bg-white text-black'
                          : answers[i] == null
                            ? ''
                            : answers[i] === k
                              ? 'text-[#5fd6a8]'
                              : 'text-amber-300')
                      }
                    >
                      {i + 1}
                      {answers[i] != null ? (answers[i] === k ? ' ✓' : ' ×') : ''}
                    </button>
                  ),
              )}
            </div>
          </details>
          <p className="pixel-greeting text-[#cba6e8]">{topic}</p>
          <h3 className="text-lg">{question}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {choices.map((text, i) => (
              <button
                key={text}
                disabled={picked != null}
                className={
                  'rounded-xl border p-4 text-left ' +
                  (picked != null && i === key
                    ? 'border-[#5fd6a8] text-[#5fd6a8]'
                    : picked === i
                      ? 'border-amber-300 text-amber-300'
                      : 'border-white/20 hover:border-white')
                }
                onClick={() => setAnswers({ ...answers, [index]: i })}
              >
                {letters[i]}. {text}
              </button>
            ))}
          </div>
          {picked != null && (
            <p role="status">
              <strong>{picked === key ? 'Correct. ' : 'Answer · ' + choices[key] + '. '}</strong>
              {why}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              className="qt-btn-secondary"
              disabled={subset.indexOf(drills[index]) <= 0}
              onClick={() => setIndex(drills.indexOf(subset[subset.indexOf(drills[index]) - 1]))}
            >
              Previous question
            </button>
            <button
              className="qt-btn-primary"
              disabled={subset.indexOf(drills[index]) === subset.length - 1}
              onClick={() => setIndex(drills.indexOf(subset[subset.indexOf(drills[index]) + 1]))}
            >
              Next question
            </button>
            {!!missed.length && (
              <button
                className="qt-btn-secondary"
                onClick={() => {
                  setAnswers(
                    Object.fromEntries(
                      Object.entries(answers).filter(([i]) => !missed.includes(Number(i))),
                    ),
                  );
                  setFilter('');
                  setGroup('');
                  setQuery('');
                  setIndex(missed[0]);
                }}
              >
                Retry missed ({missed.length})
              </button>
            )}
            <button
              className="qt-btn-secondary"
              onClick={() => {
                setFilter('');
                setGroup('');
                setQuery('');
                setIndex(0);
                setAnswers({});
              }}
            >
              Reset
            </button>
          </div>
        </>
      )}
      <nav
        className="flex flex-wrap justify-between gap-2 border-t border-white/10 pt-5"
        aria-label="Aptitude pages"
      >
        <button
          className="qt-btn-secondary"
          disabled={!page}
          onClick={() => setView(pages[page - 1])}
        >
          ← Previous {pages[page - 1]}
        </button>
        <button
          className="qt-btn-secondary"
          disabled={page === pages.length - 1}
          onClick={() => setView(pages[page + 1])}
        >
          Next {pages[page + 1]} →
        </button>
      </nav>
    </section>
  );
}
