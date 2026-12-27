import { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';

interface ResolvedPlace {
  name: string;
  formattedAddress: string;
  lat: number;
  lng: number;
}

interface JaipurVenueMapProps {
  query?: string;
  venueLabel?: string;
  subtitle?: string;
  heightClassName?: string;
}

const DEFAULT_QUERY = 'Jaipur, Rajasthan, India';
const DEFAULT_VENUE_LABEL = 'JASHNIKA EVENTS — Jaipur, Rajasthan';
const DEFAULT_SUBTITLE = 'City Hub · Exact event venues & gate pins shared per confirmed edition';
const DEFAULT_MAP_BADGE = 'Interactive Venue Map';

// Regional India viewport center used only before Places API (New) resolves the exact place.
const INDIA_OVERVIEW_CENTER = { lat: 20.5937, lng: 78.9629 };
const PLACE_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PLACES_BACKOFF_TTL_MS = 30 * 60 * 1000;
const PLACES_BACKOFF_KEY = 'jashnika_places_backoff_v1';

function isPlacesBackedOff(): boolean {
  try {
    const raw = localStorage.getItem(PLACES_BACKOFF_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts) || Date.now() - ts > PLACES_BACKOFF_TTL_MS) {
      localStorage.removeItem(PLACES_BACKOFF_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function markPlacesBackedOff(): void {
  try {
    localStorage.setItem(PLACES_BACKOFF_KEY, String(Date.now()));
  } catch {
    // Ignore storage quota errors
  }
}

function readCachedPlace(searchQuery: string): ResolvedPlace | null {
  try {
    const raw = localStorage.getItem(`jashnika_place_v1:${searchQuery.toLowerCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: number; place?: ResolvedPlace };
    if (!parsed.ts || !parsed.place || Date.now() - parsed.ts > PLACE_CACHE_TTL_MS) {
      return null;
    }
    if (Number.isFinite(parsed.place.lat) && Number.isFinite(parsed.place.lng)) {
      return parsed.place;
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedPlace(searchQuery: string, place: ResolvedPlace): void {
  try {
    localStorage.setItem(
      `jashnika_place_v1:${searchQuery.toLowerCase()}`,
      JSON.stringify({ ts: Date.now(), place })
    );
  } catch {
    // Ignore storage quota errors
  }
}

function LalkothiPlaceLayer({
  searchQuery,
  venueLabel,
  cachedPlace,
  onResolved,
  onFallback,
}: {
  searchQuery: string;
  venueLabel: string;
  cachedPlace: ResolvedPlace | null;
  onResolved: (place: ResolvedPlace | null, errorMsg: string) => void;
  onFallback: () => void;
}) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const [resolved, setResolved] = useState<ResolvedPlace | null>(cachedPlace);
  const [infoOpen, setInfoOpen] = useState(true);
  const lastFetchedQueryRef = useRef<string>('');
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (!cachedPlace || !map) return;
    map.panTo({ lat: cachedPlace.lat, lng: cachedPlace.lng });
    map.setZoom(14);
  }, [cachedPlace, map]);

  useEffect(() => {
    if (cachedPlace) return;
    if (!placesLib || !searchQuery) return;
    if (lastFetchedQueryRef.current === searchQuery || inFlightRef.current) return;

    let cancelled = false;
    inFlightRef.current = true;
    lastFetchedQueryRef.current = searchQuery;

    (async () => {
      try {
        const PlaceClass = placesLib.Place;
        if (!PlaceClass || typeof PlaceClass.searchByText !== 'function') {
          throw new Error('Places API (New) is not available for this key.');
        }
        const { places } = await PlaceClass.searchByText({
          textQuery: searchQuery,
          fields: ['displayName', 'location', 'formattedAddress'],
          region: 'IN',
          language: 'en',
        });
        if (cancelled) return;
        const first = places?.[0];
        const loc = first?.location;
        if (loc) {
          const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
          const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            const nextPlace: ResolvedPlace = {
              name: first.displayName || venueLabel,
              formattedAddress: first.formattedAddress || searchQuery,
              lat,
              lng,
            };
            writeCachedPlace(searchQuery, nextPlace);
            setResolved(nextPlace);
            onResolved(nextPlace, '');
            if (map) {
              map.panTo({ lat, lng });
              map.setZoom(14);
            }
            return;
          }
        }
        onFallback();
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : String(err);
        if (/OverQuota|QuotaExceeded|RESOURCE_EXHAUSTED/i.test(message)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          markPlacesBackedOff();
        } else if (/REQUEST_DENIED|not available|PERMISSION_DENIED|API_KEY/i.test(message)) {
          markPlacesBackedOff();
        }
        onFallback();
      } finally {
        inFlightRef.current = false;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [cachedPlace, placesLib, searchQuery, venueLabel, map, onResolved, onFallback]);

  if (!resolved) return null;

  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(resolved.formattedAddress || searchQuery)}`;

  return (
    <>
      <AdvancedMarker
        position={{ lat: resolved.lat, lng: resolved.lng }}
        title={venueLabel}
        onClick={() => setInfoOpen((open) => !open)}
      >
        <Pin background="#E9B95C" borderColor="#0B0A09" glyphColor="#0B0A09" scale={1.15} />
      </AdvancedMarker>

      {infoOpen && (
        <InfoWindow
          position={{ lat: resolved.lat, lng: resolved.lng }}
          pixelOffset={[0, -36]}
          onCloseClick={() => setInfoOpen(false)}
        >
          <div className="p-1 text-[#0B0A09] max-w-[230px]">
            <p className="font-semibold text-sm leading-snug mb-1">{venueLabel}</p>
            <p className="text-xs text-[#4A4741] leading-relaxed mb-2">
              {resolved.formattedAddress}
            </p>
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B6B28] hover:underline"
            >
              Get Directions
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function JaipurVenueMap({
  query = DEFAULT_QUERY,
  venueLabel = DEFAULT_VENUE_LABEL,
  subtitle = DEFAULT_SUBTITLE,
  heightClassName = 'h-[420px]',
}: JaipurVenueMapProps) {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const [useEmbedFallback, setUseEmbedFallback] = useState(() => isPlacesBackedOff());
  const [cachedPlace, setCachedPlace] = useState<ResolvedPlace | null>(() => readCachedPlace(query));
  const [resolvedPlace, setResolvedPlace] = useState<ResolvedPlace | null>(() => readCachedPlace(query));
  const [lookupMessage, setLookupMessage] = useState('');

  useEffect(() => {
    const nextCached = readCachedPlace(query);
    setCachedPlace(nextCached);
    setResolvedPlace(nextCached);
    setLookupMessage('');
    setUseEmbedFallback(isPlacesBackedOff());
  }, [query]);
  const handleResolved = useCallback((place: ResolvedPlace | null, errMsg: string) => {
    setResolvedPlace(place);
    setLookupMessage(errMsg);
  }, []);
  const handleFallback = useCallback(() => {
    setUseEmbedFallback(true);
  }, []);
  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(resolvedPlace?.formattedAddress || query)}`;

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '400px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const showSdkMap = Boolean(apiKey) && !useEmbedFallback;

  return (
    <div ref={containerRef} className="border border-[#FAF5EE]/12 bg-[#141210] overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-[#FAF5EE]/10">
        <div className="flex items-start gap-3 min-w-0">
          <MapPin className="w-4 h-4 text-[#E9B95C] mt-0.5 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#FAF5EE] truncate">{venueLabel}</p>
            <p className="text-xs text-[#B8ADA0] truncate">
              {resolvedPlace?.formattedAddress || subtitle}
            </p>
          </div>
        </div>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 border border-[#E9B95C]/60 text-[#E9B95C] px-3.5 py-2 text-xs font-medium hover:bg-[#E9B95C] hover:text-[#0B0A09] transition-colors whitespace-nowrap shrink-0"
        >
          <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
          Open in Google Maps
        </a>
      </div>

      {!inView ? (
        <div className={`w-full ${heightClassName} bg-[#0E0C0A] flex items-center justify-center`}>
          <p className="font-mono text-xs text-[#B8ADA0] tracking-[0.12em]">
            Loading {venueLabel} Map…
          </p>
        </div>
      ) : showSdkMap ? (
        <div className={`relative w-full ${heightClassName}`}>
          <APIProvider apiKey={apiKey} region="IN" language="en">
            <GoogleMap
              defaultCenter={cachedPlace ? { lat: cachedPlace.lat, lng: cachedPlace.lng } : INDIA_OVERVIEW_CENTER}
              defaultZoom={cachedPlace ? 14 : 5}
              mapId="DEMO_MAP_ID"
              gestureHandling="cooperative"
              streetViewControl={false}
              mapTypeControl={false}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              className="w-full h-full"
            >
              <LalkothiPlaceLayer
                searchQuery={query}
                venueLabel={venueLabel}
                cachedPlace={cachedPlace}
                onResolved={handleResolved}
                onFallback={handleFallback}
              />
            </GoogleMap>
          </APIProvider>
          {lookupMessage && (
            <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-md bg-[#0B0A09]/90 border border-[#E9B95C]/35 px-3.5 py-2 text-xs text-[#FAF5EE]">
              {lookupMessage}
            </div>
          )}
        </div>
      ) : (
        <div className={`relative w-full ${heightClassName} bg-[#0E0C0A]`}>
          <iframe
            title={`${venueLabel} map`}
            src={`https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=&z=14&ie=UTF8&iwloc=&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
            className="w-full h-full border-0 brightness-[0.9] contrast-[1.05]"
          />
          <div className="absolute bottom-3 left-3 bg-[#0B0A09]/90 border border-[#E9B95C]/40 px-3 py-1.5 text-[11px] font-mono text-[#FAF5EE] pointer-events-none">
            {DEFAULT_MAP_BADGE}
          </div>
        </div>
      )}
    </div>
  );
}
