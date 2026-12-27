import { useCallback, useEffect, useState } from 'react';
import { Calendar, MessageSquare, QrCode, ShieldCheck, Ticket, Undo2, UserCog } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  computeFinancialSummary,
  formatEventDisplayDate,
  formatINR,
  formatTimestampIST,
} from '../lib/domain';
import {
  checkInBooking,
  fetchAllBookingsForAdmin,
  fetchAllEventsForAdmin,
  fetchQueries,
  replyToQuery,
  undoCheckInBooking,
  writeAuditLog,
} from '../lib/firestoreService';
import { parseFriendlyError } from '../lib/firestoreError';
import { useToast } from '../contexts/ToastContext';
import type { BookingRecord, EventRecord, QueryRecord, StaffPermission, StaffRecord } from '../types';

interface StaffDashboardViewProps {
  user: User;
  isAdmin: boolean;
  staffRecord: StaffRecord | null;
  hasPermission: (perm: StaffPermission) => boolean;
}

export function StaffDashboardView({
  user,
  isAdmin,
  staffRecord,
  hasPermission,
}: StaffDashboardViewProps) {
  const { notify } = useToast();
  const logoSrc = `${import.meta.env.BASE_URL}logo-mark-192.png`;

  const canEvents = hasPermission('events.view') || hasPermission('events.manage');
  const canBookings = hasPermission('bookings.view') || hasPermission('checkin.manage') || hasPermission('refunds.view');
  const canCheckIn = hasPermission('checkin.manage');
  const canQueries = hasPermission('queries.view') || hasPermission('queries.reply');
  const canReplyQueries = hasPermission('queries.reply');
  const canReports = hasPermission('reports.view');

  const [events, setEvents] = useState<EventRecord[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [queries, setQueries] = useState<QueryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [lookupCode, setLookupCode] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [evList, bkgList, qryList] = await Promise.all([
        canEvents ? fetchAllEventsForAdmin().catch(() => []) : Promise.resolve([]),
        canBookings || canReports ? fetchAllBookingsForAdmin().catch(() => []) : Promise.resolve([]),
        canQueries ? fetchQueries().catch(() => []) : Promise.resolve([]),
      ]);
      setEvents(evList);
      setBookings(bkgList);
      setQueries(qryList);
    } finally {
      setLoading(false);
    }
  }, [canEvents, canBookings, canReports, canQueries]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCheckIn = async (b: BookingRecord) => {
    try {
      await checkInBooking(b.id);
      await writeAuditLog({
        actorUid: user.uid,
        actorEmail: user.email || '',
        actorRole: isAdmin ? 'admin' : 'staff',
        action: 'booking.checkin',
        entityType: 'booking',
        entityId: b.id,
        summary: `Checked in ${b.bookingCode} (${b.attendeeName})`,
      });
      notify(`Checked in ${b.bookingCode}.`, 'success');
      await loadData();
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not check in booking.'), 'error');
    }
  };

  const handleUndo = async (b: BookingRecord) => {
    try {
      await undoCheckInBooking(b.id);
      notify(`Reverted check-in for ${b.bookingCode}.`, 'info');
      await loadData();
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not revert check-in.'), 'error');
    }
  };

  const handleReply = async (q: QueryRecord) => {
    const body = (replyDrafts[q.id] || '').trim();
    if (!body) return;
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

  return (
    <section className="max-w-[1280px] mx-auto px-5 md:px-10 py-10 md:py-14 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#F6F1F8]/10">
        <div className="flex items-center gap-4">
          <img
            src={logoSrc}
            alt="JASHNIKA EVENTS logo"
            width={50}
            height={50}
            className="w-12 h-12 rounded-lg border border-[#F3BF48]/40 bg-[#14091E] object-cover"
          />
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#F3BF48] flex items-center gap-1.5">
              <UserCog className="w-3.5 h-3.5" aria-hidden="true" />
              Staff Operations Dashboard
            </p>
            <h1 className="font-display text-3xl font-bold text-[#F6F1F8]">
              {staffRecord?.title || (isAdmin ? 'Admin Preview of Staff Desk' : 'Event Staff')}
            </h1>
            <p className="text-xs text-[#B8A9C7]">{user.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(staffRecord?.permissions || (isAdmin ? ['All Admin Permissions'] : [])).map((p) => (
            <span
              key={p}
              className="font-mono text-[10px] border border-[#F3BF48]/35 bg-[#14091E] px-2.5 py-1 text-[#F3BF48]"
            >
              {p}
            </span>
          ))}
        </div>
      </div>

      {!canEvents && !canBookings && !canQueries && !canReports && (
        <div className="bg-[#281035] border border-[#F3BF48]/35 p-8 text-center space-y-2">
          <ShieldCheck className="w-7 h-7 text-[#F3BF48] mx-auto" aria-hidden="true" />
          <p className="font-display text-xl text-[#F6F1F8]">No Operational Modules Assigned</p>
          <p className="text-xs text-[#B8A9C7]">
            Ask Admin to grant specific permissions inside the unified Admin Dashboard.
          </p>
        </div>
      )}

      {loading && <p className="text-xs text-[#B8A9C7] font-mono">Loading authorized staff modules…</p>}

      {!loading && canReports && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          <div className="bg-[#281035]/80 border border-[#F6F1F8]/10 p-4">
            <p className="text-[11px] text-[#B8A9C7]">Gross Revenue</p>
            <p className="font-mono text-xl font-bold text-[#F6F1F8]">{formatINR(finance.grossTotal)}</p>
          </div>
          <div className="bg-[#281035]/80 border border-[#F6F1F8]/10 p-4">
            <p className="text-[11px] text-[#B8A9C7]">Service Fees</p>
            <p className="font-mono text-xl font-bold text-[#F6F1F8]">{formatINR(finance.serviceFees)}</p>
          </div>
          <div className="bg-[#281035]/80 border border-[#F6F1F8]/10 p-4">
            <p className="text-[11px] text-[#B8A9C7]">Refunded</p>
            <p className="font-mono text-xl font-bold text-[#FF6B8B]">{formatINR(finance.totalRefunded)}</p>
          </div>
          <div className="bg-[#281035]/80 border border-[#F6F1F8]/10 p-4">
            <p className="text-[11px] text-[#B8A9C7]">Net Total</p>
            <p className="font-mono text-xl font-bold text-emerald-300">{formatINR(finance.netTotal)}</p>
          </div>
        </div>
      )}

      {!loading && canEvents && (
        <div className="space-y-3">
          <h2 className="font-display text-2xl font-bold text-[#F6F1F8] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#F3BF48]" aria-hidden="true" />
            Authorized Events ({events.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {events.map((ev) => (
              <div key={ev.id} className="bg-[#281035]/80 border border-[#F6F1F8]/12 p-4 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-sm text-[#F6F1F8]">{ev.title}</p>
                  <span className="font-mono text-[10px] border border-[#F6F1F8]/15 px-2 py-0.5 uppercase text-[#F3BF48]">
                    {ev.status}
                  </span>
                </div>
                <p className="text-xs text-[#B8A9C7]">
                  {formatEventDisplayDate(ev)} · {ev.venue}, {ev.city}
                </p>
                <p className="text-xs font-mono text-[#E3D9EC]">
                  Sold: {ev.totalSold} / {ev.totalCapacity}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && canBookings && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8] flex items-center gap-2">
              {canCheckIn ? (
                <QrCode className="w-5 h-5 text-[#F3BF48]" aria-hidden="true" />
              ) : (
                <Ticket className="w-5 h-5 text-[#F3BF48]" aria-hidden="true" />
              )}
              Bookings &amp; Check-In ({filteredBookings.length})
            </h2>
            <input
              type="search"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
              placeholder="Search code, guest name or email…"
              className="bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8] w-full sm:w-64"
            />
          </div>
          <div className="space-y-2">
            {filteredBookings.map((b) => (
              <div
                key={b.id}
                className="bg-[#281035]/80 border border-[#F6F1F8]/12 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="text-xs space-y-0.5">
                  <p className="font-mono text-[#F3BF48]">
                    {b.bookingCode} · <span className="text-[#E3D9EC] uppercase">{b.status}</span>
                  </p>
                  <p className="text-[#F6F1F8] font-semibold">
                    {b.attendeeName} ({b.tierName} × {b.quantity})
                  </p>
                  <p className="text-[#B8A9C7]">{b.eventTitle}</p>
                </div>
                {canCheckIn && (
                  <div className="flex gap-2">
                    {b.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => void handleCheckIn(b)}
                        className="bg-emerald-500 hover:bg-emerald-400 text-[#14091E] px-3.5 py-2 text-xs font-semibold cursor-pointer"
                      >
                        Check In Guest
                      </button>
                    )}
                    {b.status === 'checked_in' && (
                      <button
                        type="button"
                        onClick={() => void handleUndo(b)}
                        className="inline-flex items-center gap-1 border border-[#F6F1F8]/25 text-[#E3D9EC] px-3 py-2 text-xs cursor-pointer"
                      >
                        <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Undo
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
            {filteredBookings.length === 0 && (
              <p className="text-xs text-[#B8A9C7] py-4">No matching bookings found.</p>
            )}
          </div>
        </div>
      )}

      {!loading && canQueries && (
        <div className="space-y-3">
          <h2 className="font-display text-2xl font-bold text-[#F6F1F8] flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#F3BF48]" aria-hidden="true" />
            Support Queries ({queries.length})
          </h2>
          <div className="space-y-3">
            {queries.map((q) => (
              <div key={q.id} className="bg-[#281035]/80 border border-[#F6F1F8]/12 p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[#F3BF48]">
                    {q.refCode || q.id} · {q.status.toUpperCase()}
                  </span>
                  <span className="text-[#9582AA]">{formatTimestampIST(q.createdAt)}</span>
                </div>
                <p className="text-[#F6F1F8] font-semibold">
                  {q.name} ({q.email}) — {q.subject || q.eventType}
                </p>
                <p className="text-[#B8A9C7]">{q.message}</p>
                {canReplyQueries && (
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={replyDrafts[q.id] || ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="Post staff reply & resolve…"
                      className="flex-1 bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleReply(q)}
                      className="bg-[#E00087] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                    >
                      Reply
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
