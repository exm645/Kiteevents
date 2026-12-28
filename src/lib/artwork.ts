// Kite Festival 2027 (5 exclusive photos)
import kiteFestivalJaipur from '../assets/images/kite_festival_jaipur_1798339062362.webp';
import kiteTerraceDhol from '../assets/images/kite_terrace_dhol_jaipur_1798343188939.webp';
import kiteArtisanSetup from '../assets/images/kite_artisan_setup_jaipur_1798343191667.webp';
import kiteSweetsChai from '../assets/images/kite_sweets_chai_1798344863166.webp';
import kiteCrowdSky from '../assets/images/kite_crowd_sky_1798344864701.webp';

// Royal Heritage Wedding Showcase (5 exclusive photos)
import royalWeddingJaipur from '../assets/images/royal_wedding_jaipur_1798339061693.webp';
import royalMandapNight from '../assets/images/royal_mandap_night_jaipur_1798343193256.webp';
import luxuryBanquetTable from '../assets/images/luxury_banquet_table_jaipur_1798343191407.webp';
import weddingJaimalaAisle from '../assets/images/wedding_jaimala_aisle_1798344864765.webp';
import weddingPalaceCourtyard from '../assets/images/wedding_palace_courtyard_1798344864687.webp';

// Golden Milestone Birthday Soirée (5 exclusive photos)
import birthdaySoiree from '../assets/images/birthday_soiree_1798339063053.webp';
import vipBirthdayLounge from '../assets/images/vip_birthday_lounge_jaipur_1798343193256.webp';
import birthdayBalloonArch from '../assets/images/birthday_balloon_arch_1798344865711.webp';
import birthdayDessertBar from '../assets/images/birthday_dessert_bar_1798344866111.webp';
import birthdayAcousticBand from '../assets/images/birthday_acoustic_band_1798344884849.webp';

// Grand Farewell Party Night (5 exclusive photos)
import farewellPartyNight from '../assets/images/farewell_party_night_1798339062891.webp';
import farewellRedCarpet from '../assets/images/farewell_red_carpet_1798344885880.webp';
import farewellStageTribute from '../assets/images/farewell_stage_tribute_1798344886186.webp';
import farewellDanceFinale from '../assets/images/farewell_dance_finale_1798344885979.webp';
import farewellDinnerToast from '../assets/images/farewell_dinner_toast_1798344886929.webp';

// Rooftop Friends Party & DJ Night (5 exclusive photos)
import friendsPartyDj from '../assets/images/friends_party_dj_1798339063440.webp';
import rooftopStageLights from '../assets/images/rooftop_stage_lights_jaipur_1798343192028.webp';
import friendsMocktailBar from '../assets/images/friends_mocktail_bar_1798344883768.webp';
import friendsRooftopCabanas from '../assets/images/friends_rooftop_cabanas_1798344904962.webp';
import friendsDjSparklers from '../assets/images/friends_dj_sparklers_1798344931611.webp';

// Mehndi & Sangeet Wedding Gala (5 exclusive photos)
import sangeetWeddingGala from '../assets/images/sangeet_wedding_gala_1798339063507.webp';
import sangeetMehndiLounge from '../assets/images/sangeet_mehndi_lounge_1798344908425.webp';
import sangeetLedDancefloor from '../assets/images/sangeet_led_dancefloor_1798344934458.webp';
import sangeetDholPercussion from '../assets/images/sangeet_dhol_percussion_1798344909095.webp';
import sangeetRoyalFeast from '../assets/images/sangeet_royal_feast_1798344909084.webp';

// Legacy artwork keys retained solely so older Firestore documents remain valid
import heroSymphony from '../assets/images/hero_symphony_gala_1798306930283.webp';
import eventCandlelight from '../assets/images/event_candlelight_strings_1798306931481.webp';
import eventBlacktieGala from '../assets/images/event_blacktie_gala_1798306931663.webp';
import eventClassicalSitar from '../assets/images/event_classical_sitar_1798306931070.webp';
import eventOperaSoprano from '../assets/images/event_opera_soprano_1798306931761.webp';
import venueGrandAtrium from '../assets/images/venue_grand_atrium_1798306931698.webp';

import { resolveMediaUrl } from './r2Media';
import type { ArtworkKey, EventCategory } from '../types';

export interface GallerySlide {
  key: string;
  url: string;
  title: string;
  caption: string;
}

export const ARTWORK_MAP: Record<ArtworkKey, { url: string | null; label: string; aspect: string }> = {
  kite: { url: kiteFestivalJaipur, label: 'Jaipur Kite Festival Sky', aspect: '16/9' },
  kite_terrace: { url: kiteTerraceDhol, label: 'Kite Terrace & Live Dhol', aspect: '16/9' },
  kite_artisan: { url: kiteArtisanSetup, label: 'Artisan Kites & Thandai Welcome', aspect: '4/3' },
  wedding: { url: royalWeddingJaipur, label: 'Royal Heritage Wedding Lawn', aspect: '4/3' },
  royal_mandap: { url: royalMandapNight, label: 'Twilight Palace Mandap', aspect: '16/9' },
  luxury_banquet: { url: luxuryBanquetTable, label: 'Candlelit Wedding Reception Dining', aspect: '4/3' },
  birthday: { url: birthdaySoiree, label: 'Golden Milestone Birthday Soirée', aspect: '4/3' },
  vip_birthday: { url: vipBirthdayLounge, label: 'VIP Birthday Cake Lounge', aspect: '4/3' },
  farewell: { url: farewellPartyNight, label: 'Grand Farewell Celebration', aspect: '4/3' },
  rooftop_stage: { url: rooftopStageLights, label: 'Rooftop Friends DJ Stage', aspect: '16/9' },
  friends: { url: friendsPartyDj, label: 'Rooftop Friends Party & DJ Night', aspect: '4/3' },
  sangeet: { url: sangeetWeddingGala, label: 'Mehndi & Sangeet Wedding Gala', aspect: '4/3' },
  symphony: { url: heroSymphony, label: 'Grand Concert Stage', aspect: '16/9' },
  candlelight: { url: eventCandlelight, label: 'Candlelight Chamber Stage', aspect: '4/3' },
  gala: { url: eventBlacktieGala, label: 'Black-Tie Banquet Hall', aspect: '4/3' },
  sitar: { url: eventClassicalSitar, label: 'Classical Sitar Ensemble', aspect: '4/3' },
  opera: { url: eventOperaSoprano, label: 'Solo Spotlight Stage', aspect: '4/3' },
  atrium: { url: venueGrandAtrium, label: 'Grand Heritage Atrium', aspect: '16/9' },
  poster: { url: null, label: 'Editorial Typographic Poster', aspect: '4/3' },
};

export const ARTWORK_OPTIONS: { key: ArtworkKey; label: string }[] = [
  { key: 'kite', label: 'Kite Festival 2027 (5 Kite Photos)' },
  { key: 'wedding', label: 'Royal Heritage Wedding (5 Wedding Photos)' },
  { key: 'sangeet', label: 'Mehndi & Sangeet Gala (5 Sangeet Photos)' },
  { key: 'birthday', label: 'Golden Birthday Soirée (5 Birthday Photos)' },
  { key: 'farewell', label: 'Grand Farewell Night (5 Farewell Photos)' },
  { key: 'friends', label: 'Rooftop Friends DJ Night (5 Friends Photos)' },
  { key: 'kite_terrace', label: 'Kite Terrace & Live Dhol' },
  { key: 'kite_artisan', label: 'Artisan Kites & Thandai Setup' },
  { key: 'royal_mandap', label: 'Twilight Palace Mandap' },
  { key: 'luxury_banquet', label: 'Candlelit Wedding Reception Dining' },
  { key: 'vip_birthday', label: 'VIP Birthday Cake Lounge' },
  { key: 'rooftop_stage', label: 'Rooftop Friends DJ Stage' },
  { key: 'gala', label: 'Black-Tie Banquet Hall' },
  { key: 'atrium', label: 'Grand Heritage Atrium' },
  { key: 'candlelight', label: 'Candlelight Chamber Stage' },
  { key: 'symphony', label: 'Grand Concert Stage' },
  { key: 'sitar', label: 'Classical Sitar Ensemble' },
  { key: 'opera', label: 'Solo Spotlight Stage' },
  { key: 'poster', label: 'Minimal Typographic Poster' },
];

// Strictly isolated galleries: zero photos are ever shared across different events.
const KITE_FESTIVAL_GALLERY: GallerySlide[] = [
  {
    key: 'kite-1',
    url: kiteFestivalJaipur,
    title: 'Golden-Hour Kite Sky',
    caption: 'Illustrative preview: silk and saffron kites rising above Jaipur heritage skies (January 2027 · date TBA).',
  },
  {
    key: 'kite-2',
    url: kiteTerraceDhol,
    title: 'Terrace Dhol & Celebration',
    caption: 'Illustrative preview: live folk percussion and festival ambience.',
  },
  {
    key: 'kite-3',
    url: kiteArtisanSetup,
    title: 'Artisan Kites & Welcome',
    caption: 'Illustrative preview: handcrafted bamboo kites and festive hospitality.',
  },
  {
    key: 'kite-4',
    url: kiteSweetsChai,
    title: 'Til-Gud Sweets & Masala Chai',
    caption: 'Illustrative preview: curated Rajasthani festive delicacies and chai zone.',
  },
  {
    key: 'kite-5',
    url: kiteCrowdSky,
    title: 'Sunset Flying Lawn',
    caption: 'Illustrative preview: friends and families enjoying sunset kite flying in Jaipur.',
  },
];

const ROYAL_WEDDING_GALLERY: GallerySlide[] = [
  {
    key: 'wedding-1',
    url: royalWeddingJaipur,
    title: 'Royal Wedding Lawn',
    caption: 'Sweeping heritage palace lawns dressed in floral arches and warm lantern light.',
  },
  {
    key: 'wedding-2',
    url: royalMandapNight,
    title: 'Twilight Palace Mandap',
    caption: 'Reflective marble aisle, brass chandeliers, and jasmine cascades at dusk.',
  },
  {
    key: 'wedding-3',
    url: luxuryBanquetTable,
    title: 'Candlelit Reception Dining',
    caption: 'Champagne-gold cutlery, dark linen, and amber candelabras for royal feasts.',
  },
  {
    key: 'wedding-4',
    url: weddingJaimalaAisle,
    title: 'Jaimala Floral Pavilion',
    caption: 'Symmetrical marble walkway lined with glowing brass urlis and fresh rose petals.',
  },
  {
    key: 'wedding-5',
    url: weddingPalaceCourtyard,
    title: 'Sandstone Courtyard Entrance',
    caption: 'Illuminated palace arches, cascading jasmine strings, and oil-lamp welcome pathways.',
  },
];

const BIRTHDAY_SOIREE_GALLERY: GallerySlide[] = [
  {
    key: 'birthday-1',
    url: birthdaySoiree,
    title: 'Golden Milestone Soirée',
    caption: 'Curated birthday styling with champagne-gold accents and intimate courtyard seating.',
  },
  {
    key: 'birthday-2',
    url: vipBirthdayLounge,
    title: 'VIP Cake Lounge',
    caption: 'Tiered gold-leaf birthday cake pedestal framed by velvet lounges and Edison bulbs.',
  },
  {
    key: 'birthday-3',
    url: birthdayBalloonArch,
    title: 'Champagne & Black Balloon Arch',
    caption: 'Sculptural birthday photo lounge glowing beneath warm fairy-light curtains.',
  },
  {
    key: 'birthday-4',
    url: birthdayDessertBar,
    title: 'Dessert & Mocktail Tower',
    caption: 'Crystal glassware tower paired with artisan macarons, tarts, and gourmet pastries.',
  },
  {
    key: 'birthday-5',
    url: birthdayAcousticBand,
    title: 'Live Acoustic Band',
    caption: 'Intimate unplugged performances creating a warm golden-hour birthday atmosphere.',
  },
];

const FAREWELL_NIGHT_GALLERY: GallerySlide[] = [
  {
    key: 'farewell-1',
    url: farewellPartyNight,
    title: 'Grand Farewell Night',
    caption: 'Signature send-off celebration staged beneath warm terrace lights in Lalkothi.',
  },
  {
    key: 'farewell-2',
    url: farewellRedCarpet,
    title: 'Black & Gold Red Carpet',
    caption: 'Velvet-rope arrivals and portrait booth backdrops crafted for formal eveningwear.',
  },
  {
    key: 'farewell-3',
    url: farewellStageTribute,
    title: 'Awards & Memory Tribute Stage',
    caption: 'Spotlight podium moments celebrating milestones, batch titles, and heartfelt speeches.',
  },
  {
    key: 'farewell-4',
    url: farewellDanceFinale,
    title: 'Confetti Dance Floor Finale',
    caption: 'Golden confetti drops and energetic DJ sets closing the night in style.',
  },
  {
    key: 'farewell-5',
    url: farewellDinnerToast,
    title: 'Candlelit Farewell Toast',
    caption: 'Long charcoal-linen dining tables where friends raise glasses to new beginnings.',
  },
];

const FRIENDS_PARTY_GALLERY: GallerySlide[] = [
  {
    key: 'friends-1',
    url: friendsPartyDj,
    title: 'Rooftop Friends DJ Night',
    caption: 'Open-air dancefloor energy overlooking Lalkothi with nonstop Bollywood and house beats.',
  },
  {
    key: 'friends-2',
    url: rooftopStageLights,
    title: 'Skyline Stage & Beams',
    caption: 'Volumetric amber stage lighting tuned against Jaipur’s illuminated skyline.',
  },
  {
    key: 'friends-3',
    url: friendsMocktailBar,
    title: 'Artisan Mocktail Counter',
    caption: 'Matte-black rooftop bar serving smoked citrus mocktails under glowing gold shelves.',
  },
  {
    key: 'friends-4',
    url: friendsRooftopCabanas,
    title: 'Fire-Pit Lounge Cabanas',
    caption: 'Plush open-air seating draped in amber string lights for late-night squad hangouts.',
  },
  {
    key: 'friends-5',
    url: friendsDjSparklers,
    title: 'DJ Booth & Sparkler Finale',
    caption: 'Hands in the air with golden sparklers as resident DJs drop midnight anthems.',
  },
];

const SANGEET_GALA_GALLERY: GallerySlide[] = [
  {
    key: 'sangeet-1',
    url: sangeetWeddingGala,
    title: 'Sangeet & Mehndi Gala',
    caption: 'Vibrant musical performances, choreography lighting, and courtyard glamour.',
  },
  {
    key: 'sangeet-2',
    url: sangeetMehndiLounge,
    title: 'Organic Mehndi Lounge',
    caption: 'Marigold floral swing and skilled henna artists welcoming guests at golden hour.',
  },
  {
    key: 'sangeet-3',
    url: sangeetLedDancefloor,
    title: 'Courtyard Dance Stage',
    caption: 'Warm illuminated dance floor framed by brass chandeliers and floral arches.',
  },
  {
    key: 'sangeet-4',
    url: sangeetDholPercussion,
    title: 'Live Folk Dhol Ensemble',
    caption: 'Traditional Rajasthani percussionists greeting families beneath sandstone arches.',
  },
  {
    key: 'sangeet-5',
    url: sangeetRoyalFeast,
    title: 'Royal Tasting Feast',
    caption: 'Hammered brass buffet counters presenting curated vegetarian delicacies.',
  },
];

const SINGLE_LEGACY_SLIDES: Record<
  'symphony' | 'candlelight' | 'gala' | 'sitar' | 'opera' | 'atrium',
  GallerySlide
> = {
  symphony: {
    key: 'legacy-symphony',
    url: heroSymphony,
    title: 'Grand Concert Stage',
    caption: 'Concert-grade sound, staging, and lighting choreography.',
  },
  candlelight: {
    key: 'legacy-candlelight',
    url: eventCandlelight,
    title: 'Candlelight Chamber',
    caption: 'Warm candlelight framing intimate acoustic and instrumental recitals.',
  },
  gala: {
    key: 'legacy-gala',
    url: eventBlacktieGala,
    title: 'Black-Tie Ballroom',
    caption: 'Formal banquet staging engineered for luxury hospitality.',
  },
  sitar: {
    key: 'legacy-sitar',
    url: eventClassicalSitar,
    title: 'Classical Sitar Ensemble',
    caption: 'Live classical maestros elevating formal receptions.',
  },
  opera: {
    key: 'legacy-opera',
    url: eventOperaSoprano,
    title: 'Spotlight Performance',
    caption: 'Dramatic theatrical lighting reserved for headline stage moments.',
  },
  atrium: {
    key: 'legacy-atrium',
    url: venueGrandAtrium,
    title: 'Grand Heritage Atrium',
    caption: 'Architectural arrival foyer designed for smooth VIP guest flow.',
  },
};

const ARTWORK_GROUP_MAP: Partial<Record<ArtworkKey, GallerySlide[]>> = {
  kite: KITE_FESTIVAL_GALLERY,
  kite_terrace: KITE_FESTIVAL_GALLERY,
  kite_artisan: KITE_FESTIVAL_GALLERY,
  wedding: ROYAL_WEDDING_GALLERY,
  royal_mandap: ROYAL_WEDDING_GALLERY,
  luxury_banquet: ROYAL_WEDDING_GALLERY,
  birthday: BIRTHDAY_SOIREE_GALLERY,
  vip_birthday: BIRTHDAY_SOIREE_GALLERY,
  farewell: FAREWELL_NIGHT_GALLERY,
  friends: FRIENDS_PARTY_GALLERY,
  rooftop_stage: FRIENDS_PARTY_GALLERY,
  sangeet: SANGEET_GALA_GALLERY,
};

const CATEGORY_GROUP_MAP: Record<EventCategory, GallerySlide[]> = {
  festival: KITE_FESTIVAL_GALLERY,
  wedding: ROYAL_WEDDING_GALLERY,
  birthday: BIRTHDAY_SOIREE_GALLERY,
  farewell: FAREWELL_NIGHT_GALLERY,
  friends: FRIENDS_PARTY_GALLERY,
  concert: [SINGLE_LEGACY_SLIDES.symphony, SINGLE_LEGACY_SLIDES.opera, SINGLE_LEGACY_SLIDES.candlelight],
  gala: [SINGLE_LEGACY_SLIDES.gala, SINGLE_LEGACY_SLIDES.atrium],
  cultural: [SINGLE_LEGACY_SLIDES.sitar, SINGLE_LEGACY_SLIDES.candlelight],
};

function prioritizeHeroSlide(slides: GallerySlide[], heroArtworkKey: ArtworkKey): GallerySlide[] {
  const heroUrl = ARTWORK_MAP[heroArtworkKey]?.url;
  if (!heroUrl) return slides;
  const matchIdx = slides.findIndex((s) => s.url === heroUrl);
  if (matchIdx <= 0) return slides;
  return [slides[matchIdx], ...slides.slice(0, matchIdx), ...slides.slice(matchIdx + 1)];
}

/**
 * Returns ONLY the photos that belong to this specific event.
 * Never borrows photos from unrelated events.
 */
export function getEventGallery(artworkKey: ArtworkKey, category: EventCategory): GallerySlide[] {
  const group = ARTWORK_GROUP_MAP[artworkKey];
  if (group) {
    return prioritizeHeroSlide(group, artworkKey);
  }
  if (artworkKey !== 'poster' && artworkKey in SINGLE_LEGACY_SLIDES) {
    return [SINGLE_LEGACY_SLIDES[artworkKey as keyof typeof SINGLE_LEGACY_SLIDES]];
  }
  return CATEGORY_GROUP_MAP[category] ?? KITE_FESTIVAL_GALLERY;
}

/**
 * Resolves an event's active cover photo URL (uploaded R2/HTTPS photo first,
 * otherwise `null` so ArtworkFrame renders the curated preset artwork).
 */
export function resolveEventCoverUrl(event: {
  coverImageUrl?: string;
  galleryImages?: Array<{ url: string; caption?: string }>;
}): string | null {
  const raw =
    (typeof event.coverImageUrl === 'string' && event.coverImageUrl.trim()) ||
    event.galleryImages?.[0]?.url?.trim() ||
    '';
  if (!raw) return null;
  const resolved = resolveMediaUrl(raw);
  return resolved || null;
}

/**
 * Builds the event detail carousel slides: uploaded R2 / HTTPS photos appear first,
 * falling back to the curated theme gallery when no custom photos are attached.
 */
export function buildEventGallerySlides(event: {
  title: string;
  artworkKey: ArtworkKey;
  category: EventCategory;
  coverImageUrl?: string;
  galleryImages?: Array<{ url: string; key?: string; caption?: string }>;
}): GallerySlide[] {
  const uploaded: GallerySlide[] = [];
  const seen = new Set<string>();

  if (Array.isArray(event.galleryImages)) {
    event.galleryImages.forEach((photo, idx) => {
      const resolved = typeof photo?.url === 'string' ? resolveMediaUrl(photo.url) : '';
      if (!resolved || seen.has(resolved)) return;
      seen.add(resolved);
      uploaded.push({
        key: photo.key || `uploaded-${idx}`,
        url: resolved,
        title: photo.caption?.trim() || `${event.title} · Photo ${idx + 1}`,
        caption: photo.caption?.trim() || `Event gallery photo ${idx + 1}`,
      });
    });
  }

  const cover = resolveEventCoverUrl(event);
  if (cover && !seen.has(cover)) {
    uploaded.unshift({
      key: 'uploaded-cover',
      url: cover,
      title: event.title,
      caption: 'Featured event photo',
    });
  }

  if (uploaded.length > 0) {
    return uploaded;
  }

  return getEventGallery(event.artworkKey, event.category);
}

// Curated Home showcase strip featuring highlights across all 6 Jashnika Jaipur events
export const HOME_SHOWCASE_GALLERY: GallerySlide[] = [
  KITE_FESTIVAL_GALLERY[0],
  KITE_FESTIVAL_GALLERY[3],
  ROYAL_WEDDING_GALLERY[3],
  ROYAL_WEDDING_GALLERY[4],
  BIRTHDAY_SOIREE_GALLERY[2],
  BIRTHDAY_SOIREE_GALLERY[3],
  FAREWELL_NIGHT_GALLERY[1],
  FAREWELL_NIGHT_GALLERY[3],
  FRIENDS_PARTY_GALLERY[2],
  SANGEET_GALA_GALLERY[1],
  SANGEET_GALA_GALLERY[2],
  FRIENDS_PARTY_GALLERY[4],
];
