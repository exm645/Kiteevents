import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className = '' }: EmptyStateProps) {
  return (
    <div className={`atelier-glass rounded-3xl py-14 px-6 text-center space-y-4 ${className}`}>
      {icon && (
        <div className="mx-auto w-12 h-12 rounded-full bg-[#E9B95C]/12 border border-[#E9B95C]/30 flex items-center justify-center text-[#E9B95C]">
          {icon}
        </div>
      )}
      <div className="space-y-2 max-w-md mx-auto">
        <h3 className="font-display text-2xl md:text-3xl text-[#FAF5EE]">{title}</h3>
        <p className="text-sm text-[#B8ADA0] leading-relaxed">{description}</p>
      </div>
      {action && <div className="pt-2 flex flex-wrap items-center justify-center gap-3">{action}</div>}
    </div>
  );
}
