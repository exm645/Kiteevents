import { BRAND_NAME, KITE_FESTIVAL_ID, SITE_URL } from './domain';
import { LEGAL_POLICY_BY_SLUG } from './legalPolicies';

export type PolicySlug = string;

export type AppRoute =
  | { view: 'program'; path: '/' | '/events'; anchor?: string }
  | { view: 'about'; path: '/about' }
  | { view: 'detail'; path: string; eventId: string }
  | { view: 'partners'; path: '/partners' }
  | { view: 'customer_login'; path: '/login' }
  | { view: 'customer_dashboard'; path: '/dashboard' }
  | { view: 'admin_login'; path: '/admin/login' }
  | { view: 'admin_dashboard'; path: '/admin' }
  | { view: 'staff_login'; path: '/staff/login' }
  | { view: 'staff_dashboard'; path: '/staff' }
  | { view: 'policy'; path: string; slug: string };

const LEGACY_POLICY_SLUGS = new Set([
  'privacy',
  'terms',
  'refund-policy',
  'event-rules',
  'booking-policy',
  'cookie-policy',
  'data-retention',
  'grievance-redressal',
  'liability-disclaimer',
  'force-majeure',
  'anti-fraud',
  'media-consent',
  'intellectual-property',
  'partners-vendors',
  'admin-authority',
  'accessibility-conduct',
]);

export function getAppBasePath(rawBase?: string): string {
  const source =
    rawBase !== undefined
      ? rawBase
      : typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
        ? import.meta.env.BASE_URL
        : '/';
  const trimmed = (source || '/').trim();
  if (!trimmed || trimmed === '/' || trimmed === '.' || trimmed === './') {
    return '';
  }
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.replace(/\/+$/, '');
}

function normalizePathname(rawPath: string): string {
  const trimmed = (rawPath || '/').trim().split('?')[0] || '/';
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  if (withLeading.length > 1) {
    return withLeading.replace(/\/+$/, '') || '/';
  }
  return '/';
}

export function parseAppPath(rawPath: string, anchor?: string): AppRoute {
  const normalized = normalizePathname(rawPath);
  const cleanAnchor = anchor ? anchor.replace(/^#/, '').trim() || undefined : undefined;

  if (normalized === '/about' || normalized === '/about-us') {
    return { view: 'about', path: '/about' };
  }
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
  if (normalized === '/login' || normalized === '/customer/login') {
    return { view: 'customer_login', path: '/login' };
  }
  if (
    normalized === '/dashboard' ||
    normalized === '/my-passes' ||
    normalized === '/tickets' ||
    normalized === '/account'
  ) {
    return { view: 'customer_dashboard', path: '/dashboard' };
  }
  if (normalized === '/admin/login' || normalized === '/organizer/login') {
    return { view: 'admin_login', path: '/admin/login' };
  }
  if (normalized === '/admin' || normalized === '/organizer') {
    return { view: 'admin_dashboard', path: '/admin' };
  }
  if (normalized === '/staff/login') {
    return { view: 'staff_login', path: '/staff/login' };
  }
  if (normalized === '/staff') {
    return { view: 'staff_dashboard', path: '/staff' };
  }
  if (normalized === '/policies') {
    return { view: 'policy', path: '/policies', slug: 'terms' };
  }
  if (normalized.startsWith('/policies/')) {
    const slug = decodeURIComponent(normalized.slice('/policies/'.length).split('/')[0] || '').toLowerCase();
    if (slug && LEGAL_POLICY_BY_SLUG[slug]) {
      return { view: 'policy', path: `/policies/${slug}`, slug };
    }
    return { view: 'policy', path: '/policies', slug: 'terms' };
  }
  const bareSlug = normalized.slice(1).toLowerCase();
  if (LEGACY_POLICY_SLUGS.has(bareSlug)) {
    return { view: 'policy', path: `/policies/${bareSlug}`, slug: bareSlug };
  }
  return {
    view: 'program',
    path: normalized === '/events' ? '/events' : '/',
    anchor: cleanAnchor,
  };
}

export function parseHashRoute(rawHash: string): AppRoute {
  const cleaned = (rawHash || '').replace(/^#/, '');
  const [pathPart, anchorPart] = cleaned.split('#');
  return parseAppPath(pathPart || '/', anchorPart);
}

export function parseLocationRoute(
  pathname: string,
  hash = '',
  rawBase?: string
): { route: AppRoute; fromLegacyHash: boolean } {
  const trimmedHash = (hash || '').trim();
  // Support legacy /#/... bookmarks seamlessly and signal App to upgrade to clean URLs
  if (trimmedHash.startsWith('#/')) {
    return { route: parseHashRoute(trimmedHash), fromLegacyHash: true };
  }
  const basePath = getAppBasePath(rawBase);
  let relativePath = normalizePathname(pathname);
  if (basePath && (relativePath === basePath || relativePath.startsWith(`${basePath}/`))) {
    relativePath = relativePath.slice(basePath.length) || '/';
  }
  const anchor = trimmedHash.startsWith('#') ? trimmedHash.slice(1) : trimmedHash;
  return {
    route: parseAppPath(relativePath, anchor || undefined),
    fromLegacyHash: false,
  };
}

export function buildRouteUrl(path: string, anchor?: string, rawBase?: string): string {
  const basePath = getAppBasePath(rawBase);
  const normalized = normalizePathname(path);
  const fullPath = basePath
    ? normalized === '/'
      ? `${basePath}/`
      : `${basePath}${normalized}`
    : normalized;
  const cleanAnchor = anchor ? anchor.replace(/^#/, '').trim() : '';
  return cleanAnchor ? `${fullPath}#${cleanAnchor}` : fullPath;
}

export function buildHashUrl(path: string, anchor?: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return anchor ? `#${normalized}#${anchor}` : `#${normalized}`;
}

export function applyRouteSeo(route: AppRoute, eventTitle?: string): void {
  if (typeof document === 'undefined') return;
  let title = `${BRAND_NAME} — Experiences Worth Celebrating | Jaipur`;
  let description =
    'JASHNIKA EVENTS — Curated festivals, weddings, birthdays, farewell & friends nights in Jaipur. Kite Festival 2027 details to be announced.';
  let robots = 'index,follow';

  if (route.view === 'about') {
    title = `About Us | ${BRAND_NAME}`;
    description = `Learn about ${BRAND_NAME} in Jaipur — Founders Narendra Singh Kajla & Sourabh Singh Chouhan.`;
  } else if (route.view === 'detail') {
    title = eventTitle ? `${eventTitle} | ${BRAND_NAME}` : `Event Details | ${BRAND_NAME}`;
    description = eventTitle
      ? `Explore ${eventTitle} by ${BRAND_NAME} in Jaipur. View tiers, pricing, venue status, and enquiry options.`
      : description;
  } else if (route.view === 'partners') {
    title = `Partner With Us — Sponsors, Stalls & Artists | ${BRAND_NAME}`;
    description =
      'Submit sponsorship, food/exhibitor stall, artist/performer, corporate/tourism, or press enquiries to JASHNIKA EVENTS Jaipur.';
  } else if (route.view === 'policy') {
    const policy = LEGAL_POLICY_BY_SLUG[route.slug];
    title = policy ? `${policy.title} | ${BRAND_NAME}` : `Legal Policies | ${BRAND_NAME}`;
    description = policy ? `${policy.title} for ${BRAND_NAME}, Jaipur.` : `Legal & compliance policies for ${BRAND_NAME}.`;
  } else if (route.view === 'customer_login') {
    title = `Customer Login | ${BRAND_NAME}`;
    robots = 'noindex,nofollow';
  } else if (route.view === 'customer_dashboard') {
    title = `Customer Dashboard | ${BRAND_NAME}`;
    robots = 'noindex,nofollow';
  } else if (route.view === 'admin_login') {
    title = `Admin Login | ${BRAND_NAME}`;
    robots = 'noindex,nofollow';
  } else if (route.view === 'admin_dashboard') {
    title = `Admin Dashboard | ${BRAND_NAME}`;
    robots = 'noindex,nofollow';
  } else if (route.view === 'staff_login') {
    title = `Staff Login | ${BRAND_NAME}`;
    robots = 'noindex,nofollow';
  } else if (route.view === 'staff_dashboard') {
    title = `Staff Dashboard | ${BRAND_NAME}`;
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
  const canonicalUrl = route.path === '/' ? `${SITE_URL}/` : `${SITE_URL}${route.path}`;
  canonical.setAttribute('href', canonicalUrl);
}
