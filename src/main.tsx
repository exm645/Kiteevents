import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register PWA service worker cleanly for offline caching & auto-updates
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (registration) {
          void registration.update().catch(() => {});
        }
      },
      onRegisterError(error) {
        console.warn('Service worker registration skipped:', error);
      },
    });
  } catch {
    // ignore in unsupported contexts
  }
}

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

createRoot(document.getElementById('root')!).render(<App />);
