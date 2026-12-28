import { ArrowRight } from 'lucide-react';
import { ArtworkFrame } from '../ArtworkFrame';
import { resolveEventCoverUrl } from '../../lib/artwork';
import { AtelierButton } from './AtelierButton';
import { StatusBadge } from './StatusBadge';
import {
  formatCategoryLabel,
  formatEventDisplayDate,
  formatEventDisplayPrice,
  formatEventDisplayShortDate,
  formatEventDisplayVenue,
  isEventTba,
} from '../../lib/domain';
import type { EventRecord } from '../../types';

export type EventCardVariant = 'lead' | 'grid' | 'row';

interface EventCardProps {
  event: EventRecord;
  variant?: EventCardVariant;
  onSelect: (event: EventRecord) => void;
  eyebrowOverride?: string;
}

export function EventCard({
  event,
  variant = 'grid',
  onSelect,
  eyebrowOverride,
}: EventCardProps) {
  const tba = isEventTba(event);
  const remaining = Math.max(0, event.totalCapacity - event.totalSold);
  const lowStock = !tba && remaining > 0 && remaining <= 20;

  if (variant === 'row') {
    return (
      <div className="py-5 px-5 sm:px-7 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-center hover:bg-white/[0.03] transition-colors">
        <div className="md:col-span-2 font-mono text-xs text-[#E9B95C] tabular-nums">
          {formatEventDisplayShortDate(event)}
        </div>
        <div className="md:col-span-4 min-w-0">
          <button
            type="button"
            onClick={() => onSelect(event)}
            className="font-display text-xl text-[#FAF5EE] hover:text-[#E9B95C] transition-colors text-left cursor-pointer"
          >
            {event.title}
          </button>
          <p className="text-xs text-[#B8ADA0] truncate">
            {formatCategoryLabel(event.category)} · {formatEventDisplayVenue(event)}
            {!tba ? ` · Max ${event.totalCapacity} passes` : ''}
          </p>
        </div>
        <div className="md:col-span-2 text-xs text-[#B8ADA0]">{event.city}</div>
        <div className="md:col-span-2 md:text-right">
          <span className="font-mono text-sm text-[#FAF5EE] tabular-nums">
            {formatEventDisplayPrice(event)}
          </span>
        </div>
        <div className="md:col-span-2 md:text-right">
          <button
            type="button"
            onClick={() => onSelect(event)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#FAF5EE]/18 hover:border-[#E9B95C] px-3.5 py-1.5 text-xs font-medium text-[#FAF5EE] hover:text-[#E9B95C] transition-all whitespace-nowrap cursor-pointer"
          >
            {tba ? 'Waitlist / Info' : 'View & Book'}
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  if (variant === 'lead') {
    return (
      <article className="atelier-card rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <button
          type="button"
          onClick={() => onSelect(event)}
          className="lg:col-span-7 group relative overflow-hidden text-left cursor-pointer"
          aria-label={`Open ${event.title}`}
        >
          <ArtworkFrame
            artworkKey={event.artworkKey}
            srcOverride={resolveEventCoverUrl(event)}
            title={event.title}
            subtitle={event.subtitle}
            className="aspect-[16/10] lg:h-full w-full"
            imgClassName="group-hover:scale-[1.05] duration-700"
          />
          <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2 pointer-events-none">
            <StatusBadge tone="gold">
              {eyebrowOverride || (tba ? 'Details TBA' : event.featured ? 'Featured' : 'Upcoming')}
            </StatusBadge>
            <StatusBadge tone="neutral">{formatCategoryLabel(event.category)}</StatusBadge>
          </div>
        </button>
        <div className="lg:col-span-5 flex flex-col justify-between p-6 sm:p-8 lg:p-10">
          <div>
            <p className="text-xs text-[#B8ADA0] tabular-nums mb-4">
              <span className="text-[#E9B95C] font-medium">
                {formatCategoryLabel(event.category)}
              </span>
              <span aria-hidden="true"> · </span>
              <span>{formatEventDisplayDate(event)}</span>
              <span aria-hidden="true"> · </span>
              <span>{event.city}</span>
            </p>
            <h3 className="font-display text-3xl md:text-[40px] font-medium leading-[1.08] text-[#FAF5EE] mb-3">
              <button
                type="button"
                onClick={() => onSelect(event)}
                className="text-left hover:text-[#E9B95C] transition-colors cursor-pointer"
              >
                {event.title}
              </button>
            </h3>
            {event.subtitle && (
              <p className="text-sm text-[#EAE2D8] mb-5">{event.subtitle}</p>
            )}
            <p className="text-sm text-[#B8ADA0] leading-[1.78] max-w-prose mb-6 line-clamp-4">
              {event.summary}
            </p>

            <dl className="grid grid-cols-2 gap-4 pt-5 border-t border-[#FAF5EE]/10 text-xs">
              <div>
                <dt className="text-[#8B7E70] mb-0.5">Organizer</dt>
                <dd className="text-[#EAE2D8]">{event.organizerName}</dd>
              </div>
              <div>
                <dt className="text-[#8B7E70] mb-0.5">Dress Code</dt>
                <dd className="text-[#EAE2D8]">{event.dressCode || 'Festive attire'}</dd>
              </div>
            </dl>
          </div>

          <div className="pt-6 mt-6 border-t border-[#FAF5EE]/10 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-[#8B7E70] mb-1 truncate">
                {formatEventDisplayVenue(event)}
              </p>
              <p className="font-mono text-lg text-[#FAF5EE] tabular-nums">
                {formatEventDisplayPrice(event)}
              </p>
            </div>
            <AtelierButton variant="primary" size="md" onClick={() => onSelect(event)}>
              {tba ? 'Join Waitlist' : 'View & Book'}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </AtelierButton>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="atelier-card group rounded-3xl overflow-hidden flex flex-col h-full">
      <button
        type="button"
        onClick={() => onSelect(event)}
        className="relative block w-full overflow-hidden text-left cursor-pointer"
        aria-label={`Open ${event.title}`}
      >
        <ArtworkFrame
          artworkKey={event.artworkKey}
          srcOverride={resolveEventCoverUrl(event)}
          title={event.title}
          subtitle={event.subtitle}
          className="aspect-[4/3] w-full"
          imgClassName="group-hover:scale-[1.06] duration-700"
        />
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2 pointer-events-none">
          <StatusBadge tone={tba ? 'gold' : event.featured ? 'rose' : 'neutral'}>
            {eyebrowOverride || (tba ? 'TBA' : event.featured ? 'Featured' : formatCategoryLabel(event.category))}
          </StatusBadge>
          {event.featured && !eyebrowOverride && (
            <StatusBadge tone="neutral">{formatCategoryLabel(event.category)}</StatusBadge>
          )}
        </div>
      </button>
      <div className="p-6 sm:p-7 flex flex-col flex-1">
        <p className="text-xs text-[#B8ADA0] mb-2">
          <span className="text-[#E9B95C]">{formatCategoryLabel(event.category)}</span>
          <span aria-hidden="true"> · </span>
          <span className="font-mono tabular-nums">{formatEventDisplayShortDate(event)}</span>
          <span aria-hidden="true"> · </span>
          <span>{event.city}</span>
        </p>
        <h3 className="font-display text-2xl md:text-[26px] font-medium text-[#FAF5EE] leading-snug mb-2">
          <button
            type="button"
            onClick={() => onSelect(event)}
            className="text-left hover:text-[#E9B95C] transition-colors cursor-pointer"
          >
            {event.title}
          </button>
        </h3>
        <p className="text-sm text-[#B8ADA0] leading-relaxed line-clamp-2 mb-6">
          {event.summary}
        </p>
        <div className="mt-auto flex items-center justify-between gap-4 pt-4 border-t border-[#FAF5EE]/8">
          <div className="text-xs text-[#B8ADA0]">
            <span className="font-mono text-sm text-[#FAF5EE] tabular-nums">
              {formatEventDisplayPrice(event)}
            </span>
            <span aria-hidden="true"> · </span>
            <span
              className={
                tba
                  ? 'text-[#E9B95C]'
                  : remaining === 0
                    ? 'text-[#F26D7D]'
                    : lowStock
                      ? 'text-[#E9B95C]'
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
            onClick={() => onSelect(event)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E9B95C] hover:text-[#F4CB78] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {tba ? 'Waitlist' : 'View & Book'}
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
