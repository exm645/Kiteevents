import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CheckCircle2, RotateCcw, Upload, X, AlertTriangle, RefreshCcw, Undo2, Trash2 } from 'lucide-react';
import { extractBookingCodeFromQr, formatINR, formatRefundLabel } from '../lib/domain';
import { parseFriendlyError } from '../lib/firestoreError';
import type { BookingRecord } from '../types';

interface QrScannerModalProps {
  bookings: BookingRecord[];
  onClose: () => void;
  onCheckIn: (bookingId: string) => Promise<void>;
  onAdminCancelRefund: (booking: BookingRecord) => Promise<void>;
  onUndoCheckIn?: (bookingId: string) => Promise<void>;
  onDeleteBooking?: (booking: BookingRecord) => Promise<void>;
}

export function QrScannerModal({
  bookings,
  onClose,
  onCheckIn,
  onAdminCancelRefund,
  onUndoCheckIn,
  onDeleteBooking,
}: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [decodedCode, setDecodedCode] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [busy, setBusy] = useState(false);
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
      const code = extractBookingCodeFromQr(raw);
      if (!code) return;
      setDecodedCode(code);
      setFeedback('');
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
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, width, height);
        const imageData = ctx.getImageData(0, 0, width, height);
        const qr = jsQR(imageData.data, width, height, { inversionAttempts: 'dontInvert' });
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
    setFeedback('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access is not available in this browser. Upload a QR screenshot instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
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
      if (isMountedRef.current) {
        setCameraError('Camera permission denied or unavailable. You can upload a QR pass image below.');
        setCameraActive(false);
      }
    }
  }, [scanFrame]);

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

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError('');
    setFeedback('');
    const reader = new FileReader();
    reader.onerror = () => {
      setCameraError('Could not read that image file. Please try another QR screenshot.');
    };
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => {
        setCameraError('That file could not be loaded as an image. Please upload a PNG or JPG QR screenshot.');
      };
      img.onload = () => {
        const canvas = canvasRef.current || document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, img.width, img.height);
        const qr = jsQR(imageData.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
        if (qr && qr.data) {
          handleDecodedRaw(qr.data);
        } else {
          setCameraError('No valid QR code detected in that image. Try a clearer crop of the pass QR.');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const matchedBooking = decodedCode
    ? bookings.find((b) => b.bookingCode.toUpperCase() === decodedCode.toUpperCase()) ?? null
    : null;

  const handleCheckInClick = async () => {
    if (!matchedBooking || matchedBooking.status !== 'confirmed') return;
    setBusy(true);
    setCameraError('');
    try {
      await onCheckIn(matchedBooking.id);
      setFeedback(`Checked in ${matchedBooking.attendeeName} (${matchedBooking.quantity} pass${matchedBooking.quantity > 1 ? 'es' : ''}).`);
    } catch (err) {
      setCameraError(parseFriendlyError(err, 'Could not check in guest.'));
    } finally {
      setBusy(false);
    }
  };

  const handleCancelClick = async () => {
    if (!matchedBooking || matchedBooking.status !== 'confirmed') return;
    setBusy(true);
    setCameraError('');
    try {
      await onAdminCancelRefund(matchedBooking);
      setFeedback(`Cancelled ${matchedBooking.bookingCode} and marked ${formatINR(matchedBooking.totalAmount)} refunded.`);
    } catch (err) {
      setCameraError(parseFriendlyError(err, 'Could not cancel and refund pass.'));
    } finally {
      setBusy(false);
    }
  };

  const handleUndoClick = async () => {
    if (!matchedBooking || !onUndoCheckIn || matchedBooking.status !== 'checked_in') return;
    setBusy(true);
    setCameraError('');
    try {
      await onUndoCheckIn(matchedBooking.id);
      setFeedback(`Reverted check-in for ${matchedBooking.bookingCode}. Pass is confirmed again.`);
    } catch (err) {
      setCameraError(parseFriendlyError(err, 'Could not undo check-in.'));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteClick = async () => {
    if (!matchedBooking || !onDeleteBooking) return;
    setBusy(true);
    setCameraError('');
    try {
      const code = matchedBooking.bookingCode;
      await onDeleteBooking(matchedBooking);
      setDecodedCode('');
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
      <div className="w-full max-w-lg bg-[#121216] border border-[#D4AF6A]/40 shadow-2xl my-auto jashnika-modal-in">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#F4EFE6]/10">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#D4AF6A]">
              Gate Verification
            </p>
            <h2 id="qr-scanner-title" className="font-display text-2xl text-[#F4EFE6]">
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
            className="p-1.5 text-[#A39E93] hover:text-[#F4EFE6] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Camera preview viewport */}
          <div className="relative w-full aspect-square max-h-[300px] mx-auto bg-[#0B0B0D] border border-[#F4EFE6]/15 overflow-hidden flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {cameraActive && (
              <>
                <div className="absolute inset-8 border border-[#D4AF6A]/70 pointer-events-none" />
                <div className="jashnika-scan-line" aria-hidden="true" />
              </>
            )}

            {!cameraActive && !decodedCode && (
              <div className="p-6 text-center space-y-3">
                <Camera className="w-8 h-8 text-[#D4AF6A] mx-auto" aria-hidden="true" />
                <p className="text-sm text-[#F4EFE6]">Scan live using camera or upload a QR image</p>
                <p className="text-xs text-[#6E6A61]">
                  Works with all Jashnika (JSK-) and legacy (VSP-) digital passes.
                </p>
              </div>
            )}

            {decodedCode && !cameraActive && (
              <div className="p-6 text-center space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#D4AF6A]">
                  Decoded Code
                </p>
                <p className="font-mono text-2xl text-[#F4EFE6] tracking-[0.08em]">
                  {decodedCode}
                </p>
              </div>
            )}
          </div>

          {cameraError && (
            <p role="alert" className="text-xs text-[#D16B6B] bg-[#D16B6B]/10 border border-[#D16B6B]/30 px-3.5 py-2.5">
              {cameraError}
            </p>
          )}

          {/* Action buttons: Start Camera & Upload QR Image */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {cameraActive ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-2 border border-[#F4EFE6]/25 px-5 py-2.5 text-xs font-medium text-[#F4EFE6] hover:border-[#D4AF6A] cursor-pointer"
              >
                Stop Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-2 bg-[#D4AF6A] text-[#0B0B0D] px-5 py-2.5 text-xs font-semibold hover:bg-[#E2C48A] transition-colors cursor-pointer"
              >
                {decodedCode ? <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> : <Camera className="w-3.5 h-3.5" aria-hidden="true" />}
                {decodedCode ? 'Scan Again' : 'Start Camera'}
              </button>
            )}

            <label className="inline-flex items-center gap-2 border border-[#D4AF6A]/60 text-[#D4AF6A] px-5 py-2.5 text-xs font-medium hover:bg-[#D4AF6A] hover:text-[#0B0B0D] transition-colors cursor-pointer">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Upload QR Image
              <input
                type="file"
                accept="image/*"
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
              className="flex-1 bg-[#0B0B0D] border border-[#F4EFE6]/15 px-3 py-2 text-xs font-mono uppercase text-[#F4EFE6] placeholder:text-[#6E6A61] focus:border-[#D4AF6A]"
            />
            <button
              type="submit"
              className="border border-[#F4EFE6]/25 px-4 py-2 text-xs font-medium text-[#F4EFE6] hover:border-[#D4AF6A] hover:text-[#D4AF6A] transition-colors cursor-pointer"
            >
              Verify
            </button>
          </form>

          {/* Decoded booking verification card */}
          {decodedCode && (
            <div className="border border-[#F4EFE6]/15 bg-[#0B0B0D]/80 p-4 space-y-3">
              {!matchedBooking ? (
                <div className="flex items-start gap-2.5 text-xs text-[#D16B6B]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <p>
                    No pass matching <span className="font-mono text-[#F4EFE6]">{decodedCode}</span>{' '}
                    was found in your events’ guest list.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F4EFE6] truncate">
                        {matchedBooking.attendeeName}
                      </p>
                      <p className="text-xs text-[#A39E93] truncate">{matchedBooking.eventTitle}</p>
                      <p className="text-xs text-[#6E6A61] mt-0.5">
                        {matchedBooking.tierName} · {matchedBooking.quantity} pass
                        {matchedBooking.quantity > 1 ? 'es' : ''} · {formatINR(matchedBooking.totalAmount)}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-xs whitespace-nowrap ${
                        matchedBooking.status === 'checked_in'
                          ? 'text-[#7FB08E]'
                          : matchedBooking.status === 'cancelled'
                            ? 'text-[#D16B6B]'
                            : 'text-[#D4AF6A]'
                      }`}
                    >
                      {matchedBooking.status === 'checked_in'
                        ? 'Checked In'
                        : matchedBooking.status === 'cancelled'
                          ? formatRefundLabel(matchedBooking)
                          : 'Valid Pass'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-2 border-t border-[#F4EFE6]/10">
                    {matchedBooking.status === 'confirmed' && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleCheckInClick}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#7FB08E] text-[#0B0B0D] px-4 py-2 text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          {busy ? 'Updating…' : 'Confirm Check-In'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleCancelClick}
                          className="inline-flex items-center justify-center gap-1.5 border border-[#D16B6B]/60 text-[#D16B6B] px-3.5 py-2 text-xs font-medium hover:bg-[#D16B6B] hover:text-[#0B0B0D] disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          Cancel &amp; Refund
                        </button>
                      </>
                    )}
                    {matchedBooking.status === 'checked_in' && onUndoCheckIn && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleUndoClick}
                        className="inline-flex items-center justify-center gap-1.5 border border-[#D4AF6A]/60 text-[#D4AF6A] px-3.5 py-2 text-xs font-medium hover:bg-[#D4AF6A] hover:text-[#0B0B0D] disabled:opacity-50 cursor-pointer"
                      >
                        <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Undo Check-In
                      </button>
                    )}
                    {onDeleteBooking && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleDeleteClick}
                        className="inline-flex items-center justify-center gap-1.5 border border-[#D16B6B]/40 text-[#D16B6B] px-3 py-2 text-xs hover:bg-[#D16B6B] hover:text-[#0B0B0D] disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    )}
                  </div>

                  {feedback && (
                    <p role="status" className="text-xs text-[#7FB08E] font-mono">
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
