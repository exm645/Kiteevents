# Changelog

All notable changes verified from Git history on branch `main` (commit `1af069b` through `898fc67`). No semantic version releases or Git tags exist (`git tag -l` returned empty; `package.json` version remains `0.0.0`).

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) conventions where applicable, mapped directly to verified commit hashes and dates.

## [Unreleased] — Current `HEAD` (`898fc67`)

### Added (Documentation-Only Handover Audit — Working Tree)
- Added root handover documentation: `README.md`, `TODO.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`.
- Added detailed handover documentation under `docs/`: `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, `AUTHENTICATION_AUTHORIZATION.md`, `DEPLOYMENT.md`, `TESTING_GUIDE.md`, `ENVIRONMENT_SETUP.md`, `DEPENDENCY_INVENTORY.md`, `KNOWN_ISSUES.md`, `TECHNICAL_DEBT.md`, `DEVELOPER_HANDOVER.md`.
- Application source code, Firestore rules, dependencies, and configuration files were preserved untouched.

### Commit History (`main`)

#### 2026-12-27 — `898fc67`
- **Title:** `feat(bookings): enable auto-publishing for preview events and improve UX`
- **Summary:**
  - Enabled automatic publishing of curated preview events when a user books a preview event (`src/App.tsx`, `src/lib/firestoreService.ts` → `ensureCuratedEventPublished`). **Security note:** This allows the first attendee who books a preview event to become its `organizerId` (tracked as `TODO-SEC-02`).
  - Added 18 new event gallery JPEG images under `src/assets/images/` (bringing total to 36 JPEGs / ~35 MB) and expanded `src/lib/artwork.ts` with isolated per-event 5-photo galleries.
  - Added quota backoff handling (`jashnika_places_backoff_v1`, 30-min TTL) in `src/components/JaipurVenueMap.tsx`.
  - Refined UI and ticket defaults across `EventDetailView.tsx`, `EventEditorModal.tsx`, `OrganizerConsoleView.tsx`, `ProgramView.tsx`, and `seedData.ts`.

#### 2026-12-27 — `cc5a188`
- **Title:** `refactor(performance): optimize bundle size, assets, and styling`
- **Summary:**
  - Added Rollup `manualChunks` vendor splitting in `vite.config.ts` (`firebase-vendor`, `maps-vendor`, `qr-vendor`, `icons-vendor`, `react-vendor`).
  - Added DNS prefetch, preconnect, and async Google Fonts preload hints in `index.html`.
  - Added `EventGalleryCarousel.tsx`, `HorizontalMomentsStrip.tsx`, and `ScrollProgressBar.tsx`.
  - Added 6 Jaipur JPEG assets under `src/assets/images/` and updated `artwork.ts`, `firebase-blueprint.json`, `firestore.rules`, `OrganizerConsoleView.tsx`, and `firestoreService.ts`.

#### 2026-12-27 — `f114077`
- **Title:** `fix(pwa): improve service worker updates and relative manifest paths`
- **Summary:**
  - Added `dev-dist/` to `.gitignore` and removed committed `dev-dist/sw.js` and `dev-dist/workbox-b1bafff1.js`.
  - Added `registration.update()` check in `src/main.tsx`.
  - Updated `vite.config.ts` PWA manifest relative path handling.

#### 2026-12-27 — `f8fcf08`
- **Title:** `feat(vite): improve base path resolution and PWA manifest for GitHub Pages`
- **Summary:**
  - Added dynamic `--base=` and `GITHUB_PAGES_BASE` handling in `vite.config.ts`.
  - Updated `.github/workflows/deploy-pages.yml` to pass `GITHUB_PAGES_BASE`, generate `dist/404.html`, and add `dist/.nojekyll`.

#### 2026-12-27 — `7aea703`
- **Title:** `feat(pwa): add Progressive Web App support and offline capabilities`
- **Summary:**
  - Added `vite-plugin-pwa`, Workbox caching rules, and icons under `public/` (`icon.svg`, `favicon-32x32.png`, `apple-touch-icon.png`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`).
  - Added `OfflineIndicator.tsx`, `PWAInstallButton.tsx`, `useOnlineStatus.ts`, and `usePWAInstall.ts`.
  - Temporarily committed `dev-dist/` artifacts (later removed in `f114077`).

#### 2026-12-27 — `1aae9ce`
- **Title:** `refactor: rebrand application to Jashnika Events`
- **Summary:**
  - Rebranded from *Vespera* to *JASHNIKA EVENTS* (Lalkothi, Jaipur), introducing `JSK-XXXX-XXXX` booking codes while retaining `VSP-` regex compatibility.
  - Added `JaipurVenueMap.tsx`, `QrScannerModal.tsx`, `QuerySection.tsx`, `Reveal.tsx`, and `.gmp_cache/`.
  - Added `/queries/{queryId}` rules and refund fields (`refundStatus`, `refundAmount`, `refundedAt`, `cancelledBy`) to `firestore.rules` and `firebase-blueprint.json`. **Security note:** `/queries` rules lack admin role gating (`TODO-SEC-01`).
  - Added 6 event images and updated `domain.ts`, `domain.test.ts`, `seedData.ts`, `firestoreService.ts`, and UI components.

#### 2026-12-27 — `888c426`
- **Title:** `feat(ui): add Vespera design system enhancements and gate event tariffs behind authentication`
- **Summary:**
  - Hid ticket pricing and fee breakdown until users sign in with Google (`ProgramView.tsx`, `EventDetailView.tsx`). **PRD note:** See `TODO-UI-03`.
  - Enhanced visual styling in `src/index.css`.

#### 2026-12-26 — `2834a03`
- **Title:** `fix(auth): improve authentication error handling and resilience`
- **Summary:**
  - Added friendly Firebase Auth error translations in `src/lib/firestoreError.ts` and sign-in error banner in `src/App.tsx`.
  - Improved `ErrorBoundary.tsx` recovery UI and error copy button.

#### 2026-12-26 — `52149ab`
- **Title:** `ci: fix GitHub Pages build configuration`
- **Summary:**
  - Updated `.github/workflows/deploy-pages.yml` to support relative base paths and add `.nojekyll`.

#### 2026-12-26 — `48f935a`
- **Title:** `ci: add --legacy-peer-deps to npm install in pages workflow`
- **Summary:**
  - Added `--legacy-peer-deps` flag to `npm install` in `.github/workflows/deploy-pages.yml`.

#### 2026-12-26 — `c3a4a55`
- **Title:** `feat(build): configure GitHub Pages deployment and assets`
- **Summary:**
  - Added `.github/workflows/deploy-pages.yml` and dynamic base path logic in `vite.config.ts`.
  - Switched `src/lib/artwork.ts` to ES module imports so images bundle properly in production.

#### 2026-12-26 — `3ad5049`
- **Title:** `feat: initialize Vespera cultural events platform`
- **Summary:**
  - Initial application commit containing React + Vite + Tailwind v4 + Firebase Auth/Firestore architecture, `firestore.rules`, `DRAFT_firestore.rules`, `firebase-blueprint.json`, `firebase-applet-config.json`, `security_spec.md`, `bun.lock`, domain logic + 9 unit tests, 6 initial event images, and core UI components. Removed initial 11-line placeholder `README.md`.

#### 2026-12-26 — `1af069b`
- **Title:** `Initial commit`
- **Summary:**
  - Created repository with initial 11-line `README.md`.

## Breaking Changes / Known Security Changes
- None released as versioned tags yet. See `TODO-SEC-01`, `TODO-SEC-02`, `TODO-SEC-03`, and `docs/KNOWN_ISSUES.md` for pre-production breaking changes required before taking paid bookings (RBAC, payment gateway, paise currency migration, opaque QR tokens).
