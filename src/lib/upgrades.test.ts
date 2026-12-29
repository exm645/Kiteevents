import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  createClientRateLimiter,
  isSafeDocId,
  maskEmail,
  safeJsonParse,
  sanitizeCsvCell,
  sanitizeExternalUrl,
  sanitizeText,
} from './security';
import {
  EMPTY_EXTENDED_DETAILS,
  EVENT_TEMPLATES,
  parseEventProgramNotes,
  serializeEventProgramNotes,
} from './eventMeta';
import {
  DEFAULT_FAQS,
  parseFaqsFromPolicyDoc,
  serializeFaqsToPolicySections,
} from './faqs';

test('security: sanitizeExternalUrl blocks XSS schemes, credentials, and malformed URLs', () => {
  assert.equal(sanitizeExternalUrl('https://maps.google.com/?q=Jaipur'), 'https://maps.google.com/?q=Jaipur');
  assert.equal(sanitizeExternalUrl('http://example.com/test'), 'http://example.com/test');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeExternalUrl('vbscript:msgbox(1)'), null);
  assert.equal(sanitizeExternalUrl('https://admin:pass@evil.com'), null);
  assert.equal(sanitizeExternalUrl('not a url'), null);
  assert.equal(sanitizeExternalUrl(''), null);
});

test('security: safeJsonParse prevents prototype pollution', () => {
  const malicious = '{"__proto__":{"polluted":true},"ok":"yes"}';
  const parsed = safeJsonParse<Record<string, unknown>>(malicious, {});
  assert.equal(parsed.ok, 'yes');
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});

test('security: sanitizeText, sanitizeCsvCell, isSafeDocId, maskEmail, and rate limiter', () => {
  assert.equal(sanitizeText('  hi\x00\x07there  ', 20), 'hithere');
  assert.equal(sanitizeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
  assert.equal(sanitizeCsvCell('Normal text'), 'Normal text');
  assert.equal(isSafeDocId('event-123_OK'), true);
  assert.equal(isSafeDocId('../bad/id'), false);
  assert.equal(maskEmail('rahul@example.com'), 'r***@example.com');

  const limiter = createClientRateLimiter(2, 1000);
  assert.equal(limiter.tryConsume(100).allowed, true);
  assert.equal(limiter.tryConsume(200).allowed, true);
  const blocked = limiter.tryConsume(300);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterMs > 0);
  assert.equal(limiter.tryConsume(1200).allowed, true);
});

test('eventMeta: round-trips rich multipurpose event details safely within Firestore 2400-char limit', () => {
  assert.ok(EVENT_TEMPLATES.length >= 10);
  assert.ok(EVENT_TEMPLATES.some((t) => t.id === 'wedding'));
  assert.ok(EVENT_TEMPLATES.some((t) => t.id === 'birthday'));
  assert.ok(EVENT_TEMPLATES.some((t) => t.id === 'festival'));
  assert.ok(EVENT_TEMPLATES.some((t) => t.id === 'seasonal'));
  assert.ok(EVENT_TEMPLATES.some((t) => t.id === 'friends'));
  assert.ok(EVENT_TEMPLATES.some((t) => t.id === 'custom'));

  const serialized = serializeEventProgramNotes('Welcome evening prose.', {
    ...EMPTY_EXTENDED_DETAILS,
    customType: 'Sangeet Gala',
    endTime: '11:30 PM',
    fullAddress: 'Civil Lines, Jaipur',
    mapUrl: 'https://maps.google.com/?q=Jaipur',
    parkingGate: 'Valet at Gate A',
    agePolicy: 'All ages',
    foodBeverage: 'Pure veg buffet',
    refundPolicyNote: 'Refunds reviewed before check-in.',
    reschedulePolicyNote: 'Passes stay valid on new date.',
    schedule: '6:00 PM – Welcome\n8:00 PM – Dance',
    faqs: [{ question: 'Is parking free?', answer: 'Yes, valet is included.' }],
  });
  assert.ok(serialized.length <= 2400);

  const parsed = parseEventProgramNotes(serialized);
  assert.equal(parsed.notes, 'Welcome evening prose.');
  assert.equal(parsed.details.customType, 'Sangeet Gala');
  assert.equal(parsed.details.endTime, '11:30 PM');
  assert.equal(parsed.details.mapUrl, 'https://maps.google.com/?q=Jaipur');
  assert.equal(parsed.details.faqs.length, 1);
  assert.equal(parsed.details.faqs[0].question, 'Is parking free?');

  // Legacy plain prose stays untouched
  const legacy = parseEventProgramNotes('Legacy plain notes.');
  assert.equal(legacy.notes, 'Legacy plain notes.');
  assert.equal(legacy.details.customType, '');

  // Unsafe mapUrl is stripped on parse
  const xssAttempt = parseEventProgramNotes('Note\n---EVENT_DETAILS---\nMap: javascript:alert(1)');
  assert.equal(xssAttempt.details.mapUrl, '');
});

test('faqs: default knowledge base covers core topics and round-trips through /policies/faqs format', () => {
  assert.ok(DEFAULT_FAQS.length >= 18);
  const sections = serializeFaqsToPolicySections(DEFAULT_FAQS);
  assert.ok(sections.length >= 5);
  const parsed = parseFaqsFromPolicyDoc({ sections });
  assert.equal(parsed.length, DEFAULT_FAQS.length);
  assert.equal(parsed[0].question, DEFAULT_FAQS[0].question);
});

test('regression guards: no CEO label, no PWA install button, no AI Studio attribution in src, CSP active', () => {
  const indexHtml = fs.readFileSync('index.html', 'utf8');
  assert.ok(indexHtml.includes('Content-Security-Policy'));
  assert.ok(indexHtml.includes('strict-origin-when-cross-origin'));
  assert.ok(fs.existsSync('public/_headers'));

  assert.equal(fs.existsSync('src/components/PWAInstallButton.tsx'), false);
  assert.equal(fs.existsSync('src/hooks/usePWAInstall.ts'), false);
  assert.equal(fs.existsSync('src/components/OrganizerConsoleView.tsx'), false);
  assert.equal(fs.existsSync('src/components/MyTicketsView.tsx'), false);
  assert.equal(fs.existsSync('src/components/LoginPanelModal.tsx'), false);

  const rules = fs.readFileSync('firestore.rules', 'utf8');
  assert.ok(rules.includes('function isActiveOrganizer(orgId)'));
  assert.ok(rules.includes('// Action 8: Admin / active organizer / refunds.process staff posts refund or reschedule note'));

  const header = fs.readFileSync('src/components/Header.tsx', 'utf8');
  assert.equal(header.includes('PWAInstallButton'), false);

  const mapSrc = fs.readFileSync('src/components/JaipurVenueMap.tsx', 'utf8');
  assert.equal(mapSrc.toLowerCase().includes('aistudio'), false);

  const adminSrc = fs.readFileSync('src/components/AdminDashboardView.tsx', 'utf8');
  assert.equal(adminSrc.includes('Grant QR Scan'), false);
  assert.equal(adminSrc.includes('Revoke QR Scan'), false);
  assert.equal(adminSrc.includes('handleToggleQrScanPermission'), false);

  const workerSrc = fs.readFileSync('worker/index.ts', 'utf8');
  assert.ok(workerSrc.includes('EVENT_PHOTOS'));
  assert.ok(workerSrc.includes('verifyFirebaseIdToken'));
  assert.ok(workerSrc.includes('detectImageFormat'));
  assert.ok(rules.includes('function isValidGalleryImages(items)'));
  assert.ok(rules.includes("'coverImageUrl', 'galleryImages'"));
});

test('r2Media: validates URLs, R2 object keys, raw image files, and normalizes gallery items', async () => {
  const {
    isValidEventPhotoUrl,
    normalizeEventPhotos,
    sanitizeEventPhotoKey,
    slugifyEventMediaPrefix,
    validateRawImageFile,
    EVENT_PHOTO_MAX_COUNT,
  } = await import('./r2Media');

  assert.equal(isValidEventPhotoUrl('https://jashnika.workers.dev/api/media/files/events/kite/12345678-abcd.webp'), true);
  assert.equal(isValidEventPhotoUrl('/api/media/files/events/kite-2027/12345678-abcd.webp'), true);
  assert.equal(isValidEventPhotoUrl('javascript:alert(1)'), false);
  assert.equal(isValidEventPhotoUrl('data:image/png;base64,AAAA'), false);
  assert.equal(isValidEventPhotoUrl('http://insecure.example/a.jpg'), false);
  assert.equal(isValidEventPhotoUrl('https://user:pass@evil.example/a.jpg'), false);
  assert.equal(isValidEventPhotoUrl('/api/media/files/events/../secret/12345678.webp'), false);

  assert.equal(sanitizeEventPhotoKey('events/kite-2027/12345678-abcd.webp'), 'events/kite-2027/12345678-abcd.webp');
  assert.equal(sanitizeEventPhotoKey('events/../hack/12345678.webp'), '');
  assert.equal(sanitizeEventPhotoKey('events/kite/evil.svg'), '');

  assert.equal(slugifyEventMediaPrefix('Royal Wedding 2027!'), 'royal-wedding-2027');

  assert.equal(validateRawImageFile({ type: 'image/webp', size: 1024, name: 'ok.webp' }), null);
  assert.equal(validateRawImageFile({ type: 'image/jpeg', size: 2048, name: 'ok.jpg' }), null);
  assert.ok(validateRawImageFile({ type: 'image/svg+xml', size: 1024, name: 'bad.svg' }));
  assert.ok(validateRawImageFile({ type: 'image/svg+xml', size: 1024, name: 'spoof.png' }));
  assert.equal(validateRawImageFile({ type: '', size: 1024, name: 'fallback.webp' }), null);
  assert.ok(validateRawImageFile({ type: 'image/png', size: 9 * 1024 * 1024, name: 'huge.png' }));
  assert.ok(validateRawImageFile({ type: 'image/png', size: 0, name: 'empty.png' }));

  const many = Array.from({ length: 12 }, (_, i) => ({
    url: `https://example.com/photo-${i}.webp`,
    key: i === 0 ? 'events/kite/12345678-abcd.webp' : 'bad-key.svg',
    caption: `  Photo ${i}  `,
  }));
  const normalized = normalizeEventPhotos([
    ...many,
    { url: 'javascript:alert(1)', caption: 'blocked' },
    { url: 'https://example.com/photo-0.webp', caption: 'duplicate' },
  ]);
  assert.equal(normalized.length, EVENT_PHOTO_MAX_COUNT);
  assert.equal(normalized[0].key, 'events/kite/12345678-abcd.webp');
  assert.equal(normalized[1].key, undefined);
  assert.equal(normalized[0].caption, 'Photo 0');
});

test('regression guards: strict single-role isolation and no silent staff permission failures', () => {
  const authCtx = fs.readFileSync('src/contexts/AuthContext.tsx', 'utf8');
  assert.ok(authCtx.includes('!isAdmin && !isDeactivated && staffRecord && staffRecord.active'));
  assert.ok(authCtx.includes('accessReqIdRef'));
  assert.ok(authCtx.includes('popupInFlightRef'));

  const roleLogin = fs.readFileSync('src/components/RoleLoginView.tsx', 'utf8');
  assert.ok(roleLogin.includes('actualRole === portalRole'));
  assert.ok(roleLogin.includes('Wrong Portal — Role Blocked'));

  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  assert.ok(appSrc.includes("user && !isDeactivated && role === 'customer'"));
  assert.ok(appSrc.includes("user && !isDeactivated && role === 'staff'"));
  assert.ok(appSrc.includes("user && !isDeactivated && role === 'admin'"));
  assert.ok(appSrc.includes("if (role !== 'customer')"));

  const staffSrc = fs.readFileSync('src/components/StaffDashboardView.tsx', 'utf8');
  assert.ok(staffSrc.includes("hasPermission('refunds.process')"));
  assert.ok(staffSrc.includes('moduleErrors'));
  assert.ok(staffSrc.includes('Cancel &amp; Refund'));

  const adminSrc = fs.readFileSync('src/components/AdminDashboardView.tsx', 'utf8');
  assert.ok(adminSrc.includes("setStaffTitle('Event Staff');"));
  assert.ok(adminSrc.includes('setStaffPerms([]);'));
  assert.ok(adminSrc.includes('isProtectedAdminRow'));
  assert.ok(adminSrc.includes('(YOU · ADMIN)'));
  assert.ok(adminSrc.includes('(OWNER / ADMIN)'));
});

test('regression guards: cancel, refund, and delete rules stay split, null-safe, and clearly diagnosed', () => {
  const rules = fs.readFileSync('firestore.rules', 'utf8');
  const bookingSection = rules.split('// ---------- /bookings/{bookingId} ----------')[1].split('// ---------- /consents/{consentId}')[0];
  const updateMatches = bookingSection.match(/allow update:/g) || [];
  assert.equal(updateMatches.length, 2, 'bookings allow update must stay split into 2 blocks to avoid Firestore AST overflow');
  assert.ok(rules.includes("ex.refundStatus == null || ex.refundStatus == '' || ex.refundStatus in ['none', 'requested']"));
  assert.ok(rules.includes("(!('checkedInSlots' in ex) || ex.checkedInSlots == null || ex.checkedInSlots.size() == 0)"));
  assert.ok(rules.includes("(!('checkedInSlots' in existing()) || existing().checkedInSlots == null || existing().checkedInSlots.size() == 0)"));
  assert.ok(rules.includes('incoming().totalSold is int && incoming().totalSold >= 0'));
  assert.ok(rules.includes('incoming().soldCount is int && incoming().soldCount >= 0'));

  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  assert.ok(appSrc.includes('fetchBookingsForEvent(event.id, null)'));

  const svcSrc = fs.readFileSync('src/lib/firestoreService.ts', 'utf8');
  assert.ok(svcSrc.includes('normalizeCheckedInSlots(currentBooking).length > 0'));
  assert.ok(svcSrc.includes('normalizeCheckedInSlots(current).length > 0'));

  const errSrc = fs.readFileSync('src/lib/firestoreError.ts', 'utf8');
  assert.ok(errSrc.includes("if (op === 'delete')"));
  assert.ok(rules.includes('&& (isAdmin() || isBookingCancelRestoreValid(bookingId, ex))'));
  const eventsAction1 = rules.split('// Action 1: Admin or events.manage staff updates event details / status')[1].split('// Action 2:')[0];
  assert.ok(
    eventsAction1.indexOf("'minPrice', 'totalCapacity', 'updatedAt'") < eventsAction1.indexOf('&& isValidEvent(incoming())'),
    'events Action 1 must check affectedKeys before isValidEvent'
  );
  const tiersSection = rules.split('// ---------- /events/{eventId}/tiers/{tierId} ----------')[1].split('// ---------- /bookings/{bookingId} ----------')[0];
  const tiersUpdate = tiersSection.split('allow update:')[1];
  assert.ok(
    tiersUpdate.indexOf("'name', 'description', 'price', 'capacity', 'maxPerOrder', 'sortOrder'") < tiersUpdate.indexOf('&& isValidTier(incoming(), eventId)'),
    'tiers Action 1 must check affectedKeys before isValidTier'
  );
});
