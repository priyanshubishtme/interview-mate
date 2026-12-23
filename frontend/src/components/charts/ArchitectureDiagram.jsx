import React, { useState } from 'react';
import {
  ArrowRight,
  Camera,
  Mic,
  FileText,
  KeyRound,
  ClipboardList,
  Database,
  Monitor,
  Server,
  Cloud,
  LockKeyhole,
  UserRound,
  Code2,
  ScanFace,
} from 'lucide-react';

const flows = {
  Interview: [
    [
      'Camera',
      Camera,
      [
        [Monitor, 'Device', 'Camera frames', 'Live preview'],
        [ScanFace, 'Device', 'MediaPipe', 'Face and pose tracking'],
        [Database, 'Device', 'IndexedDB', 'Up to three recordings'],
      ],
      'The browser sends measurement summaries and event times to the API. Video stays on your device.',
    ],
    [
      'Voice',
      Mic,
      [
        [Mic, 'Device', 'Microphone', 'Audio and pace'],
        [Server, 'API', 'Transcription fallback', 'Answer audio, if enabled'],
        [Cloud, 'Provider', 'Groq or Gemini', 'Returns a transcript'],
      ],
      'Browser dictation may use its own service. Edge TTS receives interviewer text for playback.',
    ],
    [
      'Resume and answers',
      FileText,
      [
        [FileText, 'Device', 'Your inputs', 'Resume, role and answers'],
        [Server, 'API', 'Parse and score', 'Question bank or AI'],
        [Database, 'Device', 'Report and history', 'Answers, feedback and roadmap'],
      ],
      'AI mode can send resume details and answer text to the selected provider. Bank-only mode uses the API’s question bank.',
    ],
  ],
  Assessments: [
    [
      'Sharing',
      ClipboardList,
      [
        [UserRound, 'Device', 'Creator', 'Build the question set'],
        [Database, 'API', 'SQLite', 'Store a named assessment'],
        [Monitor, 'Device', 'Candidate', 'Open the shared link'],
      ],
      'The creator’s browser keeps a separate review credential. The candidate link opens the test.',
    ],
    [
      'Submission',
      Code2,
      [
        [Code2, 'Device', 'Test runner', 'Run JavaScript cases locally'],
        [Database, 'API', 'SQLite', 'Answers, test results and events'],
        [UserRound, 'Device', 'Candidates', 'Review work and save notes'],
      ],
      'The server also stores candidate contact details, assistant messages and review decisions. Camera frames stay on the candidate’s device.',
    ],
  ],
  'API keys': [
    [
      'Personal keys',
      KeyRound,
      [
        [KeyRound, 'Device', 'Page memory', 'Cleared on reload'],
        [Server, 'API', 'Localhost only', 'Request header'],
        [Cloud, 'Provider', 'Selected provider', 'Authenticates the request'],
      ],
      'Personal keys are excluded from saved profiles, links and assessments. Clearing a key removes the active copy.',
    ],
    [
      'Bank-only mode',
      LockKeyhole,
      [
        [Monitor, 'Device', 'Bank preference', 'Clears personal keys'],
        [Server, 'API', 'Built-in bank', 'Local rubric and question plan'],
        [Database, 'Device', 'Practice report', 'Saved in this browser'],
      ],
      'This mode skips model calls and server transcription. Voice playback and vision downloads may still use the internet.',
    ],
  ],
};
const tones = { Device: '#64e0ba', API: '#d5b0ff', Provider: '#e1f534' };
export default function ArchitectureDiagram() {
  const [view, setView] = useState('Interview');
  return (
    <section aria-label="Architecture by data type" className="space-y-5">
      <div className="flex justify-between flex-wrap gap-4 items-center">
        <h2 className="qt-h2">Where your data goes</h2>
        <div className="flex gap-1 rounded-xl bg-white/5 p-1">
          {Object.keys(flows).map((label) => (
            <button
              key={label}
              className="px-3 py-2 rounded-lg text-sm aria-pressed:bg-white/10 aria-pressed:text-[#64e0ba]"
              aria-pressed={view === label}
              onClick={() => setView(label)}
            >
              {label === 'API keys' ? 'Keys' : label}
            </button>
          ))}
        </div>
      </div>
      {flows[view].map(([title, Symbol, steps, caption]) => (
        <figure key={title} className="qt-panel p-5 space-y-5">
          <h3 className="flex gap-3 items-center font-medium text-lg">
            <Symbol size={19} color="#cba6e8" />
            {title}
          </h3>
          <ol className="grid md:grid-cols-3 gap-9">
            {steps.map(([Icon, zone, name, detail], i) => (
              <li key={name} className="relative border border-white/10 bg-black/30 rounded-xl p-4">
                <div
                  style={{ color: tones[zone] }}
                  className="flex gap-2 items-center text-sm mb-2"
                >
                  <Icon size={16} />
                  {zone}
                </div>
                <b>{name}</b>
                <p className="qt-caption mt-1">{detail}</p>
                {i < 2 && (
                  <ArrowRight
                    className="absolute left-1/2 -bottom-7 -translate-x-1/2 rotate-90 md:rotate-0 md:left-auto md:-right-7 md:translate-x-0 md:top-1/2 md:-translate-y-1/2 text-white/50"
                    size={18}
                  />
                )}
              </li>
            ))}
          </ol>
          <figcaption className="qt-body">{caption}</figcaption>
        </figure>
      ))}
    </section>
  );
}
