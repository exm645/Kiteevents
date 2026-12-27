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
      ? 'w-full inline-flex items-center justify-center gap-2 border border-[#F3BF48]/50 text-[#F3BF48] py-2.5 text-sm font-medium hover:bg-[#F3BF48]/10 transition-colors cursor-pointer'
      : variant === 'footer'
      ? 'inline-flex items-center gap-1.5 text-xs text-[#F3BF48] hover:text-[#F8D477] transition-colors cursor-pointer'
      : 'inline-flex items-center gap-1.5 border border-[#F3BF48]/45 text-[#F3BF48] px-3 py-2 text-xs font-medium tracking-[0.03em] hover:bg-[#F3BF48]/12 hover:border-[#F3BF48] transition-colors whitespace-nowrap shrink-0 cursor-pointer';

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
              className="w-full max-w-md bg-[#281035] border border-[#F3BF48]/35 p-6 text-[#F6F1F8] shadow-2xl jashnika-modal-in relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close install instructions"
                className="absolute top-4 right-4 p-1.5 text-[#B8A9C7] hover:text-[#F6F1F8] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-4 mb-5 pr-8">
                <img
                  src={iconSrc}
                  alt={`${BRAND_NAME} app icon`}
                  className="w-16 h-16 rounded-xl border border-[#F3BF48]/35 shrink-0 bg-[#14091E] object-cover"
                />
                <div>
                  <h2 id="pwa-install-title" className="font-display text-2xl tracking-[0.05em] text-[#F6F1F8] leading-tight">
                    {BRAND_NAME}
                  </h2>
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#F3BF48] mt-1">
                    {BRAND_TAGLINE}
                  </p>
                </div>
              </div>

              <p className="text-sm text-[#E3D9EC] leading-relaxed mb-5">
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
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#F3BF48] text-[#14091E] py-3 text-sm font-semibold hover:bg-[#F8D477] transition-colors cursor-pointer mb-3"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Install Now</span>
                </button>
              ) : isIOS ? (
                <ol className="space-y-3 text-sm text-[#E3D9EC] bg-[#14091E] border border-[#F6F1F8]/10 p-4">
                  <li className="flex items-start gap-3">
                    <Share className="w-4 h-4 text-[#F3BF48] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Tap the <strong className="text-[#F6F1F8]">Share</strong> button at the bottom of Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <PlusSquare className="w-4 h-4 text-[#F3BF48] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Scroll down and select <strong className="text-[#F6F1F8]">Add to Home Screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Smartphone className="w-4 h-4 text-[#F3BF48] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Tap <strong className="text-[#F6F1F8]">Add</strong> to launch {BRAND_NAME} like a native app.
                    </span>
                  </li>
                </ol>
              ) : (
                <ol className="space-y-3 text-sm text-[#E3D9EC] bg-[#14091E] border border-[#F6F1F8]/10 p-4">
                  <li className="flex items-start gap-3">
                    <MoreVertical className="w-4 h-4 text-[#F3BF48] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Open your browser menu (<strong className="text-[#F6F1F8]">⋮</strong>) or click the <strong className="text-[#F6F1F8]">Install</strong> icon in the address bar.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Download className="w-4 h-4 text-[#F3BF48] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Select <strong className="text-[#F6F1F8]">Install app</strong> or <strong className="text-[#F6F1F8]">Add to Home screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Smartphone className="w-4 h-4 text-[#F3BF48] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Launch from your home screen or desktop app drawer anytime — works full-screen with our custom logo.
                    </span>
                  </li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="w-full mt-5 border border-[#F6F1F8]/20 py-2.5 text-xs font-medium tracking-[0.04em] text-[#F6F1F8] hover:border-[#F3BF48] hover:text-[#F3BF48] transition-colors cursor-pointer"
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
