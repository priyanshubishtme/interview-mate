import React, { useState, useEffect } from 'react';
import {
  ClipboardList,
  Library,
  Users,
  ArrowUp,
  ArrowDown,
  X,
  Copy,
  Plus,
  Check,
  Trash2,
} from 'lucide-react';
import { getBanks } from '../lib/api';
import { accountKey } from '../lib/account';
import { catalog, readSaved, request, testLink, score } from '../lib/assessments';
import AssessmentRoom, { Breakdown, Problem } from '../components/AssessmentRoom';
import Modal from '../components/Modal';

function blank() {
  return {
    id: crypto.randomUUID(),
    name: '',
    role: '',
    minutes: 60,
    assistant: true,
    questions: [],
  };
}
const tabs = [
  ['library', 'Question library', Library],
  ['builder', 'Assessments', ClipboardList],
  ['candidates', 'Candidates', Users],
];
export default function AssessmentsPage({ section, onPage }) {
  const take = Boolean(section?.startsWith('take-'));
  const draftKey = accountKey('assessment-draft');
  const [draft, setDraft] = useState(() => readSaved(draftKey) || blank());
  const [items, setItems] = useState(null);
  const libraryRequest = React.useRef(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [share, setShare] = useState(null);
  const tab = section?.startsWith('candidate-') ? 'candidates' : section || 'library';
  const paperId = take ? section.slice(5) : null;
  const reviewing = !take && tab === 'candidates';
  useEffect(() => {
    setMessage('');
    setShare(null);
  }, [section]);
  const refresh = () => setVersion((v) => v + 1);
  useEffect(() => {
    let stale = false;
    setError('');
    if (take && !/^[0-9a-f-]{36}$/i.test(paperId)) {
      setError('Invalid assessment link.');
      return;
    }
    // Reuse the same question bank while moving between the builder and reviews.
    libraryRequest.current ??= getBanks()
      .then(catalog)
      .catch((err) => {
        libraryRequest.current = null;
        throw err;
      });
    Promise.all([libraryRequest.current, take ? request('/' + paperId) : request('', null, true)])
      .then(([library, payload]) => {
        if (stale) return;
        setItems(library);
        setData(payload);
      })
      .catch((e) => {
        if (!stale) setError(e.message);
      });
    return () => {
      stale = true;
    };
  }, [paperId, version, take, reviewing]);
  function change(patch) {
    const next = { ...draft, ...patch };
    setDraft(next);
    setMessage('');
    try {
      localStorage.setItem(draftKey, JSON.stringify(next));
    } catch {
      setError('Storage full. Draft changes could not be saved.');
    }
  }
  async function perform(fn) {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      await fn();
      refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function add(id) {
    if (draft.questions.includes(id))
      change({ questions: draft.questions.filter((q) => q !== id) });
    else if (draft.questions.length < 25) change({ questions: [...draft.questions, id] });
  }
  function move(i, by) {
    const questions = [...draft.questions];
    [questions[i], questions[i + by]] = [questions[i + by], questions[i]];
    change({ questions });
  }
  const ready = Boolean(items && data && (take ? data.id === section.slice(5) : data.papers));
  const candidate =
    ready && !take ? data.attempts.find((a) => 'candidate-' + a.id === section) : null;
  return (
    <main className="qt-page pb-14 pt-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {!take && (
          <nav
            aria-label="Assessment workspace"
            className="flex flex-wrap gap-1 border-b border-white/10 pb-3"
          >
            {tabs.map(([key, name, Icon]) => (
              <button
                key={key}
                aria-pressed={tab === key}
                onClick={() => onPage(key)}
                className="flex gap-2 items-center rounded-lg px-3 py-3 text-sm text-white/70 aria-pressed:text-[#e1f534] aria-pressed:bg-white/10"
              >
                <Icon size={16} />
                {name}
              </button>
            ))}
          </nav>
        )}
        {error && (
          <p role="alert">
            {error}{' '}
            <button className="underline" onClick={refresh}>
              Retry
            </button>
          </p>
        )}
        {message && (
          <p role="status" className="text-[#64e0ba]">
            {message}
          </p>
        )}
        {!ready && !error && <p role="status">Opening assessment…</p>}
        {ready && take && <AssessmentRoom key={data.id} paper={data} items={items} />}
        {ready && tab === 'builder' && (
          <>
            <header>
              <h1 className="qt-display">Assessments</h1>
              <p className="qt-body mt-2">
                Combine coding, aptitude and written questions in one timed session.
              </p>
            </header>
            <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
              <form
                className="qt-panel p-6 space-y-5"
                onSubmit={(e) => {
                  e.preventDefault();
                  perform(async () => {
                    const paper = await request('', draft, true);
                    change(blank());
                    setShare(paper);
                    setMessage('Assessment saved.');
                  });
                }}
              >
                <div className="flex justify-between items-center">
                  <h2 className="qt-h2">New assessment</h2>
                  <span className="qt-caption">Draft saved locally</span>
                </div>
                <label className="block">
                  Assessment name
                  <input
                    required
                    maxLength={100}
                    className="qt-input mt-2"
                    placeholder="Backend screening"
                    value={draft.name}
                    onChange={(e) => change({ name: e.target.value })}
                  />
                </label>
                <div className="grid sm:grid-cols-[2fr_1fr] gap-4">
                  <label>
                    Role
                    <input
                      required
                      maxLength={100}
                      className="qt-input mt-2"
                      placeholder="Software engineer"
                      value={draft.role}
                      onChange={(e) => change({ role: e.target.value })}
                    />
                  </label>
                  <label>
                    Minutes
                    <input
                      type="number"
                      min="1"
                      max="240"
                      className="qt-input mt-2"
                      value={draft.minutes}
                      required
                      onChange={(e) =>
                        change({ minutes: e.target.value === '' ? '' : Number(e.target.value) })
                      }
                    />
                  </label>
                </div>
                <label className="flex gap-3 items-center">
                  <input
                    type="checkbox"
                    className="accent-[#e1f534] size-5"
                    checked={draft.assistant}
                    onChange={(e) => change({ assistant: e.target.checked })}
                  />
                  Allow the pair assistant
                </label>
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <b>Questions · {draft.questions.length}/25</b>
                  <span className="qt-caption">
                    {draft.questions.reduce((n, id) => n + (items[id]?.minutes || 0), 0)} min
                    suggested
                  </span>
                </div>
                <ol className="space-y-2">
                  {draft.questions.map((id, i) => (
                    <li key={id} className="flex gap-2 rounded-xl bg-white/5 p-3 items-center">
                      <span className="text-[#64e0ba]">{i + 1}</span>
                      <span className="flex-1 text-sm">
                        {items[id]?.title || 'Unavailable question'}
                      </span>
                      {[
                        [ArrowUp, 'Move up', -1],
                        [ArrowDown, 'Move down', 1],
                        [X, 'Remove', 0],
                      ].map(([Icon, label, by]) => (
                        <button
                          key={label}
                          type="button"
                          className="p-2 disabled:opacity-20"
                          aria-label={label + ' ' + (i + 1)}
                          disabled={i + by < 0 || i + by >= draft.questions.length}
                          onClick={() => (by ? move(i, by) : add(id))}
                        >
                          <Icon size={15} />
                        </button>
                      ))}
                    </li>
                  ))}
                </ol>
                <button
                  type="button"
                  className="text-[#cba6e8] flex items-center gap-2"
                  onClick={() => onPage('library')}
                >
                  <Plus size={16} />
                  Add from library
                </button>
                <div className="flex justify-between pt-4 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm('Clear this draft?')) change(blank());
                    }}
                  >
                    Clear
                  </button>
                  <button
                    className="qt-btn-primary"
                    disabled={
                      busy || !draft.questions.length || !draft.name.trim() || !draft.role.trim()
                    }
                  >
                    {busy ? 'Saving…' : 'Save assessment'}
                  </button>
                </div>
              </form>
              <section className="space-y-4">
                <h2 className="qt-h2">Saved · {data.papers.length}</h2>
                {!data.papers.length && (
                  <div className="border border-dashed border-white/20 text-center p-10 rounded-2xl">
                    <ClipboardList className="mx-auto text-[#cba6e8] mb-4" />
                    <p>Your first saved assessment will appear here with its candidate link.</p>
                  </div>
                )}
                {data.papers.map((p) => (
                  <article key={p.id} className="qt-panel p-5 space-y-3">
                    <h3 className="text-lg font-semibold">{p.name}</h3>
                    <p className="qt-body">
                      {p.role} · {p.questions.length}{' '}
                      {p.questions.length === 1 ? 'question' : 'questions'} · {p.minutes} min
                    </p>
                    <div className="flex items-center gap-3 flex-wrap">
                      <button className="qt-btn-primary" onClick={() => setShare(p)}>
                        Share link
                      </button>
                      <button className="qt-btn-secondary" onClick={() => onPage('take-' + p.id)}>
                        Take test
                      </button>
                      <button
                        onClick={() => {
                          if (!draft.questions.length || confirm('Replace the current draft?'))
                            change({ ...p, id: crypto.randomUUID() });
                        }}
                      >
                        Duplicate
                      </button>
                      <button
                        aria-label={'Delete ' + p.name}
                        className="ml-auto p-2"
                        disabled={busy}
                        onClick={() => {
                          if (
                            confirm(
                              'Delete this assessment, link and all its candidate submissions?',
                            )
                          )
                            perform(() => request('/' + p.id + '/remove', {}, true));
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </article>
                ))}
              </section>
            </div>
          </>
        )}
        {ready && tab === 'library' && (
          <LibraryPage
            items={Object.values(items)}
            selected={draft.questions}
            toggle={add}
            back={() => onPage('builder')}
          />
        )}
        {ready &&
          tab === 'candidates' &&
          (candidate ? (
            <Candidate
              key={candidate.id}
              attempt={candidate}
              items={items}
              paper={data.papers.find((p) => p.id === candidate.assessment)}
              back={() => onPage('candidates')}
              save={(stage, notes) =>
                perform(async () => {
                  await request('/review/' + candidate.id, { stage, notes }, true);
                  setMessage('Review saved.');
                })
              }
              busy={busy}
            />
          ) : (
            <Candidates data={data} refresh={refresh} open={(id) => onPage('candidate-' + id)} />
          ))}
        {share && (
          <Modal label="Share assessment" onClose={() => setShare(null)}>
            <Share paper={share} />
          </Modal>
        )}
      </div>
    </main>
  );
}
function Share({ paper }) {
  const [status, setStatus] = useState('');
  const link = testLink(paper.id);
  return (
    <section className="space-y-4">
      <h2 className="qt-h2">Share assessment</h2>
      <p>
        {paper.name} · {paper.minutes} min
      </p>
      <input
        aria-label="Candidate link"
        readOnly
        className="qt-input"
        value={link}
        onFocus={(e) => e.target.select()}
      />
      <p className="qt-body">
        {['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)
          ? 'This localhost link works on this computer. To invite other devices, open the workspace on a shared deployment.'
          : 'Anyone with this link can take the assessment.'}
      </p>
      <button
        className="qt-btn-primary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            setStatus('Copied');
          } catch {
            setStatus('Select and copy the link above.');
          }
        }}
      >
        <Copy size={16} />
        Copy link
      </button>{' '}
      <span role="status">{status}</span>
    </section>
  );
}
function LibraryPage({ items, selected, toggle, back }) {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({});
  const [preview, setPreview] = useState(null);
  const [limit, setLimit] = useState(12);
  const [sort, setSort] = useState('default');
  const [day] = useState(() => Math.floor(Date.now() / 86400000));
  const term = search.trim().toLowerCase();
  const searched = items.filter((q) =>
    [q.title, q.type, q.skill, q.problem?.summary].join(' ').toLowerCase().includes(term),
  );
  function filtered(exclude) {
    return searched.filter((q) =>
      Object.entries(filters).every(
        ([key, value]) => key === exclude || !value || q[key] === value,
      ),
    );
  }
  function options(key) {
    const counts = new Map();
    for (const q of filtered(key)) {
      if (q[key]) counts.set(q[key], (counts.get(q[key]) || 0) + 1);
    }
    if (filters[key] && !counts.has(filters[key])) counts.set(filters[key], 0);
    return [...counts].sort(([a], [b]) => a.localeCompare(b));
  }
  const matches = filtered().sort((a, b) =>
    sort === 'title'
      ? a.title.localeCompare(b.title)
      : sort === 'skill'
        ? a.skill.localeCompare(b.skill) || a.title.localeCompare(b.title)
        : sort === 'time'
          ? a.minutes - b.minutes
          : 0,
  );
  // Step by one to cycle through every start position, even for short filtered lists.
  const offset = matches.length ? day % matches.length : 0;
  const rows = sort === 'daily' ? matches.slice(offset).concat(matches.slice(0, offset)) : matches;
  function selection(q) {
    const picked = selected.includes(q.id);
    return (
      <button
        className={picked ? 'qt-btn-secondary' : 'qt-btn-primary'}
        aria-pressed={picked}
        disabled={!picked && selected.length >= 25}
        onClick={() => toggle(q.id)}
      >
        {picked ? <Check size={16} /> : <Plus size={16} />}
        {picked ? 'Added' : 'Add'}
      </button>
    );
  }
  return (
    <>
      <header className="flex flex-wrap justify-between gap-4 items-center">
        <div>
          <p className="eyebrow">Assessments</p>
          <h1 className="qt-display">Question library</h1>
          <p className="qt-body mt-1">
            {rows.length} {rows.length === 1 ? 'match' : 'matches'} · {items.length} questions
          </p>
        </div>
        <button className="qt-btn-primary" onClick={back}>
          Draft assessment ({selected.length}/25) →
        </button>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <input
          type="search"
          aria-label="Search questions"
          className="qt-input"
          value={search}
          placeholder="Search by title, topic or company"
          onChange={(e) => {
            setSearch(e.target.value);
            setLimit(12);
          }}
        />
        {Object.entries({ type: 'All types', level: 'All levels', skill: 'All skills' }).map(
          ([key, label]) => (
            <select
              key={key}
              aria-label={label}
              className="qt-input"
              value={filters[key] || ''}
              onChange={(e) => {
                setFilters({ ...filters, [key]: e.target.value });
                setLimit(12);
              }}
            >
              <option value="">{label}</option>
              {options(key).map(([v, count]) => (
                <option value={v} key={v}>
                  {v} ({count})
                </option>
              ))}
            </select>
          ),
        )}
      </div>
      <label className="flex items-center gap-3 text-sm">
        Sort questions
        <select
          aria-label="Sort questions"
          className="qt-input max-w-60"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="default">Recommended order</option>
          <option value="daily">Daily rotation</option>
          <option value="title">Title A–Z</option>
          <option value="skill">Skill A–Z</option>
          <option value="time">Shortest first</option>
        </select>
      </label>
      {!rows.length && (
        <button
          className="qt-btn-secondary"
          onClick={() => {
            setSearch('');
            setFilters({});
          }}
        >
          Clear filters
        </button>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.slice(0, limit).map((q) => (
          <article key={q.id} className="qt-panel p-5 flex flex-col gap-4">
            <p className="text-sm text-[#64e0ba]">
              {q.type} · {q.skill}
            </p>
            <h3 className="font-semibold">{q.title}</h3>
            {q.problem && <p className="qt-body">{q.problem.summary}</p>}
            <p className="qt-caption mt-auto">
              {q.level && q.level + ' · '}
              {q.minutes} min
            </p>
            <div className="flex items-center gap-5">
              {selection(q)}
              <button onClick={() => setPreview(q)}>Preview</button>
            </div>
          </article>
        ))}
      </div>
      {rows.length > limit && (
        <button className="qt-btn-secondary" onClick={() => setLimit(limit + 12)}>
          Show more
        </button>
      )}
      {preview && (
        <Modal label="Question preview" onClose={() => setPreview(null)}>
          <div className="space-y-4">
            <h2 className="eyebrow pr-10">Question preview</h2>
            <Problem item={preview} />
            {preview.quiz && (
              <ol>
                {preview.quiz[2].map((c, i) => (
                  <li key={c}>
                    {'ABCD'[i]}. {c}
                  </li>
                ))}
              </ol>
            )}
            {selection(preview)}
          </div>
        </Modal>
      )}
    </>
  );
}
function Candidates({ data, refresh, open }) {
  const [stage, setStage] = useState('All');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('Newest');
  const rows = data.attempts
    .map((a) => ({ ...a, title: data.papers.find((p) => p.id === a.assessment)?.name }))
    .filter(
      (a) =>
        [a.name, a.email, a.title].join(' ').toLowerCase().includes(query.trim().toLowerCase()) &&
        (stage === 'All' || stage === a.stage),
    );
  if (sort === 'Name') rows.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === 'Highest score')
    rows.sort((a, b) => (parseInt(score(b.report)) || 0) - (parseInt(score(a.report)) || 0));
  return (
    <>
      <header className="flex justify-between items-center">
        <div>
          <h1 className="qt-display">Candidates</h1>
          <p className="qt-body mt-2">
            Review attempts from assessment links you shared in this workspace.
          </p>
        </div>
        <button className="qt-btn-secondary" onClick={refresh}>
          Refresh
        </button>
      </header>
      <div className="flex flex-wrap gap-2">
        {['All', 'In progress', 'To review', 'Advanced', 'Rejected'].map((s) => (
          <button
            key={s}
            className={stage === s ? 'qt-btn-primary' : 'qt-btn-secondary'}
            onClick={() => setStage(s)}
          >
            {s} · {data.attempts.filter((a) => s === 'All' || a.stage === s).length}
          </button>
        ))}
      </div>
      <div className="grid sm:grid-cols-[3fr_1fr] gap-3">
        <input
          type="search"
          className="qt-input"
          placeholder="Search candidates or assessments"
          aria-label="Search candidates"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Sort candidates"
          className="qt-input"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          {['Newest', 'Name', 'Highest score'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <div className="qt-panel">
        {!rows.length && (
          <p className="qt-body p-6">
            No matching attempts. Share a saved assessment to collect results.
          </p>
        )}
        {rows.map((a) => (
          <button
            key={a.id}
            onClick={() => open(a.id)}
            className="w-full grid sm:grid-cols-[2fr_2fr_1fr_1fr] items-center text-left p-5 gap-2 border-b border-white/10 hover:bg-white/5"
          >
            <span>
              {a.name}
              <small className="block text-white/60">{a.email}</small>
            </span>
            <span>
              {a.title}
              <small className="block text-white/60">
                {new Date((a.submitted || a.started) * 1000).toLocaleString()}
              </small>
            </span>
            <span className="text-[#cba6e8]">{a.stage}</span>
            <strong>{score(a.report)}</strong>
          </button>
        ))}
      </div>
    </>
  );
}
function Candidate({ attempt, items, paper, back, save, busy }) {
  const [notes, setNotes] = useState(attempt.notes);
  const [stage, setStage] = useState(attempt.stage);
  return (
    <>
      <button className="qt-btn-secondary" onClick={back}>
        ← All candidates
      </button>
      <h1 className="qt-display">{attempt.name}</h1>
      <p>
        {attempt.email} · {paper.name} · {score(attempt.report)}
      </p>
      {attempt.report && (
        <>
          <section className="qt-panel p-5 space-y-3">
            <label>
              Review notes
              <textarea
                className="qt-input mt-2"
                maxLength={3000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
            <div className="flex flex-wrap gap-3">
              <select
                aria-label="Review stage"
                className="qt-input sm:!w-auto"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
              >
                {['To review', 'Advanced', 'Rejected'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <button className="qt-btn-primary" disabled={busy} onClick={() => save(stage, notes)}>
                Save review
              </button>
            </div>
          </section>
          <Breakdown report={attempt.report} items={items} />
        </>
      )}
    </>
  );
}
