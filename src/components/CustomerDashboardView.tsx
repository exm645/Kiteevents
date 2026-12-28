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
  { id: 'active', label: 'Active Passes' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'refund_requests', label: 'Refund Requests' },
  { id: 'refund_history', label: 'Refund History' },
  { id: 'purchased', label: 'Purchased' },
  { id: 'past', label: 'Past Events' },
  { id: 'payments', label: 'Payments' },
  { id: 'registrations', label: 'All Bookings' },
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

  const filterCounts = useMemo<Record<HistoryFilter, number>>(() => {
    const counts: Record<HistoryFilter, number> = {
      upcoming: 0,
      purchased: 0,
      active: 0,
      completed: 0,
      past: 0,
      cancelled: 0,
      refund_requests: 0,
      refund_history: 0,
      payments: bookings.length,
      registrations: bookings.length,
    };
    for (const b of bookings) {
      const eventTime = new Date(b.eventStartAt).getTime();
      const isPast = !Number.isNaN(eventTime) && eventTime < nowMs;
      if (b.status === 'confirmed' && !isPast) counts.upcoming += 1;
      if (b.status !== 'cancelled') counts.purchased += 1;
      if (b.status === 'confirmed') counts.active += 1;
      if (b.status === 'checked_in') counts.completed += 1;
      if (isPast || b.status === 'checked_in') counts.past += 1;
      if (b.status === 'cancelled') counts.cancelled += 1;
      if (b.status === 'cancelled' && b.refundStatus === 'requested') counts.refund_requests += 1;
      if (b.status === 'cancelled' && (b.refundStatus === 'requested' || b.refundStatus === 'refunded')) {
        counts.refund_history += 1;
      }
    }
    return counts;
  }, [bookings, nowMs]);

  return (
    <section className="max-w-[1280px] mx-auto px-5 md:px-10 py-8 md:py-12 space-y-6">
      {/* Branded Atelier Header */}
      <div className="rounded-2xl border border-[#FAF5EE]/10 bg-[#141210] p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <img
            src={logoSrc}
            alt="JASHNIKA EVENTS logo"
            width={52}
            height={52}
            className="w-12 h-12 md:w-13 md:h-13 rounded-xl border border-[#E9B95C]/40 bg-[#0B0A09] object-cover shrink-0"
          />
          <div className="min-w-0">
            <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.16em] text-[#E9B95C]">
              Customer Portal
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#FAF5EE] truncate">
              Welcome, {displayName.split(' ')[0] || 'Guest'}
            </h1>
            <p className="text-xs text-[#B8ADA0] mt-0.5 truncate">{user.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onRefreshBookings}
            className="rounded-xl border border-[#FAF5EE]/18 bg-[#1C1915] hover:border-[#E9B95C]/60 px-4 py-2.5 text-xs font-medium text-[#FAF5EE] transition-colors cursor-pointer"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={onExploreEvents}
            className="rounded-xl bg-[#D93860] hover:bg-[#EC4A72] text-white px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
          >
            Browse Events
          </button>
        </div>
      </div>

      {/* Clickable Quick KPIs — Jump straight to that view */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {(
          [
            { label: 'Active Passes', value: stats.activeCount, icon: Ticket, target: 'active' as HistoryFilter, accent: 'text-[#E9B95C]' },
            { label: 'Completed', value: stats.completedCount, icon: CheckCircle2, target: 'completed' as HistoryFilter, accent: 'text-[#4CC38A]' },
            { label: 'Cancelled', value: stats.cancelledCount, icon: AlertTriangle, target: 'cancelled' as HistoryFilter, accent: 'text-[#F26D7D]' },
            { label: 'Pending Refunds', value: stats.openRefunds, icon: CreditCard, target: 'refund_requests' as HistoryFilter, accent: 'text-[#E9B95C]' },
          ]
        ).map((kpi) => {
          const isSelected = tab === 'history' && filter === kpi.target;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => {
                setTab('history');
                setFilter(kpi.target);
              }}
              className={`text-left rounded-2xl border p-4 space-y-1.5 transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#1C1915] border-[#E9B95C]/60'
                  : 'bg-[#141210] border-[#FAF5EE]/10 hover:border-[#E9B95C]/35'
              }`}
            >
              <p className="text-[11px] text-[#B8ADA0] flex items-center gap-1.5">
                <kpi.icon className={`w-3.5 h-3.5 shrink-0 ${kpi.accent}`} aria-hidden="true" />
                <span className="truncate">{kpi.label}</span>
              </p>
              <p className="font-mono text-2xl font-semibold text-[#FAF5EE] tabular-nums">{kpi.value}</p>
            </button>
          );
        })}
      </div>

      {/* Main Tabs — Single-line scrollable on mobile */}
      <div className="flex items-center gap-2 overflow-x-auto jashnika-hide-scrollbar pb-1 border-b border-[#FAF5EE]/10">
        {[
          { id: 'history' as MainTab, label: 'My Passes & History', icon: Ticket },
          { id: 'queries' as MainTab, label: 'Help & Queries', icon: MessageSquare },
          { id: 'profile' as MainTab, label: 'Profile & Privacy', icon: UserIcon },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 rounded-t-xl px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === t.id
                ? 'border-[#E9B95C] text-[#FAF5EE] bg-[#1C1915]/70'
                : 'border-transparent text-[#B8ADA0] hover:text-[#FAF5EE]'
            }`}
          >
            <t.icon className={`w-3.5 h-3.5 ${tab === t.id ? 'text-[#E9B95C]' : ''}`} aria-hidden="true" />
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
              className="rounded-2xl bg-[#0D1E16] border border-[#4CC38A]/45 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#4CC38A] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  Booking Confirmed · New Pass Ready
                </p>
                <p className="text-sm text-[#FAF5EE]">
                  <strong>{highlightedBooking.eventTitle}</strong> — {highlightedBooking.tierName} ×{' '}
                  {highlightedBooking.quantity} ({highlightedBooking.bookingCode})
                </p>
                <p className="text-[11px] text-[#B8ADA0]">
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
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E9B95C] hover:bg-[#F4CB78] disabled:opacity-60 text-[#0B0A09] px-4 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  {downloadingId === highlightedBooking.id ? 'Generating PDF…' : 'Download PDF Pass'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPass(highlightedBooking)}
                  className="rounded-xl border border-[#4CC38A]/50 text-[#4CC38A] hover:bg-[#4CC38A]/10 px-4 py-2.5 text-xs font-medium cursor-pointer"
                >
                  View QR
                </button>
                {onDismissHighlight && (
                  <button
                    type="button"
                    onClick={onDismissHighlight}
                    className="text-xs text-[#B8ADA0] hover:text-[#FAF5EE] px-2 cursor-pointer"
                  >
                    Dismiss
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Clean scrollable filter chips with live counts */}
          <div className="flex items-center gap-2 overflow-x-auto jashnika-hide-scrollbar pb-1">
            {HISTORY_FILTERS.map((hf) => {
              const count = filterCounts[hf.id];
              return (
                <button
                  key={hf.id}
                  type="button"
                  onClick={() => setFilter(hf.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === hf.id
                      ? 'border-[#E9B95C] bg-[#E9B95C]/15 text-[#E9B95C] font-semibold'
                      : 'border-[#FAF5EE]/12 bg-[#141210] text-[#B8ADA0] hover:text-[#FAF5EE] hover:border-[#FAF5EE]/25'
                  }`}
                >
                  <span>{hf.label}</span>
                  <span className={`font-mono text-[10px] tabular-nums ${filter === hf.id ? 'text-[#E9B95C]' : 'text-[#8B7E70]'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[0, 1].map((i) => (
                <div key={i} className="h-28 rounded-2xl bg-[#141210] animate-pulse border border-[#FAF5EE]/10" />
              ))}
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="rounded-2xl bg-[#141210] border border-[#FAF5EE]/10 p-10 text-center space-y-3">
              <p className="font-display text-xl text-[#FAF5EE]">No records in this view</p>
              <p className="text-xs text-[#B8ADA0]">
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
                    className={`rounded-2xl bg-[#141210] border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                      isNew ? 'border-[#4CC38A]/55 ring-1 ring-[#4CC38A]/25' : 'border-[#FAF5EE]/10 hover:border-[#E9B95C]/30'
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                        {isNew && (
                          <span className="rounded-full bg-[#4CC38A]/18 border border-[#4CC38A]/50 px-2.5 py-0.5 text-[#4CC38A] font-semibold">
                            NEW
                          </span>
                        )}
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
                        <span className="rounded-full border border-[#FAF5EE]/12 px-2.5 py-0.5 text-[#B8ADA0]">
                          {b.paymentStatus === 'verified' ? 'Paid' : 'Preview — No Charge'}
                        </span>
                        {b.status === 'cancelled' && (
                          <span className="text-[#F26D7D]">{formatRefundLabel(b)}</span>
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
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#E9B95C] hover:bg-[#F4CB78] disabled:opacity-60 text-[#0B0A09] px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        {downloadingId === b.id ? 'Generating…' : 'Download PDF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenPass(b)}
                        className="rounded-xl border border-[#E9B95C]/45 text-[#E9B95C] hover:bg-[#E9B95C]/10 px-4 py-2.5 text-xs font-medium transition-colors cursor-pointer"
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
                              className="rounded-xl bg-[#F26D7D] text-[#0B0A09] px-3.5 py-2.5 text-xs font-semibold disabled:opacity-60 cursor-pointer"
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
