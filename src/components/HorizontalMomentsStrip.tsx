import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { HOME_SHOWCASE_GALLERY } from '../lib/artwork';
import { Reveal } from './Reveal';

export function HorizontalMomentsStrip() {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const slides = HOME_SHOWCASE_GALLERY;

  const scrollByCard = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(300, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const goPrev = useCallback(() => {
    setLightboxIdx((prev) => (prev === null ? null : (prev - 1 + slides.length) % slides.length));
  }, [slides.length]);

  const goNext = useCallback(() => {
    setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % slides.length));
  }, [slides.length]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [lightboxIdx, goPrev, goNext]);

  const activeSlide = lightboxIdx !== null ? slides[lightboxIdx] : null;

  return (
    <section
      aria-label="Jashnika Events luxury celebration gallery"
      className="border-b border-[#F6F1F8]/10 bg-[#14091E] py-16 md:py-22 overflow-x-clip"
    >
      <div className="max-w-[1440px] mx-auto px-5 md:px-10">
        <Reveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-9">
            <div>
              <p className="font-mono text-xs text-[#F3BF48] tracking-[0.18em] uppercase mb-2">
                Signature Frames · Swipe Sideways
              </p>
              <h2 className="font-display text-3xl md:text-5xl font-medium text-[#F6F1F8] leading-[1.08]">
                Moments From Our Luxury Celebrations
              </h2>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span className="font-mono text-xs text-[#B8A9C7] mr-2 tabular-nums">
                {slides.length} Photos
              </span>
              <button
                type="button"
                onClick={() => scrollByCard(-1)}
                aria-label="Scroll gallery left"
                className="w-10 h-10 flex items-center justify-center border border-[#F3BF48]/45 text-[#F6F1F8] hover:bg-[#F3BF48] hover:text-[#14091E] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollByCard(1)}
                aria-label="Scroll gallery right"
                className="w-10 h-10 flex items-center justify-center border border-[#F3BF48]/45 text-[#F6F1F8] hover:bg-[#F3BF48] hover:text-[#14091E] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </Reveal>

        <div
          ref={scrollerRef}
          className="flex gap-5 overflow-x-auto pb-4 snap-x snap-mandatory jashnika-hide-scrollbar scroll-smooth"
        >
          {slides.map((slide, idx) => (
            <button
              key={slide.key}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              aria-label={`View ${slide.title} in fullscreen`}
              className="group snap-start shrink-0 w-[82vw] sm:w-[440px] lg:w-[480px] text-left relative overflow-hidden border border-[#F6F1F8]/12 bg-[#281035] cursor-pointer focus-visible:outline-[#F3BF48]"
            >
              <div className="aspect-[16/10] w-full overflow-hidden">
                <img
                  src={slide.url}
                  alt={slide.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-[#14091E]/92 via-[#14091E]/20 to-transparent" />
              <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between">
                <span className="font-mono text-[11px] text-[#F3BF48] tracking-[0.14em] bg-[#14091E]/70 px-2 py-0.5 tabular-nums">
                  {String(idx + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                </span>
                <span className="w-8 h-8 flex items-center justify-center bg-[#14091E]/65 border border-[#F6F1F8]/20 text-[#F6F1F8] opacity-0 group-hover:opacity-100 transition-opacity">
                  <Expand className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
              <div className="absolute bottom-0 inset-x-0 p-5">
                <p className="font-display text-2xl text-[#F6F1F8] leading-tight">
                  {slide.title}
                </p>
                <p className="text-xs text-[#E3D9EC] mt-1 line-clamp-2">{slide.caption}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {activeSlide &&
        lightboxIdx !== null &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Fullscreen celebration gallery"
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 jashnika-lightbox-in"
            onClick={(e) => {
              if (e.target === e.currentTarget) setLightboxIdx(null);
            }}
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#F3BF48] tabular-nums">
                  {String(lightboxIdx + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                </p>
                <p className="font-display text-2xl text-[#F6F1F8]">{activeSlide.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="Close fullscreen view"
                className="p-2 border border-[#F6F1F8]/25 text-[#F6F1F8] hover:border-[#F3BF48] hover:text-[#F3BF48] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="relative flex-1 flex items-center justify-center my-4 min-h-0">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous photo"
                className="absolute left-2 sm:left-4 z-10 w-11 h-11 flex items-center justify-center bg-[#14091E]/80 border border-[#F3BF48]/50 text-[#F6F1F8] hover:bg-[#F3BF48] hover:text-[#14091E] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <img
                key={`home-lb-${activeSlide.key}`}
                src={activeSlide.url}
                alt={activeSlide.title}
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
            <p className="text-center text-xs sm:text-sm text-[#E3D9EC] max-w-xl mx-auto">
              {activeSlide.caption}
            </p>
          </div>,
          document.body,
        )}
    </section>
  );
}
