# JASHNIKA EVENTS — Master Implementation Status & Honest Gap Report

Updated: 2026-12-27 · Repo: `exm645/Kiteevents` · Live URL: `https://exm645.github.io/Kiteevents/`

## 1. Implemented, Tested & Backend-Enforced
- **Official Leadership Name:** **Founders: `Narendra Singh Kajla & Sourabh Singh Chouhan`** across `src/lib/domain.ts`, `index.html` (meta + JSON-LD), `AboutUsView.tsx`, PDF passes, and legal pages.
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
- **Per-Ticket (Individual Pass) Check-In & Deactivation Rules Hardening (Step 1):**
  - Added atomic `checkedInSlots` tracking (`P01`–`P10`) on `/bookings/{bookingId}` via `checkInBookingSlot` / `undoCheckInBookingSlot` transactions (`src/lib/firestoreService.ts`) — zero extra documents created at booking time and 100% backwards-compatible with legacy bookings.
  - Updated `QrScannerModal.tsx` with visual per-ticket pills (`P01 ✓`, `P02 ·`), **Check In PXX Only**, **Undo PXX**, **Check In All**, duplicate-slot rejection, and out-of-range slot rejection.
  - Updated `StaffDashboardView.tsx`, `AdminDashboardView.tsx`, `CustomerDashboardView.tsx`, and `DigitalPassModal.tsx` to display partial entry counts (`X/Y Entered`) and block self-cancellation once any individual pass has been checked in.
  - Updated `firestore.rules` with `isValidCheckedInSlots` (unique set, bounded by `quantity`, no regex AST bloat), Action 6 (atomic slot check-in + auto-promotion to `checked_in` when `size == quantity`), Action 7 (atomic slot undo), partial check-in cancel guard, and `isNotDeactivated()` enforced on staff helpers, bookings, consents, and customer query replies.
- **Hardened Firestore Security Rules (Live in Production):**
  - **Currently Live on Named DB (`ai-studio-7aa7c35a-80d2-4cc0-a678-6b19f040cd05`):** `projects/halogen-return-14flp/rulesets/16bafc68-1fb2-4bc8-948e-52ff60d713c8` (`2026-12-28T18:23:06.057368Z`), deployed via `gcloud alpha firebase security-rules release`. Independently scored **4/5 (Minor)** by `firebase-rules-auditor`. Combines PR #29 (`b0ee45d`) Admin cancel/refund/delete & null-safety fixes with hardened Cloudflare R2 event photo fields (`coverImageUrl`, `galleryImages`, up to 8 `{ url, key?, caption? }` objects with exact `key`-to-`url` suffix binding and RE2-safe HTTPS/R2 URL regexes) and `refundedAt` type guard in `isValidBooking`. Passed server-side compilation with zero errors.
  - **Previous Rollback Rulesets:** `e95c3aa6-eb34-47e9-bfe7-843834afe9d4` (`2026-12-28T18:20:41.609824Z`), `965a2cda-f361-4698-a41b-37e8bc8bbf37` (`2026-12-28T07:42:12.259982Z`), `47936488-d020-40ba-88aa-062f164b3f94` (`2026-12-28T07:07:55.838291Z`), `5f359e4f-1170-4305-92e4-de5901fc1535` (`2026-12-28T06:33:17.036685Z`, PR #14), `228157ff-f37f-4174-867b-fd4333d6806f` (`2026-12-27T21:32:17.990389Z`, PR #12), `ea952f30-0603-4360-82bb-607be94b0bd4` (`2026-12-27T21:20:11.631141Z`, PR #10), `6bfbf928-a128-414f-963e-a75be0814365` (`2026-12-27T20:51:53.651501Z`, PR #8), and `3f34f0c5-2cb5-4fbf-a23a-c016725bb55a` (`2026-12-27T19:31:13Z`, 37/37 live tests passed).

## 2. Honest External / Backend Dependencies (NOT Faked)
1. **Permanent Firebase Auth Account Deletion, PII Anonymization & Token Revocation:** Client SDK cannot delete another user from Firebase Auth, revoke refresh tokens, or delete `/users/{uid}` (`allow delete: if false`). Admin **Delete Account** immediately deactivates access (`accountStatus: 'deactivated'`), revokes `/staff/{uid}`, logs an audit entry, and enforces `isNotDeactivated()` at the database level on live ruleset `16bafc68-...` for bookings, consents, customer query replies, staff helpers, and organizer ownership branches.
2. **Creating Brand-New Staff Email/Password Auth Accounts:** Requires a server-side Firebase Admin SDK endpoint. Admin assigns permissions to existing verified Google accounts via `/staff/{uid}`.
3. **Live Payment Capture & Gateway Refunds:** `src/lib/payments/` safely runs in **Preview Mode — No Charge** until live Razorpay merchant credentials + backend order/signature/refund API are connected. Admin **Mark Refunded** updates Firestore records only (`refundStatus: 'refunded'`, `refundAmount`, `refundedAt`) and does **not** transfer money or generate a bank/UPI UTR.
4. **Automated Email / SMS / WhatsApp Notifications:** Requires backend triggers and third-party provider keys (Brevo/Resend free tier available for Email; SMS/WhatsApp in India require DLT + paid credits).
5. **Server-Side Rate Limiting, WAF, App Check & Scheduled Backups:** Requires backend/Firebase Console configuration.
6. **Legal Policies:** Currently set to **No legal compliance policies** per owner request; historical `/consents` records in Firestore remain preserved untouched.
7. **Cloudflare R2 Bucket Binding:** `worker/index.ts` and `wrangler.jsonc` (`name: "jashnikaevent"`) are fully wired (`EVENT_PHOTOS` → `jashnika-event-photos`). Create the `jashnika-event-photos` R2 bucket in your Cloudflare dashboard and redeploy the Worker so direct device-to-R2 uploads go live; until then, the Event Editor cleanly shows `R2 Binding Pending` and supports direct `https://` photo URLs as fallback.
8. **Live Semantic Rules Test Suite (`firebaserules:test`):** Ruleset `16bafc68-1fb2-4bc8-948e-52ff60d713c8` passed server-side compilation on release, independent `firebase-rules-auditor` review (**4/5**), `tsc --noEmit`, `bun test` (42/42 including `upgrades.test.ts` R2 tests), `vite build --base=/`, and `git diff --check`. Automated `firebaserules:test` semantic suite has not yet been re-run against this release.
