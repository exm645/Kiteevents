import { useState } from 'react';
import { Menu, X, LogOut } from 'lucide-react';
import type { User } from 'firebase/auth';
import { BRAND_NAME, BRAND_TAGLINE } from '../lib/domain';
import { PWAInstallButton } from './PWAInstallButton';

export type AppView = 'program' | 'detail' | 'partners' | 'tickets' | 'organizer' | 'policy';

interface HeaderProps {
  activeView: AppView;
  user: User | null;
  isStaff: boolean;
  signingIn: boolean;
  onNavigate: (view: AppView, anchor?: string) => void;
  onOpenLogin: () => void;
  onSignOut: () => void;
}

export function Header({
  activeView,
  user,
  isStaff,
  signingIn,
  onNavigate,
  onOpenLogin,
  onSignOut,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { label: string; view: AppView; anchor?: string }[] = [
    { label: 'Events', view: 'program' },
    { label: 'Partners', view: 'partners' },
    { label: 'Venue & Query', view: 'program', anchor: 'venue-query' },
    ...(user ? [{ label: 'My Passes', view: 'tickets' as const }] : []),
    ...(user && isStaff ? [{ label: 'Organizer', view: 'organizer' as const }] : []),
  ];

  const handleNav = (view: AppView, anchor?: string) => {
    setMobileOpen(false);
    onNavigate(view, anchor);
  };

  const firstName = user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'Account';
  const logoSrc = `${import.meta.env.BASE_URL}logo-mark-192.png`;

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#0B0A09]/85 backdrop-blur-xl border-b border-[#FAF5EE]/10">
      <div className="max-w-[1440px] mx-auto h-full px-5 md:px-10 flex items-center justify-between gap-4">
        {/* Zone 1: Brand emblem + wordmark + tagline */}
        <button
          type="button"
          onClick={() => handleNav('program')}
          title={BRAND_TAGLINE}
          className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 group cursor-pointer"
        >
          <img
            src={logoSrc}
            alt={`${BRAND_NAME} logo`}
            width={36}
            height={36}
            decoding="async"
            className="w-9 h-9 rounded-xl border border-[#E9B95C]/45 bg-[#141210] object-cover shrink-0 group-hover:border-[#E9B95C] group-hover:scale-105 transition-all duration-300"
          />
          <span className="flex flex-col items-start">
            <span className="font-display text-lg sm:text-[21px] font-semibold tracking-[0.06em] text-[#FAF5EE] group-hover:text-[#E9B95C] transition-colors leading-none">
              {BRAND_NAME}
            </span>
            <span className="font-mono text-[8px] sm:text-[9px] tracking-[0.16em] uppercase text-[#E9B95C]/85 leading-none mt-1">
              {BRAND_TAGLINE}
            </span>
          </span>
        </button>

        {/* Zone 2: Pill-framed frosted navigation (strictly role-scoped) */}
        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-1 rounded-full bg-[#141210]/85 border border-[#FAF5EE]/10 p-1 backdrop-blur-md"
        >
          {navItems.map((item) => {
            const isActive =
              !item.anchor &&
              (activeView === item.view || (activeView === 'detail' && item.view === 'program'));
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNav(item.view, item.anchor)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium tracking-[0.02em] whitespace-nowrap shrink-0 transition-all duration-300 cursor-pointer ${
                  isActive
                    ? 'bg-[#E9B95C] text-[#0B0A09] font-semibold shadow-[0_4px_16px_rgba(233,185,92,0.3)]'
                    : 'text-[#B8ADA0] hover:text-[#FAF5EE] hover:bg-white/5'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Install App + clean Sign In / Account pill */}
        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          <PWAInstallButton variant="header" />
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              aria-label={`Sign out ${firstName}`}
              className="inline-flex items-center gap-2 rounded-full border border-[#FAF5EE]/20 bg-[#141210]/80 px-4 py-2 text-xs font-medium tracking-[0.04em] text-[#FAF5EE] hover:border-[#E9B95C] hover:text-[#E9B95C] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isStaff && (
                <span
                  className="w-2 h-2 rounded-full bg-[#E9B95C] shrink-0"
                  title="Verified staff account"
                  aria-hidden="true"
                />
              )}
              <span className="max-w-[110px] truncate">{firstName}</span>
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              disabled={signingIn}
              className="jashnika-btn-magenta rounded-full bg-[#D93860] text-white px-5 py-2 text-xs font-semibold tracking-[0.04em] hover:bg-[#EC4A72] disabled:opacity-60 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              {signingIn ? 'Signing In…' : 'Sign In'}
            </button>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="lg:hidden rounded-full p-2 text-[#FAF5EE] hover:bg-white/5 hover:text-[#E9B95C] transition-colors cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile"
          className="lg:hidden bg-[#141210]/96 backdrop-blur-xl border-b border-[#FAF5EE]/10 px-5 py-4 flex flex-col gap-1 jashnika-modal-in shadow-2xl"
        >
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNav(item.view, item.anchor)}
              className="text-left py-3 px-3 rounded-xl text-sm text-[#FAF5EE] hover:bg-white/5 hover:text-[#E9B95C] transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          <div className="pt-3 mt-1 border-t border-[#FAF5EE]/10 flex flex-col gap-2.5">
            <PWAInstallButton variant="drawer" onAfterAction={() => setMobileOpen(false)} />
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignOut();
                }}
                className="w-full rounded-full inline-flex items-center justify-center gap-2 border border-[#FAF5EE]/20 py-2.5 text-sm text-[#FAF5EE] hover:border-[#E9B95C] transition-colors cursor-pointer"
              >
                {isStaff && (
                  <span
                    className="w-2 h-2 rounded-full bg-[#E9B95C] shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>Sign Out ({firstName})</span>
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenLogin();
                }}
                disabled={signingIn}
                className="w-full rounded-full bg-[#D93860] text-white py-2.5 text-sm font-semibold hover:bg-[#EC4A72] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {signingIn ? 'Signing In…' : 'Sign In'}
              </button>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
