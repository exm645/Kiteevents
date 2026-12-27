import { getEventGallery, HOME_SHOWCASE_GALLERY, type GallerySlide } from './artwork';
import { pickSpotlightEvent } from './eventSelectors';
import type { EventRecord } from '../types';

/**
 * Builds the homepage moments filmstrip dynamically from live published events' galleries.
 * Interleaves slides across live events so the strip showcases variety automatically.
 * Falls back to the evergreen curated showcase only when zero published events exist.
 */
export function buildDynamicMomentsGallery(events: EventRecord[], maxSlides = 12): GallerySlide[] {
  if (events.length === 0) return HOME_SHOWCASE_GALLERY.slice(0, maxSlides);

  const spotlight = pickSpotlightEvent(events);
  const ordered = spotlight
    ? [spotlight, ...events.filter((e) => e.id !== spotlight.id)]
    : [...events];

  const buckets = ordered.map((ev) => getEventGallery(ev.artworkKey, ev.category));
  const seenUrls = new Set<string>();
  const result: GallerySlide[] = [];
  let round = 0;

  while (result.length < maxSlides) {
    let addedInRound = false;
    for (const slides of buckets) {
      const slide = slides[round];
      if (!slide) continue;
      addedInRound = true;
      if (seenUrls.has(slide.url)) continue;
      seenUrls.add(slide.url);
      result.push(slide);
      if (result.length >= maxSlides) break;
    }
    if (!addedInRound) break;
    round += 1;
  }

  return result.length > 0 ? result : HOME_SHOWCASE_GALLERY.slice(0, maxSlides);
}
