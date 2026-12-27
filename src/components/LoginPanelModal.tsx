import { useEffect, useState } from 'react';
import { ShieldCheck, Ticket, X } from 'lucide-react';
import { BRAND_NAME } from '../lib/domain';
import { AtelierButton } from './ui';

export type LoginPanelMode = 'guest' | 'admin';

interface LoginPanelModalProps {
  initialMode?: LoginPanelMode;
  signingIn: boolean;
  error?: string;
  onClose: () => void;
  onSignInGoogle: (mode: LoginPanelMode) => void;
}

export function LoginPanelModal({
  initialMode = 'guest',
  signingIn,
  error,
  onClose,
  onSignInGoogle,
}: LoginPanelModalProps) {
  const [mode, setMode] = useState<LoginPanelMode>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Sign in to ${BRAND_NAME}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md jashnika-lightbox-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md atelier-glass rounded-3xl border-[#FAF5EE]/15 p-6 sm:p-8 shadow-[0_32px_96px_rgba(0,0,0,0.65)] jashnika-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in panel"
          className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-[#B8ADA0] hover:text-[#FAF5EE] hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="mb-6 pr-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#E9B95C] mb-1.5">
            {BRAND_NAME} · Account Access
          </p>
          <h2 className="font-display text-3xl text-[#FAF5EE] leading-tight">
            {mode === 'guest' ? 'Customer & Party Login' : 'Admin / Staff Login'}
          </h2>
          <p className="text-xs sm:text-sm text-[#B8ADA0] mt-2 leading-relaxed">
            {mode === 'guest'
              ? 'Sign in with Google to book passes, open your QR tickets, and manage cancellations or refunds.'
              : 'Sign in with an authorized, verified staff Google account to unlock event management, QR check-in, and enquiries.'}
          </p>
        </div>

        {/* Role Selector Tabs */}
        <div
          role="tablist"
          aria-label="Select sign in type"
          className="grid grid-cols-2 gap-1.5 rounded-full bg-[#0B0A09]/80 border border-[#FAF5EE]/12 p-1 mb-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'guest'}
            onClick={() => setMode('guest')}
            className={`rounded-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium transition-all cursor-pointer ${
              mode === 'guest'
                ? 'bg-[#E9B95C] text-[#0B0A09] font-semibold shadow-[0_4px_14px_rgba(233,185,92,0.28)]'
                : 'text-[#B8ADA0] hover:text-[#FAF5EE]'
            }`}
          >
            <Ticket className="w-3.5 h-3.5" aria-hidden="true" />
            Customer / Party
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'admin'}
            onClick={() => setMode('admin')}
            className={`rounded-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium transition-all cursor-pointer ${
              mode === 'admin'
                ? 'bg-[#D93860] text-white font-semibold shadow-[0_4px_14px_rgba(217,56,96,0.28)]'
                : 'text-[#B8ADA0] hover:text-[#FAF5EE]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Admin / Staff
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="mb-4 rounded-xl bg-[#2B1419] border border-[#F26D7D]/40 px-4 py-2.5 text-xs text-[#F7B2BC] leading-relaxed"
          >
            {error}
          </p>
        )}

        <AtelierButton
          variant={mode === 'guest' ? 'gold' : 'primary'}
          size="lg"
          disabled={signingIn}
          onClick={() => onSignInGoogle(mode)}
          className="w-full"
        >
          {signingIn
            ? 'Opening Google Sign-In…'
            : mode === 'guest'
              ? 'Continue with Google'
              : 'Sign In with Staff Google Account'}
        </AtelierButton>

        <p className="mt-4 text-[11px] text-[#8B7E70] text-center leading-relaxed">
          {mode === 'guest'
            ? 'Public event prices & details never require login. Sign in only for bookings and passes.'
            : 'Role permissions are verified server-side. Non-staff accounts stay in customer mode automatically.'}
        </p>
      </div>
    </div>
  );
}
