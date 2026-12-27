# Security Policy & Audit Summary — JASHNIKA EVENTS

> **Important Honesty Statement:** This application is **NOT** currently audited or cleared for accepting real customer payments or handling production personal data at scale. Multiple P0 security gaps are verified in the codebase (listed below and tracked in [`TODO.md`](TODO.md)). Having security documentation does not make the application secure.

> **Relationship to `security_spec.md`:** The repository contains a pre-existing [`security_spec.md`](security_spec.md) written for the earlier *Vespera* Phase 0 design. It has been preserved untouched, but several of its statements no longer match the active [`firestore.rules`](firestore.rules) (details in [`docs/KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md)).

## Vulnerability Reporting

Do **not** open public GitHub issues for security vulnerabilities, exposed credentials, or customer PII leaks.

- Contact the repository owner / JASHNIKA EVENTS project leadership privately via a secure channel.
- Include affected file path, impact summary, and steps to reproduce without attaching real customer data or live credentials.
- *Gap:* No dedicated `security@` mailbox or PGP key is configured in the repository yet (client setup pending per PRD Section 22).

## Secret Management & Exposure Audit

A read-only pattern scan was run across the repository (excluding `.git/`, `bun.lock`, and `.gmp_cache/`) on 27 December 2026:

| File | Finding | Secret Value Copied? | Assessment |
| --- | --- | --- | --- |
| `firebase-applet-config.json` | Contains committed Firebase Web client config fields: `apiKey`, `appId`, `authDomain`, `firestoreDatabaseId`, `measurementId`, `messagingSenderId`, `oAuthClientId`, `projectId`, `recaptchaSiteKey`, `storageBucket` | **No** (redacted) | Firebase Web client keys are intended for browser bundles, **but** HTTP referrer restrictions, App Check, and API scopes must be verified in Google Cloud Console (`TODO-SEC-08`). Not verified from repository alone. |
| `.env.example` | Placeholder strings only: `GEMINI_API_KEY="MY_GEMINI_API_KEY"`, `APP_URL="MY_APP_URL"` | No (placeholders) | No `.env` file committed; `.gitignore` ignores `.env*` with `!.env.example`. |
| `src/` | References `import.meta.env.VITE_GOOGLE_MAPS_API_KEY` (not defined in `.env.example`) | No | Client-side Maps key must be HTTP-referrer restricted and quota-capped if configured. |
| Private keys / DB passwords / payment gateway secrets | None found in repository | N/A | No payment gateway or server secrets exist yet. |

**Mandatory secret handling rules:**
- Never commit API keys, service account JSONs, OAuth client secrets, payment gateway secrets, webhook signing secrets, SMTP/SMS tokens, or production `.env` files.
- If a secret is ever committed, rotate it immediately in the provider console and clean history with explicit approval.

## Security Inspection Checklist (Verified Status as of `898fc67`)

Status legend: **Verified Protection** · **Partially Implemented** · **Missing Protection** · **Not Audited**

| Control Area | Status | Verified Codebase Evidence |
| --- | --- | --- |
| Authentication controls | **Partially Implemented** | Google Sign-In via Firebase Auth (`src/contexts/AuthContext.tsx`). Rules require `request.auth.token.email_verified == true` for writes. No phone/email OTP, no MFA, no session revocation UI, no guest verified linkage (`TODO-FEAT-08`, `TODO-SEC-03`). |
| Role-based access control (RBAC) | **Missing Protection** | `users/{uid}.role` is hardcoded to `'member'`. No admin/staff/finance/scanner roles exist. Any signed-in user can open Organizer Console UI and create events (`TODO-SEC-03`). |
| Server-side authorization | **Partially Implemented** | Firestore rules enforce ownership (`organizerId == request.auth.uid`, `attendeeUid == request.auth.uid`) on `users`, `events`, `tiers`, and `bookings`. **Critical gap:** `/queries/{queryId}` allows **any** signed-in user to read/list all customer inquiries and **any** verified user to update/delete them (`TODO-SEC-01`). Also preview auto-publish lets first booking user claim `organizerId` (`TODO-SEC-02`). |
| Session management | **Not Audited** | Delegates entirely to Firebase Auth SDK browser persistence. No custom short-lived staff sessions, rotation, or forced logout controls. |
| Password hashing | **N/A (currently)** | No password-based login exists; delegates authentication to Google Sign-In via Firebase Auth. |
| Input validation | **Partially Implemented** | Client validators in `src/lib/domain.ts` and Firestore schema checks (`hasAll`/`hasOnly`, regex, bounds) in `firestore.rules`. **Gap:** `isValidHighlights` checks only `items[0]` (`TODO-SEC-06`). |
| Output encoding / XSS | **Partially Implemented** | React escapes interpolated JSX text by default; no `dangerouslySetInnerHTML`, `innerHTML`, or `eval` observed in `src/`. **Gap:** No CSP headers and `index.html` uses an inline `onload` handler (`TODO-SEC-10`). |
| SQL injection protections | **N/A (currently)** | No SQL database is present; uses Cloud Firestore SDK parameterized queries. (Must enforce parameterized queries when/if migrating to PostgreSQL per PRD Section 17.) |
| CSV / formula injection | **Missing Protection** | `buildGuestCsv` (`src/lib/domain.ts:399-420`) does not neutralize leading `=`, `+`, `-`, `@`, `\t`, or `\r` (`TODO-SEC-04`). |
| CSRF protections | **Partially Implemented** | Stateless Firebase Bearer token SDK calls do not rely on ambient cookies. Must add CSRF protections if introducing cookie-based backend sessions. |
| CORS configuration | **N/A (currently)** | No custom backend API exists. Managed by Firebase/Google APIs. |
| Rate limiting / abuse protection | **Missing Protection** | No App Check, CAPTCHA, or rate limiting on public `/queries` writes (`TODO-SEC-09`) or client booking flows. |
| File upload validation | **Partially Implemented** | `QrScannerModal.tsx` reads local image files purely client-side via `FileReader` + `jsQR` (no server upload/storage). Media library upload does not exist yet. |
| File access permissions | **N/A (currently)** | No Firebase Storage or object storage upload workflow exists in code (even though `storageBucket` is present in `firebase-applet-config.json`). |
| API security | **Missing Protection** | No custom REST/GraphQL backend API exists (`docs/API_DOCUMENTATION.md`). |
| Payment security | **Missing Protection** | No payment gateway, server order creation, signature verification, webhook verification, or idempotency exists (`TODO-FEAT-01`). Bookings confirm immediately without payment. |
| Sensitive data handling & PII | **Missing Protection** | (1) `/queries` exposes PII to any signed-in user (`TODO-SEC-01`). (2) `handleFirestoreError` logs and throws `authInfo` including email & UID (`TODO-SEC-07`). (3) QR encodes human-readable `bookingCode` + `eventId` rather than opaque token hash (`TODO-SEC-05`). (4) No privacy notice, DPDP consent, or retention schedule (`TODO-FEAT-03`). |
| Logging & audit trails | **Missing Protection** | No immutable `auditLogs` collection; bookings and queries can be hard-deleted from client UI (`TODO-DB-03`). `checkInBooking` can be reverted with `undoCheckInBooking`. |
| Dependency vulnerabilities | **Not Audited** | `node_modules/` is not installed and `.github/workflows/deploy-pages.yml` passes `--no-audit`. No `npm audit`, Dependabot, or Snyk configuration exists. |
| Error handling | **Partially Implemented** | `ErrorBoundary` and `parseFriendlyError` exist, **but** `handleFirestoreError` leaks PII in thrown JSON, `App.tsx` swallows errors before scanner success banners (`TODO-BUG-01`), and catalog fetch failure silently falls back to preview data (`TODO-UI-02`). |
| Backup & recovery | **Not Audited** | No backup schedule, PITR, or restore drill configuration exists in repository (`TODO-INFRA-02`). |

## Production Security Precautions Before Accepting Real Bookings

Do **not** open live ticket sales until all `P0` security and commerce items in [`TODO.md`](TODO.md) are implemented and verified in staging:

1. Close `/queries` PII exposure (`TODO-SEC-01`).
2. Disable preview auto-publish ownership claiming (`TODO-SEC-02`).
3. Implement server-verified RBAC and admin MFA (`TODO-SEC-03`).
4. Neutralize CSV formula injection (`TODO-SEC-04`).
5. Implement server-side payment gateway, webhooks, holds, and backend API (`TODO-FEAT-01`, `TODO-FEAT-02`, `TODO-FEAT-06`).
6. Publish client-approved legal/privacy/refund policies and consent capture (`TODO-FEAT-03`).
7. Run automated Firestore rules emulator tests (`TODO-TEST-01`) and dependency vulnerability audit.
8. Verify Firebase App Check and Google Cloud API key HTTP referrer restrictions (`TODO-SEC-08`).
9. Separate dev/staging/production environments and verify backup restore drills (`TODO-INFRA-01`, `TODO-INFRA-02`).

> *Restricted Note:* This document intentionally avoids publishing step-by-step exploit payloads. Keep any future penetration-test outputs or sensitive vulnerability reports in private, access-controlled internal storage rather than a public repository.
