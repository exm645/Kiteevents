import { useEffect, useState } from 'react';
import { Copy, Check, Printer, Download, X, AlertTriangle, ShieldCheck } from 'lucide-react';
import { PassQrCode } from './PassQrCode';
import {
  BRAND_NAME,
  buildQrPassPayload,
  formatEventDate,
  formatEventTime,
  formatINR,
  formatRefundLabel,
  formatTimestampIST,
  normalizeCheckedInSlots,
} from '../lib/domain';
import { downloadBookingPassPdf } from '../lib/passPdf';
import type { BookingRecord } from '../types';

interface DigitalPassModalProps {
  booking: BookingRecord;
  eventStatus?: string;
  eventStatusNote?: string;
  onClose: () => void;
  onCancel?: (booking: BookingRecord) => Promise<void>;
}

export function DigitalPassModal({
  booking,
  eventStatus,
  eventStatusNote,
  onClose,
  onCancel,
}: DigitalPassModalProps) {
  const [copied, setCopied] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const logoSrc = `${import.meta.env.BASE_URL}logo-mark-192.png`;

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

  const handleDownloadPass = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    setDownloadError('');
    try {
      await downloadBookingPassPdf(booking);
    } catch (err) {
      console.error('PDF generation failed:', err);
      setDownloadError('Could not generate your PDF pass right now. Please try again.');
    } finally {
      setDownloadingPdf(false);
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
      ? { label: 'Checked In', color: 'text-[#5CD69C]' }
      : booking.status === 'cancelled'
        ? {
            label:
              booking.refundStatus === 'refunded'
                ? 'Cancelled · Refunded'
                : booking.refundStatus === 'requested'
                  ? 'Cancelled · Refund Requested'
                  : 'Cancelled',
            color: booking.refundStatus === 'refunded' ? 'text-[#5CD69C]' : 'text-[#FF6B8B]',
          }
        : { label: 'Confirmed Pass', color: 'text-[#F3BF48]' };

  const paymentBadgeLabel =
    booking.paymentStatus === 'verified'
      ? 'Payment Verified'
      : booking.paymentStatus === 'refunded'
        ? 'Payment Refunded'
        : 'Preview Mode — No Charge';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="digital-pass-title"
    >
      <div className="relative w-full max-w-2xl bg-[#281035] border border-[#F3BF48]/40 shadow-2xl my-auto jashnika-modal-in">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#F6F1F8]/10">
          <div className="flex items-center gap-2.5">
            <img
              src={logoSrc}
              alt={`${BRAND_NAME} logo`}
              width={28}
              height={28}
              className="w-7 h-7 rounded border border-[#F3BF48]/40 bg-[#14091E] object-cover"
            />
            <p className="font-mono text-xs tracking-[0.16em] uppercase text-[#F3BF48]">
              {BRAND_NAME} · Digital Pass
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close digital pass"
            className="p-1.5 text-[#B8A9C7] hover:text-[#F6F1F8] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div id="printable-pass" className="p-6 md:p-8">
          <div className="flex flex-col md:flex-row gap-6 md:gap-8 items-start justify-between">
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className={`text-xs font-medium tracking-[0.06em] ${statusMeta.color}`}>
                  {statusMeta.label}
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] border border-[#F3BF48]/35 bg-[#14091E] px-2 py-0.5 text-[#F3BF48]">
                  <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                  {paymentBadgeLabel}
                </span>
              </div>
              <h2
                id="digital-pass-title"
                className="font-display text-3xl md:text-4xl text-[#F6F1F8] leading-tight mb-2"
              >
                {booking.eventTitle}
              </h2>
              <p className="text-sm text-[#B8A9C7] mb-5">
                {booking.eventVenue} · {booking.eventCity}
              </p>

              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm border-t border-[#F6F1F8]/10 pt-5">
                <div>
                  <dt className="text-xs text-[#9582AA] mb-1">Event Date &amp; Time</dt>
                  <dd className="font-mono text-[#F6F1F8] tabular-nums text-xs sm:text-sm">
                    {formatEventDate(booking.eventStartAt)}
                    {formatEventTime(booking.eventStartAt) ? ` · ${formatEventTime(booking.eventStartAt)}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#9582AA] mb-1">Purchase Date</dt>
                  <dd className="font-mono text-[#E3D9EC] tabular-nums text-xs">
                    {formatTimestampIST(booking.createdAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#9582AA] mb-1">Pass Tier</dt>
                  <dd className="text-[#F6F1F8]">
                    {booking.tierName} · {booking.quantity} pass{booking.quantity > 1 ? 'es' : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#9582AA] mb-1">Primary Guest</dt>
                  <dd className="text-[#F6F1F8] truncate">{booking.attendeeName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#9582AA] mb-1">Booking ID</dt>
                  <dd className="font-mono text-[11px] text-[#B8A9C7] truncate" title={booking.id}>
                    {booking.id}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#9582AA] mb-1">
                    {booking.status === 'cancelled' ? 'Refund Amount' : 'Reservation Total'}
                  </dt>
                  <dd className="font-mono text-[#F6F1F8] tabular-nums">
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
              <PassQrCode value={buildQrPassPayload(booking.bookingCode, booking.eventId, 1)} size={140} />
              <p className="font-mono text-sm text-[#F6F1F8] tracking-[0.08em] mt-3 tabular-nums">
                {booking.bookingCode}
              </p>
              {booking.quantity > 1 && (
                <p className="text-[10px] text-[#B8A9C7] mt-1 text-center max-w-[160px]">
                  PDF includes {booking.quantity} separate ticket pages (P01–P{String(booking.quantity).padStart(2, '0')})
                </p>
              )}
              <button
                type="button"
                onClick={handleCopy}
                className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#F3BF48] hover:text-[#F8D477] transition-colors cursor-pointer"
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

          {(eventStatusNote || booking.refundNote || eventStatus === 'postponed' || eventStatus === 'cancelled') && (
            <div className="mt-5 rounded border border-[#F3BF48]/45 bg-[#14091E] p-3.5 text-xs space-y-1.5">
              {(eventStatus === 'postponed' || eventStatus === 'cancelled') && (
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F3BF48]">
                  Event Notice: {eventStatus}
                </p>
              )}
              {eventStatusNote && (
                <p className="text-[#FAF5EE] leading-relaxed">
                  <strong>Event Update:</strong> {eventStatusNote}
                </p>
              )}
              {booking.refundNote && (
                <p className="text-[#E3D9EC] leading-relaxed">
                  <strong className="text-[#F3BF48]">Refund / Reschedule Note:</strong> {booking.refundNote}
                </p>
              )}
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-[#F6F1F8]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#B8A9C7]">
            <span>Present this QR pass at the venue entry gate for quick check-in.</span>
            <span className="font-mono tabular-nums">Includes 4% fee + 18% GST</span>
          </div>
        </div>

        {downloadError && (
          <div role="alert" className="mx-6 mb-3 flex items-center justify-between gap-2 bg-[#FF6B8B]/10 border border-[#FF6B8B]/40 px-3.5 py-2 text-xs text-[#FF6B8B]">
            <span>{downloadError}</span>
            <button
              type="button"
              onClick={() => void handleDownloadPass()}
              className="underline font-semibold cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        <div className="px-6 py-4 border-t border-[#F6F1F8]/10 bg-[#14091E]/60 flex flex-wrap items-center justify-between gap-3">
          {booking.status === 'confirmed' && onCancel && normalizeCheckedInSlots(booking).length === 0 ? (
            confirmCancel ? (
              <div className="flex items-center gap-3 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#FF6B8B]">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  Cancel &amp; request {formatINR(booking.totalAmount)} refund?
                </span>
                <button
                  type="button"
                  onClick={handleConfirmCancel}
                  disabled={cancelling}
                  className="bg-[#FF6B8B] text-[#14091E] px-3 py-1.5 text-xs font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
                >
                  {cancelling ? 'Cancelling…' : 'Confirm Cancel & Refund'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmCancel(false)}
                  className="text-xs text-[#B8A9C7] hover:text-[#F6F1F8] cursor-pointer"
                >
                  Keep Pass
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmCancel(true)}
                className="text-xs text-[#FF6B8B] hover:underline cursor-pointer"
              >
                Cancel Pass &amp; Request Refund
              </button>
            )
          ) : (
            <span className="text-xs text-[#9582AA]">
              {booking.status === 'cancelled'
                ? `${formatRefundLabel(booking)} — passes released back to inventory.`
                : booking.status === 'checked_in'
                  ? 'Pass redeemed at venue entrance.'
                  : 'Present pass on arrival.'}
            </span>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleDownloadPass()}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-1.5 border border-[#F3BF48]/45 px-3.5 py-2 text-xs font-medium text-[#F3BF48] hover:bg-[#F3BF48]/10 disabled:opacity-55 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {downloadingPdf ? 'Generating PDF…' : 'Download Pass (PDF)'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 border border-[#F6F1F8]/20 px-3.5 py-2 text-xs font-medium text-[#F6F1F8] hover:border-[#F3BF48] hover:text-[#F3BF48] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="bg-[#F3BF48] text-[#14091E] px-4 py-2 text-xs font-semibold hover:bg-[#F8D477] transition-colors whitespace-nowrap cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
