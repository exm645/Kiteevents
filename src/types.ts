export type EventCategory =
  | 'festival'
  | 'wedding'
  | 'birthday'
  | 'farewell'
  | 'friends'
  | 'concert'
  | 'gala'
  | 'cultural';

export type EventStatus = 'draft' | 'published' | 'archived';

export type ArtworkKey =
  | 'kite'
  | 'kite_terrace'
  | 'kite_artisan'
  | 'wedding'
  | 'royal_mandap'
  | 'luxury_banquet'
  | 'birthday'
  | 'vip_birthday'
  | 'farewell'
  | 'rooftop_stage'
  | 'friends'
  | 'sangeet'
  | 'symphony'
  | 'candlelight'
  | 'gala'
  | 'sitar'
  | 'opera'
  | 'atrium'
  | 'poster';

export type BookingStatus = 'confirmed' | 'checked_in' | 'cancelled';
export type RefundStatus = 'none' | 'requested' | 'refunded';
export type QueryStatus = 'open' | 'resolved';

export interface EventRecord {
  id: string;
  organizerId: string;
  organizerName: string;
  title: string;
  subtitle: string;
  category: EventCategory;
  city: string;
  venue: string;
  dressCode: string;
  startAt: string;
  doorsAt: string;
  durationLabel: string;
  status: EventStatus;
  artworkKey: ArtworkKey;
  featured: boolean;
  summary: string;
  programNotes: string;
  highlights: string[];
  minPrice: number;
  totalCapacity: number;
  totalSold: number;
  lastBookingId: string;
  isPreview?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TicketTier {
  id: string;
  eventId: string;
  name: string;
  description: string;
  price: number;
  capacity: number;
  soldCount: number;
  maxPerOrder: number;
  sortOrder: number;
  lastBookingId: string;
}

export interface BookingRecord {
  id: string;
  bookingCode: string;
  eventId: string;
  eventTitle: string;
  eventVenue: string;
  eventCity: string;
  eventStartAt: string;
  organizerId: string;
  attendeeUid: string;
  attendeeName: string;
  attendeeEmail: string;
  tierId: string;
  tierName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  serviceFee: number;
  taxAmount: number;
  totalAmount: number;
  status: BookingStatus;
  refundStatus?: RefundStatus;
  refundAmount?: number;
  refundedAt?: unknown;
  cancelledBy?: '' | 'attendee' | 'organizer';
  createdAt?: unknown;
  updatedAt?: unknown;
  checkedInAt?: unknown;
}

export interface QueryRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  eventType: string;
  message: string;
  status: QueryStatus;
  replyMessage?: string;
  repliedBy?: string;
  repliedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QueryDraftInput {
  name: string;
  email: string;
  phone: string;
  eventType: string;
  message: string;
}

export interface PricingBreakdown {
  quantity: number;
  unitPrice: number;
  subtotal: number;
  serviceFee: number;
  taxAmount: number;
  totalAmount: number;
}

export interface EventFilters {
  category: 'all' | EventCategory;
  city: string;
  search: string;
  sort: 'soonest' | 'price_asc' | 'price_desc';
}

export interface TierDraftInput {
  id?: string;
  name: string;
  description: string;
  price: string;
  capacity: string;
  maxPerOrder: string;
  soldCount?: number;
}

export interface EventDraftInput {
  title: string;
  subtitle: string;
  organizerName: string;
  category: EventCategory;
  city: string;
  venue: string;
  dressCode: string;
  startAt: string;
  doorsAt: string;
  durationLabel: string;
  status: EventStatus;
  artworkKey: ArtworkKey;
  featured: boolean;
  summary: string;
  programNotes: string;
  highlightsText: string;
  tiers: TierDraftInput[];
}
