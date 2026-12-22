import { currentAccount } from '../lib/account';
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
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event) => {
      if (
        event.key === 'Escape' ||
        (event.type === 'pointerdown' && !event.target.closest('header'))
      )
        setMenuOpen(false);
    };
    document.addEventListener('keydown', close);
    document.addEventListener('pointerdown', close);
    return () => {
      document.removeEventListener('keydown', close);
      document.removeEventListener('pointerdown', close);
    };
  }, [menuOpen]);
  const meta = STATUS_META[status] || STATUS_META.ready;
  const jumpToShowcase = () => {
    setMenuOpen(false);
    if (route !== 'landing') {
      onNavigate('landing', 'showcase');
    } else {
      document.getElementById('showcase')?.scrollIntoView({ block: 'start' });
    }
  };

  // Strict minimal distraction-free bar INSIDE the Interview Room (no Landing/Setup/Report links!)
  if (interviewMeta) {
    return (
      <header className="pointer-events-none absolute left-0 right-0 top-4 z-50 flex justify-center px-3">
        <div className="glass-pill pointer-events-auto flex items-center gap-3.5 rounded-[10px] px-3 py-1.5 text-[12px] text-white">
          <Logo size={20} showText />
          <span className="h-3.5 w-px bg-white/15" />
          <span className="font-medium tabular-nums text-[#E1F534]">
            {interviewMeta.questionLabel}
          </span>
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
    <header className="pointer-events-none absolute left-0 right-0 top-4 z-50 flex justify-center px-3">
      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto flex w-full max-w-6xl justify-between items-center gap-1 rounded-2xl border border-white/10 bg-[#121117] shadow-lg px-4 py-2 text-[12px] text-white sm:gap-4"
      >
        {/* Logo + quick nav */}
        <button
          type="button"
          onClick={() => {
            setMenuOpen(false);
            if (route === 'landing') window.scrollTo({ top: 0, behavior: 'smooth' });
            else onNavigate('landing');
          }}
          aria-label="Rehearse Lift Home"
          className="flex items-center gap-2 rounded-[6px] px-1 py-0.5 transition hover:bg-white/10"
        >
          <Logo size={20} showText />
        </button>

        {/* Clean nav links: Showcase · Questions · Report · History · Research */}
        <div className="hidden items-center gap-1 lg:flex">
          <span className="mr-2 h-3.5 w-px bg-white/15" />
          {[
            ['preview', 'How it works', () => document.getElementById('preview')?.scrollIntoView()],
            ['showcase', 'Practice', jumpToShowcase],
            ['questions', 'Question prep', () => onNavigate('questions')],
            ['report', 'Report', () => onNavigate('report')],
            ['history', 'History', () => onNavigate('history')],
            ['research', 'Research', () => onNavigate('research')],
            ['profile', currentAccount() ? 'Profile' : 'Sign in', () => onNavigate('profile')],
          ].map(([key, label, fn]) => {
            const active = route === key;
            return (
              <button
                key={key}
                type="button"
                onClick={fn}
                className={`rounded-[7px] px-2.5 py-1.5 text-[13px] transition ${
                  active
                    ? 'bg-white/10 font-medium text-[#e1f534]'
                    : 'text-[#C8C5D4] hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-label="Navigation menu"
          className="flex h-10 w-10 order-last items-center justify-center rounded-[6px] text-white/90 hover:bg-white/10 lg:hidden"
        >
          {menuOpen ? <X size={15} /> : <LayoutGrid size={15} />}
        </button>

        {route !== 'setup' && route !== 'check' && (
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onNavigate('setup');
              }}
              className="whitespace-nowrap rounded-[8px] bg-[#E1F534] min-h-10 px-3 py-1.5 font-medium text-[#111114] transition hover:brightness-95 active:scale-[0.97]"
            >
              <span className="sm:hidden">Start</span>
              <span className="hidden sm:inline">Start Interview</span>
            </button>
          </div>
        )}
      </nav>

      {menuOpen && (
        <div className="glass-pill pointer-events-auto absolute right-3 top-16 max-h-[75dvh] overflow-y-auto flex w-56 flex-col gap-1 rounded-[12px] p-2 text-[13px] lg:hidden">
          {[
            ['landing', 'Home'],
            ['preview', 'How it works'],
            ['questions', 'Question Prep Sheet'],
            ['showcase', 'Practice'],
            ['report', 'Report'],
            ['history', 'History Vault'],
            ['research', 'Research & API Keys'],
            ['profile', currentAccount() ? 'Profile' : 'Sign in or sign up'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setMenuOpen(false);
                if (key === 'preview') document.getElementById('preview')?.scrollIntoView();
                else if (key === 'showcase') jumpToShowcase();
                else onNavigate(key);
              }}
              className={`rounded-[8px] min-h-11 px-3 py-2 text-left transition hover:bg-white/10 ${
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
