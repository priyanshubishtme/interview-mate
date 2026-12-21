import React, { useEffect, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { checkHealth } from '../lib/api';
import {
  clearProfileMemory,
  getProgressSummary,
  getTopWeakKeywords,
  loadProfile,
  saveProfile,
} from '../lib/profile';

const RESEARCH_PAPERS = [
  {
    id: 'mach-2013',
    num: '01',
    authors: 'Hoque, M. E., Courgeon, M., Martin, J.-C., Mutlu, B., & Picard, R. W. (2013)',
    title: 'MACH: My Automated Conversation coacH',
    venue: 'ACM UbiComp ’13, pp. 697–706 (MIT Media Lab)',
    doi: 'https://doi.org/10.1145/2493432.2493502',
    summary:
      'In a controlled study of 90 undergraduates, practicing with a 3D virtual interviewer paired with post-session analytics (smiling, speaking rate, filler words, head gestures) produced measurable improvements in expert-rated interview performance compared to controls.',
    application:
      'Guides the animated 3D interviewer, browser-local audio/video signal tracking, and post-session coaching debrief.',
  },
  {
    id: 'roediger-2006',
    num: '02',
    authors: 'Roediger, H. L., & Karpicke, J. D. (2006)',
    title: 'Test-Enhanced Learning: Taking Memory Tests Improves Long-Term Retention',
    venue: 'Psychological Science, 17(3), 249–255',
    doi: 'https://doi.org/10.1111/j.1467-9280.2006.01693.x',
    summary:
      'Actively retrieving knowledge from memory without notes yields substantially stronger retention than passive re-reading, countering the familiar “illusion of competence.”',
    application:
      'Explains why speaking cold in a live mock interview — with questions kept unspoiled until the call begins — beats memorizing scripts.',
  },
  {
    id: 'ericsson-1993',
    num: '03',
    authors: 'Ericsson, K. A., Krampe, R. T., & Tesch-Römer, C. (1993)',
    title: 'The Role of Deliberate Practice in the Acquisition of Expert Performance',
    venue: 'Psychological Review, 100(3), 363–406',
    doi: 'https://doi.org/10.1037/0033-295X.100.3.363',
    summary:
      'Lasting improvement requires goal-directed repetition combined with immediate diagnostic feedback and targeted correction of weak sub-skills rather than sheer repetition.',
    application:
      'Shapes the zero-base concept audit (listing exact missing ideas alongside a strong answer direction) and local coaching memory.',
  },
  {
    id: 'mccarthy-2004',
    num: '04',
    authors: 'McCarthy, J. M., & Goffin, R. D. (2004)',
    title: 'Measuring Job Interview Anxiety: Beyond Weak Knees and Sweaty Palms',
    venue: 'Personnel Psychology, 57(3), 607–637',
    doi: 'https://doi.org/10.1111/j.1744-6570.2004.00002.x',
    summary:
      'Job interview anxiety is multi-dimensional (communication, appearance, social, performance, behavioral) and directly disrupts verbal fluency under evaluation.',
    application:
      'Reinforces keeping video strictly private on your device and presenting feedback as observable practice signals, never judgments of character.',
  },
  {
    id: 'bandura-1977',
    num: '05',
    authors: 'Bandura, A. (1977)',
    title: 'Self-Efficacy: Toward a Unifying Theory of Behavioral Change',
    venue: 'Psychological Review, 84(2), 191–215',
    doi: 'https://doi.org/10.1037/0033-295X.84.2.191',
    summary:
      'Mastery experiences — successfully navigating realistic challenges — provide the strongest foundation for self-efficacy when real stakes arrive.',
    application:
      'Supports progressive practice (5m → 10m → 20m; Junior → Senior) charted from your starting score to your latest session in History.',
  },
];

const API_KEYS_TABLE = [
  {
    env: 'GEMINI_API_KEY',
    req: 'Recommended (free)',
    role: 'Primary LLM for resume-grounded questions, natural follow-ups, semantic grading, and fallback audio transcription.',
    source: 'aistudio.google.com/apikey',
  },
  {
    env: 'GROQ_API_KEY',
    req: 'Optional backup',
    role: 'Automatic backup LLM (Llama 3.3) and Whisper transcription if Gemini hits free-tier rate limits.',
    source: 'console.groq.com/keys',
  },
  {
    env: 'OPENROUTER_API_KEY',
    req: 'Optional backup',
    role: 'Tertiary fallback routing to free-tier community models.',
    source: 'openrouter.ai/keys',
  },
  {
    env: 'Edge TTS · MediaPipe · IndexedDB',
    req: 'No key needed',
    role: 'All 6 neural voices, webcam face/gaze/posture analysis, PDF/DOCX parsing, and local WebM video recording.',
    source: 'Built in',
  },
];

export default function ResearchPage({ onNavigate, onStatusChange }) {
  const [profile, setProfile] = useState(() => loadProfile());
  const [nameDraft, setNameDraft] = useState(() => loadProfile().display_name || '');
  const [roleDraft, setRoleDraft] = useState(() => loadProfile().target_role || 'Full-Stack Engineer');
  const [goalDraft, setGoalDraft] = useState(() => loadProfile().goals || '');
  const [savedToast, setSavedToast] = useState(false);

  const [health, setHealth] = useState(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const pingBackend = async () => {
    setCheckingHealth(true);
    try {
      const h = await checkHealth();
      setHealth({ ok: true, ...h });
    } catch (err) {
      setHealth({ ok: false, error: err.message || 'Backend unreachable' });
    } finally {
      setCheckingHealth(false);
    }
  };

  useEffect(() => {
    onStatusChange?.('ready');
    pingBackend();
  }, [onStatusChange]);

  const handleSaveProfile = (e) => {
    e.preventDefault();
    const next = saveProfile({
      display_name: nameDraft.trim(),
      target_role: roleDraft.trim() || 'Full-Stack Engineer',
      goals: goalDraft.trim(),
    });
    setProfile(next);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2400);
  };

  const handleResetMemory = () => {
    const empty = clearProfileMemory();
    setProfile(empty);
    setNameDraft('');
    setRoleDraft('Full-Stack Engineer');
    setGoalDraft('');
  };

  const weakKeywords = getTopWeakKeywords(profile, 8);
  const progress = getProgressSummary(profile);

  return (
    <main className="min-h-screen bg-[#09090B] px-6 pb-28 pt-28 text-[#EDEDEC]">
      <article className="mx-auto max-w-[820px]">
        {/* Editorial Opening */}
        <header className="border-b border-white/10 pb-10">
          <p className="text-[12px] text-[#9E9BA8]">Evidence &amp; Setup Guide</p>
          <h1 className="mt-3 text-[clamp(30px,4vw,44px)] font-normal leading-[1.12] tracking-[-0.03em] text-white">
            Why realistic mock interviews work
          </h1>
          <p className="mt-4 max-w-[65ch] text-[15.5px] leading-[1.7] text-[#C2BFC9]">
            InterviewMate isn’t a generic chat prompt dressed up with animations. Every part of the product — spoken free recall, private video feedback, zero-base grading, and session-to-session memory — is grounded in peer-reviewed research on automated coaching, memory retention, and interview anxiety.
          </p>

          <nav className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-[#9E9BA8]" aria-label="Page sections">
            {[
              ['#evidence-papers', 'Research papers'],
              ['#limitations', 'Limitations'],
              ['#ai-memory', 'Coaching memory'],
              ['#api-key-guide', 'API keys'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="underline decoration-white/20 underline-offset-4 transition hover:text-white hover:decoration-white/50"
              >
                {label}
              </a>
            ))}
          </nav>
        </header>

        {/* Section 1: Peer-Reviewed Bibliography (Clean reading list, NO card grid!) */}
        <section id="evidence-papers" className="scroll-mt-24 border-b border-white/10 py-12">
          <div className="mb-8 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[22px] font-normal tracking-[-0.02em] text-white">
              Peer-reviewed foundations
            </h2>
            <span className="text-[12.5px] text-[#8F8C99]">5 cited studies · direct DOIs</span>
          </div>

          <ol className="divide-y divide-white/10">
            {RESEARCH_PAPERS.map((paper) => (
              <li key={paper.id} className="py-7 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-[12px] text-[#9E9BA8]">{paper.num}</span>
                    <h3 className="text-[17px] font-medium leading-[1.35] text-white">
                      {paper.title}
                    </h3>
                  </div>
                  <a
                    href={paper.doi}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] text-[#5FD6A8] underline decoration-[#5FD6A8]/35 underline-offset-4 hover:text-white"
                  >
                    DOI <ExternalLink size={11} />
                  </a>
                </div>
                <p className="mt-1 pl-7 text-[12.5px] text-[#8F8C99]">
                  {paper.authors} · <span className="italic">{paper.venue}</span>
                </p>
                <p className="mt-3 pl-7 text-[14.5px] leading-[1.7] text-[#C8C5D0]">
                  {paper.summary}
                </p>
                <p className="mt-2.5 pl-7 text-[13.5px] leading-[1.6] text-[#9E9BA8]">
                  <span className="italic text-[#E1F534]/90">How it shapes InterviewMate: </span>
                  {paper.application}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Section 2: Honest Limitations (Editorial pull-note) */}
        <section id="limitations" className="scroll-mt-24 border-b border-white/10 py-12">
          <h2 className="text-[22px] font-normal tracking-[-0.02em] text-white">
            What the evidence does — and does not — claim
          </h2>
          <div className="mt-4 max-w-[66ch] space-y-3 border-l-2 border-white/25 pl-5 text-[14.5px] leading-[1.7] text-[#C2BFC9]">
            <p>
              This tool measures <strong className="font-medium text-white">observable practice signals</strong>: speaking pace, filler words, long pauses, vocal steadiness, camera framing, eye-contact proxies, and coverage of expected technical concepts.
            </p>
            <p>
              It gives you low-stakes repetition to build comfort and sharpen recall under pressure. It <strong className="font-medium text-white">never guarantees a job offer</strong>, and it does not claim to measure emotion, honesty, intelligence, or personality.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('setup')}
            className="mt-6 rounded-[8px] bg-[#E1F534] px-4 py-2 text-[13px] font-medium text-[#111114] transition hover:brightness-95"
          >
            Start a practice session →
          </button>
        </section>

        {/* Section 3: Personal AI Training Memory (Flat clean form, zero nested boxes) */}
        <section id="ai-memory" className="scroll-mt-24 border-b border-white/10 py-12">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[22px] font-normal tracking-[-0.02em] text-white">
              Personal coaching memory
            </h2>
            <span className="text-[12px] text-[#8F8C99]">Stored locally in your browser · no login required</span>
          </div>
          <p className="mt-3 max-w-[65ch] text-[14.5px] leading-[1.7] text-[#B8B5C0]">
            After each interview, your scores, weakest rubric dimension, and recurring missed concepts are saved strictly in browser <code className="text-[#E5E3ED]">localStorage</code>. Your next session quietly reads this context so the interviewer greets you by name and drills what matters most.
          </p>

          <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4 border-y border-white/10 py-4 text-[13px]">
            <div>
              <dt className="text-[11.5px] text-[#8F8C99]">Starting → Latest</dt>
              <dd className="mt-0.5 text-[17px] tabular-nums text-white">
                {progress.first ? `${progress.first.overall} → ${progress.latest.overall}` : '—'}
                {progress.delta !== null && progress.totalCount >= 2 && (
                  <span className={`ml-2 text-[12px] ${progress.delta >= 0 ? 'text-[#5FD6A8]' : 'text-rose-300'}`}>
                    ({progress.delta >= 0 ? '+' : ''}
                    {progress.delta} pts)
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[11.5px] text-[#8F8C99]">Sessions remembered</dt>
              <dd className="mt-0.5 text-[17px] tabular-nums text-white">{progress.totalCount}</dd>
            </div>
            <div>
              <dt className="text-[11.5px] text-[#8F8C99]">Best score</dt>
              <dd className="mt-0.5 text-[17px] tabular-nums text-white">
                {progress.best !== null ? `${progress.best}/100` : '—'}
              </dd>
            </div>
          </dl>

          <form onSubmit={handleSaveProfile} className="mt-7 space-y-5">
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <label htmlFor="profile-name" className="block text-[12px] text-[#9E9BA8]">
                  Your name (AI greets you)
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="e.g. Priyanshu"
                  className="mt-1.5 w-full border-b border-white/20 bg-transparent py-2 text-[14.5px] text-white outline-none focus:border-[#E1F534]"
                />
              </div>
              <div>
                <label htmlFor="profile-role" className="block text-[12px] text-[#9E9BA8]">
                  Primary target role
                </label>
                <input
                  id="profile-role"
                  type="text"
                  value={roleDraft}
                  onChange={(e) => setRoleDraft(e.target.value)}
                  placeholder="e.g. Full-Stack Engineer"
                  className="mt-1.5 w-full border-b border-white/20 bg-transparent py-2 text-[14.5px] text-white outline-none focus:border-[#E1F534]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="profile-goal" className="block text-[12px] text-[#9E9BA8]">
                Personal coaching goal (included in future AI prompts)
              </label>
              <input
                id="profile-goal"
                type="text"
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                placeholder="e.g. Slow down to 140 WPM and explain trade-offs clearly"
                className="mt-1.5 w-full border-b border-white/20 bg-transparent py-2 text-[14.5px] text-white outline-none focus:border-[#E1F534]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  className="rounded-[8px] bg-[#E1F534] px-4 py-2 text-[13px] font-medium text-[#111114] transition hover:brightness-95"
                >
                  Save AI Memory Profile
                </button>
                {savedToast && <span className="text-[12.5px] text-[#5FD6A8]">Saved locally!</span>}
              </div>
              <button
                type="button"
                onClick={handleResetMemory}
                className="text-[12px] text-[#8F8C99] underline decoration-white/20 underline-offset-4 hover:text-rose-300"
              >
                Reset local memory
              </button>
            </div>
          </form>

          {(weakKeywords.length > 0 || profile.last_focus_note) && (
            <div className="mt-7 space-y-2 border-t border-white/10 pt-5 text-[13.5px] text-[#B8B5C0]">
              {weakKeywords.length > 0 && (
                <p>
                  <span className="text-white">Recurring missed concepts: </span>
                  {weakKeywords.map((item) => `${item.keyword} (×${item.count})`).join(', ')}
                </p>
              )}
              {profile.last_focus_note && (
                <p>
                  <span className="text-white">Next drill focus: </span>
                  {profile.last_focus_note}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Section 4: API Key Setup (Clean prose + hairline table) */}
        <section id="api-key-guide" className="scroll-mt-24 pt-12">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 className="text-[22px] font-normal tracking-[-0.02em] text-white">
              API keys &amp; live backend status
            </h2>
            <button
              type="button"
              onClick={pingBackend}
              disabled={checkingHealth}
              className="inline-flex items-center gap-1.5 text-[12.5px] text-[#C8C5D0] underline decoration-white/25 underline-offset-4 hover:text-white"
            >
              <RefreshCw size={12} className={checkingHealth ? 'animate-spin' : ''} />
              Check Live Key Status
            </button>
          </div>
          <p className="mt-3 max-w-[65ch] text-[14.5px] leading-[1.7] text-[#B8B5C0]">
            An API key is a private passcode that lets your FastAPI server call a free LLM (Google Gemini) on your behalf. It stays strictly in <code className="text-white">backend/.env</code> (or Render environment variables) — never in frontend code or GitHub.
          </p>

          {health && (
            <div className="mt-5 border-l-2 border-white/25 py-1 pl-4 text-[13.5px]">
              {!health.ok ? (
                <p className="text-rose-300">
                  Backend unreachable ({health.error}). Start FastAPI with <code className="text-white">uvicorn app.main:app --reload --port 8000</code> inside <code className="text-white">backend/</code>.
                </p>
              ) : health.llm_providers?.length > 0 ? (
                <p className="text-[#5FD6A8]">
                  Live AI Active — {health.llm_providers.join(', ')} ({health.latencyMs}ms · voice: {health.tts_voice})
                </p>
              ) : (
                <p className="text-amber-200">
                  Offline Fallback Mode Active (No API Key Detected) — {health.latencyMs}ms. Free Edge neural voices and local resume/keyword scoring still work; add <code className="text-white">GEMINI_API_KEY</code> in <code className="text-white">backend/.env</code> for adaptive LLM follow-ups.
                </p>
              )}
            </div>
          )}

          <div className="mt-7 overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-white/15 text-[11.5px] uppercase tracking-[0.06em] text-[#8F8C99]">
                  <th className="py-2.5 pr-4 font-medium">Key / Service</th>
                  <th className="py-2.5 pr-4 font-medium">Requirement</th>
                  <th className="py-2.5 pr-4 font-medium">Role</th>
                  <th className="py-2.5 font-medium">Where to get it</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {API_KEYS_TABLE.map((row) => (
                  <tr key={row.env} className="align-top">
                    <td className="py-3.5 pr-4 font-mono text-[12.5px] text-white">{row.env}</td>
                    <td className="py-3.5 pr-4 text-[#C8C5D0]">{row.req}</td>
                    <td className="py-3.5 pr-4 leading-[1.6] text-[#A8A5B2]">{row.role}</td>
                    <td className="py-3.5 text-[12.5px] text-[#5FD6A8]">{row.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ol className="mt-8 list-decimal space-y-2.5 pl-5 text-[14px] leading-[1.68] text-[#C2BFC9]">
            <li>Sign in to Google AI Studio (aistudio.google.com/apikey) and create a free API key (no credit card required).</li>
            <li>Copy <code className="text-white">backend/.env.example</code> to <code className="text-white">backend/.env</code> (already git-ignored so keys are never pushed).</li>
            <li>Paste <code className="text-white">GEMINI_API_KEY=your_key_here</code> and restart uvicorn (or add it under Render Environment Variables when deployed).</li>
            <li>Click <span className="text-white">Check Live Key Status</span> above to confirm it switches to Live AI Active.</li>
          </ol>
        </section>
      </article>
    </main>
  );
}
