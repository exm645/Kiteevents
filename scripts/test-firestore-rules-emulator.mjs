/**
 * Real Firebase Firestore Emulator semantic security-rules test suite.
 * Covers multi-document atomic transactions for Booking Create, Customer Cancel,
 * Per-Ticket Check-In, Admin Cancel & Refund, Legacy Mark Refunded, Admin Delete,
 * Staff RBAC separation, and Deactivated / Unverified account blocks.
 *
 * Run via CI or locally (in a temp dir so package.json stays lightweight):
 *   npx firebase-tools@latest emulators:exec --only firestore --project demo-jashnika-rules "node scripts/test-firestore-rules-emulator.mjs"
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const requireFrom = createRequire(import.meta.url);
const rulesPkg = process.env.RULES_TEST_PKG || '@firebase/rules-unit-testing';
const firestorePkg = process.env.FIRESTORE_PKG || 'firebase/firestore';

const {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} = await import(rulesPkg);

const {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  runTransaction,
  serverTimestamp,
  Timestamp,
} = await import(firestorePkg);

const PROJECT_ID = 'demo-jashnika-rules';
const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const rules = fs.readFileSync(RULES_PATH, 'utf8');

// When run via `firebase emulators:exec`, FIRESTORE_EMULATOR_HOST is set (e.g. 127.0.0.1:8080)
const emuHostPort = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
const host = emuHostPort[0];
const port = Number(emuHostPort[1] || 8080);

const adminAuth = {
  sub: 'admin-uid-1',
  email: 'admin@jashnikaevents.com',
  email_verified: true,
  admin: true,
  role: 'owner',
};
const customerAuth = {
  sub: 'cust-uid-1',
  email: 'guest@example.com',
  email_verified: true,
};
const otherCustomerAuth = {
  sub: 'cust-uid-2',
  email: 'other@example.com',
  email_verified: true,
};
const deactivatedAuth = {
  sub: 'deact-uid-1',
  email: 'blocked@example.com',
  email_verified: true,
};
const unverifiedAuth = {
  sub: 'unver-uid-1',
  email: 'unverified@example.com',
  email_verified: false,
};
const checkinStaffAuth = {
  sub: 'staff-ci-1',
  email: 'gate@jashnikaevents.com',
  email_verified: true,
};
const refundStaffAuth = {
  sub: 'staff-rf-1',
  email: 'refunds@jashnikaevents.com',
  email_verified: true,
};

function pricing(unitPrice, qty) {
  const subtotal = unitPrice * qty;
  const serviceFee = Math.round((subtotal * 4) / 100);
  const taxAmount = Math.round(((subtotal + serviceFee) * 18) / 100);
  return { unitPrice, subtotal, serviceFee, taxAmount, totalAmount: subtotal + serviceFee + taxAmount };
}

async function seedBase(testEnv) {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const now = Timestamp.now();

    await setDoc(doc(db, 'users', 'deact-uid-1'), {
      uid: 'deact-uid-1',
      displayName: 'Blocked User',
      email: 'blocked@example.com',
      role: 'customer',
      accountStatus: 'deactivated',
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'staff', 'staff-ci-1'), {
      uid: 'staff-ci-1',
      email: 'gate@jashnikaevents.com',
      displayName: 'Gate Staff',
      title: 'Gate Executive',
      active: true,
      permissions: ['bookings.view', 'checkin.manage'],
      assignedBy: 'admin-uid-1',
      assignedByEmail: 'admin@jashnikaevents.com',
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'staff', 'staff-rf-1'), {
      uid: 'staff-rf-1',
      email: 'refunds@jashnikaevents.com',
      displayName: 'Refund Staff',
      title: 'Support Executive',
      active: true,
      permissions: ['bookings.view', 'refunds.view', 'refunds.process'],
      assignedBy: 'admin-uid-1',
      assignedByEmail: 'admin@jashnikaevents.com',
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'events', 'ev-live-1'), {
      organizerId: 'admin-uid-1',
      organizerName: 'Narendra Singh Kajla',
      title: 'Kite Festival 2027',
      subtitle: 'Jaipur rooftop celebration',
      category: 'festival',
      city: 'Jaipur',
      venue: 'Lalkothi Heritage Ground',
      dressCode: 'Traditional',
      startAt: '2027-01-16T10:00:00+05:30',
      doorsAt: '9:30 AM',
      durationLabel: '7 Hours',
      status: 'published',
      artworkKey: 'kite',
      featured: true,
      summary: 'A curated rooftop kite festival in Lalkothi Jaipur.',
      programNotes: 'Welcome note',
      highlights: ['200 passes'],
      minPrice: 500,
      totalCapacity: 200,
      totalSold: 3,
      lastBookingId: 'bkg-seed-1',
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'events', 'ev-live-1', 'tiers', 'tier-1'), {
      eventId: 'ev-live-1',
      name: 'General Pass',
      description: 'Standard admission',
      price: 500,
      capacity: 200,
      soldCount: 3,
      maxPerOrder: 10,
      sortOrder: 0,
      lastBookingId: 'bkg-seed-1',
    });

    await setDoc(doc(db, 'events', 'ev-draft-1'), {
      organizerId: 'admin-uid-1',
      organizerName: 'Narendra Singh Kajla',
      title: 'Draft Gala Event',
      subtitle: 'Hidden draft',
      category: 'gala',
      city: 'Jaipur',
      venue: 'Royal Hall',
      dressCode: 'Formal',
      startAt: '2027-02-20T18:00:00+05:30',
      doorsAt: '5:30 PM',
      durationLabel: '4 Hours',
      status: 'draft',
      artworkKey: 'gala',
      featured: false,
      summary: 'Draft event not yet published for guests.',
      programNotes: '',
      highlights: [],
      minPrice: 1000,
      totalCapacity: 100,
      totalSold: 0,
      lastBookingId: '',
      createdAt: now,
      updatedAt: now,
    });

    const p2 = pricing(500, 2);
    await setDoc(doc(db, 'bookings', 'bkg-seed-1'), {
      bookingCode: 'JSK-AB12-CD34',
      eventId: 'ev-live-1',
      eventTitle: 'Kite Festival 2027',
      eventVenue: 'Lalkothi Heritage Ground',
      eventCity: 'Jaipur',
      eventStartAt: '2027-01-16T10:00:00+05:30',
      organizerId: 'admin-uid-1',
      attendeeUid: 'cust-uid-1',
      attendeeName: 'Test Guest',
      attendeeEmail: 'guest@example.com',
      tierId: 'tier-1',
      tierName: 'General Pass',
      quantity: 2,
      ...p2,
      paymentStatus: 'preview',
      paymentRef: 'ORD-1',
      consentId: '',
      status: 'confirmed',
      refundStatus: 'none',
      refundAmount: 0,
      refundedAt: null,
      cancelledBy: '',
      createdAt: now,
      updatedAt: now,
      checkedInAt: null,
    });

    const p1 = pricing(500, 1);
    await setDoc(doc(db, 'bookings', 'bkg-legacy-null'), {
      bookingCode: 'JSK-EF56-GH78',
      eventId: 'ev-live-1',
      eventTitle: 'Kite Festival 2027',
      eventVenue: 'Lalkothi Heritage Ground',
      eventCity: 'Jaipur',
      eventStartAt: '2027-01-16T10:00:00+05:30',
      organizerId: 'admin-uid-1',
      attendeeUid: 'cust-uid-1',
      attendeeName: 'Legacy Guest',
      attendeeEmail: 'guest@example.com',
      tierId: 'tier-1',
      tierName: 'General Pass',
      quantity: 1,
      ...p1,
      paymentStatus: 'preview',
      paymentRef: 'ORD-LEG',
      consentId: '',
      status: 'cancelled',
      refundStatus: null,
      refundAmount: 0,
      refundedAt: null,
      cancelledBy: 'attendee',
      checkedInSlots: null,
      createdAt: now,
      updatedAt: now,
      checkedInAt: null,
    });

    await setDoc(doc(db, 'bookings', 'bkg-confirmed-del'), {
      bookingCode: 'JSK-IJ90-KL12',
      eventId: 'ev-live-1',
      eventTitle: 'Kite Festival 2027',
      eventVenue: 'Lalkothi Heritage Ground',
      eventCity: 'Jaipur',
      eventStartAt: '2027-01-16T10:00:00+05:30',
      organizerId: 'admin-uid-1',
      attendeeUid: 'cust-uid-1',
      attendeeName: 'Delete Test Guest',
      attendeeEmail: 'guest@example.com',
      tierId: 'tier-1',
      tierName: 'General Pass',
      quantity: 1,
      ...p1,
      paymentStatus: 'preview',
      paymentRef: 'ORD-DEL',
      consentId: '',
      status: 'confirmed',
      refundStatus: 'none',
      refundAmount: 0,
      refundedAt: null,
      cancelledBy: '',
      createdAt: now,
      updatedAt: now,
      checkedInAt: null,
    });
  });
}

let passed = 0;
async function check(label, fn) {
  await fn();
  passed += 1;
  console.log(`PASS [${passed}]: ${label}`);
}

const testEnv = await initializeTestEnvironment({
  projectId: PROJECT_ID,
  firestore: { rules, host, port },
});

try {
  await testEnv.clearFirestore();
  await seedBase(testEnv);

  const anonDb = testEnv.unauthenticatedContext().firestore();
  const custDb = testEnv.authenticatedContext('cust-uid-1', customerAuth).firestore();
  const otherDb = testEnv.authenticatedContext('cust-uid-2', otherCustomerAuth).firestore();
  const deactDb = testEnv.authenticatedContext('deact-uid-1', deactivatedAuth).firestore();
  const unverDb = testEnv.authenticatedContext('unver-uid-1', unverifiedAuth).firestore();
  const ciStaffDb = testEnv.authenticatedContext('staff-ci-1', checkinStaffAuth).firestore();
  const rfStaffDb = testEnv.authenticatedContext('staff-rf-1', refundStaffAuth).firestore();
  const adminDb = testEnv.authenticatedContext('admin-uid-1', adminAuth).firestore();

  await check('Anonymous can read published event and cannot read draft/bookings/users', async () => {
    await assertSucceeds(getDoc(doc(anonDb, 'events', 'ev-live-1')));
    await assertFails(getDoc(doc(anonDb, 'events', 'ev-draft-1')));
    await assertFails(getDoc(doc(anonDb, 'bookings', 'bkg-seed-1')));
    await assertFails(getDoc(doc(anonDb, 'users', 'deact-uid-1')));
    await assertFails(getDoc(doc(anonDb, 'staff', 'staff-ci-1')));
  });

  await check('Verified customer can atomically create booking + consent + update counters', async () => {
    const p = pricing(500, 1);
    await assertSucceeds(runTransaction(custDb, async (tx) => {
      const evRef = doc(custDb, 'events', 'ev-live-1');
      const trRef = doc(custDb, 'events', 'ev-live-1', 'tiers', 'tier-1');
      const ev = (await tx.get(evRef)).data();
      const tr = (await tx.get(trRef)).data();
      tx.set(doc(custDb, 'bookings', 'bkg-new-1'), {
        bookingCode: 'JSK-MN34-OP56',
        eventId: 'ev-live-1',
        eventTitle: 'Kite Festival 2027',
        eventVenue: 'Lalkothi Heritage Ground',
        eventCity: 'Jaipur',
        eventStartAt: '2027-01-16T10:00:00+05:30',
        organizerId: 'admin-uid-1',
        attendeeUid: 'cust-uid-1',
        attendeeName: 'Test Guest',
        attendeeEmail: 'guest@example.com',
        tierId: 'tier-1',
        tierName: 'General Pass',
        quantity: 1,
        ...p,
        paymentStatus: 'preview',
        paymentRef: 'ORD-NEW',
        consentId: 'cns-new-1',
        status: 'confirmed',
        refundStatus: 'none',
        refundAmount: 0,
        refundedAt: null,
        cancelledBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        checkedInAt: null,
      });
      tx.set(doc(custDb, 'consents', 'cns-new-1'), {
        uid: 'cust-uid-1',
        email: 'guest@example.com',
        bookingId: 'bkg-new-1',
        bookingCode: 'JSK-MN34-OP56',
        eventId: 'ev-live-1',
        eventTitle: 'Kite Festival 2027',
        policyVersions: { terms: '1.0' },
        consentStatus: 'accepted',
        acceptedAllPolicies: true,
        consentStatement: 'I accept all applicable policies for this booking.',
        termsAccepted: true,
        bookingPolicyAccepted: true,
        refundPolicyAccepted: true,
        privacyNoticeAccepted: true,
        eventRulesAccepted: true,
        marketingOptIn: false,
        acceptedAt: serverTimestamp(),
        acceptedAtUtc: new Date().toISOString(),
        userAgent: 'emulator-test',
      });
      tx.update(trRef, { soldCount: tr.soldCount + 1, lastBookingId: 'bkg-new-1' });
      tx.update(evRef, { totalSold: ev.totalSold + 1, lastBookingId: 'bkg-new-1', updatedAt: serverTimestamp() });
    }));
  });

  await check('Unverified and deactivated users cannot create bookings', async () => {
    const p = pricing(500, 1);
    const attempt = (db, uid, email, bid) =>
      runTransaction(db, async (tx) => {
        const evRef = doc(db, 'events', 'ev-live-1');
        const trRef = doc(db, 'events', 'ev-live-1', 'tiers', 'tier-1');
        const ev = (await tx.get(evRef)).data();
        const tr = (await tx.get(trRef)).data();
        tx.set(doc(db, 'bookings', bid), {
          bookingCode: 'JSK-ZZ11-YY22',
          eventId: 'ev-live-1',
          eventTitle: 'Kite Festival 2027',
          eventVenue: 'Lalkothi Heritage Ground',
          eventCity: 'Jaipur',
          eventStartAt: '2027-01-16T10:00:00+05:30',
          organizerId: 'admin-uid-1',
          attendeeUid: uid,
          attendeeName: 'Blocked Guest',
          attendeeEmail: email,
          tierId: 'tier-1',
          tierName: 'General Pass',
          quantity: 1,
          ...p,
          paymentStatus: 'preview',
          paymentRef: 'ORD-BLK',
          consentId: '',
          status: 'confirmed',
          refundStatus: 'none',
          refundAmount: 0,
          refundedAt: null,
          cancelledBy: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          checkedInAt: null,
        });
        tx.update(trRef, { soldCount: tr.soldCount + 1, lastBookingId: bid });
        tx.update(evRef, { totalSold: ev.totalSold + 1, lastBookingId: bid, updatedAt: serverTimestamp() });
      });

    await assertFails(attempt(unverDb, 'unver-uid-1', 'unverified@example.com', 'bkg-unv-1'));
    await assertFails(attempt(deactDb, 'deact-uid-1', 'blocked@example.com', 'bkg-dea-1'));
  });

  await check('Customer cannot read other booking or delete own booking', async () => {
    await assertFails(getDoc(doc(otherDb, 'bookings', 'bkg-seed-1')));
    await assertFails(deleteDoc(doc(custDb, 'bookings', 'bkg-seed-1')));
  });

  await check('Check-in staff can scan P01, duplicate P01 fails, cannot refund or delete', async () => {
    await assertSucceeds(updateDoc(doc(ciStaffDb, 'bookings', 'bkg-seed-1'), {
      checkedInSlots: ['P01'],
      updatedAt: serverTimestamp(),
    }));
    await assertFails(updateDoc(doc(ciStaffDb, 'bookings', 'bkg-seed-1'), {
      checkedInSlots: ['P01', 'P01'],
      updatedAt: serverTimestamp(),
    }));
    await assertFails(deleteDoc(doc(ciStaffDb, 'bookings', 'bkg-seed-1')));
    await assertFails(updateDoc(doc(ciStaffDb, 'bookings', 'bkg-legacy-null'), {
      refundStatus: 'refunded',
      refundAmount: pricing(500, 1).totalAmount,
      refundedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }));
  });

  await check('Customer cannot cancel booking after P01 check-in', async () => {
    await assertFails(runTransaction(custDb, async (tx) => {
      const bkRef = doc(custDb, 'bookings', 'bkg-seed-1');
      const evRef = doc(custDb, 'events', 'ev-live-1');
      const trRef = doc(custDb, 'events', 'ev-live-1', 'tiers', 'tier-1');
      const bk = (await tx.get(bkRef)).data();
      const ev = (await tx.get(evRef)).data();
      const tr = (await tx.get(trRef)).data();
      tx.update(bkRef, {
        status: 'cancelled',
        refundStatus: 'requested',
        refundAmount: bk.totalAmount,
        cancelledBy: 'attendee',
        updatedAt: serverTimestamp(),
      });
      tx.update(trRef, { soldCount: tr.soldCount - bk.quantity, lastBookingId: 'bkg-seed-1' });
      tx.update(evRef, { totalSold: ev.totalSold - bk.quantity, lastBookingId: 'bkg-seed-1', updatedAt: serverTimestamp() });
    }));
  });

  await check('Admin can undo P01 and atomically Cancel & Refund bkg-seed-1', async () => {
    await assertSucceeds(updateDoc(doc(adminDb, 'bookings', 'bkg-seed-1'), {
      checkedInSlots: [],
      status: 'confirmed',
      checkedInAt: null,
      updatedAt: serverTimestamp(),
    }));
    await assertSucceeds(runTransaction(adminDb, async (tx) => {
      const bkRef = doc(adminDb, 'bookings', 'bkg-seed-1');
      const evRef = doc(adminDb, 'events', 'ev-live-1');
      const trRef = doc(adminDb, 'events', 'ev-live-1', 'tiers', 'tier-1');
      const bk = (await tx.get(bkRef)).data();
      const ev = (await tx.get(evRef)).data();
      const tr = (await tx.get(trRef)).data();
      tx.update(bkRef, {
        status: 'cancelled',
        refundStatus: 'refunded',
        refundAmount: bk.totalAmount,
        refundedAt: serverTimestamp(),
        cancelledBy: 'organizer',
        updatedAt: serverTimestamp(),
      });
      tx.update(trRef, { soldCount: tr.soldCount - bk.quantity, lastBookingId: 'bkg-seed-1' });
      tx.update(evRef, { totalSold: ev.totalSold - bk.quantity, lastBookingId: 'bkg-seed-1', updatedAt: serverTimestamp() });
    }));
  });

  await check('Admin can Mark Refunded on legacy refundStatus:null cancelled booking and delete it', async () => {
    await assertSucceeds(updateDoc(doc(adminDb, 'bookings', 'bkg-legacy-null'), {
      refundStatus: 'refunded',
      refundAmount: pricing(500, 1).totalAmount,
      refundedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }));
    await assertSucceeds(deleteDoc(doc(adminDb, 'bookings', 'bkg-legacy-null')));
  });

  await check('Refund staff can atomically Cancel & Refund bkg-new-1 but cannot delete', async () => {
    await assertFails(deleteDoc(doc(rfStaffDb, 'bookings', 'bkg-new-1')));
    await assertSucceeds(runTransaction(rfStaffDb, async (tx) => {
      const bkRef = doc(rfStaffDb, 'bookings', 'bkg-new-1');
      const evRef = doc(rfStaffDb, 'events', 'ev-live-1');
      const trRef = doc(rfStaffDb, 'events', 'ev-live-1', 'tiers', 'tier-1');
      const bk = (await tx.get(bkRef)).data();
      const ev = (await tx.get(evRef)).data();
      const tr = (await tx.get(trRef)).data();
      tx.update(bkRef, {
        status: 'cancelled',
        refundStatus: 'refunded',
        refundAmount: bk.totalAmount,
        refundedAt: serverTimestamp(),
        cancelledBy: 'organizer',
        updatedAt: serverTimestamp(),
      });
      tx.update(trRef, { soldCount: tr.soldCount - bk.quantity, lastBookingId: 'bkg-new-1' });
      tx.update(evRef, { totalSold: ev.totalSold - bk.quantity, lastBookingId: 'bkg-new-1', updatedAt: serverTimestamp() });
    }));
  });

  await check('Admin can atomically delete confirmed booking bkg-confirmed-del and restore counters', async () => {
    await assertSucceeds(runTransaction(adminDb, async (tx) => {
      const bkRef = doc(adminDb, 'bookings', 'bkg-confirmed-del');
      const evRef = doc(adminDb, 'events', 'ev-live-1');
      const trRef = doc(adminDb, 'events', 'ev-live-1', 'tiers', 'tier-1');
      const bk = (await tx.get(bkRef)).data();
      const ev = (await tx.get(evRef)).data();
      const tr = (await tx.get(trRef)).data();
      tx.update(evRef, { totalSold: ev.totalSold - bk.quantity, lastBookingId: 'bkg-confirmed-del', updatedAt: serverTimestamp() });
      tx.update(trRef, { soldCount: tr.soldCount - bk.quantity, lastBookingId: 'bkg-confirmed-del' });
      tx.delete(bkRef);
    }));
    let evAfter;
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      evAfter = await getDoc(doc(ctx.firestore(), 'events', 'ev-live-1'));
    });
    assert.equal(evAfter.data().totalSold, 0);
  });

  await check('Admin can delete unused draft event with totalSold == 0', async () => {
    await assertSucceeds(deleteDoc(doc(adminDb, 'events', 'ev-draft-1')));
  });

  console.log(`\nALL ${passed} REAL FIRESTORE EMULATOR TESTS PASSED!`);
  // Keep requireFrom referenced only to avoid unused lint warnings in strict editors
  void requireFrom;
} finally {
  await testEnv.cleanup();
}
