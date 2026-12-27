import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { BRAND_NAME, BRAND_TAGLINE } from '../lib/domain';

interface PWAInstallButtonProps {
  variant?: 'header' | 'drawer' | 'footer';
  onAfterAction?: () => void;
}

export function PWAInstallButton({ variant = 'header', onAfterAction }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (!guideOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGuideOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [guideOpen]);

  if (isInstalled) return null;

  const iconSrc = `${import.meta.env.BASE_URL}pwa-192x192.png`;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      onAfterAction?.();
      return;
    }
    setGuideOpen(true);
  };

  const buttonClass =
    variant === 'drawer'
      ? 'w-full inline-flex items-center justify-center gap-2 border border-[#D4AF6A]/50 text-[#D4AF6A] py-2.5 text-sm font-medium hover:bg-[#D4AF6A]/10 transition-colors cursor-pointer'
      : variant === 'footer'
      ? 'inline-flex items-center gap-1.5 text-xs text-[#D4AF6A] hover:text-[#E2C48A] transition-colors cursor-pointer'
      : 'inline-flex items-center gap-1.5 border border-[#D4AF6A]/45 text-[#D4AF6A] px-3 py-2 text-xs font-medium tracking-[0.03em] hover:bg-[#D4AF6A]/12 hover:border-[#D4AF6A] transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  const label = variant === 'header' ? 'Install App' : 'Install Jashnika App';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label={isInstallable ? `Install ${BRAND_NAME} app` : `How to install ${BRAND_NAME} app`}
        className={buttonClass}
      >
        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </button>

      {guideOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
            onClick={() => setGuideOpen(false)}
          >
            <div
              className="w-full max-w-md bg-[#121216] border border-[#D4AF6A]/35 p-6 text-[#F4EFE6] shadow-2xl jashnika-modal-in relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close install instructions"
                className="absolute top-4 right-4 p-1.5 text-[#A39E93] hover:text-[#F4EFE6] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-4 mb-5 pr-8">
                <img
                  src={iconSrc}
                  alt={`${BRAND_NAME} app icon`}
                  className="w-16 h-16 rounded-xl border border-[#D4AF6A]/35 shrink-0 bg-[#0B0B0D] object-cover"
                />
                <div>
                  <h2 id="pwa-install-title" className="font-display text-2xl tracking-[0.05em] text-[#F4EFE6] leading-tight">
                    {BRAND_NAME}
                  </h2>
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#D4AF6A] mt-1">
                    {BRAND_TAGLINE}
                  </p>
                </div>
              </div>

              <p className="text-sm text-[#D5CFC3] leading-relaxed mb-5">
                Install {BRAND_NAME} on your home screen for one-tap access to Lalkothi Jaipur events, QR digital passes, and offline pass viewing.
              </p>

              {isInstallable ? (
                <button
                  type="button"
                  onClick={async () => {
                    await install();
                    setGuideOpen(false);
                    onAfterAction?.();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#D4AF6A] text-[#0B0B0D] py-3 text-sm font-semibold hover:bg-[#E2C48A] transition-colors cursor-pointer mb-3"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Install Now</span>
                </button>
              ) : isIOS ? (
                <ol className="space-y-3 text-sm text-[#D5CFC3] bg-[#0B0B0D] border border-[#F4EFE6]/10 p-4">
                  <li className="flex items-start gap-3">
                    <Share className="w-4 h-4 text-[#D4AF6A] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Tap the <strong className="text-[#F4EFE6]">Share</strong> button at the bottom of Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <PlusSquare className="w-4 h-4 text-[#D4AF6A] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Scroll down and select <strong className="text-[#F4EFE6]">Add to Home Screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Smartphone className="w-4 h-4 text-[#D4AF6A] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Tap <strong className="text-[#F4EFE6]">Add</strong> to launch {BRAND_NAME} like a native app.
                    </span>
                  </li>
                </ol>
              ) : (
                <ol className="space-y-3 text-sm text-[#D5CFC3] bg-[#0B0B0D] border border-[#F4EFE6]/10 p-4">
                  <li className="flex items-start gap-3">
                    <MoreVertical className="w-4 h-4 text-[#D4AF6A] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Open your browser menu (<strong className="text-[#F4EFE6]">⋮</strong>) or click the <strong className="text-[#F4EFE6]">Install</strong> icon in the address bar.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Download className="w-4 h-4 text-[#D4AF6A] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Select <strong className="text-[#F4EFE6]">Install app</strong> or <strong className="text-[#F4EFE6]">Add to Home screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Smartphone className="w-4 h-4 text-[#D4AF6A] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Launch from your home screen or desktop app drawer anytime — works full-screen with our custom logo.
                    </span>
                  </li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="w-full mt-5 border border-[#F4EFE6]/20 py-2.5 text-xs font-medium tracking-[0.04em] text-[#F4EFE6] hover:border-[#D4AF6A] hover:text-[#D4AF6A] transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
