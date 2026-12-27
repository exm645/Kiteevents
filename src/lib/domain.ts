import type {
  BookingRecord,
  EventCategory,
  EventDraftInput,
  EventFilters,
  EventRecord,
  PricingBreakdown,
  QueryDraftInput,
  TicketTier,
} from '../types';

export const BLUEPRINT_LIMITS = {
  TITLE_MIN: 3,
  TITLE_MAX: 120,
  SUBTITLE_MAX: 200,
  ORGANIZER_NAME_MAX: 120,
  CITY_MIN: 2,
  CITY_MAX: 60,
  VENUE_MIN: 2,
  VENUE_MAX: 120,
  DRESS_CODE_MAX: 80,
  SUMMARY_MIN: 10,
  SUMMARY_MAX: 1200,
  PROGRAM_NOTES_MAX: 2400,
  HIGHLIGHT_MAX: 140,
  HIGHLIGHTS_COUNT_MAX: 8,
  TIER_NAME_MIN: 2,
  TIER_NAME_MAX: 60,
  TIER_DESC_MAX: 240,
  MAX_TIERS: 4,
  MIN_TIERS: 1,
  ATTENDEE_NAME_MIN: 2,
  ATTENDEE_NAME_MAX: 100,
  EMAIL_MAX: 160,
  MAX_ORDER_CEILING: 10,
  MAX_PRICE: 10000000,
  MAX_CAPACITY: 100000,
} as const;

export const DEFAULT_ORGANIZER_NAME = 'Narendra Singh Kajla';
export const DEFAULT_CITY = 'Lalkothi, Jaipur';
export const BRAND_NAME = 'JASHNIKA EVENTS';
export const BRAND_TAGLINE = 'The premium event managing service';

export const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const BOOKING_CODE_REGEX = /^(VSP|JSK)-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

/**
 * Computes exact integer INR booking breakdown matching Firestore security rules:
 * serviceFee = round(subtotal * 4 / 100)
 * taxAmount = round((subtotal + serviceFee) * 18 / 100)
 */
export function calculatePricing(unitPrice: number, quantity: number): PricingBreakdown {
  const safePrice = Math.max(0, Math.round(unitPrice));
  const safeQty = Math.max(0, Math.round(quantity));
  const subtotal = safePrice * safeQty;
  const serviceFee = Math.round((subtotal * 4) / 100);
  const taxAmount = Math.round(((subtotal + serviceFee) * 18) / 100);
  const totalAmount = subtotal + serviceFee + taxAmount;
  return { quantity: safeQty, unitPrice: safePrice, subtotal, serviceFee, taxAmount, totalAmount };
}

export function formatINR(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(rounded);
}

export function formatEventDate(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(d);
}

export function formatShortDate(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(d);
}

export function formatEventTime(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(d);
}

export function formatCategoryLabel(category: EventCategory): string {
  switch (category) {
    case 'festival':
      return 'Kite Festival';
    case 'wedding':
      return 'Wedding';
    case 'birthday':
      return 'Birthday';
    case 'farewell':
      return 'Farewell Party';
    case 'friends':
      return 'Friends Party';
    case 'concert':
      return 'Concert';
    case 'gala':
      return 'Gala';
    case 'cultural':
      return 'Cultural Showcase';
  }
}

export function formatRefundLabel(booking: BookingRecord): string {
  if (booking.status !== 'cancelled') return '—';
  if (booking.refundStatus === 'refunded') return 'Refunded';
  if (booking.refundStatus === 'requested') return 'Refund Requested';
  return 'Cancelled';
}

export function extractBookingCodeFromQr(rawValue: string): string {
  const cleaned = rawValue.trim().toUpperCase();
  if (!cleaned) return '';
  const candidate = cleaned.includes('|') ? cleaned.split('|')[0].trim() : cleaned;
  return candidate;
}

export function getTierAvailability(tier: TicketTier): {
  remaining: number;
  maxSelectable: number;
  label: string;
  tone: 'available' | 'low' | 'soldout';
} {
  const remaining = Math.max(0, tier.capacity - tier.soldCount);
  const maxSelectable = Math.min(remaining, tier.maxPerOrder, BLUEPRINT_LIMITS.MAX_ORDER_CEILING);
  if (remaining === 0) {
    return { remaining: 0, maxSelectable: 0, label: 'Sold Out', tone: 'soldout' };
  }
  if (remaining <= 10 || remaining / Math.max(1, tier.capacity) <= 0.15) {
    return { remaining, maxSelectable, label: `${remaining} left`, tone: 'low' };
  }
  return { remaining, maxSelectable, label: `${remaining} available`, tone: 'available' };
}

export function filterAndSortEvents(events: EventRecord[], filters: EventFilters): EventRecord[] {
  const q = (filters.search || '').trim().toLowerCase();
  const filtered = events.filter((ev) => {
    if (!ev) return false;
    if (filters.category !== 'all' && ev.category !== filters.category) return false;
    if (filters.city !== 'all' && (ev.city || '').toLowerCase() !== filters.city.toLowerCase()) return false;
    if (q) {
      const hay = `${ev.title || ''} ${ev.subtitle || ''} ${ev.venue || ''} ${ev.city || ''} ${ev.organizerName || ''} ${ev.category || ''} ${formatCategoryLabel(ev.category)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (filters.sort === 'price_asc') return (a.minPrice || 0) - (b.minPrice || 0);
    if (filters.sort === 'price_desc') return (b.minPrice || 0) - (a.minPrice || 0);
    const ta = new Date(a.startAt).getTime();
    const tb = new Date(b.startAt).getTime();
    return (Number.isNaN(ta) ? 0 : ta) - (Number.isNaN(tb) ? 0 : tb);
  });
  return sorted;
}

export function extractUniqueCities(events: EventRecord[]): string[] {
  const set = new Set<string>();
  for (const ev of events) {
    const city = typeof ev?.city === 'string' ? ev.city.trim() : '';
    if (city) set.add(city);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function generateBookingCode(seed?: number): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let value = '';
  if (typeof seed === 'number') {
    let state = Math.abs(Math.floor(seed)) || 1337;
    for (let i = 0; i < 8; i++) {
      state = (state * 1664525 + 1013904223) >>> 0;
      value += alphabet[state % alphabet.length];
    }
  } else {
    const bytes = new Uint32Array(8);
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < 8; i++) bytes[i] = Math.floor(Math.random() * 0xffffffff);
    }
    for (let i = 0; i < 8; i++) {
      value += alphabet[bytes[i] % alphabet.length];
    }
  }
  return `JSK-${value.slice(0, 4)}-${value.slice(4, 8)}`;
}

export function validateBookingForm(input: {
  attendeeName: string;
  attendeeEmail: string;
  quantity: number;
  tier: TicketTier | null;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = input.attendeeName.trim();
  const email = input.attendeeEmail.trim();

  if (!input.tier) {
    errors.tier = 'Please select a pass tier.';
  } else {
    const avail = getTierAvailability(input.tier);
    if (avail.remaining <= 0) {
      errors.quantity = 'This pass tier is sold out.';
    } else if (!Number.isInteger(input.quantity) || input.quantity < 1) {
      errors.quantity = 'Select at least 1 pass.';
    } else if (input.quantity > avail.maxSelectable) {
      errors.quantity = `Maximum ${avail.maxSelectable} passes available per order for this tier.`;
    }
  }

  if (name.length < BLUEPRINT_LIMITS.ATTENDEE_NAME_MIN) {
    errors.attendeeName = 'Please enter the primary guest name (at least 2 characters).';
  } else if (name.length > BLUEPRINT_LIMITS.ATTENDEE_NAME_MAX) {
    errors.attendeeName = `Guest name must be ${BLUEPRINT_LIMITS.ATTENDEE_NAME_MAX} characters or fewer.`;
  }

  if (!email || email.length > BLUEPRINT_LIMITS.EMAIL_MAX || !EMAIL_REGEX.test(email)) {
    errors.attendeeEmail = 'Please enter a valid email address for your digital pass.';
  }

  return errors;
}

export function validateQueryForm(draft: QueryDraftInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = draft.name.trim();
  const email = draft.email.trim();
  const phone = draft.phone.trim();
  const eventType = draft.eventType.trim();
  const message = draft.message.trim();

  if (name.length < 2 || name.length > 100) {
    errors.name = 'Please enter your name (2–100 characters).';
  }
  if (!email || email.length > 160 || !EMAIL_REGEX.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  const digitCount = phone.replace(/\D/g, '').length;
  if (phone.length < 7 || phone.length > 20 || digitCount < 7) {
    errors.phone = 'Please enter a valid phone or WhatsApp number.';
  }
  if (eventType.length < 2 || eventType.length > 60) {
    errors.eventType = 'Please choose an event category.';
  }
  if (message.length < 10 || message.length > 1500) {
    errors.message = 'Please share a few details about your event or question (at least 10 characters).';
  }
  return errors;
}

export function validateEventDraft(draft: EventDraftInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const title = draft.title.trim();
  if (title.length < BLUEPRINT_LIMITS.TITLE_MIN || title.length > BLUEPRINT_LIMITS.TITLE_MAX) {
    errors.title = `Title must be between ${BLUEPRINT_LIMITS.TITLE_MIN} and ${BLUEPRINT_LIMITS.TITLE_MAX} characters.`;
  }
  if (draft.subtitle.trim().length > BLUEPRINT_LIMITS.SUBTITLE_MAX) {
    errors.subtitle = `Subtitle cannot exceed ${BLUEPRINT_LIMITS.SUBTITLE_MAX} characters.`;
  }
  const org = draft.organizerName.trim();
  if (!org || org.length > BLUEPRINT_LIMITS.ORGANIZER_NAME_MAX) {
    errors.organizerName = 'Organizer name is required.';
  }
  if (draft.city.trim().length < BLUEPRINT_LIMITS.CITY_MIN || draft.city.trim().length > BLUEPRINT_LIMITS.CITY_MAX) {
    errors.city = 'Enter a valid city name.';
  }
  if (draft.venue.trim().length < BLUEPRINT_LIMITS.VENUE_MIN || draft.venue.trim().length > BLUEPRINT_LIMITS.VENUE_MAX) {
    errors.venue = 'Enter a valid venue name.';
  }
  if (!draft.startAt || Number.isNaN(new Date(draft.startAt).getTime())) {
    errors.startAt = 'Choose a valid event date and time.';
  }
  if (draft.summary.trim().length < BLUEPRINT_LIMITS.SUMMARY_MIN || draft.summary.trim().length > BLUEPRINT_LIMITS.SUMMARY_MAX) {
    errors.summary = `Synopsis must be between ${BLUEPRINT_LIMITS.SUMMARY_MIN} and ${BLUEPRINT_LIMITS.SUMMARY_MAX} characters.`;
  }
  if (draft.programNotes.trim().length > BLUEPRINT_LIMITS.PROGRAM_NOTES_MAX) {
    errors.programNotes = `Program notes cannot exceed ${BLUEPRINT_LIMITS.PROGRAM_NOTES_MAX} characters.`;
  }

  const activeTiers = draft.tiers;
  if (activeTiers.length < BLUEPRINT_LIMITS.MIN_TIERS || activeTiers.length > BLUEPRINT_LIMITS.MAX_TIERS) {
    errors.tiers = `Configure between ${BLUEPRINT_LIMITS.MIN_TIERS} and ${BLUEPRINT_LIMITS.MAX_TIERS} pass tiers.`;
  } else {
    activeTiers.forEach((tier, idx) => {
      const price = Number(tier.price);
      const capacity = Number(tier.capacity);
      const maxPerOrder = Number(tier.maxPerOrder);
      const sold = tier.soldCount ?? 0;
      if (tier.name.trim().length < BLUEPRINT_LIMITS.TIER_NAME_MIN || tier.name.trim().length > BLUEPRINT_LIMITS.TIER_NAME_MAX) {
        errors[`tier_${idx}_name`] = `Tier ${idx + 1} name must be 2–60 characters.`;
      }
      if (!Number.isInteger(price) || price < 0 || price > BLUEPRINT_LIMITS.MAX_PRICE) {
        errors[`tier_${idx}_price`] = `Tier ${idx + 1} price must be a whole INR amount.`;
      }
      if (!Number.isInteger(capacity) || capacity < Math.max(1, sold) || capacity > BLUEPRINT_LIMITS.MAX_CAPACITY) {
        errors[`tier_${idx}_capacity`] = sold > 0
          ? `Capacity cannot be less than ${sold} already sold.`
          : `Tier ${idx + 1} capacity must be at least 1.`;
      }
      if (!Number.isInteger(maxPerOrder) || maxPerOrder < 1 || maxPerOrder > BLUEPRINT_LIMITS.MAX_ORDER_CEILING) {
        errors[`tier_${idx}_max`] = 'Max per order must be 1–10.';
      }
    });
  }

  return errors;
}

export function parseHighlights(raw: string): string[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, BLUEPRINT_LIMITS.HIGHLIGHTS_COUNT_MAX)
    .map((line) => line.slice(0, BLUEPRINT_LIMITS.HIGHLIGHT_MAX));
}

export function computeOrganizerMetrics(events: EventRecord[], bookings: BookingRecord[]): {
  totalEvents: number;
  publishedEvents: number;
  ticketsSold: number;
  totalCapacity: number;
  grossRevenue: number;
  checkedInCount: number;
  sellThroughPct: number;
  cancelledCount: number;
  pendingRefunds: number;
  totalRefunded: number;
} {
  const totalEvents = events.length;
  const publishedEvents = events.filter((e) => e.status === 'published').length;
  const totalCapacity = events.reduce((sum, e) => sum + e.totalCapacity, 0);
  const ticketsSold = events.reduce((sum, e) => sum + e.totalSold, 0);
  const activeBookings = bookings.filter((b) => b.status !== 'cancelled');
  const cancelledBookings = bookings.filter((b) => b.status === 'cancelled');
  const grossRevenue = activeBookings.reduce((sum, b) => sum + b.totalAmount, 0);
  const checkedInCount = bookings
    .filter((b) => b.status === 'checked_in')
    .reduce((sum, b) => sum + b.quantity, 0);
  const cancelledCount = cancelledBookings.length;
  const pendingRefunds = cancelledBookings
    .filter((b) => b.refundStatus === 'requested')
    .reduce((sum, b) => sum + (b.refundAmount ?? b.totalAmount), 0);
  const totalRefunded = cancelledBookings
    .filter((b) => b.refundStatus === 'refunded')
    .reduce((sum, b) => sum + (b.refundAmount ?? b.totalAmount), 0);
  const sellThroughPct = totalCapacity > 0 ? Math.round((ticketsSold / totalCapacity) * 100) : 0;

  return {
    totalEvents,
    publishedEvents,
    ticketsSold,
    totalCapacity,
    grossRevenue,
    checkedInCount,
    sellThroughPct,
    cancelledCount,
    pendingRefunds,
    totalRefunded,
  };
}

export function slugifyId(text: string): string {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'event';
}

export function buildGuestCsv(bookings: BookingRecord[]): string {
  const escapeCell = (val: string | number) => {
    const str = String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const header = ['Booking Code', 'Event', 'Guest Name', 'Email', 'Tier', 'Qty', 'Total (INR)', 'Status', 'Refund Status'];
  const rows = bookings.map((b) => [
    escapeCell(b.bookingCode),
    escapeCell(b.eventTitle),
    escapeCell(b.attendeeName),
    escapeCell(b.attendeeEmail),
    escapeCell(b.tierName),
    b.quantity,
    b.totalAmount,
    escapeCell(b.status),
    escapeCell(b.refundStatus ?? 'none'),
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
