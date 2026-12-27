import kiteFestivalJaipur from '../assets/images/kite_festival_jaipur_1798339062362.jpg';
import kiteTerraceDhol from '../assets/images/kite_terrace_dhol_jaipur_1798343188939.jpg';
import kiteArtisanSetup from '../assets/images/kite_artisan_setup_jaipur_1798343191667.jpg';
import royalWeddingJaipur from '../assets/images/royal_wedding_jaipur_1798339061693.jpg';
import royalMandapNight from '../assets/images/royal_mandap_night_jaipur_1798343193256.jpg';
import luxuryBanquetTable from '../assets/images/luxury_banquet_table_jaipur_1798343191407.jpg';
import birthdaySoiree from '../assets/images/birthday_soiree_1798339063053.jpg';
import vipBirthdayLounge from '../assets/images/vip_birthday_lounge_jaipur_1798343193256.jpg';
import farewellPartyNight from '../assets/images/farewell_party_night_1798339062891.jpg';
import rooftopStageLights from '../assets/images/rooftop_stage_lights_jaipur_1798343192028.jpg';
import friendsPartyDj from '../assets/images/friends_party_dj_1798339063440.jpg';
import sangeetWeddingGala from '../assets/images/sangeet_wedding_gala_1798339063507.jpg';
import heroSymphony from '../assets/images/hero_symphony_gala_1798306930283.jpg';
import eventCandlelight from '../assets/images/event_candlelight_strings_1798306931481.jpg';
import eventBlacktieGala from '../assets/images/event_blacktie_gala_1798306931663.jpg';
import eventClassicalSitar from '../assets/images/event_classical_sitar_1798306931070.jpg';
import eventOperaSoprano from '../assets/images/event_opera_soprano_1798306931761.jpg';
import venueGrandAtrium from '../assets/images/venue_grand_atrium_1798306931698.jpg';
import type { ArtworkKey, EventCategory } from '../types';

export interface GallerySlide {
  key: ArtworkKey;
  url: string;
  title: string;
  caption: string;
}

export const ARTWORK_MAP: Record<ArtworkKey, { url: string | null; label: string; aspect: string }> = {
  kite: { url: kiteFestivalJaipur, label: 'Jaipur Kite Festival Sky', aspect: '16/9' },
  kite_terrace: { url: kiteTerraceDhol, label: 'Heritage Terrace & Live Dhol', aspect: '16/9' },
  kite_artisan: { url: kiteArtisanSetup, label: 'Artisan Kites & Welcome', aspect: '4/3' },
  wedding: { url: royalWeddingJaipur, label: 'Royal Heritage Wedding Lawn', aspect: '4/3' },
  royal_mandap: { url: royalMandapNight, label: 'Twilight Palace Mandap', aspect: '16/9' },
  luxury_banquet: { url: luxuryBanquetTable, label: 'Candlelit Reception Dining', aspect: '4/3' },
  birthday: { url: birthdaySoiree, label: 'Golden Milestone Birthday Soirée', aspect: '4/3' },
  vip_birthday: { url: vipBirthdayLounge, label: 'VIP Rooftop Cake Lounge', aspect: '4/3' },
  farewell: { url: farewellPartyNight, label: 'Grand Farewell Celebration', aspect: '4/3' },
  rooftop_stage: { url: rooftopStageLights, label: 'Skyline Gala Stage & DJ', aspect: '16/9' },
  friends: { url: friendsPartyDj, label: 'Rooftop Friends Party & DJ Night', aspect: '4/3' },
  sangeet: { url: sangeetWeddingGala, label: 'Mehndi & Sangeet Wedding Gala', aspect: '4/3' },
  symphony: { url: heroSymphony, label: 'Grand Symphony Hall', aspect: '16/9' },
  candlelight: { url: eventCandlelight, label: 'Candlelight Chamber Stage', aspect: '4/3' },
  gala: { url: eventBlacktieGala, label: 'Black-Tie Banquet Hall', aspect: '4/3' },
  sitar: { url: eventClassicalSitar, label: 'Classical Sitar Ensemble', aspect: '4/3' },
  opera: { url: eventOperaSoprano, label: 'Solo Opera Spotlight', aspect: '4/3' },
  atrium: { url: venueGrandAtrium, label: 'Grand Heritage Atrium', aspect: '16/9' },
  poster: { url: null, label: 'Editorial Typographic Poster', aspect: '4/3' },
};

export const ARTWORK_OPTIONS: { key: ArtworkKey; label: string }[] = [
  { key: 'kite', label: 'Jaipur Kite Festival Sky' },
  { key: 'kite_terrace', label: 'Kite Terrace & Live Dhol' },
  { key: 'kite_artisan', label: 'Artisan Kites & Thandai Setup' },
  { key: 'wedding', label: 'Royal Heritage Wedding Lawn' },
  { key: 'royal_mandap', label: 'Twilight Palace Mandap' },
  { key: 'luxury_banquet', label: 'Candlelit Reception Dining' },
  { key: 'sangeet', label: 'Mehndi & Sangeet Gala' },
  { key: 'birthday', label: 'Golden Birthday Soirée' },
  { key: 'vip_birthday', label: 'VIP Rooftop Birthday Lounge' },
  { key: 'farewell', label: 'Grand Farewell Party' },
  { key: 'rooftop_stage', label: 'Skyline Rooftop DJ Stage' },
  { key: 'friends', label: 'Rooftop Friends DJ Night' },
  { key: 'gala', label: 'Black-Tie Banquet Hall' },
  { key: 'atrium', label: 'Grand Heritage Atrium' },
  { key: 'candlelight', label: 'Candlelight Chamber Stage' },
  { key: 'symphony', label: 'Grand Symphony Hall' },
  { key: 'sitar', label: 'Classical Sitar Ensemble' },
  { key: 'opera', label: 'Solo Opera Spotlight' },
  { key: 'poster', label: 'Minimal Typographic Poster' },
];

const SLIDE_BANK: Record<Exclude<ArtworkKey, 'poster'>, GallerySlide> = {
  kite: {
    key: 'kite',
    url: kiteFestivalJaipur,
    title: 'Golden-Hour Kite Sky',
    caption: 'Hundreds of silk and saffron kites rising above Lalkothi heritage domes.',
  },
  kite_terrace: {
    key: 'kite_terrace',
    url: kiteTerraceDhol,
    title: 'Terrace Dhol & Celebration',
    caption: 'Live Rajasthani dhol ensembles welcoming guests under marigold-lined sandstone arches.',
  },
  kite_artisan: {
    key: 'kite_artisan',
    url: kiteArtisanSetup,
    title: 'Artisan Kites & Welcome',
    caption: 'Handcrafted designer bamboo kites paired with chilled saffron thandai trays.',
  },
  wedding: {
    key: 'wedding',
    url: royalWeddingJaipur,
    title: 'Royal Wedding Lawn',
    caption: 'Sweeping heritage palace lawns dressed in floral arches and warm lantern light.',
  },
  royal_mandap: {
    key: 'royal_mandap',
    url: royalMandapNight,
    title: 'Twilight Palace Mandap',
    caption: 'Reflective marble aisle, brass chandeliers, and jasmine cascades at dusk.',
  },
  luxury_banquet: {
    key: 'luxury_banquet',
    url: luxuryBanquetTable,
    title: 'Candlelit Reception Dining',
    caption: 'Champagne-gold cutlery, dark linen, and amber candelabras for royal feasts.',
  },
  sangeet: {
    key: 'sangeet',
    url: sangeetWeddingGala,
    title: 'Sangeet & Mehndi Night',
    caption: 'Vibrant musical performances, choreography lighting, and courtyard glamour.',
  },
  birthday: {
    key: 'birthday',
    url: birthdaySoiree,
    title: 'Golden Milestone Soirée',
    caption: 'Curated birthday styling with champagne-gold accents and intimate seating.',
  },
  vip_birthday: {
    key: 'vip_birthday',
    url: vipBirthdayLounge,
    title: 'VIP Rooftop Cake Lounge',
    caption: 'Tiered gold-leaf cake pedestal surrounded by velvet lounges under Edison bulbs.',
  },
  farewell: {
    key: 'farewell',
    url: farewellPartyNight,
    title: 'Grand Farewell Night',
    caption: 'Red-carpet entries, live acoustics, and toast-ready banquet staging.',
  },
  rooftop_stage: {
    key: 'rooftop_stage',
    url: rooftopStageLights,
    title: 'Skyline Gala Stage & DJ',
    caption: 'Volumetric amber beams overlooking Jaipur’s illuminated palace skyline.',
  },
  friends: {
    key: 'friends',
    url: friendsPartyDj,
    title: 'Rooftop Friends DJ Night',
    caption: 'Open-air dancefloor energy with signature mocktail counters and live mixes.',
  },
  gala: {
    key: 'gala',
    url: eventBlacktieGala,
    title: 'Black-Tie Ballroom',
    caption: 'Formal gala dining hall engineered for crisp acoustics and luxury hospitality.',
  },
  atrium: {
    key: 'atrium',
    url: venueGrandAtrium,
    title: 'Grand Heritage Atrium',
    caption: 'Dramatic architectural arrivals designed for seamless VIP guest flow.',
  },
  candlelight: {
    key: 'candlelight',
    url: eventCandlelight,
    title: 'Candlelight Chamber',
    caption: 'Hundreds of warm flames framing intimate acoustic and instrumental recitals.',
  },
  sitar: {
    key: 'sitar',
    url: eventClassicalSitar,
    title: 'Classical Sitar Ensemble',
    caption: 'Traditional Rajasthan & Hindustani maestros elevating welcome receptions.',
  },
  symphony: {
    key: 'symphony',
    url: heroSymphony,
    title: 'Grand Stage Showcase',
    caption: 'Concert-grade sound, staging, and lighting choreography for flagship nights.',
  },
  opera: {
    key: 'opera',
    url: eventOperaSoprano,
    title: 'Spotlight Performance',
    caption: 'Dramatic theatrical lighting reserved for headline stage moments.',
  },
};

const CATEGORY_ORDER: Record<EventCategory, Exclude<ArtworkKey, 'poster'>[]> = {
  festival: ['kite', 'kite_terrace', 'kite_artisan', 'sangeet', 'rooftop_stage', 'luxury_banquet', 'atrium', 'friends'],
  wedding: ['royal_mandap', 'wedding', 'sangeet', 'luxury_banquet', 'atrium', 'candlelight', 'gala', 'sitar'],
  birthday: ['vip_birthday', 'birthday', 'luxury_banquet', 'rooftop_stage', 'friends', 'candlelight', 'gala'],
  farewell: ['farewell', 'rooftop_stage', 'gala', 'luxury_banquet', 'atrium', 'friends', 'symphony'],
  friends: ['friends', 'rooftop_stage', 'vip_birthday', 'farewell', 'kite_terrace', 'luxury_banquet', 'candlelight'],
  concert: ['symphony', 'opera', 'candlelight', 'sitar', 'rooftop_stage', 'atrium', 'gala'],
  gala: ['gala', 'luxury_banquet', 'royal_mandap', 'atrium', 'candlelight', 'rooftop_stage', 'symphony'],
  cultural: ['sitar', 'kite_terrace', 'kite_artisan', 'royal_mandap', 'sangeet', 'candlelight', 'atrium'],
};

export function getEventGallery(artworkKey: ArtworkKey, category: EventCategory): GallerySlide[] {
  const orderedKeys: Exclude<ArtworkKey, 'poster'>[] = [];
  if (artworkKey !== 'poster') {
    orderedKeys.push(artworkKey);
  }
  for (const key of CATEGORY_ORDER[category] ?? CATEGORY_ORDER.festival) {
    if (!orderedKeys.includes(key)) {
      orderedKeys.push(key);
    }
  }
  return orderedKeys.slice(0, 8).map((key) => SLIDE_BANK[key]);
}

export const HOME_SHOWCASE_GALLERY: GallerySlide[] = [
  SLIDE_BANK.kite_terrace,
  SLIDE_BANK.royal_mandap,
  SLIDE_BANK.kite_artisan,
  SLIDE_BANK.luxury_banquet,
  SLIDE_BANK.vip_birthday,
  SLIDE_BANK.rooftop_stage,
  SLIDE_BANK.sangeet,
  SLIDE_BANK.wedding,
  SLIDE_BANK.friends,
  SLIDE_BANK.atrium,
];
