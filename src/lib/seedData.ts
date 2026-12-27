import type { EventRecord, TicketTier } from '../types';

export interface CuratedSeedItem {
  id: string;
  event: Omit<EventRecord, 'id' | 'organizerId' | 'createdAt' | 'updatedAt' | 'isPreview'>;
  tiers: Omit<TicketTier, 'id' | 'eventId' | 'soldCount' | 'lastBookingId'>[];
}

export const CURATED_PROGRAM: CuratedSeedItem[] = [
  {
    id: 'kite-festival-2027-lalkothi',
    event: {
      organizerName: 'Narendra Singh Kajla',
      title: 'Kite Festival 2027',
      subtitle: 'Jaipur’s grand Makar Sankranti sky celebration with live DJ, dhol, rooftop snacks & unlimited festive vibes',
      category: 'festival',
      city: 'Lalkothi, Jaipur',
      venue: 'Lalkothi Heritage Ground, Near Vidhan Sabha',
      dressCode: 'Traditional festive or bright casuals',
      startAt: '2027-01-16T10:00:00+05:30',
      doorsAt: '9:30 AM',
      durationLabel: '7 Hours',
      status: 'published',
      artworkKey: 'kite',
      featured: true,
      summary:
        'Celebrate 16 January 2027 under golden Jaipur skies at Lalkothi Heritage Ground. Organized by Narendra Singh Kajla under Jashnika Events, this curated Makar Sankranti festival blends artisan kites, live folk dhol, DJ sets, and curated Rajasthani street delicacies—strictly capped at 200 passes for a comfortable, premium experience.',
      programNotes:
        'Each registered pass includes entry to the main flying lawn, welcome saffron kesar drink, curated DJ & dhol zone, and dedicated family seating corners. Limited to 200 maximum passes—book early before inventory fills up.',
      highlights: [
        'Grand 16 January 2027 sky-flying showcase in Lalkothi, Jaipur',
        'Strictly limited to 200 maximum passes for an uncrowded celebration',
        'Live Jaipur folk dhol ensemble & upbeat daytime DJ stage',
        'Curated Rajasthani snacks, til-gud sweets & masala chai counter',
      ],
      minPrice: 500,
      totalCapacity: 200,
      totalSold: 0,
      lastBookingId: '',
    },
    tiers: [
      {
        name: 'General Kite Pass',
        description: 'Full-day lawn access, welcome saffron drink, DJ & dhol zone, and kite starter kit.',
        price: 500,
        capacity: 200,
        maxPerOrder: 10,
        sortOrder: 0,
      },
    ],
  },
  {
    id: 'royal-heritage-wedding-showcase-2027',
    event: {
      organizerName: 'Narendra Singh Kajla',
      title: 'Royal Heritage Wedding Showcase',
      subtitle: 'An opulent Rajasthani wedding evening with marigold mandaps, shehnai & royal buffet previews',
      category: 'wedding',
      city: 'Lalkothi, Jaipur',
      venue: 'Lalkothi Palace Lawns',
      dressCode: 'Royal ethnic or formal sherwani / saree',
      startAt: '2027-01-28T19:00:00+05:30',
      doorsAt: '6:15 PM',
      durationLabel: '4 Hours',
      status: 'published',
      artworkKey: 'wedding',
      featured: false,
      summary:
        'Experience the grandeur of a Jaipur palace wedding planned by Jashnika Events. Walk through live floral mandap installations, chandelier-draped dining pavilions, traditional bandhani lighting, and meet our wedding styling team in person.',
      programNotes:
        'Ideal for families, couples, and guests planning 2027 weddings in Jaipur. Evening includes live shehnai welcome, couture décor walkthrough, and curated tasting platters.',
      highlights: [
        'Bespoke floral mandap & brass-lantern courtyard installations',
        'Live Rajasthani shehnai & acoustic folk strings ensemble',
        'Personal consultation desk with organizer Narendra Singh Kajla',
      ],
      minPrice: 799,
      totalCapacity: 150,
      totalSold: 0,
      lastBookingId: '',
    },
    tiers: [
      {
        name: 'Royal Couple Entry',
        description: 'Reserved front lawn access with welcome mocktails and full décor showcase tour.',
        price: 799,
        capacity: 150,
        maxPerOrder: 8,
        sortOrder: 0,
      },
    ],
  },
  {
    id: 'golden-milestone-birthday-soiree-2027',
    event: {
      organizerName: 'Narendra Singh Kajla',
      title: 'Golden Milestone Birthday Soirée',
      subtitle: 'Intimate candlelight birthday bash with champagne towers, gourmet desserts & live acoustic band',
      category: 'birthday',
      city: 'Lalkothi, Jaipur',
      venue: 'Velvet Courtyard, Lalkothi',
      dressCode: 'Cocktail chic or gold & black',
      startAt: '2027-02-06T19:30:00+05:30',
      doorsAt: '7:00 PM',
      durationLabel: '3h 30m',
      status: 'published',
      artworkKey: 'birthday',
      featured: false,
      summary:
        'Designed for unforgettable milestone birthdays, this curated soirée pairs warm fairy-light drapery, artisan tiered cake stations, photo backdrops, and an effortless live band set inside Lalkothi’s Velvet Courtyard.',
      programNotes:
        'Every detail—from custom table florals to interactive Polaroid guestbooks—is orchestrated smoothly by the Jashnika Events hospitality desk.',
      highlights: [
        'Signature balloon & warm-gold floral stage styling',
        'Live acoustic pop & Bollywood unplugged performance',
        'Dedicated dessert lounge with artisan pastries & mocktail bar',
      ],
      minPrice: 599,
      totalCapacity: 120,
      totalSold: 0,
      lastBookingId: '',
    },
    tiers: [
      {
        name: 'Celebration Guest Pass',
        description: 'Full soirée admission including live music, mocktail welcome, and dessert lounge.',
        price: 599,
        capacity: 120,
        maxPerOrder: 10,
        sortOrder: 0,
      },
    ],
  },
  {
    id: 'grand-farewell-party-night-2027',
    event: {
      organizerName: 'Narendra Singh Kajla',
      title: 'Grand Farewell Party Night',
      subtitle: 'A stylish send-off gala with red carpet moments, memory tributes & dance-floor finale',
      category: 'farewell',
      city: 'Lalkothi, Jaipur',
      venue: 'Starlight Terrace Hall, Lalkothi',
      dressCode: 'Formal suit, gown or Indo-western glam',
      startAt: '2027-02-14T18:30:00+05:30',
      doorsAt: '6:00 PM',
      durationLabel: '4 Hours',
      status: 'published',
      artworkKey: 'farewell',
      featured: false,
      summary:
        'Close one chapter in timeless style. Whether celebrating college seniors, corporate teams, or departing friends, Jashnika Events brings red-carpet photography, heartfelt stage titles, and a high-energy DJ finale to Lalkothi.',
      programNotes:
        'Includes custom LED backdrop, professional portrait zone, title award segment, and curated snacks buffet.',
      highlights: [
        'Glamorous black-and-gold red carpet entry & portrait booth',
        'Custom memory slideshow & fun stage awards segment',
        'High-energy Bollywood & EDM closing DJ set',
      ],
      minPrice: 499,
      totalCapacity: 180,
      totalSold: 0,
      lastBookingId: '',
    },
    tiers: [
      {
        name: 'Farewell Entry Pass',
        description: 'Red carpet access, portrait booth, stage program, and dinner snacks.',
        price: 499,
        capacity: 180,
        maxPerOrder: 10,
        sortOrder: 0,
      },
    ],
  },
  {
    id: 'rooftop-friends-party-dj-night-2027',
    event: {
      organizerName: 'Narendra Singh Kajla',
      title: 'Rooftop Friends Party & DJ Night',
      subtitle: 'Open-air Jaipur skyline party with bass-heavy DJ lineup, neon accents & late-night bites',
      category: 'friends',
      city: 'Lalkothi, Jaipur',
      venue: 'Skybox Lounge, Lalkothi',
      dressCode: 'Smart party wear or street-luxe',
      startAt: '2027-02-21T20:00:00+05:30',
      doorsAt: '7:30 PM',
      durationLabel: '4 Hours',
      status: 'published',
      artworkKey: 'friends',
      featured: false,
      summary:
        'Gather your squad for an electric open-air rooftop night overlooking Lalkothi. Curated with crisp club acoustics, amber string lights, craft mocktails, and nonstop Bollywood, Punjabi, and house beats.',
      programNotes:
        'Table reservations and group passes available—present your Jashnika QR pass directly at the rooftop reception for fast-track entry.',
      highlights: [
        'Twin resident DJs spinning Bollywood, Punjabi & melodic house',
        'Open-air lounge seating beneath Jaipur skyline lights',
        'Live wood-fired starters & signature mocktail counter',
      ],
      minPrice: 699,
      totalCapacity: 160,
      totalSold: 0,
      lastBookingId: '',
    },
    tiers: [
      {
        name: 'Squad Entry Pass',
        description: 'Priority rooftop floor access with welcome mocktail and DJ stage view.',
        price: 699,
        capacity: 160,
        maxPerOrder: 10,
        sortOrder: 0,
      },
    ],
  },
  {
    id: 'mehndi-sangeet-wedding-gala-2027',
    event: {
      organizerName: 'Narendra Singh Kajla',
      title: 'Mehndi & Sangeet Wedding Gala',
      subtitle: 'Sparkling courtyard dance night with live dhol, brass lanterns & royal ethnic elegance',
      category: 'wedding',
      city: 'Lalkothi, Jaipur',
      venue: 'Amber Heritage Mandap, Lalkothi',
      dressCode: 'Lehenga, kurta-jacket or festive ethnic',
      startAt: '2027-03-05T18:00:00+05:30',
      doorsAt: '5:30 PM',
      durationLabel: '4h 30m',
      status: 'published',
      artworkKey: 'sangeet',
      featured: false,
      summary:
        'A dazzling fusion of tradition and glamour in the heart of Lalkothi, Jaipur. Complete with choreographed stage lighting, artisan mehndi lounge, live percussionists, and authentic Jaipur hospitality.',
      programNotes:
        'Curated end-to-end by Narendra Singh Kajla and the Jashnika Events creative production unit with seamless digital pass entry.',
      highlights: [
        'Grand stage lighting, LED dance floor & live dhol entrance',
        'Dedicated organic mehndi artist corner for guests',
        'Royal vegetarian tasting menu & floral photo pavilion',
      ],
      minPrice: 749,
      totalCapacity: 140,
      totalSold: 0,
      lastBookingId: '',
    },
    tiers: [
      {
        name: 'Sangeet Gala Pass',
        description: 'Full evening admission with live performances, mehndi lounge, and gala dinner.',
        price: 749,
        capacity: 140,
        maxPerOrder: 10,
        sortOrder: 0,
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
      organizerId: 'preview-jashnika',
      isPreview: true,
    });
    tiersByEvent[item.id] = item.tiers.map((tier, idx) => ({
      ...tier,
      id: `${item.id}-tier-${idx}`,
      eventId: item.id,
      soldCount: item.id === 'kite-festival-2027-lalkothi' ? 42 : Math.min(tier.capacity - 12, 18),
      lastBookingId: '',
    }));
  }
  return { events, tiersByEvent };
}
