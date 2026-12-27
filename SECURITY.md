# Security Policy & Audit Summary — JASHNIKA EVENTS

> **Important Honesty Statement:** This application is **NOT** yet cleared for accepting real customer payments or handling live paid production transactions. It currently runs in safe **`manual_preview`** mode (no real money charged) with hardened Firestore rules (`isStaff()` claims, atomic inventory transactions, formula-safe CSV export). See the remaining pre-launch gates below and in [`TODO.md`](TODO.md). Having security documentation does not make the application secure.

> **Relationship to `security_spec.md`:** [`security_spec.md`](security_spec.md) documents the active hardened [`firestore.rules`](firestore.rules) invariants (identity integrity, ownership scoping, PII isolation, atomic inventory sync, `isStaff()` claims, temporal integrity, and strict key/size bounds).

## Vulnerability Reporting

Do **not** open public GitHub issues for security vulnerabilities, exposed credentials, or customer PII leaks.

- Contact the repository owner / JASHNIKA EVENTS project leadership privately via a secure channel.
- Include affected file path, impact summary, and steps to reproduce without attaching real customer data or live credentials.
- *Gap:* No dedicated `security@` mailbox or PGP key is configured in the repository yet (client setup pending per PRD Section 22).

## Secret Management & Exposure Audit

| File | Finding | Secret Value Copied? | Assessment |
| --- | --- | --- | --- |
| `firebase-applet-config.json` | Contains committed Firebase Web client config fields (`apiKey`, `appId`, `authDomain`, `firestoreDatabaseId`, etc.) | **No** (redacted) | Firebase Web client keys are intended for browser bundles, **but** HTTP referrer restrictions, App Check, and API scopes must be verified in Google Cloud Console (`TODO-SEC-08`). Not verified from repository alone. |
| `.env.example` | Empty/placeholder strings only (`VITE_GOOGLE_MAPS_API_KEY`, `VITE_PAYMENT_PROVIDER`, `VITE_RAZORPAY_KEY_ID`, `VITE_PAYMENT_API_BASE_URL`, legacy `GEMINI_API_KEY`, `APP_URL`) | No (placeholders) | No `.env` file committed; `.gitignore` ignores `.env*` with `!.env.example`. |
| `src/` | References `VITE_GOOGLE_MAPS_API_KEY`, `VITE_PAYMENT_PROVIDER`, `VITE_RAZORPAY_KEY_ID`, `VITE_PAYMENT_API_BASE_URL` | No | Client-side keys must be HTTP-referrer restricted and quota-capped if configured. Never place payment `key_secret` or webhook secrets in `VITE_*` variables. |
| Private keys / DB passwords / payment gateway secrets | None found in repository | N/A | No live backend payment secrets exist yet. |

**Mandatory secret handling rules:**
- Never commit API keys, service account JSONs, OAuth client secrets, payment gateway secrets, webhook signing secrets, SMTP/SMS tokens, or production `.env` files.
- If a secret is ever committed, rotate it immediately in the provider console and clean history with explicit approval.

## Security Inspection Checklist (Current Working Tree)

Status legend: **Verified Protection** · **Partially Implemented** · **Missing Protection** · **Not Audited**

| Control Area | Status | Verified Codebase Evidence |
| --- | --- | --- |
| Authentication controls | **Partially Implemented** | Google Sign-In via Firebase Auth (`src/contexts/AuthContext.tsx`). Rules require `request.auth.token.email_verified == true` for writes. `AuthContext` derives `isStaff` strictly from ID token claims. No phone/email OTP, MFA, or guest verified linkage yet. |
| Role-based access control (RBAC) | **Partially Implemented** | `firestore.rules` enforces `isStaff()` (`email_verified == true` and `admin == true` or `role` in `['owner', 'admin', 'support', 'staff']`) for `/queries` read/update/delete, `/meta/jashnika_seed_v2` creation, and `featured` event toggles. Event editing/booking management remains `organizerId`-scoped. |
| Server-side authorization | **Verified Protection** | Firestore rules enforce ownership (`organizerId == request.auth.uid`, `attendeeUid == request.auth.uid`) on `users`, `events`, `tiers`, and `bookings`. `/queries` read/list/update/delete are restricted to `isStaff()`. Preview auto-publish (`ensureCuratedEventPublished`) has been removed and preview listings cannot be booked. |
| Session management | **Not Audited** | Delegates entirely to Firebase Auth SDK browser persistence. No custom short-lived staff sessions, rotation, or forced logout controls. |
| Password hashing | **N/A (currently)** | No password-based login exists; delegates authentication to Google Sign-In via Firebase Auth. |
| Input validation | **Verified Protection** | Client validators in `src/lib/domain.ts` and Firestore schema checks (`hasAll`/`hasOnly`, regex, bounds, and `highlights[0..7]` item checks) in `firestore.rules`. |
| Output encoding / XSS | **Partially Implemented** | React escapes interpolated JSX text by default; no `dangerouslySetInnerHTML`, `innerHTML`, or `eval` observed in `src/`. **Gap:** No CSP headers and `index.html` uses an inline `onload` handler for font preloading. |
| SQL injection protections | **N/A (currently)** | No SQL database is present; uses Cloud Firestore SDK parameterized queries. |
| CSV / formula injection | **Verified Protection** | `buildGuestCsv` (`src/lib/domain.ts`) neutralizes leading `=`, `+`, `-`, `@`, `\t`, and `\r` characters and quotes `\r`/`\n`/`,`/`"`. Covered by unit test. |
| CSRF protections | **Partially Implemented** | Stateless Firebase Bearer token SDK calls do not rely on ambient cookies. Must add CSRF protections if introducing cookie-based backend sessions. |
| CORS configuration | **N/A (currently)** | No custom backend API exists yet. Managed by Firebase/Google APIs. |
| Rate limiting / abuse protection | **Missing Protection** | No App Check, CAPTCHA, or rate limiting on public `/queries` create writes or client booking flows. |
| File upload validation | **Partially Implemented** | `QrScannerModal.tsx` reads local image files purely client-side via `FileReader` + `jsQR` (5 MB limit, dimension clamping, error handling). No server upload/storage exists yet. |
| File access permissions | **N/A (currently)** | No Firebase Storage upload workflow exists in code (even though `storageBucket` is present in `firebase-applet-config.json`). |
| API security | **Missing Protection** | No custom REST/GraphQL backend API exists yet (`docs/PAYMENT_GATEWAY_PLUGIN.md` specifies the contract required before live payments). |
| Payment security | **Missing Protection (Preview Only)** | Runs safely in `manual_preview` mode (no money charged). Live Razorpay adapter requires a backend API implementing HMAC signature verification and webhooks. |
| Sensitive data handling & PII | **Partially Implemented** | `/queries` PII is restricted to `isStaff()`. `handleFirestoreError` logs only `{ isSignedIn, emailVerified, isAnonymous }` (no email or UID). **Remaining gaps:** QR encodes `bookingCode|eventId` rather than an opaque token hash; legal/privacy policies remain draft templates pending counsel review. |
| Logging & audit trails | **Missing Protection** | No immutable `auditLogs` collection; cancelled bookings and resolved queries can be hard-deleted from client UI (with inline confirmation). |
| Dependency vulnerabilities | **Not Audited** | `.github/workflows/deploy-pages.yml` passes `--no-audit`; no automated `npm audit`, Dependabot, or Snyk configuration exists. |
| Error handling | **Verified Protection** | `ErrorBoundary`, `parseFriendlyError`, catalog error/retry banner, and rethrowing mutation handlers prevent silent failures and false-success banners. |
| Backup & recovery | **Not Audited** | No backup schedule, PITR, or restore drill configuration exists in repository. |

## Production Security Precautions Before Accepting Real Bookings

Do **not** open live ticket sales until all remaining `P0` security and commerce items in [`TODO.md`](TODO.md) are implemented and verified in staging:

1. Deploy server-side payment gateway API, webhooks, holds, and idempotency (`docs/PAYMENT_GATEWAY_PLUGIN.md`).
2. Publish legal-counsel-reviewed privacy, terms, refund, and event rules policies (remove Draft Template Notice).
3. Run automated Firestore rules emulator tests and dependency vulnerability audits in CI.
4. Verify Firebase App Check and Google Cloud API key HTTP referrer restrictions.
5. Separate dev/staging/production environments, add immutable audit logging, and verify backup restore drills.
6. Replace human-readable QR payloads with opaque signed/hashed tokens once backend verification is introduced.

> *Restricted Note:* This document intentionally avoids publishing step-by-step exploit payloads. Keep any future penetration-test outputs or sensitive vulnerability reports in private, access-controlled internal storage rather than a public repository.
