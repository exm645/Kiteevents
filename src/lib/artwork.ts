import heroSymphony from '../assets/images/hero_symphony_gala_1798306930283.jpg';
import eventCandlelight from '../assets/images/event_candlelight_strings_1798306931481.jpg';
import eventBlacktieGala from '../assets/images/event_blacktie_gala_1798306931663.jpg';
import eventClassicalSitar from '../assets/images/event_classical_sitar_1798306931070.jpg';
import eventOperaSoprano from '../assets/images/event_opera_soprano_1798306931761.jpg';
import venueGrandAtrium from '../assets/images/venue_grand_atrium_1798306931698.jpg';
import type { ArtworkKey } from '../types';

export const ARTWORK_MAP: Record<ArtworkKey, { url: string | null; label: string; aspect: string }> = {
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
    label: 'Grand Basalt Atrium',
    aspect: '16/9',
  },
  poster: {
    url: null,
    label: 'Editorial Typographic Poster',
    aspect: '4/3',
  },
};

export const ARTWORK_OPTIONS: { key: ArtworkKey; label: string }[] = [
  { key: 'symphony', label: 'Grand Symphony Hall' },
  { key: 'candlelight', label: 'Candlelight Chamber Stage' },
  { key: 'gala', label: 'Black-Tie Banquet Hall' },
  { key: 'sitar', label: 'Classical Sitar Ensemble' },
  { key: 'opera', label: 'Solo Opera Spotlight' },
  { key: 'atrium', label: 'Grand Basalt Atrium' },
  { key: 'poster', label: 'Minimal Typographic Poster' },
];
