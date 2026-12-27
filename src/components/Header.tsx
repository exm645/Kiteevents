import { useState } from 'react';
import { Menu, X, LogOut, ShieldCheck, UserCog } from 'lucide-react';
import type { User } from 'firebase/auth';
import { BRAND_NAME, BRAND_TAGLINE } from '../lib/domain';
import type { AccountRole } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

export type AppView =
  | 'program'
  | 'about'
  | 'detail'
  | 'partners'
  | 'customer_login'
  | 'customer_dashboard'
  | 'admin_login'
  | 'admin_dashboard'
  | 'staff_login'
  | 'staff_dashboard'
  | 'policy';

interface HeaderProps {
  activeView: AppView;
  user: User | null;
  role: AccountRole;
  isAdmin: boolean;
  isStaff: boolean;
  signingIn: boolean;
  onNavigate: (view: AppView, anchor?: string) => void;
  onSignOut: () => void;
}

export function Header({
  activeView,
  user,
  role,
  isAdmin,
  isStaff,
  signingIn,
  onNavigate,
  onSignOut,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { label: string; view: AppView; anchor?: string }[] = [
    { label: 'Events', view: 'program' },
    { label: 'About', view: 'about' },
    { label: 'Partners', view: 'partners' },
    { label: 'Contact', view: 'program', anchor: 'venue-query' },
    { label: 'Policies', view: 'policy' },
    ...(user
      ? [
          { label: 'Dashboard', view: 'customer_dashboard' as AppView },
          ...(isStaff ? [{ label: 'Staff', view: 'staff_dashboard' as AppView }] : []),
          ...(isAdmin ? [{ label: 'Admin', view: 'admin_dashboard' as AppView }] : []),
        ]
      : []),
  ];

  const handleNav = (view: AppView, anchor?: string) => {
    setMobileOpen(false);
    onNavigate(view, anchor);
  };

  const firstName = user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'Account';
  const logoSrc = `${import.meta.env.BASE_URL}logo-mark-192.png`;

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#14091E]/95 backdrop-blur-md border-b border-[#F6F1F8]/10">
      <div className="max-w-[1440px] mx-auto h-full px-5 md:px-10 flex items-center justify-between gap-4">
        {/* Zone 1: Finalized brand emblem + wordmark + tagline */}
        <button
          type="button"
          onClick={() => handleNav('program')}
          title={BRAND_TAGLINE}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 group cursor-pointer"
        >
          <img
            src={logoSrc}
            alt={`${BRAND_NAME} logo`}
            width={36}
            height={36}
            className="w-9 h-9 rounded-md border border-[#F3BF48]/40 bg-[#14091E] object-cover shrink-0 group-hover:border-[#F3BF48] transition-colors"
          />
          <span className="flex flex-col items-start">
            <span className="font-display text-lg sm:text-[21px] font-semibold tracking-[0.09em] text-[#F6F1F8] group-hover:text-[#F3BF48] transition-colors leading-none">
              {BRAND_NAME}
            </span>
            <span className="font-mono text-[8px] sm:text-[9px] tracking-[0.14em] uppercase text-[#F3BF48]/85 leading-none mt-1">
              {BRAND_TAGLINE}
            </span>
          </span>
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav aria-label="Primary" className="hidden lg:flex items-center gap-5">
          {navItems.map((item) => {
            const isActive =
              !item.anchor &&
              (activeView === item.view || (activeView === 'detail' && item.view === 'program'));
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNav(item.view, item.anchor)}
                className={`text-sm tracking-[0.02em] whitespace-nowrap shrink-0 py-1 border-b transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#F6F1F8] border-[#E00087]'
                    : 'text-[#B8A9C7] border-transparent hover:text-[#F6F1F8] hover:border-[#F6F1F8]/30'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Install App + Role-aware auth controls */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="header" />
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              aria-label={`Sign out ${firstName}`}
              className="inline-flex items-center gap-2 border border-[#F6F1F8]/20 px-3.5 py-2 text-xs font-medium tracking-[0.04em] text-[#F6F1F8] hover:border-[#F3BF48] hover:text-[#F3BF48] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {role === 'admin' && <ShieldCheck className="w-3.5 h-3.5 text-[#F3BF48]" aria-hidden="true" />}
              {role === 'staff' && <UserCog className="w-3.5 h-3.5 text-[#F3BF48]" aria-hidden="true" />}
              <span className="max-w-[100px] truncate">{firstName}</span>
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('customer_login')}
              disabled={signingIn}
              className="jashnika-btn-magenta bg-[#E00087] text-white px-4 py-2 text-xs font-semibold tracking-[0.05em] hover:bg-[#F51D9E] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {signingIn ? 'Signing In…' : 'Login / Account'}
            </button>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="lg:hidden p-2 text-[#F6F1F8] hover:text-[#F3BF48] transition-colors cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile"
          className="lg:hidden bg-[#281035] border-b border-[#F6F1F8]/10 px-5 py-4 flex flex-col gap-1 jashnika-modal-in"
        >
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNav(item.view, item.anchor)}
              className="text-left py-2.5 text-sm text-[#F6F1F8] border-b border-[#F6F1F8]/5 hover:text-[#F3BF48] transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          {!user && (
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleNav('staff_login')}
                className="border border-[#F6F1F8]/15 py-2 text-xs text-[#E3D9EC] hover:border-[#F3BF48] cursor-pointer"
              >
                Staff Login
              </button>
              <button
                type="button"
                onClick={() => handleNav('admin_login')}
                className="border border-[#F3BF48]/30 py-2 text-xs text-[#F3BF48] hover:bg-[#F3BF48]/10 cursor-pointer"
              >
                Admin Login
              </button>
            </div>
          )}
          <div className="pt-3 flex flex-col gap-2.5">
            <PWAInstallButton variant="drawer" onAfterAction={() => setMobileOpen(false)} />
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignOut();
                }}
                className="w-full inline-flex items-center justify-center gap-2 border border-[#F6F1F8]/20 py-2.5 text-sm text-[#F6F1F8] hover:border-[#F3BF48] transition-colors cursor-pointer"
              >
                <span>Sign Out ({firstName})</span>
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('customer_login')}
                disabled={signingIn}
                className="w-full bg-[#E00087] text-white py-2.5 text-sm font-semibold hover:bg-[#F51D9E] transition-colors cursor-pointer"
              >
                {signingIn ? 'Signing In…' : 'Customer Login'}
              </button>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
