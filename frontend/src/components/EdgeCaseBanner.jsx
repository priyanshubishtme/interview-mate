import React from 'react';
import { AlertTriangle, Maximize2, MicOff, RefreshCw, UserX, WifiOff } from 'lucide-react';

const ICONS = {
  fullscreen: Maximize2,
  noface: UserX,
  silence: MicOff,
  error: WifiOff,
  permission: AlertTriangle,
};

export default function EdgeCaseBanner({
  kind = 'error',
  title,
  message,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}) {
  const Icon = ICONS[kind] || AlertTriangle;
  const tone =
    kind === 'fullscreen' || kind === 'silence'
      ? 'border-[#F5B942]/40 bg-[#1c1810]/90 text-[#FDE68A]'
      : kind === 'noface'
        ? 'border-[#CBA6E8]/40 bg-[#19151f]/90 text-[#E9D5FF]'
        : 'border-rose-400/40 bg-[#1f1215]/90 text-rose-200';

  return (
    <div
      role="alert"
      className={`flex flex-wrap items-center justify-between gap-3 rounded-[12px] border px-4 py-2.5 text-[13px] backdrop-blur-md ${tone}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon size={16} className="mt-0.5 shrink-0" />
        <div>
          {title && <p className="font-medium text-white">{title}</p>}
          <p className="text-white/80">{message}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {secondaryLabel && onSecondary && (
          <button
            type="button"
            onClick={onSecondary}
            className="rounded-[8px] px-3 py-1.5 text-[12px] text-white/85 transition hover:bg-white/10"
          >
            {secondaryLabel}
          </button>
        )}
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#E1F534] px-3 py-1.5 text-[12px] font-medium text-[#111114] transition hover:brightness-95"
          >
            <RefreshCw size={12} />
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
