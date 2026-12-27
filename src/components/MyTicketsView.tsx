import { useMemo, useState } from 'react';
import { Ticket, ArrowRight, RefreshCw, AlertTriangle } from 'lucide-react';
import type { User } from 'firebase/auth';
import { BRAND_NAME, formatEventDate, formatEventTime, formatINR } from '../lib/domain';
import type { BookingRecord } from '../types';

interface MyTicketsViewProps {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  bookings: BookingRecord[];
  loading: boolean;
  onSignIn: () => void;
  onRefresh: () => void;
  onBrowseProgram: () => void;
  onOpenPass: (booking: BookingRecord) => void;
  onCancelBooking?: (booking: BookingRecord) => Promise<void>;
}

export function MyTicketsView({
  user,
  authReady,
  signingIn,
  bookings,
  loading,
  onSignIn,
  onRefresh,
  onBrowseProgram,
  onOpenPass,
  onCancelBooking,
}: MyTicketsViewProps) {
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'past'>('all');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const filteredBookings = useMemo(() => {
    const now = Date.now();
    return bookings.filter((b) => {
      if (filter === 'all') return true;
      const startMs = new Date(b.eventStartAt).getTime();
      const isUpcoming = b.status !== 'cancelled' && (Number.isNaN(startMs) || startMs >= now);
      return filter === 'upcoming' ? isUpcoming : !isUpcoming;
    });
  }, [bookings, filter]);

  if (!authReady) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-16">
        <div className="h-48 bg-[#281035] animate-pulse border border-[#F6F1F8]/10" />
      </div>
    );
  }

  if (!user) {
    return (
      <section className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 md:py-28">
        <div className="max-w-xl mx-auto border border-[#F6F1F8]/12 bg-[#281035] p-8 md:p-12 text-center jashnika-reveal">
          <Ticket className="w-8 h-8 text-[#F3BF48] mx-auto mb-5" aria-hidden="true" />
          <p className="font-mono text-xs text-[#F3BF48] tracking-[0.16em] mb-3 uppercase">
            {BRAND_NAME} Pass Wallet
          </p>
          <h1 className="font-display text-3xl md:text-4xl text-[#F6F1F8] mb-3">
            Sign in to access your passes
          </h1>
          <p className="text-sm text-[#B8A9C7] leading-relaxed mb-8">
            Your confirmed bookings, scannable QR passes, cancellations, and refund statuses are
            stored securely in your account across every device.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="jashnika-btn-gold bg-[#F3BF48] text-[#14091E] px-7 py-3 text-sm font-semibold hover:bg-[#F8D477] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {signingIn ? 'Signing In…' : 'Sign In with Google'}
            </button>
            <button
              type="button"
              onClick={onBrowseProgram}
              className="text-sm text-[#B8A9C7] hover:text-[#F6F1F8] border-b border-[#F6F1F8]/20 pb-0.5 transition-colors cursor-pointer"
            >
              Explore Events
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1440px] mx-auto px-5 md:px-10 py-10 md:py-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 border-b border-[#F6F1F8]/10 mb-10">
        <div>
          <p className="font-mono text-xs text-[#F3BF48] tracking-[0.14em] uppercase mb-2">
            Guest Pass Wallet
          </p>
          <h1 className="font-display text-4xl md:text-5xl font-medium text-[#F6F1F8]">
            My Passes
          </h1>
          <p className="text-sm text-[#B8A9C7] mt-2">
            Signed in as {user.email}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div
            role="tablist"
            aria-label="Filter bookings"
            className="inline-flex bg-[#281035] border border-[#F6F1F8]/10 p-1"
          >
            {(['all', 'upcoming', 'past'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={filter === tab}
                onClick={() => setFilter(tab)}
                className={`px-3.5 py-1.5 text-xs font-medium capitalize whitespace-nowrap transition-colors cursor-pointer ${
                  filter === tab
                    ? 'bg-[#F3BF48] text-[#14091E]'
                    : 'text-[#B8A9C7] hover:text-[#F6F1F8]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh passes"
            className="inline-flex items-center gap-2 border border-[#F6F1F8]/15 px-3.5 py-2 text-xs text-[#F6F1F8] hover:border-[#F3BF48] hover:text-[#F3BF48] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 bg-[#281035] border border-[#F6F1F8]/5 animate-pulse" />
          ))}
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="py-16 px-6 text-center border border-[#F6F1F8]/10 bg-[#281035]">
          <h2 className="font-display text-2xl text-[#F6F1F8] mb-2">
            {bookings.length === 0 ? 'No passes reserved yet' : 'No passes match this filter'}
          </h2>
          <p className="text-sm text-[#B8A9C7] mb-6 max-w-md mx-auto">
            {bookings.length === 0
              ? 'When you reserve passes for Kite Festival 2027, weddings, birthdays, farewells, or friends parties, your QR passes, cancellation & refund options will appear here.'
              : 'Switch to All to review your full booking & refund history.'}
          </p>
          <button
            type="button"
            onClick={bookings.length === 0 ? onBrowseProgram : () => setFilter('all')}
            className="inline-flex items-center gap-2 bg-[#F3BF48] text-[#14091E] px-6 py-2.5 text-xs font-semibold hover:bg-[#F8D477] transition-colors cursor-pointer"
          >
            {bookings.length === 0 ? 'Explore Upcoming Events' : 'Show All Passes'}
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#F6F1F8]/10 border-y border-[#F6F1F8]/10">
          {filteredBookings.map((booking) => {
            const statusText =
              booking.status === 'checked_in'
                ? 'Checked In'
                : booking.status === 'cancelled'
                  ? booking.refundStatus === 'refunded'
                    ? 'Cancelled · Refunded'
                    : booking.refundStatus === 'requested'
                      ? 'Refund Requested'
                      : 'Cancelled'
                  : 'Confirmed';
            const statusColor =
              booking.status === 'checked_in'
                ? 'text-[#5CD69C]'
                : booking.status === 'cancelled'
                  ? booking.refundStatus === 'refunded'
                    ? 'text-[#5CD69C]'
                    : booking.refundStatus === 'requested'
                      ? 'text-[#F3BF48]'
                      : 'text-[#FF6B8B]'
                  : 'text-[#F3BF48]';
            const isConfirming = confirmCancelId === booking.id;
            const isBusy = cancellingId === booking.id;

            return (
              <article
                key={booking.id}
                className="py-6 px-2 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-center hover:bg-[#281035]/70 transition-colors"
              >
                <div className="md:col-span-2">
                  <p className="font-mono text-xs text-[#F6F1F8] tabular-nums">
                    {booking.bookingCode}
                  </p>
                  <p className={`text-xs mt-1 font-medium ${statusColor}`}>{statusText}</p>
                </div>

                <div className="md:col-span-4 min-w-0">
                  <h2 className="font-display text-2xl text-[#F6F1F8] leading-snug truncate">
                    {booking.eventTitle}
                  </h2>
                  <p className="text-xs text-[#B8A9C7] mt-1 truncate">
                    <span className="font-mono tabular-nums">
                      {formatEventDate(booking.eventStartAt)}
                      {formatEventTime(booking.eventStartAt) ? ` · ${formatEventTime(booking.eventStartAt)}` : ''}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>
                      {booking.eventVenue}, {booking.eventCity}
                    </span>
                  </p>
                </div>

                <div className="md:col-span-2 text-xs text-[#B8A9C7]">
                  <p className="text-[#F6F1F8] font-medium">
                    {booking.tierName} · {booking.quantity} pass{booking.quantity > 1 ? 'es' : ''}
                  </p>
                  <p className="font-mono tabular-nums mt-0.5">{formatINR(booking.totalAmount)}</p>
                </div>

                <div className="md:col-span-4 flex flex-wrap md:justify-end items-center gap-2.5">
                  {booking.status === 'confirmed' && onCancelBooking && (
                    isConfirming ? (
                      <div className="flex flex-wrap items-center gap-2 bg-[#3A1230] border border-[#FF6B8B]/40 px-3 py-1.5">
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#FFB3C4]">
                          <AlertTriangle className="w-3 h-3 text-[#FF6B8B]" aria-hidden="true" />
                          Refund {formatINR(booking.totalAmount)}?
                        </span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setCancellingId(booking.id);
                            try {
                              await onCancelBooking(booking);
                              setConfirmCancelId(null);
                            } catch {
                              // Error already surfaced via toast
                            } finally {
                              setCancellingId(null);
                            }
                          }}
                          className="bg-[#FF6B8B] text-[#14091E] px-2.5 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                        >
                          {isBusy ? 'Cancelling…' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(null)}
                          className="text-[11px] text-[#B8A9C7] hover:text-[#F6F1F8] cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(booking.id)}
                        className="border border-[#FF6B8B]/50 text-[#FF6B8B] px-3 py-2 text-xs font-medium hover:bg-[#FF6B8B] hover:text-[#14091E] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Cancel &amp; Refund
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenPass(booking)}
                    className="inline-flex items-center gap-1.5 border border-[#F3BF48]/60 text-[#F3BF48] px-4 py-2 text-xs font-medium hover:bg-[#F3BF48] hover:text-[#14091E] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {booking.status === 'confirmed' ? 'View QR Pass' : 'View Details'}
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
