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
  RefreshCw,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { parseResumeFile, parseResumeText, previewQuestions as apiPreviewQuestions } from '../lib/api';
import { getCoachingMemoryPayload } from '../lib/profile';
import { playVoicePreview } from '../lib/speech';
import { downloadJson, loadSetupDraft } from '../lib/storage';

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
    <div className="space-y-4 pt-6" aria-busy="true" aria-label="Generating interview questions">
      {[1, 2, 3].map((i) => (
        <div key={i} className="qt-panel space-y-3 p-6">
          <div className="qt-skeleton h-3 w-40" />
          <div className="qt-skeleton h-5 w-4/5" />
          <div className="qt-skeleton h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}

export default function QuestionsPage({ onStartMock, onStatusChange }) {
  const draft = useRef(loadSetupDraft());
  const fileInputRef = useRef(null);

  const [role, setRole] = useState(draft.current?.config?.role || 'Full-Stack Engineer');
  const [difficulty, setDifficulty] = useState(draft.current?.config?.difficulty || 'mid');
  const [lengthMinutes, setLengthMinutes] = useState(draft.current?.config?.length_minutes || 10);
  const [focus, setFocus] = useState(draft.current?.config?.focus || 'balanced');
  const [jobDescription, setJobDescription] = useState(draft.current?.config?.job_description || '');
  const [voice, setVoice] = useState(draft.current?.config?.voice || 'en-US-AriaNeural');

  const [inputMode, setInputMode] = useState('paste'); // 'paste' | 'file'
  const [pasteText, setPasteText] = useState(draft.current?.resume?.raw_text || '');
  const [resume, setResume] = useState(
    draft.current?.resume?.char_count >= 80
      ? draft.current.resume
      : { filename: null, raw_text: '', char_count: 0, skills: [], projects: [], candidate_name: null },
  );

  const [busy, setBusy] = useState(false);
  const [busyStage, setBusyStage] = useState('');
  const [error, setError] = useState('');
  const [questions, setQuestions] = useState([]);
  const [meta, setMeta] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [editKeywords, setEditKeywords] = useState('');
  const [adding, setAdding] = useState(false);
  const [newText, setNewText] = useState('');
  const [newCategory, setNewCategory] = useState('technical');
  const [newKeywords, setNewKeywords] = useState('');
  const [copied, setCopied] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const [lastDeleted, setLastDeleted] = useState(null); // undo support (§1 Error Prevention)

  const isStandalone =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('view') === 'questions';

  useEffect(() => {
    onStatusChange?.('ready');
  }, [onStatusChange]);

  const runGenerate = async (profileOverride = null) => {
    const targetResume = profileOverride || resume;
    if (!targetResume || targetResume.char_count < 80) {
      setError('Upload a PDF/DOCX file or paste at least 80 characters of your resume first.');
      return;
    }
    setError('');
    setBusy(true);
    setBusyStage('Generating tailored preparation questions...');
    try {
      const config = {
        role: role.trim() || 'Full-Stack Engineer',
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
      setQuestions(res.questions || []);
      setMeta({
        roleBank: res.role_bank_used,
        focus: res.focus_applied,
        provider: res.provider,
        notice: res.notice,
      });
      setLastDeleted(null);
    } catch (err) {
      setError(err.message || 'Could not reach the backend server. Start FastAPI on port 8000 and retry.');
    } finally {
      setBusy(false);
      setBusyStage('');
    }
  };

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    setBusy(true);
    setBusyStage('Reading resume file locally...');
    try {
      const parsed = await parseResumeFile(file);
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
      setError('Paste at least 80 characters of your resume so questions stay grounded in your real experience.');
      return;
    }
    setError('');
    setBusy(true);
    setBusyStage('Extracting resume facts...');
    try {
      const parsed = await parseResumeText(content);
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
      `# Interview Preparation Sheet — ${role} (${difficulty}, ${focus})`,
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

  const handleHear = async (text, id) => {
    setSpeakingId(id);
    try {
      await playVoicePreview(voice, text);
    } catch {
      // silent
    } finally {
      setSpeakingId(null);
    }
  };

  return (
    <main className="qt-page px-6 pb-24 pt-28">
      <div className="mx-auto max-w-4xl">
        {/* Inverted Pyramid Header (§1) */}
        <header className="mb-10 border-b border-[var(--border-subtle)] pb-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="qt-caption">Questions · Standalone preparation sheet (separate from live calls)</p>
            {!isStandalone && (
              <button
                type="button"
                onClick={() => window.open(`${window.location.pathname}?view=questions`, '_blank', 'noopener,noreferrer')}
                className="qt-caption inline-flex items-center gap-1 underline underline-offset-4 hover:text-[var(--text-primary)]"
              >
                Open in new window <ExternalLink size={12} />
              </button>
            )}
          </div>
          <h1 className="qt-display mt-3">Prepare questions from your resume</h1>
          <p className="qt-body mt-3 max-w-[65ch]">
            Upload or paste your resume below to generate suggested study questions with expected concepts and answer outlines. Live mock interviews run separately so real questions stay unspoiled.
          </p>
        </header>

        {/* Step Panel: Resume + Target Role */}
        <section className="qt-panel p-6 sm:p-8" aria-labelledby="prep-form-heading">
          <h2 id="prep-form-heading" className="qt-h2">Resume and target role</h2>
          <p className="qt-caption mt-1.5 flex items-center gap-1.5">
            <Info size={13} aria-hidden="true" />
            Consent notice: your resume text is processed by your local FastAPI backend (and configured free LLM, if set) solely to build this sheet.
          </p>

          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div>
              <label htmlFor="prep-role" className="qt-caption block">Target job role</label>
              <input
                id="prep-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="qt-input mt-2"
                placeholder="e.g. Frontend Developer, Data Analyst"
              />
              <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Role presets">
                {ROLE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRole(preset)}
                    className={`rounded-md border px-2.5 py-1 text-[0.75rem] transition ${
                      role === preset
                        ? 'border-[var(--interactive)] text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="prep-diff" className="qt-caption block">Difficulty</label>
                <select id="prep-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="qt-input mt-2">
                  <option value="junior">Junior</option>
                  <option value="mid">Mid</option>
                  <option value="senior">Senior</option>
                </select>
              </div>
              <div>
                <label htmlFor="prep-len" className="qt-caption block">Question count</label>
                <select id="prep-len" value={lengthMinutes} onChange={(e) => setLengthMinutes(Number(e.target.value))} className="qt-input mt-2">
                  <option value={5}>4 questions</option>
                  <option value={10}>6 questions</option>
                  <option value={20}>9 questions</option>
                </select>
              </div>
              <div>
                <label htmlFor="prep-focus" className="qt-caption block">Focus area</label>
                <select id="prep-focus" value={focus} onChange={(e) => setFocus(e.target.value)} className="qt-input mt-2">
                  <option value="balanced">Balanced mix</option>
                  <option value="project_deep_dive">Resume projects</option>
                  <option value="technical">Technical depth</option>
                  <option value="behavioral">Behavioral (STAR)</option>
                </select>
              </div>
              <div>
                <label htmlFor="prep-voice" className="qt-caption block">Preview voice</label>
                <select id="prep-voice" value={voice} onChange={(e) => setVoice(e.target.value)} className="qt-input mt-2">
                  <option value="en-US-AriaNeural">Aria (US Female)</option>
                  <option value="en-GB-SoniaNeural">Sonia (UK Female)</option>
                  <option value="en-IN-NeerjaNeural">Neerja (IN Female)</option>
                  <option value="en-US-AndrewNeural">Andrew (US Male)</option>
                  <option value="en-US-GuyNeural">Guy (US Male)</option>
                  <option value="en-GB-RyanNeural">Ryan (UK Male)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Input mode tabs (accessible tablist §1.3) */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)]">
            <div role="tablist" aria-label="Resume input method" className="flex gap-6">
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
                  className={`min-h-[44px] border-b-2 text-[1rem] transition ${
                    inputMode === id
                      ? 'border-[var(--interactive)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setInputMode('paste');
                setPasteText(SAMPLE_RESUME);
                handleParseAndGenerate(SAMPLE_RESUME);
              }}
              className="qt-caption underline underline-offset-4 hover:text-[var(--text-primary)]"
            >
              Load sample resume and generate
            </button>
          </div>

          {inputMode === 'paste' ? (
            <div className="mt-5">
              <label htmlFor="prep-resume-text" className="qt-caption block">
                Full resume text (skills, projects, experience)
              </label>
              <textarea
                id="prep-resume-text"
                rows={6}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Paste your complete resume here..."
                className="qt-input mt-2 resize-y"
              />
            </div>
          ) : (
            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInputRef.current?.click()}
              className="mt-5 flex min-h-[168px] cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-6 py-8 text-center transition hover:bg-[var(--surface-hover)]"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
              <Upload size={22} className="text-[var(--text-muted)]" aria-hidden="true" />
              <p className="qt-body mt-3 text-[var(--text-primary)]">
                {resume.filename ? `Loaded file: ${resume.filename}` : 'Click to upload a PDF, DOCX, or TXT resume'}
              </p>
              <p className="qt-caption mt-1">Parsed locally so questions reference only what is actually in your document.</p>
            </div>
          )}

          <div className="mt-5">
            <label htmlFor="prep-jd" className="qt-caption block">
              Optional job description (sharpens role-specific keywords)
            </label>
            <input
              id="prep-jd"
              type="text"
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste target stack or key responsibilities..."
              className="qt-input mt-2"
            />
          </div>

          {error && (
            <p role="alert" className="mt-4 flex items-center gap-2 text-[1rem] text-[var(--status-danger)]">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}

          {/* One distinct primary CTA per group (von Restorff effect §1) */}
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button
              type="button"
              disabled={busy}
              onClick={() => (inputMode === 'paste' ? handleParseAndGenerate() : runGenerate())}
              className="qt-btn-primary"
            >
              {busy ? busyStage || 'Working...' : questions.length > 0 ? 'Regenerate Questions' : 'Generate Questions'}
            </button>
            {resume.char_count >= 80 && (
              <p className="qt-caption flex items-center gap-1.5 text-[var(--status-success)]">
                <CheckCircle2 size={14} aria-hidden="true" />
                Grounded in {resume.candidate_name || resume.filename || 'pasted resume'} ({resume.projects?.length || 0} projects · {resume.skills?.length || 0} skills)
              </p>
            )}
          </div>
        </section>

        {/* Skeleton while generating (§3 AI Latency Patterns) */}
        {busy && <QuestionsSkeleton />}

        {/* Undo toast when deleting a question (§1 Error Prevention) */}
        {lastDeleted && (
          <div className="mt-6 flex items-center justify-between gap-4 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-4 py-3">
            <p className="qt-body">Removed a question from your sheet.</p>
            <button type="button" onClick={handleUndoDelete} className="qt-btn-secondary min-h-[38px]">
              Undo
            </button>
          </div>
        )}

        {/* Output Preparation List */}
        {!busy && questions.length > 0 && (
          <section className="mt-12" aria-labelledby="prep-output-heading">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
              <div>
                <h2 id="prep-output-heading" className="qt-h2">
                  {questions.length} suggested questions to study
                </h2>
                <p className="qt-caption mt-1">
                  Review before using · Role bank: {meta?.roleBank || role} · Focus: {meta?.focus || focus} · Engine: {meta?.provider || 'offline'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => setAdding((v) => !v)} className="qt-btn-secondary">
                  <Plus size={16} aria-hidden="true" /> Add question
                </button>
                <button type="button" onClick={handleCopyMarkdown} className="qt-btn-secondary">
                  {copied ? <ClipboardCheck size={16} className="text-[var(--status-success)]" aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                  {copied ? 'Copied' : 'Copy Markdown'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadJson(
                      { role, difficulty, focus, questions },
                      `interview-prep-${role.toLowerCase().replace(/\s+/g, '-')}.json`,
                    )
                  }
                  className="qt-btn-secondary"
                >
                  <Download size={16} aria-hidden="true" /> Export JSON
                </button>
              </div>
            </div>

            {adding && (
              <div className="qt-panel mt-6 space-y-4 p-6">
                <div className="flex items-center justify-between">
                  <h3 className="qt-h2">Add a custom question</h3>
                  <button type="button" onClick={() => setAdding(false)} aria-label="Close add form" className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md hover:bg-[var(--surface-hover)]">
                    <X size={18} />
                  </button>
                </div>
                <textarea rows={2} value={newText} onChange={(e) => setNewText(e.target.value)} placeholder="Write the interview question..." className="qt-input" />
                <div className="grid gap-4 sm:grid-cols-3">
                  <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className="qt-input">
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

            <ol className="mt-6 space-y-4">
              {questions.map((q, idx) => {
                const isEditing = editingId === q.id;
                return (
                  <li key={q.id} className="qt-panel p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="qt-caption">
                        {String(idx + 1).padStart(2, '0')} · {String(q.category || '').replace('_', ' ')} · {q.source_evidence}
                      </p>
                      <div className="flex items-center gap-1" role="group" aria-label={`Actions for question ${idx + 1}`}>
                        <button
                          type="button"
                          onClick={() => handleHear(q.text, q.id)}
                          disabled={Boolean(speakingId)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-2.5 text-[0.75rem] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-40"
                        >
                          <Volume2 size={14} aria-hidden="true" />
                          {speakingId === q.id ? 'Playing...' : 'Listen'}
                        </button>
                        <button type="button" disabled={idx === 0} onClick={() => handleMove(idx, -1)} aria-label="Move question up" className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-30">
                          <ArrowUp size={15} />
                        </button>
                        <button type="button" disabled={idx === questions.length - 1} onClick={() => handleMove(idx, 1)} aria-label="Move question down" className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-30">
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
                          className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          disabled={questions.length <= 1}
                          onClick={() => handleDelete(q, idx)}
                          aria-label="Remove question"
                          className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--status-danger)] disabled:opacity-30"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="mt-4 space-y-3">
                        <textarea rows={2} value={editText} onChange={(e) => setEditText(e.target.value)} className="qt-input" />
                        <input type="text" value={editKeywords} onChange={(e) => setEditKeywords(e.target.value)} placeholder="Expected concepts (comma-separated)" className="qt-input" />
                        <div className="flex gap-3">
                          <button type="button" onClick={() => handleSaveEdit(q.id)} className="qt-btn-primary">
                            <Check size={16} aria-hidden="true" /> Save
                          </button>
                          <button type="button" onClick={() => setEditingId(null)} className="qt-btn-secondary">
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <h3 className="mt-3 max-w-[65ch] text-[1.125rem] font-medium leading-[1.45] text-[var(--text-primary)]">
                        {q.text}
                      </h3>
                    )}

                    <div className="mt-4 max-w-[65ch] space-y-2 border-t border-[var(--border-subtle)] pt-4">
                      {q.ideal_answer_hint && (
                        <p className="qt-body">
                          <span className="text-[var(--text-primary)]">Suggested outline: </span>
                          {q.ideal_answer_hint}
                        </p>
                      )}
                      {(q.expected_keywords || []).length > 0 && (
                        <p className="qt-caption">
                          Key concepts to mention: <span className="text-[var(--text-secondary)]">{q.expected_keywords.join(', ')}</span>
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>

            {!isStandalone && onStartMock && (
              <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-8">
                <p className="qt-body max-w-[60ch]">
                  Ready to test yourself aloud? Start a live mock interview separately — it keeps questions unspoiled until the call begins.
                </p>
                <button type="button" onClick={onStartMock} className="qt-btn-secondary">
                  Open live interview setup
                </button>
              </div>
            )}
          </section>
        )}

        {!busy && questions.length === 0 && (
          <p className="qt-body mt-8 max-w-[65ch] text-[var(--text-muted)]">
            No preparation sheet yet. Paste or upload your resume above and select <span className="text-[var(--text-primary)]">Generate Questions</span>.
          </p>
        )}
      </div>
    </main>
  );
}
