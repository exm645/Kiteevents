import { useMemo } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { ArtworkFrame } from './ArtworkFrame';
import {
  extractUniqueCities,
  filterAndSortEvents,
  formatCategoryLabel,
  formatEventDate,
  formatINR,
  formatShortDate,
} from '../lib/domain';
import type { EventCategory, EventFilters, EventRecord } from '../types';

interface ProgramViewProps {
  events: EventRecord[];
  loading: boolean;
  isPreviewCatalog: boolean;
  filters: EventFilters;
  onFiltersChange: (next: EventFilters) => void;
  onSelectEvent: (event: EventRecord) => void;
  onOpenOrganizer: () => void;
}

const CATEGORY_TABS: { value: 'all' | EventCategory; label: string }[] = [
  { value: 'all', label: 'All Programs' },
  { value: 'concert', label: 'Concerts' },
  { value: 'gala', label: 'Galas' },
  { value: 'cultural', label: 'Cultural' },
];

export function ProgramView({
  events,
  loading,
  isPreviewCatalog,
  filters,
  onFiltersChange,
  onSelectEvent,
  onOpenOrganizer,
}: ProgramViewProps) {
  const cities = useMemo(() => extractUniqueCities(events), [events]);
  const filteredEvents = useMemo(() => filterAndSortEvents(events, filters), [events, filters]);
  const flagship = useMemo(() => events.find((e) => e.featured) ?? events[0] ?? null, [events]);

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

  return (
    <div>
      {/* Marquee Hero Split */}
      <section className="max-w-[1440px] mx-auto px-5 md:px-10 pt-8 md:pt-12 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between py-2 lg:py-6">
            <div>
              <p className="font-mono text-[11px] sm:text-xs tracking-[0.12em] sm:tracking-[0.18em] text-[#D4AF6A] mb-5">
                Season 2027 · Concerts, Galas &amp; Culture
              </p>
              <h1 className="font-display text-[clamp(2.5rem,4.6vw,4.25rem)] font-medium leading-[1.06] tracking-[-0.01em] text-[#F4EFE6] mb-6">
                Evenings Worth Remembering
              </h1>
              <p className="text-[15px] md:text-base text-[#A39E93] leading-[1.7] max-w-[46ch] mb-8">
                A curated house for symphony concerts, philanthropic black-tie galas, and
                intimate cultural showcases across India’s landmark halls. Reserve seats
                directly and carry your digital pass anywhere.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
              {flagship && (
                <button
                  type="button"
                  onClick={() => onSelectEvent(flagship)}
                  className="bg-[#D4AF6A] text-[#0B0B0D] px-7 py-3 min-h-[44px] text-sm font-semibold tracking-[0.03em] hover:bg-[#E2C48A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Reserve Flagship Seats
                </button>
              )}
              <button
                type="button"
                onClick={() => scrollToSection('program-grid')}
                className="inline-flex items-center gap-2 min-h-[44px] text-sm text-[#F4EFE6] border-b border-[#F4EFE6]/30 hover:border-[#D4AF6A] hover:text-[#D4AF6A] pb-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Season
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 min-h-[300px] sm:min-h-[380px] lg:min-h-[470px]">
            {flagship ? (
              <button
                type="button"
                onClick={() => onSelectEvent(flagship)}
                className="group relative block w-full h-full text-left overflow-hidden cursor-pointer focus-visible:outline-[#D4AF6A]"
                aria-label={`View featured event ${flagship.title}`}
              >
                <ArtworkFrame
                  artworkKey={flagship.artworkKey}
                  title={flagship.title}
                  subtitle={flagship.subtitle}
                  priority
                  className="w-full h-full min-h-[300px] sm:min-h-[380px] lg:min-h-[470px]"
                  imgClassName="group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D]/95 via-[#0B0B0D]/55 to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-6 md:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.12em] mb-1.5">
                      Featured · {formatEventDate(flagship.startAt)} · {flagship.city}
                    </p>
                    <p className="font-display text-2xl md:text-3xl text-[#F4EFE6] leading-tight">
                      {flagship.title}
                    </p>
                    <p className="text-xs text-[#D5CFC3] mt-1 truncate">{flagship.venue}</p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <p className="text-xs text-[#A39E93]">Seats from</p>
                    <p className="font-mono text-lg text-[#F4EFE6] tabular-nums">
                      {formatINR(flagship.minPrice)}
                    </p>
                  </div>
                </div>
              </button>
            ) : (
              <div className="w-full h-full min-h-[340px] bg-[#121216] animate-pulse" />
            )}
          </div>
        </div>
      </section>

      {/* Operational Utility Ribbon */}
      <div className="border-y border-[#F4EFE6]/10 bg-[#0E0E12]">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-[#A39E93]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-mono text-[#F4EFE6] tabular-nums">
              {events.length} Curated {events.length === 1 ? 'Evening' : 'Evenings'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{cities.length > 0 ? cities.join(', ') : 'Mumbai, New Delhi, Bengaluru'}</span>
            <span aria-hidden="true">·</span>
            <span>Instant digital QR passes</span>
          </div>
          {isPreviewCatalog ? (
            <button
              type="button"
              onClick={onOpenOrganizer}
              className="text-[#D4AF6A] hover:text-[#E2C48A] underline underline-offset-4 transition-colors cursor-pointer"
            >
              Season preview · Publish to cloud in Organizer Console
            </button>
          ) : (
            <span className="font-mono text-[#7FB08E]">Live cloud box office</span>
          )}
        </div>
      </div>

      {/* Filter Toolbar & 3-Tier Editorial Grid */}
      <section id="program-grid" className="max-w-[1440px] mx-auto px-5 md:px-10 py-14 md:py-20">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#F4EFE6]/10 mb-10">
          <div>
            <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.14em] mb-2">
              Season Catalogue
            </p>
            <h2 className="font-display text-3xl md:text-4xl font-medium text-[#F4EFE6]">
              Curated Program
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-wrap">
            {/* Segmented category filter */}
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
                    className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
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
                  placeholder="Search events or venues"
                  aria-label="Search events or venues"
                  className="bg-[#121216] border border-[#F4EFE6]/15 pl-8 pr-3 py-2 text-xs text-[#F4EFE6] placeholder:text-[#6E6A61] w-full focus:border-[#D4AF6A] transition-colors"
                />
              </div>

              <select
                value={filters.city}
                onChange={(e) => onFiltersChange({ ...filters, city: e.target.value })}
                aria-label="Filter by city"
                className="flex-1 sm:flex-none min-w-0 bg-[#121216] border border-[#F4EFE6]/15 px-3 py-2 text-xs text-[#F4EFE6] focus:border-[#D4AF6A] transition-colors cursor-pointer"
              >
                <option value="all">All Cities</option>
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>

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
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="bg-[#121216] h-80 animate-pulse border border-[#F4EFE6]/5" />
            ))}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="py-16 text-center border border-[#F4EFE6]/10 bg-[#121216]">
            <h3 className="font-display text-2xl text-[#F4EFE6] mb-2">
              No evenings match these filters
            </h3>
            <p className="text-sm text-[#A39E93] mb-6">
              Try clearing your search term or selecting another city and category.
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
              <article className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch border-b border-[#F4EFE6]/10 pb-14">
                <button
                  type="button"
                  onClick={() => onSelectEvent(leadEvent)}
                  className="lg:col-span-7 group overflow-hidden text-left cursor-pointer"
                  aria-label={`Open ${leadEvent.title}`}
                >
                  <ArtworkFrame
                    artworkKey={leadEvent.artworkKey}
                    title={leadEvent.title}
                    subtitle={leadEvent.subtitle}
                    className="aspect-[16/10] lg:h-full w-full"
                    imgClassName="group-hover:scale-[1.03]"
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
                    <h3 className="font-display text-3xl md:text-[40px] font-medium leading-[1.1] text-[#F4EFE6] mb-3">
                      <button
                        type="button"
                        onClick={() => onSelectEvent(leadEvent)}
                        className="text-left hover:text-[#D4AF6A] transition-colors cursor-pointer"
                      >
                        {leadEvent.title}
                      </button>
                    </h3>
                    <p className="text-sm text-[#D5CFC3] mb-5">{leadEvent.subtitle}</p>
                    <p className="text-sm text-[#A39E93] leading-[1.7] max-w-prose mb-6">
                      {leadEvent.summary}
                    </p>

                    <dl className="grid grid-cols-2 gap-4 pt-5 border-t border-[#F4EFE6]/10 text-xs">
                      <div>
                        <dt className="text-[#6E6A61] mb-0.5">Doors &amp; Runtime</dt>
                        <dd className="text-[#D5CFC3] tabular-nums">
                          {leadEvent.doorsAt || '6:30 PM'} · {leadEvent.durationLabel || '2 hours'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#6E6A61] mb-0.5">Dress Code</dt>
                        <dd className="text-[#D5CFC3]">{leadEvent.dressCode || 'Evening smart'}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="pt-6 mt-6 border-t border-[#F4EFE6]/10 flex items-end justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#6E6A61] mb-1">{leadEvent.venue}</p>
                      <p className="font-mono text-lg text-[#F4EFE6] tabular-nums">
                        From {formatINR(leadEvent.minPrice)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectEvent(leadEvent)}
                      className="inline-flex items-center gap-2 bg-[#D4AF6A] text-[#0B0B0D] px-5 py-2.5 text-xs font-semibold hover:bg-[#E2C48A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Select Seats
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            )}

            {/* Tier 2: Secondary Featured Grid */}
            {secondaryEvents.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-12">
                {secondaryEvents.map((event) => {
                  const remaining = Math.max(0, event.totalCapacity - event.totalSold);
                  const lowStock = remaining > 0 && remaining <= 12;
                  return (
                    <article
                      key={event.id}
                      className="group flex flex-col border-b border-[#F4EFE6]/10 pb-8"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectEvent(event)}
                        className="block w-full overflow-hidden mb-5 text-left cursor-pointer"
                        aria-label={`Open ${event.title}`}
                      >
                        <ArtworkFrame
                          artworkKey={event.artworkKey}
                          title={event.title}
                          subtitle={event.subtitle}
                          className="aspect-[4/3] w-full"
                          imgClassName="group-hover:scale-[1.03]"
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
                          <span className="font-mono text-sm text-[#F4EFE6] tabular-nums">
                            {formatINR(event.minPrice)}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className={remaining === 0 ? 'text-[#D16B6B]' : lowStock ? 'text-[#D9A441]' : ''}>
                            {remaining === 0
                              ? 'Sold Out'
                              : `${remaining} seats left`}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectEvent(event)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4AF6A] hover:text-[#E2C48A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Reserve
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Tier 3: Upcoming Calendar Index */}
      <section
        id="calendar"
        className="border-t border-[#F4EFE6]/10 bg-[#0E0E12]"
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-14 md:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.14em] mb-2">
                Full Schedule
              </p>
              <h2 className="font-display text-3xl md:text-4xl font-medium text-[#F4EFE6]">
                Upcoming Calendar
              </h2>
            </div>
            <p className="text-xs text-[#A39E93] font-mono tabular-nums">
              Showing {calendarEvents.length} of {events.length} evenings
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
                    {formatCategoryLabel(event.category)} · {event.venue}
                  </p>
                </div>
                <div className="md:col-span-2 text-xs text-[#A39E93]">{event.city}</div>
                <div className="md:col-span-2 font-mono text-sm text-[#F4EFE6] md:text-right tabular-nums">
                  {formatINR(event.minPrice)}
                </div>
                <div className="md:col-span-2 md:text-right">
                  <button
                    type="button"
                    onClick={() => onSelectEvent(event)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F4EFE6] hover:text-[#D4AF6A] border-b border-[#F4EFE6]/25 hover:border-[#D4AF6A] pb-0.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    View Details
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architectural Rest Section */}
      <section className="max-w-[1440px] mx-auto px-5 md:px-10 py-16 md:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7">
            <ArtworkFrame
              artworkKey="atrium"
              title="The Vespera Pavilion Standard"
              className="aspect-[16/9] w-full"
            />
          </div>
          <div className="lg:col-span-5">
            <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.14em] mb-4">
              For Houses &amp; Curators
            </p>
            <blockquote className="font-display italic text-2xl md:text-3xl text-[#F4EFE6] leading-snug mb-6 border-y border-[#F4EFE6]/10 py-6">
              “A great hall remembers the silence before the first note as deeply as the
              applause after the last.”
            </blockquote>
            <p className="text-sm text-[#A39E93] leading-[1.7] mb-7 max-w-[46ch]">
              Presenting your own concert, philanthropic dinner, or cultural showcase? Use the
              Vespera Organizer Console to configure tiered seating, monitor live sales, and
              check guests in by QR pass code.
            </p>
            <button
              type="button"
              onClick={onOpenOrganizer}
              className="inline-flex items-center gap-2 border border-[#D4AF6A]/60 text-[#D4AF6A] px-6 py-2.5 text-xs font-semibold tracking-[0.04em] hover:bg-[#D4AF6A] hover:text-[#0B0B0D] transition-colors whitespace-nowrap cursor-pointer"
            >
              Open Organizer Console
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
