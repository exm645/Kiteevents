import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';

interface PageHeaderProps {
  backLabel?: string;
  onBack?: () => void;
  eyebrow: string;
  title: string;
  description?: string;
  aside?: ReactNode;
  className?: string;
}

export function PageHeader({
  backLabel = 'Back to Events',
  onBack,
  eyebrow,
  title,
  description,
  aside,
  className = '',
}: PageHeaderProps) {
  return (
    <div className={`space-y-5 ${className}`}>
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-full border border-[#FAF5EE]/15 bg-[#141210]/70 hover:border-[#E9B95C] px-4 py-1.5 text-xs font-medium text-[#EAE2D8] hover:text-[#E9B95C] transition-all cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          {backLabel}
        </button>
      )}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="max-w-3xl">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#E9B95C] mb-2">
            {eyebrow}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl font-medium text-[#FAF5EE] leading-[1.08]">
            {title}
          </h1>
          {description && (
            <p className="text-sm md:text-[15px] text-[#B8ADA0] leading-[1.75] mt-3 max-w-2xl">
              {description}
            </p>
          )}
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
    </div>
  );
}
