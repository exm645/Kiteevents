# Database Schema — Cloud Firestore

> **Historical Snapshot Notice:** This document was originally audited against baseline commit `898fc67`. Since then, PRs #1–#3 and subsequent fixes resolved several cited items (public pricing, TBA mode, hash routing, legal & partner views, payment gateway plugin in `manual_preview` mode, WebP image compression, `firebase.json` + `firestore.indexes.json`, hardened `firestore.rules` with `isStaff()` claims and `highlights[0..7]` validation, removal of `DRAFT_firestore.rules` and `ensureCuratedEventPublished`, formula-safe CSV export, PII-free `handleFirestoreError`, and removal of unused legacy packages). See [`../README.md`](../README.md) and [`../SECURITY.md`](../SECURITY.md) for current state.

> **Database Engine:** Google Cloud Firestore (NoSQL document database) using a **named database** configured via `firestoreDatabaseId` in `firebase-applet-config.json`.
> **Canonical Rule & Schema Files:** `firestore.rules` (active rules) and `firebase-blueprint.json` (JSON schema blueprint). An older out-of-sync `DRAFT_firestore.rules` also exists in the root (`TODO-DEBT-01`).
> **Not Applicable:** There are no SQL schemas, relational migrations, or `prisma`/SQL migration files in this repository.

## Collections Overview

| Collection Path | Purpose | PII Present? | Default Read Access (`firestore.rules`) |
| --- | --- | --- | --- |
| `/users/{uid}` | Authenticated member profiles | Yes (`email`, `displayName`, `photoUrl`) | `get`: owner only (`uid == request.auth.uid`); `list`: denied |
| `/events/{eventId}` | Event listings (published, draft, archived) | No | Public if `status == 'published'`, else `organizerId == request.auth.uid` |
| `/events/{eventId}/tiers/{tierId}` | Ticket/pass tiers and atomic inventory counts | No | Mirrors parent event read rule (1 `get()` lookup) |
| `/bookings/{bookingId}` | Confirmed, checked-in, or cancelled reservations | Yes (`attendeeName`, `attendeeEmail`) | `attendeeUid == request.auth.uid` or `organizerId == request.auth.uid` |
| `/queries/{queryId}` | Customer inquiry drop-box | Yes (`name`, `email`, `phone`, `message`) | **Over-permissive:** any signed-in user (`TODO-SEC-01`) |
| `/meta/{docId}` | One-time catalog seed sentinel (`jashnika_seed_v2`) | No (`seededBy` UID) | Any signed-in user (`get`); `list`: denied |

Global default fallback in `firestore.rules`: `match /{document=**} { allow read, write: if false; }`.

## Document Schemas (Verified Against `firestore.rules` & `firebase-blueprint.json`)

### 1. `/users/{uid}`
| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `uid` | `string` | Yes | Must equal path `{uid}` and match `^[a-zA-Z0-9_-]{1,128}$` |
| `displayName` | `string` | Yes | 1–100 chars |
| `email` | `string` | Yes | 3–160 chars, email regex |
| `photoUrl` | `string` | No | ≤ 500 chars |
| `role` | `string` | Yes | Immutable, locked to `'member'` |
| `createdAt` | `timestamp` | Yes | Must equal `request.time` on create; immutable |
| `updatedAt` | `timestamp` | Yes | Must equal `request.time` on create/update |

- **Delete:** Denied (`if false`).
- **Updateable fields:** `displayName`, `photoUrl`, `updatedAt` only.

### 2. `/events/{eventId}`
| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `organizerId` | `string` | Yes | Valid ID; must equal `request.auth.uid` on create; immutable |
| `organizerName` | `string` | Yes | 1–120 chars |
| `title` | `string` | Yes | 3–120 chars |
| `subtitle` | `string` | Yes | ≤ 200 chars |
| `category` | `string` | Yes | Enum: `concert`, `gala`, `cultural`, `festival`, `wedding`, `birthday`, `farewell`, `friends` |
| `city` | `string` | Yes | 2–60 chars |
| `venue` | `string` | Yes | 2–120 chars |
| `dressCode` | `string` | Yes | ≤ 80 chars |
| `startAt` | `string` | Yes | ISO date-time string, 10–40 chars (NOT a Firestore `Timestamp`) |
| `doorsAt` | `string` | Yes | ≤ 40 chars |
| `durationLabel` | `string` | Yes | ≤ 40 chars |
| `status` | `string` | Yes | Enum: `draft`, `published`, `archived` |
| `artworkKey` | `string` | Yes | Enum of 19 keys (`symphony`, `candlelight`, `gala`, `sitar`, `opera`, `atrium`, `poster`, `kite`, `kite_terrace`, `kite_artisan`, `wedding`, `royal_mandap`, `luxury_banquet`, `birthday`, `vip_birthday`, `farewell`, `rooftop_stage`, `friends`, `sangeet`) |
| `featured` | `bool` | Yes | Boolean |
| `summary` | `string` | Yes | 10–1200 chars |
| `programNotes` | `string` | Yes | ≤ 2400 chars |
| `highlights` | `list` | Yes | Size ≤ 8. **Rule bug:** only `items[0]` is validated (`TODO-SEC-06`) |
| `minPrice` | `int` | Yes | `0..10,000,000` (whole INR — see `TODO-DB-02`) |
| `totalCapacity` | `int` | Yes | `1..100,000` |
| `totalSold` | `int` | Yes | `0..totalCapacity`; must be `0` on create |
| `lastBookingId` | `string` | Yes | Optional valid ID (`''` on create) |
| `createdAt` | `timestamp` | Yes | Must equal `request.time` on create; immutable |
| `updatedAt` | `timestamp` | Yes | Must equal `request.time` |

- **Note on `isPreview`:** Exists on TypeScript interface `EventRecord` (`src/types.ts:61`) strictly as an in-memory client flag from `buildPreviewEvents()`; it is rejected by Firestore `hasOnly` rules if sent to Cloud Firestore.
- **Delete:** Allowed for verified `organizerId` **even if `totalSold > 0`** (`TODO-BUG-05`).

### 3. `/events/{eventId}/tiers/{tierId}`
| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `eventId` | `string` | Yes | Must equal path `{eventId}` |
| `name` | `string` | Yes | 2–60 chars |
| `description` | `string` | Yes | ≤ 240 chars |
| `price` | `int` | Yes | `0..10,000,000` (whole INR) |
| `capacity` | `int` | Yes | `1..100,000` |
| `soldCount` | `int` | Yes | `0..capacity`; must be `0` on create |
| `maxPerOrder` | `int` | Yes | `1..10` |
| `sortOrder` | `int` | Yes | `0..20` |
| `lastBookingId` | `string` | Yes | Optional valid ID (`''` on create) |

- **Organizer update rule:** Cannot shrink `capacity` below `soldCount` (enforced via `isIntInRange(data.soldCount, 0, data.capacity)`).
- **Atomic coupling:** Booking create, cancel (attendee or organizer), and organizer booking delete must update both `tiers/{tierId}` and parent `events/{eventId}` with matching `lastBookingId` in the same transaction.

### 4. `/bookings/{bookingId}`
| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `bookingCode` | `string` | Yes | Length 13, matches `^(VSP\|JSK)-[A-Z0-9]{4}-[A-Z0-9]{4}$` |
| `eventId` | `string` | Yes | Valid ID; immutable |
| `eventTitle` | `string` | Yes | 1–120 chars |
| `eventVenue` | `string` | Yes | 1–120 chars |
| `eventCity` | `string` | Yes | 1–60 chars |
| `eventStartAt` | `string` | Yes | 10–40 chars |
| `organizerId` | `string` | Yes | Must match `events/{eventId}.organizerId`; immutable |
| `attendeeUid` | `string` | Yes | Must equal `request.auth.uid` on create; immutable |
| `attendeeName` | `string` | Yes | 2–100 chars |
| `attendeeEmail` | `string` | Yes | Valid email, 3–160 chars |
| `tierId` | `string` | Yes | Valid ID; immutable |
| `tierName` | `string` | Yes | 1–60 chars |
| `quantity` | `int` | Yes | `1..10` and `<= tier.maxPerOrder` |
| `unitPrice` | `int` | Yes | Must match live `tiers/{tierId}.price`; whole INR |
| `subtotal` | `int` | Yes | `quantity * unitPrice` |
| `serviceFee` | `int` | Yes | `math.round((subtotal * 4) / 100.0)` |
| `taxAmount` | `int` | Yes | `math.round(((subtotal + serviceFee) * 18) / 100.0)` |
| `totalAmount` | `int` | Yes | `subtotal + serviceFee + taxAmount` |
| `status` | `string` | Yes | Enum: `confirmed`, `checked_in`, `cancelled` (`'confirmed'` on create) |
| `refundStatus` | `string` | No | Enum: `none`, `requested`, `refunded` (`'none'` on create) |
| `refundAmount` | `int` | No | `0..150,000,000` |
| `refundedAt` | `timestamp \| null` | No | Null on create |
| `cancelledBy` | `string` | No | Enum: `''`, `attendee`, `organizer` |
| `createdAt` | `timestamp` | Yes | `request.time` on create; immutable |
| `updatedAt` | `timestamp` | Yes | `request.time` |
| `checkedInAt` | `timestamp \| null` | Yes | Null on create; `request.time` on check-in |

- **Allowed `bookings` state transitions (`firestore.rules:433-485`):**
  1. Attendee: `confirmed` → `cancelled` + `refundStatus: 'requested'` (atomic inventory decrement).
  2. Organizer: `confirmed` → `checked_in` (`checkedInAt == request.time`).
  3. Organizer: `confirmed` → `cancelled` + `refundStatus: 'refunded'` (atomic inventory decrement).
  4. Organizer: `cancelled` → `cancelled` + `refundStatus: 'refunded'` (**Note:** does not require `existing().refundStatus == 'requested'` — `TODO-BUG-06`).
  5. Organizer: `checked_in` → `confirmed` (`checkedInAt == null`).
- **Delete:** Allowed for verified `organizerId` (atomic inventory restore if status was `confirmed` or `checked_in`).

### 5. `/queries/{queryId}`
| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `name` | `string` | Yes | 2–100 chars |
| `email` | `string` | Yes | Valid email, 3–160 chars |
| `phone` | `string` | Yes | 7–20 chars |
| `eventType` | `string` | Yes | 2–60 chars |
| `message` | `string` | Yes | 10–1500 chars |
| `status` | `string` | Yes | Enum: `open`, `resolved` (`'open'` on create) |
| `replyMessage` | `string` | No | ≤ 1500 chars |
| `repliedBy` | `string` | No | ≤ 120 chars |
| `repliedAt` | `timestamp \| null` | No | Timestamp or null |
| `createdAt` | `timestamp` | Yes | `request.time` on create; immutable |
| `updatedAt` | `timestamp` | Yes | `request.time` |

- **Create:** Public (unauthenticated allowed; no rate limiting/App Check — `TODO-SEC-09`).
- **Read / List / Update / Delete:** Missing organizer/admin authorization (`TODO-SEC-01`).

### 6. `/meta/{docId}`
| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `seededBy` | `string` | Yes | Valid ID; must equal `request.auth.uid` |
| `seededAt` | `timestamp` | Yes | `request.time` |
| `version` | `int` | Yes | `1..100` (client writes `2`) |

- **Create:** Once per `{docId}` (`!exists(...)`).
- **Update / Delete:** Denied.

## Blueprint vs Rules vs Draft Drift

| Area | `firebase-blueprint.json` | `firestore.rules` (Active) | `DRAFT_firestore.rules` (Stale) |
| --- | --- | --- | --- |
| `Event.minPrice` type | `"number"` | `isIntInRange` (`int`) | `isIntInRange` (`int`) |
| `Booking.bookingCode` length | `minLength: 8, maxLength: 20` | `size() == 13` | `size() == 13`, `^VSP-` only |
| `isBookingMathValid` | Rounded 4% + 18% GST | `math.round((subtotal * 4) / 100.0)` | `math.round(subtotal * 0.04)` |
| `/queries` collection | Present | Present (over-permissive) | **Missing** |
| Refund fields & actions | Present | Present | **Missing** |
| Organizer `events` delete | N/A | Allowed even if `totalSold > 0` | Requires `totalSold == 0` |
| Organizer undo check-in | N/A | Allowed | **Missing** |

## Indexes & Deployment Gaps
- **Missing `firebase.json` & `firestore.indexes.json` (`TODO-DB-01`).**
- `fetchBookingsForEvent` (`src/lib/firestoreService.ts:173-178`) runs a compound equality query on `organizerId` + `eventId`. Ensure the corresponding Firestore composite index exists in the Firebase Console and is tracked in `firestore.indexes.json`.
- A future query by `organizerId` + `bookingCode` (for `TODO-BUG-03`) will also require a composite index.

## Gaps vs PRD v1.0 Data Model (Section 17)
Not present in the current schema: `Property`/`Edition` split, `CapacityPool`, `Hold` (10-min expiring reservations), `Customer` / `Attendee` / `Consent`, `Payment` / `WebhookEvent` / `Refund` ledger, per-admission `Ticket` (token hash), `Scan`, `Gate`, `Promo` / `Redemption`, `StaffRole`, `AuditLog`, `ContentRevision`, `Notification`, `Job`, and integer paise monetary fields (`TODO-DB-02`, `TODO-DB-03`, `TODO-DB-04`).
