import { useCallback, useEffect, useState } from 'react';
import { Calendar, MessageSquare, QrCode, RefreshCw, ShieldCheck, Ticket, Undo2, UserCog } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  computeFinancialSummary,
  formatEventDisplayDate,
  formatINR,
  formatTimestampIST,
  normalizeCheckedInSlots,
} from '../lib/domain';
import {
  cancelBookingTransaction,
  checkInBooking,
  checkInBookingSlot,
  fetchAllBookingsForAdmin,
  fetchAllEventsForAdmin,
  fetchBookingByCode,
  fetchQueries,
  replyToQuery,
  undoCheckInBooking,
  undoCheckInBookingSlot,
  writeAuditLog,
} from '../lib/firestoreService';
import { parseFriendlyError } from '../lib/firestoreError';
import { useToast } from '../contexts/ToastContext';
import { QrScannerModal } from './QrScannerModal';
import type { BookingRecord, EventRecord, QueryRecord, StaffPermission, StaffRecord } from '../types';

interface StaffDashboardViewProps {
  user: User;
  isAdmin: boolean;
  staffRecord: StaffRecord | null;
  hasPermission: (perm: StaffPermission) => boolean;
  openScannerOnLoad?: boolean;
  onScannerOpened?: () => void;
  onRefreshAccess?: () => Promise<void>;
}

export function StaffDashboardView({
  user,
  isAdmin,
  staffRecord,
  hasPermission,
  openScannerOnLoad,
  onScannerOpened,
  onRefreshAccess,
}: StaffDashboardViewProps) {
  const { notify } = useToast();
  const logoSrc = `${import.meta.env.BASE_URL}logo-mark-192.png`;

  const canEvents = hasPermission('events.view') || hasPermission('events.manage');
  const canBookings =
    hasPermission('bookings.view') ||
    hasPermission('checkin.manage') ||
    hasPermission('refunds.view') ||
    hasPermission('refunds.process');
  const canCheckIn = hasPermission('checkin.manage');
  const canRefunds = hasPermission('refunds.process');
  const canQueries = hasPermission('queries.view') || hasPermission('queries.reply');
  const canReplyQueries = hasPermission('queries.reply');
  const canReports = hasPermission('reports.view');

  const [events, setEvents] = useState<EventRecord[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [queries, setQueries] = useState<QueryRecord[]>([]);
  const [moduleErrors, setModuleErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [lookupCode, setLookupCode] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [scannerOpen, setScannerOpen] = useState(false);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [busyQueryId, setBusyQueryId] = useState<string | null>(null);

  useEffect(() => {
    if (!openScannerOnLoad) return;
    if (canCheckIn) {
      setScannerOpen(true);
    } else {
      notify('QR Code Scanner is not enabled for your account. Ask Admin to enable it in Staff Permissions.', 'error');
    }
    onScannerOpened?.();
  }, [openScannerOnLoad, canCheckIn, onScannerOpened, notify]);

  useEffect(() => {
    if (!canCheckIn && scannerOpen) {
      setScannerOpen(false);
    }
  }, [canCheckIn, scannerOpen]);

  const loadData = useCallback(async () => {
    setLoading(true);
    const errors: string[] = [];
    try {
      const [evList, bkgList, qryList] = await Promise.all([
        canEvents
          ? fetchAllEventsForAdmin().catch((err) => {
              errors.push(`Events: ${parseFriendlyError(err, 'Permission denied or unavailable.')}`);
              return [] as EventRecord[];
            })
          : Promise.resolve([]),
        canBookings || canReports
          ? fetchAllBookingsForAdmin().catch((err) => {
              errors.push(`Bookings: ${parseFriendlyError(err, 'Permission denied or unavailable.')}`);
              return [] as BookingRecord[];
            })
          : Promise.resolve([]),
        canQueries
          ? fetchQueries().catch((err) => {
              errors.push(`Queries: ${parseFriendlyError(err, 'Permission denied or unavailable.')}`);
              return [] as QueryRecord[];
            })
          : Promise.resolve([]),
      ]);
      setEvents(evList);
      setBookings(bkgList);
      setQueries(qryList);
      setModuleErrors(errors);
    } finally {
      setLoading(false);
    }
  }, [canEvents, canBookings, canReports, canQueries]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRefreshAll = async () => {
    if (onRefreshAccess) {
      await onRefreshAccess();
    }
    await loadData();
  };

  const handleCheckInById = async (bookingId: string, label?: string) => {
    if (!canCheckIn || busyBookingId) {
      if (!canCheckIn) notify('QR Check-In permission is required.', 'error');
      return;
    }
    setBusyBookingId(bookingId);
    try {
      await checkInBooking(bookingId);
      await writeAuditLog({
        actorUid: user.uid,
        actorEmail: user.email || '',
        actorRole: isAdmin ? 'admin' : 'staff',
        action: 'booking.checkin',
        entityType: 'booking',
        entityId: bookingId,
        summary: `Checked in ${label || bookingId}`,
      });
      notify(`Checked in ${label || bookingId}.`, 'success');
      await loadData();
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not check in booking.'), 'error');
      throw err;
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleUndoById = async (bookingId: string, label?: string) => {
    if (!canCheckIn || busyBookingId) return;
    setBusyBookingId(bookingId);
    try {
      await undoCheckInBooking(bookingId);
      await writeAuditLog({
        actorUid: user.uid,
        actorEmail: user.email || '',
        actorRole: isAdmin ? 'admin' : 'staff',
        action: 'booking.undoCheckin',
        entityType: 'booking',
        entityId: bookingId,
        summary: `Reverted check-in for ${label || bookingId}`,
      });
      notify(`Reverted check-in for ${label || bookingId}.`, 'info');
      await loadData();
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not revert check-in.'), 'error');
      throw err;
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleCheckInSlotById = async (bookingId: string, slot: string) => {
    if (!canCheckIn) {
      throw new Error('QR Check-In permission is required.');
    }
    const updated = await checkInBookingSlot(bookingId, slot);
    await writeAuditLog({
      actorUid: user.uid,
      actorEmail: user.email || '',
      actorRole: isAdmin ? 'admin' : 'staff',
      action: 'booking.checkin_slot',
      entityType: 'booking',
      entityId: bookingId,
      summary: `Checked in pass ${slot} for booking ${bookingId}`,
    });
    notify(`Checked in pass ${slot}.`, 'success');
    await loadData();
    return updated;
  };

  const handleUndoSlotById = async (bookingId: string, slot: string) => {
    if (!canCheckIn) {
      throw new Error('QR Check-In permission is required.');
    }
    const updated = await undoCheckInBookingSlot(bookingId, slot);
    await writeAuditLog({
      actorUid: user.uid,
      actorEmail: user.email || '',
      actorRole: isAdmin ? 'admin' : 'staff',
      action: 'booking.undo_slot',
      entityType: 'booking',
      entityId: bookingId,
      summary: `Reverted pass ${slot} for booking ${bookingId}`,
    });
    notify(`Reverted pass ${slot}.`, 'info');
    await loadData();
    return updated;
  };

  const handleReply = async (q: QueryRecord) => {
    const body = (replyDrafts[q.id] || '').trim();
    if (!body || busyQueryId) return;
    setBusyQueryId(q.id);
    try {
      await replyToQuery(q.id, body, user.displayName || user.email || 'Staff', 'resolved');
      await writeAuditLog({
        actorUid: user.uid,
        actorEmail: user.email || '',
        actorRole: isAdmin ? 'admin' : 'staff',
        action: 'query.reply',
        entityType: 'query',
        entityId: q.id,
        summary: `Replied to query ${q.refCode || q.id}`,
      });
      setReplyDrafts((prev) => ({ ...prev, [q.id]: '' }));
      notify('Reply saved.', 'success');
      await loadData();
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not save reply.'), 'error');
    } finally {
      setBusyQueryId(null);
    }
  };

  const finance = computeFinancialSummary(bookings);
  const filteredBookings = lookupCode.trim()
    ? bookings.filter((b) =>
        `${b.bookingCode} ${b.attendeeName} ${b.attendeeEmail}`
          .toLowerCase()
          .includes(lookupCode.trim().toLowerCase())
      )
    : bookings;

  const confirmedCount = bookings.filter((b) => b.status === 'confirmed').length;
  const checkedInCount = bookings.filter((b) => b.status === 'checked_in').length;
  const openQueriesCount = queries.filter((q) => q.status === 'open').length;

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section className="max-w-[1280px] mx-auto px-5 md:px-10 py-8 md:py-12 space-y-6">
      {/* Branded Atelier Header */}
      <div className="rounded-2xl border border-[#FAF5EE]/10 bg-[#141210] p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={logoSrc}
            alt="JASHNIKA EVENTS logo"
            width={50}
            height={50}
            className="w-12 h-12 rounded-xl border border-[#E9B95C]/40 bg-[#0B0A09] object-cover shrink-0"
          />
          <div className="min-w-0">
            <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.16em] text-[#E9B95C] flex items-center gap-1.5">
              <UserCog className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Staff Operations Desk
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#FAF5EE] truncate">
              {staffRecord?.title || (isAdmin ? 'Admin Preview of Staff Desk' : 'Event Staff')}
            </h1>
            <p className="text-xs text-[#B8ADA0] truncate">{user.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canCheckIn && (
            <button
              type="button"
              onClick={async () => {
                if (onRefreshAccess) await onRefreshAccess();
                setScannerOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#D93860] hover:bg-[#EC4A72] text-white px-5 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
            >
              <QrCode className="w-4 h-4" aria-hidden="true" />
              Open QR Scanner
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleRefreshAll()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#FAF5EE]/18 bg-[#1C1915] hover:border-[#E9B95C]/60 text-[#FAF5EE] px-4 py-2.5 text-xs font-medium transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {/* Quick Gate Overview Cards (clickable jump shortcuts) */}
      {(canEvents || canBookings || canQueries) && !loading && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {canEvents && (
            <button
              type="button"
              onClick={() => scrollToSection('staff-events')}
              className="text-left rounded-2xl border border-[#FAF5EE]/10 bg-[#141210] hover:border-[#E9B95C]/40 p-4 space-y-1 transition-colors cursor-pointer"
            >
              <p className="text-[11px] text-[#B8ADA0] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#E9B95C]" aria-hidden="true" />
                Events
              </p>
              <p className="font-mono text-2xl font-semibold text-[#FAF5EE] tabular-nums">{events.length}</p>
            </button>
          )}
          {canBookings && (
            <>
              <button
                type="button"
                onClick={() => scrollToSection('staff-bookings')}
                className="text-left rounded-2xl border border-[#FAF5EE]/10 bg-[#141210] hover:border-[#E9B95C]/40 p-4 space-y-1 transition-colors cursor-pointer"
              >
                <p className="text-[11px] text-[#B8ADA0] flex items-center gap-1.5">
                  <Ticket className="w-3.5 h-3.5 text-[#E9B95C]" aria-hidden="true" />
                  Awaiting Entry
                </p>
                <p className="font-mono text-2xl font-semibold text-[#E9B95C] tabular-nums">{confirmedCount}</p>
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('staff-bookings')}
                className="text-left rounded-2xl border border-[#FAF5EE]/10 bg-[#141210] hover:border-[#4CC38A]/45 p-4 space-y-1 transition-colors cursor-pointer"
              >
                <p className="text-[11px] text-[#B8ADA0] flex items-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5 text-[#4CC38A]" aria-hidden="true" />
                  Checked In
                </p>
                <p className="font-mono text-2xl font-semibold text-[#4CC38A] tabular-nums">{checkedInCount}</p>
              </button>
            </>
          )}
          {canQueries && (
            <button
              type="button"
              onClick={() => scrollToSection('staff-queries')}
              className="text-left rounded-2xl border border-[#FAF5EE]/10 bg-[#141210] hover:border-[#E9B95C]/40 p-4 space-y-1 transition-colors cursor-pointer"
            >
              <p className="text-[11px] text-[#B8ADA0] flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#E9B95C]" aria-hidden="true" />
                Open Queries
              </p>
              <p className="font-mono text-2xl font-semibold text-[#FAF5EE] tabular-nums">{openQueriesCount}</p>
            </button>
          )}
        </div>
      )}

      {/* Assigned Permissions Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8B7E70] mr-1">
          Access:
        </span>
        {(staffRecord?.permissions || (isAdmin ? ['All Admin Permissions'] : [])).map((p) => (
          <span
            key={p}
            className="font-mono text-[10px] rounded-full border border-[#E9B95C]/30 bg-[#141210] px-2.5 py-0.5 text-[#E9B95C]"
          >
            {p}
          </span>
        ))}
      </div>

      {!canEvents && !canBookings && !canQueries && !canReports && (
        <div className="rounded-2xl bg-[#141210] border border-[#E9B95C]/35 p-8 text-center space-y-2">
          <ShieldCheck className="w-7 h-7 text-[#E9B95C] mx-auto" aria-hidden="true" />
          <p className="font-display text-xl text-[#FAF5EE]">No Operational Modules Assigned</p>
          <p className="text-xs text-[#B8ADA0]">
            Ask Admin to grant specific permissions inside the unified Admin Dashboard.
          </p>
        </div>
      )}

      {loading && <p className="text-xs text-[#B8ADA0] font-mono">Loading authorized staff modules…</p>}

      {!loading && moduleErrors.length > 0 && (
        <div role="alert" className="rounded-2xl bg-[#1E0C10] border border-[#F26D7D]/45 p-4 text-xs text-[#FAF5EE] space-y-1.5">
          <p className="font-semibold text-[#F26D7D]">Some authorized modules could not load:</p>
          <ul className="list-disc pl-5 space-y-1 text-[#E3D9EC]">
            {moduleErrors.map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => void handleRefreshAll()}
            className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-[#F26D7D]/45 px-3 py-1.5 text-[11px] text-[#F26D7D] hover:bg-[#F26D7D]/10 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {!loading && canReports && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#141210] border border-[#FAF5EE]/10 p-4">
            <p className="text-[11px] text-[#B8ADA0]">Gross Revenue</p>
            <p className="font-mono text-xl font-semibold text-[#FAF5EE] tabular-nums">{formatINR(finance.grossTotal)}</p>
          </div>
          <div className="rounded-2xl bg-[#141210] border border-[#FAF5EE]/10 p-4">
            <p className="text-[11px] text-[#B8ADA0]">Service Fees</p>
            <p className="font-mono text-xl font-semibold text-[#FAF5EE] tabular-nums">{formatINR(finance.serviceFees)}</p>
          </div>
          <div className="rounded-2xl bg-[#141210] border border-[#FAF5EE]/10 p-4">
            <p className="text-[11px] text-[#B8ADA0]">Refunded</p>
            <p className="font-mono text-xl font-semibold text-[#F26D7D] tabular-nums">{formatINR(finance.totalRefunded)}</p>
          </div>
          <div className="rounded-2xl bg-[#141210] border border-[#FAF5EE]/10 p-4">
            <p className="text-[11px] text-[#B8ADA0]">Net Total</p>
            <p className="font-mono text-xl font-semibold text-[#4CC38A] tabular-nums">{formatINR(finance.netTotal)}</p>
          </div>
        </div>
      )}

      {!loading && canEvents && (
        <div id="staff-events" className="space-y-3 scroll-mt-20">
          <h2 className="font-display text-2xl font-medium text-[#FAF5EE] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#E9B95C]" aria-hidden="true" />
            Authorized Events ({events.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {events.map((ev) => (
              <div key={ev.id} className="rounded-2xl bg-[#141210] border border-[#FAF5EE]/10 p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-sm text-[#FAF5EE] truncate">{ev.title}</p>
                  <span className="font-mono text-[10px] rounded-full border border-[#E9B95C]/35 bg-[#E9B95C]/10 px-2.5 py-0.5 uppercase text-[#E9B95C] shrink-0">
                    {ev.status}
                  </span>
                </div>
                <p className="text-xs text-[#B8ADA0]">
                  {formatEventDisplayDate(ev)} · {ev.venue}, {ev.city}
                </p>
                <p className="text-xs font-mono text-[#FAF5EE] tabular-nums">
                  Sold: {ev.totalSold} / {ev.totalCapacity}
                </p>
                {ev.statusNote && (
                  <p className="text-[11px] text-[#E9B95C]">Note: {ev.statusNote}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && canBookings && (
        <div id="staff-bookings" className="space-y-3 scroll-mt-20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-medium text-[#FAF5EE] flex items-center gap-2">
              {canCheckIn ? (
                <QrCode className="w-5 h-5 text-[#E9B95C]" aria-hidden="true" />
              ) : (
                <Ticket className="w-5 h-5 text-[#E9B95C]" aria-hidden="true" />
              )}
              Bookings &amp; Check-In ({filteredBookings.length})
            </h2>
            <input
              type="search"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
              placeholder="Search code, guest name or email…"
              className="rounded-xl bg-[#141210] border border-[#FAF5EE]/15 focus:border-[#E9B95C]/60 focus:outline-none px-4 py-2.5 text-xs text-[#FAF5EE] w-full sm:w-72"
            />
          </div>
          <div className="space-y-2.5">
            {filteredBookings.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl bg-[#141210] border border-[#FAF5EE]/10 hover:border-[#E9B95C]/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
              >
                <div className="text-xs space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                    <span className="rounded-full border border-[#E9B95C]/40 bg-[#E9B95C]/10 px-2.5 py-0.5 text-[#E9B95C]">
                      {b.bookingCode}
                    </span>
                    <span className="rounded-full border border-[#FAF5EE]/15 px-2.5 py-0.5 text-[#FAF5EE] uppercase">
                      {b.status}
                    </span>
                    {b.quantity > 1 && normalizeCheckedInSlots(b).length > 0 && b.status === 'confirmed' && (
                      <span className="rounded-full border border-[#4CC38A]/45 bg-[#4CC38A]/12 px-2.5 py-0.5 text-[#4CC38A]">
                        {normalizeCheckedInSlots(b).length}/{b.quantity} Entered
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#FAF5EE] font-semibold">
                    {b.attendeeName} <span className="font-normal text-[#B8ADA0]">({b.tierName} × {b.quantity})</span>
                  </p>
                  <p className="text-[#B8ADA0]">{b.eventTitle}</p>
                  {b.refundNote && (
                    <p className="text-[11px] text-[#E9B95C]">Note: {b.refundNote}</p>
                  )}
                </div>
                {(canCheckIn || canRefunds) && (
                  <div className="flex flex-wrap gap-2 shrink-0">
                    {canCheckIn && b.status === 'confirmed' && (
                      <button
                        type="button"
                        disabled={busyBookingId === b.id}
                        onClick={() => void handleCheckInById(b.id, `${b.bookingCode} (${b.attendeeName})`)}
                        className="rounded-xl bg-[#4CC38A] hover:bg-[#5FD29B] disabled:opacity-50 text-[#0B0A09] px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        {busyBookingId === b.id ? 'Checking In…' : 'Check In Guest'}
                      </button>
                    )}
                    {canCheckIn && b.status === 'checked_in' && (
                      <button
                        type="button"
                        disabled={busyBookingId === b.id}
                        onClick={() => void handleUndoById(b.id, b.bookingCode)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#FAF5EE]/22 hover:border-[#E9B95C]/50 text-[#FAF5EE] disabled:opacity-50 px-4 py-2.5 text-xs font-medium cursor-pointer"
                      >
                        <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Undo
                      </button>
                    )}
                    {canRefunds && b.status === 'confirmed' && normalizeCheckedInSlots(b).length === 0 && (
                      <button
                        type="button"
                        disabled={busyBookingId === b.id}
                        onClick={async () => {
                          const reason = window.prompt(
                            `Optional refund / reschedule note for ${b.bookingCode} (visible to guest):`,
                            ''
                          );
                          if (reason === null) return;
                          setBusyBookingId(b.id);
                          try {
                            await cancelBookingTransaction(b, 'organizer', reason);
                            setBookings((prev) =>
                              prev.map((row) =>
                                row.id === b.id
                                  ? {
                                      ...row,
                                      status: 'cancelled',
                                      refundStatus: 'refunded',
                                      refundAmount: row.totalAmount,
                                      cancelledBy: 'organizer',
                                      ...(reason.trim() ? { refundNote: reason.trim() } : {}),
                                    }
                                  : row
                              )
                            );
                            void writeAuditLog({
                              actorUid: user.uid,
                              actorEmail: user.email || '',
                              actorRole: isAdmin ? 'admin' : 'staff',
                              action: 'booking.cancel_refund',
                              entityType: 'booking',
                              entityId: b.id,
                              summary: `Cancelled & refunded ${b.bookingCode}${reason.trim() ? ` (${reason.trim()})` : ''}`,
                            });
                            notify(`Cancelled & refunded ${b.bookingCode}.`, 'info');
                            void loadData();
                          } catch (err) {
                            notify(parseFriendlyError(err, 'Could not cancel & refund booking.'), 'error');
                          } finally {
                            setBusyBookingId(null);
                          }
                        }}
                        className="rounded-xl border border-[#F26D7D]/45 text-[#F26D7D] hover:bg-[#F26D7D]/10 disabled:opacity-50 px-4 py-2.5 text-xs font-medium cursor-pointer"
                      >
                        Cancel &amp; Refund
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
            {filteredBookings.length === 0 && (
              <div className="rounded-2xl bg-[#141210] border border-[#FAF5EE]/10 p-6 text-center text-xs text-[#B8ADA0]">
                No matching bookings found.
              </div>
            )}
          </div>
        </div>
      )}

      {!loading && canQueries && (
        <div id="staff-queries" className="space-y-3 scroll-mt-20">
          <h2 className="font-display text-2xl font-medium text-[#FAF5EE] flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#E9B95C]" aria-hidden="true" />
            Support Queries ({queries.length})
          </h2>
          <div className="space-y-3">
            {queries.map((q) => (
              <div key={q.id} className="rounded-2xl bg-[#141210] border border-[#FAF5EE]/10 p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[#E9B95C]">
                    {q.refCode || q.id} · {q.status.toUpperCase()}
                  </span>
                  <span className="text-[#8B7E70]">{formatTimestampIST(q.createdAt)}</span>
                </div>
                <p className="text-[#FAF5EE] font-semibold">
                  {q.name} <span className="font-normal text-[#B8ADA0]">({q.email})</span> — {q.subject || q.eventType}
                </p>
                <p className="text-[#B8ADA0] leading-relaxed">{q.message}</p>
                {canReplyQueries && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={replyDrafts[q.id] || ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="Post staff reply & resolve…"
                      className="flex-1 rounded-xl bg-[#0B0A09] border border-[#FAF5EE]/15 focus:border-[#E9B95C]/60 focus:outline-none px-3.5 py-2.5 text-xs text-[#FAF5EE]"
                    />
                    <button
                      type="button"
                      disabled={busyQueryId === q.id || !(replyDrafts[q.id] || '').trim()}
                      onClick={() => void handleReply(q)}
                      className="rounded-xl bg-[#D93860] hover:bg-[#EC4A72] disabled:opacity-50 text-white px-5 py-2.5 text-xs font-semibold cursor-pointer"
                    >
                      {busyQueryId === q.id ? 'Sending…' : 'Reply'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {scannerOpen && canCheckIn && (
        <QrScannerModal
          bookings={bookings}
          events={events}
          onClose={() => setScannerOpen(false)}
          onLookupBookingByCode={(code, eventId) => fetchBookingByCode(null, code, eventId)}
          onCheckIn={async (id) => {
            await handleCheckInById(id, `booking ${id}`);
          }}
          onCheckInSlot={handleCheckInSlotById}
          onUndoCheckIn={async (id) => {
            await handleUndoById(id, `booking ${id}`);
          }}
          onUndoCheckInSlot={handleUndoSlotById}
          onAdminCancelRefund={
            canRefunds
              ? async (b) => {
                  const reason = window.prompt(
                    `Optional refund / reschedule note for ${b.bookingCode} (visible to guest):`,
                    ''
                  );
                  if (reason === null) return false;
                  await cancelBookingTransaction(b, 'organizer', reason);
                  const cleanNote = reason.trim().slice(0, 300);
                  setBookings((prev) =>
                    prev.map((row) =>
                      row.id === b.id
                        ? {
                            ...row,
                            status: 'cancelled',
                            refundStatus: 'refunded',
                            refundAmount: row.totalAmount,
                            cancelledBy: 'organizer',
                            ...(cleanNote ? { refundNote: cleanNote } : {}),
                          }
                        : row
                    )
                  );
                  void writeAuditLog({
                    actorUid: user.uid,
                    actorEmail: user.email || '',
                    actorRole: isAdmin ? 'admin' : 'staff',
                    action: 'booking.cancel_refund',
                    entityType: 'booking',
                    entityId: b.id,
                    summary: `Cancelled & refunded ${b.bookingCode} via QR scanner${cleanNote ? ` (${cleanNote})` : ''}`,
                  });
                  notify(`Cancelled & refunded ${b.bookingCode}.`, 'info');
                  void loadData();
                  return true;
                }
              : undefined
          }
        />
      )}
    </section>
  );
}
