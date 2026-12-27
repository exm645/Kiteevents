import { lazy, Suspense, useMemo } from 'react';
import {
  ArrowRight,
  Lock,
  Search,
  Sparkles,
  ShieldCheck,
  QrCode,
  Compass,
  MapPin,
  UserCheck,
} from 'lucide-react';
import { ArtworkFrame } from './ArtworkFrame';
import { Reveal } from './Reveal';
import { QuerySection } from './QuerySection';
import { HorizontalMomentsStrip } from './HorizontalMomentsStrip';

const JaipurVenueMap = lazy(() =>
  import('./JaipurVenueMap').then((mod) => ({ default: mod.JaipurVenueMap }))
);
import {
  BRAND_NAME,
  BRAND_TAGLINE,
  DEFAULT_CITY,
  DEFAULT_ORGANIZER_NAME,
  extractUniqueCities,
  filterAndSortEvents,
  formatCategoryLabel,
  formatEventDate,
  formatINR,
  formatShortDate,
} from '../lib/domain';
import type { ArtworkKey, EventCategory, EventFilters, EventRecord, QueryDraftInput } from '../types';

interface ProgramViewProps {
  events: EventRecord[];
  loading: boolean;
  isPreviewCatalog: boolean;
  isAuthenticated: boolean;
  signingIn: boolean;
  filters: EventFilters;
  onFiltersChange: (next: EventFilters) => void;
  onSelectEvent: (event: EventRecord) => void;
  onOpenOrganizer: () => void;
  onOpenScanner?: () => void;
  onOpenTickets?: () => void;
  onSignIn: () => void;
  onSubmitQuery: (draft: QueryDraftInput) => Promise<void>;
}

const CATEGORY_TABS: { value: 'all' | EventCategory; label: string }[] = [
  { value: 'all', label: 'All Events' },
  { value: 'festival', label: 'Kite Festival' },
  { value: 'wedding', label: 'Weddings' },
  { value: 'birthday', label: 'Birthday' },
  { value: 'farewell', label: 'Farewell' },
  { value: 'friends', label: 'Friends Party' },
];

const EXPERIENCE_PILLARS: {
  numeral: string;
  category: EventCategory;
  artworkKey: ArtworkKey;
  title: string;
  subtitle: string;
  description: string;
}[] = [
  {
    numeral: 'I',
    category: 'festival',
    artworkKey: 'kite',
    title: 'Kite Festival 2027',
    subtitle: '16 January 2027 · Lalkothi, Jaipur',
    description:
      'Jaipur’s signature Makar Sankranti celebration with artisan kites, live dhol & DJ, saffron welcome drinks, and strictly 200 exclusive passes.',
  },
  {
    numeral: 'II',
    category: 'wedding',
    artworkKey: 'wedding',
    title: 'Royal Weddings & Sangeet',
    subtitle: 'Heritage lawns, mandaps & grand hospitality',
    description:
      'End-to-end Jaipur wedding styling, marigold & brass-lantern mandaps, live shehnai welcomes, and unforgettable sangeet dance nights.',
  },
  {
    numeral: 'III',
    category: 'friends',
    artworkKey: 'friends',
    title: 'Birthdays, Farewells & Parties',
    subtitle: 'Rooftop DJ nights & milestone soirées',
    description:
      'From golden birthday lounges and red-carpet farewell galas to open-air friends DJ nights across Lalkothi’s finest venues.',
  },
];

const PATRON_STEPS = [
  {
    step: '01',
    icon: Compass,
    title: 'Discover Celebrations',
    description:
      'Explore Kite Festival 2027, royal weddings, birthdays, farewell galas, and rooftop friends parties hosted in Lalkothi, Jaipur.',
  },
  {
    step: '02',
    icon: ShieldCheck,
    title: 'Sign In to Unlock Passes',
    description:
      'Register free with Google to reveal ticket tariffs, live remaining pass counts, and instant booking options.',
  },
  {
    step: '03',
    icon: QrCode,
    title: 'QR Pass & Easy Refunds',
    description:
      'Get an instant scannable QR entry pass with hassle-free cancellation & refund requests right from your pass wallet.',
  },
];

const HOUSE_STANDARDS = [
  {
    index: '01',
    title: 'Organized by Narendra Singh Kajla',
    copy: 'Personal on-ground supervision across every Lalkothi venue, ensuring smooth entry, décor perfection, and guest comfort.',
  },
  {
    index: '02',
    title: 'QR-Verified Fast Check-In',
    copy: 'Every pass ships with a unique digital QR code scanned live at the venue gate—no queues, no paper confusion.',
  },
  {
    index: '03',
    title: 'Transparent Refunds & Support',
    copy: 'Need to cancel? Request a refund straight from your pass wallet, and submit custom event queries directly to our desk.',
  },
];

export function ProgramView({
  events,
  loading,
  isPreviewCatalog,
  isAuthenticated,
  signingIn,
  filters,
  onFiltersChange,
  onSelectEvent,
  onOpenOrganizer,
  onOpenScanner,
  onOpenTickets,
  onSignIn,
  onSubmitQuery,
}: ProgramViewProps) {
  const cities = useMemo(() => extractUniqueCities(events), [events]);
  const effectiveFilters: EventFilters = isAuthenticated
    ? filters
    : { ...filters, sort: 'soonest' };
  const filteredEvents = useMemo(
    () => filterAndSortEvents(events, effectiveFilters),
    [events, effectiveFilters]
  );
  const flagship = useMemo(
    () =>
      events.find((e) => e.id === 'kite-festival-2027-lalkothi') ??
      events.find((e) => e.featured) ??
      events[0] ??
      null,
    [events]
  );

  const isDefaultBrowse =
    filters.category === 'all' && filters.city === 'all' && !filters.search.trim();
  const programEvents = useMemo(() => {
    if (!isDefaultBrowse || !flagship || filteredEvents.length <= 1) return filteredEvents;
    return filteredEvents.filter((e) => e.id !== flagship.id);
  }, [isDefaultBrowse, flagship, filteredEvents]);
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

  const exploreCategory = (category: EventCategory) => {
    onFiltersChange({ ...filters, category });
    scrollToSection('program-grid');
  };

  return (
    <div>
      {/* Marquee Hero Split — Marketing & Atmosphere First (Zero prices before login) */}
      <section className="relative overflow-hidden border-b border-[#F4EFE6]/10 jashnika-hero-glow">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 pt-10 md:pt-16 pb-14 md:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between py-2 lg:py-4 jashnika-reveal">
              <div>
                <p className="font-mono text-[10px] sm:text-xs tracking-[0.12em] sm:tracking-[0.18em] uppercase text-[#D4AF6A] mb-5 flex items-center gap-2 sm:gap-2.5 whitespace-nowrap">
                  <span className="inline-block w-5 sm:w-8 h-px bg-[#D4AF6A]/70 shrink-0" aria-hidden="true" />
                  {DEFAULT_CITY} · Season 2027
                </p>
                <h1 className="font-display text-[clamp(2.6rem,4.8vw,4.55rem)] font-medium leading-[1.03] tracking-[-0.015em] text-[#F4EFE6] mb-3">
                  {BRAND_NAME}
                </h1>
                <p className="font-display italic text-xl md:text-2xl text-[#D4AF6A] mb-5">
                  {BRAND_TAGLINE}
                </p>
                <p className="text-[15px] md:text-base text-[#A39E93] leading-[1.78] max-w-[46ch] mb-6">
                  From the grand <span className="text-[#F4EFE6]">Kite Festival 2027</span> on
                  16 January 2027 to royal Jaipur weddings, milestone birthdays, farewell nights,
                  and rooftop friends parties—curated under the leadership of{' '}
                  <span className="text-[#F4EFE6]">{DEFAULT_ORGANIZER_NAME}</span>.
                </p>
              </div>

              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
                  {isAuthenticated && flagship ? (
                    <button
                      type="button"
                      onClick={() => onSelectEvent(flagship)}
                      className="jashnika-btn-gold bg-[#D4AF6A] text-[#0B0B0D] px-7 py-3.5 min-h-[46px] text-xs uppercase font-semibold tracking-[0.12em] hover:bg-[#E2C48A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Book Kite Festival Passes
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onSignIn}
                      disabled={signingIn}
                      className="jashnika-btn-gold bg-[#D4AF6A] text-[#0B0B0D] px-7 py-3.5 min-h-[46px] text-xs uppercase font-semibold tracking-[0.12em] hover:bg-[#E2C48A] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {signingIn ? 'Opening Access…' : 'Register to Unlock Passes'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => scrollToSection('venue-query')}
                    className="inline-flex items-center gap-2 min-h-[46px] text-xs uppercase tracking-[0.12em] text-[#F4EFE6] border-b border-[#F4EFE6]/30 hover:border-[#D4AF6A] hover:text-[#D4AF6A] pb-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Location &amp; Inquiry
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {!isAuthenticated && (
                  <p className="inline-flex items-center gap-2 text-xs text-[#A39E93]">
                    <Lock className="w-3.5 h-3.5 text-[#D4AF6A] shrink-0" aria-hidden="true" />
                    <span>Pass prices &amp; bookings unlock immediately after sign-in.</span>
                  </p>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 min-h-[320px] sm:min-h-[420px] lg:min-h-[520px] jashnika-reveal-delay-1">
              {flagship ? (
                <button
                  type="button"
                  onClick={() => onSelectEvent(flagship)}
                  className="group relative block w-full h-full text-left overflow-hidden cursor-pointer border border-[#F4EFE6]/10 focus-visible:outline-[#D4AF6A]"
                  aria-label={`View featured event ${flagship.title}`}
                >
                  <ArtworkFrame
                    artworkKey={flagship.artworkKey}
                    title={flagship.title}
                    subtitle={flagship.subtitle}
                    priority
                    className="w-full h-full min-h-[320px] sm:min-h-[420px] lg:min-h-[520px]"
                    imgClassName="jashnika-ken-burns group-hover:scale-[1.06] duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D]/95 via-[#0B0B0D]/40 to-[#0B0B0D]/10" />
                  <div className="absolute top-5 left-5 right-5 flex items-center justify-between text-[11px] font-mono tracking-[0.14em] uppercase text-[#F4EFE6]/90">
                    <span>Flagship Celebration</span>
                    <span>{flagship.city}</span>
                  </div>
                  <div className="absolute bottom-0 inset-x-0 p-6 md:p-9 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t border-[#F4EFE6]/10 bg-gradient-to-t from-[#0B0B0D]/92 to-transparent">
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.12em] mb-2">
                        {formatEventDate(flagship.startAt)} · {formatCategoryLabel(flagship.category)}
                      </p>
                      <p className="font-display text-3xl md:text-4xl text-[#F4EFE6] leading-[1.08]">
                        {flagship.title}
                      </p>
                      <p className="text-xs text-[#D5CFC3] mt-1.5 truncate">
                        {flagship.venue} · Max {flagship.totalCapacity} passes
                      </p>
                    </div>
                    <div className="sm:text-right shrink-0">
                      {isAuthenticated ? (
                        <>
                          <p className="text-[11px] uppercase tracking-[0.12em] text-[#A39E93] mb-0.5">
                            Pass starts
                          </p>
                          <p className="font-mono text-xl text-[#F4EFE6] tabular-nums">
                            {formatINR(flagship.minPrice)}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-[11px] uppercase tracking-[0.12em] text-[#D4AF6A] mb-0.5">
                            Members Only Tariff
                          </p>
                          <p className="inline-flex items-center gap-1.5 text-xs text-[#F4EFE6]">
                            Discover Event
                            <ArrowRight className="w-3.5 h-3.5 text-[#D4AF6A]" aria-hidden="true" />
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </button>
              ) : (
                <div className="w-full h-full min-h-[340px] bg-[#121216] animate-pulse" />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Prestige Utility Ribbon */}
      <div className="border-b border-[#F4EFE6]/10 bg-[#0E0E12]">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-[#A39E93]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="font-mono text-[#F4EFE6] tabular-nums">
              {events.length} Curated {events.length === 1 ? 'Event' : 'Events'}
            </span>
            <span className="text-[#D4AF6A]/60" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#D4AF6A]" aria-hidden="true" />
              {cities.length > 0 ? cities.join(', ') : DEFAULT_CITY}
            </span>
            <span className="text-[#D4AF6A]/60" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-[#D4AF6A]" aria-hidden="true" />
              Organizer: {DEFAULT_ORGANIZER_NAME}
            </span>
          </div>
          {isPreviewCatalog ? (
            isAuthenticated ? (
              <button
                type="button"
                onClick={onOpenOrganizer}
                className="text-[#D4AF6A] hover:text-[#E2C48A] underline underline-offset-4 transition-colors cursor-pointer"
              >
                Click any event to buy passes · Manage in Organizer Console
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 text-[#D4AF6A] hover:text-[#E2C48A] transition-colors cursor-pointer"
              >
                <Lock className="w-3 h-3" aria-hidden="true" />
                Sign in to unlock pass pricing &amp; buying
              </button>
            )
          ) : isAuthenticated ? (
            <span className="font-mono text-[#7FB08E]">Member pass pricing unlocked</span>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-1.5 text-[#D4AF6A] hover:text-[#E2C48A] transition-colors cursor-pointer"
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              Sign in to reveal pass pricing
            </button>
          )}
        </div>
      </div>

      {/* Brand Essence & Celebration Worlds */}
      <section id="experience" className="max-w-[1440px] mx-auto px-5 md:px-10 py-16 md:py-24 border-b border-[#F4EFE6]/10">
        <Reveal>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12 md:mb-14">
            <div className="max-w-2xl">
              <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.18em] uppercase mb-3">
                Signature Experiences
              </p>
              <h2 className="font-display text-3xl md:text-5xl font-medium leading-[1.08] text-[#F4EFE6]">
                Every celebration crafted with royal Jaipur elegance
              </h2>
            </div>
            <p className="text-sm text-[#A39E93] leading-[1.75] max-w-md">
              Whether flying kites over Lalkothi skies, walking down a floral mandap, or dancing
              under rooftop lights—we manage every moment end-to-end.
            </p>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
          {EXPERIENCE_PILLARS.map((pillar, idx) => (
            <Reveal key={pillar.category} delayMs={idx * 110}>
              <article className="group flex flex-col border-t border-[#F4EFE6]/15 pt-6 h-full jashnika-card-hover">
                <div className="flex items-baseline justify-between mb-4">
                  <span className="font-display italic text-2xl text-[#D4AF6A]">
                    {pillar.numeral}.
                  </span>
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#6E6A61]">
                    {formatCategoryLabel(pillar.category)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => exploreCategory(pillar.category)}
                  className="block w-full overflow-hidden mb-5 border border-[#F4EFE6]/10 text-left cursor-pointer"
                  aria-label={`Explore ${pillar.title}`}
                >
                  <ArtworkFrame
                    artworkKey={pillar.artworkKey}
                    title={pillar.title}
                    className="aspect-[4/3] w-full"
                    imgClassName="group-hover:scale-[1.05] duration-700"
                  />
                </button>
                <h3 className="font-display text-2xl md:text-[28px] font-medium text-[#F4EFE6] mb-1.5">
                  {pillar.title}
                </h3>
                <p className="text-xs text-[#D4AF6A] tracking-[0.04em] mb-3">{pillar.subtitle}</p>
                <p className="text-sm text-[#A39E93] leading-[1.72] mb-6">
                  {pillar.description}
                </p>
                <button
                  type="button"
                  onClick={() => exploreCategory(pillar.category)}
                  className="mt-auto inline-flex items-center gap-2 text-xs uppercase tracking-[0.12em] text-[#F4EFE6] hover:text-[#D4AF6A] transition-colors self-start border-b border-[#F4EFE6]/25 hover:border-[#D4AF6A] pb-1 cursor-pointer"
                >
                  View Events
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Side-Scrolling 10-Photo Luxury Celebration Showcase */}
      <HorizontalMomentsStrip />

      {/* 3-Step Guest Journey (Zero prices shown) */}
      <section className="bg-[#0E0E12] border-b border-[#F4EFE6]/10">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-14 md:py-20">
          <Reveal>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-4">
                <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.18em] uppercase mb-3">
                  Seamless Booking Flow
                </p>
                <h2 className="font-display text-3xl md:text-4xl font-medium text-[#F4EFE6] leading-tight mb-4">
                  How Passes Work at {BRAND_NAME}
                </h2>
                <p className="text-sm text-[#A39E93] leading-[1.7] max-w-sm">
                  Experience the atmosphere first. Sign in free once to unlock pass prices, live
                  seat counts, instant QR passes, and easy refund requests.
                </p>
              </div>
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-8">
                {PATRON_STEPS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.step} className="border-t border-[#D4AF6A]/35 pt-5">
                      <div className="flex items-center justify-between mb-4">
                        <span className="font-mono text-xs text-[#D4AF6A] tracking-[0.16em]">
                          {item.step}
                        </span>
                        <Icon className="w-4 h-4 text-[#A39E93]" aria-hidden="true" />
                      </div>
                      <h3 className="font-display text-2xl text-[#F4EFE6] mb-2">{item.title}</h3>
                      <p className="text-sm text-[#A39E93] leading-[1.7]">{item.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Filter Toolbar & Editorial Grid (Pricing hidden when !isAuthenticated) */}
      <section id="program-grid" className="max-w-[1440px] mx-auto px-5 md:px-10 py-16 md:py-22">
        <Reveal>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#F4EFE6]/10 mb-12">
            <div>
              <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.16em] uppercase mb-2">
                {DEFAULT_CITY} Lineup
              </p>
              <h2 className="font-display text-3xl md:text-5xl font-medium text-[#F4EFE6]">
                Upcoming Events
              </h2>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-wrap">
              <div
                role="tablist"
                aria-label="Filter events by category"
                className="inline-flex items-center bg-[#121216] border border-[#F4EFE6]/10 p-1 overflow-x-auto max-w-full"
              >
                {CATEGORY_TABS.map((tab) => {
                  const active = filters.category === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => onFiltersChange({ ...filters, category: tab.value })}
                      className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#D4AF6A] text-[#0B0B0D]'
                          : 'text-[#A39E93] hover:text-[#F4EFE6]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 w-full sm:w-auto">
                <div className="relative w-full sm:w-48">
                  <Search
                    className="w-3.5 h-3.5 text-[#6E6A61] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={filters.search}
                    onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
                    placeholder="Search events or venue"
                    aria-label="Search events or venue"
                    className="bg-[#121216] border border-[#F4EFE6]/15 pl-8 pr-3 py-2 text-xs text-[#F4EFE6] placeholder:text-[#6E6A61] w-full focus:border-[#D4AF6A] transition-colors"
                  />
                </div>

                {cities.length > 1 && (
                  <select
                    value={filters.city}
                    onChange={(e) => onFiltersChange({ ...filters, city: e.target.value })}
                    aria-label="Filter by city"
                    className="flex-1 sm:flex-none min-w-0 bg-[#121216] border border-[#F4EFE6]/15 px-3 py-2 text-xs text-[#F4EFE6] focus:border-[#D4AF6A] transition-colors cursor-pointer"
                  >
                    <option value="all">All Locations</option>
                    {cities.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                )}

                {isAuthenticated && (
                  <select
                    value={filters.sort}
                    onChange={(e) =>
                      onFiltersChange({
                        ...filters,
                        sort: e.target.value as EventFilters['sort'],
                      })
                    }
                    aria-label="Sort events"
                    className="flex-1 sm:flex-none min-w-0 bg-[#121216] border border-[#F4EFE6]/15 px-3 py-2 text-xs text-[#F4EFE6] focus:border-[#D4AF6A] transition-colors cursor-pointer"
                  >
                    <option value="soonest">Soonest First</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                  </select>
                )}
              </div>
            </div>
          </div>
        </Reveal>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="bg-[#121216] h-80 animate-pulse border border-[#F4EFE6]/5" />
            ))}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="py-16 text-center border border-[#F4EFE6]/10 bg-[#121216]">
            <h3 className="font-display text-2xl text-[#F4EFE6] mb-2">
              No events match these filters
            </h3>
            <p className="text-sm text-[#A39E93] mb-6">
              Clear your search term or pick another celebration category.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="bg-[#D4AF6A] text-[#0B0B0D] px-6 py-2.5 text-xs font-semibold hover:bg-[#E2C48A] transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="space-y-14">
            {/* Tier 1: Lead Editorial Story */}
            {leadEvent && (
              <Reveal>
                <article className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch border-b border-[#F4EFE6]/10 pb-14">
                  <button
                    type="button"
                    onClick={() => onSelectEvent(leadEvent)}
                    className="lg:col-span-7 group overflow-hidden border border-[#F4EFE6]/10 text-left cursor-pointer"
                    aria-label={`Open ${leadEvent.title}`}
                  >
                    <ArtworkFrame
                      artworkKey={leadEvent.artworkKey}
                      title={leadEvent.title}
                      subtitle={leadEvent.subtitle}
                      className="aspect-[16/10] lg:h-full w-full"
                      imgClassName="group-hover:scale-[1.04] duration-700"
                    />
                  </button>
                  <div className="lg:col-span-5 flex flex-col justify-between py-1">
                    <div>
                      <p className="text-xs text-[#A39E93] tabular-nums mb-4">
                        <span className="text-[#D4AF6A] font-medium">
                          {formatCategoryLabel(leadEvent.category)}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{formatEventDate(leadEvent.startAt)}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{leadEvent.city}</span>
                      </p>
                      <h3 className="font-display text-3xl md:text-[42px] font-medium leading-[1.08] text-[#F4EFE6] mb-3">
                        <button
                          type="button"
                          onClick={() => onSelectEvent(leadEvent)}
                          className="text-left hover:text-[#D4AF6A] transition-colors cursor-pointer"
                        >
                          {leadEvent.title}
                        </button>
                      </h3>
                      <p className="text-sm text-[#D5CFC3] mb-5">{leadEvent.subtitle}</p>
                      <p className="text-sm text-[#A39E93] leading-[1.75] max-w-prose mb-6">
                        {leadEvent.summary}
                      </p>

                      <dl className="grid grid-cols-2 gap-4 pt-5 border-t border-[#F4EFE6]/10 text-xs">
                        <div>
                          <dt className="text-[#6E6A61] mb-0.5">Organizer</dt>
                          <dd className="text-[#D5CFC3]">{leadEvent.organizerName}</dd>
                        </div>
                        <div>
                          <dt className="text-[#6E6A61] mb-0.5">Dress Code</dt>
                          <dd className="text-[#D5CFC3]">{leadEvent.dressCode || 'Festive attire'}</dd>
                        </div>
                      </dl>
                    </div>

                    <div className="pt-6 mt-6 border-t border-[#F4EFE6]/10 flex items-end justify-between gap-4">
                      <div>
                        <p className="text-xs text-[#6E6A61] mb-1">{leadEvent.venue}</p>
                        {isAuthenticated ? (
                          <p className="font-mono text-lg text-[#F4EFE6] tabular-nums">
                            From {formatINR(leadEvent.minPrice)}
                          </p>
                        ) : (
                          <p className="inline-flex items-center gap-1.5 text-xs text-[#D4AF6A]">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            Tariffs after sign-in
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectEvent(leadEvent)}
                        className="jashnika-btn-gold inline-flex items-center gap-2 bg-[#D4AF6A] text-[#0B0B0D] px-5 py-2.5 text-xs uppercase tracking-[0.1em] font-semibold hover:bg-[#E2C48A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {isAuthenticated ? 'Buy Passes' : 'Explore Event'}
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              </Reveal>
            )}

            {/* Tier 2: Secondary Event Cards */}
            {secondaryEvents.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-12">
                {secondaryEvents.map((event, idx) => {
                  const remaining = Math.max(0, event.totalCapacity - event.totalSold);
                  const lowStock = remaining > 0 && remaining <= 20;
                  return (
                    <Reveal key={event.id} delayMs={idx * 90}>
                      <article className="group flex flex-col border-b border-[#F4EFE6]/10 pb-8 h-full jashnika-card-hover">
                        <button
                          type="button"
                          onClick={() => onSelectEvent(event)}
                          className="block w-full overflow-hidden border border-[#F4EFE6]/10 mb-5 text-left cursor-pointer"
                          aria-label={`Open ${event.title}`}
                        >
                          <ArtworkFrame
                            artworkKey={event.artworkKey}
                            title={event.title}
                            subtitle={event.subtitle}
                            className="aspect-[4/3] w-full"
                            imgClassName="group-hover:scale-[1.045] duration-700"
                          />
                        </button>
                        <p className="text-xs text-[#A39E93] mb-2">
                          <span className="text-[#D4AF6A]">
                            {formatCategoryLabel(event.category)}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">
                            {formatShortDate(event.startAt)}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>{event.city}</span>
                        </p>
                        <h3 className="font-display text-2xl md:text-[28px] font-medium text-[#F4EFE6] leading-snug mb-2">
                          <button
                            type="button"
                            onClick={() => onSelectEvent(event)}
                            className="text-left hover:text-[#D4AF6A] transition-colors cursor-pointer"
                          >
                            {event.title}
                          </button>
                        </h3>
                        <p className="text-sm text-[#A39E93] leading-relaxed line-clamp-2 mb-5">
                          {event.summary}
                        </p>
                        <div className="mt-auto flex items-center justify-between gap-4 pt-2">
                          <div className="text-xs text-[#A39E93]">
                            {isAuthenticated ? (
                              <>
                                <span className="font-mono text-sm text-[#F4EFE6] tabular-nums">
                                  {formatINR(event.minPrice)}
                                </span>
                                <span aria-hidden="true"> · </span>
                              </>
                            ) : (
                              <>
                                <span className="text-[#D4AF6A]">Private Tariff</span>
                                <span aria-hidden="true"> · </span>
                              </>
                            )}
                            <span
                              className={
                                remaining === 0
                                  ? 'text-[#D16B6B]'
                                  : lowStock
                                    ? 'text-[#D9A441]'
                                    : ''
                              }
                            >
                              {remaining === 0
                                ? 'Sold Out'
                                : isAuthenticated
                                  ? `${remaining} passes left`
                                  : 'Open for registration'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectEvent(event)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4AF6A] hover:text-[#E2C48A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {isAuthenticated ? 'Buy Pass' : 'Discover'}
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </article>
                    </Reveal>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Tier 3: Full Calendar Schedule */}
      <section id="calendar" className="border-t border-[#F4EFE6]/10 bg-[#0E0E12]">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-14 md:py-20">
          <Reveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.16em] uppercase mb-2">
                  Full Jaipur Schedule
                </p>
                <h2 className="font-display text-3xl md:text-4xl font-medium text-[#F4EFE6]">
                  Event Calendar
                </h2>
              </div>
              <p className="text-xs text-[#A39E93] font-mono tabular-nums">
                Showing {calendarEvents.length} of {events.length} events
              </p>
            </div>

            <div className="divide-y divide-[#F4EFE6]/10 border-y border-[#F4EFE6]/10">
              {calendarEvents.map((event) => (
                <div
                  key={`cal-${event.id}`}
                  className="py-5 px-2 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-center hover:bg-[#121216]/80 transition-colors"
                >
                  <div className="md:col-span-2 font-mono text-xs text-[#D4AF6A] tabular-nums">
                    {formatShortDate(event.startAt)}
                  </div>
                  <div className="md:col-span-4 min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectEvent(event)}
                      className="font-display text-xl text-[#F4EFE6] hover:text-[#D4AF6A] transition-colors text-left cursor-pointer"
                    >
                      {event.title}
                    </button>
                    <p className="text-xs text-[#A39E93] truncate">
                      {formatCategoryLabel(event.category)} · {event.venue} · Max {event.totalCapacity} passes
                    </p>
                  </div>
                  <div className="md:col-span-2 text-xs text-[#A39E93]">{event.city}</div>
                  <div className="md:col-span-2 md:text-right">
                    {isAuthenticated ? (
                      <span className="font-mono text-sm text-[#F4EFE6] tabular-nums">
                        {formatINR(event.minPrice)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#D4AF6A]">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        Member Tariff
                      </span>
                    )}
                  </div>
                  <div className="md:col-span-2 md:text-right">
                    <button
                      type="button"
                      onClick={() => onSelectEvent(event)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F4EFE6] hover:text-[#D4AF6A] border-b border-[#F4EFE6]/25 hover:border-[#D4AF6A] pb-0.5 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {isAuthenticated ? 'Buy Pass' : 'View Details'}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* Pre-Login Registration CTA Band */}
      {!isAuthenticated && (
        <section className="max-w-[1440px] mx-auto px-5 md:px-10 pt-16 md:pt-24">
          <Reveal>
            <div className="border border-[#D4AF6A]/35 bg-[#121216] p-8 sm:p-12 lg:p-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative overflow-hidden">
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(ellipse 55% 80% at 100% 50%, rgba(212,175,106,0.14), transparent 70%)',
                }}
              />
              <div className="lg:col-span-8 relative">
                <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.18em] uppercase mb-3 flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  Complimentary Member Access
                </p>
                <h2 className="font-display text-3xl md:text-5xl font-medium text-[#F4EFE6] leading-[1.08] mb-4">
                  Unlock Pass Prices, Live Seat Counts &amp; Instant QR Passes
                </h2>
                <p className="text-sm md:text-[15px] text-[#A39E93] leading-[1.75] max-w-2xl">
                  Register free once with Google to view exact tariffs for Kite Festival 2027,
                  weddings, birthdays, farewell galas, and rooftop friends nights in Lalkothi, Jaipur.
                </p>
              </div>
              <div className="lg:col-span-4 flex lg:justify-end relative">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="jashnika-btn-gold bg-[#D4AF6A] text-[#0B0B0D] px-8 py-4 text-xs uppercase tracking-[0.12em] font-semibold hover:bg-[#E2C48A] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {signingIn ? 'Opening Sign-In…' : 'Register / Sign In Free'}
                </button>
              </div>
            </div>
          </Reveal>
        </section>
      )}

      {/* Lalkothi Jaipur Interactive Map & Customer Query Desk */}
      <section id="venue-query" className="max-w-[1440px] mx-auto px-5 md:px-10 py-16 md:py-24 border-b border-[#F4EFE6]/10 space-y-16">
        <Reveal>
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.18em] uppercase mb-2">
                  Venue Map · {DEFAULT_CITY}
                </p>
                <h2 className="font-display text-3xl md:text-5xl font-medium text-[#F4EFE6]">
                  Find Us in Lalkothi, Jaipur
                </h2>
              </div>
              <p className="text-sm text-[#A39E93] max-w-md">
                All flagship {BRAND_NAME} celebrations—including Kite Festival 2027 on 16 January
                2027—are hosted in prime Lalkothi venues.
              </p>
            </div>
            <Suspense
              fallback={
                <div className="h-[420px] border border-[#F4EFE6]/12 bg-[#121216] flex items-center justify-center">
                  <p className="font-mono text-xs text-[#A39E93] tracking-[0.12em]">
                    Loading Lalkothi, Jaipur Map…
                  </p>
                </div>
              }
            >
              <JaipurVenueMap />
            </Suspense>
          </div>
        </Reveal>

        <Reveal delayMs={80}>
          <QuerySection onSubmitQuery={onSubmitQuery} />
        </Reveal>
      </section>

      {/* Standards & Organizer Spotlight */}
      <section className="max-w-[1440px] mx-auto px-5 md:px-10 py-16 md:py-24">
        <Reveal>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-16 md:pb-20 mb-16 md:mb-20 border-b border-[#F4EFE6]/10">
            {HOUSE_STANDARDS.map((item) => (
              <div key={item.index} className="border-l border-[#D4AF6A]/35 pl-6">
                <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.14em] mb-2">
                  {item.index}
                </p>
                <h3 className="font-display text-2xl text-[#F4EFE6] mb-2">{item.title}</h3>
                <p className="text-sm text-[#A39E93] leading-[1.72]">{item.copy}</p>
              </div>
            ))}
          </div>
        </Reveal>

        <Reveal delayMs={80}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 border border-[#F4EFE6]/10 overflow-hidden">
              <ArtworkFrame
                artworkKey="sangeet"
                title={`${BRAND_NAME} Production Standard`}
                className="aspect-[16/9] w-full"
              />
            </div>
            <div className="lg:col-span-5">
              <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.16em] uppercase mb-4">
                Event Organizer · {DEFAULT_ORGANIZER_NAME}
              </p>
              <blockquote className="font-display italic text-2xl md:text-3xl text-[#F4EFE6] leading-snug mb-6 border-y border-[#F4EFE6]/10 py-6">
                “From the first welcoming lantern to the final song of the night, every guest in
                Jaipur deserves a celebration that feels effortless.”
              </blockquote>
              <p className="text-sm text-[#A39E93] leading-[1.75] mb-7 max-w-[46ch]">
                Manage events, scan guest QR passes live, handle refunds, and reply to incoming
                customer queries directly inside the {BRAND_NAME} Organizer Console.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenOrganizer}
                  className="inline-flex items-center gap-2 border border-[#D4AF6A]/60 text-[#D4AF6A] px-5 py-3 text-xs uppercase tracking-[0.1em] font-semibold hover:bg-[#D4AF6A] hover:text-[#0B0B0D] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Open Organizer Console
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                {onOpenScanner && (
                  <button
                    type="button"
                    onClick={onOpenScanner}
                    className="inline-flex items-center gap-2 bg-[#D4AF6A] text-[#0B0B0D] px-5 py-3 text-xs uppercase tracking-[0.1em] font-semibold hover:bg-[#E2C48A] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                    Scan QR Pass
                  </button>
                )}
                {onOpenTickets && (
                  <button
                    type="button"
                    onClick={onOpenTickets}
                    className="inline-flex items-center gap-2 border border-[#F4EFE6]/25 text-[#F4EFE6] px-5 py-3 text-xs uppercase tracking-[0.1em] font-medium hover:border-[#D4AF6A] hover:text-[#D4AF6A] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    My Passes &amp; Refunds
                  </button>
                )}
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
