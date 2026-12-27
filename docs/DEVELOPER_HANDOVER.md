# Developer Handover Guide — JASHNIKA EVENTS

> **Historical Snapshot Notice:** This document was originally audited against baseline commit `898fc67`. Since then, PRs #1–#3 and subsequent fixes resolved several cited items (public pricing, TBA mode, hash routing, legal & partner views, payment gateway plugin in `manual_preview` mode, WebP image compression, `firebase.json` + `firestore.indexes.json`, hardened `firestore.rules` with `isStaff()` claims and `highlights[0..7]` validation, removal of `DRAFT_firestore.rules` and `ensureCuratedEventPublished`, formula-safe CSV export, PII-free `handleFirestoreError`, and removal of unused legacy packages). See [`../README.md`](../README.md) and [`../SECURITY.md`](../SECURITY.md) for current state.

This document is the primary entry point for any developer taking over `exm645/Kiteevents`. Every statement reflects verified repository facts at commit `898fc67` (`main`, 27 December 2026).

---

## 1. What the Application Does
JASHNIKA EVENTS is a React + TypeScript SPA/PWA for showcasing Jaipur events (led by *Kite Festival 2027*), capturing customer inquiries, letting authenticated Google users reserve **unpaid cloud passes** with QR codes, and giving event creators an Organizer Console to manage events, check in QR passes, toggle refund flags, export guest CSVs, and reply to inquiries.

**What it does NOT do today:** It does **not** process real payments, send emails/SMS/WhatsApp messages, enforce multi-role RBAC, generate PDFs, store uploaded media in the cloud, or run a backend server.

## 2. Complete Technology Stack (Verified)
- **Frontend:** React `19.3.1` (`^19.0.1`), TypeScript `7.1.2` (`^7.0.2`), Tailwind CSS `4.3.5` (`@tailwindcss/vite`), `lucide-react` `0.546.0`
- **Build & PWA:** Vite `8.4.6` (`^8.3.0`), `vite-plugin-pwa` `2.0.0` (Workbox)
- **Backend-as-a-Service:** Firebase JS SDK `13.5.1` (Auth: Google Sign-In; DB: Cloud Firestore named database)
- **Maps & QR:** `@vis.gl/react-google-maps` `1.10.2`, `qrcode` `1.5.4`, `jsqr` `1.4.0`
- **Rules Linting:** `eslint` `10.17.0` + `@firebase/eslint-plugin-security-rules` `0.0.2` (not wired to `npm run lint` or CI)
- **Tests:** `node:test` + `node:assert/strict` in `src/lib/domain.test.ts` (9 passing under Bun `1.2.14`)
- **Hosting:** GitHub Pages via `.github/workflows/deploy-pages.yml`
- **Unused packages in `package.json`:** `express`, `@google/genai`, `dotenv`, `tsx`, `@types/express`, `autoprefixer` (full table in [`DEPENDENCY_INVENTORY.md`](DEPENDENCY_INVENTORY.md)).

## 3. Repository Structure
See [`../README.md`](../README.md#repository-layout) for the exact tree. Total source footprint in `src/` (excluding binary images) is **10,187 lines** across 34 `.ts`/`.tsx`/`.css` files, plus **36 JPEG images (~35 MB)** in `src/assets/images/` and **6 icon files (~208 KB)** in `public/`.

## 4. Installation Procedure
```bash
bun install
# OR (matches GitHub Actions):
npm install --legacy-peer-deps
```
No `package-lock.json` exists; `bun.lock` is the committed lockfile (`TODO-DEBT-03`).

## 5. Local Development Setup
```bash
npm run dev
```
Serves on `http://0.0.0.0:3000`. Note: `vite-plugin-pwa` enables the service worker in dev (`devOptions.enabled: true`). See [`ENVIRONMENT_SETUP.md`](ENVIRONMENT_SETUP.md) for Firebase Console prerequisites.

## 6. Required Environment Variables (Names Only)
- `VITE_GOOGLE_MAPS_API_KEY` *(optional; falls back to iframe map when absent)*
- `GITHUB_PAGES_BASE` *(build-time; defaults to `'./'` on build)*
- `DISABLE_HMR` *(dev-time; `'true'` disables HMR/watch)*
- `GEMINI_API_KEY`, `APP_URL` *(listed in `.env.example` only; unused in code)*

Firebase client config is imported directly from `firebase-applet-config.json` (key names documented in [`ENVIRONMENT_SETUP.md`](ENVIRONMENT_SETUP.md); secret/identifier values omitted from docs).

## 7. Database Setup
- Engine: **Cloud Firestore** (named database via `firestoreDatabaseId`).
- Collections: `/users/{uid}`, `/events/{eventId}`, `/events/{eventId}/tiers/{tierId}`, `/bookings/{bookingId}`, `/queries/{queryId}`, `/meta/{docId}`.
- Full field schema & rule invariants: [`DATABASE_SCHEMA.md`](DATABASE_SCHEMA.md).
- **Missing:** `firebase.json` and `firestore.indexes.json` (`TODO-DB-01`). `fetchBookingsForEvent` requires a composite index on `bookings` (`organizerId`, `eventId`).

## 8. Database Migration Procedure
**Not applicable today.** No SQL database or automated migration framework exists. Firestore schema validation is enforced directly in `firestore.rules`. Any future change to field shapes (e.g., moving INR → integer paise per `TODO-DB-02`, or splitting `Property`/`Edition` per `TODO-DB-04`) requires writing a backfill/migration script and updating `firestore.rules` + `firebase-blueprint.json` together.

## 9. Authentication & Authorization Architecture
- Google Sign-In popup via Firebase Auth (`src/contexts/AuthContext.tsx`).
- No RBAC: `users/{uid}.role` is locked to `'member'`; organizer privileges rely solely on `organizerId == request.auth.uid`.
- **Critical gaps:** `/queries` allows any signed-in user to read all inquiries & any verified user to update/delete them (`TODO-SEC-01`); preview event auto-publish grants `organizerId` to the first booking user (`TODO-SEC-02`).
- Details: [`AUTHENTICATION_AUTHORIZATION.md`](AUTHENTICATION_AUTHORIZATION.md).

## 10. API Overview
No custom REST/GraphQL API exists. All operations go directly through `src/lib/firestoreService.ts` using the Firebase JS SDK. Full function catalog: [`API_DOCUMENTATION.md`](API_DOCUMENTATION.md).

## 11. Existing Features & Implementation Status

| Feature | Classification | Evidence / Notes |
| --- | --- | --- |
| User registration & login | **Partially implemented** | Google Sign-In popup works (`AuthContext.tsx`). No email/phone OTP, guest checkout, or MFA. |
| User profiles | **Partially implemented** | Minimal auto-synced `users/{uid}` doc (`displayName`, `email`, `photoUrl`, `role: 'member'`). No profile editor/consent UI. |
| Event discovery & search | **Implemented and verified (code)** | `ProgramView.tsx` + `filterAndSortEvents` (tested). Category, city, search, sort; **note** prices gated behind login (`TODO-UI-03`). |
| Reusable event detail & gallery | **Implemented and verified (code)** | `EventDetailView.tsx`, `EventGalleryCarousel.tsx` (isolated 5-photo galleries), lazy `JaipurVenueMap.tsx`. Missing SEO URLs/JSON-LD. |
| Event creation & management | **Partially implemented** | Create/edit/duplicate/publish/draft/archive/delete via `OrganizerConsoleView` + `EventEditorModal`. Missing property/edition split, notices, pause/cancel states. |
| Event booking & inventory | **Partially implemented** | Atomic Firestore transactions prevent overselling and verify fee math (`4% + 18% GST`), **but zero real payment or holds exist**. |
| Ticket / pass management | **Partially implemented** | Printable QR pass (`DigitalPassModal.tsx`), attendee wallet (`MyTicketsView.tsx`). Missing PDF download, opaque tokens, per-admission QRs, transfers. |
| QR check-in scanner | **Broken / known to have issues** | Camera/upload/manual scan built (`QrScannerModal.tsx`), **but** ignores `eventId` (`TODO-BUG-02`), caps lookup at 250 (`TODO-BUG-03`), shows false success on errors (`TODO-BUG-01`). |
| Payments & refunds | **Partially implemented (flags only)** | No payment gateway or webhooks. Refunds mutate string flags (`requested` → `refunded`) only. |
| Customer query form & inbox | **Broken / known to have issues** | Public form submits to `/queries`; Organizer Console lists/replies/deletes. **Critical PII rule leak (`TODO-SEC-01`)** & no spam control. |
| Admin dashboard & metrics | **Partially implemented** | Revenue/sold/checked-in/refund KPIs (`computeOrganizerMetrics`), CSV export (vulnerable to formula injection — `TODO-SEC-04`). |
| PWA / offline shell | **Implemented (code; visual untested)** | Workbox SW, `OfflineIndicator`, `PWAInstallButton`, relative manifest, 24h catalog cache. |
| Notifications / email / WhatsApp | **Planned but not implemented** | Manual `mailto:` / `wa.me` links only. No automated email/SMS/WhatsApp API. |
| Staff / organizer RBAC | **Planned but not implemented** | Ownership-only model; none of PRD's 8 roles exist. |
| Reports, analytics & legal pages | **Planned but not implemented** | No GA4, consent banner, privacy/terms/refund policy pages, or reconciliation ledger. |

## 12. Known Bugs
18 verified issues documented in [`KNOWN_ISSUES.md`](KNOWN_ISSUES.md) (`KI-01` through `KI-18`).

## 13. Outstanding TODOs
Structured `P0`–`P4` register in [`../TODO.md`](../TODO.md).

## 14. Technical Debt
20 verified debt items in [`TECHNICAL_DEBT.md`](TECHNICAL_DEBT.md) (`TD-01` through `TD-20`).

## 15. Testing Instructions
```bash
bun test src/lib/domain.test.ts   # Verified: 9 pass, 0 fail
npm run lint                      # tsc --noEmit (requires node_modules)
npx eslint firestore.rules        # security rules lint (requires node_modules)
```
Full coverage & PRD AC01–AC12 matrix: [`TESTING_GUIDE.md`](TESTING_GUIDE.md).

## 16. Build Instructions
```bash
npm run build
```
Outputs static assets to `dist/` using relative `./` base path. Verified passing in GitHub Actions run `52100376669` (`898fc67`). Local execution was skipped because `node_modules/` is not installed.

## 17. Deployment Procedure
Merging/pushing to `main` automatically runs [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml) and deploys `dist/` to GitHub Pages. Firestore rules are **not** deployed by CI (`TODO-DB-01`). See [`DEPLOYMENT.md`](DEPLOYMENT.md).

## 18. Rollback Procedure
Re-run the last known good GitHub Actions Pages workflow run, or revert via PR (`git revert <hash>`). No automated Firestore rules/DB rollback exists in repo.

## 19. Backup & Recovery Considerations
None configured in this repository (`TODO-INFRA-02`). Before launch, enable automated database backups/PITR and execute a timed restore drill (PRD target starting point: RPO ≤ 1 hour, RTO ≤ 4 hours).

## 20. Security Precautions
Review [`../SECURITY.md`](../SECURITY.md) before touching auth, rules, CSV exports, or booking code. **Do not** accept real customer payments or launch public customer inquiries until `TODO-SEC-01`, `TODO-SEC-02`, `TODO-SEC-03`, `TODO-SEC-04`, and `TODO-FEAT-01`/`02` are complete.

## 21. Important Dependencies
`firebase` (`13.5.1`), `react` (`19.3.1`), `vite` (`8.4.6`), `vite-plugin-pwa` (`2.0.0`), `@vis.gl/react-google-maps` (`1.10.2`), `jsqr` (`1.4.0`), `qrcode` (`1.5.4`), `tailwindcss` (`4.3.5`). Full audit: [`DEPENDENCY_INVENTORY.md`](DEPENDENCY_INVENTORY.md).

## 22. Troubleshooting Guide

| Symptom | Likely Cause | Check / Fix |
| --- | --- | --- |
| Google Sign-In fails with `auth/unauthorized-domain` | Hosting domain not whitelisted | Add domain in Firebase Console → Authentication → Settings → Authorized domains |
| Popup blocked on mobile | Browser blocks `signInWithPopup` | Allow popups (long-term: add redirect fallback per `TODO-FEAT-08`) |
| Map falls back to iframe / amber quota banner | `VITE_GOOGLE_MAPS_API_KEY` unset, quota hit, or 30-min backoff active | Clear `localStorage` key `jashnika_places_backoff_v1` after fixing key/quota |
| Event deletion/tier query returns index error | Missing Firestore composite index | Create `bookings` composite index (`organizerId`, `eventId`) & track in `firestore.indexes.json` (`TODO-DB-01`) |
| Dev server shows stale JS after edit | `devOptions.enabled: true` SW cache | Unregister SW in DevTools → Application → Service Workers (`TODO-INFRA-03`) |
| QR scanner says "No pass matching..." for valid pass | Booking is past the `limit(250)` fetch | Confirm total organizer bookings; implement direct code lookup (`TODO-BUG-03`) |
| App shows preview demo events despite cloud outages | `loadCatalog()` catches errors silently | Check browser console for `Could not load published events` (`TODO-UI-02`) |

## 23. Recommended Order for Future Development
1. **Immediate (Discovery & Decisions — PRD Section 21):** Get written client sign-off on event name, date, venue, capacity, pricing, tax/GST treatment, legal policies, logo vector assets, and backend stack choice (PostgreSQL modular monolith vs Firebase Functions + Firestore).
2. **Release Gate P0A (Public Preview Safe):** Fix `TODO-SEC-01` (`/queries`), `TODO-SEC-02` (preview ownership), `TODO-SEC-04` (CSV injection), `TODO-FEAT-04` (remove unconfirmed dates/venues/prices), `TODO-FEAT-03` (legal/privacy/refund pages), and `TODO-PERF-01`/`02` (asset bloat).
3. **Engineering Hygiene:** Add `firebase.json` + `firestore.indexes.json` (`TODO-DB-01`), Firestore rules emulator tests (`TODO-TEST-01`), CI checks (`TODO-TEST-02`), lockfile standardization (`TODO-DEBT-03`), and fix scanner bugs (`TODO-BUG-01`/`02`/`03`/`04`).
4. **Release Gate P0B (Real Commerce):** Build server-side API (`TODO-FEAT-02`), paise pricing (`TODO-DB-02`), payment gateway + webhooks (`TODO-FEAT-01`), real refunds/ledger (`TODO-FEAT-06`), RBAC + MFA (`TODO-SEC-03`), OTP/guest checkout (`TODO-FEAT-08`), and notifications/PDF tickets (`TODO-FEAT-05`).
5. **Release Gate P0C (Event Operations):** Opaque per-admission QR tokens (`TODO-SEC-05`), staging load test, backup restore drill, AC01–AC12 sign-off (`TODO-TEST-04`, `TODO-INFRA-02`), and company-owned account handover (`TODO-INFRA-04`).
6. **Fallback Note (per PRD Section 21):** If commerce/gateway acceptance is not ready before the tentative January 2027 festival, launch a verified information/waitlist site with an approved external ticketing partner rather than deploying untested payment or check-in code.
