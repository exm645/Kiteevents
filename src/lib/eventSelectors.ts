import {
  DEFAULT_CITY,
  formatCategoryLabel,
  formatEventDisplayShortDate,
  isEventEnded,
  isEventTba,
} from './domain';
import type { EventCategory, EventRecord } from '../types';

export interface DynamicCategoryTab {
  value: 'all' | EventCategory;
  label: string;
  count: number;
}

const CATEGORY_PLURAL_LABELS: Record<EventCategory, string> = {
  festival: 'Festivals',
  wedding: 'Weddings',
  birthday: 'Birthdays',
  farewell: 'Farewells',
  friends: 'Friends Parties',
  concert: 'Concerts',
  gala: 'Galas',
  cultural: 'Cultural',
};

function toTimestampMs(iso: string): number {
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? Number.MAX_SAFE_INTEGER : ms;
}

function toUpdatedMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'string' || typeof value === 'number') {
    const ms = new Date(value).getTime();
    return Number.isNaN(ms) ? 0 : ms;
  }
  if (typeof value === 'object' && value !== null) {
    const maybeTs = value as { toMillis?: () => number; seconds?: number };
    if (typeof maybeTs.toMillis === 'function') return maybeTs.toMillis();
    if (typeof maybeTs.seconds === 'number') return maybeTs.seconds * 1000;
  }
  return 0;
}

/**
 * Selects the hero spotlight event dynamically from live published events.
 * Priority:
 * 1) Non-ended featured event (soonest first)
 * 2) Non-ended upcoming event (soonest first)
 * 3) Most recently updated/created published event
 * 4) null (triggers evergreen Brand Hero)
 */
export function pickSpotlightEvent(events: EventRecord[], nowMs = Date.now()): EventRecord | null {
  if (events.length === 0) return null;

  const active = events.filter((e) => !isEventEnded(e, nowMs));
  const featuredActive = active
    .filter((e) => e.featured)
    .sort((a, b) => toTimestampMs(a.startAt) - toTimestampMs(b.startAt));
  if (featuredActive.length > 0) return featuredActive[0];

  const upcomingSorted = [...active].sort(
    (a, b) => toTimestampMs(a.startAt) - toTimestampMs(b.startAt)
  );
  if (upcomingSorted.length > 0) return upcomingSorted[0];

  const byRecency = [...events].sort((a, b) => {
    const diff =
      Math.max(toUpdatedMs(b.updatedAt), toUpdatedMs(b.createdAt)) -
      Math.max(toUpdatedMs(a.updatedAt), toUpdatedMs(a.createdAt));
    if (diff !== 0) return diff;
    return toTimestampMs(b.startAt) - toTimestampMs(a.startAt);
  });
  return byRecency[0] ?? null;
}

/**
 * Derives a compact season eyebrow label from live event years,
 * falling back cleanly to the base city when no dated events exist.
 */
export function getDynamicSeasonLabel(events: EventRecord[]): string {
  const years = new Set<number>();
  for (const event of events) {
    if (isEventTba(event)) continue;
    const d = new Date(event.startAt);
    if (!Number.isNaN(d.getTime())) {
      years.add(d.getUTCFullYear());
    }
  }
  const sorted = Array.from(years).sort((a, b) => a - b);
  if (sorted.length === 1) return `${DEFAULT_CITY} · Season ${sorted[0]}`;
  if (sorted.length > 1) return `${DEFAULT_CITY} · ${sorted[0]}–${sorted[sorted.length - 1]}`;
  return DEFAULT_CITY;
}

/**
 * Derives filter category tabs solely from active live events so no dead/empty tabs appear.
 */
export function deriveCategoryTabs(events: EventRecord[]): DynamicCategoryTab[] {
  const counts = new Map<EventCategory, number>();
  for (const event of events) {
    counts.set(event.category, (counts.get(event.category) ?? 0) + 1);
  }
  const dynamicTabs: DynamicCategoryTab[] = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([category, count]) => ({
      value: category,
      label: CATEGORY_PLURAL_LABELS[category] ?? formatCategoryLabel(category),
      count,
    }));

  return [{ value: 'all', label: 'All Events', count: events.length }, ...dynamicTabs];
}

/**
 * Selects up to `limit` live events for the highlights strip (excluding an optional spotlight id).
 */
export function pickDynamicHighlights(
  events: EventRecord[],
  excludeId?: string | null,
  limit = 3,
  nowMs = Date.now()
): EventRecord[] {
  const pool = excludeId ? events.filter((e) => e.id !== excludeId) : [...events];
  return pool
    .sort((a, b) => {
      const aEnded = isEventEnded(a, nowMs) ? 1 : 0;
      const bEnded = isEventEnded(b, nowMs) ? 1 : 0;
      if (aEnded !== bEnded) return aEnded - bEnded;
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return toTimestampMs(a.startAt) - toTimestampMs(b.startAt);
    })
    .slice(0, limit);
}

/**
 * Picks related upcoming events for the bottom of an event detail page.
 */
export function pickRelatedEvents(
  events: EventRecord[],
  currentEventId: string,
  currentCategory: EventCategory,
  limit = 3,
  nowMs = Date.now()
): EventRecord[] {
  return events
    .filter((e) => e.id !== currentEventId)
    .sort((a, b) => {
      const aEnded = isEventEnded(a, nowMs) ? 1 : 0;
      const bEnded = isEventEnded(b, nowMs) ? 1 : 0;
      if (aEnded !== bEnded) return aEnded - bEnded;
      const aSameCat = a.category === currentCategory ? 0 : 1;
      const bSameCat = b.category === currentCategory ? 0 : 1;
      if (aSameCat !== bSameCat) return aSameCat - bSameCat;
      return toTimestampMs(a.startAt) - toTimestampMs(b.startAt);
    })
    .slice(0, limit);
}

/**
 * Generates dynamic event-related dropdown options for Query and Partner forms.
 */
export function buildEnquiryEventOptions(events: EventRecord[]): string[] {
  const dynamicOptions = events.slice(0, 8).map((ev) => {
    const tag = isEventTba(ev) ? 'TBA' : formatEventDisplayShortDate(ev);
    return `${ev.title} (${tag})`;
  });

  return [
    ...dynamicOptions,
    'Custom Event / Private Celebration',
    'Corporate / Group Collaboration',
    'Pass, Booking or Refund Support',
    'General Enquiry',
  ];
}

export function buildPartnerEventOptions(events: EventRecord[]): string[] {
  const dynamicOptions = events.slice(0, 8).map((ev) => {
    const tag = isEventTba(ev) ? 'Details TBA' : formatEventDisplayShortDate(ev);
    return `${ev.title} (${tag})`;
  });

  return [
    ...dynamicOptions,
    'Multiple / Upcoming Editions',
    'Private / Corporate Collaboration',
  ];
}
