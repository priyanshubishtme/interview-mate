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
import { parseResumeFile, parseResumeText } from '../lib/api';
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
  { mins: 5, label: '5 min', desc: '4 questions' },
  { mins: 10, label: '10 min', desc: '6 questions' },
  { mins: 20, label: '20 min', desc: '9 questions' },
];

const FOCUS_OPTIONS = [
  { id: 'balanced', label: 'Balanced' },
  { id: 'project_deep_dive', label: 'Resume Projects' },
  { id: 'technical', label: 'Technical' },
  { id: 'behavioral', label: 'Behavioral' },
];

const CHARACTER_VOICES = {
  female: {
    label: 'Female Interviewer',
    subtitle: 'Female 3D Particle Character',
    image: '/models/interviewer-bust-female.jpg',
    voices: [
      { id: 'en-US-AriaNeural', label: 'Aria (US) · Warm & crisp' },
      { id: 'en-GB-SoniaNeural', label: 'Sonia (UK) · Clear & structured' },
      { id: 'en-IN-NeerjaNeural', label: 'Neerja (IN) · Friendly & calm' },
    ],
  },
  male: {
    label: 'Male Interviewer',
    subtitle: 'Male 3D Particle Character',
    image: '/models/interviewer-bust-male.jpg',
    voices: [
      { id: 'en-US-AndrewNeural', label: 'Andrew (US) · Steady & warm' },
      { id: 'en-US-GuyNeural', label: 'Guy (US) · Direct & clear' },
      { id: 'en-GB-RyanNeural', label: 'Ryan (UK) · Crisp & measured' },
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
  const [pasteText, setPasteText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [previewingVoice, setPreviewingVoice] = useState(false);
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
      setParseError(err.message || 'Could not parse file. Try pasting your resume text instead.');
    } finally {
      setParsing(false);
    }
  };

  const handleParsePaste = async (overrideText = null) => {
    const content = overrideText !== null ? overrideText : pasteText;
    if (content.trim().length < 40) {
      setParseError('Please paste at least a short resume (skills & projects) so questions are grounded.');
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
      // fallback silently
    } finally {
      setPreviewingVoice(false);
    }
  };

  const handleContinue = (e) => {
    e.preventDefault();
    if (!canProceed) {
      setParseError('Upload or paste your resume first, or disable Resume-Only mode.');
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
      className="min-h-screen px-5 pb-20 pt-24 text-white"
      style={{
        background:
          'radial-gradient(ellipse 65% 45% at 50% 0%, rgba(203,166,232,0.10) 0%, transparent 65%), #000000',
      }}
    >
      <div className="mx-auto max-w-6xl">
        <div className="mb-8">
          <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F]/80 px-2.5 py-1 text-[11px] font-medium text-white">
            <Sparkles size={12} className="text-[#E1F534]" /> Step 1 of 2 · Configure Session
          </span>
          <h1 className="mt-3 text-[clamp(30px,4vw,44px)] font-normal leading-[1.08] tracking-[-0.03em]">
            <span className="block text-white">Configure your mock interview.</span>
            <span className="block text-[#A8A4B3]">Pick role, character & voice, and upload your resume.</span>
          </h1>
        </div>

        <form onSubmit={handleContinue} className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          {/* LEFT: Cleanly separated Role + Character/Voice cards */}
          <div className="space-y-6">
            {/* Block 1: Role & Session Parameters */}
            <section className="dark-card space-y-5 p-6">
              <div>
                <label htmlFor="role-input" className="block text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">
                  1. Target Job Role (pick or type any custom role)
                </label>
                <input
                  id="role-input"
                  type="text"
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Type any role, e.g. Android Developer, Quant Analyst, UX Researcher..."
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
                  <p className="text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">Length</p>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {LENGTH_OPTIONS.map((opt) => (
                      <button
                        key={opt.mins}
                        type="button"
                        onClick={() => setLengthMinutes(opt.mins)}
                        className={`rounded-[10px] border p-2.5 text-left transition ${
                          lengthMinutes === opt.mins
                            ? 'border-[#E1F534] bg-[#E1F534]/10 text-white'
                            : 'border-white/10 bg-[#0b0b0e] text-[#A8A4B3] hover:border-white/25'
                        }`}
                      >
                        <p className="text-[14px] font-medium tabular-nums text-white">{opt.label}</p>
                        <p className="mt-0.5 text-[10px]">{opt.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">Difficulty</p>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {[
                      ['junior', 'Junior'],
                      ['mid', 'Mid'],
                      ['senior', 'Senior'],
                    ].map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setDifficulty(val)}
                        className={`rounded-[10px] border px-3 py-3 text-center text-[13px] transition ${
                          difficulty === val
                            ? 'border-[#CBA6E8] bg-[#CBA6E8]/15 text-white'
                            : 'border-white/10 bg-[#0b0b0e] text-[#A8A4B3] hover:border-white/25'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <p className="text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">Focus</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {FOCUS_OPTIONS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFocus(f.id)}
                      className={`rounded-[8px] border px-3 py-1.5 text-[12px] transition ${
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
                  placeholder="Paste key responsibilities or tech stack from a real job post..."
                  className="mt-2 w-full resize-none rounded-[10px] border border-white/10 bg-[#0b0b0e] px-4 py-2.5 text-[13px] text-white outline-none transition focus:border-[#CBA6E8]"
                />
              </div>
            </section>

            {/* Block 2: Paired Character & Neural Voice */}
            <section className="dark-card space-y-4 p-6">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">
                  <UserCheck size={14} className="text-[#CBA6E8]" /> 2. AI Interviewer Character & Voice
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
                        active
                          ? 'border-[#E1F534] bg-[#E1F534]/8'
                          : 'border-white/10 bg-[#0b0b0e] hover:border-white/25'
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

              <div>
                <p className="text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">
                  Voice Accent & Tone ({persona === 'female' ? 'Female' : 'Male'} · Free `edge-tts`)
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {activeVoices.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVoice(v.id)}
                      className={`rounded-[10px] border px-3 py-2 text-left text-[12px] transition ${
                        voice === v.id
                          ? 'border-[#CBA6E8] bg-[#CBA6E8]/15 text-white'
                          : 'border-white/10 bg-[#0b0b0e] text-[#A8A4B3] hover:border-white/25'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT: Cleanly Separated Resume Upload & Verification Card */}
          <div className="flex flex-col gap-5">
            <section className="dark-card flex-1 space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] uppercase tracking-[0.09em] text-[#A8A4B3]">
                  3. Resume Grounding {resumeOnly && <span className="text-[#E1F534]">· Required</span>}
                </p>
                <div className="flex rounded-[8px] bg-[#0b0b0e] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setPasteMode(false)}
                    className={`rounded-[6px] px-2.5 py-1 transition ${
                      !pasteMode ? 'bg-[#3A383F] text-white' : 'text-[#A8A4B3]'
                    }`}
                  >
                    Upload File
                  </button>
                  <button
                    type="button"
                    onClick={() => setPasteMode(true)}
                    className={`rounded-[6px] px-2.5 py-1 transition ${
                      pasteMode ? 'bg-[#3A383F] text-white' : 'text-[#A8A4B3]'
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
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-[14px] border border-dashed px-4 py-9 text-center transition ${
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
                <div className="space-y-2.5">
                  <textarea
                    rows={7}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder="Paste your resume text (skills, projects, work experience)..."
                    className="w-full rounded-[10px] border border-white/10 bg-[#0b0b0e] p-3 text-[13px] text-white outline-none focus:border-[#CBA6E8]"
                  />
                  <button
                    type="button"
                    onClick={() => handleParsePaste()}
                    disabled={parsing}
                    className="inline-flex items-center gap-2 rounded-[8px] bg-[#E1F534] px-3.5 py-2 text-[12px] font-medium text-[#111114]"
                  >
                    {parsing && <Loader2 size={13} className="animate-spin" />}
                    Extract Resume Facts
                  </button>
                </div>
              )}

              {!hasValidResume && (
                <div className="flex items-center justify-between rounded-[10px] bg-[#0b0b0e] px-3.5 py-2.5 text-[12px]">
                  <span className="text-[#A8A4B3]">Don&apos;t have a PDF handy?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPasteMode(true);
                      setPasteText(SAMPLE_RESUME);
                      handleParsePaste(SAMPLE_RESUME);
                    }}
                    className="text-[#CBA6E8] hover:underline"
                  >
                    Load Sample Resume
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
                      onClick={() =>
                        setResume({
                          filename: null,
                          raw_text: '',
                          char_count: 0,
                          candidate_name: null,
                          skills: [],
                          projects: [],
                          experience_lines: [],
                          warning: null,
                        })
                      }
                      className="text-[11px] text-[#A8A4B3] hover:text-rose-300"
                    >
                      Clear
                    </button>
                  </div>

                  {resume.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {resume.skills.slice(0, 10).map((s) => (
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
                      {resume.projects.slice(0, 3).map((p, idx) => (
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
            </section>

            <button
              type="submit"
              disabled={!canProceed}
              className={`flex w-full items-center justify-center gap-2 rounded-[10px] px-6 py-3.5 text-[14px] font-medium transition ${
                canProceed
                  ? 'bg-[#E1F534] text-[#111114] hover:brightness-95 active:scale-[0.99]'
                  : 'cursor-not-allowed bg-[#1e1e22] text-[#A8A4B3]'
              }`}
            >
              {canProceed ? (
                <>
                  Continue to Device Check <ArrowRight size={16} />
                </>
              ) : (
                'Upload or Paste Resume to Continue'
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
