import Trial from './Trial';
import { downloadWorkbook } from '../lib/workbook';
import { printSheet } from '../lib/printSheet';
import React, { useState } from 'react';

import { drills, formulas } from '../lib/aptitude';
const routes = {
  Practice: 'aptitude',
  'Question list': 'aptitude-list',
  'Cheat sheet': 'aptitude-cheat',
};
const pages = Object.keys(routes);
const letters = 'ABCD';
const options = (c) => c.map((v, i) => letters[i] + '. ' + v).join('   ·   ');
export default function Aptitude({ section, onPage }) {
  const view = pages.find((name) => routes[name] === section) || 'Practice';
  const setView = (name) => onPage(routes[name]);
  const [filter, setFilter] = useState('');
  const subset = drills.filter(([t]) => !filter || t === filter);
  const page = pages.indexOf(view);
  const print = () =>
    printSheet(
      filter || 'Aptitude workbook',
      view === 'Cheat sheet'
        ? [['Cheat sheet', formulas]]
        : [
            ['Questions', subset.map(([, q, c]) => [q, options(c)])],
            [
              'Answer key',
              subset.map(([t, , c, k, w]) => [t + ' — ' + letters[k] + '. ' + c[k], w]),
            ],
          ],
    );

  const [answers, setAnswers] = useState({});
  const [index, setIndex] = useState(0);
  const [topic, question, choices, key, why] = drills[index];
  const picked = answers[index];
  const count = Object.keys(answers).length;
  const correct = drills.filter((d, i) => answers[i] === d[3]).length;
  const missed = drills.flatMap((d, i) => (answers[i] != null && answers[i] !== d[3] ? [i] : []));
  if (section?.startsWith('aptitude-test'))
    return <Trial key={section} section={section} onPage={onPage} aptitude />;
  return (
    <section className="qt-panel p-6 space-y-5">
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="qt-h2">Aptitude practice</h2>
        <button className="qt-btn-primary" onClick={() => onPage('aptitude-test')}>
          Timed test →
        </button>
        <span className="text-[#cba6e8]">
          {correct} correct · {count} of {drills.length} attempted
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {pages.map((name) => (
          <button
            key={name}
            onClick={() => setView(name)}
            className={view === name ? 'qt-btn-primary' : 'qt-btn-secondary'}
          >
            {name}
          </button>
        ))}
        {view !== 'Cheat sheet' && (
          <select
            aria-label="Filter question list and PDF by topic"
            className="qt-input sm:!w-auto"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setIndex(
                Math.max(
                  0,
                  drills.findIndex((d) => d[0] === e.target.value),
                ),
              );
            }}
          >
            <option value="">All topics</option>
            {[...new Set(drills.map((d) => d[0]))].sort().map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        )}
        <button className="qt-btn-secondary" onClick={print}>
          Print / Save PDF
        </button>
      </div>
      {view !== 'Cheat sheet' && (
        <button
          className="qt-btn-secondary"
          onClick={() =>
            downloadWorkbook(
              'Aptitude - ' + (filter || 'All topics'),
              subset.map(([t, q, c, k, w]) => [
                t + ' | ' + q,
                letters[k] + '. ' + c[k] + ' - ' + w,
                c,
              ]),
            )
          }
        >
          Download {filter || 'all questions'} PDF ↓
        </button>
      )}
      {view === 'Cheat sheet' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {formulas.map(([t, w]) => (
            <article key={t} className="rounded-xl bg-white/5 p-4">
              <h3 className="text-[#cba6e8]">{t}</h3>
              <p className="mt-2">{w}</p>
            </article>
          ))}
        </div>
      )}
      {view === 'Question list' && (
        <ol>
          {drills.map(
            ([t, q, c], i) =>
              (!filter || filter === t) && (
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
          <div className="flex flex-wrap gap-2">
            {drills.map(
              ([t, , , k], i) =>
                (!filter || filter === t) && (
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
