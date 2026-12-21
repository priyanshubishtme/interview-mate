import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  Loader2,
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

export default function QuestionsPage({ onStartMock, onStatusChange }) {
  const draft = useRef(loadSetupDraft());
  const fileInputRef = useRef(null);

  const [role, setRole] = useState(draft.current?.config?.role || 'Full-Stack Engineer');
  const [difficulty, setDifficulty] = useState(draft.current?.config?.difficulty || 'mid');
  const [lengthMinutes, setLengthMinutes] = useState(draft.current?.config?.length_minutes || 10);
  const [focus, setFocus] = useState(draft.current?.config?.focus || 'balanced');
  const [jobDescription, setJobDescription] = useState(draft.current?.config?.job_description || '');
  const [voice, setVoice] = useState(draft.current?.config?.voice || 'en-US-AriaNeural');

  const [pasteMode, setPasteMode] = useState(true);
  const [pasteText, setPasteText] = useState(draft.current?.resume?.raw_text || '');
  const [resume, setResume] = useState(
    draft.current?.resume?.char_count >= 80
      ? draft.current.resume
      : { filename: null, raw_text: '', char_count: 0, skills: [], projects: [], candidate_name: null },
  );

  const [parsing, setParsing] = useState(false);
  const [generating, setGenerating] = useState(false);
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

  const isStandaloneWindow =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('view') === 'questions';

  useEffect(() => {
    onStatusChange?.('ready');
  }, [onStatusChange]);

  const runGenerate = async (profileOverride = null) => {
    const targetResume = profileOverride || resume;
    if (!targetResume || targetResume.char_count < 80) {
      setError('Upload a PDF/DOCX resume or paste at least 80 characters first.');
      return;
    }
    setError('');
    setGenerating(true);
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
    } catch (err) {
      setError(err.message || 'Could not generate questions. Ensure the FastAPI backend is running on port 8000.');
    } finally {
      setGenerating(false);
    }
  };

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    setParsing(true);
    try {
      const parsed = await parseResumeFile(file);
      setResume(parsed);
      setPasteText(parsed.raw_text || '');
      await runGenerate(parsed);
    } catch (err) {
      setError(err.message || 'Could not read that file. Try pasting your resume text instead.');
    } finally {
      setParsing(false);
    }
  };

  const handleParseAndGenerate = async (overrideText = null) => {
    const content = overrideText !== null ? overrideText : pasteText;
    if (content.trim().length < 80) {
      setError('Paste at least 80 characters of your resume so questions stay grounded in your real work.');
      return;
    }
    setError('');
    setParsing(true);
    try {
      const parsed = await parseResumeText(content);
      setResume(parsed);
      await runGenerate(parsed);
    } catch (err) {
      setError(err.message || 'Failed to parse resume text.');
    } finally {
      setParsing(false);
    }
  };

  const handleMove = (idx, delta) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= questions.length) return;
    setQuestions((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy.map((q, i) => ({ ...q, order: i + 1 }));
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
          ? {
              ...q,
              text: editText.trim(),
              ...(kw.length > 0 ? { expected_keywords: kw } : {}),
            }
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
        ideal_answer_hint: 'Explain your reasoning, key trade-off, and measurable outcome clearly.',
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
        `   - Strong answer direction: ${q.ideal_answer_hint || 'n/a'}`,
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
    <main className="min-h-screen bg-[#09090B] px-6 pb-28 pt-28 text-[#EDEDEC]">
      <div className="mx-auto max-w-[900px]">
        {/* Editorial Header */}
        <header className="border-b border-white/10 pb-8">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <p className="text-[12px] text-[#9E9BA8]">Separate Preparation Window · Does not spoil live mock calls</p>
            {!isStandaloneWindow && (
              <button
                type="button"
                onClick={() => window.open(`${window.location.pathname}?view=questions`, '_blank', 'noopener,noreferrer')}
                className="inline-flex items-center gap-1.5 text-[12px] text-[#D4D0DC] underline decoration-white/25 underline-offset-4 transition hover:text-white"
              >
                Open in separate window <ExternalLink size={12} />
              </button>
            )}
          </div>
          <h1 className="mt-3 text-[clamp(30px,4vw,42px)] font-normal leading-[1.12] tracking-[-0.03em] text-white">
            Resume question sheet
          </h1>
          <p className="mt-3 max-w-[65ch] text-[15px] leading-[1.68] text-[#B8B5C0]">
            Paste or upload your resume here to generate tailored practice questions, expected concepts, and concise answer directions to study at your own pace. Live mock interviews run separately without spoiling the questions ahead of time.
          </p>
        </header>

        {/* Resume Input & Role Settings — calm flat form separated by rules */}
        <section className="border-b border-white/10 py-10">
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="prep-role" className="block text-[12px] text-[#9E9BA8]">
                Target role
              </label>
              <input
                id="prep-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="mt-1.5 w-full border-b border-white/20 bg-transparent py-2 text-[15px] text-white outline-none transition focus:border-[#E1F534]"
                placeholder="e.g. Frontend Developer, Data Analyst"
              />
              <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-[#8F8C99]">
                {ROLE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRole(preset)}
                    className={`transition hover:text-white ${role === preset ? 'text-[#E1F534] underline underline-offset-4' : ''}`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label htmlFor="prep-diff" className="block text-[12px] text-[#9E9BA8]">
                  Level
                </label>
                <select
                  id="prep-diff"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="mt-1.5 w-full border-b border-white/20 bg-[#09090B] py-2 text-[14px] text-white outline-none focus:border-[#E1F534]"
                >
                  <option value="junior">Junior</option>
                  <option value="mid">Mid</option>
                  <option value="senior">Senior</option>
                </select>
              </div>
              <div>
                <label htmlFor="prep-len" className="block text-[12px] text-[#9E9BA8]">
                  Count
                </label>
                <select
                  id="prep-len"
                  value={lengthMinutes}
                  onChange={(e) => setLengthMinutes(Number(e.target.value))}
                  className="mt-1.5 w-full border-b border-white/20 bg-[#09090B] py-2 text-[14px] text-white outline-none focus:border-[#E1F534]"
                >
                  <option value={5}>4 Qs (5m)</option>
                  <option value={10}>6 Qs (10m)</option>
                  <option value={20}>9 Qs (20m)</option>
                </select>
              </div>
              <div>
                <label htmlFor="prep-focus" className="block text-[12px] text-[#9E9BA8]">
                  Focus
                </label>
                <select
                  id="prep-focus"
                  value={focus}
                  onChange={(e) => setFocus(e.target.value)}
                  className="mt-1.5 w-full border-b border-white/20 bg-[#09090B] py-2 text-[14px] text-white outline-none focus:border-[#E1F534]"
                >
                  <option value="balanced">Balanced</option>
                  <option value="project_deep_dive">Projects</option>
                  <option value="technical">Technical</option>
                  <option value="behavioral">Behavioral</option>
                </select>
              </div>
              <div className="col-span-3">
                <label htmlFor="prep-voice" className="block text-[12px] text-[#9E9BA8]">
                  Preview voice
                </label>
                <select
                  id="prep-voice"
                  value={voice}
                  onChange={(e) => setVoice(e.target.value)}
                  className="mt-1.5 w-full border-b border-white/20 bg-[#09090B] py-2 text-[14px] text-white outline-none focus:border-[#E1F534]"
                >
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

          {/* Resume Input Mode */}
          <div className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-5 border-b border-white/10 text-[13px]">
                <button
                  type="button"
                  onClick={() => setPasteMode(true)}
                  className={`pb-2 transition ${pasteMode ? 'border-b-2 border-[#E1F534] text-white' : 'text-[#8F8C99] hover:text-white'}`}
                >
                  Paste resume text
                </button>
                <button
                  type="button"
                  onClick={() => setPasteMode(false)}
                  className={`pb-2 transition ${!pasteMode ? 'border-b-2 border-[#E1F534] text-white' : 'text-[#8F8C99] hover:text-white'}`}
                >
                  Upload PDF / DOCX
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPasteMode(true);
                  setPasteText(SAMPLE_RESUME);
                  handleParseAndGenerate(SAMPLE_RESUME);
                }}
                className="text-[12.5px] text-[#C8B4DC] underline decoration-[#C8B4DC]/30 underline-offset-4 hover:text-white"
              >
                Load sample resume &amp; generate
              </button>
            </div>

            {pasteMode ? (
              <textarea
                rows={7}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Paste your full resume (skills, projects, experience)..."
                className="mt-4 w-full rounded-[8px] border border-white/12 bg-white/[0.025] p-4 text-[14px] leading-[1.6] text-white outline-none transition placeholder:text-[#6E6B78] focus:border-white/35"
              />
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-[8px] border border-dashed border-white/20 bg-white/[0.02] px-6 py-10 text-center transition hover:border-white/40"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt"
                  className="hidden"
                  onChange={(e) => handleFile(e.target.files?.[0])}
                />
                <Upload size={20} className="text-[#9E9BA8]" />
                <p className="mt-2.5 text-[14px] text-white">
                  {resume.filename ? `Loaded: ${resume.filename}` : 'Choose a PDF, DOCX, or TXT file'}
                </p>
                <p className="mt-1 text-[12px] text-[#8F8C99]">
                  Parsed locally on your machine — questions stay grounded in your text.
                </p>
              </div>
            )}

            <div className="mt-4">
              <label htmlFor="prep-jd" className="block text-[12px] text-[#9E9BA8]">
                Job description <span className="text-[#6E6B78]">(optional)</span>
              </label>
              <input
                id="prep-jd"
                type="text"
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste a role summary or key stack requirements..."
                className="mt-1.5 w-full border-b border-white/15 bg-transparent py-2 text-[14px] text-white outline-none placeholder:text-[#6E6B78] focus:border-white/35"
              />
            </div>

            {error && <p className="mt-4 text-[13px] text-rose-300">{error}</p>}

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                disabled={parsing || generating}
                onClick={() => (pasteMode ? handleParseAndGenerate() : runGenerate())}
                className="inline-flex items-center gap-2 rounded-[8px] bg-[#E1F534] px-5 py-2.5 text-[13.5px] font-medium text-[#111114] transition hover:brightness-95 disabled:opacity-50"
              >
                {(parsing || generating) && <Loader2 size={14} className="animate-spin" />}
                {parsing
                  ? 'Reading resume...'
                  : generating
                    ? 'Generating questions...'
                    : questions.length > 0
                      ? 'Regenerate question sheet'
                      : 'Generate questions from resume'}
              </button>
              {resume.char_count >= 80 && (
                <p className="text-[12.5px] text-[#9E9BA8]">
                  Using <span className="text-white">{resume.candidate_name || resume.filename || 'pasted resume'}</span>
                  {resume.projects?.length > 0 ? ` · ${resume.projects.length} project(s)` : ''}
                  {resume.skills?.length > 0 ? ` · ${resume.skills.length} skill(s)` : ''}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Extracted Facts — single quiet prose line */}
        {resume.char_count >= 80 && (
          <section className="border-b border-white/10 py-6 text-[13.5px] leading-[1.65] text-[#B8B5C0]">
            <p>
              <span className="text-white">Grounded facts extracted: </span>
              {resume.skills?.length > 0 ? resume.skills.join(', ') : 'no listed technologies detected'}.
              {resume.projects?.length > 0 && (
                <>
                  {' '}
                  Projects found: <span className="text-white">{resume.projects.map((p) => p.name).join(', ')}</span>.
                </>
              )}
            </p>
          </section>
        )}

        {/* Output: Editorial Numbered Reading List */}
        {questions.length > 0 ? (
          <section className="pt-10">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <h2 className="text-[22px] font-normal tracking-[-0.02em] text-white">
                  {questions.length} tailored questions to prepare
                </h2>
                <p className="mt-1 text-[13px] text-[#9E9BA8]">
                  Role bank: {meta?.roleBank || role} · Focus: {meta?.focus || focus} · Engine: {meta?.provider || 'local'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[12.5px] text-[#C7C4D0]">
                <button
                  type="button"
                  onClick={() => runGenerate()}
                  disabled={generating}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  <RefreshCw size={12} className={generating ? 'animate-spin' : ''} /> Regenerate
                </button>
                <button type="button" onClick={() => setAdding((v) => !v)} className="inline-flex items-center gap-1 hover:text-white">
                  <Plus size={13} /> Add question
                </button>
                <button type="button" onClick={handleCopyMarkdown} className="inline-flex items-center gap-1 hover:text-white">
                  {copied ? <ClipboardCheck size={13} className="text-[#5FD6A8]" /> : <Copy size={12} />}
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
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  <Download size={12} /> Export JSON
                </button>
              </div>
            </div>

            {adding && (
              <div className="space-y-3 border-b border-white/10 py-6">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-medium text-white">Add custom question</p>
                  <button type="button" onClick={() => setAdding(false)} className="text-[#8F8C99] hover:text-white">
                    <X size={15} />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  placeholder="Write your question..."
                  className="w-full rounded-[6px] border border-white/15 bg-white/[0.025] p-3 text-[14px] text-white outline-none focus:border-white/35"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="border-b border-white/20 bg-[#09090B] py-1.5 text-[13px] text-white outline-none"
                  >
                    <option value="intro">intro</option>
                    <option value="resume_project">resume project</option>
                    <option value="technical">technical</option>
                    <option value="behavioral">behavioral</option>
                    <option value="closing">closing</option>
                  </select>
                  <input
                    type="text"
                    value={newKeywords}
                    onChange={(e) => setNewKeywords(e.target.value)}
                    placeholder="Key concepts (comma-separated)"
                    className="min-w-[200px] flex-1 border-b border-white/20 bg-transparent py-1.5 text-[13px] text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="rounded-[6px] bg-[#E1F534] px-3.5 py-1.5 text-[12.5px] font-medium text-[#111114]"
                  >
                    Add
                  </button>
                </div>
              </div>
            )}

            <ol className="divide-y divide-white/10">
              {questions.map((q, idx) => {
                const isEditing = editingId === q.id;
                return (
                  <li key={q.id} className="py-7">
                    <div className="flex flex-wrap items-baseline justify-between gap-3">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[12px]">
                        <span className="font-mono text-[#E1F534]">{String(idx + 1).padStart(2, '0')}</span>
                        <span className="capitalize text-[#C8B4DC]">{q.category.replace('_', ' ')}</span>
                        <span className="text-[#8F8C99]">· {q.source_evidence}</span>
                      </div>
                      <div className="flex items-center gap-3 text-[12px] text-[#9E9BA8]">
                        <button
                          type="button"
                          onClick={() => handleHear(q.text, q.id)}
                          disabled={Boolean(speakingId)}
                          className="inline-flex items-center gap-1 transition hover:text-white disabled:opacity-40"
                        >
                          <Volume2 size={12} className={speakingId === q.id ? 'text-[#E1F534]' : ''} />
                          {speakingId === q.id ? 'Playing' : 'Listen'}
                        </button>
                        <button type="button" disabled={idx === 0} onClick={() => handleMove(idx, -1)} className="hover:text-white disabled:opacity-25" title="Move up">
                          <ArrowUp size={13} />
                        </button>
                        <button type="button" disabled={idx === questions.length - 1} onClick={() => handleMove(idx, 1)} className="hover:text-white disabled:opacity-25" title="Move down">
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(q.id);
                            setEditText(q.text);
                            setEditKeywords((q.expected_keywords || []).join(', '));
                          }}
                          className="hover:text-white"
                          title="Edit"
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          disabled={questions.length <= 1}
                          onClick={() => setQuestions((prev) => prev.filter((item) => item.id !== q.id))}
                          className="hover:text-rose-300 disabled:opacity-25"
                          title="Delete"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="mt-3 space-y-2.5">
                        <textarea
                          rows={2}
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          className="w-full rounded-[6px] border border-white/25 bg-white/[0.03] p-3 text-[15px] text-white outline-none"
                        />
                        <input
                          type="text"
                          value={editKeywords}
                          onChange={(e) => setEditKeywords(e.target.value)}
                          placeholder="Expected concepts (comma-separated)"
                          className="w-full border-b border-white/20 bg-transparent py-1.5 text-[13px] text-[#C8C5D0] outline-none"
                        />
                        <div className="flex gap-3 text-[12.5px]">
                          <button type="button" onClick={() => handleSaveEdit(q.id)} className="inline-flex items-center gap-1 text-[#E1F534]">
                            <Check size={13} /> Save
                          </button>
                          <button type="button" onClick={() => setEditingId(null)} className="text-[#8F8C99] hover:text-white">
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <h3 className="mt-2.5 max-w-[68ch] text-[18px] font-normal leading-[1.45] tracking-[-0.015em] text-white">
                        {q.text}
                      </h3>
                    )}

                    <div className="mt-3.5 max-w-[68ch] space-y-1.5 text-[13.5px] leading-[1.65] text-[#A8A5B2]">
                      {q.ideal_answer_hint && (
                        <p>
                          <span className="text-[#D4D0DC]">Strong direction: </span>
                          {q.ideal_answer_hint}
                        </p>
                      )}
                      {(q.expected_keywords || []).length > 0 && (
                        <p className="text-[12.5px] text-[#8F8C99]">
                          <span className="text-[#5FD6A8]">Concepts to cover: </span>
                          {q.expected_keywords.join(' · ')}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>

            {!isStandaloneWindow && onStartMock && (
              <div className="mt-8 border-t border-white/10 pt-8">
                <p className="text-[14px] text-[#B8B5C0]">
                  When you feel ready, start a live voice mock interview separately. It runs unspoiled in full-screen with real-time lip-sync and feedback.
                </p>
                <button
                  type="button"
                  onClick={onStartMock}
                  className="mt-4 rounded-[8px] border border-white/20 px-4 py-2 text-[13px] text-white transition hover:border-white/40 hover:bg-white/5"
                >
                  Go to live mock interview setup →
                </button>
              </div>
            )}
          </section>
        ) : (
          <section className="py-12 text-[14px] leading-[1.68] text-[#8F8C99]">
            <p className="max-w-[60ch]">
              No questions generated yet. Paste or upload your resume above, pick your target role and difficulty, and click <span className="text-white">Generate questions from resume</span>.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
