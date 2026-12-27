import { useEffect, useState } from 'react';
import { Copy, Check, Printer, X, AlertTriangle } from 'lucide-react';
import { PassQrCode } from './PassQrCode';
import { BRAND_NAME, formatEventDate, formatEventTime, formatINR, formatRefundLabel } from '../lib/domain';
import type { BookingRecord } from '../types';

interface DigitalPassModalProps {
  booking: BookingRecord;
  onClose: () => void;
  onCancel?: (booking: BookingRecord) => Promise<void>;
}

export function DigitalPassModal({ booking, onClose, onCancel }: DigitalPassModalProps) {
  const [copied, setCopied] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(booking.bookingCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!onCancel) return;
    setCancelling(true);
    try {
      await onCancel(booking);
      setConfirmCancel(false);
      onClose();
    } catch {
      setConfirmCancel(false);
    } finally {
      setCancelling(false);
    }
  };

  const statusMeta =
    booking.status === 'checked_in'
      ? { label: 'Checked In', color: 'text-[#7FB08E]' }
      : booking.status === 'cancelled'
        ? {
            label:
              booking.refundStatus === 'refunded'
                ? 'Cancelled · Refunded'
                : booking.refundStatus === 'requested'
                  ? 'Cancelled · Refund Requested'
                  : 'Cancelled',
            color: booking.refundStatus === 'refunded' ? 'text-[#7FB08E]' : 'text-[#D16B6B]',
          }
        : { label: 'Confirmed Pass', color: 'text-[#D4AF6A]' };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="digital-pass-title"
    >
      <div className="relative w-full max-w-2xl bg-[#121216] border border-[#D4AF6A]/40 shadow-2xl my-auto jashnika-modal-in">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#F4EFE6]/10">
          <p className="font-mono text-xs tracking-[0.18em] uppercase text-[#D4AF6A]">
            {BRAND_NAME} · Digital Pass
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close digital pass"
            className="p-1.5 text-[#A39E93] hover:text-[#F4EFE6] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div id="printable-pass" className="p-6 md:p-8">
          <div className="flex flex-col md:flex-row gap-6 md:gap-8 items-start justify-between">
            <div className="flex-1 min-w-0">
              <p className={`text-xs font-medium tracking-[0.06em] mb-2 ${statusMeta.color}`}>
                {statusMeta.label}
              </p>
              <h2
                id="digital-pass-title"
                className="font-display text-3xl md:text-4xl text-[#F4EFE6] leading-tight mb-2"
              >
                {booking.eventTitle}
              </h2>
              <p className="text-sm text-[#A39E93] mb-6">
                {booking.eventVenue} · {booking.eventCity}
              </p>

              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm border-t border-[#F4EFE6]/10 pt-5">
                <div>
                  <dt className="text-xs text-[#6E6A61] mb-1">Date &amp; Time</dt>
                  <dd className="font-mono text-[#F4EFE6] tabular-nums">
                    {formatEventDate(booking.eventStartAt)}
                    {formatEventTime(booking.eventStartAt) ? ` · ${formatEventTime(booking.eventStartAt)}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6E6A61] mb-1">Pass Tier</dt>
                  <dd className="text-[#F4EFE6]">
                    {booking.tierName} · {booking.quantity} pass{booking.quantity > 1 ? 'es' : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6E6A61] mb-1">Primary Guest</dt>
                  <dd className="text-[#F4EFE6] truncate">{booking.attendeeName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6E6A61] mb-1">
                    {booking.status === 'cancelled' ? 'Refund Amount' : 'Reservation Total'}
                  </dt>
                  <dd className="font-mono text-[#F4EFE6] tabular-nums">
                    {formatINR(
                      booking.status === 'cancelled'
                        ? (booking.refundAmount ?? booking.totalAmount)
                        : booking.totalAmount
                    )}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex flex-col items-center shrink-0 self-center md:self-start pt-2">
              <PassQrCode value={`${booking.bookingCode}|${booking.eventId}`} size={140} />
              <p className="font-mono text-sm text-[#F4EFE6] tracking-[0.08em] mt-3 tabular-nums">
                {booking.bookingCode}
              </p>
              <button
                type="button"
                onClick={handleCopy}
                className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#D4AF6A] hover:text-[#E2C48A] transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy Code
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-[#F4EFE6]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#A39E93]">
            <span>Present this QR pass at the venue entry gate for quick check-in.</span>
            <span className="font-mono tabular-nums">Includes 4% fee + 18% GST</span>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#F4EFE6]/10 bg-[#0B0B0D]/60 flex flex-wrap items-center justify-between gap-3">
          {booking.status === 'confirmed' && onCancel ? (
            confirmCancel ? (
              <div className="flex items-center gap-3 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#D16B6B]">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  Cancel &amp; request {formatINR(booking.totalAmount)} refund?
                </span>
                <button
                  type="button"
                  onClick={handleConfirmCancel}
                  disabled={cancelling}
                  className="bg-[#D16B6B] text-[#0B0B0D] px-3 py-1.5 text-xs font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
                >
                  {cancelling ? 'Cancelling…' : 'Confirm Cancel & Refund'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmCancel(false)}
                  className="text-xs text-[#A39E93] hover:text-[#F4EFE6] cursor-pointer"
                >
                  Keep Pass
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmCancel(true)}
                className="text-xs text-[#D16B6B] hover:underline cursor-pointer"
              >
                Cancel Pass &amp; Request Refund
              </button>
            )
          ) : (
            <span className="text-xs text-[#6E6A61]">
              {booking.status === 'cancelled'
                ? `${formatRefundLabel(booking)} — passes released back to inventory.`
                : booking.status === 'checked_in'
                  ? 'Pass redeemed at venue entrance.'
                  : 'Present pass on arrival.'}
            </span>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 border border-[#F4EFE6]/20 px-4 py-2 text-xs font-medium text-[#F4EFE6] hover:border-[#D4AF6A] hover:text-[#D4AF6A] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print Pass
            </button>
            <button
              type="button"
              onClick={onClose}
              className="bg-[#D4AF6A] text-[#0B0B0D] px-5 py-2 text-xs font-semibold hover:bg-[#E2C48A] transition-colors whitespace-nowrap cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
