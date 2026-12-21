import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileText,
  ListChecks,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Volume2,
  X,
} from 'lucide-react';
import { parseResumeFile, parseResumeText, previewQuestions as apiPreviewQuestions } from '../lib/api';
import { getCoachingMemoryPayload, getTopWeakKeywords, loadProfile } from '../lib/profile';
import { playVoicePreview } from '../lib/speech';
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

const LENGTH_OPTIONS = [
  { mins: 5, label: '5 min', qs: '4 questions', desc: 'Quick warm-up' },
  { mins: 10, label: '10 min', qs: '6 questions', desc: 'Standard loop' },
  { mins: 20, label: '20 min', qs: '9 questions', desc: 'Full deep dive' },
];

const DIFFICULTY_OPTIONS = [
  { id: 'junior', label: 'Junior', hint: 'Core concepts & clarity' },
  { id: 'mid', label: 'Mid', hint: 'Trade-offs & debugging' },
  { id: 'senior', label: 'Senior', hint: 'Architecture & ownership' },
];

const FOCUS_OPTIONS = [
  { id: 'balanced', label: 'Balanced Mix', desc: 'Intro + project + tech + behavioral' },
  { id: 'project_deep_dive', label: 'Resume Projects', desc: 'Deep dive on your listed work' },
  { id: 'technical', label: 'Technical Depth', desc: 'Debugging, design & trade-offs' },
  { id: 'behavioral', label: 'Behavioral STAR', desc: 'Conflict, feedback & ownership' },
];

const CHARACTER_VOICES = {
  female: {
    label: 'Female Interviewer',
    subtitle: '3D Pixel Portrait',
    image: '/models/interviewer-bust-female.jpg',
    voices: [
      { id: 'en-US-AriaNeural', label: 'Aria (US)', hint: 'Warm & crisp' },
      { id: 'en-GB-SoniaNeural', label: 'Sonia (UK)', hint: 'Clear & poised' },
      { id: 'en-IN-NeerjaNeural', label: 'Neerja (IN)', hint: 'Friendly & calm' },
    ],
  },
  male: {
    label: 'Male Interviewer',
    subtitle: '3D Pixel Portrait',
    image: '/models/interviewer-bust-male.jpg',
    voices: [
      { id: 'en-US-AndrewNeural', label: 'Andrew (US)', hint: 'Steady & warm' },
      { id: 'en-US-GuyNeural', label: 'Guy (US)', hint: 'Direct & crisp' },
      { id: 'en-GB-RyanNeural', label: 'Ryan (UK)', hint: 'Calm & measured' },
    ],
  },
};

const SAMPLE_RESUME = `Aarav Sharma
Skills: Python, FastAPI, React, PostgreSQL, Redis, Docker, REST API, Git, Pytest
Projects:
PulseBoard | Built a real-time analytics dashboard using React, FastAPI, and PostgreSQL handling 500+ concurrent sessions. Implemented WebSocket updates and Redis query caching to cut dashboard latency by 62%.
DocuBrief | Created a PDF summarization tool with Python and structured JSON extraction, adding retry backoff and clear error handling for scanned files.
Experience:
Software Engineering Intern at CampusLabs — built automated Pytest suites, refactored SQL queries, and partnered with designers to ship responsive UI components.`;

const CAT_BADGE = {
  intro: 'border-sky-400/30 bg-sky-500/12 text-sky-200',
  resume_project: 'border-[#E1F534]/30 bg-[#E1F534]/12 text-[#E1F534]',
  technical: 'border-[#CBA6E8]/35 bg-[#CBA6E8]/12 text-[#E4CCF7]',
  behavioral: 'border-[#5FD6A8]/30 bg-[#5FD6A8]/12 text-[#5FD6A8]',
  closing: 'border-white/20 bg-white/8 text-[#D6D2E0]',
};

export default function SetupPage({ initialState, onComplete, onStatusChange }) {
  const saved = useRef(initialState || loadSetupDraft());
  const fileInputRef = useRef(null);

  const [step, setStep] = useState(1); // 1: Role & Voice | 2: Resume | 3: Question Test List
  const [role, setRole] = useState(saved.current?.config?.role || 'Full-Stack Engineer');
  const [jobDescription, setJobDescription] = useState(saved.current?.config?.job_description || '');
  const [lengthMinutes, setLengthMinutes] = useState(saved.current?.config?.length_minutes || 10);
  const [difficulty, setDifficulty] = useState(saved.current?.config?.difficulty || 'mid');
  const [focus, setFocus] = useState(saved.current?.config?.focus || 'balanced');
  const [persona, setPersona] = useState(saved.current?.config?.persona || 'female');
  const [voice, setVoice] = useState(
    saved.current?.config?.voice || CHARACTER_VOICES[saved.current?.config?.persona || 'female'].voices[0].id,
  );
  const [resumeOnly, setResumeOnly] = useState(
    saved.current?.config?.resume_only !== undefined ? saved.current.config.resume_only : true,
  );

  const [resume, setResume] = useState(
    saved.current?.resume || {
      filename: null,
      raw_text: '',
      char_count: 0,
      candidate_name: null,
      skills: [],
      projects: [],
      experience_lines: [],
      warning: null,
    },
  );
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteText, setPasteText] = useState(saved.current?.resume?.raw_text || '');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [previewingVoice, setPreviewingVoice] = useState(false);

  // Step 3: Interactive Question Test List & Editor
  const [questions, setQuestions] = useState(saved.current?.approvedQuestions || []);
  const [planMeta, setPlanMeta] = useState(null); // { provider, bank, focus, notice }
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState('');
  const [editKeywordsDraft, setEditKeywordsDraft] = useState('');
  const [planSignature, setPlanSignature] = useState(null);
  const [addingCustom, setAddingCustom] = useState(false);
  const [newQText, setNewQText] = useState('');
  const [newQCategory, setNewQCategory] = useState('technical');
  const [newQKeywords, setNewQKeywords] = useState('');
  const [copiedMd, setCopiedMd] = useState(false);
  const [speakingQId, setSpeakingQId] = useState(null);

  const hasValidResume = resume.char_count >= 80;
  const canGeneratePlan = Boolean(role.trim()) && (!resumeOnly || hasValidResume);
  const currentSignature = `${role.trim()}|${lengthMinutes}|${difficulty}|${focus}|${resumeOnly}|${resume.char_count || 0}`;
  const isPlanStale = Boolean(questions.length > 0 && planSignature && planSignature !== currentSignature);

  const memoryPayload = getCoachingMemoryPayload();
  const weakMemTags = getTopWeakKeywords(loadProfile(), 4);
  const currentConfig = {
    role: role.trim(),
    job_description: jobDescription.trim(),
    length_minutes: Number(lengthMinutes),
    difficulty,
    focus,
    persona,
    voice,
    resume_only: resumeOnly,
    coaching_memory: memoryPayload,
  };

  useEffect(() => {
    if (onStatusChange) onStatusChange('ready');
  }, [onStatusChange]);

  useEffect(() => {
    saveSetupDraft({
      config: currentConfig,
      resume,
      approvedQuestions: questions.length > 0 ? questions : undefined,
    });
  }, [role, jobDescription, lengthMinutes, difficulty, focus, persona, voice, resumeOnly, resume, questions]);

  const switchPersona = (nextPersona) => {
    setPersona(nextPersona);
    const available = CHARACTER_VOICES[nextPersona].voices;
    if (!available.some((v) => v.id === voice)) setVoice(available[0].id);
  };

  const handleFile = async (file) => {
    if (!file) return;
    setParseError('');
    setParsing(true);
    try {
      const profile = await parseResumeFile(file);
      setResume(profile);
      setPasteText(profile.raw_text || '');
      setPasteMode(false);
      setQuestions([]); // refresh plan when resume changes
    } catch (err) {
      setParseError(err.message || 'Could not parse file. Try pasting your full resume instead.');
    } finally {
      setParsing(false);
    }
  };

  const handleParsePaste = async (overrideText = null) => {
    const content = overrideText !== null ? overrideText : pasteText;
    if (content.trim().length < 80) {
      setParseError('Please paste at least 80 characters of resume text so questions stay accurate.');
      return;
    }
    setParseError('');
    setParsing(true);
    try {
      const profile = await parseResumeText(content);
      setResume(profile);
      setQuestions([]);
    } catch (err) {
      setParseError(err.message || 'Could not parse text.');
    } finally {
      setParsing(false);
    }
  };

  const handlePreviewVoice = async (text = null, qId = null) => {
    setPreviewingVoice(true);
    if (qId) setSpeakingQId(qId);
    try {
      await playVoicePreview(
        voice,
        text || `Hi, I am your ${persona} AI interviewer. Let's walk through your experience calmly.`,
      );
    } catch {
      // silent
    } finally {
      setPreviewingVoice(false);
      setSpeakingQId(null);
    }
  };

  const generateQuestionList = async (goToStep3 = true) => {
    if (!canGeneratePlan) {
      setParseError('Upload or paste your resume first (or disable Resume-Only mode).');
      return;
    }
    setLoadingPlan(true);
    setParseError('');
    try {
      const res = await apiPreviewQuestions(currentConfig, resume);
      setQuestions(res.questions || []);
      setPlanSignature(currentSignature);
      setPlanMeta({
        provider: res.provider,
        bank: res.role_bank_used,
        focus: res.focus_applied,
        notice: res.notice,
      });
      if (goToStep3) setStep(3);
    } catch (err) {
      setParseError(err.message || 'Could not generate question list.');
    } finally {
      setLoadingPlan(false);
    }
  };

  const handleSaveEdit = (id) => {
    if (!editDraft.trim()) return;
    const kwList = editKeywordsDraft
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length >= 2);
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === id
          ? {
              ...q,
              text: editDraft.trim(),
              ...(kwList.length > 0 ? { expected_keywords: kwList } : {}),
            }
          : q,
      ),
    );
    setEditingId(null);
    setEditDraft('');
    setEditKeywordsDraft('');
  };

  const handleMoveQuestion = (idx, dir) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= questions.length) return;
    setQuestions((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy.map((q, i) => ({ ...q, order: i + 1 }));
    });
  };

  const handleDeleteQuestion = (id) => {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((q) => q.id !== id).map((q, i) => ({ ...q, order: i + 1 })));
  };

  const handleAddCustomQuestion = () => {
    if (!newQText.trim()) return;
    const kwList = newQKeywords
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length >= 2);
    const item = {
      id: `custom-${Date.now()}`,
      order: questions.length + 1,
      category: newQCategory,
      text: newQText.trim(),
      source_evidence: 'Added manually by candidate',
      max_followups: newQCategory === 'technical' || newQCategory === 'resume_project' ? 1 : 0,
      expected_keywords: kwList.length > 0 ? kwList : ['approach', 'trade-off', 'result'],
      ideal_answer_hint: 'Address the question directly with a concrete example, trade-off, and measurable outcome.',
    };
    setQuestions((prev) => [...prev, item]);
    setNewQText('');
    setNewQKeywords('');
    setAddingCustom(false);
  };

  const handleCopyMarkdown = () => {
    const lines = [
      `# InterviewMate Test Question List — ${role} (${difficulty}, ${focus})`,
      '',
      ...questions.flatMap((q, idx) => [
        `### Q${idx + 1} [${q.category}]`,
        `${q.text}`,
        `- **Source:** ${q.source_evidence}`,
        `- **Expected keywords:** ${(q.expected_keywords || []).join(', ') || 'n/a'}`,
        `- **Strong outline:** ${q.ideal_answer_hint || 'n/a'}`,
        '',
      ]),
    ];
    navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 2000);
  };

  const handleContinueBar = () => {
    if (step === 1) {
      if (!role.trim()) {
        setParseError('Enter or select a target job role first.');
        return;
      }
      setParseError('');
      setStep(2);
      return;
    }
    if (step === 2) {
      if (!canGeneratePlan) {
        setParseError('Upload or paste your full resume (or uncheck Resume-Only mode) before continuing.');
        return;
      }
      if (questions.length === 0) {
        generateQuestionList(true);
      } else {
        setStep(3);
      }
      return;
    }
    // Step 3 -> Device Check with exact locked question list!
    onComplete({
      config: currentConfig,
      resume,
      approvedQuestions: questions.length > 0 ? questions : null,
    });
  };

  const activeVoices = CHARACTER_VOICES[persona].voices;

  return (
    <main
      className="flex min-h-screen flex-col justify-between pt-24 text-white"
      style={{
        background:
          'radial-gradient(ellipse 68% 42% at 50% 0%, rgba(203,166,232,0.10) 0%, transparent 65%), #000000',
      }}
    >
      <div className="mx-auto w-full max-w-6xl flex-1 px-5 pb-12">
        {/* Clean Header + Balanced 3-Step Interactive Studio Stepper */}
        <header className="mb-8 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F]/80 px-2.5 py-1 text-[11px] font-medium text-white">
              <Sparkles size={12} className="text-[#E1F534]" /> Interview Setup Workbench
            </span>
            <h1 className="mt-3 text-[clamp(28px,3.6vw,40px)] font-normal leading-[1.1] tracking-[-0.03em] text-white">
              Configure your session &amp; test questions.
            </h1>
            <p className="mt-1.5 max-w-xl text-[13.5px] text-[#A8A4B3]">
              Three clean steps: pick your role &amp; voice, inspect what the AI reads from your resume, and review or edit the exact question sheet before entering the call.
            </p>
          </div>

          <nav className="grid grid-cols-3 gap-2 sm:w-[460px]" aria-label="Setup steps">
            {[
              [1, 'Role & Voice', Boolean(role.trim())],
              [2, 'Resume', hasValidResume || !resumeOnly],
              [3, 'Test List', questions.length > 0],
            ].map(([num, label, ready]) => {
              const active = step === num;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => {
                    if (num === 3 && questions.length === 0 && canGeneratePlan) {
                      generateQuestionList(true);
                    } else {
                      setStep(num);
                    }
                  }}
                  className={`rounded-[12px] border px-3 py-2.5 text-left transition ${
                    active
                      ? 'border-[#E1F534] bg-[#E1F534]/12'
                      : 'border-white/10 bg-[#14131A] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.12em]">
                    <span className={active ? 'text-[#E1F534]' : 'text-[#9CA3AF]'}>0{num}</span>
                    {ready && <CheckCircle2 size={12} className="text-[#5FD6A8]" />}
                  </div>
                  <p className="mt-1 text-[12.5px] font-medium text-white">{label}</p>
                </button>
              );
            })}
          </nav>
        </header>

        {parseError && (
          <div className="mb-6 flex items-start gap-2 rounded-[12px] border border-rose-400/30 bg-rose-950/30 p-3.5 text-[12.5px] text-rose-200">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <span>{parseError}</span>
          </div>
        )}

        {memoryPayload && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#CBA6E8]/25 bg-[#171320] px-4 py-2.5 text-[12px] text-[#E4CCF7]">
            <span>
              <strong>AI Training Memory active</strong>
              {memoryPayload.display_name ? ` for ${memoryPayload.display_name}` : ''}
              {weakMemTags.length > 0
                ? ` — drilling recurring gaps: ${weakMemTags.map((x) => x.keyword).join(', ')}`
                : memoryPayload.goals
                  ? ` — goal: ${memoryPayload.goals}`
                  : ''}
            </span>
            <span className="text-[11px] text-[#A8A4B3]">Editable in Research tab</span>
          </div>
        )}

        {/* ================= STEP 1: ROLE & INTERVIEWER ================= */}
        {step === 1 && (
          <div className="grid gap-6 lg:grid-cols-[1.18fr_0.82fr]">
            <section className="dark-card space-y-6 p-6 sm:p-7">
              <div>
                <label htmlFor="role-input" className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#9CA3AF]">
                  Target Job Role (pick or type custom)
                </label>
                <input
                  id="role-input"
                  type="text"
                  value={role}
                  onChange={(e) => {
                    setRole(e.target.value);
                  }}
                  placeholder="e.g. Frontend Developer, Data Analyst, Cloud Security Intern..."
                  className="mt-2 w-full rounded-[12px] border border-white/12 bg-[#0b0b0f] px-4 py-3 text-[15px] text-white outline-none transition focus:border-[#E1F534]"
                />
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {ROLE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setRole(preset);
                      }}
                      className={`rounded-[8px] px-3 py-1.5 text-[12px] transition ${
                        role === preset
                          ? 'bg-[#E1F534] font-medium text-[#111114]'
                          : 'bg-[#2a2832] text-[#E3E0EB] hover:bg-[#383542]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#9CA3AF]">Session Length</p>
                  <div className="mt-2.5 space-y-2">
                    {LENGTH_OPTIONS.map((opt) => (
                      <button
                        key={opt.mins}
                        type="button"
                        onClick={() => {
                          setLengthMinutes(opt.mins);
                        }}
                        className={`flex w-full items-center justify-between rounded-[11px] border px-3.5 py-2.5 text-left transition ${
                          lengthMinutes === opt.mins
                            ? 'border-[#E1F534] bg-[#E1F534]/10'
                            : 'border-white/10 bg-[#0b0b0f] hover:border-white/25'
                        }`}
                      >
                        <div>
                          <span className="text-[13.5px] font-medium text-white">{opt.label}</span>
                          <span className="ml-2 text-[11px] text-[#9CA3AF]">{opt.desc}</span>
                        </div>
                        <span className="font-mono text-[11px] text-[#E1F534]">{opt.qs}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#9CA3AF]">Difficulty Level</p>
                  <div className="mt-2.5 space-y-2">
                    {DIFFICULTY_OPTIONS.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setDifficulty(d.id);
                        }}
                        className={`flex w-full items-center justify-between rounded-[11px] border px-3.5 py-2.5 text-left transition ${
                          difficulty === d.id
                            ? 'border-[#CBA6E8] bg-[#CBA6E8]/14'
                            : 'border-white/10 bg-[#0b0b0f] hover:border-white/25'
                        }`}
                      >
                        <span className="text-[13.5px] font-medium text-white">{d.label}</span>
                        <span className="text-[11px] text-[#A8A4B3]">{d.hint}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#9CA3AF]">Question Focus Mix</p>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {FOCUS_OPTIONS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setFocus(f.id);
                      }}
                      className={`rounded-[11px] border px-3.5 py-2.5 text-left transition ${
                        focus === f.id
                          ? 'border-[#5FD6A8] bg-[#5FD6A8]/12'
                          : 'border-white/10 bg-[#0b0b0f] hover:border-white/25'
                      }`}
                    >
                      <p className="text-[13px] font-medium text-white">{f.label}</p>
                      <p className="text-[11px] text-[#A8A4B3]">{f.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="jd-input" className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#9CA3AF]">
                  Job Description <span className="normal-case text-[#7A7687]">(optional — sharpens keyword grading)</span>
                </label>
                <textarea
                  id="jd-input"
                  rows={3}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste target responsibilities, tools, or requirements..."
                  className="mt-2 w-full resize-none rounded-[12px] border border-white/12 bg-[#0b0b0f] px-4 py-3 text-[13px] text-white outline-none transition focus:border-[#CBA6E8]"
                />
              </div>
            </section>

            <section className="flex flex-col gap-5">
              <div className="dark-card space-y-5 p-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[#9CA3AF]">
                    <UserCheck size={14} className="text-[#CBA6E8]" /> Interviewer &amp; Voice
                  </p>
                  <button
                    type="button"
                    onClick={() => handlePreviewVoice()}
                    disabled={previewingVoice}
                    className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#2a2832] px-3 py-1.5 text-[11px] font-medium text-[#E1F534] hover:bg-[#383542]"
                  >
                    <Volume2 size={12} /> {previewingVoice && !speakingQId ? 'Speaking...' : 'Preview Voice'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {['female', 'male'].map((key) => {
                    const item = CHARACTER_VOICES[key];
                    const active = persona === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => switchPersona(key)}
                        className={`flex flex-col items-center gap-2.5 rounded-[14px] border p-3.5 text-center transition ${
                          active ? 'border-[#E1F534] bg-[#E1F534]/8' : 'border-white/10 bg-[#0b0b0f] hover:border-white/25'
                        }`}
                      >
                        <img
                          src={item.image}
                          alt={item.label}
                          className="h-20 w-20 rounded-[12px] border border-white/12 object-cover"
                        />
                        <div>
                          <p className="text-[13px] font-medium text-white">{item.label}</p>
                          <p className="text-[10.5px] text-[#9CA3AF]">{item.subtitle}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  <p className="text-[10.5px] uppercase tracking-[0.12em] text-[#9CA3AF]">Neural Voice (Free Edge TTS)</p>
                  {activeVoices.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVoice(v.id)}
                      className={`flex w-full items-center justify-between rounded-[10px] border px-3.5 py-2.5 text-left transition ${
                        voice === v.id
                          ? 'border-[#CBA6E8] bg-[#CBA6E8]/14 text-white'
                          : 'border-white/10 bg-[#0b0b0f] text-[#A8A4B3] hover:border-white/25'
                      }`}
                    >
                      <span className="text-[13px] font-medium text-white">{v.label}</span>
                      <span className="text-[11px]">{v.hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-[16px] border border-white/10 bg-[#111017] p-5 text-[12px] leading-relaxed text-[#B4B0BF]">
                <p className="font-medium text-white">How voice turn-taking works inside the call</p>
                <p className="mt-1.5">
                  The AI speaks aloud with lip-sync, then listens hands-free. After you finish speaking and pause (~3.2s), it gently counts down and auto-advances — or you can interrupt, click <strong>Keep talking</strong>, or switch to Manual mode anytime.
                </p>
              </div>
            </section>
          </div>
        )}

        {/* ================= STEP 2: RESUME & X-RAY GROUNDING ================= */}
        {step === 2 && (
          <div className="grid gap-6 lg:grid-cols-[1.12fr_0.88fr]">
            <section className="dark-card space-y-5 p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#9CA3AF]">
                    Candidate Resume {resumeOnly && <span className="text-[#E1F534]">· Required</span>}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#A8A4B3]">Parsed in backend memory — never stored on a server.</p>
                </div>
                <div className="flex rounded-[9px] bg-[#0b0b0f] p-0.5 text-[11.5px]">
                  <button
                    type="button"
                    onClick={() => setPasteMode(false)}
                    className={`rounded-[7px] px-3 py-1.5 transition ${
                      !pasteMode ? 'bg-[#2f2d38] text-white' : 'text-[#9CA3AF]'
                    }`}
                  >
                    Upload File
                  </button>
                  <button
                    type="button"
                    onClick={() => setPasteMode(true)}
                    className={`rounded-[7px] px-3 py-1.5 transition ${
                      pasteMode ? 'bg-[#2f2d38] text-white' : 'text-[#9CA3AF]'
                    }`}
                  >
                    Paste Text
                  </button>
                </div>
              </div>

              {!pasteMode ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    handleFile(e.dataTransfer.files?.[0]);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-[16px] border border-dashed px-6 py-14 text-center transition ${
                    dragOver
                      ? 'border-[#E1F534] bg-[#E1F534]/5'
                      : hasValidResume
                        ? 'border-[#5FD6A8]/50 bg-[#0c1110]'
                        : 'border-white/20 bg-[#0b0b0f] hover:border-[#CBA6E8]/70'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt,.md"
                    className="hidden"
                    onChange={(e) => handleFile(e.target.files?.[0])}
                  />
                  {parsing ? (
                    <Loader2 size={28} className="animate-spin text-[#CBA6E8]" />
                  ) : hasValidResume ? (
                    <CheckCircle2 size={28} className="text-[#5FD6A8]" />
                  ) : (
                    <Upload size={28} className="text-[#CBA6E8]" />
                  )}
                  <p className="mt-3 text-[15px] font-medium text-white">
                    {parsing
                      ? 'Extracting skills & projects...'
                      : hasValidResume
                        ? `Loaded: ${resume.filename || 'Pasted Resume'}`
                        : 'Drop PDF, DOCX, or TXT resume here'}
                  </p>
                  <p className="mt-1 text-[12px] text-[#9CA3AF]">Click to browse files from your device</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <textarea
                    rows={12}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder="Paste your complete resume (summary, skills, projects, experience)..."
                    className="w-full rounded-[12px] border border-white/12 bg-[#0b0b0f] p-4 text-[13px] leading-relaxed text-white outline-none focus:border-[#CBA6E8]"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] tabular-nums text-[#9CA3AF]">
                      {pasteText.length} / 12,000 characters
                    </span>
                    <button
                      type="button"
                      onClick={() => handleParsePaste()}
                      disabled={parsing}
                      className="inline-flex items-center gap-2 rounded-[9px] bg-[#E1F534] px-4 py-2 text-[12.5px] font-medium text-[#111114]"
                    >
                      {parsing && <Loader2 size={13} className="animate-spin" />}
                      Extract Resume Facts
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-[#0b0b0f] px-4 py-3 text-[12px]">
                <span className="text-[#A8A4B3]">Want to test instantly without uploading?</span>
                <button
                  type="button"
                  onClick={() => {
                    setPasteMode(true);
                    setPasteText(SAMPLE_RESUME);
                    handleParsePaste(SAMPLE_RESUME);
                  }}
                  className="font-medium text-[#CBA6E8] hover:underline"
                >
                  Use Sample Full-Stack Resume
                </button>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-white/10 bg-[#0b0b0f] px-4 py-3 text-[12.5px]">
                <div>
                  <p className="font-medium text-white">Strict Resume-Only Grounding</p>
                  <p className="text-[11px] text-[#9CA3AF]">Prevents inventing projects or companies not on your resume.</p>
                </div>
                <input
                  type="checkbox"
                  checked={resumeOnly}
                  onChange={(e) => setResumeOnly(e.target.checked)}
                  className="h-4 w-4 accent-[#E1F534]"
                />
              </label>
            </section>

            {/* Right: AI X-Ray View — Exactly What the AI Sees */}
            <section className="dark-card flex flex-col justify-between space-y-5 p-6 sm:p-7">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[#9CA3AF]">
                    <ShieldCheck size={14} className="text-[#5FD6A8]" /> What the AI Sees (X-Ray)
                  </p>
                  {hasValidResume && (
                    <button
                      type="button"
                      onClick={() => {
                        setPasteText('');
                        setQuestions([]);
                        setResume({
                          filename: null,
                          raw_text: '',
                          char_count: 0,
                          candidate_name: null,
                          skills: [],
                          projects: [],
                          experience_lines: [],
                          warning: null,
                        });
                      }}
                      className="text-[11px] text-[#9CA3AF] hover:text-rose-300"
                    >
                      Clear Resume
                    </button>
                  )}
                </div>

                {resume.warning && (
                  <div className="flex items-start gap-2 rounded-[10px] border border-amber-400/30 bg-amber-950/30 p-3 text-[12px] text-amber-200">
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                    <span>{resume.warning}</span>
                  </div>
                )}

                {!hasValidResume ? (
                  <div className="rounded-[14px] border border-dashed border-white/15 bg-[#0b0b0f] p-8 text-center text-[13px] text-[#9CA3AF]">
                    Upload or paste your resume to inspect parsed skills, projects, and experience lines before generating your interview questions.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-[12px] bg-[#0b0b0f] p-3">
                        <p className="text-[10px] uppercase tracking-[0.12em] text-[#9CA3AF]">Candidate</p>
                        <p className="mt-1 truncate text-[14px] font-medium text-white">
                          {resume.candidate_name || 'Not specified'}
                        </p>
                      </div>
                      <div className="rounded-[12px] bg-[#0b0b0f] p-3">
                        <p className="text-[10px] uppercase tracking-[0.12em] text-[#9CA3AF]">Parsed Length</p>
                        <p className="mt-1 text-[14px] font-medium tabular-nums text-[#5FD6A8]">
                          {resume.char_count} chars
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="mb-2 text-[10.5px] uppercase tracking-[0.12em] text-[#9CA3AF]">
                        Extracted Skills ({resume.skills.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {resume.skills.length === 0 ? (
                          <span className="text-[12px] text-[#9CA3AF]">No listed tech skills detected</span>
                        ) : (
                          resume.skills.map((s) => (
                            <span key={s} className="rounded-[7px] bg-[#CBA6E8]/15 px-2.5 py-1 text-[11.5px] text-[#E4CCF7]">
                              {s}
                            </span>
                          ))
                        )}
                      </div>
                    </div>

                    <div>
                      <p className="mb-2 text-[10.5px] uppercase tracking-[0.12em] text-[#9CA3AF]">
                        Projects Found ({resume.projects.length})
                      </p>
                      {resume.projects.length === 0 ? (
                        <p className="text-[12px] text-[#9CA3AF]">
                          No distinct project headers found — questions will use your listed skills &amp; target role.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {resume.projects.map((p, i) => (
                            <div key={i} className="rounded-[11px] border border-white/8 bg-[#0b0b0f] p-3">
                              <p className="flex items-center gap-1.5 text-[13px] font-medium text-white">
                                <FileText size={13} className="text-[#E1F534]" /> {p.name}
                              </p>
                              <p className="mt-1 line-clamp-2 text-[11.5px] text-[#A8A4B3]">{p.summary}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={!canGeneratePlan || loadingPlan}
                onClick={() => generateQuestionList(true)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-[11px] border border-[#E1F534]/40 bg-[#E1F534]/12 px-4 py-3 text-[13px] font-medium text-[#E1F534] transition hover:bg-[#E1F534]/20 disabled:opacity-40"
              >
                {loadingPlan ? <Loader2 size={15} className="animate-spin" /> : <ListChecks size={15} />}
                {loadingPlan ? 'Generating Question Sheet...' : 'Generate & Review Test Question List'}
              </button>
            </section>
          </div>
        )}

        {/* ================= STEP 3: FULL TESTABLE QUESTION LIST ================= */}
        {step === 3 && (
          <section className="space-y-5">
            {isPlanStale && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-amber-400/35 bg-amber-950/30 px-4 py-3 text-[12.5px] text-amber-200">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={15} className="shrink-0" />
                  <span>Role, length, difficulty, focus, or resume changed since this question list was generated.</span>
                </div>
                <button
                  type="button"
                  onClick={() => generateQuestionList(false)}
                  disabled={loadingPlan}
                  className="inline-flex items-center gap-1.5 rounded-[8px] bg-amber-400/20 px-3 py-1.5 text-[12px] font-medium text-amber-100 hover:bg-amber-400/30"
                >
                  <RefreshCw size={12} className={loadingPlan ? 'animate-spin' : ''} /> Regenerate for New Settings
                </button>
              </div>
            )}

            <div className="dark-card flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#E1F534]/15 px-2 py-0.5 font-medium text-[#E1F534]">
                    <ListChecks size={12} /> {questions.length} Questions Locked for Call
                  </span>
                  <span className="rounded-md bg-white/8 px-2 py-0.5 text-[#D6D2E0]">
                    Bank: {planMeta?.bank || role}
                  </span>
                  <span className="rounded-md bg-white/8 px-2 py-0.5 text-[#CBA6E8]">
                    Focus: {planMeta?.focus || focus}
                  </span>
                  {planMeta?.provider && (
                    <span className="rounded-md bg-white/6 px-2 py-0.5 text-[#9CA3AF]">
                      Engine: {planMeta.provider}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[12.5px] text-[#A8A4B3]">
                  Test, edit, delete, reorder, or preview voice on any question below. Your live interview will ask this <strong>exact approved list</strong>.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => generateQuestionList(false)}
                  disabled={loadingPlan}
                  className="inline-flex items-center gap-1.5 rounded-[9px] border border-white/15 bg-white/5 px-3 py-2 text-[12px] text-white hover:bg-white/10"
                >
                  <RefreshCw size={13} className={loadingPlan ? 'animate-spin' : ''} /> Regenerate
                </button>
                <button
                  type="button"
                  onClick={() => setAddingCustom((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-[9px] border border-[#CBA6E8]/35 bg-[#CBA6E8]/12 px-3 py-2 text-[12px] text-[#E4CCF7] hover:bg-[#CBA6E8]/20"
                >
                  <Plus size={13} /> Add Question
                </button>
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1.5 rounded-[9px] border border-white/15 bg-white/5 px-3 py-2 text-[12px] text-white hover:bg-white/10"
                >
                  {copiedMd ? <ClipboardCheck size={13} className="text-[#5FD6A8]" /> : <Copy size={13} />}
                  {copiedMd ? 'Copied!' : 'Copy Markdown'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadJson(
                      { role, difficulty, focus, questions },
                      `interview-test-questions-${role.toLowerCase().replace(/\s+/g, '-')}.json`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-[9px] border border-white/15 bg-white/5 px-3 py-2 text-[12px] text-white hover:bg-white/10"
                >
                  <Download size={13} /> Export JSON
                </button>
              </div>
            </div>

            {addingCustom && (
              <div className="dark-card space-y-3 border border-[#CBA6E8]/35 p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-medium text-white">Add a custom question to test</p>
                  <button type="button" onClick={() => setAddingCustom(false)} className="text-[#9CA3AF] hover:text-white">
                    <X size={16} />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={newQText}
                  onChange={(e) => setNewQText(e.target.value)}
                  placeholder="Type your exact interview question..."
                  className="w-full rounded-[10px] border border-white/12 bg-[#0b0b0f] px-3.5 py-2.5 text-[13px] text-white outline-none focus:border-[#E1F534]"
                />
                <div className="flex flex-wrap gap-3">
                  <select
                    value={newQCategory}
                    onChange={(e) => setNewQCategory(e.target.value)}
                    className="rounded-[9px] border border-white/12 bg-[#0b0b0f] px-3 py-2 text-[12.5px] text-white"
                  >
                    <option value="intro">intro</option>
                    <option value="resume_project">resume_project</option>
                    <option value="technical">technical</option>
                    <option value="behavioral">behavioral</option>
                    <option value="closing">closing</option>
                  </select>
                  <input
                    type="text"
                    value={newQKeywords}
                    onChange={(e) => setNewQKeywords(e.target.value)}
                    placeholder="Expected keywords (comma-separated, e.g. redis, cache, ttl, latency)"
                    className="min-w-[220px] flex-1 rounded-[9px] border border-white/12 bg-[#0b0b0f] px-3 py-2 text-[12.5px] text-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomQuestion}
                    className="rounded-[9px] bg-[#E1F534] px-4 py-2 text-[12.5px] font-medium text-[#111114]"
                  >
                    Add to List
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-3.5">
              {questions.map((q, idx) => {
                const isEditing = editingId === q.id;
                return (
                  <article key={q.id} className="dark-card p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-white">Q{idx + 1}</span>
                        <span className={`rounded-full border px-2.5 py-0.5 capitalize ${CAT_BADGE[q.category] || CAT_BADGE.technical}`}>
                          {q.category.replace('_', ' ')}
                        </span>
                        <span className="text-[#5FD6A8]">{q.source_evidence}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePreviewVoice(q.text, q.id)}
                          disabled={previewingVoice}
                          title="Hear question spoken aloud"
                          className="inline-flex items-center gap-1 rounded-[8px] bg-white/6 px-2.5 py-1.5 text-[11px] text-[#E4E1EE] hover:bg-white/12"
                        >
                          <Volume2 size={12} className={speakingQId === q.id ? 'text-[#E1F534]' : ''} />
                          {speakingQId === q.id ? 'Playing...' : 'Hear'}
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveQuestion(idx, -1)}
                          title="Move question up"
                          className="rounded-[8px] bg-white/6 p-1.5 text-[#C7C3D0] hover:bg-white/12 hover:text-white disabled:opacity-30"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === questions.length - 1}
                          onClick={() => handleMoveQuestion(idx, 1)}
                          title="Move question down"
                          className="rounded-[8px] bg-white/6 p-1.5 text-[#C7C3D0] hover:bg-white/12 hover:text-white disabled:opacity-30"
                        >
                          <ArrowDown size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(q.id);
                            setEditDraft(q.text);
                            setEditKeywordsDraft((q.expected_keywords || []).join(', '));
                          }}
                          title="Edit question text"
                          className="rounded-[8px] bg-white/6 p-1.5 text-[#C7C3D0] hover:bg-white/12 hover:text-white"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={questions.length <= 1}
                          onClick={() => handleDeleteQuestion(q.id)}
                          title="Remove question"
                          className="rounded-[8px] bg-white/6 p-1.5 text-[#C7C3D0] hover:bg-rose-500/20 hover:text-rose-200 disabled:opacity-30"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="mt-3 space-y-2">
                        <textarea
                          rows={2}
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          className="w-full rounded-[10px] border border-[#E1F534]/50 bg-[#0b0b0f] p-3 text-[13.5px] text-white outline-none"
                        />
                        <input
                          type="text"
                          value={editKeywordsDraft}
                          onChange={(e) => setEditKeywordsDraft(e.target.value)}
                          placeholder="Expected grading keywords (comma-separated)"
                          className="w-full rounded-[9px] border border-white/12 bg-[#0b0b0f] px-3 py-2 text-[12px] text-[#E4E1EE] outline-none focus:border-[#5FD6A8]"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(q.id)}
                            className="inline-flex items-center gap-1 rounded-[8px] bg-[#E1F534] px-3 py-1.5 text-[12px] font-medium text-[#111114]"
                          >
                            <Check size={13} /> Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-[8px] bg-white/8 px-3 py-1.5 text-[12px] text-[#C7C3D0]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2.5 text-[15px] leading-relaxed text-white">{q.text}</p>
                    )}

                    <div className="mt-3.5 grid gap-3 border-t border-white/8 pt-3 md:grid-cols-2">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.12em] text-[#9CA3AF]">Expected Grading Keywords</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {(q.expected_keywords || []).map((kw) => (
                            <span key={kw} className="rounded-md border border-[#5FD6A8]/25 bg-[#5FD6A8]/8 px-2 py-0.5 text-[11px] text-[#5FD6A8]">
                              {kw}
                            </span>
                          ))}
                        </div>
                      </div>
                      {q.ideal_answer_hint && (
                        <div>
                          <p className="text-[10px] uppercase tracking-[0.12em] text-[#9CA3AF]">Model Answer Outline</p>
                          <p className="mt-1 text-[11.5px] leading-relaxed text-[#C7C3D0]">{q.ideal_answer_hint}</p>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Clean Solid Sticky Bottom Navigation Dock */}
      <div className="sticky bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#09080d] px-5 py-3.5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-1.5 rounded-[9px] bg-white/8 px-3.5 py-2 text-[12.5px] text-white hover:bg-white/14"
              >
                <ArrowLeft size={14} /> Back
              </button>
            )}
            <div className="text-[12px] text-[#A8A4B3]">
              <span className="text-white">{role || 'Role'}</span> · {lengthMinutes}m · {difficulty} · {focus.replace('_', ' ')}
              {questions.length > 0 && <span className="ml-2 text-[#5FD6A8]">· {questions.length} Qs ready</span>}
            </div>
          </div>

          <button
            type="button"
            disabled={loadingPlan || (step >= 2 && !canGeneratePlan)}
            onClick={handleContinueBar}
            className="inline-flex items-center gap-2 rounded-[10px] bg-[#E1F534] px-6 py-2.5 text-[13px] font-medium text-[#111114] transition hover:brightness-95 disabled:cursor-not-allowed disabled:bg-[#222129] disabled:text-[#8E8A99]"
          >
            {loadingPlan && <Loader2 size={14} className="animate-spin" />}
            {step === 1
              ? 'Next: Resume & Grounding'
              : step === 2
                ? questions.length > 0
                  ? 'Review Question List'
                  : 'Generate & Review Questions'
                : 'Approve List & Device Check'}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </main>
  );
}
