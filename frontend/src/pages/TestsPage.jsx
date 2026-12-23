import React, { useState } from 'react';
import { Clock, ArrowUpRight, Code2, BookOpen, Layers, Braces, Network } from 'lucide-react';
import { currentAccount, accountKey } from '../lib/account';
import { catalog, readSaved, score } from '../lib/assessments';
import AssessmentRoom from '../components/AssessmentRoom';

const items = catalog({});
const tracks = [
  ['aptitude', 'General aptitude', 15, 15, BookOpen],
  ['dsa', 'DSA', 10, 15, Network],
  ['coding', 'Coding', 2, 45, Code2],
  ['languages', 'Language fundamentals', 10, 10, Braces],
  ['mixed', 'Mixed round', 12, 50, Layers],
];
function sample(source, length) {
  const pool = [...source];
  return Array.from(
    { length: Math.min(length, pool.length) },
    () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id,
  );
}
function selectQuestions(track, eligible, count) {
  if (track !== 'mixed') return sample(eligible, count);
  const questions = sample(
    eligible.filter((q) => q.problem),
    1,
  );
  for (let i = 0; i < count - 1; i++) {
    const type = ['General aptitude', 'DSA', 'Language fundamentals'][i % 3];
    questions.push(
      ...sample(
        eligible.filter((q) => q.type === type && !questions.includes(q.id)),
        1,
      ),
    );
  }
  return questions;
}
export default function TestsPage({ section, onNavigate }) {
  const [track, title, amount, duration] = tracks.find((r) => r[0] === section) || tracks[0];
  const bank = Object.values(items).filter((q) => track === 'mixed' || q.type === title);
  const [topic, setTopic] = useState(() => {
    const requestedTopic = new URLSearchParams(window.location.search).get('topic');
    return track !== 'mixed' && bank.some((q) => q.skill === requestedTopic) ? requestedTopic : '';
  });
  const [count, setCount] = useState(amount);
  const [minutes, setMinutes] = useState(duration);
  const [assistant, setAssistant] = useState(false);
  const [error, setError] = useState('');
  const key = accountKey('private-test');
  const [, refresh] = React.useReducer((n) => n + 1, 0);
  React.useEffect(() => {
    const sync = (e) => {
      if (e.key === key || e.key?.startsWith('assessment-attempt-private')) refresh();
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [key]);
  const saved = readSaved(key);
  const attemptKey = accountKey('assessment-attempt-' + (saved?.id || 'private'));
  const attempt = readSaved(attemptKey);
  const eligible = bank.filter((q) => !topic || q.skill === topic);
  const limit = Math.min(track === 'coding' ? 6 : 25, eligible.length);
  const size = Math.min(count, limit);
  const open = (page) => onNavigate('tests', page);
  function create(e) {
    e.preventDefault();
    const latest = readSaved(key);
    const lastKey = accountKey('assessment-attempt-' + (latest?.id || 'private'));
    const lastAttempt = readSaved(lastKey);
    if (
      latest &&
      lastAttempt &&
      !lastAttempt.report &&
      !confirm('Replace your unfinished test? Its answers will be lost.')
    )
      return;
    const paper = {
      id: 'private-' + crypto.randomUUID(),
      name: title + ' practice',
      role: 'Private practice',
      local: true,
      assistant,
      minutes: Number(minutes),
      questions: selectQuestions(track, eligible, Number(size)),
    };
    try {
      localStorage.setItem(key, JSON.stringify(paper));
      localStorage.removeItem(lastKey);
      const url = new URL(location.href);
      url.searchParams.set('view', 'tests');
      url.searchParams.set('page', 'room');
      url.searchParams.set('paper', paper.id);
      const tab = window.open('about:blank', '_blank');
      if (tab) {
        tab.opener = null;
        tab.location.replace(url.href);
        setError(
          currentAccount()
            ? 'Sign in to your local profile in the new tab to begin.'
            : 'Your test opened in a new tab.',
        );
      } else open('room');
    } catch {
      setError('Enable browser storage to start a private test.');
    }
  }
  const requested = new URLSearchParams(location.search).get('paper');
  if (section === 'room' && requested && saved?.id !== requested)
    return (
      <main className="qt-page py-10">
        <div className="mx-auto qt-panel p-6 space-y-4">
          <h1 className="qt-h2">Open your private test</h1>
          <p className="qt-body">
            {currentAccount()
              ? 'This paper is no longer the latest test for this profile.'
              : 'Sign in to the same local profile in this tab. Only the latest paper is available.'}
          </p>
          <button
            className="qt-btn-primary"
            onClick={() => (currentAccount() ? open('aptitude') : onNavigate('profile'))}
          >
            {currentAccount() ? 'Choose a new test' : 'Sign in to open test'}
          </button>
        </div>
      </main>
    );
  if (section === 'room' && saved)
    return (
      <main className="qt-page pt-4 pb-12">
        <div className="mx-auto space-y-5">
          <AssessmentRoom paper={saved} items={items} onNew={() => open('aptitude')} />
        </div>
      </main>
    );
  return (
    <main className="qt-page pt-8 pb-14">
      <div className="mx-auto space-y-6">
        <header className="flex items-center gap-4 flex-wrap justify-between">
          <div>
            <h1 className="qt-display">Timed tests</h1>
            <p className="qt-body mt-2">
              Choose a subject and set one timer for the whole paper. Your test opens in a separate
              tab.
            </p>
          </div>
        </header>
        {saved && (
          <div className="qt-panel p-5 flex flex-wrap items-center gap-4">
            <b>{saved.name}</b>
            <span className="qt-body">
              {saved.questions.length} questions ·{' '}
              {attempt?.report
                ? score(attempt.report)
                : attempt?.deadline
                  ? new Date(attempt.deadline) <= new Date()
                    ? 'Time expired'
                    : 'Timer running'
                  : 'Ready'}
            </span>
            <button className="qt-btn-primary ml-auto" onClick={() => open('room')}>
              {attempt?.report ? 'View results' : attempt?.deadline ? 'Resume test' : 'Open test'}
            </button>
          </div>
        )}
        <div className="grid md:grid-cols-[2fr_3fr] gap-6">
          <section className="space-y-3">
            <p className="eyebrow">01 · Choose a subject</p>
            {tracks.map(([id, label, n, min, Icon]) => (
              <button
                key={id}
                aria-pressed={id === track}
                onClick={() => open(id)}
                className="w-full text-left flex gap-4 items-center rounded-2xl p-4 border border-white/15 bg-[#111016] aria-pressed:border-[#e1f534] aria-pressed:bg-[#1e2016]"
              >
                <Icon className={id === track ? 'text-[#e1f534]' : 'text-[#cba6e8]'} size={24} />
                <span className="flex-1">
                  <strong>{label}</strong>
                  <span className="block qt-caption mt-1">
                    {n} questions · {min} min
                  </span>
                </span>
                <ArrowUpRight size={16} />
              </button>
            ))}
          </section>
          <form onSubmit={create} className="qt-panel p-5 sm:p-7 space-y-5 border border-white/15">
            <p className="eyebrow">02 · Test settings</p>
            <div className="flex gap-3 items-center border-b border-white/10 pb-5">
              <Clock className="text-[#64e0ba]" />
              <h2 className="qt-h2">{title}</h2>
            </div>
            <p className="qt-body">
              {track === 'mixed'
                ? 'One JavaScript challenge plus aptitude, DSA and language questions.'
                : track === 'coding'
                  ? 'Write JavaScript in the editor. Run examples before submitting for the full test suite.'
                  : 'Choose one answer per question. See worked solutions after submission.'}
            </p>
            {track !== 'mixed' && (
              <label className="block text-sm">
                Topic <span className="text-[#64e0ba]">· {eligible.length} available</span>
                <select
                  className="qt-input mt-2"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                >
                  <option value="">All topics</option>
                  {[...new Set(bank.map((q) => q.skill))].sort().map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm">
                Questions
                <select
                  className="qt-input mt-2"
                  aria-label="Questions"
                  value={size}
                  onChange={(e) => setCount(Number(e.target.value))}
                >
                  {Array.from({ length: limit }, (_, i) => i + 1)
                    .filter((n) => track !== 'mixed' || n >= 4)
                    .map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                </select>
              </label>
              <label className="text-sm">
                Minutes
                <input
                  className="qt-input mt-2"
                  type="number"
                  required
                  min={1}
                  max={240}
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                />
              </label>
            </div>
            <label className="flex items-center gap-2">
              <input
                className="accent-[#e1f534]"
                type="checkbox"
                checked={assistant}
                onChange={(e) => setAssistant(e.target.checked)}
              />
              Allow guided hints
            </label>
            <p className="qt-body">
              Flag questions for review. You can turn on camera checks in the room. Your answers
              submit when the timer ends.
            </p>
            {error && <p role="alert">{error}</p>}
            <button className="qt-btn-primary w-full">Prepare test →</button>
            <p className="qt-caption">
              A new set replaces your last private test. For shared tests and candidate reviews, use
              Assessments.
            </p>
          </form>
        </div>
      </div>
    </main>
  );
}
