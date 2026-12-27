import type { ReactNode } from 'react';

export type StatusBadgeTone = 'gold' | 'rose' | 'emerald' | 'neutral' | 'danger';

interface StatusBadgeProps {
  tone?: StatusBadgeTone;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<StatusBadgeTone, string> = {
  gold: 'bg-black/45 border-[#E9B95C]/35 text-[#E9B95C]',
  rose: 'bg-[#D93860]/18 border-[#D93860]/45 text-[#F7B2BC]',
  emerald: 'bg-[#4CC38A]/12 border-[#4CC38A]/35 text-[#4CC38A]',
  neutral: 'bg-black/45 border-white/15 text-[#FAF5EE]/90',
  danger: 'bg-[#F26D7D]/15 border-[#F26D7D]/40 text-[#F26D7D]',
};

export function StatusBadge({ tone = 'neutral', children, className = '' }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full backdrop-blur-md border px-3 py-1 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.14em] whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
