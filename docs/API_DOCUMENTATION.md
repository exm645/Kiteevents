# API Documentation — Service Layer Contract

> **Historical Snapshot Notice:** This document was originally audited against baseline commit `898fc67`. Since then, PRs #1–#3 and subsequent fixes resolved several cited items (public pricing, TBA mode, hash routing, legal & partner views, payment gateway plugin in `manual_preview` mode, WebP image compression, `firebase.json` + `firestore.indexes.json`, hardened `firestore.rules` with `isStaff()` claims and `highlights[0..7]` validation, removal of `DRAFT_firestore.rules` and `ensureCuratedEventPublished`, formula-safe CSV export, PII-free `handleFirestoreError`, and removal of unused legacy packages). See [`../README.md`](../README.md) and [`../SECURITY.md`](../SECURITY.md) for current state.

> **Important:** There is **no custom REST, GraphQL, or tRPC backend API** in this repository. No Express server (`server.js`), no Cloud Functions, and no `/api/v1/*` endpoints exist—even though `express` and `@google/genai` are listed in `package.json` and `metadata.json` mentions `"MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"`.
>
> All data operations run directly from the browser via the Firebase JS SDK inside [`src/lib/firestoreService.ts`](../src/lib/firestoreService.ts), protected solely by [`firestore.rules`](../firestore.rules).

## External Service Endpoints Used by the Client

| Service | Purpose | Configured In |
| --- | --- | --- |
| Firebase Authentication | Google OAuth popup sign-in/sign-out | `src/lib/firebase.ts`, `src/contexts/AuthContext.tsx` |
| Cloud Firestore (named DB) | Direct document reads, writes, queries, transactions, batches, real-time snapshot listener | `src/lib/firebase.ts`, `src/lib/firestoreService.ts` |
| Google Maps JS API + Places API (New) | Optional venue map & text search (when `VITE_GOOGLE_MAPS_API_KEY` is set) | `src/components/JaipurVenueMap.tsx` |
| Google Maps Embed iframe | Fallback map (`https://maps.google.com/maps?...&output=embed`) | `src/components/JaipurVenueMap.tsx` |
| Google Fonts | `Cormorant Garamond`, `Manrope`, `IBM Plex Mono` | `index.html`, Workbox runtime cache |
| WhatsApp / Mailto links | Client-side `wa.me` and `mailto:` deep links opened by organizer | `src/components/OrganizerConsoleView.tsx` |

## Internal Client Service Contract (`src/lib/firestoreService.ts`)

### Users
| Function | Firestore Operation | Auth / Rules Requirement | Notes |
| --- | --- | --- | --- |
| `syncUserProfile(user)` | `getDoc` + `setDoc` or `updateDoc` on `users/{uid}` | Verified owner (`uid == request.auth.uid`) | Creates baseline profile with `role: 'member'`; updates `displayName`/`photoUrl` on drift. |

### Events & Tiers
| Function | Firestore Operation | Query / Limit | Notes |
| --- | --- | --- | --- |
| `fetchPublishedEvents()` | `getDocs(events)` | `where('status', '==', 'published')`, `limit(50)` | Public read. |
| `fetchOrganizerEvents(organizerId)` | `getDocs(events)` | `where('organizerId', '==', organizerId)`, `limit(50)` | Client-sorts by `startAt` asc. |
| `fetchEventTiers(eventId)` | `getDocs(events/{eventId}/tiers)` | `limit(10)` | Client-sorts by `sortOrder` asc. |
| `subscribeEventTiers(eventId, onData, onError)` | `onSnapshot(events/{eventId}/tiers)` | `limit(10)` | Real-time tier availability listener. Returns `Unsubscribe`. |
| `updateEventStatus(eventId, status)` | `updateDoc(events/{eventId})` | Verified `organizerId` | Sets `draft \| published \| archived`. |
| `saveEventWithTiers({ organizerId, draft, existingEventId?, existingTiers? })` | `writeBatch` on `events/{eventId}` + `tiers/{tierId}` | Verified `organizerId` | Creates or updates event and up to 4 tiers; deletes removed tiers only if `soldCount === 0`. |
| `deleteUnusedEvent(eventId, tiers, relatedBookings)` | Chunked `writeBatch` (400 ops/chunk) | Verified `organizerId` | **Not atomic across chunks**; deletes bookings, tiers, and event even if `totalSold > 0` (`TODO-BUG-05`). |
| `duplicateEvent(event, tiers, organizerId)` | Calls `saveEventWithTiers` | Verified `organizerId` | Creates a `'draft'` copy with `(Copy)` suffix. |
| `checkIfProgramSeeded()` | `getDoc(meta/jashnika_seed_v2)` | Signed-in user | Returns boolean sentinel status. |
| `ensureCuratedEventPublished(eventId, organizerId)` | `getDoc` + `writeBatch` | Verified user | **Security issue (`TODO-SEC-02`):** called from attendee booking flow when preview event is booked. |
| `seedCuratedProgramOnce(organizerId)` | `getDoc` + `getDocs` + `writeBatch` | Verified user | Seeds 6 events from `CURATED_PROGRAM` + sentinel doc if not yet live. |

### Bookings & Check-In
| Function | Firestore Operation | Query / Limit / Mode | Notes |
| --- | --- | --- | --- |
| `fetchAttendeeBookings(attendeeUid)` | `getDocs(bookings)` | `where('attendeeUid', '==', attendeeUid)`, `limit(50)` | Client-sorts by `createdAt.seconds` desc. |
| `fetchOrganizerBookings(organizerId)` | `getDocs(bookings)` | `where('organizerId', '==', organizerId)`, `limit(250)` | **Gap (`TODO-BUG-03`):** cap breaks QR lookup >250 bookings. |
| `fetchBookingsForEvent(eventId, organizerId)` | `getDocs(bookings)` | `where('organizerId', '==', ...)` + `where('eventId', '==', ...)`, `limit(500)` | Requires composite index (`TODO-DB-01`). |
| `createBookingTransaction(params)` | `runTransaction` (event + tier + booking) | Verified user | Immediately writes `status: 'confirmed'` with **no payment**. Validates status, remaining stock, `maxPerOrder`, and recomputes pricing. |
| `cancelBookingTransaction(booking, cancelledBy)` | `runTransaction` (booking + event + tier) | Attendee (`'requested'`) or Organizer (`'refunded'`) | Restores `totalSold` & `soldCount` atomically. Only works when `status == 'confirmed'`. |
| `issueBookingRefund(booking)` | `updateDoc(bookings/{id})` | Verified `organizerId` | Sets `refundStatus: 'refunded'`, `refundAmount`, `refundedAt` (no payment gateway call). |
| `checkInBooking(bookingId)` | `updateDoc(bookings/{id})` | Verified `organizerId` | Sets `status: 'checked_in'`, `checkedInAt`. Rules enforce prior `status == 'confirmed'`. |
| `undoCheckInBooking(bookingId)` | `updateDoc(bookings/{id})` | Verified `organizerId` | Reverts `checked_in` → `confirmed`, nulls `checkedInAt`. |
| `deleteBookingRecord(booking)` | `runTransaction` | Verified `organizerId` | Deletes booking; restores inventory if `confirmed` or `checked_in`. |
| `bulkDeleteCancelledBookings(bookingsToDelete)` | Chunked `writeBatch` (400 ops/chunk) | Verified `organizerId` | Hard-deletes `status == 'cancelled'` records (`TODO-DB-03`). |

### Customer Queries
| Function | Firestore Operation | Query / Limit | Notes |
| --- | --- | --- | --- |
| `submitQuery(draft)` | `setDoc(queries/{queryId})` | Public create | No rate limiting or App Check (`TODO-SEC-09`). |
| `fetchQueries()` | `getDocs(queries)` | `limit(200)` | **Security issue (`TODO-SEC-01`):** readable by any signed-in user. |
| `updateQueryStatus(queryId, status)` | `updateDoc(queries/{id})` | Verified user (`TODO-SEC-01`) | Toggles `open` ↔ `resolved`. |
| `replyToQuery(queryId, replyMessage, repliedBy)` | `updateDoc(queries/{id})` | Verified user (`TODO-SEC-01`) | Saves reply text and marks `'resolved'`. Does **not** send email/WhatsApp. |
| `deleteQueryRecord(queryId)` | `deleteDoc(queries/{id})` | Verified user (`TODO-SEC-01`) | Hard-deletes query record. |
| `bulkDeleteResolvedQueries(queriesToDelete)` | Chunked `writeBatch` (400 ops/chunk) | Verified user (`TODO-SEC-01`) | Hard-deletes `status == 'resolved'` records. |

## Gap vs PRD v1.0 API Design (Section 17)

None of the proposed versioned server endpoints exist today:
- `/api/v1/events`
- `/api/v1/holds`
- `/api/v1/orders`
- `/api/v1/payments/verify`
- `/api/v1/webhooks/gateway`
- `/api/v1/tickets`
- `/api/v1/check-ins`
- `/api/v1/admin/events`
- OpenAPI schema, idempotency keys, pagination, and backend error codes (`TODO-FEAT-02`).
