import { useRef, useState } from 'react';
import { Expand, MoveHorizontal } from 'lucide-react';
import { HOME_SHOWCASE_GALLERY, type GallerySlide } from '../lib/artwork';
import { FullscreenGalleryModal } from './FullscreenGalleryModal';
import { Reveal } from './Reveal';

interface HorizontalMomentsStripProps {
  slides?: GallerySlide[];
  eyebrow?: string;
  title?: string;
  galleryTitle?: string;
}

/**
 * Reusable swipe-only editorial showcase filmstrip.
 * - Zero arrow buttons: native horizontal scroll-snap, touch swipe, and mouse drag-swipe.
 * - Live scroll progress bar and true edge-to-edge fullscreen view.
 */
export function HorizontalMomentsStrip({
  slides: propSlides,
  eyebrow = 'Editorial Frames · Live Gallery',
  title = 'Moments From Our Celebrations',
  galleryTitle = 'JASHNIKA EVENTS',
}: HorizontalMomentsStripProps = {}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ startX: number; scrollLeft: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const slides = propSlides && propSlides.length > 0 ? propSlides : HOME_SHOWCASE_GALLERY;

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) {
      setScrollPct(100);
      return;
    }
    setScrollPct(Math.min(100, Math.max(0, (el.scrollLeft / maxScroll) * 100)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const el = scrollerRef.current;
    if (!el) return;
    suppressClickRef.current = false;
    setIsDragging(true);
    dragRef.current = {
      startX: e.clientX,
      scrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !scrollerRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 6) {
      dragRef.current.moved = true;
      suppressClickRef.current = true;
    }
    scrollerRef.current.scrollLeft = dragRef.current.scrollLeft - dx;
  };

  const handlePointerUp = () => {
    if (!dragRef.current) return;
    const wasMoved = dragRef.current.moved;
    dragRef.current = null;
    setIsDragging(false);
    if (wasMoved) {
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
  };

  return (
    <section
      aria-label={`${galleryTitle} celebration gallery`}
      className="atelier-cv-auto border-b border-[#FAF5EE]/10 bg-[#0E0C0A]/75 py-16 md:py-24 overflow-x-clip"
    >
      <div className="max-w-[1440px] mx-auto px-5 md:px-10">
        <Reveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
            <div>
              <p className="font-mono text-xs text-[#E9B95C] tracking-[0.2em] uppercase mb-2.5">
                {eyebrow}
              </p>
              <h2 className="font-display text-3xl md:text-5xl font-medium text-[#FAF5EE] leading-[1.08]">
                {title}
              </h2>
            </div>

            <div className="inline-flex items-center gap-3 shrink-0">
              <span className="font-mono text-xs text-[#B8ADA0] tabular-nums">
                {slides.length} {slides.length === 1 ? 'Photo' : 'Photos'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E9B95C]/30 bg-[#141210]/80 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#E9B95C] jashnika-swipe-hint">
                <MoveHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                Swipe
              </span>
            </div>
          </div>
        </Reveal>

        {/* Swipe-only horizontal filmstrip (zero arrow buttons) */}
        <div
          ref={scrollerRef}
          onScroll={handleScroll}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className={`flex gap-5 sm:gap-6 overflow-x-auto pb-5 jashnika-hide-scrollbar select-none cursor-grab active:cursor-grabbing ${
            isDragging ? 'snap-none' : 'snap-x snap-mandatory'
          }`}
        >
          {slides.map((slide, idx) => (
            <button
              key={`${slide.key}-${idx}`}
              type="button"
              onClick={() => {
                if (suppressClickRef.current) {
                  suppressClickRef.current = false;
                  return;
                }
                setLightboxIdx(idx);
              }}
              aria-label={`View ${slide.title} in full screen`}
              className="group snap-start shrink-0 w-[84vw] sm:w-[430px] lg:w-[490px] text-left relative rounded-2xl overflow-hidden border border-[#FAF5EE]/12 bg-[#141210] shadow-[0_20px_50px_rgba(0,0,0,0.42)] cursor-pointer transition-all duration-500 hover:border-[#E9B95C]/45 hover:-translate-y-1 focus-visible:outline-[#E9B95C]"
            >
              <div className="aspect-[16/10] w-full overflow-hidden">
                <img
                  src={slide.url}
                  alt={slide.title}
                  draggable={false}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0A09]/92 via-[#0B0A09]/18 to-transparent" />
              <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
                <span className="font-mono text-[11px] text-[#E9B95C] tracking-[0.16em] rounded-full bg-black/55 backdrop-blur-md border border-[#E9B95C]/25 px-2.5 py-0.5 tabular-nums">
                  {String(idx + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                </span>
                <span className="w-9 h-9 rounded-full flex items-center justify-center bg-black/55 backdrop-blur-md border border-white/20 text-[#FAF5EE] opacity-80 group-hover:opacity-100 group-hover:border-[#E9B95C] group-hover:text-[#E9B95C] transition-all">
                  <Expand className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
              <div className="absolute bottom-0 inset-x-0 p-5 sm:p-6">
                <p className="font-display text-2xl text-[#FAF5EE] leading-tight">
                  {slide.title}
                </p>
                <p className="text-xs text-[#FAF5EE]/75 mt-1.5 line-clamp-2 leading-relaxed">
                  {slide.caption}
                </p>
              </div>
            </button>
          ))}
        </div>

        {/* Sleek Live Scroll Progress Track */}
        <div className="mt-2 h-[2px] w-full bg-[#FAF5EE]/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#E9B95C] via-[#FAF5EE] to-[#D93860] transition-[width] duration-150 ease-out"
            style={{ width: `${Math.max(12, scrollPct)}%` }}
          />
        </div>
      </div>

      {/* True Edge-to-Edge Fullscreen Modal */}
      {lightboxIdx !== null && (
        <FullscreenGalleryModal
          slides={slides}
          initialIndex={lightboxIdx}
          title={galleryTitle}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </section>
  );
}
