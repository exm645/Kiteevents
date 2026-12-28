import QRCode from 'qrcode';
import {
  BRAND_NAME,
  FOUNDERS_NAMES,
  SUPPORT_EMAIL,
  buildPassTicketId,
  buildQrPassPayload,
  formatEventDate,
  formatEventTime,
  formatINR,
  formatTimestampIST,
} from './domain';
import type { BookingRecord } from '../types';

async function loadImageAsDataUrl(src: string): Promise<string | null> {
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read logo image.'));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function getPaymentStatusLabel(booking: BookingRecord): string {
  if (booking.paymentStatus === 'verified') return 'Payment Verified';
  if (booking.paymentStatus === 'refunded') return 'Payment Refunded';
  if (booking.paymentStatus === 'pending') return 'Payment Pending';
  if (booking.paymentStatus === 'failed') return 'Payment Failed';
  return 'Preview Mode — No Charge';
}

function getTicketStatusLabel(booking: BookingRecord): string {
  if (booking.status === 'checked_in') return 'CHECKED IN';
  if (booking.status === 'cancelled') {
    return booking.refundStatus === 'refunded' ? 'CANCELLED · REFUNDED' : 'CANCELLED';
  }
  return 'CONFIRMED PASS';
}

/**
 * Generates and downloads a real, printable PDF digital pass using jsPDF + QRCode.
 * For bookings with quantity > 1, generates one page per ticket with a distinct
 * Pass ID and high-resolution QR code (no PII, passwords, or payment secrets inside QR).
 */
export async function downloadBookingPassPdf(booking: BookingRecord): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const baseUrl = import.meta.env.BASE_URL || '/';
  const logoDataUrl = await loadImageAsDataUrl(`${baseUrl}logo-mark-192.png`);
  const qty = Math.max(1, Math.min(10, Math.floor(booking.quantity || 1)));
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const cardWidth = pageWidth - margin * 2;
  const eventDateLine = `${formatEventDate(booking.eventStartAt)}${
    formatEventTime(booking.eventStartAt) ? ` · ${formatEventTime(booking.eventStartAt)}` : ''
  }`;
  const purchaseDateLine = formatTimestampIST(booking.createdAt);
  const paymentLabel = getPaymentStatusLabel(booking);
  const statusLabel = getTicketStatusLabel(booking);

  for (let i = 1; i <= qty; i += 1) {
    if (i > 1) doc.addPage();

    const passTicketId = buildPassTicketId(booking.bookingCode, i);
    const qrPayload = buildQrPassPayload(booking.bookingCode, booking.eventId, i);
    const qrDataUrl = await QRCode.toDataURL(qrPayload, {
      width: 512,
      margin: 4,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    });

    // Outer white background for reliable printing across readers
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');

    // Ticket Card Header Band (Jaipur Nocturne dark header + champagne gold accent)
    const cardTop = 18;
    const headerHeight = 30;
    doc.setFillColor(20, 9, 30);
    doc.rect(margin, cardTop, cardWidth, headerHeight, 'F');
    doc.setFillColor(233, 185, 92);
    doc.rect(margin, cardTop + headerHeight, cardWidth, 1.5, 'F');

    let textStartX = margin + 8;
    if (logoDataUrl) {
      try {
        doc.addImage(logoDataUrl, 'PNG', margin + 8, cardTop + 6, 18, 18);
        textStartX = margin + 30;
      } catch {
        // Continue cleanly without logo if image decoding fails
      }
    }

    doc.setTextColor(233, 185, 92);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(BRAND_NAME, textStartX, cardTop + 13.5);

    doc.setTextColor(234, 226, 216);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`OFFICIAL DIGITAL ENTRY PASS  ·  PASS ${i} OF ${qty}`, textStartX, cardTop + 20.5);

    // Status pill inside header right
    const badgeColor: [number, number, number] =
      booking.status === 'checked_in'
        ? [76, 195, 138]
        : booking.status === 'cancelled'
          ? [242, 109, 125]
          : [233, 185, 92];
    doc.setTextColor(...badgeColor);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(statusLabel, pageWidth - margin - 8, cardTop + 14.5, { align: 'right' });

    doc.setTextColor(200, 190, 210);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(paymentLabel, pageWidth - margin - 8, cardTop + 20.5, { align: 'right' });

    // Ticket body border
    const bodyTop = cardTop + headerHeight + 1.5;
    const cardBodyHeight = 166;
    doc.setDrawColor(212, 200, 180);
    doc.setLineWidth(0.5);
    doc.rect(margin, bodyTop, cardWidth, cardBodyHeight, 'S');

    // Event title & venue
    let y = bodyTop + 14;
    doc.setTextColor(17, 15, 13);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    const titleLines = doc.splitTextToSize(booking.eventTitle, cardWidth - 16);
    doc.text(titleLines, margin + 8, y);
    y += titleLines.length * 8 + 2;

    doc.setTextColor(92, 82, 70);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    const venueLines = doc.splitTextToSize(`${booking.eventVenue}, ${booking.eventCity}`, cardWidth - 16);
    doc.text(venueLines, margin + 8, y);
    y += venueLines.length * 5.5 + 6;

    // Divider
    doc.setDrawColor(230, 224, 214);
    doc.line(margin + 8, y, pageWidth - margin - 8, y);
    y += 9;

    // Left details column + right QR box
    const qrBoxSize = 62;
    const qrBoxX = pageWidth - margin - 8 - qrBoxSize;
    const qrBoxY = y - 2;
    const detailWidth = qrBoxX - (margin + 14);

    const drawField = (label: string, value: string, xPos: number, yPos: number, maxW: number) => {
      doc.setTextColor(120, 108, 96);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.text(label.toUpperCase(), xPos, yPos);
      doc.setTextColor(17, 15, 13);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      const lines = doc.splitTextToSize(value || '—', maxW);
      doc.text(lines.slice(0, 2), xPos, yPos + 4.8);
      return yPos + 4.8 + Math.min(2, lines.length) * 4.5 + 5;
    };

    let ly = y;
    ly = drawField('Event Date & Time (IST)', eventDateLine, margin + 8, ly, detailWidth);
    ly = drawField('Pass Holder Name', booking.attendeeName, margin + 8, ly, detailWidth);
    ly = drawField('Ticket Category', `${booking.tierName} (Pass ${i} of ${qty})`, margin + 8, ly, detailWidth);
    ly = drawField('Booking Code', booking.bookingCode, margin + 8, ly, detailWidth);
    ly = drawField('Unique Pass ID', passTicketId, margin + 8, ly, detailWidth);
    ly = drawField('Booking ID', booking.id, margin + 8, ly, detailWidth);

    // High-contrast QR box with generous quiet zone
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(17, 15, 13);
    doc.setLineWidth(0.6);
    doc.roundedRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 2, 2, 'FD');
    doc.addImage(qrDataUrl, 'PNG', qrBoxX + 3, qrBoxY + 3, qrBoxSize - 6, qrBoxSize - 6);

    doc.setTextColor(17, 15, 13);
    doc.setFont('courier', 'bold');
    doc.setFontSize(9.5);
    doc.text(passTicketId, qrBoxX + qrBoxSize / 2, qrBoxY + qrBoxSize + 6.5, { align: 'center' });

    doc.setTextColor(110, 100, 90);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.text('SCAN AT VENUE GATE', qrBoxX + qrBoxSize / 2, qrBoxY + qrBoxSize + 11, { align: 'center' });

    // Order summary strip
    const summaryY = Math.max(ly + 2, qrBoxY + qrBoxSize + 20);
    doc.setFillColor(248, 245, 238);
    doc.setDrawColor(230, 224, 214);
    doc.rect(margin + 8, summaryY, cardWidth - 16, 22, 'FD');

    doc.setTextColor(92, 82, 70);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text('Order Total (incl. 4% fee + 18% GST):', margin + 12, summaryY + 8);
    doc.setTextColor(17, 15, 13);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(formatINR(booking.totalAmount), margin + 12, summaryY + 15);

    doc.setTextColor(92, 82, 70);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text('Issued / Purchased (IST):', pageWidth - margin - 12, summaryY + 8, { align: 'right' });
    doc.setTextColor(17, 15, 13);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(purchaseDateLine, pageWidth - margin - 12, summaryY + 15, { align: 'right' });

    // Entry instructions section below ticket card
    const instrTop = bodyTop + cardBodyHeight + 12;
    doc.setTextColor(17, 15, 13);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('Entry & Verification Instructions', margin, instrTop);

    doc.setTextColor(70, 62, 54);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const notes = [
      '1. Present this PDF (on your phone screen or printed) with a valid government photo ID at the entry gate.',
      '2. Every pass QR is validated live against our Firestore server records — screenshots or altered codes will be rejected.',
      '3. Multi-pass orders support individual pass check-in (P01, P02, ...) when updated rules are active; duplicate scans of an already used pass are rejected.',
      `4. Payment status shown above (${paymentLabel}) reflects the live backend record. Preview passes incur zero charge.`,
      ...(booking.refundNote ? [`5. Refund / Reschedule Note: ${booking.refundNote}`] : []),
      `${booking.refundNote ? '6' : '5'}. For assistance or refund enquiries, contact ${SUPPORT_EMAIL} quoting booking code ${booking.bookingCode}.`,
    ];
    let ny = instrTop + 7;
    for (const line of notes) {
      const wrapped = doc.splitTextToSize(line, cardWidth);
      doc.text(wrapped, margin, ny);
      ny += wrapped.length * 4.5 + 1.5;
    }

    // Footer attribution
    doc.setDrawColor(230, 224, 214);
    doc.line(margin, pageHeight - 20, pageWidth - margin, pageHeight - 20);
    doc.setTextColor(120, 108, 96);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(`${BRAND_NAME} · Founders: ${FOUNDERS_NAMES}`, margin, pageHeight - 13);
    doc.text(`Page ${i} of ${qty}`, pageWidth - margin, pageHeight - 13, { align: 'right' });
  }

  doc.save(`JASHNIKA-PASS-${booking.bookingCode}.pdf`);
}
