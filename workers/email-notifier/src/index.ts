/**
 * Standalone Cloudflare Worker for JASHNIKA EVENTS transactional booking emails
 * using Brevo Free Plan (300 emails/day free).
 *
 * Security design:
 * - Verifies caller's Firebase ID token against Google Identity Toolkit before sending.
 * - Requires email_verified == true and recipient email == authenticated user's email
 *   (prevents quota abuse / open-relay spam).
 * - Strict CORS allowlist + HTML escaping on every interpolated field.
 * - Secrets stored ONLY in Cloudflare Worker secrets (`npx wrangler secret put BREVO_API_KEY`).
 *
 * Optional Worker env vars / secrets:
 * - BREVO_API_KEY (secret, required)
 * - FIREBASE_WEB_API_KEY (var or secret, required)
 * - SENDER_EMAIL (var, required — must be a verified sender in Brevo)
 * - SENDER_NAME (var, optional — defaults to "JASHNIKA EVENTS")
 * - ALLOWED_ORIGINS (var, optional comma-separated override)
 */

interface Env {
  BREVO_API_KEY: string;
  FIREBASE_WEB_API_KEY: string;
  SENDER_EMAIL: string;
  SENDER_NAME?: string;
  ALLOWED_ORIGINS?: string;
}

const DEFAULT_ORIGINS = [
  'https://jashnikaevents.com',
  'https://www.jashnikaevents.com',
  'https://exm645.github.io',
  'http://localhost:3000',
];

const BOOKING_CODE_RE = /^(VSP|JSK)-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getCorsHeaders(origin: string | null, env: Env): HeadersInit {
  const allowed = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowList = allowed.length > 0 ? allowed : DEFAULT_ORIGINS;
  const allowOrigin = origin && allowList.includes(origin) ? origin : allowList[0];
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };
}

function jsonResponse(data: unknown, status: number, corsHeaders: HeadersInit): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders,
    },
  });
}

async function verifyFirebaseIdToken(
  idToken: string,
  apiKey: string
): Promise<{ email: string; emailVerified: boolean } | null> {
  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  if (!resp.ok) return null;
  const payload = (await resp.json()) as {
    users?: Array<{ email?: string; emailVerified?: boolean }>;
  };
  const user = payload.users?.[0];
  if (!user?.email) return null;
  return { email: user.email.toLowerCase(), emailVerified: Boolean(user.emailVerified) };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');
    const cors = getCorsHeaders(origin, env);
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    if (url.pathname === '/health' && request.method === 'GET') {
      return jsonResponse({ ok: true, service: 'jashnika-email-notifier' }, 200, cors);
    }

    if (url.pathname !== '/api/send-booking-email' || request.method !== 'POST') {
      return jsonResponse({ ok: false, error: 'Not found' }, 404, cors);
    }

    if (!env.BREVO_API_KEY || !env.FIREBASE_WEB_API_KEY || !env.SENDER_EMAIL) {
      return jsonResponse({ ok: false, error: 'Email worker is not configured yet.' }, 503, cors);
    }

    const authHeader = request.headers.get('Authorization') || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return jsonResponse({ ok: false, error: 'Missing Authorization Bearer token.' }, 401, cors);
    }

    const verifiedUser = await verifyFirebaseIdToken(match[1].trim(), env.FIREBASE_WEB_API_KEY);
    if (!verifiedUser || !verifiedUser.emailVerified) {
      return jsonResponse({ ok: false, error: 'Invalid or unverified user token.' }, 401, cors);
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid JSON body.' }, 400, cors);
    }

    const bookingCode = String(body.bookingCode || '').trim().toUpperCase();
    const attendeeEmail = String(body.attendeeEmail || '').trim().toLowerCase();
    const attendeeName = String(body.attendeeName || 'Guest').trim().slice(0, 100);
    const eventTitle = String(body.eventTitle || '').trim().slice(0, 120);
    const eventVenue = String(body.eventVenue || '').trim().slice(0, 120);
    const eventCity = String(body.eventCity || 'Jaipur').trim().slice(0, 60);
    const eventStartAt = String(body.eventStartAt || '').trim().slice(0, 40);
    const tierName = String(body.tierName || 'Pass').trim().slice(0, 60);
    const quantity = Number(body.quantity);
    const totalAmount = Number(body.totalAmount);

    if (!BOOKING_CODE_RE.test(bookingCode)) {
      return jsonResponse({ ok: false, error: 'Invalid booking code format.' }, 400, cors);
    }
    if (!attendeeEmail || attendeeEmail !== verifiedUser.email) {
      return jsonResponse(
        { ok: false, error: 'Recipient email must match the signed-in account.' },
        403,
        cors
      );
    }
    if (!eventTitle || !Number.isInteger(quantity) || quantity < 1 || quantity > 10 || !Number.isFinite(totalAmount) || totalAmount < 0) {
      return jsonResponse({ ok: false, error: 'Invalid booking details.' }, 400, cors);
    }

    const htmlContent = `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;background:#0B0A09;color:#FAF5EE;padding:28px;border:1px solid #3A3126;">
        <p style="font-size:11px;letter-spacing:2px;color:#E9B95C;text-transform:uppercase;margin:0 0 8px;">JASHNIKA EVENTS · JAIPUR</p>
        <h1 style="font-size:22px;margin:0 0 12px;color:#FAF5EE;">Pass Confirmation — ${escapeHtml(bookingCode)}</h1>
        <p style="font-size:14px;color:#D6CBBF;line-height:1.5;">Namaste ${escapeHtml(attendeeName)}, your pass reservation is confirmed in Preview Mode.</p>
        <div style="background:#141210;border:1px solid #2D261F;padding:16px;margin:18px 0;font-size:13px;line-height:1.7;">
          <div><strong style="color:#E9B95C;">Event:</strong> ${escapeHtml(eventTitle)}</div>
          <div><strong style="color:#E9B95C;">Venue:</strong> ${escapeHtml(eventVenue)}, ${escapeHtml(eventCity)}</div>
          <div><strong style="color:#E9B95C;">Date:</strong> ${escapeHtml(eventStartAt)}</div>
          <div><strong style="color:#E9B95C;">Pass:</strong> ${escapeHtml(tierName)} &times; ${quantity}</div>
          <div><strong style="color:#E9B95C;">Total (Preview):</strong> &#8377;${Math.round(totalAmount).toLocaleString('en-IN')}</div>
        </div>
        <p style="font-size:13px;color:#B8ADA0;">Open <strong>My Passes</strong> on <a href="https://jashnikaevents.com/dashboard" style="color:#E9B95C;">jashnikaevents.com</a> to view your QR pass or download the printable PDF.</p>
      </div>
    `;

    const brevoResp = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: {
          name: env.SENDER_NAME || 'JASHNIKA EVENTS',
          email: env.SENDER_EMAIL,
        },
        to: [{ email: attendeeEmail, name: attendeeName }],
        subject: `Pass Confirmed: ${eventTitle} (${bookingCode})`,
        htmlContent,
      }),
    });

    if (!brevoResp.ok) {
      const errText = await brevoResp.text();
      console.error('Brevo send failed:', brevoResp.status, errText.slice(0, 300));
      return jsonResponse({ ok: false, error: 'Email provider rejected request.' }, 502, cors);
    }

    const result = (await brevoResp.json()) as { messageId?: string };
    return jsonResponse({ ok: true, messageId: result.messageId || null }, 200, cors);
  },
};
