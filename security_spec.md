# Vespera Firestore Security Specification (Phase 0)

## 1. Data Invariants

1. **Identity Integrity**: A `users/{uid}` document can only be created or read by `request.auth.uid == uid`, and `role` is permanently locked to `"member"`. No blanket `list` is permitted on `users`.
2. **Ownership Scoping**: Only the creator (`organizerId == request.auth.uid`) can edit, archive, delete, or read draft versions of `events/{eventId}` and manage its `tiers`.
3. **PII Isolation**: `bookings/{bookingId}` carries `attendeeName` and `attendeeEmail` and is strictly readable only by `attendeeUid == request.auth.uid` or `organizerId == request.auth.uid`.
4. **Atomic Inventory Sync**: A booking `create` or attendee `cancel` MUST execute inside the same atomic transaction that updates `events/{eventId}/tiers/{tierId}.soldCount` and `events/{eventId}.totalSold` with matching `lastBookingId`.
5. **Financial Integrity**: `unitPrice`, `subtotal`, `serviceFee` (4% rounded), `taxAmount` (18% GST rounded), and `totalAmount` must match the live server-stored `tiers/{tierId}.price` and `quantity`.
6. **Terminal State Lock**: Once a booking reaches `status == "cancelled"` or `"checked_in"`, no further updates are permitted by anyone.
7. **Temporal Integrity**: `createdAt`, `updatedAt`, and `checkedInAt` must equal `request.time`.
8. **Strict Key & Size Bounds**: Every write validates required/allowed keys (`hasAll` + `hasOnly`), type safety, numeric bounds, and string `.size()` ceilings. Document IDs match `^[a-zA-Z0-9_\-]+$` and are `<= 128` chars.
9. **Verified Users**: All writes require `request.auth.token.email_verified == true`.
10. **Secure List Queries**: `allow list` on `events` enforces `resource.data.status == 'published' || (isSignedIn() && resource.data.organizerId == request.auth.uid)`. `allow list` on `bookings` enforces `resource.data.attendeeUid == request.auth.uid || resource.data.organizerId == request.auth.uid`.

## 2. The "Dirty Dozen" Attack Payloads

1. **Privilege Escalation (Shadow Role)**: Creating `users/alice` with `{ role: "admin" }` → DENIED.
2. **PII Scraping (List Users)**: Querying `collection("users")` as a signed-in user → DENIED.
3. **Cross-User Booking Read**: Alice attempting `get("bookings/b_bob")` where `attendeeUid != alice` and `organizerId != alice` → DENIED.
4. **Blanket Booking Query**: Mallory running `list("bookings")` without scoping `where` clause → DENIED.
5. **Organizer Impersonation**: Mallory creating `events/ev1` with `organizerId: "alice"` → DENIED.
6. **Shadow Field Injection**: Updating `events/ev1` with an undeclared field `{ isVerified: true }` → DENIED.
7. **Price Tampering**: Creating `bookings/b1` with `unitPrice: 1` when `tiers/t1.price == 8500` → DENIED.
8. **Ghost Inventory Decrement**: Updating `events/ev1/tiers/t1` `soldCount` without creating a matching `bookings/{lastBookingId}` in the same transaction → DENIED.
9. **Over-Selling Bypass**: Booking `quantity: 5` when only `2` seats remain in `tiers/t1` → DENIED.
10. **Terminal State Resurrection**: Updating a `cancelled` booking back to `confirmed` → DENIED.
11. **Timestamp Forgery**: Creating a booking with client-supplied `createdAt` in the past → DENIED.
12. **ID Poisoning & Unverified Email**: Creating an event with a 200-char ID or an unverified auth token (`email_verified: false`) → DENIED.
