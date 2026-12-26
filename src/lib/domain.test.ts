import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOKING_CODE_REGEX,
  buildGuestCsv,
  calculatePricing,
  computeOrganizerMetrics,
  filterAndSortEvents,
  generateBookingCode,
  getTierAvailability,
  parseHighlights,
  slugifyId,
  validateBookingForm,
  validateEventDraft,
} from './domain';
import type { BookingRecord, EventRecord, TicketTier } from '../types';

const sampleTier: TicketTier = {
  id: 'tier-orch',
  eventId: 'ev-1',
  name: 'Orchestra',
  description: 'Center stalls',
  price: 4500,
  capacity: 120,
  soldCount: 112,
  maxPerOrder: 6,
  sortOrder: 1,
  lastBookingId: '',
};

const sampleEvents: EventRecord[] = [
  {
    id: 'ev-1',
    organizerId: 'org-1',
    organizerName: 'Vespera House',
    title: 'Autumn Symphony Gala',
    subtitle: 'Full orchestral evening',
    category: 'gala',
    city: 'Mumbai',
    venue: 'Grand Opera Pavilion',
    dressCode: 'Black tie',
    startAt: '2027-02-14T19:30:00.000Z',
    doorsAt: '6:30 PM',
    durationLabel: '2h 30m',
    status: 'published',
    artworkKey: 'symphony',
    featured: true,
    summary: 'Flagship black-tie gala featuring 70-piece orchestra.',
    programNotes: '',
    highlights: ['Champagne reception'],
    minPrice: 4500,
    totalCapacity: 200,
    totalSold: 120,
    lastBookingId: '',
  },
  {
    id: 'ev-2',
    organizerId: 'org-1',
    organizerName: 'Vespera House',
    title: 'Ragas at Dusk',
    subtitle: 'Sitar and tabla recital',
    category: 'cultural',
    city: 'New Delhi',
    venue: 'Kamani Hall',
    dressCode: 'Formal Indian or cocktail',
    startAt: '2027-01-22T18:30:00.000Z',
    doorsAt: '5:45 PM',
    durationLabel: '2h',
    status: 'published',
    artworkKey: 'sitar',
    featured: false,
    summary: 'Evening heritage showcase celebrating classical strings.',
    programNotes: '',
    highlights: [],
    minPrice: 2400,
    totalCapacity: 150,
    totalSold: 40,
    lastBookingId: '',
  },
  {
    id: 'ev-3',
    organizerId: 'org-1',
    organizerName: 'Vespera House',
    title: 'Candlelight Chamber Quartet',
    subtitle: 'Intimate strings by beeswax light',
    category: 'concert',
    city: 'Bengaluru',
    venue: 'Basalt Atrium',
    dressCode: 'Evening smart',
    startAt: '2027-03-05T20:00:00.000Z',
    doorsAt: '7:15 PM',
    durationLabel: '90m',
    status: 'draft',
    artworkKey: 'candlelight',
    featured: false,
    summary: 'Late-evening chamber repertoire by candlelight.',
    programNotes: '',
    highlights: [],
    minPrice: 1800,
    totalCapacity: 80,
    totalSold: 0,
    lastBookingId: '',
  },
];

test('calculatePricing matches exact integer fee and GST formula', () => {
  const result = calculatePricing(4500, 2);
  assert.equal(result.subtotal, 9000);
  assert.equal(result.serviceFee, 360);
  assert.equal(result.taxAmount, 1685); // round(9360 * 0.18) = round(1684.8) = 1685
  assert.equal(result.totalAmount, 11045);

  const zero = calculatePricing(5000, 0);
  assert.equal(zero.totalAmount, 0);
});

test('getTierAvailability flags low stock and sold out accurately', () => {
  const low = getTierAvailability(sampleTier);
  assert.equal(low.remaining, 8);
  assert.equal(low.maxSelectable, 6);
  assert.equal(low.tone, 'low');

  const soldOut = getTierAvailability({ ...sampleTier, soldCount: 120 });
  assert.equal(soldOut.remaining, 0);
  assert.equal(soldOut.maxSelectable, 0);
  assert.equal(soldOut.tone, 'soldout');
  assert.equal(soldOut.label, 'Sold Out');
});

test('filterAndSortEvents filters by category, city, search, and sorts correctly', () => {
  const cultural = filterAndSortEvents(sampleEvents, {
    category: 'cultural',
    city: 'all',
    search: '',
    sort: 'soonest',
  });
  assert.equal(cultural.length, 1);
  assert.equal(cultural[0].id, 'ev-2');

  const byPrice = filterAndSortEvents(sampleEvents, {
    category: 'all',
    city: 'all',
    search: '',
    sort: 'price_asc',
  });
  assert.deepEqual(
    byPrice.map((e) => e.id),
    ['ev-3', 'ev-2', 'ev-1']
  );

  const search = filterAndSortEvents(sampleEvents, {
    category: 'all',
    city: 'all',
    search: 'opera',
    sort: 'soonest',
  });
  assert.equal(search.length, 1);
  assert.equal(search[0].id, 'ev-1');
});

test('generateBookingCode produces compliant VSP-XXXX-XXXX codes', () => {
  const codeA = generateBookingCode(42);
  const codeB = generateBookingCode(42);
  const codeC = generateBookingCode(99);
  assert.match(codeA, BOOKING_CODE_REGEX);
  assert.equal(codeA, codeB);
  assert.notEqual(codeA, codeC);
});

test('validateBookingForm catches missing guest details and excessive quantity', () => {
  const errs = validateBookingForm({
    attendeeName: 'A',
    attendeeEmail: 'bad-email',
    quantity: 9,
    tier: sampleTier,
  });
  assert.ok(errs.attendeeName);
  assert.ok(errs.attendeeEmail);
  assert.ok(errs.quantity);

  const valid = validateBookingForm({
    attendeeName: 'Aarav Mehta',
    attendeeEmail: 'aarav@example.com',
    quantity: 2,
    tier: sampleTier,
  });
  assert.deepEqual(valid, {});
});

test('validateEventDraft rejects shrinking capacity below sold count and invalid dates', () => {
  const errs = validateEventDraft({
    title: 'Hi',
    subtitle: '',
    organizerName: 'Vespera',
    category: 'concert',
    city: 'Mumbai',
    venue: 'Hall',
    dressCode: '',
    startAt: 'not-a-date',
    doorsAt: '',
    durationLabel: '',
    status: 'published',
    artworkKey: 'symphony',
    featured: false,
    summary: 'Short',
    programNotes: '',
    highlightsText: '',
    tiers: [{ name: 'VIP', description: '', price: '5000', capacity: '5', maxPerOrder: '4', soldCount: 10 }],
  });
  assert.ok(errs.title);
  assert.ok(errs.startAt);
  assert.ok(errs.summary);
  assert.ok(errs.tier_0_capacity);
});

test('computeOrganizerMetrics aggregates revenue excluding cancelled bookings', () => {
  const bookings: BookingRecord[] = [
    {
      id: 'b1',
      bookingCode: 'VSP-AAAA-1111',
      eventId: 'ev-1',
      eventTitle: 'Autumn Symphony Gala',
      eventVenue: 'Grand Opera Pavilion',
      eventCity: 'Mumbai',
      eventStartAt: '2027-02-14T19:30:00.000Z',
      organizerId: 'org-1',
      attendeeUid: 'u1',
      attendeeName: 'Priya Nair',
      attendeeEmail: 'priya@example.com',
      tierId: 't1',
      tierName: 'Orchestra',
      quantity: 2,
      unitPrice: 4500,
      subtotal: 9000,
      serviceFee: 360,
      taxAmount: 1685,
      totalAmount: 11045,
      status: 'checked_in',
    },
    {
      id: 'b2',
      bookingCode: 'VSP-BBBB-2222',
      eventId: 'ev-1',
      eventTitle: 'Autumn Symphony Gala',
      eventVenue: 'Grand Opera Pavilion',
      eventCity: 'Mumbai',
      eventStartAt: '2027-02-14T19:30:00.000Z',
      organizerId: 'org-1',
      attendeeUid: 'u2',
      attendeeName: 'Rohan Rao',
      attendeeEmail: 'rohan@example.com',
      tierId: 't1',
      tierName: 'Orchestra',
      quantity: 1,
      unitPrice: 4500,
      subtotal: 4500,
      serviceFee: 180,
      taxAmount: 842,
      totalAmount: 5522,
      status: 'cancelled',
    },
  ];
  const metrics = computeOrganizerMetrics(sampleEvents, bookings);
  assert.equal(metrics.totalEvents, 3);
  assert.equal(metrics.publishedEvents, 2);
  assert.equal(metrics.grossRevenue, 11045);
  assert.equal(metrics.checkedInCount, 2);
  assert.equal(metrics.ticketsSold, 160);
  assert.equal(metrics.totalCapacity, 430);
  assert.equal(metrics.sellThroughPct, 37);

  const csv = buildGuestCsv(bookings);
  assert.ok(csv.includes('VSP-AAAA-1111'));
  assert.ok(csv.includes('Priya Nair'));
});

test('parseHighlights and slugifyId sanitize input cleanly', () => {
  const items = parseHighlights('Opening quartet\n\n  Intermission salon \n');
  assert.deepEqual(items, ['Opening quartet', 'Intermission salon']);
  assert.equal(slugifyId('Nocturne Gala: 2027!'), 'nocturne-gala-2027');
});
