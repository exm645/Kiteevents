import type { ReactNode } from 'react';

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  description?: string;
  aside?: ReactNode;
  className?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  aside,
  className = '',
}: SectionHeadingProps) {
  return (
    <div className={`flex flex-col lg:flex-row lg:items-end justify-between gap-4 ${className}`}>
      <div className="max-w-2xl">
        <p className="font-mono text-xs text-[#E9B95C] tracking-[0.2em] uppercase mb-2.5">
          {eyebrow}
        </p>
        <h2 className="font-display text-3xl md:text-5xl font-medium leading-[1.08] text-[#FAF5EE]">
          {title}
        </h2>
        {description && (
          <p className="text-sm md:text-[15px] text-[#B8ADA0] leading-[1.75] mt-3 max-w-xl">
            {description}
          </p>
        )}
      </div>
      {aside && <div className="shrink-0">{aside}</div>}
    </div>
  );
}
