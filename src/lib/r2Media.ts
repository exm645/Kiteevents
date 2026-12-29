/**
 * Client-side Cloudflare R2 event media helper.
 *
 * - Validates image MIME whitelist, file size, URL safety, and R2 object keys.
 * - Compresses and resizes raster images via <canvas> into WebP (JPEG fallback),
 *   stripping EXIF metadata before uploading to `/api/media/upload`.
 * - Works same-origin on Cloudflare Workers deployments, or cross-origin when
 *   optional `VITE_MEDIA_API_BASE` is configured (no secrets in client bundles).
 */

import type { EventPhoto } from '../types';
import { sanitizeText } from './security';

export const EVENT_PHOTO_MAX_COUNT = 8;
export const EVENT_PHOTO_MAX_RAW_BYTES = 8 * 1024 * 1024;
export const EVENT_PHOTO_MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const EVENT_PHOTO_MAX_DIMENSION = 1440;
export const EVENT_PHOTO_URL_MAX = 500;
export const EVENT_PHOTO_CAPTION_MAX = 120;

export const EVENT_PHOTO_ALLOWED_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

export const EVENT_PHOTO_KEY_RE =
  /^events\/[a-zA-Z0-9_-]{1,80}\/[a-zA-Z0-9_-]{8,64}\.(webp|jpg|png|gif)$/;

const RELATIVE_MEDIA_PATH_RE =
  /^\/api\/media\/files\/events\/[a-zA-Z0-9_-]{1,80}\/[a-zA-Z0-9_-]{8,64}\.(webp|jpg|png|gif)$/;

const CONTROL_CHARS_RE = /[\x00-\x1F\x7F]/g;

export function getMediaApiBase(): string {
  const env = (typeof import.meta !== 'undefined' && (import.meta as { env?: Record<string, string | undefined> }).env) || {};
  const raw = (env.VITE_MEDIA_API_BASE || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    if (parsed.username || parsed.password) return '';
    return raw.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function isValidEventPhotoUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.replace(CONTROL_CHARS_RE, '').trim();
  if (!trimmed || trimmed.length > EVENT_PHOTO_URL_MAX) return false;
  if (RELATIVE_MEDIA_PATH_RE.test(trimmed)) return true;
  if (!trimmed.startsWith('https://')) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return true;
  } catch {
    return false;
  }
}

export function sanitizeEventPhotoKey(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.replace(CONTROL_CHARS_RE, '').trim();
  return EVENT_PHOTO_KEY_RE.test(trimmed) ? trimmed : '';
}

export function resolveMediaUrl(url: string): string {
  const clean = url.replace(CONTROL_CHARS_RE, '').trim();
  if (!clean) return '';
  if (RELATIVE_MEDIA_PATH_RE.test(clean)) {
    const base = getMediaApiBase();
    return base ? `${base}${clean}` : clean;
  }
  return isValidEventPhotoUrl(clean) ? clean : '';
}

export function normalizeEventPhotos(photos?: EventPhoto[]): EventPhoto[] {
  if (!Array.isArray(photos)) return [];
  const seen = new Set<string>();
  const normalized: EventPhoto[] = [];

  for (const item of photos) {
    if (!item || typeof item.url !== 'string') continue;
    const cleanUrl = item.url.replace(CONTROL_CHARS_RE, '').trim();
    if (!isValidEventPhotoUrl(cleanUrl) || seen.has(cleanUrl)) continue;
    seen.add(cleanUrl);

    const cleanKey = sanitizeEventPhotoKey(item.key);
    const cleanCaption = sanitizeText(item.caption ?? '', EVENT_PHOTO_CAPTION_MAX);

    const entry: EventPhoto = { url: cleanUrl };
    if (cleanKey) entry.key = cleanKey;
    if (cleanCaption) entry.caption = cleanCaption;
    normalized.push(entry);

    if (normalized.length >= EVENT_PHOTO_MAX_COUNT) break;
  }

  return normalized;
}

export function slugifyEventMediaPrefix(title: string, eventId?: string): string {
  const source = (eventId || title || 'event').toLowerCase();
  const slug = source.replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return slug || 'event';
}

export function validateRawImageFile(file: { type: string; size: number; name?: string }): string | null {
  const mime = (file.type || '').toLowerCase();
  const extOk = file.name ? /\.(png|jpe?g|webp|gif)$/i.test(file.name) : false;
  const mimeUnknown = !mime || mime === 'application/octet-stream';
  if (!EVENT_PHOTO_ALLOWED_MIMES.has(mime) && !(mimeUnknown && extOk)) {
    return 'Unsupported file format. Please choose PNG, JPG, WebP, or GIF images.';
  }
  if (file.size <= 0) {
    return 'Selected image file is empty.';
  }
  if (file.size > EVENT_PHOTO_MAX_RAW_BYTES) {
    return 'Each image must be 8 MB or smaller before compression.';
  }
  return null;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file. It may be corrupted.'));
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

/**
 * Resizes and compresses a raster image via <canvas>, stripping EXIF metadata.
 * Prefers WebP for fast mobile loads and falls back to JPEG when WebP encoding is unavailable.
 */
export async function compressImageForR2(file: File): Promise<{
  blob: Blob;
  contentType: 'image/webp' | 'image/jpeg';
  width: number;
  height: number;
}> {
  const err = validateRawImageFile(file);
  if (err) throw new Error(err);

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      throw new Error('Image dimensions could not be determined.');
    }

    const scale = Math.min(1, EVENT_PHOTO_MAX_DIMENSION / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Your browser does not support image compression.');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    let blob = await canvasToBlob(canvas, 'image/webp', 0.82);
    let contentType: 'image/webp' | 'image/jpeg' = 'image/webp';
    if (!blob || blob.type !== 'image/webp') {
      blob = await canvasToBlob(canvas, 'image/jpeg', 0.84);
      contentType = 'image/jpeg';
    }
    if (!blob) {
      throw new Error('Failed to encode compressed image.');
    }
    if (blob.size > EVENT_PHOTO_MAX_UPLOAD_BYTES) {
      // One tighter retry if the image is unusually noisy/detailed
      const retryBlob = await canvasToBlob(canvas, contentType, 0.65);
      if (!retryBlob || retryBlob.size > EVENT_PHOTO_MAX_UPLOAD_BYTES) {
        throw new Error('Compressed image still exceeds the 5 MB limit.');
      }
      blob = retryBlob;
    }

    return { blob, contentType, width: targetW, height: targetH };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function checkR2Health(): Promise<{ available: boolean; reason?: string }> {
  const endpoint = `${getMediaApiBase()}/api/media/health`;
  try {
    const res = await fetch(endpoint, { method: 'GET', cache: 'no-store' });
    if (!res.ok) {
      return {
        available: false,
        reason: res.status === 404
          ? 'R2 upload API is active on your Cloudflare Worker deployment. You can also add direct https:// photo URLs right now.'
          : 'Cloudflare R2 storage binding is not active yet.',
      };
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        available: false,
        reason: 'R2 upload API is active on your Cloudflare Worker deployment. You can also add direct https:// photo URLs right now.',
      };
    }
    const data = (await res.json()) as { ok?: boolean; r2Configured?: boolean };
    if (data.ok && data.r2Configured) {
      return { available: true };
    }
    return {
      available: false,
      reason: 'Cloudflare R2 bucket binding (EVENT_PHOTOS) needs to be attached in your Cloudflare dashboard.',
    };
  } catch {
    return {
      available: false,
      reason: 'Unable to reach R2 upload API on this host. You can still add direct https:// photo URLs.',
    };
  }
}

export async function uploadEventPhotoToR2(params: {
  file: File;
  idToken: string;
  eventKey: string;
}): Promise<EventPhoto> {
  const { file, idToken, eventKey } = params;
  const compressed = await compressImageForR2(file);
  const ext = compressed.contentType === 'image/webp' ? 'webp' : 'jpg';
  const baseName = (file.name || 'event-photo').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 40) || 'event-photo';

  const form = new FormData();
  form.append('file', new File([compressed.blob], `${baseName}.${ext}`, { type: compressed.contentType }));
  form.append('eventKey', slugifyEventMediaPrefix(eventKey));

  const endpoint = `${getMediaApiBase()}/api/media/upload`;
  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` },
      body: form,
    });
  } catch {
    throw new Error('Network error while uploading to Cloudflare R2. Please retry.');
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'R2 upload API is not active on this host yet. Deploy via Cloudflare Workers with R2 binding, or paste an https:// photo URL.'
    );
  }

  const payload = (await res.json()) as { url?: string; key?: string; error?: string };
  if (!res.ok) {
    throw new Error(payload.error || `Upload failed (HTTP ${res.status}).`);
  }
  if (!payload.url || !isValidEventPhotoUrl(payload.url)) {
    throw new Error('Server returned an invalid image URL.');
  }

  const cleanKey = sanitizeEventPhotoKey(payload.key);
  const result: EventPhoto = { url: payload.url };
  if (cleanKey) result.key = cleanKey;
  return result;
}

export async function deleteEventPhotoFromR2(params: {
  key: string;
  idToken: string;
}): Promise<boolean> {
  const cleanKey = sanitizeEventPhotoKey(params.key);
  if (!cleanKey) return false;
  const endpoint = `${getMediaApiBase()}/api/media/files/${cleanKey}`;
  try {
    const res = await fetch(endpoint, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${params.idToken}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}
