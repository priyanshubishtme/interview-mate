import { accountKey } from '../lib/account';
import { printSheet } from '../lib/printSheet';
import Guide from '../components/Guide';
import Trial from '../components/Trial';
import Aptitude from '../components/Aptitude';
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  Info,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  parseResumeFile,
  parseResumeText,
  previewQuestions as apiPreviewQuestions,
} from '../lib/api';
import { getCoachingMemoryPayload } from '../lib/profile';
import { createSpeaker, unlockAudio } from '../lib/speech';
import { downloadJson, loadSetupDraft, saveSetupDraft } from '../lib/storage';

const ROLE_PRESETS = [
  'Frontend Developer',
  'Python Backend Developer',
  'Full-Stack Engineer',
  'Data Analyst',
  'ML Intern',
  'DevOps Engineer',
  'Product Manager',
];

const SAMPLE_RESUME = `Aarav Sharma
Skills: Python, FastAPI, React, PostgreSQL, Redis, Docker, REST API, Git, Pytest
Projects:
PulseBoard | Built a real-time analytics dashboard using React, FastAPI, and PostgreSQL handling 500+ concurrent sessions. Implemented WebSocket updates and Redis query caching to cut dashboard latency by 62%.
DocuBrief | Created a PDF summarization tool with Python and structured JSON extraction, adding retry backoff and clear error handling for scanned files.
Experience:
Software Engineering Intern at CampusLabs — built automated Pytest suites, refactored SQL queries, and partnered with designers to ship responsive UI components.`;

function QuestionsSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Generating interview questions">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="qt-panel space-y-3 p-6">
          <div className="qt-skeleton h-3 w-36" />
          <div className="qt-skeleton h-5 w-11/12" />
          <div className="qt-skeleton h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}

function speakingExample(q) {
  if (/second highest distinct/i.test(q.text))
    return 'I would find the maximum salary below the overall maximum. That excludes all ties at the top. With ninety, ninety and eighty, the answer is eighty.';
  if (/inner join/i.test(q.text))
    return 'I would join on customer ID. An inner join returns only matches. If every customer must appear, I would switch to a left join and test a customer with no orders.';
  if (/chunks of size/i.test(q.text))
    return 'First I would check that the chunk size is positive. Then I would step through the array by that size. For five items in pairs, the final chunk contains just one item.';
  return (
    {
      intro:
        'I enjoy building tools that solve everyday problems. My most relevant project was a booking app. I owned the database design, which is why this role caught my attention.',
      resume_project:
        'We were seeing duplicate bookings. I added a database constraint because checking in the interface alone left a race condition. I tested the fix by sending two requests at once.',
      behavioral:
        'Our team had two days left when the requirements changed. I proposed a smaller release and agreed on priorities with the team. We delivered the core flow and scheduled the rest.',
      closing:
        'What would success look like in my first three months, and how would I get feedback from the team?',
    }[q.category] ||
    'I would start by clarifying the input and the expected output. Then I would walk through a small example, explain the trade-off, and test one edge case.'
  );
}

function readSheet() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(accountKey('prep-sheet')));
    if (Array.isArray(saved?.questions) && saved.questions.length) return saved;
  } catch {
    /* Storage may be unavailable in private mode. */
  }
  return null;
}
export default function QuestionsPage({
  section,
  onPage,
  onStartMock,
  onStatusChange,
  onNavigate,
}) {
  const tab = section?.startsWith('trial')
    ? 'Code Trial'
    : section?.startsWith('companies')
      ? 'Companies'
      : section?.startsWith('aptitude')
        ? 'Aptitude'
        : 'Resume & job';
  const [saved, setSaved] = useState(readSheet);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const draft = useRef(loadSetupDraft());
  const fileInputRef = useRef(null);

  const [role, setRole] = useState(draft.current?.config?.role || 'Full-Stack Engineer');
  const [difficulty, setDifficulty] = useState(draft.current?.config?.difficulty || 'mid');
  const [lengthMinutes, setLengthMinutes] = useState(draft.current?.config?.length_minutes || 10);
  const [focus, setFocus] = useState(draft.current?.config?.focus || 'balanced');
  const [company, setCompany] = useState(draft.current?.config?.company || '');
  const [jobDescription, setJobDescription] = useState(
    draft.current?.config?.job_description || '',
  );
  const [voice, setVoice] = useState(draft.current?.config?.voice || 'en-US-AriaNeural');

  const [inputMode, setInputMode] = useState('paste');
  const [pasteText, setPasteText] = useState(draft.current?.resume?.raw_text || '');
  const [resume, setResume] = useState(
    draft.current?.resume?.char_count >= 80
      ? draft.current.resume
      : {
          filename: null,
          raw_text: '',
          char_count: 0,
          skills: [],
          projects: [],
          candidate_name: null,
        },
  );

  const sheet = section === 'sheet' && Boolean(saved);
  const [busy, setBusy] = useState(false);
  const [busyStage, setBusyStage] = useState('');
  const [error, setError] = useState('');
  const [questions, setQuestions] = useState(saved?.questions || []);
  useEffect(() => {
    if (!sheet || !questions.length) return;
    try {
      sessionStorage.setItem(accountKey('prep-sheet'), JSON.stringify({ ...saved, questions }));
    } catch {
      /* Keep the sheet usable in memory. */
    }
  }, [sheet, questions, saved]);

  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [editKeywords, setEditKeywords] = useState('');
  const [adding, setAdding] = useState(false);
  const [newText, setNewText] = useState('');
  const [newCategory, setNewCategory] = useState('technical');
  const [newKeywords, setNewKeywords] = useState('');
  const [copied, setCopied] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const [lastDeleted, setLastDeleted] = useState(null);

  useEffect(() => {
    onStatusChange?.('ready');
  }, [onStatusChange]);

  async function openResumeCheck() {
    const content = pasteText.trim();
    if (content && content.length < 80) {
      setError('Add at least 80 characters of resume text before checking your score.');
      return;
    }
    setBusy(true);
    setBusyStage('Reading resume…');
    try {
      const parsed =
        content && content !== resume.raw_text
          ? await parseResumeText(content)
          : content
            ? resume
            : undefined;
      if (!mounted.current) return;
      const config = {
        ...draft.current?.config,
        role,
        job_description: jobDescription,
        company,
        difficulty,
        focus,
        voice,
        length_minutes: lengthMinutes,
      };
      if (!saveSetupDraft({ ...draft.current, config, resume: parsed }))
        throw Error('Could not save your resume. Check browser storage.');
      onNavigate('resume');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const runGenerate = async (profileOverride = null) => {
    const targetResume = profileOverride || resume;
    if (!targetResume || targetResume.char_count < 80) {
      setBusy(false);
      setError('Upload a PDF/DOCX file or paste at least 80 characters of your resume first.');
      return;
    }
    setError('');
    window.scrollTo(0, 0);
    setBusy(true);
    setBusyStage('Generating questions...');
    try {
      const config = {
        role: role.trim() || 'Full-Stack Engineer',
        company,
        job_description: jobDescription.trim(),
        length_minutes: Number(lengthMinutes),
        difficulty,
        focus,
        persona: /Andrew|Guy|Ryan/i.test(voice) ? 'male' : 'female',
        voice,
        resume_only: true,
        coaching_memory: getCoachingMemoryPayload(),
      };
      const res = await apiPreviewQuestions(config, targetResume);
      if (!mounted.current) return;
      saveSetupDraft({ config, resume: targetResume, atsTerms: draft.current?.atsTerms });
      if (!res.questions?.length)
        throw new Error('No questions were returned. Try generating again.');
      setQuestions(res.questions);
      setEditingId(null);
      setAdding(false);
      setSaved({
        role: config.role,
        company,
        difficulty,
        focus,
        candidate: targetResume.candidate_name,
        questions: res.questions,
      });
      onPage('sheet');
      window.scrollTo(0, 0);
      setLastDeleted(null);
    } catch (err) {
      setError(err.message || 'Could not reach the backend server on port 8000.');
    } finally {
      setBusy(false);
      setBusyStage('');
    }
  };

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    window.scrollTo(0, 0);
    setBusy(true);
    setBusyStage('Reading resume...');
    try {
      const parsed = await parseResumeFile(file);
      if (!mounted.current) return;
      setResume(parsed);
      setPasteText(parsed.raw_text || '');
      await runGenerate(parsed);
    } catch (err) {
      setError(err.message || 'Could not parse that file. Try pasting your resume text instead.');
      setBusy(false);
      setBusyStage('');
    }
  };

  const handleParseAndGenerate = async (overrideText = null) => {
    const content = overrideText !== null ? overrideText : pasteText;
    if (content.trim().length < 80) {
      setError('Paste at least 80 characters of your resume so questions stay grounded.');
      return;
    }
    setError('');
    window.scrollTo(0, 0);
    setBusy(true);
    setBusyStage('Extracting resume facts...');
    try {
      const parsed = await parseResumeText(content);
      if (!mounted.current) return;
      setResume(parsed);
      await runGenerate(parsed);
    } catch (err) {
      setError(err.message || 'Could not parse resume text.');
      setBusy(false);
      setBusyStage('');
    }
  };

  const handleDelete = (q, idx) => {
    if (questions.length <= 1) return;
    setLastDeleted({ question: q, index: idx });
    setQuestions((prev) => prev.filter((item) => item.id !== q.id));
  };

  const handleUndoDelete = () => {
    if (!lastDeleted) return;
    setQuestions((prev) => {
      const copy = [...prev];
      copy.splice(Math.min(lastDeleted.index, copy.length), 0, lastDeleted.question);
      return copy;
    });
    setLastDeleted(null);
  };

  const handleMove = (idx, delta) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= questions.length) return;
    setQuestions((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const handleSaveEdit = (id) => {
    if (!editText.trim()) return;
    const kw = editKeywords
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length >= 2);
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === id
          ? { ...q, text: editText.trim(), ...(kw.length > 0 ? { expected_keywords: kw } : {}) }
          : q,
      ),
    );
    setEditingId(null);
  };

  const handleAdd = () => {
    if (!newText.trim()) return;
    const kw = newKeywords
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length >= 2);
    setQuestions((prev) => [
      ...prev,
      {
        id: `prep-${Date.now()}`,
        order: prev.length + 1,
        category: newCategory,
        text: newText.trim(),
        source_evidence: 'Added manually',
        max_followups: 1,
        expected_keywords: kw.length > 0 ? kw : ['approach', 'trade-off', 'result'],
        ideal_answer_hint: 'Explain your reasoning, key trade-off, and measurable outcome.',
      },
    ]);
    setNewText('');
    setNewKeywords('');
    setAdding(false);
  };

  const handleCopyMarkdown = () => {
    const lines = [
      `# Interview Preparation Sheet — ${saved.role} (${saved.difficulty}, ${saved.focus})`,
      '',
      ...questions.flatMap((q, idx) => [
        `${idx + 1}. **[${q.category.replace('_', ' ')}]** ${q.text}`,
        `   - Source: ${q.source_evidence}`,
        `   - Key concepts: ${(q.expected_keywords || []).join(', ')}`,
        `   - Suggested outline: ${q.ideal_answer_hint || 'n/a'}`,
        '',
      ]),
    ];
    navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const speaker = useRef(null);
  useEffect(() => () => speaker.current?.stop(), []);
  const handleHear = async (text, id) => {
    setSpeakingId(id);
    try {
      unlockAudio();
      speaker.current = createSpeaker();
      await speaker.current.speak(text, { voice });
    } catch {
      // silent
    } finally {
      setSpeakingId(null);
    }
  };

  return (
    <main className="qt-page px-5 pb-12 pt-6">
      <div className="film-grain pointer-events-none fixed inset-0" />
      <div className="relative z-10 mx-auto max-w-6xl">
        <h1 className="qt-display mb-6">
          {tab === 'Resume & job' ? (sheet ? 'Your question sheet' : 'Question prep') : tab}
        </h1>
        <nav
          aria-label="Practice type"
          className="flex flex-wrap gap-1 mb-5 rounded-xl bg-white/5 p-1 w-fit"
        >
          {['Resume & job', 'Companies', 'Aptitude'].map((name) => (
            <button
              key={name}
              disabled={busy}
              aria-pressed={tab === name && !sheet}
              className="rounded-lg px-2 py-3 text-xs sm:px-4 sm:text-sm aria-pressed:bg-[#e1f534] aria-pressed:text-black"
              onClick={() => {
                speaker.current?.stop();
                onPage(
                  name === 'Code Trial'
                    ? 'trial'
                    : name === 'Resume & job'
                      ? 'resume'
                      : name.toLowerCase(),
                );
              }}
            >
              {name === 'Code Trial' ? 'Solo coding' : name}
            </button>
          ))}
          {saved && (
            <button
              className="rounded-lg px-2 py-3 text-xs sm:text-sm aria-pressed:bg-[#e1f534] aria-pressed:text-black"
              disabled={busy}
              aria-pressed={sheet}
              onClick={() => onPage('sheet')}
            >
              My sheet
            </button>
          )}
        </nav>
        {tab === 'Resume & job' && (
          <button className="qt-btn-secondary mb-4" disabled={busy} onClick={openResumeCheck}>
            Resume &amp; ATS →
          </button>
        )}
        {['trial'].includes(section) && (
          <button
            className="qt-btn-primary mb-4 mr-3"
            onClick={() => onNavigate('tests', section === 'trial' ? 'coding' : 'aptitude')}
          >
            Take a timed test →
          </button>
        )}

        {tab === 'Code Trial' && <Trial key={section} section={section} onPage={onPage} />}
        <div hidden={tab !== 'Companies'}>
          {tab === 'Companies' && <Guide section={section} onPage={onPage} />}
        </div>
        <div hidden={tab !== 'Aptitude'}>
          <Aptitude section={section} onPage={onPage} onNavigate={onNavigate} />
        </div>
        <div hidden={tab !== 'Resume & job'}>
          {/* Golden-Ratio Asymmetric 2-Column Studio Layout */}
          <div className="mx-auto max-w-6xl">
            {/* Left Sticky Input Workbench */}
            {!sheet && !busy && (
              <section className="qt-panel prep-grid" aria-labelledby="prep-form-heading">
                <div className="flex items-start justify-between gap-2">
                  <h2 id="prep-form-heading" className="qt-h2">
                    Your resume &amp; role
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setInputMode('paste');
                      setPasteText(SAMPLE_RESUME);
                      handleParseAndGenerate(SAMPLE_RESUME);
                    }}
                    className="qt-caption shrink-0 underline underline-offset-4 hover:text-white"
                  >
                    Use sample
                  </button>
                </div>
                <div className="space-y-5">
                  <div>
                    <label htmlFor="prep-role" className="qt-caption block">
                      Target job role
                    </label>
                    <input
                      id="prep-role"
                      type="text"
                      list="prep-role-list"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="qt-input mt-1.5"
                      placeholder="e.g. Frontend Developer"
                    />
                    <datalist id="prep-role-list">
                      {ROLE_PRESETS.map((preset) => (
                        <option key={preset} value={preset} />
                      ))}
                    </datalist>
                    <div
                      className="mt-2.5 flex flex-wrap gap-1.5"
                      role="group"
                      aria-label="Role presets"
                    >
                      {ROLE_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setRole(preset)}
                          className={`rounded-md border px-2 py-1 text-[0.75rem] transition ${
                            role === preset
                              ? 'border-[var(--interactive)] bg-[var(--interactive)]/10 text-white'
                              : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-white'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="prep-diff" className="qt-caption block">
                        Level
                      </label>
                      <select
                        id="prep-diff"
                        value={difficulty}
                        onChange={(e) => setDifficulty(e.target.value)}
                        className="qt-input mt-1.5"
                      >
                        <option value="junior">Junior</option>
                        <option value="mid">Mid</option>
                        <option value="senior">Senior</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="prep-len" className="qt-caption block">
                        Count
                      </label>
                      <select
                        id="prep-len"
                        value={lengthMinutes}
                        onChange={(e) => setLengthMinutes(Number(e.target.value))}
                        className="qt-input mt-1.5"
                      >
                        <option value={5}>4 questions</option>
                        <option value={10}>6 questions</option>
                        <option value={20}>9 questions</option>
                        <option value={30}>12 questions</option>
                        <option value={40}>15 questions</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="prep-focus" className="qt-caption block">
                        Focus
                      </label>
                      <select
                        id="prep-focus"
                        value={focus}
                        onChange={(e) => setFocus(e.target.value)}
                        className="qt-input mt-1.5"
                      >
                        <option value="balanced">Balanced</option>
                        <option value="project_deep_dive">Projects</option>
                        <option value="technical">Technical</option>
                        <option value="behavioral">Behavioral</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="prep-voice" className="qt-caption block">
                        Voice preview
                      </label>
                      <select
                        id="prep-voice"
                        value={voice}
                        onChange={(e) => setVoice(e.target.value)}
                        className="qt-input mt-1.5"
                      >
                        <option value="en-US-AriaNeural">Aria (US F)</option>
                        <option value="en-GB-SoniaNeural">Sonia (UK F)</option>
                        <option value="en-IN-NeerjaNeural">Neerja (IN F)</option>
                        <option value="en-US-AndrewNeural">Andrew (US M)</option>
                        <option value="en-US-GuyNeural">Guy (US M)</option>
                        <option value="en-GB-RyanNeural">Ryan (UK M)</option>
                      </select>
                    </div>
                  </div>
                  <fieldset className="mb-5">
                    <legend className="qt-caption mb-2">Practice bank</legend>
                    <div className="flex flex-wrap gap-2">
                      {['', 'TCS', 'Cognizant', 'Infosys', 'Accenture', 'Amazon', 'Microsoft'].map(
                        (c) => (
                          <button
                            key={c}
                            type="button"
                            aria-pressed={company === c}
                            className={company === c ? 'qt-btn-primary' : 'qt-btn-secondary'}
                            onClick={() => setCompany(c)}
                          >
                            {c || 'General'}
                          </button>
                        ),
                      )}
                    </div>
                    {company && (
                      <p className="qt-caption mt-2">
                        Includes original {company} drills alongside your resume questions. See
                        Companies for practice resources.
                      </p>
                    )}
                  </fieldset>
                </div>
                <div className="space-y-5">
                  <div>
                    <div
                      role="tablist"
                      aria-label="Resume input method"
                      className="flex gap-5 border-b border-[var(--border-subtle)]"
                    >
                      {[
                        ['paste', 'Paste text'],
                        ['file', 'Upload PDF / DOCX'],
                      ].map(([id, label]) => (
                        <button
                          key={id}
                          role="tab"
                          type="button"
                          aria-selected={inputMode === id}
                          onClick={() => setInputMode(id)}
                          className={`min-h-[44px] border-b-2 text-[0.95rem] transition ${
                            inputMode === id
                              ? 'border-[var(--interactive)] text-white'
                              : 'border-transparent text-[var(--text-muted)] hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {inputMode === 'paste' ? (
                      <textarea
                        rows={5}
                        aria-label="Full resume text"
                        value={pasteText}
                        onChange={(e) => setPasteText(e.target.value)}
                        placeholder="Paste your skills, projects, and experience..."
                        className="qt-input mt-3 resize-y"
                      />
                    ) : (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => fileInputRef.current?.click()}
                        onKeyDown={(e) =>
                          (e.key === 'Enter' || e.key === ' ') && fileInputRef.current?.click()
                        }
                        className="mt-3 flex min-h-[140px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] bg-black/30 px-4 py-6 text-center transition hover:border-white/40"
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".pdf,.docx,.txt"
                          className="hidden"
                          onChange={(e) => handleFile(e.target.files?.[0])}
                        />
                        <Upload size={20} className="text-[var(--text-muted)]" aria-hidden="true" />
                        <p className="qt-body mt-2 text-white">
                          {resume.filename || 'Drop or choose PDF, DOCX, TXT'}
                        </p>
                      </div>
                    )}
                  </div>
                  <div>
                    <label htmlFor="prep-jd" className="qt-caption block">
                      Optional job description
                    </label>
                    <textarea
                      id="prep-jd"
                      rows={4}
                      value={jobDescription}
                      onChange={(e) => setJobDescription(e.target.value)}
                      placeholder="Paste target responsibilities or tools..."
                      className="qt-input mt-1.5"
                    />
                  </div>
                </div>
                <p className="qt-caption flex items-start gap-1.5">
                  <Info size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>If AI is enabled, the provider may receive your resume and role.</span>
                </p>
                {error && (
                  <p
                    role="alert"
                    className="flex items-center gap-2 text-[0.95rem] text-[var(--status-danger)]"
                  >
                    <AlertTriangle size={15} aria-hidden="true" />
                    <span>{error}</span>
                  </p>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => (inputMode === 'paste' ? handleParseAndGenerate() : runGenerate())}
                  className="qt-btn-primary w-full"
                >
                  {busy
                    ? busyStage || 'Working...'
                    : questions.length > 0
                      ? 'Regenerate Questions'
                      : 'Generate Questions'}
                </button>
              </section>
            )}
            {busy && (
              <div role="status">
                <p className="mb-5">{busyStage}</p>
                <QuestionsSkeleton />
              </div>
            )}
            {sheet && (
              <>
                {' '}
                <button
                  className="text-[#cba6e8] mb-4"
                  onClick={() => {
                    speaker.current?.stop();
                    onPage('resume');
                    window.scrollTo(0, 0);
                  }}
                >
                  ← Edit resume and role
                </button>
                <section aria-labelledby="prep-output-heading" className="space-y-5">
                  {lastDeleted && (
                    <div className="qt-panel flex items-center justify-between gap-4 px-5 py-3">
                      <p className="qt-body">Removed a question from your sheet.</p>
                      <button
                        type="button"
                        onClick={handleUndoDelete}
                        className="qt-btn-secondary min-h-[38px]"
                      >
                        Undo
                      </button>
                    </div>
                  )}

                  {!busy && questions.length > 0 && (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 id="prep-output-heading" className="qt-h2">
                            {questions.length} questions · {saved.role}
                          </h2>
                          <p className="qt-caption mt-1">
                            {saved.candidate || 'Your resume'} · {saved.company || 'General'} ·{' '}
                            {saved.focus}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            className="qt-btn-secondary"
                            onClick={() =>
                              printSheet('Interview preparation', [
                                [saved.role, questions.map((q) => [q.text, q.ideal_answer_hint])],
                              ])
                            }
                          >
                            Print / Save PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => setAdding((v) => !v)}
                            className="qt-btn-secondary min-h-[40px]"
                          >
                            <Plus size={15} aria-hidden="true" /> Add
                          </button>
                          <button
                            type="button"
                            onClick={handleCopyMarkdown}
                            className="qt-btn-secondary min-h-[40px]"
                          >
                            {copied ? (
                              <ClipboardCheck
                                size={15}
                                className="text-[var(--status-success)]"
                                aria-hidden="true"
                              />
                            ) : (
                              <Copy size={15} aria-hidden="true" />
                            )}
                            {copied ? 'Copied' : 'Markdown'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              downloadJson(
                                { ...saved, questions },
                                `interview-prep-${saved.role.toLowerCase().replace(/\s+/g, '-')}.json`,
                              )
                            }
                            className="qt-btn-secondary min-h-[40px]"
                          >
                            <Download size={15} aria-hidden="true" /> JSON
                          </button>
                        </div>
                      </div>

                      {adding && (
                        <div className="qt-panel space-y-4 p-5">
                          <div className="flex items-center justify-between">
                            <h3 className="qt-h2">Add custom question</h3>
                            <button
                              type="button"
                              onClick={() => setAdding(false)}
                              aria-label="Close form"
                              className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-lg hover:bg-white/10"
                            >
                              <X size={17} />
                            </button>
                          </div>
                          <textarea
                            rows={2}
                            value={newText}
                            onChange={(e) => setNewText(e.target.value)}
                            placeholder="Type your question..."
                            className="qt-input"
                          />
                          <div className="grid gap-3 sm:grid-cols-3">
                            <select
                              value={newCategory}
                              onChange={(e) => setNewCategory(e.target.value)}
                              className="qt-input"
                            >
                              <option value="intro">Introduction</option>
                              <option value="resume_project">Resume project</option>
                              <option value="technical">Technical</option>
                              <option value="behavioral">Behavioral</option>
                              <option value="closing">Closing</option>
                            </select>
                            <input
                              type="text"
                              value={newKeywords}
                              onChange={(e) => setNewKeywords(e.target.value)}
                              placeholder="Key concepts (comma-separated)"
                              className="qt-input sm:col-span-2"
                            />
                          </div>
                          <button type="button" onClick={handleAdd} className="qt-btn-primary">
                            Add to sheet
                          </button>
                        </div>
                      )}

                      <ol className="space-y-4">
                        {questions.map((q, idx) => {
                          const isEditing = editingId === q.id;
                          return (
                            <li key={q.id} className="qt-panel p-6">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-[0.75rem] text-[var(--data-secondary)]">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  <span className="qt-chip capitalize">
                                    {String(q.category || '').replace('_', ' ')}
                                  </span>
                                  <span className="qt-caption">{q.source_evidence}</span>
                                </div>
                                <div
                                  className="flex items-center gap-1"
                                  role="group"
                                  aria-label={`Actions for question ${idx + 1}`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleHear(q.text, q.id)}
                                    disabled={Boolean(speakingId)}
                                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-[0.75rem] text-[var(--text-secondary)] hover:bg-white/10 hover:text-white disabled:opacity-40"
                                  >
                                    <Volume2 size={14} aria-hidden="true" />
                                    {speakingId === q.id ? 'Playing' : 'Listen'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleMove(idx, -1)}
                                    aria-label="Move up"
                                    className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-white/10 hover:text-white disabled:opacity-25"
                                  >
                                    <ArrowUp size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === questions.length - 1}
                                    onClick={() => handleMove(idx, 1)}
                                    aria-label="Move down"
                                    className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-white/10 hover:text-white disabled:opacity-25"
                                  >
                                    <ArrowDown size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingId(q.id);
                                      setEditText(q.text);
                                      setEditKeywords((q.expected_keywords || []).join(', '));
                                    }}
                                    aria-label="Edit question"
                                    className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
                                  >
                                    <Pencil size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={questions.length <= 1}
                                    onClick={() => handleDelete(q, idx)}
                                    aria-label="Remove question"
                                    className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-white/10 hover:text-[var(--status-danger)] disabled:opacity-25"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              </div>

                              {isEditing ? (
                                <div className="mt-4 space-y-3">
                                  <textarea
                                    rows={2}
                                    value={editText}
                                    onChange={(e) => setEditText(e.target.value)}
                                    className="qt-input"
                                  />
                                  <input
                                    type="text"
                                    value={editKeywords}
                                    onChange={(e) => setEditKeywords(e.target.value)}
                                    placeholder="Expected concepts (comma-separated)"
                                    className="qt-input"
                                  />
                                  <div className="flex gap-2.5">
                                    <button
                                      type="button"
                                      onClick={() => handleSaveEdit(q.id)}
                                      className="qt-btn-primary"
                                    >
                                      <Check size={15} aria-hidden="true" /> Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingId(null)}
                                      className="qt-btn-secondary"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <h3 className="mt-3 max-w-[65ch] text-[1.125rem] font-medium leading-[1.42] text-white">
                                  {q.text}
                                </h3>
                              )}

                              <div className="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-3.5">
                                <details className="rounded-xl bg-white/5 p-3">
                                  <summary className="cursor-pointer text-sm text-[#cba6e8]">
                                    Hear an example of how to speak
                                  </summary>
                                  <p className="qt-caption mt-3">
                                    Delivery example for this question type. Use your own facts and
                                    adapt the reasoning to the actual prompt.
                                  </p>
                                  <p className="qt-body my-3">{speakingExample(q)}</p>
                                  <button
                                    type="button"
                                    className="qt-btn-secondary"
                                    disabled={speakingId && speakingId !== 'demo-' + q.id}
                                    onClick={() =>
                                      speakingId
                                        ? speaker.current?.stop()
                                        : handleHear(speakingExample(q), 'demo-' + q.id)
                                    }
                                  >
                                    {speakingId === 'demo-' + q.id ? 'Stop' : 'Play example'}
                                  </button>
                                </details>
                                {q.ideal_answer_hint && (
                                  <p className="qt-body max-w-[65ch]">
                                    <span className="text-white">Outline: </span>
                                    {q.ideal_answer_hint}
                                  </p>
                                )}
                                {(q.expected_keywords || []).length > 0 && (
                                  <p className="qt-caption">
                                    Key concepts:{' '}
                                    <span className="text-[var(--status-success)]">
                                      {q.expected_keywords.join(' · ')}
                                    </span>
                                  </p>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ol>

                      {onStartMock && (
                        <div className="qt-panel flex flex-wrap items-center justify-between gap-4 p-5">
                          <p className="qt-body max-w-[54ch]">
                            Ready to practice aloud? Launch a live mock interview separately — it
                            keeps questions unspoiled.
                          </p>
                          <button
                            type="button"
                            onClick={onStartMock}
                            className="qt-btn-secondary shrink-0"
                          >
                            Live interview setup
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
