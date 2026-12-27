import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type AtelierButtonVariant = 'primary' | 'gold' | 'outline' | 'gold-outline' | 'ghost';
export type AtelierButtonSize = 'sm' | 'md' | 'lg';

interface AtelierButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: AtelierButtonVariant;
  size?: AtelierButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<AtelierButtonVariant, string> = {
  primary:
    'jashnika-btn-magenta bg-[#D93860] hover:bg-[#EC4A72] text-white font-semibold',
  gold:
    'bg-gradient-to-r from-[#E9B95C] to-[#F4CB78] text-[#0B0A09] font-semibold hover:brightness-105 shadow-[0_8px_24px_rgba(233,185,92,0.22)]',
  outline:
    'border border-[#FAF5EE]/22 text-[#FAF5EE] hover:border-[#E9B95C] hover:text-[#E9B95C] font-medium bg-white/[0.02]',
  'gold-outline':
    'border border-[#E9B95C]/55 text-[#E9B95C] hover:bg-[#E9B95C] hover:text-[#0B0A09] font-semibold',
  ghost:
    'text-[#B8ADA0] hover:text-[#FAF5EE] hover:bg-white/5 font-medium',
};

const SIZE_CLASSES: Record<AtelierButtonSize, string> = {
  sm: 'px-4 py-2 text-xs tracking-[0.06em]',
  md: 'px-6 py-3 min-h-[42px] text-xs uppercase tracking-[0.11em]',
  lg: 'px-7 py-3.5 min-h-[46px] text-xs uppercase tracking-[0.12em]',
};

export function AtelierButton({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...rest
}: AtelierButtonProps) {
  return (
    <button
      type={type}
      className={`rounded-full inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
