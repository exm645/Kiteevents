# Testing Guide & PRD Acceptance Matrix — JASHNIKA EVENTS

> **Historical Snapshot Notice:** This document was originally audited against baseline commit `898fc67`. Since then, PRs #1–#3 and subsequent fixes resolved several cited items (public pricing, TBA mode, hash routing, legal & partner views, payment gateway plugin in `manual_preview` mode, WebP image compression, `firebase.json` + `firestore.indexes.json`, hardened `firestore.rules` with `isStaff()` claims and `highlights[0..7]` validation, removal of `DRAFT_firestore.rules` and `ensureCuratedEventPublished`, formula-safe CSV export, PII-free `handleFirestoreError`, and removal of unused legacy packages). See [`../README.md`](../README.md) and [`../SECURITY.md`](../SECURITY.md) for current state.

## Current Automated Test Coverage (Verified)

Only **one** test file exists in the entire repository: [`src/lib/domain.test.ts`](../src/lib/domain.test.ts).

| Test Suite | Framework | File | Status (Verified 27 Dec 2026) |
| --- | --- | --- | --- |
| Domain pure unit tests (9 tests) | `node:test` + `node:assert/strict` | `src/lib/domain.test.ts` | **9 pass, 0 fail** via `bun test src/lib/domain.test.ts` (111 ms) |
| Firestore security rules tests | None | Missing | **Not implemented** (`TODO-TEST-01`) |
| React component tests | None | Missing | **Not implemented** (`TODO-TEST-03`) |
| Integration / Emulator tests | None | Missing | **Not implemented** (`TODO-TEST-03`) |
| End-to-End (Playwright / Cypress) | None | Missing | **Not implemented** (`TODO-TEST-03`) |
| Accessibility (axe / screen reader) | None | Missing | **Not implemented** (`TODO-A11Y-01`) |
| Load / stress tests | None | Missing | **Not implemented** (`TODO-TEST-04`) |

### Verified Tests Inside `src/lib/domain.test.ts`
1. `calculatePricing matches exact integer fee and GST formula for ₹500 Kite Festival pass`
2. `getTierAvailability flags low stock and sold out accurately`
3. `filterAndSortEvents filters by new Jashnika categories and sorts by price`
4. `generateBookingCode produces compliant JSK-XXXX-XXXX codes and legacy VSP matches regex`
5. `extractBookingCodeFromQr handles pipe-delimited and raw QR codes`
6. `validateQueryForm validates customer inquiry inputs`
7. `validateBookingForm and validateEventDraft reject invalid values`
8. `computeOrganizerMetrics tracks pending and completed refunds accurately`
9. `parseHighlights and slugifyId sanitize input cleanly`

> **What is NOT tested even in `domain.test.ts`:** CSV formula injection (`buildGuestCsv` only checks string inclusion), `formatINR`/`formatEventDate`/`formatEventTime`/`formatRefundLabel`/`extractUniqueCities`, cross-event QR validation (`extractBookingCodeFromQr` drops `eventId`), and boundary edge cases.

## How to Run Checks

```bash
# Pure domain unit tests (verified working with Bun 1.2.14 in this VM)
bun test src/lib/domain.test.ts

# TypeScript typecheck (NOT run during audit: node_modules/ absent)
npm run lint

# Production build (NOT run during audit: node_modules/ absent)
npm run build

# Firestore rules ESLint check (NOT run during audit: node_modules/ absent)
npx eslint firestore.rules
```

> **Note:** `package.json` has **no** `test` script (`TODO-TEST-02`), and GitHub Actions does not run `domain.test.ts`, `tsc --noEmit`, or ESLint.

## PRD v1.0 Acceptance Criteria Coverage Matrix (Section 20)

| ID | PRD Requirement | Current Codebase Status | Verified Evidence / Gap |
| --- | --- | --- | --- |
| AC01 | Event CMS: create/preview/publish/edit/pause/archive without code change | **Partially Implemented** | Create/edit/duplicate/publish/draft/archive work in `OrganizerConsoleView` + `EventEditorModal`. Missing: property/edition separation, preview signing, pause/postpone/cancel states, revision history (`TODO-DB-04`, `TODO-FEAT-09`). |
| AC02 | Stock race: concurrent last-ticket purchases & expiring holds | **Not Verified / Partial** | Firestore transaction prevents overselling at final write (`firestore.rules` + `createBookingTransaction`), **no** 10-min hold engine and **no** concurrency test evidence (`TODO-FEAT-02`, `TODO-TEST-03`). |
| AC03 | Verified payment & idempotent webhook | **Missing** | No payment gateway or webhook exists (`TODO-FEAT-01`). |
| AC04 | Failed / expired / late payment reconciliation | **Missing** | No payment state machine exists (`TODO-FEAT-01`). |
| AC05 | Partial/full refund mapping & revoked ticket denied | **Partially Implemented** | Full refund status flag exists; cancelled tickets cannot be checked in via rules. Missing: gateway refunds, partial/per-ticket refunds, finance approval, ledger (`TODO-FEAT-06`). |
| AC06 | Verified guest linkage, OTP abuse protection, RBAC isolation | **Missing / Broken** | Google Sign-In only; no OTP/guest linkage; `/queries` exposes PII across signed-in users (`TODO-SEC-01`, `TODO-SEC-03`, `TODO-FEAT-08`). |
| AC07 | Concurrent gate scan, wrong-event denied, audited override | **Partially Implemented / Bugs** | Rules block checking in an already `checked_in` doc concurrently, **but** wrong-event scanning is unverified (`TODO-BUG-02`), >250 bookings break lookup (`TODO-BUG-03`), failures show false success (`TODO-BUG-01`), undo/override lacks audit log (`TODO-DB-03`). |
| AC08 | Cancellation freezes sales & notifies affected orders | **Missing** | No event cancellation state, sales freeze notice, or attendee notification (`TODO-FEAT-09`, `TODO-FEAT-05`). |
| AC09 | Ticket available if notification fails; idempotent retry | **Missing** | No automated notification queue exists (`TODO-FEAT-05`). |
| AC10 | Verified purchase analytics without PII or unconsented marketing | **Missing** | No GA4/analytics integration or consent banner exists (`TODO-FEAT-03`, `TODO-FEAT-11`). |
| AC11 | Usability, mobile/browser/a11y, visible fees, error/empty/loading states | **Not Verified / Partial** | Fees are hidden behind login (`TODO-UI-03`); modals lack focus trapping (`TODO-A11Y-01`); catalog fetch failure silently falls back to preview events (`TODO-UI-02`). |
| AC12 | Resilience: load test, backup restore, rollback, alerts, incident drill | **Missing** | None implemented or evidenced (`TODO-INFRA-01`, `TODO-INFRA-02`, `TODO-TEST-04`). |

## Audit Verification Limitations (27 December 2026)
- `node_modules/` was not installed during the documentation-only audit (and dependencies were intentionally not installed to preserve workspace cleanliness).
- Consequently, `tsc --noEmit`, `vite build`, and `eslint firestore.rules` were **not** executed locally; `bun test src/lib/domain.test.ts` **was** executed directly (no install required) and passed 9/9.
- GitHub Actions run `52100376669` confirms `npx vite build` succeeded on commit `898fc67` in CI.
- Live browser visual verification, Lighthouse, screen-reader testing, and Firebase Emulator tests were **not** executed.
