import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import type { GallerySlide } from '../lib/artwork';

interface EventGalleryCarouselProps {
  slides: GallerySlide[];
  eventTitle: string;
  aspectClassName?: string;
}

export function EventGalleryCarousel({
  slides,
  eventTitle,
  aspectClassName = 'aspect-[16/10]',
}: EventGalleryCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [failedKeys, setFailedKeys] = useState<Record<string, boolean>>({});
  const dragStartX = useRef<number | null>(null);
  const thumbRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const thumbStripRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);

  const total = slides.length;
  const safeIndex = total > 0 ? Math.min(activeIndex, total - 1) : 0;
  const current = slides[safeIndex];

  useEffect(() => {
    setActiveIndex(0);
  }, [eventTitle]);

  useEffect(() => {
    const btn = thumbRefs.current[safeIndex];
    const strip = thumbStripRef.current;
    if (hasMountedRef.current && btn && strip) {
      const targetLeft = btn.offsetLeft - strip.clientWidth / 2 + btn.clientWidth / 2;
      strip.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    }
    hasMountedRef.current = true;
    if (total > 1) {
      const nextUrl = slides[(safeIndex + 1) % total]?.url;
      const prevUrl = slides[(safeIndex - 1 + total) % total]?.url;
      if (nextUrl) {
        const img = new Image();
        img.src = nextUrl;
      }
      if (prevUrl && prevUrl !== nextUrl) {
        const img = new Image();
        img.src = prevUrl;
      }
    }
  }, [safeIndex, slides, total]);

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % total);
  }, [total]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [lightboxOpen, goPrev, goNext]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartX.current = e.clientX;
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartX.current === null) return;
    const delta = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(delta) > 45) {
      if (delta < 0) goNext();
      else goPrev();
    }
  };

  if (total === 0 || !current) return null;

  const paddedIndex = String(safeIndex + 1).padStart(2, '0');
  const paddedTotal = String(total).padStart(2, '0');

  return (
    <div className="space-y-3" aria-label={`${eventTitle} photo gallery`}>
      {/* Main Interactive Slide Frame */}
      <div
        className={`group relative ${aspectClassName} w-full overflow-hidden border border-[#F6F1F8]/15 bg-[#281035] select-none touch-pan-y`}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        {failedKeys[current.key] ? (
          <div className="w-full h-full flex flex-col items-center justify-center bg-[#281035] p-6 text-center">
            <p className="font-display text-2xl text-[#F3BF48] mb-1">{current.title}</p>
            <p className="text-xs text-[#B8A9C7] max-w-sm">{current.caption}</p>
          </div>
        ) : (
          <img
            key={current.key}
            src={current.url}
            alt={`${eventTitle} — ${current.title}`}
            draggable={false}
            loading={safeIndex === 0 ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={safeIndex === 0 ? 'high' : 'auto'}
            onError={() => setFailedKeys((prev) => ({ ...prev, [current.key]: true }))}
            className="w-full h-full object-cover jashnika-photo-pop"
          />
        )}

        {/* Scrim & Caption */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#14091E]/90 via-transparent to-[#14091E]/30 pointer-events-none" />

        <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between gap-3">
          <span className="font-mono text-[11px] tracking-[0.16em] uppercase bg-[#14091E]/75 border border-[#F3BF48]/40 text-[#F3BF48] px-2.5 py-1 tabular-nums">
            {paddedIndex} / {paddedTotal}
          </span>
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="Open fullscreen gallery"
            className="inline-flex items-center gap-1.5 bg-[#14091E]/75 border border-[#F6F1F8]/25 text-[#F6F1F8] px-2.5 py-1 text-[11px] font-mono uppercase tracking-[0.1em] hover:border-[#F3BF48] hover:text-[#F3BF48] transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" aria-hidden="true" />
            Full View
          </button>
        </div>

        {/* Left / Right Swipe Arrows */}
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous photo"
          className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center bg-[#14091E]/75 border border-[#F3BF48]/45 text-[#F6F1F8] hover:bg-[#F3BF48] hover:text-[#14091E] transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={goNext}
          aria-label="Next photo"
          className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center bg-[#14091E]/75 border border-[#F3BF48]/45 text-[#F6F1F8] hover:bg-[#F3BF48] hover:text-[#14091E] transition-colors cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="absolute bottom-0 inset-x-0 px-4 sm:px-6 pb-4 pt-8 pointer-events-none">
          <p className="font-display text-xl sm:text-2xl text-[#F6F1F8] leading-tight">
            {current.title}
          </p>
          <p className="text-xs text-[#E3D9EC] mt-0.5 line-clamp-2 max-w-xl">
            {current.caption}
          </p>
        </div>
      </div>

      {/* Horizontal Scrollable Thumbnail Filmstrip */}
      <div
        ref={thumbStripRef}
        className="relative flex items-center gap-2.5 overflow-x-auto pb-1.5 jashnika-hide-scrollbar snap-x snap-mandatory"
      >
        {slides.map((slide, idx) => {
          const active = idx === safeIndex;
          return (
            <button
              key={slide.key}
              ref={(el) => {
                thumbRefs.current[idx] = el;
              }}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`Show photo ${idx + 1}: ${slide.title}`}
              aria-current={active ? 'true' : undefined}
              className={`snap-start relative shrink-0 w-24 sm:w-28 aspect-[16/10] overflow-hidden border transition-all cursor-pointer ${
                active
                  ? 'border-[#F3BF48] ring-1 ring-[#F3BF48]/60 opacity-100'
                  : 'border-[#F6F1F8]/15 opacity-55 hover:opacity-90 hover:border-[#F6F1F8]/40'
              }`}
            >
              <img
                src={slide.url}
                alt={slide.title}
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </button>
          );
        })}
      </div>

      {/* Fullscreen Lightbox */}
      {lightboxOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${eventTitle} fullscreen gallery`}
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 jashnika-lightbox-in"
            onClick={(e) => {
              if (e.target === e.currentTarget) setLightboxOpen(false);
            }}
          >
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#F3BF48] tabular-nums">
                  {paddedIndex} / {paddedTotal} · Swipe or use arrow keys
                </p>
                <p className="font-display text-xl sm:text-2xl text-[#F6F1F8] truncate">
                  {eventTitle} — {current.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close fullscreen gallery"
                className="p-2 border border-[#F6F1F8]/25 text-[#F6F1F8] hover:border-[#F3BF48] hover:text-[#F3BF48] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              className="relative flex-1 flex items-center justify-center my-4 min-h-0 select-none"
              onPointerDown={onPointerDown}
              onPointerUp={onPointerUp}
            >
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous photo"
                className="absolute left-2 sm:left-4 z-10 w-11 h-11 flex items-center justify-center bg-[#14091E]/80 border border-[#F3BF48]/50 text-[#F6F1F8] hover:bg-[#F3BF48] hover:text-[#14091E] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>

              <img
                key={`lb-${current.key}`}
                src={current.url}
                alt={`${eventTitle} — ${current.title}`}
                draggable={false}
                className="max-w-full max-h-[72vh] object-contain border border-[#F6F1F8]/10 jashnika-photo-pop"
              />

              <button
                type="button"
                onClick={goNext}
                aria-label="Next photo"
                className="absolute right-2 sm:right-4 z-10 w-11 h-11 flex items-center justify-center bg-[#14091E]/80 border border-[#F3BF48]/50 text-[#F6F1F8] hover:bg-[#F3BF48] hover:text-[#14091E] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </div>

            <div className="text-center space-y-3">
              <p className="text-xs sm:text-sm text-[#E3D9EC] max-w-xl mx-auto">
                {current.caption}
              </p>
              <div className="flex items-center justify-center gap-2 overflow-x-auto pb-1 jashnika-hide-scrollbar">
                {slides.map((slide, idx) => (
                  <button
                    key={`lb-dot-${slide.key}`}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Jump to photo ${idx + 1}`}
                    className={`h-1.5 transition-all cursor-pointer ${
                      idx === safeIndex
                        ? 'w-8 bg-[#F3BF48]'
                        : 'w-2.5 bg-[#F6F1F8]/30 hover:bg-[#F6F1F8]/60'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
