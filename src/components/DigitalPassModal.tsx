import { useEffect, useState } from 'react';
import { Copy, Check, Printer, Download, X, AlertTriangle, ShieldCheck } from 'lucide-react';
import { PassQrCode } from './PassQrCode';
import {
  BRAND_NAME,
  formatEventDate,
  formatEventTime,
  formatINR,
  formatRefundLabel,
  formatTimestampIST,
} from '../lib/domain';
import type { BookingRecord } from '../types';

interface DigitalPassModalProps {
  booking: BookingRecord;
  onClose: () => void;
  onCancel?: (booking: BookingRecord) => Promise<void>;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function DigitalPassModal({ booking, onClose, onCancel }: DigitalPassModalProps) {
  const [copied, setCopied] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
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

  const handleDownloadPass = () => {
    const qrSvgEl = document.querySelector('#printable-pass svg');
    const qrMarkup = qrSvgEl ? qrSvgEl.outerHTML : '';
    const paymentLabel =
      booking.paymentStatus === 'verified'
        ? 'Verified Paid'
        : booking.paymentStatus === 'refunded'
          ? 'Refunded'
          : 'Preview Mode — No Charge';
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(BRAND_NAME)} Pass — ${escapeHtml(booking.bookingCode)}</title>
<style>
  body { margin:0; padding:24px; background:#14091E; color:#F6F1F8; font-family: system-ui, -apple-system, Segoe UI, sans-serif; }
  .card { max-width:680px; margin:0 auto; background:#281035; border:1px solid #F3BF48; padding:28px; }
  .top { display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(246,241,248,.14); padding-bottom:14px; margin-bottom:20px; }
  .brand { font-size:13px; letter-spacing:0.16em; text-transform:uppercase; color:#F3BF48; font-weight:700; }
  .grid { display:flex; gap:24px; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; }
  .info { flex:1; min-width:260px; }
  h1 { margin:6px 0 8px; font-size:28px; line-height:1.15; }
  .muted { color:#B8A9C7; font-size:13px; }
  dl { display:grid; grid-template-columns:1fr 1fr; gap:12px 20px; margin-top:18px; padding-top:14px; border-top:1px solid rgba(246,241,248,.12); font-size:13px; }
  dt { color:#9582AA; font-size:11px; margin-bottom:2px; }
  dd { margin:0; font-weight:600; }
  .qrbox { text-align:center; background:#fff; padding:12px; border-radius:6px; }
  .code { font-family: ui-monospace, monospace; font-size:14px; letter-spacing:0.08em; margin-top:10px; color:#F3BF48; }
  .badge { display:inline-block; margin-top:12px; padding:4px 10px; border:1px solid rgba(243,191,72,.5); color:#F3BF48; font-size:11px; font-family:ui-monospace, monospace; }
  .foot { margin-top:20px; padding-top:12px; border-top:1px solid rgba(246,241,248,.12); font-size:11px; color:#B8A9C7; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; }
</style>
</head>
<body>
  <div class="card">
    <div class="top">
      <div class="brand">${escapeHtml(BRAND_NAME)} · Digital Pass</div>
      <div class="muted">Booking ID: ${escapeHtml(booking.id)}</div>
    </div>
    <div class="grid">
      <div class="info">
        <div class="badge">${escapeHtml(paymentLabel)}</div>
        <h1>${escapeHtml(booking.eventTitle)}</h1>
        <div class="muted">${escapeHtml(booking.eventVenue)} · ${escapeHtml(booking.eventCity)}</div>
        <dl>
          <div><dt>Event Date</dt><dd>${escapeHtml(formatEventDate(booking.eventStartAt))}${formatEventTime(booking.eventStartAt) ? ` · ${escapeHtml(formatEventTime(booking.eventStartAt))}` : ''}</dd></div>
          <div><dt>Purchase Date</dt><dd>${escapeHtml(formatTimestampIST(booking.createdAt))}</dd></div>
          <div><dt>Ticket Tier</dt><dd>${escapeHtml(booking.tierName)} × ${booking.quantity}</dd></div>
          <div><dt>Primary Guest</dt><dd>${escapeHtml(booking.attendeeName)}</dd></div>
          <div><dt>Guest Email</dt><dd>${escapeHtml(booking.attendeeEmail)}</dd></div>
          <div><dt>Total (incl. fee &amp; GST)</dt><dd>${escapeHtml(formatINR(booking.totalAmount))}</dd></div>
        </dl>
      </div>
      <div>
        <div class="qrbox">${qrMarkup}</div>
        <div class="code">${escapeHtml(booking.bookingCode)}</div>
      </div>
    </div>
    <div class="foot">
      <span>Present this QR pass at the venue entry gate.</span>
      <span>Status: ${escapeHtml(booking.status.toUpperCase())}</span>
    </div>
  </div>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `JASHNIKA-PASS-${booking.bookingCode}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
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
              <PassQrCode value={`${booking.bookingCode}|${booking.eventId}`} size={140} />
              <p className="font-mono text-sm text-[#F6F1F8] tracking-[0.08em] mt-3 tabular-nums">
                {booking.bookingCode}
              </p>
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

          <div className="mt-6 pt-5 border-t border-[#F6F1F8]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#B8A9C7]">
            <span>Present this QR pass at the venue entry gate for quick check-in.</span>
            <span className="font-mono tabular-nums">Includes 4% fee + 18% GST</span>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#F6F1F8]/10 bg-[#14091E]/60 flex flex-wrap items-center justify-between gap-3">
          {booking.status === 'confirmed' && onCancel ? (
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
              onClick={handleDownloadPass}
              className="inline-flex items-center gap-1.5 border border-[#F3BF48]/45 px-3.5 py-2 text-xs font-medium text-[#F3BF48] hover:bg-[#F3BF48]/10 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download Pass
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
