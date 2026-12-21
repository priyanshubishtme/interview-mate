import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';

export function getScoreBand(score) {
  if (score === null || score === undefined || Number.isNaN(Number(score))) {
    return {
      label: 'Insufficient audio',
      color: 'text-[var(--text-secondary)]',
      stroke: '#9A97A6',
      bar: '#9A97A6',
      Icon: Info,
      summary:
        'Too little spoken audio was captured to calculate a fair score, so no number was guessed.',
    };
  }
  const n = Number(score);
  if (n >= 80) {
    return {
      label: 'Interview ready',
      color: 'text-[var(--status-success)]',
      stroke: '#5FD6A8',
      bar: '#5FD6A8',
      Icon: CheckCircle2,
      summary: 'Strong technical accuracy and steady vocal delivery across evaluated turns.',
    };
  }
  if (n >= 65) {
    return {
      label: 'Solid foundation',
      color: 'text-[var(--status-success)]',
      stroke: '#5FD6A8',
      bar: '#5FD6A8',
      Icon: CheckCircle2,
      summary: 'Core concepts covered well. Tightening the missed items below lifts precision.',
    };
  }
  if (n >= 40) {
    return {
      label: 'Developing',
      color: 'text-[var(--status-warning)]',
      stroke: '#F5B942',
      bar: '#F5B942',
      Icon: AlertTriangle,
      summary: 'Partial coverage observed. Add concrete mechanisms, trade-offs, and metrics.',
    };
  }
  return {
    label: 'Needs focus',
    color: 'text-[var(--status-danger)]',
    stroke: '#FF8A9B',
    bar: '#FF8A9B',
    Icon: XCircle,
    summary: 'Most answers missed expected concepts, were too brief, or drifted off-topic.',
  };
}

/** Smoothly animated score count-up & radial SVG ring (respects prefers-reduced-motion). */
export default function ScoreRing({ score, size = 124, label = 'Zero-base strict rubric' }) {
  const measured = score !== null && score !== undefined && !Number.isNaN(Number(score));
  const target = measured ? Math.max(0, Math.min(100, Number(score))) : 0;
  const band = getScoreBand(score);
  const BandIcon = band.Icon;

  const [displayVal, setDisplayVal] = useState(() => {
    if (!measured) return 0;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return target;
    }
    return 0;
  });

  useEffect(() => {
    if (!measured) {
      setDisplayVal(0);
      return undefined;
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setDisplayVal(target);
      return undefined;
    }

    let rafId = null;
    const duration = 880;
    const started = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayVal(target * eased);
      if (t < 1) rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [measured, target]);

  const r = 46;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - displayVal / 100);

  return (
    <div className="flex items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          viewBox="0 0 116 116"
          className="h-full w-full -rotate-90"
          role="img"
          aria-label={measured ? `Overall score ${target} out of 100` : 'Score unmeasured'}
        >
          <defs>
            <linearGradient id="scoreRingGlow" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={band.stroke} />
              <stop offset="100%" stopColor={target >= 75 ? '#E1F534' : band.stroke} />
            </linearGradient>
          </defs>
          <circle
            cx="58"
            cy="58"
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.10)"
            strokeWidth="7.5"
          />
          {measured && (
            <circle
              cx="58"
              cy="58"
              r={r}
              fill="none"
              stroke="url(#scoreRingGlow)"
              strokeWidth="7.5"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={offset}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[1.9rem] font-medium leading-none tabular-nums text-white">
            {measured ? Math.round(displayVal) : '—'}
          </span>
          <span className="qt-caption mt-0.5">{measured ? '/ 100' : 'n/a'}</span>
        </div>
      </div>
      <div>
        <p className={`inline-flex items-center gap-1.5 text-[1rem] font-medium ${band.color}`}>
          <BandIcon size={16} aria-hidden="true" />
          <span>{band.label}</span>
        </p>
        {label && <p className="qt-caption mt-1 max-w-[200px]">{label}</p>}
      </div>
    </div>
  );
}
