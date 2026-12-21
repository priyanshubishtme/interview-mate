import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { parseResumeFile, parseResumeText } from '../lib/api';
import { getCoachingMemoryPayload, getTopWeakKeywords, loadProfile } from '../lib/profile';
import { playVoicePreview } from '../lib/speech';
import { loadSetupDraft, saveSetupDraft } from '../lib/storage';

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

export default function SetupPage({ initialState, onComplete, onStatusChange }) {
  const saved = useRef(initialState || loadSetupDraft());
  const fileInputRef = useRef(null);

  const [step, setStep] = useState(1); // 1: Role & Voice | 2: Resume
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

  const hasValidResume = resume.char_count >= 80;
  const canStartCheck = Boolean(role.trim()) && (!resumeOnly || hasValidResume);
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
    saveSetupDraft({ config: currentConfig, resume });
  }, [role, jobDescription, lengthMinutes, difficulty, focus, persona, voice, resumeOnly, resume]);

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
        `Hi, I am your ${persona} AI interviewer. Let's walk through your experience calmly.`,
      );
    } catch {
      // silent
    } finally {
      setPreviewingVoice(false);
    }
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
    if (!canStartCheck) {
      setParseError('Upload or paste your full resume (or uncheck Resume-Only mode) before continuing.');
      return;
    }
    // Live mock runs unspoiled — questions are generated fresh when the call starts!
    onComplete({
      config: currentConfig,
      resume,
      approvedQuestions: null,
    });
  };

  const activeVoices = CHARACTER_VOICES[persona].voices;

  return (
    <main className="flex min-h-screen flex-col justify-between bg-[#09090B] pt-24 text-white">
      <div className="mx-auto w-full max-w-[1040px] flex-1 px-6 pb-12">
        {/* Clean 2-Step Header */}
        <header className="mb-8 flex flex-col gap-6 border-b border-white/10 pb-7 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[12px] text-[#9E9BA8]">Live Mock Interview Setup</p>
            <h1 className="mt-2 text-[clamp(28px,3.6vw,38px)] font-normal leading-[1.12] tracking-[-0.03em] text-white">
              Configure your session
            </h1>
            <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-[#A8A4B3]">
              Choose your role, interviewer voice, and resume. Questions stay hidden until the call begins so practice feels like a real interview.
            </p>
          </div>

          <nav className="flex gap-6 text-[13px]" aria-label="Setup steps">
            {[
              [1, 'Role & Voice', Boolean(role.trim())],
              [2, 'Resume', hasValidResume || !resumeOnly],
            ].map(([num, label, ready]) => {
              const active = step === num;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => setStep(num)}
                  className={`flex items-center gap-2 border-b-2 pb-2 transition ${
                    active
                      ? 'border-[#E1F534] text-white'
                      : 'border-transparent text-[#8F8C99] hover:text-white'
                  }`}
                >
                  <span className="font-mono text-[11px]">0{num}</span>
                  <span>{label}</span>
                  {ready && <CheckCircle2 size={13} className="text-[#5FD6A8]" />}
                </button>
              );
            })}
          </nav>
        </header>

        {parseError && (
          <div className="mb-6 flex items-center gap-2 border-l-2 border-rose-400 bg-rose-950/20 px-4 py-2.5 text-[13px] text-rose-200">
            <AlertTriangle size={15} className="shrink-0" />
            <span>{parseError}</span>
          </div>
        )}

        {memoryPayload && (
          <div className="mb-7 flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-4 text-[12.5px] text-[#C8C5D0]">
            <span className="inline-flex items-center gap-2">
              <Sparkles size={13} className="text-[#CBA6E8]" />
              <span>
                Coaching profile active{memoryPayload.display_name ? ` for ${memoryPayload.display_name}` : ''}
                {memoryPayload.goals ? ` — goal: ${memoryPayload.goals}` : ''}
                {weakMemTags.length > 0 ? ` · reviewing: ${weakMemTags.map((t) => t.keyword).join(', ')}` : ''}
              </span>
            </span>
            <span className="text-[11.5px] text-[#8F8C99]">Editable in Research</span>
          </div>
        )}

        {/* ================= STEP 1: ROLE & INTERVIEWER ================= */}
        {step === 1 && (
          <div className="grid gap-10 lg:grid-cols-[1.18fr_0.82fr]">
            <section className="space-y-7">
              <div>
                <label htmlFor="role-input" className="block text-[12px] text-[#9E9BA8]">
                  Target job role (select or type custom)
                </label>
                <input
                  id="role-input"
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="e.g. Frontend Developer, Data Analyst, Cloud Security Intern..."
                  className="mt-1.5 w-full border-b border-white/20 bg-transparent py-2.5 text-[17px] text-white outline-none transition focus:border-[#E1F534]"
                />
                <div className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1.5 text-[12px] text-[#9E9BA8]">
                  {ROLE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setRole(preset)}
                      className={`transition hover:text-white ${
                        role === preset ? 'text-[#E1F534] underline underline-offset-4' : ''
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-7 sm:grid-cols-2">
                <div>
                  <p className="text-[12px] text-[#9E9BA8]">Session length</p>
                  <div className="mt-2 divide-y divide-white/10 border-y border-white/10">
                    {LENGTH_OPTIONS.map((opt) => (
                      <button
                        key={opt.mins}
                        type="button"
                        onClick={() => setLengthMinutes(opt.mins)}
                        className={`flex w-full items-center justify-between py-3 text-left transition ${
                          lengthMinutes === opt.mins ? 'text-white' : 'text-[#9E9BA8] hover:text-white'
                        }`}
                      >
                        <span>
                          <span className={`text-[14px] ${lengthMinutes === opt.mins ? 'text-[#E1F534]' : ''}`}>
                            {opt.label}
                          </span>
                          <span className="ml-2 text-[12px] text-[#8F8C99]">{opt.desc}</span>
                        </span>
                        <span className="font-mono text-[11.5px]">{opt.qs}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[12px] text-[#9E9BA8]">Difficulty</p>
                  <div className="mt-2 divide-y divide-white/10 border-y border-white/10">
                    {DIFFICULTY_OPTIONS.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDifficulty(d.id)}
                        className={`flex w-full items-center justify-between py-3 text-left transition ${
                          difficulty === d.id ? 'text-white' : 'text-[#9E9BA8] hover:text-white'
                        }`}
                      >
                        <span className={`text-[14px] ${difficulty === d.id ? 'text-[#E1F534]' : ''}`}>
                          {d.label}
                        </span>
                        <span className="text-[12px] text-[#8F8C99]">{d.hint}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <p className="text-[12px] text-[#9E9BA8]">Question focus</p>
                <div className="mt-2 grid gap-x-6 divide-y divide-white/10 border-y border-white/10 sm:grid-cols-2 sm:divide-y-0">
                  {FOCUS_OPTIONS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFocus(f.id)}
                      className="border-b border-white/10 py-3 text-left transition last:border-b-0 sm:[&:nth-last-child(-n+2)]:border-b-0"
                    >
                      <p className={`text-[14px] ${focus === f.id ? 'text-[#E1F534]' : 'text-white'}`}>
                        {focus === f.id ? '● ' : ''}
                        {f.label}
                      </p>
                      <p className="text-[12px] text-[#8F8C99]">{f.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="jd-input" className="block text-[12px] text-[#9E9BA8]">
                  Job description <span className="text-[#6E6B78]">(optional — sharpens relevance grading)</span>
                </label>
                <textarea
                  id="jd-input"
                  rows={3}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste target responsibilities, tools, or requirements..."
                  className="mt-2 w-full resize-none rounded-[8px] border border-white/12 bg-white/[0.02] p-3.5 text-[13.5px] text-white outline-none transition focus:border-white/35"
                />
              </div>
            </section>

            <section className="space-y-6 lg:border-l lg:border-white/10 lg:pl-8">
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-[12px] text-[#9E9BA8]">
                  <UserCheck size={14} /> Interviewer &amp; voice
                </p>
                <button
                  type="button"
                  onClick={handlePreviewVoice}
                  disabled={previewingVoice}
                  className="inline-flex items-center gap-1.5 text-[12px] text-[#E1F534] hover:underline"
                >
                  <Volume2 size={13} /> {previewingVoice ? 'Playing...' : 'Test voice'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {['female', 'male'].map((key) => {
                  const item = CHARACTER_VOICES[key];
                  const active = persona === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => switchPersona(key)}
                      className={`group rounded-[10px] border p-3 text-left transition ${
                        active ? 'border-[#E1F534] bg-white/[0.03]' : 'border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="aspect-square w-full overflow-hidden rounded-[6px] bg-black">
                        <img
                          src={item.image}
                          alt={item.label}
                          className="h-full w-full object-cover opacity-90 transition group-hover:opacity-100"
                        />
                      </div>
                      <p className="mt-2.5 text-[13px] font-medium text-white">{item.label}</p>
                      <p className="text-[11px] text-[#8F8C99]">{item.subtitle}</p>
                    </button>
                  );
                })}
              </div>

              <div>
                <p className="mb-2 text-[12px] text-[#9E9BA8]">Neural voice (free Edge TTS)</p>
                <div className="divide-y divide-white/10 border-y border-white/10">
                  {activeVoices.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVoice(v.id)}
                      className="flex w-full items-center justify-between py-2.5 text-left text-[13px] transition hover:text-white"
                    >
                      <span className={voice === v.id ? 'text-[#E1F534]' : 'text-white'}>{v.label}</span>
                      <span className="text-[11.5px] text-[#8F8C99]">{v.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ================= STEP 2: RESUME UPLOAD & X-RAY ================= */}
        {step === 2 && (
          <div className="grid gap-10 lg:grid-cols-[1.08fr_0.92fr]">
            <section className="space-y-6">
              <div className="flex items-center justify-between gap-3">
                <div className="flex gap-5 border-b border-white/10 text-[13px]">
                  <button
                    type="button"
                    onClick={() => setPasteMode(false)}
                    className={`pb-2 transition ${!pasteMode ? 'border-b-2 border-[#E1F534] text-white' : 'text-[#8F8C99] hover:text-white'}`}
                  >
                    Upload file
                  </button>
                  <button
                    type="button"
                    onClick={() => setPasteMode(true)}
                    className={`pb-2 transition ${pasteMode ? 'border-b-2 border-[#E1F534] text-white' : 'text-[#8F8C99] hover:text-white'}`}
                  >
                    Paste text
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPasteMode(true);
                    setPasteText(SAMPLE_RESUME);
                    handleParsePaste(SAMPLE_RESUME);
                  }}
                  className="text-[12.5px] text-[#C8B4DC] underline decoration-[#C8B4DC]/30 underline-offset-4 hover:text-white"
                >
                  Use sample resume
                </button>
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
                  className={`flex min-h-[210px] cursor-pointer flex-col items-center justify-center rounded-[10px] border border-dashed p-8 text-center transition ${
                    dragOver ? 'border-[#E1F534] bg-[#E1F534]/5' : 'border-white/20 bg-white/[0.02] hover:border-white/35'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt"
                    className="hidden"
                    onChange={(e) => handleFile(e.target.files?.[0])}
                  />
                  {parsing ? (
                    <Loader2 size={24} className="animate-spin text-[#E1F534]" />
                  ) : (
                    <Upload size={22} className="text-[#9E9BA8]" />
                  )}
                  <p className="mt-3 text-[15px] text-white">
                    {parsing
                      ? 'Extracting facts from resume...'
                      : hasValidResume
                        ? `Loaded: ${resume.filename || 'Pasted Resume'}`
                        : 'Drop PDF, DOCX, or TXT here (or click to browse)'}
                  </p>
                  <p className="mt-1 text-[12px] text-[#8F8C99]">
                    Parsed locally by your FastAPI server. Never stored or sent to third-party storage.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <textarea
                    rows={8}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder="Paste your complete resume (summary, skills, projects, experience)..."
                    className="w-full rounded-[8px] border border-white/15 bg-white/[0.025] p-4 text-[13.5px] leading-[1.6] text-white outline-none focus:border-white/35"
                  />
                  <div className="flex items-center justify-between text-[12px] text-[#8F8C99]">
                    <span>{pasteText.length} / 12,000 characters</span>
                    <button
                      type="button"
                      onClick={() => handleParsePaste()}
                      disabled={parsing}
                      className="inline-flex items-center gap-2 rounded-[8px] bg-[#E1F534] px-4 py-2 text-[12.5px] font-medium text-[#111114]"
                    >
                      {parsing && <Loader2 size={13} className="animate-spin" />}
                      Extract Resume Facts
                    </button>
                  </div>
                </div>
              )}

              <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-white/10 pt-5 text-[13px]">
                <div>
                  <p className="text-white">Strict resume-only grounding</p>
                  <p className="text-[12px] text-[#8F8C99]">Prevents inventing projects or companies not on your resume.</p>
                </div>
                <input
                  type="checkbox"
                  checked={resumeOnly}
                  onChange={(e) => setResumeOnly(e.target.checked)}
                  className="h-4 w-4 accent-[#E1F534]"
                />
              </label>

              {/* Link out to the separate Question Prep window! */}
              <div className="border-t border-white/10 pt-5 text-[13px] leading-relaxed text-[#A8A5B2]">
                <p>
                  Want to read practice questions before sitting the live call?{' '}
                  <button
                    type="button"
                    onClick={() => window.open(`${window.location.pathname}?view=questions`, '_blank', 'noopener,noreferrer')}
                    className="inline-flex items-center gap-1 text-white underline decoration-white/35 underline-offset-4 hover:text-[#E1F534]"
                  >
                    Open Question Prep in a separate window <ExternalLink size={12} />
                  </button>
                </p>
              </div>
            </section>

            {/* Right: Clean Editorial Fact Summary */}
            <section className="space-y-5 lg:border-l lg:border-white/10 lg:pl-8">
              <div className="flex items-center justify-between">
                <p className="inline-flex items-center gap-1.5 text-[12px] text-[#9E9BA8]">
                  <ShieldCheck size={14} className="text-[#5FD6A8]" /> Extracted facts used in your interview
                </p>
                {hasValidResume && (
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
                    className="text-[11.5px] text-[#8F8C99] hover:text-rose-300"
                  >
                    Clear
                  </button>
                )}
              </div>

              {resume.warning && (
                <div className="border-l-2 border-amber-400 bg-amber-950/20 px-3.5 py-2.5 text-[12px] text-amber-200">
                  {resume.warning}
                </div>
              )}

              {!hasValidResume ? (
                <p className="py-6 text-[13.5px] leading-[1.68] text-[#8F8C99]">
                  Upload or paste your resume to confirm the candidate name, skills, and projects the interviewer will reference. Actual questions stay hidden until the call begins.
                </p>
              ) : (
                <div className="space-y-5 text-[13.5px]">
                  <div className="flex gap-8 border-b border-white/10 pb-4">
                    <div>
                      <p className="text-[11px] text-[#8F8C99]">Candidate</p>
                      <p className="mt-0.5 text-[15px] text-white">{resume.candidate_name || 'Not specified'}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#8F8C99]">Length</p>
                      <p className="mt-0.5 tabular-nums text-[15px] text-[#5FD6A8]">{resume.char_count} chars</p>
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] text-[#8F8C99]">Skills detected ({resume.skills.length})</p>
                    <p className="mt-1.5 leading-[1.68] text-[#D4D0DC]">
                      {resume.skills.length > 0 ? resume.skills.join(', ') : 'No listed tech skills detected.'}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] text-[#8F8C99]">Projects found ({resume.projects.length})</p>
                    {resume.projects.length === 0 ? (
                      <p className="mt-1.5 text-[#8F8C99]">
                        No distinct project headers found — questions will use your skills and target role.
                      </p>
                    ) : (
                      <ul className="mt-2 divide-y divide-white/8">
                        {resume.projects.map((p, i) => (
                          <li key={i} className="py-2.5">
                            <p className="inline-flex items-center gap-1.5 font-medium text-white">
                              <FileText size={13} className="text-[#E1F534]" /> {p.name}
                            </p>
                            <p className="mt-0.5 text-[12.5px] leading-relaxed text-[#9E9BA8]">{p.summary}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Clean Solid Bottom Action Bar */}
      <div className="sticky bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#09090B]/95 px-6 py-3.5 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1040px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-[12.5px] text-[#9E9BA8]">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1 text-white hover:underline"
              >
                <ArrowLeft size={14} /> Back
              </button>
            )}
            <span>
              <span className="text-white">{role || 'Role'}</span> · {lengthMinutes}m · {difficulty} · {focus.replace('_', ' ')}
            </span>
          </div>

          <button
            type="button"
            disabled={step === 2 && !canStartCheck}
            onClick={handleContinueBar}
            className="inline-flex items-center gap-2 rounded-[8px] bg-[#E1F534] px-5 py-2.5 text-[13px] font-medium text-[#111114] transition hover:brightness-95 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#8F8C99]"
          >
            {step === 1 ? 'Next: Resume' : 'Continue to Device Check'}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </main>
  );
}
