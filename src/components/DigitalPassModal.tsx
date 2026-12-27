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
      ? { label: 'Checked In', color: 'text-[#4CC38A]' }
      : booking.status === 'cancelled'
        ? {
            label:
              booking.refundStatus === 'refunded'
                ? 'Cancelled · Refunded'
                : booking.refundStatus === 'requested'
                  ? 'Cancelled · Refund Requested'
                  : 'Cancelled',
            color: booking.refundStatus === 'refunded' ? 'text-[#4CC38A]' : 'text-[#F26D7D]',
          }
        : { label: 'Confirmed Pass', color: 'text-[#E9B95C]' };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="digital-pass-title"
    >
      <div className="relative w-full max-w-2xl bg-[#141210] border border-[#E9B95C]/40 shadow-2xl my-auto jashnika-modal-in">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#FAF5EE]/10">
          <p className="font-mono text-xs tracking-[0.18em] uppercase text-[#E9B95C]">
            {BRAND_NAME} · Digital Pass
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close digital pass"
            className="p-1.5 text-[#B8ADA0] hover:text-[#FAF5EE] transition-colors cursor-pointer"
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
                className="font-display text-3xl md:text-4xl text-[#FAF5EE] leading-tight mb-2"
              >
                {booking.eventTitle}
              </h2>
              <p className="text-sm text-[#B8ADA0] mb-6">
                {booking.eventVenue} · {booking.eventCity}
              </p>

              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm border-t border-[#FAF5EE]/10 pt-5">
                <div>
                  <dt className="text-xs text-[#8B7E70] mb-1">Date &amp; Time</dt>
                  <dd className="font-mono text-[#FAF5EE] tabular-nums">
                    {formatEventDate(booking.eventStartAt)}
                    {formatEventTime(booking.eventStartAt) ? ` · ${formatEventTime(booking.eventStartAt)}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8B7E70] mb-1">Pass Tier</dt>
                  <dd className="text-[#FAF5EE]">
                    {booking.tierName} · {booking.quantity} pass{booking.quantity > 1 ? 'es' : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8B7E70] mb-1">Primary Guest</dt>
                  <dd className="text-[#FAF5EE] truncate">{booking.attendeeName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#8B7E70] mb-1">
                    {booking.status === 'cancelled' ? 'Refund Amount' : 'Reservation Total'}
                  </dt>
                  <dd className="font-mono text-[#FAF5EE] tabular-nums">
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
              <p className="font-mono text-sm text-[#FAF5EE] tracking-[0.08em] mt-3 tabular-nums">
                {booking.bookingCode}
              </p>
              <button
                type="button"
                onClick={handleCopy}
                className="print:hidden mt-2 inline-flex items-center gap-1.5 text-xs text-[#E9B95C] hover:text-[#F4CB78] transition-colors cursor-pointer"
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

          <div className="mt-6 pt-5 border-t border-[#FAF5EE]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#B8ADA0]">
            <span>Present this QR pass at the venue entry gate for quick check-in.</span>
            <span className="font-mono tabular-nums">Includes 4% fee + 18% GST</span>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#FAF5EE]/10 bg-[#0B0A09]/60 flex flex-wrap items-center justify-between gap-3">
          {booking.status === 'confirmed' && onCancel ? (
            confirmCancel ? (
              <div className="flex items-center gap-3 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#F26D7D]">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  Cancel &amp; request {formatINR(booking.totalAmount)} refund?
                </span>
                <button
                  type="button"
                  onClick={handleConfirmCancel}
                  disabled={cancelling}
                  className="bg-[#F26D7D] text-[#0B0A09] px-3 py-1.5 text-xs font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
                >
                  {cancelling ? 'Cancelling…' : 'Confirm Cancel & Refund'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmCancel(false)}
                  className="text-xs text-[#B8ADA0] hover:text-[#FAF5EE] cursor-pointer"
                >
                  Keep Pass
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmCancel(true)}
                className="text-xs text-[#F26D7D] hover:underline cursor-pointer"
              >
                Cancel Pass &amp; Request Refund
              </button>
            )
          ) : (
            <span className="text-xs text-[#8B7E70]">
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
              className="inline-flex items-center gap-2 border border-[#FAF5EE]/20 px-4 py-2 text-xs font-medium text-[#FAF5EE] hover:border-[#E9B95C] hover:text-[#E9B95C] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print Pass
            </button>
            <button
              type="button"
              onClick={onClose}
              className="bg-[#E9B95C] text-[#0B0A09] px-5 py-2 text-xs font-semibold hover:bg-[#F4CB78] transition-colors whitespace-nowrap cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
