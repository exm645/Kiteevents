import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Google Maps Platform Case A (GHP / Demo Key) Quota Defense
declare global {
  interface Window {
    gm_authFailure?: () => void;
  }
}

window.gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const originalConsoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  try {
    const joined = args.map((a) => (typeof a === 'string' ? a : a instanceof Error ? a.message : '')).join(' ');
    if (/OverQuotaMapError|QuotaExceededError|REQUEST_DENIED.*quota/i.test(joined)) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  } catch {
    // ignore tap failure
  }
  originalConsoleError(...args);
};

// Paint the homepage immediately — never block initial render on service worker work.
createRoot(document.getElementById('root')!).render(<App />);

// BlinkFast Always-Fresh Service Worker Manager:
// - updateViaCache: 'none' guarantees browsers never serve a stale sw.js from HTTP cache.
// - Checks for a new deploy right after paint, when the tab becomes visible, and when back online.
// - Reloads at most once per deploy (15s sessionStorage guard) ONLY when an existing controller
//   is replaced (so first-time visitors never double-load) and never while editing a form input.
if (import.meta.env.PROD && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const RELOAD_GUARD_KEY = 'jashnika_sw_reloaded_at';
  const RELOAD_COOLDOWN_MS = 15_000;
  const hadController = Boolean(navigator.serviceWorker.controller);
  let pendingReload = false;

  const isUserEditingForm = () => {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName;
    return (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      (el instanceof HTMLElement && el.isContentEditable)
    );
  };

  const canSafeReloadNow = () => {
    try {
      const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
      if (Date.now() - last < RELOAD_COOLDOWN_MS) return false;
      sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
    } catch {
      // sessionStorage unavailable (e.g. strict privacy mode) — skip auto-reload to avoid loops
      return false;
    }
    return true;
  };

  const triggerFreshReload = () => {
    if (isUserEditingForm()) {
      pendingReload = true;
      return;
    }
    if (canSafeReloadNow()) {
      window.location.reload();
    }
  };

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    triggerFreshReload();
  });

  document.addEventListener('focusout', () => {
    if (!pendingReload) return;
    setTimeout(() => {
      if (!pendingReload || isUserEditingForm()) return;
      pendingReload = false;
      if (canSafeReloadNow()) {
        window.location.reload();
      }
    }, 300);
  });

  const startRegistration = () => {
    const swUrl = `${import.meta.env.BASE_URL}sw.js`;
    navigator.serviceWorker
      .register(swUrl, {
        scope: import.meta.env.BASE_URL,
        updateViaCache: 'none',
      })
      .then((registration) => {
        const checkUpdate = () => {
          void registration.update().catch(() => {});
        };
        checkUpdate();
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') checkUpdate();
        });
        window.addEventListener('online', checkUpdate);
        // Periodic silent check for tabs left open for long periods (every 15 min)
        window.setInterval(checkUpdate, 15 * 60 * 1000);
      })
      .catch((error) => {
        console.warn('Service worker registration skipped:', error);
      });
  };

  const idle = (
    window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    }
  ).requestIdleCallback;
  if (idle) {
    idle(startRegistration, { timeout: 1500 });
  } else {
    window.setTimeout(startRegistration, 0);
  }
}
