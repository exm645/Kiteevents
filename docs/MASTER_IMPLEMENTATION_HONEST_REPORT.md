# JASHNIKA EVENTS — Master Implementation Status & Honest Gap Report

Updated: 2026-12-27 · Repo: `exm645/Kiteevents` · Live URL: `https://exm645.github.io/Kiteevents/`

## 1. Implemented, Tested & Backend-Enforced
- **Official Leadership Name:** **`Sourabh Singh Chouhan`** (CEO) & **`Narendra Singh Kajla`** (Founder) across `src/lib/domain.ts`, `index.html` (meta + JSON-LD), `src/lib/seedData.ts`, `AboutUsView.tsx`, PDF passes, and legal pages.
- **Finalized Logo Assets:** `logo_source.png`-derived `public/*.png` assets integrated across Header, Footer, About Us, Customer/Staff/Admin login portals, all 3 dashboards, Digital QR Pass modal, and downloadable PDF passes.
- **Unified 3-Role Architecture (Zero Separate Organiser Role):**
  - **Admin** (`#/admin`, `#/admin/login`) encompasses ALL Organiser responsibilities. Legacy `#/organizer` aliases cleanly to `#/admin`.
  - **Staff** (`#/staff`, `#/staff/login`) sees strictly Admin-assigned modules in `/staff/{uid}` (never inherits Admin privileges).
  - **Customer** (`#/dashboard`, `#/login`) owns personal passes, history, profile, DPDP privacy requests, and support query threads.
- **Automatic Dashboard Redirect & Session Hydration Fix:**
  - Fixed `AuthContext.tsx` race condition where `authReady` became `true` before `accessLoading` turned `true` (eliminating "Access Denied" flashes on refresh for Admin/Staff).
  - Removed the mandatory intermediate "Open Dashboard" button click in `RoleLoginView.tsx`: signing in or visiting a login page with a valid session redirects immediately to the user's trusted role dashboard (`isAdmin` → `#/admin`, `isStaff` → `#/staff`, customer → `#/dashboard`) or their intended protected route.
  - Replaced history entries on login redirect and logout so browser Back cannot loop back into login or stale dashboards.
  - Enforced `isDeactivated` guard in `AuthContext.tsx`, `App.tsx`, and `RoleLoginView.tsx` so deactivated accounts are immediately blocked from dashboards, bookings, and staff tools inside the app.
- **Purchase → My Passes Redirect & Highlight:**
  - `App.tsx` `handleConfirmBooking` waits for the Firestore transaction to genuinely commit (with `bookingSubmittingRef` duplicate-submit guard), prepends the new booking, and redirects immediately to `#/dashboard` (**My Passes**) with an emerald confirmation banner, `NEW` badge, and one-click **Download PDF Pass** + **View QR** actions.
- **Real Downloadable PDF Pass with Unique High-Res QR Code(s):**
  - Fixed critical bug in `DigitalPassModal.tsx` where `document.querySelector('#printable-pass svg')` returned `null` (because `PassQrCode.tsx` renders `<img src={dataUrl} />`), meaning downloaded passes previously had **no QR code**.
  - Added `src/lib/passPdf.ts` (`jsPDF` + `qrcode`) generating real printable `.pdf` files (`JASHNIKA-PASS-<bookingCode>.pdf`).
  - For multi-ticket bookings (`quantity > 1`), generates **one page per ticket** with unique Pass ID (`JSK-XXXX-XXXX-P01`, `-P02`, …) and unique high-res QR payload (`<code>|<eventId>|P01`) containing **no PII, passwords, or payment secrets**.
  - Direct **Download PDF** button added on every card in My Passes and inside `DigitalPassModal.tsx`, with loading, error, and retry states.
- **About Us & 16 Legal Policy Starter Drafts + Unified Checkout Consent (PR #6):**
  - 16 searchable, categorized Indian legal policy starter drafts (`src/lib/legalPolicies.ts` + `#/policies/:slug`) with Admin versioned editor & immutable `/policyVersions`.
  - ONE consolidated mandatory checkout consent checkbox + non-destructive in-page policy reader modal + automatic reset on policy version drift, saved atomically to immutable `/consents/{consentId}` (`consentStatus: 'accepted'`, `acceptedAllPolicies: true`, `consentStatement`, `acceptedAtUtc`, case-insensitive email match).
- **Admin Delete/Deactivate Customer Safeguards:**
  - Added **Delete Account** button in Admin Customers tab with deliberate confirmation dialog requiring typing `DELETE`.
  - Safeguards prevent Admin from deleting/deactivating themselves or another Admin account.
  - Atomically marks `/users/{uid}.accountStatus = 'deactivated'`, deletes `/staff/{uid}` if present, and logs an immutable `/auditLogs` entry while preserving bookings, payments, consents, and audit logs.
- **Staff QR Scanning Grant/Revoke & Gate Scanner Fixes:**
  - Added one-click **Grant QR Scanning** / **Revoke QR Scanning** (`checkin.manage`) toggle buttons in both Admin **Staff Permissions** and **Customers** tabs (audited & persisted in `/staff/{uid}`).
  - Added full `QrScannerModal` (camera + image upload + manual code + event scope + atomic check-in/undo + audit logging) to `StaffDashboardView.tsx`, strictly gated by `hasPermission('checkin.manage')`.
  - Fixed `fetchBookingByCode` bug that restricted queries to `where('organizerId', '==', user.uid)` — previously preventing Staff and second Admins from scanning bookings created under another Admin's UID.
  - Made `onAdminCancelRefund` optional in `QrScannerModal.tsx` so scan-only Staff do not see an unauthorized Cancel & Refund button.
  - Malformed QR codes now display explicit error feedback instead of being silently ignored; distinct outcome badges show **Valid Pass**, **Already Checked In**, **Cancelled**, **Wrong Event**, and **Invalid / Not Found**.
- **Post-Login Button Reliability Fixes:**
  - Fixed homepage `onOpenOrganizer` / `onOpenScanner` links sending Staff users to `admin_login` instead of `staff_dashboard`.
  - Fixed shared reply draft state bugs in both `CustomerDashboardView` and `AdminDashboardView` (now keyed per query ID).
  - Added confirmation steps, `try/catch` error feedback, and busy/disabled double-click guards across Customer cancellation, Staff check-in/undo/reply, and Admin event/booking/query/customer actions.
- **Hardened Firestore Security Rules (Live Deployed):**
  - Active live ruleset (PR #6, unchanged in this PR so repo stays 100% synced with live): `projects/halogen-return-14flp/rulesets/3f34f0c5-2cb5-4fbf-a23a-c016725bb55a` (`2026-12-27T19:31:13Z`).
  - Last live `firebaserules.googleapis.com:test` run on that ruleset: **37 / 37 PASS** (AST compacted under 1,000 expressions). Note: Google Cloud plugin is not connected in the current environment, so `firestore.rules` was intentionally kept unchanged.

## 2. Honest External / Backend Dependencies (NOT Faked)
1. **Permanent Firebase Auth Account Deletion, PII Anonymization & Token Revocation:** Client SDK cannot delete another user from Firebase Auth, revoke refresh tokens, or delete `/users/{uid}` (`allow delete: if false` in live ruleset). Current Admin **Delete Account** immediately deactivates access (`accountStatus: 'deactivated'`), revokes `/staff/{uid}`, logs an audit entry, and blocks app dashboards/bookings; permanent Auth deletion + PII anonymization requires a server-side Firebase Admin SDK Cloud Function/API. Also, blocking a deactivated user inside Firestore rules directly (if they bypassed the UI via raw API) requires adding an `accountStatus != 'deactivated'` rule check and deploying via `gcloud alpha firebase security-rules release`.
2. **Per-Ticket (Seat-Level) Check-In vs Order-Level Check-In:** Multi-ticket PDFs generate a unique Pass ID and QR code per ticket (`-P01`, `-P02`, …), **however** the live Firestore `bookings/{bookingId}` schema stores a single `status` field per order (`confirmed | checked_in | cancelled`). Scanning checks in the booking atomically to prevent duplicate redemption. True individual-seat redemption requires a `/bookings/{id}/tickets/{ticketId}` subcollection + rules update.
3. **Creating Brand-New Staff Email/Password Auth Accounts:** Requires a server-side Firebase Admin SDK endpoint. Admin assigns permissions to existing verified Google accounts via `/staff/{uid}`.
4. **Live Payment Capture & Gateway Refunds:** `src/lib/payments/` safely runs in **Preview Mode — No Charge** until live Razorpay merchant credentials + backend order/signature/refund API are connected.
5. **Automated Email / SMS / WhatsApp Notifications:** Requires backend triggers (Cloud Functions) and third-party provider keys.
6. **Server-Side Rate Limiting, WAF, App Check & Scheduled Backups:** Requires backend/upgraded GCP configuration.
7. **Legal & Tax Approval:** All 16 legal policies and indicative 4% fee / 18% GST math are starter drafts requiring Indian legal counsel and CA sign-off before live paid ticketing.
8. **Interactive Live Browser Re-verification:** Automated verification covers `tsc --noEmit`, `bun test`, `vite build`, and PDF binary generation sanity check; live camera scanning on a physical phone and live Firebase Auth Google Sign-In popup flows require manual testing by the owner.
