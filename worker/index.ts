/**
 * Cloudflare Worker: Static SPA Assets + Secure Cloudflare R2 Event Photo API.
 *
 * Security invariants:
 * - Uses native Cloudflare R2 binding (`EVENT_PHOTOS`) — zero static R2 access keys or secrets.
 * - Verifies Firebase Auth RS256 ID tokens cryptographically against Google's public JWKS.
 * - Enforces email_verified === true and Admin custom claim OR active Firestore staff
 *   record with `events.manage` permission (plus non-deactivated `/users/{uid}`).
 * - Validates uploaded image magic bytes (WebP, JPEG, PNG, GIF) and rejects SVG/HTML/JS.
 * - Caps uploads at 5 MB and assigns server-generated immutable object keys.
 * - Serves images with `nosniff`, ETag/304 caching, and strict key regex validation.
 */

interface R2HttpMetadata {
  contentType?: string;
  cacheControl?: string;
}

interface R2PutOptions {
  httpMetadata?: R2HttpMetadata;
  customMetadata?: Record<string, string>;
}

interface R2ObjectBody {
  body: ReadableStream<Uint8Array>;
  httpEtag: string;
  httpMetadata?: R2HttpMetadata;
  size: number;
}

interface R2BucketBinding {
  put(key: string, value: ArrayBuffer | Uint8Array | ReadableStream, options?: R2PutOptions): Promise<unknown>;
  get(key: string): Promise<R2ObjectBody | null>;
  delete(key: string): Promise<void>;
}

interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  ASSETS: AssetsBinding;
  EVENT_PHOTOS?: R2BucketBinding;
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_DB_ID?: string;
  ALLOWED_ORIGINS?: string;
}

interface JwkKey {
  kid: string;
  kty: string;
  n: string;
  e: string;
  alg?: string;
  use?: string;
}

interface VerifiedClaims {
  sub: string;
  email?: string;
  email_verified?: boolean;
  admin?: boolean;
  role?: string;
  iss: string;
  aud: string;
  exp: number;
  iat: number;
}

const DEFAULT_PROJECT_ID = 'halogen-return-14flp';
const DEFAULT_DB_ID = 'ai-studio-7aa7c35a-80d2-4cc0-a678-6b19f040cd05';
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_PREFIX_LEN = 64;
const PHOTO_KEY_RE = /^events\/[a-zA-Z0-9_-]{1,80}\/[a-zA-Z0-9_-]{8,64}\.(webp|jpg|png|gif)$/;

let cachedJwks: { keys: Map<string, CryptoKey>; expiresAt: number; fetchedAt: number } | null = null;

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function decodeJsonSegment<T>(segment: string): T {
  const bytes = base64UrlToBytes(segment);
  const text = new TextDecoder().decode(bytes);
  return JSON.parse(text) as T;
}

async function getGooglePublicKey(kid: string): Promise<CryptoKey | null> {
  const now = Date.now();
  if (cachedJwks && cachedJwks.expiresAt > now) {
    const hit = cachedJwks.keys.get(kid);
    if (hit) return hit;
    if (now - cachedJwks.fetchedAt < 10_000) return null;
  }

  const res = await fetch(JWKS_URL);
  if (!res.ok) {
    throw new Error('Unable to fetch Firebase public signing keys.');
  }
  const cacheControl = res.headers.get('Cache-Control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlSec = Math.min(3600, Math.max(60, maxAgeMatch ? Number(maxAgeMatch[1]) : 300));
  const payload = (await res.json()) as { keys?: JwkKey[] };
  const keyMap = new Map<string, CryptoKey>();

  for (const jwk of payload.keys ?? []) {
    if (!jwk.kid || jwk.kty !== 'RSA' || !jwk.n || !jwk.e) continue;
    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
    keyMap.set(jwk.kid, cryptoKey);
  }

  cachedJwks = { keys: keyMap, expiresAt: now + ttlSec * 1000, fetchedAt: now };
  return keyMap.get(kid) ?? null;
}

async function verifyFirebaseIdToken(token: string, projectId: string): Promise<VerifiedClaims> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed authorization token.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeJsonSegment<{ alg?: string; kid?: string }>(headerB64);
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm.');
  }

  const publicKey = await getGooglePublicKey(header.kid);
  if (!publicKey) {
    throw new Error('Unknown token signing key.');
  }

  const signedBytes = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const signatureBytes = base64UrlToBytes(sigB64);
  const validSig = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', publicKey, signatureBytes, signedBytes);
  if (!validSig) {
    throw new Error('Invalid token signature.');
  }

  const claims = decodeJsonSegment<VerifiedClaims>(payloadB64);
  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;

  if (claims.iss !== expectedIssuer || claims.aud !== projectId) {
    throw new Error('Token issuer or audience mismatch.');
  }
  if (!claims.sub || typeof claims.sub !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(claims.sub)) {
    throw new Error('Invalid token subject.');
  }
  if (typeof claims.exp !== 'number' || claims.exp <= nowSec) {
    throw new Error('Authorization token expired.');
  }
  if (typeof claims.iat !== 'number' || claims.iat > nowSec + 60) {
    throw new Error('Authorization token issued in the future.');
  }
  if (claims.email_verified !== true) {
    throw new Error('Verified Google account email is required.');
  }

  return claims;
}

interface FirestoreFieldValue {
  booleanValue?: boolean;
  stringValue?: string;
  arrayValue?: { values?: Array<{ stringValue?: string }> };
}

async function fetchFirestoreDoc(
  projectId: string,
  dbId: string,
  docPath: string,
  idToken: string
): Promise<{ ok: boolean; exists: boolean; fields?: Record<string, FirestoreFieldValue> }> {
  const dbSegment = dbId === '(default)' ? '(default)' : encodeURIComponent(dbId);
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${dbSegment}/documents/${docPath}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (res.status === 404) return { ok: true, exists: false };
  if (!res.ok) return { ok: false, exists: false };
  const json = (await res.json()) as { fields?: Record<string, FirestoreFieldValue> };
  return { ok: true, exists: true, fields: json.fields };
}

async function canManageEventMedia(
  claims: VerifiedClaims,
  idToken: string,
  projectId: string,
  dbId: string
): Promise<boolean> {
  if (claims.admin === true || claims.role === 'owner' || claims.role === 'admin') {
    return true;
  }

  const [userDoc, staffDoc] = await Promise.all([
    fetchFirestoreDoc(projectId, dbId, `users/${encodeURIComponent(claims.sub)}`, idToken),
    fetchFirestoreDoc(projectId, dbId, `staff/${encodeURIComponent(claims.sub)}`, idToken),
  ]);

  // Fail closed if Firestore lookup fails transiently so deactivated users cannot bypass checks
  if (!userDoc.ok || !staffDoc.ok) return false;

  const status = userDoc.fields?.accountStatus?.stringValue;
  if (status === 'deactivated') return false;
  if (!staffDoc.exists || staffDoc.fields?.active?.booleanValue !== true) return false;

  const perms = (staffDoc.fields?.permissions?.arrayValue?.values ?? [])
    .map((v) => v.stringValue)
    .filter((v): v is string => typeof v === 'string');

  return perms.includes('events.manage');
}

function detectImageFormat(bytes: Uint8Array): { mime: string; ext: 'webp' | 'jpg' | 'png' | 'gif' } | null {
  if (bytes.length < 12) return null;

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  // GIF: GIF87a or GIF89a
  if (
    bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61
  ) {
    return { mime: 'image/gif', ext: 'gif' };
  }

  return null;
}

function sanitizePrefix(raw: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return (cleaned || 'general').slice(0, MAX_PREFIX_LEN);
}

function buildCorsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin');
  if (!origin) return {};

  const reqOrigin = new URL(request.url).origin;
  if (origin === reqOrigin) return {};

  const allowList = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (allowList.includes(origin)) {
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
  }
  return {};
}

function jsonResponse(
  data: unknown,
  status: number,
  corsHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...corsHeaders,
    },
  });
}

function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get('Authorization') || '';
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

async function authorizeRequest(request: Request, env: Env): Promise<
  | { ok: true; uid: string }
  | { ok: false; status: number; error: string }
> {
  const token = extractBearerToken(request);
  if (!token) {
    return { ok: false, status: 401, error: 'Sign in with a verified Admin or Staff account first.' };
  }
  const projectId = (env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID).trim();
  const dbId = (env.FIREBASE_DB_ID || DEFAULT_DB_ID).trim();

  try {
    const claims = await verifyFirebaseIdToken(token, projectId);
    const allowed = await canManageEventMedia(claims, token, projectId, dbId);
    if (!allowed) {
      return { ok: false, status: 403, error: 'Admin or events.manage staff permission is required.' };
    }
    return { ok: true, uid: claims.sub };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Authorization failed.';
    return { ok: false, status: 401, error: msg };
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (!pathname.startsWith('/api/media/')) {
      return env.ASSETS.fetch(request);
    }

    const corsHeaders = buildCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    // 1. Health check endpoint
    if (pathname === '/api/media/health' && request.method === 'GET') {
      return jsonResponse(
        {
          ok: true,
          r2Configured: Boolean(env.EVENT_PHOTOS),
          maxUploadBytes: MAX_UPLOAD_BYTES,
        },
        200,
        corsHeaders
      );
    }

    if (!env.EVENT_PHOTOS) {
      return jsonResponse(
        {
          error: 'Cloudflare R2 bucket binding (EVENT_PHOTOS) is not configured on this deployment yet.',
        },
        503,
        corsHeaders
      );
    }

    // 2. Upload image to R2
    if (pathname === '/api/media/upload' && request.method === 'POST') {
      const auth = await authorizeRequest(request, env);
      if (!auth.ok) {
        return jsonResponse({ error: auth.error }, auth.status, corsHeaders);
      }

      const contentType = request.headers.get('Content-Type') || '';
      if (!contentType.toLowerCase().includes('multipart/form-data')) {
        return jsonResponse({ error: 'Upload must be multipart/form-data.' }, 400, corsHeaders);
      }

      let form: FormData;
      try {
        form = await request.formData();
      } catch {
        return jsonResponse({ error: 'Invalid upload payload.' }, 400, corsHeaders);
      }

      const fileEntry = form.get('file');
      if (!fileEntry || typeof fileEntry === 'string') {
        return jsonResponse({ error: 'Missing image file.' }, 400, corsHeaders);
      }

      const file = fileEntry as File;
      if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
        return jsonResponse(
          { error: 'Image must be between 1 byte and 5 MB.' },
          400,
          corsHeaders
        );
      }

      const buffer = await file.arrayBuffer();
      const detected = detectImageFormat(new Uint8Array(buffer));
      if (!detected) {
        return jsonResponse(
          { error: 'Unsupported or corrupted image file. Use WebP, JPEG, PNG, or GIF.' },
          400,
          corsHeaders
        );
      }

      const eventKeyRaw = form.get('eventKey');
      const safePrefix = sanitizePrefix(typeof eventKeyRaw === 'string' ? eventKeyRaw : 'general');
      const objectKey = `events/${safePrefix}/${crypto.randomUUID()}.${detected.ext}`;

      await env.EVENT_PHOTOS.put(objectKey, buffer, {
        httpMetadata: {
          contentType: detected.mime,
          cacheControl: 'public, max-age=31536000, immutable',
        },
        customMetadata: {
          uploadedBy: auth.uid,
          uploadedAt: new Date().toISOString(),
        },
      });

      const publicUrl = `${url.origin}/api/media/files/${objectKey}`;
      return jsonResponse(
        {
          url: publicUrl,
          key: objectKey,
          contentType: detected.mime,
          size: file.size,
        },
        201,
        corsHeaders
      );
    }

    // 3. Read / Delete R2 image by key
    if (pathname.startsWith('/api/media/files/')) {
      let objectKey: string;
      try {
        objectKey = decodeURIComponent(pathname.slice('/api/media/files/'.length));
      } catch {
        return jsonResponse({ error: 'Malformed photo key encoding.' }, 400, corsHeaders);
      }
      if (!PHOTO_KEY_RE.test(objectKey)) {
        return jsonResponse({ error: 'Invalid photo key.' }, 400, corsHeaders);
      }

      if (request.method === 'GET' || request.method === 'HEAD') {
        const obj = await env.EVENT_PHOTOS.get(objectKey);
        if (!obj) {
          return jsonResponse({ error: 'Photo not found.' }, 404, corsHeaders);
        }

        const ifNoneMatch = request.headers.get('If-None-Match');
        if (ifNoneMatch && ifNoneMatch === obj.httpEtag) {
          return new Response(null, {
            status: 304,
            headers: {
              ETag: obj.httpEtag,
              'Cache-Control': 'public, max-age=31536000, immutable',
              ...corsHeaders,
            },
          });
        }

        return new Response(request.method === 'HEAD' ? null : obj.body, {
          status: 200,
          headers: {
            'Content-Type': obj.httpMetadata?.contentType || 'image/webp',
            'Cache-Control': obj.httpMetadata?.cacheControl || 'public, max-age=31536000, immutable',
            ETag: obj.httpEtag,
            'Content-Length': String(obj.size),
            'X-Content-Type-Options': 'nosniff',
            'Cross-Origin-Resource-Policy': 'cross-origin',
            ...corsHeaders,
          },
        });
      }

      if (request.method === 'DELETE') {
        const auth = await authorizeRequest(request, env);
        if (!auth.ok) {
          return jsonResponse({ error: auth.error }, auth.status, corsHeaders);
        }
        await env.EVENT_PHOTOS.delete(objectKey);
        return jsonResponse({ ok: true, key: objectKey }, 200, corsHeaders);
      }

      return jsonResponse({ error: 'Method not allowed.' }, 405, corsHeaders);
    }

    return jsonResponse({ error: 'Not found.' }, 404, corsHeaders);
  },
};
