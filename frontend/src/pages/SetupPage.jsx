import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  Sparkles,
  Upload,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { parseResumeFile, parseResumeText, startInterview } from '../lib/api';
import { playVoicePreview } from '../lib/speech';
import { loadSetupDraft, saveSetupDraft } from '../lib/storage';

const ROLE_PRESETS = [
  'Frontend Developer',
  'Python Backend Developer',
  'Full-Stack Engineer',
  'Data Analyst',
  'ML Intern',
  'Product Manager',
  'DevOps Engineer',
];

const LENGTH_OPTIONS = [
  { mins: 5, label: '5 min', desc: '4 questions · Quick warm-up' },
  { mins: 10, label: '10 min', desc: '6 questions · Standard loop' },
  { mins: 20, label: '20 min', desc: '9 questions · Full deep dive' },
];

const DIFFICULTY_OPTIONS = [
  { id: 'junior', label: 'Junior', hint: 'Core concepts & clarity' },
  { id: 'mid', label: 'Mid', hint: 'Trade-offs & debugging' },
  { id: 'senior', label: 'Senior', hint: 'Architecture & ownership' },
];

const FOCUS_OPTIONS = [
  { id: 'balanced', label: 'Balanced Mix' },
  { id: 'project_deep_dive', label: 'Resume Projects' },
  { id: 'technical', label: 'Technical Depth' },
  { id: 'behavioral', label: 'Behavioral STAR' },
];

const CHARACTER_VOICES = {
  female: {
    label: 'Female Interviewer',
    subtitle: 'Female 3D Pixel Portrait',
    image: '/models/interviewer-bust-female.jpg',
    voices: [
      { id: 'en-US-AriaNeural', label: 'Aria (US)', hint: 'Warm & crisp' },
      { id: 'en-GB-SoniaNeural', label: 'Sonia (UK)', hint: 'Clear & poised' },
      { id: 'en-IN-NeerjaNeural', label: 'Neerja (IN)', hint: 'Friendly & calm' },
    ],
  },
  male: {
    label: 'Male Interviewer',
    subtitle: 'Male 3D Pixel Portrait',
    image: '/models/interviewer-bust-male.jpg',
    voices: [
      { id: 'en-US-AndrewNeural', label: 'Andrew (US)', hint: 'Steady & warm' },
      { id: 'en-US-GuyNeural', label: 'Guy (US)', hint: 'Direct & crisp' },
      { id: 'en-GB-RyanNeural', label: 'Ryan (UK)', hint: 'Calm & measured' },
    ],
  },
};

const SAMPLE_RESUME = `Aarav Sharma
Skills: Python, FastAPI, React, PostgreSQL, Docker, REST API, Git
Projects:
PulseBoard | Built a real-time analytics dashboard using React, FastAPI, and PostgreSQL handling 500+ concurrent sessions. Implemented WebSocket updates and Redis query caching to cut dashboard latency by 62%.
DocuBrief | Created a PDF summarization tool with Python and structured JSON extraction, adding retry backoff and clear error handling for scanned files.
Experience:
Software Engineering Intern at CampusLabs — built automated Pytest suites, refactored SQL queries, and partnered with designers to ship responsive UI components.`;

export default function SetupPage({ initialState, onComplete, onStatusChange }) {
  const saved = useRef(initialState || loadSetupDraft());
  const fileInputRef = useRef(null);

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
  const [previewingVoice, setPreviewingVoice] = useState(false);
  const [previewQuestions, setPreviewQuestions] = useState(null);
  const [loadingPreviewQ, setLoadingPreviewQ] = useState(false);
  const [parseError, setParseError] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const hasValidResume = resume.char_count >= 80;
  const canProceed = Boolean(role.trim()) && (!resumeOnly || hasValidResume);

  useEffect(() => {
    if (onStatusChange) onStatusChange('ready');
  }, [onStatusChange]);

  useEffect(() => {
    saveSetupDraft({
      config: {
        role,
        job_description: jobDescription,
        length_minutes: lengthMinutes,
        difficulty,
        focus,
        persona,
        voice,
        resume_only: resumeOnly,
      },
      resume,
    });
  }, [role, jobDescription, lengthMinutes, difficulty, focus, persona, voice, resumeOnly, resume]);

  const switchPersona = (nextPersona) => {
    setPersona(nextPersona);
    const available = CHARACTER_VOICES[nextPersona].voices;
    if (!available.some((v) => v.id === voice)) {
      setVoice(available[0].id);
    }
  };

  const handleFile = async (file) => {
    if (!file) return;
    setParseError('');
    setParsing(true);
    try {
      const profile = await parseResumeFile(file);
      setResume(profile);
      setPasteMode(false);
    } catch (err) {
      setParseError(err.message || 'Could not parse file. Try pasting your full resume instead.');
    } finally {
      setParsing(false);
    }
  };

  const handleParsePaste = async (overrideText = null) => {
    const content = overrideText !== null ? overrideText : pasteText;
    if (content.trim().length < 80) {
      setParseError('Please paste your full resume (at least 80 characters) so questions stay accurate.');
      return;
    }
    setParseError('');
    setParsing(true);
    try {
      const profile = await parseResumeText(content);
      setResume(profile);
    } catch (err) {
      setParseError(err.message || 'Could not parse text.');
    } finally {
      setParsing(false);
    }
  };

  const handlePreviewVoice = async () => {
    setPreviewingVoice(true);
    try {
      await playVoicePreview(
        voice,
        `Hi, I am your ${persona} AI interviewer. Let's walk through your projects calmly.`,
      );
    } catch {
      // silent
    } finally {
      setPreviewingVoice(false);
    }
  };

  const handlePreviewQuestions = async () => {
    if (!canProceed || loadingPreviewQ) return;
    setLoadingPreviewQ(true);
    setParseError('');
    try {
      const res = await startInterview(
        {
          role: role.trim(),
          job_description: jobDescription.trim(),
          length_minutes: Number(lengthMinutes),
          difficulty,
          focus,
          persona,
          voice,
          resume_only: resumeOnly,
        },
        resume,
      );
      setPreviewQuestions(res.questions || []);
    } catch (err) {
      setParseError(err.message || 'Could not generate preview questions.');
    } finally {
      setLoadingPreviewQ(false);
    }
  };

  const handleContinue = (e) => {
    e.preventDefault();
    if (!canProceed) {
      setParseError('Please upload or paste your full resume (or disable Resume-Only mode) before continuing.');
      return;
    }
    onComplete({
      config: {
        role: role.trim(),
        job_description: jobDescription.trim(),
        length_minutes: Number(lengthMinutes),
        difficulty,
        focus,
        persona,
        voice,
        resume_only: resumeOnly,
      },
      resume,
    });
  };

  const activeVoices = CHARACTER_VOICES[persona].voices;

  return (
    <main
      className="min-h-screen px-5 pb-32 pt-24 text-white"
      style={{
        background:
          'radial-gradient(ellipse 65% 45% at 50% 0%, rgba(203,166,232,0.10) 0%, transparent 65%), #000000',
      }}
    >
      <div className="mx-auto max-w-6xl">
        <div className="mb-8">
          <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F]/80 px-2.5 py-1 text-[11px] font-medium text-white">
            <Sparkles size={12} className="text-[#E1F534]" /> Step 1 of 2 · Configure Interview Scope
          </span>
          <h1 className="mt-3 text-[clamp(30px,4vw,44px)] font-normal leading-[1.08] tracking-[-0.03em]">
            <span className="block text-white">Set your role, interviewer & resume.</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#9CA3AF]">
            Complete these three quick steps below, preview the generated prompt sheet if you like, then continue to device & microphone checks.
          </p>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
            {[
              ['1. Define Role & Depth', 'Pick or type a job title, session length, difficulty, and optional JD.'],
              ['2. Pick Interviewer & Voice', 'Choose female or male pixel interviewer and preview 6 Edge neural voices.'],
              ['3. Ground With Resume', 'Upload PDF/DOCX or paste resume text — questions stay strictly factual.'],
            ].map(([title, desc]) => (
              <div
                key={title}
                className="rounded-[12px] border border-white/10 bg-[#161618]/90 px-3.5 py-2.5"
              >
                <div className="text-xs font-medium text-[#E1F534]">{title}</div>
                <div className="mt-0.5 text-[11px] leading-snug text-[#9CA3AF]">{desc}</div>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleContinue} className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          {/* LEFT: Role + Character/Voice */}
          <div className="space-y-6">
            <section className="dark-card space-y-5 p-6">
              <div>
                <label htmlFor="role-input" className="block text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">
                  Target Job Role (select or type custom)
                </label>
                <input
                  id="role-input"
                  type="text"
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Type any custom role, e.g. Cloud Security Intern..."
                  className="mt-2 w-full rounded-[10px] border border-white/10 bg-[#0b0b0e] px-4 py-3 text-[15px] text-white outline-none transition focus:border-[#CBA6E8]"
                />
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {ROLE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setRole(preset)}
                      className={`rounded-[8px] px-2.5 py-1 text-[12px] transition ${
                        role === preset
                          ? 'bg-[#E1F534] font-medium text-[#111114]'
                          : 'bg-[#3A383F]/60 text-white/90 hover:bg-[#3A383F]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">Session Length</p>
                  <div className="mt-2 space-y-2">
                    {LENGTH_OPTIONS.map((opt) => (
                      <button
                        key={opt.mins}
                        type="button"
                        onClick={() => setLengthMinutes(opt.mins)}
                        className={`flex w-full items-center justify-between rounded-[10px] border px-3.5 py-2.5 text-left transition ${
                          lengthMinutes === opt.mins
                            ? 'border-[#E1F534] bg-[#E1F534]/10 text-white'
                            : 'border-white/10 bg-[#0b0b0e] text-[#A8A4B3] hover:border-white/25'
                        }`}
                      >
                        <span className="text-[13px] font-medium text-white">{opt.label}</span>
                        <span className="text-[11px]">{opt.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">Difficulty Level</p>
                  <div className="mt-2 space-y-2">
                    {DIFFICULTY_OPTIONS.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDifficulty(d.id)}
                        className={`flex w-full items-center justify-between rounded-[10px] border px-3.5 py-2.5 text-left transition ${
                          difficulty === d.id
                            ? 'border-[#CBA6E8] bg-[#CBA6E8]/15 text-white'
                            : 'border-white/10 bg-[#0b0b0e] text-[#A8A4B3] hover:border-white/25'
                        }`}
                      >
                        <span className="text-[13px] font-medium text-white">{d.label}</span>
                        <span className="text-[11px]">{d.hint}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <p className="text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">Question Focus</p>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {FOCUS_OPTIONS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFocus(f.id)}
                      className={`rounded-[10px] border px-2.5 py-2 text-center text-[12px] transition ${
                        focus === f.id
                          ? 'border-[#CBA6E8] bg-[#CBA6E8]/15 text-white'
                          : 'border-white/10 bg-[#0b0b0e] text-[#A8A4B3] hover:border-white/25'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="jd-input" className="block text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">
                  Job Description <span className="normal-case">(optional)</span>
                </label>
                <textarea
                  id="jd-input"
                  rows={2}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste target responsibilities or required skills..."
                  className="mt-2 w-full resize-none rounded-[10px] border border-white/10 bg-[#0b0b0e] px-4 py-2.5 text-[13px] text-white outline-none transition focus:border-[#CBA6E8]"
                />
              </div>
            </section>

            {/* Character & Voice Card */}
            <section className="dark-card space-y-4 p-6">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">
                  <UserCheck size={14} className="text-[#CBA6E8]" /> AI Interviewer Character & Voice
                </p>
                <button
                  type="button"
                  onClick={handlePreviewVoice}
                  disabled={previewingVoice}
                  className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F]/80 px-3 py-1 text-[11px] font-medium text-[#E1F534] hover:bg-[#3A383F]"
                >
                  <Volume2 size={12} /> {previewingVoice ? 'Speaking...' : 'Preview Voice'}
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {(['female', 'male']).map((key) => {
                  const item = CHARACTER_VOICES[key];
                  const active = persona === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => switchPersona(key)}
                      className={`flex items-center gap-3 rounded-[12px] border p-3 text-left transition ${
                        active ? 'border-[#E1F534] bg-[#E1F534]/8' : 'border-white/10 bg-[#0b0b0e] hover:border-white/25'
                      }`}
                    >
                      <img
                        src={item.image}
                        alt={item.label}
                        className="h-14 w-14 shrink-0 rounded-[10px] border border-white/10 object-cover"
                      />
                      <div>
                        <p className="text-[14px] font-medium text-white">{item.label}</p>
                        <p className="mt-0.5 text-[11px] text-[#A8A4B3]">{item.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid gap-2 sm:grid-cols-3">
                {activeVoices.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVoice(v.id)}
                    className={`rounded-[10px] border px-3 py-2 text-left transition ${
                      voice === v.id
                        ? 'border-[#CBA6E8] bg-[#CBA6E8]/15 text-white'
                        : 'border-white/10 bg-[#0b0b0e] text-[#A8A4B3] hover:border-white/25'
                    }`}
                  >
                    <p className="text-[12px] font-medium text-white">{v.label}</p>
                    <p className="text-[10px]">{v.hint}</p>
                  </button>
                ))}
              </div>
            </section>
          </div>

          {/* RIGHT: Spacious Full Resume Panel */}
          <div className="flex flex-col gap-5">
            <section className="dark-card flex-1 space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">
                  Your Resume {resumeOnly && <span className="text-[#E1F534]">· Required</span>}
                </p>
                <div className="flex rounded-[8px] bg-[#0b0b0e] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setPasteMode(false)}
                    className={`rounded-[6px] px-2.5 py-1 transition ${
                      !pasteMode ? 'bg-[#3A383F] text-white' : 'text-[#A8A4B3]'
                    }`}
                  >
                    Upload PDF / DOCX
                  </button>
                  <button
                    type="button"
                    onClick={() => setPasteMode(true)}
                    className={`rounded-[6px] px-2.5 py-1 transition ${
                      pasteMode ? 'bg-[#3A383F] text-white' : 'text-[#A8A4B3]'
                    }`}
                  >
                    Paste Full Resume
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
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-[14px] border border-dashed px-4 py-10 text-center transition ${
                    dragOver
                      ? 'border-[#E1F534] bg-[#E1F534]/5'
                      : hasValidResume
                        ? 'border-[#5FD6A8]/50 bg-[#0b0e0d]'
                        : 'border-white/20 bg-[#0b0b0e] hover:border-[#CBA6E8]/70'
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
                    <Loader2 size={24} className="animate-spin text-[#CBA6E8]" />
                  ) : hasValidResume ? (
                    <CheckCircle2 size={24} className="text-[#5FD6A8]" />
                  ) : (
                    <Upload size={24} className="text-[#CBA6E8]" />
                  )}
                  <p className="mt-3 text-[14px] text-white">
                    {parsing
                      ? 'Extracting resume facts...'
                      : hasValidResume
                        ? `Loaded: ${resume.filename}`
                        : 'Drop PDF or DOCX resume here'}
                  </p>
                  <p className="mt-1 text-[12px] text-[#A8A4B3]">
                    Parsed in memory · Never stored on our server
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <textarea
                    rows={11}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder="Paste your complete resume here (summary, skills, projects, work experience, education)..."
                    className="w-full rounded-[10px] border border-white/10 bg-[#0b0b0e] p-3.5 text-[13px] leading-relaxed text-white outline-none focus:border-[#CBA6E8]"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] tabular-nums text-[#A8A4B3]">
                      {pasteText.length} characters (up to 12,000 supported)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleParsePaste()}
                      disabled={parsing}
                      className="inline-flex items-center gap-2 rounded-[8px] bg-[#E1F534] px-4 py-2 text-[12px] font-medium text-[#111114]"
                    >
                      {parsing && <Loader2 size={13} className="animate-spin" />}
                      Save & Extract Facts
                    </button>
                  </div>
                </div>
              )}

              {!hasValidResume && (
                <div className="flex items-center justify-between rounded-[10px] bg-[#0b0b0e] px-3.5 py-2.5 text-[12px]">
                  <span className="text-[#A8A4B3]">Testing quickly without a file?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPasteMode(true);
                      setPasteText(SAMPLE_RESUME);
                      handleParsePaste(SAMPLE_RESUME);
                    }}
                    className="text-[#CBA6E8] hover:underline"
                  >
                    Use sample resume
                  </button>
                </div>
              )}

              {parseError && (
                <div className="flex items-start gap-2 rounded-[10px] border border-rose-400/30 bg-rose-950/30 p-3 text-[12px] text-rose-200">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                  <span>{parseError}</span>
                </div>
              )}

              {resume.warning && (
                <div className="flex items-start gap-2 rounded-[10px] border border-[#F5B942]/35 bg-[#221a0b] p-3 text-[12px] text-[#FDE68A]">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                  <span>{resume.warning}</span>
                </div>
              )}

              {hasValidResume && (
                <div className="space-y-3 rounded-[12px] bg-[#0b0b0e] p-4">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="flex items-center gap-1.5 text-[#5FD6A8]">
                      <CheckCircle2 size={14} /> Verified facts ({resume.char_count} chars)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPasteText('');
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
                      className="text-[11px] text-[#A8A4B3] hover:text-rose-300"
                    >
                      Clear
                    </button>
                  </div>

                  {resume.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {resume.skills.slice(0, 12).map((s) => (
                        <span
                          key={s}
                          className="rounded-[6px] bg-[#CBA6E8]/15 px-2 py-0.5 text-[11px] text-[#E4CCF7]"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  )}

                  {resume.projects.length > 0 && (
                    <ul className="space-y-1">
                      {resume.projects.slice(0, 4).map((p, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-[12px] text-white/90">
                          <FileText size={13} className="mt-0.5 shrink-0 text-[#E1F534]" />
                          <span className="truncate">{p.name}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[10px] bg-[#0b0b0e] px-3.5 py-2.5 text-[12px]">
                <span className="text-[#D4D0DC]">Only ask questions grounded in my resume</span>
                <input
                  type="checkbox"
                  checked={resumeOnly}
                  onChange={(e) => setResumeOnly(e.target.checked)}
                  className="h-4 w-4 accent-[#E1F534]"
                />
              </label>

              {canProceed && (
                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handlePreviewQuestions}
                    disabled={loadingPreviewQ}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-[10px] border border-[#CBA6E8]/35 bg-[#191622] px-4 py-2 text-[12px] font-medium text-[#E4CCF7] transition hover:bg-[#221d30]"
                  >
                    {loadingPreviewQ && <Loader2 size={13} className="animate-spin" />}
                    {previewQuestions ? 'Refresh Question List Preview' : 'Preview Questions From This Resume'}
                  </button>

                  {previewQuestions && (
                    <div className="max-h-56 space-y-2 overflow-y-auto rounded-[12px] bg-[#0b0b0e] p-3.5 text-[12px]">
                      <p className="text-[10px] uppercase tracking-[0.08em] text-[#A8A4B3]">
                        Planned Interview Questions ({previewQuestions.length})
                      </p>
                      {previewQuestions.map((q) => (
                        <div key={q.id} className="rounded-[8px] border border-white/10 bg-[#141318] p-2.5">
                          <div className="flex items-center justify-between gap-2 text-[10px]">
                            <span className="shrink-0 uppercase text-[#CBA6E8]">{q.category.replace('_', ' ')}</span>
                            <span className="truncate text-[#5FD6A8]">{q.source_evidence}</span>
                          </div>
                          <p className="mt-1 text-white/95">{q.text}</p>
                          {Array.isArray(q.expected_keywords) && q.expected_keywords.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {q.expected_keywords.slice(0, 6).map((kw) => (
                                <span
                                  key={kw}
                                  className="rounded bg-white/6 px-1.5 py-0.5 text-[9.5px] text-[#A8A4B3]"
                                >
                                  {kw}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        </form>
      </div>

      {/* Persistent Bottom Sticky Action Bar — Continue is ALWAYS visible! */}
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#08080b]/92 px-5 py-3.5 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="text-[12px] text-[#A8A4B3]">
            <span className="text-white">{role || 'Role'}</span> · {lengthMinutes} min · {difficulty} ·{' '}
            <span className="text-[#CBA6E8]">{persona === 'female' ? 'Female' : 'Male'} interviewer</span> ·{' '}
            {hasValidResume ? (
              <span className="text-[#5FD6A8]">Resume ready</span>
            ) : (
              <span className="text-[#E1F534]">Resume needed</span>
            )}
          </div>
          <button
            type="button"
            disabled={!canProceed}
            onClick={handleContinue}
            className={`inline-flex items-center gap-2 rounded-[10px] px-6 py-2.5 text-[13px] font-medium transition ${
              canProceed
                ? 'bg-[#E1F534] text-[#111114] hover:brightness-95'
                : 'cursor-not-allowed bg-[#1e1e22] text-[#A8A4B3]'
            }`}
          >
            {canProceed ? (
              <>
                Continue to Device Check <ArrowRight size={15} />
              </>
            ) : (
              'Upload or Paste Resume to Continue'
            )}
          </button>
        </div>
      </div>
    </main>
  );
}
