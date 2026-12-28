import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  applySlotCheckIn,
  applySlotUndo,
  areMandatoryConsentsChecked,
  BOOKING_CODE_REGEX,
  buildAllPassSlots,
  buildConsolidatedConsent,
  buildGuestCsv,
  buildPassTicketId,
  buildQrPassPayload,
  calculatePricing,
  canAdminProcessRefund,
  canCustomerCancelBooking,
  CO_FOUNDER_NAME,
  computeFinancialSummary,
  computeOrganizerMetrics,
  computePolicyVersionSignature,
  extractBookingCodeFromQr,
  filterAndSortEvents,
  formatCategoryLabel,
  formatEventDisplayDate,
  formatEventDisplayPrice,
  formatEventDisplayShortDate,
  formatEventDisplayVenue,
  formatWhatsAppPhone,
  FOUNDER_NAME,
  FOUNDERS_NAMES,
  generateBookingCode,
  generateQueryRefCode,
  getPassSlotStatus,
  getTierAvailability,
  hasStaffPermission,
  isEventBookableStatus,
  isEventEnded,
  isEventTba,
  isValidPassSlotForQuantity,
  KITE_FESTIVAL_ID,
  normalizeCheckedInSlots,
  parseHighlights,
  parseISTDatetimeLocalToIso,
  parseQrPassPayload,
  slugifyId,
  toISTDatetimeLocalValue,
  validateBookingForm,
  validateEventDraft,
  validateQueryForm,
} from './domain';
import { LEGAL_POLICIES, MANDATORY_CHECKOUT_POLICIES } from './legalPolicies';
import {
  buildHashUrl,
  buildRouteUrl,
  getAppBasePath,
  parseAppPath,
  parseHashRoute,
  parseLocationRoute,
} from './router';
import { manualPreviewAdapter, resolvePaymentGateway } from './payments';
import type { BookingRecord, EventRecord, TicketTier } from '../types';

const sampleTier: TicketTier = {
  id: 'tier-kite',
  eventId: 'ev-kite',
  name: 'General Kite Pass',
  description: 'Full-day access',
  price: 500,
  capacity: 200,
  soldCount: 192,
  maxPerOrder: 10,
  sortOrder: 0,
  lastBookingId: '',
};

const sampleEvents: EventRecord[] = [
  {
    id: 'ev-kite',
    organizerId: 'org-1',
    organizerName: 'Narendra Singh Kajla',
    title: 'Kite Festival 2027',
    subtitle: 'Makar Sankranti sky celebration',
    category: 'festival',
    city: 'Lalkothi, Jaipur',
    venue: 'Lalkothi Heritage Ground',
    dressCode: 'Traditional festive',
    startAt: '2027-01-16T10:00:00+05:30',
    doorsAt: '9:30 AM',
    durationLabel: '7 Hours',
    status: 'published',
    artworkKey: 'kite',
    featured: true,
    summary: 'Celebrate 16 January 2027 in Lalkothi, Jaipur with max 200 passes.',
    programNotes: '',
    highlights: ['200 passes max'],
    minPrice: 500,
    totalCapacity: 200,
    totalSold: 120,
    lastBookingId: '',
  },
  {
    id: 'ev-wed',
    organizerId: 'org-1',
    organizerName: 'Narendra Singh Kajla',
    title: 'Royal Heritage Wedding Showcase',
    subtitle: 'Palace lawn wedding styling',
    category: 'wedding',
    city: 'Lalkothi, Jaipur',
    venue: 'Lalkothi Palace Lawns',
    dressCode: 'Royal ethnic',
    startAt: '2027-01-28T19:00:00+05:30',
    doorsAt: '6:15 PM',
    durationLabel: '4 Hours',
    status: 'published',
    artworkKey: 'wedding',
    featured: false,
    summary: 'Live floral mandap walkthrough in Lalkothi, Jaipur.',
    programNotes: '',
    highlights: [],
    minPrice: 799,
    totalCapacity: 150,
    totalSold: 40,
    lastBookingId: '',
  },
  {
    id: 'ev-farewell',
    organizerId: 'org-1',
    organizerName: 'Narendra Singh Kajla',
    title: 'Grand Farewell Party Night',
    subtitle: 'Stylish send-off celebration',
    category: 'farewell',
    city: 'Lalkothi, Jaipur',
    venue: 'Starlight Terrace Hall',
    dressCode: 'Formal glam',
    startAt: '2027-02-14T18:30:00+05:30',
    doorsAt: '6:00 PM',
    durationLabel: '4 Hours',
    status: 'draft',
    artworkKey: 'farewell',
    featured: false,
    summary: 'Red carpet farewell evening with DJ finale.',
    programNotes: '',
    highlights: [],
    minPrice: 499,
    totalCapacity: 180,
    totalSold: 0,
    lastBookingId: '',
  },
];

test('calculatePricing matches exact integer fee and GST formula for ₹500 Kite Festival pass', () => {
  const result = calculatePricing(500, 2);
  assert.equal(result.subtotal, 1000);
  assert.equal(result.serviceFee, 40);
  assert.equal(result.taxAmount, 187); // round(1040 * 0.18) = round(187.2) = 187
  assert.equal(result.totalAmount, 1227);

  const zero = calculatePricing(500, 0);
  assert.equal(zero.totalAmount, 0);
});

test('getTierAvailability flags low stock and sold out accurately', () => {
  const low = getTierAvailability(sampleTier);
  assert.equal(low.remaining, 8);
  assert.equal(low.maxSelectable, 8);
  assert.equal(low.tone, 'low');

  const soldOut = getTierAvailability({ ...sampleTier, soldCount: 200 });
  assert.equal(soldOut.remaining, 0);
  assert.equal(soldOut.maxSelectable, 0);
  assert.equal(soldOut.tone, 'soldout');
  assert.equal(soldOut.label, 'Sold Out');
});

test('filterAndSortEvents filters by new Jashnika categories and sorts by price', () => {
  const festivals = filterAndSortEvents(sampleEvents, {
    category: 'festival',
    city: 'all',
    search: '',
    sort: 'soonest',
  });
  assert.equal(festivals.length, 1);
  assert.equal(festivals[0].id, 'ev-kite');
  assert.equal(formatCategoryLabel('festival'), 'Festival');

  const byPrice = filterAndSortEvents(sampleEvents, {
    category: 'all',
    city: 'all',
    search: '',
    sort: 'price_asc',
  });
  assert.deepEqual(
    byPrice.map((e) => e.id),
    ['ev-farewell', 'ev-kite', 'ev-wed']
  );
});

test('generateBookingCode produces compliant JSK-XXXX-XXXX codes and legacy VSP matches regex', () => {
  const codeA = generateBookingCode(42);
  const codeB = generateBookingCode(42);
  const codeC = generateBookingCode(99);
  assert.match(codeA, BOOKING_CODE_REGEX);
  assert.ok(codeA.startsWith('JSK-'));
  assert.match('VSP-ABCD-1234', BOOKING_CODE_REGEX);
  assert.equal(codeA, codeB);
  assert.notEqual(codeA, codeC);
});

test('extractBookingCodeFromQr handles pipe-delimited and raw QR codes', () => {
  assert.equal(extractBookingCodeFromQr('jsk-4f9k-2b7m|kite-festival-2027-lalkothi'), 'JSK-4F9K-2B7M');
  assert.equal(extractBookingCodeFromQr('  VSP-1234-ABCD  '), 'VSP-1234-ABCD');
  assert.equal(extractBookingCodeFromQr(''), '');
});

test('validateQueryForm validates customer inquiry inputs', () => {
  const invalid = validateQueryForm({
    name: 'A',
    email: 'bad',
    phone: '123',
    eventType: '',
    message: 'hi',
  });
  assert.ok(invalid.name);
  assert.ok(invalid.email);
  assert.ok(invalid.phone);
  assert.ok(invalid.eventType);
  assert.ok(invalid.message);

  const valid = validateQueryForm({
    name: 'Rahul Yadav',
    email: 'rahul@example.com',
    phone: '+91 9829012345',
    eventType: 'Kite Festival 2027 Pass',
    message: 'Please share group pass availability for 10 friends in Lalkothi.',
  });
  assert.deepEqual(valid, {});
});

test('validateBookingForm and validateEventDraft reject invalid values', () => {
  const bErrs = validateBookingForm({
    attendeeName: 'A',
    attendeeEmail: 'bad-email',
    quantity: 12,
    tier: sampleTier,
  });
  assert.ok(bErrs.attendeeName);
  assert.ok(bErrs.attendeeEmail);
  assert.ok(bErrs.quantity);

  const eErrs = validateEventDraft({
    title: 'Hi',
    subtitle: '',
    organizerName: 'Narendra Singh Kajla',
    category: 'festival',
    city: 'Lalkothi, Jaipur',
    venue: 'Ground',
    dressCode: '',
    startAt: 'not-a-date',
    doorsAt: '',
    durationLabel: '',
    status: 'published',
    artworkKey: 'kite',
    featured: false,
    summary: 'Short',
    programNotes: '',
    highlightsText: '',
    tiers: [{ name: 'Pass', description: '', price: '500', capacity: '5', maxPerOrder: '4', soldCount: 10 }],
  });
  assert.ok(eErrs.title);
  assert.ok(eErrs.startAt);
  assert.ok(eErrs.summary);
  assert.ok(eErrs.tier_0_capacity);
});

test('computeOrganizerMetrics tracks pending and completed refunds accurately', () => {
  const bookings: BookingRecord[] = [
    {
      id: 'b1',
      bookingCode: 'JSK-AAAA-1111',
      eventId: 'ev-kite',
      eventTitle: 'Kite Festival 2027',
      eventVenue: 'Lalkothi Heritage Ground',
      eventCity: 'Lalkothi, Jaipur',
      eventStartAt: '2027-01-16T10:00:00+05:30',
      organizerId: 'org-1',
      attendeeUid: 'u1',
      attendeeName: 'Priya Sharma',
      attendeeEmail: 'priya@example.com',
      tierId: 't1',
      tierName: 'General Kite Pass',
      quantity: 2,
      unitPrice: 500,
      subtotal: 1000,
      serviceFee: 40,
      taxAmount: 187,
      totalAmount: 1227,
      status: 'checked_in',
      refundStatus: 'none',
    },
    {
      id: 'b2',
      bookingCode: 'JSK-BBBB-2222',
      eventId: 'ev-kite',
      eventTitle: 'Kite Festival 2027',
      eventVenue: 'Lalkothi Heritage Ground',
      eventCity: 'Lalkothi, Jaipur',
      eventStartAt: '2027-01-16T10:00:00+05:30',
      organizerId: 'org-1',
      attendeeUid: 'u2',
      attendeeName: 'Amit Verma',
      attendeeEmail: 'amit@example.com',
      tierId: 't1',
      tierName: 'General Kite Pass',
      quantity: 1,
      unitPrice: 500,
      subtotal: 500,
      serviceFee: 20,
      taxAmount: 94,
      totalAmount: 614,
      status: 'cancelled',
      refundStatus: 'requested',
      refundAmount: 614,
    },
    {
      id: 'b3',
      bookingCode: 'JSK-CCCC-3333',
      eventId: 'ev-kite',
      eventTitle: 'Kite Festival 2027',
      eventVenue: 'Lalkothi Heritage Ground',
      eventCity: 'Lalkothi, Jaipur',
      eventStartAt: '2027-01-16T10:00:00+05:30',
      organizerId: 'org-1',
      attendeeUid: 'u3',
      attendeeName: 'Neha Singh',
      attendeeEmail: 'neha@example.com',
      tierId: 't1',
      tierName: 'General Kite Pass',
      quantity: 1,
      unitPrice: 500,
      subtotal: 500,
      serviceFee: 20,
      taxAmount: 94,
      totalAmount: 614,
      status: 'cancelled',
      refundStatus: 'refunded',
      refundAmount: 614,
    },
  ];

  const metrics = computeOrganizerMetrics(sampleEvents, bookings);
  assert.equal(metrics.grossRevenue, 1227);
  assert.equal(metrics.checkedInCount, 2);
  assert.equal(metrics.cancelledCount, 2);
  assert.equal(metrics.pendingRefunds, 614);
  assert.equal(metrics.totalRefunded, 614);

  const csv = buildGuestCsv(bookings);
  assert.ok(csv.includes('JSK-AAAA-1111'));
  assert.ok(csv.includes('Refund Status'));
  assert.ok(csv.includes('requested'));
});

test('parseHighlights and slugifyId sanitize input cleanly', () => {
  const items = parseHighlights('Live dhol\n\n  Rooftop DJ \n');
  assert.deepEqual(items, ['Live dhol', 'Rooftop DJ']);
  assert.equal(slugifyId('Kite Festival: 2027!'), 'kite-festival-2027');
});

test('parseQrPassPayload preserves eventId and passSlot for cross-event gate verification', () => {
  assert.deepEqual(parseQrPassPayload('jsk-4f9k-2b7m|kite-festival-2027-lalkothi'), {
    bookingCode: 'JSK-4F9K-2B7M',
    eventId: 'kite-festival-2027-lalkothi',
    passSlot: null,
  });
  assert.deepEqual(parseQrPassPayload('jsk-4f9k-2b7m|ev-1|p02'), {
    bookingCode: 'JSK-4F9K-2B7M',
    eventId: 'ev-1',
    passSlot: 'P02',
  });
  assert.deepEqual(parseQrPassPayload('  VSP-1234-ABCD  '), {
    bookingCode: 'VSP-1234-ABCD',
    eventId: null,
    passSlot: null,
  });
  assert.deepEqual(parseQrPassPayload(''), {
    bookingCode: '',
    eventId: null,
    passSlot: null,
  });
  assert.equal(buildPassTicketId('JSK-4F9K-2B7M', 1), 'JSK-4F9K-2B7M-P01');
  assert.equal(buildPassTicketId('JSK-4F9K-2B7M', 3), 'JSK-4F9K-2B7M-P03');
  assert.equal(buildQrPassPayload('jsk-4f9k-2b7m', 'ev-1', 2), 'JSK-4F9K-2B7M|ev-1|P02');
  assert.notEqual(
    buildQrPassPayload('JSK-4F9K-2B7M', 'ev-1', 1),
    buildQrPassPayload('JSK-4F9K-2B7M', 'ev-1', 2)
  );
});

test('buildGuestCsv neutralizes spreadsheet formula injection and quotes CR characters', () => {
  const malicious: BookingRecord[] = [
    {
      id: 'bm1',
      bookingCode: 'JSK-TEST-0001',
      eventId: 'ev-kite',
      eventTitle: '=HYPERLINK("http://evil.example","Click")',
      eventVenue: 'Venue',
      eventCity: 'Jaipur',
      eventStartAt: '2027-01-16T10:00:00+05:30',
      organizerId: 'org-1',
      attendeeUid: 'u1',
      attendeeName: '+cmd|calc',
      attendeeEmail: '@SUM(1+1)',
      tierId: 't1',
      tierName: 'Line1\rLine2',
      quantity: 1,
      unitPrice: 500,
      subtotal: 500,
      serviceFee: 20,
      taxAmount: 94,
      totalAmount: 614,
      status: 'confirmed',
      refundStatus: 'none',
    },
  ];
  const csv = buildGuestCsv(malicious);
  assert.ok(csv.includes('"\'=HYPERLINK(""http://evil.example"",""Click"")"'));
  assert.ok(csv.includes("'+cmd|calc"));
  assert.ok(csv.includes("'@SUM(1+1)"));
  assert.ok(csv.includes('"Line1\rLine2"'));
});

test('toISTDatetimeLocalValue and parseISTDatetimeLocalToIso round-trip in IST', () => {
  const local = toISTDatetimeLocalValue('2027-01-16T10:00:00+05:30');
  assert.equal(local, '2027-01-16T10:00');
  const iso = parseISTDatetimeLocalToIso(local);
  assert.equal(iso, '2027-01-16T04:30:00.000Z');
  assert.equal(parseISTDatetimeLocalToIso('invalid'), '');
});

test('formatWhatsAppPhone normalizes Indian 10-digit, leading-0, and +91 numbers', () => {
  assert.equal(formatWhatsAppPhone('98290 12345'), '919829012345');
  assert.equal(formatWhatsAppPhone('09829012345'), '919829012345');
  assert.equal(formatWhatsAppPhone('+91 98290-12345'), '919829012345');
});

test('isEventEnded allows ongoing day-of-event sales and blocks past events', () => {
  const start = '2027-01-16T10:00:00+05:30';
  const startMs = new Date(start).getTime();
  assert.equal(isEventEnded({ startAt: start, durationLabel: '7 Hours' }, startMs + 2 * 3600_000), false);
  assert.equal(isEventEnded({ startAt: start, durationLabel: '7 Hours' }, startMs + 8 * 3600_000), true);
  assert.equal(isEventEnded({ startAt: start, durationLabel: '3h 30m' }, startMs + 4 * 3600_000), true);
});

test('validateQueryForm rejects alphabetic characters in phone number', () => {
  const errs = validateQueryForm({
    name: 'Rahul Yadav',
    email: 'rahul@example.com',
    phone: 'call 9829012345',
    eventType: 'Kite Festival 2027 Pass',
    message: 'Need details about group passes for Jaipur.',
  });
  assert.ok(errs.phone);
});

test('validateEventDraft rejects blank tier price/capacity and oversized metadata/highlights', () => {
  const errs = validateEventDraft({
    title: 'Valid Event Title',
    subtitle: 'Valid subtitle',
    organizerName: 'Narendra Singh Kajla',
    category: 'festival',
    city: 'Lalkothi, Jaipur',
    venue: 'Jaipur Ground',
    dressCode: 'x'.repeat(81),
    startAt: '2027-01-16T10:00',
    doorsAt: 'x'.repeat(41),
    durationLabel: 'x'.repeat(41),
    status: 'published',
    artworkKey: 'kite',
    featured: false,
    summary: 'A valid summary long enough to pass validation.',
    programNotes: '',
    highlightsText: Array.from({ length: 9 }, (_, i) => `Item ${i}`).join('\n'),
    tiers: [
      {
        name: 'General Pass',
        description: 'x'.repeat(241),
        price: '   ',
        capacity: '',
        maxPerOrder: '',
      },
    ],
  });
  assert.ok(errs.dressCode);
  assert.ok(errs.doorsAt);
  assert.ok(errs.durationLabel);
  assert.ok(errs.highlights);
  assert.ok(errs.tier_0_description);
  assert.ok(errs.tier_0_price);
  assert.ok(errs.tier_0_capacity);
  assert.ok(errs.tier_0_max);
});

test('TBA event helpers hide unconfirmed date, venue, and price for Kite Festival 2027', () => {
  const tbaEvent = {
    id: KITE_FESTIVAL_ID,
    startAt: '2027-01-16T10:00:00+05:30',
    venue: 'Jaipur (Venue To Be Announced)',
    city: 'Jaipur, Rajasthan',
    minPrice: 0,
    isPreview: true,
  };
  assert.equal(isEventTba(tbaEvent), true);
  assert.equal(formatEventDisplayDate(tbaEvent), 'Date TBA');
  assert.equal(formatEventDisplayShortDate(tbaEvent), 'TBA');
  assert.equal(formatEventDisplayVenue(tbaEvent), 'Jaipur, Rajasthan · Venue TBA');
  assert.equal(formatEventDisplayPrice(tbaEvent), 'Price TBA');

  const confirmedEvent = {
    id: 'confirmed-wedding',
    startAt: '2027-02-20T18:00:00+05:30',
    venue: 'Amber Heritage Mandap',
    city: 'Jaipur',
    minPrice: 1200,
    isPreview: false,
  };
  assert.equal(isEventTba(confirmedEvent), false);
  assert.equal(formatEventDisplayVenue(confirmedEvent), 'Amber Heritage Mandap, Jaipur');
  assert.match(formatEventDisplayPrice(confirmedEvent), /1,200/);
});

test('parseHashRoute and buildHashUrl handle all public, partner, and legal routes', () => {
  assert.deepEqual(parseHashRoute(''), { view: 'program', path: '/', anchor: undefined });
  assert.deepEqual(parseHashRoute('#/events'), { view: 'program', path: '/events', anchor: undefined });
  assert.deepEqual(parseHashRoute('#/#venue-query'), { view: 'program', path: '/', anchor: 'venue-query' });
  assert.deepEqual(parseHashRoute('#/kite-festival'), {
    view: 'detail',
    path: '/kite-festival',
    eventId: KITE_FESTIVAL_ID,
  });
  assert.deepEqual(parseHashRoute('#/events/sample-gala'), {
    view: 'detail',
    path: '/events/sample-gala',
    eventId: 'sample-gala',
  });
  assert.deepEqual(parseHashRoute('#/partners'), { view: 'partners', path: '/partners' });
  assert.deepEqual(parseHashRoute('#/about'), { view: 'about', path: '/about' });
  assert.deepEqual(parseHashRoute('#/login'), { view: 'customer_login', path: '/login' });
  assert.deepEqual(parseHashRoute('#/dashboard'), { view: 'customer_dashboard', path: '/dashboard' });
  assert.deepEqual(parseHashRoute('#/my-passes'), { view: 'customer_dashboard', path: '/dashboard' });
  assert.deepEqual(parseHashRoute('#/admin/login'), { view: 'admin_login', path: '/admin/login' });
  assert.deepEqual(parseHashRoute('#/admin'), { view: 'admin_dashboard', path: '/admin' });
  assert.deepEqual(parseHashRoute('#/organizer'), { view: 'admin_dashboard', path: '/admin' });
  assert.deepEqual(parseHashRoute('#/staff/login'), { view: 'staff_login', path: '/staff/login' });
  assert.deepEqual(parseHashRoute('#/staff'), { view: 'staff_dashboard', path: '/staff' });
  assert.deepEqual(parseHashRoute('#/privacy'), { view: 'policy', path: '/policies/privacy', slug: 'privacy' });
  assert.deepEqual(parseHashRoute('#/terms'), { view: 'policy', path: '/policies/terms', slug: 'terms' });
  assert.deepEqual(parseHashRoute('#/policies/force-majeure'), {
    view: 'policy',
    path: '/policies/force-majeure',
    slug: 'force-majeure',
  });
  assert.deepEqual(parseHashRoute('#/refund-policy'), {
    view: 'policy',
    path: '/policies/refund-policy',
    slug: 'refund-policy',
  });
  assert.deepEqual(parseHashRoute('#/event-rules'), {
    view: 'policy',
    path: '/policies/event-rules',
    slug: 'event-rules',
  });
  assert.equal(buildHashUrl('/events/sample-gala'), '#/events/sample-gala');
  assert.equal(buildHashUrl('/', 'venue-query'), '#/#venue-query');
});

test('Browser History routing produces clean URLs without /#/ and handles subpaths + legacy hash upgrades', () => {
  assert.equal(getAppBasePath('/'), '');
  assert.equal(getAppBasePath('./'), '');
  assert.equal(getAppBasePath('/Kiteevents/'), '/Kiteevents');

  assert.deepEqual(parseLocationRoute('/events', '', '/'), {
    route: { view: 'program', path: '/events', anchor: undefined },
    fromLegacyHash: false,
  });
  assert.deepEqual(parseLocationRoute('/events/', '', '/'), {
    route: { view: 'program', path: '/events', anchor: undefined },
    fromLegacyHash: false,
  });
  assert.deepEqual(parseLocationRoute('/events/sample-gala', '', '/'), {
    route: { view: 'detail', path: '/events/sample-gala', eventId: 'sample-gala' },
    fromLegacyHash: false,
  });
  assert.deepEqual(parseLocationRoute('/policies/privacy', '', '/'), {
    route: { view: 'policy', path: '/policies/privacy', slug: 'privacy' },
    fromLegacyHash: false,
  });
  assert.deepEqual(parseLocationRoute('/', '#venue-query', '/'), {
    route: { view: 'program', path: '/', anchor: 'venue-query' },
    fromLegacyHash: false,
  });
  // Subpath (GitHub Pages)
  assert.deepEqual(parseLocationRoute('/Kiteevents/events/sample-gala', '', '/Kiteevents/'), {
    route: { view: 'detail', path: '/events/sample-gala', eventId: 'sample-gala' },
    fromLegacyHash: false,
  });
  // Legacy /#/ bookmark auto-upgrade signal
  assert.deepEqual(parseLocationRoute('/', '#/events/sample-gala', '/'), {
    route: { view: 'detail', path: '/events/sample-gala', eventId: 'sample-gala' },
    fromLegacyHash: true,
  });
  assert.deepEqual(parseLocationRoute('/Kiteevents/', '#/admin', '/Kiteevents/'), {
    route: { view: 'admin_dashboard', path: '/admin' },
    fromLegacyHash: true,
  });

  // Clean URL building
  assert.equal(buildRouteUrl('/', undefined, '/'), '/');
  assert.equal(buildRouteUrl('/events', undefined, '/'), '/events');
  assert.equal(buildRouteUrl('/events/sample-gala', undefined, '/'), '/events/sample-gala');
  assert.equal(buildRouteUrl('/', 'venue-query', '/'), '/#venue-query');
  assert.equal(buildRouteUrl('/policies/privacy', undefined, '/'), '/policies/privacy');
  assert.equal(buildRouteUrl('/', undefined, '/Kiteevents/'), '/Kiteevents/');
  assert.equal(buildRouteUrl('/events/sample-gala', undefined, '/Kiteevents/'), '/Kiteevents/events/sample-gala');
  assert.deepEqual(parseAppPath('/admin/'), { view: 'admin_dashboard', path: '/admin' });
});

test('official founders names (with &) and all 16 legal policy starter drafts are complete', () => {
  assert.equal(FOUNDER_NAME, 'Narendra Singh Kajla');
  assert.equal(CO_FOUNDER_NAME, 'Sourabh Singh Chouhan');
  assert.equal(FOUNDERS_NAMES, 'Narendra Singh Kajla & Sourabh Singh Chouhan');
  assert.equal(LEGAL_POLICIES.length, 16);
  const slugs = new Set(LEGAL_POLICIES.map((p) => p.slug));
  assert.equal(slugs.size, 16);
  for (const policy of LEGAL_POLICIES) {
    assert.ok(policy.title.length > 5);
    assert.ok(policy.sections.length > 0);
    assert.equal(policy.isDraftPendingLegalReview, true);
  }
  assert.equal(MANDATORY_CHECKOUT_POLICIES.length, 5);
  for (const item of MANDATORY_CHECKOUT_POLICIES) {
    assert.ok(slugs.has(item.slug), `Missing mandatory checkout policy slug: ${item.slug}`);
  }
});

test('consolidated single checkbox consent requires active acceptance and detects policy version drift', () => {
  const unchecked = buildConsolidatedConsent(false, false);
  assert.equal(areMandatoryConsentsChecked(unchecked), false);
  assert.equal(unchecked.termsAccepted, false);
  assert.equal(unchecked.refundPolicyAccepted, false);

  const checked = buildConsolidatedConsent(true, false);
  assert.equal(areMandatoryConsentsChecked(checked), true);
  assert.equal(checked.marketingOptIn, false);
  assert.equal(areMandatoryConsentsChecked({ ...checked, acceptedAllPolicies: false }), false);
  assert.equal(areMandatoryConsentsChecked({ ...checked, eventRulesAccepted: false }), false);

  const sig1 = computePolicyVersionSignature({ terms: '1.0', privacy: '1.0', 'refund-policy': '1.0' });
  const sig2 = computePolicyVersionSignature({ privacy: '1.0', 'refund-policy': '1.0', terms: '1.0' });
  const sig3 = computePolicyVersionSignature({ terms: '1.1', privacy: '1.0', 'refund-policy': '1.0' });
  assert.equal(sig1, sig2);
  assert.notEqual(sig1, sig3);
});

test('fuzz & regression: validateBookingForm safely rejects fractional, NaN, Infinity, negative, control-char, and oversized inputs', () => {
  const openTier: TicketTier = { ...sampleTier, soldCount: 100 };
  const badQuantities = [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 999];
  for (const qty of badQuantities) {
    const errs = validateBookingForm({
      attendeeName: 'Aarav Mehta',
      attendeeEmail: 'aarav@example.com',
      quantity: qty,
      tier: openTier,
    });
    assert.ok(errs.quantity, `Expected quantity error for ${String(qty)}`);
  }

  const ctrlErr = validateBookingForm({
    attendeeName: 'Bad\u0000Name',
    attendeeEmail: 'aarav@example.com',
    quantity: 1,
    tier: openTier,
  });
  assert.ok(ctrlErr.attendeeName);

  const blankErr = validateBookingForm({
    attendeeName: '     ',
    attendeeEmail: 'bad-email',
    quantity: 1,
    tier: openTier,
  });
  assert.ok(blankErr.attendeeName);
  assert.ok(blankErr.attendeeEmail);

  const csvSafe = buildGuestCsv([
    {
      id: 'b-fuzz',
      bookingCode: 'JSK-FUZZ-0001',
      eventId: 'ev-1',
      eventTitle: '=CMD|"/C calc"!A0',
      eventVenue: 'V',
      eventCity: 'Jaipur',
      eventStartAt: '2027-01-20T10:00:00Z',
      organizerId: 'a1',
      attendeeUid: 'u1',
      attendeeName: "'; DROP TABLE users; --",
      attendeeEmail: 'a@example.com',
      tierId: 't1',
      tierName: 'Gen',
      quantity: 1,
      unitPrice: 500,
      subtotal: 500,
      serviceFee: 20,
      taxAmount: 94,
      totalAmount: 614,
      status: 'confirmed',
    },
  ]);
  assert.ok(csvSafe.includes("'=CMD"));
  assert.ok(csvSafe.includes("''") || csvSafe.includes("'; DROP TABLE"));
});

test('event bookability and booking cancellation/refund transitions are strictly guarded', () => {
  assert.equal(isEventBookableStatus('published'), true);
  assert.equal(isEventBookableStatus('postponed'), false);
  assert.equal(isEventBookableStatus('cancelled'), false);
  assert.equal(isEventBookableStatus('draft'), false);
  assert.equal(isEventBookableStatus('archived'), false);

  assert.equal(canCustomerCancelBooking({ status: 'confirmed' }), true);
  assert.equal(canCustomerCancelBooking({ status: 'checked_in' }), false);
  assert.equal(canCustomerCancelBooking({ status: 'cancelled' }), false);

  assert.equal(canAdminProcessRefund({ status: 'confirmed', refundStatus: 'none' }), true);
  assert.equal(canAdminProcessRefund({ status: 'cancelled', refundStatus: 'requested' }), true);
  assert.equal(canAdminProcessRefund({ status: 'cancelled', refundStatus: 'refunded' }), false);
  assert.equal(canAdminProcessRefund({ status: 'checked_in', refundStatus: 'none' }), false);
});

test('hasStaffPermission enforces strict Admin vs assigned active Staff separation', () => {
  const activeStaff = {
    uid: 'staff-1',
    email: 'staff@example.com',
    displayName: 'Gate Staff',
    title: 'Check-In Lead',
    active: true,
    permissions: ['checkin.manage' as const, 'bookings.view' as const],
    assignedBy: 'admin-1',
    assignedByEmail: 'admin@example.com',
  };
  assert.equal(hasStaffPermission(true, null, 'refunds.process'), true);
  assert.equal(hasStaffPermission(false, activeStaff, 'checkin.manage'), true);
  assert.equal(hasStaffPermission(false, activeStaff, 'refunds.process'), false);
  assert.equal(hasStaffPermission(false, { ...activeStaff, active: false }, 'checkin.manage'), false);
  assert.equal(hasStaffPermission(false, null, 'events.view'), false);
});

test('generateQueryRefCode and computeFinancialSummary work deterministically', () => {
  const ref = generateQueryRefCode(101);
  assert.match(ref, /^QRY-[A-Z2-9]{6}$/);
  assert.equal(generateQueryRefCode(101), ref);

  const summary = computeFinancialSummary([
    {
      id: 'b1',
      bookingCode: 'JSK-AAAA-1111',
      eventId: 'ev-1',
      eventTitle: 'Test',
      eventVenue: 'V',
      eventCity: 'Jaipur',
      eventStartAt: '2027-01-20T10:00:00Z',
      organizerId: 'a1',
      attendeeUid: 'u1',
      attendeeName: 'A',
      attendeeEmail: 'a@example.com',
      tierId: 't1',
      tierName: 'Gen',
      quantity: 2,
      unitPrice: 500,
      subtotal: 1000,
      serviceFee: 40,
      taxAmount: 187,
      totalAmount: 1227,
      status: 'confirmed',
    },
    {
      id: 'b2',
      bookingCode: 'JSK-BBBB-2222',
      eventId: 'ev-1',
      eventTitle: 'Test',
      eventVenue: 'V',
      eventCity: 'Jaipur',
      eventStartAt: '2027-01-20T10:00:00Z',
      organizerId: 'a1',
      attendeeUid: 'u2',
      attendeeName: 'B',
      attendeeEmail: 'b@example.com',
      tierId: 't1',
      tierName: 'Gen',
      quantity: 1,
      unitPrice: 500,
      subtotal: 500,
      serviceFee: 20,
      taxAmount: 94,
      totalAmount: 614,
      status: 'cancelled',
      refundStatus: 'refunded',
      refundAmount: 614,
    },
  ]);
  assert.equal(summary.grossSubtotal, 1000);
  assert.equal(summary.serviceFees, 40);
  assert.equal(summary.gstAmount, 187);
  assert.equal(summary.grossTotal, 1227);
  assert.equal(summary.totalRefunded, 614);
  assert.equal(summary.netTotal, 613);
});

test('resolvePaymentGateway falls back safely to manual_preview when Razorpay keys are absent', async () => {
  const fallback = resolvePaymentGateway({ provider: 'razorpay' });
  assert.equal(fallback.adapter.id, 'manual_preview');
  assert.equal(fallback.isLiveReady, false);

  const ready = resolvePaymentGateway({
    provider: 'razorpay',
    razorpayKeyId: 'rzp_test_example',
    apiBaseUrl: 'https://api.example.com',
  });
  assert.equal(ready.adapter.id, 'razorpay');
  assert.equal(ready.isLiveReady, true);

  const result = await manualPreviewAdapter.startCheckout(
    {
      localOrderRef: 'TEST-123',
      eventId: 'ev-1',
      eventTitle: 'Test Event',
      tierId: 't-1',
      tierName: 'General',
      quantity: 1,
      amountINR: 500,
      amountPaise: 50000,
      currency: 'INR',
      buyerName: 'Test Guest',
      buyerEmail: 'guest@example.com',
    },
    { provider: 'manual_preview' }
  );
  assert.equal(result.canIssuePass, true);
  assert.equal(result.status, 'not_required');
  assert.equal(result.gatewayOrderId, 'PREVIEW-TEST-123');
});

test('per-ticket slot check-in lifecycle, duplicate/invalid rejection, undo, and legacy compatibility', () => {
  assert.deepEqual(buildAllPassSlots(4), ['P01', 'P02', 'P03', 'P04']);
  assert.equal(isValidPassSlotForQuantity('p02', 4), true);
  assert.equal(isValidPassSlotForQuantity('P05', 4), false);
  assert.equal(isValidPassSlotForQuantity('P00', 4), false);
  assert.equal(isValidPassSlotForQuantity('BAD', 4), false);

  // Legacy compatibility when checkedInSlots is absent
  assert.deepEqual(normalizeCheckedInSlots({ quantity: 3, status: 'confirmed' }), []);
  assert.deepEqual(normalizeCheckedInSlots({ quantity: 3, status: 'checked_in' }), ['P01', 'P02', 'P03']);
  assert.deepEqual(
    normalizeCheckedInSlots({ quantity: 3, status: 'confirmed', checkedInSlots: ['p02', 'P02', 'P01', 'P99'] }),
    ['P01', 'P02']
  );

  // Full 4-ticket partial check-in flow
  let b: Pick<BookingRecord, 'quantity' | 'status' | 'checkedInSlots'> = {
    quantity: 4,
    status: 'confirmed',
    checkedInSlots: [],
  };
  assert.equal(getPassSlotStatus(b, 'P01'), 'valid');
  assert.equal(getPassSlotStatus(b, 'P05'), 'invalid_slot');

  const s1 = applySlotCheckIn(b, 'p01');
  assert.equal(s1.ok, true);
  assert.deepEqual(s1.nextSlots, ['P01']);
  assert.equal(s1.nextStatus, 'confirmed');
  b = { ...b, checkedInSlots: s1.nextSlots, status: s1.nextStatus };

  // Duplicate P01 scan must be rejected
  const dup = applySlotCheckIn(b, 'P01');
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'already_checked_in');
  assert.equal(getPassSlotStatus(b, 'P01'), 'checked_in');
  assert.equal(getPassSlotStatus(b, 'P02'), 'valid');

  // Invalid slot P05 must be rejected
  const bad = applySlotCheckIn(b, 'P05');
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'invalid_slot');

  // Remaining passes check in cleanly and auto-promote booking to checked_in on 4/4
  const s2 = applySlotCheckIn(b, 'P02');
  b = { ...b, checkedInSlots: s2.nextSlots, status: s2.nextStatus };
  const s3 = applySlotCheckIn(b, 'P03');
  b = { ...b, checkedInSlots: s3.nextSlots, status: s3.nextStatus };
  assert.equal(b.status, 'confirmed');
  const s4 = applySlotCheckIn(b, 'P04');
  assert.equal(s4.ok, true);
  assert.deepEqual(s4.nextSlots, ['P01', 'P02', 'P03', 'P04']);
  assert.equal(s4.nextStatus, 'checked_in');
  b = { ...b, checkedInSlots: s4.nextSlots, status: s4.nextStatus };

  // Undo P02 reverts booking back to confirmed while preserving P01, P03, P04
  const u2 = applySlotUndo(b, 'P02');
  assert.equal(u2.ok, true);
  assert.deepEqual(u2.nextSlots, ['P01', 'P03', 'P04']);
  assert.equal(u2.nextStatus, 'confirmed');
  b = { ...b, checkedInSlots: u2.nextSlots, status: u2.nextStatus };

  // Undoing P02 twice must fail cleanly
  const u2Again = applySlotUndo(b, 'P02');
  assert.equal(u2Again.ok, false);
  assert.equal(u2Again.reason, 'not_checked_in');

  // Cancelled booking rejects both check-in and undo
  const cancelled: Pick<BookingRecord, 'quantity' | 'status' | 'checkedInSlots'> = {
    quantity: 2,
    status: 'cancelled',
    checkedInSlots: [],
  };
  assert.equal(applySlotCheckIn(cancelled, 'P01').reason, 'cancelled');
  assert.equal(applySlotUndo(cancelled, 'P01').reason, 'cancelled');
});

test('regression: firestore.rules enforces per-ticket uniqueness, slot bounds, cancel guard, and isNotDeactivated', () => {
  const rules = fs.readFileSync('firestore.rules', 'utf8');
  assert.ok(rules.includes('function isNotDeactivated()'));
  assert.ok(rules.includes("data.get('accountStatus', 'active') != 'deactivated'"));
  assert.ok(rules.includes('function isValidCheckedInSlots(slots, qty)'));
  assert.ok(rules.includes('s.size() == slots.size()'));
  assert.ok(rules.includes("(qty >= 2 || !('P02' in s))"));
  assert.ok(rules.includes("(qty >= 10 || !('P10' in s))"));
  assert.ok(rules.includes("data.get('checkedInSlots', []).size() == 0"));
  assert.ok(rules.includes("(!('checkedInSlots' in ex) || ex.checkedInSlots == null || ex.checkedInSlots.size() == 0)"));
  assert.ok(rules.includes('function isValidSlotCheckIn(ex, inc, changed)'));
  assert.ok(rules.includes('function isValidSlotUndo(ex, inc, changed)'));
  assert.ok(rules.includes('function isValidBookingUpdate(bookingId, ex, inc)'));
  assert.ok(rules.includes('// Action 6: Atomic per-ticket slot check-in'));
  assert.ok(rules.includes('// Action 7: Atomic per-ticket slot undo'));
  assert.ok(rules.includes("changed.hasOnly(['checkedInSlots', 'status', 'checkedInAt', 'updatedAt'])"));
  assert.ok(rules.match(/isNotDeactivated\(\)/g)!.length >= 8);
});
