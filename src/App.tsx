import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { Header, type AppView } from './components/Header';
import { ProgramView } from './components/ProgramView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ScrollProgressBar } from './components/ScrollProgressBar';
import { buildPreviewEvents } from './lib/seedData';
import {
  BRAND_NAME,
  BRAND_TAGLINE,
  DEFAULT_CITY,
  DEFAULT_ORGANIZER_NAME,
  FOUNDERS_NAMES,
  KITE_FESTIVAL_ID,
  SUPPORT_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_E164,
  calculatePricing,
  isEventTba,
} from './lib/domain';
import { pickRelatedEvents } from './lib/eventSelectors';
import { resolvePaymentGateway } from './lib/payments';
import {
  applyRouteSeo,
  buildHashUrl,
  parseHashRoute,
  type AppRoute,
  type PolicySlug,
} from './lib/router';
import {
  bulkDeleteCancelledBookings,
  bulkDeleteResolvedQueries,
  cancelBookingTransaction,
  checkIfProgramSeeded,
  checkInBooking,
  createBookingTransaction,
  deleteBookingRecord,
  deleteQueryRecord,
  deleteUnusedEvent,
  duplicateEvent,
  fetchAttendeeBookings,
  fetchBookingByCode,
  fetchBookingsForEvent,
  fetchEventTiers,
  fetchOrganizerBookings,
  fetchOrganizerEvents,
  fetchPublishedEvents,
  fetchQueries,
  issueBookingRefund,
  replyToQuery,
  saveEventWithTiers,
  seedCuratedProgramOnce,
  submitQuery,
  subscribeEventTiers,
  undoCheckInBooking,
  updateEventStatus,
  updateQueryStatus,
} from './lib/firestoreService';
import { parseFriendlyError } from './lib/firestoreError';
import type {
  BookingRecord,
  EventDraftInput,
  EventFilters,
  EventRecord,
  EventStatus,
  QueryDraftInput,
  QueryRecord,
  TicketTier,
} from './types';

const EventDetailView = lazy(() =>
  import('./components/EventDetailView').then((mod) => ({ default: mod.EventDetailView }))
);
const MyTicketsView = lazy(() =>
  import('./components/MyTicketsView').then((mod) => ({ default: mod.MyTicketsView }))
);
const OrganizerConsoleView = lazy(() =>
  import('./components/OrganizerConsoleView').then((mod) => ({ default: mod.OrganizerConsoleView }))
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
const LoginPanelModal = lazy(() =>
  import('./components/LoginPanelModal').then((mod) => ({ default: mod.LoginPanelModal }))
);

const CATALOG_CACHE_KEY = 'jashnika_catalog_cache_v1';

function readCachedCatalog(): EventRecord[] {
  try {
    const raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { ts?: number; items?: EventRecord[] };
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
  detail: 1,
  partners: 2,
  tickets: 3,
  organizer: 4,
  policy: 5,
};

function JashnikaApp() {
  const { user, authReady, signingIn, isStaff, signInWithGoogle, logout } = useAuth();
  const { notify } = useToast();

  const previewBundle = useMemo(() => buildPreviewEvents(), []);
  const initialRoute = useMemo(
    () => parseHashRoute(typeof window !== 'undefined' ? window.location.hash : ''),
    []
  );

  const [activeView, setActiveView] = useState<AppView>(initialRoute.view);
  const [policySlug, setPolicySlug] = useState<PolicySlug>(
    initialRoute.view === 'policy' ? initialRoute.slug : 'privacy'
  );
  const [swipeDir, setSwipeDir] = useState<'right' | 'left'>('right');
  const initialCachedCatalog = useMemo(() => readCachedCatalog(), []);
  const [cloudEvents, setCloudEvents] = useState<EventRecord[]>(initialCachedCatalog);
  const [catalogLoading, setCatalogLoading] = useState(initialCachedCatalog.length === 0);
  const [catalogError, setCatalogError] = useState('');
  const hasCatalogRef = useRef(initialCachedCatalog.length > 0);
  const anchorTimerRef = useRef<number | null>(null);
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

  const [myBookings, setMyBookings] = useState<BookingRecord[]>([]);
  const [myBookingsLoading, setMyBookingsLoading] = useState(false);

  const [organizerEvents, setOrganizerEvents] = useState<EventRecord[]>([]);
  const [organizerBookings, setOrganizerBookings] = useState<BookingRecord[]>([]);
  const [queries, setQueries] = useState<QueryRecord[]>([]);
  const [organizerLoading, setOrganizerLoading] = useState(false);
  const [programAlreadySeeded, setProgramAlreadySeeded] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [signInError, setSignInError] = useState('');
  const [loginPanelOpen, setLoginPanelOpen] = useState(false);
  const [loginPanelMode, setLoginPanelMode] = useState<'guest' | 'admin'>('guest');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [openScannerOnLoad, setOpenScannerOnLoad] = useState(false);

  const syncHash = useCallback((path: string, anchor?: string) => {
    if (typeof window === 'undefined') return;
    const nextHash = buildHashUrl(path, anchor);
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
  }, []);

  // Sync app state when user clicks Back/Forward or opens a shared hash URL
  useEffect(() => {
    const onHashChange = () => {
      const route = parseHashRoute(window.location.hash);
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
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Google Maps Platform Case A (GHP / Demo Key) quota banner listener
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    if (initialRoute.view === 'program' && initialRoute.anchor) {
      if (anchorTimerRef.current !== null) window.clearTimeout(anchorTimerRef.current);
      anchorTimerRef.current = window.setTimeout(() => {
        document.getElementById(initialRoute.anchor!)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        anchorTimerRef.current = null;
      }, 220);
    }
    return () => {
      if (anchorTimerRef.current !== null) {
        window.clearTimeout(anchorTimerRef.current);
      }
    };
  }, [initialRoute]);

  const isPreviewCatalog = cloudEvents.length === 0 && !catalogError;
  const visibleEvents = useMemo(() => {
    if (cloudEvents.length === 0) {
      return catalogError ? [] : previewBundle.events;
    }
    // Render ONLY live cloud events once active so admin deletions never come back as ghosts
    return [...cloudEvents].sort((a, b) => {
      const rank = (ev: EventRecord) => {
        if (ev.id === 'kite-festival-2027-lalkothi') return 0;
        if (/lalkothi|jaipur/i.test(ev.city || '') || ev.organizerName === DEFAULT_ORGANIZER_NAME) return 1;
        return 2;
      };
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;
      const ta = new Date(a.startAt).getTime();
      const tb = new Date(b.startAt).getTime();
      return (Number.isNaN(ta) ? 0 : ta) - (Number.isNaN(tb) ? 0 : tb);
    });
  }, [cloudEvents, catalogError, previewBundle.events]);

  const selectedEvent = useMemo(() => {
    if (!selectedEventId) return null;
    const exact =
      visibleEvents.find((e) => e.id === selectedEventId) ??
      organizerEvents.find((e) => e.id === selectedEventId);
    if (exact) return exact;
    if (selectedEventId === KITE_FESTIVAL_ID && !catalogLoading) {
      return (
        visibleEvents.find((e) => e.category === 'festival') ??
        previewBundle.events.find((e) => e.id === KITE_FESTIVAL_ID) ??
        null
      );
    }
    return null;
  }, [selectedEventId, visibleEvents, organizerEvents, catalogLoading, previewBundle.events]);
  const selectedEventIsPreview = Boolean(selectedEvent?.isPreview);

  const loadCatalog = useCallback(async (silent = false) => {
    if (!silent && !hasCatalogRef.current) {
      setCatalogLoading(true);
    }
    try {
      const items = await fetchPublishedEvents();
      setCloudEvents(items);
      setCatalogError('');
      hasCatalogRef.current = items.length > 0;
      writeCachedCatalog(items);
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

  const loadOrganizerData = useCallback(async (uid: string, silent = false) => {
    if (!silent) setOrganizerLoading(true);
    try {
      const [evList, bkgList, seededFlag, qryList] = await Promise.all([
        fetchOrganizerEvents(uid),
        fetchOrganizerBookings(uid),
        checkIfProgramSeeded(),
        isStaff ? fetchQueries().catch(() => [] as QueryRecord[]) : Promise.resolve([] as QueryRecord[]),
      ]);
      setOrganizerEvents(evList);
      setOrganizerBookings(bkgList);
      setProgramAlreadySeeded(seededFlag);
      setQueries(qryList);
    } catch (err) {
      notify(parseFriendlyError(err, 'Unable to load organizer data.'), 'error');
    } finally {
      if (!silent) setOrganizerLoading(false);
    }
  }, [notify, isStaff]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setMyBookings([]);
      setOrganizerEvents([]);
      setOrganizerBookings([]);
      setQueries([]);
      setProgramAlreadySeeded(false);
      setActivePass(null);
      setOpenScannerOnLoad(false);
      if (!catalogLoading) {
        setSelectedEventId((prev) => {
          if (!prev) return null;
          if (cloudEvents.length > 0) {
            return cloudEvents.some((e) => e.id === prev) ? prev : null;
          }
          if (!catalogError && previewBundle.events.some((e) => e.id === prev)) {
            return prev;
          }
          return null;
        });
      }
      return;
    }
    if (activeView === 'tickets') {
      void loadMyBookings(user.uid);
    } else if (activeView === 'organizer' && isStaff) {
      void loadOrganizerData(user.uid);
    } else if (activeView === 'organizer' && !isStaff) {
      setOrganizerEvents([]);
      setOrganizerBookings([]);
      setQueries([]);
    }
  }, [authReady, user, isStaff, activeView, catalogLoading, catalogError, cloudEvents, previewBundle.events, loadMyBookings, loadOrganizerData]);

  // Live tier subscription only when viewing a resolved cloud event detail
  const resolvedEventId = selectedEvent?.id ?? null;
  useEffect(() => {
    if (activeView !== 'detail' || !resolvedEventId) {
      setActiveTiers([]);
      setTiersLoading(false);
      return;
    }
    if (selectedEventIsPreview) {
      setActiveTiers(previewBundle.tiersByEvent[resolvedEventId] ?? []);
      setTiersLoading(false);
      return;
    }
    setTiersLoading(true);
    const unsubscribe = subscribeEventTiers(
      resolvedEventId,
      (tiers) => {
        setActiveTiers(tiers);
        setTiersLoading(false);
      },
      (err) => {
        setTiersLoading(false);
        notify(parseFriendlyError(err, 'Failed to sync live pass availability.'), 'error');
      }
    );
    return unsubscribe;
  }, [activeView, resolvedEventId, selectedEventIsPreview, previewBundle.tiersByEvent, notify]);

  useEffect(() => {
    let route: AppRoute;
    if (activeView === 'detail' && selectedEventId) {
      route = {
        view: 'detail',
        path: `/events/${encodeURIComponent(selectedEvent?.id ?? selectedEventId)}`,
        eventId: selectedEvent?.id ?? selectedEventId,
      };
    } else if (activeView === 'partners') {
      route = { view: 'partners', path: '/partners' };
    } else if (activeView === 'tickets') {
      route = { view: 'tickets', path: '/my-passes' };
    } else if (activeView === 'organizer') {
      route = { view: 'organizer', path: '/organizer' };
    } else if (activeView === 'policy') {
      route = { view: 'policy', path: `/${policySlug}`, slug: policySlug };
    } else {
      route = { view: 'program', path: '/' };
    }
    applyRouteSeo(route, activeView === 'detail' ? selectedEvent?.title : undefined);
  }, [activeView, selectedEventId, selectedEvent?.id, selectedEvent?.title, policySlug]);

  const handleOpenPolicy = useCallback(
    (slug: PolicySlug) => {
      setPolicySlug(slug);
      setActiveView((prev) => {
        if (prev !== 'policy') {
          setSwipeDir(VIEW_ORDER.policy >= VIEW_ORDER[prev] ? 'right' : 'left');
        }
        return 'policy';
      });
      syncHash(`/${slug}`);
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
      if (view === 'program') {
        syncHash('/', anchor);
      } else if (view === 'partners') {
        syncHash('/partners');
      } else if (view === 'tickets') {
        syncHash('/my-passes');
      } else if (view === 'organizer') {
        syncHash('/organizer');
      } else if (view === 'policy') {
        syncHash(`/${policySlug}`);
      }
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
    [syncHash, policySlug]
  );

  const openLoginPanel = useCallback((mode: 'guest' | 'admin' = 'guest') => {
    setSignInError('');
    setLoginPanelMode(mode);
    setLoginPanelOpen(true);
  }, []);

  const handleSignIn = useCallback(async () => {
    setSignInError('');
    try {
      const signedUser = await signInWithGoogle();
      if (signedUser) {
        setLoginPanelOpen(false);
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
      notify(`Signed out of ${BRAND_NAME}.`, 'info');
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not sign out cleanly. Please refresh the page.'), 'error');
    }
  }, [logout, notify]);

  const handleSelectEvent = useCallback(
    (event: EventRecord) => {
      setSelectedEventId(event.id);
      setActiveView((prev) => {
        setSwipeDir(VIEW_ORDER.detail >= VIEW_ORDER[prev] ? 'right' : 'left');
        return 'detail';
      });
      syncHash(`/events/${encodeURIComponent(event.id)}`);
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
    }) => {
      if (!user || !selectedEvent) return;
      if (isEventTba(selectedEvent)) {
        throw new Error(
          'Date, venue, and pricing for this event are To Be Announced. Please use the waitlist/enquiry form instead.'
        );
      }
      if (selectedEvent.isPreview) {
        throw new Error(
          'This preview listing has not been published yet. Please ask the organizer to publish events in the Organizer Console before booking.'
        );
      }
      setBookingSubmitting(true);
      try {
        const pricing = calculatePricing(params.tier.price, params.quantity);
        const totalINR = pricing.totalAmount;
        const localOrderRef = `${selectedEvent.id.slice(0, 8)}-${Date.now().toString(36).toUpperCase()}`;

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

        const booking = await createBookingTransaction({
          eventId: selectedEvent.id,
          tierId: params.tier.id,
          quantity: params.quantity,
          attendeeUid: user.uid,
          attendeeName: params.attendeeName,
          attendeeEmail: params.attendeeEmail,
        });
        setActivePass(booking);
        notify(`Pass ${booking.bookingCode} confirmed!`, 'success');
        void loadCatalog(true);
        if (activeView === 'tickets') void loadMyBookings(user.uid);
      } finally {
        setBookingSubmitting(false);
      }
    },
    [user, selectedEvent, notify, loadCatalog, loadMyBookings, activeView]
  );

  const handleCancelBooking = useCallback(
    async (booking: BookingRecord) => {
      if (!user) return;
      try {
        await cancelBookingTransaction(booking, 'attendee');
        setActivePass((prev) =>
          prev && prev.id === booking.id
            ? {
                ...prev,
                status: 'cancelled',
                refundStatus: 'requested',
                refundAmount: prev.totalAmount,
                cancelledBy: 'attendee',
              }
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
    async (booking: BookingRecord) => {
      if (!user) return;
      try {
        await cancelBookingTransaction(booking, 'organizer');
        notify(`Pass ${booking.bookingCode} cancelled and refunded.`, 'info');
        await Promise.all([loadOrganizerData(user.uid, true), loadCatalog(true)]);
      } catch (err) {
        notify(parseFriendlyError(err, 'Could not cancel & refund pass.'), 'error');
        throw err;
      }
    },
    [user, notify, loadOrganizerData, loadCatalog]
  );

  const handleIssueRefund = useCallback(
    async (booking: BookingRecord) => {
      if (!user) return;
      try {
        await issueBookingRefund(booking);
        notify(`Refund issued for ${booking.bookingCode}.`, 'success');
        await loadOrganizerData(user.uid, true);
      } catch (err) {
        notify(parseFriendlyError(err, 'Could not issue refund.'), 'error');
        throw err;
      }
    },
    [user, notify, loadOrganizerData]
  );

  const handleSubmitQuery = useCallback(
    async (draft: QueryDraftInput) => {
      await submitQuery(draft);
      notify('Your query has been sent to our Jaipur desk.', 'success');
      if (user && activeView === 'organizer') {
        void loadOrganizerData(user.uid, true);
      }
    },
    [notify, user, activeView, loadOrganizerData]
  );

  const handleToggleQueryStatus = useCallback(
    async (queryId: string, nextStatus: 'open' | 'resolved') => {
      if (!user) return;
      try {
        await updateQueryStatus(queryId, nextStatus);
        notify(nextStatus === 'resolved' ? 'Query marked resolved.' : 'Query reopened.', 'info');
        await loadOrganizerData(user.uid, true);
      } catch (err) {
        notify(parseFriendlyError(err, 'Could not update query status.'), 'error');
        throw err;
      }
    },
    [user, notify, loadOrganizerData]
  );

  const handleSeedSampleProgram = useCallback(async () => {
    if (!user) return;
    setSeeding(true);
    try {
      const res = await seedCuratedProgramOnce(user.uid);
      if (res.alreadySeeded) {
        notify(
          res.allDraftOrArchived
            ? 'Demo events already exist in Firestore (currently draft or archived). Publish them from the Events tab.'
            : 'Jashnika Events demo catalog is already published in Cloud Firestore.',
          'info'
        );
      } else if (res.seeded) {
        notify('Published 6 Jaipur events including Kite Festival 2027 (details TBA)!', 'success');
      } else {
        notify('Seed marker initialized; curated events already exist in Firestore.', 'info');
      }
      setProgramAlreadySeeded(true);
      await Promise.all([loadCatalog(true), loadOrganizerData(user.uid, true)]);
    } catch (err) {
      notify(parseFriendlyError(err, 'Unable to publish demo events.'), 'error');
    } finally {
      setSeeding(false);
    }
  }, [user, notify, loadCatalog, loadOrganizerData]);

  const handleSaveEvent = useCallback(
    async (draft: EventDraftInput, existingEventId?: string, existingTiers?: TicketTier[]) => {
      if (!user) return;
      await saveEventWithTiers({
        organizerId: user.uid,
        draft,
        existingEventId,
        existingTiers,
      });
      notify(
        existingEventId
          ? 'Event updated.'
          : draft.status === 'published'
            ? 'New event published.'
            : `New event saved as ${draft.status}.`,
        'success'
      );
      await Promise.all([loadCatalog(true), loadOrganizerData(user.uid, true)]);
    },
    [user, notify, loadCatalog, loadOrganizerData]
  );

  const handleDeleteEvent = useCallback(
    async (event: EventRecord) => {
      if (!user) return;
      try {
        const [tiers, relatedBookings] = await Promise.all([
          fetchEventTiers(event.id),
          fetchBookingsForEvent(event.id, user.uid).catch(() =>
            organizerBookings.filter((b) => b.eventId === event.id)
          ),
        ]);
        await deleteUnusedEvent(event.id, tiers, relatedBookings);
        if (selectedEventId === event.id) {
          setSelectedEventId(null);
          if (activeView === 'detail') {
            setActiveView('program');
            syncHash('/');
          }
        }
        notify(
          relatedBookings.length > 0
            ? `Deleted "${event.title}" and ${relatedBookings.length} cancelled booking record${relatedBookings.length === 1 ? '' : 's'}.`
            : `Deleted "${event.title}".`,
          'info'
        );
        await Promise.all([loadCatalog(true), loadOrganizerData(user.uid, true)]);
      } catch (err) {
        notify(parseFriendlyError(err, 'Could not delete event.'), 'error');
        throw err;
      }
    },
    [user, organizerBookings, selectedEventId, activeView, syncHash, notify, loadCatalog, loadOrganizerData]
  );

  const handleDuplicateEvent = useCallback(
    async (event: EventRecord) => {
      if (!user) return;
      try {
        const tiers = await fetchEventTiers(event.id);
        await duplicateEvent(event, tiers, user.uid);
        notify(`Duplicated "${event.title}" as a draft.`, 'success');
        await loadOrganizerData(user.uid, true);
      } catch (err) {
        notify(parseFriendlyError(err, 'Could not duplicate event.'), 'error');
      }
    },
    [user, notify, loadOrganizerData]
  );

  const handleUpdateEventStatus = useCallback(
    async (event: EventRecord, status: EventStatus) => {
      if (!user) return;
      try {
        await updateEventStatus(event.id, status);
        notify(`"${event.title}" marked as ${status}.`, 'success');
        await Promise.all([loadCatalog(true), loadOrganizerData(user.uid, true)]);
      } catch (err) {
        notify(parseFriendlyError(err, 'Could not update event status.'), 'error');
      }
    },
    [user, notify, loadCatalog, loadOrganizerData]
  );

  const handleCheckIn = useCallback(
    async (bookingId: string) => {
      if (!user) return;
      try {
        await checkInBooking(bookingId);
        notify('Guest checked in.', 'success');
        await loadOrganizerData(user.uid, true);
      } catch (err) {
        notify(parseFriendlyError(err, 'Unable to check in guest.'), 'error');
        throw err;
      }
    },
    [user, notify, loadOrganizerData]
  );

  const handleUndoCheckIn = useCallback(
    async (bookingId: string) => {
      if (!user) return;
      try {
        await undoCheckInBooking(bookingId);
        notify('Check-in reverted to confirmed.', 'info');
        await loadOrganizerData(user.uid, true);
      } catch (err) {
        notify(parseFriendlyError(err, 'Unable to undo check-in.'), 'error');
        throw err;
      }
    },
    [user, notify, loadOrganizerData]
  );

  const handleDeleteBooking = useCallback(
    async (booking: BookingRecord) => {
      if (!user) return;
      try {
        await deleteBookingRecord(booking);
        notify(`Deleted booking ${booking.bookingCode}.`, 'info');
        await Promise.all([loadOrganizerData(user.uid, true), loadCatalog(true)]);
      } catch (err) {
        notify(parseFriendlyError(err, 'Could not delete booking record.'), 'error');
        throw err;
      }
    },
    [user, notify, loadOrganizerData, loadCatalog]
  );

  const handleLookupBookingByCode = useCallback(
    async (bookingCode: string, eventId?: string): Promise<BookingRecord | null> => {
      if (!user) return null;
      return fetchBookingByCode(user.uid, bookingCode, eventId);
    },
    [user]
  );

  const handleBulkClearCancelled = useCallback(
    async (items: BookingRecord[]) => {
      if (!user) return;
      try {
        const count = await bulkDeleteCancelledBookings(items);
        if (count > 0) {
          notify(`Cleared ${count} cancelled booking record${count === 1 ? '' : 's'}.`, 'info');
        }
        await loadOrganizerData(user.uid, true);
      } catch (err) {
        notify(parseFriendlyError(err, 'Could not clear cancelled bookings.'), 'error');
      }
    },
    [user, notify, loadOrganizerData]
  );

  const handleReplyQuery = useCallback(
    async (queryId: string, replyMessage: string) => {
      if (!user) return;
      try {
        const repliedBy = user.displayName || user.email || DEFAULT_ORGANIZER_NAME;
        await replyToQuery(queryId, replyMessage, repliedBy);
        notify('Reply saved and query resolved.', 'success');
        await loadOrganizerData(user.uid, true);
      } catch (err) {
        notify(parseFriendlyError(err, 'Could not save query reply.'), 'error');
        throw err;
      }
    },
    [user, notify, loadOrganizerData]
  );

  const handleDeleteQuery = useCallback(
    async (queryId: string) => {
      if (!user) return;
      try {
        await deleteQueryRecord(queryId);
        notify('Query deleted.', 'info');
        await loadOrganizerData(user.uid, true);
      } catch (err) {
        notify(parseFriendlyError(err, 'Could not delete query.'), 'error');
        throw err;
      }
    },
    [user, notify, loadOrganizerData]
  );

  const handleBulkClearResolvedQueries = useCallback(
    async (items: QueryRecord[]) => {
      if (!user) return;
      try {
        const count = await bulkDeleteResolvedQueries(items);
        if (count > 0) {
          notify(`Cleared ${count} resolved quer${count === 1 ? 'y' : 'ies'}.`, 'info');
        }
        await loadOrganizerData(user.uid, true);
      } catch (err) {
        notify(parseFriendlyError(err, 'Could not clear resolved queries.'), 'error');
      }
    },
    [user, notify, loadOrganizerData]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0A09] text-[#FAF5EE] overflow-x-clip">
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 bg-amber-50 border-b border-amber-300 text-amber-950 px-5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
        >
          <span>
            Google Maps demo key quota reached. Switch to your own Google Cloud project API key to
            keep live map tiles active.
          </span>
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline whitespace-nowrap"
          >
            Resolve Quota
          </a>
        </div>
      )}

      <ScrollProgressBar />

      <Header
        activeView={activeView}
        user={user}
        isStaff={isStaff}
        signingIn={signingIn}
        onNavigate={handleNavigate}
        onOpenLogin={() => openLoginPanel('guest')}
        onSignOut={handleSignOut}
      />

      {signInError && !loginPanelOpen && (
        <div
          role="alert"
          className="bg-[#2B1419] border-b border-[#F26D7D]/40 text-[#FAF5EE]"
        >
          <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-3 flex items-start justify-between gap-4 text-xs sm:text-sm">
            <p className="text-[#F7B2BC] leading-relaxed">{signInError}</p>
            <button
              type="button"
              onClick={() => setSignInError('')}
              className="text-[#B8ADA0] hover:text-[#FAF5EE] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {catalogError && (
        <div
          role="alert"
          className="bg-[#2B1419] border-b border-[#F26D7D]/40 text-[#FAF5EE]"
        >
          <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-3 flex items-center justify-between gap-4 text-xs sm:text-sm">
            <p className="text-[#F7B2BC] leading-relaxed">{catalogError}</p>
            <button
              type="button"
              onClick={() => void loadCatalog()}
              className="rounded-full border border-[#E9B95C]/60 text-[#E9B95C] px-4 py-1 text-xs font-medium hover:bg-[#E9B95C] hover:text-[#0B0A09] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Retry
            </button>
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
              loading={catalogLoading}
              isPreviewCatalog={isPreviewCatalog}
              isAuthenticated={Boolean(user)}
              isStaff={isStaff}
              signingIn={signingIn}
              filters={filters}
              onFiltersChange={setFilters}
              onSelectEvent={handleSelectEvent}
              onOpenOrganizer={() => handleNavigate('organizer')}
              onOpenPartners={() => handleNavigate('partners')}
              onOpenScanner={() => {
                setOpenScannerOnLoad(true);
                handleNavigate('organizer');
              }}
              onOpenTickets={() => handleNavigate('tickets')}
              onSignIn={() => openLoginPanel('guest')}
              onSubmitQuery={handleSubmitQuery}
            />
          )}

          {activeView === 'detail' && selectedEvent && (
            <Suspense
              fallback={
                <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-16">
                  <div className="h-[460px] rounded-3xl bg-[#141210] animate-pulse border border-[#FAF5EE]/10" />
                </div>
              }
            >
              <EventDetailView
                event={selectedEvent}
                tiers={activeTiers}
                tiersLoading={tiersLoading}
                user={user}
                signingIn={signingIn}
                submitting={bookingSubmitting}
                relatedEvents={pickRelatedEvents(visibleEvents, selectedEvent.id, selectedEvent.category, 3)}
                onSelectEvent={handleSelectEvent}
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
            catalogLoading ? (
              <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-16">
                <div className="h-[460px] rounded-3xl bg-[#141210] animate-pulse border border-[#FAF5EE]/10" />
              </div>
            ) : (
              <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 text-center">
                <h1 className="font-display text-3xl text-[#FAF5EE] mb-3">Event not found</h1>
                <button
                  type="button"
                  onClick={() => handleNavigate('program')}
                  className="rounded-full bg-[#D93860] hover:bg-[#EC4A72] text-white px-7 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Return to Events
                </button>
              </div>
            )
          )}

          {activeView === 'partners' && (
            <Suspense
              fallback={
                <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-16">
                  <div className="h-96 rounded-3xl bg-[#141210] animate-pulse border border-[#FAF5EE]/10" />
                </div>
              }
            >
              <PartnersView
                events={visibleEvents}
                onBack={() => handleNavigate('program')}
                onSubmitQuery={handleSubmitQuery}
              />
            </Suspense>
          )}

          {activeView === 'policy' && (
            <Suspense
              fallback={
                <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-16">
                  <div className="h-80 rounded-3xl bg-[#141210] animate-pulse border border-[#FAF5EE]/10" />
                </div>
              }
            >
              <LegalPolicyView
                slug={policySlug}
                onBack={() => handleNavigate('program')}
                onSwitchPolicy={handleOpenPolicy}
              />
            </Suspense>
          )}

          {activeView === 'tickets' && (
            <Suspense
              fallback={
                <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-16">
                  <div className="h-64 rounded-3xl bg-[#141210] animate-pulse border border-[#FAF5EE]/10" />
                </div>
              }
            >
              <MyTicketsView
                user={user}
                authReady={authReady}
                signingIn={signingIn}
                bookings={myBookings}
                loading={myBookingsLoading}
                onSignIn={handleSignIn}
                onRefresh={() => user && void loadMyBookings(user.uid)}
                onBrowseProgram={() => handleNavigate('program')}
                onOpenPass={(b) => setActivePass(b)}
                onCancelBooking={handleCancelBooking}
              />
            </Suspense>
          )}

          {activeView === 'organizer' && (
            <Suspense
              fallback={
                <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-16">
                  <div className="h-80 rounded-3xl bg-[#141210] animate-pulse border border-[#FAF5EE]/10" />
                </div>
              }
            >
              <OrganizerConsoleView
                user={user}
                authReady={authReady}
                signingIn={signingIn}
                isStaff={isStaff}
                events={organizerEvents}
                bookings={organizerBookings}
                queries={queries}
                loading={organizerLoading}
                programAlreadySeeded={programAlreadySeeded}
                seeding={seeding}
                initialOpenScanner={openScannerOnLoad}
                onScannerOpened={() => setOpenScannerOnLoad(false)}
                onSignIn={handleSignIn}
                onSeedSampleProgram={handleSeedSampleProgram}
                onSaveEvent={handleSaveEvent}
                onUpdateEventStatus={handleUpdateEventStatus}
                onFetchEventTiers={fetchEventTiers}
                onDeleteEvent={handleDeleteEvent}
                onDuplicateEvent={handleDuplicateEvent}
                onRefresh={() => user && void loadOrganizerData(user.uid)}
                onCheckIn={handleCheckIn}
                onUndoCheckIn={handleUndoCheckIn}
                onAdminCancelRefund={handleAdminCancelRefund}
                onIssueRefund={handleIssueRefund}
                onDeleteBooking={handleDeleteBooking}
                onBulkClearCancelled={handleBulkClearCancelled}
                onLookupBookingByCode={handleLookupBookingByCode}
                onToggleQueryStatus={handleToggleQueryStatus}
                onReplyQuery={handleReplyQuery}
                onDeleteQuery={handleDeleteQuery}
                onBulkClearResolvedQueries={handleBulkClearResolvedQueries}
                onPreviewEvent={handleSelectEvent}
              />
            </Suspense>
          )}
        </div>
      </main>

      <footer className="border-t border-[#FAF5EE]/10 bg-[#0B0A09] mt-auto">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-10 space-y-6">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="flex items-start gap-3.5">
              <img
                src={`${import.meta.env.BASE_URL}logo-mark-192.png`}
                alt={`${BRAND_NAME} logo`}
                width={48}
                height={48}
                className="w-12 h-12 rounded-lg border border-[#E9B95C]/40 bg-[#0B0A09] object-cover shrink-0"
              />
              <div>
                <p className="font-display text-2xl tracking-[0.08em] text-[#FAF5EE] leading-tight">{BRAND_NAME}</p>
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#E9B95C] mt-0.5">
                  {BRAND_TAGLINE}
                </p>
                <p className="text-xs text-[#B8ADA0] mt-1.5">
                  Founders: {FOUNDERS_NAMES} · {DEFAULT_CITY}
                </p>
                <p className="text-xs text-[#B8ADA0] mt-1 flex flex-wrap gap-x-3 gap-y-1">
                  <a href={`tel:${SUPPORT_PHONE_E164}`} className="hover:text-[#E9B95C] transition-colors font-mono">
                    {SUPPORT_PHONE_DISPLAY}
                  </a>
                  <span aria-hidden="true">·</span>
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-[#E9B95C] transition-colors">
                    {SUPPORT_EMAIL}
                  </a>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs text-[#B8ADA0]">
              <button
                type="button"
                onClick={() => handleNavigate('program')}
                className="hover:text-[#FAF5EE] transition-colors cursor-pointer"
              >
                Events
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('partners')}
                className="hover:text-[#FAF5EE] transition-colors cursor-pointer"
              >
                Partners &amp; Stalls
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('program', 'venue-query')}
                className="hover:text-[#FAF5EE] transition-colors cursor-pointer"
              >
                Map &amp; Query
              </button>
              {user && (
                <button
                  type="button"
                  onClick={() => handleNavigate('tickets')}
                  className="hover:text-[#FAF5EE] transition-colors cursor-pointer"
                >
                  My Passes
                </button>
              )}
              {user && isStaff && (
                <button
                  type="button"
                  onClick={() => handleNavigate('organizer')}
                  className="hover:text-[#FAF5EE] transition-colors cursor-pointer"
                >
                  Organizer
                </button>
              )}
              {!user && (
                <button
                  type="button"
                  onClick={() => openLoginPanel('guest')}
                  className="hover:text-[#E9B95C] transition-colors cursor-pointer"
                >
                  Sign In
                </button>
              )}
              <PWAInstallButton variant="footer" />
            </div>
          </div>

          <div className="pt-4 border-t border-[#FAF5EE]/10 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-[#B8ADA0]">
            <button
              type="button"
              onClick={() => handleOpenPolicy('privacy')}
              className="hover:text-[#E9B95C] transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => handleOpenPolicy('terms')}
              className="hover:text-[#E9B95C] transition-colors cursor-pointer"
            >
              Terms &amp; Booking
            </button>
            <button
              type="button"
              onClick={() => handleOpenPolicy('refund-policy')}
              className="hover:text-[#E9B95C] transition-colors cursor-pointer"
            >
              Refund Policy
            </button>
            <button
              type="button"
              onClick={() => handleOpenPolicy('event-rules')}
              className="hover:text-[#E9B95C] transition-colors cursor-pointer"
            >
              Event Rules &amp; Safety
            </button>
          </div>

          <div className="pt-4 border-t border-[#FAF5EE]/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#8B7E70]">
            <p>© {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.</p>
            <p className="text-[#EAE2D8] font-medium">
              Developed by <span className="text-[#E9B95C]">Rahul Yadav</span>{' '}
              <span className="jashnika-heart" role="img" aria-label="heart">❤️</span>
            </p>
          </div>
        </div>
      </footer>

      <OfflineIndicator />

      {loginPanelOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center">
              <p className="font-mono text-xs text-[#E9B95C] tracking-[0.16em]">Loading Sign-In…</p>
            </div>
          }
        >
          <LoginPanelModal
            initialMode={loginPanelMode}
            signingIn={signingIn}
            error={signInError}
            onClose={() => setLoginPanelOpen(false)}
            onSignInGoogle={() => void handleSignIn()}
          />
        </Suspense>
      )}

      {activePass && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center">
              <p className="font-mono text-xs text-[#E9B95C] tracking-[0.16em]">Loading Pass…</p>
            </div>
          }
        >
          <DigitalPassModal
            booking={activePass}
            onClose={() => setActivePass(null)}
            onCancel={activePass.attendeeUid === user?.uid ? handleCancelBooking : undefined}
          />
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
