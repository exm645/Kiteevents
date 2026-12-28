import type { ReactNode } from 'react';

export type StatusBadgeTone = 'gold' | 'rose' | 'emerald' | 'neutral' | 'danger';

interface StatusBadgeProps {
  tone?: StatusBadgeTone;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<StatusBadgeTone, string> = {
  gold: 'bg-[#0B0A09]/80 border-[#E9B95C]/40 text-[#E9B95C]',
  rose: 'bg-[#1D0B12]/85 border-[#D93860]/50 text-[#F7B2BC]',
  emerald: 'bg-[#0B1712]/85 border-[#4CC38A]/40 text-[#4CC38A]',
  neutral: 'bg-[#0B0A09]/80 border-white/18 text-[#FAF5EE]/92',
  danger: 'bg-[#1E0C10]/85 border-[#F26D7D]/45 text-[#F26D7D]',
};

export function StatusBadge({ tone = 'neutral', children, className = '' }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.14em] whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
