# Application Architecture — JASHNIKA EVENTS

> **Historical Snapshot Notice:** This document was originally audited against baseline commit `898fc67`. Since then, PRs #1–#3 and subsequent fixes resolved several cited items (public pricing, TBA mode, hash routing, legal & partner views, payment gateway plugin in `manual_preview` mode, WebP image compression, `firebase.json` + `firestore.indexes.json`, hardened `firestore.rules` with `isStaff()` claims and `highlights[0..7]` validation, removal of `DRAFT_firestore.rules` and `ensureCuratedEventPublished`, formula-safe CSV export, PII-free `handleFirestoreError`, and removal of unused legacy packages). See [`../README.md`](../README.md) and [`../SECURITY.md`](../SECURITY.md) for current state.

> **Scope:** Describes the **verified implementation at commit `898fc67`**, not the target architecture proposed in PRD v1.0 Section 17.

## High-Level System Overview

JASHNIKA EVENTS is a **serverless, client-only Single Page Application (SPA) and Progressive Web App (PWA)** built with React 19, TypeScript 7, Vite 8, and Tailwind CSS v4. It connects directly from the browser to Google Cloud Firebase (Authentication & Cloud Firestore) and Google Maps.

There is **no custom backend server**, **no REST/GraphQL API**, **no background job worker**, **no payment gateway**, **no email/SMS/WhatsApp integration**, and **no file upload/storage backend**.

```mermaid
flowchart LR
    Browser["Browser / Mobile PWA\n(React 19 + Vite 8 + Workbox)"]
    Local["localStorage\n(catalog cache + Places cache/backoff)"]
    Auth["Firebase Auth\n(Google Sign-In popup)"]
    FS["Cloud Firestore\n(named database + firestore.rules)"]
    Maps["Google Maps JS API / Embed iframe\n(@vis.gl/react-google-maps)"]
    Pages["GitHub Pages CDN\n(static dist/ bundle)"]

    Pages --> Browser
    Browser <--> Local
    Browser <--> Auth
    Browser <--> FS
    Browser --> Maps
```

## Main Entry Points

| File | Responsibility |
| --- | --- |
| `index.html` | HTML shell, SEO/OG/PWA meta tags, DNS prefetch & preconnect hints, async Google Fonts (`Cormorant Garamond`, `Manrope`, `IBM Plex Mono`), mounts `/src/main.tsx`. |
| `src/main.tsx` | Registers Workbox service worker (`virtual:pwa-register`), installs global `window.gm_authFailure` and `console.error` tap for Maps quota errors, mounts `<App />` into `#root`. |
| `src/App.tsx` | Root wrapper (`ErrorBoundary` → `AuthProvider` → `ToastProvider` → `JashnikaApp`), state-based view routing, data loading, `localStorage` catalog cache, lazy view loading, and footer/offline chrome. |
| `src/index.css` | Tailwind CSS v4 `@import "tailwindcss"`, `@theme` color/font tokens, keyframe animations, `prefers-reduced-motion`, and `@media print` pass rule (`#printable-pass`). |

## Frontend Architecture

### View Routing (State-Based — No URL Router)

`App.tsx` manages navigation via React state (`activeView: AppView`), where `AppView = 'program' | 'detail' | 'tickets' | 'organizer'`:

- **`program` (`ProgramView`)** — eagerly loaded. Displays marquee hero, prestige utility ribbon, 3 experience pillars, `HorizontalMomentsStrip`, 3-step guest flow, category/city/search/sort filter bar, editorial event cards, calendar schedule, pre-login CTA, `JaipurVenueMap` (lazy), `QuerySection`, and organizer spotlight.
- **`detail` (`EventDetailView`)** — lazy loaded via `React.lazy`. Displays `EventGalleryCarousel`, metadata, `JaipurVenueMap` (lazy), and reservation sidebar with live tier subscription (`subscribeEventTiers`) and auth-gated tariffs.
- **`tickets` (`MyTicketsView`)** — lazy loaded. Displays attendee's booking history with `all | upcoming | past` filters, cancellation/refund trigger, and `DigitalPassModal` launcher.
- **`organizer` (`OrganizerConsoleView`)** — lazy loaded. 4-tab console (`overview | events | guests | queries`), quick check-in bar, CSV export, lazy `EventEditorModal`, and lazy `QrScannerModal`.

> **Routing limitation:** No URL segments, history API pushState, shareable event deep links, or browser back/forward navigation exist (`TODO-FEAT-07`).

### State Management

There is **no** Redux, Zustand, TanStack Query, or external state store:

- **React Contexts (`src/contexts/`):**
  - `AuthContext.tsx` — exposes `{ user, authReady, signingIn, signInWithGoogle, logout }`. Subscribes to `onAuthStateChanged` and triggers `syncUserProfile(user)`.
  - `ToastContext.tsx` — ephemeral notification stack (max 3 visible, auto-dismiss 4.5 s info/success or 9 s error, `aria-live="polite"`).
- **Local React State (`App.tsx`):** owns `cloudEvents`, `selectedEventId`, `activeTiers`, `myBookings`, `organizerEvents`, `organizerBookings`, `queries`, `filters`, `activePass`, and loading/error flags.
- **Browser `localStorage`:**
  - `jashnika_catalog_cache_v1` (`src/App.tsx:66`) — caches published events for 24 hours.
  - `jashnika_place_v1:<query>` (`src/components/JaipurVenueMap.tsx:63`) — caches resolved Places API (New) coordinates/addresses for 7 days.
  - `jashnika_places_backoff_v1` (`src/components/JaipurVenueMap.tsx:36`) — suppresses Places SDK calls for 30 minutes after lookup failure/quota error, switching to iframe embed fallback.

### Hooks (`src/hooks/`)

- `useOnlineStatus.ts` — wraps `navigator.onLine` + `online`/`offline` events.
- `usePWAInstall.ts` — listens to `beforeinstallprompt`, `appinstalled`, standalone display mode, and iOS UA detection.

### Module Responsibilities (`src/lib/`)

| File | Responsibility |
| --- | --- |
| `firebase.ts` | Initializes Firebase App, named Cloud Firestore (`db`), Firebase Auth (`auth`), and `GoogleAuthProvider` (`prompt: 'select_account'`). |
| `firestoreService.ts` | All Firestore CRUD, queries, real-time tier listener, transactions (booking, cancel, delete booking), batched writes (event+tiers, seed, bulk delete), and query management. |
| `firestoreError.ts` | `OperationType` enum, `handleFirestoreError` (logs/throws JSON with `authInfo` — see `TODO-SEC-07`), and `parseFriendlyError` user-facing error mapper. |
| `domain.ts` | Pure business logic: pricing formula (`calculatePricing`), INR & IST formatters, category/refund labels, QR code parsing, availability math, filter/sort, booking code generator, form validators, organizer metrics, slugifier, CSV builder. |
| `domain.test.ts` | 9 pure unit tests using `node:test` + `node:assert/strict`. |
| `seedData.ts` | `CURATED_PROGRAM` array (6 Jaipur Lalkothi events) and `buildPreviewEvents()` fallback generator. |
| `artwork.ts` | Static ES imports of 36 JPEG images, `ARTWORK_MAP`, `ARTWORK_OPTIONS`, 6 isolated 5-photo event galleries, 6 legacy single slides, `getEventGallery()`, and `HOME_SHOWCASE_GALLERY` (12 slides). |

## Key Data Flows

### 1. Public Catalog Load & Preview Fallback
1. `App.tsx` reads `jashnika_catalog_cache_v1` from `localStorage` if `< 24h` old.
2. `loadCatalog()` calls `fetchPublishedEvents()` (`where('status', '==', 'published')`, `limit(50)`).
3. If Firestore returns `>= 1` event, live cloud events are rendered and cached.
4. If Firestore returns `0` events **or fails with an error**, `cloudEvents` stays empty and `App.tsx` renders `previewBundle.events` from `seedData.ts` with `isPreview: true` (`TODO-UI-02`).

### 2. Reservation / Booking Flow (No Real Payment)
1. User opens `EventDetailView`; `subscribeEventTiers()` listens to `events/{eventId}/tiers` (`limit(10)`).
2. Unauthenticated users see tier names and availability status labels only; prices and checkout form are hidden until Google Sign-In.
3. On submit, client validates inputs (`validateBookingForm`).
4. If `selectedEvent.isPreview`, `App.tsx:320` calls `ensureCuratedEventPublished(selectedEvent.id, user.uid)`, publishing the event with the **booking user as `organizerId`** (`TODO-SEC-02`).
5. `createBookingTransaction()` runs a Firestore transaction:
   - Reads event (checks `status == 'published'`) and tier (checks remaining capacity and `maxPerOrder`).
   - Recomputes `calculatePricing(tierData.price, quantity)` (`subtotal`, 4% `serviceFee`, 18% GST `taxAmount`, `totalAmount`).
   - Writes `bookings/{bookingId}` (`status: 'confirmed'`), increments `tier.soldCount`, increments `event.totalSold`, sets `lastBookingId` on both.
   - `firestore.rules` verifies math, price snapshot, `maxPerOrder`, `email_verified`, and atomic `lastBookingId` coupling via `getAfter`/`existsAfter`.
6. Opens `DigitalPassModal` with `PassQrCode` encoding `${booking.bookingCode}|${booking.eventId}`.

### 3. Cancellation & Refund Flow (State Flag Only)
- **Attendee:** `cancelBookingTransaction(booking, 'attendee')` atomically sets `status: 'cancelled'`, `refundStatus: 'requested'`, `refundAmount: totalAmount`, `cancelledBy: 'attendee'`, and decrements `tier.soldCount` and `event.totalSold`.
- **Organizer direct cancel:** `cancelBookingTransaction(booking, 'organizer')` sets `refundStatus: 'refunded'`, `refundedAt: serverTimestamp()`, and restores inventory.
- **Organizer approve requested refund:** `issueBookingRefund(booking)` runs `updateDoc` setting `refundStatus: 'refunded'`, `refundAmount: booking.totalAmount`, `refundedAt: serverTimestamp()`.
- No external payment gateway refund call exists.

### 4. QR Check-In Flow
- `QrScannerModal` supports camera (`getUserMedia` + `requestAnimationFrame` + `jsQR`), uploaded QR image (`FileReader` + canvas + `jsQR`, purely client-side), and manual code entry.
- `extractBookingCodeFromQr()` strips everything after `|` (`TODO-BUG-02`).
- Matches against the in-memory `bookings` array (capped at `limit(250)` — `TODO-BUG-03`).
- Calls `checkInBooking(bookingId)` (`updateDoc` setting `status: 'checked_in'`, `checkedInAt: serverTimestamp()`). Note: UI currently displays success even if `App.tsx` catches an error (`TODO-BUG-01`).

### 5. Customer Query Flow
- Public `QuerySection` submits via `submitQuery()` directly to `/queries/{queryId}` (no auth, no rate limit, no spam protection).
- Organizer Console fetches up to 200 queries via `fetchQueries()` (rules currently allow **any** signed-in user — `TODO-SEC-01`).
- Replies save text inside Firestore; sending an actual email or WhatsApp message relies on manual `mailto:` and `https://wa.me/` links opened by the organizer.

### 6. Google Maps & Quota Defense
- `JaipurVenueMap` uses `IntersectionObserver` (`rootMargin: '400px 0px'`) to lazy-mount the map.
- If `VITE_GOOGLE_MAPS_API_KEY` is present and not backed off, it renders `@vis.gl/react-google-maps` with `Places API (New)` `searchByText` (using `mapId="DEMO_MAP_ID"`).
- On missing key, lookup failure, or `gmp-quota-exceeded` event (`main.tsx`), it sets a 30-minute backoff flag and falls back to a public `https://maps.google.com/maps?...&output=embed` iframe.

## PWA & Caching Architecture

Configured via `vite-plugin-pwa` in `vite.config.ts`:
- `registerType: 'autoUpdate'`, relative manifest (`id: './'`, `start_url: './'`, `scope: './'`).
- Precache glob: `**/*.{js,css,html,ico,png,svg,woff,woff2}`, ignoring `node_modules` and `src/assets`.
- `maximumFileSizeToCacheInBytes: 5 * 1024 * 1024` (5 MB).
- Runtime caches:
  - Google Fonts stylesheets (`CacheFirst`, max 10, 365 days).
  - Google Fonts webfonts (`CacheFirst`, max 30, 365 days).
  - `.jpg/.jpeg/.webp` images (`StaleWhileRevalidate`, max 40, 30 days).
- `devOptions.enabled: true` (`TODO-INFRA-03`).
- `build.rollupOptions.output.manualChunks` splits `firebase-vendor`, `maps-vendor`, `qr-vendor`, `icons-vendor`, and `react-vendor`.
- Custom `copy-unbundled-src-assets` plugin copies all of `src/assets` into `dist/src/assets` (`TODO-PERF-02`).

## Background Jobs, Scheduled Tasks & Uploads

- **Background jobs / queues / cron:** None exist in this repository.
- **File uploads / cloud storage:** None exist. Although `storageBucket` is configured in `firebase-applet-config.json`, Firebase Storage SDK is never imported. QR image upload in `QrScannerModal.tsx` decodes images strictly in browser memory.
- **Payments & webhooks:** None exist.
