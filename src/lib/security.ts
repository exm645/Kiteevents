/**
 * Defense-in-depth client & data security utilities.
 *
 * Note: Client-side validation and rate limiting improve UX and neutralize
 * accidental/casual abuse. Authoritative enforcement always lives in Firestore
 * Security Rules, Firebase Auth claims, and (when deployed) server webhooks /
 * Firebase App Check.
 */

const CONTROL_CHARS_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;
const ALL_CONTROL_CHARS_RE = /[\x00-\x1F\x7F]/g;
const SAFE_DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Strips null bytes and unsafe ASCII control characters and enforces a length cap.
 * Set `preserveNewlines = true` for multi-line fields such as notes or FAQs.
 */
export function sanitizeText(input: unknown, maxLen: number, preserveNewlines = false): string {
  if (typeof input !== 'string') return '';
  const cleaned = input.replace(preserveNewlines ? CONTROL_CHARS_RE : ALL_CONTROL_CHARS_RE, '');
  return cleaned.trim().slice(0, Math.max(0, maxLen));
}

/**
 * Validates an external link before rendering in an href or opening a new tab.
 * Blocks javascript:, data:, vbscript:, embedded credentials, and malformed URLs.
 */
export function sanitizeExternalUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.replace(ALL_CONTROL_CHARS_RE, '').trim();
  if (!trimmed || trimmed.length > 500) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Parses JSON safely while stripping prototype-pollution keys.
 */
export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    const parsed = JSON.parse(raw, (key, value) => {
      if (DANGEROUS_KEYS.has(key)) return undefined;
      return value;
    });
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

/**
 * Neutralizes spreadsheet formula injection (CSV/Excel DDE attacks).
 */
export function sanitizeCsvCell(val: string | number): string {
  let str = String(val ?? '');
  if (typeof val === 'string' && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Verifies a string is safe to use as a Firestore document ID.
 */
export function isSafeDocId(id: unknown): id is string {
  return typeof id === 'string' && SAFE_DOC_ID_RE.test(id);
}

/**
 * Lightweight sliding-window client-side rate limiter to prevent double submits
 * and rapid form spam in the browser.
 */
export function createClientRateLimiter(maxActions: number, windowMs: number) {
  const timestamps: number[] = [];

  return {
    tryConsume(nowMs = Date.now()): { allowed: boolean; retryAfterMs: number } {
      const cutoff = nowMs - windowMs;
      while (timestamps.length > 0 && timestamps[0] <= cutoff) {
        timestamps.shift();
      }
      if (timestamps.length >= maxActions) {
        return {
          allowed: false,
          retryAfterMs: Math.max(0, windowMs - (nowMs - timestamps[0])),
        };
      }
      timestamps.push(nowMs);
      return { allowed: true, retryAfterMs: 0 };
    },
    reset() {
      timestamps.length = 0;
    },
  };
}

/**
 * Masks sensitive portions of an email address for safe public/non-admin display.
 */
export function maskEmail(email: string): string {
  const clean = sanitizeText(email, 160);
  const at = clean.indexOf('@');
  if (at <= 1) return clean;
  return `${clean[0]}***${clean.slice(at)}`;
}
