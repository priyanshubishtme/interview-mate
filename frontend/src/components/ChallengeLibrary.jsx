import React, { useState } from 'react';
import { ArrowRight, CheckCircle, Search } from 'lucide-react';
import { PROBLEMS } from '../lib/challenges';
import { downloadWorkbook } from '../lib/workbook';

const skills = [...new Set(PROBLEMS.map((problem) => problem.skill))].sort();
const tones = { Easy: 'text-[#64e0ba]', Medium: 'text-[#dfb6ff]', Hard: 'text-[#ffad84]' };

function exportProblems(problems) {
  downloadWorkbook(
    'JavaScript coding practice',
    problems.map((p) => [
      [
        p.title,
        ...p.statement,
        ...p.constraints,
        ...p.examples.map((e) => e.input + ' -> ' + e.output),
      ].join(' '),
      p.title + ' - ' + p.hints.join(' '),
    ]),
  );
}

export default function ChallengeLibrary({ start, history }) {
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('');
  const [skill, setSkill] = useState('');
  const [unattempted, setUnattempted] = useState(false);
  const matching = PROBLEMS.filter(
    (p) =>
      (!level || p.difficulty === level) &&
      (!skill || p.skill === skill) &&
      (!unattempted || !history.some((a) => a.id === p.id)) &&
      [p.title, p.summary, p.skill, ...p.statement]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <section className="qt-panel overflow-hidden">
      <div className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="qt-h2">JavaScript challenges</h2>
          <button
            className="qt-btn-secondary"
            disabled={!matching.length}
            onClick={() => exportProblems(matching)}
          >
            Download practice PDF
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
          <label className="relative sm:col-span-2 lg:col-span-1">
            <Search size={18} className="absolute top-1/2 -translate-y-1/2 left-4 text-white/60" />
            <input
              type="search"
              className="qt-input !pl-11"
              placeholder="Search by problem or skill"
              aria-label="Search coding challenges"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <select
            className="qt-input"
            aria-label="Coding skill"
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
          >
            <option value="">All skills</option>
            {skills.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <select
            className="qt-input"
            aria-label="Coding difficulty"
            value={level}
            onChange={(e) => setLevel(e.target.value)}
          >
            <option value="">All levels</option>
            {Object.keys(tones).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-3 items-center justify-between qt-caption">
          <span role="status">
            {matching.length} of {PROBLEMS.length} challenges
          </span>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={unattempted}
              onChange={(e) => setUnattempted(e.target.checked)}
              className="accent-[#e1f534]"
            />
            Hide recent attempts
          </label>
        </div>
      </div>
      {matching.length === 0 && (
        <div className="p-6">
          No matching challenges.{' '}
          <button
            className="underline"
            onClick={() => {
              setLevel('');
              setQuery('');
              setSkill('');
              setUnattempted(false);
            }}
          >
            Clear filters
          </button>
        </div>
      )}
      {matching.map((p) => {
        const attempt = history.find((a) => a.id === p.id);
        const passed = attempt?.result.results?.filter((r) => r.pass).length || 0;
        return (
          <article
            key={p.id}
            className="flex flex-col gap-4 border-t border-white/10 p-5 transition-colors hover:bg-white/[.025] sm:flex-row sm:items-center"
          >
            <div className="flex-1 space-y-1">
              <p className="qt-caption">
                <span className={tones[p.difficulty]}>{p.difficulty}</span> · {p.skill} ·{' '}
                {p.minutes} min
              </p>
              <h3 className="text-lg font-semibold">{p.title}</h3>
              <p className="qt-body">{p.summary}</p>
            </div>
            {attempt && (
              <span className="text-sm text-[#64e0ba]">
                {passed === p.tests.length && <CheckCircle size={16} className="inline" />} Last run
                · {passed}/{p.tests.length}
              </span>
            )}
            <button
              className="qt-btn-secondary shrink-0"
              aria-label={'Start JavaScript trial · ' + p.title}
              onClick={() => start(p)}
            >
              {attempt ? 'Retry' : 'Start'} <ArrowRight size={16} />
            </button>
          </article>
        );
      })}
    </section>
  );
}
