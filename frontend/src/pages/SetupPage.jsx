import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { parseResumeFile, parseResumeText } from '../lib/api';
import { loadSetupDraft, saveSetupDraft } from '../lib/storage';

const ROLE_PRESETS = [
  'Frontend Developer',
  'Python Backend Developer',
  'Full-Stack Engineer',
  'Data Analyst',
  'ML Intern',
  'Product Manager',
];

const LENGTH_OPTIONS = [
  { mins: 5, label: '5 min', desc: '4 quick questions' },
  { mins: 10, label: '10 min', desc: '6 balanced questions' },
  { mins: 20, label: '20 min', desc: '9 full-loop questions' },
];

export default function SetupPage({ initialState, onComplete, onStatusChange }) {
  const saved = useRef(initialState || loadSetupDraft());
  const fileInputRef = useRef(null);

  const [role, setRole] = useState(saved.current?.config?.role || 'Frontend Developer');
  const [jobDescription, setJobDescription] = useState(saved.current?.config?.job_description || '');
  const [lengthMinutes, setLengthMinutes] = useState(saved.current?.config?.length_minutes || 10);
  const [difficulty, setDifficulty] = useState(saved.current?.config?.difficulty || 'mid');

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
  const [parseError, setParseError] = useState('');
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (onStatusChange) onStatusChange('ready');
  }, [onStatusChange]);

  useEffect(() => {
    saveSetupDraft({
      config: { role, job_description: jobDescription, length_minutes: lengthMinutes, difficulty },
      resume,
    });
  }, [role, jobDescription, lengthMinutes, difficulty, resume]);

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

  const handleParsePaste = async () => {
    if (pasteText.trim().length < 20) {
      setParseError('Please paste at least a couple of lines from your resume.');
      return;
    }
    setParseError('');
    setParsing(true);
    try {
      const profile = await parseResumeText(pasteText);
      setResume(profile);
    } catch (err) {
      setParseError(err.message || 'Could not parse text.');
    } finally {
      setParsing(false);
    }
  };

  const handleContinue = (e) => {
    e.preventDefault();
    if (!role.trim()) return;
    onComplete({
      config: {
        role: role.trim(),
        job_description: jobDescription.trim(),
        length_minutes: Number(lengthMinutes),
        difficulty,
      },
      resume,
    });
  };

  return (
    <main className="min-h-screen bg-black px-5 pb-20 pt-24 text-white">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="mb-10">
          <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3A383F]/85 px-2.5 py-1 text-[11px] font-medium text-white">
            <Sparkles size={12} className="text-[#E1F534]" /> Step 1 of 2 · Configure Session
          </span>
          <h1 className="mt-4 text-[clamp(32px,4.5vw,48px)] font-normal leading-[1.08] tracking-[-0.03em]">
            <span className="block text-white">Set your target role.</span>
            <span className="block text-[#A19DAA]">We ground every question in your resume.</span>
          </h1>
        </div>

        <form onSubmit={handleContinue} className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Left column: Role, JD, Length, Difficulty */}
          <div className="dark-card space-y-6 p-6">
            <div>
              <label htmlFor="role-input" className="block text-[12px] uppercase tracking-[0.08em] text-[#A19DAA]">
                Target Job Role
              </label>
              <input
                id="role-input"
                type="text"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Junior Frontend Developer"
                className="mt-2 w-full rounded-[10px] border border-white/10 bg-black px-4 py-3 text-[15px] text-white outline-none transition focus:border-[#CBA6E8]"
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
                        : 'bg-[#3A383F]/65 text-white/90 hover:bg-[#3A383F]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="jd-input" className="block text-[12px] uppercase tracking-[0.08em] text-[#A19DAA]">
                Job Description <span className="normal-case text-[#A19DAA]">(optional)</span>
              </label>
              <textarea
                id="jd-input"
                rows={4}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste key responsibilities or required skills so questions match the real posting..."
                className="mt-2 w-full resize-none rounded-[10px] border border-white/10 bg-black px-4 py-3 text-[14px] text-white outline-none transition focus:border-[#CBA6E8]"
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <p className="text-[12px] uppercase tracking-[0.08em] text-[#A19DAA]">Length</p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {LENGTH_OPTIONS.map((opt) => (
                    <button
                      key={opt.mins}
                      type="button"
                      onClick={() => setLengthMinutes(opt.mins)}
                      className={`rounded-[10px] border p-2.5 text-left transition ${
                        lengthMinutes === opt.mins
                          ? 'border-[#E1F534] bg-[#E1F534]/10 text-white'
                          : 'border-white/10 bg-black text-[#A19DAA] hover:border-white/25'
                      }`}
                    >
                      <p className="text-[14px] font-medium tabular-nums text-white">{opt.label}</p>
                      <p className="mt-0.5 text-[10px]">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[12px] uppercase tracking-[0.08em] text-[#A19DAA]">Difficulty</p>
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
                          : 'border-white/10 bg-black text-[#A19DAA] hover:border-white/25'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right column: Resume Upload & Verified Extraction */}
          <div className="flex flex-col gap-5">
            <div className="dark-card flex-1 space-y-4 p-6">
              <div className="flex items-center justify-between">
                <p className="text-[12px] uppercase tracking-[0.08em] text-[#A19DAA]">
                  Resume (PDF / DOCX)
                </p>
                <button
                  type="button"
                  onClick={() => setPasteMode((v) => !v)}
                  className="text-[12px] text-[#CBA6E8] underline-offset-4 hover:underline"
                >
                  {pasteMode ? 'Upload file instead' : 'Or paste text'}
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
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-[14px] border border-dashed px-4 py-8 text-center transition ${
                    dragOver
                      ? 'border-[#E1F534] bg-[#E1F534]/5'
                      : 'border-white/20 bg-black/70 hover:border-[#CBA6E8]/70'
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
                  ) : (
                    <Upload size={24} className="text-[#CBA6E8]" />
                  )}
                  <p className="mt-3 text-[14px] text-white">
                    {parsing ? 'Reading resume in memory...' : 'Drop PDF or DOCX here'}
                  </p>
                  <p className="mt-1 text-[12px] text-[#A19DAA]">
                    Max 5 MB · Parsed locally, never stored on disk
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <textarea
                    rows={6}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder="Paste your resume text (skills, projects, experience)..."
                    className="w-full rounded-[10px] border border-white/10 bg-black p-3 text-[13px] text-white outline-none focus:border-[#CBA6E8]"
                  />
                  <button
                    type="button"
                    onClick={handleParsePaste}
                    disabled={parsing}
                    className="inline-flex items-center gap-2 rounded-[8px] bg-[#3A383F] px-3.5 py-2 text-[12px] font-medium text-white hover:bg-[#49464f]"
                  >
                    {parsing && <Loader2 size={13} className="animate-spin" />}
                    Extract Facts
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

              {/* Verified parsed preview */}
              {resume.char_count > 0 && (
                <div className="space-y-3 rounded-[12px] bg-black/80 p-4">
                  <div className="flex items-center gap-2 text-[13px] text-[#5FD6A8]">
                    <CheckCircle2 size={15} />
                    <span className="truncate font-medium">
                      {resume.filename || 'Resume ready'} · {resume.char_count} chars read
                    </span>
                  </div>

                  {resume.skills.length > 0 && (
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.06em] text-[#A19DAA]">
                        Detected Skills
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {resume.skills.slice(0, 10).map((s) => (
                          <span
                            key={s}
                            className="rounded-[6px] bg-[#CBA6E8]/15 px-2 py-0.5 text-[11px] text-[#E4CCF7]"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {resume.projects.length > 0 && (
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.06em] text-[#A19DAA]">
                        Detected Projects ({resume.projects.length})
                      </p>
                      <ul className="mt-1 space-y-1">
                        {resume.projects.slice(0, 3).map((p, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-[12px] text-white/90">
                            <FileText size={13} className="mt-0.5 shrink-0 text-[#E1F534]" />
                            <span className="truncate">{p.name}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <p className="flex items-center gap-1.5 text-[11px] text-[#A19DAA]">
                <ShieldCheck size={13} className="text-[#5FD6A8]" />
                Video stays in your browser. Only resume text is sent to generate questions.
              </p>
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#E1F534] px-6 py-3.5 text-[14px] font-medium text-[#111114] transition hover:brightness-95 active:scale-[0.99]"
            >
              Continue to Device Check <ArrowRight size={16} />
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
