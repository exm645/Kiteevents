import { lazy, Suspense, useMemo } from 'react';
import {
  ArrowRight,
  Handshake,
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
  CEO_NAME,
  DEFAULT_CITY,
  FOUNDER_NAME,
  KITE_FESTIVAL_ID,
  extractUniqueCities,
  filterAndSortEvents,
  formatCategoryLabel,
  formatEventDisplayDate,
  formatEventDisplayPrice,
  formatEventDisplayShortDate,
  formatEventDisplayVenue,
  isEventTba,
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
  onOpenPartners?: () => void;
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
    subtitle: 'Date, Venue & Price — To Be Announced',
    description:
      'Jaipur’s flagship Makar Sankranti festival concept with artisan kites, live music, and cultural hospitality. Official date, venue, and pass details coming soon.',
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
      'From golden birthday lounges and red-carpet farewell galas to open-air friends DJ nights across Jaipur’s finest venues.',
  },
];

const PATRON_STEPS = [
  {
    step: '01',
    icon: Compass,
    title: 'Browse Transparent Pricing',
    description:
      'Explore upcoming celebrations, tier breakdowns, fees, and GST openly—no login wall just to view prices.',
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
    title: `Led by ${FOUNDER_NAME} & ${CEO_NAME}`,
    copy: 'Founder and CEO oversight across Jaipur productions, ensuring smooth hospitality, venue standards, and responsive support.',
  },
  {
    index: '02',
    title: 'QR-Verified Fast Check-In',
    copy: 'Every pass ships with a unique digital QR code scanned live at the venue gate—no queues, no paper confusion.',
  },
  {
    index: '03',
    title: 'Transparent Pricing & Policies',
    copy: 'Prices, box-office fees, GST, and policy links are always upfront—with pluggable payment readiness for live sales.',
  },
];

export function ProgramView({
  events,
  loading,
  isPreviewCatalog,
  filters,
  onFiltersChange,
  onSelectEvent,
  onOpenOrganizer,
  onOpenPartners,
  onOpenScanner,
  onOpenTickets,
  onSubmitQuery,
}: ProgramViewProps) {
  const cities = useMemo(() => extractUniqueCities(events), [events]);
  const filteredEvents = useMemo(
    () => filterAndSortEvents(events, filters),
    [events, filters]
  );
  const flagship = useMemo(
    () =>
      events.find((e) => e.featured) ??
      events.find((e) => e.id === KITE_FESTIVAL_ID) ??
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
      {/* Marquee Hero Split — Public Pricing & Honest TBA Listing */}
      <section className="relative overflow-hidden border-b border-[#F6F1F8]/10 jashnika-hero-glow">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 pt-10 md:pt-16 pb-14 md:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between py-2 lg:py-4 jashnika-reveal">
              <div>
                <p className="font-mono text-[10px] sm:text-xs tracking-[0.12em] sm:tracking-[0.18em] uppercase text-[#F3BF48] mb-5 flex items-center gap-2 sm:gap-2.5 whitespace-nowrap">
                  <span className="inline-block w-5 sm:w-8 h-px bg-[#F3BF48]/70 shrink-0" aria-hidden="true" />
                  {DEFAULT_CITY} · Season 2027
                </p>
                <h1 className="font-display text-[clamp(2.6rem,4.8vw,4.55rem)] font-medium leading-[1.03] tracking-[-0.015em] text-[#F6F1F8] mb-3">
                  {BRAND_NAME}
                </h1>
                <p className="font-display italic text-xl md:text-2xl text-[#F3BF48] mb-5">
                  {BRAND_TAGLINE}
                </p>
                <p className="text-[15px] md:text-base text-[#B8A9C7] leading-[1.78] max-w-[46ch] mb-6">
                  From <span className="text-[#F6F1F8]">Kite Festival 2027</span> (date, venue &amp;
                  pricing to be announced) to royal Jaipur weddings, milestone birthdays, farewell
                  nights, and rooftop friends parties—led by Founder{' '}
                  <span className="text-[#F6F1F8]">{FOUNDER_NAME}</span> &amp; CEO{' '}
                  <span className="text-[#F6F1F8]">{CEO_NAME}</span>.
                </p>
              </div>

              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
                  {flagship ? (
                    <button
                      type="button"
                      onClick={() => onSelectEvent(flagship)}
                      className="jashnika-btn-magenta bg-[#E00087] hover:bg-[#F51D9E] text-white px-7 py-3.5 min-h-[46px] text-xs uppercase font-semibold tracking-[0.12em] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isEventTba(flagship) ? 'Kite Festival 2027 · Waitlist' : 'View Flagship Passes'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => scrollToSection('program-grid')}
                      className="jashnika-btn-magenta bg-[#E00087] hover:bg-[#F51D9E] text-white px-7 py-3.5 min-h-[46px] text-xs uppercase font-semibold tracking-[0.12em] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Explore Events &amp; Pricing
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => (onOpenPartners ? onOpenPartners() : scrollToSection('venue-query'))}
                    className="inline-flex items-center gap-2 min-h-[46px] text-xs uppercase tracking-[0.12em] text-[#F6F1F8] border-b border-[#F6F1F8]/30 hover:border-[#F3BF48] hover:text-[#F3BF48] pb-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {onOpenPartners ? 'Partner / Sponsor' : 'Location & Inquiry'}
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <p className="inline-flex items-center gap-2 text-xs text-[#B8A9C7]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#5CD69C] shrink-0" aria-hidden="true" />
                  <span>All confirmed prices &amp; fees shown openly. Sign in only when booking.</span>
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 min-h-[320px] sm:min-h-[420px] lg:min-h-[520px] jashnika-reveal-delay-1">
              {flagship ? (
                <button
                  type="button"
                  onClick={() => onSelectEvent(flagship)}
                  className="group relative block w-full h-full text-left overflow-hidden cursor-pointer border border-[#F6F1F8]/10 focus-visible:outline-[#F3BF48]"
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
                  <div className="absolute inset-0 bg-gradient-to-t from-[#14091E]/95 via-[#14091E]/40 to-[#14091E]/10" />
                  <div className="absolute top-5 left-5 right-5 flex items-center justify-between text-[11px] font-mono tracking-[0.14em] uppercase text-[#F6F1F8]/90">
                    <span>{isEventTba(flagship) ? 'Flagship · Details TBA' : 'Flagship Celebration'}</span>
                    <span>{flagship.city}</span>
                  </div>
                  <div className="absolute bottom-0 inset-x-0 p-6 md:p-9 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t border-[#F6F1F8]/10 bg-gradient-to-t from-[#14091E]/92 to-transparent">
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-[#F3BF48] tracking-[0.12em] mb-2">
                        {formatEventDisplayDate(flagship)} · {formatCategoryLabel(flagship.category)}
                      </p>
                      <p className="font-display text-3xl md:text-4xl text-[#F6F1F8] leading-[1.08]">
                        {flagship.title}
                      </p>
                      <p className="text-xs text-[#E3D9EC] mt-1.5 truncate">
                        {formatEventDisplayVenue(flagship)}
                        {!isEventTba(flagship) ? ` · Max ${flagship.totalCapacity} passes` : ''}
                      </p>
                    </div>
                    <div className="sm:text-right shrink-0">
                      <p className="text-[11px] uppercase tracking-[0.12em] text-[#B8A9C7] mb-0.5">
                        {isEventTba(flagship) ? 'Status' : 'Pass starts'}
                      </p>
                      <p className="font-mono text-xl text-[#F6F1F8] tabular-nums">
                        {formatEventDisplayPrice(flagship)}
                      </p>
                    </div>
                  </div>
                </button>
              ) : (
                <div className="w-full h-full min-h-[340px] bg-[#281035] animate-pulse" />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Prestige Utility Ribbon */}
      <div className="border-b border-[#F6F1F8]/10 bg-[#1B0C29]">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-[#B8A9C7]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="font-mono text-[#F6F1F8] tabular-nums">
              {events.length} Curated {events.length === 1 ? 'Event' : 'Events'}
            </span>
            <span className="text-[#F3BF48]/60" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#F3BF48]" aria-hidden="true" />
              {cities.length > 0 ? cities.join(', ') : DEFAULT_CITY}
            </span>
            <span className="text-[#F3BF48]/60" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-[#F3BF48]" aria-hidden="true" />
              Founder: {FOUNDER_NAME} · CEO: {CEO_NAME}
            </span>
          </div>
          {isPreviewCatalog ? (
            <button
              type="button"
              onClick={onOpenOrganizer}
              className="text-[#F3BF48] hover:text-[#F8D477] underline underline-offset-4 transition-colors cursor-pointer"
            >
              Preview catalog · Manage in Organizer Console
            </button>
          ) : (
            <span className="font-mono text-[#5CD69C]">Live public pricing enabled</span>
          )}
        </div>
      </div>

      {/* Brand Essence & Celebration Worlds */}
      <section id="experience" className="max-w-[1440px] mx-auto px-5 md:px-10 py-16 md:py-24 border-b border-[#F6F1F8]/10">
        <Reveal>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12 md:mb-14">
            <div className="max-w-2xl">
              <p className="font-mono text-xs text-[#F3BF48] tracking-[0.18em] uppercase mb-3">
                Signature Experiences
              </p>
              <h2 className="font-display text-3xl md:text-5xl font-medium leading-[1.08] text-[#F6F1F8]">
                Every celebration crafted with royal Jaipur elegance
              </h2>
            </div>
            <p className="text-sm text-[#B8A9C7] leading-[1.75] max-w-md">
              From flagship Jaipur kite celebrations to floral mandaps and rooftop nights—we manage
              every moment end-to-end.
            </p>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
          {EXPERIENCE_PILLARS.map((pillar, idx) => (
            <Reveal key={pillar.category} delayMs={idx * 110}>
              <article className="group flex flex-col border-t border-[#F6F1F8]/15 pt-6 h-full jashnika-card-hover">
                <div className="flex items-baseline justify-between mb-4">
                  <span className="font-display italic text-2xl text-[#F3BF48]">
                    {pillar.numeral}.
                  </span>
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9582AA]">
                    {formatCategoryLabel(pillar.category)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => exploreCategory(pillar.category)}
                  className="block w-full overflow-hidden mb-5 border border-[#F6F1F8]/10 text-left cursor-pointer"
                  aria-label={`Explore ${pillar.title}`}
                >
                  <ArtworkFrame
                    artworkKey={pillar.artworkKey}
                    title={pillar.title}
                    className="aspect-[4/3] w-full"
                    imgClassName="group-hover:scale-[1.05] duration-700"
                  />
                </button>
                <h3 className="font-display text-2xl md:text-[28px] font-medium text-[#F6F1F8] mb-1.5">
                  {pillar.title}
                </h3>
                <p className="text-xs text-[#F3BF48] tracking-[0.04em] mb-3">{pillar.subtitle}</p>
                <p className="text-sm text-[#B8A9C7] leading-[1.72] mb-6">
                  {pillar.description}
                </p>
                <button
                  type="button"
                  onClick={() => exploreCategory(pillar.category)}
                  className="mt-auto inline-flex items-center gap-2 text-xs uppercase tracking-[0.12em] text-[#F6F1F8] hover:text-[#F3BF48] transition-colors self-start border-b border-[#F6F1F8]/25 hover:border-[#F3BF48] pb-1 cursor-pointer"
                >
                  View Events
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Side-Scrolling 12-Photo Luxury Celebration Showcase */}
      <HorizontalMomentsStrip />

      {/* 3-Step Guest Journey */}
      <section className="bg-[#1B0C29] border-b border-[#F6F1F8]/10">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-14 md:py-20">
          <Reveal>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-4">
                <p className="font-mono text-xs text-[#F3BF48] tracking-[0.18em] uppercase mb-3">
                  Seamless Booking Flow
                </p>
                <h2 className="font-display text-3xl md:text-4xl font-medium text-[#F6F1F8] leading-tight mb-4">
                  How Passes Work at {BRAND_NAME}
                </h2>
                <p className="text-sm text-[#B8A9C7] leading-[1.7] max-w-sm">
                  View confirmed pass prices, fees, and GST openly. Sign in with Google only when
                  you are ready to book or manage your QR passes.
                </p>
              </div>
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-8">
                {PATRON_STEPS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.step} className="border-t border-[#F3BF48]/35 pt-5">
                      <div className="flex items-center justify-between mb-4">
                        <span className="font-mono text-xs text-[#F3BF48] tracking-[0.16em]">
                          {item.step}
                        </span>
                        <Icon className="w-4 h-4 text-[#B8A9C7]" aria-hidden="true" />
                      </div>
                      <h3 className="font-display text-2xl text-[#F6F1F8] mb-2">{item.title}</h3>
                      <p className="text-sm text-[#B8A9C7] leading-[1.7]">{item.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Filter Toolbar & Editorial Grid (Public Pricing Enabled) */}
      <section id="program-grid" className="max-w-[1440px] mx-auto px-5 md:px-10 py-16 md:py-22">
        <Reveal>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#F6F1F8]/10 mb-12">
            <div>
              <p className="font-mono text-xs text-[#F3BF48] tracking-[0.16em] uppercase mb-2">
                {DEFAULT_CITY} Lineup
              </p>
              <h2 className="font-display text-3xl md:text-5xl font-medium text-[#F6F1F8]">
                Upcoming Events
              </h2>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-wrap">
              <div
                role="tablist"
                aria-label="Filter events by category"
                className="inline-flex items-center bg-[#281035] border border-[#F6F1F8]/10 p-1 overflow-x-auto max-w-full"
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
                          ? 'bg-[#E00087] text-white'
                          : 'text-[#B8A9C7] hover:text-[#F6F1F8]'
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
                    className="w-3.5 h-3.5 text-[#9582AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={filters.search}
                    onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
                    placeholder="Search events or venue"
                    aria-label="Search events or venue"
                    className="bg-[#281035] border border-[#F6F1F8]/15 pl-8 pr-3 py-2 text-xs text-[#F6F1F8] placeholder:text-[#9582AA] w-full focus:border-[#E00087] transition-colors"
                  />
                </div>

                {cities.length > 1 && (
                  <select
                    value={filters.city}
                    onChange={(e) => onFiltersChange({ ...filters, city: e.target.value })}
                    aria-label="Filter by city"
                    className="flex-1 sm:flex-none min-w-0 bg-[#281035] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8] focus:border-[#E00087] transition-colors cursor-pointer"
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
                  className="flex-1 sm:flex-none min-w-0 bg-[#281035] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8] focus:border-[#E00087] transition-colors cursor-pointer"
                >
                  <option value="soonest">Soonest First</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>
            </div>
          </div>
        </Reveal>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="bg-[#281035] h-80 animate-pulse border border-[#F6F1F8]/5" />
            ))}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="py-16 text-center border border-[#F6F1F8]/10 bg-[#281035]">
            <h3 className="font-display text-2xl text-[#F6F1F8] mb-2">
              No events match these filters
            </h3>
            <p className="text-sm text-[#B8A9C7] mb-6">
              Clear your search term or pick another celebration category.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="bg-[#E00087] text-white px-6 py-2.5 text-xs font-semibold hover:bg-[#F51D9E] transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="space-y-14">
            {/* Tier 1: Lead Editorial Story */}
            {leadEvent && (
              <Reveal>
                <article className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch border-b border-[#F6F1F8]/10 pb-14">
                  <button
                    type="button"
                    onClick={() => onSelectEvent(leadEvent)}
                    className="lg:col-span-7 group overflow-hidden border border-[#F6F1F8]/10 text-left cursor-pointer"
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
                      <p className="text-xs text-[#B8A9C7] tabular-nums mb-4">
                        <span className="text-[#F3BF48] font-medium">
                          {formatCategoryLabel(leadEvent.category)}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{formatEventDisplayDate(leadEvent)}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{leadEvent.city}</span>
                      </p>
                      <h3 className="font-display text-3xl md:text-[42px] font-medium leading-[1.08] text-[#F6F1F8] mb-3">
                        <button
                          type="button"
                          onClick={() => onSelectEvent(leadEvent)}
                          className="text-left hover:text-[#F3BF48] transition-colors cursor-pointer"
                        >
                          {leadEvent.title}
                        </button>
                      </h3>
                      <p className="text-sm text-[#E3D9EC] mb-5">{leadEvent.subtitle}</p>
                      <p className="text-sm text-[#B8A9C7] leading-[1.75] max-w-prose mb-6">
                        {leadEvent.summary}
                      </p>

                      <dl className="grid grid-cols-2 gap-4 pt-5 border-t border-[#F6F1F8]/10 text-xs">
                        <div>
                          <dt className="text-[#9582AA] mb-0.5">Organizer</dt>
                          <dd className="text-[#E3D9EC]">{leadEvent.organizerName}</dd>
                        </div>
                        <div>
                          <dt className="text-[#9582AA] mb-0.5">Dress Code</dt>
                          <dd className="text-[#E3D9EC]">{leadEvent.dressCode || 'Festive attire'}</dd>
                        </div>
                      </dl>
                    </div>

                    <div className="pt-6 mt-6 border-t border-[#F6F1F8]/10 flex items-end justify-between gap-4">
                      <div>
                        <p className="text-xs text-[#9582AA] mb-1">
                          {formatEventDisplayVenue(leadEvent)}
                        </p>
                        <p className="font-mono text-lg text-[#F6F1F8] tabular-nums">
                          {formatEventDisplayPrice(leadEvent)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectEvent(leadEvent)}
                        className="jashnika-btn-magenta inline-flex items-center gap-2 bg-[#E00087] text-white px-5 py-2.5 text-xs uppercase tracking-[0.1em] font-semibold hover:bg-[#F51D9E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {isEventTba(leadEvent) ? 'Join Waitlist' : 'View & Book'}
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
                  const tba = isEventTba(event);
                  const remaining = Math.max(0, event.totalCapacity - event.totalSold);
                  const lowStock = !tba && remaining > 0 && remaining <= 20;
                  return (
                    <Reveal key={event.id} delayMs={idx * 90}>
                      <article className="group flex flex-col border-b border-[#F6F1F8]/10 pb-8 h-full jashnika-card-hover">
                        <button
                          type="button"
                          onClick={() => onSelectEvent(event)}
                          className="block w-full overflow-hidden border border-[#F6F1F8]/10 mb-5 text-left cursor-pointer"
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
                        <p className="text-xs text-[#B8A9C7] mb-2">
                          <span className="text-[#F3BF48]">
                            {formatCategoryLabel(event.category)}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">
                            {formatEventDisplayShortDate(event)}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>{event.city}</span>
                        </p>
                        <h3 className="font-display text-2xl md:text-[28px] font-medium text-[#F6F1F8] leading-snug mb-2">
                          <button
                            type="button"
                            onClick={() => onSelectEvent(event)}
                            className="text-left hover:text-[#F3BF48] transition-colors cursor-pointer"
                          >
                            {event.title}
                          </button>
                        </h3>
                        <p className="text-sm text-[#B8A9C7] leading-relaxed line-clamp-2 mb-5">
                          {event.summary}
                        </p>
                        <div className="mt-auto flex items-center justify-between gap-4 pt-2">
                          <div className="text-xs text-[#B8A9C7]">
                            <span className="font-mono text-sm text-[#F6F1F8] tabular-nums">
                              {formatEventDisplayPrice(event)}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span
                              className={
                                tba
                                  ? 'text-[#F3BF48]'
                                  : remaining === 0
                                    ? 'text-[#FF6B8B]'
                                    : lowStock
                                      ? 'text-[#F3BF48]'
                                      : ''
                              }
                            >
                              {tba
                                ? 'Waitlist open'
                                : remaining === 0
                                  ? 'Sold Out'
                                  : `${remaining} passes left`}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectEvent(event)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F3BF48] hover:text-[#F8D477] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {tba ? 'Waitlist' : 'View & Book'}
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
      <section id="calendar" className="border-t border-[#F6F1F8]/10 bg-[#1B0C29]">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-14 md:py-20">
          <Reveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="font-mono text-xs text-[#F3BF48] tracking-[0.16em] uppercase mb-2">
                  Full Jaipur Schedule
                </p>
                <h2 className="font-display text-3xl md:text-4xl font-medium text-[#F6F1F8]">
                  Event Calendar
                </h2>
              </div>
              <p className="text-xs text-[#B8A9C7] font-mono tabular-nums">
                Showing {calendarEvents.length} of {events.length} events
              </p>
            </div>

            <div className="divide-y divide-[#F6F1F8]/10 border-y border-[#F6F1F8]/10">
              {calendarEvents.map((event) => {
                const tba = isEventTba(event);
                return (
                  <div
                    key={`cal-${event.id}`}
                    className="py-5 px-2 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-center hover:bg-[#281035]/80 transition-colors"
                  >
                    <div className="md:col-span-2 font-mono text-xs text-[#F3BF48] tabular-nums">
                      {formatEventDisplayShortDate(event)}
                    </div>
                    <div className="md:col-span-4 min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectEvent(event)}
                        className="font-display text-xl text-[#F6F1F8] hover:text-[#F3BF48] transition-colors text-left cursor-pointer"
                      >
                        {event.title}
                      </button>
                      <p className="text-xs text-[#B8A9C7] truncate">
                        {formatCategoryLabel(event.category)} · {formatEventDisplayVenue(event)}
                        {!tba ? ` · Max ${event.totalCapacity} passes` : ''}
                      </p>
                    </div>
                    <div className="md:col-span-2 text-xs text-[#B8A9C7]">{event.city}</div>
                    <div className="md:col-span-2 md:text-right">
                      <span className="font-mono text-sm text-[#F6F1F8] tabular-nums">
                        {formatEventDisplayPrice(event)}
                      </span>
                    </div>
                    <div className="md:col-span-2 md:text-right">
                      <button
                        type="button"
                        onClick={() => onSelectEvent(event)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F6F1F8] hover:text-[#F3BF48] border-b border-[#F6F1F8]/25 hover:border-[#F3BF48] pb-0.5 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {tba ? 'Waitlist / Info' : 'View & Book'}
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Reveal>
        </div>
      </section>

      {/* Commercial Partnerships CTA Band */}
      <section className="max-w-[1440px] mx-auto px-5 md:px-10 pt-16 md:pt-24">
        <Reveal>
          <div className="border border-[#E00087]/40 bg-[#281035] p-8 sm:p-12 lg:p-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative overflow-hidden">
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse 55% 80% at 100% 50%, rgba(224,0,135,0.22), rgba(142,36,219,0.12) 45%, transparent 72%)',
              }}
            />
            <div className="lg:col-span-8 relative">
              <p className="font-mono text-xs text-[#F3BF48] tracking-[0.18em] uppercase mb-3 flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Collaborate With {BRAND_NAME}
              </p>
              <h2 className="font-display text-3xl md:text-5xl font-medium text-[#F6F1F8] leading-[1.08] mb-4">
                Partner With Us — Sponsors, Stalls &amp; Artists
              </h2>
              <p className="text-sm md:text-[15px] text-[#B8A9C7] leading-[1.75] max-w-2xl">
                Interested in brand sponsorship, food or craft stalls, DJ/artist line-ups,
                tourism/corporate groups, or press accreditation for our upcoming Jaipur editions?
                Send your proposal straight to our leadership desk.
              </p>
            </div>
            <div className="lg:col-span-4 flex lg:justify-end relative">
              <button
                type="button"
                onClick={() => (onOpenPartners ? onOpenPartners() : scrollToSection('venue-query'))}
                className="jashnika-btn-magenta inline-flex items-center gap-2 bg-[#E00087] hover:bg-[#F51D9E] text-white px-8 py-4 text-xs uppercase tracking-[0.12em] font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Handshake className="w-4 h-4" aria-hidden="true" />
                Open Partner Enquiries
              </button>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Jaipur Interactive Map & Customer Query Desk */}
      <section id="venue-query" className="max-w-[1440px] mx-auto px-5 md:px-10 py-16 md:py-24 border-b border-[#F6F1F8]/10 space-y-16">
        <Reveal>
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-[#F3BF48] tracking-[0.18em] uppercase mb-2">
                  City Hub · {DEFAULT_CITY}
                </p>
                <h2 className="font-display text-3xl md:text-5xl font-medium text-[#F6F1F8]">
                  Based in Jaipur, Rajasthan
                </h2>
              </div>
              <p className="text-sm text-[#B8A9C7] max-w-md">
                Explore our Jaipur service area below. Exact Kite Festival 2027 venue &amp; gate pin
                will be published here once confirmed.
              </p>
            </div>
            <Suspense
              fallback={
                <div className="h-[420px] border border-[#F6F1F8]/12 bg-[#281035] flex items-center justify-center">
                  <p className="font-mono text-xs text-[#B8A9C7] tracking-[0.12em]">
                    Loading Jaipur Map…
                  </p>
                </div>
              }
            >
              <JaipurVenueMap />
            </Suspense>
          </div>
        </Reveal>

        <Reveal delayMs={80}>
          <QuerySection onSubmitQuery={onSubmitQuery} onOpenPartners={onOpenPartners} />
        </Reveal>
      </section>

      {/* Standards & Leadership Spotlight */}
      <section className="max-w-[1440px] mx-auto px-5 md:px-10 py-16 md:py-24">
        <Reveal>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-16 md:pb-20 mb-16 md:mb-20 border-b border-[#F6F1F8]/10">
            {HOUSE_STANDARDS.map((item) => (
              <div key={item.index} className="border-l border-[#F3BF48]/35 pl-6">
                <p className="font-mono text-xs text-[#F3BF48] tracking-[0.14em] mb-2">
                  {item.index}
                </p>
                <h3 className="font-display text-2xl text-[#F6F1F8] mb-2">{item.title}</h3>
                <p className="text-sm text-[#B8A9C7] leading-[1.72]">{item.copy}</p>
              </div>
            ))}
          </div>
        </Reveal>

        <Reveal delayMs={80}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 border border-[#F6F1F8]/10 overflow-hidden">
              <ArtworkFrame
                artworkKey="sangeet"
                title={`${BRAND_NAME} Production Standard`}
                className="aspect-[16/9] w-full"
              />
            </div>
            <div className="lg:col-span-5">
              <p className="font-mono text-xs text-[#F3BF48] tracking-[0.16em] uppercase mb-4">
                Founder: {FOUNDER_NAME} · CEO: {CEO_NAME}
              </p>
              <blockquote className="font-display italic text-2xl md:text-3xl text-[#F6F1F8] leading-snug mb-6 border-y border-[#F6F1F8]/10 py-6">
                “From the first welcoming lantern to the final song of the night, every guest in
                Jaipur deserves a celebration that feels effortless.”
              </blockquote>
              <p className="text-sm text-[#B8A9C7] leading-[1.75] mb-7 max-w-[46ch]">
                Manage events, scan guest QR passes live, handle refunds, and reply to incoming
                customer &amp; partner enquiries directly inside the {BRAND_NAME} Organizer Console.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenOrganizer}
                  className="inline-flex items-center gap-2 border border-[#F3BF48]/60 text-[#F3BF48] px-5 py-3 text-xs uppercase tracking-[0.1em] font-semibold hover:bg-[#F3BF48] hover:text-[#14091E] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Open Organizer Console
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                {onOpenScanner && (
                  <button
                    type="button"
                    onClick={onOpenScanner}
                    className="inline-flex items-center gap-2 bg-[#E00087] hover:bg-[#F51D9E] text-white px-5 py-3 text-xs uppercase tracking-[0.1em] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                    Scan QR Pass
                  </button>
                )}
                {onOpenTickets && (
                  <button
                    type="button"
                    onClick={onOpenTickets}
                    className="inline-flex items-center gap-2 border border-[#F6F1F8]/25 text-[#F6F1F8] px-5 py-3 text-xs uppercase tracking-[0.1em] font-medium hover:border-[#F3BF48] hover:text-[#F3BF48] transition-colors whitespace-nowrap cursor-pointer"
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
