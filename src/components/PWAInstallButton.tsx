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
      ? 'w-full inline-flex items-center justify-center gap-2 border border-[#E9B95C]/50 text-[#E9B95C] py-2.5 text-sm font-medium hover:bg-[#E9B95C]/10 transition-colors cursor-pointer'
      : variant === 'footer'
      ? 'inline-flex items-center gap-1.5 text-xs text-[#E9B95C] hover:text-[#F4CB78] transition-colors cursor-pointer'
      : 'inline-flex items-center gap-1.5 border border-[#E9B95C]/45 text-[#E9B95C] px-3 py-2 text-xs font-medium tracking-[0.03em] hover:bg-[#E9B95C]/12 hover:border-[#E9B95C] transition-colors whitespace-nowrap shrink-0 cursor-pointer';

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
              className="w-full max-w-md bg-[#141210] border border-[#E9B95C]/35 p-6 text-[#FAF5EE] shadow-2xl jashnika-modal-in relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close install instructions"
                className="absolute top-4 right-4 p-1.5 text-[#B8ADA0] hover:text-[#FAF5EE] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-4 mb-5 pr-8">
                <img
                  src={iconSrc}
                  alt={`${BRAND_NAME} app icon`}
                  className="w-16 h-16 rounded-xl border border-[#E9B95C]/35 shrink-0 bg-[#0B0A09] object-cover"
                />
                <div>
                  <h2 id="pwa-install-title" className="font-display text-2xl tracking-[0.05em] text-[#FAF5EE] leading-tight">
                    {BRAND_NAME}
                  </h2>
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#E9B95C] mt-1">
                    {BRAND_TAGLINE}
                  </p>
                </div>
              </div>

              <p className="text-sm text-[#EAE2D8] leading-relaxed mb-5">
                Install {BRAND_NAME} on your home screen for one-tap access to Jaipur events, QR digital passes, and offline pass viewing.
              </p>

              {isInstallable ? (
                <button
                  type="button"
                  onClick={async () => {
                    await install();
                    setGuideOpen(false);
                    onAfterAction?.();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#E9B95C] text-[#0B0A09] py-3 text-sm font-semibold hover:bg-[#F4CB78] transition-colors cursor-pointer mb-3"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Install Now</span>
                </button>
              ) : isIOS ? (
                <ol className="space-y-3 text-sm text-[#EAE2D8] bg-[#0B0A09] border border-[#FAF5EE]/10 p-4">
                  <li className="flex items-start gap-3">
                    <Share className="w-4 h-4 text-[#E9B95C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Tap the <strong className="text-[#FAF5EE]">Share</strong> button at the bottom of Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <PlusSquare className="w-4 h-4 text-[#E9B95C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Scroll down and select <strong className="text-[#FAF5EE]">Add to Home Screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Smartphone className="w-4 h-4 text-[#E9B95C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Tap <strong className="text-[#FAF5EE]">Add</strong> to launch {BRAND_NAME} like a native app.
                    </span>
                  </li>
                </ol>
              ) : (
                <ol className="space-y-3 text-sm text-[#EAE2D8] bg-[#0B0A09] border border-[#FAF5EE]/10 p-4">
                  <li className="flex items-start gap-3">
                    <MoreVertical className="w-4 h-4 text-[#E9B95C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Open your browser menu (<strong className="text-[#FAF5EE]">⋮</strong>) or click the <strong className="text-[#FAF5EE]">Install</strong> icon in the address bar.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Download className="w-4 h-4 text-[#E9B95C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Select <strong className="text-[#FAF5EE]">Install app</strong> or <strong className="text-[#FAF5EE]">Add to Home screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Smartphone className="w-4 h-4 text-[#E9B95C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Launch from your home screen or desktop app drawer anytime — works full-screen with our custom logo.
                    </span>
                  </li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="w-full mt-5 border border-[#FAF5EE]/20 py-2.5 text-xs font-medium tracking-[0.04em] text-[#FAF5EE] hover:border-[#E9B95C] hover:text-[#E9B95C] transition-colors cursor-pointer"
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
