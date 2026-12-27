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
import { BRAND_NAME, BRAND_TAGLINE, DEFAULT_CITY, DEFAULT_ORGANIZER_NAME } from './lib/domain';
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
  ensureCuratedEventPublished,
  fetchAttendeeBookings,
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
const DigitalPassModal = lazy(() =>
  import('./components/DigitalPassModal').then((mod) => ({ default: mod.DigitalPassModal }))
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
  tickets: 2,
  organizer: 3,
};

function JashnikaApp() {
  const { user, authReady, signingIn, signInWithGoogle, logout } = useAuth();
  const { notify } = useToast();

  const previewBundle = useMemo(() => buildPreviewEvents(), []);

  const [activeView, setActiveView] = useState<AppView>('program');
  const [swipeDir, setSwipeDir] = useState<'right' | 'left'>('right');
  const initialCachedCatalog = useMemo(() => readCachedCatalog(), []);
  const [cloudEvents, setCloudEvents] = useState<EventRecord[]>(initialCachedCatalog);
  const [catalogLoading, setCatalogLoading] = useState(initialCachedCatalog.length === 0);
  const hasCatalogRef = useRef(initialCachedCatalog.length > 0);
  const [filters, setFilters] = useState<EventFilters>({
    category: 'all',
    city: 'all',
    search: '',
    sort: 'soonest',
  });

  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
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
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [openScannerOnLoad, setOpenScannerOnLoad] = useState(false);

  // Google Maps Platform Case A (GHP / Demo Key) quota banner listener
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const isPreviewCatalog = cloudEvents.length === 0;
  const visibleEvents = useMemo(() => {
    if (cloudEvents.length === 0) return previewBundle.events;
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
      return new Date(a.startAt).getTime() - new Date(b.startAt).getTime();
    });
  }, [cloudEvents, previewBundle.events]);

  const selectedEvent = useMemo(() => {
    if (!selectedEventId) return null;
    return (
      visibleEvents.find((e) => e.id === selectedEventId) ??
      organizerEvents.find((e) => e.id === selectedEventId) ??
      null
    );
  }, [selectedEventId, visibleEvents, organizerEvents]);

  const loadCatalog = useCallback(async (silent = false) => {
    if (!silent && !hasCatalogRef.current) {
      setCatalogLoading(true);
    }
    try {
      const items = await fetchPublishedEvents();
      setCloudEvents(items);
      hasCatalogRef.current = items.length > 0;
      writeCachedCatalog(items);
    } catch (err) {
      console.warn('Could not load published events:', err);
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
        fetchQueries().catch(() => [] as QueryRecord[]),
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
  }, [notify]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setMyBookings([]);
      setOrganizerEvents([]);
      setOrganizerBookings([]);
      setQueries([]);
      setProgramAlreadySeeded(false);
      return;
    }
    if (activeView === 'tickets') {
      void loadMyBookings(user.uid);
    } else if (activeView === 'organizer') {
      void loadOrganizerData(user.uid);
    }
  }, [authReady, user, activeView, loadMyBookings, loadOrganizerData]);

  // Live tier subscription only when viewing a cloud event detail
  useEffect(() => {
    if (activeView !== 'detail' || !selectedEvent) {
      setActiveTiers([]);
      return;
    }
    if (selectedEvent.isPreview) {
      setActiveTiers(previewBundle.tiersByEvent[selectedEvent.id] ?? []);
      setTiersLoading(false);
      return;
    }
    setTiersLoading(true);
    const unsubscribe = subscribeEventTiers(
      selectedEvent.id,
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
  }, [activeView, selectedEvent, previewBundle.tiersByEvent, notify]);

  const handleNavigate = useCallback((view: AppView, anchor?: string) => {
    setActiveView((prev) => {
      if (prev !== view) {
        setSwipeDir(VIEW_ORDER[view] >= VIEW_ORDER[prev] ? 'right' : 'left');
      }
      return view;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (anchor) {
      window.setTimeout(() => {
        document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 140);
    }
  }, []);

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
      notify(`Signed out of ${BRAND_NAME}.`, 'info');
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not sign out cleanly. Please refresh the page.'), 'error');
    }
  }, [logout, notify]);

  const handleSelectEvent = useCallback((event: EventRecord) => {
    setSelectedEventId(event.id);
    setActiveView((prev) => {
      setSwipeDir(VIEW_ORDER.detail >= VIEW_ORDER[prev] ? 'right' : 'left');
      return 'detail';
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleConfirmBooking = useCallback(
    async (params: {
      tier: TicketTier;
      quantity: number;
      attendeeName: string;
      attendeeEmail: string;
    }) => {
      if (!user || !selectedEvent) return;
      setBookingSubmitting(true);
      try {
        if (selectedEvent.isPreview) {
          await ensureCuratedEventPublished(selectedEvent.id, user.uid);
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
      }
    },
    [user, notify, loadOrganizerData]
  );

  const handleSubmitQuery = useCallback(
    async (draft: QueryDraftInput) => {
      await submitQuery(draft);
      notify('Your query has been sent to our Lalkothi desk.', 'success');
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
        notify('Jashnika Events demo catalog is already published in Cloud Firestore.', 'info');
      } else {
        notify('Published 6 Lalkothi, Jaipur events including Kite Festival 2027!', 'success');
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
      notify(existingEventId ? 'Event updated.' : 'New event published.', 'success');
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
          if (activeView === 'detail') setActiveView('program');
        }
        notify(
          relatedBookings.length > 0
            ? `Deleted "${event.title}" and ${relatedBookings.length} booking record${relatedBookings.length === 1 ? '' : 's'}.`
            : `Deleted "${event.title}".`,
          'info'
        );
        await Promise.all([loadCatalog(true), loadOrganizerData(user.uid, true)]);
      } catch (err) {
        notify(parseFriendlyError(err, 'Could not delete event.'), 'error');
      }
    },
    [user, organizerBookings, selectedEventId, activeView, notify, loadCatalog, loadOrganizerData]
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
      }
    },
    [user, notify, loadOrganizerData, loadCatalog]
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
    <div className="min-h-screen flex flex-col bg-[#0B0B0D] text-[#F4EFE6] overflow-x-clip">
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
        signingIn={signingIn}
        onNavigate={handleNavigate}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      {signInError && (
        <div
          role="alert"
          className="bg-[#1A1315] border-b border-[#D16B6B]/40 text-[#F4EFE6]"
        >
          <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-3 flex items-start justify-between gap-4 text-xs sm:text-sm">
            <p className="text-[#F4C4C4] leading-relaxed">{signInError}</p>
            <button
              type="button"
              onClick={() => setSignInError('')}
              className="text-[#A39E93] hover:text-[#F4EFE6] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 overflow-x-clip">
        <div
          key={`${activeView}-${activeView === 'detail' ? (selectedEventId ?? 'none') : ''}`}
          className={swipeDir === 'right' ? 'jashnika-page-swipe-right' : 'jashnika-page-swipe-left'}
        >
          {activeView === 'program' && (
            <ProgramView
              events={visibleEvents}
              loading={catalogLoading}
              isPreviewCatalog={isPreviewCatalog}
              isAuthenticated={Boolean(user)}
              signingIn={signingIn}
              filters={filters}
              onFiltersChange={setFilters}
              onSelectEvent={handleSelectEvent}
              onOpenOrganizer={() => handleNavigate('organizer')}
              onOpenScanner={() => {
                setOpenScannerOnLoad(true);
                handleNavigate('organizer');
              }}
              onOpenTickets={() => handleNavigate('tickets')}
              onSignIn={handleSignIn}
              onSubmitQuery={handleSubmitQuery}
            />
          )}

          {activeView === 'detail' && selectedEvent && (
            <Suspense
              fallback={
                <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-16">
                  <div className="h-[460px] bg-[#121216] animate-pulse border border-[#F4EFE6]/10" />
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
                onBack={() => handleNavigate('program')}
                onSignIn={handleSignIn}
                onConfirmBooking={handleConfirmBooking}
              />
            </Suspense>
          )}

          {activeView === 'detail' && !selectedEvent && (
            <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 text-center">
              <h1 className="font-display text-3xl text-[#F4EFE6] mb-3">Event not found</h1>
              <button
                type="button"
                onClick={() => handleNavigate('program')}
                className="bg-[#D4AF6A] text-[#0B0B0D] px-6 py-2.5 text-xs font-semibold cursor-pointer"
              >
                Return to Events
              </button>
            </div>
          )}

          {activeView === 'tickets' && (
            <Suspense
              fallback={
                <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-16">
                  <div className="h-64 bg-[#121216] animate-pulse border border-[#F4EFE6]/10" />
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
                  <div className="h-80 bg-[#121216] animate-pulse border border-[#F4EFE6]/10" />
                </div>
              }
            >
              <OrganizerConsoleView
                user={user}
                authReady={authReady}
                signingIn={signingIn}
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

      <footer className="border-t border-[#F4EFE6]/10 bg-[#0B0B0D] mt-auto">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-10 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-start gap-3.5">
              <img
                src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
                alt={`${BRAND_NAME} logo`}
                width={48}
                height={48}
                className="w-12 h-12 rounded-lg border border-[#D4AF6A]/40 bg-[#0B0B0D] object-cover shrink-0"
              />
              <div>
                <p className="font-display text-2xl tracking-[0.08em] text-[#F4EFE6] leading-tight">{BRAND_NAME}</p>
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#D4AF6A] mt-0.5">
                  {BRAND_TAGLINE}
                </p>
                <p className="text-xs text-[#A39E93] mt-1.5">
                  Event Organizer: {DEFAULT_ORGANIZER_NAME} · {DEFAULT_CITY}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-5 text-xs text-[#A39E93]">
              <button
                type="button"
                onClick={() => handleNavigate('program')}
                className="hover:text-[#F4EFE6] transition-colors cursor-pointer"
              >
                Events
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('program', 'calendar')}
                className="hover:text-[#F4EFE6] transition-colors cursor-pointer"
              >
                Calendar
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('program', 'venue-query')}
                className="hover:text-[#F4EFE6] transition-colors cursor-pointer"
              >
                Map &amp; Query
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('tickets')}
                className="hover:text-[#F4EFE6] transition-colors cursor-pointer"
              >
                My Passes
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('organizer')}
                className="hover:text-[#F4EFE6] transition-colors cursor-pointer"
              >
                Organizer
              </button>
              <PWAInstallButton variant="footer" />
            </div>
          </div>

          <div className="pt-5 border-t border-[#F4EFE6]/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6E6A61]">
            <p>© {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.</p>
            <p className="text-[#D5CFC3] font-medium">
              Developed by <span className="text-[#D4AF6A]">Rahul Yadav</span>{' '}
              <span className="jashnika-heart" role="img" aria-label="heart">❤️</span>
            </p>
          </div>
        </div>
      </footer>

      <OfflineIndicator />

      {activePass && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center">
              <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.16em]">Loading Pass…</p>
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
