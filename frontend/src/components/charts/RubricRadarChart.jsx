import React, { useEffect, useState } from 'react';

const DEFAULT_AXES = [
  { key: 'technical_depth', label: 'Technical', angleDeg: -90 },
  { key: 'relevance', label: 'Relevance', angleDeg: 0 },
  { key: 'body_language', label: 'Body Lang', angleDeg: 90 },
  { key: 'confidence', label: 'Confidence', angleDeg: 180 },
];

/** Animated 4-axis SVG spider/radar chart comparing the four interview rubric dimensions. */
export default function RubricRadarChart({ dimensions = {} }) {
  const [progress, setProgress] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? 1
      : 0,
  );

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setProgress(1);
      return undefined;
    }
    setProgress(0);
    let rafId = null;
    const start = performance.now();
    const run = (now) => {
      const t = Math.min(1, (now - start) / 760);
      setProgress(1 - Math.pow(1 - t, 3));
      if (t < 1) rafId = requestAnimationFrame(run);
    };
    rafId = requestAnimationFrame(run);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [dimensions]);

  const cx = 170;
  const cy = 128;
  const maxR = 84;
  const rings = [25, 50, 75, 100];

  const pt = (val, deg) => {
    const rad = (deg * Math.PI) / 180;
    const r = (Math.max(0, Math.min(100, val)) / 100) * maxR;
    return [cx + Math.cos(rad) * r, cy + Math.sin(rad) * r];
  };

  const axes = DEFAULT_AXES.map((a) => {
    const dim = dimensions[a.key];
    const measured = Boolean(dim?.measured && dim?.score !== null && dim?.score !== undefined);
    const val = measured ? Math.max(0, Math.min(100, Number(dim.score))) : 0;
    return { ...a, measured, val, animatedVal: val * progress };
  });

  const dataPoly = axes
    .map((a) =>
      pt(a.animatedVal, a.angleDeg)
        .map((n) => n.toFixed(1))
        .join(','),
    )
    .join(' ');
  const targetPoly = axes
    .map((a) =>
      pt(75, a.angleDeg)
        .map((n) => n.toFixed(1))
        .join(','),
    )
    .join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 340 256"
        className="h-[240px] w-full max-w-[340px]"
        role="img"
        aria-label="Four-axis interview rubric radar chart comparing Technical Depth, Relevance, Confidence, and Body Language"
      >
        <defs>
          <radialGradient id="radarFill" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#E1F534" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#CBA6E8" stopOpacity="0.16" />
          </radialGradient>
        </defs>

        {rings.map((ring) => (
          <polygon
            key={ring}
            points={axes
              .map((a) =>
                pt(ring, a.angleDeg)
                  .map((n) => n.toFixed(1))
                  .join(','),
              )
              .join(' ')}
            fill="none"
            stroke="rgba(255,255,255,0.09)"
            strokeWidth={ring === 100 ? '1.2' : '1'}
          />
        ))}

        {/* Target 75 benchmark polygon */}
        <polygon
          points={targetPoly}
          fill="none"
          stroke="#5FD6A8"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />

        {/* Spokes */}
        {axes.map((a) => {
          const [x2, y2] = pt(100, a.angleDeg);
          return (
            <line
              key={a.key}
              x1={cx}
              y1={cy}
              x2={x2}
              y2={y2}
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="1"
            />
          );
        })}

        {/* Actual score shape */}
        <polygon
          points={dataPoly}
          fill="url(#radarFill)"
          stroke="#CBA6E8"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/* Dots & Labels */}
        {axes.map((a) => {
          const [dx, dy] = pt(a.animatedVal, a.angleDeg);
          const [lx, ly] = pt(124, a.angleDeg);
          const anchor = a.angleDeg === 0 ? 'start' : a.angleDeg === 180 ? 'end' : 'middle';
          const textX = a.angleDeg === 0 ? lx - 12 : a.angleDeg === 180 ? lx + 12 : lx;
          const textY = a.angleDeg === -90 ? ly + 4 : a.angleDeg === 90 ? ly + 4 : ly;
          return (
            <g key={a.key}>
              {a.measured ? (
                <circle
                  cx={dx}
                  cy={dy}
                  r="4.5"
                  fill={a.val >= 75 ? '#E1F534' : a.val >= 50 ? '#5FD6A8' : '#F5B942'}
                  stroke="#0b0b0f"
                  strokeWidth="1.5"
                />
              ) : (
                <circle
                  cx={dx}
                  cy={dy}
                  r="4"
                  fill="#131319"
                  stroke="#9A97A6"
                  strokeWidth="1.5"
                  strokeDasharray="2 2"
                />
              )}
              <text
                x={textX}
                y={textY - 4}
                textAnchor={anchor}
                fontSize="11.5"
                fontWeight="500"
                fill="#F4F4F6"
              >
                {a.label}
              </text>
              <text
                x={textX}
                y={textY + 11}
                textAnchor={anchor}
                fontSize="11"
                fill={a.measured ? '#CBA6E8' : '#9A97A6'}
              >
                {a.measured ? `${a.val}/100` : 'n/a'}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-1 flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#9A97A6]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#CBA6E8]" /> Your session
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0 w-3 border-t border-dashed border-[#5FD6A8]" /> 75 target benchmark
        </span>
      </div>
    </div>
  );
}
