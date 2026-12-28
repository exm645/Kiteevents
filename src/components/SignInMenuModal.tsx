import { useEffect } from 'react';
import { ArrowRight, ShieldCheck, User, UserCog, X } from 'lucide-react';
import type { AppView } from './Header';

interface SignInMenuModalProps {
  open: boolean;
  signingIn?: boolean;
  onClose: () => void;
  onSelect: (view: AppView) => void;
}

const PORTAL_OPTIONS: {
  id: 'customer' | 'staff' | 'admin';
  title: string;
  subtitle: string;
  target: AppView;
  accent: string;
  iconBg: string;
  Icon: typeof User;
}[] = [
  {
    id: 'customer',
    title: 'Customer / Party Login',
    subtitle: 'Book passes, view QR tickets, download PDF pass & track refunds.',
    target: 'customer_login',
    accent: 'hover:border-[#E00087]/70 focus-visible:border-[#E00087]',
    iconBg: 'bg-[#E00087]/15 text-[#FF6BBF] border-[#E00087]/35',
    Icon: User,
  },
  {
    id: 'staff',
    title: 'Staff Login',
    subtitle: 'Gate QR check-in & operations for assigned events.',
    target: 'staff_login',
    accent: 'hover:border-[#E9B95C]/65 focus-visible:border-[#E9B95C]',
    iconBg: 'bg-[#E9B95C]/12 text-[#E9B95C] border-[#E9B95C]/30',
    Icon: UserCog,
  },
  {
    id: 'admin',
    title: 'Admin Login',
    subtitle: 'Full access to events, pricing, bookings, staff & reports.',
    target: 'admin_login',
    accent: 'hover:border-[#F3BF48]/80 focus-visible:border-[#F3BF48]',
    iconBg: 'bg-[#F3BF48]/15 text-[#F3BF48] border-[#F3BF48]/40',
    Icon: ShieldCheck,
  },
];

export function SignInMenuModal({ open, signingIn = false, onClose, onSelect }: SignInMenuModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/78"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signin-portal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#E9B95C]/28 bg-[#141210] shadow-[0_28px_80px_rgba(0,0,0,0.65)] overflow-hidden jashnika-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-5 pb-4 border-b border-[#FAF5EE]/10 flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#E9B95C] mb-1">
              JASHNIKA EVENTS
            </p>
            <h2
              id="signin-portal-title"
              className="font-display text-2xl font-medium text-[#FAF5EE] leading-tight"
            >
              Sign In
            </h2>
            <p className="text-xs text-[#B8ADA0] mt-1">
              Apna portal chunein — seedha Google Login khul jayega.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in menu"
            className="p-1.5 rounded-full text-[#B8ADA0] hover:text-[#FAF5EE] hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-5 flex flex-col gap-2.5">
          {PORTAL_OPTIONS.map(({ id, title, subtitle, target, accent, iconBg, Icon }) => (
            <button
              key={id}
              type="button"
              disabled={signingIn}
              onClick={() => onSelect(target)}
              className={`group w-full text-left flex items-center gap-3.5 rounded-xl border border-[#FAF5EE]/12 bg-[#1C1915]/90 px-4 py-3.5 transition-colors disabled:opacity-60 cursor-pointer ${accent}`}
            >
              <span
                className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 ${iconBg}`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-[#FAF5EE] leading-snug">
                  {title}
                </span>
                <span className="block text-xs text-[#B8ADA0] leading-relaxed mt-0.5">
                  {subtitle}
                </span>
              </span>
              <ArrowRight
                className="w-4 h-4 text-[#8B7E70] group-hover:text-[#F3BF48] transition-colors shrink-0"
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
