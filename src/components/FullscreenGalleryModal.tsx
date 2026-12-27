import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Expand, Shrink, X } from 'lucide-react';
import type { GallerySlide } from '../lib/artwork';

interface FullscreenGalleryModalProps {
  slides: GallerySlide[];
  initialIndex: number;
  title: string;
  onClose: () => void;
  onIndexChange?: (index: number) => void;
}

/**
 * True edge-to-edge fullscreen swipe-only gallery modal.
 * - Zero arrow buttons (touch swipe, mouse drag-swipe, trackpad horizontal scroll).
 * - Keyboard ArrowLeft/ArrowRight/Escape supported for accessibility.
 * - Attempts native browser Fullscreen API while always filling 100vw x 100dvh.
 * - Tap the image to hide/show HUD chrome for unobstructed full-screen viewing.
 */
export function FullscreenGalleryModal({
  slides,
  initialIndex,
  title,
  onClose,
  onIndexChange,
}: FullscreenGalleryModalProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ startX: number; scrollLeft: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const scrollRafRef = useRef<number | null>(null);
  const [activeIndex, setActiveIndex] = useState(
    Math.max(0, Math.min(initialIndex, Math.max(0, slides.length - 1)))
  );
  const activeIndexRef = useRef(activeIndex);
  const [isDragging, setIsDragging] = useState(false);
  const [showHud, setShowHud] = useState(true);
  const [fitMode, setFitMode] = useState<'contain' | 'cover'>('contain');
  const total = slides.length;

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  const jumpToSlide = useCallback(
    (index: number, smooth = true) => {
      const clamped = ((index % total) + total) % total;
      setActiveIndex(clamped);
      onIndexChange?.(clamped);
      const track = trackRef.current;
      if (track) {
        track.scrollTo({
          left: clamped * track.clientWidth,
          behavior: smooth ? 'smooth' : 'auto',
        });
      }
    },
    [total, onIndexChange]
  );

  // Lock body scroll & enter native fullscreen once on mount (do NOT re-run on slide swipe)
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const node = rootRef.current;
    if (node && typeof node.requestFullscreen === 'function' && !document.fullscreenElement) {
      node.requestFullscreen().catch(() => {
        // Fallback viewport-filling 100vw x 100dvh still applies cleanly
      });
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      if (scrollRafRef.current !== null) cancelAnimationFrame(scrollRafRef.current);
      if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        jumpToSlide(activeIndexRef.current + 1);
      } else if (e.key === 'ArrowLeft') {
        jumpToSlide(activeIndexRef.current - 1);
      } else if (e.key === 'f' || e.key === 'F') {
        setFitMode((m) => (m === 'contain' ? 'cover' : 'contain'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, jumpToSlide]);

  // Snap to initial slide immediately on mount
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({ left: initialIndex * track.clientWidth, behavior: 'auto' });
  }, [initialIndex]);

  // Re-align scroll offset on viewport resize/orientation change
  useEffect(() => {
    const onResize = () => {
      const track = trackRef.current;
      if (!track) return;
      track.scrollTo({ left: activeIndexRef.current * track.clientWidth, behavior: 'auto' });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleScroll = () => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const track = trackRef.current;
      if (!track || track.clientWidth === 0) return;
      const idx = Math.round(track.scrollLeft / track.clientWidth);
      const clamped = Math.max(0, Math.min(idx, total - 1));
      if (clamped !== activeIndexRef.current) {
        setActiveIndex(clamped);
        onIndexChange?.(clamped);
      }
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return; // Let native touch momentum swipe handle touch
    const track = trackRef.current;
    if (!track) return;
    suppressClickRef.current = false;
    setIsDragging(true);
    dragRef.current = {
      startX: e.clientX,
      scrollLeft: track.scrollLeft,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const track = trackRef.current;
    if (!track) return;
    const dx = e.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 6) {
      dragRef.current.moved = true;
      suppressClickRef.current = true;
    }
    track.scrollLeft = dragRef.current.scrollLeft - dx;
  };

  const handlePointerUp = () => {
    if (!dragRef.current) return;
    const wasMoved = dragRef.current.moved;
    dragRef.current = null;
    setIsDragging(false);
    if (wasMoved) {
      const track = trackRef.current;
      if (track && track.clientWidth > 0) {
        const idx = Math.round(track.scrollLeft / track.clientWidth);
        jumpToSlide(idx);
      }
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
  };

  const current = slides[activeIndex];
  if (!current || total === 0) return null;

  const progressPct = total > 1 ? ((activeIndex + 1) / total) * 100 : 100;

  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} fullscreen gallery`}
      className="fixed inset-0 z-[100] w-screen h-[100dvh] bg-[#050404] overflow-hidden select-none jashnika-lightbox-in"
    >
      {/* True Edge-to-Edge Swipe Track (Zero Arrows) */}
      <div
        ref={trackRef}
        onScroll={handleScroll}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className={`flex w-full h-full overflow-x-auto jashnika-hide-scrollbar cursor-grab active:cursor-grabbing ${
          isDragging ? 'snap-none' : 'snap-x snap-mandatory'
        }`}
      >
        {slides.map((slide, idx) => (
          <div
            key={`fs-${slide.key}`}
            onClick={() => {
              if (suppressClickRef.current) {
                suppressClickRef.current = false;
                return;
              }
              setShowHud((s) => !s);
            }}
            className="w-screen h-[100dvh] shrink-0 snap-center snap-always relative flex items-center justify-center bg-[#050404]"
          >
            <img
              src={slide.url}
              alt={`${title} — ${slide.title}`}
              draggable={false}
              loading={Math.abs(idx - activeIndex) <= 1 ? 'eager' : 'lazy'}
              className={`w-full h-full transition-transform duration-500 ${
                fitMode === 'cover' ? 'object-cover' : 'object-contain'
              }`}
            />
          </div>
        ))}
      </div>

      {/* Floating Top HUD (auto-toggles on tap) */}
      <div
        className={`fixed top-0 inset-x-0 z-10 px-5 sm:px-8 py-5 flex items-center justify-between gap-4 bg-gradient-to-b from-black/80 via-black/35 to-transparent transition-all duration-300 pointer-events-none ${
          showHud ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
        }`}
      >
        <div className="min-w-0 pointer-events-auto">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#E9B95C] tabular-nums">
            {String(activeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
            <span className="hidden sm:inline text-[#B8ADA0]"> · Swipe to explore</span>
          </p>
          <p className="font-display text-lg sm:text-2xl text-[#FAF5EE] truncate leading-snug">
            {current.title}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 pointer-events-auto">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setFitMode((m) => (m === 'contain' ? 'cover' : 'contain'));
            }}
            aria-label={fitMode === 'contain' ? 'Fill screen' : 'Fit image'}
            title={fitMode === 'contain' ? 'Fill full screen (F)' : 'Fit whole photo (F)'}
            className="inline-flex items-center gap-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-[#FAF5EE] hover:border-[#E9B95C] hover:text-[#E9B95C] px-3.5 py-2 text-[11px] font-mono uppercase tracking-[0.12em] transition-colors cursor-pointer"
          >
            {fitMode === 'contain' ? (
              <>
                <Expand className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Fill</span>
              </>
            ) : (
              <>
                <Shrink className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Fit</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label="Exit fullscreen gallery"
            className="w-10 h-10 rounded-full flex items-center justify-center bg-black/55 backdrop-blur-md border border-white/25 text-[#FAF5EE] hover:border-[#E9B95C] hover:text-[#E9B95C] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Floating Bottom HUD: caption + sleek progress bar + dots */}
      <div
        className={`fixed bottom-0 inset-x-0 z-10 px-5 sm:px-8 pt-10 pb-6 bg-gradient-to-t from-black/85 via-black/40 to-transparent transition-all duration-300 pointer-events-none ${
          showHud ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        <div className="max-w-3xl mx-auto text-center space-y-3 pointer-events-auto">
          <p className="text-xs sm:text-sm text-[#FAF5EE]/85 leading-relaxed line-clamp-2">
            {current.caption}
          </p>

          <div className="flex items-center justify-center gap-2">
            {slides.map((slide, idx) => (
              <button
                key={`fs-dot-${slide.key}`}
                type="button"
                onClick={() => jumpToSlide(idx)}
                aria-label={`Jump to photo ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  idx === activeIndex
                    ? 'w-9 bg-[#E9B95C] shadow-[0_0_10px_rgba(233,185,92,0.7)]'
                    : 'w-2 bg-white/30 hover:bg-white/65'
                }`}
              />
            ))}
          </div>

          <div className="h-[2px] w-full max-w-xs mx-auto bg-white/15 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#E9B95C] to-[#D93860] transition-all duration-300 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
