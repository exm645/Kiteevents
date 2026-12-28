import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Download,
  HelpCircle,
  MessageSquare,
  Send,
  ShieldCheck,
  Ticket,
  User as UserIcon,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  formatEventDate,
  formatEventTime,
  formatINR,
  formatRefundLabel,
  formatTimestampIST,
  normalizeCheckedInSlots,
} from '../lib/domain';
import { parseEventProgramNotes } from '../lib/eventMeta';
import { DEFAULT_FAQS, type FaqItem } from '../lib/faqs';
import { downloadBookingPassPdf } from '../lib/passPdf';
import {
  addQueryMessage,
  fetchCustomerQueries,
  fetchOwnAccountRequests,
  fetchQueryMessages,
  submitAccountRequest,
  submitQuery,
  updateOwnProfile,
} from '../lib/firestoreService';
import { parseFriendlyError } from '../lib/firestoreError';
import { useToast } from '../contexts/ToastContext';
import { FaqSection } from './FaqSection';
import type {
  AccountRequestRecord,
  BookingRecord,
  EventRecord,
  QueryMessageRecord,
  QueryRecord,
  UserProfileRecord,
} from '../types';

type MainTab = 'history' | 'queries' | 'faqs' | 'profile';
type HistoryFilter =
  | 'upcoming'
  | 'purchased'
  | 'active'
  | 'completed'
  | 'past'
  | 'cancelled'
  | 'refund_requests'
  | 'refund_history'
  | 'payments'
  | 'registrations';

interface CustomerDashboardViewProps {
  user: User;
  userProfile: UserProfileRecord | null;
  bookings: BookingRecord[];
  events?: EventRecord[];
  faqs?: FaqItem[];
  loading: boolean;
  highlightedBooking?: BookingRecord | null;
  onDismissHighlight?: () => void;
  onRefreshBookings: () => void;
  onOpenPass: (booking: BookingRecord) => void;
  onCancelBooking: (booking: BookingRecord) => Promise<void>;
  onExploreEvents: () => void;
  onProfileUpdated: () => Promise<void>;
}

const HISTORY_FILTERS: { id: HistoryFilter; label: string }[] = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'purchased', label: 'Purchased Tickets' },
  { id: 'active', label: 'Active Passes' },
  { id: 'completed', label: 'Completed Events' },
  { id: 'past', label: 'Past Events' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'refund_requests', label: 'Refund Requests' },
  { id: 'refund_history', label: 'Refund History' },
  { id: 'payments', label: 'Payment History' },
  { id: 'registrations', label: 'Registration History' },
];

export function CustomerDashboardView({
  user,
  userProfile,
  bookings,
  events = [],
  faqs = DEFAULT_FAQS,
  loading,
  highlightedBooking,
  onDismissHighlight,
  onRefreshBookings,
  onOpenPass,
  onCancelBooking,
  onExploreEvents,
  onProfileUpdated,
}: CustomerDashboardViewProps) {
  const { notify } = useToast();
  const logoSrc = `${import.meta.env.BASE_URL}logo-mark-192.png`;

  const eventById = useMemo(() => {
    const map = new Map<string, EventRecord>();
    for (const ev of events) map.set(ev.id, ev);
    return map;
  }, [events]);

  const [tab, setTab] = useState<MainTab>('history');
  const [filter, setFilter] = useState<HistoryFilter>(highlightedBooking ? 'active' : 'upcoming');
  const [nowMs] = useState(() => Date.now());
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Profile state
  const [displayName, setDisplayName] = useState(userProfile?.displayName || user.displayName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [profileSaving, setProfileSaving] = useState(false);

  // Account Requests (DPDP closure / export / correction)
  const [accountRequests, setAccountRequests] = useState<AccountRequestRecord[]>([]);
  const [reqType, setReqType] = useState<AccountRequestRecord['requestType']>('closure');
  const [reqReason, setReqReason] = useState('');
  const [reqSubmitting, setReqSubmitting] = useState(false);

  // Queries & threaded replies
  const [queries, setQueries] = useState<QueryRecord[]>([]);
  const [queriesLoading, setQueriesLoading] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [newEventType, setNewEventType] = useState('Booking & Ticket Support');
  const [newPhone, setNewPhone] = useState(userProfile?.phone || '');
  const [newMessage, setNewMessage] = useState('');
  const [querySubmitting, setQuerySubmitting] = useState(false);
  const [expandedQueryId, setExpandedQueryId] = useState<string | null>(null);
  const [messagesByQuery, setMessagesByQuery] = useState<Record<string, QueryMessageRecord[]>>({});
  const [followUpDrafts, setFollowUpDrafts] = useState<Record<string, string>>({});
  const [followUpSending, setFollowUpSending] = useState(false);

  useEffect(() => {
    setDisplayName(userProfile?.displayName || user.displayName || '');
    setPhone(userProfile?.phone || '');
  }, [userProfile, user.displayName]);

  useEffect(() => {
    if (highlightedBooking) {
      setTab('history');
      setFilter('active');
    }
  }, [highlightedBooking]);

  const loadCustomerQueries = useCallback(async () => {
    setQueriesLoading(true);
    try {
      const items = await fetchCustomerQueries(user.uid);
      setQueries(items);
    } catch (err) {
      console.warn('Could not load customer queries:', err);
    } finally {
      setQueriesLoading(false);
    }
  }, [user.uid]);

  const loadAccountRequests = useCallback(async () => {
    try {
      const items = await fetchOwnAccountRequests(user.uid);
      setAccountRequests(items);
    } catch (err) {
      console.warn('Could not load account requests:', err);
    }
  }, [user.uid]);

  useEffect(() => {
    if (tab === 'queries') void loadCustomerQueries();
    if (tab === 'profile') void loadAccountRequests();
  }, [tab, loadCustomerQueries, loadAccountRequests]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      const eventTime = new Date(b.eventStartAt).getTime();
      const isPast = !Number.isNaN(eventTime) && eventTime < nowMs;
      switch (filter) {
        case 'upcoming':
          return b.status === 'confirmed' && !isPast;
        case 'purchased':
          return b.status !== 'cancelled';
        case 'active':
          return b.status === 'confirmed';
        case 'completed':
          return b.status === 'checked_in';
        case 'past':
          return isPast || b.status === 'checked_in';
        case 'cancelled':
          return b.status === 'cancelled';
        case 'refund_requests':
          return b.status === 'cancelled' && b.refundStatus === 'requested';
        case 'refund_history':
          return b.status === 'cancelled' && (b.refundStatus === 'requested' || b.refundStatus === 'refunded');
        case 'payments':
        case 'registrations':
          return true;
      }
    });
  }, [bookings, filter, nowMs]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (displayName.trim().length < 2) {
      notify('Display name must be at least 2 characters.', 'error');
      return;
    }
    setProfileSaving(true);
    try {
      await updateOwnProfile(user.uid, { displayName, phone });
      await onProfileUpdated();
      notify('Profile updated.', 'success');
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not update profile.'), 'error');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleAccountRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reqReason.trim().length < 8) {
      notify('Please briefly describe your request (at least 8 characters).', 'error');
      return;
    }
    setReqSubmitting(true);
    try {
      await submitAccountRequest({
        uid: user.uid,
        email: user.email || '',
        displayName: displayName || user.displayName || 'Customer',
        requestType: reqType,
        reason: reqReason,
      });
      setReqReason('');
      notify('Your request has been logged for Admin review.', 'success');
      await loadAccountRequests();
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not submit request.'), 'error');
    } finally {
      setReqSubmitting(false);
    }
  };

  const handleSubmitCustomerQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newMessage.trim().length < 10) {
      notify('Please describe your query in at least 10 characters.', 'error');
      return;
    }
    if (newPhone.replace(/\D/g, '').length < 7) {
      notify('Please enter a valid contact phone number.', 'error');
      return;
    }
    setQuerySubmitting(true);
    try {
      const res = await submitQuery(
        {
          name: displayName || user.displayName || 'Customer',
          email: user.email || '',
          phone: newPhone,
          eventType: newEventType,
          subject: newSubject || newEventType,
          message: newMessage,
        },
        user.uid
      );
      setNewSubject('');
      setNewMessage('');
      notify(`Support ticket ${res.refCode} submitted!`, 'success');
      await loadCustomerQueries();
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not submit query.'), 'error');
    } finally {
      setQuerySubmitting(false);
    }
  };

  const handleExpandQuery = async (queryId: string) => {
    if (expandedQueryId === queryId) {
      setExpandedQueryId(null);
      return;
    }
    setExpandedQueryId(queryId);
    try {
      const msgs = await fetchQueryMessages(queryId);
      setMessagesByQuery((prev) => ({ ...prev, [queryId]: msgs }));
    } catch (err) {
      console.warn('Could not load query messages:', err);
    }
  };

  const handleSendFollowUp = async (q: QueryRecord) => {
    const body = (followUpDrafts[q.id] || '').trim();
    if (!body || followUpSending) return;
    setFollowUpSending(true);
    try {
      await addQueryMessage({
        queryId: q.id,
        senderUid: user.uid,
        senderName: displayName || user.displayName || user.email || 'Customer',
        senderRole: 'customer',
        body,
        nextStatus: 'open',
      });
      setFollowUpDrafts((prev) => ({ ...prev, [q.id]: '' }));
      const msgs = await fetchQueryMessages(q.id);
      setMessagesByQuery((prev) => ({ ...prev, [q.id]: msgs }));
      await loadCustomerQueries();
      notify('Follow-up message sent.', 'success');
    } catch (err) {
      notify(parseFriendlyError(err, 'Could not send follow-up message.'), 'error');
    } finally {
      setFollowUpSending(false);
    }
  };

  const handleDownloadPdf = async (b: BookingRecord) => {
    if (downloadingId) return;
    setDownloadingId(b.id);
    try {
      await downloadBookingPassPdf(b);
      notify(`Downloaded PDF pass for ${b.bookingCode}.`, 'success');
    } catch (err) {
      console.error('PDF generation failed:', err);
      notify('Could not generate PDF pass right now. Please try again.', 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleConfirmedCancel = async (b: BookingRecord) => {
    if (cancellingId) return;
    setCancellingId(b.id);
    try {
      await onCancelBooking(b);
      setConfirmCancelId(null);
    } catch {
      setConfirmCancelId(null);
    } finally {
      setCancellingId(null);
    }
  };

  const stats = useMemo(() => {
    const activeCount = bookings.filter((b) => b.status === 'confirmed').length;
    const completedCount = bookings.filter((b) => b.status === 'checked_in').length;
    const cancelledCount = bookings.filter((b) => b.status === 'cancelled').length;
    const openRefunds = bookings.filter((b) => b.status === 'cancelled' && b.refundStatus === 'requested').length;
    return { activeCount, completedCount, cancelledCount, openRefunds };
  }, [bookings]);

  return (
    <section className="max-w-[1280px] mx-auto px-5 md:px-10 py-10 md:py-14 space-y-8">
      {/* Branded Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-6 border-b border-[#F6F1F8]/10">
        <div className="flex items-center gap-4">
          <img
            src={logoSrc}
            alt="JASHNIKA EVENTS logo"
            width={52}
            height={52}
            className="w-13 h-13 rounded-lg border border-[#F3BF48]/40 bg-[#14091E] object-cover shrink-0"
          />
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#F3BF48]">
              Customer Dashboard
            </p>
            <h1 className="font-display text-3xl md:text-4xl font-bold text-[#F6F1F8]">
              Welcome, {displayName.split(' ')[0] || 'Guest'}
            </h1>
            <p className="text-xs text-[#B8A9C7] mt-0.5">{user.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onRefreshBookings}
            className="border border-[#F6F1F8]/20 px-4 py-2 text-xs text-[#E3D9EC] hover:border-[#F3BF48] cursor-pointer"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={onExploreEvents}
            className="bg-[#E00087] hover:bg-[#F51D9E] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            Browse Events
          </button>
        </div>
      </div>

      {/* Quick KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {[
          { label: 'Active Passes', value: stats.activeCount, icon: Ticket },
          { label: 'Completed Events', value: stats.completedCount, icon: CheckCircle2 },
          { label: 'Cancelled Bookings', value: stats.cancelledCount, icon: AlertTriangle },
          { label: 'Pending Refunds', value: stats.openRefunds, icon: CreditCard },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-[#281035]/80 border border-[#F6F1F8]/10 p-4 space-y-1">
            <p className="text-[11px] text-[#B8A9C7] flex items-center gap-1.5">
              <kpi.icon className="w-3.5 h-3.5 text-[#F3BF48]" aria-hidden="true" />
              {kpi.label}
            </p>
            <p className="font-mono text-2xl font-bold text-[#F6F1F8] tabular-nums">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Main Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#F6F1F8]/10 pb-3">
        {[
          { id: 'history' as MainTab, label: 'Tickets, Payments & History', icon: Ticket },
          { id: 'queries' as MainTab, label: 'Support Queries & Threads', icon: MessageSquare },
          { id: 'profile' as MainTab, label: 'Profile & Account Rights', icon: UserIcon },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
              tab === t.id
                ? 'bg-[#E00087] border-[#E00087] text-white'
                : 'bg-[#281035] border-[#F6F1F8]/15 text-[#E3D9EC] hover:border-[#F3BF48]'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" aria-hidden="true" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab: History */}
      {tab === 'history' && (
        <div className="space-y-5">
          {highlightedBooking && (
            <div
              role="status"
              className="bg-emerald-950/50 border border-emerald-400/50 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  Booking Confirmed · New Pass Ready
                </p>
                <p className="text-sm text-[#F6F1F8]">
                  <strong>{highlightedBooking.eventTitle}</strong> — {highlightedBooking.tierName} ×{' '}
                  {highlightedBooking.quantity} ({highlightedBooking.bookingCode})
                </p>
                <p className="text-[11px] text-[#B8A9C7]">
                  {highlightedBooking.paymentStatus === 'verified'
                    ? 'Payment verified.'
                    : 'Preview Mode — No charge was made.'}{' '}
                  Download your printable PDF with unique scannable QR code(s) below.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  disabled={downloadingId === highlightedBooking.id}
                  onClick={() => void handleDownloadPdf(highlightedBooking)}
                  className="inline-flex items-center gap-1.5 bg-[#F3BF48] hover:bg-[#F8D477] disabled:opacity-60 text-[#14091E] px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  {downloadingId === highlightedBooking.id ? 'Generating PDF…' : 'Download PDF Pass'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPass(highlightedBooking)}
                  className="border border-emerald-300/50 text-emerald-200 hover:bg-emerald-400/10 px-3.5 py-2 text-xs cursor-pointer"
                >
                  View QR
                </button>
                {onDismissHighlight && (
                  <button
                    type="button"
                    onClick={onDismissHighlight}
                    className="text-xs text-[#B8A9C7] hover:text-[#F6F1F8] px-2 cursor-pointer"
                  >
                    Dismiss
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {HISTORY_FILTERS.map((hf) => (
              <button
                key={hf.id}
                type="button"
                onClick={() => setFilter(hf.id)}
                className={`px-3 py-1.5 text-[11px] border transition-colors cursor-pointer ${
                  filter === hf.id
                    ? 'border-[#F3BF48] bg-[#F3BF48]/15 text-[#F3BF48] font-semibold'
                    : 'border-[#F6F1F8]/12 bg-[#14091E] text-[#B8A9C7] hover:text-[#F6F1F8]'
                }`}
              >
                {hf.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[0, 1].map((i) => (
                <div key={i} className="h-28 bg-[#281035] animate-pulse border border-[#F6F1F8]/10" />
              ))}
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="bg-[#281035]/60 border border-[#F6F1F8]/10 p-10 text-center space-y-3">
              <p className="font-display text-xl text-[#F6F1F8]">No records in this view</p>
              <p className="text-xs text-[#B8A9C7]">
                Bookings matching &ldquo;{HISTORY_FILTERS.find((h) => h.id === filter)?.label}&rdquo; will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBookings.map((b) => {
                const isNew = highlightedBooking?.id === b.id;
                const isConfirming = confirmCancelId === b.id;
                return (
                  <article
                    key={b.id}
                    className={`bg-[#281035]/80 border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                      isNew ? 'border-emerald-400/60 ring-1 ring-emerald-400/30' : 'border-[#F6F1F8]/12'
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                        {isNew && (
                          <span className="bg-emerald-500/20 border border-emerald-400/60 px-2 py-0.5 text-emerald-300 font-semibold">
                            NEW
                          </span>
                        )}
                        <span className="border border-[#F3BF48]/40 px-2 py-0.5 text-[#F3BF48]">
                          {b.bookingCode}
                        </span>
                        <span className="border border-[#F6F1F8]/15 px-2 py-0.5 text-[#E3D9EC] uppercase">
                          {b.status}
                        </span>
                        {b.quantity > 1 && normalizeCheckedInSlots(b).length > 0 && b.status === 'confirmed' && (
                          <span className="border border-emerald-400/50 bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                            {normalizeCheckedInSlots(b).length}/{b.quantity} Entered
                          </span>
                        )}
                        <span className="border border-[#8E24DB]/40 px-2 py-0.5 text-[#E3D9EC]">
                          {b.paymentStatus === 'verified' ? 'Paid' : 'Preview — No Charge'}
                        </span>
                        {b.status === 'cancelled' && (
                          <span className="text-[#FF6B8B]">{formatRefundLabel(b)}</span>
                        )}
                      </div>
                      <h2 className="font-display text-2xl font-bold text-[#F6F1F8] truncate">
                        {b.eventTitle}
                      </h2>
                      <p className="text-xs text-[#B8A9C7]">
                        {b.eventVenue} · {b.eventCity} · {formatEventDate(b.eventStartAt)}
                        {formatEventTime(b.eventStartAt) ? ` · ${formatEventTime(b.eventStartAt)}` : ''}
                      </p>
                      <p className="text-xs text-[#E3D9EC] font-mono">
                        {b.tierName} × {b.quantity} · Subtotal {formatINR(b.subtotal)} · Fee{' '}
                        {formatINR(b.serviceFee)} · GST {formatINR(b.taxAmount)} · Total{' '}
                        <strong>{formatINR(b.totalAmount)}</strong>
                      </p>
                      <p className="text-[11px] text-[#9582AA]">
                        Purchased: {formatTimestampIST(b.createdAt)} · Booking ID: {b.id}
                      </p>
                      {(() => {
                        const ev = eventById.get(b.eventId);
                        const evExt = ev ? parseEventProgramNotes(ev.programNotes).details : null;
                        const hasNotice = Boolean(
                          b.refundNote ||
                            ev?.statusNote ||
                            ev?.status === 'postponed' ||
                            ev?.status === 'cancelled' ||
                            evExt?.refundPolicyNote ||
                            evExt?.reschedulePolicyNote
                        );
                        if (!hasNotice) return null;
                        return (
                          <div className="mt-2 rounded bg-[#14091E] border border-[#F3BF48]/30 p-2.5 text-[11px] space-y-1">
                            {(ev?.status === 'postponed' || ev?.status === 'cancelled') && (
                              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#F3BF48]">
                                Event Update: {ev.status}
                              </p>
                            )}
                            {ev?.statusNote && (
                              <p className="text-[#FAF5EE]">
                                <strong className="text-[#F3BF48]">Official Event Note:</strong> {ev.statusNote}
                              </p>
                            )}
                            {b.refundNote && (
                              <p className="text-[#E3D9EC]">
                                <strong className="text-[#F3BF48]">Refund / Reschedule Note:</strong> {b.refundNote}
                              </p>
                            )}
                            {!ev?.statusNote && !b.refundNote && evExt?.reschedulePolicyNote && (
                              <p className="text-[#B8A9C7]">
                                <strong className="text-[#E3D9EC]">Reschedule Info:</strong> {evExt.reschedulePolicyNote}
                              </p>
                            )}
                            {!b.refundNote && evExt?.refundPolicyNote && (
                              <p className="text-[#B8A9C7]">
                                <strong className="text-[#E3D9EC]">Refund Info:</strong> {evExt.refundPolicyNote}
                              </p>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={downloadingId === b.id}
                        onClick={() => void handleDownloadPdf(b)}
                        className="inline-flex items-center gap-1.5 bg-[#F3BF48] hover:bg-[#F8D477] disabled:opacity-60 text-[#14091E] px-3.5 py-2 text-xs font-semibold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        {downloadingId === b.id ? 'Generating…' : 'Download PDF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenPass(b)}
                        className="border border-[#F3BF48]/45 text-[#F3BF48] hover:bg-[#F3BF48]/10 px-3.5 py-2 text-xs font-medium cursor-pointer"
                      >
                        View QR Pass
                      </button>
                      {b.status === 'confirmed' && normalizeCheckedInSlots(b).length === 0 && (
                        isConfirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={cancellingId === b.id}
                              onClick={() => void handleConfirmedCancel(b)}
                              className="bg-[#FF6B8B] text-[#14091E] px-3 py-2 text-xs font-semibold disabled:opacity-60 cursor-pointer"
                            >
                              {cancellingId === b.id ? 'Cancelling…' : 'Confirm Cancel'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="text-xs text-[#B8A9C7] hover:text-[#F6F1F8] px-1.5 cursor-pointer"
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={cancellingId !== null}
                            onClick={() => setConfirmCancelId(b.id)}
                            className="border border-[#FF6B8B]/40 text-[#FF6B8B] hover:bg-[#FF6B8B]/10 disabled:opacity-50 px-3.5 py-2 text-xs cursor-pointer"
                          >
                            Cancel &amp; Refund
                          </button>
                        )
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab: Support Queries & Threads */}
      {tab === 'queries' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmitCustomerQuery}
            className="lg:col-span-5 bg-[#281035]/80 border border-[#F6F1F8]/12 p-5 space-y-4"
          >
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">Raise a Support Query</h2>
            <p className="text-xs text-[#B8A9C7]">
              Each query receives a unique tracking reference (QRY-XXXXXX) with full thread history.
            </p>
            <div>
              <label className="block text-xs text-[#B8A9C7] mb-1">Category</label>
              <select
                value={newEventType}
                onChange={(e) => setNewEventType(e.target.value)}
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]"
              >
                <option>Booking &amp; Ticket Support</option>
                <option>Refund &amp; Cancellation</option>
                <option>Event Timing / Venue Query</option>
                <option>Kite Festival 2027 Waitlist</option>
                <option>Grievance / Escalation</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#B8A9C7] mb-1">Subject</label>
              <input
                type="text"
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                placeholder="Short summary of your question"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#B8A9C7] mb-1">Phone / WhatsApp</label>
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#B8A9C7] mb-1">Message</label>
              <textarea
                rows={4}
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Include booking code if applicable…"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]"
              />
            </div>
            <button
              type="submit"
              disabled={querySubmitting}
              className="w-full bg-[#E00087] hover:bg-[#F51D9E] disabled:opacity-60 text-white py-2.5 text-xs font-semibold cursor-pointer"
            >
              {querySubmitting ? 'Submitting…' : 'Submit Support Query'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">
              Your Query History ({queries.length})
            </h2>
            {queriesLoading ? (
              <p className="text-xs text-[#B8A9C7]">Loading your queries…</p>
            ) : queries.length === 0 ? (
              <div className="bg-[#281035]/60 border border-[#F6F1F8]/10 p-8 text-center text-xs text-[#B8A9C7]">
                No support queries submitted yet.
              </div>
            ) : (
              queries.map((q) => {
                const isExpanded = expandedQueryId === q.id;
                const msgs = messagesByQuery[q.id] || [];
                return (
                  <div key={q.id} className="bg-[#281035]/80 border border-[#F6F1F8]/12 p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                          <span className="border border-[#F3BF48]/40 px-2 py-0.5 text-[#F3BF48]">
                            {q.refCode || q.id}
                          </span>
                          <span className="border border-[#F6F1F8]/15 px-2 py-0.5 text-[#E3D9EC] uppercase">
                            {q.status.replace('_', ' ')}
                          </span>
                          {q.escalated && (
                            <span className="bg-[#E00087]/25 border border-[#E00087] px-2 py-0.5 text-white">
                              ESCALATED
                            </span>
                          )}
                        </div>
                        <p className="font-semibold text-sm text-[#F6F1F8] mt-1">
                          {q.subject || q.eventType}
                        </p>
                        <p className="text-xs text-[#B8A9C7] mt-1">{q.message}</p>
                        <p className="text-[10px] text-[#9582AA] mt-1">
                          Created: {formatTimestampIST(q.createdAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleExpandQuery(q.id)}
                        className="border border-[#F6F1F8]/20 px-3 py-1.5 text-[11px] text-[#F3BF48] hover:border-[#F3BF48] cursor-pointer"
                      >
                        {isExpanded ? 'Hide Thread' : 'View / Reply'}
                      </button>
                    </div>

                    {q.replyMessage && !isExpanded && (
                      <div className="bg-[#14091E] border-l-2 border-[#F3BF48] p-3 text-xs text-[#E3D9EC]">
                        <span className="font-mono text-[10px] text-[#F3BF48] block mb-0.5">
                          Latest reply ({q.repliedBy || 'Support'}):
                        </span>
                        {q.replyMessage}
                      </div>
                    )}

                    {isExpanded && (
                      <div className="pt-3 border-t border-[#F6F1F8]/10 space-y-3">
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {q.replyMessage && msgs.length === 0 && (
                            <div className="bg-[#14091E] border border-[#F3BF48]/30 p-3 text-xs text-[#E3D9EC]">
                              <p className="font-mono text-[10px] text-[#F3BF48] mb-1">
                                {q.repliedBy || 'Support'} · Official Reply
                              </p>
                              <p>{q.replyMessage}</p>
                            </div>
                          )}
                          {msgs.map((m) => (
                            <div
                              key={m.id}
                              className={`p-3 text-xs border ${
                                m.senderRole === 'customer'
                                  ? 'bg-[#14091E] border-[#F6F1F8]/12 ml-4'
                                  : 'bg-[#311542] border-[#F3BF48]/35 mr-4'
                              }`}
                            >
                              <p className="font-mono text-[10px] text-[#F3BF48] mb-1">
                                {m.senderName} ({m.senderRole}) · {formatTimestampIST(m.createdAt)}
                              </p>
                              <p className="text-[#E3D9EC]">{m.body}</p>
                            </div>
                          ))}
                          {msgs.length === 0 && !q.replyMessage && (
                            <p className="text-xs text-[#9582AA]">No replies yet. Our desk will respond shortly.</p>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={followUpDrafts[q.id] || ''}
                            onChange={(e) =>
                              setFollowUpDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            placeholder="Write a follow-up message…"
                            className="flex-1 bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]"
                          />
                          <button
                            type="button"
                            disabled={followUpSending || !(followUpDrafts[q.id] || '').trim()}
                            onClick={() => void handleSendFollowUp(q)}
                            className="inline-flex items-center gap-1.5 bg-[#E00087] text-white px-3.5 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" aria-hidden="true" />
                            Send
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Tab: FAQs & Help */}
      {tab === 'faqs' && (
        <div className="bg-[#281035]/60 border border-[#F6F1F8]/12 p-5 md:p-7">
          <FaqSection
            faqs={faqs}
            compact
            title="Customer Help & FAQs"
            eyebrow="Instant Answers"
            onContactSupport={() => setTab('queries')}
          />
        </div>
      )}

      {/* Tab: Profile & Account Closure */}
      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <form
            onSubmit={handleSaveProfile}
            className="bg-[#281035]/80 border border-[#F6F1F8]/12 p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">Profile Details</h2>
            <div>
              <label className="block text-xs text-[#B8A9C7] mb-1">Display Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2.5 text-sm text-[#F6F1F8]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#B8A9C7] mb-1">Verified Email (read-only)</label>
              <input
                type="email"
                value={user.email || ''}
                readOnly
                className="w-full bg-[#14091E]/60 border border-[#F6F1F8]/10 px-3 py-2.5 text-sm text-[#9582AA]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#B8A9C7] mb-1">Phone / WhatsApp (optional)</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2.5 text-sm text-[#F6F1F8]"
              />
            </div>
            <div className="flex items-start gap-2 bg-[#14091E] border border-[#F3BF48]/25 p-3 text-[11px] text-[#E3D9EC]">
              <ShieldCheck className="w-4 h-4 text-[#F3BF48] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Password changes &amp; 2FA are managed directly inside your Google Account settings
                because this platform uses passwordless Google Sign-In.
              </span>
            </div>
            <button
              type="submit"
              disabled={profileSaving}
              className="bg-[#E00087] hover:bg-[#F51D9E] text-white px-5 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {profileSaving ? 'Saving…' : 'Save Profile'}
            </button>
          </form>

          <div className="bg-[#281035]/80 border border-[#F6F1F8]/12 p-6 space-y-5">
            <h2 className="font-display text-2xl font-bold text-[#F6F1F8]">
              DPDP Data &amp; Account Requests
            </h2>
            <form onSubmit={handleAccountRequest} className="space-y-3">
              <div>
                <label className="block text-xs text-[#B8A9C7] mb-1">Request Type</label>
                <select
                  value={reqType}
                  onChange={(e) => setReqType(e.target.value as AccountRequestRecord['requestType'])}
                  className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]"
                >
                  <option value="closure">Request Account Closure / Deletion</option>
                  <option value="data_export">Request Personal Data Export</option>
                  <option value="data_correction">Request Data Correction</option>
                </select>
              </div>
              <textarea
                rows={3}
                value={reqReason}
                onChange={(e) => setReqReason(e.target.value)}
                placeholder="Share details so Admin can process your request accurately…"
                className="w-full bg-[#14091E] border border-[#F6F1F8]/15 px-3 py-2 text-xs text-[#F6F1F8]"
              />
              <button
                type="submit"
                disabled={reqSubmitting}
                className="border border-[#F3BF48]/50 text-[#F3BF48] hover:bg-[#F3BF48]/10 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                {reqSubmitting ? 'Submitting…' : 'Submit Privacy Request'}
              </button>
            </form>

            {accountRequests.length > 0 && (
              <div className="pt-4 border-t border-[#F6F1F8]/10 space-y-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F3BF48]">
                  Submitted Requests
                </p>
                {accountRequests.map((r) => (
                  <div key={r.id} className="bg-[#14091E] border border-[#F6F1F8]/10 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#F6F1F8] capitalize">
                        {r.requestType.replace('_', ' ')}
                      </span>
                      <span className="font-mono text-[10px] text-[#F3BF48] uppercase">{r.status}</span>
                    </div>
                    <p className="text-[#B8A9C7]">{r.reason}</p>
                    {r.resolutionNote && (
                      <p className="text-emerald-300 text-[11px]">Admin Note: {r.resolutionNote}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
