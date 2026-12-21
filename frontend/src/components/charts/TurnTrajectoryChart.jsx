import React, { useEffect, useState } from 'react';

function verdictColor(verdict = '') {
  const lower = String(verdict).toLowerCase();
  if (lower.includes('incorrect') || lower.includes('off-topic') || lower.includes('unanswered'))
    return '#FF8A9B';
  if (lower.includes('partial') || lower.includes('weak') || lower.includes('incomplete'))
    return '#F5B942';
  return '#5FD6A8';
}

/** Animated Q1 -> Qn score trajectory chart with target line and verdict color markers. */
export default function TurnTrajectoryChart({ reviews = [] }) {
  const [reveal, setReveal] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? 1
      : 0,
  );

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setReveal(1);
      return undefined;
    }
    setReveal(0);
    let rafId = null;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 720);
      setReveal(1 - Math.pow(1 - t, 3));
      if (t < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [reviews]);

  if (!Array.isArray(reviews) || reviews.length === 0) {
    return (
      <div className="flex h-[220px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-black/25 p-5 text-center">
        <p className="qt-caption">
          Submit at least one spoken answer to plot your turn-by-turn trajectory.
        </p>
      </div>
    );
  }

  const W = 540;
  const H = 228;
  const padL = 42;
  const padR = 24;
  const padT = 26;
  const padB = 34;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const xFor = (i) =>
    reviews.length === 1 ? padL + innerW / 2 : padL + (i / (reviews.length - 1)) * innerW;
  const yFor = (score) =>
    padT + innerH - (Math.max(0, Math.min(100, Number(score) || 0)) / 100) * innerH;

  const linePath = reviews
    .map(
      (q, i) =>
        `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor((q.score ?? 0) * reveal).toFixed(1)}`,
    )
    .join(' ');
  const areaPath =
    reviews.length >= 2
      ? `${linePath} L ${xFor(reviews.length - 1).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${xFor(0).toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-[228px] w-full"
        role="img"
        aria-label="Turn-by-turn question accuracy score chart"
      >
        <defs>
          <linearGradient id="turnAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E1F534" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#E1F534" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 50, 70, 100].map((tick) => (
          <g key={tick}>
            <line
              x1={padL}
              y1={yFor(tick)}
              x2={W - padR}
              y2={yFor(tick)}
              stroke={tick === 70 ? 'rgba(95,214,168,0.45)' : 'rgba(255,255,255,0.08)'}
              strokeDasharray={tick === 70 ? '4 4' : undefined}
            />
            <text
              x={padL - 8}
              y={yFor(tick) + 4}
              textAnchor="end"
              fontSize="10.5"
              fill={tick === 70 ? '#5FD6A8' : '#9A97A6'}
            >
              {tick}
            </text>
          </g>
        ))}

        {areaPath && <path d={areaPath} fill="url(#turnAreaGrad)" />}
        {reviews.length >= 2 && (
          <path
            d={linePath}
            fill="none"
            stroke="#E1F534"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {reviews.map((q, i) => {
          const val = Number(q.score ?? 0);
          const cx = xFor(i);
          const cy = yFor(val * reveal);
          const color = verdictColor(q.correctness_verdict || q.verdict);
          return (
            <g key={q.question_id || i}>
              <line
                x1={cx}
                y1={padT + innerH}
                x2={cx}
                y2={cy}
                stroke="rgba(255,255,255,0.07)"
                strokeWidth="1"
              />
              <circle cx={cx} cy={cy} r="5.5" fill={color} stroke="#0b0b0f" strokeWidth="1.5" />
              <text
                x={cx}
                y={Math.max(14, cy - 11)}
                textAnchor="middle"
                fontSize="11"
                fontWeight="500"
                fill="#F4F4F6"
              >
                {val}
              </text>
              <text x={cx} y={H - 10} textAnchor="middle" fontSize="11" fill="#9A97A6">
                Q{i + 1}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-1 flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#9A97A6]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#5FD6A8]" /> Strong
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#F5B942]" /> Partial
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#FF8A9B]" /> Off-topic / weak
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0 w-3 border-t border-dashed border-[#5FD6A8]" /> 70 target
        </span>
      </div>
    </div>
  );
}
