# Known Issues — JASHNIKA EVENTS

> **Historical Snapshot Notice:** This document was originally audited against baseline commit `898fc67`. Since then, PRs #1–#3 and subsequent fixes resolved several cited items (public pricing, TBA mode, hash routing, legal & partner views, payment gateway plugin in `manual_preview` mode, WebP image compression, `firebase.json` + `firestore.indexes.json`, hardened `firestore.rules` with `isStaff()` claims and `highlights[0..7]` validation, removal of `DRAFT_firestore.rules` and `ensureCuratedEventPublished`, formula-safe CSV export, PII-free `handleFirestoreError`, and removal of unused legacy packages). See [`../README.md`](../README.md) and [`../SECURITY.md`](../SECURITY.md) for current state.

Every issue listed below was **directly verified** by reading the repository source, rules, and config at commit `898fc67` (27 December 2026) and comparing against the JASHNIKA EVENTS PRD v1.0. No issues are fabricated or assumed.

## Critical / P0 Issues (Block Live Paid Launch)

### KI-01 — Any signed-in user can read, modify, or delete all customer inquiries (`/queries`)
- **Severity:** Critical (`P0`) · **TODO:** `TODO-SEC-01`
- **Evidence:** `firestore.rules:491-512` uses `allow get: if isSignedIn()`, `allow list: if isSignedIn()`, `allow update: if isVerified() ...`, and `allow delete: if isVerified() ...` with **zero** organizer/admin role check.
- **Impact:** Customer PII (`name`, `email`, `phone`, `message`) is exposed to every logged-in attendee, and any verified user can reply to, resolve, or permanently delete all inquiries.

### KI-02 — First attendee to book a preview event silently becomes its permanent `organizerId`
- **Severity:** Critical (`P0`) · **TODO:** `TODO-SEC-02`
- **Evidence:** `src/App.tsx:319-321` calls `ensureCuratedEventPublished(selectedEvent.id, user.uid)` inside `handleConfirmBooking` whenever `selectedEvent.isPreview` is true.
- **Impact:** When Firestore has no events yet (preview mode), the first ordinary user who clicks **Buy Pass Now** publishes the curated event with their own `uid` as `organizerId`, gaining edit, check-in, refund, and delete control over the event and all future customer bookings.

### KI-03 — No payment processing, webhook verification, or backend API exists
- **Severity:** Critical (`P0`) · **TODO:** `TODO-FEAT-01`, `TODO-FEAT-02`
- **Evidence:** `src/components/EventDetailView.tsx:520-523` explicitly notes *"No payment card is charged in this version."* `createBookingTransaction` (`src/lib/firestoreService.ts:186-290`) immediately writes `status: 'confirmed'` directly from the client.
- **Impact:** Cannot safely take paid bookings.

### KI-04 — CSV export is vulnerable to spreadsheet formula injection
- **Severity:** High/Critical (`P0`) · **TODO:** `TODO-SEC-04`
- **Evidence:** `buildGuestCsv` (`src/lib/domain.ts:399-420`) escapes commas, quotes, and newlines only; values starting with `=`, `+`, `-`, `@`, `\t`, or `\r` are emitted raw.
- **Impact:** Malicious attendee names or event titles can execute formulas when opened in Excel/Google Sheets (violates PRD Section 14).

### KI-05 — Hardcoded unconfirmed Kite Festival facts published as live
- **Severity:** High (`P0` business/legal) · **TODO:** `TODO-FEAT-04`
- **Evidence:** `index.html:7-9`, `src/lib/seedData.ts:11-50`, `src/lib/artwork.ts:110,134`, `src/components/ProgramView.tsx:216-220`, `src/components/QuerySection.tsx:71`, `src/components/OrganizerConsoleView.tsx:462-463` publish *16 January 2027*, *Lalkothi Heritage Ground, Near Vidhan Sabha*, *₹500*, and *200 passes* as confirmed facts.
- **Impact:** Conflicts with PRD v1.0 Section 07 (dated 27 Dec 2026), which states date (16 or 17 Jan 2027), venue, time (12 PM–11 PM vs code's 10 AM / 7h), capacity, and pricing are **all TBD / unconfirmed**. Also omits co-client *Sourabh Singh* listed in PRD Section 01.

---

## High / P1 Bugs & Security Defects

### KI-06 — False-success messages shown when check-in, cancel, undo, or delete fails
- **Severity:** High (`P1`) · **TODO:** `TODO-BUG-01`
- **Evidence:** `src/App.tsx` catches errors inside `handleCheckIn` (line 519), `handleUndoCheckIn` (line 533), `handleAdminCancelRefund` (line 374), and `handleDeleteBooking` (line 547) without rethrowing. `QrScannerModal.tsx:184-229` and `OrganizerConsoleView.tsx:209-210` unconditionally set success feedback text (`setFeedback(...)` / `setCheckInMsg(...)`) right after `await`.
- **Impact:** Gate staff may see a green "Checked in" message even after a Firestore write fails.

### KI-07 — QR scanner ignores `eventId` (allows cross-event pass validation)
- **Severity:** High (`P1`) · **TODO:** `TODO-BUG-02`
- **Evidence:** `DigitalPassModal.tsx:142` encodes `${booking.bookingCode}|${booking.eventId}`, but `extractBookingCodeFromQr` (`src/lib/domain.ts:135-140`) discards everything after `|`. `QrScannerModal.tsx:175-177` searches only `bookingCode` across all organizer events.
- **Impact:** A valid pass from Event A displays as "Valid Pass" at Event B's gate.

### KI-08 — QR scanner & quick check-in silently fail beyond 250 bookings
- **Severity:** High (`P1`) · **TODO:** `TODO-BUG-03`
- **Evidence:** `fetchOrganizerBookings` (`src/lib/firestoreService.ts:153`) caps reads at `limit(250)` with no Firestore `orderBy` and no server-side code lookup. Both `QrScannerModal` and `OrganizerConsoleView` search only that in-memory array.
- **Impact:** Any valid ticket outside the 250 fetched records reports "No pass matching ... was found."

### KI-09 — Past / expired events remain bookable indefinitely
- **Severity:** High (`P1`) · **TODO:** `TODO-BUG-04`
- **Evidence:** Neither `EventDetailView.tsx`, `createBookingTransaction`, nor `firestore.rules` checks `startAt` or a sales-close window. Events store `startAt` as an ISO string rather than a Firestore `Timestamp`.
- **Impact:** Users can book events whose date has already passed while `status == 'published'`.

### KI-10 — Firestore `isValidHighlights` validates only the first list item
- **Severity:** Medium/High (`P1`) · **TODO:** `TODO-SEC-06`
- **Evidence:** `firestore.rules:55-59` validates `items[0]` only (`items.size() <= 8 && (items.size() == 0 || (items[0] is string ...))`). Indices `1..7` are unchecked.

### KI-11 — Error logger and ErrorBoundary leak user email / UID / provider data
- **Severity:** Medium (`P1`) · **TODO:** `TODO-SEC-07`
- **Evidence:** `src/lib/firestoreError.ts:34-52` serializes `auth.currentUser` (`uid`, `email`, `emailVerified`, `providerData`) into `console.error` and throws it as JSON inside `Error.message`. `ErrorBoundary.tsx:50-68` renders up to 260 chars and allows copying it.

---

## Medium / P2 Bugs & Documentation Conflicts

### KI-12 — Silent fallback to hardcoded preview catalog on Firestore fetch failure
- **Severity:** Medium (`P2`) · **TODO:** `TODO-UI-02`
- **Evidence:** `src/App.tsx:167-181` logs `console.warn` on error and leaves `cloudEvents` empty, causing `visibleEvents` (line 143) to display `previewBundle.events` instead of an error/retry UI.

### KI-13 — `deleteUnusedEvent` performs non-atomic chunked deletes and rules allow deleting sold events
- **Severity:** Medium (`P2`) · **TODO:** `TODO-BUG-05`
- **Evidence:** `firestore.rules:306-308` allows deleting events regardless of `totalSold`, and `deleteUnusedEvent` (`src/lib/firestoreService.ts:690-718`) commits batches of 400 ops sequentially. Partial failure leaves orphaned state.

### KI-14 — `refundStatus: 'refunded'` can be repeatedly overwritten by organizer
- **Severity:** Low/Medium (`P2`) · **TODO:** `TODO-BUG-06`
- **Evidence:** `firestore.rules:468-476` Action 4 checks `existing().status == 'cancelled'` but does not require `existing().refundStatus == 'requested'`, allowing `refundedAt` to be overwritten.

### KI-15 — Login-gated pricing conflicts with PRD Section 04
- **Severity:** Medium (`P2`) · **TODO:** `TODO-UI-03`
- **Evidence:** `ProgramView.tsx` and `EventDetailView.tsx` hide prices and fee breakdowns behind Google Sign-In (`888c426`). PRD Section 04 states *"Never hide fees, restrictions or policy behind login."* Note also that Firestore still serves prices publicly without login (`events` & `tiers` are publicly readable).

### KI-16 — `security_spec.md` and `DRAFT_firestore.rules` contradict active `firestore.rules`
- **Severity:** Medium (`P2`) · **TODO:** `TODO-DEBT-01`
- **Evidence:** `security_spec.md` claims `checked_in`/`cancelled` are terminal with no updates, and `DRAFT_firestore.rules` lacks `/queries`, refund fields, organizer cancel/delete, and undo check-in, and requires `totalSold == 0` for event deletion.

### KI-17 — `src/assets` images duplicated into `dist/src/assets/` during build
- **Severity:** Medium (`P2`) · **TODO:** `TODO-PERF-02`
- **Evidence:** All 36 JPEGs (~35 MB) are ES-imported in `src/lib/artwork.ts`, yet `vite.config.ts:137-151` also copies all of `src/assets` verbatim into `dist/src/assets/`.

### KI-18 — `firebase.json` and `firestore.indexes.json` missing from repository
- **Severity:** High (`P0` ops/DB) · **TODO:** `TODO-DB-01`
- **Evidence:** Neither file exists in root. `fetchBookingsForEvent` requires a composite index (`organizerId` + `eventId`), and rules deployment is unautomated.
