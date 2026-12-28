import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CheckCircle2, RotateCcw, Upload, X, AlertTriangle, RefreshCcw, Undo2, Trash2 } from 'lucide-react';
import {
  buildAllPassSlots,
  formatINR,
  formatRefundLabel,
  getPassSlotStatus,
  normalizeCheckedInSlots,
  parseQrPassPayload,
} from '../lib/domain';
import { parseFriendlyError } from '../lib/firestoreError';
import type { BookingRecord, EventRecord } from '../types';

const MAX_QR_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_QR_CANVAS_DIM = 1600;
const ALLOWED_QR_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);

interface QrScannerModalProps {
  bookings: BookingRecord[];
  events?: EventRecord[];
  onClose: () => void;
  onCheckIn: (bookingId: string) => Promise<void>;
  onCheckInSlot?: (bookingId: string, slot: string) => Promise<{ checkedInSlots: string[]; status: BookingRecord['status'] }>;
  onUndoCheckInSlot?: (bookingId: string, slot: string) => Promise<{ checkedInSlots: string[]; status: BookingRecord['status'] }>;
  onAdminCancelRefund?: (booking: BookingRecord) => Promise<boolean | void>;
  onUndoCheckIn?: (bookingId: string) => Promise<void>;
  onDeleteBooking?: (booking: BookingRecord) => Promise<void>;
  onLookupBookingByCode?: (bookingCode: string, eventId?: string) => Promise<BookingRecord | null>;
}

export function QrScannerModal({
  bookings,
  events = [],
  onClose,
  onCheckIn,
  onCheckInSlot,
  onUndoCheckInSlot,
  onAdminCancelRefund,
  onUndoCheckIn,
  onDeleteBooking,
  onLookupBookingByCode,
}: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [decodedCode, setDecodedCode] = useState('');
  const [decodedEventId, setDecodedEventId] = useState<string | null>(null);
  const [decodedPassSlot, setDecodedPassSlot] = useState<string | null>(null);
  const [selectedEventScope, setSelectedEventScope] = useState<string>('all');
  const [remoteBooking, setRemoteBooking] = useState<BookingRecord | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [feedback, setFeedback] = useState('');

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const handleDecodedRaw = useCallback(
    (raw: string) => {
      const { bookingCode, eventId, passSlot } = parseQrPassPayload(raw);
      if (!bookingCode || !/^(JSK|VSP)-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(bookingCode)) {
        stopCamera();
        setCameraError('Malformed or unrecognized QR code. Expected a valid JASHNIKA (JSK-XXXX-XXXX) pass code.');
        return;
      }
      setDecodedCode(bookingCode);
      setDecodedEventId(eventId);
      setDecodedPassSlot(passSlot);
      setRemoteBooking(null);
      setConfirmDelete(false);
      setFeedback('');
      setCameraError('');
      stopCamera();
    },
    [stopCamera]
  );

  const scanFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(scanFrame);
      return;
    }
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (width > 0 && height > 0) {
      const scale = Math.min(1, 960 / Math.max(width, height));
      const drawW = Math.max(1, Math.round(width * scale));
      const drawH = Math.max(1, Math.round(height * scale));
      canvas.width = drawW;
      canvas.height = drawH;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, drawW, drawH);
        const imageData = ctx.getImageData(0, 0, drawW, drawH);
        const qr = jsQR(imageData.data, drawW, drawH, { inversionAttempts: 'dontInvert' });
        if (qr && qr.data) {
          handleDecodedRaw(qr.data);
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanFrame);
  }, [handleDecodedRaw]);

  const startCamera = useCallback(async () => {
    setCameraError('');
    setDecodedCode('');
    setDecodedEventId(null);
    setDecodedPassSlot(null);
    setRemoteBooking(null);
    setConfirmDelete(false);
    setFeedback('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access is not available in this browser. Upload a QR screenshot instead.');
      return;
    }
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      if (!isMountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      if (isMountedRef.current) {
        rafRef.current = requestAnimationFrame(scanFrame);
      }
    } catch {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      stopCamera();
      if (isMountedRef.current) {
        setCameraError('Camera permission denied or unavailable. You can upload a QR pass image below.');
      }
    }
  }, [scanFrame, stopCamera]);

  useEffect(() => {
    isMountedRef.current = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopCamera();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      isMountedRef.current = false;
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      stopCamera();
    };
  }, [stopCamera, onClose]);

  const localMatchedBooking = decodedCode
    ? bookings.find((b) => b.bookingCode.toUpperCase() === decodedCode.toUpperCase()) ?? null
    : null;

  useEffect(() => {
    if (!decodedCode || localMatchedBooking || !onLookupBookingByCode) return;
    let cancelled = false;
    setLookupLoading(true);
    // Look up across all organizer events so passes from another event display
    // an explicit "Wrong Event" warning instead of "No pass found".
    void onLookupBookingByCode(decodedCode)
      .then((found) => {
        if (!cancelled) setRemoteBooking(found);
      })
      .catch((err) => {
        if (!cancelled) {
          setCameraError(parseFriendlyError(err, 'Could not verify booking code online.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLookupLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [decodedCode, localMatchedBooking, onLookupBookingByCode]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError('');
    setFeedback('');
    if (file.type && !ALLOWED_QR_IMAGE_TYPES.has(file.type.toLowerCase())) {
      setCameraError('Unsupported file format. Please upload a PNG, JPG, WebP, or GIF image of the QR pass.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_QR_IMAGE_BYTES) {
      setCameraError('QR image is too large. Please upload an image under 5 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => {
      if (isMountedRef.current) {
        setCameraError('Could not read that image file. Please try another QR screenshot.');
      }
    };
    reader.onload = () => {
      if (!isMountedRef.current) return;
      const img = new Image();
      img.onerror = () => {
        if (isMountedRef.current) {
          setCameraError('That file could not be loaded as an image. Please upload a PNG or JPG QR screenshot.');
        }
      };
      img.onload = () => {
        if (!isMountedRef.current) return;
        try {
          const scale = Math.min(1, MAX_QR_CANVAS_DIM / Math.max(img.width, img.height));
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));
          const canvas = canvasRef.current || document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(img, 0, 0, width, height);
          const imageData = ctx.getImageData(0, 0, width, height);
          const qr = jsQR(imageData.data, width, height, { inversionAttempts: 'attemptBoth' });
          if (qr && qr.data) {
            handleDecodedRaw(qr.data);
          } else {
            setCameraError('No valid QR code detected in that image. Try a clearer crop of the pass QR.');
          }
        } catch {
          setCameraError('Could not decode that image file. Please upload a clean PNG or JPG QR screenshot.');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const matchedBooking = localMatchedBooking ?? remoteBooking;
  const eventMismatchMessage = (() => {
    if (!matchedBooking) return '';
    if (decodedEventId && decodedEventId !== matchedBooking.eventId) {
      return `QR event mismatch: code belongs to "${matchedBooking.eventTitle}", not the event embedded in the QR.`;
    }
    if (selectedEventScope !== 'all' && matchedBooking.eventId !== selectedEventScope) {
      return `Wrong event: this pass is for "${matchedBooking.eventTitle}", not the selected gate event.`;
    }
    return '';
  })();

  const allSlots = matchedBooking ? buildAllPassSlots(matchedBooking.quantity) : [];
  const checkedInSlots = matchedBooking ? normalizeCheckedInSlots(matchedBooking) : [];
  const isMultiTicket = Boolean(matchedBooking && matchedBooking.quantity > 1);
  const scannedSlotState =
    matchedBooking && decodedPassSlot ? getPassSlotStatus(matchedBooking, decodedPassSlot) : null;

  const handleCheckInClick = async () => {
    if (busy || !matchedBooking || matchedBooking.status !== 'confirmed' || eventMismatchMessage) return;
    setBusy(true);
    setCameraError('');
    setFeedback('');
    try {
      await onCheckIn(matchedBooking.id);
      setRemoteBooking((prev) =>
        prev && prev.id === matchedBooking.id
          ? { ...prev, status: 'checked_in', checkedInSlots: allSlots }
          : prev
      );
      setFeedback(`Checked in all ${matchedBooking.quantity} pass${matchedBooking.quantity > 1 ? 'es' : ''} for ${matchedBooking.attendeeName}.`);
    } catch (err) {
      setCameraError(parseFriendlyError(err, 'Could not check in guest.'));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckInSlotClick = async (slot: string) => {
    if (busy || !matchedBooking || !onCheckInSlot || eventMismatchMessage) return;
    setBusy(true);
    setCameraError('');
    setFeedback('');
    try {
      const updated = await onCheckInSlot(matchedBooking.id, slot);
      setRemoteBooking((prev) =>
        prev && prev.id === matchedBooking.id
          ? { ...prev, status: updated.status, checkedInSlots: updated.checkedInSlots }
          : prev
      );
      setFeedback(
        `Checked in pass ${slot} (${updated.checkedInSlots.length}/${matchedBooking.quantity} entered for ${matchedBooking.bookingCode}).`
      );
    } catch (err) {
      setCameraError(parseFriendlyError(err, `Could not check in pass ${slot}.`));
    } finally {
      setBusy(false);
    }
  };

  const handleUndoSlotClick = async (slot: string) => {
    if (busy || !matchedBooking || !onUndoCheckInSlot || eventMismatchMessage) return;
    setBusy(true);
    setCameraError('');
    setFeedback('');
    try {
      const updated = await onUndoCheckInSlot(matchedBooking.id, slot);
      setRemoteBooking((prev) =>
        prev && prev.id === matchedBooking.id
          ? { ...prev, status: updated.status, checkedInSlots: updated.checkedInSlots }
          : prev
      );
      setFeedback(
        `Reverted pass ${slot} (${updated.checkedInSlots.length}/${matchedBooking.quantity} checked in for ${matchedBooking.bookingCode}).`
      );
    } catch (err) {
      setCameraError(parseFriendlyError(err, `Could not undo pass ${slot}.`));
    } finally {
      setBusy(false);
    }
  };

  const handleCancelClick = async () => {
    if (busy || !onAdminCancelRefund || !matchedBooking || matchedBooking.status !== 'confirmed' || eventMismatchMessage) return;
    setBusy(true);
    setCameraError('');
    setFeedback('');
    try {
      const outcome = await onAdminCancelRefund(matchedBooking);
      if (outcome === false) {
        return;
      }
      setRemoteBooking((prev) =>
        prev && prev.id === matchedBooking.id
          ? { ...prev, status: 'cancelled', refundStatus: 'refunded' }
          : prev
      );
      setFeedback(`Cancelled ${matchedBooking.bookingCode} and marked ${formatINR(matchedBooking.totalAmount)} refunded.`);
    } catch (err) {
      setCameraError(parseFriendlyError(err, 'Could not cancel and refund pass.'));
    } finally {
      setBusy(false);
    }
  };

  const handleUndoClick = async () => {
    if (busy || !matchedBooking || !onUndoCheckIn || matchedBooking.status !== 'checked_in' || eventMismatchMessage) return;
    setBusy(true);
    setCameraError('');
    setFeedback('');
    try {
      await onUndoCheckIn(matchedBooking.id);
      setRemoteBooking((prev) =>
        prev && prev.id === matchedBooking.id ? { ...prev, status: 'confirmed' } : prev
      );
      setFeedback(`Reverted check-in for ${matchedBooking.bookingCode}. Pass is confirmed again.`);
    } catch (err) {
      setCameraError(parseFriendlyError(err, 'Could not undo check-in.'));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteClick = async () => {
    if (busy || !matchedBooking || !onDeleteBooking || matchedBooking.status === 'checked_in') return;
    setBusy(true);
    setCameraError('');
    setFeedback('');
    try {
      const code = matchedBooking.bookingCode;
      await onDeleteBooking(matchedBooking);
      setRemoteBooking(null);
      setDecodedCode('');
      setDecodedEventId(null);
      setDecodedPassSlot(null);
      setFeedback(`Deleted booking record ${code}.`);
    } catch (err) {
      setCameraError(parseFriendlyError(err, 'Could not delete booking record.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-scanner-title"
    >
      <div className="w-full max-w-lg bg-[#141210] border border-[#E9B95C]/40 shadow-2xl my-auto jashnika-modal-in">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#FAF5EE]/10">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#E9B95C]">
              Gate Verification
            </p>
            <h2 id="qr-scanner-title" className="font-display text-2xl text-[#FAF5EE]">
              Scan Guest QR Pass
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close QR scanner"
            className="p-1.5 text-[#B8ADA0] hover:text-[#FAF5EE] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {events.length > 0 && (
            <div>
              <label htmlFor="scanner-event-scope" className="block text-[11px] font-mono uppercase tracking-[0.12em] text-[#B8ADA0] mb-1.5">
                Gate Event Scope
              </label>
              <select
                id="scanner-event-scope"
                value={selectedEventScope}
                onChange={(e) => {
                  setSelectedEventScope(e.target.value);
                  setFeedback('');
                }}
                className="w-full bg-[#0B0A09] border border-[#FAF5EE]/15 px-3 py-2 text-xs text-[#FAF5EE] focus:border-[#E9B95C]"
              >
                <option value="all">All My Events</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Camera preview viewport */}
          <div className="relative w-full aspect-square max-h-[300px] mx-auto bg-[#0B0A09] border border-[#FAF5EE]/15 overflow-hidden flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {cameraActive && (
              <>
                <div className="absolute inset-8 border border-[#E9B95C]/70 pointer-events-none" />
                <div className="jashnika-scan-line" aria-hidden="true" />
              </>
            )}

            {!cameraActive && !decodedCode && (
              <div className="p-6 text-center space-y-3">
                <Camera className="w-8 h-8 text-[#E9B95C] mx-auto" aria-hidden="true" />
                <p className="text-sm text-[#FAF5EE]">Scan live using camera or upload a QR image</p>
                <p className="text-xs text-[#8B7E70]">
                  Works with all Jashnika (JSK-) and legacy (VSP-) digital passes.
                </p>
              </div>
            )}

            {decodedCode && !cameraActive && (
              <div className="p-6 text-center space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#E9B95C]">
                  Decoded Code
                </p>
                <p className="font-mono text-2xl text-[#FAF5EE] tracking-[0.08em]">
                  {decodedCode}
                </p>
              </div>
            )}
          </div>

          {cameraError && (
            <p role="alert" className="text-xs text-[#F26D7D] bg-[#F26D7D]/10 border border-[#F26D7D]/30 px-3.5 py-2.5">
              {cameraError}
            </p>
          )}

          {/* Action buttons: Start Camera & Upload QR Image */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {cameraActive ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-2 border border-[#FAF5EE]/25 px-5 py-2.5 text-xs font-medium text-[#FAF5EE] hover:border-[#E9B95C] cursor-pointer"
              >
                Stop Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-2 bg-[#E9B95C] text-[#0B0A09] px-5 py-2.5 text-xs font-semibold hover:bg-[#F4CB78] transition-colors cursor-pointer"
              >
                {decodedCode ? <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> : <Camera className="w-3.5 h-3.5" aria-hidden="true" />}
                {decodedCode ? 'Scan Again' : 'Start Camera'}
              </button>
            )}

            <label className="inline-flex items-center gap-2 border border-[#E9B95C]/60 text-[#E9B95C] px-5 py-2.5 text-xs font-medium hover:bg-[#E9B95C] hover:text-[#0B0A09] transition-colors cursor-pointer">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Upload QR Image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleImageUpload}
                className="sr-only"
              />
            </label>
          </div>

          {/* Manual Pass Code Verification */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleDecodedRaw(manualCode);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Or type pass code (JSK-XXXX-XXXX)"
              aria-label="Enter pass code manually"
              className="flex-1 bg-[#0B0A09] border border-[#FAF5EE]/15 px-3 py-2 text-xs font-mono uppercase text-[#FAF5EE] placeholder:text-[#8B7E70] focus:border-[#E9B95C]"
            />
            <button
              type="submit"
              className="border border-[#FAF5EE]/25 px-4 py-2 text-xs font-medium text-[#FAF5EE] hover:border-[#E9B95C] hover:text-[#E9B95C] transition-colors cursor-pointer"
            >
              Verify
            </button>
          </form>

          {/* Decoded booking verification card */}
          {decodedCode && (
            <div className="border border-[#FAF5EE]/15 bg-[#0B0A09]/80 p-4 space-y-3">
              {lookupLoading ? (
                <p className="text-xs text-[#E9B95C] font-mono">Checking pass online…</p>
              ) : !matchedBooking ? (
                <div className="flex items-start gap-2.5 text-xs text-[#F26D7D]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <p>
                    <strong>Invalid / Not Found:</strong> No pass matching{' '}
                    <span className="font-mono text-[#FAF5EE]">{decodedCode}</span> was found in
                    server records.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#FAF5EE] truncate">
                        {matchedBooking.attendeeName}
                      </p>
                      <p className="text-xs text-[#B8ADA0] truncate">{matchedBooking.eventTitle}</p>
                      <p className="text-xs text-[#8B7E70] mt-0.5">
                        {matchedBooking.tierName} · {matchedBooking.quantity} pass
                        {matchedBooking.quantity > 1 ? 'es' : ''} · {formatINR(matchedBooking.totalAmount)}
                        {decodedPassSlot ? ` · Scanned ${decodedPassSlot}` : ''}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-xs whitespace-nowrap ${
                        eventMismatchMessage || scannedSlotState === 'invalid_slot'
                          ? 'text-[#F26D7D]'
                          : scannedSlotState === 'checked_in' || matchedBooking.status === 'checked_in'
                            ? 'text-[#4CC38A]'
                            : matchedBooking.status === 'cancelled'
                              ? 'text-[#F26D7D]'
                              : 'text-[#E9B95C]'
                      }`}
                    >
                      {eventMismatchMessage
                        ? 'Wrong Event'
                        : scannedSlotState === 'invalid_slot'
                          ? `Invalid Slot (${decodedPassSlot})`
                          : matchedBooking.status === 'cancelled'
                            ? formatRefundLabel(matchedBooking)
                            : scannedSlotState === 'checked_in'
                              ? `${decodedPassSlot} Already Used`
                              : matchedBooking.status === 'checked_in'
                                ? 'Already Checked In'
                                : isMultiTicket && checkedInSlots.length > 0
                                  ? `${checkedInSlots.length}/${matchedBooking.quantity} Entered`
                                  : 'Valid Pass'}
                    </span>
                  </div>

                  {eventMismatchMessage && (
                    <div role="alert" className="flex items-start gap-2 text-xs text-[#F26D7D] bg-[#F26D7D]/10 border border-[#F26D7D]/30 px-3 py-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{eventMismatchMessage}</span>
                    </div>
                  )}

                  {scannedSlotState === 'invalid_slot' && !eventMismatchMessage && (
                    <div role="alert" className="flex items-start gap-2 text-xs text-[#F26D7D] bg-[#F26D7D]/10 border border-[#F26D7D]/30 px-3 py-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Pass slot <strong className="font-mono">{decodedPassSlot}</strong> is outside this
                        booking’s valid range (P01–P{String(matchedBooking.quantity).padStart(2, '0')}).
                      </span>
                    </div>
                  )}

                  {isMultiTicket && matchedBooking.status !== 'cancelled' && !eventMismatchMessage && (
                    <div className="space-y-2 pt-2 border-t border-[#FAF5EE]/10">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono uppercase tracking-[0.12em] text-[#B8ADA0]">
                          Individual Passes ({checkedInSlots.length}/{matchedBooking.quantity} Checked In)
                        </span>
                        <span className="text-[10px] text-[#8B7E70]">Tap a pass to toggle</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {allSlots.map((slot) => {
                          const isUsed = checkedInSlots.includes(slot);
                          const isScanned = decodedPassSlot === slot;
                          return (
                            <button
                              key={slot}
                              type="button"
                              disabled={busy || (isUsed ? !onUndoCheckInSlot : !onCheckInSlot)}
                              onClick={() => {
                                if (isUsed) void handleUndoSlotClick(slot);
                                else void handleCheckInSlotClick(slot);
                              }}
                              className={`font-mono text-[11px] px-2.5 py-1 border transition-colors cursor-pointer disabled:opacity-50 ${
                                isUsed
                                  ? 'border-[#4CC38A]/60 bg-[#4CC38A]/15 text-[#4CC38A]'
                                  : 'border-[#E9B95C]/45 bg-[#1C1915] text-[#E9B95C] hover:bg-[#E9B95C]/15'
                              } ${isScanned ? 'ring-2 ring-[#FAF5EE]/70' : ''}`}
                            >
                              {slot} {isUsed ? '✓' : '·'}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2.5 pt-2 border-t border-[#FAF5EE]/10">
                    {matchedBooking.status === 'confirmed' && !eventMismatchMessage && (
                      <>
                        {isMultiTicket && onCheckInSlot && decodedPassSlot && scannedSlotState === 'valid' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleCheckInSlotClick(decodedPassSlot)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#4CC38A] text-[#0B0A09] px-4 py-2 text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            {busy ? 'Updating…' : `Check In ${decodedPassSlot} Only`}
                          </button>
                        )}
                        {isMultiTicket && onUndoCheckInSlot && decodedPassSlot && scannedSlotState === 'checked_in' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleUndoSlotClick(decodedPassSlot)}
                            className="inline-flex items-center justify-center gap-1.5 border border-[#E9B95C]/60 text-[#E9B95C] px-3.5 py-2 text-xs font-medium hover:bg-[#E9B95C] hover:text-[#0B0A09] disabled:opacity-50 cursor-pointer"
                          >
                            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Undo {decodedPassSlot}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleCheckInClick}
                          className={`${isMultiTicket && onCheckInSlot && decodedPassSlot && scannedSlotState === 'valid' ? 'border border-[#4CC38A]/60 text-[#4CC38A] hover:bg-[#4CC38A] hover:text-[#0B0A09]' : 'flex-1 bg-[#4CC38A] text-[#0B0A09] hover:opacity-90'} inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          {busy
                            ? 'Updating…'
                            : isMultiTicket
                              ? `Check In All (${matchedBooking.quantity})`
                              : 'Confirm Check-In'}
                        </button>
                        {onAdminCancelRefund && (
                          <button
                            type="button"
                            disabled={busy || checkedInSlots.length > 0}
                            onClick={handleCancelClick}
                            title={checkedInSlots.length > 0 ? 'Undo checked-in passes before cancelling.' : undefined}
                            className="inline-flex items-center justify-center gap-1.5 border border-[#F26D7D]/60 text-[#F26D7D] px-3.5 py-2 text-xs font-medium hover:bg-[#F26D7D] hover:text-[#0B0A09] disabled:opacity-40 cursor-pointer"
                          >
                            <RefreshCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            Cancel &amp; Refund
                          </button>
                        )}
                      </>
                    )}
                    {matchedBooking.status === 'checked_in' && onUndoCheckIn && !eventMismatchMessage && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleUndoClick}
                        className="inline-flex items-center justify-center gap-1.5 border border-[#E9B95C]/60 text-[#E9B95C] px-3.5 py-2 text-xs font-medium hover:bg-[#E9B95C] hover:text-[#0B0A09] disabled:opacity-50 cursor-pointer"
                      >
                        <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Undo Check-In
                      </button>
                    )}
                    {onDeleteBooking && matchedBooking.status !== 'checked_in' && !eventMismatchMessage && (
                      confirmDelete ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleDeleteClick}
                            className="bg-[#F26D7D] text-[#0B0A09] px-3 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {busy ? 'Deleting…' : 'Confirm Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(false)}
                            className="text-xs text-[#B8ADA0] hover:text-[#FAF5EE] px-1.5 cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmDelete(true)}
                          className="inline-flex items-center justify-center gap-1.5 border border-[#F26D7D]/40 text-[#F26D7D] px-3 py-2 text-xs hover:bg-[#F26D7D] hover:text-[#0B0A09] disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      )
                    )}
                  </div>

                  {feedback && (
                    <p role="status" className="text-xs text-[#4CC38A] font-mono">
                      {feedback}
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
