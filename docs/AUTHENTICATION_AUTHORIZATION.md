# Authentication & Authorization — JASHNIKA EVENTS

> **Historical Snapshot Notice:** This document was originally audited against baseline commit `898fc67`. Since then, PRs #1–#3 and subsequent fixes resolved several cited items (public pricing, TBA mode, hash routing, legal & partner views, payment gateway plugin in `manual_preview` mode, WebP image compression, `firebase.json` + `firestore.indexes.json`, hardened `firestore.rules` with `isStaff()` claims and `highlights[0..7]` validation, removal of `DRAFT_firestore.rules` and `ensureCuratedEventPublished`, formula-safe CSV export, PII-free `handleFirestoreError`, and removal of unused legacy packages). See [`../README.md`](../README.md) and [`../SECURITY.md`](../SECURITY.md) for current state.

## Authentication Architecture (Verified)

Authentication is handled exclusively client-side by **Firebase Authentication** using **Google Sign-In (OAuth popup)** (`src/lib/firebase.ts`, `src/contexts/AuthContext.tsx`).

### Flow
1. On mount, `AuthProvider` registers `onAuthStateChanged(auth, ...)`.
2. Clicking Sign In calls `signInWithPopup(auth, googleProvider)` with `prompt: 'select_account'`.
3. After sign-in (and on session restore), `syncUserProfile(currentUser)` reads/creates `users/{uid}` with `role: 'member'`.
4. Signing out calls `signOut(auth)`. `App.tsx` clears `myBookings`, `organizerEvents`, `organizerBookings`, `queries`, and `programAlreadySeeded` in React state.
5. `parseFriendlyError` (`src/lib/firestoreError.ts`) translates common Firebase Auth error codes (`auth/unauthorized-domain`, `auth/popup-closed-by-user`, `auth/popup-blocked`, `auth/operation-not-allowed`, `auth/network-request-failed`, etc.).

### What Does **Not** Exist
- No email/password authentication.
- No email or Indian phone OTP login (`TODO-FEAT-08`).
- No `signInWithRedirect` fallback for strict mobile/in-app browsers.
- No MFA / re-authentication for privileged actions (`TODO-SEC-03`).
- No custom session management, server-side cookies, session list, or revocation UI.
- No guest checkout or verified guest-order account linking (`TODO-FEAT-08`).

## Authorization Model (Ownership-Only — No RBAC)

The repository does **not** implement role-based access control (RBAC):
- Every user document has `role` permanently locked to `'member'` (`firestore.rules:50, 226`).
- Administrative/organizer authority is **solely creator-ownership**: `organizerId == request.auth.uid`.
- Every signed-in Google user can click **Organizer** in the header (`Header.tsx:33`), create new events, view their own events/bookings, and (due to `TODO-SEC-01`) read/modify/delete **all** customer queries.

### Verified Permission Matrix (`firestore.rules`)

| Resource / Action | Unauthenticated | Signed-In (`email_verified: false`) | Verified Member (`email_verified: true`) | Creator (`organizerId == uid`) |
| --- | --- | --- | --- | --- |
| `users/{uid}` `get` | Denied | Own doc only | Own doc only | Own doc only |
| `users` `list` | Denied | Denied | Denied | Denied |
| `users/{uid}` `create` / `update` | Denied | Denied | Own doc (`role` locked to `'member'`) | Own doc |
| `events` `get` / `list` | Published only | Published + own drafts | Published + own drafts | Published + own drafts |
| `events` `create` | Denied | Denied | **Allowed** (`organizerId == uid`) | Allowed |
| `events` `update` (details) | Denied | Denied | Denied (unless own) | Allowed |
| `events` `delete` | Denied | Denied | Denied (unless own) | Allowed (even with `totalSold > 0`) |
| `tiers` `get` / `list` | Published event only | Published or own event | Published or own event | Published or own event |
| `tiers` `create` / `update` (config) / `delete` | Denied | Denied | Denied (unless own event) | Allowed |
| `bookings` `get` / `list` | Denied | Attendee or Organizer | Attendee or Organizer | Attendee or Organizer |
| `bookings` `create` (atomic with event+tier) | Denied | Denied | Allowed (no payment required) | Allowed |
| `bookings` cancel (`requested`) | Denied | Denied | Own `confirmed` booking | Own `confirmed` booking |
| `bookings` check-in / undo / cancel+refund / delete | Denied | Denied | Denied (unless organizer) | Allowed |
| `queries` `create` | **Allowed** (no rate limit) | Allowed | Allowed | Allowed |
| `queries` `get` / `list` | Denied | **Allowed (ALL PII — `TODO-SEC-01`)** | **Allowed (ALL PII — `TODO-SEC-01`)** | Allowed |
| `queries` `update` / `delete` | Denied | Denied | **Allowed (ALL — `TODO-SEC-01`)** | Allowed |
| `meta/{docId}` `get` | Denied | Allowed | Allowed | Allowed |
| `meta/{docId}` `create` | Denied | Denied | Allowed once if absent | Allowed once |

## Critical Authorization Gaps

1. **`/queries` PII exposure & unauthorized mutations (`TODO-SEC-01`):** Any authenticated user can read all inquiry emails/phones/messages, and any verified user can reply/resolve/delete any inquiry.
2. **Preview event ownership capture (`TODO-SEC-02`):** In preview mode (`cloudEvents.length === 0`), the first verified user who books an event executes `ensureCuratedEventPublished(selectedEvent.id, user.uid)`, permanently becoming that event's `organizerId`.
3. **Missing 8-role least-privilege RBAC (`TODO-SEC-03`):** PRD Section 12 requires Owner/Super Admin, Event Manager, Content/Marketing, Finance, Support, Gate Supervisor, Scanner Operator, and Partnerships — enforced server-side with MFA for sensitive operations.
4. **Pricing visibility gate (`TODO-UI-03`):** `ProgramView.tsx` and `EventDetailView.tsx` hide ticket pricing until login (UI-only gate; public `events` & `tiers` documents remain readable via Firestore SDK without authentication!).
