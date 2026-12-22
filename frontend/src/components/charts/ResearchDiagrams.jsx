import React from 'react';

/**
 * Conceptual scientific SVG figures summarizing published mechanisms
 * referenced in ResearchPage.jsx. Zero fabricated numeric study values.
 */
export default function ResearchFigure({ articleId }) {
  return (
    <figure className="rounded-[18px] border border-white/10 bg-[#0d0c13] p-5 sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#CBA6E8]">
          Conceptual Figure
        </span>
        <span className="text-[11px] text-[#9A97A6]">
          Practice illustration · no study data plotted
        </span>
      </div>

      {articleId === 'mach-2013' && (
        <svg
          viewBox="0 0 640 164"
          className="w-full"
          role="img"
          aria-label="MIT MACH automated coaching feedback loop diagram"
        >
          <defs>
            <marker
              id="rfArrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M0 1 L10 5 L0 9 z" fill="#5FD6A8" />
            </marker>
          </defs>
          {[
            ['1. 3D Agent', 'Social presence', 'Spoken prompt + gaze', 18, '#CBA6E8'],
            ['2. Capture', 'Local sensors', 'Pace, fillers, framing', 176, '#5FD6A8'],
            ['3. Analytics', 'Visual debrief', 'Exact moments shown', 334, '#E1F534'],
            ['4. Next Rep', 'Focused fix', '1 micro-habit adjusted', 492, '#5FD6A8'],
          ].map(([t, s1, s2, x, c], i) => (
            <g key={t}>
              <rect
                x={x}
                y="30"
                width="130"
                height="84"
                rx="14"
                fill="#15141e"
                stroke={c}
                strokeOpacity="0.55"
                strokeWidth="1.4"
              />
              <text
                x={x + 65}
                y="58"
                textAnchor="middle"
                fontSize="13"
                fontWeight="600"
                fill="#FFFFFF"
              >
                {t}
              </text>
              <text x={x + 65} y="79" textAnchor="middle" fontSize="11" fill={c}>
                {s1}
              </text>
              <text x={x + 65} y="97" textAnchor="middle" fontSize="10" fill="#9A97A6">
                {s2}
              </text>
              {i < 3 && (
                <line
                  x1={x + 132}
                  y1="72"
                  x2={x + 156}
                  y2="72"
                  stroke="#5FD6A8"
                  strokeWidth="1.6"
                  markerEnd="url(#rfArrow)"
                />
              )}
            </g>
          ))}
          <path
            d="M557 116 L557 140 L83 140 L83 118"
            fill="none"
            stroke="rgba(225,245,52,0.45)"
            strokeWidth="1.4"
            strokeDasharray="5 5"
            markerEnd="url(#rfArrow)"
          />
          <text x="320" y="155" textAnchor="middle" fontSize="10.5" fill="#9A97A6">
            Repeated loop reduces blind spots compared to unrecorded solo practice
          </text>
        </svg>
      )}

      {articleId === 'roediger-2006' && (
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            'Study one example',
            'Close your notes',
            'Explain from memory',
            'Check and retry later',
          ].map((item, i) => (
            <li key={item} className="p-4 border rounded-xl border-white/10 bg-white/5">
              <span className="block font-mono text-[#e1f534] mb-2">0{i + 1}</span>
              {item}
            </li>
          ))}
        </ol>
      )}
      {articleId === 'ericsson-1993' && (
        <svg
          viewBox="0 0 640 165"
          className="w-full"
          role="img"
          aria-label="Deliberate practice cycle targeting weakest sub-skills"
        >
          {[
            ['Attempt Cold', 'Voice-only response', 22, '#CBA6E8'],
            ['Diagnostic Score', '0–100 concept check', 180, '#F5B942'],
            ['Isolate Gap', 'Missing concepts listed', 338, '#FF8A9B'],
            ['Targeted Drill', 'Retry in next session', 496, '#5FD6A8'],
          ].map(([t, sub, x, c], i) => (
            <g key={t}>
              <rect
                x={x}
                y="34"
                width="124"
                height="76"
                rx="38"
                fill="#15141e"
                stroke={c}
                strokeOpacity="0.65"
                strokeWidth="1.5"
              />
              <text
                x={x + 62}
                y="68"
                textAnchor="middle"
                fontSize="12.5"
                fontWeight="600"
                fill="#FFFFFF"
              >
                {t}
              </text>
              <text x={x + 62} y="88" textAnchor="middle" fontSize="10.5" fill="#9A97A6">
                {sub}
              </text>
              {i < 3 && (
                <text x={x + 141} y="77" textAnchor="middle" fontSize="16" fill="#E1F534">
                  →
                </text>
              )}
            </g>
          ))}
          <text x="320" y="142" textAnchor="middle" fontSize="11" fill="#9A97A6">
            Goal-directed feedback beats repeating the same unmeasured answers ten times
          </text>
        </svg>
      )}

      {articleId === 'mccarthy-2004' && (
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            'Notice a pause',
            'Replay the prompt',
            'Check audio and context',
            'Practise a clarification',
          ].map((item, i) => (
            <li key={item} className="p-4 border rounded-xl border-white/10 bg-white/5">
              <span className="block font-mono text-[#e1f534] mb-2">0{i + 1}</span>
              {item}
            </li>
          ))}
        </ol>
      )}
      {articleId === 'bandura-1977' && (
        <svg
          viewBox="0 0 640 164"
          className="w-full"
          role="img"
          aria-label="Progressive difficulty ladder building self-efficacy through mastery experiences"
        >
          {[
            ['Step 1', '5 min Junior', 'Low stakes warm-up', 38, 92, 52, '#9A97A6'],
            ['Step 2', '10 min Mid', 'Project deep-dive', 228, 66, 78, '#CBA6E8'],
            ['Step 3', '20 min Senior', 'Trade-offs & follow-ups', 418, 38, 106, '#E1F534'],
          ].map(([step, name, sub, x, y, h, c]) => (
            <g key={step}>
              <rect
                x={x}
                y={y}
                width="174"
                height={h}
                rx="12"
                fill="#15141e"
                stroke={c}
                strokeOpacity="0.65"
                strokeWidth="1.5"
              />
              <text x={x + 16} y={y + 24} fontSize="11" fontWeight="600" fill={c}>
                {step}
              </text>
              <text x={x + 16} y={y + 42} fontSize="13.5" fontWeight="500" fill="#FFFFFF">
                {name}
              </text>
              {h >= 68 && (
                <text x={x + 16} y={y + 60} fontSize="10.5" fill="#9A97A6">
                  {sub}
                </text>
              )}
            </g>
          ))}
          <line x1="38" y1="150" x2="592" y2="150" stroke="rgba(255,255,255,0.18)" />
        </svg>
      )}

      {articleId === 'zero-base-engine' && (
        <svg
          viewBox="0 0 640 166"
          className="w-full"
          role="img"
          aria-label="Zero-base scoring pipeline starting at 0 out of 100"
        >
          {[
            ['Start: 0 / 100', 'No politeness bonus', 18, '#FF8A9B'],
            ['Check coverage', 'Keywords + reasoning', 178, '#CBA6E8'],
            ['Coach separately', 'WPM, fillers, gaze %', 338, '#5FD6A8'],
            ['Content score', 'Depth + relevance', 498, '#E1F534'],
          ].map(([t, sub, x, c], i) => (
            <g key={t}>
              <rect
                x={x}
                y="32"
                width="124"
                height="80"
                rx="14"
                fill="#15141e"
                stroke={c}
                strokeOpacity="0.65"
                strokeWidth="1.4"
              />
              <text
                x={x + 62}
                y="66"
                textAnchor="middle"
                fontSize="12.5"
                fontWeight="600"
                fill="#FFFFFF"
              >
                {t}
              </text>
              <text x={x + 62} y="88" textAnchor="middle" fontSize="10.5" fill="#9A97A6">
                {sub}
              </text>
              {i < 3 && (
                <text x={x + 141} y="77" textAnchor="middle" fontSize="16" fill="#5FD6A8">
                  →
                </text>
              )}
            </g>
          ))}
          <text x="320" y="144" textAnchor="middle" fontSize="10.5" fill="#9A97A6">
            Technical depth 55% · Relevance 45% · Delivery and camera feedback are separate
          </text>
        </svg>
      )}
    </figure>
  );
}
