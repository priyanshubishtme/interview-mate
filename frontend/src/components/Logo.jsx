import React from 'react';

export default function Logo({ size = 22, showText = false }) {
  return (
    <span className="inline-flex items-center gap-2 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect
          x="1.5"
          y="1.5"
          width="25"
          height="25"
          rx="7"
          fill="#16161A"
          stroke="rgba(255,255,255,0.16)"
        />
        {/* Pixel aperture / acoustic wave mark */}
        <rect x="7" y="11" width="3" height="6" rx="1" fill="#CBA6E8" />
        <rect x="12.5" y="7" width="3" height="14" rx="1" fill="#FFFFFF" />
        <rect x="18" y="10" width="3" height="8" rx="1" fill="#E1F534" />
      </svg>
      {showText && (
        <span className="text-[14px] font-medium tracking-[-0.02em] text-white">
          Rehearse <span className="text-[#E1F534]">Lift</span>
        </span>
      )}
    </span>
  );
}
