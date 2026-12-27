import kiteFestivalJaipur from '../assets/images/kite_festival_jaipur_1798339062362.jpg';
import royalWeddingJaipur from '../assets/images/royal_wedding_jaipur_1798339061693.jpg';
import birthdaySoiree from '../assets/images/birthday_soiree_1798339063053.jpg';
import farewellPartyNight from '../assets/images/farewell_party_night_1798339062891.jpg';
import friendsPartyDj from '../assets/images/friends_party_dj_1798339063440.jpg';
import sangeetWeddingGala from '../assets/images/sangeet_wedding_gala_1798339063507.jpg';
import heroSymphony from '../assets/images/hero_symphony_gala_1798306930283.jpg';
import eventCandlelight from '../assets/images/event_candlelight_strings_1798306931481.jpg';
import eventBlacktieGala from '../assets/images/event_blacktie_gala_1798306931663.jpg';
import eventClassicalSitar from '../assets/images/event_classical_sitar_1798306931070.jpg';
import eventOperaSoprano from '../assets/images/event_opera_soprano_1798306931761.jpg';
import venueGrandAtrium from '../assets/images/venue_grand_atrium_1798306931698.jpg';
import type { ArtworkKey } from '../types';

export const ARTWORK_MAP: Record<ArtworkKey, { url: string | null; label: string; aspect: string }> = {
  kite: {
    url: kiteFestivalJaipur,
    label: 'Jaipur Kite Festival Sky',
    aspect: '16/9',
  },
  wedding: {
    url: royalWeddingJaipur,
    label: 'Royal Heritage Wedding Lawn',
    aspect: '4/3',
  },
  birthday: {
    url: birthdaySoiree,
    label: 'Golden Milestone Birthday Soirée',
    aspect: '4/3',
  },
  farewell: {
    url: farewellPartyNight,
    label: 'Grand Farewell Celebration',
    aspect: '4/3',
  },
  friends: {
    url: friendsPartyDj,
    label: 'Rooftop Friends Party & DJ Night',
    aspect: '4/3',
  },
  sangeet: {
    url: sangeetWeddingGala,
    label: 'Mehndi & Sangeet Wedding Gala',
    aspect: '4/3',
  },
  symphony: {
    url: heroSymphony,
    label: 'Grand Symphony Hall',
    aspect: '16/9',
  },
  candlelight: {
    url: eventCandlelight,
    label: 'Candlelight Chamber Stage',
    aspect: '4/3',
  },
  gala: {
    url: eventBlacktieGala,
    label: 'Black-Tie Banquet Hall',
    aspect: '4/3',
  },
  sitar: {
    url: eventClassicalSitar,
    label: 'Classical Sitar Ensemble',
    aspect: '4/3',
  },
  opera: {
    url: eventOperaSoprano,
    label: 'Solo Opera Spotlight',
    aspect: '4/3',
  },
  atrium: {
    url: venueGrandAtrium,
    label: 'Grand Heritage Atrium',
    aspect: '16/9',
  },
  poster: {
    url: null,
    label: 'Editorial Typographic Poster',
    aspect: '4/3',
  },
};

export const ARTWORK_OPTIONS: { key: ArtworkKey; label: string }[] = [
  { key: 'kite', label: 'Jaipur Kite Festival' },
  { key: 'wedding', label: 'Royal Heritage Wedding' },
  { key: 'sangeet', label: 'Mehndi & Sangeet Gala' },
  { key: 'birthday', label: 'Golden Birthday Soirée' },
  { key: 'farewell', label: 'Grand Farewell Party' },
  { key: 'friends', label: 'Rooftop Friends DJ Night' },
  { key: 'gala', label: 'Black-Tie Banquet Hall' },
  { key: 'atrium', label: 'Grand Heritage Atrium' },
  { key: 'candlelight', label: 'Candlelight Chamber Stage' },
  { key: 'symphony', label: 'Grand Symphony Hall' },
  { key: 'sitar', label: 'Classical Sitar Ensemble' },
  { key: 'opera', label: 'Solo Opera Spotlight' },
  { key: 'poster', label: 'Minimal Typographic Poster' },
];
