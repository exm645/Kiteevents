import {
  collection,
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
  calculatePricing,
  generateBookingCode,
  parseHighlights,
  slugifyId,
} from './domain';
import { handleFirestoreError, OperationType } from './firestoreError';
import { CURATED_PROGRAM } from './seedData';
import type {
  BookingRecord,
  EventDraftInput,
  EventRecord,
  QueryDraftInput,
  QueryRecord,
  TicketTier,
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
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchOrganizerBookings(organizerId: string): Promise<BookingRecord[]> {
  const path = 'bookings';
  try {
    const q = query(collection(db, path), where('organizerId', '==', organizerId), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<BookingRecord, 'id'>), id: d.id }))
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createBookingTransaction(params: {
  eventId: string;
  tierId: string;
  quantity: number;
  attendeeUid: string;
  attendeeName: string;
  attendeeEmail: string;
}): Promise<BookingRecord> {
  const bookingId = `bkg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const bookingCode = generateBookingCode();
  const eventRef = doc(db, 'events', params.eventId);
  const tierRef = doc(db, 'events', params.eventId, 'tiers', params.tierId);
  const bookingRef = doc(db, 'bookings', bookingId);

  try {
    const created = await runTransaction(db, async (tx) => {
      const eventSnap = await tx.get(eventRef);
      if (!eventSnap.exists()) {
        throw new Error('This event is no longer available.');
      }
      const eventData = eventSnap.data() as Omit<EventRecord, 'id'>;
      if (eventData.status !== 'published') {
        throw new Error('Reservations are only open for published events.');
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
        attendeeEmail: params.attendeeEmail.trim().slice(0, 160),
        tierId: params.tierId,
        tierName: tierData.name.slice(0, 60),
        quantity: params.quantity,
        unitPrice: pricing.unitPrice,
        subtotal: pricing.subtotal,
        serviceFee: pricing.serviceFee,
        taxAmount: pricing.taxAmount,
        totalAmount: pricing.totalAmount,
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
    if (error instanceof Error && (error.message.includes('sold out') || error.message.includes('remain') || error.message.includes('available') || error.message.includes('Maximum'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `bookings/${bookingId}`);
  }
}

export async function cancelBookingTransaction(
  booking: BookingRecord,
  cancelledBy: 'attendee' | 'organizer' = 'attendee'
): Promise<void> {
  const bookingRef = doc(db, 'bookings', booking.id);
  const eventRef = doc(db, 'events', booking.eventId);
  const tierRef = doc(db, 'events', booking.eventId, 'tiers', booking.tierId);

  try {
    await runTransaction(db, async (tx) => {
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists()) throw new Error('Booking not found.');
      const currentBooking = bookingSnap.data() as BookingRecord;
      if (currentBooking.status !== 'confirmed') {
        throw new Error('Only confirmed upcoming reservations can be cancelled.');
      }

      const eventSnap = await tx.get(eventRef);
      const tierSnap = await tx.get(tierRef);
      if (!eventSnap.exists() || !tierSnap.exists()) {
        throw new Error('Associated event record could not be found.');
      }

      const eventData = eventSnap.data() as EventRecord;
      const tierData = tierSnap.data() as TicketTier;
      const nextEventSold = Math.max(0, eventData.totalSold - currentBooking.quantity);
      const nextTierSold = Math.max(0, tierData.soldCount - currentBooking.quantity);

      if (cancelledBy === 'organizer') {
        tx.update(bookingRef, {
          status: 'cancelled',
          refundStatus: 'refunded',
          refundAmount: currentBooking.totalAmount,
          refundedAt: serverTimestamp(),
          cancelledBy: 'organizer',
          updatedAt: serverTimestamp(),
        });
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
    if (error instanceof Error && error.message.includes('Only confirmed')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
  }
}

export async function issueBookingRefund(booking: BookingRecord): Promise<void> {
  const path = `bookings/${booking.id}`;
  try {
    await updateDoc(doc(db, 'bookings', booking.id), {
      refundStatus: 'refunded',
      refundAmount: booking.totalAmount,
      refundedAt: serverTimestamp(),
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

export async function submitQuery(draft: QueryDraftInput): Promise<string> {
  const queryId = `qry-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `queries/${queryId}`;
  try {
    await setDoc(doc(db, 'queries', queryId), {
      name: draft.name.trim().slice(0, 100),
      email: draft.email.trim().slice(0, 160),
      phone: draft.phone.trim().slice(0, 20),
      eventType: draft.eventType.trim().slice(0, 60),
      message: draft.message.trim().slice(0, 1500),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return queryId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchQueries(): Promise<QueryRecord[]> {
  const path = 'queries';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<QueryRecord, 'id'>), id: d.id }))
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateQueryStatus(queryId: string, status: 'open' | 'resolved'): Promise<void> {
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

export async function saveEventWithTiers(params: {
  organizerId: string;
  draft: EventDraftInput;
  existingEventId?: string;
  existingTiers?: TicketTier[];
}): Promise<string> {
  const { organizerId, draft, existingEventId, existingTiers = [] } = params;
  const eventId = existingEventId || `${slugifyId(draft.title)}-${Date.now().toString(36)}`;
  const batch = writeBatch(db);
  const eventRef = doc(db, 'events', eventId);

  const normalizedTiers = draft.tiers.map((tier, idx) => ({
    id: tier.id || `tier-${idx + 1}-${Date.now().toString(36)}`,
    name: tier.name.trim().slice(0, 60),
    description: tier.description.trim().slice(0, 240),
    price: Math.round(Number(tier.price)),
    capacity: Math.round(Number(tier.capacity)),
    maxPerOrder: Math.round(Number(tier.maxPerOrder)),
    sortOrder: idx,
    soldCount: tier.soldCount ?? 0,
  }));

  const minPrice = Math.min(...normalizedTiers.map((t) => t.price));
  const totalCapacity = normalizedTiers.reduce((sum, t) => sum + t.capacity, 0);
  const highlights = parseHighlights(draft.highlightsText);

  const isoStart = new Date(draft.startAt).toISOString();

  const commonFields = {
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
    featured: draft.featured,
    summary: draft.summary.trim().slice(0, 1200),
    programNotes: draft.programNotes.trim().slice(0, 2400),
    highlights,
    minPrice,
    totalCapacity,
    updatedAt: serverTimestamp(),
  };

  try {
    if (!existingEventId) {
      batch.set(eventRef, {
        ...commonFields,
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
    } else {
      batch.update(eventRef, commonFields);
      const keepIds = new Set(normalizedTiers.map((t) => t.id));
      for (const oldTier of existingTiers) {
        if (!keepIds.has(oldTier.id) && oldTier.soldCount === 0) {
          batch.delete(doc(db, 'events', eventId, 'tiers', oldTier.id));
        }
      }
      const existingIds = new Set(existingTiers.map((t) => t.id));
      for (const tier of normalizedTiers) {
        const tierRef = doc(db, 'events', eventId, 'tiers', tier.id);
        if (existingIds.has(tier.id)) {
          batch.update(tierRef, {
            name: tier.name,
            description: tier.description,
            price: tier.price,
            capacity: tier.capacity,
            maxPerOrder: tier.maxPerOrder,
            sortOrder: tier.sortOrder,
          });
        } else {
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
      }
    }

    await batch.commit();
    return eventId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `events/${eventId}`);
  }
}

export async function deleteUnusedEvent(eventId: string, tiers: TicketTier[]): Promise<void> {
  const path = `events/${eventId}`;
  try {
    const batch = writeBatch(db);
    for (const tier of tiers) {
      batch.delete(doc(db, 'events', eventId, 'tiers', tier.id));
    }
    batch.delete(doc(db, 'events', eventId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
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

export async function seedCuratedProgramOnce(organizerId: string): Promise<{ seeded: boolean; alreadySeeded: boolean }> {
  const metaRef = doc(db, 'meta', SEED_SENTINEL_ID);
  try {
    const existingMeta = await getDoc(metaRef);
    if (existingMeta.exists()) {
      return { seeded: false, alreadySeeded: true };
    }

    const batch = writeBatch(db);
    batch.set(metaRef, {
      seededBy: organizerId,
      seededAt: serverTimestamp(),
      version: 2,
    });

    for (const item of CURATED_PROGRAM) {
      const eventRef = doc(db, 'events', item.id);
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
    }

    await batch.commit();
    return { seeded: true, alreadySeeded: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `meta/${SEED_SENTINEL_ID}`);
  }
}
