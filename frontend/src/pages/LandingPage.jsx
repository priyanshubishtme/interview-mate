import { createSpeaker, unlockAudio } from '../lib/speech';
import { loadSetupDraft, saveSetupDraft } from '../lib/storage';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, Volume2, Square } from 'lucide-react';
import Logo from '../components/Logo';
const ParticleBust = React.lazy(() => import('../components/ParticleBust'));

export default function LandingPage({ section, onNavigate, onStatusChange }) {
  useEffect(() => {
    if (section === 'showcase')
      document.getElementById('showcase')?.scrollIntoView({ block: 'start' });
  }, [section]);
  const trackRef = useRef(null);
  const scrollStateRef = useRef({ zoomProgress: 0, shiftX: 0, dissolve: 0, reform: 0 });

  const [persona, setPersona] = useState(() => loadSetupDraft()?.config?.persona || 'female');
  const [selectedVoice, setSelectedVoice] = useState(() => loadSetupDraft()?.config?.voice);
  const [talking, setTalking] = useState(false);
  const speaker = useRef(null);
  const mouth = useRef(0);
  useEffect(() => {
    onStatusChange('ready');
    return () => speaker.current?.stop();
  }, [onStatusChange]);
  function choose(value) {
    speaker.current?.stop();
    mouth.current = 0;
    setTalking(false);
    if (value === persona) return;
    setPersona(value);
    setSelectedVoice(value === 'female' ? 'en-US-AriaNeural' : 'en-US-GuyNeural');
    const draft = loadSetupDraft() || {};
    saveSetupDraft({
      ...draft,
      config: {
        ...draft.config,
        persona: value,
        voice: value === 'female' ? 'en-US-AriaNeural' : 'en-US-GuyNeural',
      },
    });
  }
  async function preview() {
    if (talking) {
      speaker.current?.stop();
      mouth.current = 0;
      setTalking(false);
      return;
    }
    unlockAudio();
    const voice = createSpeaker();
    speaker.current = voice;
    setTalking(true);
    try {
      await voice.speak(
        'Tell me about a project you built. What did you personally change, and how did you know it worked?',
        {
          voice: selectedVoice || (persona === 'female' ? 'en-US-AriaNeural' : 'en-US-GuyNeural'),
          onMouthUpdate: (value) => {
            mouth.current = value;
          },
        },
      );
    } finally {
      if (speaker.current === voice) {
        mouth.current = 0;
        setTalking(false);
      }
    }
  }

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame;
    function update() {
      frame = null;
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const progress = reduced.matches ? 0 : Math.min(1, Math.max(0, -rect.top / rect.height));
      const state = scrollStateRef.current;
      state.zoomProgress = progress * 0.54;
      state.shiftX = progress * 0.19;
      state.wave = Math.sin(progress * Math.PI) * 0.45;
      state.dissolve = Math.max(0, (progress - 0.42) / 0.58);
    }
    function wake() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    wake();
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', wake);
    reduced.addEventListener('change', wake);
    return () => {
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', wake);
      reduced.removeEventListener('change', wake);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <main className="bg-[#060609] text-white">
      <section ref={trackRef} className="lift-hero">
        <div className="lift-copy">
          <h1 className="pixel-greeting">
            Rehearse
            <br />
            <span>Lift</span>
          </h1>
          <p>
            Practice a live interview built around your resume. Replay your answers and see what to
            improve.
          </p>
          <div className="flex flex-wrap gap-3">
            <button className="qt-btn-primary" onClick={() => onNavigate('setup')}>
              Start interview <ArrowUpRight size={17} />
            </button>
            <button className="qt-btn-secondary" onClick={() => onNavigate('questions')}>
              Prepare questions
            </button>
          </div>
        </div>
        <div className="lift-stage">
          <React.Suspense
            fallback={<div className="h-full" aria-label="Loading interviewer" role="status" />}
          >
            <ParticleBust
              persona={persona}
              mode="landing"
              state={talking ? 'speaking' : 'ready'}
              mouthOpenRef={mouth}
              scrollStateRef={scrollStateRef}
              className="h-full w-full"
            />
          </React.Suspense>
          <div className="lift-controls" role="group" aria-label="Interviewer">
            {['female', 'male'].map((value) => (
              <button
                key={value}
                aria-pressed={persona === value}
                onClick={() => choose(value)}
                className="capitalize"
              >
                {value}
              </button>
            ))}
            <button onClick={preview} className="inline-flex gap-2 items-center">
              {talking ? <Square size={13} /> : <Volume2 size={16} />}
              {talking ? 'Stop' : 'Hear voice'}
            </button>
          </div>
        </div>
      </section>
      <Walkthrough persona={persona} />
      <section id="showcase" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-14">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-3xl tracking-tight">Choose a practice session</h2>
          <button className="qt-btn-primary" onClick={() => onNavigate('assessments')}>
            Build a multi-question test →
          </button>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {[
            [
              'Company questions',
              '100 prompts with answer outlines and sample papers.',
              'companies',
            ],
            [
              'Code Trial',
              'Build a timed assessment, share its link and review candidates.',
              'assessments',
            ],
            [
              'Aptitude practice',
              '160 questions across aptitude, DSA and language fundamentals.',
              'aptitude',
            ],
            ['Resume & ATS', 'Check your job match and build a practice roadmap.', 'ats'],
            ['Timed tests', 'Start a private coding, aptitude or mixed test.', 'tests'],
            [
              'Resume rehearsal',
              'Build an editable question sheet for your target role.',
              'resume',
            ],
          ].map(([title, desc, id]) => (
            <button
              key={id}
              className="qt-panel group p-6 text-left hover:border-[#cba6e8]"
              onClick={() =>
                id === 'ats'
                  ? onNavigate('resume')
                  : id === 'tests'
                    ? onNavigate('tests')
                    : id === 'assessments'
                      ? onNavigate('assessments')
                      : onNavigate('questions', id)
              }
            >
              <ArrowUpRight className="float-right text-[#cba6e8]" size={18} />
              <h3 className="text-lg">{title}</h3>
              <p className="qt-body mt-2">{desc}</p>
            </button>
          ))}
        </div>
      </section>
      <PrivacyAndFaqSection />
      <SiteFooter onNavigate={onNavigate} />
    </main>
  );
}

const FAQ_ITEMS = [
  {
    q: 'Where are recordings saved?',
    a: 'Your browser keeps the three most recent recordings in its local database. Open History to play, download or delete a recording.',
  },
  {
    q: 'How are answers checked?',
    a: 'Without a key, the report estimates concept coverage from your words. A live model can review reasoning but can make mistakes. Check technical claims against documentation and try a small test case.',
  },
  {
    q: 'What does the camera measure?',
    a: 'Reports review answer coverage. Pace and pause counts offer delivery practice, and face framing offers a camera check. They do not measure personality.',
  },
  {
    q: 'Do I need an API key?',
    a: 'Practice works without an API key. On localhost, optional Gemini, Groq or OpenRouter keys enable model-generated questions and feedback. Providers have their own usage limits.',
  },
  {
    q: 'What if dictation or fullscreen stops?',
    a: 'If dictation fails, try the mic again or type your answer. Fullscreen exits are logged where supported. You can always leave using browser controls.',
  },
];

function PrivacyAndFaqSection() {
  const [openFaq, setOpenFaq] = useState(-1);

  return (
    <section className="border-t border-white/10 bg-[#07060b] px-6 py-16 text-white">
      <div className="mx-auto max-w-6xl space-y-14">
        {/* Interactive Frequently Asked Questions (Smooth Grid Accordion CSS + Exact Alignment) */}
        <div className="grid items-start gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="text-3xl font-medium tracking-tight">Common questions</h2>
            <p className="mt-3 text-sm text-white/60">
              Learn what gets saved and how feedback works.
            </p>
          </div>
          <div className="faq-list lg:col-span-8">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="faq-item" data-open={isOpen ? 'true' : 'false'}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="faq-trigger"
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${idx}`}
                  >
                    <span className="faq-index">{String(idx + 1).padStart(2, '0')}</span>
                    <span className="faq-question">{item.q}</span>
                    <ChevronDown size={17} className="faq-chevron" />
                  </button>
                  <div
                    id={`faq-panel-${idx}`}
                    className="faq-panel"
                    role="region"
                    aria-hidden={!isOpen}
                  >
                    <div className="faq-panel-inner">
                      <div className="faq-answer-wrap">
                        <p className="faq-answer">{item.a}</p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

const scenes = [
  [
    'The question',
    'Start with a real project',
    'The interviewer uses your resume and role to ask what you did and why it mattered.',
  ],
  [
    'The interview',
    'Take time to answer',
    'Speak at your own pace. Finish your answer when you are ready for a follow-up or the next question.',
  ],
  [
    'The report',
    'Review the evidence',
    'After the interview, compare your answer with the feedback. Pick one change and rehearse again.',
  ],
];

function Walkthrough({ persona }) {
  const ref = useRef(null);
  const [stage, setStage] = useState(0);
  const [typed, setTyped] = useState(0);
  const question = 'How did you make the dashboard load faster?';
  useEffect(() => {
    const items = ref.current.querySelectorAll('[data-scene]');
    if (
      !window.IntersectionObserver ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setTyped(question.length);
      return;
    }
    let timer;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const index = Number(entry.target.dataset.scene);
          setStage(index);
          if (index === 0 && !timer) {
            let i = 0;
            timer = setInterval(() => {
              setTyped(++i);
              if (i >= question.length) clearInterval(timer);
            }, 42);
          }
        }
      },
      { rootMargin: '-32% 0px -32% 0px' },
    );
    items.forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, []);
  return (
    <section ref={ref} className="tour" aria-label="How the interview works" id="preview">
      <div className="tour-index">
        <p className="pixel-greeting text-[#d3acfb]">Studio preview</p>
        <h2 className="mt-4 text-4xl tracking-tight">Inside a mock interview</h2>
        <nav aria-label="Preview steps">
          {scenes.map(([title], i) => (
            <button
              key={title}
              onClick={() =>
                document.getElementById('scene-' + i)?.scrollIntoView({ block: 'center' })
              }
              aria-current={stage === i ? 'step' : undefined}
            >
              <span>0{i + 1}</span>
              {title}
            </button>
          ))}
        </nav>
      </div>
      <div className="min-w-0">
        {scenes.map(([label, title, copy], i) => (
          <article
            key={label}
            id={'scene-' + i}
            data-scene={i}
            className={stage === i ? 'in-view' : ''}
          >
            <div className="tour-screen qt-panel">
              <div className="flex items-center justify-between text-xs text-white/70">
                <span className="font-mono text-[#e1f534]">0{i + 1} / 03</span>Sample · {label}
              </div>
              {i === 0 ? (
                <div className="my-auto py-6">
                  <p className="qt-caption mb-4">Full-stack engineer · Project deep dive</p>
                  <h3
                    aria-label={question}
                    className="text-2xl sm:text-4xl tracking-tight min-h-[3.6em]"
                  >
                    <span aria-hidden="true">
                      {question.slice(0, typed)}
                      <span className="text-[#e1f534]">▍</span>
                    </span>
                  </h3>
                </div>
              ) : i === 1 ? (
                <div className="flex flex-col sm:flex-row items-center gap-6 my-auto py-4">
                  <img
                    loading="lazy"
                    alt="Interviewer"
                    className="rounded-xl w-28 sm:w-2/5 aspect-square object-cover grayscale"
                    src={'/models/interviewer-bust-' + persona + '.jpg'}
                  />
                  <div>
                    <p className="text-[#5fd6a8] text-sm">Your turn</p>
                    <div aria-hidden="true" className="my-4 h-10 flex items-center gap-1">
                      {Array.from({ length: 24 }, (_, j) => (
                        <i
                          key={j}
                          className="w-1 rounded bg-[#5fd6a8]"
                          style={{
                            height: 8 + Math.abs(Math.sin(j * 1.76)) * 28,
                            animationDelay: -j * 0.11 + 's',
                          }}
                        />
                      ))}
                    </div>
                    <p>“I traced the delay to a repeated query and cached the result.”</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 my-auto py-5">
                  {[
                    ['What worked', 'You named the bottleneck and explained your fix.'],
                    ['What was missing', 'How did you verify the page was faster?'],
                    ['Try next', 'Compare load times before and after using the same dataset.'],
                  ].map(([a, b]) => (
                    <div className="border-l-2 border-[#cba6e8] pl-4 last:border-[#e1f534]" key={a}>
                      <p className="text-sm text-[#d3acfb]">{a}</p>
                      <p>{b}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <h3 className="qt-h2 mt-6">{title}</h3>
            <p className="qt-body mt-2">{copy}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
function SiteFooter({ onNavigate }) {
  const groups = [
    [
      'Practice',
      [
        ['Mock interview', 'setup'],
        ['Resume & ATS', 'resume'],
        ['Roadmap', 'resume', 'roadmap'],
        ['Timed tests', 'tests'],
        ['Resume & job', 'questions'],
        ['Companies', 'questions', 'companies'],
        ['Aptitude', 'questions', 'aptitude'],
        ['Assessments', 'assessments'],
        ['Solo coding drills', 'questions', 'trial'],
      ],
    ],
    [
      'Review',
      [
        ['Latest report', 'report'],
        ['Recordings', 'history'],
        ['Progress', 'history', 'progress'],
      ],
    ],
    [
      'Resources',
      [
        ['Research', 'research'],
        ['API keys', 'research', 'api-keys'],
        ['Data flow', 'research', 'data-flow'],
      ],
    ],
  ];
  return (
    <footer className="border-t border-white/10 bg-[#0c0b11] px-5 py-12">
      <div className="mx-auto max-w-6xl grid grid-cols-2 gap-8 md:grid-cols-4">
        <div>
          <Logo size={28} showText />
          <p className="qt-caption mt-3">© {new Date().getFullYear()} Rehearse Lift</p>
          <button
            className="inline-block mt-5 text-sm text-[#e1f534]"
            onClick={() => window.scrollTo(0, 0)}
          >
            Back to top ↑
          </button>
        </div>
        {groups.map(([name, links]) => (
          <nav aria-label={name + ' links'} key={name} className="flex flex-col items-start">
            <h3 className="font-medium mb-3">{name}</h3>
            {links.map(([title, route, page]) => (
              <button
                key={title}
                className="py-2 text-left text-sm text-white/70 hover:text-[#e1f534]"
                onClick={() => onNavigate(route, page)}
              >
                {title}
              </button>
            ))}
          </nav>
        ))}
      </div>
    </footer>
  );
}
