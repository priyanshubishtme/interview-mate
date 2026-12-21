import React from 'react';

/**
 * Compact horizontal signal gauge showing actual value against an ideal zone band.
 * Example: Speaking pace (0-220 WPM, ideal band 120-160 WPM).
 */
export default function SignalGauge({
  label,
  value,
  unit = '',
  min = 0,
  max = 100,
  idealMin = 70,
  idealMax = 100,
  hint = '',
}) {
  const hasVal = value !== null && value !== undefined && !Number.isNaN(Number(value));
  const num = hasVal ? Number(value) : null;
  const span = Math.max(0.001, max - min);
  const clampPct = (v) => Math.max(0, Math.min(100, ((v - min) / span) * 100));

  const zoneLeft = clampPct(idealMin);
  const zoneWidth = Math.max(4, clampPct(idealMax) - zoneLeft);
  const markerPct = hasVal ? clampPct(num) : 0;
  const inZone = hasVal && num >= idealMin && num <= idealMax;

  return (
    <div className="rounded-xl border border-white/[0.08] bg-black/30 p-3.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[12px] text-[#C8C6D2]">{label}</span>
        <span
          className={`text-[15px] font-medium tabular-nums ${!hasVal ? 'text-[#9A97A6]' : inZone ? 'text-[#5FD6A8]' : 'text-[#F5B942]'}`}
        >
          {hasVal ? `${Number.isInteger(num) ? num : num.toFixed(1)}${unit}` : 'n/a'}
        </span>
      </div>

      <div className="relative mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
        {/* Ideal zone band */}
        <div
          className="absolute inset-y-0 rounded-full bg-[#5FD6A8]/30"
          style={{ left: `${zoneLeft}%`, width: `${zoneWidth}%` }}
        />
        {/* Actual position marker */}
        {hasVal && (
          <div
            className="absolute top-1/2 h-3.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-500"
            style={{
              left: `${markerPct}%`,
              backgroundColor: inZone ? '#E1F534' : '#F5B942',
            }}
          />
        )}
      </div>

      <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-[#9A97A6]">
        <span>{hint || `Ideal ${idealMin}–${idealMax}${unit}`}</span>
        <span className={inZone ? 'text-[#5FD6A8]' : ''}>
          {!hasVal ? 'Unmeasured' : inZone ? 'On target' : 'Adjust'}
        </span>
      </div>
    </div>
  );
}
