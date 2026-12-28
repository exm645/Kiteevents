import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from './firebase';
import {
  applySlotCheckIn,
  applySlotUndo,
  calculatePricing,
  generateBookingCode,
  generateQueryRefCode,
  isEventEnded,
  isEventTba,
  normalizeCheckedInSlots,
  parseHighlights,
  parseISTDatetimeLocalToIso,
  slugifyId,
} from './domain';
import { handleFirestoreError, OperationType } from './firestoreError';
import { isValidEventPhotoUrl, normalizeEventPhotos } from './r2Media';
import { CURATED_PROGRAM } from './seedData';
import type {
  AccountRequestRecord,
  AccountRole,
  AuditLogRecord,
  BookingRecord,
  ConsentRecord,
  EventDraftInput,
  EventRecord,
  EventStatus,
  PaymentStatus,
  PolicyDocument,
  PolicyVersionRecord,
  QueryDraftInput,
  QueryMessageRecord,
  QueryRecord,
  QueryStatus,
  SiteConfigRecord,
  StaffPermission,
  StaffRecord,
  TicketTier,
  UserProfileRecord,
} from '../types';

const SEED_SENTINEL_ID = 'jashnika_seed_v2';

export async function syncUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Jashnika Guest').slice(0, 100);
    const photoUrl = (user.photoURL || '').slice(0, 500);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email: (user.email || '').slice(0, 160),
        photoUrl,
        role: 'member',
        accountStatus: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = snap.data();
      if (existingData.displayName !== displayName || existingData.photoUrl !== photoUrl) {
        await updateDoc(ref, {
          displayName,
          photoUrl,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchOwnProfile(uid: string): Promise<UserProfileRecord | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfileRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateOwnProfile(uid: string, updates: { displayName: string; phone?: string }): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {
    displayName: updates.displayName.trim().slice(0, 100),
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.phone === 'string') {
    payload.phone = updates.phone.trim().slice(0, 20);
  }
  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllUsers(): Promise<UserProfileRecord[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), limit(250)));
    return snap.docs
      .map((d) => d.data() as UserProfileRecord)
      .sort((a, b) => (a.displayName || '').localeCompare(b.displayName || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateUserAccountStatus(
  uid: string,
  accountStatus: 'active' | 'deactivated'
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      accountStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function disableAndRevokeUserAccount(uid: string): Promise<{ revokedStaff: boolean }> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const staffRef = doc(db, 'staff', uid);
  try {
    const staffSnap = await getDoc(staffRef);
    const batch = writeBatch(db);
    batch.update(userRef, {
      accountStatus: 'deactivated',
      updatedAt: serverTimestamp(),
    });
    const revokedStaff = staffSnap.exists();
    if (revokedStaff) {
      batch.delete(staffRef);
    }
    await batch.commit();
    return { revokedStaff };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchPublishedEvents(): Promise<EventRecord[]> {
  const path = 'events';
  try {
    const q = query(collection(db, path), where('status', '==', 'published'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<EventRecord, 'id'>), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchOrganizerEvents(organizerId: string): Promise<EventRecord[]> {
  const path = 'events';
  try {
    const q = query(collection(db, path), where('organizerId', '==', organizerId), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<EventRecord, 'id'>), id: d.id }))
      .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllEventsForAdmin(): Promise<EventRecord[]> {
  const path = 'events';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<EventRecord, 'id'>), id: d.id }))
      .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchEventTiers(eventId: string): Promise<TicketTier[]> {
  const path = `events/${eventId}/tiers`;
  try {
    const q = query(collection(db, path), limit(10));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<TicketTier, 'id'>), id: d.id }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeEventTiers(
  eventId: string,
  onData: (tiers: TicketTier[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = `events/${eventId}/tiers`;
  const q = query(collection(db, path), limit(10));
  return onSnapshot(
    q,
    (snap) => {
      const tiers = snap.docs
        .map((d) => ({ ...(d.data() as Omit<TicketTier, 'id'>), id: d.id }))
        .sort((a, b) => a.sortOrder - b.sortOrder);
      onData(tiers);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function fetchAttendeeBookings(attendeeUid: string): Promise<BookingRecord[]> {
  const path = 'bookings';
  try {
    const q = query(collection(db, path), where('attendeeUid', '==', attendeeUid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<BookingRecord, 'id'>), id: d.id }))
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchOrganizerBookings(organizerId: string): Promise<BookingRecord[]> {
  const path = 'bookings';
  try {
    const q = query(collection(db, path), where('organizerId', '==', organizerId), limit(250));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<BookingRecord, 'id'>), id: d.id }))
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllBookingsForAdmin(): Promise<BookingRecord[]> {
  const path = 'bookings';
  try {
    const snap = await getDocs(query(collection(db, path), limit(300)));
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<BookingRecord, 'id'>), id: d.id }))
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchBookingsForEvent(
  eventId: string,
  organizerId?: string | null
): Promise<BookingRecord[]> {
  const path = 'bookings';
  try {
    const constraints = [
      ...(organizerId ? [where('organizerId', '==', organizerId)] : []),
      where('eventId', '==', eventId),
      limit(500),
    ];
    const q = query(collection(db, path), ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Omit<BookingRecord, 'id'>), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchBookingByCode(
  organizerId: string | null,
  bookingCode: string,
  eventId?: string
): Promise<BookingRecord | null> {
  const path = 'bookings';
  const normalizedCode = bookingCode.trim().toUpperCase();
  if (!normalizedCode) return null;
  try {
    const constraints = [
      ...(organizerId ? [where('organizerId', '==', organizerId)] : []),
      where('bookingCode', '==', normalizedCode),
      ...(eventId ? [where('eventId', '==', eventId)] : []),
      limit(1),
    ];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { ...(d.data() as Omit<BookingRecord, 'id'>), id: d.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface BookingConsentPayload {
  policyVersions: Record<string, string>;
  acceptedAllPolicies: boolean;
  consentStatement: string;
  termsAccepted: boolean;
  bookingPolicyAccepted: boolean;
  refundPolicyAccepted: boolean;
  privacyNoticeAccepted: boolean;
  eventRulesAccepted: boolean;
  marketingOptIn: boolean;
}

export async function createBookingTransaction(params: {
  eventId: string;
  tierId: string;
  quantity: number;
  attendeeUid: string;
  attendeeName: string;
  attendeeEmail: string;
  paymentStatus?: PaymentStatus;
  paymentRef?: string;
  consent?: BookingConsentPayload;
}): Promise<BookingRecord> {
  if (!Number.isInteger(params.quantity) || params.quantity < 1 || params.quantity > 10) {
    throw new Error('Select a valid whole number of passes between 1 and 10.');
  }

  const bookingId = `bkg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const bookingCode = generateBookingCode();
  const consentId = `cns-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const acceptedAtUtc = new Date().toISOString();
  const eventRef = doc(db, 'events', params.eventId);
  const tierRef = doc(db, 'events', params.eventId, 'tiers', params.tierId);
  const bookingRef = doc(db, 'bookings', bookingId);
  const consentRef = doc(db, 'consents', consentId);

  try {
    const created = await runTransaction(db, async (tx) => {
      const eventSnap = await tx.get(eventRef);
      if (!eventSnap.exists()) {
        throw new Error('This event is no longer available.');
      }
      const eventData = eventSnap.data() as Omit<EventRecord, 'id'>;
      if (eventData.status !== 'published') {
        const statusMsg =
          eventData.status === 'postponed'
            ? 'This event has been postponed and new bookings are temporarily paused.'
            : eventData.status === 'cancelled'
              ? 'This event has been cancelled and bookings are closed.'
              : 'Reservations are only open for published events.';
        throw new Error(statusMsg);
      }
      if (isEventTba({ ...eventData, id: params.eventId })) {
        throw new Error('Date, venue, and pricing for this event are To Be Announced. Bookings are not open yet.');
      }
      if (isEventEnded(eventData)) {
        throw new Error('This event has already ended and bookings are closed.');
      }

      const tierSnap = await tx.get(tierRef);
      if (!tierSnap.exists()) {
        throw new Error('Selected pass tier could not be found.');
      }
      const tierData = tierSnap.data() as Omit<TicketTier, 'id'>;
      const remaining = tierData.capacity - tierData.soldCount;
      if (params.quantity > remaining) {
        throw new Error(
          remaining <= 0
            ? `${tierData.name} just sold out.`
            : `Only ${remaining} pass${remaining === 1 ? '' : 'es'} remain in ${tierData.name}.`
        );
      }
      if (params.quantity > tierData.maxPerOrder) {
        throw new Error(`Maximum ${tierData.maxPerOrder} passes allowed per order for ${tierData.name}.`);
      }

      const pricing = calculatePricing(tierData.price, params.quantity);
      const nextTierSold = tierData.soldCount + params.quantity;
      const nextEventSold = eventData.totalSold + params.quantity;
      if (nextEventSold > eventData.totalCapacity) {
        throw new Error('Aggregate event capacity reached.');
      }

      const normalizedEmail = params.attendeeEmail.trim().slice(0, 160);
      const hasConsent = Boolean(params.consent && params.consent.policyVersions && Object.keys(params.consent.policyVersions).length > 0);
      const effectiveConsentId = hasConsent ? consentId : '';
      const bookingPayload = {
        bookingCode,
        eventId: params.eventId,
        eventTitle: eventData.title.slice(0, 120),
        eventVenue: eventData.venue.slice(0, 120),
        eventCity: eventData.city.slice(0, 60),
        eventStartAt: eventData.startAt.slice(0, 40),
        organizerId: eventData.organizerId,
        attendeeUid: params.attendeeUid,
        attendeeName: params.attendeeName.trim().slice(0, 100),
        attendeeEmail: normalizedEmail,
        tierId: params.tierId,
        tierName: tierData.name.slice(0, 60),
        quantity: params.quantity,
        unitPrice: pricing.unitPrice,
        subtotal: pricing.subtotal,
        serviceFee: pricing.serviceFee,
        taxAmount: pricing.taxAmount,
        totalAmount: pricing.totalAmount,
        paymentStatus: params.paymentStatus ?? ('preview' as PaymentStatus),
        paymentRef: (params.paymentRef ?? '').slice(0, 80),
        consentId: effectiveConsentId,
        status: 'confirmed' as const,
        refundStatus: 'none' as const,
        refundAmount: 0,
        refundedAt: null,
        cancelledBy: '' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        checkedInAt: null,
      };

      tx.set(bookingRef, bookingPayload);
      if (hasConsent) {
        tx.set(consentRef, {
          uid: params.attendeeUid,
          email: normalizedEmail,
          bookingId,
          bookingCode,
          eventId: params.eventId,
          eventTitle: eventData.title.slice(0, 120),
          policyVersions: params.consent!.policyVersions,
          consentStatus: 'accepted',
          acceptedAllPolicies: true,
          consentStatement: params.consent!.consentStatement.slice(0, 600),
          termsAccepted: true,
          bookingPolicyAccepted: true,
          refundPolicyAccepted: true,
          privacyNoticeAccepted: true,
          eventRulesAccepted: true,
          marketingOptIn: Boolean(params.consent!.marketingOptIn),
          acceptedAt: serverTimestamp(),
          acceptedAtUtc,
          userAgent: (typeof navigator !== 'undefined' ? navigator.userAgent : 'web').slice(0, 300),
        });
      }
      tx.update(tierRef, {
        soldCount: nextTierSold,
        lastBookingId: bookingId,
      });
      tx.update(eventRef, {
        totalSold: nextEventSold,
        lastBookingId: bookingId,
        updatedAt: serverTimestamp(),
      });

      return {
        ...bookingPayload,
        id: bookingId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    });

    return created;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('sold out') ||
        error.message.includes('remain') ||
        error.message.includes('available') ||
        error.message.includes('could not be found') ||
        error.message.includes('capacity reached') ||
        error.message.includes('To Be Announced') ||
        error.message.includes('postponed') ||
        error.message.includes('cancelled') ||
        error.message.includes('mandatory policy consent') ||
        error.message.includes('Maximum') ||
        error.message.includes('already ended') ||
        error.message.includes('only open for published'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `bookings/${bookingId}`);
  }
}

export async function cancelBookingTransaction(
  booking: BookingRecord,
  cancelledBy: 'attendee' | 'organizer' = 'attendee',
  refundNote?: string
): Promise<void> {
  const bookingRef = doc(db, 'bookings', booking.id);
  const eventRef = doc(db, 'events', booking.eventId);
  const tierRef = doc(db, 'events', booking.eventId, 'tiers', booking.tierId);
  const cleanNote = typeof refundNote === 'string' ? refundNote.trim().slice(0, 300) : '';

  try {
    await runTransaction(db, async (tx) => {
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists()) throw new Error('Booking not found.');
      const currentBooking = bookingSnap.data() as BookingRecord;
      if (currentBooking.status !== 'confirmed') {
        throw new Error('Only confirmed upcoming reservations can be cancelled.');
      }
      if (cancelledBy === 'attendee' && normalizeCheckedInSlots(currentBooking).length > 0) {
        throw new Error('One or more passes on this booking are already checked in. Please contact support for assistance.');
      }

      const eventSnap = await tx.get(eventRef);
      const tierSnap = await tx.get(tierRef);
      if (!eventSnap.exists() || !tierSnap.exists()) {
        throw new Error('Associated event record could not be found.');
      }

      const eventData = eventSnap.data() as EventRecord;
      const tierData = tierSnap.data() as TicketTier;
      if (eventData.totalSold < currentBooking.quantity || tierData.soldCount < currentBooking.quantity) {
        throw new Error(
          `Cannot cancel automatically: event sold (${eventData.totalSold}) or tier sold (${tierData.soldCount}) is lower than booking quantity (${currentBooking.quantity}).`
        );
      }
      const nextEventSold = eventData.totalSold - currentBooking.quantity;
      const nextTierSold = tierData.soldCount - currentBooking.quantity;

      if (cancelledBy === 'organizer') {
        const updateData: Record<string, unknown> = {
          status: 'cancelled',
          refundStatus: 'refunded',
          refundAmount: currentBooking.totalAmount,
          refundedAt: serverTimestamp(),
          cancelledBy: 'organizer',
          updatedAt: serverTimestamp(),
        };
        if (cleanNote) {
          updateData.refundNote = cleanNote;
        }
        tx.update(bookingRef, updateData);
      } else {
        tx.update(bookingRef, {
          status: 'cancelled',
          refundStatus: 'requested',
          refundAmount: currentBooking.totalAmount,
          cancelledBy: 'attendee',
          updatedAt: serverTimestamp(),
        });
      }
      tx.update(tierRef, {
        soldCount: nextTierSold,
        lastBookingId: booking.id,
      });
      tx.update(eventRef, {
        totalSold: nextEventSold,
        lastBookingId: booking.id,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Booking not found') ||
        error.message.includes('Only confirmed') ||
        error.message.includes('Associated event') ||
        error.message.includes('Cannot cancel automatically') ||
        error.message.includes('already checked in'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
  }
}

export async function issueBookingRefund(booking: BookingRecord, refundNote?: string): Promise<void> {
  const path = `bookings/${booking.id}`;
  const cleanNote = typeof refundNote === 'string' ? refundNote.trim().slice(0, 300) : '';
  const payload: Record<string, unknown> = {
    refundStatus: 'refunded',
    refundAmount: booking.totalAmount,
    refundedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanNote) {
    payload.refundNote = cleanNote;
  }
  try {
    await updateDoc(doc(db, 'bookings', booking.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateBookingNote(bookingId: string, note: string): Promise<void> {
  const path = `bookings/${bookingId}`;
  const cleanNote = note.trim().slice(0, 300);
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      refundNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function checkInBooking(bookingId: string): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      status: 'checked_in',
      checkedInAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function undoCheckInBooking(bookingId: string): Promise<void> {
  const path = `bookings/${bookingId}`;
  const bookingRef = doc(db, 'bookings', bookingId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) throw new Error('Booking not found.');
      const data = snap.data() as BookingRecord;
      const updatePayload: Record<string, unknown> = {
        status: 'confirmed',
        checkedInAt: null,
        updatedAt: serverTimestamp(),
      };
      // Only touch checkedInSlots when present so legacy rules stay compatible
      if (Array.isArray(data.checkedInSlots) && data.checkedInSlots.length > 0) {
        updatePayload.checkedInSlots = [];
      }
      tx.update(bookingRef, updatePayload);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function checkInBookingSlot(
  bookingId: string,
  slot: string
): Promise<{ checkedInSlots: string[]; status: BookingRecord['status'] }> {
  const path = `bookings/${bookingId}`;
  const bookingRef = doc(db, 'bookings', bookingId);
  const normalizedSlot = slot.trim().toUpperCase();
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) {
        throw new Error('Booking record could not be found.');
      }
      const current = snap.data() as BookingRecord;
      const result = applySlotCheckIn(current, normalizedSlot);
      if (!result.ok) {
        if (result.reason === 'already_checked_in') {
          throw new Error(`Pass ${normalizedSlot} is already checked in.`);
        }
        if (result.reason === 'cancelled') {
          throw new Error('This booking has been cancelled and cannot be checked in.');
        }
        throw new Error(`Pass slot ${normalizedSlot} is invalid for this booking (${current.quantity} pass${current.quantity > 1 ? 'es' : ''}).`);
      }

      const payload: Record<string, unknown> = {
        checkedInSlots: result.nextSlots,
        updatedAt: serverTimestamp(),
      };
      if (result.nextStatus === 'checked_in') {
        payload.status = 'checked_in';
        payload.checkedInAt = serverTimestamp();
      }
      tx.update(bookingRef, payload);
      return { checkedInSlots: result.nextSlots, status: result.nextStatus };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('already checked in') ||
        error.message.includes('cancelled') ||
        error.message.includes('invalid for this booking') ||
        error.message.includes('could not be found'))
    ) {
      throw error;
    }
    const raw = error instanceof Error ? error.message : String(error);
    if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
      throw new Error(
        `Per-ticket check-in was rejected by Firestore Security Rules (${raw}). Confirm your account has Admin or QR check-in permission.`
      );
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function undoCheckInBookingSlot(
  bookingId: string,
  slot: string
): Promise<{ checkedInSlots: string[]; status: BookingRecord['status'] }> {
  const path = `bookings/${bookingId}`;
  const bookingRef = doc(db, 'bookings', bookingId);
  const normalizedSlot = slot.trim().toUpperCase();
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) {
        throw new Error('Booking record could not be found.');
      }
      const current = snap.data() as BookingRecord;
      const result = applySlotUndo(current, normalizedSlot);
      if (!result.ok) {
        if (result.reason === 'not_checked_in') {
          throw new Error(`Pass ${normalizedSlot} is not checked in yet.`);
        }
        if (result.reason === 'cancelled') {
          throw new Error('Cancelled bookings cannot be modified.');
        }
        throw new Error(`Pass slot ${normalizedSlot} is invalid for this booking.`);
      }

      tx.update(bookingRef, {
        checkedInSlots: result.nextSlots,
        status: 'confirmed',
        checkedInAt: null,
        updatedAt: serverTimestamp(),
      });
      return { checkedInSlots: result.nextSlots, status: 'confirmed' };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('not checked in') ||
        error.message.includes('Cancelled') ||
        error.message.includes('invalid for this booking') ||
        error.message.includes('could not be found'))
    ) {
      throw error;
    }
    const raw = error instanceof Error ? error.message : String(error);
    if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
      throw new Error(
        `Per-ticket slot undo was rejected by Firestore Security Rules (${raw}). Confirm your account has Admin or QR check-in permission.`
      );
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBookingRecord(booking: BookingRecord): Promise<void> {
  const bookingRef = doc(db, 'bookings', booking.id);
  const eventRef = doc(db, 'events', booking.eventId);
  const tierRef = doc(db, 'events', booking.eventId, 'tiers', booking.tierId);
  try {
    await runTransaction(db, async (tx) => {
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists()) return;
      const current = bookingSnap.data() as BookingRecord;
      if (current.status === 'checked_in') {
        throw new Error('Checked-in bookings cannot be deleted. Undo check-in first if you need to adjust this record.');
      }
      if (current.status === 'confirmed' && normalizeCheckedInSlots(current).length > 0) {
        throw new Error('This booking has checked-in pass(es). Undo individual check-ins first before deleting.');
      }
      if (current.status === 'confirmed') {
        const eventSnap = await tx.get(eventRef);
        const tierSnap = await tx.get(tierRef);
        if (!eventSnap.exists() || !tierSnap.exists()) {
          throw new Error('Associated event or tier record is missing; cannot safely restore inventory.');
        }
        const eventData = eventSnap.data() as EventRecord;
        const tierData = tierSnap.data() as TicketTier;
        if (eventData.totalSold < current.quantity || tierData.soldCount < current.quantity) {
          throw new Error('Inventory count mismatch; cancel or reconcile this booking before deleting.');
        }
        tx.update(eventRef, {
          totalSold: eventData.totalSold - current.quantity,
          lastBookingId: booking.id,
          updatedAt: serverTimestamp(),
        });
        tx.update(tierRef, {
          soldCount: tierData.soldCount - current.quantity,
          lastBookingId: booking.id,
        });
      }
      tx.delete(bookingRef);
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Checked-in bookings') ||
        error.message.includes('checked-in pass(es)') ||
        error.message.includes('cannot safely restore') ||
        error.message.includes('Inventory count mismatch'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.DELETE, `bookings/${booking.id}`);
  }
}

export async function bulkDeleteCancelledBookings(bookingsToDelete: BookingRecord[]): Promise<number> {
  const cancelledOnly = bookingsToDelete.filter((b) => b.status === 'cancelled');
  if (cancelledOnly.length === 0) return 0;
  try {
    const chunkSize = 400;
    for (let i = 0; i < cancelledOnly.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const b of cancelledOnly.slice(i, i + chunkSize)) {
        batch.delete(doc(db, 'bookings', b.id));
      }
      await batch.commit();
    }
    return cancelledOnly.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'bookings');
  }
}

export async function submitQuery(
  draft: QueryDraftInput,
  submitterUid?: string
): Promise<{ id: string; refCode: string }> {
  const queryId = `qry-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const refCode = generateQueryRefCode();
  const path = `queries/${queryId}`;
  const payload: Record<string, unknown> = {
    refCode,
    name: draft.name.trim().slice(0, 100),
    email: draft.email.trim().slice(0, 160),
    phone: draft.phone.trim().slice(0, 20),
    eventType: draft.eventType.trim().slice(0, 60),
    subject: (draft.subject || draft.eventType).trim().slice(0, 120),
    message: draft.message.trim().slice(0, 1500),
    status: 'open',
    escalated: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (submitterUid) {
    payload.submitterUid = submitterUid;
  }
  try {
    await setDoc(doc(db, 'queries', queryId), payload);
    return { id: queryId, refCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchQueries(): Promise<QueryRecord[]> {
  const path = 'queries';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<QueryRecord, 'id'>), id: d.id }))
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCustomerQueries(submitterUid: string): Promise<QueryRecord[]> {
  const path = 'queries';
  try {
    const q = query(collection(db, path), where('submitterUid', '==', submitterUid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<QueryRecord, 'id'>), id: d.id }))
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateQueryStatus(queryId: string, status: QueryStatus): Promise<void> {
  const path = `queries/${queryId}`;
  try {
    await updateDoc(doc(db, 'queries', queryId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function assignQueryToStaff(
  queryId: string,
  assignedToUid: string,
  assignedToName: string
): Promise<void> {
  const path = `queries/${queryId}`;
  try {
    await updateDoc(doc(db, 'queries', queryId), {
      assignedToUid: assignedToUid.trim(),
      assignedToName: assignedToName.trim().slice(0, 100),
      status: assignedToUid ? 'in_progress' : 'open',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleQueryEscalation(queryId: string, escalated: boolean): Promise<void> {
  const path = `queries/${queryId}`;
  try {
    await updateDoc(doc(db, 'queries', queryId), {
      escalated,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function replyToQuery(
  queryId: string,
  replyMessage: string,
  repliedBy: string,
  nextStatus: QueryStatus = 'resolved'
): Promise<void> {
  const path = `queries/${queryId}`;
  try {
    await updateDoc(doc(db, 'queries', queryId), {
      replyMessage: replyMessage.trim().slice(0, 1500),
      repliedBy: repliedBy.trim().slice(0, 120),
      repliedAt: serverTimestamp(),
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchQueryMessages(queryId: string): Promise<QueryMessageRecord[]> {
  const path = `queries/${queryId}/messages`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<QueryMessageRecord, 'id'>), id: d.id }))
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        return ta - tb;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addQueryMessage(params: {
  queryId: string;
  senderUid: string;
  senderName: string;
  senderRole: AccountRole;
  body: string;
  nextStatus?: QueryStatus;
}): Promise<string> {
  const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `queries/${params.queryId}/messages/${msgId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'queries', params.queryId, 'messages', msgId), {
      queryId: params.queryId,
      senderUid: params.senderUid,
      senderName: params.senderName.trim().slice(0, 100),
      senderRole: params.senderRole,
      body: params.body.trim().slice(0, 1500),
      createdAt: serverTimestamp(),
    });
    if (params.nextStatus) {
      batch.update(doc(db, 'queries', params.queryId), {
        status: params.nextStatus,
        ...(params.senderRole !== 'customer'
          ? {
              replyMessage: params.body.trim().slice(0, 1500),
              repliedBy: params.senderName.trim().slice(0, 120),
              repliedAt: serverTimestamp(),
            }
          : {}),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return msgId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteQueryRecord(queryId: string): Promise<void> {
  const path = `queries/${queryId}`;
  try {
    await deleteDoc(doc(db, 'queries', queryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function bulkDeleteResolvedQueries(queriesToDelete: QueryRecord[]): Promise<number> {
  const resolvedOnly = queriesToDelete.filter((q) => q.status === 'resolved' || q.status === 'closed');
  if (resolvedOnly.length === 0) return 0;
  try {
    const chunkSize = 400;
    for (let i = 0; i < resolvedOnly.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const q of resolvedOnly.slice(i, i + chunkSize)) {
        batch.delete(doc(db, 'queries', q.id));
      }
      await batch.commit();
    }
    return resolvedOnly.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'queries');
  }
}

export async function updateEventStatus(
  eventId: string,
  status: EventStatus,
  statusNote?: string
): Promise<void> {
  const path = `events/${eventId}`;
  const payload: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (typeof statusNote === 'string') {
    payload.statusNote = statusNote.trim().slice(0, 300);
  }
  try {
    await updateDoc(doc(db, 'events', eventId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveEventWithTiers(params: {
  organizerId: string;
  draft: EventDraftInput;
  existingEventId?: string;
  existingTiers?: TicketTier[];
}): Promise<string> {
  const { organizerId, draft, existingEventId, existingTiers = [] } = params;
  const eventId = existingEventId || `${slugifyId(draft.title)}-${Date.now().toString(36)}`;
  const eventRef = doc(db, 'events', eventId);

  const isoStart = parseISTDatetimeLocalToIso(draft.startAt);
  if (!isoStart) {
    throw new Error('Choose a valid event date and time.');
  }

  const highlights = parseHighlights(draft.highlightsText);
  const normalizedGallery = normalizeEventPhotos(draft.galleryImages);
  const rawCover = (draft.coverImageUrl || '').trim();
  const coverImageUrl =
    normalizedGallery[0]?.url ||
    (rawCover && isValidEventPhotoUrl(rawCover) ? rawCover.slice(0, 500) : '');

  const baseCommonFields = {
    organizerName: draft.organizerName.trim().slice(0, 120),
    title: draft.title.trim().slice(0, 120),
    subtitle: draft.subtitle.trim().slice(0, 200),
    category: draft.category,
    city: draft.city.trim().slice(0, 60),
    venue: draft.venue.trim().slice(0, 120),
    dressCode: draft.dressCode.trim().slice(0, 80),
    startAt: isoStart,
    doorsAt: draft.doorsAt.trim().slice(0, 40),
    durationLabel: draft.durationLabel.trim().slice(0, 40),
    status: draft.status,
    artworkKey: draft.artworkKey,
    coverImageUrl,
    galleryImages: normalizedGallery,
    featured: draft.featured,
    summary: draft.summary.trim().slice(0, 1200),
    programNotes: draft.programNotes.trim().slice(0, 2400),
    highlights,
    updatedAt: serverTimestamp(),
  };

  try {
    if (!existingEventId) {
      const batch = writeBatch(db);
      const normalizedTiers = draft.tiers.map((tier, idx) => ({
        id: tier.id || `tier-${idx + 1}-${Date.now().toString(36)}`,
        name: tier.name.trim().slice(0, 60),
        description: tier.description.trim().slice(0, 240),
        price: Math.max(0, Math.round(Number(tier.price))),
        capacity: Math.max(1, Math.round(Number(tier.capacity))),
        maxPerOrder: Math.min(10, Math.max(1, Math.round(Number(tier.maxPerOrder)))),
        sortOrder: idx,
      }));
      const minPrice = Math.min(...normalizedTiers.map((t) => t.price));
      const totalCapacity = normalizedTiers.reduce((sum, t) => sum + t.capacity, 0);
      batch.set(eventRef, {
        ...baseCommonFields,
        minPrice,
        totalCapacity,
        organizerId,
        totalSold: 0,
        lastBookingId: '',
        createdAt: serverTimestamp(),
      });
      for (const tier of normalizedTiers) {
        const tierRef = doc(db, 'events', eventId, 'tiers', tier.id);
        batch.set(tierRef, {
          eventId,
          name: tier.name,
          description: tier.description,
          price: tier.price,
          capacity: tier.capacity,
          soldCount: 0,
          maxPerOrder: tier.maxPerOrder,
          sortOrder: tier.sortOrder,
          lastBookingId: '',
        });
      }
      await batch.commit();
      return eventId;
    }

    await runTransaction(db, async (tx) => {
      const eventSnap = await tx.get(eventRef);
      if (!eventSnap.exists()) {
        throw new Error('This event no longer exists.');
      }
      const existingTierSnaps = await Promise.all(
        existingTiers.map((t) => tx.get(doc(db, 'events', eventId, 'tiers', t.id)))
      );
      const liveTierMap = new Map<string, TicketTier>();
      existingTierSnaps.forEach((snap) => {
        if (snap.exists()) {
          liveTierMap.set(snap.id, { ...(snap.data() as Omit<TicketTier, 'id'>), id: snap.id });
        }
      });

      const normalizedTiers = draft.tiers.map((tier, idx) => {
        const resolvedId = tier.id || `tier-${idx + 1}-${Date.now().toString(36)}`;
        const liveSold = liveTierMap.get(resolvedId)?.soldCount ?? 0;
        const rawCap = Math.round(Number(tier.capacity));
        if (rawCap < liveSold) {
          throw new Error(`Tier "${tier.name.trim() || idx + 1}" capacity cannot be less than ${liveSold} already sold.`);
        }
        return {
          id: resolvedId,
          name: tier.name.trim().slice(0, 60),
          description: tier.description.trim().slice(0, 240),
          price: Math.max(0, Math.round(Number(tier.price))),
          capacity: Math.max(Math.max(1, liveSold), rawCap),
          maxPerOrder: Math.min(10, Math.max(1, Math.round(Number(tier.maxPerOrder)))),
          sortOrder: idx,
          soldCount: liveSold,
        };
      });

      const keepIdSet = new Set(normalizedTiers.map((t) => t.id));
      let retainedSoldCapacity = 0;
      for (const oldTier of liveTierMap.values()) {
        if (!keepIdSet.has(oldTier.id) && oldTier.soldCount > 0) {
          retainedSoldCapacity += oldTier.capacity;
        }
      }
      const minPrice = Math.min(...normalizedTiers.map((t) => t.price));
      const totalCapacity =
        normalizedTiers.reduce((sum, t) => sum + t.capacity, 0) + retainedSoldCapacity;

      tx.update(eventRef, {
        ...baseCommonFields,
        minPrice,
        totalCapacity,
      });

      for (const oldTier of liveTierMap.values()) {
        if (!keepIdSet.has(oldTier.id) && oldTier.soldCount === 0) {
          tx.delete(doc(db, 'events', eventId, 'tiers', oldTier.id));
        }
      }
      for (const tier of normalizedTiers) {
        const tierRef = doc(db, 'events', eventId, 'tiers', tier.id);
        if (liveTierMap.has(tier.id)) {
          tx.update(tierRef, {
            name: tier.name,
            description: tier.description,
            price: tier.price,
            capacity: tier.capacity,
            maxPerOrder: tier.maxPerOrder,
            sortOrder: tier.sortOrder,
          });
        } else {
          tx.set(tierRef, {
            eventId,
            name: tier.name,
            description: tier.description,
            price: tier.price,
            capacity: tier.capacity,
            soldCount: 0,
            maxPerOrder: tier.maxPerOrder,
            sortOrder: tier.sortOrder,
            lastBookingId: '',
          });
        }
      }
    });
    return eventId;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('capacity cannot be less') || error.message.includes('no longer exists') || error.message.includes('valid event date'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `events/${eventId}`);
  }
}

export async function deleteUnusedEvent(
  eventId: string,
  tiers: TicketTier[],
  relatedBookings: BookingRecord[] = []
): Promise<void> {
  const path = `events/${eventId}`;
  const activeCount = relatedBookings.filter((b) => b.status !== 'cancelled').length;
  const tierSoldCount = tiers.reduce((sum, t) => sum + t.soldCount, 0);
  if (activeCount > 0 || tierSoldCount > 0) {
    throw new Error(
      'Cannot delete an event with active or checked-in bookings. Archive this event instead to preserve order history.'
    );
  }
  try {
    const evSnap = await getDoc(doc(db, 'events', eventId));
    if (evSnap.exists() && Number(evSnap.data().totalSold ?? 0) > 0) {
      throw new Error(
        `Cannot delete this event because its sold counter is ${evSnap.data().totalSold}. Cancel/reconcile active bookings or archive the event instead.`
      );
    }
    // Firestore batch limit is 500 ops; delete event + tiers + cancelled bookings atomically when within limit
    const ops: { ref: ReturnType<typeof doc> }[] = [];
    for (const b of relatedBookings) {
      ops.push({ ref: doc(db, 'bookings', b.id) });
    }
    for (const tier of tiers) {
      ops.push({ ref: doc(db, 'events', eventId, 'tiers', tier.id) });
    }
    ops.push({ ref: doc(db, 'events', eventId) });

    if (ops.length <= 450) {
      const batch = writeBatch(db);
      for (const item of ops) {
        batch.delete(item.ref);
      }
      await batch.commit();
      return;
    }

    // For >450 cancelled records, delete cancelled bookings first and event + tiers atomically last
    const eventTierOps = ops.slice(relatedBookings.length);
    const chunkSize = 400;
    for (let i = 0; i < relatedBookings.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const b of relatedBookings.slice(i, i + chunkSize)) {
        batch.delete(doc(db, 'bookings', b.id));
      }
      await batch.commit();
    }
    const finalBatch = writeBatch(db);
    for (const item of eventTierOps) {
      finalBatch.delete(item.ref);
    }
    await finalBatch.commit();
  } catch (error) {
    if (error instanceof Error && error.message.includes('Cannot delete this event')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function duplicateEvent(
  event: EventRecord,
  tiers: TicketTier[],
  organizerId: string
): Promise<string> {
  const copyTitle = `${event.title.slice(0, 110)} (Copy)`;
  return saveEventWithTiers({
    organizerId,
    draft: {
      title: copyTitle,
      subtitle: event.subtitle,
      organizerName: event.organizerName,
      category: event.category,
      city: event.city,
      venue: event.venue,
      dressCode: event.dressCode,
      startAt: event.startAt,
      doorsAt: event.doorsAt,
      durationLabel: event.durationLabel,
      status: 'draft',
      artworkKey: event.artworkKey,
      coverImageUrl: event.coverImageUrl || '',
      galleryImages: (event.galleryImages ?? []).map((p) => (p.caption ? { url: p.url, caption: p.caption } : { url: p.url })),
      featured: false,
      summary: event.summary,
      programNotes: event.programNotes,
      highlightsText: Array.isArray(event.highlights) ? event.highlights.join('\n') : '',
      tiers:
        tiers.length > 0
          ? tiers.map((t) => ({
              name: t.name,
              description: t.description,
              price: String(t.price),
              capacity: String(Math.max(1, t.capacity)),
              maxPerOrder: String(Math.min(10, Math.max(1, t.maxPerOrder))),
            }))
          : [
              {
                name: 'General Entry Pass',
                description: 'Standard event admission.',
                price: String(Math.max(0, event.minPrice || 500)),
                capacity: String(Math.max(1, event.totalCapacity || 100)),
                maxPerOrder: '10',
              },
            ],
    },
  });
}

export async function checkIfProgramSeeded(): Promise<boolean> {
  const path = `meta/${SEED_SENTINEL_ID}`;
  try {
    const snap = await getDoc(doc(db, 'meta', SEED_SENTINEL_ID));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureCuratedEventPublished(
  eventId: string,
  organizerId: string
): Promise<boolean> {
  const curated = CURATED_PROGRAM.find((item) => item.id === eventId);
  if (!curated) return false;
  const eventRef = doc(db, 'events', curated.id);
  try {
    const existing = await getDoc(eventRef);
    if (existing.exists()) {
      return false;
    }
    const batch = writeBatch(db);
    batch.set(eventRef, {
      ...curated.event,
      organizerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    curated.tiers.forEach((tier, idx) => {
      const tierRef = doc(db, 'events', curated.id, 'tiers', `${curated.id}-tier-${idx}`);
      batch.set(tierRef, {
        ...tier,
        eventId: curated.id,
        soldCount: 0,
        lastBookingId: '',
      });
    });
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `events/${eventId}`);
  }
}

export async function seedCuratedProgramOnce(
  organizerId: string
): Promise<{ seeded: boolean; alreadySeeded: boolean; allDraftOrArchived?: boolean }> {
  const metaRef = doc(db, 'meta', SEED_SENTINEL_ID);
  try {
    const [existingMeta, publishedSnap] = await Promise.all([
      getDoc(metaRef),
      getDocs(query(collection(db, 'events'), where('status', '==', 'published'), limit(5))),
    ]);

    // If sentinel exists AND published events are already live, do not duplicate
    if (existingMeta.exists() && !publishedSnap.empty) {
      return { seeded: false, alreadySeeded: true, allDraftOrArchived: false };
    }

    const batch = writeBatch(db);
    if (!existingMeta.exists()) {
      batch.set(metaRef, {
        seededBy: organizerId,
        seededAt: serverTimestamp(),
        version: 2,
      });
    }

    let createdCount = 0;
    for (const item of CURATED_PROGRAM) {
      const eventRef = doc(db, 'events', item.id);
      const snap = await getDoc(eventRef);
      if (snap.exists()) continue;
      batch.set(eventRef, {
        ...item.event,
        organizerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      item.tiers.forEach((tier, idx) => {
        const tierRef = doc(db, 'events', item.id, 'tiers', `${item.id}-tier-${idx}`);
        batch.set(tierRef, {
          ...tier,
          eventId: item.id,
          soldCount: 0,
          lastBookingId: '',
        });
      });
      createdCount += 1;
    }

    if (createdCount === 0 && existingMeta.exists()) {
      return { seeded: false, alreadySeeded: true, allDraftOrArchived: publishedSnap.empty };
    }

    await batch.commit();
    return { seeded: createdCount > 0, alreadySeeded: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `meta/${SEED_SENTINEL_ID}`);
  }
}

// ---------- Staff Permission Management (/staff/{uid}) ----------
export async function fetchStaffRecord(uid: string): Promise<StaffRecord | null> {
  const path = `staff/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'staff', uid));
    if (!snap.exists()) return null;
    return { ...(snap.data() as Omit<StaffRecord, 'uid'>), uid: snap.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllStaff(): Promise<StaffRecord[]> {
  const path = 'staff';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<StaffRecord, 'uid'>), uid: d.id }))
      .sort((a, b) => (a.displayName || '').localeCompare(b.displayName || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertStaffRecord(params: {
  uid: string;
  email: string;
  displayName: string;
  title: string;
  active: boolean;
  permissions: StaffPermission[];
  assignedBy: string;
  assignedByEmail: string;
}): Promise<void> {
  const path = `staff/${params.uid}`;
  const ref = doc(db, 'staff', params.uid);
  try {
    const snap = await getDoc(ref);
    await setDoc(ref, {
      uid: params.uid,
      email: snap.exists() ? (snap.data().email ?? params.email.trim().slice(0, 160)) : params.email.trim().slice(0, 160),
      displayName: params.displayName.trim().slice(0, 100),
      title: params.title.trim().slice(0, 80) || 'Event Staff',
      active: params.active,
      permissions: params.permissions,
      assignedBy: snap.exists() ? (snap.data().assignedBy ?? params.assignedBy) : params.assignedBy,
      assignedByEmail: snap.exists()
        ? (snap.data().assignedByEmail ?? params.assignedByEmail.trim().slice(0, 160))
        : params.assignedByEmail.trim().slice(0, 160),
      createdAt: snap.exists() ? (snap.data().createdAt ?? serverTimestamp()) : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStaffRecord(uid: string): Promise<void> {
  const path = `staff/${uid}`;
  try {
    await deleteDoc(doc(db, 'staff', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Immutable Consent Records (/consents/{consentId}) ----------
export async function fetchAllConsents(): Promise<ConsentRecord[]> {
  const path = 'consents';
  try {
    const snap = await getDocs(query(collection(db, path), limit(250)));
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<ConsentRecord, 'id'>), id: d.id }))
      .sort((a, b) => {
        const ta = (a.acceptedAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        const tb = (b.acceptedAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------- Immutable Audit Logs (/auditLogs/{logId}) ----------
export async function writeAuditLog(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: AccountRole;
  action: string;
  entityType: AuditLogRecord['entityType'];
  entityId: string;
  summary: string;
  details?: string;
}): Promise<void> {
  const logId = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `auditLogs/${logId}`;
  try {
    await setDoc(doc(db, 'auditLogs', logId), {
      actorUid: params.actorUid,
      actorEmail: params.actorEmail.trim().slice(0, 160),
      actorRole: params.actorRole,
      action: params.action.trim().slice(0, 80),
      entityType: params.entityType,
      entityId: params.entityId.trim().slice(0, 128),
      summary: params.summary.trim().slice(0, 280),
      details: (params.details ?? '').trim().slice(0, 800),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log write deferred:', err);
  }
}

export async function fetchAuditLogs(): Promise<AuditLogRecord[]> {
  const path = 'auditLogs';
  try {
    const snap = await getDocs(query(collection(db, path), limit(250)));
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<AuditLogRecord, 'id'>), id: d.id }))
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------- Policies & Version History (/policies/{slug}, /policyVersions/{id}) ----------
export async function fetchPoliciesOverrides(): Promise<Record<string, Partial<PolicyDocument>>> {
  const path = 'policies';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    const result: Record<string, Partial<PolicyDocument>> = {};
    snap.docs.forEach((d) => {
      result[d.id] = d.data() as Partial<PolicyDocument>;
    });
    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function savePolicyWithVersion(params: {
  policy: PolicyDocument;
  updatedByUid: string;
  updatedByEmail: string;
}): Promise<string> {
  const { policy, updatedByUid, updatedByEmail } = params;
  const versionId = `${policy.slug}-v${policy.version.replace(/[^a-zA-Z0-9]/g, '_')}-${Date.now().toString(36)}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'policies', policy.slug), {
      slug: policy.slug,
      title: policy.title.trim().slice(0, 140),
      shortTitle: policy.shortTitle.trim().slice(0, 60),
      category: policy.category,
      version: policy.version.trim().slice(0, 20),
      effectiveDate: policy.effectiveDate.trim().slice(0, 20),
      summary: policy.summary.trim().slice(0, 400),
      statutoryReferences: policy.statutoryReferences.slice(0, 8),
      isDraftPendingLegalReview: policy.isDraftPendingLegalReview,
      sections: policy.sections,
      updatedBy: updatedByEmail.trim().slice(0, 160),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'policyVersions', versionId), {
      slug: policy.slug,
      version: policy.version.trim().slice(0, 20),
      effectiveDate: policy.effectiveDate.trim().slice(0, 20),
      summary: policy.summary.trim().slice(0, 400),
      updatedBy: updatedByUid,
      updatedByEmail: updatedByEmail.trim().slice(0, 160),
      sections: policy.sections,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return versionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `policies/${policy.slug}`);
  }
}

export async function fetchPolicyVersions(slug?: string): Promise<PolicyVersionRecord[]> {
  const path = 'policyVersions';
  try {
    const q = slug
      ? query(collection(db, path), where('slug', '==', slug), limit(50))
      : query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<PolicyVersionRecord, 'id'>), id: d.id }))
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------- Website Content Config (/siteConfig/main) ----------
export async function fetchSiteConfig(): Promise<SiteConfigRecord | null> {
  const path = 'siteConfig/main';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'main'));
    if (!snap.exists()) return null;
    return snap.data() as SiteConfigRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSiteConfig(config: SiteConfigRecord, updatedByEmail: string): Promise<void> {
  const path = 'siteConfig/main';
  try {
    await setDoc(doc(db, 'siteConfig', 'main'), {
      brandTagline: config.brandTagline.trim().slice(0, 100),
      heroEyebrow: config.heroEyebrow.trim().slice(0, 100),
      heroHeadline: config.heroHeadline.trim().slice(0, 160),
      heroDescription: config.heroDescription.trim().slice(0, 400),
      supportEmail: config.supportEmail.trim().slice(0, 160),
      supportPhoneDisplay: config.supportPhoneDisplay.trim().slice(0, 40),
      officeAddress: config.officeAddress.trim().slice(0, 200),
      announcementBanner: config.announcementBanner.trim().slice(0, 240),
      updatedBy: updatedByEmail.trim().slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------- Customer Data / Account Closure Requests (/accountRequests/{id}) ----------
export async function submitAccountRequest(params: {
  uid: string;
  email: string;
  displayName: string;
  requestType: AccountRequestRecord['requestType'];
  reason: string;
}): Promise<string> {
  const reqId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `accountRequests/${reqId}`;
  try {
    await setDoc(doc(db, 'accountRequests', reqId), {
      uid: params.uid,
      email: params.email.trim().slice(0, 160),
      displayName: params.displayName.trim().slice(0, 100),
      requestType: params.requestType,
      reason: params.reason.trim().slice(0, 600),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return reqId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchOwnAccountRequests(uid: string): Promise<AccountRequestRecord[]> {
  const path = 'accountRequests';
  try {
    const snap = await getDocs(query(collection(db, path), where('uid', '==', uid), limit(50)));
    return snap.docs.map((d) => ({ ...(d.data() as Omit<AccountRequestRecord, 'id'>), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllAccountRequests(): Promise<AccountRequestRecord[]> {
  const path = 'accountRequests';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<AccountRequestRecord, 'id'>), id: d.id }))
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? Number.MAX_SAFE_INTEGER;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateAccountRequestStatus(params: {
  id: string;
  status: AccountRequestRecord['status'];
  resolutionNote: string;
  handledBy: string;
}): Promise<void> {
  const path = `accountRequests/${params.id}`;
  try {
    await updateDoc(doc(db, 'accountRequests', params.id), {
      status: params.status,
      resolutionNote: params.resolutionNote.trim().slice(0, 400),
      handledBy: params.handledBy.trim().slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
