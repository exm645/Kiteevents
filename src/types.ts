export type EventCategory =
  | 'festival'
  | 'wedding'
  | 'birthday'
  | 'farewell'
  | 'friends'
  | 'concert'
  | 'gala'
  | 'cultural';

export type EventStatus = 'draft' | 'published' | 'postponed' | 'cancelled' | 'archived';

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

export type AccountRole = 'admin' | 'customer' | 'staff';

export type StaffPermission =
  | 'events.view'
  | 'events.manage'
  | 'bookings.view'
  | 'checkin.manage'
  | 'queries.view'
  | 'queries.reply'
  | 'refunds.view'
  | 'refunds.process'
  | 'reports.view';

export type BookingStatus = 'confirmed' | 'checked_in' | 'cancelled';
export type RefundStatus = 'none' | 'requested' | 'refunded';
export type PaymentStatus = 'preview' | 'pending' | 'verified' | 'failed' | 'refunded';
export type QueryStatus = 'open' | 'in_progress' | 'awaiting_customer' | 'resolved' | 'closed';

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  photoUrl?: string;
  phone?: string;
  role: 'member' | 'customer' | 'staff' | 'admin';
  accountStatus?: 'active' | 'deactivated';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffRecord {
  uid: string;
  email: string;
  displayName: string;
  title: string;
  active: boolean;
  permissions: StaffPermission[];
  assignedBy: string;
  assignedByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ConsentRecord {
  id: string;
  uid: string;
  email: string;
  bookingId: string;
  bookingCode: string;
  eventId: string;
  eventTitle: string;
  policyVersions: Record<string, string>;
  consentStatus?: 'accepted';
  acceptedAllPolicies?: boolean;
  consentStatement?: string;
  termsAccepted: boolean;
  bookingPolicyAccepted: boolean;
  refundPolicyAccepted: boolean;
  privacyNoticeAccepted: boolean;
  eventRulesAccepted: boolean;
  marketingOptIn: boolean;
  acceptedAt?: unknown;
  acceptedAtUtc?: string;
  userAgent: string;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: AccountRole;
  action: string;
  entityType: 'event' | 'booking' | 'query' | 'staff' | 'user' | 'policy' | 'siteConfig' | 'consent' | 'accountRequest';
  entityId: string;
  summary: string;
  details?: string;
  createdAt?: unknown;
}

export interface PolicySection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface PolicyDocument {
  slug: string;
  title: string;
  shortTitle: string;
  category: 'Core Legal' | 'Booking & Refunds' | 'Privacy & Security' | 'Event & Safety' | 'Partners & Operations';
  version: string;
  effectiveDate: string;
  summary: string;
  statutoryReferences: string[];
  isDraftPendingLegalReview: boolean;
  sections: PolicySection[];
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface PolicyVersionRecord {
  id: string;
  slug: string;
  version: string;
  effectiveDate: string;
  summary: string;
  updatedBy: string;
  updatedByEmail: string;
  sections: PolicySection[];
  createdAt?: unknown;
}

export interface SiteConfigRecord {
  brandTagline: string;
  heroEyebrow: string;
  heroHeadline: string;
  heroDescription: string;
  supportEmail: string;
  supportPhoneDisplay: string;
  officeAddress: string;
  announcementBanner: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface AccountRequestRecord {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  requestType: 'closure' | 'data_export' | 'data_correction';
  reason: string;
  status: 'open' | 'in_review' | 'completed' | 'rejected';
  resolutionNote?: string;
  handledBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EventPhoto {
  url: string;
  key?: string;
  caption?: string;
}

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
  statusNote?: string;
  artworkKey: ArtworkKey;
  coverImageUrl?: string;
  galleryImages?: EventPhoto[];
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
  paymentStatus?: PaymentStatus;
  paymentRef?: string;
  status: BookingStatus;
  refundStatus?: RefundStatus;
  refundAmount?: number;
  refundNote?: string;
  refundedAt?: unknown;
  cancelledBy?: '' | 'attendee' | 'organizer' | 'admin';
  consentId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  checkedInAt?: unknown;
  checkedInSlots?: string[];
}

export interface QueryRecord {
  id: string;
  refCode?: string;
  submitterUid?: string;
  name: string;
  email: string;
  phone: string;
  eventType: string;
  subject?: string;
  message: string;
  status: QueryStatus;
  assignedToUid?: string;
  assignedToName?: string;
  escalated?: boolean;
  replyMessage?: string;
  repliedBy?: string;
  repliedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QueryMessageRecord {
  id: string;
  queryId: string;
  senderUid: string;
  senderName: string;
  senderRole: AccountRole;
  body: string;
  createdAt?: unknown;
}

export interface QueryDraftInput {
  name: string;
  email: string;
  phone: string;
  eventType: string;
  subject?: string;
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
  coverImageUrl?: string;
  galleryImages?: EventPhoto[];
  featured: boolean;
  summary: string;
  programNotes: string;
  highlightsText: string;
  tiers: TierDraftInput[];
}
