import { BRAND_NAME, KITE_FESTIVAL_ID, SITE_URL } from './domain';

export type PolicySlug = 'privacy' | 'terms' | 'refund-policy' | 'event-rules';

export type AppRoute =
  | { view: 'program'; path: '/' | '/events'; anchor?: string }
  | { view: 'detail'; path: string; eventId: string }
  | { view: 'partners'; path: '/partners' }
  | { view: 'tickets'; path: '/my-passes' }
  | { view: 'organizer'; path: '/organizer' }
  | { view: 'policy'; path: `/${PolicySlug}`; slug: PolicySlug };

export function parseHashRoute(rawHash: string): AppRoute {
  const cleaned = (rawHash || '').replace(/^#/, '');
  const [pathPart, anchorPart] = cleaned.split('#');
  const path = (pathPart || '/').trim() || '/';
  const normalized = path.startsWith('/') ? path : `/${path}`;

  if (normalized === '/kite-festival') {
    return { view: 'detail', path: '/kite-festival', eventId: KITE_FESTIVAL_ID };
  }
  if (normalized.startsWith('/events/')) {
    const id = decodeURIComponent(normalized.slice('/events/'.length).split('/')[0] || '');
    if (id) {
      return { view: 'detail', path: `/events/${encodeURIComponent(id)}`, eventId: id };
    }
  }
  if (normalized === '/partners' || normalized === '/stall-booking') {
    return { view: 'partners', path: '/partners' };
  }
  if (normalized === '/my-passes' || normalized === '/tickets' || normalized === '/account') {
    return { view: 'tickets', path: '/my-passes' };
  }
  if (normalized === '/organizer' || normalized === '/admin') {
    return { view: 'organizer', path: '/organizer' };
  }
  if (normalized === '/privacy') {
    return { view: 'policy', path: '/privacy', slug: 'privacy' };
  }
  if (normalized === '/terms') {
    return { view: 'policy', path: '/terms', slug: 'terms' };
  }
  if (normalized === '/refund-policy') {
    return { view: 'policy', path: '/refund-policy', slug: 'refund-policy' };
  }
  if (normalized === '/event-rules') {
    return { view: 'policy', path: '/event-rules', slug: 'event-rules' };
  }
  return {
    view: 'program',
    path: normalized === '/events' ? '/events' : '/',
    anchor: anchorPart || undefined,
  };
}

export function buildHashUrl(path: string, anchor?: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return anchor ? `#${normalized}#${anchor}` : `#${normalized}`;
}

export function applyRouteSeo(route: AppRoute, eventTitle?: string): void {
  if (typeof document === 'undefined') return;
  let title = `${BRAND_NAME} — Experiences Worth Celebrating | Jaipur`;
  let description =
    `${BRAND_NAME} — Curated festivals, weddings, concerts, birthdays, farewell & private celebrations in Jaipur. View live upcoming events, pricing, and instant enquiries.`;
  let robots = 'index,follow';

  if (route.view === 'detail') {
    title = eventTitle ? `${eventTitle} | ${BRAND_NAME}` : `Event Details | ${BRAND_NAME}`;
    description = eventTitle
      ? `Explore ${eventTitle} by ${BRAND_NAME} in Jaipur. View tiers, pricing, venue status, and enquiry options.`
      : description;
  } else if (route.view === 'partners') {
    title = `Partner With Us — Sponsors, Stalls & Artists | ${BRAND_NAME}`;
    description =
      'Submit sponsorship, food/exhibitor stall, artist/performer, corporate/tourism, or press enquiries to JASHNIKA EVENTS Jaipur.';
  } else if (route.view === 'policy') {
    const labels: Record<PolicySlug, string> = {
      privacy: 'Privacy Policy',
      terms: 'Terms of Use & Booking Terms',
      'refund-policy': 'Cancellation & Refund Policy',
      'event-rules': 'Event Rules & Safety Guidelines',
    };
    title = `${labels[route.slug]} | ${BRAND_NAME}`;
    description = `${labels[route.slug]} for ${BRAND_NAME}, Jaipur.`;
  } else if (route.view === 'tickets') {
    title = `My Passes | ${BRAND_NAME}`;
    robots = 'noindex,nofollow';
  } else if (route.view === 'organizer') {
    title = `Organizer Console | ${BRAND_NAME}`;
    robots = 'noindex,nofollow';
  }

  document.title = title;
  const setMeta = (selector: string, content: string) => {
    const el = document.querySelector(selector);
    if (el) el.setAttribute('content', content);
  };
  setMeta('meta[name="description"]', description);
  setMeta('meta[property="og:title"]', title);
  setMeta('meta[property="og:description"]', description);
  setMeta('meta[name="robots"]', robots);

  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  const canonicalUrl = route.path === '/' ? `${SITE_URL}/` : `${SITE_URL}/#${route.path}`;
  canonical.setAttribute('href', canonicalUrl);
}
