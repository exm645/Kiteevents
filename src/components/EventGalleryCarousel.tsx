import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, MoveHorizontal } from 'lucide-react';
import { FullscreenGalleryModal } from './FullscreenGalleryModal';
import type { GallerySlide } from '../lib/artwork';

interface EventGalleryCarouselProps {
  slides: GallerySlide[];
  eventTitle: string;
  aspectClassName?: string;
}

/**
 * Swipe-only editorial event photo carousel.
 * - Zero arrow buttons: native touch swipe, trackpad horizontal scroll, and mouse drag-swipe.
 * - True edge-to-edge fullscreen view via FullscreenGalleryModal.
 * - Live scroll-synced index, progress bar, and horizontal thumbnail filmstrip.
 */
export function EventGalleryCarousel({
  slides,
  eventTitle,
  aspectClassName = 'aspect-[16/10]',
}: EventGalleryCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [failedKeys, setFailedKeys] = useState<Record<string, boolean>>({});
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ startX: number; scrollLeft: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);
  const scrollRafRef = useRef<number | null>(null);
  const thumbRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const thumbStripRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);

  const total = slides.length;
  const safeIndex = total > 0 ? Math.min(activeIndex, total - 1) : 0;
  const current = slides[safeIndex];

  useEffect(() => {
    setActiveIndex(0);
    if (trackRef.current) trackRef.current.scrollTo({ left: 0, behavior: 'auto' });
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

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) cancelAnimationFrame(scrollRafRef.current);
    };
  }, []);

  const jumpToSlide = useCallback(
    (index: number, smooth = true) => {
      const clamped = Math.max(0, Math.min(index, total - 1));
      setActiveIndex(clamped);
      const track = trackRef.current;
      if (track) {
        track.scrollTo({
          left: clamped * track.clientWidth,
          behavior: smooth ? 'smooth' : 'auto',
        });
      }
    },
    [total]
  );

  const handleScroll = () => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const track = trackRef.current;
      if (!track || track.clientWidth === 0) return;
      const idx = Math.round(track.scrollLeft / track.clientWidth);
      const clamped = Math.max(0, Math.min(idx, total - 1));
      if (clamped !== activeIndex) setActiveIndex(clamped);
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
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
    if (!dragRef.current || !trackRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 6) {
      dragRef.current.moved = true;
      suppressClickRef.current = true;
    }
    trackRef.current.scrollLeft = dragRef.current.scrollLeft - dx;
  };

  const handlePointerUp = () => {
    if (!dragRef.current) return;
    const wasMoved = dragRef.current.moved;
    dragRef.current = null;
    setIsDragging(false);
    if (wasMoved && trackRef.current && trackRef.current.clientWidth > 0) {
      const idx = Math.round(trackRef.current.scrollLeft / trackRef.current.clientWidth);
      jumpToSlide(idx);
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
  };

  if (total === 0 || !current) return null;

  const paddedIndex = String(safeIndex + 1).padStart(2, '0');
  const paddedTotal = String(total).padStart(2, '0');
  const progressPct = total > 1 ? ((safeIndex + 1) / total) * 100 : 100;

  return (
    <div className="space-y-4" aria-label={`${eventTitle} photo gallery`}>
      {/* Main Swipe-Only Slide Frame (Zero Arrow Buttons) */}
      <div className="relative rounded-2xl overflow-hidden border border-[#FAF5EE]/12 bg-[#141210] shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
        <div
          ref={trackRef}
          onScroll={handleScroll}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className={`flex w-full ${aspectClassName} overflow-x-auto jashnika-hide-scrollbar select-none cursor-grab active:cursor-grabbing ${
            isDragging ? 'snap-none' : 'snap-x snap-mandatory'
          }`}
        >
          {slides.map((slide, idx) => (
            <div
              key={slide.key}
              onClick={() => {
                if (suppressClickRef.current) {
                  suppressClickRef.current = false;
                  return;
                }
                setLightboxOpen(true);
              }}
              className="w-full h-full shrink-0 snap-center snap-always relative"
            >
              {failedKeys[slide.key] ? (
                <div className="w-full h-full flex flex-col items-center justify-center bg-[#1C1915] p-6 text-center">
                  <p className="font-display text-2xl text-[#E9B95C] mb-1">{slide.title}</p>
                  <p className="text-xs text-[#B8ADA0] max-w-sm">{slide.caption}</p>
                </div>
              ) : (
                <img
                  src={slide.url}
                  alt={`${eventTitle} — ${slide.title}`}
                  draggable={false}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  decoding="async"
                  fetchPriority={idx === 0 ? 'high' : 'auto'}
                  onError={() => setFailedKeys((prev) => ({ ...prev, [slide.key]: true }))}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
          ))}
        </div>

        {/* Soft atmospheric scrim */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0A09]/92 via-transparent to-[#0B0A09]/35 pointer-events-none" />

        {/* Top floating controls */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-3 pointer-events-none">
          <span className="font-mono text-[11px] tracking-[0.18em] uppercase rounded-full bg-black/55 backdrop-blur-md border border-[#E9B95C]/35 text-[#E9B95C] px-3 py-1 tabular-nums">
            {paddedIndex} / {paddedTotal}
          </span>
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="Open true fullscreen gallery"
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-[#FAF5EE] px-3.5 py-1.5 text-[11px] font-mono uppercase tracking-[0.12em] hover:border-[#E9B95C] hover:text-[#E9B95C] transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            Full Screen
          </button>
        </div>

        {/* Bottom caption + swipe indicator */}
        <div className="absolute bottom-0 inset-x-0 px-5 sm:px-7 pb-5 pt-10 pointer-events-none flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="font-display text-2xl sm:text-3xl text-[#FAF5EE] leading-tight">
              {current.title}
            </p>
            <p className="text-xs sm:text-sm text-[#FAF5EE]/75 mt-1 line-clamp-2 max-w-xl">
              {current.caption}
            </p>
          </div>
          {total > 1 && (
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#E9B95C]/90 shrink-0 jashnika-swipe-hint">
              <MoveHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              Swipe
            </span>
          )}
        </div>
      </div>

      {/* Sleek progress bar + dot strip */}
      {total > 1 && (
        <div className="flex items-center gap-4 px-1">
          <div className="flex-1 h-[2px] bg-[#FAF5EE]/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#E9B95C] to-[#D93860] transition-all duration-300 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center gap-1.5">
            {slides.map((slide, idx) => (
              <button
                key={`dot-${slide.key}`}
                type="button"
                onClick={() => jumpToSlide(idx)}
                aria-label={`Show photo ${idx + 1}: ${slide.title}`}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  idx === safeIndex
                    ? 'w-7 bg-[#E9B95C]'
                    : 'w-1.5 bg-[#FAF5EE]/25 hover:bg-[#FAF5EE]/55'
                }`}
              />
            ))}
          </div>
        </div>
      )}

      {/* Horizontal Swipeable Thumbnail Filmstrip */}
      <div
        ref={thumbStripRef}
        className="relative flex items-center gap-3 overflow-x-auto pb-1.5 jashnika-hide-scrollbar snap-x snap-mandatory"
      >
        {slides.map((slide, idx) => {
          const active = idx === safeIndex;
          return (
            <button
              key={`thumb-${slide.key}`}
              ref={(el) => {
                thumbRefs.current[idx] = el;
              }}
              type="button"
              onClick={() => jumpToSlide(idx)}
              aria-label={`Show photo ${idx + 1}: ${slide.title}`}
              aria-current={active ? 'true' : undefined}
              className={`snap-start relative shrink-0 w-24 sm:w-28 aspect-[16/10] rounded-xl overflow-hidden border transition-all duration-300 cursor-pointer ${
                active
                  ? 'border-[#E9B95C] ring-2 ring-[#E9B95C]/30 opacity-100 scale-[1.02]'
                  : 'border-[#FAF5EE]/12 opacity-50 hover:opacity-90 hover:border-[#FAF5EE]/35'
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

      {/* True Edge-to-Edge Fullscreen Lightbox */}
      {lightboxOpen && (
        <FullscreenGalleryModal
          slides={slides}
          initialIndex={safeIndex}
          title={eventTitle}
          onClose={() => setLightboxOpen(false)}
          onIndexChange={(idx) => jumpToSlide(idx, false)}
        />
      )}
    </div>
  );
}
