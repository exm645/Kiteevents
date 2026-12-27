import { AlertTriangle, ArrowLeft, LogIn, LogOut, RefreshCw, ShieldCheck, Ticket, UserCog } from 'lucide-react';
import type { User } from 'firebase/auth';
import { BRAND_NAME, BRAND_TAGLINE, CEO_NAME, FOUNDER_NAME, SUPPORT_EMAIL } from '../lib/domain';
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
    eyebrow: string;
    title: string;
    subtitle: string;
    badge: string;
    note: string;
    ctaLabel: string;
  }
> = {
  customer: {
    eyebrow: 'Customer Portal',
    title: 'Customer Sign In',
    subtitle: 'Access your upcoming events, purchased tickets, digital QR passes, refund status, and support queries.',
    badge: 'Google Sign-In · Passwordless & Verified',
    note: 'Passwords are managed securely by your Google Account. JASHNIKA EVENTS never stores local passwords.',
    ctaLabel: 'Continue with Google',
  },
  staff: {
    eyebrow: 'Operations Desk',
    title: 'Staff Sign In',
    subtitle: 'For Admin-authorized event team members managing assigned QR check-in, guest rosters, or support queues.',
    badge: 'Permission-Scoped Access',
    note: 'Staff permissions are strictly assigned by Admin inside Firestore. Unauthorized Google accounts cannot enter the Staff Dashboard.',
    ctaLabel: 'Sign In as Authorized Staff',
  },
  admin: {
    eyebrow: 'Unified Governance',
    title: 'Admin Sign In',
    subtitle: 'Unified Admin & Organiser console covering events, tickets, customers, staff permissions, policies, reports, and audit logs.',
    badge: 'Verified Admin Claim Required',
    note: 'There is no separate Organiser role or panel. Access requires a verified Google account holding backend Firebase Auth admin claims.',
    ctaLabel: 'Sign In as Admin',
  },
};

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
  const logoSrc = `${import.meta.env.BASE_URL}jashnika-logo.png`;

  const hasAccess =
    !isDeactivated &&
    (portalRole === 'customer'
      ? Boolean(user)
      : portalRole === 'admin'
        ? Boolean(user && isAdmin)
        : Boolean(user && (isStaff || isAdmin)));

  const Icon = portalRole === 'admin' ? ShieldCheck : portalRole === 'staff' ? UserCog : Ticket;

  return (
    <section className="max-w-[680px] mx-auto px-5 md:px-10 py-10 md:py-16 space-y-6">
      <button
        type="button"
        onClick={onBackHome}
        className="inline-flex items-center gap-2 text-xs text-[#B8A9C7] hover:text-[#F6F1F8] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Home
      </button>

      <div className="bg-[#281035]/90 border border-[#F6F1F8]/12 p-6 md:p-10 space-y-6">
        {/* Finalized Logo + Portal Brand */}
        <div className="flex flex-col items-center text-center gap-3 pb-5 border-b border-[#F6F1F8]/10">
          <img
            src={logoSrc}
            alt={`${BRAND_NAME} finalized logo`}
            width={76}
            height={76}
            className="w-[76px] h-[76px] rounded-xl border border-[#F3BF48]/45 bg-[#14091E] object-cover"
          />
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#F3BF48] flex items-center justify-center gap-1.5">
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {copy.eyebrow}
            </p>
            <h1 className="font-display text-3xl md:text-4xl font-bold text-[#F6F1F8]">{copy.title}</h1>
            <p className="text-xs text-[#B8A9C7]">{BRAND_NAME} · {BRAND_TAGLINE}</p>
          </div>
        </div>

        <p className="text-sm text-[#E3D9EC] leading-relaxed text-center">{copy.subtitle}</p>

        <div className="flex justify-center">
          <span className="font-mono text-[11px] text-[#F3BF48] bg-[#14091E] border border-[#F3BF48]/30 px-3 py-1.5">
            {copy.badge}
          </span>
        </div>

        {signInError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 bg-[#E00087]/12 border border-[#E00087]/40 px-4 py-3 text-xs text-[#F6F1F8]"
          >
            <AlertTriangle className="w-4 h-4 text-[#F51D9E] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{signInError}</span>
          </div>
        )}

        {!authReady || accessLoading ? (
          <div className="py-8 text-center text-xs text-[#B8A9C7] font-mono">
            Verifying Firebase session &amp; backend permissions…
          </div>
        ) : !user ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="w-full inline-flex items-center justify-center gap-2.5 bg-[#E00087] hover:bg-[#F51D9E] disabled:opacity-60 text-white py-3.5 px-6 text-sm font-semibold tracking-[0.04em] transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              {signingIn ? 'Opening Google Sign-In…' : copy.ctaLabel}
            </button>
          </div>
        ) : isDeactivated ? (
          <div className="space-y-4 bg-[#14091E] border border-[#FF6B8B]/50 p-5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[#FF6B8B] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1.5">
                <p className="font-display text-lg font-bold text-[#F6F1F8]">
                  Account Deactivated
                </p>
                <p className="text-xs text-[#E3D9EC] leading-relaxed">
                  The account <strong>{user.email}</strong> has been deactivated by an administrator.
                  Dashboard access, bookings, and staff tools are blocked for this account.
                </p>
                <p className="text-[11px] text-[#B8A9C7] leading-relaxed">
                  If you believe this was a mistake, contact{' '}
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="text-[#F3BF48] underline">
                    {SUPPORT_EMAIL}
                  </a>
                  .
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 border border-[#F6F1F8]/20 text-[#E3D9EC] px-3.5 py-2 text-xs hover:border-[#F3BF48] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </div>
        ) : hasAccess ? (
          <div className="space-y-3 bg-[#14091E] border border-emerald-400/35 p-5 text-center">
            <p className="text-xs font-mono uppercase tracking-[0.14em] text-emerald-300">
              Verified Access · Redirecting…
            </p>
            <p className="text-sm text-[#F6F1F8]">
              Opening your {portalRole === 'admin' ? 'Admin' : portalRole === 'staff' ? 'Staff' : 'Customer'} Dashboard for{' '}
              <strong>{user.displayName || user.email}</strong>
            </p>
            <p className="text-[11px] text-[#B8A9C7]">
              {user.email}
              {portalRole === 'staff' && staffRecord ? ` · ${staffRecord.permissions.length} assigned permissions` : ''}
            </p>
            <div className="pt-1 flex flex-wrap items-center justify-center gap-3 text-xs">
              <button
                type="button"
                onClick={onProceed}
                className="text-[#F3BF48] underline hover:text-[#F8D477] cursor-pointer"
              >
                Click here if not redirected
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
          <div className="space-y-4 bg-[#14091E] border border-[#E00087]/45 p-5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[#F51D9E] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1.5">
                <p className="font-display text-lg font-bold text-[#F6F1F8]">
                  Access Denied for {portalRole === 'admin' ? 'Admin' : 'Staff'} Portal
                </p>
                <p className="text-xs text-[#E3D9EC] leading-relaxed">
                  You are signed in as <strong>{user.email}</strong>, which does not have{' '}
                  {portalRole === 'admin'
                    ? 'verified backend Admin privileges (Firebase Auth admin/owner custom claim).'
                    : 'an active Staff permission record assigned by Admin.'}
                </p>
                <p className="text-[11px] text-[#B8A9C7] leading-relaxed">
                  Need access? Contact {BRAND_NAME} ({FOUNDER_NAME} / {CEO_NAME}) at{' '}
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="text-[#F3BF48] underline">
                    {SUPPORT_EMAIL}
                  </a>
                  .
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={onRefreshAccess}
                className="inline-flex items-center gap-1.5 border border-[#F3BF48]/40 text-[#F3BF48] px-3.5 py-2 text-xs hover:bg-[#F3BF48]/10 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Re-verify Claims
              </button>
              <button
                type="button"
                onClick={() => onSwitchPortal('customer')}
                className="inline-flex items-center gap-1.5 border border-[#F6F1F8]/20 text-[#E3D9EC] px-3.5 py-2 text-xs hover:border-[#F3BF48] transition-colors cursor-pointer"
              >
                Open My Passes
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 border border-[#F6F1F8]/20 text-[#E3D9EC] px-3.5 py-2 text-xs hover:border-[#F6F1F8]/40 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Switch Google Account
              </button>
            </div>
          </div>
        )}

        <p className="text-[11px] text-[#B8A9C7] leading-relaxed bg-[#14091E]/70 border border-[#F6F1F8]/10 p-3.5">
          <strong>Honest Security Note:</strong> {copy.note}
        </p>

        {/* Switch between the 3 role portals */}
        <div className="pt-4 border-t border-[#F6F1F8]/10 flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="text-[#B8A9C7]">Switch portal:</span>
          {(['customer', 'staff', 'admin'] as AccountRole[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onSwitchPortal(r)}
              className={`px-3 py-1.5 border transition-colors cursor-pointer capitalize ${
                portalRole === r
                  ? 'border-[#E00087] bg-[#E00087]/20 text-[#F6F1F8]'
                  : 'border-[#F6F1F8]/15 text-[#B8A9C7] hover:border-[#F3BF48] hover:text-[#F6F1F8]'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
