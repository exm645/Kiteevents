import type { User } from 'firebase/auth';
import type { BookingRecord } from '../types';

const EMAIL_API_URL = (import.meta.env.VITE_EMAIL_API_URL ?? '').trim();

/**
 * Sends a non-blocking booking confirmation email via the optional Brevo Cloudflare Worker.
 * Never throws or blocks checkout if VITE_EMAIL_API_URL is unset or the email service is down.
 */
export async function sendBookingConfirmationEmail(
  user: User,
  booking: BookingRecord
): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  if (!EMAIL_API_URL) {
    return { sent: false, skipped: true };
  }
  try {
    const idToken = await user.getIdToken();
    const resp = await fetch(EMAIL_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        bookingCode: booking.bookingCode,
        attendeeEmail: user.email || booking.attendeeEmail,
        attendeeName: booking.attendeeName,
        eventTitle: booking.eventTitle,
        eventVenue: booking.eventVenue,
        eventCity: booking.eventCity,
        eventStartAt: booking.eventStartAt,
        tierName: booking.tierName,
        quantity: booking.quantity,
        totalAmount: booking.totalAmount,
      }),
    });
    if (!resp.ok) {
      return { sent: false, error: `HTTP ${resp.status}` };
    }
    return { sent: true };
  } catch (err) {
    console.warn('Booking confirmation email skipped:', err);
    return { sent: false, error: err instanceof Error ? err.message : String(err) };
  }
}
