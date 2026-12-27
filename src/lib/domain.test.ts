import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOKING_CODE_REGEX,
  buildGuestCsv,
  calculatePricing,
  computeOrganizerMetrics,
  extractBookingCodeFromQr,
  filterAndSortEvents,
  formatCategoryLabel,
  formatEventDisplayDate,
  formatEventDisplayPrice,
  formatEventDisplayShortDate,
  formatEventDisplayVenue,
  formatWhatsAppPhone,
  generateBookingCode,
  getTierAvailability,
  isEventEnded,
  isEventTba,
  KITE_FESTIVAL_ID,
  parseHighlights,
  parseISTDatetimeLocalToIso,
  parseQrPassPayload,
  slugifyId,
  toISTDatetimeLocalValue,
  validateBookingForm,
  validateEventDraft,
  validateQueryForm,
} from './domain';
import { buildHashUrl, parseHashRoute } from './router';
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
  assert.equal(formatCategoryLabel('festival'), 'Kite Festival');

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

test('parseQrPassPayload preserves eventId for cross-event gate verification', () => {
  assert.deepEqual(parseQrPassPayload('jsk-4f9k-2b7m|kite-festival-2027-lalkothi'), {
    bookingCode: 'JSK-4F9K-2B7M',
    eventId: 'kite-festival-2027-lalkothi',
  });
  assert.deepEqual(parseQrPassPayload('  VSP-1234-ABCD  '), {
    bookingCode: 'VSP-1234-ABCD',
    eventId: null,
  });
  assert.deepEqual(parseQrPassPayload(''), {
    bookingCode: '',
    eventId: null,
  });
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
  assert.equal(formatEventDisplayDate(tbaEvent), 'January 2027 · Date TBA');
  assert.equal(formatEventDisplayShortDate(tbaEvent), 'Jan 2027 · TBA');
  assert.equal(formatEventDisplayVenue(tbaEvent), 'Jaipur · Venue TBA');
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
  assert.deepEqual(parseHashRoute('#/my-passes'), { view: 'tickets', path: '/my-passes' });
  assert.deepEqual(parseHashRoute('#/organizer'), { view: 'organizer', path: '/organizer' });
  assert.deepEqual(parseHashRoute('#/privacy'), { view: 'policy', path: '/privacy', slug: 'privacy' });
  assert.deepEqual(parseHashRoute('#/terms'), { view: 'policy', path: '/terms', slug: 'terms' });
  assert.deepEqual(parseHashRoute('#/refund-policy'), {
    view: 'policy',
    path: '/refund-policy',
    slug: 'refund-policy',
  });
  assert.deepEqual(parseHashRoute('#/event-rules'), {
    view: 'policy',
    path: '/event-rules',
    slug: 'event-rules',
  });
  assert.equal(buildHashUrl('/events/sample-gala'), '#/events/sample-gala');
  assert.equal(buildHashUrl('/', 'venue-query'), '#/#venue-query');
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

test('calculatePricing handles zero-price and half-rupee rounding consistently with rules', () => {
  const free = calculatePricing(0, 5);
  assert.equal(free.subtotal, 0);
  assert.equal(free.serviceFee, 0);
  assert.equal(free.taxAmount, 0);
  assert.equal(free.totalAmount, 0);

  // subtotal = 125, serviceFee = round(5) = 5, tax = round(130 * 0.18) = round(23.4) = 23
  const edge = calculatePricing(125, 1);
  assert.equal(edge.subtotal, 125);
  assert.equal(edge.serviceFee, 5);
  assert.equal(edge.taxAmount, 23);
  assert.equal(edge.totalAmount, 153);

  // Non-Kite event with TBA venue should still be detected as TBA
  assert.equal(
    isEventTba({
      id: 'winter-gala-2027',
      venue: 'Jaipur (TBA)',
      minPrice: 0,
      isPreview: false,
    }),
    true
  );
  assert.equal(
    isEventTba({
      id: KITE_FESTIVAL_ID,
      venue: 'Jaipur Confirmed Grounds',
      minPrice: 500,
      isPreview: false,
    }),
    false
  );
});
