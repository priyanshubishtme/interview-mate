import React, { useEffect, useRef, useState } from 'react';
import { Clock, Play, Sparkles } from 'lucide-react';
import { accountKey } from '../lib/account';
import { elapsed, readSaved, request, score } from '../lib/assessments';
import { runChallenge } from '../lib/runChallenge';
import { CodeEditor } from './CodeEditor';
import TrialCamera from './TrialCamera';

export function Problem({ item }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-[#64e0ba]">
        {item.type} · {item.skill}
      </p>
      <h2 className="text-xl font-semibold">{item.title}</h2>
      {item.problem && (
        <>
          {item.problem.statement.map((s) => (
            <p key={s}>{s}</p>
          ))}
          <h3>Examples</h3>
          {item.problem.examples.map((e) => (
            <div className="font-mono text-sm p-3 rounded-xl bg-black/40" key={e.input}>
              {e.input}
              <div className="text-[#64e0ba]">→ {e.output}</div>
              {e.note}
            </div>
          ))}
          {item.problem.constraints.map((c) => (
            <p className="qt-body" key={c}>
              {c}
            </p>
          ))}
        </>
      )}
    </div>
  );
}

function coach(item, prompt, step) {
  const hints = item.problem?.hints;
  if (hints) {
    if (/edge|boundary|empty|case/i.test(prompt))
      return (
        'Trace the smallest permitted input and one repeated value. Compare the result with the constraints: ' +
        item.problem.constraints[0]
      );
    if (/error|debug|fail/i.test(prompt))
      return (
        'Check the function name ' +
        item.problem.fn +
        ' and its return type. Trace ' +
        item.problem.examples[0].input +
        ' one step at a time. Expect ' +
        item.problem.examples[0].output +
        '.'
      );
    return hints[Math.min(step, hints.length - 1)];
  }
  if (item.quiz)
    return [
      'Identify what the question asks for and predict the units or result type before reading the choices.',
      'Eliminate an option by checking a boundary case. For code, track each variable after every statement.',
      'Try explaining why each remaining alternative could be wrong.',
    ][Math.min(step, 2)];
  return [
    'Start with a direct claim. Add a concrete example and explain how you checked it.',
    'Connect your reasoning to ' + item.keywords.slice(0, 2).join(' and ') + '.',
    'What changes if your first assumption is wrong? Describe a trade-off and a test.',
  ][Math.min(step, 2)];
}

async function grade(item, answer) {
  if (item.quiz) return [answer === item.quiz[2][item.quiz[3]]];
  if (!item.problem) return [];
  if (!answer.trim()) return item.problem.tests.map(() => false);
  const output = await runChallenge(item.problem, answer, true);
  return item.problem.tests.map((_, i) => !!output.results?.[i]?.pass);
}

function CodeHistory({ row }) {
  const runs = row.snapshots || [];
  const [index, setIndex] = useState(runs.length);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (index + 1 >= runs.length) setPlaying(false);
      setIndex((i) => Math.min(i + 1, runs.length));
    }, 1300);
    return () => clearTimeout(timer);
  }, [playing, index, runs.length]);
  return (
    <div className="space-y-3">
      {runs.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            className="qt-btn-secondary"
            onClick={() => {
              if (index === runs.length) setIndex(0);
              setPlaying(!playing);
            }}
          >
            {playing ? 'Pause' : 'Replay test runs'}
          </button>
          <input
            className="flex-1 accent-[#64e0ba]"
            aria-label="Code snapshot"
            type="range"
            min="0"
            max={runs.length}
            value={index}
            onChange={(e) => {
              setPlaying(false);
              setIndex(Number(e.target.value));
            }}
          />
          <span className="qt-caption">
            {index === runs.length ? 'Submission' : 'Run at ' + elapsed(runs[index].seconds)}
          </span>
        </div>
      )}
      <CodeEditor
        label="Code review"
        readOnly
        value={runs[index]?.code ?? (row.answer || '// Skipped')}
        minLines={5}
      />
    </div>
  );
}
export function Breakdown({ report, items }) {
  return (
    <div className="space-y-4">
      <p className="qt-body">
        The score averages each graded question equally. Coding credit follows the fraction of tests
        passed in the candidate’s browser. Written responses need human review. Session events have
        no score penalty.
      </p>
      {report.results.map((row, i) => {
        const item = items[row.question];
        if (!item) return null;
        return (
          <article key={row.question} className="qt-panel p-5 space-y-3">
            <p className="text-[#cba6e8]">
              {item.skill} · {elapsed(row.seconds)} ·{' '}
              {row.tests.length
                ? row.tests.filter(Boolean).length + ' / ' + row.tests.length + ' passed'
                : 'Written response'}
            </p>
            <h3 className="font-semibold">
              {i + 1}. {item.title}
            </h3>
            {item.problem ? (
              <CodeHistory row={row} />
            ) : (
              <pre className="rounded-xl p-4 bg-black/40 whitespace-pre-wrap break-words text-sm">
                {row.answer || 'Skipped'}
              </pre>
            )}
            {item.problem?.tests.map((test, index) => (
              <p key={test.id} className={row.tests[index] ? 'text-[#64e0ba]' : 'text-rose-300'}>
                {row.tests[index] ? '✓' : '×'} {test.label} · {JSON.stringify(test.args)} →{' '}
                {JSON.stringify(test.expected)}
              </p>
            ))}
            {item.quiz && (
              <p>
                Answer · {item.quiz[2][item.quiz[3]]}. {item.quiz[4]}
              </p>
            )}
            {item.outline && <p>Answer outline · {item.outline}</p>}
          </article>
        );
      })}
      <section className="qt-panel p-5 space-y-2">
        <h2 className="qt-h2">Session timeline</h2>
        {report.events.map((event, i) => (
          <p key={i} className="border-t border-white/10 pt-2 text-sm">
            <span className="text-[#64e0ba]">
              {elapsed(event.seconds)} · Q
              {report.results.findIndex((r) => r.question === event.question) + 1}
            </span>{' '}
            · {event.kind} {event.detail}
          </p>
        ))}
      </section>
    </div>
  );
}

export default function AssessmentRoom({ paper, items, onNew }) {
  const key = accountKey('assessment-attempt-' + paper.id);
  const [attempt, setAttempt] = useState(() => readSaved(key));
  const live = useRef(attempt);
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [panel, setPanel] = useState('Problem');
  const [output, setOutput] = useState(null);
  const [prompt, setPrompt] = useState('');
  const submitting = useRef(false);
  const mounted = useRef(true);
  const finishRef = useRef();
  const active = attempt?.deadline && !attempt.report;
  const index = attempt?.index || 0;
  const item = items[paper.questions[index]];
  const answer = attempt?.answers?.[item?.id] ?? item?.problem?.starter ?? '';
  const remaining = Math.max(0, Math.ceil((attempt?.deadline - now) / 1000));
  function update(patch) {
    const next = { ...live.current, ...patch };
    live.current = next;
    setAttempt(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      setError('Browser storage is full. Keep this page open to finish.');
    }
  }
  function change(patch, kind, detail = '') {
    const state = live.current;
    if (!state || state.report || submitting.current) return;
    if (kind !== 'Submitted' && Date.now() >= state.deadline) return;
    const seconds = Math.max(
      0,
      Math.min(paper.minutes * 60, Math.floor((Date.now() - state.started) / 1000)),
    );
    const question = paper.questions[state.index];
    const times = {
      ...state.times,
      [question]: (state.times[question] || 0) + Math.max(0, seconds - state.last),
    };
    const events = kind
      ? [...state.events, { seconds, question, kind, detail: detail.slice(0, 1500) }].slice(-150)
      : state.events;
    update({ ...patch, events, times, last: seconds });
  }
  async function begin(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const identity = {
      name: paper.local ? 'You' : form.get('name').trim(),
      email: paper.local ? '' : form.get('email').trim(),
      ticket: attempt?.ticket || crypto.randomUUID(),
    };
    update({ ticket: identity.ticket });
    setBusy('Starting…');
    setError('');
    try {
      const { remaining } = paper.local
        ? { remaining: paper.minutes * 60 }
        : await request('/' + paper.id + '/start', identity);
      const started = Date.now();
      update({
        ...identity,
        started,
        deadline: started + remaining * 1000,
        index: 0,
        answers: {},
        events: [],
        times: {},
        last: 0,
      });
      setNow(started);
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }
  async function finish() {
    if (submitting.current || live.current.report) return;
    change({}, 'Submitted');
    submitting.current = true;
    setBusy('Checking answers…');
    setError('');
    const state = live.current;
    try {
      const results = [];
      for (const question of paper.questions) {
        const response = state.answers[question] || '';
        const tests = await grade(items[question], response);
        results.push({
          question,
          answer: response,
          tests,
          seconds: state.times[question] || 0,
          snapshots: state.snapshots?.[question] || [],
        });
      }
      const report = paper.local
        ? { events: state.events, results }
        : await request('/' + paper.id + '/submit', {
            ticket: state.ticket,
            events: state.events,
            results,
          });
      update({ report });
      window.scrollTo(0, 0);
    } catch (err) {
      setError('Submission failed. ' + err.message + ' Retry with Submit test.');
      submitting.current = false;
    } finally {
      setBusy('');
    }
  }
  useEffect(() => {
    finishRef.current = finish;
  });
  useEffect(() => {
    mounted.current = true;
    if (!active) return;
    let expired = false;
    function tick() {
      const t = Date.now();
      setNow(t);
      if (!expired && t >= live.current.deadline) {
        expired = true;
        finishRef.current();
      }
    }
    function visibility() {
      if (document.hidden) change({}, 'Tab hidden');
      tick();
    }
    const timer = setInterval(tick, 500);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      mounted.current = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [active, paper]);
  if (paper.questions.some((id) => !items[id]))
    return <p role="alert">A question is unavailable. Ask the creator to issue a new link.</p>;
  if (attempt?.report)
    return (
      <>
        <header>
          <p className="text-[#64e0ba]">Submitted · {paper.name}</p>
          <h1 className="qt-display">{score(attempt.report)}</h1>
        </header>
        {paper.local && (
          <button className="qt-btn-secondary" onClick={onNew}>
            Choose another test
          </button>
        )}
        <Breakdown report={attempt.report} items={items} />
        <button
          className="qt-btn-secondary"
          onClick={() => {
            localStorage.removeItem(key);
            live.current = null;
            setAttempt(null);
            submitting.current = false;
            setOutput(null);
            setPanel('Problem');
          }}
        >
          Start another attempt
        </button>
      </>
    );
  if (!active)
    return (
      <div className="grid md:grid-cols-2 gap-8 items-start pt-6">
        <section className="space-y-5">
          <p className="text-[#64e0ba]">{paper.role}</p>
          <h1 className="qt-display">{paper.name}</h1>
          <p>
            {paper.questions.length} {paper.questions.length === 1 ? 'question' : 'questions'} ·{' '}
            {paper.minutes} min · Assistant {paper.assistant ? 'on' : 'off'}
          </p>
          <p className="qt-body">
            One timer covers the entire assessment. You can revisit questions. Reloading resumes
            your draft and the timer keeps running.
          </p>
          {paper.local ? (
            <p className="qt-body">
              This test stays in this browser. Camera checks are optional. The timeline records tab
              changes, pasted code and camera flags without saving video.
            </p>
          ) : (
            <p className="qt-body">
              The creator receives your name, email, answers, scores and timeline on this server.
              The timeline includes tab changes, paste events, the last four code runs per question,
              assistant messages and optional camera flags. Video stays on your device.
            </p>
          )}
        </section>
        <form className="qt-panel p-6 space-y-4" onSubmit={begin}>
          {paper.local ? (
            <>
              <h2 className="qt-h2">Ready to start?</h2>
              <p>
                Finish within {paper.minutes} min. Keep this tab open for automatic submission. If
                you close it, reopen this test to finish.
              </p>
            </>
          ) : (
            <>
              <h2 className="qt-h2">Candidate details</h2>
              <label className="block">
                Your name
                <input
                  required
                  name="name"
                  pattern=".*\S.*"
                  maxLength="100"
                  className="qt-input mt-2"
                />
              </label>
              <label className="block">
                Email
                <input
                  required
                  type="email"
                  name="email"
                  maxLength="200"
                  className="qt-input mt-2"
                />
              </label>
              <label className="flex gap-3 items-center">
                <input type="checkbox" required />I agree to share my work and activity with the
                creator.
              </label>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="qt-btn-primary w-full" disabled={!!busy}>
            {busy || (paper.local ? 'Start test' : 'Start assessment')}
          </button>
        </form>
      </div>
    );
  const marked = attempt.marked || [];
  const answered = paper.questions.filter((q) => attempt.answers[q]?.trim()).length;
  const chat = attempt.events.filter((e) => e.question === item.id && e.kind === 'Assistant');
  function select(i) {
    change({ index: i }, 'Navigation', 'Opened Q' + (i + 1));
    setOutput(null);
    setPrompt('');
    setPanel('Problem');
    window.scrollTo(0, 0);
  }
  function edit(value) {
    change({ answers: { ...live.current.answers, [item.id]: value } });
    setOutput(null);
  }
  async function run() {
    setBusy('Running tests…');
    try {
      const data = await runChallenge(item.problem, answer, false);
      if (!mounted.current || submitting.current) return;
      setOutput(data);
      change(
        {
          snapshots: {
            ...live.current.snapshots,
            [item.id]: [
              ...(live.current.snapshots?.[item.id] || []),
              {
                code: answer,
                seconds: Math.max(0, Math.floor((Date.now() - live.current.started) / 1000)),
              },
            ].slice(-4),
          },
        },
        'Test run',
        data.error ||
          data.results.filter((r) => r.pass).length + '/' + data.results.length + ' passed',
      );
    } finally {
      if (!submitting.current) setBusy('');
    }
  }
  return (
    <>
      <header className="sticky top-[60px] z-20 flex gap-2 items-center border-b border-white/10 bg-[#0e0d14] py-3 px-2">
        <div className="mr-auto flex-1 min-w-0">
          <h1 className="truncate text-sm sm:text-lg font-semibold">{paper.name}</h1>
          <p className="qt-caption">
            <span className="hidden sm:inline">{attempt.name} · </span>Q{index + 1} of{' '}
            {paper.questions.length}
          </p>
        </div>
        <strong
          aria-label="Time remaining"
          className={
            'inline-flex items-center gap-2 font-mono ' +
            (remaining <= 60 ? 'text-rose-300' : 'text-[#e1f534]')
          }
        >
          <Clock size={17} />
          {elapsed(remaining)}
        </strong>
        <button
          disabled={!!busy}
          className="qt-btn-primary"
          onClick={() => {
            const blank = paper.questions.length - answered;
            if (
              (!blank && !marked.length) ||
              confirm(
                `You have ${blank} unanswered and ${marked.length} flagged. Submit the whole assessment now?`,
              )
            )
              finish();
          }}
        >
          {busy || 'Submit test'}
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      <div className="space-y-3">
        <div className="h-1 bg-white/10">
          <div
            className="bg-[#64e0ba] h-full transition-[width]"
            style={{ width: (100 * answered) / paper.questions.length + '%' }}
          />
        </div>
        <div className="flex items-center gap-3 flex-wrap text-sm">
          <span>
            {answered} / {paper.questions.length} answered
          </span>
          <span className="text-[#cba6e8]">{marked.length} flagged</span>
          <button
            className="ml-auto rounded-lg px-3 py-2 bg-white/10 aria-pressed:text-[#cba6e8]"
            aria-pressed={marked.includes(item.id)}
            disabled={!remaining || !!busy}
            onClick={() =>
              change({
                marked: marked.includes(item.id)
                  ? marked.filter((id) => id !== item.id)
                  : [...marked, item.id],
              })
            }
          >
            {marked.includes(item.id) ? 'Unflag question' : 'Flag for review'}
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <nav aria-label="Questions" className="flex gap-2 flex-wrap">
          {paper.questions.map((id, i) => (
            <button
              key={id}
              disabled={!!busy}
              aria-current={index === i ? 'step' : undefined}
              className="rounded-lg px-3 py-2 bg-white/10 aria-[current=step]:bg-[#cba6e8] aria-[current=step]:text-black"
              onClick={() => select(i)}
            >
              {i + 1}
              {attempt.answers[id]?.trim() ? ' ✓' : ''}
              {marked.includes(id) ? ' ⚑' : ''}
            </button>
          ))}
        </nav>
        <TrialCamera onFlag={(reason) => change({}, reason)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[2fr_3fr] items-start">
        <section className="qt-panel p-5 space-y-5">
          <div className="flex gap-2">
            {['Problem', ...(paper.assistant ? ['Pair assistant'] : [])].map((name) => (
              <button
                key={name}
                aria-pressed={panel === name}
                className="px-3 py-2 rounded-lg aria-pressed:bg-white/10"
                onClick={() => setPanel(name)}
              >
                {name === 'Pair assistant' && (
                  <Sparkles size={15} className="inline mr-1 text-[#64e0ba]" />
                )}
                {name}
              </button>
            ))}
          </div>
          {panel === 'Problem' ? (
            <Problem item={item} />
          ) : (
            <div className="space-y-4">
              <p className="qt-caption">Guided hints · Messages appear in the review.</p>
              {chat.map((event, i) => (
                <p key={i} className="text-sm whitespace-pre-wrap border-l-2 border-[#64e0ba] pl-3">
                  {event.detail}
                </p>
              ))}
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!prompt.trim()) return;
                  change({}, 'Assistant', prompt.trim() + '\n' + coach(item, prompt, chat.length));
                  setPrompt('');
                }}
              >
                <input
                  className="qt-input"
                  maxLength="300"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  aria-label="Ask the assistant"
                  placeholder="Ask for a hint or debugging help"
                />
                <button className="qt-btn-secondary" disabled={!!busy || !remaining}>
                  Ask assistant
                </button>
              </form>
            </div>
          )}
        </section>
        <section className="qt-panel p-5 space-y-4">
          {item.quiz ? (
            <>
              <h2 className="qt-h2">Select one answer</h2>
              {answer && (
                <button
                  className="qt-caption underline"
                  disabled={!!busy || !remaining}
                  onClick={() => edit('')}
                >
                  Clear choice
                </button>
              )}
              {item.quiz[2].map((c, i) => (
                <button
                  key={c}
                  className="block w-full text-left rounded-xl border border-white/15 p-4 aria-pressed:text-[#e1f534] aria-pressed:border-[#e1f534]"
                  aria-pressed={answer === c}
                  disabled={!!busy || !remaining}
                  onClick={() => edit(c)}
                >
                  {'ABCD'[i]}. {c}
                </button>
              ))}
            </>
          ) : (
            <>
              <div className="flex justify-between items-center">
                <b>{item.problem ? 'solution.js' : 'Written response'}</b>
                {item.problem && (
                  <button
                    disabled={!!busy || !remaining}
                    onClick={() => {
                      if (confirm('Reset this solution?')) {
                        const answers = { ...live.current.answers };
                        delete answers[item.id];
                        change({ answers }, 'Reset code');
                        setOutput(null);
                      }
                    }}
                    className="qt-caption"
                  >
                    Reset code
                  </button>
                )}
              </div>
              {item.problem ? (
                <CodeEditor
                  key={item.id}
                  value={answer}
                  onChange={edit}
                  readOnly={!!busy || !remaining}
                  onPaste={() => change({}, 'Paste')}
                  onRun={run}
                />
              ) : (
                <textarea
                  className="w-full min-h-72 rounded-xl bg-black/40 p-4 font-mono text-sm text-[#a9f1dd]"
                  maxLength={20000}
                  spellCheck
                  aria-label="Written response"
                  disabled={!!busy || !remaining}
                  onPaste={() => change({}, 'Paste')}
                  value={answer}
                  onChange={(e) => edit(e.target.value)}
                />
              )}
              {item.problem && (
                <>
                  <button
                    className="qt-btn-secondary"
                    onClick={run}
                    disabled={!!busy || !remaining}
                  >
                    <Play size={14} /> Run tests
                  </button>{' '}
                  <span className="qt-caption">
                    Ctrl + Enter runs tests · Esc then Tab leaves the editor
                  </span>
                </>
              )}
              {output && (
                <div role="status" className="space-y-2 text-sm">
                  {output.error}
                  {output.logs?.length > 0 && (
                    <pre className="overflow-auto">{output.logs.join('\n')}</pre>
                  )}
                  {output.results?.map((r) => (
                    <p key={r.label} className={r.pass ? 'text-[#64e0ba]' : 'text-rose-300'}>
                      {r.label} · {r.pass ? 'Passed' : r.detail}
                    </p>
                  ))}
                </div>
              )}
            </>
          )}
          <div className="flex gap-2 justify-between border-t border-white/10 pt-4">
            <button
              className="qt-btn-secondary"
              onClick={() => select(index - 1)}
              disabled={!!busy || index === 0}
            >
              Previous
            </button>
            {index + 1 < paper.questions.length ? (
              <button
                className="qt-btn-primary"
                disabled={!!busy}
                onClick={() => select(index + 1)}
              >
                Next question →
              </button>
            ) : (
              <span className="qt-caption self-center">Last question</span>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
