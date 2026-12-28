import type { ArtworkKey, EventCategory, EventDraftInput } from '../types';
import { DEFAULT_CITY, toISTDatetimeLocalValue } from './domain';
import { sanitizeExternalUrl, sanitizeText } from './security';

export interface EventFaqItem {
  question: string;
  answer: string;
}

export interface EventExtendedDetails {
  /** Human-readable occasion subtype, e.g. "Haldi Ceremony", "New Year Gala", or custom label */
  customType: string;
  /** Optional closing / end time label (IST), e.g. "11:30 PM" */
  endTime: string;
  /** Detailed venue address or landmark */
  fullAddress: string;
  /** Optional external Google Maps link (validated https://) */
  mapUrl: string;
  /** Parking, valet, entry gate or pickup instructions */
  parkingGate: string;
  /** Age limit or family-friendly note */
  agePolicy: string;
  /** Food, dinner, mocktails, veg/non-veg or dietary notes */
  foodBeverage: string;
  /** Host / desk contact name or phone/WhatsApp */
  hostContact: string;
  /** Short comma/line list of what's included in the pass */
  inclusions: string;
  /** Short rules / exclusions (e.g. "No outside food", "Valid ID required") */
  rules: string;
  /** Event-specific refund & cancellation note shown before & after booking */
  refundPolicyNote: string;
  /** Event-specific reschedule / postponement policy note */
  reschedulePolicyNote: string;
  /** Optional quick itinerary / schedule lines (e.g. "6:30 PM – Welcome Drinks") */
  schedule: string;
  /** Event-specific FAQs */
  faqs: EventFaqItem[];
}

export interface ParsedProgramNotes {
  notes: string;
  details: EventExtendedDetails;
}

export const EMPTY_EXTENDED_DETAILS: EventExtendedDetails = {
  customType: '',
  endTime: '',
  fullAddress: '',
  mapUrl: '',
  parkingGate: '',
  agePolicy: '',
  foodBeverage: '',
  hostContact: '',
  inclusions: '',
  rules: '',
  refundPolicyNote: '',
  reschedulePolicyNote: '',
  schedule: '',
  faqs: [],
};

const DETAILS_MARKER = '---EVENT_DETAILS---';

const FIELD_LABELS: { key: keyof Omit<EventExtendedDetails, 'faqs'>; label: string }[] = [
  { key: 'customType', label: 'Occasion' },
  { key: 'endTime', label: 'Ends' },
  { key: 'fullAddress', label: 'Address' },
  { key: 'mapUrl', label: 'Map' },
  { key: 'parkingGate', label: 'Entry & Parking' },
  { key: 'agePolicy', label: 'Age Policy' },
  { key: 'foodBeverage', label: 'Food & Drinks' },
  { key: 'hostContact', label: 'Host Contact' },
  { key: 'inclusions', label: 'Included' },
  { key: 'rules', label: 'Rules' },
  { key: 'refundPolicyNote', label: 'Refund Note' },
  { key: 'reschedulePolicyNote', label: 'Reschedule Note' },
  { key: 'schedule', label: 'Schedule' },
];

const LABEL_TO_KEY = new Map<string, keyof Omit<EventExtendedDetails, 'faqs'>>(
  FIELD_LABELS.map((item) => [item.label.toLowerCase(), item.key])
);

/**
 * Parses `programNotes` into plain editorial notes plus structured event details.
 * Fully backward-compatible with legacy events containing plain prose only.
 * Also safely validates any embedded map URL against XSS schemes.
 */
export function parseEventProgramNotes(raw?: string | null): ParsedProgramNotes {
  const source = typeof raw === 'string' ? raw : '';
  const markerIdx = source.indexOf(DETAILS_MARKER);
  if (markerIdx === -1) {
    return {
      notes: source.trim(),
      details: { ...EMPTY_EXTENDED_DETAILS, faqs: [] },
    };
  }

  const notes = source.slice(0, markerIdx).trim();
  const block = source.slice(markerIdx + DETAILS_MARKER.length).trim();
  const details: EventExtendedDetails = { ...EMPTY_EXTENDED_DETAILS, faqs: [] };

  let currentFaqQ: string | null = null;
  let currentFaqA: string[] = [];

  const flushFaq = () => {
    if (currentFaqQ && currentFaqA.length > 0) {
      details.faqs.push({
        question: sanitizeText(currentFaqQ, 140),
        answer: sanitizeText(currentFaqA.join(' '), 280),
      });
    }
    currentFaqQ = null;
    currentFaqA = [];
  };

  for (const rawLine of block.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('FAQ Q:')) {
      flushFaq();
      currentFaqQ = line.slice('FAQ Q:'.length).trim();
      continue;
    }
    if (line.startsWith('FAQ A:') && currentFaqQ !== null) {
      currentFaqA.push(line.slice('FAQ A:'.length).trim());
      continue;
    }

    const colonIdx = line.indexOf(':');
    if (colonIdx > 0) {
      const label = line.slice(0, colonIdx).trim().toLowerCase();
      const val = line.slice(colonIdx + 1).trim();
      const fieldKey = LABEL_TO_KEY.get(label);
      if (fieldKey) {
        flushFaq();
        if (fieldKey === 'mapUrl') {
          details.mapUrl = sanitizeExternalUrl(val) || '';
        } else if (fieldKey === 'schedule') {
          details.schedule = val.replace(/\s*\|\s*/g, '\n');
        } else {
          details[fieldKey] = val;
        }
        continue;
      }
    }

    if (currentFaqQ !== null) {
      currentFaqA.push(line);
    }
  }
  flushFaq();

  return { notes, details };
}

/**
 * Serializes plain editorial notes + structured event details into `programNotes`,
 * strictly bounded within Firestore's 2,400-character limit.
 * Readable directly inside Firestore Console as clean key-value text.
 */
export function serializeEventProgramNotes(
  notes: string,
  details: EventExtendedDetails,
  maxLength = 2400
): string {
  const cleanNotes = sanitizeText(notes, 900, true);
  const lines: string[] = [];

  for (const { key, label } of FIELD_LABELS) {
    let val = sanitizeText(details[key], key === 'refundPolicyNote' || key === 'reschedulePolicyNote' ? 280 : 220, key === 'schedule');
    if (!val) continue;
    if (key === 'mapUrl') {
      const safe = sanitizeExternalUrl(val);
      if (!safe) continue;
      val = safe;
    } else if (key === 'schedule') {
      val = val
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .join(' | ');
    } else {
      val = val.replace(/\n+/g, '; ');
    }
    lines.push(`${label}: ${val}`);
  }

  const cleanFaqs = (details.faqs || [])
    .map((f) => ({
      question: sanitizeText(f.question, 120),
      answer: sanitizeText(f.answer, 240),
    }))
    .filter((f) => f.question.length >= 3 && f.answer.length >= 3)
    .slice(0, 6);

  for (const faq of cleanFaqs) {
    lines.push(`FAQ Q: ${faq.question}`);
    lines.push(`FAQ A: ${faq.answer}`);
  }

  if (lines.length === 0) {
    return cleanNotes.slice(0, maxLength);
  }

  const block = `${DETAILS_MARKER}\n${lines.join('\n')}`;
  if (!cleanNotes) return block.slice(0, maxLength);
  const combined = `${cleanNotes}\n\n${block}`;
  if (combined.length <= maxLength) return combined;

  // Trim prose notes first so structured details (FAQs, refund notes) stay intact
  const availableForNotes = maxLength - block.length - 4;
  if (availableForNotes >= 20) {
    return `${cleanNotes.slice(0, availableForNotes).trim()}…\n\n${block}`;
  }
  return block.slice(0, maxLength);
}

export function splitLinesOrItems(raw: string): string[] {
  return (raw || '')
    .split(/\n|;/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export interface EventTemplate {
  id: string;
  label: string;
  emoji: string;
  description: string;
  category: EventCategory;
  artworkKey: ArtworkKey;
  defaults: Partial<EventDraftInput> & {
    extended: Partial<EventExtendedDetails>;
  };
}

export const EVENT_TEMPLATES: EventTemplate[] = [
  {
    id: 'wedding',
    label: 'Royal Wedding',
    emoji: '💍',
    description: 'Reception, Jaimala, Palace Lawn, Pheras & VIP Family Seating',
    category: 'wedding',
    artworkKey: 'wedding',
    defaults: {
      dressCode: 'Royal Indian Ethnic / Sherwani & Lehenga',
      doorsAt: '6:00 PM',
      durationLabel: '6 hours',
      highlightsText: [
        'Grand Jaimala & Floral Palace Courtyard Entry',
        'Live Folk Shehnai & Dhol Welcome',
        'Multi-Cuisine Royal Vegetarian Banquet',
        'Dedicated Family & Senior Citizen Seating',
      ].join('\n'),
      extended: {
        customType: 'Royal Wedding & Reception',
        agePolicy: 'All ages & family-friendly',
        foodBeverage: 'Welcome mocktails, chaat street & royal multi-course dinner',
        inclusions: 'Venue entry, welcome hospitality, full banquet dinner & live music',
        rules: 'Valid invite/QR pass required; please arrive 30 minutes before Jaimala',
        refundPolicyNote: 'Cancellations before 7 days receive full review; passes can be transferred with prior desk notice.',
        reschedulePolicyNote: 'In case of weather/date shift, passes transfer automatically to the revised celebration date.',
        schedule: '6:00 PM – Guest Welcome & Tea\n7:30 PM – Jaimala Ceremony\n8:30 PM – Royal Dinner & Live Band',
        faqs: [
          { question: 'Is parking available at the wedding venue?', answer: 'Dedicated valet & guest parking is arranged near the main palace gate.' },
          { question: 'Are children allowed?', answer: 'Yes, this is a family celebration. Children under 5 enter free with parents.' },
        ],
      },
      tiers: [
        { name: 'Guest Pass', description: 'Main courtyard entry, welcome drink & royal dinner.', price: '1500', capacity: '200', maxPerOrder: '10' },
        { name: 'VIP Family Table', description: 'Reserved front-row family seating with dedicated server.', price: '4500', capacity: '50', maxPerOrder: '6' },
      ],
    },
  },
  {
    id: 'sangeet',
    label: 'Sangeet / Haldi / Mehndi',
    emoji: '🎶',
    description: 'Pre-wedding dance night, henna lounge, dhol & cocktails',
    category: 'wedding',
    artworkKey: 'sangeet',
    defaults: {
      dressCode: 'Vibrant Festive / Indo-Western',
      doorsAt: '5:30 PM',
      durationLabel: '5 hours',
      highlightsText: [
        'Choreographed Dance Floor & LED Stage',
        'Organic Henna & Marigold Photo Lounge',
        'Live Punjabi Dhol & Resident DJ',
        'Artisan Mocktail & Live Tandoor Counters',
      ].join('\n'),
      extended: {
        customType: 'Sangeet / Mehndi / Haldi Celebration',
        agePolicy: 'All ages welcome',
        foodBeverage: 'Live starters, mocktails & festive dinner buffet',
        inclusions: 'Full celebration entry, dance floor access, starters & dinner',
        rules: 'QR pass scanned per guest at gate; no outside confetti cannons',
        refundPolicyNote: 'Refund requests reviewed per booking policy before check-in.',
        reschedulePolicyNote: 'Existing QR passes stay valid if ceremony timing shifts.',
      },
      tiers: [
        { name: 'General Entry', description: 'Full dance floor, mehndi lounge & dinner buffet.', price: '1200', capacity: '180', maxPerOrder: '10' },
        { name: 'Couple Pass', description: 'Entry for 2 guests with priority stage-side seating.', price: '2200', capacity: '60', maxPerOrder: '5' },
      ],
    },
  },
  {
    id: 'birthday',
    label: 'Birthday Party',
    emoji: '🎂',
    description: 'Milestone birthday, kids party, cake cutting & private lounge',
    category: 'birthday',
    artworkKey: 'birthday',
    defaults: {
      dressCode: 'Smart Party Chic / Theme Attire',
      doorsAt: '7:00 PM',
      durationLabel: '4 hours',
      highlightsText: [
        'Custom Cake Cutting & Champagne-Gold Decor',
        'Acoustic Singer & Upbeat DJ Set',
        'Dessert Bar, Mocktails & Gourmet Snacks',
        'Photo Booth & Polaroid Memory Corner',
      ].join('\n'),
      extended: {
        customType: 'Birthday Celebration',
        agePolicy: 'Family & friends welcome',
        foodBeverage: 'Cake, dessert bar, welcome mocktails & dinner spread',
        inclusions: 'Entry, party games/music, photo corner & refreshments',
        rules: 'Bring digital QR pass on phone; please avoid glass bottles',
        refundPolicyNote: 'Cancel prior to event day for refund review via My Passes.',
        reschedulePolicyNote: 'Date changes are updated directly on your digital pass.',
        schedule: '7:00 PM – Arrivals & Photo Booth\n8:30 PM – Cake Cutting & Toast\n9:00 PM – Dinner & Music',
      },
      tiers: [
        { name: 'Party Entry Pass', description: 'Entry, welcome mocktail, cake & buffet dinner.', price: '799', capacity: '100', maxPerOrder: '10' },
        { name: 'VIP Lounge Pass', description: 'Reserved sofa seating with priority table service.', price: '1499', capacity: '30', maxPerOrder: '6' },
      ],
    },
  },
  {
    id: 'festival',
    label: 'Festival / Cultural',
    emoji: '🪁',
    description: 'Kite festival, Diwali, Holi, Navratri, Lohri & seasonal fairs',
    category: 'festival',
    artworkKey: 'kite',
    defaults: {
      dressCode: 'Traditional Festive / Bright Seasonal Wear',
      doorsAt: '11:00 AM',
      durationLabel: '8 hours',
      highlightsText: [
        'Curated Festive Arena & Cultural Performances',
        'Local Artisan Stalls & Food Court',
        'Live Folk Percussion & Family Zones',
        'Safety-Checked Venue with Medical Support',
      ].join('\n'),
      extended: {
        customType: 'Seasonal & Cultural Festival',
        agePolicy: 'All ages & family-friendly',
        foodBeverage: 'Festival food court & traditional sweets available',
        inclusions: 'Full-day festival ground entry & live stage performances',
        rules: 'No banned plastic/Chinese manjha, glass bottles or outside alcohol',
        refundPolicyNote: 'If cancelled by organizer due to weather/safety, full ticket refund applies.',
        reschedulePolicyNote: 'Postponed festival passes carry forward automatically or qualify for refund opt-out.',
        faqs: [
          { question: 'What happens if the weather turns bad?', answer: 'Safety comes first. Any reschedule or weather cancellation note is posted on the event page & My Passes.' },
        ],
      },
      tiers: [
        { name: 'Single Festival Pass', description: 'Full-day ground entry & live performances.', price: '499', capacity: '500', maxPerOrder: '10' },
        { name: 'Family Pack (4)', description: 'Reserved family zone seating with refreshments.', price: '1799', capacity: '100', maxPerOrder: '4' },
      ],
    },
  },
  {
    id: 'seasonal',
    label: 'Seasonal / New Year',
    emoji: '🎆',
    description: 'New Year Eve, Monsoon Fest, Winter Carnival & Holiday Galas',
    category: 'gala',
    artworkKey: 'gala',
    defaults: {
      dressCode: 'Black Tie / Festive Glamour',
      doorsAt: '8:00 PM',
      durationLabel: '5 hours',
      highlightsText: [
        'Live Headliner DJ & Midnight Countdown',
        'Curated Seasonal Mocktail & Starter Bar',
        'Themed Decor & Sparkler Finale',
        'Dedicated VIP Cabanas & Table Service',
      ].join('\n'),
      extended: {
        customType: 'Seasonal Celebration / New Year Gala',
        agePolicy: '18+ (or family zone specified per event)',
        foodBeverage: 'Unlimited starters & curated festive dinner spread',
        inclusions: 'Entry, countdown stage access, starters & dinner',
        rules: 'Valid government photo ID required at entry gate',
        refundPolicyNote: 'Refund eligibility depends on cancellation cut-off window in Refund Policy.',
        reschedulePolicyNote: 'Any schedule update is notified inside My Passes & event header.',
      },
      tiers: [
        { name: 'Early Bird Pass', description: 'Discounted single entry before standard pricing.', price: '1299', capacity: '150', maxPerOrder: '6' },
        { name: 'Couple Pass', description: 'Entry for 2 guests with dinner & stage view.', price: '2499', capacity: '80', maxPerOrder: '4' },
        { name: 'VIP Table Pass', description: 'Reserved table near stage with dedicated host.', price: '4999', capacity: '30', maxPerOrder: '4' },
      ],
    },
  },
  {
    id: 'friends',
    label: 'Friends / House Party',
    emoji: '🎉',
    description: 'Squad night, rooftop DJ, reunion, pool party or weekend jam',
    category: 'friends',
    artworkKey: 'friends',
    defaults: {
      dressCode: 'Casual Chic / Rooftop Partywear',
      doorsAt: '7:30 PM',
      durationLabel: '4h 30m',
      highlightsText: [
        'Non-Stop Bollywood, Hip-Hop & House DJ',
        'Open-Air Rooftop Lounge & Fire-Pit Cabanas',
        'Signature Mocktail Bar & Wood-Fired Snacks',
        'Sparkler Finale & Group Photo Wall',
      ].join('\n'),
      extended: {
        customType: 'Friends Party & Reunion',
        agePolicy: '18+ recommended',
        foodBeverage: 'Welcome drink, snacks & mocktail counter',
        inclusions: 'Rooftop entry, DJ floor, welcome refreshment',
        rules: 'Entry strictly by valid QR pass; respect venue safety rules',
        refundPolicyNote: 'Passes are non-refundable after check-in; pre-event requests reviewed in My Passes.',
        reschedulePolicyNote: 'If moved due to rain, rooftop party shifts indoors or to backup date.',
      },
      tiers: [
        { name: 'Stag / Single Pass', description: 'Single rooftop entry with welcome mocktail.', price: '699', capacity: '120', maxPerOrder: '10' },
        { name: 'Squad Group (4)', description: 'Group discount entry for 4 friends together.', price: '2399', capacity: '40', maxPerOrder: '4' },
      ],
    },
  },
  {
    id: 'farewell',
    label: 'Farewell / Reunion',
    emoji: '🥂',
    description: 'College farewell, corporate send-off, alumni gala & awards night',
    category: 'farewell',
    artworkKey: 'farewell',
    defaults: {
      dressCode: 'Formal Suits, Sarees & Evening Gowns',
      doorsAt: '6:30 PM',
      durationLabel: '5 hours',
      highlightsText: [
        'Red Carpet Arrival & Portrait Backdrop',
        'Awards, Titles & Memory Tribute Stage',
        'Candlelit Dinner Toast & Live DJ Finale',
        'Group Photography Coverage Included',
      ].join('\n'),
      extended: {
        customType: 'Farewell & Awards Night',
        agePolicy: 'Batch/team members & invited guests',
        foodBeverage: 'Welcome mocktails, starters & gala dinner buffet',
        inclusions: 'Red carpet entry, stage show, dinner & DJ night',
        rules: 'Carry student/org ID if requested alongside QR pass',
        refundPolicyNote: 'Cancel through My Passes prior to check-in for review.',
        reschedulePolicyNote: 'Revised timing or venue updates appear directly on your pass.',
      },
      tiers: [
        { name: 'Standard Pass', description: 'Full evening access, awards stage & dinner.', price: '999', capacity: '200', maxPerOrder: '10' },
        { name: 'VIP Front Row', description: 'Front seating, priority photos & dinner service.', price: '1599', capacity: '50', maxPerOrder: '6' },
      ],
    },
  },
  {
    id: 'anniversary',
    label: 'Anniversary / Milestone',
    emoji: '💐',
    description: 'Silver/Golden jubilee, engagement, baby shower or naming ceremony',
    category: 'gala',
    artworkKey: 'luxury_banquet',
    defaults: {
      dressCode: 'Elegant Formal / Classic Ethnic',
      doorsAt: '6:30 PM',
      durationLabel: '4 hours',
      highlightsText: [
        'Candlelit Banquet & Floral Stage Styling',
        'Live Acoustic / Classical Instrumental Set',
        'Cake & Champagne-Style Toast Moment',
        'Intimate Family Lounge & Photo Memory Wall',
      ].join('\n'),
      extended: {
        customType: 'Anniversary & Milestone Celebration',
        agePolicy: 'All ages & family-friendly',
        foodBeverage: 'Curated vegetarian dinner, desserts & beverages',
        inclusions: 'Venue entry, live music & full banquet dining',
        rules: 'Family event; quiet senior seating available on request',
        refundPolicyNote: 'Pre-event cancellation requests handled per policy.',
        reschedulePolicyNote: 'Date updates apply automatically to existing passes.',
      },
      tiers: [
        { name: 'Family Guest Pass', description: 'Banquet entry, music & dinner hospitality.', price: '1100', capacity: '120', maxPerOrder: '10' },
      ],
    },
  },
  {
    id: 'concert',
    label: 'Concert / Live Show',
    emoji: '🎤',
    description: 'Live bands, classical sitar/ghazal nights, comedy or DJ concerts',
    category: 'concert',
    artworkKey: 'symphony',
    defaults: {
      dressCode: 'Smart Casual / Concert Ready',
      doorsAt: '6:00 PM',
      durationLabel: '3 hours',
      highlightsText: [
        'Pro-Grade Concert Sound & Stage Lighting',
        'Reserved Gold & General Viewing Zones',
        'Smooth QR Gate Entry & Crowd Management',
        'Refreshment Stalls Inside Arena',
      ].join('\n'),
      extended: {
        customType: 'Live Concert & Stage Performance',
        agePolicy: '12+ recommended (check per event)',
        foodBeverage: 'Paid F&B counters available inside venue',
        inclusions: 'Concert zone entry & live performance access',
        rules: 'No professional cameras, drones, or outside food/drinks',
        refundPolicyNote: 'Cancelled shows receive full ticket refund; postponed shows remain valid.',
        reschedulePolicyNote: 'New date announced on event page with optional refund window.',
      },
      tiers: [
        { name: 'General Standing / Lawn', description: 'Standard arena viewing access.', price: '599', capacity: '400', maxPerOrder: '10' },
        { name: 'Fan Pit / Gold Seated', description: 'Close-to-stage priority viewing zone.', price: '1299', capacity: '100', maxPerOrder: '6' },
      ],
    },
  },
  {
    id: 'corporate',
    label: 'Corporate / Workshop',
    emoji: '🏛️',
    description: 'Summits, brand launches, workshops, exhibitions & networking',
    category: 'cultural',
    artworkKey: 'atrium',
    defaults: {
      dressCode: 'Business Formal / Smart Casual',
      doorsAt: '9:30 AM',
      durationLabel: '6 hours',
      highlightsText: [
        'Keynote Stage, AV & Presentation Setup',
        'Curated Networking Lounge & Exhibitor Stalls',
        'High-Tea & Executive Lunch Hospitality',
        'QR Badge Check-In & Digital Attendance Log',
      ].join('\n'),
      extended: {
        customType: 'Corporate Event / Workshop / Exhibition',
        agePolicy: '18+ / Registered delegates',
        foodBeverage: 'Morning tea, lunch & evening refreshments',
        inclusions: 'Full session access, welcome kit & hospitality',
        rules: 'Present QR pass at registration desk for delegate entry',
        refundPolicyNote: 'Delegate substitutions allowed with prior support email; refunds per policy.',
        reschedulePolicyNote: 'Seats stay reserved automatically for any rescheduled session.',
      },
      tiers: [
        { name: 'Delegate Pass', description: 'Full access to sessions, tea & networking lunch.', price: '999', capacity: '200', maxPerOrder: '10' },
        { name: 'VIP Speaker / Front Row', description: 'Priority front seating & speaker lounge access.', price: '2499', capacity: '40', maxPerOrder: '5' },
      ],
    },
  },
  {
    id: 'custom',
    label: 'Custom Event',
    emoji: '✨',
    description: 'Create any unique celebration, popup, community meet or custom format',
    category: 'cultural',
    artworkKey: 'poster',
    defaults: {
      dressCode: 'As specified by host',
      doorsAt: '6:00 PM',
      durationLabel: '3 hours',
      highlightsText: '',
      extended: {
        customType: 'Custom Celebration',
        agePolicy: 'All ages welcome',
        foodBeverage: '',
        inclusions: '',
        rules: '',
        refundPolicyNote: 'Cancellation and refund requests are handled per our Refund Policy.',
        reschedulePolicyNote: 'Any schedule update will be posted on this event page and in My Passes.',
      },
      tiers: [
        { name: 'General Entry Pass', description: 'Standard event entry.', price: '500', capacity: '100', maxPerOrder: '10' },
      ],
    },
  },
];

export function buildBlankDraft(defaultOrganizerName: string): EventDraftInput {
  return {
    title: '',
    subtitle: '',
    organizerName: defaultOrganizerName,
    category: 'festival',
    city: DEFAULT_CITY,
    venue: '',
    dressCode: 'Traditional festive or party chic',
    startAt: toISTDatetimeLocalValue(),
    doorsAt: '6:00 PM',
    durationLabel: '4 hours',
    status: 'published',
    artworkKey: 'kite',
    featured: false,
    summary: '',
    programNotes: '',
    highlightsText: '',
    tiers: [
      {
        name: 'General Entry Pass',
        description: 'Full event access, welcome refreshment, and live entertainment.',
        price: '500',
        capacity: '200',
        maxPerOrder: '10',
      },
    ],
  };
}
