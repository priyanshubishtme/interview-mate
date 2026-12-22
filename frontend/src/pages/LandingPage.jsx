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
      <section id="showcase" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-14">
        <h2 className="mb-6 text-3xl tracking-tight">Choose a practice session</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            [
              'Company questions',
              '70 prompts with answer outlines and sample papers.',
              'companies',
            ],
            ['Aptitude practice', '36 drills, a formula sheet and worked answers.', 'aptitude'],
            [
              'Resume rehearsal',
              'Build an editable question sheet for your target role.',
              'resume',
            ],
          ].map(([title, desc, id]) => (
            <button
              key={id}
              className="qt-panel group p-6 text-left hover:border-[#cba6e8]"
              onClick={() => onNavigate('questions', id)}
            >
              <ArrowUpRight className="float-right text-[#cba6e8]" size={18} />
              <h3 className="text-lg">{title}</h3>
              <p className="qt-body mt-2">{desc}</p>
            </button>
          ))}
        </div>
      </section>
      <PrivacyAndFaqSection onNavigate={onNavigate} />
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

function PrivacyAndFaqSection({ onNavigate }) {
  const [openFaq, setOpenFaq] = useState(-1);

  return (
    <section className="border-t border-white/10 bg-[#07060b] px-6 py-16 text-white">
      <div className="mx-auto max-w-6xl space-y-14">
        {/* Interactive Frequently Asked Questions (Smooth Grid Accordion CSS + Exact Alignment) */}
        <div className="grid items-start gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4 lg:sticky lg:top-28">
            <h2 className="text-3xl font-medium tracking-tight">Common questions</h2>
            <p className="mt-3 text-sm text-white/60">
              Learn what gets saved and how feedback works.
            </p>
            <button className="qt-btn-primary mt-5" onClick={() => onNavigate('setup')}>
              Start a mock →
            </button>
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

function SiteFooter({ onNavigate }) {
  const links = [
    ['setup', 'Live interview'],
    ['questions', 'Questions'],
    ['history', 'History'],
    ['research', 'Research'],
    ['report', 'Report'],
  ];

  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-[#040406] px-6 pb-8 pt-10 text-white">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{ background: 'linear-gradient(90deg, transparent, #CBA6E8, #E1F534, transparent)' }}
      />
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-6 border-b border-white/10 pb-6">
          <div className="max-w-sm">
            <Logo size={30} showText />
            <p className="mt-3 text-[13px] leading-relaxed text-[#9CA3AF]">
              Recordings stay on this device.
            </p>
          </div>
          <nav
            aria-label="Footer"
            className="flex flex-wrap gap-x-5 gap-y-3 text-sm text-[#D6D2E0]"
          >
            {links.map(([route, label]) => (
              <button
                key={route}
                type="button"
                onClick={() => onNavigate(route)}
                className="transition-colors hover:text-[#E1F534]"
              >
                {label}
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-5 text-xs text-white/50">© {new Date().getFullYear()} Rehearse Lift</div>
      </div>
    </footer>
  );
}
