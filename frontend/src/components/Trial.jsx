import React, { useState, useEffect, useRef } from 'react';
import { Clock, Play, CheckCircle } from 'lucide-react';
import { CodeEditor } from './CodeEditor';
import TrialCamera from './TrialCamera';
import { accountKey } from '../lib/account';
import ChallengeLibrary from './ChallengeLibrary';
import { drills, drillGroups } from '../lib/aptitude';
import { PROBLEMS } from '../lib/challenges';
import { runChallenge } from '../lib/runChallenge';

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
function write(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

function sample(ids) {
  const pool = [...ids],
    picked = [];
  while (pool.length && picked.length < 10)
    picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return picked;
}

export default function Trial({
  section,
  onPage,
  aptitude = false,
  initialGroup = '',
  initialTopic = '',
}) {
  const root = aptitude ? 'aptitude-test' : 'trial';
  const key = accountKey('rehearse-' + root + '-v1');
  const [draft, setDraft] = useState(() => read(key));
  const [history, setHistory] = useState(() => read(key + '-history') || []);
  const [filter, setFilter] = useState(initialTopic ? [initialTopic] : []);
  const [group, setGroup] = useState(initialGroup);
  const bank = drillGroups[group] || drills;
  const topics = [...new Set(bank.map((d) => d[0]))].sort();
  const [output, setOutput] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now);
  const running = section === root + '-run' && draft && !draft.finished;
  const problem = PROBLEMS.find((p) => p.id === draft?.id);
  const seconds = Math.max(0, Math.ceil(((draft?.deadline || 0) - now) / 1000));
  const lock = useRef(false);
  const eligible = bank
    .filter((d) => !filter.length || filter.includes(d[0]))
    .map((d) => drills.indexOf(d));
  function save(next) {
    setDraft(next);
    if (!write(key, next))
      setError('Browser storage full. Keep this page open to preserve your work.');
  }
  function start(p) {
    const ids = aptitude ? sample(eligible) : [];
    const minutes = aptitude ? ids.length : p.minutes;
    const started = Date.now();
    const next = {
      id: p?.id,
      group,
      started,
      deadline: started + minutes * 60000,
      code: p?.starter,
      ids,
      index: 0,
      answers: {},
      hints: 0,
      switches: 0,
      events: [],
    };
    if (write(key, next)) onPage(root + '-run');
    else setError('Enable browser storage to start a timed test.');
  }
  async function run(submit) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    const result = aptitude
      ? {
          results: draft.ids.map((id) => {
            const [topic, q, choices, answer, why] = drills[id];
            return {
              topic,
              label: q,
              pass: draft.answers[id] === answer,
              detail:
                'Your answer: ' +
                (choices[draft.answers[id]] ?? 'Skipped') +
                ' · Correct: ' +
                choices[answer] +
                ' — ' +
                why,
            };
          }),
        }
      : await runChallenge(problem, draft.code, submit);
    lock.current = false;
    setBusy(false);
    if (!submit) {
      setOutput(result);
      return;
    }
    const finished = {
      ...draft,
      finished: true,
      result,
      title: problem?.title || draft.group || 'Aptitude',
      date: new Date().toLocaleString(),
      duration: Math.round((Math.min(Date.now(), draft.deadline) - draft.started) / 1000),
    };
    const recent = [finished, ...history].slice(0, 8);
    if (write(key + '-history', recent)) {
      setHistory(recent);
      localStorage.removeItem(key);
      onPage(root + '-review-' + draft.started);
    } else {
      setError('Could not save the report. Copy your results before leaving.');
      setOutput(result);
    }
  }
  const submitRef = useRef();
  useEffect(() => {
    submitRef.current = () => run(true);
  });
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      setNow(Date.now());
      if (Date.now() >= draft.deadline) submitRef.current();
    };
    const timer = setInterval(tick, 500);
    function visibility() {
      if (document.hidden) {
        const latest = read(key);
        if (latest && latest.started === draft.started) {
          latest.switches++;
          latest.events = [
            ...(latest.events || []),
            { reason: 'Tab hidden', seconds: Math.floor((Date.now() - latest.started) / 1000) },
          ];
          write(key, latest);
          setDraft(latest);
        }
      }
      tick();
    }
    document.addEventListener('visibilitychange', visibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [running, draft?.deadline, draft?.started, key]);

  const review = section.startsWith(root + '-review-')
    ? history.find((a) => a.started === Number(section.split('-').pop()))
    : null;
  if (review) {
    const rows = review.result.results || [];
    const failed = rows.filter((r) => !r.pass);
    const missed = [...new Set(failed.map((r) => r.topic).filter(Boolean))];
    return (
      <section className="space-y-5">
        <div className="qt-panel p-6 space-y-3">
          <p className="text-[#cba6e8]">
            {review.title} · {review.date}
          </p>
          <h2 className="qt-display">
            {rows.length
              ? rows.length - failed.length + ' / ' + rows.length + ' passed'
              : 'Execution failed'}
          </h2>
          <p>
            {review.duration}s · {review.switches} tab visibility changes · {review.hints} hints
            used
          </p>
          <p>
            {missed.length
              ? 'Revisit ' + missed.join(', ')
              : failed.length
                ? 'Trace the first failing example, then retry with its boundary values.'
                : rows.length
                  ? 'Explain your approach aloud and try another topic.'
                  : 'Correct the error and submit again.'}
          </p>
          <button className="qt-btn-primary" onClick={() => onPage(root)}>
            {aptitude ? 'Back to timed tests' : 'Back to challenges'}
          </button>
        </div>
        {review.events?.length > 0 && (
          <section className="qt-panel p-5">
            <h3>Session observations · excluded from score</h3>
            {review.events.map((event, i) => (
              <p key={i}>
                {event.seconds}s · {event.reason}
              </p>
            ))}
          </section>
        )}
        <Results data={review.result} />
        {review.code != null && (
          <details className="qt-panel p-5">
            <summary>Submitted JavaScript</summary>
            <pre className="overflow-auto">{review.code}</pre>
          </details>
        )}
      </section>
    );
  }
  if (!running)
    return (
      <section className="space-y-5">
        {error && <p role="alert">{error}</p>}
        {draft ? (
          <div className="qt-panel p-6 flex flex-wrap items-center gap-4">
            <div>
              <p className="eyebrow">Saved practice attempt</p>
              <b>{problem?.title || 'Aptitude test'}</b>
              <p className="qt-caption mt-1">
                This browser saved your unfinished answers.{' '}
                {Date.now() >= draft.deadline
                  ? 'Open the attempt to submit the expired test.'
                  : 'Your timer ends at ' + new Date(draft.deadline).toLocaleTimeString() + '.'}
              </p>
            </div>
            <button className="qt-btn-primary" onClick={() => onPage(root + '-run')}>
              {Date.now() >= draft.deadline ? 'Open expired test' : 'Continue attempt'}
            </button>
            <button
              className="qt-btn-secondary"
              onClick={() => {
                if (window.confirm('Discard this attempt?')) {
                  localStorage.removeItem(key);
                  setDraft(null);
                }
              }}
            >
              Discard attempt
            </button>
          </div>
        ) : aptitude ? (
          <div className="qt-panel p-6 space-y-4">
            <h2 className="qt-h2">Build your timed test</h2>
            <p>
              Choose topics or leave all included. One minute per question. Review answers after
              submission.
            </p>
            <select
              className="qt-input"
              aria-label="Test subject"
              value={group}
              onChange={(e) => {
                setGroup(e.target.value);
                setFilter([]);
              }}
            >
              <option value="">Mixed test · All subjects</option>
              {Object.keys(drillGroups).map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
            <details open={!!group}>
              <summary className="cursor-pointer mb-4 text-[#cba6e8]">
                Choose specific topics · {filter.length || 'All'}
              </summary>
              <div className="flex flex-wrap gap-2">
                {topics.map((t) => (
                  <button
                    key={t}
                    aria-pressed={filter.includes(t)}
                    className={filter.includes(t) ? 'qt-btn-primary' : 'qt-btn-secondary'}
                    onClick={() =>
                      setFilter(filter.includes(t) ? filter.filter((v) => v !== t) : [...filter, t])
                    }
                  >
                    {t}
                  </button>
                ))}
              </div>
            </details>
            <button className="qt-btn-primary" onClick={() => start()}>
              Start · {Math.min(10, eligible.length)}{' '}
              {eligible.length === 1 ? 'question' : 'questions'}
            </button>
          </div>
        ) : (
          <ChallengeLibrary start={start} history={history} />
        )}
        <p className="qt-body">
          The timer continues after leaving. Switching tabs is recorded locally and has no score
          penalty. Tests submit on expiry while open or when resumed.
        </p>
        {history.length > 0 && <h2 className="qt-h2">Recent attempts</h2>}
        {history.map((a) => (
          <button
            className="qt-panel p-4 w-full text-left"
            key={a.started}
            onClick={() => onPage(root + '-review-' + a.started)}
          >
            {a.title} · {a.date} · {a.result.results?.filter((r) => r.pass).length || 0} passed →
          </button>
        ))}
      </section>
    );
  const id = draft.ids[draft.index];
  const drill = drills[id];
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <Clock size={18} />
        <strong className="font-mono text-[#e1f534]">
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </strong>
        <span className="mr-auto">
          {problem?.title ||
            Object.keys(draft.answers).length + ' of ' + draft.ids.length + ' answered'}
        </span>
        <button className="qt-btn-primary" disabled={busy} onClick={() => run(true)}>
          {busy ? 'Checking…' : 'Submit test'}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <TrialCamera
        onFlag={(reason) =>
          save({
            ...draft,
            events: [
              ...(draft.events || []),
              { reason, seconds: Math.floor((Date.now() - draft.started) / 1000) },
            ],
          })
        }
      />
      {aptitude ? (
        <div className="qt-panel p-6 space-y-5">
          <div className="flex gap-2 flex-wrap">
            {draft.ids.map((n, i) => (
              <button
                key={n}
                onClick={() => save({ ...draft, index: i })}
                className={i === draft.index ? 'qt-btn-primary' : 'qt-btn-secondary'}
              >
                {i + 1}
                {draft.answers[n] != null ? ' ✓' : ''}
              </button>
            ))}
          </div>
          <p className="text-[#cba6e8]">{drill[0]}</p>
          <h2 className="qt-h2">{drill[1]}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {drill[2].map((choice, i) => (
              <button
                key={choice}
                aria-pressed={draft.answers[id] === i}
                className={
                  '!whitespace-normal !h-auto !min-h-12 !break-words ' +
                  (draft.answers[id] === i ? 'qt-btn-primary' : 'qt-btn-secondary')
                }
                onClick={() => save({ ...draft, answers: { ...draft.answers, [id]: i } })}
              >
                {'ABCD'[i]}. {choice}
              </button>
            ))}
          </div>
          <button
            className="qt-btn-secondary"
            disabled={draft.index === 0}
            onClick={() => save({ ...draft, index: draft.index - 1 })}
          >
            Previous
          </button>{' '}
          <button
            className="qt-btn-secondary"
            disabled={draft.index === draft.ids.length - 1}
            onClick={() => save({ ...draft, index: draft.index + 1 })}
          >
            Next
          </button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
          <article className="qt-panel min-w-0 p-5 space-y-4">
            <h2 className="qt-h2">{problem.skill}</h2>
            {problem.statement.map((s) => (
              <p key={s}>{s}</p>
            ))}
            {problem.examples.map((e) => (
              <div className="bg-black/40 p-3 rounded-lg font-mono break-all" key={e.input}>
                {e.input} → {e.output}
                <p>{e.note}</p>
              </div>
            ))}
            {problem.constraints.map((c) => (
              <p key={c} className="qt-body">
                {c}
              </p>
            ))}
            {problem.hints.slice(0, draft.hints).map((h) => (
              <p key={h} className="text-[#64e0ba]">
                {h}
              </p>
            ))}
            {draft.hints < problem.hints.length && (
              <button
                className="qt-btn-secondary"
                onClick={() => save({ ...draft, hints: draft.hints + 1 })}
              >
                Reveal hint
              </button>
            )}
          </article>
          <div className="min-w-0 space-y-3">
            <CodeEditor
              value={draft.code}
              readOnly={busy}
              onChange={(code) => {
                save({ ...draft, code });
                setOutput(null);
              }}
              onRun={() => run(false)}
            />
            <button className="qt-btn-secondary" disabled={busy} onClick={() => run(false)}>
              <Play size={16} /> Run examples
            </button>{' '}
            <span className="qt-body">Ctrl + Enter · Submit for hidden tests</span>
          </div>
        </div>
      )}
      {output && <Results data={output} />}
    </section>
  );
}
function Results({ data }) {
  return (
    <div className="qt-panel p-5 space-y-4 break-words">
      {data.error && <p role="alert">{data.error}</p>}
      {data.logs?.length > 0 && <pre className="overflow-auto">{data.logs.join('\n')}</pre>}
      {data.results?.map((r, i) => (
        <article key={i} className="border-b border-white/10 pb-4">
          <h3 className={r.pass ? 'text-[#64e0ba]' : 'text-rose-300'}>
            {r.pass && <CheckCircle size={16} className="inline" />} {i + 1}. {r.label}
          </h3>
          <p className="qt-body">{r.detail}</p>
        </article>
      ))}
    </div>
  );
}
