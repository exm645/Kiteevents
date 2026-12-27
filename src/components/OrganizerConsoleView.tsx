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
  DEFAULT_ORGANIZER_NAME,
  buildGuestCsv,
  computeOrganizerMetrics,
  extractBookingCodeFromQr,
  formatCategoryLabel,
  formatINR,
  formatRefundLabel,
  formatShortDate,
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
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [busyBulk, setBusyBulk] = useState(false);
  const [queryFilter, setQueryFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [replyingQueryId, setReplyingQueryId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [busyQueryId, setBusyQueryId] = useState<string | null>(null);

  const metrics = useMemo(() => computeOrganizerMetrics(events, bookings), [events, bookings]);
  const openQueriesCount = useMemo(() => queries.filter((q) => q.status === 'open').length, [queries]);
  const resolvedQueriesCount = useMemo(() => queries.filter((q) => q.status === 'resolved').length, [queries]);
  const cancelledBookingsCount = useMemo(() => bookings.filter((b) => b.status === 'cancelled').length, [bookings]);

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
    const code = extractBookingCodeFromQr(checkInInput);
    if (!code) return;
    const match = bookings.find((b) => b.bookingCode.toUpperCase() === code);
    if (!match) {
      setCheckInMsg(`No pass found with code ${code}.`);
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
    await onCheckIn(match.id);
    setCheckInMsg(`Checked in ${match.attendeeName} (${match.quantity} pass${match.quantity > 1 ? 'es' : ''}).`);
    setCheckInInput('');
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
        <div className="h-64 bg-[#121216] animate-pulse border border-[#F4EFE6]/10" />
      </div>
    );
  }

  if (!user) {
    return (
      <section className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 md:py-28">
        <div className="max-w-xl mx-auto border border-[#F4EFE6]/12 bg-[#121216] p-8 md:p-12 text-center jashnika-reveal">
          <LayoutDashboard className="w-8 h-8 text-[#D4AF6A] mx-auto mb-5" aria-hidden="true" />
          <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.16em] uppercase mb-3">
            {BRAND_NAME} · Organizer Desk
          </p>
          <h1 className="font-display text-3xl md:text-4xl text-[#F4EFE6] mb-3">
            Sign in to open the Organizer Console
          </h1>
          <p className="text-sm text-[#A39E93] leading-relaxed mb-8">
            Publish Lalkothi Jaipur events, scan guest QR passes live, cancel bookings &amp; issue
            refunds, and manage customer inquiries. Organizer: {DEFAULT_ORGANIZER_NAME}.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="jashnika-btn-gold bg-[#D4AF6A] text-[#0B0B0D] px-7 py-3 text-sm font-semibold hover:bg-[#E2C48A] disabled:opacity-60 transition-colors cursor-pointer"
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
          <div className="pb-5 mb-5 border-b border-[#F4EFE6]/10">
            <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.14em] uppercase mb-1">
              Organizer Console
            </p>
            <p className="text-sm text-[#F4EFE6] font-medium truncate">
              {DEFAULT_ORGANIZER_NAME}
            </p>
            <p className="text-xs text-[#6E6A61] truncate">{user.email}</p>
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
                      ? 'bg-[#18181E] text-[#D4AF6A] border border-[#D4AF6A]/40'
                      : 'text-[#A39E93] border border-transparent hover:text-[#F4EFE6] hover:bg-[#121216]'
                  }`}
                >
                  <span className="inline-flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {item.label}
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="font-mono text-[11px] bg-[#D4AF6A] text-[#0B0B0D] px-1.5 py-0.5 leading-none font-semibold">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-6 pt-6 border-t border-[#F4EFE6]/10 space-y-2.5">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 border border-[#D4AF6A]/60 text-[#D4AF6A] px-4 py-2.5 text-xs font-semibold hover:bg-[#D4AF6A] hover:text-[#0B0B0D] transition-colors whitespace-nowrap cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
              Scan QR Pass
            </button>

            <button
              type="button"
              onClick={handleOpenCreate}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#D4AF6A] text-[#0B0B0D] px-4 py-2.5 text-xs font-semibold hover:bg-[#E2C48A] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New Event
            </button>

            {!programAlreadySeeded && (
              <button
                type="button"
                onClick={onSeedSampleProgram}
                disabled={seeding}
                className="w-full inline-flex items-center justify-center gap-2 border border-[#F4EFE6]/20 text-[#F4EFE6] px-4 py-2.5 text-xs font-medium hover:border-[#D4AF6A] hover:text-[#D4AF6A] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                {seeding ? 'Publishing…' : 'Load Jashnika Demo Events'}
              </button>
            )}
          </div>
        </aside>

        {/* Main Console Workspace */}
        <div className="flex-1 min-w-0 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#F4EFE6]/10">
            <div>
              <p className="text-xs text-[#A39E93] mb-1">
                {BRAND_NAME} / <span className="text-[#F4EFE6] capitalize">{tab}</span>
              </p>
              <h1 className="font-display text-3xl md:text-4xl font-medium text-[#F4EFE6]">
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
                  className="inline-flex items-center gap-2 border border-[#F4EFE6]/20 px-3.5 py-2 text-xs font-medium text-[#F4EFE6] hover:border-[#D4AF6A] hover:text-[#D4AF6A] transition-colors whitespace-nowrap cursor-pointer"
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
                    className="inline-flex items-center gap-2 bg-[#D4AF6A] text-[#0B0B0D] px-4 py-2 text-xs font-semibold hover:bg-[#E2C48A] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                    Scan QR
                  </button>
                  {filteredGuests.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="inline-flex items-center gap-2 border border-[#F4EFE6]/20 px-4 py-2 text-xs font-medium text-[#F4EFE6] hover:border-[#D4AF6A] hover:text-[#D4AF6A] transition-colors whitespace-nowrap cursor-pointer"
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
                <div key={i} className="h-28 bg-[#121216] border border-[#F4EFE6]/5 animate-pulse" />
              ))}
            </div>
          ) : tab === 'overview' ? (
            <div key="tab-overview" className="space-y-8 jashnika-tab-swipe">
              {/* Flat KPI Grid with Refund Metrics */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-[#121216] border border-[#F4EFE6]/10 p-5">
                  <p className="text-xs text-[#A39E93] mb-2">Net Revenue</p>
                  <p className="font-mono text-2xl text-[#F4EFE6] tabular-nums">
                    {formatINR(metrics.grossRevenue)}
                  </p>
                  <p className="text-xs text-[#6E6A61] mt-1">Excludes cancelled passes</p>
                </div>
                <div className="bg-[#121216] border border-[#F4EFE6]/10 p-5">
                  <p className="text-xs text-[#A39E93] mb-2">Passes Sold</p>
                  <p className="font-mono text-2xl text-[#F4EFE6] tabular-nums">
                    {metrics.ticketsSold}
                    <span className="text-sm text-[#6E6A61]"> / {metrics.totalCapacity}</span>
                  </p>
                  <p className="text-xs text-[#D4AF6A] font-mono tabular-nums mt-1">
                    {metrics.sellThroughPct}% sell-through
                  </p>
                </div>
                <div className="bg-[#121216] border border-[#F4EFE6]/10 p-5">
                  <p className="text-xs text-[#A39E93] mb-2">Checked In</p>
                  <p className="font-mono text-2xl text-[#7FB08E] tabular-nums">
                    {metrics.checkedInCount}
                  </p>
                  <p className="text-xs text-[#6E6A61] mt-1">Redeemed gate passes</p>
                </div>
                <div className="bg-[#121216] border border-[#F4EFE6]/10 p-5">
                  <p className="text-xs text-[#A39E93] mb-2">Pending Refunds</p>
                  <p className="font-mono text-2xl text-[#D9A441] tabular-nums">
                    {formatINR(metrics.pendingRefunds)}
                  </p>
                  <p className="text-xs text-[#6E6A61] mt-1">Requested by guests</p>
                </div>
                <div className="bg-[#121216] border border-[#F4EFE6]/10 p-5">
                  <p className="text-xs text-[#A39E93] mb-2">Total Refunded</p>
                  <p className="font-mono text-2xl text-[#D16B6B] tabular-nums">
                    {formatINR(metrics.totalRefunded)}
                  </p>
                  <p className="text-xs text-[#6E6A61] mt-1">{metrics.cancelledCount} cancelled orders</p>
                </div>
                <div className="bg-[#121216] border border-[#F4EFE6]/10 p-5">
                  <p className="text-xs text-[#A39E93] mb-2">Open Queries</p>
                  <p className="font-mono text-2xl text-[#F4EFE6] tabular-nums">
                    {openQueriesCount}
                  </p>
                  <p className="text-xs text-[#6E6A61] mt-1">{queries.length} total inquiries</p>
                </div>
              </div>

              {events.length === 0 ? (
                <div className="border border-[#F4EFE6]/10 bg-[#121216] p-10 text-center">
                  <h2 className="font-display text-2xl text-[#F4EFE6] mb-2">
                    Your Lalkothi Jaipur lineup is ready to publish
                  </h2>
                  <p className="text-sm text-[#A39E93] max-w-md mx-auto mb-6">
                    Load all 6 curated Jashnika Events (including Kite Festival 2027 on 16 January
                    2027 with 200 max passes at ₹500) directly into Cloud Firestore.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    {!programAlreadySeeded && (
                      <button
                        type="button"
                        onClick={onSeedSampleProgram}
                        disabled={seeding}
                        className="bg-[#D4AF6A] text-[#0B0B0D] px-6 py-2.5 text-xs font-semibold hover:bg-[#E2C48A] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {seeding ? 'Publishing…' : 'Load Jashnika Demo Events'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleOpenCreate}
                      className="border border-[#F4EFE6]/20 text-[#F4EFE6] px-6 py-2.5 text-xs font-medium hover:border-[#D4AF6A] hover:text-[#D4AF6A] transition-colors cursor-pointer"
                    >
                      Create Custom Event
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <h2 className="font-display text-2xl text-[#F4EFE6] mb-4">
                    Performance by Event
                  </h2>
                  <div className="overflow-x-auto border border-[#F4EFE6]/10">
                    <table className="w-full text-sm text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#F4EFE6]/10 bg-[#121216] text-xs text-[#A39E93]">
                          <th className="py-3 px-4 font-medium">Event</th>
                          <th className="py-3 px-4 font-medium">Date</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                          <th className="py-3 px-4 font-medium text-right">Sold</th>
                          <th className="py-3 px-4 font-medium text-right">Pass Price</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F4EFE6]/10">
                        {events.map((ev) => (
                          <tr key={ev.id} className="hover:bg-[#121216]/70 transition-colors">
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() => onPreviewEvent(ev)}
                                className="text-[#F4EFE6] hover:text-[#D4AF6A] font-medium text-left cursor-pointer"
                              >
                                {ev.title}
                              </button>
                              <p className="text-xs text-[#6E6A61]">{ev.city} · {ev.venue}</p>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-[#A39E93] tabular-nums whitespace-nowrap">
                              {formatShortDate(ev.startAt)}
                            </td>
                            <td className="py-3 px-4 text-xs capitalize">
                              <span
                                className={
                                  ev.status === 'published'
                                    ? 'text-[#7FB08E]'
                                    : ev.status === 'draft'
                                      ? 'text-[#D9A441]'
                                      : 'text-[#A39E93]'
                                }
                              >
                                {ev.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-right tabular-nums whitespace-nowrap">
                              {ev.totalSold} / {ev.totalCapacity}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-right tabular-nums whitespace-nowrap">
                              {formatINR(ev.minPrice)}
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
                  className="text-xs text-[#D16B6B] bg-[#D16B6B]/10 border border-[#D16B6B]/30 px-4 py-3"
                >
                  {eventsError}
                </div>
              )}
              {events.length > 0 && (
                <div className="relative max-w-md">
                  <Search
                    className="w-3.5 h-3.5 text-[#6E6A61] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={eventSearch}
                    onChange={(e) => setEventSearch(e.target.value)}
                    placeholder="Search events by title, venue, category, or status"
                    aria-label="Search organizer events"
                    className="w-full bg-[#121216] border border-[#F4EFE6]/15 pl-9 pr-3 py-2 text-xs text-[#F4EFE6] placeholder:text-[#6E6A61] focus:border-[#D4AF6A]"
                  />
                </div>
              )}
              {events.length === 0 ? (
                <div className="border border-[#F4EFE6]/10 bg-[#121216] p-10 text-center">
                  <p className="text-sm text-[#A39E93] mb-4">No events created under your account yet.</p>
                  <button
                    type="button"
                    onClick={handleOpenCreate}
                    className="bg-[#D4AF6A] text-[#0B0B0D] px-6 py-2.5 text-xs font-semibold hover:bg-[#E2C48A] cursor-pointer"
                  >
                    Create First Event
                  </button>
                </div>
              ) : filteredEvents.length === 0 ? (
                <div className="border border-[#F4EFE6]/10 bg-[#121216] p-10 text-center text-sm text-[#A39E93]">
                  No events match "{eventSearch}".
                </div>
              ) : (
                <div className="divide-y divide-[#F4EFE6]/10 border border-[#F4EFE6]/10">
                  {filteredEvents.map((ev) => {
                    const relatedCount = bookings.filter((b) => b.eventId === ev.id).length;
                    return (
                      <div
                        key={ev.id}
                        className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#121216]/70 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs text-[#A39E93] mb-1">
                            <span className="text-[#D4AF6A]">{formatCategoryLabel(ev.category)}</span>
                            <span aria-hidden="true"> · </span>
                            <span className="capitalize">{ev.status}</span>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">{formatShortDate(ev.startAt)}</span>
                          </p>
                          <h3 className="font-display text-2xl text-[#F4EFE6] truncate">{ev.title}</h3>
                          <p className="text-xs text-[#6E6A61] mt-1">
                            {ev.venue}, {ev.city} · {ev.totalSold} / {ev.totalCapacity} passes sold
                            {relatedCount > 0 ? ` · ${relatedCount} booking record${relatedCount === 1 ? '' : 's'}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          <select
                            aria-label={`Change status for ${ev.title}`}
                            value={ev.status}
                            onChange={(e) => void onUpdateEventStatus(ev, e.target.value as EventStatus)}
                            className="bg-[#0B0B0D] border border-[#F4EFE6]/20 px-2.5 py-2 text-xs text-[#F4EFE6] focus:border-[#D4AF6A] cursor-pointer"
                          >
                            <option value="published">Published</option>
                            <option value="draft">Draft</option>
                            <option value="archived">Archived</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => onPreviewEvent(ev)}
                            className="inline-flex items-center gap-1.5 border border-[#F4EFE6]/20 px-3 py-2 text-xs text-[#F4EFE6] hover:border-[#D4AF6A] hover:text-[#D4AF6A] transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(ev)}
                            className="inline-flex items-center gap-1.5 border border-[#F4EFE6]/20 px-3 py-2 text-xs text-[#F4EFE6] hover:border-[#D4AF6A] hover:text-[#D4AF6A] transition-colors cursor-pointer"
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
                              className="inline-flex items-center gap-1.5 border border-[#F4EFE6]/20 px-3 py-2 text-xs text-[#F4EFE6] hover:border-[#D4AF6A] hover:text-[#D4AF6A] transition-colors cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              Copy
                            </button>
                          )}
                          {confirmDeleteId === ev.id ? (
                            <div className="flex items-center gap-2 bg-[#1A1315] border border-[#D16B6B]/40 px-2.5 py-1.5">
                              <span className="text-[11px] text-[#F4C4C4] whitespace-nowrap">
                                {relatedCount > 0 ? `Delete + ${relatedCount} order${relatedCount === 1 ? '' : 's'}?` : 'Delete event?'}
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteEvent(ev);
                                  setConfirmDeleteId(null);
                                }}
                                className="bg-[#D16B6B] text-[#0B0B0D] px-2.5 py-1 text-xs font-semibold cursor-pointer"
                              >
                                Yes
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-xs text-[#A39E93] hover:text-[#F4EFE6] cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(ev.id)}
                              aria-label={`Delete ${ev.title}`}
                              className="inline-flex items-center gap-1.5 border border-[#D16B6B]/35 px-3 py-2 text-xs text-[#D16B6B] hover:bg-[#D16B6B] hover:text-[#0B0B0D] transition-colors cursor-pointer"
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
                className="flex flex-col sm:flex-row gap-3 p-4 bg-[#121216] border border-[#F4EFE6]/10"
              >
                <input
                  type="text"
                  value={checkInInput}
                  onChange={(e) => setCheckInInput(e.target.value)}
                  placeholder="Enter pass code (e.g. JSK-4F9K-2B7M) or scan QR"
                  aria-label="Booking pass code for check-in"
                  className="flex-1 bg-[#0B0B0D] border border-[#F4EFE6]/15 px-3.5 py-2 text-sm font-mono uppercase text-[#F4EFE6] placeholder:text-[#6E6A61] focus:border-[#D4AF6A]"
                />
                <button
                  type="submit"
                  className="bg-[#D4AF6A] text-[#0B0B0D] px-5 py-2 text-xs font-semibold hover:bg-[#E2C48A] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Check In Guest
                </button>
              </form>
              {checkInMsg && (
                <p role="status" className="text-xs text-[#D4AF6A] font-mono">
                  {checkInMsg}
                </p>
              )}

              {/* Search, Event Filter & Bulk Clear */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search
                    className="w-3.5 h-3.5 text-[#6E6A61] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={guestSearch}
                    onChange={(e) => setGuestSearch(e.target.value)}
                    placeholder="Filter guests by name, email, code, or refund status"
                    aria-label="Filter guests"
                    className="w-full bg-[#121216] border border-[#F4EFE6]/15 pl-9 pr-3 py-2 text-xs text-[#F4EFE6] placeholder:text-[#6E6A61] focus:border-[#D4AF6A]"
                  />
                </div>
                <select
                  value={guestEventFilter}
                  onChange={(e) => setGuestEventFilter(e.target.value)}
                  aria-label="Filter guests by event"
                  className="bg-[#121216] border border-[#F4EFE6]/15 px-3 py-2 text-xs text-[#F4EFE6] focus:border-[#D4AF6A]"
                >
                  <option value="all">All Events</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
                {cancelledBookingsCount > 0 && (
                  <button
                    type="button"
                    disabled={busyBulk}
                    onClick={async () => {
                      setBusyBulk(true);
                      try {
                        await onBulkClearCancelled(bookings);
                      } finally {
                        setBusyBulk(false);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 border border-[#D16B6B]/45 text-[#D16B6B] px-3.5 py-2 text-xs font-medium hover:bg-[#D16B6B] hover:text-[#0B0B0D] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Clear Cancelled ({cancelledBookingsCount})
                  </button>
                )}
              </div>

              {filteredGuests.length === 0 ? (
                <div className="border border-[#F4EFE6]/10 bg-[#121216] p-10 text-center text-sm text-[#A39E93]">
                  No reservations recorded yet for the selected filter.
                </div>
              ) : (
                <div className="overflow-x-auto border border-[#F4EFE6]/10">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#F4EFE6]/10 bg-[#121216] text-xs text-[#A39E93]">
                        <th className="py-3 px-4 font-medium">Code</th>
                        <th className="py-3 px-4 font-medium">Guest</th>
                        <th className="py-3 px-4 font-medium">Event / Tier</th>
                        <th className="py-3 px-4 font-medium text-right">Total</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F4EFE6]/10">
                      {filteredGuests.map((b) => (
                        <tr key={b.id} className="hover:bg-[#121216]/70 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs text-[#F4EFE6] whitespace-nowrap">
                            {b.bookingCode}
                          </td>
                          <td className="py-3 px-4 min-w-[160px]">
                            <p className="text-xs font-medium text-[#F4EFE6]">{b.attendeeName}</p>
                            <p className="text-[11px] text-[#6E6A61]">{b.attendeeEmail}</p>
                          </td>
                          <td className="py-3 px-4 min-w-[180px]">
                            <p className="text-xs text-[#F4EFE6] truncate max-w-[220px]">{b.eventTitle}</p>
                            <p className="text-[11px] text-[#A39E93]">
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
                                  ? 'text-[#7FB08E]'
                                  : b.status === 'cancelled'
                                    ? b.refundStatus === 'refunded'
                                      ? 'text-[#7FB08E]'
                                      : b.refundStatus === 'requested'
                                        ? 'text-[#D9A441]'
                                        : 'text-[#D16B6B]'
                                    : 'text-[#D4AF6A]'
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
                                        } finally {
                                          setBusyBookingId(null);
                                        }
                                      }}
                                      className="bg-[#D16B6B] text-[#0B0B0D] px-2.5 py-1 text-xs font-semibold cursor-pointer"
                                    >
                                      Confirm Refund
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmCancelBookingId(null)}
                                      className="text-xs text-[#A39E93] hover:text-[#F4EFE6] cursor-pointer px-1"
                                    >
                                      No
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => onCheckIn(b.id)}
                                      className="inline-flex items-center gap-1 border border-[#D4AF6A]/60 text-[#D4AF6A] px-2.5 py-1 text-xs hover:bg-[#D4AF6A] hover:text-[#0B0B0D] transition-colors cursor-pointer"
                                    >
                                      <Check className="w-3 h-3" aria-hidden="true" />
                                      Check In
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmCancelBookingId(b.id)}
                                      className="inline-flex items-center gap-1 border border-[#D16B6B]/50 text-[#D16B6B] px-2.5 py-1 text-xs hover:bg-[#D16B6B] hover:text-[#0B0B0D] transition-colors cursor-pointer"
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
                                    } finally {
                                      setBusyBookingId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 border border-[#D4AF6A]/50 text-[#D4AF6A] px-2.5 py-1 text-xs hover:bg-[#D4AF6A] hover:text-[#0B0B0D] transition-colors cursor-pointer"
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
                                    } finally {
                                      setBusyBookingId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 border border-[#7FB08E]/60 text-[#7FB08E] px-2.5 py-1 text-xs hover:bg-[#7FB08E] hover:text-[#0B0B0D] transition-colors cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                  Issue Refund
                                </button>
                              )}

                              {confirmDeleteBookingId === b.id ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={busyBookingId === b.id}
                                    onClick={async () => {
                                      setBusyBookingId(b.id);
                                      try {
                                        await onDeleteBooking(b);
                                        setConfirmDeleteBookingId(null);
                                      } finally {
                                        setBusyBookingId(null);
                                      }
                                    }}
                                    className="bg-[#D16B6B] text-[#0B0B0D] px-2 py-1 text-xs font-semibold cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteBookingId(null)}
                                    className="text-xs text-[#A39E93] hover:text-[#F4EFE6] cursor-pointer px-1"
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
                                  className="inline-flex items-center justify-center border border-[#F4EFE6]/15 text-[#A39E93] hover:border-[#D16B6B] hover:text-[#D16B6B] p-1.5 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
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
          ) : (
            <div key="tab-queries" className="space-y-4 jashnika-tab-swipe">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center bg-[#121216] border border-[#F4EFE6]/10 p-1">
                  {(['all', 'open', 'resolved'] as const).map((statusKey) => (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setQueryFilter(statusKey)}
                      className={`px-3 py-1.5 text-xs capitalize transition-colors cursor-pointer ${
                        queryFilter === statusKey
                          ? 'bg-[#D4AF6A] text-[#0B0B0D] font-semibold'
                          : 'text-[#A39E93] hover:text-[#F4EFE6]'
                      }`}
                    >
                      {statusKey}{' '}
                      ({statusKey === 'all' ? queries.length : statusKey === 'open' ? openQueriesCount : resolvedQueriesCount})
                    </button>
                  ))}
                </div>

                {resolvedQueriesCount > 0 && (
                  <button
                    type="button"
                    disabled={busyBulk}
                    onClick={async () => {
                      setBusyBulk(true);
                      try {
                        await onBulkClearResolvedQueries(queries);
                      } finally {
                        setBusyBulk(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 border border-[#D16B6B]/45 text-[#D16B6B] px-3.5 py-2 text-xs font-medium hover:bg-[#D16B6B] hover:text-[#0B0B0D] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Clear Resolved ({resolvedQueriesCount})
                  </button>
                )}
              </div>

              {filteredQueries.length === 0 ? (
                <div className="border border-[#F4EFE6]/10 bg-[#121216] p-10 text-center text-sm text-[#A39E93]">
                  No {queryFilter === 'all' ? '' : queryFilter} customer queries found.
                </div>
              ) : (
                <div className="divide-y divide-[#F4EFE6]/10 border border-[#F4EFE6]/10">
                  {filteredQueries.map((q) => {
                    const cleanPhone = q.phone.replace(/\D/g, '');
                    const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
                    const isReplying = replyingQueryId === q.id;
                    const mailSubject = encodeURIComponent(`Reply from ${BRAND_NAME}: ${q.eventType}`);
                    const mailBody = encodeURIComponent(q.replyMessage || replyDraft || `Hi ${q.name},\n\nThank you for contacting ${BRAND_NAME}, Lalkothi, Jaipur.`);
                    const waText = encodeURIComponent(q.replyMessage || replyDraft || `Hello ${q.name}, thank you for contacting ${BRAND_NAME} regarding ${q.eventType}.`);

                    return (
                      <article
                        key={q.id}
                        className="p-5 space-y-4 hover:bg-[#121216]/70 transition-colors"
                      >
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span
                                className={`font-mono uppercase ${
                                  q.status === 'resolved' ? 'text-[#7FB08E]' : 'text-[#D4AF6A]'
                                }`}
                              >
                                {q.status}
                              </span>
                              <span aria-hidden="true" className="text-[#6E6A61]">·</span>
                              <span className="text-[#D5CFC3]">{q.eventType}</span>
                            </div>
                            <h3 className="font-display text-2xl text-[#F4EFE6]">{q.name}</h3>
                            <p className="text-xs text-[#A39E93]">
                              {q.phone} · {q.email}
                            </p>
                            <p className="text-sm text-[#D5CFC3] leading-relaxed pt-1 max-w-2xl">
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
                              className="inline-flex items-center gap-1.5 border border-[#D4AF6A]/60 text-[#D4AF6A] px-3 py-2 text-xs font-medium hover:bg-[#D4AF6A] hover:text-[#0B0B0D] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Send className="w-3.5 h-3.5" aria-hidden="true" />
                              {q.replyMessage ? 'Edit Reply' : 'Reply'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleQueryStatus(q.id, q.status === 'open' ? 'resolved' : 'open')}
                              className={`px-3 py-2 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                                q.status === 'open'
                                  ? 'border-[#7FB08E]/60 text-[#7FB08E] hover:bg-[#7FB08E] hover:text-[#0B0B0D]'
                                  : 'border-[#F4EFE6]/20 text-[#A39E93] hover:text-[#F4EFE6]'
                              }`}
                            >
                              {q.status === 'open' ? 'Mark Resolved' : 'Reopen'}
                            </button>
                            {confirmDeleteQueryId === q.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeleteQuery(q.id);
                                    setConfirmDeleteQueryId(null);
                                  }}
                                  className="bg-[#D16B6B] text-[#0B0B0D] px-2.5 py-2 text-xs font-semibold cursor-pointer"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteQueryId(null)}
                                  className="text-xs text-[#A39E93] hover:text-[#F4EFE6] cursor-pointer px-1"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteQueryId(q.id)}
                                aria-label={`Delete query from ${q.name}`}
                                className="inline-flex items-center gap-1 border border-[#D16B6B]/35 text-[#D16B6B] p-2 hover:bg-[#D16B6B] hover:text-[#0B0B0D] transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>

                        {q.replyMessage && !isReplying && (
                          <div className="border-l-2 border-[#D4AF6A] bg-[#0B0B0D]/70 px-4 py-3 space-y-1.5 max-w-2xl">
                            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#D4AF6A]">
                              Official Reply {q.repliedBy ? `· ${q.repliedBy}` : ''}
                            </p>
                            <p className="text-sm text-[#F4EFE6] leading-relaxed">{q.replyMessage}</p>
                            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                              <a
                                href={`mailto:${q.email}?subject=${mailSubject}&body=${mailBody}`}
                                className="inline-flex items-center gap-1 text-[#D4AF6A] hover:underline"
                              >
                                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                                Open Email
                              </a>
                              {waPhone.length >= 10 && (
                                <a
                                  href={`https://wa.me/${waPhone}?text=${waText}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[#7FB08E] hover:underline"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                  WhatsApp Reply
                                </a>
                              )}
                            </div>
                          </div>
                        )}

                        {isReplying && (
                          <div className="bg-[#0B0B0D]/80 border border-[#D4AF6A]/35 p-4 space-y-3 max-w-2xl">
                            <label htmlFor={`reply-${q.id}`} className="block text-xs text-[#D4AF6A] font-mono uppercase tracking-[0.12em]">
                              Write Reply to {q.name}
                            </label>
                            <textarea
                              id={`reply-${q.id}`}
                              rows={3}
                              value={replyDraft}
                              onChange={(e) => setReplyDraft(e.target.value)}
                              placeholder="Type your response regarding passes, timing, or celebration planning…"
                              className="w-full bg-[#121216] border border-[#F4EFE6]/15 px-3 py-2 text-sm text-[#F4EFE6] placeholder:text-[#6E6A61] focus:border-[#D4AF6A]"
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
                                  } finally {
                                    setBusyQueryId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 bg-[#D4AF6A] text-[#0B0B0D] px-4 py-2 text-xs font-semibold hover:bg-[#E2C48A] disabled:opacity-50 cursor-pointer"
                              >
                                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                                {busyQueryId === q.id ? 'Saving…' : 'Save Reply & Resolve'}
                              </button>
                              <a
                                href={`mailto:${q.email}?subject=${mailSubject}&body=${mailBody}`}
                                className="inline-flex items-center gap-1.5 border border-[#F4EFE6]/20 px-3 py-2 text-xs text-[#F4EFE6] hover:border-[#D4AF6A] hover:text-[#D4AF6A]"
                              >
                                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                                Email
                              </a>
                              {waPhone.length >= 10 && (
                                <a
                                  href={`https://wa.me/${waPhone}?text=${waText}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 border border-[#7FB08E]/50 px-3 py-2 text-xs text-[#7FB08E] hover:bg-[#7FB08E] hover:text-[#0B0B0D]"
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
                                className="text-xs text-[#A39E93] hover:text-[#F4EFE6] px-2 cursor-pointer"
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
              <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.16em]">Loading Editor…</p>
            </div>
          }
        >
          <EventEditorModal
            existingEvent={editingEvent}
            existingTiers={editingTiers}
            defaultOrganizerName={DEFAULT_ORGANIZER_NAME}
            onClose={() => setEditorOpen(false)}
            onSave={onSaveEvent}
          />
        </Suspense>
      )}

      {scannerOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center">
              <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.16em]">Loading QR Scanner…</p>
            </div>
          }
        >
          <QrScannerModal
            bookings={bookings}
            onClose={() => setScannerOpen(false)}
            onCheckIn={onCheckIn}
            onAdminCancelRefund={onAdminCancelRefund}
            onUndoCheckIn={onUndoCheckIn}
            onDeleteBooking={onDeleteBooking}
          />
        </Suspense>
      )}
    </div>
  );
}
