# JASHNIKA EVENTS — Master Implementation Status & Honest Gap Report

Updated: 2026-12-27 · Repo: `exm645/Kiteevents` · Live URL: `https://exm645.github.io/Kiteevents/`

## 1. Implemented, Tested & Backend-Enforced
- **Official Leadership Name:** Updated `Sourabh Singh` → **`Sourabh Singh Chouhan`** (CEO) across `src/lib/domain.ts`, `index.html` (meta + JSON-LD), `src/lib/seedData.ts`, `TODO.md`, and `docs/KNOWN_ISSUES.md`.
- **Finalized Logo Assets:** Committed the regenerated `logo_source.png`-derived `public/*.png` assets (`jashnika-logo.png`, `logo-mark-192.png`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`, `favicon-32x32.png`) and integrated them consistently across Header, Footer, About Us, Customer/Staff/Admin login portals, all 3 dashboards, and Digital QR Passes.
- **Unified 3-Role Architecture (Zero Separate Organiser Role):**
  - **Admin** (`#/admin`, `#/admin/login`) encompasses ALL Organiser responsibilities. No separate Organiser role/login/panel exists. Legacy `#/organizer` route aliases cleanly to `#/admin`.
  - **Staff** (`#/staff`, `#/staff/login`) sees strictly Admin-assigned modules in `/staff/{uid}` (never inherits Admin privileges).
  - **Customer** (`#/dashboard`, `#/login`) owns personal passes, history, profile, DPDP privacy requests, and support query threads.
- **About Us & 16 Legal Policy Starter Drafts:**
  - Added `#/about` (`AboutUsView.tsx`) with Founder Narendra Singh Kajla, CEO Sourabh Singh Chouhan, mission, transparent practices, and contact desk.
  - Added 16 searchable, categorized Indian legal policy starter drafts (`src/lib/legalPolicies.ts` + `#/policies/:slug`) with version numbers, effective dates, referenced central/Rajasthan statutes, Admin editor + immutable `/policyVersions` history, and explicit draft review warnings.
- **Mandatory Multi-Checkbox Booking Consent + Immutable Records:**
  - Replaced single consent box in `EventDetailView.tsx` with 5 separate initially-unchecked mandatory policy checkboxes + 1 optional unbundled marketing checkbox.
  - Verified Google email is locked read-only at booking to match Firestore spoofing checks.
  - Consent versions/timestamps are saved atomically inside immutable `/consents/{consentId}` (`update, delete: if false`).
- **Downloadable & Printable Digital Pass:**
  - `DigitalPassModal.tsx` displays finalized logo, Booking ID, ticket code, purchase date, event date, payment status badge (`Preview Mode — No Charge` vs live verified), QR code, Print button, and real downloadable standalone HTML pass file.
- **Complete Dashboards:**
  - `CustomerDashboardView.tsx`: 10 history filters (Upcoming, Purchased Tickets, Active Passes, Completed, Past, Cancelled, Refund Requests, Refund History, Payment History, Registration History), `QRY-XXXXXX` threaded support queries, profile editor, and DPDP data export/correction/closure requests.
  - `StaffDashboardView.tsx`: strictly permission-gated operational view (`events.view`, `bookings.view`, `checkin.manage`, `queries.view`/`queries.reply`, `refunds.view`, `reports.view`).
  - `AdminDashboardView.tsx`: 10 tabs (Overview real DB metrics, Events lifecycle incl. postpone/cancel/archive + statusNote, Bookings & Refunds, Customers & DPDP Requests, Staff Permissions, Queries assignment/escalation/threads, Policies Editor & Consent Records, Site Content CMS `/siteConfig/main`, Immutable Audit Logs, Financial Reports CSV).
- **Hardened Firestore Security Rules (Live Deployed):**
  - Active ruleset: `projects/halogen-return-14flp/rulesets/7a66f4c1-0cf6-470a-82f7-14fcbbdf764a` (`2026-12-27T18:59:09Z`).
  - Verified `26/26` allow/deny tests on `firebaserules.googleapis.com:test` (20 general + 6 atomic booking/consent matrix tests) and `0` ESLint errors.
  - Note: Admin custom claims are verified live via Identity Toolkit API on `ry6329033@gmail.com` and `nsk932001@gmail.com`.

## 2. Honest External / Backend Dependencies (NOT Faked)
1. **Creating Brand-New Staff Email/Password Auth Accounts:** Browser clients cannot create new Auth users without signing Admin out; requires a server-side Firebase Admin SDK Cloud Function/API. Admin assigns granular permissions to existing verified Google accounts via `/staff/{uid}`.
2. **Password Changes / Reset:** Handled directly by Google Sign-In (`accounts.google.com`); no local passwords are stored.
3. **Live Payment Capture & Gateway Refunds:** `src/lib/payments/` safely runs in **Preview Mode — No Charge** until live Razorpay merchant credentials + backend order/signature/refund API are connected.
4. **Automated Email / SMS / WhatsApp Notifications:** Requires backend triggers (Cloud Functions) and third-party provider keys (SendGrid / Twilio / Gupshup).
5. **Server-Side Rate Limiting, WAF, App Check & Scheduled Backups:** Requires backend/upgraded GCP configuration beyond static GitHub Pages + Spark/Starter client SDK.
6. **Legal & Tax Approval:** All 16 legal policies and the indicative 4% fee / 18% GST math are starter drafts requiring review and sign-off by qualified Indian legal counsel and a Chartered Accountant before live paid ticketing.
7. **Live Visual Browser Re-verification:** Not performed on this run because the built-in browser subagent previously hit its individual model quota; automated verification covers `tsc --noEmit`, `eslint`, `23/23` unit tests, `26/26` live `firebaserules:test` assertions, `vite build`, and GitHub Actions deployment logs.
