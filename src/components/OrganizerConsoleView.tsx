import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  CalendarRange,
  Users,
  Plus,
  Download,
  Check,
  Edit3,
  Trash2,
  Sparkles,
  Search,
  QrCode,
  MessageSquareText,
  RefreshCcw,
  RefreshCw,
  CheckCircle2,
  Undo2,
  Send,
  Mail,
  ExternalLink,
  Eye,
  Copy,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  BRAND_NAME,
  DEFAULT_CITY,
  DEFAULT_ORGANIZER_NAME,
  buildGuestCsv,
  computeOrganizerMetrics,
  formatCategoryLabel,
  formatEventDisplayPrice,
  formatEventDisplayShortDate,
  formatINR,
  formatRefundLabel,
  formatShortDate,
  formatWhatsAppPhone,
  parseQrPassPayload,
} from '../lib/domain';
import { parseFriendlyError } from '../lib/firestoreError';
import type { BookingRecord, EventDraftInput, EventRecord, EventStatus, QueryRecord, TicketTier } from '../types';
const EventEditorModal = lazy(() =>
  import('./EventEditorModal').then((mod) => ({ default: mod.EventEditorModal }))
);
const QrScannerModal = lazy(() =>
  import('./QrScannerModal').then((mod) => ({ default: mod.QrScannerModal }))
);

type ConsoleTab = 'overview' | 'events' | 'guests' | 'queries';

interface OrganizerConsoleViewProps {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  isStaff?: boolean;
  events: EventRecord[];
  bookings: BookingRecord[];
  queries: QueryRecord[];
  loading: boolean;
  programAlreadySeeded: boolean;
  seeding: boolean;
  initialOpenScanner?: boolean;
  onScannerOpened?: () => void;
  onSignIn: () => void;
  onSeedSampleProgram: () => Promise<void>;
  onSaveEvent: (draft: EventDraftInput, existingEventId?: string, existingTiers?: TicketTier[]) => Promise<void>;
  onUpdateEventStatus: (event: EventRecord, status: EventStatus) => Promise<void>;
  onFetchEventTiers: (eventId: string) => Promise<TicketTier[]>;
  onDeleteEvent: (event: EventRecord) => Promise<void>;
  onDuplicateEvent?: (event: EventRecord) => Promise<void>;
  onRefresh?: () => void;
  onCheckIn: (bookingId: string) => Promise<void>;
  onUndoCheckIn: (bookingId: string) => Promise<void>;
  onAdminCancelRefund: (booking: BookingRecord) => Promise<void>;
  onIssueRefund: (booking: BookingRecord) => Promise<void>;
  onDeleteBooking: (booking: BookingRecord) => Promise<void>;
  onBulkClearCancelled: (bookings: BookingRecord[]) => Promise<void>;
  onLookupBookingByCode?: (bookingCode: string, eventId?: string) => Promise<BookingRecord | null>;
  onToggleQueryStatus: (queryId: string, nextStatus: 'open' | 'resolved') => Promise<void>;
  onReplyQuery: (queryId: string, replyMessage: string) => Promise<void>;
  onDeleteQuery: (queryId: string) => Promise<void>;
  onBulkClearResolvedQueries: (queries: QueryRecord[]) => Promise<void>;
  onPreviewEvent: (event: EventRecord) => void;
}

export function OrganizerConsoleView({
  user,
  authReady,
  signingIn,
  isStaff = false,
  events,
  bookings,
  queries,
  loading,
  programAlreadySeeded,
  seeding,
  initialOpenScanner = false,
  onScannerOpened,
  onSignIn,
  onSeedSampleProgram,
  onSaveEvent,
  onUpdateEventStatus,
  onFetchEventTiers,
  onDeleteEvent,
  onDuplicateEvent,
  onRefresh,
  onCheckIn,
  onUndoCheckIn,
  onAdminCancelRefund,
  onIssueRefund,
  onDeleteBooking,
  onBulkClearCancelled,
  onLookupBookingByCode,
  onToggleQueryStatus,
  onReplyQuery,
  onDeleteQuery,
  onBulkClearResolvedQueries,
  onPreviewEvent,
}: OrganizerConsoleViewProps) {
  const [tab, setTab] = useState<ConsoleTab>('overview');
  const [editorOpen, setEditorOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    if (initialOpenScanner && user) {
      setTab('guests');
      setScannerOpen(true);
      onScannerOpened?.();
    }
  }, [initialOpenScanner, user, onScannerOpened]);
  const [editingEvent, setEditingEvent] = useState<EventRecord | null>(null);
  const [editingTiers, setEditingTiers] = useState<TicketTier[]>([]);
  const [guestSearch, setGuestSearch] = useState('');
  const [eventSearch, setEventSearch] = useState('');
  const [guestEventFilter, setGuestEventFilter] = useState('all');
  const [checkInInput, setCheckInInput] = useState('');
  const [checkInMsg, setCheckInMsg] = useState('');
  const [eventsError, setEventsError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmCancelBookingId, setConfirmCancelBookingId] = useState<string | null>(null);
  const [confirmDeleteBookingId, setConfirmDeleteBookingId] = useState<string | null>(null);
  const [confirmDeleteQueryId, setConfirmDeleteQueryId] = useState<string | null>(null);
  const [confirmClearCancelled, setConfirmClearCancelled] = useState(false);
  const [confirmClearResolved, setConfirmClearResolved] = useState(false);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  const [busyBulk, setBusyBulk] = useState(false);
  const [queryFilter, setQueryFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [replyingQueryId, setReplyingQueryId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [busyQueryId, setBusyQueryId] = useState<string | null>(null);

  const metrics = useMemo(() => computeOrganizerMetrics(events, bookings), [events, bookings]);
  const openQueriesCount = useMemo(() => queries.filter((q) => q.status === 'open').length, [queries]);
  const resolvedQueriesCount = useMemo(() => queries.filter((q) => q.status === 'resolved').length, [queries]);

  const filteredQueries = useMemo(() => {
    if (queryFilter === 'all') return queries;
    return queries.filter((q) => q.status === queryFilter);
  }, [queries, queryFilter]);

  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    if (!q) return events;
    return events.filter((ev) =>
      `${ev.title} ${ev.venue} ${ev.city} ${ev.category} ${ev.status} ${formatCategoryLabel(ev.category)}`
        .toLowerCase()
        .includes(q)
    );
  }, [events, eventSearch]);

  const filteredGuests = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      if (guestEventFilter !== 'all' && b.eventId !== guestEventFilter) return false;
      if (!q) return true;
      return `${b.bookingCode} ${b.attendeeName} ${b.attendeeEmail} ${b.tierName} ${b.eventTitle} ${b.refundStatus ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [bookings, guestEventFilter, guestSearch]);
  const filteredCancelledBookings = useMemo(
    () => filteredGuests.filter((b) => b.status === 'cancelled'),
    [filteredGuests]
  );

  const handleOpenCreate = () => {
    setEditingEvent(null);
    setEditingTiers([]);
    setEditorOpen(true);
  };

  const handleOpenEdit = async (event: EventRecord) => {
    setEventsError('');
    try {
      const tiers = await onFetchEventTiers(event.id);
      setEditingEvent(event);
      setEditingTiers(tiers);
      setEditorOpen(true);
    } catch (err) {
      setEventsError(parseFriendlyError(err, 'Unable to load pass tiers for editing.'));
    }
  };

  const handleQuickCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const { bookingCode: code, eventId: qrEventId } = parseQrPassPayload(checkInInput);
    if (!code) return;
    let match = bookings.find((b) => b.bookingCode.toUpperCase() === code) ?? null;
    if (!match && onLookupBookingByCode) {
      try {
        match = await onLookupBookingByCode(code);
      } catch (err) {
        setCheckInMsg(parseFriendlyError(err, 'Could not verify pass online.'));
        return;
      }
    }
    if (!match) {
      setCheckInMsg(`No pass found with code ${code}.`);
      return;
    }
    if (qrEventId && qrEventId !== match.eventId) {
      setCheckInMsg(`QR event mismatch for ${match.bookingCode} (${match.eventTitle}).`);
      return;
    }
    if (match.status === 'checked_in') {
      setCheckInMsg(`${match.bookingCode} is already checked in.`);
      return;
    }
    if (match.status === 'cancelled') {
      setCheckInMsg(`${match.bookingCode} was cancelled (${formatRefundLabel(match)}) and cannot be admitted.`);
      return;
    }
    setBusyBookingId(match.id);
    try {
      await onCheckIn(match.id);
      setCheckInMsg(`Checked in ${match.attendeeName} (${match.quantity} pass${match.quantity > 1 ? 'es' : ''}).`);
      setCheckInInput('');
    } catch (err) {
      setCheckInMsg(parseFriendlyError(err, `Failed to check in ${match.bookingCode}.`));
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleExportCsv = () => {
    const csv = buildGuestCsv(filteredGuests);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jashnika-events-guests-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!authReady) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-16">
        <div className="h-64 bg-[#281035] animate-pulse border border-[#F6F1F8]/10" />
      </div>
    );
  }

  if (!user) {
    return (
      <section className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 md:py-28">
        <div className="max-w-xl mx-auto border border-[#F6F1F8]/12 bg-[#281035] p-8 md:p-12 text-center jashnika-reveal">
          <LayoutDashboard className="w-8 h-8 text-[#F3BF48] mx-auto mb-5" aria-hidden="true" />
          <p className="font-mono text-xs text-[#F3BF48] tracking-[0.16em] uppercase mb-3">
            {BRAND_NAME} · Organizer Desk
          </p>
          <h1 className="font-display text-3xl md:text-4xl text-[#F6F1F8] mb-3">
            Sign in to open the Organizer Console
          </h1>
          <p className="text-sm text-[#B8A9C7] leading-relaxed mb-8">
            Publish {DEFAULT_CITY} events, scan guest QR passes live, cancel bookings &amp; issue
            refunds, and manage customer inquiries. Organizer: {DEFAULT_ORGANIZER_NAME}.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="jashnika-btn-gold bg-[#F3BF48] text-[#14091E] px-7 py-3 text-sm font-semibold hover:bg-[#F8D477] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {signingIn ? 'Signing In…' : 'Sign In with Google'}
          </button>
        </div>
      </section>
    );
  }

  const navItems: { id: ConsoleTab; label: string; icon: typeof LayoutDashboard; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'events', label: 'Events', icon: CalendarRange },
    { id: 'guests', label: 'Guest List', icon: Users },
    { id: 'queries', label: 'Queries', icon: MessageSquareText, badge: openQueriesCount },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-8 md:py-12">
      <div className="flex flex-col lg:flex-row gap-8 lg:gap-10">
        {/* Sidebar Navigation */}
        <aside className="lg:w-60 shrink-0">
          <div className="pb-5 mb-5 border-b border-[#F6F1F8]/10">
            <p className="font-mono text-xs text-[#F3BF48] tracking-[0.14em] uppercase mb-1">
              Organizer Console
            </p>
            <p className="text-sm text-[#F6F1F8] font-medium truncate">
              {user.displayName || user.email || DEFAULT_ORGANIZER_NAME}
            </p>
            <p className="text-xs text-[#9582AA] truncate">{user.email}</p>
          </div>

          <nav aria-label="Organizer sections" className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm whitespace-nowrap transition-colors text-left cursor-pointer ${
                    active
                      ? 'bg-[#311542] text-[#F3BF48] border border-[#F3BF48]/40'
                      : 'text-[#B8A9C7] border border-transparent hover:text-[#F6F1F8] hover:bg-[#281035]'
                  }`}
                >
                  <span className="inline-flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {item.label}
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="font-mono text-[11px] bg-[#F3BF48] text-[#14091E] px-1.5 py-0.5 leading-none font-semibold">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-6 pt-6 border-t border-[#F6F1F8]/10 space-y-2.5">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 border border-[#F3BF48]/60 text-[#F3BF48] px-4 py-2.5 text-xs font-semibold hover:bg-[#F3BF48] hover:text-[#14091E] transition-colors whitespace-nowrap cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
              Scan QR Pass
            </button>

            <button
              type="button"
              onClick={handleOpenCreate}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#F3BF48] text-[#14091E] px-4 py-2.5 text-xs font-semibold hover:bg-[#F8D477] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New Event
            </button>

            {(!programAlreadySeeded || events.length === 0) && (
              <button
                type="button"
                onClick={onSeedSampleProgram}
                disabled={seeding || !isStaff}
                title={!isStaff ? 'Requires staff claims to write meta seed and featured events' : undefined}
                className="w-full inline-flex items-center justify-center gap-2 border border-[#F6F1F8]/20 text-[#F6F1F8] px-4 py-2.5 text-xs font-medium hover:border-[#F3BF48] hover:text-[#F3BF48] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                {seeding ? 'Publishing…' : isStaff ? 'Load Jashnika Demo Events' : 'Demo Seed (Staff Only)'}
              </button>
            )}
          </div>
        </aside>

        {/* Main Console Workspace */}
        <div className="flex-1 min-w-0 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#F6F1F8]/10">
            <div>
              <p className="text-xs text-[#B8A9C7] mb-1">
                {BRAND_NAME} / <span className="text-[#F6F1F8] capitalize">{tab}</span>
              </p>
              <h1 className="font-display text-3xl md:text-4xl font-medium text-[#F6F1F8]">
                {tab === 'overview'
                  ? 'Box Office Overview'
                  : tab === 'events'
                    ? 'Manage Events'
                    : tab === 'guests'
                      ? 'Guest List, QR Check-In & Refunds'
                      : 'Customer Queries & Inquiries'}
              </h1>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              {onRefresh && (
                <button
                  type="button"
                  onClick={onRefresh}
                  aria-label="Refresh organizer data"
                  className="inline-flex items-center gap-2 border border-[#F6F1F8]/20 px-3.5 py-2 text-xs font-medium text-[#F6F1F8] hover:border-[#F3BF48] hover:text-[#F3BF48] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  Refresh
                </button>
              )}
              {tab === 'guests' && (
                <>
                  <button
                    type="button"
                    onClick={() => setScannerOpen(true)}
                    className="inline-flex items-center gap-2 bg-[#F3BF48] text-[#14091E] px-4 py-2 text-xs font-semibold hover:bg-[#F8D477] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                    Scan QR
                  </button>
                  {filteredGuests.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="inline-flex items-center gap-2 border border-[#F6F1F8]/20 px-4 py-2 text-xs font-medium text-[#F6F1F8] hover:border-[#F3BF48] hover:text-[#F3BF48] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      Export CSV
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-28 bg-[#281035] border border-[#F6F1F8]/5 animate-pulse" />
              ))}
            </div>
          ) : tab === 'overview' ? (
            <div key="tab-overview" className="space-y-8 jashnika-tab-swipe">
              {/* Flat KPI Grid with Refund Metrics */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-[#281035] border border-[#F6F1F8]/10 p-5">
                  <p className="text-xs text-[#B8A9C7] mb-2">Gross Bookings</p>
                  <p className="font-mono text-2xl text-[#F6F1F8] tabular-nums">
                    {formatINR(metrics.grossRevenue)}
                  </p>
                  <p className="text-xs text-[#9582AA] mt-1">Incl. 4% fee &amp; 18% GST · excl. cancelled</p>
                </div>
                <div className="bg-[#281035] border border-[#F6F1F8]/10 p-5">
                  <p className="text-xs text-[#B8A9C7] mb-2">Passes Sold</p>
                  <p className="font-mono text-2xl text-[#F6F1F8] tabular-nums">
                    {metrics.ticketsSold}
                    <span className="text-sm text-[#9582AA]"> / {metrics.totalCapacity}</span>
                  </p>
                  <p className="text-xs text-[#F3BF48] font-mono tabular-nums mt-1">
                    {metrics.sellThroughPct}% sell-through
                  </p>
                </div>
                <div className="bg-[#281035] border border-[#F6F1F8]/10 p-5">
                  <p className="text-xs text-[#B8A9C7] mb-2">Checked In</p>
                  <p className="font-mono text-2xl text-[#5CD69C] tabular-nums">
                    {metrics.checkedInCount}
                  </p>
                  <p className="text-xs text-[#9582AA] mt-1">Redeemed gate passes</p>
                </div>
                <div className="bg-[#281035] border border-[#F6F1F8]/10 p-5">
                  <p className="text-xs text-[#B8A9C7] mb-2">Pending Refunds</p>
                  <p className="font-mono text-2xl text-[#F3BF48] tabular-nums">
                    {formatINR(metrics.pendingRefunds)}
                  </p>
                  <p className="text-xs text-[#9582AA] mt-1">Requested by guests</p>
                </div>
                <div className="bg-[#281035] border border-[#F6F1F8]/10 p-5">
                  <p className="text-xs text-[#B8A9C7] mb-2">Total Refunded</p>
                  <p className="font-mono text-2xl text-[#FF6B8B] tabular-nums">
                    {formatINR(metrics.totalRefunded)}
                  </p>
                  <p className="text-xs text-[#9582AA] mt-1">{metrics.cancelledCount} cancelled orders</p>
                </div>
                <div className="bg-[#281035] border border-[#F6F1F8]/10 p-5">
                  <p className="text-xs text-[#B8A9C7] mb-2">Open Queries</p>
                  <p className="font-mono text-2xl text-[#F6F1F8] tabular-nums">
                    {openQueriesCount}
                  </p>
                  <p className="text-xs text-[#9582AA] mt-1">{queries.length} total inquiries</p>
                </div>
              </div>

              {events.length === 0 ? (
                <div className="border border-[#F6F1F8]/10 bg-[#281035] p-10 text-center">
                  <h2 className="font-display text-2xl text-[#F6F1F8] mb-2">
                    Your Jaipur lineup is ready to publish
                  </h2>
                  <p className="text-sm text-[#B8A9C7] max-w-md mx-auto mb-6">
                    Load the starter Jashnika Events catalog (with Kite Festival 2027 marked TBA
                    until date, venue, and pricing are confirmed) directly into Cloud Firestore.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={onSeedSampleProgram}
                      disabled={seeding || !isStaff}
                      title={!isStaff ? 'Requires staff claims to write meta seed and featured events' : undefined}
                      className="bg-[#F3BF48] text-[#14091E] px-6 py-2.5 text-xs font-semibold hover:bg-[#F8D477] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      {seeding ? 'Publishing…' : isStaff ? 'Load Jashnika Demo Events' : 'Demo Seed (Staff Only)'}
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenCreate}
                      className="border border-[#F6F1F8]/20 text-[#F6F1F8] px-6 py-2.5 text-xs font-medium hover:border-[#F3BF48] hover:text-[#F3BF48] transition-colors cursor-pointer"
                    >
                      Create Custom Event
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <h2 className="font-display text-2xl text-[#F6F1F8] mb-4">
                    Performance by Event
                  </h2>
                  <div className="overflow-x-auto border border-[#F6F1F8]/10">
                    <table className="w-full text-sm text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#F6F1F8]/10 bg-[#281035] text-xs text-[#B8A9C7]">
                          <th className="py-3 px-4 font-medium">Event</th>
                          <th className="py-3 px-4 font-medium">Date</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                          <th className="py-3 px-4 font-medium text-right">Sold</th>
                          <th className="py-3 px-4 font-medium text-right">Pass Price</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F6F1F8]/10">
                        {events.map((ev) => (
                          <tr key={ev.id} className="hover:bg-[#281035]/70 transition-colors">
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() => onPreviewEvent(ev)}
                                className="text-[#F6F1F8] hover:text-[#F3BF48] font-medium text-left cursor-pointer"
                              >
                                {ev.title}
                              </button>
                              <p className="text-xs text-[#9582AA]">{ev.city} · {ev.venue}</p>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-[#B8A9C7] tabular-nums whitespace-nowrap">
                              {formatEventDisplayShortDate(ev)}
                            </td>
                            <td className="py-3 px-4 text-xs capitalize">
                              <span
                                className={
                                  ev.status === 'published'
                                    ? 'text-[#5CD69C]'
                                    : ev.status === 'draft'
                                      ? 'text-[#F3BF48]'
                                      : 'text-[#B8A9C7]'
                                }
                              >
                                {ev.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-right tabular-nums whitespace-nowrap">
                              {ev.totalSold} / {ev.totalCapacity}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-right tabular-nums whitespace-nowrap">
                              {formatEventDisplayPrice(ev)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : tab === 'events' ? (
            <div key="tab-events" className="space-y-4 jashnika-tab-swipe">
              {eventsError && (
                <div
                  role="alert"
                  className="text-xs text-[#FF6B8B] bg-[#FF6B8B]/10 border border-[#FF6B8B]/30 px-4 py-3"
                >
                  {eventsError}
                </div>
              )}
              {events.length > 0 && (
                <div className="relative max-w-md">
                  <Search
                    className="w-3.5 h-3.5 text-[#9582AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={eventSearch}
                    onChange={(e) => setEventSearch(e.target.value)}
                    placeholder="Search events by title, venue, category, or status"
                    aria-label="Search organizer events"
                    className="w-full bg-[#281035] border border-[#F6F1F8]/15 pl-9 pr-3 py-2 text-xs text-[#F6F1F8] placeholder:text-[#9582AA] focus:border-[#F3BF48]"
                  />
                </div>
              )}
              {events.length === 0 ? (
                <div className="border border-[#F6F1F8]/10 bg-[#281035] p-10 text-center">
                  <p className="text-sm text-[#B8A9C7] mb-4">No events created under your account yet.</p>
                  <button
                    type="button"
                    onClick={handleOpenCreate}
                    className="bg-[#F3BF48] text-[#14091E] px-6 py-2.5 text-xs font-semibold hover:bg-[#F8D477] cursor-pointer"
                  >
                    Create First Event
                  </button>
                </div>
              ) : filteredEvents.length === 0 ? (
                <div className="border border-[#F6F1F8]/10 bg-[#281035] p-10 text-center text-sm text-[#B8A9C7]">
                  No events match "{eventSearch}".
                </div>
              ) : (
                <div className="divide-y divide-[#F6F1F8]/10 border border-[#F6F1F8]/10">
                  {filteredEvents.map((ev) => {
                    const relatedCount = bookings.filter((b) => b.eventId === ev.id).length;
                    return (
                      <div
                        key={ev.id}
                        className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#281035]/70 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs text-[#B8A9C7] mb-1">
                            <span className="text-[#F3BF48]">{formatCategoryLabel(ev.category)}</span>
                            <span aria-hidden="true"> · </span>
                            <span className="capitalize">{ev.status}</span>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">{formatShortDate(ev.startAt)}</span>
                          </p>
                          <h3 className="font-display text-2xl text-[#F6F1F8] truncate">{ev.title}</h3>
                          <p className="text-xs text-[#9582AA] mt-1">
                            {ev.venue}, {ev.city} · {ev.totalSold} / {ev.totalCapacity} passes sold
                            {relatedCount > 0 ? ` · ${relatedCount} booking record${relatedCount === 1 ? '' : 's'}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          <select
                            aria-label={`Change status for ${ev.title}`}
                            value={ev.status}
                            onChange={(e) => void onUpdateEventStatus(ev, e.target.value as EventStatus)}
                            className="bg-[#14091E] border border-[#F6F1F8]/20 px-2.5 py-2 text-xs text-[#F6F1F8] focus:border-[#F3BF48] cursor-pointer"
                          >
                            <option value="published">Published</option>
                            <option value="draft">Draft</option>
                            <option value="archived">Archived</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => onPreviewEvent(ev)}
                            className="inline-flex items-center gap-1.5 border border-[#F6F1F8]/20 px-3 py-2 text-xs text-[#F6F1F8] hover:border-[#F3BF48] hover:text-[#F3BF48] transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(ev)}
                            className="inline-flex items-center gap-1.5 border border-[#F6F1F8]/20 px-3 py-2 text-xs text-[#F6F1F8] hover:border-[#F3BF48] hover:text-[#F3BF48] transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          {onDuplicateEvent && (
                            <button
                              type="button"
                              onClick={() => void onDuplicateEvent(ev)}
                              aria-label={`Duplicate ${ev.title}`}
                              title="Duplicate event as draft"
                              className="inline-flex items-center gap-1.5 border border-[#F6F1F8]/20 px-3 py-2 text-xs text-[#F6F1F8] hover:border-[#F3BF48] hover:text-[#F3BF48] transition-colors cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              Copy
                            </button>
                          )}
                          {confirmDeleteId === ev.id ? (
                            <div className="flex items-center gap-2 bg-[#3A1230] border border-[#FF6B8B]/40 px-2.5 py-1.5">
                              <span className="text-[11px] text-[#FFB3C4] whitespace-nowrap">
                                {relatedCount > 0 ? `Delete + ${relatedCount} cancelled?` : 'Delete event?'}
                              </span>
                              <button
                                type="button"
                                disabled={busyEventId === ev.id}
                                onClick={async () => {
                                  setBusyEventId(ev.id);
                                  try {
                                    await onDeleteEvent(ev);
                                    setConfirmDeleteId(null);
                                  } catch {
                                    setConfirmDeleteId(null);
                                  } finally {
                                    setBusyEventId(null);
                                  }
                                }}
                                className="bg-[#FF6B8B] text-[#14091E] px-2.5 py-1 text-xs font-semibold cursor-pointer disabled:opacity-50"
                              >
                                Yes
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-xs text-[#B8A9C7] hover:text-[#F6F1F8] cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={ev.totalSold > 0}
                              title={ev.totalSold > 0 ? 'Archive events with sold passes instead of deleting' : 'Delete unused event'}
                              onClick={() => setConfirmDeleteId(ev.id)}
                              aria-label={`Delete ${ev.title}`}
                              className="inline-flex items-center gap-1.5 border border-[#FF6B8B]/35 px-3 py-2 text-xs text-[#FF6B8B] hover:bg-[#FF6B8B] hover:text-[#14091E] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : tab === 'guests' ? (
            <div key="tab-guests" className="space-y-6 jashnika-tab-swipe">
              {/* Rapid Pass Check-In Bar */}
              <form
                onSubmit={handleQuickCheckIn}
                className="flex flex-col sm:flex-row gap-3 p-4 bg-[#281035] border border-[#F6F1F8]/10"
              >
                <input
                  type="text"
                  value={checkInInput}
                  onChange={(e) => setCheckInInput(e.target.value)}
                  placeholder="Enter pass code (e.g. JSK-4F9K-2B7M) or scan QR"
                  aria-label="Booking pass code for check-in"
                  className="flex-1 bg-[#14091E] border border-[#F6F1F8]/15 px-3.5 py-2 text-sm font-mono uppercase text-[#F6F1F8] placeholder:text-[#9582AA] focus:border-[#F3BF48]"
                />
                <button
                  type="submit"
                  className="bg-[#F3BF48] text-[#14091E] px-5 py-2 text-xs font-semibold hover:bg-[#F8D477] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Check In Guest
                </button>
              </form>
              {checkInMsg && (
                <p role="status" className="text-xs text-[#F3BF48] font-mono">
                  {checkInMsg}
                </p>
              )}

              {/* Search, Event Filter & Bulk Clear */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search
                    className="w-3.5 h-3.5 text-[#9582AA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={guestSearch}
                    onChange={(e) => setGuestSearch(e.target.value)}
                    placeholder="Filter guests by name, email, code, or refund status"
                    aria-label="Filter guests"
                    className="w-full bg-[#281035] border border-[#F6F1F8]/15 pl-9 pr-3 py-2 text-xs text-[#F6F1F8] placeholder:text-[#9582AA] focus:border-[#F3BF48]"
                  />
                </div>
                <select
                  value={guestEventFilter}
                  onChange={(e) => setGuestEventFilter(e.target.value)}
                  aria-label="Filter guests by event"
                  className="bg-[#281035] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8] focus:border-[#F3BF48]"
                >
                  <option value="all">All Events</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
                {filteredCancelledBookings.length > 0 && (
                  confirmClearCancelled ? (
                    <div className="inline-flex items-center gap-2 bg-[#3A1230] border border-[#FF6B8B]/40 px-3 py-1.5">
                      <span className="text-[11px] text-[#FFB3C4] whitespace-nowrap">
                        Delete {filteredCancelledBookings.length} cancelled?
                      </span>
                      <button
                        type="button"
                        disabled={busyBulk}
                        onClick={async () => {
                          setBusyBulk(true);
                          try {
                            await onBulkClearCancelled(filteredCancelledBookings);
                            setConfirmClearCancelled(false);
                          } catch {
                            setConfirmClearCancelled(false);
                          } finally {
                            setBusyBulk(false);
                          }
                        }}
                        className="bg-[#FF6B8B] text-[#14091E] px-2.5 py-1 text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearCancelled(false)}
                        className="text-xs text-[#B8A9C7] hover:text-[#F6F1F8] cursor-pointer"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busyBulk}
                      onClick={() => setConfirmClearCancelled(true)}
                      className="inline-flex items-center justify-center gap-1.5 border border-[#FF6B8B]/45 text-[#FF6B8B] px-3.5 py-2 text-xs font-medium hover:bg-[#FF6B8B] hover:text-[#14091E] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Clear Cancelled ({filteredCancelledBookings.length})
                    </button>
                  )
                )}
              </div>

              {filteredGuests.length === 0 ? (
                <div className="border border-[#F6F1F8]/10 bg-[#281035] p-10 text-center text-sm text-[#B8A9C7]">
                  No reservations recorded yet for the selected filter.
                </div>
              ) : (
                <div className="overflow-x-auto border border-[#F6F1F8]/10">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#F6F1F8]/10 bg-[#281035] text-xs text-[#B8A9C7]">
                        <th className="py-3 px-4 font-medium">Code</th>
                        <th className="py-3 px-4 font-medium">Guest</th>
                        <th className="py-3 px-4 font-medium">Event / Tier</th>
                        <th className="py-3 px-4 font-medium text-right">Total</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F6F1F8]/10">
                      {filteredGuests.map((b) => (
                        <tr key={b.id} className="hover:bg-[#281035]/70 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs text-[#F6F1F8] whitespace-nowrap">
                            {b.bookingCode}
                          </td>
                          <td className="py-3 px-4 min-w-[160px]">
                            <p className="text-xs font-medium text-[#F6F1F8]">{b.attendeeName}</p>
                            <p className="text-[11px] text-[#9582AA]">{b.attendeeEmail}</p>
                          </td>
                          <td className="py-3 px-4 min-w-[180px]">
                            <p className="text-xs text-[#F6F1F8] truncate max-w-[220px]">{b.eventTitle}</p>
                            <p className="text-[11px] text-[#B8A9C7]">
                              {b.tierName} · {b.quantity} pass{b.quantity > 1 ? 'es' : ''}
                            </p>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-right tabular-nums whitespace-nowrap">
                            {formatINR(b.totalAmount)}
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            <span
                              className={
                                b.status === 'checked_in'
                                  ? 'text-[#5CD69C]'
                                  : b.status === 'cancelled'
                                    ? b.refundStatus === 'refunded'
                                      ? 'text-[#5CD69C]'
                                      : b.refundStatus === 'requested'
                                        ? 'text-[#F3BF48]'
                                        : 'text-[#FF6B8B]'
                                    : 'text-[#F3BF48]'
                              }
                            >
                              {b.status === 'checked_in'
                                ? 'Checked In'
                                : b.status === 'cancelled'
                                  ? formatRefundLabel(b)
                                  : 'Confirmed'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                              {b.status === 'confirmed' && (
                                confirmCancelBookingId === b.id ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busyBookingId === b.id}
                                      onClick={async () => {
                                        setBusyBookingId(b.id);
                                        try {
                                          await onAdminCancelRefund(b);
                                          setConfirmCancelBookingId(null);
                                        } catch {
                                          setConfirmCancelBookingId(null);
                                        } finally {
                                          setBusyBookingId(null);
                                        }
                                      }}
                                      className="bg-[#FF6B8B] text-[#14091E] px-2.5 py-1 text-xs font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                      Confirm Refund
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmCancelBookingId(null)}
                                      className="text-xs text-[#B8A9C7] hover:text-[#F6F1F8] cursor-pointer px-1"
                                    >
                                      No
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busyBookingId === b.id}
                                      onClick={async () => {
                                        setBusyBookingId(b.id);
                                        try {
                                          await onCheckIn(b.id);
                                        } catch {
                                          // Error already surfaced via toast
                                        } finally {
                                          setBusyBookingId(null);
                                        }
                                      }}
                                      className="inline-flex items-center gap-1 border border-[#F3BF48]/60 text-[#F3BF48] px-2.5 py-1 text-xs hover:bg-[#F3BF48] hover:text-[#14091E] disabled:opacity-50 transition-colors cursor-pointer"
                                    >
                                      <Check className="w-3 h-3" aria-hidden="true" />
                                      Check In
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmCancelBookingId(b.id)}
                                      className="inline-flex items-center gap-1 border border-[#FF6B8B]/50 text-[#FF6B8B] px-2.5 py-1 text-xs hover:bg-[#FF6B8B] hover:text-[#14091E] transition-colors cursor-pointer"
                                    >
                                      <RefreshCcw className="w-3 h-3" aria-hidden="true" />
                                      Cancel &amp; Refund
                                    </button>
                                  </>
                                )
                              )}

                              {b.status === 'checked_in' && (
                                <button
                                  type="button"
                                  disabled={busyBookingId === b.id}
                                  onClick={async () => {
                                    setBusyBookingId(b.id);
                                    try {
                                      await onUndoCheckIn(b.id);
                                    } catch {
                                      // Error already surfaced via toast
                                    } finally {
                                      setBusyBookingId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 border border-[#F3BF48]/50 text-[#F3BF48] px-2.5 py-1 text-xs hover:bg-[#F3BF48] hover:text-[#14091E] disabled:opacity-50 transition-colors cursor-pointer"
                                >
                                  <Undo2 className="w-3 h-3" aria-hidden="true" />
                                  Undo Check-In
                                </button>
                              )}

                              {b.status === 'cancelled' && b.refundStatus === 'requested' && (
                                <button
                                  type="button"
                                  disabled={busyBookingId === b.id}
                                  onClick={async () => {
                                    setBusyBookingId(b.id);
                                    try {
                                      await onIssueRefund(b);
                                    } catch {
                                      // Error already surfaced via toast
                                    } finally {
                                      setBusyBookingId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 border border-[#5CD69C]/60 text-[#5CD69C] px-2.5 py-1 text-xs hover:bg-[#5CD69C] hover:text-[#14091E] disabled:opacity-50 transition-colors cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                  Issue Refund
                                </button>
                              )}

                              {b.status !== 'checked_in' && (
                                confirmDeleteBookingId === b.id ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busyBookingId === b.id}
                                      onClick={async () => {
                                        setBusyBookingId(b.id);
                                        try {
                                          await onDeleteBooking(b);
                                          setConfirmDeleteBookingId(null);
                                        } catch {
                                          setConfirmDeleteBookingId(null);
                                        } finally {
                                          setBusyBookingId(null);
                                        }
                                      }}
                                      className="bg-[#FF6B8B] text-[#14091E] px-2 py-1 text-xs font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteBookingId(null)}
                                      className="text-xs text-[#B8A9C7] hover:text-[#F6F1F8] cursor-pointer px-1"
                                    >
                                      No
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteBookingId(b.id)}
                                    aria-label={`Delete booking ${b.bookingCode}`}
                                    title="Delete booking record"
                                    className="inline-flex items-center justify-center border border-[#F6F1F8]/15 text-[#B8A9C7] hover:border-[#FF6B8B] hover:text-[#FF6B8B] p-1.5 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                )
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : !isStaff ? (
            <div key="tab-queries-restricted" className="border border-[#F3BF48]/35 bg-[#281035] p-10 text-center space-y-2 jashnika-tab-swipe">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#F3BF48]">
                Staff Access Required
              </p>
              <h2 className="font-display text-2xl text-[#F6F1F8]">
                Customer inquiries are protected
              </h2>
              <p className="text-sm text-[#B8A9C7] max-w-md mx-auto leading-relaxed">
                To protect guest PII, reading and managing inquiries in Firestore requires a verified
                account with a staff role claim (owner, admin, support, or staff).
              </p>
            </div>
          ) : (
            <div key="tab-queries" className="space-y-4 jashnika-tab-swipe">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center bg-[#281035] border border-[#F6F1F8]/10 p-1">
                  {(['all', 'open', 'resolved'] as const).map((statusKey) => (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setQueryFilter(statusKey)}
                      className={`px-3 py-1.5 text-xs capitalize transition-colors cursor-pointer ${
                        queryFilter === statusKey
                          ? 'bg-[#F3BF48] text-[#14091E] font-semibold'
                          : 'text-[#B8A9C7] hover:text-[#F6F1F8]'
                      }`}
                    >
                      {statusKey}{' '}
                      ({statusKey === 'all' ? queries.length : statusKey === 'open' ? openQueriesCount : resolvedQueriesCount})
                    </button>
                  ))}
                </div>

                {resolvedQueriesCount > 0 && (
                  confirmClearResolved ? (
                    <div className="inline-flex items-center gap-2 bg-[#3A1230] border border-[#FF6B8B]/40 px-3 py-1.5">
                      <span className="text-[11px] text-[#FFB3C4] whitespace-nowrap">
                        Delete {resolvedQueriesCount} resolved?
                      </span>
                      <button
                        type="button"
                        disabled={busyBulk}
                        onClick={async () => {
                          setBusyBulk(true);
                          try {
                            await onBulkClearResolvedQueries(queries);
                            setConfirmClearResolved(false);
                          } catch {
                            setConfirmClearResolved(false);
                          } finally {
                            setBusyBulk(false);
                          }
                        }}
                        className="bg-[#FF6B8B] text-[#14091E] px-2.5 py-1 text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearResolved(false)}
                        className="text-xs text-[#B8A9C7] hover:text-[#F6F1F8] cursor-pointer"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busyBulk}
                      onClick={() => setConfirmClearResolved(true)}
                      className="inline-flex items-center gap-1.5 border border-[#FF6B8B]/45 text-[#FF6B8B] px-3.5 py-2 text-xs font-medium hover:bg-[#FF6B8B] hover:text-[#14091E] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Clear Resolved ({resolvedQueriesCount})
                    </button>
                  )
                )}
              </div>

              {filteredQueries.length === 0 ? (
                <div className="border border-[#F6F1F8]/10 bg-[#281035] p-10 text-center text-sm text-[#B8A9C7]">
                  No {queryFilter === 'all' ? '' : queryFilter} customer queries found.
                </div>
              ) : (
                <div className="divide-y divide-[#F6F1F8]/10 border border-[#F6F1F8]/10">
                  {filteredQueries.map((q) => {
                    const waPhone = formatWhatsAppPhone(q.phone);
                    const isReplying = replyingQueryId === q.id;
                    const mailSubject = encodeURIComponent(`Reply from ${BRAND_NAME}: ${q.eventType}`);
                    const mailBody = encodeURIComponent(q.replyMessage || replyDraft || `Hi ${q.name},\n\nThank you for contacting ${BRAND_NAME}, ${DEFAULT_CITY}.`);
                    const waText = encodeURIComponent(q.replyMessage || replyDraft || `Hello ${q.name}, thank you for contacting ${BRAND_NAME} regarding ${q.eventType}.`);

                    return (
                      <article
                        key={q.id}
                        className="p-5 space-y-4 hover:bg-[#281035]/70 transition-colors"
                      >
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span
                                className={`font-mono uppercase ${
                                  q.status === 'resolved' ? 'text-[#5CD69C]' : 'text-[#F3BF48]'
                                }`}
                              >
                                {q.status}
                              </span>
                              <span aria-hidden="true" className="text-[#9582AA]">·</span>
                              <span className="text-[#E3D9EC]">{q.eventType}</span>
                            </div>
                            <h3 className="font-display text-2xl text-[#F6F1F8]">{q.name}</h3>
                            <p className="text-xs text-[#B8A9C7]">
                              {q.phone} · {q.email}
                            </p>
                            <p className="text-sm text-[#E3D9EC] leading-relaxed pt-1 max-w-2xl">
                              {q.message}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (isReplying) {
                                  setReplyingQueryId(null);
                                  setReplyDraft('');
                                } else {
                                  setReplyingQueryId(q.id);
                                  setReplyDraft(q.replyMessage ?? '');
                                }
                              }}
                              className="inline-flex items-center gap-1.5 border border-[#F3BF48]/60 text-[#F3BF48] px-3 py-2 text-xs font-medium hover:bg-[#F3BF48] hover:text-[#14091E] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Send className="w-3.5 h-3.5" aria-hidden="true" />
                              {q.replyMessage ? 'Edit Reply' : 'Reply'}
                            </button>
                            <button
                              type="button"
                              disabled={busyQueryId === q.id}
                              onClick={async () => {
                                setBusyQueryId(q.id);
                                try {
                                  await onToggleQueryStatus(q.id, q.status === 'open' ? 'resolved' : 'open');
                                } catch {
                                  // Error already surfaced via toast
                                } finally {
                                  setBusyQueryId(null);
                                }
                              }}
                              className={`px-3 py-2 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                                q.status === 'open'
                                  ? 'border-[#5CD69C]/60 text-[#5CD69C] hover:bg-[#5CD69C] hover:text-[#14091E]'
                                  : 'border-[#F6F1F8]/20 text-[#B8A9C7] hover:text-[#F6F1F8]'
                              }`}
                            >
                              {q.status === 'open' ? 'Mark Resolved' : 'Reopen'}
                            </button>
                            {confirmDeleteQueryId === q.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyQueryId === q.id}
                                  onClick={async () => {
                                    setBusyQueryId(q.id);
                                    try {
                                      await onDeleteQuery(q.id);
                                      setConfirmDeleteQueryId(null);
                                    } catch {
                                      setConfirmDeleteQueryId(null);
                                    } finally {
                                      setBusyQueryId(null);
                                    }
                                  }}
                                  className="bg-[#FF6B8B] text-[#14091E] px-2.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteQueryId(null)}
                                  className="text-xs text-[#B8A9C7] hover:text-[#F6F1F8] cursor-pointer px-1"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteQueryId(q.id)}
                                aria-label={`Delete query from ${q.name}`}
                                className="inline-flex items-center gap-1 border border-[#FF6B8B]/35 text-[#FF6B8B] p-2 hover:bg-[#FF6B8B] hover:text-[#14091E] transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>

                        {q.replyMessage && !isReplying && (
                          <div className="border-l-2 border-[#F3BF48] bg-[#14091E]/70 px-4 py-3 space-y-1.5 max-w-2xl">
                            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#F3BF48]">
                              Official Reply {q.repliedBy ? `· ${q.repliedBy}` : ''}
                            </p>
                            <p className="text-sm text-[#F6F1F8] leading-relaxed">{q.replyMessage}</p>
                            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                              <a
                                href={`mailto:${q.email}?subject=${mailSubject}&body=${mailBody}`}
                                className="inline-flex items-center gap-1 text-[#F3BF48] hover:underline"
                              >
                                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                                Open Email
                              </a>
                              {waPhone.length >= 10 && (
                                <a
                                  href={`https://wa.me/${waPhone}?text=${waText}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[#5CD69C] hover:underline"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                  WhatsApp Reply
                                </a>
                              )}
                            </div>
                          </div>
                        )}

                        {isReplying && (
                          <div className="bg-[#14091E]/80 border border-[#F3BF48]/35 p-4 space-y-3 max-w-2xl">
                            <label htmlFor={`reply-${q.id}`} className="block text-xs text-[#F3BF48] font-mono uppercase tracking-[0.12em]">
                              Write Reply to {q.name}
                            </label>
                            <textarea
                              id={`reply-${q.id}`}
                              rows={3}
                              value={replyDraft}
                              onChange={(e) => setReplyDraft(e.target.value)}
                              placeholder="Type your response regarding passes, timing, or celebration planning…"
                              className="w-full bg-[#281035] border border-[#F6F1F8]/15 px-3 py-2 text-sm text-[#F6F1F8] placeholder:text-[#9582AA] focus:border-[#F3BF48]"
                            />
                            <div className="flex flex-wrap items-center gap-2.5">
                              <button
                                type="button"
                                disabled={busyQueryId === q.id || replyDraft.trim().length < 2}
                                onClick={async () => {
                                  setBusyQueryId(q.id);
                                  try {
                                    await onReplyQuery(q.id, replyDraft);
                                    setReplyingQueryId(null);
                                    setReplyDraft('');
                                  } catch {
                                    // Error already surfaced via toast
                                  } finally {
                                    setBusyQueryId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 bg-[#F3BF48] text-[#14091E] px-4 py-2 text-xs font-semibold hover:bg-[#F8D477] disabled:opacity-50 cursor-pointer"
                              >
                                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                                {busyQueryId === q.id ? 'Saving…' : 'Save Reply & Resolve'}
                              </button>
                              <a
                                href={`mailto:${q.email}?subject=${mailSubject}&body=${mailBody}`}
                                className="inline-flex items-center gap-1.5 border border-[#F6F1F8]/20 px-3 py-2 text-xs text-[#F6F1F8] hover:border-[#F3BF48] hover:text-[#F3BF48]"
                              >
                                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                                Email
                              </a>
                              {waPhone.length >= 10 && (
                                <a
                                  href={`https://wa.me/${waPhone}?text=${waText}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 border border-[#5CD69C]/50 px-3 py-2 text-xs text-[#5CD69C] hover:bg-[#5CD69C] hover:text-[#14091E]"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                  WhatsApp
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setReplyingQueryId(null);
                                  setReplyDraft('');
                                }}
                                className="text-xs text-[#B8A9C7] hover:text-[#F6F1F8] px-2 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {editorOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center">
              <p className="font-mono text-xs text-[#F3BF48] tracking-[0.16em]">Loading Editor…</p>
            </div>
          }
        >
          <EventEditorModal
            existingEvent={editingEvent}
            existingTiers={editingTiers}
            defaultOrganizerName={DEFAULT_ORGANIZER_NAME}
            isStaff={isStaff}
            onClose={() => setEditorOpen(false)}
            onSave={onSaveEvent}
          />
        </Suspense>
      )}

      {scannerOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center">
              <p className="font-mono text-xs text-[#F3BF48] tracking-[0.16em]">Loading QR Scanner…</p>
            </div>
          }
        >
          <QrScannerModal
            bookings={bookings}
            events={events}
            onClose={() => setScannerOpen(false)}
            onCheckIn={onCheckIn}
            onAdminCancelRefund={onAdminCancelRefund}
            onUndoCheckIn={onUndoCheckIn}
            onDeleteBooking={onDeleteBooking}
            onLookupBookingByCode={onLookupBookingByCode}
          />
        </Suspense>
      )}
    </div>
  );
}
