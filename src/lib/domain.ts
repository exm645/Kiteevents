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
import { sanitizeCsvCell } from './security';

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
  EVENT_PHOTOS_MAX: 8,
  EVENT_PHOTO_URL_MAX: 500,
  EVENT_PHOTO_CAPTION_MAX: 120,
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

export const FOUNDER_NAME = 'Narendra Singh Kajla';
export const CO_FOUNDER_NAME = 'Sourabh Singh Chouhan';
export const FOUNDERS_NAMES = 'Narendra Singh Kajla & Sourabh Singh Chouhan';
export const DEFAULT_ORGANIZER_NAME = FOUNDERS_NAMES;
export const DEFAULT_CITY = 'Jaipur, Rajasthan';
export const BRAND_NAME = 'JASHNIKA EVENTS';
export const BRAND_TAGLINE = 'Experiences worth celebrating';
export const SUPPORT_PHONE_DISPLAY = '+91 96947 06159';
export const SUPPORT_PHONE_E164 = '+919694706159';
export const SUPPORT_WHATSAPP = '919694706159';
export const SUPPORT_EMAIL = 'nsk932001@gmail.com';
/** @deprecated Legacy route alias ID only — UI and helpers are now fully dynamic. */
export const KITE_FESTIVAL_ID = 'kite-festival-2027-lalkothi';
export const SITE_URL = 'https://jashnikaevents.com';

export const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const PHONE_ALLOWED_REGEX = /^[+\d\s()-]+$/;
export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const BOOKING_CODE_REGEX = /^(VSP|JSK)-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

/**
 * Returns true when an event is still provisional / awaiting confirmed
 * date, venue, capacity, and ticket pricing based strictly on its own data.
 */
export function isEventTba(event: Pick<EventRecord, 'id' | 'venue' | 'minPrice' | 'isPreview'>): boolean {
  if (/to be announced|\btba\b/i.test(event.venue || '')) {
    return true;
  }
  return Boolean(event.isPreview && (!event.minPrice || event.minPrice <= 0));
}

export function formatEventDisplayDate(event: Pick<EventRecord, 'id' | 'startAt' | 'venue' | 'minPrice' | 'isPreview'>): string {
  if (isEventTba(event)) return 'Date TBA';
  return formatEventDate(event.startAt);
}

export function formatEventDisplayShortDate(event: Pick<EventRecord, 'id' | 'startAt' | 'venue' | 'minPrice' | 'isPreview'>): string {
  if (isEventTba(event)) return 'TBA';
  return formatShortDate(event.startAt);
}

export function formatEventDisplayVenue(event: Pick<EventRecord, 'id' | 'venue' | 'city' | 'minPrice' | 'isPreview'>): string {
  if (isEventTba(event)) return `${event.city || DEFAULT_CITY} · Venue TBA`;
  return `${event.venue}, ${event.city}`;
}

export function formatEventDisplayPrice(event: Pick<EventRecord, 'id' | 'venue' | 'minPrice' | 'isPreview'>): string {
  if (isEventTba(event)) return 'Price TBA';
  return `From ${formatINR(event.minPrice)}`;
}

/**
 * Formats an ISO date-time string as YYYY-MM-DDTHH:mm in Asia/Kolkata (IST, UTC+05:30)
 * so <input type="datetime-local"> editing never shifts event times across timezones.
 */
export function toISTDatetimeLocalValue(iso?: string): string {
  const sourceDate = iso ? new Date(iso) : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  if (Number.isNaN(sourceDate.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(sourceDate);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  const hour = iso ? pick('hour') : '19';
  const minute = iso ? pick('minute') : '30';
  return `${pick('year')}-${pick('month')}-${pick('day')}T${hour}:${minute}`;
}

/**
 * Interprets a datetime-local value (YYYY-MM-DDTHH:mm) as Asia/Kolkata (+05:30)
 * and converts it to a canonical ISO UTC timestamp string.
 */
export function parseISTDatetimeLocalToIso(localValue: string): string {
  const trimmed = (localValue || '').trim();
  if (!trimmed) return '';
  if (/[zZ]|[+-]\d{2}:\d{2}$/.test(trimmed)) {
    const d = new Date(trimmed);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString();
  }
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)
    ? `${trimmed}:00+05:30`
    : `${trimmed}+05:30`;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

export function formatWhatsAppPhone(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export function parseDurationMs(durationLabel?: string): number {
  const raw = (durationLabel || '').toLowerCase();
  const hoursMatch = raw.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)/);
  const minsMatch = raw.match(/(\d+)\s*(?:m|min|mins|minute|minutes)/);
  const hours = hoursMatch ? Number(hoursMatch[1]) : 0;
  const mins = minsMatch ? Number(minsMatch[1]) : 0;
  const totalMs = (hours * 60 + mins) * 60 * 1000;
  return totalMs > 0 ? totalMs : 12 * 60 * 60 * 1000;
}

export function isEventEnded(
  event: Pick<EventRecord, 'startAt' | 'durationLabel'>,
  nowMs = Date.now()
): boolean {
  const startMs = new Date(event.startAt).getTime();
  if (Number.isNaN(startMs)) return false;
  return startMs + parseDurationMs(event.durationLabel) < nowMs;
}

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
      return 'Festival';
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

export function parseQrPassPayload(rawValue: string): {
  bookingCode: string;
  eventId: string | null;
  passSlot: string | null;
} {
  const cleaned = rawValue.trim();
  if (!cleaned) return { bookingCode: '', eventId: null, passSlot: null };
  if (cleaned.includes('|')) {
    const [codePart, eventPart, slotPart] = cleaned.split('|');
    const bookingCode = (codePart || '').trim().toUpperCase();
    const eventId = (eventPart || '').trim() || null;
    const passSlot = (slotPart || '').trim().toUpperCase() || null;
    return { bookingCode, eventId, passSlot };
  }
  return { bookingCode: cleaned.toUpperCase(), eventId: null, passSlot: null };
}

export function buildPassTicketId(bookingCode: string, ticketIndex: number): string {
  const safeIndex = Math.max(1, Math.floor(ticketIndex));
  return `${bookingCode.trim().toUpperCase()}-P${String(safeIndex).padStart(2, '0')}`;
}

export function buildQrPassPayload(bookingCode: string, eventId: string, ticketIndex?: number): string {
  const code = bookingCode.trim().toUpperCase();
  const ev = eventId.trim();
  if (typeof ticketIndex === 'number' && Number.isFinite(ticketIndex) && ticketIndex >= 1) {
    return `${code}|${ev}|P${String(Math.floor(ticketIndex)).padStart(2, '0')}`;
  }
  return `${code}|${ev}`;
}

export function extractBookingCodeFromQr(rawValue: string): string {
  return parseQrPassPayload(rawValue).bookingCode;
}

export const VALID_PASS_SLOTS = [
  'P01', 'P02', 'P03', 'P04', 'P05',
  'P06', 'P07', 'P08', 'P09', 'P10',
] as const;

export function buildAllPassSlots(quantity: number): string[] {
  const safeQty = Math.max(0, Math.min(BLUEPRINT_LIMITS.MAX_ORDER_CEILING, Math.floor(quantity || 0)));
  return VALID_PASS_SLOTS.slice(0, safeQty);
}

export function isValidPassSlotForQuantity(slot: string, quantity: number): boolean {
  const normalized = (slot || '').trim().toUpperCase();
  return buildAllPassSlots(quantity).includes(normalized);
}

/**
 * Returns the deduplicated list of checked-in slots for a booking.
 * Backwards-compatible with legacy whole-booking records where status === 'checked_in'
 * was set without populating checkedInSlots.
 */
export function normalizeCheckedInSlots(
  booking: Pick<BookingRecord, 'quantity' | 'status' | 'checkedInSlots'>
): string[] {
  const validSet = new Set(buildAllPassSlots(booking.quantity));
  if (Array.isArray(booking.checkedInSlots) && booking.checkedInSlots.length > 0) {
    const out: string[] = [];
    for (const raw of booking.checkedInSlots) {
      const code = String(raw || '').trim().toUpperCase();
      if (validSet.has(code) && !out.includes(code)) {
        out.push(code);
      }
    }
    return out.sort();
  }
  if (booking.status === 'checked_in') {
    return buildAllPassSlots(booking.quantity);
  }
  return [];
}

export function getPassSlotStatus(
  booking: Pick<BookingRecord, 'quantity' | 'status' | 'checkedInSlots'>,
  slot: string
): 'valid' | 'checked_in' | 'cancelled' | 'invalid_slot' {
  const normalized = (slot || '').trim().toUpperCase();
  if (!isValidPassSlotForQuantity(normalized, booking.quantity)) {
    return 'invalid_slot';
  }
  if (booking.status === 'cancelled') {
    return 'cancelled';
  }
  const checked = normalizeCheckedInSlots(booking);
  if (checked.includes(normalized)) {
    return 'checked_in';
  }
  return 'valid';
}

export function applySlotCheckIn(
  booking: Pick<BookingRecord, 'quantity' | 'status' | 'checkedInSlots'>,
  slot: string
): {
  ok: boolean;
  reason?: 'cancelled' | 'invalid_slot' | 'already_checked_in';
  nextSlots: string[];
  nextStatus: import('../types').BookingStatus;
} {
  const normalized = (slot || '').trim().toUpperCase();
  const currentSlots = normalizeCheckedInSlots(booking);
  const slotState = getPassSlotStatus(booking, normalized);
  if (slotState === 'cancelled') {
    return { ok: false, reason: 'cancelled', nextSlots: currentSlots, nextStatus: booking.status };
  }
  if (slotState === 'invalid_slot') {
    return { ok: false, reason: 'invalid_slot', nextSlots: currentSlots, nextStatus: booking.status };
  }
  if (slotState === 'checked_in') {
    return { ok: false, reason: 'already_checked_in', nextSlots: currentSlots, nextStatus: booking.status };
  }
  const nextSlots = [...currentSlots, normalized].sort();
  const qty = Math.max(1, Math.min(BLUEPRINT_LIMITS.MAX_ORDER_CEILING, Math.floor(booking.quantity || 1)));
  const nextStatus: import('../types').BookingStatus = nextSlots.length >= qty ? 'checked_in' : 'confirmed';
  return { ok: true, nextSlots, nextStatus };
}

export function applySlotUndo(
  booking: Pick<BookingRecord, 'quantity' | 'status' | 'checkedInSlots'>,
  slot: string
): {
  ok: boolean;
  reason?: 'cancelled' | 'invalid_slot' | 'not_checked_in';
  nextSlots: string[];
  nextStatus: import('../types').BookingStatus;
} {
  const normalized = (slot || '').trim().toUpperCase();
  const currentSlots = normalizeCheckedInSlots(booking);
  if (booking.status === 'cancelled') {
    return { ok: false, reason: 'cancelled', nextSlots: currentSlots, nextStatus: booking.status };
  }
  if (!isValidPassSlotForQuantity(normalized, booking.quantity)) {
    return { ok: false, reason: 'invalid_slot', nextSlots: currentSlots, nextStatus: booking.status };
  }
  if (!currentSlots.includes(normalized)) {
    return { ok: false, reason: 'not_checked_in', nextSlots: currentSlots, nextStatus: booking.status };
  }
  const nextSlots = currentSlots.filter((s) => s !== normalized);
  return { ok: true, nextSlots, nextStatus: 'confirmed' };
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
  const name = (input.attendeeName ?? '').trim();
  const email = (input.attendeeEmail ?? '').trim();
  const hasControlChars = (s: string) => /[\x00-\x1F\x7F]/.test(s);

  if (!input.tier) {
    errors.tier = 'Please select a pass tier.';
  } else {
    const avail = getTierAvailability(input.tier);
    if (avail.remaining <= 0) {
      errors.quantity = 'This pass tier is sold out.';
    } else if (
      typeof input.quantity !== 'number' ||
      !Number.isFinite(input.quantity) ||
      !Number.isInteger(input.quantity) ||
      input.quantity < 1
    ) {
      errors.quantity = 'Select a whole number of passes (at least 1).';
    } else if (input.quantity > avail.maxSelectable) {
      errors.quantity = `Maximum ${avail.maxSelectable} passes available per order for this tier.`;
    }
  }

  if (name.length < BLUEPRINT_LIMITS.ATTENDEE_NAME_MIN) {
    errors.attendeeName = 'Please enter the primary guest name (at least 2 characters).';
  } else if (name.length > BLUEPRINT_LIMITS.ATTENDEE_NAME_MAX) {
    errors.attendeeName = `Guest name must be ${BLUEPRINT_LIMITS.ATTENDEE_NAME_MAX} characters or fewer.`;
  } else if (hasControlChars(name)) {
    errors.attendeeName = 'Guest name contains invalid control characters.';
  }

  if (!email || email.length > BLUEPRINT_LIMITS.EMAIL_MAX || hasControlChars(email) || !EMAIL_REGEX.test(email)) {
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
  if (phone.length < 7 || phone.length > 20 || digitCount < 7 || !PHONE_ALLOWED_REGEX.test(phone)) {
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
  if (draft.doorsAt.trim().length > 40) {
    errors.doorsAt = 'Doors open label cannot exceed 40 characters.';
  }
  if (draft.dressCode.trim().length > BLUEPRINT_LIMITS.DRESS_CODE_MAX) {
    errors.dressCode = `Dress code cannot exceed ${BLUEPRINT_LIMITS.DRESS_CODE_MAX} characters.`;
  }
  if (draft.durationLabel.trim().length > 40) {
    errors.durationLabel = 'Runtime label cannot exceed 40 characters.';
  }
  if (!draft.startAt || !parseISTDatetimeLocalToIso(draft.startAt)) {
    errors.startAt = 'Choose a valid event date and time.';
  }
  if (draft.summary.trim().length < BLUEPRINT_LIMITS.SUMMARY_MIN || draft.summary.trim().length > BLUEPRINT_LIMITS.SUMMARY_MAX) {
    errors.summary = `Synopsis must be between ${BLUEPRINT_LIMITS.SUMMARY_MIN} and ${BLUEPRINT_LIMITS.SUMMARY_MAX} characters.`;
  }
  if (draft.programNotes.trim().length > BLUEPRINT_LIMITS.PROGRAM_NOTES_MAX) {
    errors.programNotes = `Program notes cannot exceed ${BLUEPRINT_LIMITS.PROGRAM_NOTES_MAX} characters.`;
  }
  const highlightLines = draft.highlightsText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (highlightLines.length > BLUEPRINT_LIMITS.HIGHLIGHTS_COUNT_MAX) {
    errors.highlights = `Provide at most ${BLUEPRINT_LIMITS.HIGHLIGHTS_COUNT_MAX} highlights.`;
  } else if (highlightLines.some((line) => line.length > BLUEPRINT_LIMITS.HIGHLIGHT_MAX)) {
    errors.highlights = `Each highlight must be ${BLUEPRINT_LIMITS.HIGHLIGHT_MAX} characters or fewer.`;
  }

  if (draft.coverImageUrl && draft.coverImageUrl.trim()) {
    const cover = draft.coverImageUrl.trim();
    const validCover =
      cover.length <= BLUEPRINT_LIMITS.EVENT_PHOTO_URL_MAX &&
      (cover.startsWith('https://') || cover.startsWith('/api/media/files/events/'));
    if (!validCover) {
      errors.photos = 'Cover photo must be a valid https:// URL or Cloudflare R2 upload path.';
    }
  }
  if (Array.isArray(draft.galleryImages)) {
    if (draft.galleryImages.length > BLUEPRINT_LIMITS.EVENT_PHOTOS_MAX) {
      errors.photos = `You can attach at most ${BLUEPRINT_LIMITS.EVENT_PHOTOS_MAX} photos per event.`;
    } else {
      for (let i = 0; i < draft.galleryImages.length; i += 1) {
        const photo = draft.galleryImages[i];
        const url = (photo?.url || '').trim();
        const validUrl =
          url.length > 0 &&
          url.length <= BLUEPRINT_LIMITS.EVENT_PHOTO_URL_MAX &&
          (url.startsWith('https://') || url.startsWith('/api/media/files/events/'));
        if (!validUrl) {
          errors.photos = `Photo ${i + 1} has an invalid URL.`;
          break;
        }
        if ((photo?.caption || '').trim().length > BLUEPRINT_LIMITS.EVENT_PHOTO_CAPTION_MAX) {
          errors.photos = `Photo ${i + 1} caption cannot exceed ${BLUEPRINT_LIMITS.EVENT_PHOTO_CAPTION_MAX} characters.`;
          break;
        }
      }
    }
  }

  const activeTiers = draft.tiers;
  if (activeTiers.length < BLUEPRINT_LIMITS.MIN_TIERS || activeTiers.length > BLUEPRINT_LIMITS.MAX_TIERS) {
    errors.tiers = `Configure between ${BLUEPRINT_LIMITS.MIN_TIERS} and ${BLUEPRINT_LIMITS.MAX_TIERS} pass tiers.`;
  } else {
    activeTiers.forEach((tier, idx) => {
      const priceRaw = tier.price.trim();
      const capRaw = tier.capacity.trim();
      const maxRaw = tier.maxPerOrder.trim();
      const price = Number(priceRaw);
      const capacity = Number(capRaw);
      const maxPerOrder = Number(maxRaw);
      const sold = tier.soldCount ?? 0;
      if (tier.name.trim().length < BLUEPRINT_LIMITS.TIER_NAME_MIN || tier.name.trim().length > BLUEPRINT_LIMITS.TIER_NAME_MAX) {
        errors[`tier_${idx}_name`] = `Tier ${idx + 1} name must be 2–60 characters.`;
      }
      if (tier.description.trim().length > BLUEPRINT_LIMITS.TIER_DESC_MAX) {
        errors[`tier_${idx}_description`] = `Tier ${idx + 1} description cannot exceed ${BLUEPRINT_LIMITS.TIER_DESC_MAX} characters.`;
      }
      if (priceRaw === '' || !Number.isInteger(price) || price < 0 || price > BLUEPRINT_LIMITS.MAX_PRICE) {
        errors[`tier_${idx}_price`] = `Tier ${idx + 1} price must be a whole INR amount.`;
      }
      if (capRaw === '' || !Number.isInteger(capacity) || capacity < Math.max(1, sold) || capacity > BLUEPRINT_LIMITS.MAX_CAPACITY) {
        errors[`tier_${idx}_capacity`] = sold > 0
          ? `Capacity cannot be less than ${sold} already sold.`
          : `Tier ${idx + 1} capacity must be at least 1.`;
      }
      if (maxRaw === '' || !Number.isInteger(maxPerOrder) || maxPerOrder < 1 || maxPerOrder > BLUEPRINT_LIMITS.MAX_ORDER_CEILING) {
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
  const header = [
    'Booking Code',
    'Event',
    'Guest Name',
    'Email',
    'Tier',
    'Qty',
    'Subtotal (INR)',
    'Service Fee (INR)',
    'GST (INR)',
    'Total (INR)',
    'Payment Status',
    'Status',
    'Refund Status',
    'Refund Amount (INR)',
    'Refund / Reschedule Note',
  ];
  const rows = bookings.map((b) => [
    sanitizeCsvCell(b.bookingCode),
    sanitizeCsvCell(b.eventTitle),
    sanitizeCsvCell(b.attendeeName),
    sanitizeCsvCell(b.attendeeEmail),
    sanitizeCsvCell(b.tierName),
    b.quantity,
    b.subtotal,
    b.serviceFee,
    b.taxAmount,
    b.totalAmount,
    sanitizeCsvCell(b.paymentStatus ?? 'preview'),
    sanitizeCsvCell(b.status),
    sanitizeCsvCell(b.refundStatus ?? 'none'),
    b.refundAmount ?? 0,
    sanitizeCsvCell(b.refundNote ?? ''),
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export const STAFF_PERMISSION_META: {
  key: import('../types').StaffPermission;
  label: string;
  description: string;
}[] = [
  { key: 'events.view', label: 'View Events', description: 'Browse published and draft events inside Staff Dashboard.' },
  { key: 'events.manage', label: 'Manage Events', description: 'Create/edit events and update status (draft, publish, postpone, cancel, archive).' },
  { key: 'bookings.view', label: 'View Bookings', description: 'Inspect attendee bookings and guest rosters.' },
  {
    key: 'checkin.manage',
    label: 'QR Code Scanner & Gate Check-In',
    description: 'Full Admin-equivalent QR scanner access: live camera scan, QR image upload, manual code entry, per-pass check-in & undo.',
  },
  { key: 'queries.view', label: 'View Queries', description: 'Read assigned customer and partner support queries.' },
  { key: 'queries.reply', label: 'Reply to Queries', description: 'Post threaded replies and update query status.' },
  { key: 'refunds.view', label: 'View Refunds', description: 'View cancellation, refund notes, and refund request statuses.' },
  { key: 'refunds.process', label: 'Process Refunds & Notes', description: 'Approve/complete refunds and record refund or reschedule notes.' },
  { key: 'reports.view', label: 'View Reports', description: 'View summary financial breakdown totals.' },
];

export function hasStaffPermission(
  isAdmin: boolean,
  staffRecord: import('../types').StaffRecord | null,
  permission: import('../types').StaffPermission
): boolean {
  if (isAdmin) return true;
  if (!staffRecord || !staffRecord.active) return false;
  return Array.isArray(staffRecord.permissions) && staffRecord.permissions.includes(permission);
}

export function generateQueryRefCode(seed?: number): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let value = '';
  if (typeof seed === 'number') {
    let state = Math.abs(Math.floor(seed)) || 4242;
    for (let i = 0; i < 6; i++) {
      state = (state * 1664525 + 1013904223) >>> 0;
      value += alphabet[state % alphabet.length];
    }
  } else {
    const bytes = new Uint32Array(6);
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < 6; i++) bytes[i] = Math.floor(Math.random() * 0xffffffff);
    }
    for (let i = 0; i < 6; i++) {
      value += alphabet[bytes[i] % alphabet.length];
    }
  }
  return `QRY-${value}`;
}

export const CONSOLIDATED_CONSENT_STATEMENT =
  'I have read and agree to the Terms & Conditions, Booking and Cancellation Policy, Refund Policy, Privacy Policy, and all other applicable JASHNIKA EVENTS policies. I understand that event cancellation, rescheduling, refunds, and other terms will be handled according to the applicable policies and law (without waiving any non-waivable statutory consumer rights).';

export interface CheckoutConsentState {
  acceptedAllPolicies: boolean;
  termsAccepted: boolean;
  bookingPolicyAccepted: boolean;
  refundPolicyAccepted: boolean;
  privacyNoticeAccepted: boolean;
  eventRulesAccepted: boolean;
  marketingOptIn: boolean;
}

export function buildConsolidatedConsent(acceptedAll: boolean, marketingOptIn = false): CheckoutConsentState {
  return {
    acceptedAllPolicies: acceptedAll,
    termsAccepted: acceptedAll,
    bookingPolicyAccepted: acceptedAll,
    refundPolicyAccepted: acceptedAll,
    privacyNoticeAccepted: acceptedAll,
    eventRulesAccepted: acceptedAll,
    marketingOptIn,
  };
}

export function areMandatoryConsentsChecked(consent: CheckoutConsentState): boolean {
  return Boolean(
    consent.acceptedAllPolicies &&
      consent.termsAccepted &&
      consent.bookingPolicyAccepted &&
      consent.refundPolicyAccepted &&
      consent.privacyNoticeAccepted &&
      consent.eventRulesAccepted
  );
}

export function computePolicyVersionSignature(versions: Record<string, string>): string {
  return Object.keys(versions)
    .sort()
    .map((k) => `${k}@${versions[k]}`)
    .join('|');
}

export function isEventBookableStatus(status?: string): boolean {
  return status === 'published';
}

export function canCustomerCancelBooking(booking: Pick<BookingRecord, 'status'>): boolean {
  return booking.status === 'confirmed';
}

export function canAdminProcessRefund(booking: Pick<BookingRecord, 'status' | 'refundStatus'>): boolean {
  if (booking.status === 'confirmed') return true;
  if (booking.status === 'cancelled' && booking.refundStatus !== 'refunded') return true;
  return false;
}

export function computeFinancialSummary(bookings: BookingRecord[]): {
  grossSubtotal: number;
  serviceFees: number;
  gstAmount: number;
  grossTotal: number;
  totalRefunded: number;
  pendingRefunds: number;
  netTotal: number;
} {
  const active = bookings.filter((b) => b.status !== 'cancelled');
  const cancelled = bookings.filter((b) => b.status === 'cancelled');
  const grossSubtotal = active.reduce((s, b) => s + (b.subtotal || 0), 0);
  const serviceFees = active.reduce((s, b) => s + (b.serviceFee || 0), 0);
  const gstAmount = active.reduce((s, b) => s + (b.taxAmount || 0), 0);
  const grossTotal = active.reduce((s, b) => s + (b.totalAmount || 0), 0);
  const totalRefunded = cancelled
    .filter((b) => b.refundStatus === 'refunded')
    .reduce((s, b) => s + (b.refundAmount ?? b.totalAmount), 0);
  const pendingRefunds = cancelled
    .filter((b) => b.refundStatus === 'requested')
    .reduce((s, b) => s + (b.refundAmount ?? b.totalAmount), 0);
  const netTotal = Math.max(0, grossTotal - totalRefunded);
  return { grossSubtotal, serviceFees, gstAmount, grossTotal, totalRefunded, pendingRefunds, netTotal };
}

export function formatTimestampIST(value: unknown): string {
  if (!value) return '—';
  let date: Date | null = null;
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  } else if (typeof value === 'object' && value !== null) {
    const ts = value as { toDate?: () => Date; seconds?: number };
    if (typeof ts.toDate === 'function') {
      date = ts.toDate();
    } else if (typeof ts.seconds === 'number') {
      date = new Date(ts.seconds * 1000);
    }
  }
  if (!date || Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(date);
}
