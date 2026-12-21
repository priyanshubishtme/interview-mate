import React, { useEffect, useState } from 'react';
import { LayoutGrid, X } from 'lucide-react';
import Logo from './Logo';

const STATUS_META = {
  ready: { color: '#5FD6A8', label: 'Ready' },
  listening: { color: '#5FD6A8', label: 'Your Turn · Listening' },
  thinking: { color: '#F5B942', label: 'Thinking' },
  speaking: { color: '#CBA6E8', label: 'Interviewer Speaking' },
};

export default function Navbar({
  route,
  onNavigate,
  status = 'ready',
  interviewMeta = null, // { questionLabel, elapsedLabel, onEnd }
}) {
  const [clock, setClock] = useState(() => new Date());
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const hh = String(clock.getHours()).padStart(2, '0');
  const mm = String(clock.getMinutes()).padStart(2, '0');
  const ss = String(clock.getSeconds()).padStart(2, '0');
  const meta = STATUS_META[status] || STATUS_META.ready;

  const jumpToShowcase = () => {
    setMenuOpen(false);
    if (route !== 'landing') {
      onNavigate('landing');
      setTimeout(() => {
        document.getElementById('showcase')?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      document.getElementById('showcase')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Strict minimal distraction-free bar INSIDE the Interview Room (no Landing/Setup/Report links!)
  if (interviewMeta) {
    return (
      <header className="pointer-events-none fixed left-0 right-0 top-4 z-50 flex justify-center px-3">
        <div className="glass-pill pointer-events-auto flex items-center gap-3.5 rounded-[10px] px-3 py-1.5 text-[12px] text-white">
          <Logo size={20} />
          <span className="h-3.5 w-px bg-white/15" />
          <span className="font-medium tabular-nums text-[#E1F534]">{interviewMeta.questionLabel}</span>
          <span className="h-3.5 w-px bg-white/15" />
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span
              className={`h-2 w-2 rounded-full ${status === 'listening' || status === 'speaking' ? 'status-dot-pulse' : ''}`}
              style={{ backgroundColor: meta.color }}
            />
            <span className="text-white/95">{meta.label}</span>
          </div>
          <span className="h-3.5 w-px bg-white/15" />
          <span className="tabular-nums text-[#A8A4B3]">{interviewMeta.elapsedLabel}</span>
        </div>
      </header>
    );
  }

  return (
    <header className="pointer-events-none fixed left-0 right-0 top-4 z-50 flex justify-center px-3">
      <nav
        aria-label="Primary navigation"
        className="glass-pill pointer-events-auto flex items-center gap-3 rounded-[10px] px-2.5 py-1.5 text-[12px] text-white sm:gap-4"
      >
        {/* Logo + quick nav */}
        <button
          type="button"
          onClick={() => {
            if (route === 'landing') window.scrollTo({ top: 0, behavior: 'smooth' });
            else onNavigate('landing');
          }}
          aria-label="InterviewMate Home"
          className="flex items-center gap-2 rounded-[6px] px-1 py-0.5 transition hover:bg-white/10"
        >
          <Logo size={20} />
        </button>

        {/* Live clock (seconds dimmer) */}
        <span className="hidden font-medium tracking-tight text-white/90 tabular-nums sm:inline">
          {hh}:{mm}
          <span className="text-[#A8A4B3]">:{ss}</span>
        </span>

        <span className="hidden h-3.5 w-px bg-white/15 sm:block" />

        {/* Mint status dot + Ready */}
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: meta.color }} />
          <span className="text-[12px] text-white/90">{meta.label}</span>
        </div>

        {/* Clean merged nav links: Showcase · Report · History */}
        <div className="hidden items-center gap-4 md:flex">
          <span className="h-3.5 w-px bg-white/15" />
          <button
            type="button"
            onClick={jumpToShowcase}
            className="text-[#D4D0DC] transition hover:text-white"
          >
            Showcase
          </button>
          <button
            type="button"
            onClick={() => onNavigate('questions')}
            className={`transition hover:text-white ${route === 'questions' ? 'text-white' : 'text-[#D4D0DC]'}`}
          >
            Questions
          </button>
          <button
            type="button"
            onClick={() => onNavigate('report')}
            className={`transition hover:text-white ${route === 'report' ? 'text-white' : 'text-[#D4D0DC]'}`}
          >
            Report
          </button>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className={`transition hover:text-white ${route === 'history' ? 'text-white' : 'text-[#D4D0DC]'}`}
          >
            History
          </button>
          <button
            type="button"
            onClick={() => onNavigate('research')}
            className={`transition hover:text-white ${route === 'research' ? 'text-white' : 'text-[#D4D0DC]'}`}
          >
            Research
          </button>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Navigation menu"
          className="flex h-7 w-7 items-center justify-center rounded-[6px] text-white/90 hover:bg-white/10 md:hidden"
        >
          {menuOpen ? <X size={15} /> : <LayoutGrid size={15} />}
        </button>

        {/* Setup + Start Interview */}
        <div className="flex items-center gap-2 pl-1">
          <button
            type="button"
            onClick={() => onNavigate('setup')}
            className={`hidden rounded-[8px] px-2.5 py-1 transition hover:bg-white/10 hover:text-white sm:inline-block ${
              route === 'setup' ? 'text-white' : 'text-[#D4D0DC]'
            }`}
          >
            Setup
          </button>
          <button
            type="button"
            onClick={() => onNavigate('setup')}
            className="whitespace-nowrap rounded-[8px] bg-[#E1F534] px-3 py-1.5 font-medium text-[#111114] transition hover:brightness-95 active:scale-[0.97]"
          >
            Start Interview
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div className="glass-pill pointer-events-auto absolute top-14 flex w-56 flex-col gap-1 rounded-[12px] p-2 text-[13px] md:hidden">
          {[
            ['landing', 'Showcase'],
            ['questions', 'Question Prep Sheet'],
            ['setup', 'Live Interview Setup'],
            ['report', 'Report'],
            ['history', 'History Vault'],
            ['research', 'Research & API Guide'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onNavigate(key);
              }}
              className={`rounded-[8px] px-3 py-2 text-left transition hover:bg-white/10 ${
                route === key ? 'bg-white/10 text-[#E1F534]' : 'text-white/90'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
