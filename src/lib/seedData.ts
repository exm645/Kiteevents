import type { EventRecord, TicketTier } from '../types';

export interface CuratedSeedItem {
  id: string;
  event: Omit<EventRecord, 'id' | 'organizerId' | 'createdAt' | 'updatedAt' | 'isPreview'>;
  tiers: Omit<TicketTier, 'id' | 'eventId' | 'soldCount' | 'lastBookingId'>[];
}

export const CURATED_PROGRAM: CuratedSeedItem[] = [
  {
    id: 'vespera-solstice-symphony-2027',
    event: {
      organizerName: 'Vespera Philharmonic Society',
      title: 'The Winter Solstice Symphony',
      subtitle: 'Mahler’s Fifth performed by a seventy-piece orchestra under gilded balconies',
      category: 'gala',
      city: 'Mumbai',
      venue: 'Royal Opera Pavilion, Girgaon',
      dressCode: 'Black tie',
      startAt: '2027-01-24T19:30:00.000Z',
      doorsAt: '6:30 PM',
      durationLabel: '2h 30m',
      status: 'published',
      artworkKey: 'symphony',
      featured: true,
      summary:
        'An inaugural black-tie benefit uniting principal soloists from Mumbai and Vienna for a complete evening performance of Mahler’s Fifth Symphony, preceded by a private foyer reception.',
      programNotes:
        'Presented in two unhurried acts with a thirty-minute champagne intermission across the marble portico. Proceeds from Patron Boxes directly underwrite youth conservatory fellowships for the 2027 season.',
      highlights: [
        'Opening foyer reception at 6:30 PM with chamber harp accompaniment',
        'Complete Symphony No. 5 in C-sharp minor conducted by Matteo Bellini',
        'Numbered archival libretto printed on cotton stock for every guest',
        'Post-performance salon with principal soloists for Patron Box holders',
      ],
      minPrice: 3500,
      totalCapacity: 240,
      totalSold: 0,
      lastBookingId: '',
    },
    tiers: [
      {
        name: 'Patron Box',
        description: 'Private elevated box seats with foyer champagne service and soloist salon access.',
        price: 18500,
        capacity: 24,
        maxPerOrder: 4,
        sortOrder: 0,
      },
      {
        name: 'Orchestra Stalls',
        description: 'Center-axis stalls offering optimal acoustic balance and unobstructed sightlines.',
        price: 8500,
        capacity: 96,
        maxPerOrder: 6,
        sortOrder: 1,
      },
      {
        name: 'Grand Gallery',
        description: 'Upper horseshoe seating with sweeping views of the hall and stage architecture.',
        price: 3500,
        capacity: 120,
        maxPerOrder: 8,
        sortOrder: 2,
      },
    ],
  },
  {
    id: 'vespera-candlelight-strings-2027',
    event: {
      organizerName: 'Chamber Collective South',
      title: 'Nocturnes by Candlelight',
      subtitle: 'Intimate late-evening string quartet performing Debussy, Ravel, and Philip Glass',
      category: 'concert',
      city: 'Bengaluru',
      venue: 'The Basalt Atrium, Indiranagar',
      dressCode: 'Evening smart',
      startAt: '2027-02-07T20:00:00.000Z',
      doorsAt: '7:15 PM',
      durationLabel: '95 mins',
      status: 'published',
      artworkKey: 'candlelight',
      featured: false,
      summary:
        'Surrounded by six hundred beeswax tapers on a honed black stone floor, four acclaimed string players reimagine late-Romantic and minimalist nocturnal works with zero amplification.',
      programNotes:
        'Acoustic intimacy defines the evening: audience seating curves in three shallow concentric arcs within eight meters of the quartet. Late seating occurs strictly between movements.',
      highlights: [
        'Unamplified acoustic setting inside a timber-and-basalt hall',
        'Complete Ravel String Quartet in F major alongside Glass Company',
        'Complimentary artisanal tea and dark chocolate tasting before doors',
      ],
      minPrice: 2200,
      totalCapacity: 110,
      totalSold: 0,
      lastBookingId: '',
    },
    tiers: [
      {
        name: 'Inner Circle',
        description: 'Front two curved rows within five meters of the quartet.',
        price: 4800,
        capacity: 30,
        maxPerOrder: 4,
        sortOrder: 0,
      },
      {
        name: 'Nave Seating',
        description: 'Unobstructed mid-atrium seating wrapped around the candle perimeter.',
        price: 2200,
        capacity: 80,
        maxPerOrder: 6,
        sortOrder: 1,
      },
    ],
  },
  {
    id: 'vespera-patron-autumn-gala-2027',
    event: {
      organizerName: 'House of Heritage Foundation',
      title: 'The Founders Banquet & Auction',
      subtitle: 'Annual black-tie philanthropic dinner supporting living craft archives',
      category: 'gala',
      city: 'New Delhi',
      venue: 'Bikaner Stone Cloister',
      dressCode: 'Black tie or formal bandhgala',
      startAt: '2027-02-20T19:00:00.000Z',
      doorsAt: '6:15 PM',
      durationLabel: '3h 30m',
      status: 'published',
      artworkKey: 'gala',
      featured: false,
      summary:
        'Two hundred patrons gather beneath illuminated sandstone arches for a five-course seasonal tasting menu, live heritage textile auction, and midnight courtyard recital.',
      programNotes:
        'Curated in partnership with conservation architects and master weavers from Varanasi and Kutch. Each reserved seat receives a printed auction catalogue forty-eight hours in advance.',
      highlights: [
        'Five-course candlelit tasting menu with non-alcoholic pairings',
        'Live auction of twelve commissioned heirloom textiles and sculptures',
        'Private courtyard santoor recital closing the evening at 10:15 PM',
      ],
      minPrice: 12000,
      totalCapacity: 160,
      totalSold: 0,
      lastBookingId: '',
    },
    tiers: [
      {
        name: 'Patron Table Seat',
        description: 'Reserved front-cloister banquet seating with catalogue and cellar pairings.',
        price: 26000,
        capacity: 40,
        maxPerOrder: 6,
        sortOrder: 0,
      },
      {
        name: 'Banquet Guest',
        description: 'Main hall five-course dinner, auction paddle, and courtyard recital.',
        price: 12000,
        capacity: 120,
        maxPerOrder: 8,
        sortOrder: 1,
      },
    ],
  },
  {
    id: 'vespera-ragas-of-dusk-2027',
    event: {
      organizerName: 'Darbar Arts Trust',
      title: 'Ragas of Dusk: Sitar & Tabla',
      subtitle: 'A contemplative recital traversing evening melodies from Yaman to Bageshri',
      category: 'cultural',
      city: 'Kolkata',
      venue: 'Presidency Theatre Hall',
      dressCode: 'Formal Indian or cocktail',
      startAt: '2027-03-04T18:30:00.000Z',
      doorsAt: '5:45 PM',
      durationLabel: '2h 15m',
      status: 'published',
      artworkKey: 'sitar',
      featured: false,
      summary:
        'Master sitarist Pt. Raghavendra Sen and tabla virtuoso Zoya Qureshi present an uninterrupted traditional baithak exploring twilight ragas on an unadorned obsidian stage.',
      programNotes:
        'Set without theatrical excess—a single shaft of amber light frames the ensemble as rhythms evolve from contemplative alaap into brisk drut teentaal.',
      highlights: [
        'Opening lecture-demonstration on twilight raga phrasing at 6:30 PM',
        'Full 90-minute jugalbandi recital in traditional baithak seating',
        'Limited printed liner notes signed by the performing duo',
      ],
      minPrice: 1800,
      totalCapacity: 180,
      totalSold: 0,
      lastBookingId: '',
    },
    tiers: [
      {
        name: 'Front Baithak Lounge',
        description: 'Priority low-cushioned front stalls closest to the stage plinth.',
        price: 4200,
        capacity: 40,
        maxPerOrder: 4,
        sortOrder: 0,
      },
      {
        name: 'Auditorium Center',
        description: 'Center-section tiered velvet seating with crisp acoustic line.',
        price: 2600,
        capacity: 80,
        maxPerOrder: 6,
        sortOrder: 1,
      },
      {
        name: 'Balcony Tier',
        description: 'Upper balcony stalls with full ensemble perspective.',
        price: 1800,
        capacity: 60,
        maxPerOrder: 8,
        sortOrder: 2,
      },
    ],
  },
  {
    id: 'vespera-aria-in-gold-2027',
    event: {
      organizerName: 'Lyric Opera Collective',
      title: 'Aria in Gold: An Opera Solo',
      subtitle: 'Selected dramatic arias by Puccini, Verdi, and Bizet with grand piano',
      category: 'cultural',
      city: 'Mumbai',
      venue: 'Jamshed Bhabha Salon',
      dressCode: 'Black tie optional',
      startAt: '2027-03-19T19:45:00.000Z',
      doorsAt: '7:00 PM',
      durationLabel: '1h 50m',
      status: 'published',
      artworkKey: 'opera',
      featured: false,
      summary:
        'Soprano Elena Marchetti returns for a single intimate recital accompanied on concert Steinway, pairing iconic Italian tragic arias with rare chamber songs.',
      programNotes:
        'Performed under a solitary sculpted spotlight with projected bilingual surtitles carefully set below the proscenium arch.',
      highlights: [
        'Complete Act I highlights from La Bohème and Tosca',
        'Steinway Model D accompaniment by pianist Arjun Deshmukh',
        'Post-recital Q&A moderated by musicologist Kavita Rao',
      ],
      minPrice: 2900,
      totalCapacity: 150,
      totalSold: 0,
      lastBookingId: '',
    },
    tiers: [
      {
        name: 'Royal Dress Circle',
        description: 'Centered first-tier box balcony with dedicated usher service.',
        price: 7500,
        capacity: 30,
        maxPerOrder: 4,
        sortOrder: 0,
      },
      {
        name: 'Stalls Reserve',
        description: 'Acoustic sweet-spot rows E through K.',
        price: 4500,
        capacity: 60,
        maxPerOrder: 6,
        sortOrder: 1,
      },
      {
        name: 'Upper Circle',
        description: 'Clear elevated view with crisp surtitle visibility.',
        price: 2900,
        capacity: 60,
        maxPerOrder: 6,
        sortOrder: 2,
      },
    ],
  },
  {
    id: 'vespera-architecture-of-sound-2027',
    event: {
      organizerName: 'Vespera Curatorial Lab',
      title: 'Architecture of Sound',
      subtitle: 'Spatial choral installation and late-night architectural walkthrough',
      category: 'concert',
      city: 'New Delhi',
      venue: 'The Monolith Pavilion',
      dressCode: 'Monochrome evening attire',
      startAt: '2027-04-02T20:30:00.000Z',
      doorsAt: '7:45 PM',
      durationLabel: '2h',
      status: 'published',
      artworkKey: 'atrium',
      featured: false,
      summary:
        'Twenty-four vocalists positioned across three limestone stairwells turn a nocturnal museum atrium into a living harmonic instrument.',
      programNotes:
        'Guests are invited to walk slowly across the mezzanine during the opening movement before taking reserved seats for the grand choral finale.',
      highlights: [
        'Spatial polyphonic works by Allegri, Tallis, and contemporary commissions',
        'After-hours private access to the pavilion sculpture courtyard',
      ],
      minPrice: 3000,
      totalCapacity: 100,
      totalSold: 0,
      lastBookingId: '',
    },
    tiers: [
      {
        name: 'Mezzanine Promenade',
        description: 'Elevated stair-gallery access for immersive surround acoustics.',
        price: 5500,
        capacity: 40,
        maxPerOrder: 4,
        sortOrder: 0,
      },
      {
        name: 'Atrium Floor',
        description: 'Ground terrazzo seating centered beneath the vaulted light cove.',
        price: 3000,
        capacity: 60,
        maxPerOrder: 6,
        sortOrder: 1,
      },
    ],
  },
];

export function buildPreviewEvents(): { events: EventRecord[]; tiersByEvent: Record<string, TicketTier[]> } {
  const events: EventRecord[] = [];
  const tiersByEvent: Record<string, TicketTier[]> = {};
  for (const item of CURATED_PROGRAM) {
    events.push({
      ...item.event,
      id: item.id,
      organizerId: 'preview-house',
      isPreview: true,
    });
    tiersByEvent[item.id] = item.tiers.map((tier, idx) => ({
      ...tier,
      id: `${item.id}-tier-${idx}`,
      eventId: item.id,
      soldCount: idx === 0 ? Math.min(tier.capacity - 4, 8) : Math.min(tier.capacity - 8, 12),
      lastBookingId: '',
    }));
  }
  return { events, tiersByEvent };
}
