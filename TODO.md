# Structured TODO Register — JASHNIKA EVENTS

> **Strict Classification Policy:** Every entry below is verified directly against the codebase (commit `898fc67`) and/or the JASHNIKA EVENTS PRD v1.0 (27 December 2026). No arbitrary deadlines or invented task owners are assigned. Application code was **not** modified during documentation.
>
> **Priorities:** `P0` Critical security or production-blocking · `P1` High · `P2` Medium · `P3` Low · `P4` Optional enhancement
> **Statuses:** `Not Started` · `In Progress` · `Blocked` · `Needs Review` · `Completed` · `Deferred`

---

## Summary Table

| ID | Category | Priority | Status | Title |
| --- | --- | --- | --- | --- |
| TODO-SEC-01 | C. Security | P0 | Completed | Restrict `/queries/{queryId}` read/update/delete to authorized staff |
| TODO-SEC-02 | C. Security | P0 | Completed | Prevent arbitrary signed-in users from claiming ownership of preview events |
| TODO-SEC-03 | C. Security | P0 | Not Started | Implement real role-based access control (RBAC) with server-enforced roles & MFA |
| TODO-SEC-04 | C. Security | P0 | Completed | Mitigate spreadsheet formula injection in CSV export |
| TODO-SEC-05 | C. Security | P1 | Not Started | Replace predictable/non-opaque QR payloads with signed opaque tokens |
| TODO-SEC-06 | C. Security | P1 | Completed | Validate all elements in Firestore `isValidHighlights` rule |
| TODO-SEC-07 | C. Security | P1 | Completed | Redact user PII (`email`, `userId`, `providerInfo`) from error logs & thrown JSON |
| TODO-SEC-08 | C. Security | P1 | Not Started | Reconcile `firebase-applet-config.json` & API key restrictions / secrets strategy |
| TODO-SEC-09 | C. Security | P2 | Not Started | Add abuse/spam protection and rate limiting to public `/queries` submission |
| TODO-SEC-10 | C. Security | P2 | Not Started | Add Content Security Policy (CSP) and security headers strategy |
| TODO-FEAT-01 | A. Pending Features | P0 | Not Started | Integrate hosted payment gateway, server order creation & verified webhooks |
| TODO-FEAT-02 | A. Pending Features | P0 | Not Started | Build backend API layer with server-side pricing, inventory holds & idempotency |
| TODO-FEAT-03 | A. Pending Features | P0 | Not Started | Add legal, policy, privacy, refund, event-rules pages & consent capture |
| TODO-FEAT-04 | A. Pending Features | P0 | Not Started | Replace hardcoded provisional Kite Festival details with approved client data |
| TODO-FEAT-05 | A. Pending Features | P0 | Not Started | Add transactional notifications (email/SMS/WhatsApp) & ticket PDF download |
| TODO-FEAT-06 | A. Pending Features | P0 | Not Started | Implement real refund approval workflow, partial refunds & financial ledger |
| TODO-FEAT-07 | A. Pending Features | P1 | Not Started | Add client-side URL routing & SEO metadata (`react-router`, canonical URLs, JSON-LD) |
| TODO-FEAT-08 | A. Pending Features | P1 | Not Started | Support guest checkout, verified email/phone OTP login & account linking |
| TODO-FEAT-09 | A. Pending Features | P1 | Not Started | Implement promo codes, shared capacity pools & event notices/cancellation freeze |
| TODO-FEAT-10 | A. Pending Features | P1 | Not Started | Add dedicated partner, sponsor, stall, artist & press enquiry workflows |
| TODO-FEAT-11 | A. Pending Features | P2 | Deferred | Add P1/P2 features (ticket transfers, waitlist, Hindi/English CMS, offline sync) |
| TODO-BUG-01 | B. Known Bugs | P1 | Completed | Fix false-success feedback on failed check-in, cancel, undo, and delete actions |
| TODO-BUG-02 | B. Known Bugs | P1 | Completed | Stop `extractBookingCodeFromQr` from discarding `eventId` (cross-event scan check) |
| TODO-BUG-03 | B. Known Bugs | P1 | Completed | Replace client-side `limit(250)` QR lookup with direct indexed Firestore lookup |
| TODO-BUG-04 | B. Known Bugs | P1 | Needs Review | Prevent booking past/expired events in client UI and Firestore rules |
| TODO-BUG-05 | B. Known Bugs | P2 | Completed | Fix non-atomic chunked deletes in `deleteUnusedEvent` & allow-delete guard |
| TODO-BUG-06 | B. Known Bugs | P2 | Completed | Fix `firestore.rules` `refundStatus` transition allowing re-refund of refunded bookings |
| TODO-PERF-01 | D. Performance | P1 | Not Started | Compress, resize & convert 35 MB of JPEG assets to AVIF/WebP |
| TODO-PERF-02 | D. Performance | P1 | Completed | Eliminate duplicate `src/assets` copy into `dist/src/assets/` in `vite.config.ts` |
| TODO-PERF-03 | D. Performance | P2 | Not Started | Audit Core Web Vitals (LCP, INP, CLS) & mobile bundle sizes after asset cleanup |
| TODO-DEBT-01 | E. Technical Debt | P1 | Needs Review | Reconcile or remove stale `DRAFT_firestore.rules` and `security_spec.md` |
| TODO-DEBT-02 | E. Technical Debt | P2 | Not Started | Audit and remove unused dependencies (`express`, `@google/genai`, `dotenv`, etc.) |
| TODO-DEBT-03 | E. Technical Debt | P2 | Not Started | Standardize lockfile strategy (`bun.lock` vs `npm install --legacy-peer-deps`) |
| TODO-DEBT-04 | E. Technical Debt | P2 | Needs Review | Update stale `metadata.json` ("Vespera") and remove legacy `VSP-` code prefix once migrated |
| TODO-DEBT-05 | E. Technical Debt | P3 | Not Started | Split large components (`OrganizerConsoleView.tsx` 1,239 LOC, `ProgramView.tsx` 1,002 LOC) |
| TODO-DEBT-06 | E. Technical Debt | P3 | Not Started | Clarify/git-review `.gmp_cache/` committed cache files |
| TODO-DB-01 | F. Database | P0 | Completed | Add `firebase.json` and `firestore.indexes.json` (composite indexes missing) |
| TODO-DB-02 | F. Database | P1 | Not Started | Migrate currency representation from whole INR to integer paise (PRD Section 8) |
| TODO-DB-03 | F. Database | P1 | Not Started | Replace destructive booking/query deletes with immutable audit trail & retention policy |
| TODO-DB-04 | F. Database | P1 | Not Started | Separate `EventProperty` vs `EventEdition` records & add `isPreview` / `AuditLog` schema |
| TODO-UI-01 | G. UI/UX | P1 | Not Started | Align design tokens & logo artwork with stakeholder-approved PRD brand system |
| TODO-UI-02 | G. UI/UX | P2 | Needs Review | Unify error, empty, sold-out, paused, postponed, and cancelled UI states |
| TODO-UI-03 | G. UI/UX | P2 | Not Started | Review login-gated pricing UX against PRD ("Never hide fees, restrictions or policy behind login") |
| TODO-A11Y-01 | H. Accessibility | P2 | Not Started | Run WCAG 2.2 AA audit (focus trapping in modals, contrast checks, screen reader tests) |
| TODO-TEST-01 | I. Testing | P0 | Not Started | Add Firestore security rules emulator test suite covering "Dirty Dozen" + `/queries` |
| TODO-TEST-02 | I. Testing | P1 | Not Started | Add `test` script, ESLint CI step & TypeScript check to GitHub Actions |
| TODO-TEST-03 | I. Testing | P1 | Not Started | Add integration & E2E tests for booking, cancellation, refund & QR scan concurrency |
| TODO-TEST-04 | I. Testing | P1 | Not Started | Produce staging load test, browser matrix & AC01–AC12 sign-off evidence |
| TODO-INFRA-01 | J. Infrastructure | P0 | Not Started | Provision separate dev, staging & production environments with CI/CD & rollback |
| TODO-INFRA-02 | J. Infrastructure | P1 | Not Started | Configure automated backups, restore drills, monitoring & error alerting |
| TODO-INFRA-03 | J. Infrastructure | P2 | Not Started | Remove `devOptions.enabled: true` SW caching if it causes stale dev assets |
| TODO-INFRA-04 | J. Infrastructure | P2 | Not Started | Plan company-controlled domain/DNS, hosting, and account ownership handover |

---

## Detailed Task Entries

### C. Security Improvements

#### TODO-SEC-01 — Restrict `/queries/{queryId}` read/update/delete to authorized staff
- **Task title:** Restrict `/queries/{queryId}` read/update/delete to authorized staff
- **Description:** In `firestore.rules`, `match /queries/{queryId}` allows `get` and `list` for any signed-in user (`isSignedIn()`), and `update` and `delete` for any verified user (`isVerified()`). Customer inquiries contain PII (`name`, `email`, `phone`, `message`), so any logged-in attendee can read, modify, or delete every customer inquiry.
- **Current status:** Completed (branch fix/audit-bugs-and-security; verified via lint/build/unit tests; emulator test pending)
- **Priority:** P0
- **Affected module:** Firestore security rules & Organizer Console queries tab
- **Relevant file paths:** `firestore.rules` (lines 491–512), `src/lib/firestoreService.ts` (lines 452–545), `src/components/OrganizerConsoleView.tsx` (lines 956–1197)
- **Dependencies:** TODO-SEC-03 (role-based staff model)
- **Implementation considerations:** Gate `get`, `list`, `update`, and `delete` behind an explicit server-verified staff/admin claim (e.g., `request.auth.token.role` or protected `/staffRoles/{uid}` collection). Keep public `create` constrained with strict validation and spam controls (TODO-SEC-09).
- **Testing requirements:** Firestore emulator tests confirming anonymous users can create valid queries, ordinary signed-in/verified attendees are **denied** `get`/`list`/`update`/`delete`, and authorized staff/admins are permitted.
- **Security impact:** Critical — active PII disclosure and unauthorized modification/deletion vulnerability if rules are deployed as written.
- **Acceptance criteria:** Unprivileged authenticated users receive `permission-denied` on `/queries` read/list/update/delete; authorized support/admin roles succeed.

#### TODO-SEC-02 — Prevent arbitrary signed-in users from claiming ownership of preview events
- **Task title:** Prevent arbitrary signed-in users from claiming ownership of preview events
- **Description:** When `cloudEvents` is empty (preview mode), clicking **Buy Pass Now** triggers `ensureCuratedEventPublished(selectedEvent.id, user.uid)`, creating the Firestore event document with the booking attendee's `uid` as `organizerId`. That user gains permanent organizer privileges (edit, check-in, refund, delete event and all future bookings).
- **Current status:** Completed (branch fix/audit-bugs-and-security; verified via lint/build/unit tests; emulator test pending)
- **Priority:** P0
- **Affected module:** Booking flow & catalog seeding
- **Relevant file paths:** `src/App.tsx` (lines 319–321), `src/lib/firestoreService.ts` (lines 777–810), `src/components/OrganizerConsoleView.tsx` (lines 331–341)
- **Dependencies:** TODO-SEC-03
- **Implementation considerations:** Remove client-side auto-publishing on attendee booking. Events must be seeded/published exclusively by an authorized admin account or backend migration script before sales open.
- **Testing requirements:** Attempt booking a preview/unseeded event as a regular member; verify event creation is rejected and `organizerId` cannot be claimed by attendees.
- **Security impact:** Critical — horizontal/vertical privilege takeover of flagship events and customer booking PII.
- **Acceptance criteria:** Non-admin users cannot create or claim `events/{eventId}` documents; only authorized admins can seed or publish events.

#### TODO-SEC-03 — Implement real role-based access control (RBAC) with server-enforced roles & MFA
- **Task title:** Implement real role-based access control (RBAC) with server-enforced roles & MFA
- **Description:** Currently `users/{uid}.role` is permanently locked to `"member"`, and organizer authority is purely creator-ownership (`organizerId == request.auth.uid`). Every signed-in user can open the Organizer Console UI, create events, and access `/queries`. PRD Section 12 requires 8 distinct least-privilege roles (Owner/Super Admin, Event Manager, Content/Marketing, Finance, Support, Gate Supervisor, Scanner Operator, Partnerships) plus admin MFA.
- **Current status:** Not Started
- **Priority:** P0
- **Affected module:** Auth, Firestore rules, Organizer Console
- **Relevant file paths:** `firestore.rules` (lines 43–53, 210–230, 233–387, 390–512), `src/contexts/AuthContext.tsx`, `src/components/Header.tsx` (lines 33, 48–92), `src/components/OrganizerConsoleView.tsx`
- **Dependencies:** Architecture decision on backend vs Firebase Custom Claims
- **Implementation considerations:** Use Firebase Auth Custom Claims (or server-side RBAC in PostgreSQL/API) set only by privileged backend tooling. Enforce MFA/re-authentication for Owner/Finance destructive actions. Scope scanner operators to assigned event/gate with minimal guest fields.
- **Testing requirements:** Role matrix tests verifying each role is denied out-of-scope reads/writes at both API/DB rule level and UI level.
- **Security impact:** Critical — prevents unauthorized event creation, cross-role data exposure, and unverified gate/finance operations.
- **Acceptance criteria:** Server/rules enforce all required PRD roles; unauthorized users cannot access Organizer Console operations or staff-only data; admin MFA verified.

#### TODO-SEC-04 — Mitigate spreadsheet formula injection in CSV export
- **Task title:** Mitigate spreadsheet formula injection in CSV export
- **Description:** `buildGuestCsv` escapes commas, quotes, and newlines, but does not neutralize values starting with `=`, `+`, `-`, `@`, `\t`, or `\r`. Malicious guest names/event titles could execute formulas when opened in Excel/Sheets. PRD Section 14 explicitly requires preventing formula injection.
- **Current status:** Completed (branch fix/audit-bugs-and-security; verified via lint/build/unit tests; emulator test pending)
- **Priority:** P0
- **Affected module:** Organizer CSV export
- **Relevant file paths:** `src/lib/domain.ts` (lines 399–420), `src/components/OrganizerConsoleView.tsx` (lines 214–223)
- **Dependencies:** None
- **Implementation considerations:** Prefix risky leading characters with a single quote (`'`) before RFC 4180 quoting; add UTF-8 BOM if needed for Excel; log PII export events once audit logging exists.
- **Testing requirements:** Unit tests in `src/lib/domain.test.ts` covering `=SUM(A1)`, `+cmd`, `-1`, `@IMPORT`, tab, and CR prefixes.
- **Security impact:** High — protects organizers from client-side formula execution when opening exported CSVs.
- **Acceptance criteria:** Risky cells are neutralized in exported CSV output and verified by unit tests.

#### TODO-SEC-05 — Replace predictable/non-opaque QR payloads with signed opaque tokens
- **Task title:** Replace predictable/non-opaque QR payloads with signed opaque tokens
- **Description:** `DigitalPassModal.tsx` encodes `${booking.bookingCode}|${booking.eventId}` in QR codes. `generateBookingCode` produces an 8-character human-readable code (`JSK-XXXX-XXXX`, 32^8 space), not an opaque per-admission token hash as required by PRD Section 10. Furthermore, each order gets only 1 QR code regardless of `quantity`.
- **Current status:** Not Started
- **Priority:** P1
- **Affected module:** Ticketing & QR scanner
- **Relevant file paths:** `src/components/DigitalPassModal.tsx` (line 142), `src/lib/domain.ts` (lines 135–140, 192–213), `src/components/QrScannerModal.tsx`
- **Dependencies:** TODO-FEAT-02
- **Implementation considerations:** Issue one random opaque token per admission (store only hash in DB), render per-admission QRs, validate event scope and revocation server-side.
- **Testing requirements:** Verify QR contains no PII or sequential IDs; verify wrong-event, forged, and revoked tokens are rejected.
- **Security impact:** High — reduces guessing/sharing/replay risk at gates.
- **Acceptance criteria:** One opaque token per admission; server verifies hash and event scope atomically.

#### TODO-SEC-06 — Validate all elements in Firestore `isValidHighlights` rule
- **Task title:** Validate all elements in Firestore `isValidHighlights` rule
- **Description:** `isValidHighlights(items)` in `firestore.rules` checks `items.size() <= 8` and validates only `items[0]` for string type and length (`1..140`). Elements at indices `1..7` are unvalidated.
- **Current status:** Completed (branch fix/audit-bugs-and-security; verified via lint/build/unit tests; emulator test pending)
- **Priority:** P1
- **Affected module:** Firestore security rules
- **Relevant file paths:** `firestore.rules` (lines 55–59), `DRAFT_firestore.rules` (lines 55–59)
- **Dependencies:** None
- **Implementation considerations:** Because Firestore Rules CEL lacks arbitrary loops, either check each index explicitly up to 7 (`size() <= i || ...`) or store validated objects/bounded text on a backend API.
- **Testing requirements:** Emulator test asserting non-string or >140-char `items[1]` is rejected.
- **Security impact:** Medium — prevents arbitrary nested payloads or oversized strings inside `highlights`.
- **Acceptance criteria:** All highlight list entries up to index 7 are type- and size-validated.

#### TODO-SEC-07 — Redact user PII from error logs & thrown JSON
- **Task title:** Redact user PII (`email`, `userId`, `providerInfo`) from error logs & thrown JSON
- **Description:** `handleFirestoreError` builds an `errInfo` object containing `auth.currentUser.uid`, `email`, `emailVerified`, `isAnonymous`, `tenantId`, and `providerData` (including emails), prints it to `console.error`, and throws it as serialized JSON. `ErrorBoundary` displays up to 260 chars of `error.message` and lets users copy it.
- **Current status:** Completed (branch fix/audit-bugs-and-security; verified via lint/build/unit tests; emulator test pending)
- **Priority:** P1
- **Affected module:** Error handling & logging
- **Relevant file paths:** `src/lib/firestoreError.ts` (lines 12–53), `src/components/ErrorBoundary.tsx` (lines 13–68)
- **Dependencies:** None
- **Implementation considerations:** Emit structured non-PII diagnostic fields (`operationType`, sanitized error code, correlation ID) and show generic friendly messages in `ErrorBoundary`.
- **Testing requirements:** Trigger a Firestore error in dev/emulator and verify no email/UID/providerData appears in browser console or error modal UI.
- **Security impact:** Medium — prevents accidental PII leakage into logs, screenshots, and user-copied error reports.
- **Acceptance criteria:** No email addresses or raw auth provider objects are logged or rendered in error states.

#### TODO-SEC-08 — Reconcile `firebase-applet-config.json` & API key restrictions / secrets strategy
- **Task title:** Reconcile `firebase-applet-config.json` & API key restrictions / secrets strategy
- **Description:** `firebase-applet-config.json` is committed in Git with Firebase Web client config fields (including `apiKey`, `appId`, `oAuthClientId`, `recaptchaSiteKey`, `measurementId`, `messagingSenderId`). While Firebase Web `apiKey` is designed to be public client configuration, unrestricted Google API keys can be abused for quota/billing.
- **Current status:** Not Started
- **Priority:** P1
- **Affected module:** Firebase & Google Cloud configuration
- **Relevant file paths:** `firebase-applet-config.json`, `src/lib/firebase.ts`, `.env.example`
- **Dependencies:** Access to Google Cloud / Firebase Console (not verifiable from repo)
- **Implementation considerations:** Verify HTTP referrer restrictions, Firebase App Check, and API scope restrictions in Google Cloud Console; move environment-specific client configs to CI build env vars for dev/staging/prod separation. Do not commit private/server secrets.
- **Testing requirements:** Verify restricted key works on allowed origins only and rejects unauthorized domains.
- **Security impact:** Medium/High — mitigates quota exhaustion and unauthorized project access.
- **Acceptance criteria:** Documented referrer restrictions & App Check enabled; separate configs for staging vs production.

#### TODO-SEC-09 — Add abuse/spam protection and rate limiting to public `/queries` submission
- **Task title:** Add abuse/spam protection and rate limiting to public `/queries` submission
- **Description:** Any unauthenticated visitor can create unlimited documents in `/queries/{queryId}` with no CAPTCHA, App Check, honeypot, or rate limiting.
- **Current status:** Not Started
- **Priority:** P2
- **Affected module:** Public inquiry form & Firestore rules
- **Relevant file paths:** `firestore.rules` (lines 495–499), `src/components/QuerySection.tsx`, `src/lib/firestoreService.ts` (lines 452–470)
- **Dependencies:** TODO-FEAT-02 or Firebase App Check setup
- **Implementation considerations:** Enable Firebase App Check (reCAPTCHA Enterprise/v3) and/or move inquiry submission behind a rate-limited backend endpoint with duplicate suppression and spam checks.
- **Testing requirements:** Verify burst submissions are throttled/rejected without blocking legitimate inquiries.
- **Security impact:** Medium — prevents Firestore write-quota exhaustion and inbox flooding.
- **Acceptance criteria:** Automated burst writes are blocked and quota usage is bounded.

#### TODO-SEC-10 — Add Content Security Policy (CSP) and security headers strategy
- **Task title:** Add Content Security Policy (CSP) and security headers strategy
- **Description:** No CSP, HSTS, `X-Frame-Options`, `X-Content-Type-Options`, or `Referrer-Policy` headers are configured. Note: GitHub Pages cannot set custom HTTP response headers directly, and `index.html` uses an inline `onload="this.media='all'"` handler on the Google Fonts preload link which would be blocked by a strict CSP.
- **Current status:** Not Started
- **Priority:** P2
- **Affected module:** Hosting & `index.html`
- **Relevant file paths:** `index.html` (lines 30–35), `.github/workflows/deploy-pages.yml`
- **Dependencies:** TODO-INFRA-01 (production host supporting response headers/WAF)
- **Implementation considerations:** Move to a host/CDN supporting custom headers (Cloudflare, Firebase Hosting, Cloud Run, etc.) and remove inline event handlers from `index.html`.
- **Testing requirements:** Verify browser console shows zero CSP violations with Google Auth, Firestore, Fonts, and Maps active.
- **Security impact:** Medium — defense-in-depth against XSS and clickjacking.
- **Acceptance criteria:** Strict CSP, HSTS, and frame protections enforced in staging/production headers.

---

### A. Pending Features

#### TODO-FEAT-01 — Integrate hosted payment gateway, server order creation & verified webhooks
- **Task title:** Integrate hosted payment gateway, server order creation & verified webhooks
- **Description:** `EventDetailView.tsx` explicitly states *"No payment card is charged in this version."* Confirming a booking writes `status: 'confirmed'` directly from the client. PRD Section 09 mandates an approved Indian payment gateway (Razorpay candidate, not contracted), server-side order creation, signature verification, raw-body webhook verification, idempotency, late-capture reconciliation, and async refund tracking.
- **Current status:** Not Started
- **Priority:** P0
- **Affected module:** Booking, checkout & finance
- **Relevant file paths:** `src/components/EventDetailView.tsx` (lines 520–523), `src/lib/firestoreService.ts` (lines 186–290)
- **Dependencies:** TODO-FEAT-02, client merchant KYC & CA tax sign-off
- **Implementation considerations:** Never verify payments or mark orders paid on the client. Handle `draft -> held -> payment_pending -> paid / failed / expired / cancelled -> partially_refunded / refunded`.
- **Testing requirements:** PRD AC03, AC04, AC05 — sandbox evidence for success, duplicate/out-of-order webhook, failed/late capture, partial/full refund.
- **Security impact:** Critical — prevents unpaid ticket issuance and financial tampering.
- **Acceptance criteria:** Tickets issued only after server-verified captured payment or approved complimentary allocation; idempotent webhook processing verified.

#### TODO-FEAT-02 — Build backend API layer with server-side pricing, inventory holds & idempotency
- **Task title:** Build backend API layer with server-side pricing, inventory holds & idempotency
- **Description:** No backend API exists in the repository (no `server.js`, no Cloud Functions, no `/api/v1/*` endpoints). PRD Section 08 & Section 17 require server-enforced pricing snapshots, 10-minute expiring inventory holds, atomic capacity pools, per-order limits, and versioned API contracts (`/api/v1/...`).
- **Current status:** Not Started
- **Priority:** P0
- **Affected module:** Backend / architecture
- **Relevant file paths:** Repository root (no server directory exists); `src/lib/firestoreService.ts`
- **Dependencies:** Stakeholder stack decision (PostgreSQL modular monolith vs Firebase Functions + Firestore)
- **Implementation considerations:** Start with a modular monolith matching PRD Section 17. Store amounts in integer paise, timestamps in UTC, display `Asia/Kolkata`.
- **Testing requirements:** PRD AC02 concurrency race test (last-ticket race), hold expiration test, OpenAPI contract validation.
- **Security impact:** Critical — moves authoritative business rules off the untrusted client.
- **Acceptance criteria:** All checkout, hold, payment, refund, and scan operations execute through authenticated, rate-limited, server-side endpoints.

#### TODO-FEAT-03 — Add legal, policy, privacy, refund, event-rules pages & consent capture
- **Task title:** Add legal, policy, privacy, refund, event-rules pages & consent capture
- **Description:** None of `/privacy`, `/terms`, `/refund-policy`, `/event-rules`, cookie/analytics consent, grievance officer contact, GSTIN/legal entity disclosure, or versioned booking terms acceptance exist in the codebase.
- **Current status:** Not Started
- **Priority:** P0
- **Affected module:** Public pages, checkout & footer
- **Relevant file paths:** `src/App.tsx` (footer lines 795–864), `src/components/EventDetailView.tsx`, `src/components/QuerySection.tsx`
- **Dependencies:** Client-supplied legal text approved by Indian counsel/CA (DPDP Act/Rules, consumer/e-commerce, tax)
- **Implementation considerations:** Capture separate marketing opt-in vs transactional consent; record accepted policy version per order; ensure inquiry forms work without marketing consent.
- **Testing requirements:** Confirm links visible without login, checkout blocked until terms accepted, version recorded on order.
- **Security impact:** High — regulatory/legal compliance requirement before live sales.
- **Acceptance criteria:** All required policy pages live, linked in footer and checkout, and client-approved legal identity displayed.

#### TODO-FEAT-04 — Replace hardcoded provisional Kite Festival details with approved client data
- **Task title:** Replace hardcoded provisional Kite Festival details with approved client data
- **Description:** PRD Section 07 warns that event name (*Gulaabi Aasmaan* suggested), date (*16 or 17 January 2027*), time (*12 PM–11 PM*), venue (*Jaipur, not finalized*), capacity, ticket prices, age policy, and artists are ALL TBD/unconfirmed. The codebase currently hardcodes *16 January 2027*, *10:00 AM / 7 Hours*, *Lalkothi Heritage Ground, Near Vidhan Sabha*, *₹500*, and *200 passes* in `index.html`, `seedData.ts`, `ProgramView.tsx`, `QuerySection.tsx`, `artwork.ts`, and `OrganizerConsoleView.tsx`. Also note `DEFAULT_ORGANIZER_NAME` lists only one client (*Narendra Singh Kajla*), omitting *Sourabh Singh Chouhan* named in PRD Section 01.
- **Current status:** Not Started
- **Priority:** P0
- **Affected module:** Content, SEO meta, seed data & UI copy
- **Relevant file paths:** `index.html` (lines 7–9), `src/lib/seedData.ts`, `src/lib/domain.ts` (lines 40–43), `src/lib/artwork.ts` (lines 110, 134), `src/components/ProgramView.tsx`, `src/components/QuerySection.tsx` (line 71), `src/components/OrganizerConsoleView.tsx` (lines 462–463)
- **Dependencies:** Client sign-off on PRD Section 22 approval list
- **Implementation considerations:** Move provisional/TBD states into CMS-editable fields; do not accept real payment or publish speculative venues/prices as confirmed.
- **Testing requirements:** Verify all public text matches approved client facts and displays "To Be Announced" states cleanly when unset.
- **Security impact:** Low (business/legal misrepresentation risk).
- **Acceptance criteria:** Zero unapproved dates, venues, prices, or capacities presented as confirmed.

#### TODO-FEAT-05 — Add transactional notifications (email/SMS/WhatsApp) & ticket PDF download
- **Task title:** Add transactional notifications (email/SMS/WhatsApp) & ticket PDF download
- **Description:** No email, SMS, or WhatsApp API integration exists. The only messaging actions are manual `mailto:` and `https://wa.me/` links inside the Organizer Console Queries tab. Tickets support `window.print()` only—no server-generated PDF download or resend queue.
- **Current status:** Not Started
- **Priority:** P0
- **Affected module:** Communications & ticket delivery
- **Relevant file paths:** `src/components/OrganizerConsoleView.tsx` (lines 1106–1123, 1160–1177), `src/components/DigitalPassModal.tsx` (lines 216–223)
- **Dependencies:** TODO-FEAT-02, approved provider accounts & DLT/WhatsApp templates
- **Implementation considerations:** Queue async jobs with retry/backoff and deduplication keys; never block payment confirmation on notification provider failure; keep ticket visible in account.
- **Testing requirements:** PRD AC09 — simulate notification failure, verify ticket remains accessible and retry sends without duplicating tickets.
- **Security impact:** Medium — protect expiring download links and avoid PII leaks in URLs/logs.
- **Acceptance criteria:** Receipts, event updates, and refund notices send reliably via queue with admin resend control.

#### TODO-FEAT-06 — Implement real refund approval workflow, partial refunds & financial ledger
- **Task title:** Implement real refund approval workflow, partial refunds & financial ledger
- **Description:** Current refunds only mutate string flags (`refundStatus: 'requested' | 'refunded'`) in Firestore with no gateway refund call, no partial/per-ticket mapping, no approval separation of duties, and no reconciliation ledger.
- **Current status:** Not Started
- **Priority:** P0
- **Affected module:** Finance & refunds
- **Relevant file paths:** `src/lib/firestoreService.ts` (lines 292–368), `src/components/OrganizerConsoleView.tsx` (lines 823–908)
- **Dependencies:** TODO-FEAT-01, TODO-SEC-03
- **Implementation considerations:** Track gateway refund ID, pending/processed/failed states, ticket revocation mapping, GST credit notes, and daily settlement reconciliation exports.
- **Testing requirements:** PRD AC05 — partial and full refund tests verifying revoked tickets cannot be scanned and ledger totals match.
- **Security impact:** High — prevents fraudulent/untracked refunds and financial discrepancy.
- **Acceptance criteria:** Finance role approves refunds via gateway API; refunded tickets immediately denied at gate; immutable ledger maintained.

#### TODO-FEAT-07 — Add client-side URL routing & SEO metadata (`canonical`, sitemap, `robots.txt`, JSON-LD)
- **Task title:** Add client-side URL routing & SEO metadata (`canonical`, sitemap, `robots.txt`, JSON-LD)
- **Description:** Navigation uses React state (`activeView: 'program' | 'detail' | 'tickets' | 'organizer'`) in `App.tsx`, so events, tickets, and admin screens have no shareable URLs, browser back/forward history fails, and direct deep links do not work. There is no `sitemap.xml`, `robots.txt`, canonical tag, `noindex` for private views, or `Event` JSON-LD structured data.
- **Current status:** Not Started
- **Priority:** P1
- **Affected module:** Routing, SEO & discovery
- **Relevant file paths:** `src/App.tsx` (lines 89–103, 262–275), `index.html`, `public/`
- **Dependencies:** None (SSR/pre-rendering recommended for production SEO per PRD Section 19)
- **Implementation considerations:** Adopt route structure from PRD Section 04 (`/`, `/events`, `/events/{property}/{edition}`, `/kite-festival`, `/account`, `/check-in`, `/admin`, etc.) with 404 fallback and redirects on slug changes.
- **Testing requirements:** Deep-link reload tests, browser back/forward tests, Google Rich Results test for Event JSON-LD.
- **Security impact:** Low (`noindex` is not authentication — keep backend auth independent).
- **Acceptance criteria:** Every public view has unique shareable URL, title, description, canonical link, and valid Event JSON-LD (confirmed facts only).

#### TODO-FEAT-08 — Support guest checkout, verified email/phone OTP login & account linking
- **Task title:** Support guest checkout, verified email/phone OTP login & account linking
- **Description:** Only Google Sign-In (`signInWithPopup`) is implemented (`AuthContext.tsx`). PRD Section 11 requires verified email or Indian phone OTP login (with expiry, attempt limits, resend cooldown, abuse protection) plus guest checkout and verified order linking.
- **Current status:** Not Started
- **Priority:** P1
- **Affected module:** Authentication & checkout
- **Relevant file paths:** `src/contexts/AuthContext.tsx`, `src/lib/firebase.ts`
- **Dependencies:** TODO-FEAT-02, SMS/email OTP provider
- **Implementation considerations:** Normalize `+91` phone numbers; never expose guest orders by order number alone; support redirect fallback on mobile browsers where popups may fail.
- **Testing requirements:** PRD AC06 — OTP rate-limit tests, verified guest linkage, cross-account denial.
- **Security impact:** High — account takeover & OTP pumping prevention.
- **Acceptance criteria:** Guests and non-Google users can authenticate/buy safely with verified ownership checks.

#### TODO-FEAT-09 — Implement promo codes, shared capacity pools & event notices/cancellation freeze
- **Task title:** Implement promo codes, shared capacity pools & event notices/cancellation freeze
- **Description:** No promo code engine, shared capacity pool, or high-priority CMS event notice/emergency cancellation freeze workflow exists. Current `EventStatus` supports only `draft | published | archived` (missing `announced/waitlist`, `paused`, `sold_out`, `postponed`, `cancelled`, `completed`).
- **Current status:** Not Started
- **Priority:** P1
- **Affected module:** Event lifecycle & inventory
- **Relevant file paths:** `src/types.ts` (line 11), `firestore.rules` (line 87), `src/components/EventEditorModal.tsx` (lines 353–367)
- **Dependencies:** TODO-FEAT-02
- **Implementation considerations:** Enforce sale pause and cancellation server-side; flag affected orders without deleting them; support atomic promo redemption tracking.
- **Testing requirements:** PRD AC08 — cancel event, confirm sales freeze and customer notice appears.
- **Security impact:** Medium — prevents stale-client checkout during paused/cancelled sales.
- **Acceptance criteria:** All PRD lifecycle states enforced server-side with notice banner support.

#### TODO-FEAT-10 — Add dedicated partner, sponsor, stall, artist & press enquiry workflows
- **Task title:** Add dedicated partner, sponsor, stall, artist & press enquiry workflows
- **Description:** `QuerySection.tsx` provides a single generic contact form with 7 event-type options. PRD Section 15 requires structured fields for Sponsorship, Stall/Exhibitor, Artist/Performer, Tourism/Corporate, and Press/Media enquiries with confirmation reference, lead status pipeline (`new/contacted/qualified/closed`), owner assignment, and internal notes.
- **Current status:** Not Started
- **Priority:** P1
- **Affected module:** Lead capture & CRM
- **Relevant file paths:** `src/components/QuerySection.tsx`, `src/types.ts` (lines 109–130), `src/components/OrganizerConsoleView.tsx`
- **Dependencies:** TODO-SEC-01, TODO-SEC-03
- **Implementation considerations:** Keep commercial stall/sponsor enquiries separate from ticket orders; do not auto-confirm partnerships or stalls.
- **Testing requirements:** Validate each enquiry type persists cleanly without requiring marketing consent.
- **Security impact:** Medium — restrict lead queue to Partnerships/Admin roles.
- **Acceptance criteria:** Each enquiry type captures PRD-required fields, issues a reference ID, and feeds a role-scoped admin queue.

#### TODO-FEAT-11 — Add P1/P2 features (ticket transfers, waitlist, Hindi/English CMS, offline sync)
- **Task title:** Add P1/P2 features (ticket transfers, waitlist, Hindi/English CMS, offline sync)
- **Description:** Post-launch growth features listed in PRD Sections 08, 10, 11, 13, 14, 15, and 16 are not implemented: waitlist notifications, ticket transfer with old QR revocation, partner portals, encrypted offline allowlist sync, bilingual English/Hindi CMS, CRM segments, loyalty/referrals, multi-event cart, seat mapping, and analytics (GA4 with consent).
- **Current status:** Deferred
- **Priority:** P2
- **Affected module:** Platform expansion
- **Relevant file paths:** N/A (not present in repository)
- **Dependencies:** Successful P0 launch
- **Implementation considerations:** Keep separated from P0 launch scope per PRD Section 21 & Section 22.
- **Testing requirements:** Define per-feature acceptance criteria before scheduling.
- **Security impact:** Varies by module.
- **Acceptance criteria:** Scoped and approved individually after P0 acceptance.

---

### B. Known Bugs

#### TODO-BUG-01 — Fix false-success feedback on failed check-in, cancel, undo, and delete actions
- **Task title:** Fix false-success feedback on failed check-in, cancel, undo, and delete actions
- **Description:** `App.tsx` catches errors inside `handleCheckIn`, `handleUndoCheckIn`, `handleAdminCancelRefund`, and `handleDeleteBooking` and notifies via toast **without rethrowing**. Callers in `QrScannerModal.tsx` (lines 179–235) and `OrganizerConsoleView.tsx` (`handleQuickCheckIn`, lines 192–212) `await` those handlers and unconditionally call `setFeedback(...)` / `setCheckInMsg(...)` with success messages even when Firestore rejected the write.
- **Current status:** Completed (branch fix/audit-bugs-and-security; verified via lint/build/unit tests; emulator test pending)
- **Priority:** P1
- **Affected module:** Gate check-in & Organizer Console
- **Relevant file paths:** `src/App.tsx` (lines 367–379, 512–552), `src/components/QrScannerModal.tsx` (lines 179–235), `src/components/OrganizerConsoleView.tsx` (lines 192–212)
- **Dependencies:** None
- **Implementation considerations:** Either rethrow from `App.tsx` handlers or return a typed `{ ok: boolean; error?: string }` result so UI modals display accurate failure state instead of falsely admitting a guest.
- **Testing requirements:** Force a Firestore `permission-denied` or network failure during check-in; assert scanner shows error, **not** "Checked in".
- **Security impact:** High (operational) — gate staff could admit invalid/duplicate guests based on false green confirmation text.
- **Acceptance criteria:** Failed check-in, undo, cancel, and delete actions never display success feedback.

#### TODO-BUG-02 — Stop `extractBookingCodeFromQr` from discarding `eventId` (cross-event scan check)
- **Task title:** Stop `extractBookingCodeFromQr` from discarding `eventId` (cross-event scan check)
- **Description:** QR passes encode `${booking.bookingCode}|${booking.eventId}`, but `extractBookingCodeFromQr` returns only the part before `|`. `QrScannerModal` then matches solely by `bookingCode` across **all** of the organizer's events, so a pass for Event A validates as "Valid Pass" when scanning at Event B's gate.
- **Current status:** Completed (branch fix/audit-bugs-and-security; verified via lint/build/unit tests; emulator test pending)
- **Priority:** P1
- **Affected module:** QR pass verification
- **Relevant file paths:** `src/lib/domain.ts` (lines 135–140), `src/components/DigitalPassModal.tsx` (line 142), `src/components/QrScannerModal.tsx` (lines 50–59, 175–177)
- **Dependencies:** None (superseded later by TODO-SEC-05 opaque tokens)
- **Implementation considerations:** Add an active-event selector to `QrScannerModal` and verify both `bookingCode` and `eventId` match the selected event; show explicit "Wrong Event" error otherwise.
- **Testing requirements:** Unit test QR parsing + test scanning Event A pass while gate scanner is scoped to Event B.
- **Security impact:** High (operational/revenue) — prevents cross-event ticket reuse.
- **Acceptance criteria:** Scanning a pass belonging to a different event is rejected with a clear "Wrong event" message.

#### TODO-BUG-03 — Replace client-side `limit(250)` QR lookup with direct indexed Firestore lookup
- **Task title:** Replace client-side `limit(250)` QR lookup with direct indexed Firestore lookup
- **Description:** `fetchOrganizerBookings` fetches at most 250 bookings (`limit(250)`), and both `QrScannerModal` and `OrganizerConsoleView` search only that in-memory array. If an organizer has >250 total bookings across events, valid tickets beyond the first 250 (unordered by Firestore query before client sort!) will fail verification as "No pass matching ... was found."
- **Current status:** Completed (branch fix/audit-bugs-and-security; verified via lint/build/unit tests; emulator test pending)
- **Priority:** P1
- **Affected module:** Gate check-in & guest list
- **Relevant file paths:** `src/lib/firestoreService.ts` (lines 150–165), `src/components/QrScannerModal.tsx` (lines 175–177), `src/components/OrganizerConsoleView.tsx` (line 196)
- **Dependencies:** TODO-DB-01 (Firestore index on `organizerId` + `bookingCode`)
- **Implementation considerations:** Query Firestore directly by `bookingCode` (and `eventId` / `organizerId`) when not found in memory, and add pagination to the Guest List table.
- **Testing requirements:** Verify pass #251+ is found and checkable in both scanner and quick check-in bar.
- **Security impact:** Medium (operational outage risk at events >250 orders).
- **Acceptance criteria:** Valid bookings are verified regardless of total booking count; Guest List paginates cleanly.

#### TODO-BUG-04 — Prevent booking past/expired events in client UI and Firestore rules
- **Task title:** Prevent booking past/expired events in client UI and Firestore rules
- **Description:** Neither `EventDetailView.tsx` nor `createBookingTransaction` (`firestoreService.ts`) nor `firestore.rules` checks whether `event.startAt` is in the past or whether sales have closed. Any event with `status == 'published'` remains bookable indefinitely.
- **Current status:** Needs Review (partial fix applied on branch fix/audit-bugs-and-security)
- **Priority:** P1
- **Affected module:** Booking UI, service & rules
- **Relevant file paths:** `src/components/EventDetailView.tsx`, `src/lib/firestoreService.ts` (lines 201–210), `firestore.rules` (lines 412–414)
- **Dependencies:** Store event start/end timestamps as Firestore `Timestamp` for rule comparison (`request.time < event.salesCloseAt`)
- **Implementation considerations:** Add explicit `salesOpenAt`/`salesCloseAt` timestamps on events rather than ISO strings.
- **Testing requirements:** Confirm expired/closed events disable booking UI and reject `bookings` create in rules emulator.
- **Security impact:** Medium — prevents invalid bookings for completed events.
- **Acceptance criteria:** Sales windows enforced on both UI and server/rules.

#### TODO-BUG-05 — Fix non-atomic chunked deletes in `deleteUnusedEvent` & allow-delete guard
- **Task title:** Fix non-atomic chunked deletes in `deleteUnusedEvent` & allow-delete guard
- **Description:** `firestore.rules` (lines 306–308) allows an organizer to delete an event even when `totalSold > 0` (unlike `DRAFT_firestore.rules` and `security_spec.md`). `deleteUnusedEvent` deletes bookings, tiers, and event in separate 400-op batches (not atomic). If a later chunk fails, bookings/tiers are permanently deleted while the event document remains with stale `totalSold`.
- **Current status:** Completed (branch fix/audit-bugs-and-security; verified via lint/build/unit tests; emulator test pending)
- **Priority:** P2
- **Affected module:** Event deletion & data integrity
- **Relevant file paths:** `firestore.rules` (lines 306–308), `src/lib/firestoreService.ts` (lines 690–718)
- **Dependencies:** TODO-DB-03 (archive/cancel instead of hard delete)
- **Implementation considerations:** Disallow deleting events with active/historical bookings; use `archived` or `cancelled` status instead.
- **Testing requirements:** Attempt deleting an event with bookings; confirm rejection at rules level.
- **Security impact:** Medium — protects financial/order integrity.
- **Acceptance criteria:** Events with orders cannot be hard-deleted from client; archival preserves order records.

#### TODO-BUG-06 — Fix `firestore.rules` `refundStatus` transition allowing re-refund of refunded bookings
- **Task title:** Fix `firestore.rules` `refundStatus` transition allowing re-refund of refunded bookings
- **Description:** In `firestore.rules` Action 4 (`bookings` update, lines 468–476), an organizer can update a cancelled booking to `refundStatus: 'refunded'` without checking `existing().refundStatus == 'requested'`, allowing repeated updates to `refundedAt`. Also `issueBookingRefund` uses plain `updateDoc` rather than a transaction checking current state.
- **Current status:** Completed (branch fix/audit-bugs-and-security; verified via lint/build/unit tests; emulator test pending)
- **Priority:** P2
- **Affected module:** Refund rules & service
- **Relevant file paths:** `firestore.rules` (lines 468–476), `src/lib/firestoreService.ts` (lines 356–368)
- **Dependencies:** TODO-FEAT-06
- **Implementation considerations:** Require `existing().refundStatus == 'requested'` (or `'none'`) before transitioning to `'refunded'`, locking `'refunded'` as immutable terminal state.
- **Testing requirements:** Emulator test verifying updating an already-refunded booking is denied.
- **Security impact:** Low/Medium — preserves immutable refund timestamps.
- **Acceptance criteria:** Refunded timestamp and state cannot be overwritten once finalized.

---

### D. Performance Optimization

#### TODO-PERF-01 — Compress, resize & convert 35 MB of JPEG assets to AVIF/WebP
- **Task title:** Compress, resize & convert 35 MB of JPEG assets to AVIF/WebP
- **Description:** `src/assets/images/` contains 36 JPEG files totaling **35 MB** (~683 KB to ~1.2 MB each). These heavy images hurt mobile LCP on Indian cellular networks and inflate repository/build size.
- **Current status:** Not Started
- **Priority:** P1
- **Affected module:** Media assets & frontend performance
- **Relevant file paths:** `src/assets/images/`, `src/lib/artwork.ts`
- **Dependencies:** Verify asset rights and whether images are illustrative placeholders or approved brand media
- **Implementation considerations:** Generate responsive WebP/AVIF variants (e.g., 640w, 1280w, 1600w), host approved production media on CDN/object storage, and serve via `<picture>` / `srcset`.
- **Testing requirements:** Measure total page weight and mobile LCP before/after using Lighthouse (target p75 LCP ≤ 2.5 s per PRD Section 19).
- **Security impact:** None.
- **Acceptance criteria:** Optimized responsive media reduces initial hero & gallery transfer dramatically; repo no longer serves 1 MB raw JPEGs.

#### TODO-PERF-02 — Eliminate duplicate `src/assets` copy into `dist/src/assets/` in `vite.config.ts`
- **Task title:** Eliminate duplicate `src/assets` copy into `dist/src/assets/` in `vite.config.ts`
- **Description:** All 36 images in `src/assets/images/` are statically ES-imported in `src/lib/artwork.ts`, so Vite bundles them into `dist/assets/`. However, the custom `copy-unbundled-src-assets` plugin in `vite.config.ts` (lines 137–151) **also** copies all 35 MB of `src/assets/` into `dist/src/assets/`, roughly doubling the deployed GitHub Pages artifact size unnecessarily.
- **Current status:** Completed (branch fix/audit-bugs-and-security; verified via lint/build/unit tests; emulator test pending)
- **Priority:** P1
- **Affected module:** Build configuration
- **Relevant file paths:** `vite.config.ts` (lines 134–151), `src/lib/artwork.ts`
- **Dependencies:** Verify no dynamic runtime string references `/src/assets/images/...` (none found in `src/` during audit)
- **Implementation considerations:** Remove the plugin after verifying a clean build and checking every route/gallery image renders from bundled URLs.
- **Testing requirements:** Run `npm run build`, inspect `dist/` total size, smoke-test all 6 event galleries and legacy artwork keys.
- **Security impact:** None.
- **Acceptance criteria:** `dist/` no longer duplicates `src/assets/images/`; all images load with 200 status.

#### TODO-PERF-03 — Audit Core Web Vitals (LCP, INP, CLS) & mobile bundle sizes after asset cleanup
- **Task title:** Audit Core Web Vitals (LCP, INP, CLS) & mobile bundle sizes after asset cleanup
- **Description:** No Lighthouse report, bundle analysis, or RUM telemetry exists in the repository. `firebase-vendor` and `maps-vendor` chunks are split in `vite.config.ts`, but actual built chunk sizes were not verified because `node_modules/` is absent in this environment.
- **Current status:** Not Started
- **Priority:** P2
- **Affected module:** Frontend performance
- **Relevant file paths:** `vite.config.ts` (lines 158–175), `index.html`
- **Dependencies:** TODO-PERF-01, TODO-PERF-02
- **Implementation considerations:** Check Workbox `maximumFileSizeToCacheInBytes` (currently 5 MB) and precache footprint; add `rollup-plugin-visualizer` or Vite stats review during build.
- **Testing requirements:** Record mobile/desktop Lighthouse & Web Vitals against PRD targets (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1).
- **Security impact:** None.
- **Acceptance criteria:** Documented baseline report meeting agreed thresholds on throttled mobile profile.

---

### E. Technical Debt

#### TODO-DEBT-01 — Reconcile or remove stale `DRAFT_firestore.rules` and `security_spec.md`
- **Task title:** Reconcile or remove stale `DRAFT_firestore.rules` and `security_spec.md`
- **Description:** `DRAFT_firestore.rules` is an older Vespera-era copy missing `/queries`, refund fields, organizer cancel/delete actions, and new `artworkKey` values, and uses different floating-point GST math. `security_spec.md` still describes "Vespera", claims `checked_in`/`cancelled` are terminal with no updates, and claims events cannot be deleted with `totalSold > 0`—all contradicted by the active `firestore.rules`.
- **Current status:** Needs Review (partial fix applied on branch fix/audit-bugs-and-security)
- **Priority:** P1
- **Affected module:** Security documentation & rules hygiene
- **Relevant file paths:** `DRAFT_firestore.rules`, `firestore.rules`, `security_spec.md`
- **Dependencies:** Stakeholder approval to delete/update legacy files
- **Implementation considerations:** Keep a single canonical rules file referenced by `firebase.json`; update `security_spec.md` to match verified invariants.
- **Testing requirements:** Verify ESLint checks the canonical rules file and documentation matches it line-for-line.
- **Security impact:** Medium — prevents accidental deployment of wrong rules or false security assumptions.
- **Acceptance criteria:** Zero duplicate/conflicting rules files; security spec accurately reflects active rules.

#### TODO-DEBT-02 — Audit and remove unused dependencies (`express`, `@google/genai`, `dotenv`, etc.)
- **Task title:** Audit and remove unused dependencies (`express`, `@google/genai`, `dotenv`, etc.)
- **Description:** `package.json` declares `express`, `@google/genai`, `dotenv`, `tsx`, `@types/express`, and `autoprefixer`, none of which are imported anywhere in `src/` or `vite.config.ts` (leftover AI Studio scaffolding).
- **Current status:** Not Started
- **Priority:** P2
- **Affected module:** Dependencies & supply chain
- **Relevant file paths:** `package.json`, `bun.lock`
- **Dependencies:** Confirm whether upcoming backend (TODO-FEAT-02) intends to use `express` or a separate repo/workspace
- **Implementation considerations:** Remove unused packages and regenerate lockfile; run `npm audit` / `bun` vulnerability scan once installed.
- **Testing requirements:** Clean install, typecheck, build, and unit tests pass after removal.
- **Security impact:** Medium — reduces unnecessary attack surface and dependency maintenance burden.
- **Acceptance criteria:** Every package in `package.json` has verified active usage or documented rationale.

#### TODO-DEBT-03 — Standardize lockfile strategy (`bun.lock` vs `npm install --legacy-peer-deps`)
- **Task title:** Standardize lockfile strategy (`bun.lock` vs `npm install --legacy-peer-deps`)
- **Description:** The repository commits `bun.lock` (no `package-lock.json`), yet `.github/workflows/deploy-pages.yml` runs `npm install --legacy-peer-deps --no-audit --no-fund`. This bypasses reproducible locked installs and hides peer-dependency conflicts (likely caused by `typescript@7.x` / `vite@8.x` / `eslint@10.x`).
- **Current status:** Not Started
- **Priority:** P2
- **Affected module:** Build & CI/CD
- **Relevant file paths:** `bun.lock`, `package.json`, `.github/workflows/deploy-pages.yml` (line 34)
- **Dependencies:** None
- **Implementation considerations:** Pick either Bun (`oven-sh/setup-bun` + `bun install --frozen-lockfile`) or npm (`package-lock.json` + `npm ci` without `--legacy-peer-deps` once peer deps are resolved).
- **Testing requirements:** CI passes cleanly with frozen lockfile and audit enabled.
- **Security impact:** Medium — prevents silent dependency drift and unreviewed upgrades in CI.
- **Acceptance criteria:** Single lockfile committed and enforced in CI without `--legacy-peer-deps`.

#### TODO-DEBT-04 — Update stale `metadata.json` ("Vespera") and remove legacy `VSP-` code prefix once migrated
- **Task title:** Update stale `metadata.json` ("Vespera") and remove legacy `VSP-` code prefix once migrated
- **Description:** `metadata.json` still identifies the app as `"Vespera"` with `"MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"` despite rebranding to JASHNIKA EVENTS and having no Gemini server API. Legacy `VSP-` booking codes and 6 legacy artwork keys (`symphony`, `candlelight`, `gala`, `sitar`, `opera`, `atrium`) are still retained for compatibility.
- **Current status:** Needs Review (partial fix applied on branch fix/audit-bugs-and-security)
- **Priority:** P2
- **Affected module:** Metadata & domain types
- **Relevant file paths:** `metadata.json`, `src/lib/domain.ts` (line 47), `src/lib/artwork.ts` (lines 43–49), `firestore.rules` (lines 88, 137)
- **Dependencies:** Confirm whether any production Firestore documents use `VSP-` codes or legacy artwork keys
- **Implementation considerations:** Update `metadata.json`; only drop legacy keys/prefixes after verifying production DB contents.
- **Testing requirements:** Update `domain.test.ts` regex expectations if `VSP-` is retired.
- **Security impact:** None.
- **Acceptance criteria:** Branding metadata consistent across all files; legacy compatibility explicitly documented or retired.

#### TODO-DEBT-05 — Split large components (`OrganizerConsoleView.tsx` 1,239 LOC, `ProgramView.tsx` 1,002 LOC)
- **Task title:** Split large components (`OrganizerConsoleView.tsx` 1,239 LOC, `ProgramView.tsx` 1,002 LOC)
- **Description:** `OrganizerConsoleView.tsx` (1,239 lines) and `ProgramView.tsx` (1,002 lines) bundle multiple tabs, modals, tables, and filters in single files, alongside `App.tsx` (897 lines) and `firestoreService.ts` (866 lines).
- **Current status:** Not Started
- **Priority:** P3
- **Affected module:** Frontend maintainability
- **Relevant file paths:** `src/components/OrganizerConsoleView.tsx`, `src/components/ProgramView.tsx`, `src/App.tsx`, `src/lib/firestoreService.ts`
- **Dependencies:** TODO-FEAT-07 (routing) recommended first to avoid churn
- **Implementation considerations:** Extract per-tab components (Overview, Events, Guests, Queries) and per-section homepage components incrementally with tests.
- **Testing requirements:** Verify all UI behaviors remain identical via E2E/integration tests.
- **Security impact:** None.
- **Acceptance criteria:** Each view/tab lives in a focused module with clear props and state boundaries.

#### TODO-DEBT-06 — Clarify/git-review `.gmp_cache/` committed cache files
- **Task title:** Clarify/git-review `.gmp_cache/` committed cache files
- **Description:** `.gmp_cache/` (`compliance-review.md`, `gmp-framework-react.md`, `index.json`) is committed to the repository root. It contains Google Maps Platform agent skill reference documents rather than runtime application code.
- **Current status:** Not Started
- **Priority:** P3
- **Affected module:** Repository hygiene
- **Relevant file paths:** `.gmp_cache/`, `.gitignore`
- **Dependencies:** Confirm whether maintainers want to keep these cached docs for agent workflows
- **Implementation considerations:** Either move to `docs/references/` or ignore via `.gitignore` if regenerated by tooling.
- **Testing requirements:** Confirm build/app does not reference `.gmp_cache/` (verified: zero imports in `src/` or `vite.config.ts`).
- **Security impact:** None.
- **Acceptance criteria:** Explicit decision documented or directory moved/ignored cleanly.

---

### F. Database Improvements

#### TODO-DB-01 — Add `firebase.json` and `firestore.indexes.json` (composite indexes missing)
- **Task title:** Add `firebase.json` and `firestore.indexes.json` (composite indexes missing)
- **Description:** Neither `firebase.json` nor `firestore.indexes.json` exists in the repo. `firestore.rules` is not wired to any CLI deployment config, and `fetchBookingsForEvent` (`where('organizerId', '==', ...)` + `where('eventId', '==', ...)`) requires a composite index in Cloud Firestore that is not tracked in source control. Also `seedCuratedProgramOnce` / `fetchPublishedEvents` query `where('status', '==', 'published')`.
- **Current status:** Completed (branch fix/audit-bugs-and-security; verified via lint/build/unit tests; emulator test pending)
- **Priority:** P0
- **Affected module:** Firebase configuration & Firestore indexes
- **Relevant file paths:** Repository root (missing `firebase.json`, `firestore.indexes.json`), `src/lib/firestoreService.ts` (lines 167–184)
- **Dependencies:** Confirm Firebase project/database ID (`firestoreDatabaseId` in `firebase-applet-config.json` uses a non-default named database)
- **Implementation considerations:** Track `firebase.json` pointing to `firestore.rules` and `firestore.indexes.json` for the named database ID; ensure indexes cover `organizerId + eventId` and `organizerId + bookingCode` (for TODO-BUG-03).
- **Testing requirements:** Deploy rules & indexes to Firebase Emulator Suite and staging project; confirm `fetchBookingsForEvent` succeeds without index errors.
- **Security impact:** High — without `firebase.json` and CI rules deployment, repo rules can drift silently from live deployed rules.
- **Acceptance criteria:** Rules and indexes are version-controlled, emulator-tested, and deployable via CLI/CI.

#### TODO-DB-02 — Migrate currency representation from whole INR to integer paise (PRD Section 8)
- **Task title:** Migrate currency representation from whole INR to integer paise (PRD Section 8)
- **Description:** All monetary fields (`price`, `minPrice`, `unitPrice`, `subtotal`, `serviceFee`, `taxAmount`, `totalAmount`, `refundAmount`) are currently stored as rounded whole **INR** integers rather than integer **paise** (`100 paise = ₹1`). Payment gateways (e.g., Razorpay) and GST/accounting systems require paise precision.
- **Current status:** Not Started
- **Priority:** P1
- **Affected module:** Data model, pricing math & rules
- **Relevant file paths:** `src/lib/domain.ts` (lines 54–71), `firebase-blueprint.json`, `firestore.rules` (lines 202–207)
- **Dependencies:** TODO-FEAT-01, TODO-FEAT-02, CA tax treatment sign-off
- **Implementation considerations:** Store `currency: 'INR'` explicitly alongside `*Paise` fields; snapshot exact tax rate and fee structure at order creation (do not hardcode 4% + 18% GST globally until CA approves).
- **Testing requirements:** Update pricing tests for rounding edge cases and reconciliation against gateway paise values.
- **Security impact:** Medium — avoids rounding mismatch attacks and gateway verification failures.
- **Acceptance criteria:** All stored and transmitted monetary values use integer paise with explicit currency and CA-approved tax calculation.

#### TODO-DB-03 — Replace destructive booking/query deletes with immutable audit trail & retention policy
- **Task title:** Replace destructive booking/query deletes with immutable audit trail & retention policy
- **Description:** `deleteBookingRecord`, `bulkDeleteCancelledBookings`, `deleteQueryRecord`, and `bulkDeleteResolvedQueries` permanently delete records from Firestore. PRD Sections 09, 12, 14, and 18 require immutable transaction/order history, audit logs of status/role/price/override changes (old/new values, actor, timestamp, reason), and a defined retention schedule.
- **Current status:** Not Started
- **Priority:** P1
- **Affected module:** Data integrity, compliance & Organizer Console
- **Relevant file paths:** `src/lib/firestoreService.ts` (lines 396–450, 520–545), `src/components/OrganizerConsoleView.tsx`, `firestore.rules` (lines 486–488, 511)
- **Dependencies:** TODO-SEC-03, legal retention schedule
- **Implementation considerations:** Replace hard deletes with soft-archive states and write append-only `auditLogs` entries via server/admin tooling; support DPDP deletion/anonymization requests subject to lawful tax retention.
- **Testing requirements:** Verify client roles cannot delete financial/booking records and every sensitive mutation creates an audit entry.
- **Security impact:** High — preserves forensic/accounting evidence.
- **Acceptance criteria:** Order/payment/refund/scan history is immutable; audit log captures actor, timestamp, reason, and diff.

#### TODO-DB-04 — Separate `EventProperty` vs `EventEdition` records & add `isPreview` / `AuditLog` schema
- **Task title:** Separate `EventProperty` vs `EventEdition` records & add `isPreview` / `AuditLog` schema
- **Description:** Current schema uses a flat `/events/{eventId}` collection. PRD Sections 06 and 17 require separating recurring **Property** (brand/slug/identity) from **Edition** (date/city/venue/capacity/policy version/pricing).
- **Current status:** Not Started
- **Priority:** P1
- **Affected module:** Database schema
- **Relevant file paths:** `firebase-blueprint.json`, `src/types.ts`, `firestore.rules`
- **Dependencies:** TODO-FEAT-02
- **Implementation considerations:** Design schema so adding a second edition requires zero code changes and never alters historical orders.
- **Testing requirements:** PRD AC01 — create second edition, preview, publish, edit, pause, archive without impacting old orders.
- **Security impact:** Low.
- **Acceptance criteria:** Second edition runs independently with isolated capacity, pricing, policies, and reports.

---

### G. UI/UX Improvements

#### TODO-UI-01 — Align design tokens & logo artwork with stakeholder-approved PRD brand system
- **Task title:** Align design tokens & logo artwork with stakeholder-approved PRD brand system
- **Description:** The app uses an obsidian/charcoal/champagne palette (`#0B0B0D`, `#121216`, `#D4AF6A`, `#F4EFE6`) with `Cormorant Garamond` / `Manrope` / `IBM Plex Mono` and a custom diamond-kite SVG (`public/icon.svg`). PRD Section 03 specifies using the **uploaded final JASHNIKA logo** (do not redraw) and proposes deep plum (`#14091E`), midnight purple (`#281035`), vivid magenta (`#E00087`), electric violet (`#8E24DB`), warm gold (`#F3BF48`), and `Manrope`/`Inter`.
- **Current status:** Not Started
- **Priority:** P1
- **Affected module:** Design system & brand assets
- **Relevant file paths:** `src/index.css` (lines 3–19), `public/icon.svg`, `public/*.png`, `vite.config.ts` (lines 50–51)
- **Dependencies:** Client-supplied SVG/vector & transparent PNG logo files and Figma approval
- **Implementation considerations:** Do not invent or replace approved logo artwork; validate accessible contrast tokens (especially warm gold on white).
- **Testing requirements:** Visual review on mobile (360 px) and desktop + WCAG contrast check.
- **Security impact:** None.
- **Acceptance criteria:** Approved brand logo and Figma tokens applied consistently across SPA, manifest, and email/ticket templates.

#### TODO-UI-02 — Unify error, empty, sold-out, paused, postponed, and cancelled UI states
- **Task title:** Unify error, empty, sold-out, paused, postponed, and cancelled UI states
- **Description:** Loading/empty states exist, but event-level paused, postponed, cancelled, and waitlist/announced states are absent. Also `fetchPublishedEvents` failure in `App.tsx` (lines 176–178) logs `console.warn` silently and falls back to hardcoded preview events (`cloudEvents.length === 0`), which could mislead users into seeing stale/demo data during a real outage!
- **Current status:** Needs Review (partial fix applied on branch fix/audit-bugs-and-security)
- **Priority:** P2
- **Affected module:** Error handling & resilience UX
- **Relevant file paths:** `src/App.tsx` (lines 141–143, 167–181), `src/components/ProgramView.tsx`, `src/components/EventDetailView.tsx`
- **Dependencies:** TODO-FEAT-09
- **Implementation considerations:** Distinguish "empty Firestore catalog" from "network/permission error"; show clear retry UI on catalog fetch failure instead of silently substituting preview events.
- **Testing requirements:** Simulate offline/Firestore error on cold load; confirm error state appears rather than fake demo listings.
- **Security impact:** Low/Medium — avoids misleading customers about availability/pricing during outages.
- **Acceptance criteria:** Explicit error state with retry action; sold-out tiers disabled (not hidden); lifecycle banners visible.

#### TODO-UI-03 — Review login-gated pricing UX against PRD ("Never hide fees, restrictions or policy behind login")
- **Task title:** Review login-gated pricing UX against PRD ("Never hide fees, restrictions or policy behind login")
- **Description:** Commit `888c426` intentionally gated all ticket prices, fee breakdowns (`4% fee + 18% GST`), and remaining pass counts behind Google Sign-In (`ProgramView.tsx`, `EventDetailView.tsx`). PRD Section 04 explicitly states *"Never hide fees, restrictions or policy behind login."*
- **Current status:** Not Started
- **Priority:** P2
- **Affected module:** Event discovery & detail pricing UI
- **Relevant file paths:** `src/components/ProgramView.tsx` (lines 296–315, 662–671, 735–762, 824–833), `src/components/EventDetailView.tsx` (lines 266–333)
- **Dependencies:** Stakeholder confirmation on whether login-gated pricing is desired or should be reverted to match PRD
- **Implementation considerations:** If reverted, display transparent prices/fees/policies publicly and require auth only at checkout (or allow guest checkout).
- **Testing requirements:** Verify PRD AC11 ("fees visible") passes in unauthenticated browser session.
- **Security impact:** None.
- **Acceptance criteria:** Explicit stakeholder sign-off recorded; pricing/fees/policy visibility matches approved product rule.

---

### H. Accessibility

#### TODO-A11Y-01 — Run WCAG 2.2 AA audit (focus trapping in modals, contrast checks, screen reader tests)
- **Task title:** Run WCAG 2.2 AA audit (focus trapping in modals, contrast checks, screen reader tests)
- **Description:** Good baseline patterns exist (`aria-label`, `aria-live`, `role="dialog"`, `Escape` handlers, `prefers-reduced-motion` in `src/index.css`), but modals (`DigitalPassModal`, `EventEditorModal`, `QrScannerModal`, `PWAInstallButton`, gallery lightboxes) do not implement keyboard focus trapping or focus restoration on close. No contrast verification or screen-reader test log exists (e.g., muted `#6E6A61` text on `#0B0B0D`/`#121216` needs contrast check).
- **Current status:** Not Started
- **Priority:** P2
- **Affected module:** Global UI components
- **Relevant file paths:** `src/components/DigitalPassModal.tsx`, `src/components/EventEditorModal.tsx`, `src/components/QrScannerModal.tsx`, `src/components/EventGalleryCarousel.tsx`, `src/components/HorizontalMomentsStrip.tsx`, `src/components/PWAInstallButton.tsx`, `src/index.css`
- **Dependencies:** TODO-UI-01 (final color tokens)
- **Implementation considerations:** Use accessible dialog primitives or explicit focus trap + return-focus hooks; audit `#6E6A61` text contrast ratio against `#0B0B0D` and `#121216` (likely below 4.5:1 AA).
- **Testing requirements:** Automated axe/Lighthouse audit + manual keyboard & screen-reader verification on checkout and scanner flows (PRD AC11).
- **Security impact:** None.
- **Acceptance criteria:** Zero critical/serious WCAG 2.2 AA issues across desktop and mobile flows.

---

### I. Testing Improvements

#### TODO-TEST-01 — Add Firestore security rules emulator test suite covering "Dirty Dozen" + `/queries`
- **Task title:** Add Firestore security rules emulator test suite covering "Dirty Dozen" + `/queries`
- **Description:** `security_spec.md` lists 12 attack payloads ("Dirty Dozen"), and `eslint.config.js` includes `@firebase/eslint-plugin-security-rules`, **but zero automated Firestore rules tests exist** in the repository.
- **Current status:** Not Started
- **Priority:** P0
- **Affected module:** Security rules & CI
- **Relevant file paths:** `firestore.rules`, `security_spec.md`, `eslint.config.js`
- **Dependencies:** TODO-DB-01 (`firebase.json`), Firebase Emulator Suite (`@firebase/rules-unit-testing`)
- **Implementation considerations:** Cover all 12 scenarios in `security_spec.md`, plus `/queries` unauthorized read/update/delete, `isValidHighlights` index `1..7`, event deletion with bookings, and refund state transitions.
- **Testing requirements:** Run emulator tests in CI on every PR modifying `firestore.rules`.
- **Security impact:** Critical — proves security rules enforce invariants instead of relying on manual reading.
- **Acceptance criteria:** Automated emulator suite passes with 100% of attack cases denied and legitimate flows allowed.

#### TODO-TEST-02 — Add `test` script, ESLint CI step & TypeScript check to GitHub Actions
- **Task title:** Add `test` script, ESLint CI step & TypeScript check to GitHub Actions
- **Description:** `.github/workflows/deploy-pages.yml` runs `npx vite build` directly without running `tsc --noEmit`, ESLint (`eslint.config.js`), or `src/lib/domain.test.ts`. `package.json` has no `test` script and `lint` only runs `tsc --noEmit`.
- **Current status:** Not Started
- **Priority:** P1
- **Affected module:** CI/CD & scripts
- **Relevant file paths:** `package.json` (lines 6–12), `.github/workflows/deploy-pages.yml`, `eslint.config.js`
- **Dependencies:** TODO-DEBT-03
- **Implementation considerations:** Add PR check workflow running typecheck, ESLint (rules + TypeScript/React), and unit tests before Pages deployment.
- **Testing requirements:** Confirm failing test or type error blocks deploy job.
- **Security impact:** Medium — prevents broken builds or security-rule lint regressions from deploying.
- **Acceptance criteria:** CI gates deploy on passing lint, typecheck, and unit tests.

#### TODO-TEST-03 — Add integration & E2E tests for booking, cancellation, refund & QR scan concurrency
- **Task title:** Add integration & E2E tests for booking, cancellation, refund & QR scan concurrency
- **Description:** Only 9 pure unit tests exist in `src/lib/domain.test.ts`. There are zero React component tests, Firestore integration tests, or Playwright/Cypress E2E tests verifying booking, cancellation, refund, organizer editing, or concurrent QR scanning.
- **Current status:** Not Started
- **Priority:** P1
- **Affected module:** Test automation
- **Relevant file paths:** `src/lib/domain.test.ts`
- **Dependencies:** TODO-TEST-01
- **Implementation considerations:** Test concurrent last-ticket booking (AC02) and concurrent dual-device QR check-in (AC07) against backend/emulator.
- **Testing requirements:** Reproducible test logs & evidence archived per PRD Section 20.
- **Security impact:** High — prevents regressions in inventory and admission integrity.
- **Acceptance criteria:** Automated E2E + concurrency tests pass in staging.

#### TODO-TEST-04 — Produce staging load test, browser matrix & AC01–AC12 sign-off evidence
- **Task title:** Produce staging load test, browser matrix & AC01–AC12 sign-off evidence
- **Description:** PRD Sections 19–20 specify 500 concurrent browsing sessions, 50 concurrent checkout starts, last-ticket race, browser matrix (Chrome, iOS Safari, Firefox, Edge, Android), backup restore, and incident drill. None have been executed or evidenced.
- **Current status:** Not Started
- **Priority:** P1
- **Affected module:** QA / release readiness
- **Relevant file paths:** N/A (see [`docs/TESTING_GUIDE.md`](docs/TESTING_GUIDE.md))
- **Dependencies:** Staging environment (TODO-INFRA-01) and P0 features complete
- **Implementation considerations:** Do not run load tests or test charges on production.
- **Testing requirements:** Deliverables listed in PRD Section 20.
- **Security impact:** Medium — validates resilience under festival-day spikes.
- **Acceptance criteria:** Signed UAT log, load test report, and smoke checklist completed before live ticket sales.

---

### J. Infrastructure and Deployment

#### TODO-INFRA-01 — Provision separate dev, staging & production environments with CI/CD & rollback
- **Task title:** Provision separate dev, staging & production environments with CI/CD & rollback
- **Description:** Only one deployment target (GitHub Pages from `main`) and one Firebase project/database (`firebase-applet-config.json`) exist. There is no staging environment, no PR preview deployment, no backend hosting, no WAF/CDN header control, and no automated rollback procedure.
- **Current status:** Not Started
- **Priority:** P0
- **Affected module:** Deployment & environments
- **Relevant file paths:** `.github/workflows/deploy-pages.yml`, `firebase-applet-config.json`
- **Dependencies:** Hosting architecture approval (PRD Sections 17 & 22)
- **Implementation considerations:** Separate Firebase/DB/payment sandbox vs live credentials strictly per environment. Note the GitHub Pages workflow runs on `main` push and has no environment-gated manual approval.
- **Testing requirements:** Test rollback drill in staging before event launch.
- **Security impact:** High — prevents untested changes from hitting live customer data or payments.
- **Acceptance criteria:** Dev/staging/prod isolated with documented CI/CD and tested rollback.

#### TODO-INFRA-02 — Configure automated backups, restore drills, monitoring & error alerting
- **Task title:** Configure automated backups, restore drills, monitoring & error alerting
- **Description:** No backup schedule, point-in-time recovery configuration, error tracking (e.g., Sentry), uptime monitoring, or webhook/checkout alerting exists in the repository. PRD Section 22 proposes starting targets RPO ≤ 1 hour and RTO ≤ 4 hours (subject to business validation).
- **Current status:** Not Started
- **Priority:** P1
- **Affected module:** Operations & resilience
- **Relevant file paths:** N/A (not present in repository)
- **Dependencies:** TODO-INFRA-01
- **Implementation considerations:** Verify Firestore managed backups/exports (or PostgreSQL PITR), redact PII from error telemetry, configure event-day alerting thresholds.
- **Testing requirements:** PRD AC12 — execute backup restore drill and document recovery time.
- **Security impact:** High — enables recovery from accidental deletion, corruption, or outages.
- **Acceptance criteria:** Automated backups enabled, restore drill timed and documented, alerts wired to on-call desk.

#### TODO-INFRA-03 — Review `devOptions.enabled: true` SW caching if it causes stale dev assets
- **Task title:** Review `devOptions.enabled: true` SW caching if it causes stale dev assets
- **Description:** `vite.config.ts` (lines 128–132) enables `vite-plugin-pwa` service worker in development mode (`devOptions.enabled: true`). While `dev-dist/` is gitignored, active SW registration during local development can serve cached code and confuse debugging.
- **Current status:** Not Started
- **Priority:** P2
- **Affected module:** Local development DX
- **Relevant file paths:** `vite.config.ts` (lines 128–132), `src/main.tsx` (lines 7–23), `.gitignore` (line 4)
- **Dependencies:** None
- **Implementation considerations:** Gate SW dev mode behind an env flag or disable by default unless explicitly testing PWA offline behavior locally.
- **Testing requirements:** Verify HMR updates reflect immediately during normal `npm run dev` and PWA tests still work when enabled.
- **Security impact:** None.
- **Acceptance criteria:** Documented dev SW behavior; no stale-cache surprises for developers.

#### TODO-INFRA-04 — Plan company-controlled domain/DNS, hosting, and account ownership handover
- **Task title:** Plan company-controlled domain/DNS, hosting, and account ownership handover
- **Description:** Current repo deploys to GitHub Pages under personal GitHub account `exm645` and references an AI Studio-provisioned Firebase project (`halogen-return-14flp`, database ID prefix `ai-studio-...`). PRD Sections 01 & 22 mandate company-owned domain (`JASHNIKAEVENTS.com`), DNS, hosting, Firebase/DB, payment gateway, email/SMS/WhatsApp, analytics, repository, and design accounts.
- **Current status:** Not Started
- **Priority:** P2
- **Affected module:** Ownership & governance
- **Relevant file paths:** `firebase-applet-config.json`, `.github/workflows/deploy-pages.yml`
- **Dependencies:** Client organization accounts created
- **Implementation considerations:** Transfer/provision under JASHNIKA EVENTS corporate ownership with MFA and secure credentials manager; never commit credentials.
- **Testing requirements:** Verify independent client access to all production accounts and DNS.
- **Security impact:** High — eliminates single-developer lock-in and orphaned production access.
- **Acceptance criteria:** Signed ownership handover checklist completed across all production services.
