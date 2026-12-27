# JASHNIKA EVENTS Firestore Security Specification

> Updated to match the hardened active [`firestore.rules`](firestore.rules) on branch `fix/audit-bugs-and-security`.

## 1. Data Invariants

1. **Identity Integrity**: A `users/{uid}` document can only be created or read by `request.auth.uid == uid`, and `role` is permanently locked to `"member"`. No `list` or `delete` is permitted on `users`.
2. **Ownership Scoping**: Only the creator (`organizerId == request.auth.uid`) can edit, archive, delete (only when `totalSold == 0`), or read draft versions of `events/{eventId}` and manage its `tiers`.
3. **PII Isolation**:
   - `bookings/{bookingId}` carries `attendeeName` and `attendeeEmail` and is readable only by `attendeeUid == request.auth.uid` or `organizerId == request.auth.uid`.
   - `queries/{queryId}` carries customer inquiry PII (`name`, `email`, `phone`, `message`). Public `create` is allowed (`status == 'open'`), while `get`, `list`, `update`, and `delete` require `isStaff()` (verified auth token with `admin == true` or `role` in `['owner', 'admin', 'support', 'staff']`).
4. **Atomic Inventory Sync**: Booking `create`, attendee/organizer `cancel`, and organizer `confirmed`-booking `delete` MUST execute inside the same atomic transaction updating `events/{eventId}/tiers/{tierId}.soldCount` and `events/{eventId}.totalSold` with matching `lastBookingId`.
5. **Financial & Snapshot Integrity**: `unitPrice`, `subtotal`, `serviceFee` (4% rounded), `taxAmount` (18% GST rounded), `totalAmount`, `eventTitle`, `eventVenue`, `eventCity`, `eventStartAt`, and `tierName` must match the live server-stored `events/{eventId}` and `tiers/{tierId}` documents and `quantity`.
6. **Booking State Locks**:
   - `checked_in` bookings cannot be deleted (preventing attendance record loss and seat restoration).
   - Organizer may undo `checked_in` → `confirmed` (`checkedInAt == null`).
   - Once `cancelled` booking reaches `refundStatus == "refunded"`, no further updates are permitted.
7. **Temporal Integrity**: `createdAt`, `updatedAt`, `checkedInAt`, `refundedAt`, `repliedAt` (when set), and `seededAt` must equal `request.time`.
8. **Strict Key & Size Bounds**: Every write validates required/allowed keys (`hasAll` + `hasOnly`), type safety, numeric bounds, and string `.size()` ceilings (including all `highlights[0..7]` items). Document IDs match `^[a-zA-Z0-9_-]+$` and are `<= 128` chars.
9. **Verified Users**: All writes (except public `/queries` create) require `request.auth.token.email_verified == true`.
10. **Secure List Queries**: `allow list` on `events` enforces `status == 'published' || organizerId == request.auth.uid`; `allow list` on `bookings` enforces `attendeeUid == request.auth.uid || organizerId == request.auth.uid`; `allow list` on `queries` enforces `isStaff()`.

## 2. Verification Scenarios

1. **Privilege Escalation (Shadow Role)**: Creating `users/alice` with `{ role: "admin" }` → DENIED.
2. **PII Scraping (List Users)**: Querying `collection("users")` → DENIED.
3. **Cross-User Booking Read**: Alice reading `bookings/b_bob` → DENIED.
4. **Blanket Booking Query**: Unscoped `list("bookings")` → DENIED.
5. **Query Inbox PII Exposure**: Ordinary signed-in user calling `get`/`list`/`update`/`delete` on `queries` → DENIED.
6. **Organizer Impersonation**: Creating `events/ev1` with another user's `organizerId` → DENIED.
7. **Shadow Field Injection**: Updating `events/ev1` with undeclared keys → DENIED.
8. **Price / Label Tampering**: Creating `bookings/b1` with spoofed `unitPrice`, `eventTitle`, or `tierName` → DENIED.
9. **Ghost Inventory Decrement / Uncoupled Delete**: Modifying `soldCount` without matching booking write, or deleting a `confirmed` booking without restoring `events`/`tiers` → DENIED.
10. **Over-Selling / Past Event / Checked-In Delete**: Exceeding tier capacity → DENIED; deleting `checked_in` booking → DENIED; deleting event with `totalSold > 0` → DENIED.
11. **Refund State Re-Write**: Updating an already-`refunded` booking → DENIED.
12. **Highlight Item Injection**: Non-string or >140-char `highlights[1..7]` → DENIED.
