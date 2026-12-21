import React, { useEffect, useState } from 'react';
import { LayoutGrid, X } from 'lucide-react';

const STATUS_META = {
  ready: { color: '#5FD6A8', label: 'Ready' },
  listening: { color: '#5FD6A8', label: 'Listening' },
  thinking: { color: '#F5B942', label: 'Thinking' },
  speaking: { color: '#CBA6E8', label: 'Speaking' },
};

export default function Navbar({
  route,
  onNavigate,
  status = 'ready',
  interviewMeta = null, // { questionLabel, elapsedLabel }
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

  const jumpToSection = (sectionId) => {
    setMenuOpen(false);
    if (route !== 'landing') {
      onNavigate('landing');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="pointer-events-none fixed left-0 right-0 top-4 z-50 flex justify-center px-3">
      <nav
        aria-label="Primary navigation"
        className="glass-pill pointer-events-auto flex items-center gap-3 rounded-[10px] px-2.5 py-1.5 text-[12px] text-white sm:gap-4"
      >
        {/* Dot-grid button */}
        <button
          type="button"
          onClick={() => {
            if (route === 'landing') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
              setMenuOpen((v) => !v);
            }
          }}
          aria-label="Home and navigation menu"
          className="flex h-7 w-7 items-center justify-center rounded-[6px] text-white/90 transition hover:bg-white/10"
        >
          {menuOpen ? <X size={15} /> : <LayoutGrid size={15} />}
        </button>

        {/* Live clock (seconds dimmer) */}
        <span className="hidden font-medium tracking-tight text-white/90 tabular-nums sm:inline">
          {hh}:{mm}
          <span className="text-[#A19DAA]">:{ss}</span>
        </span>

        <span className="hidden h-3.5 w-px bg-white/15 sm:block" />

        {/* Mint status dot + live state */}
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span
            className={`h-2 w-2 rounded-full ${status === 'listening' || status === 'speaking' ? 'status-dot-pulse' : ''}`}
            style={{ backgroundColor: meta.color }}
          />
          <span className="text-[12px] text-white/90">
            {interviewMeta ? `${interviewMeta.questionLabel} · ${meta.label}` : meta.label}
          </span>
        </div>

        {/* Center text links or live interview timer */}
        {interviewMeta ? (
          <>
            <span className="h-3.5 w-px bg-white/15" />
            <span className="tabular-nums text-[#E1F534]">{interviewMeta.elapsedLabel}</span>
          </>
        ) : (
          <div className="hidden items-center gap-4 md:flex">
            <span className="h-3.5 w-px bg-white/15" />
            <button
              type="button"
              onClick={() => jumpToSection('showcase')}
              className="text-[#D4D0DC] transition hover:text-white"
            >
              Showcase
            </button>
            <button
              type="button"
              onClick={() => jumpToSection('feature-a')}
              className="text-[#D4D0DC] transition hover:text-white"
            >
              Features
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
          </div>
        )}

        {/* Right actions */}
        {!interviewMeta && (
          <div className="flex items-center gap-2 pl-1">
            <button
              type="button"
              onClick={() => onNavigate('setup')}
              className="hidden rounded-[8px] px-2.5 py-1 text-[#D4D0DC] transition hover:bg-white/10 hover:text-white sm:inline-block"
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
        )}
      </nav>

      {/* Quick drawer when dot-grid clicked off-home */}
      {menuOpen && (
        <div className="glass-pill pointer-events-auto absolute top-14 flex w-56 flex-col gap-1 rounded-[12px] p-2 text-[13px]">
          {[
            ['landing', 'Landing'],
            ['setup', 'Setup & Resume'],
            ['check', 'Device Check'],
            ['report', 'Latest Report'],
            ['history', 'Local Recordings & Vault'],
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
