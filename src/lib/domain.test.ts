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
  generateBookingCode,
  getTierAvailability,
  parseHighlights,
  slugifyId,
  validateBookingForm,
  validateEventDraft,
  validateQueryForm,
} from './domain';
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
