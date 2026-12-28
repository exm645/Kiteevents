import { AlertTriangle, ArrowLeft, CheckCircle2, LogOut, RefreshCw, ShieldCheck, Ticket, UserCog } from 'lucide-react';
import type { User } from 'firebase/auth';
import { BRAND_NAME, BRAND_TAGLINE, FOUNDERS_NAMES, SUPPORT_EMAIL } from '../lib/domain';
import type { AccountRole, StaffRecord } from '../types';

interface RoleLoginViewProps {
  portalRole: AccountRole;
  user: User | null;
  authReady: boolean;
  accessLoading: boolean;
  signingIn: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  isDeactivated?: boolean;
  staffRecord: StaffRecord | null;
  signInError: string;
  onSignIn: () => void;
  onSignOut: () => void;
  onRefreshAccess: () => void;
  onProceed: () => void;
  onBackHome: () => void;
  onSwitchPortal: (role: AccountRole) => void;
}

const PORTAL_COPY: Record<
  AccountRole,
  {
    label: string;
    title: string;
    subtitle: string;
    ctaLabel: string;
    perks: string[];
    trustNote: string;
  }
> = {
  customer: {
    label: 'Customer',
    title: 'Welcome back',
    subtitle: 'One tap with Google to book passes, open your QR tickets, download PDFs, and track refunds.',
    ctaLabel: 'Continue with Google',
    perks: ['Book events & view instant QR passes', 'Track postpone, reschedule & refund notes', 'Manage support queries in one place'],
    trustNote: 'No passwords to remember. We never store or see your Google password.',
  },
  staff: {
    label: 'Staff',
    title: 'Staff Sign In',
    subtitle: 'For team members assigned permissions by Admin — QR scanner, check-in, bookings, or queries.',
    ctaLabel: 'Continue with Google (Staff)',
    perks: ['Full QR scanner when permitted (camera, upload, manual)', 'Live guest check-in & pass slot status', 'Assigned enquiries & event updates'],
    trustNote: 'Permissions are checked securely by the server on every action.',
  },
  admin: {
    label: 'Admin',
    title: 'Admin Sign In',
    subtitle: 'Unified control center for events, pricing, staff permissions, FAQs, refund notes, policies, and reports.',
    ctaLabel: 'Continue with Google (Admin)',
    perks: ['Create any event type from reusable templates', 'Grant QR scanner & staff roles in permissions', 'Postpone/cancel notes, FAQs & audit logs'],
    trustNote: 'Restricted strictly to verified administrator accounts.',
  },
};

function GoogleMark() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function RoleLoginView({
  portalRole,
  user,
  authReady,
  accessLoading,
  signingIn,
  isAdmin,
  isStaff,
  isDeactivated = false,
  staffRecord,
  signInError,
  onSignIn,
  onSignOut,
  onRefreshAccess,
  onProceed,
  onBackHome,
  onSwitchPortal,
}: RoleLoginViewProps) {
  const copy = PORTAL_COPY[portalRole];
  const logoSrc = `${import.meta.env.BASE_URL}logo-mark-192.png`;

  const hasAccess =
    !isDeactivated &&
    (portalRole === 'customer'
      ? Boolean(user)
      : portalRole === 'admin'
        ? Boolean(user && isAdmin)
        : Boolean(user && (isStaff || isAdmin)));

  return (
    <section className="max-w-[520px] mx-auto px-5 py-10 md:py-16 space-y-5">
      <button
        type="button"
        onClick={onBackHome}
        className="inline-flex items-center gap-2 text-xs text-[#B8A9C7] hover:text-[#F6F1F8] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Events
      </button>

      <div className="bg-[#281035]/95 border border-[#F6F1F8]/14 rounded-2xl p-6 sm:p-8 shadow-[0_24px_70px_rgba(0,0,0,0.5)] space-y-6">
        {/* Brand mark */}
        <div className="flex flex-col items-center text-center gap-2.5">
          <img
            src={logoSrc}
            alt={`${BRAND_NAME} logo`}
            width={60}
            height={60}
            className="w-15 h-15 rounded-xl border border-[#F3BF48]/45 bg-[#14091E] object-cover"
          />
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#F3BF48]">
              {BRAND_NAME} · {BRAND_TAGLINE}
            </p>
            <h1 className="font-display text-3xl font-bold text-[#F6F1F8] mt-1">{copy.title}</h1>
          </div>
        </div>

        {/* Clean top switcher tabs */}
        <div
          role="tablist"
          aria-label="Choose account type"
          className="grid grid-cols-3 gap-1 bg-[#14091E] border border-[#F6F1F8]/10 rounded-xl p-1"
        >
          {(['customer', 'staff', 'admin'] as AccountRole[]).map((r) => {
            const Icon = r === 'admin' ? ShieldCheck : r === 'staff' ? UserCog : Ticket;
            const active = portalRole === r;
            return (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSwitchPortal(r)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-[#E00087] text-white font-semibold shadow-sm'
                    : 'text-[#B8A9C7] hover:text-[#F6F1F8]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                {PORTAL_COPY[r].label}
              </button>
            );
          })}
        </div>

        <p className="text-sm text-[#E3D9EC] text-center leading-relaxed">{copy.subtitle}</p>

        {signInError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl bg-[#E00087]/12 border border-[#E00087]/40 px-4 py-3 text-xs text-[#F6F1F8] leading-relaxed"
          >
            <AlertTriangle className="w-4 h-4 text-[#F51D9E] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{signInError}</span>
          </div>
        )}

        {!authReady || accessLoading ? (
          <div className="py-8 text-center text-xs text-[#B8A9C7] font-mono">
            Checking your session…
          </div>
        ) : !user ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="w-full inline-flex items-center justify-center gap-3 rounded-xl bg-white hover:bg-[#FAF5EE] disabled:opacity-65 text-[#1A1A1A] py-3.5 px-5 text-sm font-semibold shadow-md transition-colors cursor-pointer"
            >
              <GoogleMark />
              <span>{signingIn ? 'Opening Google Sign-In…' : copy.ctaLabel}</span>
            </button>

            <ul className="space-y-2 pt-2">
              {copy.perks.map((perk) => (
                <li key={perk} className="flex items-start gap-2 text-xs text-[#B8A9C7]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : isDeactivated ? (
          <div className="space-y-4 rounded-xl bg-[#14091E] border border-[#FF6B8B]/50 p-5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[#FF6B8B] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1.5">
                <p className="font-display text-lg font-bold text-[#F6F1F8]">Account Deactivated</p>
                <p className="text-xs text-[#E3D9EC] leading-relaxed">
                  <strong>{user.email}</strong> has been deactivated by an administrator.
                </p>
                <p className="text-[11px] text-[#B8A9C7]">
                  Need help? Email{' '}
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="text-[#F3BF48] underline">
                    {SUPPORT_EMAIL}
                  </a>
                  .
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F6F1F8]/20 text-[#E3D9EC] px-3.5 py-2 text-xs hover:border-[#F3BF48] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        ) : hasAccess ? (
          <div className="space-y-3 rounded-xl bg-[#14091E] border border-emerald-400/35 p-5 text-center">
            <p className="text-xs font-mono uppercase tracking-[0.14em] text-emerald-300">
              Signed in · Opening Dashboard…
            </p>
            <p className="text-sm text-[#F6F1F8]">
              Welcome, <strong>{user.displayName || user.email}</strong>
            </p>
            <p className="text-[11px] text-[#B8A9C7]">
              {user.email}
              {portalRole === 'staff' && staffRecord ? ` · ${staffRecord.permissions.length} permissions active` : ''}
            </p>
            <div className="pt-1 flex flex-wrap items-center justify-center gap-3 text-xs">
              <button
                type="button"
                onClick={onProceed}
                className="text-[#F3BF48] underline hover:text-[#F8D477] cursor-pointer"
              >
                Open dashboard now
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 text-[#B8A9C7] hover:text-[#F6F1F8] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 rounded-xl bg-[#14091E] border border-[#E00087]/45 p-5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[#F51D9E] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1.5">
                <p className="font-display text-lg font-bold text-[#F6F1F8]">
                  {portalRole === 'admin' ? 'Admin' : 'Staff'} access not enabled
                </p>
                <p className="text-xs text-[#E3D9EC] leading-relaxed">
                  <strong>{user.email}</strong> doesn’t have{' '}
                  {portalRole === 'admin' ? 'administrator rights' : 'staff permissions'} yet.
                </p>
                <p className="text-[11px] text-[#B8A9C7] leading-relaxed">
                  Ask {BRAND_NAME} ({FOUNDERS_NAMES}) at{' '}
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="text-[#F3BF48] underline">
                    {SUPPORT_EMAIL}
                  </a>
                  .
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={onRefreshAccess}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#F3BF48]/40 text-[#F3BF48] px-3 py-2 text-xs hover:bg-[#F3BF48]/10 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Refresh Access
              </button>
              <button
                type="button"
                onClick={() => onSwitchPortal('customer')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#F6F1F8]/20 text-[#E3D9EC] px-3 py-2 text-xs hover:border-[#F3BF48] cursor-pointer"
              >
                Open My Passes
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#F6F1F8]/20 text-[#E3D9EC] px-3 py-2 text-xs hover:border-[#F6F1F8]/40 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Switch Account
              </button>
            </div>
          </div>
        )}

        <p className="text-[11px] text-[#B8A9C7] text-center border-t border-[#F6F1F8]/10 pt-4 leading-relaxed">
          {copy.trustNote}
        </p>
      </div>
    </section>
  );
}
