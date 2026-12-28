import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { Header, type AppView } from './components/Header';
import { ProgramView } from './components/ProgramView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ScrollProgressBar } from './components/ScrollProgressBar';
import { SignInMenuModal } from './components/SignInMenuModal';
import { buildPreviewEvents } from './lib/seedData';
import {
  BRAND_NAME,
  BRAND_TAGLINE,
  CONSOLIDATED_CONSENT_STATEMENT,
  DEFAULT_CITY,
  DEFAULT_ORGANIZER_NAME,
  FOUNDERS_NAMES,
  KITE_FESTIVAL_ID,
  SUPPORT_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_E164,
  isEventTba,
  type CheckoutConsentState,
} from './lib/domain';
import { CUSTOM_FAQ_DOC_SLUG, parseFaqsFromPolicyDoc } from './lib/faqs';
import { createClientRateLimiter, safeJsonParse } from './lib/security';
import { LEGAL_POLICIES, mergePolicyWithOverride } from './lib/legalPolicies';
import { resolvePaymentGateway } from './lib/payments';
import {
  applyRouteSeo,
  buildRouteUrl,
  parseLocationRoute,
  type AppRoute,
  type PolicySlug,
} from './lib/router';
import {
  cancelBookingTransaction,
  checkIfProgramSeeded,
  checkInBooking,
  checkInBookingSlot,
  createBookingTransaction,
  deleteBookingRecord,
  deleteQueryRecord,
  deleteUnusedEvent,
  duplicateEvent,
  fetchAllBookingsForAdmin,
  fetchAllEventsForAdmin,
  fetchAttendeeBookings,
  fetchBookingByCode,
  fetchBookingsForEvent,
  fetchEventTiers,
  fetchPoliciesOverrides,
  fetchPublishedEvents,
  fetchQueries,
  fetchSiteConfig,
  issueBookingRefund,
  saveEventWithTiers,
  seedCuratedProgramOnce,
  submitQuery,
  subscribeEventTiers,
  undoCheckInBooking,
  undoCheckInBookingSlot,
  updateEventStatus,
} from './lib/firestoreService';
import { parseFriendlyError } from './lib/firestoreError';
import { sendBookingConfirmationEmail } from './lib/emailNotifications';
import type {
  AccountRole,
  BookingRecord,
  EventDraftInput,
  EventFilters,
  EventRecord,
  EventStatus,
  PolicyDocument,
  QueryDraftInput,
  QueryRecord,
  SiteConfigRecord,
  TicketTier,
} from './types';

const EventDetailView = lazy(() =>
  import('./components/EventDetailView').then((mod) => ({ default: mod.EventDetailView }))
);
const AboutUsView = lazy(() =>
  import('./components/AboutUsView').then((mod) => ({ default: mod.AboutUsView }))
);
const RoleLoginView = lazy(() =>
  import('./components/RoleLoginView').then((mod) => ({ default: mod.RoleLoginView }))
);
const CustomerDashboardView = lazy(() =>
  import('./components/CustomerDashboardView').then((mod) => ({ default: mod.CustomerDashboardView }))
);
const StaffDashboardView = lazy(() =>
  import('./components/StaffDashboardView').then((mod) => ({ default: mod.StaffDashboardView }))
);
const AdminDashboardView = lazy(() =>
  import('./components/AdminDashboardView').then((mod) => ({ default: mod.AdminDashboardView }))
);
const PartnersView = lazy(() =>
  import('./components/PartnersView').then((mod) => ({ default: mod.PartnersView }))
);
const LegalPolicyView = lazy(() =>
  import('./components/LegalPolicyView').then((mod) => ({ default: mod.LegalPolicyView }))
);
const DigitalPassModal = lazy(() =>
  import('./components/DigitalPassModal').then((mod) => ({ default: mod.DigitalPassModal }))
);

const CATALOG_CACHE_KEY = 'jashnika_catalog_cache_v1';
const queryRateLimiter = createClientRateLimiter(3, 60_000);

function readCachedCatalog(): EventRecord[] {
  try {
    const raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return [];
    const parsed = safeJsonParse<{ ts?: number; items?: EventRecord[] }>(raw, {});
    if (!parsed.ts || !Array.isArray(parsed.items)) return [];
    if (Date.now() - parsed.ts > 24 * 60 * 60 * 1000) return [];
    return parsed.items;
  } catch {
    return [];
  }
}

function writeCachedCatalog(items: EventRecord[]): void {
  try {
    localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify({ ts: Date.now(), items }));
  } catch {
    // ignore storage errors
  }
}

const VIEW_ORDER: Record<AppView, number> = {
  program: 0,
  about: 1,
  detail: 2,
  partners: 3,
  policy: 4,
  customer_login: 5,
  customer_dashboard: 6,
  staff_login: 7,
  staff_dashboard: 8,
  admin_login: 9,
  admin_dashboard: 10,
};

function JashnikaApp() {
  const {
    user,
    authReady,
    accessLoading,
    signingIn,
    isAdmin,
    isStaff,
    isDeactivated,
    role,
    staffRecord,
    userProfile,
    hasPermission,
    refreshAccess,
    signInWithGoogle,
    logout,
  } = useAuth();
  const { notify } = useToast();

  const previewBundle = useMemo(() => buildPreviewEvents(), []);
  const initialParsed = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseLocationRoute(window.location.pathname, window.location.hash)
        : { route: { view: 'program' as const, path: '/' as const }, fromLegacyHash: false },
    []
  );
  const initialRoute = initialParsed.route;

  const [activeView, setActiveView] = useState<AppView>(initialRoute.view);
  const [policySlug, setPolicySlug] = useState<PolicySlug>(
    initialRoute.view === 'policy' ? initialRoute.slug : 'terms'
  );
  const [swipeDir, setSwipeDir] = useState<'right' | 'left'>('right');
  const [signInMenuOpen, setSignInMenuOpen] = useState(false);
  const initialCachedCatalog = useMemo(() => readCachedCatalog(), []);
  const [cloudEvents, setCloudEvents] = useState<EventRecord[]>(initialCachedCatalog);
  const [catalogLoading, setCatalogLoading] = useState(initialCachedCatalog.length === 0);
  const [catalogError, setCatalogError] = useState('');
  const hasCatalogRef = useRef(initialCachedCatalog.length > 0);
  const anchorTimerRef = useRef<number | null>(null);
  const pendingProtectedViewRef = useRef<AppView | null>(
    initialRoute.view === 'admin_dashboard' ||
      initialRoute.view === 'staff_dashboard' ||
      initialRoute.view === 'customer_dashboard'
      ? initialRoute.view
      : null
  );
  const bookingSubmittingRef = useRef(false);
  const [filters, setFilters] = useState<EventFilters>({
    category: 'all',
    city: 'all',
    search: '',
    sort: 'soonest',
  });

  const [selectedEventId, setSelectedEventId] = useState<string | null>(
    initialRoute.view === 'detail' ? initialRoute.eventId : null
  );
  const [activeTiers, setActiveTiers] = useState<TicketTier[]>([]);
  const [tiersLoading, setTiersLoading] = useState(false);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [activePass, setActivePass] = useState<BookingRecord | null>(null);
  const [recentlyBookedPass, setRecentlyBookedPass] = useState<BookingRecord | null>(null);

  const [myBookings, setMyBookings] = useState<BookingRecord[]>([]);
  const [myBookingsLoading, setMyBookingsLoading] = useState(false);

  const [adminEvents, setAdminEvents] = useState<EventRecord[]>([]);
  const [adminBookings, setAdminBookings] = useState<BookingRecord[]>([]);
  const [queries, setQueries] = useState<QueryRecord[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [programAlreadySeeded, setProgramAlreadySeeded] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [signInError, setSignInError] = useState('');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [openScannerOnLoad, setOpenScannerOnLoad] = useState(false);

  const [siteConfig, setSiteConfig] = useState<SiteConfigRecord | null>(null);
  const [policyOverrides, setPolicyOverrides] = useState<Record<string, Partial<PolicyDocument>>>({});
  const liveFaqs = useMemo(
    () => parseFaqsFromPolicyDoc(policyOverrides[CUSTOM_FAQ_DOC_SLUG]),
    [policyOverrides]
  );

  const syncHash = useCallback((path: string, anchor?: string, replace = false) => {
    if (typeof window === 'undefined') return;
    const nextUrl = buildRouteUrl(path, anchor);
    const currentUrl = `${window.location.pathname}${window.location.hash}`;
    if (currentUrl !== nextUrl) {
      if (replace) {
        window.history.replaceState(null, '', nextUrl);
      } else {
        window.history.pushState(null, '', nextUrl);
      }
    }
  }, []);

  // Upgrade legacy /#/... bookmarks to clean browser URLs without /#/
  useEffect(() => {
    if (initialParsed.fromLegacyHash) {
      syncHash(initialParsed.route.path, initialParsed.route.view === 'program' ? initialParsed.route.anchor : undefined, true);
    }
  }, [initialParsed, syncHash]);

  useEffect(() => {
    const syncFromLocation = () => {
      const { route, fromLegacyHash } = parseLocationRoute(window.location.pathname, window.location.hash);
      if (fromLegacyHash) {
        const cleanUrl = buildRouteUrl(route.path, route.view === 'program' ? route.anchor : undefined);
        window.history.replaceState(null, '', cleanUrl);
      }
      setActiveView((prev) => {
        if (prev !== route.view) {
          setSwipeDir(VIEW_ORDER[route.view] >= VIEW_ORDER[prev] ? 'right' : 'left');
        }
        return route.view;
      });
      if (route.view === 'detail') {
        setSelectedEventId(route.eventId);
      } else if (route.view === 'policy') {
        setPolicySlug(route.slug);
      }
      if (route.view === 'program' && route.anchor) {
        if (anchorTimerRef.current !== null) window.clearTimeout(anchorTimerRef.current);
        anchorTimerRef.current = window.setTimeout(() => {
          document.getElementById(route.anchor!)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          anchorTimerRef.current = null;
        }, 140);
      }
    };
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
    };
  }, []);

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    return () => {
      if (anchorTimerRef.current !== null) window.clearTimeout(anchorTimerRef.current);
    };
  }, []);

  const isPreviewCatalog = cloudEvents.length === 0 && !catalogError;
  const visibleEvents = useMemo(() => {
    if (cloudEvents.length === 0) {
      return catalogError ? [] : previewBundle.events;
    }
    return [...cloudEvents].sort((a, b) => {
      const rank = (ev: EventRecord) => {
        if (ev.id === 'kite-festival-2027-lalkothi') return 0;
        if (/lalkothi|jaipur/i.test(ev.city || '') || ev.organizerName === DEFAULT_ORGANIZER_NAME) return 1;
        return 2;
      };
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;
      return new Date(a.startAt).getTime() - new Date(b.startAt).getTime();
    });
  }, [cloudEvents, catalogError, previewBundle.events]);

  const selectedEvent = useMemo(() => {
    if (!selectedEventId) return null;
    return (
      visibleEvents.find((e) => e.id === selectedEventId) ??
      adminEvents.find((e) => e.id === selectedEventId) ??
      null
    );
  }, [selectedEventId, visibleEvents, adminEvents]);
  const selectedEventIsPreview = Boolean(selectedEvent?.isPreview);

  const loadCatalog = useCallback(async (silent = false) => {
    if (!silent && !hasCatalogRef.current) setCatalogLoading(true);
    try {
      const [items, cfg, polOv] = await Promise.all([
        fetchPublishedEvents(),
        fetchSiteConfig().catch(() => null),
        fetchPoliciesOverrides().catch(() => ({})),
      ]);
      setCloudEvents(items);
      setCatalogError('');
      hasCatalogRef.current = items.length > 0;
      writeCachedCatalog(items);
      if (cfg) setSiteConfig(cfg);
      setPolicyOverrides(polOv);
    } catch (err) {
      console.warn('Could not load published events:', err);
      if (!hasCatalogRef.current) {
        setCatalogError(parseFriendlyError(err, 'Unable to load events from the server.'));
      }
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const loadMyBookings = useCallback(async (uid: string) => {
    setMyBookingsLoading(true);
    try {
      const items = await fetchAttendeeBookings(uid);
      setMyBookings(items);
    } catch (err) {
      notify(parseFriendlyError(err, 'Unable to load your passes.'), 'error');
    } finally {
      setMyBookingsLoading(false);
    }
  }, [notify]);

  const loadAdminData = useCallback(async (silent = false) => {
    if (!silent) setAdminLoading(true);
    try {
      const [evList, bkgList, seededFlag, qryList] = await Promise.all([
        fetchAllEventsForAdmin(),
        fetchAllBookingsForAdmin(),
        checkIfProgramSeeded().catch(() => false),
        fetchQueries().catch(() => [] as QueryRecord[]),
      ]);
      setAdminEvents(evList);
      setAdminBookings(bkgList);
      setProgramAlreadySeeded(seededFlag);
      setQueries(qryList);
    } catch (err) {
      notify(parseFriendlyError(err, 'Unable to load Admin data.'), 'error');
    } finally {
      if (!silent) setAdminLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setMyBookings([]);
      setAdminEvents([]);
      setAdminBookings([]);
      setQueries([]);
      setProgramAlreadySeeded(false);
      setActivePass(null);
      setRecentlyBookedPass(null);
      setOpenScannerOnLoad(false);
      return;
    }
    if (isDeactivated) {
      setMyBookings([]);
      setAdminEvents([]);
      setAdminBookings([]);
      setQueries([]);
      setActivePass(null);
      setOpenScannerOnLoad(false);
      return;
    }
    if (activeView === 'customer_dashboard' && role === 'customer') {
      void loadMyBookings(user.uid);
    } else if (activeView === 'admin_dashboard' && role === 'admin') {
      void loadAdminData();
    } else {
      // Never retain another role's or previous user's records in memory
      if (role !== 'customer') setMyBookings([]);
      if (role !== 'admin') {
        setAdminEvents([]);
        setAdminBookings([]);
        setQueries([]);
      }
    }
  }, [authReady, user, isDeactivated, activeView, role, loadMyBookings, loadAdminData]);

  // Strict single-role automatic redirect immediately after sign-in:
  // admin -> ONLY /admin, staff -> ONLY /staff, customer -> ONLY /dashboard.
  // Wrong-role login attempts stay blocked on RoleLoginView with a clear Role Guardrail card.
  useEffect(() => {
    if (!authReady || accessLoading || !user || isDeactivated) return;
    const isLoginView =
      activeView === 'customer_login' ||
      activeView === 'staff_login' ||
      activeView === 'admin_login';
    if (!isLoginView) return;

    const intended = pendingProtectedViewRef.current;
    let target: AppView | null = null;

    if (activeView === 'admin_login') {
      target = role === 'admin' ? 'admin_dashboard' : null;
    } else if (activeView === 'staff_login') {
      target = role === 'staff' ? 'staff_dashboard' : null;
    } else if (activeView === 'customer_login') {
      target = role === 'customer' ? 'customer_dashboard' : null;
    } else if (intended === 'admin_dashboard' && role === 'admin') {
      target = 'admin_dashboard';
    } else if (intended === 'staff_dashboard' && role === 'staff') {
      target = 'staff_dashboard';
    } else if (intended === 'customer_dashboard' && role === 'customer') {
      target = 'customer_dashboard';
    }

    if (target) {
      pendingProtectedViewRef.current = null;
      const targetPath =
        target === 'admin_dashboard' ? '/admin' : target === 'staff_dashboard' ? '/staff' : '/dashboard';
      setActiveView(target);
      syncHash(targetPath, undefined, true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [authReady, accessLoading, user, isDeactivated, role, activeView, syncHash]);

  useEffect(() => {
    if (activeView !== 'detail' || !selectedEventId) {
      setActiveTiers([]);
      return;
    }
    if (selectedEventIsPreview) {
      setActiveTiers(previewBundle.tiersByEvent[selectedEventId] ?? []);
      setTiersLoading(false);
      return;
    }
    setTiersLoading(true);
    return subscribeEventTiers(
      selectedEventId,
      (tiers) => {
        setActiveTiers(tiers);
        setTiersLoading(false);
      },
      (err) => {
        setTiersLoading(false);
        notify(parseFriendlyError(err, 'Failed to sync live pass availability.'), 'error');
      }
    );
  }, [activeView, selectedEventId, selectedEventIsPreview, previewBundle.tiersByEvent, notify]);

  useEffect(() => {
    let route: AppRoute;
    switch (activeView) {
      case 'about':
        route = { view: 'about', path: '/about' };
        break;
      case 'detail':
        route =
          selectedEventId === KITE_FESTIVAL_ID
            ? { view: 'detail', path: '/kite-festival', eventId: selectedEventId }
            : { view: 'detail', path: `/events/${encodeURIComponent(selectedEventId || '')}`, eventId: selectedEventId || '' };
        break;
      case 'partners':
        route = { view: 'partners', path: '/partners' };
        break;
      case 'customer_login':
        route = { view: 'customer_login', path: '/login' };
        break;
      case 'customer_dashboard':
        route = { view: 'customer_dashboard', path: '/dashboard' };
        break;
      case 'admin_login':
        route = { view: 'admin_login', path: '/admin/login' };
        break;
      case 'admin_dashboard':
        route = { view: 'admin_dashboard', path: '/admin' };
        break;
      case 'staff_login':
        route = { view: 'staff_login', path: '/staff/login' };
        break;
      case 'staff_dashboard':
        route = { view: 'staff_dashboard', path: '/staff' };
        break;
      case 'policy':
        route = { view: 'policy', path: `/policies/${policySlug}`, slug: policySlug };
        break;
      default:
        route = { view: 'program', path: '/' };
    }
    applyRouteSeo(route, activeView === 'detail' ? selectedEvent?.title : undefined);
  }, [activeView, selectedEventId, selectedEvent?.title, policySlug]);

  const handleOpenPolicy = useCallback(
    (slug: PolicySlug) => {
      setPolicySlug(slug);
      setActiveView((prev) => {
        if (prev !== 'policy') {
          setSwipeDir(VIEW_ORDER.policy >= VIEW_ORDER[prev] ? 'right' : 'left');
        }
        return 'policy';
      });
      syncHash(`/policies/${slug}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [syncHash]
  );

  const handleNavigate = useCallback(
    (view: AppView, anchor?: string) => {
      setActiveView((prev) => {
        if (prev !== view) {
          setSwipeDir(VIEW_ORDER[view] >= VIEW_ORDER[prev] ? 'right' : 'left');
        }
        return view;
      });
      const routePathMap: Record<AppView, string> = {
        program: '/',
        about: '/about',
        detail: selectedEventId ? `/events/${encodeURIComponent(selectedEventId)}` : '/',
        partners: '/partners',
        policy: `/policies/${policySlug}`,
        customer_login: '/login',
        customer_dashboard: '/dashboard',
        staff_login: '/staff/login',
        staff_dashboard: '/staff',
        admin_login: '/admin/login',
        admin_dashboard: '/admin',
      };
      syncHash(routePathMap[view], anchor);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (anchorTimerRef.current !== null) {
        window.clearTimeout(anchorTimerRef.current);
        anchorTimerRef.current = null;
      }
      if (anchor) {
        anchorTimerRef.current = window.setTimeout(() => {
          document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          anchorTimerRef.current = null;
        }, 140);
      }
    },
    [syncHash, policySlug, selectedEventId]
  );

  const handleSwitchPortal = useCallback(
    (portal: AccountRole) => {
      if (portal === 'admin') handleNavigate('admin_login');
      else if (portal === 'staff') handleNavigate('staff_login');
      else handleNavigate('customer_login');
    },
    [handleNavigate]
  );

  const handleSignIn = useCallback(async () => {
    setSignInError('');
    try {
      const signedUser = await signInWithGoogle();
      if (signedUser) {
        notify(`Welcome to ${BRAND_NAME}, ${signedUser.displayName?.split(' ')[0] || 'Guest'}.`, 'success');
      }
    } catch (err) {
      const message = parseFriendlyError(err, 'Google Sign-In did not complete.');
      setSignInError(message);
      notify(message, 'error');
    }
  }, [signInWithGoogle, notify]);

  const handleSignOut = useCallback(async () => {
    try {
      await logout();
      pendingProtectedViewRef.current = null;
      setRecentlyBookedPass(null);
      setActivePass(null);
      setOpenScannerOnLoad(false);
      notify(`Signed out of ${BRAND_NAME}.`, 'info');
      setActiveView('program');
      syncHash('/', undefined, true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not sign out cleanly.'), 'error');
    }
  }, [logout, notify, syncHash]);

  const handleSelectEvent = useCallback(
    (event: EventRecord) => {
      setSelectedEventId(event.id);
      setActiveView((prev) => {
        setSwipeDir(VIEW_ORDER.detail >= VIEW_ORDER[prev] ? 'right' : 'left');
        return 'detail';
      });
      syncHash(event.id === KITE_FESTIVAL_ID ? '/kite-festival' : `/events/${encodeURIComponent(event.id)}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [syncHash]
  );

  const handleConfirmBooking = useCallback(
    async (params: {
      tier: TicketTier;
      quantity: number;
      attendeeName: string;
      attendeeEmail: string;
      consent: CheckoutConsentState;
    }) => {
      if (!user || !selectedEvent || bookingSubmittingRef.current) return;
      if (isDeactivated) {
        throw new Error('Your account has been deactivated and cannot create new bookings.');
      }
      if (role !== 'customer') {
        throw new Error(
          `Yeh account ${role === 'admin' ? 'Admin' : 'Staff'} role ka hai. Pass book karne ke liye kripya Sign Out karke Customer / Party Google account se login karein.`
        );
      }
      if (isEventTba(selectedEvent)) {
        throw new Error(
          'Date, venue, and pricing for this event are To Be Announced. Please use the waitlist/enquiry form instead.'
        );
      }
      if (selectedEvent.isPreview) {
        throw new Error(
          'This preview listing has not been published yet. Please ask Admin to publish events before booking.'
        );
      }
      bookingSubmittingRef.current = true;
      setBookingSubmitting(true);
      try {
        const subtotal = params.tier.price * params.quantity;
        const serviceFee = Math.round(subtotal * 0.04);
        const taxAmount = Math.round((subtotal + serviceFee) * 0.18);
        const totalINR = subtotal + serviceFee + taxAmount;
        const localOrderRef = `${selectedEvent.id.slice(0, 8)}-${Date.now().toString(36).toUpperCase()}`;

        if (!user.emailVerified) {
          throw new Error('Please sign in with a verified Google account to book tickets.');
        }

        const { adapter, config } = resolvePaymentGateway();
        const paymentResult = await adapter.startCheckout(
          {
            localOrderRef,
            eventId: selectedEvent.id,
            eventTitle: selectedEvent.title,
            tierId: params.tier.id,
            tierName: params.tier.name,
            quantity: params.quantity,
            amountINR: totalINR,
            amountPaise: totalINR * 100,
            currency: 'INR',
            buyerName: params.attendeeName,
            buyerEmail: params.attendeeEmail,
          },
          config
        );

        if (!paymentResult.canIssuePass) {
          throw new Error(paymentResult.message || 'Payment was not verified. Pass was not issued.');
        }

        // Security: never mark paymentStatus='verified' solely from client-side response.
        // Live verified capture must be written by a trusted server webhook / Cloud Function.
        const booking = await createBookingTransaction({
          eventId: selectedEvent.id,
          tierId: params.tier.id,
          quantity: params.quantity,
          attendeeUid: user.uid,
          attendeeName: params.attendeeName,
          attendeeEmail: user.email || params.attendeeEmail,
          paymentStatus: 'preview',
          paymentRef: localOrderRef,
        });

        // Prepend immediately and redirect straight to My Passes once Firestore commits
        setMyBookings((prev) => [booking, ...prev.filter((b) => b.id !== booking.id)]);
        setRecentlyBookedPass(booking);
        setActivePass(null);
        setSwipeDir('right');
        setActiveView('customer_dashboard');
        syncHash('/dashboard', undefined, true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        notify(`Pass ${booking.bookingCode} confirmed! Redirected to My Passes.`, 'success');
        void sendBookingConfirmationEmail(user, booking);
        void Promise.all([loadCatalog(true), loadMyBookings(user.uid)]);
      } finally {
        bookingSubmittingRef.current = false;
        setBookingSubmitting(false);
      }
    },
    [user, selectedEvent, isDeactivated, role, policyOverrides, notify, loadCatalog, loadMyBookings, syncHash]
  );

  const handleCancelBooking = useCallback(
    async (booking: BookingRecord) => {
      if (!user) return;
      try {
        await cancelBookingTransaction(booking, 'attendee');
        setActivePass((prev) =>
          prev && prev.id === booking.id
            ? { ...prev, status: 'cancelled', refundStatus: 'requested', refundAmount: prev.totalAmount, cancelledBy: 'attendee' }
            : prev
        );
        notify(`Pass ${booking.bookingCode} cancelled. Refund requested.`, 'info');
        void Promise.all([loadMyBookings(user.uid), loadCatalog(true)]);
      } catch (err) {
        notify(parseFriendlyError(err, 'Could not cancel pass.'), 'error');
        throw err;
      }
    },
    [user, notify, loadMyBookings, loadCatalog]
  );

  const handleAdminCancelRefund = useCallback(
    async (booking: BookingRecord, refundNote?: string) => {
      if (!user) return;
      await cancelBookingTransaction(booking, 'organizer', refundNote);
      notify(`Pass ${booking.bookingCode} cancelled and refunded.`, 'info');
      await Promise.all([loadAdminData(true), loadCatalog(true)]);
    },
    [user, notify, loadAdminData, loadCatalog]
  );

  const handleIssueRefund = useCallback(
    async (booking: BookingRecord, refundNote?: string) => {
      if (!user) return;
      await issueBookingRefund(booking, refundNote);
      notify(`Refund marked completed for ${booking.bookingCode}.`, 'success');
      await loadAdminData(true);
    },
    [user, notify, loadAdminData]
  );

  const handleSubmitQuery = useCallback(
    async (draft: QueryDraftInput) => {
      const rate = queryRateLimiter.tryConsume();
      if (!rate.allowed) {
        const secs = Math.max(1, Math.ceil(rate.retryAfterMs / 1000));
        throw new Error(`Too many enquiries sent quickly. Please wait ${secs} seconds and try again.`);
      }
      const emailMatchesUser = Boolean(
        user?.email && draft.email.trim().toLowerCase() === user.email.toLowerCase()
      );
      const res = await submitQuery(draft, emailMatchesUser ? user?.uid : undefined);
      notify(`Query ${res.refCode} sent to JASHNIKA EVENTS.`, 'success');
      if (user && isAdmin && activeView === 'admin_dashboard') void loadAdminData(true);
    },
    [notify, user, isAdmin, activeView, loadAdminData]
  );

  const handleSeedSampleProgram = useCallback(async () => {
    if (!user) return;
    setSeeding(true);
    try {
      const res = await seedCuratedProgramOnce(user.uid);
      notify(
        res.alreadySeeded ? 'Catalog already seeded in Firestore.' : 'Published curated 6 Jaipur events!',
        res.alreadySeeded ? 'info' : 'success'
      );
      setProgramAlreadySeeded(true);
      await Promise.all([loadCatalog(true), loadAdminData(true)]);
    } catch (err) {
      notify(parseFriendlyError(err, 'Unable to publish demo events.'), 'error');
    } finally {
      setSeeding(false);
    }
  }, [user, notify, loadCatalog, loadAdminData]);

  const handleSaveEvent = useCallback(
    async (draft: EventDraftInput, existingEventId?: string, existingTiers?: TicketTier[]) => {
      if (!user) return;
      await saveEventWithTiers({ organizerId: user.uid, draft, existingEventId, existingTiers });
      notify(existingEventId ? 'Event updated.' : 'New event created.', 'success');
      await Promise.all([loadCatalog(true), loadAdminData(true)]);
    },
    [user, notify, loadCatalog, loadAdminData]
  );

  const handleDeleteEvent = useCallback(
    async (event: EventRecord) => {
      if (!user) return;
      const [tiers, relatedBookings] = await Promise.all([
        fetchEventTiers(event.id),
        fetchBookingsForEvent(event.id, null).catch(() =>
          adminBookings.filter((b) => b.eventId === event.id)
        ),
      ]);
      await deleteUnusedEvent(event.id, tiers, relatedBookings);
      if (selectedEventId === event.id) setSelectedEventId(null);
      notify(`Deleted "${event.title}".`, 'info');
      await Promise.all([loadCatalog(true), loadAdminData(true)]);
    },
    [user, adminBookings, selectedEventId, notify, loadCatalog, loadAdminData]
  );

  const handleDuplicateEvent = useCallback(
    async (event: EventRecord) => {
      if (!user) return;
      const tiers = await fetchEventTiers(event.id);
      await duplicateEvent(event, tiers, user.uid);
      notify(`Duplicated "${event.title}" as draft.`, 'success');
      await loadAdminData(true);
    },
    [user, notify, loadAdminData]
  );

  const handleUpdateEventStatus = useCallback(
    async (event: EventRecord, status: EventStatus, statusNote?: string) => {
      if (!user) return;
      await updateEventStatus(event.id, status, statusNote);
      notify(`"${event.title}" marked ${status}.`, 'success');
      await Promise.all([loadCatalog(true), loadAdminData(true)]);
    },
    [user, notify, loadCatalog, loadAdminData]
  );

  const handleCheckIn = useCallback(
    async (bookingId: string) => {
      await checkInBooking(bookingId);
      notify('Guest checked in.', 'success');
      if (isAdmin) await loadAdminData(true);
    },
    [notify, isAdmin, loadAdminData]
  );

  const handleUndoCheckIn = useCallback(
    async (bookingId: string) => {
      await undoCheckInBooking(bookingId);
      notify('Check-in reverted.', 'info');
      if (isAdmin) await loadAdminData(true);
    },
    [notify, isAdmin, loadAdminData]
  );

  const handleCheckInSlot = useCallback(
    async (bookingId: string, slot: string) => {
      const updated = await checkInBookingSlot(bookingId, slot);
      notify(`Checked in pass ${slot} (${updated.checkedInSlots.length} entered).`, 'success');
      if (isAdmin) await loadAdminData(true);
      return updated;
    },
    [notify, isAdmin, loadAdminData]
  );

  const handleUndoCheckInSlot = useCallback(
    async (bookingId: string, slot: string) => {
      const updated = await undoCheckInBookingSlot(bookingId, slot);
      notify(`Reverted check-in for pass ${slot}.`, 'info');
      if (isAdmin) await loadAdminData(true);
      return updated;
    },
    [notify, isAdmin, loadAdminData]
  );

  const handleDeleteBooking = useCallback(
    async (booking: BookingRecord) => {
      await deleteBookingRecord(booking);
      notify(`Deleted booking ${booking.bookingCode}.`, 'info');
      await Promise.all([loadAdminData(true), loadCatalog(true)]);
    },
    [notify, loadAdminData, loadCatalog]
  );

  const handleLookupBookingByCode = useCallback(
    async (bookingCode: string, eventId?: string): Promise<BookingRecord | null> => {
      if (!user) return null;
      return fetchBookingByCode(isAdmin || isStaff ? null : user.uid, bookingCode, eventId);
    },
    [user, isAdmin, isStaff]
  );

  const handleDeleteQuery = useCallback(
    async (queryId: string) => {
      await deleteQueryRecord(queryId);
      notify('Query deleted.', 'info');
      await loadAdminData(true);
    },
    [notify, loadAdminData]
  );

  const fallbackLoader = (
    <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-16">
      <div className="h-72 bg-[#281035] animate-pulse border border-[#F6F1F8]/10" />
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0A09] text-[#FAF5EE] overflow-x-clip">
      {siteConfig?.announcementBanner && (
        <div className="bg-[#E9B95C] text-[#0B0A09] text-center px-4 py-2 text-xs font-semibold tracking-[0.02em]">
          {siteConfig.announcementBanner}
        </div>
      )}

      {mapsQuotaExceeded && (
        <div role="alert" className="sticky top-0 z-50 bg-amber-50 border-b border-amber-300 text-amber-950 px-5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
          <span>Google Maps demo key quota reached. Switch to your own Google Cloud API key to keep live map tiles active.</span>
        </div>
      )}

      <ScrollProgressBar />

      <Header
        activeView={activeView}
        user={user}
        role={role}
        isAdmin={isAdmin}
        isStaff={isStaff}
        signingIn={signingIn}
        onNavigate={handleNavigate}
        onOpenSignInMenu={() => setSignInMenuOpen(true)}
        onSignOut={handleSignOut}
      />

      {signInError && (
        <div role="alert" className="bg-[#3A1230] border-b border-[#FF6B8B]/40 text-[#F6F1F8]">
          <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-3 flex items-start justify-between gap-4 text-xs sm:text-sm">
            <p className="text-[#FFB3C4] leading-relaxed">{signInError}</p>
            <button type="button" onClick={() => setSignInError('')} className="text-[#B8A9C7] hover:text-[#F6F1F8] cursor-pointer">Dismiss</button>
          </div>
        </div>
      )}

      {catalogError && (
        <div role="alert" className="bg-[#3A1230] border-b border-[#FF6B8B]/40 text-[#F6F1F8]">
          <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-3 flex items-center justify-between gap-4 text-xs sm:text-sm">
            <p className="text-[#FFB3C4] leading-relaxed">{catalogError}</p>
            <button type="button" onClick={() => void loadCatalog()} className="border border-[#F3BF48]/60 text-[#F3BF48] px-3 py-1 text-xs cursor-pointer">Retry</button>
          </div>
        </div>
      )}

      <main className="flex-1 overflow-x-clip">
        <div
          key={`${activeView}-${activeView === 'detail' ? (selectedEventId ?? 'none') : activeView === 'policy' ? policySlug : ''}`}
          className={swipeDir === 'right' ? 'jashnika-page-swipe-right' : 'jashnika-page-swipe-left'}
        >
          {activeView === 'program' && (
            <ProgramView
              events={visibleEvents}
              faqs={liveFaqs}
              loading={catalogLoading}
              isPreviewCatalog={isPreviewCatalog}
              isAuthenticated={Boolean(user)}
              isStaff={isAdmin || isStaff}
              canScanQr={isAdmin || hasPermission('checkin.manage')}
              signingIn={signingIn}
              filters={filters}
              onFiltersChange={setFilters}
              onSelectEvent={handleSelectEvent}
              onOpenOrganizer={() => handleNavigate(isAdmin ? 'admin_dashboard' : isStaff ? 'staff_dashboard' : 'admin_login')}
              onOpenPartners={() => handleNavigate('partners')}
              onOpenScanner={() => {
                setOpenScannerOnLoad(true);
                handleNavigate(
                  isAdmin ? 'admin_dashboard' : isStaff ? 'staff_dashboard' : 'staff_login'
                );
              }}
              onOpenTickets={() => handleNavigate(user ? 'customer_dashboard' : 'customer_login')}
              onSignIn={() => setSignInMenuOpen(true)}
              onSubmitQuery={handleSubmitQuery}
            />
          )}

          {activeView === 'about' && (
            <Suspense fallback={fallbackLoader}>
              <AboutUsView
                onBack={() => handleNavigate('program')}
                onExploreEvents={() => handleNavigate('program')}
                onOpenPartners={() => handleNavigate('partners')}
                onOpenPolicies={() => handleOpenPolicy('terms')}
              />
            </Suspense>
          )}

          {activeView === 'detail' && selectedEvent && (
            <Suspense fallback={fallbackLoader}>
              <EventDetailView
                event={selectedEvent}
                tiers={activeTiers}
                tiersLoading={tiersLoading}
                user={user}
                signingIn={signingIn}
                submitting={bookingSubmitting}
                policyOverrides={policyOverrides}
                onBack={() => handleNavigate('program')}
                onSignIn={handleSignIn}
                onOpenEnquiry={() => handleNavigate('program', 'venue-query')}
                onOpenPartners={() => handleNavigate('partners')}
                onOpenPolicy={handleOpenPolicy}
                onConfirmBooking={handleConfirmBooking}
              />
            </Suspense>
          )}

          {activeView === 'detail' && !selectedEvent && (
            <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 text-center">
              <h1 className="font-display text-3xl text-[#F6F1F8] mb-3">Event not found</h1>
              <button type="button" onClick={() => handleNavigate('program')} className="bg-[#E00087] text-white px-6 py-2.5 text-xs font-semibold cursor-pointer">
                Return to Events
              </button>
            </div>
          )}

          {activeView === 'partners' && (
            <Suspense fallback={fallbackLoader}>
              <PartnersView onBack={() => handleNavigate('program')} onSubmitQuery={handleSubmitQuery} />
            </Suspense>
          )}

          {activeView === 'policy' && (
            <Suspense fallback={fallbackLoader}>
              <LegalPolicyView
                slug={policySlug}
                overrides={policyOverrides}
                onBack={() => handleNavigate('program')}
                onSwitchPolicy={handleOpenPolicy}
              />
            </Suspense>
          )}

          {activeView === 'customer_login' && (
            <Suspense fallback={fallbackLoader}>
              <RoleLoginView
                portalRole="customer"
                user={user}
                authReady={authReady}
                accessLoading={accessLoading}
                signingIn={signingIn}
                isAdmin={isAdmin}
                isStaff={isStaff}
                isDeactivated={isDeactivated}
                staffRecord={staffRecord}
                signInError={signInError}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
                onRefreshAccess={() => void refreshAccess(true)}
                onProceed={() => handleNavigate('customer_dashboard')}
                onBackHome={() => handleNavigate('program')}
                onSwitchPortal={handleSwitchPortal}
              />
            </Suspense>
          )}

          {activeView === 'staff_login' && (
            <Suspense fallback={fallbackLoader}>
              <RoleLoginView
                portalRole="staff"
                user={user}
                authReady={authReady}
                accessLoading={accessLoading}
                signingIn={signingIn}
                isAdmin={isAdmin}
                isStaff={isStaff}
                isDeactivated={isDeactivated}
                staffRecord={staffRecord}
                signInError={signInError}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
                onRefreshAccess={() => void refreshAccess(true)}
                onProceed={() => handleNavigate('staff_dashboard')}
                onBackHome={() => handleNavigate('program')}
                onSwitchPortal={handleSwitchPortal}
              />
            </Suspense>
          )}

          {activeView === 'admin_login' && (
            <Suspense fallback={fallbackLoader}>
              <RoleLoginView
                portalRole="admin"
                user={user}
                authReady={authReady}
                accessLoading={accessLoading}
                signingIn={signingIn}
                isAdmin={isAdmin}
                isStaff={isStaff}
                isDeactivated={isDeactivated}
                staffRecord={staffRecord}
                signInError={signInError}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
                onRefreshAccess={() => void refreshAccess(true)}
                onProceed={() => handleNavigate('admin_dashboard')}
                onBackHome={() => handleNavigate('program')}
                onSwitchPortal={handleSwitchPortal}
              />
            </Suspense>
          )}

          {activeView === 'customer_dashboard' && (
            <Suspense fallback={fallbackLoader}>
              {!authReady || accessLoading ? (
                <div className="max-w-[680px] mx-auto px-5 py-16 text-center font-mono text-xs text-[#B8A9C7]">
                  Loading your passes &amp; account…
                </div>
              ) : user && !isDeactivated && role === 'customer' ? (
                <CustomerDashboardView
                  user={user}
                  userProfile={userProfile}
                  bookings={myBookings}
                  events={visibleEvents}
                  faqs={liveFaqs}
                  loading={myBookingsLoading}
                  highlightedBooking={recentlyBookedPass}
                  onDismissHighlight={() => setRecentlyBookedPass(null)}
                  onRefreshBookings={() => void loadMyBookings(user.uid)}
                  onOpenPass={(b) => setActivePass(b)}
                  onCancelBooking={handleCancelBooking}
                  onExploreEvents={() => handleNavigate('program')}
                  onProfileUpdated={() => refreshAccess(false)}
                />
              ) : (
                <RoleLoginView
                  portalRole="customer"
                  user={user}
                  authReady={authReady}
                  accessLoading={accessLoading}
                  signingIn={signingIn}
                  isAdmin={isAdmin}
                  isStaff={isStaff}
                  isDeactivated={isDeactivated}
                  staffRecord={staffRecord}
                  signInError={signInError}
                  onSignIn={() => {
                    pendingProtectedViewRef.current = 'customer_dashboard';
                    void handleSignIn();
                  }}
                  onSignOut={handleSignOut}
                  onRefreshAccess={() => void refreshAccess(true)}
                  onProceed={() => handleNavigate('customer_dashboard')}
                  onBackHome={() => handleNavigate('program')}
                  onSwitchPortal={handleSwitchPortal}
                />
              )}
            </Suspense>
          )}

          {activeView === 'staff_dashboard' && (
            <Suspense fallback={fallbackLoader}>
              {!authReady || accessLoading ? (
                <div className="max-w-[680px] mx-auto px-5 py-16 text-center font-mono text-xs text-[#B8A9C7]">
                  Verifying staff session &amp; permissions…
                </div>
              ) : user && !isDeactivated && role === 'staff' ? (
                <StaffDashboardView
                  user={user}
                  isAdmin={false}
                  staffRecord={staffRecord}
                  hasPermission={hasPermission}
                  openScannerOnLoad={openScannerOnLoad}
                  onScannerOpened={() => setOpenScannerOnLoad(false)}
                  onRefreshAccess={() => refreshAccess(true)}
                />
              ) : (
                <RoleLoginView
                  portalRole="staff"
                  user={user}
                  authReady={authReady}
                  accessLoading={accessLoading}
                  signingIn={signingIn}
                  isAdmin={isAdmin}
                  isStaff={isStaff}
                  isDeactivated={isDeactivated}
                  staffRecord={staffRecord}
                  signInError={signInError}
                  onSignIn={() => {
                    pendingProtectedViewRef.current = 'staff_dashboard';
                    void handleSignIn();
                  }}
                  onSignOut={handleSignOut}
                  onRefreshAccess={() => void refreshAccess(true)}
                  onProceed={() => handleNavigate('staff_dashboard')}
                  onBackHome={() => handleNavigate('program')}
                  onSwitchPortal={handleSwitchPortal}
                />
              )}
            </Suspense>
          )}

          {activeView === 'admin_dashboard' && (
            <Suspense fallback={fallbackLoader}>
              {!authReady || accessLoading ? (
                <div className="max-w-[680px] mx-auto px-5 py-16 text-center font-mono text-xs text-[#B8A9C7]">
                  Verifying Admin claim &amp; session…
                </div>
              ) : user && !isDeactivated && role === 'admin' ? (
                <AdminDashboardView
                  user={user}
                  events={adminEvents}
                  bookings={adminBookings}
                  queries={queries}
                  loading={adminLoading}
                  programAlreadySeeded={programAlreadySeeded}
                  seeding={seeding}
                  openScannerOnLoad={openScannerOnLoad}
                  onScannerOpened={() => setOpenScannerOnLoad(false)}
                  onRefresh={() => loadAdminData()}
                  onSeedSampleProgram={handleSeedSampleProgram}
                  onSaveEvent={handleSaveEvent}
                  onUpdateEventStatus={handleUpdateEventStatus}
                  onDuplicateEvent={handleDuplicateEvent}
                  onDeleteEvent={handleDeleteEvent}
                  onCheckIn={handleCheckIn}
                  onCheckInSlot={handleCheckInSlot}
                  onUndoCheckIn={handleUndoCheckIn}
                  onUndoCheckInSlot={handleUndoCheckInSlot}
                  onCancelRefundBooking={handleAdminCancelRefund}
                  onIssueRefund={handleIssueRefund}
                  onDeleteBooking={handleDeleteBooking}
                  onLookupBookingByCode={handleLookupBookingByCode}
                  onDeleteQuery={handleDeleteQuery}
                  onSiteConfigSaved={setSiteConfig}
                  onPoliciesSaved={setPolicyOverrides}
                />
              ) : (
                <RoleLoginView
                  portalRole="admin"
                  user={user}
                  authReady={authReady}
                  accessLoading={accessLoading}
                  signingIn={signingIn}
                  isAdmin={isAdmin}
                  isStaff={isStaff}
                  isDeactivated={isDeactivated}
                  staffRecord={staffRecord}
                  signInError={signInError}
                  onSignIn={() => {
                    pendingProtectedViewRef.current = 'admin_dashboard';
                    void handleSignIn();
                  }}
                  onSignOut={handleSignOut}
                  onRefreshAccess={() => void refreshAccess(true)}
                  onProceed={() => handleNavigate('admin_dashboard')}
                  onBackHome={() => handleNavigate('program')}
                  onSwitchPortal={handleSwitchPortal}
                />
              )}
            </Suspense>
          )}
        </div>
      </main>

      <footer className="border-t border-[#F6F1F8]/10 bg-[#14091E] mt-auto">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-10 space-y-6">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="flex items-start gap-3.5">
              <img
                src={`${import.meta.env.BASE_URL}logo-mark-192.png`}
                alt={`${BRAND_NAME} logo`}
                width={48}
                height={48}
                className="w-12 h-12 rounded-lg border border-[#F3BF48]/40 bg-[#14091E] object-cover shrink-0"
              />
              <div>
                <p className="font-display text-2xl tracking-[0.08em] text-[#F6F1F8] leading-tight">{BRAND_NAME}</p>
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#F3BF48] mt-0.5">
                  {siteConfig?.brandTagline || BRAND_TAGLINE}
                </p>
                <p className="text-xs text-[#B8A9C7] mt-1.5">
                  Founders: {FOUNDERS_NAMES} · {siteConfig?.officeAddress || DEFAULT_CITY}
                </p>
                <p className="text-xs text-[#B8A9C7] mt-1 flex flex-wrap gap-x-3 gap-y-1">
                  <a href={`tel:${SUPPORT_PHONE_E164}`} className="hover:text-[#F3BF48] transition-colors font-mono">
                    {siteConfig?.supportPhoneDisplay || SUPPORT_PHONE_DISPLAY}
                  </a>
                  <span aria-hidden="true">·</span>
                  <a href={`mailto:${siteConfig?.supportEmail || SUPPORT_EMAIL}`} className="hover:text-[#F3BF48] transition-colors">
                    {siteConfig?.supportEmail || SUPPORT_EMAIL}
                  </a>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs text-[#B8A9C7]">
              <button type="button" onClick={() => handleNavigate('program')} className="hover:text-[#F6F1F8] cursor-pointer">Events</button>
              <button type="button" onClick={() => handleNavigate('about')} className="hover:text-[#F6F1F8] cursor-pointer">About Us</button>
              <button type="button" onClick={() => handleNavigate('partners')} className="hover:text-[#F6F1F8] cursor-pointer">Partners</button>
              <button type="button" onClick={() => handleNavigate('program', 'venue-query')} className="hover:text-[#F6F1F8] cursor-pointer">Contact</button>
              {user ? (
                isAdmin ? (
                  <button type="button" onClick={() => handleNavigate('admin_dashboard')} className="hover:text-[#F3BF48] text-[#F3BF48] cursor-pointer">
                    Admin Panel
                  </button>
                ) : isStaff ? (
                  <button type="button" onClick={() => handleNavigate('staff_dashboard')} className="hover:text-[#F3BF48] text-[#F3BF48] cursor-pointer">
                    Staff Desk
                  </button>
                ) : (
                  <button type="button" onClick={() => handleNavigate('customer_dashboard')} className="hover:text-[#F6F1F8] cursor-pointer">
                    My Passes
                  </button>
                )
              ) : (
                <button type="button" onClick={() => setSignInMenuOpen(true)} className="hover:text-[#F3BF48] text-[#F3BF48] cursor-pointer">
                  Sign In
                </button>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-[#F6F1F8]/10 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-[#B8A9C7]">
            <button type="button" onClick={() => handleOpenPolicy('terms')} className="hover:text-[#F3BF48] cursor-pointer">
              No legal compliance policies
            </button>
          </div>

          <div className="pt-4 border-t border-[#F6F1F8]/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9582AA]">
            <p>© {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.</p>
            <p className="text-[#E3D9EC] font-medium">
              Developed by <span className="text-[#F3BF48]">Rahul Yadav</span>{' '}
              <span className="jashnika-heart" role="img" aria-label="heart">❤️</span>
            </p>
          </div>
        </div>
      </footer>

      <OfflineIndicator />

      <SignInMenuModal
        open={signInMenuOpen}
        signingIn={signingIn}
        onClose={() => setSignInMenuOpen(false)}
        onSelect={(view) => {
          if (signingIn) return;
          setSignInMenuOpen(false);
          pendingProtectedViewRef.current =
            view === 'admin_login'
              ? 'admin_dashboard'
              : view === 'staff_login'
                ? 'staff_dashboard'
                : 'customer_dashboard';
          // Update view for role-verified redirect & clean error/access-denied display,
          // then immediately invoke Google Sign-In within the user's click gesture.
          handleNavigate(view);
          void handleSignIn();
        }}
      />

      {activePass && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center">
              <p className="font-mono text-xs text-[#F3BF48] tracking-[0.16em]">Loading Pass…</p>
            </div>
          }
        >
          {(() => {
            const matchedEvent =
              visibleEvents.find((e) => e.id === activePass.eventId) ??
              adminEvents.find((e) => e.id === activePass.eventId);
            return (
              <DigitalPassModal
                booking={activePass}
                eventStatus={matchedEvent?.status}
                eventStatusNote={matchedEvent?.statusNote}
                onClose={() => setActivePass(null)}
                onCancel={activePass.attendeeUid === user?.uid ? handleCancelBooking : undefined}
              />
            );
          })()}
        </Suspense>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ToastProvider>
          <JashnikaApp />
        </ToastProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
