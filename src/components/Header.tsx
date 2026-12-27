import { useState } from 'react';
import { Menu, X, LogOut } from 'lucide-react';
import type { User } from 'firebase/auth';

export type AppView = 'program' | 'detail' | 'tickets' | 'organizer';

interface HeaderProps {
  activeView: AppView;
  user: User | null;
  signingIn: boolean;
  onNavigate: (view: AppView, anchor?: string) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function Header({
  activeView,
  user,
  signingIn,
  onNavigate,
  onSignIn,
  onSignOut,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { label: string; view: AppView; anchor?: string }[] = [
    { label: 'Program', view: 'program' },
    { label: 'Upcoming', view: 'program', anchor: 'calendar' },
    { label: 'My Tickets', view: 'tickets' },
    { label: 'Organizer', view: 'organizer' },
  ];

  const handleNav = (view: AppView, anchor?: string) => {
    setMobileOpen(false);
    onNavigate(view, anchor);
  };

  const firstName = user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'Account';

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#0B0B0D]/95 backdrop-blur-md border-b border-[#F4EFE6]/10">
      <div className="max-w-[1440px] mx-auto h-full px-5 md:px-10 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav('program')}
          className="font-display text-2xl md:text-[26px] font-medium tracking-[0.06em] text-[#F4EFE6] hover:text-[#D4AF6A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Vespera
        </button>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-8">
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
                    ? 'text-[#F4EFE6] border-[#D4AF6A]'
                    : 'text-[#A39E93] border-transparent hover:text-[#F4EFE6] hover:border-[#F4EFE6]/30'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              aria-label={`Sign out ${firstName}`}
              className="inline-flex items-center gap-2 border border-[#F4EFE6]/20 px-4 py-2 text-xs font-medium tracking-[0.04em] text-[#F4EFE6] hover:border-[#D4AF6A] hover:text-[#D4AF6A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="max-w-[110px] truncate">{firstName}</span>
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="bg-[#D4AF6A] text-[#0B0B0D] px-5 py-2 text-xs font-semibold tracking-[0.05em] hover:bg-[#E2C48A] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {signingIn ? 'Signing In…' : 'Join / Sign In'}
            </button>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden p-2 text-[#F4EFE6] hover:text-[#D4AF6A] transition-colors cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile"
          className="md:hidden bg-[#121216] border-b border-[#F4EFE6]/10 px-5 py-4 flex flex-col gap-1"
        >
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNav(item.view, item.anchor)}
              className="text-left py-3 text-sm text-[#F4EFE6] border-b border-[#F4EFE6]/5 hover:text-[#D4AF6A] transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          <div className="pt-3">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignOut();
                }}
                className="w-full inline-flex items-center justify-center gap-2 border border-[#F4EFE6]/20 py-2.5 text-sm text-[#F4EFE6] hover:border-[#D4AF6A] transition-colors cursor-pointer"
              >
                <span>Sign Out ({firstName})</span>
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignIn();
                }}
                disabled={signingIn}
                className="w-full bg-[#D4AF6A] text-[#0B0B0D] py-2.5 text-sm font-semibold hover:bg-[#E2C48A] transition-colors cursor-pointer"
              >
                {signingIn ? 'Signing In…' : 'Register / Sign In with Google'}
              </button>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
