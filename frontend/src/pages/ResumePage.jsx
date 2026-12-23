import React, { useState } from 'react';
import { FileText, Upload, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { checkResume } from '../lib/resumeCheck';
import { loadSetupDraft, saveSetupDraft } from '../lib/storage';
import { parseResumeFile, parseResumeText } from '../lib/api';
import Roadmap from '../components/Roadmap';
import { accountKey } from '../lib/account';

const plan = [
  [
    'Resume & ATS',
    'Check the skills in your target job. Rewrite one project bullet with an action and a measurable outcome.',
    'resume',
  ],
  [
    'Aptitude',
    'Solve a timed set. For every miss, write the equation before checking the explanation.',
    'tests',
    'aptitude',
  ],
  [
    'DSA',
    'Trace the input, choose a data structure and justify its time and space costs.',
    'tests',
    'dsa',
  ],
  [
    'Coding',
    'Implement a working solution, run the examples and test an empty or repeated input.',
    'tests',
    'coding',
  ],
  [
    'Language fundamentals',
    'Predict each result before reading the options. Reproduce mistakes in a small program.',
    'tests',
    'languages',
  ],
  [
    'Company prep',
    'Choose a company. Answer three prompts aloud before checking the outlines.',
    'questions',
    'companies',
  ],
  [
    'Interview',
    'Use your resume for a mock. Open the report and repeat your weakest answer without notes.',
    'setup',
  ],
];
function Plan({ report, onNavigate, analysis }) {
  const key = accountKey('practice-plan-v1');
  const [state, set] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) || {};
    } catch {
      return {};
    }
  });
  const chosen = state.chosen || plan.map((r) => r[0]);
  const done = state.done || [];
  const [error, setError] = useState('');
  function toggle(field, list, name) {
    const next = {
      ...state,
      [field]: list.includes(name) ? list.filter((n) => n !== name) : [...list, name],
    };
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      setError('Could not save this plan to your browser.');
    }
  }
  const finished = chosen.filter((n) => done.includes(n)).length;
  return (
    <>
      <section className="qt-panel p-6 space-y-4">
        <div className="flex justify-between items-center gap-3">
          <h2 className="qt-h2">Choose your topics</h2>
          <span className="text-[#64e0ba]">
            {finished} / {chosen.length} complete
          </span>
        </div>
        <div className="h-1 rounded bg-white/10">
          <div
            className="h-full bg-[#64e0ba]"
            style={{ width: (100 * finished) / (chosen.length || 1) + '%' }}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {plan.map(([name]) => (
            <button
              key={name}
              aria-pressed={chosen.includes(name)}
              className="rounded-xl border border-white/15 px-4 py-3 text-sm aria-pressed:bg-[#e1f534] aria-pressed:text-black"
              onClick={() => toggle('chosen', chosen, name)}
            >
              {chosen.includes(name) ? '✓ ' : ''}
              {name}
            </button>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
        {analysis?.missing.length > 0 && (
          <p className="qt-body">
            Review job keywords missing from your resume · {analysis.missing.join(', ')}
          </p>
        )}
        {!chosen.length && <p>Pick at least one topic to build your plan.</p>}
      </section>
      <div className="grid gap-4 sm:grid-cols-2">
        {plan
          .filter(([name]) => chosen.includes(name))
          .map(([name, task, route, page], i) => (
            <article key={name} className="qt-panel p-6 flex flex-col gap-4">
              <span className="qt-caption font-mono">SESSION 0{i + 1}</span>
              <h3 className="qt-h2">{name}</h3>
              <p className="qt-body flex-1">{task}</p>
              <div className="flex flex-wrap justify-between items-center gap-2">
                <button className="qt-btn-secondary" onClick={() => onNavigate(route, page)}>
                  Open <ArrowUpRight size={16} />
                </button>
                <label className="text-sm flex gap-2">
                  <input
                    type="checkbox"
                    className="accent-[#e1f534]"
                    checked={done.includes(name)}
                    onChange={() => toggle('done', done, name)}
                  />
                  Completed
                </label>
              </div>
            </article>
          ))}
      </div>
      {report && (
        <>
          <h2 className="qt-h2">Interview review · {report.role}</h2>
          <Roadmap key={report.session_id} report={report} />
        </>
      )}
    </>
  );
}
export default function ResumePage({ section, onNavigate, report }) {
  const [draft, setDraft] = useState(() => loadSetupDraft() || {});
  const [entry, setEntry] = useState(draft.resume?.raw_text ? 'paste' : 'upload');
  const [text, setText] = useState(draft.resume?.raw_text || '');
  const [role, setRole] = useState(draft.config?.role || 'Full-Stack Engineer');
  const [job, setJob] = useState(draft.config?.job_description || '');
  const [extra, setExtra] = useState(draft.atsTerms || '');
  const [error, setError] = useState('');
  const [parseFailed, setParseFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const planning = section === 'roadmap';
  const result = React.useMemo(
    () => checkResume(draft.resume?.raw_text, draft.config?.job_description, draft.atsTerms),
    [draft],
  );
  const dirty =
    text !== (draft.resume?.raw_text || '') ||
    job !== (draft.config?.job_description || '') ||
    role !== (draft.config?.role || 'Full-Stack Engineer') ||
    extra !== (draft.atsTerms || '');
  function clearResume() {
    if (
      !confirm(
        'Remove the resume from interview setup and this checker? Previous reports will stay saved.',
      )
    )
      return;
    const next = {
      ...draft,
      resume: { raw_text: '', char_count: 0, skills: [], projects: [], experience_lines: [] },
    };
    if (!saveSetupDraft(next)) {
      setError('Could not remove the saved resume. Check browser storage.');
      return;
    }
    setText('');
    setDraft(next);
    setError('');
  }
  async function analyse(file) {
    setParseFailed(false);
    setBusy(true);
    setError('');
    try {
      const resume = file
        ? await parseResumeFile(file)
        : text === draft.resume?.raw_text
          ? draft.resume
          : await parseResumeText(text);
      if (!resume?.raw_text || resume.raw_text.trim().length < 80)
        throw Error(
          'Too little readable text. Paste at least 80 characters or try a text-based PDF.',
        );
      const next = {
        ...draft,
        config: { ...draft.config, role, job_description: job },
        resume,
        failedUpload: false,
        atsTerms: extra,
      };
      setDraft(next);
      setText(resume.raw_text);
      setEntry('paste');
      if (!saveSetupDraft(next))
        setError('Browser storage is full. The result is available on this page only.');
    } catch (e) {
      setParseFailed(true);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="qt-page py-8">
      <div className="mx-auto space-y-6">
        <header className="flex flex-wrap gap-4 justify-between items-center">
          <h1 className="qt-display">{planning ? 'Practice roadmap' : 'Resume & ATS'}</h1>
          {planning && (
            <button className="qt-btn-secondary" onClick={() => onNavigate('dashboard')}>
              Dashboard
            </button>
          )}
        </header>
        {planning ? (
          <Plan report={report} onNavigate={onNavigate} analysis={result} />
        ) : (
          <div className="grid gap-6 lg:grid-cols-2 items-start">
            <form
              className="qt-panel p-6 space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                analyse();
              }}
            >
              <div className="flex justify-between items-center gap-2">
                <h2 className="qt-h2">Your application</h2>
                {draft.resume?.raw_text && (
                  <button
                    type="button"
                    disabled={busy}
                    className="qt-caption underline"
                    onClick={clearResume}
                  >
                    Remove resume
                  </button>
                )}
              </div>
              <fieldset disabled={busy} className="min-w-0 space-y-4">
                <label className="block text-sm">
                  Target role · required
                  <input
                    required
                    className="qt-input mt-2"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                  />
                </label>
                <label className="block text-sm">
                  Job description · optional for structure review
                  <textarea
                    className="qt-input mt-2"
                    rows={4}
                    value={job}
                    placeholder="Paste responsibilities and required skills"
                    onChange={(e) => setJob(e.target.value)}
                  />
                </label>
                <label className="block text-sm">
                  Additional job keywords · optional
                  <input
                    className="qt-input mt-2"
                    value={extra}
                    placeholder="Comma-separated, e.g. Power Query, dbt"
                    maxLength={300}
                    onChange={(e) => setExtra(e.target.value)}
                  />
                </label>
                <div className="border-t border-white/10 pt-5">
                  <p className="eyebrow">Resume · required</p>
                  <div className="flex gap-2 mb-4">
                    {[
                      ['upload', 'Upload file'],
                      ['paste', 'Paste or edit text'],
                    ].map(([id, label]) => (
                      <button
                        type="button"
                        key={id}
                        aria-pressed={id === entry}
                        className="border border-white/15 rounded-xl px-3 py-2 text-sm aria-pressed:text-[#e1f534]"
                        onClick={() => setEntry(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {entry === 'upload' ? (
                    <label className="relative flex items-center justify-center gap-3 p-4 min-h-32 rounded-xl border border-dashed border-white/30 focus-within:border-[#e1f534]">
                      <Upload size={18} /> Upload PDF, DOCX or TXT
                      <input
                        className="absolute inset-0 w-full opacity-0 cursor-pointer"
                        type="file"
                        accept=".pdf,.docx,.txt"
                        onChange={(e) => {
                          const file = e.target.files[0];
                          e.target.value = '';
                          if (file) analyse(file);
                        }}
                      />
                    </label>
                  ) : (
                    <label className="block text-sm">
                      Resume text · at least 80 characters
                      <textarea
                        className="qt-input mt-2"
                        rows={6}
                        placeholder="Paste your resume or check the text extracted from your file"
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                      />
                    </label>
                  )}
                </div>
                {entry === 'paste' && (
                  <button
                    className="qt-btn-primary w-full"
                    disabled={text.trim().length < 80 || !role.trim()}
                  >
                    {busy ? 'Reading resume…' : 'Check ATS score'}
                  </button>
                )}
              </fieldset>
              {error && (
                <p role="alert" className="text-rose-300">
                  {error}
                </p>
              )}
              <p className="qt-caption">
                Uploads and pasted resumes go to your configured parser. This browser saves the
                extracted text and job for interview setup. Scoring runs on this device.
              </p>
            </form>
            <section className="qt-panel p-6 space-y-5" aria-live="polite">
              <h2 className="qt-h2">ATS readiness estimate</h2>
              {busy ? (
                <p>Reading your application…</p>
              ) : !result || dirty || parseFailed ? (
                <>
                  <FileText className="text-[#cba6e8]" size={48} />
                  <p>
                    {dirty
                      ? 'Check your updated resume and job to refresh the score.'
                      : 'Add your resume and target job to see a score and specific edits.'}
                  </p>
                  <p className="qt-body">
                    See how the 100 points are allocated. A structure-only check covers the first
                    60.
                  </p>
                  {[
                    ['Contact and headings', 35],
                    ['Action and measurable impact', 25],
                    ['Job keyword coverage', 40],
                  ].map(([label, weight]) => (
                    <div key={label}>
                      <div className="flex justify-between text-sm">
                        <span>{label}</span>
                        <b>{weight} pts</b>
                      </div>
                      <div className="mt-2 rounded-full bg-white/10 h-2">
                        <div
                          className="bg-[#cba6e8] rounded-full h-full"
                          style={{ width: weight + '%' }}
                        />
                      </div>
                    </div>
                  ))}
                  <p className="qt-caption">
                    Add job skills to compare your resume against specific terms.
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-5">
                    <div
                      className="shrink-0 rounded-full p-2"
                      style={{
                        background:
                          'conic-gradient(#e1f534 ' +
                          (100 * result.total) / (result.score === null ? 60 : 100) +
                          '%,#34333d 0)',
                      }}
                    >
                      <div className="bg-[#111018] rounded-full w-24 h-24 grid place-items-center text-xl font-semibold">
                        {result.total}/{result.score === null ? 60 : 100}
                      </div>
                    </div>
                    <div>
                      <strong>{result.score === null ? 'Structure only' : role}</strong>
                      <p className="qt-caption">
                        {draft.resume.filename} · {draft.resume.raw_text.length} characters
                      </p>
                    </div>
                  </div>
                  {result.score === null ? (
                    <p className="text-[#e1f534]">
                      Add recognizable job skills or enter keywords to unlock the score out of 100.
                    </p>
                  ) : (
                    <>
                      <p className="text-[#64e0ba]">
                        Matched · {result.matched.join(', ') || 'None'}
                      </p>
                      <p className="text-[#cba6e8]">
                        Missing · {result.missing.join(', ') || 'None'}
                      </p>
                    </>
                  )}
                  {result.rows.map((r) => (
                    <div key={r.label} className="border-t border-white/10 pt-3">
                      <div className="flex gap-2 items-center">
                        {r.earned === r.points && (
                          <CheckCircle2 size={16} className="text-[#64e0ba]" />
                        )}
                        {r.label}
                        <span className="ml-auto tabular-nums">
                          {r.earned}/{r.points}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10 mt-2" aria-hidden="true">
                        <div
                          className="h-full rounded-full bg-[#64e0ba]"
                          style={{ width: (100 * r.earned) / r.points + '%' }}
                        />
                      </div>
                      {r.earned < r.points && <p className="qt-body mt-1">{r.tip}</p>}
                    </div>
                  ))}
                  <p className="qt-caption">
                    A text checklist, independent of employer systems. Keyword points use the
                    fraction of recognized terms found. Layout, context and hiring decisions are
                    outside this estimate.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button className="qt-btn-primary" onClick={() => onNavigate('setup')}>
                      Use in interview
                    </button>
                    <button
                      className="qt-btn-secondary"
                      onClick={() => onNavigate('questions', 'resume')}
                    >
                      Prepare questions
                    </button>
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
