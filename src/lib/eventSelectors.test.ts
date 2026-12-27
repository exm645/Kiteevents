import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEnquiryEventOptions,
  buildPartnerEventOptions,
  deriveCategoryTabs,
  getDynamicSeasonLabel,
  pickDynamicHighlights,
  pickRelatedEvents,
  pickSpotlightEvent,
} from './eventSelectors';
import type { EventRecord } from '../types';

function makeEvent(overrides: Partial<EventRecord> & { id: string }): EventRecord {
  return {
    organizerId: 'org-1',
    organizerName: 'JASHNIKA EVENTS',
    title: overrides.id,
    subtitle: 'Curated edition',
    category: 'cultural',
    city: 'Jaipur, Rajasthan',
    venue: 'Grand Courtyard',
    dressCode: 'Festive',
    startAt: '2027-03-10T18:00:00+05:30',
    doorsAt: '2027-03-10T17:00:00+05:30',
    durationLabel: '4 hrs',
    status: 'published',
    artworkKey: 'gala',
    featured: false,
    summary: 'An unforgettable celebration.',
    programNotes: 'Notes',
    highlights: ['Live music'],
    minPrice: 999,
    totalCapacity: 200,
    totalSold: 10,
    lastBookingId: '',
    ...overrides,
  };
}

test('pickSpotlightEvent prioritizes featured active, then soonest active, then latest ended, then null', () => {
  const now = new Date('2027-01-01T00:00:00Z').getTime();
  assert.equal(pickSpotlightEvent([], now), null);

  const pastFeatured = makeEvent({
    id: 'past-featured',
    featured: true,
    startAt: '2026-12-01T18:00:00+05:30',
  });
  const soonest = makeEvent({
    id: 'soonest',
    featured: false,
    startAt: '2027-01-20T18:00:00+05:30',
  });
  const laterFeatured = makeEvent({
    id: 'later-featured',
    featured: true,
    startAt: '2027-04-15T18:00:00+05:30',
  });

  assert.equal(pickSpotlightEvent([pastFeatured, soonest, laterFeatured], now)?.id, 'later-featured');
  assert.equal(pickSpotlightEvent([pastFeatured, soonest], now)?.id, 'soonest');
  assert.equal(pickSpotlightEvent([pastFeatured], now)?.id, 'past-featured');
});

test('deriveCategoryTabs returns All Events plus only active categories with counts', () => {
  const events = [
    makeEvent({ id: 'a', category: 'concert' }),
    makeEvent({ id: 'b', category: 'concert' }),
    makeEvent({ id: 'c', category: 'festival' }),
  ];
  const tabs = deriveCategoryTabs(events);
  assert.deepEqual(tabs, [
    { value: 'all', label: 'All Events', count: 3 },
    { value: 'concert', label: 'Concerts', count: 2 },
    { value: 'festival', label: 'Festivals', count: 1 },
  ]);
});

test('getDynamicSeasonLabel adapts cleanly to 0, 1, or multiple event years', () => {
  assert.equal(getDynamicSeasonLabel([]), 'Jaipur, Rajasthan');
  assert.equal(
    getDynamicSeasonLabel([makeEvent({ id: 'y1', startAt: '2028-02-01T18:00:00+05:30' })]),
    'Jaipur, Rajasthan · Season 2028'
  );
  assert.equal(
    getDynamicSeasonLabel([
      makeEvent({ id: 'y1', startAt: '2027-12-01T18:00:00+05:30' }),
      makeEvent({ id: 'y2', startAt: '2028-01-20T18:00:00+05:30' }),
    ]),
    'Jaipur, Rajasthan · 2027–2028'
  );
});

test('pickDynamicHighlights and pickRelatedEvents exclude current event and prioritize upcoming', () => {
  const now = new Date('2027-01-01T00:00:00Z').getTime();
  const ev1 = makeEvent({ id: 'main', category: 'concert', startAt: '2027-02-01T18:00:00+05:30' });
  const ev2 = makeEvent({ id: 'same-cat', category: 'concert', startAt: '2027-05-01T18:00:00+05:30' });
  const ev3 = makeEvent({ id: 'other-cat', category: 'wedding', startAt: '2027-02-15T18:00:00+05:30' });

  const highlights = pickDynamicHighlights([ev1, ev2, ev3], 'main', 3, now);
  assert.deepEqual(
    highlights.map((e) => e.id),
    ['other-cat', 'same-cat']
  );

  const related = pickRelatedEvents([ev1, ev2, ev3], 'main', 'concert', 2, now);
  assert.deepEqual(
    related.map((e) => e.id),
    ['same-cat', 'other-cat']
  );
});

test('buildEnquiryEventOptions and buildPartnerEventOptions include live events plus evergreen choices', () => {
  const events = [
    makeEvent({ id: 'live-1', title: 'Desert Beats Night', venue: 'Royal Lawns' }),
    makeEvent({ id: 'tba-1', title: 'Spring Lantern Fest', venue: 'To Be Announced', minPrice: 0 }),
  ];

  const enquiryOpts = buildEnquiryEventOptions(events);
  assert.ok(enquiryOpts.some((o) => o.startsWith('Desert Beats Night (')));
  assert.ok(enquiryOpts.includes('Spring Lantern Fest (TBA)'));
  assert.ok(enquiryOpts.includes('General Enquiry'));

  const partnerOpts = buildPartnerEventOptions(events);
  assert.ok(partnerOpts.includes('Spring Lantern Fest (Details TBA)'));
  assert.ok(partnerOpts.includes('Multiple / Upcoming Editions'));
});
