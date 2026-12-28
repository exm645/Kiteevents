import { lazy, Suspense, useMemo } from 'react';
import {
  ArrowRight,
  CalendarPlus,
  Compass,
  Handshake,
  MapPin,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { ArtworkFrame } from './ArtworkFrame';
import { resolveEventCoverUrl } from '../lib/artwork';
import { Reveal } from './Reveal';
import { QuerySection } from './QuerySection';
import { FaqSection } from './FaqSection';
import { HorizontalMomentsStrip } from './HorizontalMomentsStrip';
import { AtelierButton, EmptyState, EventCard, SectionHeading, StatusBadge } from './ui';
import {
  BRAND_NAME,
  BRAND_TAGLINE,
  DEFAULT_CITY,
  FOUNDERS_NAMES,
  extractUniqueCities,
  filterAndSortEvents,
  formatCategoryLabel,
  formatEventDisplayDate,
  formatEventDisplayPrice,
  formatEventDisplayVenue,
  isEventTba,
} from '../lib/domain';
import { DEFAULT_FAQS, type FaqItem } from '../lib/faqs';
import {
  deriveCategoryTabs,
  getDynamicSeasonLabel,
  pickDynamicHighlights,
  pickSpotlightEvent,
} from '../lib/eventSelectors';
import { buildDynamicMomentsGallery } from '../lib/dynamicGallery';
import shivaEmblem from '../assets/images/shiva-emblem.webp';
import type { EventFilters, EventRecord, QueryDraftInput } from '../types';

const JaipurVenueMap = lazy(() =>
  import('./JaipurVenueMap').then((mod) => ({ default: mod.JaipurVenueMap }))
);

interface ProgramViewProps {
  events: EventRecord[];
  faqs?: FaqItem[];
  loading: boolean;
  isPreviewCatalog: boolean;
  isAuthenticated: boolean;
  isStaff: boolean;
  canScanQr?: boolean;
  signingIn: boolean;
  filters: EventFilters;
  onFiltersChange: (next: EventFilters) => void;
  onSelectEvent: (event: EventRecord) => void;
  onOpenOrganizer: () => void;
  onOpenPartners?: () => void;
  onOpenScanner?: () => void;
  onOpenTickets?: () => void;
  onSignIn: () => void;
  onSubmitQuery: (draft: QueryDraftInput) => Promise<void>;
}

const EVERGREEN_SERVICES = [
  {
    numeral: 'I',
    label: 'Festivals & Public Editions',
    title: 'City-Scale Festivals & Gatherings',
    description:
      'End-to-end festival production, zone planning, ticketing, sponsor integrations, and smooth QR gate check-in across Jaipur.',
  },
  {
    numeral: 'II',
    label: 'Weddings & Royal Galas',
    title: 'Bespoke Weddings & Celebrations',
    description:
      'Concept décor, mandap & lighting design, live artists, hospitality desks, and seamless guest coordination.',
  },
  {
    numeral: 'III',
    label: 'Private & Live Nights',
    title: 'Concerts, Milestones & Parties',
    description:
      'Curated rooftop DJ nights, birthdays, farewells, corporate showcases, and intimate soirées tailored to every host.',
  },
];

const PATRON_STEPS = [
  {
    step: '01',
    icon: Compass,
    title: 'Browse Transparent Pricing',
    description:
      'Explore live events, tier breakdowns, fees, and GST openly—no login wall just to view prices.',
  },
  {
    step: '02',
    icon: ShieldCheck,
    title: 'Sign In Only When Booking',
    description:
      'Sign in quickly with Google when you are ready to book a confirmed pass or track your reservations.',
  },
  {
    step: '03',
    icon: QrCode,
    title: 'QR Pass & Easy Support',
    description:
      'Receive a scannable digital QR pass with straightforward cancellation & refund support right inside your wallet.',
  },
];

const HOUSE_STANDARDS = [
  {
    index: '01',
    title: `Led by ${FOUNDERS_NAMES}`,
    copy: 'Direct hands-on direction across Jaipur productions, ensuring refined hospitality, venue standards, and responsive support.',
  },
  {
    index: '02',
    title: 'QR-Verified Fast Check-In',
    copy: 'Every pass ships with a unique digital QR code scanned live at the venue gate—no queues, no paper confusion.',
  },
  {
    index: '03',
    title: 'Transparent Pricing & Notes',
    copy: 'Prices, box-office fees, GST, and event-level refund/reschedule notes are always upfront—with pluggable payment readiness for live sales.',
  },
];

export function ProgramView({
  events,
  faqs = DEFAULT_FAQS,
  loading,
  isPreviewCatalog,
  isAuthenticated,
  isStaff,
  canScanQr = false,
  filters,
  onFiltersChange,
  onSelectEvent,
  onOpenOrganizer,
  onOpenPartners,
  onOpenScanner,
  onOpenTickets,
  onSignIn,
  onSubmitQuery,
}: ProgramViewProps) {
  const cities = useMemo(() => extractUniqueCities(events), [events]);
  const categoryTabs = useMemo(() => deriveCategoryTabs(events), [events]);
  const seasonLabel = useMemo(() => getDynamicSeasonLabel(events), [events]);
  const spotlight = useMemo(() => pickSpotlightEvent(events), [events]);
  const highlightEvents = useMemo(
    () => pickDynamicHighlights(events, spotlight?.id ?? null, 3),
    [events, spotlight?.id]
  );
  const momentsSlides = useMemo(() => buildDynamicMomentsGallery(events, 12), [events]);

  const filteredEvents = useMemo(
    () => filterAndSortEvents(events, filters),
    [events, filters]
  );

  const isDefaultBrowse =
    filters.category === 'all' && filters.city === 'all' && !filters.search.trim();
  const programEvents = useMemo(() => {
    if (!isDefaultBrowse || !spotlight || filteredEvents.length <= 1) return filteredEvents;
    return filteredEvents.filter((e) => e.id !== spotlight.id);
  }, [isDefaultBrowse, spotlight, filteredEvents]);
  const leadEvent = isDefaultBrowse ? programEvents[0] ?? null : null;
  const secondaryEvents = isDefaultBrowse
    ? programEvents.slice(1, 5)
    : programEvents.slice(0, 4);
  const calendarEvents = filteredEvents;

  const resetFilters = () => {
    onFiltersChange({ category: 'all', city: 'all', search: '', sort: 'soonest' });
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const spotlightTba = spotlight ? isEventTba(spotlight) : false;

  return (
    <div>
      {/* Dynamic Hero — Spotlight Driven by Live Events (or Evergreen Brand Hero if none) */}
      <section className="relative overflow-hidden border-b border-[#FAF5EE]/10 jashnika-hero-glow">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 pt-5 md:pt-8 pb-14 md:pb-20">
          {/* Minimal Auspicious Invocation — Centered above hero */}
          <div
            className="flex items-center justify-center gap-3 sm:gap-4 mb-6 md:mb-8 jashnika-shiva-invocation"
            aria-label="ॐ नमः शिवाय — शिव सदा सहायते"
          >
            <span
              className="h-px w-8 sm:w-20 bg-gradient-to-r from-transparent to-[#E9B95C]/60 shrink-0 jashnika-shiva-line-left"
              aria-hidden="true"
            />
            <div className="jashnika-shiva-pill inline-flex items-center gap-3 sm:gap-3.5 pl-2 pr-5 sm:pr-6 py-1.5 rounded-full bg-[#0B0A09]/88 border border-[#E9B95C]/28">
              <div className="relative w-11 h-11 sm:w-[50px] sm:h-[50px] shrink-0">
                <span
                  className="absolute -inset-2 rounded-full bg-[radial-gradient(circle,rgba(233,185,92,0.46)_0%,rgba(233,185,92,0)_72%)] pointer-events-none jashnika-shiva-halo"
                  aria-hidden="true"
                />
                <div className="relative w-full h-full rounded-full p-[1.5px] shadow-[0_0_16px_rgba(233,185,92,0.26)] jashnika-shiva-medallion">
                  <span
                    className="absolute inset-0 rounded-full pointer-events-none jashnika-shiva-orbit"
                    aria-hidden="true"
                  />
                  <div className="relative w-full h-full rounded-full overflow-hidden bg-[#0B0A09]">
                    <img
                      src={shivaEmblem}
                      alt="Lord Shiva icon"
                      width={50}
                      height={50}
                      decoding="async"
                      className="w-full h-full object-cover object-center brightness-110 jashnika-shiva-photo"
                    />
                  </div>
                </div>
              </div>
              <div lang="hi" className="relative z-[1] flex flex-col items-start justify-center">
                <span className="jashnika-shiva-text-primary inline-block">
                  <span className="font-devanagari text-[15px] sm:text-[16.5px] font-semibold tracking-[0.06em] leading-[1.65] py-1 -my-1 block jashnika-mantra-shimmer whitespace-nowrap">
                    ॐ नमः शिवाय
                  </span>
                </span>
                <span
                  className="h-px w-full bg-gradient-to-r from-[#E9B95C]/50 via-[#FFF0BC]/30 to-transparent my-0.5 jashnika-divider-breathe"
                  aria-hidden="true"
                />
                <span className="jashnika-shiva-text-secondary inline-block">
                  <span className="font-devanagari text-[11px] sm:text-[12px] font-medium tracking-[0.08em] leading-[1.65] py-1 -my-1 block jashnika-submantra-shimmer whitespace-nowrap">
                    शिव सदा सहायते
                  </span>
                </span>
              </div>
            </div>
            <span
              className="h-px w-8 sm:w-20 bg-gradient-to-l from-transparent to-[#E9B95C]/60 shrink-0 jashnika-shiva-line-right"
              aria-hidden="true"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between py-2 lg:py-4 jashnika-reveal">
              <div>
                <p className="font-mono text-[10px] sm:text-xs tracking-[0.12em] sm:tracking-[0.18em] uppercase text-[#E9B95C] mb-5 flex items-center gap-2 sm:gap-2.5 whitespace-nowrap">
                  <span className="inline-block w-5 sm:w-8 h-px bg-[#E9B95C]/70 shrink-0" aria-hidden="true" />
                  {seasonLabel}
                </p>
                <h1 className="font-display text-[clamp(2.6rem,4.8vw,4.55rem)] font-medium leading-[1.03] tracking-[-0.015em] text-[#FAF5EE] mb-3">
                  {BRAND_NAME}
                </h1>
                <p className="font-display italic text-xl md:text-2xl text-[#E9B95C] mb-5">
                  {BRAND_TAGLINE}
                </p>
                <p className="text-[15px] md:text-base text-[#B8ADA0] leading-[1.82] max-w-[46ch] mb-6">
                  {spotlight ? (
                    <>
                      Now spotlighting{' '}
                      <span className="text-[#FAF5EE] font-medium">{spotlight.title}</span>
                      {spotlightTba ? ' (details to be announced)' : ` in ${spotlight.city}`} —
                      alongside live upcoming festivals, weddings, concerts, and private celebrations
                      curated by <span className="text-[#FAF5EE] font-medium">{FOUNDERS_NAMES}</span>.
                    </>
                  ) : (
                    <>
                      Curated festivals, royal weddings, live concerts, and private celebrations
                      across {DEFAULT_CITY} — directed end-to-end by{' '}
                      <span className="text-[#FAF5EE] font-medium">{FOUNDERS_NAMES}</span>.
                    </>
                  )}
                </p>
              </div>

              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                  {spotlight ? (
                    <AtelierButton
                      variant="primary"
                      size="lg"
                      onClick={() => onSelectEvent(spotlight)}
                    >
                      {spotlightTba ? `View ${spotlight.title} · Waitlist` : 'View Spotlight Passes'}
                    </AtelierButton>
                  ) : (
                    <AtelierButton
                      variant="primary"
                      size="lg"
                      onClick={() => scrollToSection('venue-query')}
                    >
                      Plan Your Event
                    </AtelierButton>
                  )}
                  <AtelierButton
                    variant="outline"
                    size="lg"
                    onClick={() => (onOpenPartners ? onOpenPartners() : scrollToSection('venue-query'))}
                  >
                    {onOpenPartners ? 'Partner / Sponsor' : 'Location & Inquiry'}
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </AtelierButton>
                </div>

                <p className="inline-flex items-center gap-2 text-xs text-[#B8ADA0]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#4CC38A] shrink-0" aria-hidden="true" />
                  <span>All confirmed prices &amp; fees shown openly. Sign in only when booking.</span>
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 min-h-[340px] sm:min-h-[430px] lg:min-h-[540px] jashnika-reveal-delay-1">
              {loading && !spotlight ? (
                <div className="w-full h-full min-h-[340px] rounded-3xl bg-[#141210] animate-pulse border border-[#FAF5EE]/10" />
              ) : spotlight ? (
                <button
                  type="button"
                  onClick={() => onSelectEvent(spotlight)}
                  className="group relative block w-full h-full text-left rounded-3xl overflow-hidden cursor-pointer border border-[#FAF5EE]/14 shadow-[0_32px_80px_rgba(0,0,0,0.55)] focus-visible:outline-[#E9B95C]"
                  aria-label={`View featured event ${spotlight.title}`}
                >
                  <ArtworkFrame
                    artworkKey={spotlight.artworkKey}
                    srcOverride={resolveEventCoverUrl(spotlight)}
                    title={spotlight.title}
                    subtitle={spotlight.subtitle}
                    priority
                    hideFallbackText
                    className="w-full h-full min-h-[340px] sm:min-h-[430px] lg:min-h-[540px]"
                    imgClassName="jashnika-ken-burns group-hover:scale-[1.06] duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0A09]/95 via-[#0B0A09]/35 to-[#0B0A09]/10" />
                  <div className="absolute top-5 left-5 right-5 flex items-center justify-between gap-2">
                    <StatusBadge tone="gold">
                      {spotlightTba
                        ? 'Spotlight · Details TBA'
                        : spotlight.featured
                          ? 'Featured Spotlight'
                          : 'Latest Edition'}
                    </StatusBadge>
                    <StatusBadge tone="neutral">{spotlight.city}</StatusBadge>
                  </div>
                  <div className="absolute bottom-0 inset-x-0 p-6 md:p-9 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t border-white/10 bg-gradient-to-t from-[#0B0A09]/94 to-transparent">
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-[#E9B95C] tracking-[0.12em] mb-2">
                        {formatEventDisplayDate(spotlight)} · {formatCategoryLabel(spotlight.category)}
                      </p>
                      <p className="font-display text-3xl md:text-4xl text-[#FAF5EE] leading-[1.08]">
                        {spotlight.title}
                      </p>
                      <p className="text-xs text-[#EAE2D8] mt-1.5 truncate">
                        {formatEventDisplayVenue(spotlight)}
                        {!spotlightTba ? ` · Max ${spotlight.totalCapacity} passes` : ''}
                      </p>
                    </div>
                    <div className="sm:text-right shrink-0">
                      <p className="text-[11px] uppercase tracking-[0.12em] text-[#B8ADA0] mb-0.5">
                        {spotlightTba ? 'Status' : 'Pass starts'}
                      </p>
                      <p className="font-mono text-xl text-[#FAF5EE] tabular-nums">
                        {formatEventDisplayPrice(spotlight)}
                      </p>
                    </div>
                  </div>
                </button>
              ) : (
                <div className="relative w-full h-full min-h-[340px] rounded-3xl overflow-hidden border border-[#FAF5EE]/14 shadow-[0_32px_80px_rgba(0,0,0,0.55)]">
                  <ArtworkFrame
                    artworkKey="sangeet"
                    title={`${BRAND_NAME} — ${DEFAULT_CITY}`}
                    priority
                    className="w-full h-full min-h-[340px] sm:min-h-[430px] lg:min-h-[540px]"
                    imgClassName="jashnika-ken-burns"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0A09]/95 via-[#0B0A09]/40 to-[#0B0A09]/15" />
                  <div className="absolute bottom-0 inset-x-0 p-6 md:p-9 space-y-2">
                    <StatusBadge tone="gold">Next Editions Coming Soon</StatusBadge>
                    <p className="font-display text-3xl md:text-4xl text-[#FAF5EE] leading-tight">
                      Crafted Gatherings Across {DEFAULT_CITY}
                    </p>
                    <p className="text-sm text-[#EAE2D8]/85 max-w-md">
                      Send an enquiry for upcoming dates, private bookings, or brand collaborations.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Dynamic Utility Ribbon */}
      <div className="border-b border-[#FAF5EE]/10 bg-[#0E0C0A]/96">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-[#B8ADA0]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="font-mono text-[#FAF5EE] tabular-nums">
              {events.length} Live {events.length === 1 ? 'Event' : 'Events'}
            </span>
            <span className="text-[#E9B95C]/55" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#E9B95C]" aria-hidden="true" />
              {cities.length > 0 ? cities.join(', ') : DEFAULT_CITY}
            </span>
            <span className="text-[#E9B95C]/55" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-[#E9B95C]" aria-hidden="true" />
              Founders: {FOUNDERS_NAMES}
            </span>
          </div>
          {isPreviewCatalog ? (
            isStaff ? (
              <button
                type="button"
                onClick={onOpenOrganizer}
                className="text-[#E9B95C] hover:text-[#F4CB78] underline underline-offset-4 transition-colors cursor-pointer"
              >
                Preview catalog · Manage in Organizer Console
              </button>
            ) : (
              <span className="font-mono text-[#E9B95C]">Preview catalog · Enquiries open</span>
            )
          ) : (
            <span className="font-mono text-[#4CC38A]">
              {events.length > 0 ? 'Live public pricing enabled' : 'Accepting enquiries'}
            </span>
          )}
        </div>
      </div>

      {/* Dynamic Highlights (live events when available; evergreen service capabilities otherwise) */}
      <section id="highlights" className="max-w-[1440px] mx-auto px-5 md:px-10 py-16 md:py-24 border-b border-[#FAF5EE]/10">
        {highlightEvents.length >= 2 ? (
          <>
            <Reveal>
              <SectionHeading
                eyebrow="Live & Upcoming"
                title="Latest Curated Editions"
                description="Updated automatically from our active event lineup—explore dates, pass availability, and venue status in real time."
                className="mb-12"
              />
            </Reveal>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 lg:gap-8">
              {highlightEvents.map((ev, idx) => (
                <Reveal
                  key={ev.id}
                  delayMs={idx * 90}
                  variant={idx === 0 ? 'left' : idx === 2 ? 'right' : 'scale'}
                >
                  <EventCard event={ev} variant="grid" onSelect={onSelectEvent} />
                </Reveal>
              ))}
            </div>
          </>
        ) : (
          <>
            <Reveal>
              <SectionHeading
                eyebrow="What We Produce"
                title="Every Celebration, Crafted End-to-End"
                description="From public festivals and concerts to bespoke weddings and private nights across Jaipur."
                className="mb-12"
              />
            </Reveal>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-7">
              {EVERGREEN_SERVICES.map((service, idx) => (
                <Reveal
                  key={service.numeral}
                  delayMs={idx * 90}
                  variant={idx === 0 ? 'left' : idx === 2 ? 'right' : 'scale'}
                >
                  <div className="atelier-glass rounded-3xl p-7 h-full flex flex-col hover:border-[#E9B95C]/35 transition-colors">
                    <div className="flex items-center justify-between mb-5">
                      <span className="rounded-full bg-[#E9B95C]/12 border border-[#E9B95C]/35 px-3 py-1 font-display italic text-sm text-[#E9B95C]">
                        {service.numeral}.
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8B7E70]">
                        {service.label}
                      </span>
                    </div>
                    <h3 className="font-display text-2xl text-[#FAF5EE] mb-2.5">{service.title}</h3>
                    <p className="text-sm text-[#B8ADA0] leading-[1.72] mb-6">{service.description}</p>
                    <button
                      type="button"
                      onClick={() => scrollToSection('venue-query')}
                      className="mt-auto self-start inline-flex items-center gap-2 text-xs font-semibold text-[#E9B95C] hover:text-[#F4CB78] transition-colors cursor-pointer"
                    >
                      Send Enquiry
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </Reveal>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Dynamic Swipe-Only Moments Filmstrip */}
      <HorizontalMomentsStrip
        slides={momentsSlides}
        eyebrow={events.length > 0 ? 'From Our Live Events' : 'Editorial Showcase'}
        title="Moments & Visual Preview"
        galleryTitle={BRAND_NAME}
      />

      {/* Evergreen 3-Step Guest Journey */}
      <section className="border-b border-[#FAF5EE]/10 bg-[#0E0C0A]/70">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-14 md:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <Reveal className="lg:col-span-4" variant="left">
              <p className="font-mono text-xs text-[#E9B95C] tracking-[0.18em] uppercase mb-3">
                Seamless Booking Flow
              </p>
              <h2 className="font-display text-3xl md:text-4xl font-medium text-[#FAF5EE] leading-tight mb-4">
                How Passes Work at {BRAND_NAME}
              </h2>
              <p className="text-sm text-[#B8ADA0] leading-[1.7] max-w-sm">
                View confirmed pass prices, fees, and GST openly. Sign in with Google only when
                you are ready to book or manage your QR passes.
              </p>
            </Reveal>
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-5">
              {PATRON_STEPS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <Reveal key={item.step} delayMs={idx * 90} variant="up">
                    <div className="atelier-glass rounded-2xl p-6 h-full hover:border-[#E9B95C]/35 transition-colors">
                      <div className="flex items-center justify-between mb-5">
                        <span className="rounded-full bg-[#E9B95C]/12 border border-[#E9B95C]/30 px-2.5 py-1 font-mono text-[11px] text-[#E9B95C] tracking-[0.12em]">
                          {item.step}
                        </span>
                        <span className="w-8 h-8 rounded-full bg-white/[0.04] border border-white/10 inline-flex items-center justify-center">
                          <Icon className="w-4 h-4 text-[#E9B95C]" aria-hidden="true" />
                        </span>
                      </div>
                      <h3 className="font-display text-xl text-[#FAF5EE] mb-2">{item.title}</h3>
                      <p className="text-sm text-[#B8ADA0] leading-[1.68]">{item.description}</p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Dynamic Filter Toolbar & Event Lineup */}
      <section id="program-grid" className="max-w-[1440px] mx-auto px-5 md:px-10 py-16 md:py-24">
        <Reveal>
          <div className="space-y-6 pb-8 border-b border-[#FAF5EE]/10 mb-12">
            <SectionHeading
              eyebrow={`${DEFAULT_CITY} Lineup`}
              title="All Active Events"
              aside={
                <p className="font-mono text-xs text-[#B8ADA0] tabular-nums">
                  Showing {filteredEvents.length} of {events.length} live{' '}
                  {events.length === 1 ? 'edition' : 'editions'}
                </p>
              }
            />

            {/* Floating Glass Filter Bar — Tabs Generated Dynamically From Live Events */}
            {events.length > 0 && (
              <div className="atelier-glass rounded-3xl p-3 sm:p-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label="Filter events by category"
                  className="flex items-center gap-1.5 overflow-x-auto jashnika-hide-scrollbar pb-0.5 xl:pb-0"
                >
                  {categoryTabs.map((tab) => {
                    const active = filters.category === tab.value;
                    return (
                      <button
                        key={tab.value}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => onFiltersChange({ ...filters, category: tab.value })}
                        className={`rounded-full px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-300 cursor-pointer inline-flex items-center gap-1.5 ${
                          active
                            ? 'bg-gradient-to-r from-[#E9B95C] to-[#F4CB78] text-[#0B0A09] font-semibold shadow-[0_6px_20px_rgba(233,185,92,0.28)]'
                            : 'text-[#B8ADA0] hover:text-[#FAF5EE] hover:bg-white/5 border border-transparent hover:border-white/10'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span
                          className={`font-mono text-[10px] tabular-nums ${
                            active ? 'text-[#0B0A09]/70' : 'text-[#8B7E70]'
                          }`}
                        >
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 w-full xl:w-auto">
                  <div className="relative w-full sm:w-56">
                    <Search
                      className="w-3.5 h-3.5 text-[#E9B95C]/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={filters.search}
                      onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
                      placeholder="Search events or venue"
                      aria-label="Search events or venue"
                      className="rounded-full bg-[#0B0A09]/80 border border-[#FAF5EE]/15 pl-9 pr-4 py-2 text-xs text-[#FAF5EE] placeholder:text-[#8B7E70] w-full focus:border-[#E9B95C] transition-colors"
                    />
                  </div>

                  {cities.length > 1 && (
                    <select
                      value={filters.city}
                      onChange={(e) => onFiltersChange({ ...filters, city: e.target.value })}
                      aria-label="Filter by city"
                      className="flex-1 sm:flex-none min-w-0 rounded-full bg-[#0B0A09]/80 border border-[#FAF5EE]/15 px-4 py-2 text-xs text-[#FAF5EE] focus:border-[#E9B95C] transition-colors cursor-pointer"
                    >
                      <option value="all">All Locations</option>
                      {cities.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  )}

                  <select
                    value={filters.sort}
                    onChange={(e) =>
                      onFiltersChange({
                        ...filters,
                        sort: e.target.value as EventFilters['sort'],
                      })
                    }
                    aria-label="Sort events"
                    className="flex-1 sm:flex-none min-w-0 rounded-full bg-[#0B0A09]/80 border border-[#FAF5EE]/15 px-4 py-2 text-xs text-[#FAF5EE] focus:border-[#E9B95C] transition-colors cursor-pointer"
                  >
                    <option value="soonest">Soonest First</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                  </select>

                  {!isDefaultBrowse && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="rounded-full border border-[#E9B95C]/40 text-[#E9B95C] hover:bg-[#E9B95C] hover:text-[#0B0A09] px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </Reveal>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="rounded-3xl bg-[#141210] h-80 animate-pulse border border-[#FAF5EE]/8" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <EmptyState
            icon={<CalendarPlus className="w-5 h-5" aria-hidden="true" />}
            title="New editions are being curated"
            description="No public events are currently published. Send us an enquiry for private bookings, upcoming announcements, or brand collaborations."
            action={
              <>
                <AtelierButton variant="primary" size="md" onClick={() => scrollToSection('venue-query')}>
                  Send Enquiry
                </AtelierButton>
                <AtelierButton variant="gold-outline" size="md" onClick={onOpenOrganizer}>
                  Admin Dashboard
                </AtelierButton>
              </>
            }
          />
        ) : filteredEvents.length === 0 ? (
          <EmptyState
            icon={<Search className="w-5 h-5" aria-hidden="true" />}
            title="No events match these filters"
            description="Clear your search term or pick another active category."
            action={
              <AtelierButton variant="primary" size="md" onClick={resetFilters}>
                Reset Filters
              </AtelierButton>
            }
          />
        ) : (
          <div className="space-y-14">
            {leadEvent && (
              <Reveal variant="scale">
                <EventCard event={leadEvent} variant="lead" onSelect={onSelectEvent} />
              </Reveal>
            )}

            {secondaryEvents.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {secondaryEvents.map((event, idx) => (
                  <Reveal key={event.id} delayMs={idx * 90} variant="up">
                    <EventCard event={event} variant="grid" onSelect={onSelectEvent} />
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Dynamic Event Calendar */}
      {calendarEvents.length > 0 && (
        <section id="calendar" className="atelier-cv-auto border-t border-[#FAF5EE]/10 bg-[#0E0C0A]">
          <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-14 md:py-20">
            <Reveal>
              <SectionHeading
                eyebrow="Full Live Schedule"
                title="Event Calendar"
                aside={
                  <p className="text-xs text-[#B8ADA0] font-mono tabular-nums">
                    Showing {calendarEvents.length} of {events.length} events
                  </p>
                }
                className="mb-8"
              />

              <div className="atelier-glass rounded-3xl overflow-hidden divide-y divide-[#FAF5EE]/10">
                {calendarEvents.map((event) => (
                  <EventCard
                    key={`cal-${event.id}`}
                    event={event}
                    variant="row"
                    onSelect={onSelectEvent}
                  />
                ))}
              </div>
            </Reveal>
          </div>
        </section>
      )}

      {/* Evergreen Commercial Partnerships CTA Band */}
      <section className="atelier-cv-auto max-w-[1440px] mx-auto px-5 md:px-10 pt-16 md:pt-24">
        <Reveal variant="scale">
          <div className="rounded-3xl border border-[#D93860]/35 bg-[#141210]/96 p-8 sm:p-12 lg:p-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.45)]">
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse 55% 80% at 100% 50%, rgba(217,56,96,0.20), rgba(200,138,59,0.14) 45%, transparent 72%)',
              }}
            />
            <div className="lg:col-span-8 relative">
              <p className="font-mono text-xs text-[#E9B95C] tracking-[0.18em] uppercase mb-3 flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Collaborate With {BRAND_NAME}
              </p>
              <h2 className="font-display text-3xl md:text-5xl font-medium text-[#FAF5EE] leading-[1.08] mb-4">
                Partner With Us — Sponsors, Stalls &amp; Artists
              </h2>
              <p className="text-sm md:text-[15px] text-[#B8ADA0] leading-[1.75] max-w-2xl">
                Interested in brand sponsorship, food or craft stalls, DJ/artist line-ups,
                tourism/corporate groups, or press accreditation for our upcoming Jaipur editions?
                Send your proposal straight to our leadership desk.
              </p>
            </div>
            <div className="lg:col-span-4 flex lg:justify-end relative">
              <AtelierButton
                variant="primary"
                size="lg"
                onClick={() => (onOpenPartners ? onOpenPartners() : scrollToSection('venue-query'))}
              >
                <Handshake className="w-4 h-4" aria-hidden="true" />
                Open Partner Enquiries
              </AtelierButton>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Evergreen Jaipur City Hub Map & Live Query Desk */}
      <section id="venue-query" className="atelier-cv-auto max-w-[1440px] mx-auto px-5 md:px-10 py-16 md:py-24 border-b border-[#FAF5EE]/10 space-y-16">
        <Reveal>
          <div className="space-y-6">
            <SectionHeading
              eyebrow={`City Hub · ${DEFAULT_CITY}`}
              title="Based in Jaipur, Rajasthan"
              description="Explore our Jaipur service area below. Exact venue and entry gate pin are displayed on each confirmed event page."
            />
            <Suspense
              fallback={
                <div className="h-[420px] rounded-3xl border border-[#FAF5EE]/12 bg-[#141210] flex items-center justify-center">
                  <p className="font-mono text-xs text-[#B8ADA0] tracking-[0.12em]">
                    Loading Jaipur Map…
                  </p>
                </div>
              }
            >
              <div className="rounded-3xl overflow-hidden border border-[#FAF5EE]/10 shadow-[0_20px_56px_rgba(0,0,0,0.4)]">
                <JaipurVenueMap />
              </div>
            </Suspense>
          </div>
        </Reveal>

        <Reveal delayMs={40}>
          <FaqSection
            faqs={faqs}
            onContactSupport={() => scrollToSection('query-form-card')}
          />
        </Reveal>

        <Reveal delayMs={80}>
          <div id="query-form-card">
            <QuerySection
              events={events}
              onSubmitQuery={onSubmitQuery}
              onOpenPartners={onOpenPartners}
            />
          </div>
        </Reveal>
      </section>

      {/* Evergreen Standards & Leadership Spotlight */}
      <section className="atelier-cv-auto max-w-[1440px] mx-auto px-5 md:px-10 py-16 md:py-24">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pb-16 md:pb-20 mb-16 md:mb-20 border-b border-[#FAF5EE]/10">
          {HOUSE_STANDARDS.map((item, idx) => (
            <Reveal key={item.index} delayMs={idx * 90} variant="up">
              <div className="atelier-glass rounded-2xl p-6 sm:p-7 h-full hover:border-[#E9B95C]/30 transition-colors">
                <p className="font-mono text-xs text-[#E9B95C] tracking-[0.14em] mb-3">
                  {item.index}
                </p>
                <h3 className="font-display text-2xl text-[#FAF5EE] mb-2">{item.title}</h3>
                <p className="text-sm text-[#B8ADA0] leading-[1.72]">{item.copy}</p>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal delayMs={80} variant="scale">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 rounded-3xl border border-[#FAF5EE]/12 overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.45)]">
              <ArtworkFrame
                artworkKey="sangeet"
                title={`${BRAND_NAME} Production Standard`}
                className="aspect-[16/9] w-full"
              />
            </div>
            <div className="lg:col-span-5">
              <p className="font-mono text-xs text-[#E9B95C] tracking-[0.16em] uppercase mb-4">
                Founders: {FOUNDERS_NAMES}
              </p>
              <blockquote className="font-display italic text-2xl md:text-3xl text-[#FAF5EE] leading-snug mb-6 border-y border-[#FAF5EE]/10 py-6">
                “From the first welcoming lantern to the final song of the night, every guest in
                Jaipur deserves a celebration that feels effortless.”
              </blockquote>
              <p className="text-sm text-[#B8ADA0] leading-[1.75] mb-7 max-w-[46ch]">
                {isStaff
                  ? `Manage events, handle refunds, reply to enquiries, and scan guest QR passes (when permitted) directly inside your ${BRAND_NAME} dashboard.`
                  : isAuthenticated
                    ? `Access your booked QR passes, check event updates, or reach our ${DEFAULT_CITY} desk anytime.`
                    : `Every celebration is produced with transparent pricing, QR-verified entry, and direct founder support across ${DEFAULT_CITY}.`}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {isStaff && (
                  <>
                    <AtelierButton variant="gold-outline" size="md" onClick={onOpenOrganizer}>
                      Open Dashboard
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </AtelierButton>
                    {canScanQr && onOpenScanner && (
                      <AtelierButton variant="primary" size="md" onClick={onOpenScanner}>
                        <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                        Scan QR Pass
                      </AtelierButton>
                    )}
                  </>
                )}
                {isAuthenticated && !isStaff && onOpenTickets && (
                  <AtelierButton variant="outline" size="md" onClick={onOpenTickets}>
                    My Passes &amp; Refunds
                  </AtelierButton>
                )}
                {!isAuthenticated && (
                  <>
                    <AtelierButton variant="primary" size="md" onClick={() => scrollToSection('venue-query')}>
                      Send Enquiry
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </AtelierButton>
                    <AtelierButton variant="gold-outline" size="md" onClick={onSignIn}>
                      Sign In
                    </AtelierButton>
                  </>
                )}
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
