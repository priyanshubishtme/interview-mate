import { RolePicker, BankPicker } from '../components/InterviewTarget';
import { checkResume } from '../lib/resumeCheck';
import Modal from '../components/Modal';
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { getActiveUserKeyProviders, parseResumeFile, parseResumeText } from '../lib/api';
import { getCoachingMemoryPayload, getTopWeakKeywords, loadProfile } from '../lib/profile';
import { playVoicePreview } from '../lib/speech';
import { loadSetupDraft, saveSetupDraft } from '../lib/storage';

const LENGTH_OPTIONS = [
  { mins: 5, label: '5 min', qs: '4 questions', desc: 'Quick warm-up' },
  { mins: 10, label: '10 min', qs: '6 questions', desc: 'Standard loop' },
  { mins: 20, label: '20 min', qs: '9 questions', desc: 'Deep dive' },
  { mins: 30, label: '30 min', qs: '12 questions', desc: 'Full practice' },
  { mins: 40, label: '40 min', qs: '15 questions', desc: 'Extended session' },
];

const DIFFICULTY_OPTIONS = [
  { id: 'junior', label: 'Junior', hint: 'Core concepts' },
  { id: 'mid', label: 'Mid', hint: 'Trade-offs & debug' },
  { id: 'senior', label: 'Senior', hint: 'Architecture' },
];

const FOCUS_OPTIONS = [
  { id: 'hr', label: 'HR interview', desc: 'Motivation, feedback and growth' },
  { id: 'communication', label: 'Communication', desc: 'Explain decisions and handle objections' },
  { id: 'balanced', label: 'Balanced Mix', desc: 'Intro + project + tech + STAR' },
  { id: 'project_deep_dive', label: 'Resume Projects', desc: 'Deep dive on your builds' },
  { id: 'technical', label: 'Technical Depth', desc: 'Debugging & system design' },
  { id: 'behavioral', label: 'Behavioral STAR', desc: 'Ownership & teamwork' },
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

export default function SetupPage({
  section,
  initialState,
  onComplete,
  onNavigate,
  onStatusChange,
}) {
  const saved = useRef(loadSetupDraft() || initialState);
  const fileInputRef = useRef(null);

  const [recognitionLanguage, setRecognitionLanguage] = useState(
    initialState?.recognitionLanguage || 'en-IN',
  );
  const [rules, setRules] = useState(false);
  const screens = ['role', 'format', 'voice', 'resume'];
  const step = Math.max(1, screens.indexOf(section) + 1);
  const setStep = (num) => onNavigate('setup', screens[num - 1]);
  useEffect(() => {
    setRules(false);
  }, [step]);
  const [role, setRole] = useState(saved.current?.config?.role || 'Full-Stack Engineer');
  const [skill, setSkill] = useState(saved.current?.config?.skill || '');
  const [company, setCompany] = useState(saved.current?.config?.company || '');
  const [jobDescription, setJobDescription] = useState(
    saved.current?.config?.job_description || '',
  );
  const [lengthMinutes, setLengthMinutes] = useState(saved.current?.config?.length_minutes || 10);
  const [difficulty, setDifficulty] = useState(saved.current?.config?.difficulty || 'mid');
  const [followups, setFollowups] = useState(saved.current?.config?.followups ?? true);
  const [focus, setFocus] = useState(saved.current?.config?.focus || 'balanced');
  const [persona, setPersona] = useState(saved.current?.config?.persona || 'female');
  const [voice, setVoice] = useState(
    saved.current?.config?.voice ||
      CHARACTER_VOICES[saved.current?.config?.persona || 'female'].voices[0].id,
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
  const [failedUpload, setFailedUpload] = useState(Boolean(saved.current?.failedUpload));
  const [parseError, setParseError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [previewingVoice, setPreviewingVoice] = useState(false);

  const pendingText = pasteText.trim() !== (resume.raw_text || '').trim();
  const hasValidResume = !failedUpload && !pendingText && resume.char_count >= 80;
  const atsScore = hasValidResume
    ? checkResume(resume.raw_text, jobDescription, saved.current?.atsTerms)?.score
    : null;
  const canStartCheck =
    Boolean(role.trim()) && !failedUpload && !pendingText && (!resumeOnly || hasValidResume);
  const memoryPayload = getCoachingMemoryPayload();
  const weakMemTags = getTopWeakKeywords(loadProfile(), 4);
  const myKeyProviders = getActiveUserKeyProviders();

  const currentConfig = {
    role: role.trim(),
    company,
    skill,
    job_description: jobDescription.trim(),
    length_minutes: Number(lengthMinutes),
    difficulty,
    focus,
    followups,
    persona,
    voice,
    resume_only: resumeOnly,
    coaching_memory: memoryPayload,
  };

  useEffect(() => {
    onStatusChange?.('ready');
  }, [onStatusChange]);

  useEffect(() => {
    saveSetupDraft({
      config: currentConfig,
      resume,
      failedUpload,
      atsTerms: saved.current?.atsTerms,
    });
  }, [
    role,
    company,
    skill,
    jobDescription,
    lengthMinutes,
    difficulty,
    focus,
    followups,
    persona,
    voice,
    resumeOnly,
    failedUpload,
    resume,
  ]);

  const switchPersona = (nextPersona) => {
    setPersona(nextPersona);
    const available = CHARACTER_VOICES[nextPersona].voices;
    if (!available.some((v) => v.id === voice)) setVoice(available[0].id);
  };

  const handleFile = async (file) => {
    if (!file || parsing) return;
    setParseError('');
    setParsing(true);
    try {
      const profile = await parseResumeFile(file);
      setFailedUpload(false);
      setResume(profile);
      setPasteText(profile.raw_text || '');
      setPasteMode(false);
    } catch (err) {
      setFailedUpload(true);
      setParseError(err.message || 'Could not parse file. Try pasting your full resume instead.');
    } finally {
      setParsing(false);
    }
  };

  const handleParsePaste = async (overrideText = null) => {
    const content = overrideText !== null ? overrideText : pasteText;
    if (content.trim().length < 80) {
      setParseError(
        'Please paste at least 80 characters of resume text so questions stay accurate.',
      );
      return;
    }
    setParseError('');
    setParsing(true);
    try {
      const profile = await parseResumeText(content);
      setFailedUpload(false);
      setResume(profile);
      setPasteText(profile.raw_text || '');
    } catch (err) {
      setParseError(err.message || 'Could not parse text.');
    } finally {
      setParsing(false);
    }
  };

  const handlePreviewVoice = async () => {
    setPreviewingVoice(true);
    try {
      await playVoicePreview(voice, `Welcome. Which project best shows how you solve problems?`);
    } catch {
      // silent
    } finally {
      setPreviewingVoice(false);
    }
  };

  const handleContinueBar = () => {
    if (step < 4) {
      if (!role.trim()) {
        setParseError('Enter or select a target job role first.');
        return;
      }
      setParseError('');
      setStep(step + 1);
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    if (!canStartCheck) {
      setParseError(
        'Upload or paste your full resume (or turn off Resume-Only mode) before continuing.',
      );
      return;
    }
    setRules(true);
  };
  const acceptRules = () =>
    onComplete({
      config: currentConfig,
      resume,
      atsTerms: saved.current?.atsTerms,
      recognitionLanguage,
      approvedQuestions: null,
    });

  const activeVoices = CHARACTER_VOICES[persona].voices;

  return (
    <main className="qt-page setup-shell pt-6">
      <div className="film-grain pointer-events-none fixed inset-0" />
      <div className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-6">
        {/* Studio Header + Tactile 2-Step Button Stepper */}
        <header className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="qt-caption">Interview setup · {step} of 4</p>
            <h1 className="qt-display mt-2">
              {
                [
                  'Choose your role',
                  'Set the format',
                  'Choose your interviewer',
                  'Add your resume',
                ][step - 1]
              }
            </h1>
          </div>
          <nav
            className="setup-step-strip grid grid-cols-4 gap-2 shrink-0"
            aria-label="Setup steps"
          >
            {[
              [1, 'Role', Boolean(role.trim())],
              [2, 'Format', true],
              [3, 'Voice', Boolean(voice)],
              [4, 'Resume', hasValidResume || !resumeOnly],
            ].map(([num, label, ready]) => {
              const active = step === num;
              return (
                <button
                  key={num}
                  aria-current={active ? 'step' : undefined}
                  type="button"
                  disabled={parsing || previewingVoice || num > step || (num > 1 && !role.trim())}
                  onClick={() => setStep(num)}
                  className={`flex min-h-[58px] flex-col justify-between rounded-[14px] border px-1 sm:px-3 py-2.5 text-left transition ${
                    active
                      ? 'border-[var(--interactive)] bg-[var(--interactive)]/12 shadow-[0_0_0_1px_rgba(225,245,52,0.18)]'
                      : 'border-white/12 bg-[#14131B] hover:border-white/25 hover:bg-[#1a1824]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[0.7rem] font-mono">
                    <span
                      className={active ? 'text-[var(--interactive)]' : 'text-[var(--text-muted)]'}
                    >
                      0{num}
                    </span>
                    {ready && num < step && (
                      <CheckCircle2
                        size={13}
                        className="text-[var(--status-success)]"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <span className="text-xs sm:text-sm font-medium text-white">{label}</span>
                </button>
              );
            })}
          </nav>
        </header>

        {parseError && (
          <div
            role="alert"
            className="mb-6 flex items-center gap-2 rounded-[12px] border border-[var(--status-danger)]/35 bg-rose-950/30 px-4 py-3 text-[0.95rem] text-rose-200"
          >
            <AlertTriangle size={16} className="shrink-0" aria-hidden="true" />
            <span>{parseError}</span>
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-6 mx-auto max-w-6xl w-full">
            <section className="qt-panel space-y-6 p-6 sm:p-7">
              <div>
                <RolePicker {...{ role, setRole }} />
              </div>
              <div>
                <BankPicker {...{ company, setCompany, skill, setSkill }} />
                <label htmlFor="jd-input" className="qt-caption block">
                  Job description <span className="normal-case">(optional)</span>
                </label>
                <textarea
                  id="jd-input"
                  rows={3}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste target responsibilities, tools, or requirements..."
                  className="qt-input mt-2 min-h-32 resize-y"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#10111b] p-4 text-[0.875rem]">
                <span className="inline-flex flex-wrap items-center gap-2 text-white">
                  <Sparkles size={14} className="text-[var(--data-secondary)]" aria-hidden="true" />
                  {memoryPayload ? (
                    <>
                      Profile active
                      {memoryPayload.display_name ? ` for ${memoryPayload.display_name}` : ''}
                      {memoryPayload.goals ? ` — ${memoryPayload.goals}` : ''}
                      {weakMemTags.length > 0
                        ? ` · reviewing: ${weakMemTags.map((t) => t.keyword).join(', ')}`
                        : ''}
                    </>
                  ) : (
                    'Feedback appears after the interview.'
                  )}
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate?.('research', 'api-keys')}
                    className={`rounded-md border px-2.5 py-0.5 text-[11.5px] transition ${
                      myKeyProviders.length > 0
                        ? 'border-[#5FD6A8]/40 bg-[#5FD6A8]/12 text-[#5FD6A8]'
                        : 'border-amber-400/35 bg-amber-500/10 text-amber-200 hover:border-[#E1F534]'
                    }`}
                  >
                    {myKeyProviders.length > 0
                      ? `Using your key (${myKeyProviders[0]})`
                      : 'Add your API key →'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate?.('profile')}
                    className="qt-caption underline underline-offset-4 hover:text-white"
                  >
                    Edit Profile
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
        {step === 2 && (
          <section className="qt-panel space-y-6 p-5 mx-auto max-w-6xl">
            {' '}
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <p className="qt-caption mb-2.5 uppercase tracking-[0.1em]">Session Length</p>
                <div className="space-y-2">
                  {LENGTH_OPTIONS.map((opt) => (
                    <button
                      key={opt.mins}
                      type="button"
                      onClick={() => setLengthMinutes(opt.mins)}
                      className={`flex min-h-[52px] w-full items-center justify-between rounded-[12px] border px-4 py-2.5 text-left transition ${
                        lengthMinutes === opt.mins
                          ? 'border-[var(--interactive)] bg-[var(--interactive)]/12 text-white'
                          : 'border-white/10 bg-[#0d0c12] text-[#D2CFDC] hover:border-white/25 hover:bg-[#16141e]'
                      }`}
                    >
                      <span>
                        <span className="text-[0.95rem] font-medium text-white">{opt.label}</span>
                        <span className="ml-2 text-[0.8rem] text-[var(--text-muted)]">
                          {opt.desc}
                        </span>
                      </span>
                      <span className="rounded-md bg-white/8 px-2 py-0.5 font-mono text-[0.75rem] text-[var(--interactive)]">
                        {opt.qs}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="qt-caption mb-2.5 uppercase tracking-[0.1em]">Difficulty Level</p>
                <div className="space-y-2">
                  {DIFFICULTY_OPTIONS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDifficulty(d.id)}
                      className={`flex min-h-[52px] w-full items-center justify-between rounded-[12px] border px-4 py-2.5 text-left transition ${
                        difficulty === d.id
                          ? 'border-[var(--data-secondary)] bg-[var(--data-secondary)]/15 text-white'
                          : 'border-white/10 bg-[#0d0c12] text-[#D2CFDC] hover:border-white/25 hover:bg-[#16141e]'
                      }`}
                    >
                      <span className="text-[0.95rem] font-medium text-white">{d.label}</span>
                      <span className="text-[0.8rem] text-[var(--text-muted)]">{d.hint}</span>
                    </button>
                  ))}
                </div>
                <label className="block mt-5 bg-white/5 p-4 rounded-xl text-sm">
                  <input
                    type="checkbox"
                    checked={followups}
                    onChange={(e) => setFollowups(e.target.checked)}
                  />{' '}
                  Allow follow-up questions
                  <span className="qt-caption block mt-2">
                    {LENGTH_OPTIONS.find((o) => o.mins === lengthMinutes)?.qs} planned.{' '}
                    {followups
                      ? 'Up to one extra question per eligible answer, within your timer.'
                      : 'The interviewer moves straight to the next question.'}
                  </span>
                </label>
              </div>
            </div>
            <div>
              <p className="qt-caption mb-2.5 uppercase tracking-[0.1em]">Question focus</p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {FOCUS_OPTIONS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFocus(f.id)}
                    className={`min-h-[60px] rounded-[12px] border px-4 py-3 text-left transition ${
                      focus === f.id
                        ? 'border-[var(--status-success)] bg-[var(--status-success)]/12'
                        : 'border-white/10 bg-[#0d0c12] hover:border-white/25 hover:bg-[#16141e]'
                    }`}
                  >
                    <p className="text-[0.95rem] font-medium text-white">{f.label}</p>
                    <p className="qt-caption mt-0.5">{f.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}
        {step === 3 && (
          <div className="mx-auto w-full max-w-6xl">
            <section className="qt-panel voice-grid">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="qt-caption inline-flex items-center gap-1.5 uppercase tracking-[0.1em]">
                    <UserCheck
                      size={14}
                      className="text-[var(--data-secondary)]"
                      aria-hidden="true"
                    />
                    Interviewer &amp; Voice
                  </p>
                  <button
                    type="button"
                    onClick={handlePreviewVoice}
                    disabled={previewingVoice}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border border-[var(--interactive)]/40 bg-[var(--interactive)]/12 px-3 text-[0.8rem] font-medium text-[var(--interactive)] transition hover:bg-[var(--interactive)]/20 disabled:opacity-50"
                  >
                    <Volume2 size={14} aria-hidden="true" />
                    {previewingVoice ? 'Playing...' : 'Preview Voice'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  {['female', 'male'].map((key) => {
                    const item = CHARACTER_VOICES[key];
                    const active = persona === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => switchPersona(key)}
                        className={`flex flex-col items-center gap-2.5 rounded-[14px] border p-3 text-center transition ${
                          active
                            ? 'border-[var(--interactive)] bg-[var(--interactive)]/10'
                            : 'border-white/10 bg-[#0d0c12] hover:border-white/25'
                        }`}
                      >
                        <div className="aspect-square w-full max-w-[255px] mx-auto overflow-hidden rounded-[10px] bg-black">
                          <img
                            src={item.image}
                            alt={item.label}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div>
                          <p className="text-[0.9rem] font-medium text-white">{item.label}</p>
                          <p className="qt-caption">{item.subtitle}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-5">
                <div>
                  <p className="qt-caption mb-2.5 uppercase tracking-[0.1em]">Interviewer voice</p>
                  <div className="space-y-2">
                    {activeVoices.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setVoice(v.id)}
                        className={`flex min-h-[48px] w-full items-center justify-between rounded-[11px] border px-4 py-2 text-left transition ${
                          voice === v.id
                            ? 'border-[var(--data-secondary)] bg-[var(--data-secondary)]/15 text-white'
                            : 'border-white/10 bg-[#0d0c12] text-[#D2CFDC] hover:border-white/25 hover:bg-[#16141e]'
                        }`}
                      >
                        <span className="text-[0.9rem] font-medium text-white">{v.label}</span>
                        <span className="qt-caption">{v.hint}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <label className="block text-sm">
                  My speaking language
                  <select
                    className="qt-input mt-2"
                    value={recognitionLanguage}
                    onChange={(e) => setRecognitionLanguage(e.target.value)}
                  >
                    <option value="en-IN">English (India)</option>
                    <option value="en-US">English (US)</option>
                    <option value="en-GB">English (UK)</option>
                  </select>
                </label>
                <p className="qt-caption">
                  With live captions, say “repeat question” before answering or “finish answer” as a
                  separate phrase after a pause.
                </p>
              </div>
            </section>
          </div>
        )}

        {/* ================= STEP 2: RESUME UPLOAD & X-RAY ================= */}
        {step === 4 && (
          <div className="grid gap-6 lg:grid-cols-[1.08fr_0.92fr]">
            <section className="qt-panel space-y-5 p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-[10px] border border-white/10 bg-[#0d0c12] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPasteMode(false);
                      setPasteText(resume.raw_text || '');
                    }}
                    className={`min-h-[38px] rounded-[8px] px-4 text-[0.875rem] font-medium transition ${
                      !pasteMode
                        ? 'bg-[var(--interactive)] text-[#111114]'
                        : 'text-[var(--text-secondary)] hover:text-white'
                    }`}
                  >
                    Upload file
                  </button>
                  <button
                    type="button"
                    onClick={() => setPasteMode(true)}
                    className={`min-h-[38px] rounded-[8px] px-4 text-[0.875rem] font-medium transition ${
                      pasteMode
                        ? 'bg-[var(--interactive)] text-[#111114]'
                        : 'text-[var(--text-secondary)] hover:text-white'
                    }`}
                  >
                    Paste Text
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPasteMode(true);
                    setPasteText(SAMPLE_RESUME);
                    handleParsePaste(SAMPLE_RESUME);
                  }}
                  disabled={parsing}
                  className="qt-btn-secondary min-h-[40px] border-[var(--data-secondary)]/40 text-[var(--data-secondary)]"
                >
                  Use Sample Resume
                </button>
              </div>

              {failedUpload && (
                <div className="rounded-xl bg-amber-400/10 p-4 text-sm text-amber-100">
                  <p>Upload failed. Choose another file or paste your resume to continue.</p>
                  {resume.raw_text && (
                    <button
                      type="button"
                      className="qt-btn-secondary mt-3"
                      disabled={parsing}
                      onClick={() => {
                        setFailedUpload(false);
                        setParseError('');
                        setPasteText(resume.raw_text);
                      }}
                    >
                      Keep previous resume ·{' '}
                      {resume.filename || resume.candidate_name || 'Pasted text'}
                    </button>
                  )}
                  {!resume.raw_text && !resumeOnly && (
                    <button
                      type="button"
                      className="qt-btn-secondary mt-3"
                      disabled={parsing}
                      onClick={() => {
                        setFailedUpload(false);
                        setParseError('');
                        setPasteText('');
                      }}
                    >
                      Continue without a resume
                    </button>
                  )}
                </div>
              )}
              {!pasteMode ? (
                <div
                  role="button"
                  tabIndex={0}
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
                  onKeyDown={(e) =>
                    (e.key === 'Enter' || e.key === ' ') && fileInputRef.current?.click()
                  }
                  className={`flex min-h-[220px] cursor-pointer flex-col items-center justify-center rounded-[14px] border-2 border-dashed p-8 text-center transition ${
                    dragOver
                      ? 'border-[var(--interactive)] bg-[var(--interactive)]/8'
                      : 'border-white/20 bg-[#0d0c12] hover:border-white/35'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt"
                    className="hidden"
                    disabled={parsing}
                    onChange={(e) => {
                      handleFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  {parsing ? (
                    <Loader2 size={26} className="animate-spin text-[var(--interactive)]" />
                  ) : (
                    <Upload size={24} className="text-[var(--data-secondary)]" aria-hidden="true" />
                  )}
                  <p className="mt-3 text-[1rem] font-medium text-white">
                    {parsing
                      ? 'Extracting facts from resume...'
                      : hasValidResume
                        ? `Loaded: ${resume.filename || 'Pasted Resume'}`
                        : 'Drop PDF, DOCX, or TXT here (or click to browse)'}
                  </p>
                  <p className="qt-caption mt-1">
                    Read by your configured parser. Check your extracted skills before continuing.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <textarea
                    rows={8}
                    maxLength={12000}
                    disabled={parsing}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder="Paste your complete resume (skills, projects, experience)..."
                    className="qt-input resize-y"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="qt-caption">{pasteText.length} / 12,000 characters</span>
                    <button
                      type="button"
                      onClick={() => handleParsePaste()}
                      disabled={parsing || (!pendingText && !failedUpload)}
                      className="qt-btn-primary"
                    >
                      {parsing && <Loader2 size={15} className="animate-spin" />}
                      {pendingText ? 'Update resume details' : 'Extract resume details'}
                    </button>
                  </div>
                </div>
              )}

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-[12px] border border-white/10 bg-[#0d0c12] px-4 py-3.5">
                <div>
                  <p className="text-[0.95rem] font-medium text-white">
                    Strict resume-only grounding
                  </p>
                  <p className="qt-caption">
                    Require a readable resume and ground project questions in its contents.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={resumeOnly}
                  onChange={(e) => setResumeOnly(e.target.checked)}
                  className="h-5 w-5 accent-[#E1F534]"
                />
              </label>
            </section>

            {/* Right: Verified AI X-Ray Panel */}
            <section className="qt-panel flex flex-col justify-between space-y-5 p-6 sm:p-7">
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <p className="qt-caption inline-flex items-center gap-1.5 uppercase tracking-[0.1em]">
                    <ShieldCheck
                      size={14}
                      className="text-[var(--status-success)]"
                      aria-hidden="true"
                    />
                    Resume details used in your interview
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
                      className="qt-caption hover:text-[var(--status-danger)]"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="rounded-xl bg-white/5 p-4 text-sm leading-relaxed text-white/75">
                  <strong className="block mb-2 text-white">How your plan is built</strong>
                  {hasValidResume ? (
                    <>
                      <p>
                        {resume.projects.length} projects and {resume.skills.length} skills
                        detected. Your interviewer uses these for examples and asks about your
                        contribution. {company && company + ' practice prompts may also appear.'}
                      </p>
                      {resume.experience_lines?.length > 0 && (
                        <details className="mt-3">
                          <summary className="cursor-pointer text-[#cba6e8]">
                            Experience found
                          </summary>
                          {resume.experience_lines.slice(0, 5).map((line, i) => (
                            <p className="mt-2" key={i}>
                              {line}
                            </p>
                          ))}
                        </details>
                      )}
                      {atsScore != null && (
                        <p className="mt-3">Job match estimate · {atsScore}/100</p>
                      )}
                    </>
                  ) : (
                    <p>
                      We look for skills, project names and work experience. Check the extracted
                      text before you start.
                    </p>
                  )}
                </div>
                {resume.warning && (
                  <div className="rounded-[10px] border border-amber-400/35 bg-amber-950/30 p-3 text-[0.85rem] text-amber-200">
                    {resume.warning}
                  </div>
                )}

                {!hasValidResume ? (
                  <div className="flex min-h-[210px] items-center justify-center rounded-[12px] border border-dashed border-white/15 bg-[#0d0c12] p-6 text-center">
                    <p className="qt-body max-w-[38ch] text-[var(--text-muted)]">
                      {pendingText
                        ? 'Update your resume details to use the edited text.'
                        : 'Upload or paste a resume to see your skills and projects. Interview questions stay hidden until the call begins.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-[12px] border border-white/10 bg-[#0d0c12] p-3.5">
                        <p className="qt-caption">Candidate</p>
                        <p className="mt-1 truncate text-[1rem] font-medium text-white">
                          {resume.candidate_name || 'Not specified'}
                        </p>
                      </div>
                      <div className="rounded-[12px] border border-white/10 bg-[#0d0c12] p-3.5">
                        <p className="qt-caption">Parsed length</p>
                        <p className="mt-1 text-[1rem] font-medium tabular-nums text-[var(--status-success)]">
                          {resume.char_count} chars
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="qt-caption mb-2 uppercase tracking-[0.08em]">
                        Skills ({resume.skills.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {resume.skills.map((s) => (
                          <span
                            key={s}
                            className="rounded-md border border-[var(--data-secondary)]/30 bg-[var(--data-secondary)]/12 px-2.5 py-1 text-[0.75rem] text-[#E6D1F7]"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="qt-caption mb-2 uppercase tracking-[0.08em]">
                        Projects ({resume.projects.length})
                      </p>
                      <div className="space-y-2.5">
                        {resume.projects.map((p, i) => (
                          <div
                            key={i}
                            className="rounded-[12px] border border-white/10 bg-[#0d0c12] p-3.5"
                          >
                            <p className="flex items-center gap-1.5 text-[0.95rem] font-medium text-white">
                              <FileText
                                size={14}
                                className="text-[var(--interactive)]"
                                aria-hidden="true"
                              />{' '}
                              {p.name}
                            </p>
                            <p className="qt-caption mt-1 line-clamp-2">{p.summary}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </div>

      {/* In-flow step actions */}
      <div className="relative z-10 px-5 pb-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#10111b] p-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={parsing || previewingVoice}
              onClick={() => {
                if (step > 1) setStep(step - 1);
                else onNavigate('dashboard');
                window.scrollTo({ top: 0, behavior: 'instant' });
              }}
              className="qt-btn-secondary min-h-[40px]"
            >
              <ArrowLeft size={14} aria-hidden="true" /> {step === 1 ? 'Back to dashboard' : 'Back'}
            </button>
            <span className="qt-caption hidden sm:block max-w-[35vw] truncate">
              <span className="text-white">{role || 'Role'}</span> · {lengthMinutes}m · {difficulty}{' '}
              · {focus.replaceAll('_', ' ')}
            </span>
          </div>
          <button
            type="button"
            disabled={previewingVoice || (step === 4 && (!canStartCheck || parsing))}
            onClick={handleContinueBar}
            className="qt-btn-primary min-h-[42px] flex-1 sm:flex-none"
          >
            {step === 1
              ? 'Next: Format'
              : step === 2
                ? 'Next: Voice'
                : step === 3
                  ? 'Next: Resume'
                  : 'Device check'}
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
      {rules && (
        <Modal label="Interview rules" onClose={() => setRules(false)}>
          <p className="qt-caption">Before device check</p>
          <h2 className="qt-h2 mt-2">Interview rules</h2>
          <ul className="my-5 list-disc pl-5 space-y-3 text-sm leading-relaxed text-white/80">
            <li>
              Allow camera and microphone access on the next screen. Sit alone with your face lit
              and visible.
            </li>
            <li>
              Stay in fullscreen. The first exit pauses the call. A second exit or F11 can lock it.
              Tab changes and paste attempts appear in the report.
            </li>
            <li>
              Keep phones out of frame. Local camera models check for missing or extra faces and
              possible phones when available.
            </li>
            <li>
              Reduce background noise. Sound without visible speech can trigger a warning. The app
              cannot identify who spoke. Warnings never reduce your answer score.
            </li>
            <li>
              Choose recording on the next screen. Your browser keeps up to three videos. Voice and
              transcription services may process text or audio online.
            </li>
            <li>
              Your {lengthMinutes}-minute timer keeps running during pauses. At zero the call ends
              and submits your current answer. Feedback follows the call.
            </li>
          </ul>
          <button className="qt-btn-primary w-full" onClick={acceptRules}>
            Check camera and mic
          </button>
        </Modal>
      )}
    </main>
  );
}
