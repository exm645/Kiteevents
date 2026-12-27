import { useEffect, useRef, useState } from 'react';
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

const DEFAULT_QUERY = 'Lalkothi, Jaipur, Rajasthan, India';
const DEFAULT_VENUE_LABEL = 'Jashnika Events — Lalkothi, Jaipur';
const DEFAULT_SUBTITLE = 'Lalkothi Heritage Ground & Event Hub, Jaipur, Rajasthan';

// Regional India viewport center used only before Places API (New) resolves the exact place.
const INDIA_OVERVIEW_CENTER = { lat: 20.5937, lng: 78.9629 };

function LalkothiPlaceLayer({
  searchQuery,
  venueLabel,
  onResolved,
}: {
  searchQuery: string;
  venueLabel: string;
  onResolved: (place: ResolvedPlace | null, errorMsg: string) => void;
}) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const [resolved, setResolved] = useState<ResolvedPlace | null>(null);
  const [infoOpen, setInfoOpen] = useState(true);
  const lastFetchedQueryRef = useRef<string>('');
  const inFlightRef = useRef(false);

  useEffect(() => {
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
            setResolved(nextPlace);
            onResolved(nextPlace, '');
            if (map) {
              map.panTo({ lat, lng });
              map.setZoom(14);
            }
            return;
          }
        }
        onResolved(null, 'Location could not be pinned automatically. Use the Directions link below.');
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : String(err);
        if (/OverQuota|QuotaExceeded|RESOURCE_EXHAUSTED/i.test(message)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onResolved(null, 'Map pin temporarily unavailable. Open Google Maps for live directions.');
      } finally {
        inFlightRef.current = false;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [placesLib, searchQuery, venueLabel, map, onResolved]);

  if (!resolved) return null;

  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(resolved.formattedAddress || searchQuery)}`;

  return (
    <>
      <AdvancedMarker
        position={{ lat: resolved.lat, lng: resolved.lng }}
        title={venueLabel}
        onClick={() => setInfoOpen((open) => !open)}
      >
        <Pin background="#D4AF6A" borderColor="#0B0B0D" glyphColor="#0B0B0D" scale={1.15} />
      </AdvancedMarker>

      {infoOpen && (
        <InfoWindow
          position={{ lat: resolved.lat, lng: resolved.lng }}
          pixelOffset={[0, -36]}
          onCloseClick={() => setInfoOpen(false)}
        >
          <div className="p-1 text-[#0B0B0D] max-w-[230px]">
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
  const [resolvedPlace, setResolvedPlace] = useState<ResolvedPlace | null>(null);
  const [lookupMessage, setLookupMessage] = useState('');
  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(resolvedPlace?.formattedAddress || query)}`;

  return (
    <div className="border border-[#F4EFE6]/12 bg-[#121216] overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-[#F4EFE6]/10">
        <div className="flex items-start gap-3 min-w-0">
          <MapPin className="w-4 h-4 text-[#D4AF6A] mt-0.5 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#F4EFE6] truncate">{venueLabel}</p>
            <p className="text-xs text-[#A39E93] truncate">
              {resolvedPlace?.formattedAddress || subtitle}
            </p>
          </div>
        </div>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 border border-[#D4AF6A]/60 text-[#D4AF6A] px-3.5 py-2 text-xs font-medium hover:bg-[#D4AF6A] hover:text-[#0B0B0D] transition-colors whitespace-nowrap shrink-0"
        >
          <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
          Open in Google Maps
        </a>
      </div>

      {apiKey ? (
        <div className={`relative w-full ${heightClassName}`}>
          <APIProvider apiKey={apiKey} region="IN" language="en">
            <GoogleMap
              defaultCenter={INDIA_OVERVIEW_CENTER}
              defaultZoom={5}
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
                onResolved={(place, errMsg) => {
                  setResolvedPlace(place);
                  setLookupMessage(errMsg);
                }}
              />
            </GoogleMap>
          </APIProvider>
          {lookupMessage && (
            <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-md bg-[#0B0B0D]/90 border border-[#D4AF6A]/35 px-3.5 py-2 text-xs text-[#F4EFE6]">
              {lookupMessage}
            </div>
          )}
        </div>
      ) : (
        <div className={`w-full ${heightClassName} flex flex-col items-center justify-center p-8 text-center bg-[#0E0E12]`}>
          <MapPin className="w-8 h-8 text-[#D4AF6A] mb-4" aria-hidden="true" />
          <p className="font-display text-2xl text-[#F4EFE6] mb-2">Lalkothi, Jaipur</p>
          <p className="text-sm text-[#A39E93] max-w-md mb-5">
            Our flagship celebration hub in the heart of Lalkothi, Jaipur. Open Google Maps for
            turn-by-turn navigation directly to the venue.
          </p>
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-[#D4AF6A] text-[#0B0B0D] px-6 py-2.5 text-xs font-semibold hover:bg-[#E2C48A] transition-colors"
          >
            Open Lalkothi on Google Maps
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      )}
    </div>
  );
}
