# JASHNIKA EVENTS (`exm645/Kiteevents`)

> **Repository Status (`main` — 27 December 2026):** Includes the **Jaipur Nocturne Atelier theme** (warm obsidian-espresso, saffron-gold, and Jaipur rose-crimson), **swipe-only carousels with true edge-to-edge fullscreen**, **honest TBA placeholders** for Kite Festival 2027, **public pricing** (login only at booking), **hash routing + SEO** (`robots.txt`, `sitemap.xml`, `Organization` JSON-LD), **Legal & Policy pages**, **Partner/Sponsor/Stall/Artist enquiry hub**, a **pluggable Payment Gateway slot** ([`docs/PAYMENT_GATEWAY_PLUGIN.md`](docs/PAYMENT_GATEWAY_PLUGIN.md)), hardened `firestore.rules` with `isStaff()` claims, `firebase.json` + `firestore.indexes.json`, compressed WebP assets (~4.7 MB), and removal of unused legacy packages and `DRAFT_firestore.rules`. Latest verified checks: `tsc --noEmit` (0 errors), `npx eslint firestore.rules` (0 errors), `npm test` (20/20 pass), `vite build` (0 errors).

## Project Overview

JASHNIKA EVENTS is a client-side React + TypeScript Single Page Application (SPA) and Progressive Web App (PWA) backed directly by Google Cloud Firebase Authentication (Google Sign-In) and Cloud Firestore. It provides:

- **Public event discovery (`ProgramView`)** showcasing 6 curated Jaipur preview/seed events, led by *Kite Festival 2027* (date, venue, capacity & price marked **TBA**), with public pricing, category filtering, search, venue map, gallery strips, and a public customer inquiry form.
- **Event detail & reservation (`EventDetailView`)** with per-event 5-photo WebP carousels, transparent public pricing and fee/GST breakdowns (sign-in required only when booking), live Firestore tier subscriptions, atomic reservation transactions (4% fee + 18% GST), and a pluggable payment gateway slot currently running in safe **`manual_preview`** mode (no real money charged).
- **Partners & Legal views (`PartnersView`, `LegalPolicyView`)** supporting sponsor/stall/artist/corporate/press enquiries and draft Privacy, Terms, Refund, and Event Rules pages routed via hash URLs (`#/partners`, `#/privacy`, `#/terms`, `#/refund-policy`, `#/event-rules`).
- **Attendee Pass Wallet (`MyTicketsView` & `DigitalPassModal`)** for viewing confirmed/past passes, displaying printable QR passes (`JSK-XXXX-XXXX` / legacy `VSP-XXXX-XXXX`), and submitting cancellations with refund requests.
- **Organizer Console (`OrganizerConsoleView`, `EventEditorModal`, `QrScannerModal`)** for creating/editing/duplicating/deleting events, inspecting bookings, scanning QR passes via camera/image/manual input, checking guests in/out, marking refunds complete, exporting formula-safe guest CSV, and (for staff claims) replying to customer inquiries and running one-time demo seeding.

> **Important Pre-Launch Caveat:** The repository runs in safe **`manual_preview`** payment mode (no live card/UPI charges), *Kite Festival 2027* details remain **TBA**, and legal policy pages carry a Draft Template Notice. This repository is **not yet production-ready for live paid ticketing** until a server-side payment backend and legal/CA review are complete. See [`docs/PAYMENT_GATEWAY_PLUGIN.md`](docs/PAYMENT_GATEWAY_PLUGIN.md), [`docs/KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md), and [`TODO.md`](TODO.md).

## Verified Technology Stack

| Layer | Technology | Declared (`package.json`) | Verification |
| --- | --- | --- | --- |
| UI Framework | React / React DOM | `^19.0.1` | Imported across `src/` |
| Language | TypeScript | `^7.0.2` | `tsconfig.json`, `.ts`/`.tsx` files |
| Build Tool | Vite | `^8.3.0` | `vite.config.ts` |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) | `^4.3.3` | `src/index.css`, `vite.config.ts` |
| PWA / Offline | `vite-plugin-pwa` (Workbox) | `^2.0.0` | `vite.config.ts`, `src/main.tsx` |
| Auth & Database | Firebase JS SDK (Auth + Firestore) | `^13.5.1` | `src/lib/firebase.ts`, `src/lib/firestoreService.ts` |
| Maps | `@vis.gl/react-google-maps` | `^1.10.2` | `src/components/JaipurVenueMap.tsx` |
| QR Generation / Scan | `qrcode` / `jsqr` | `^1.5.4` / `^1.4.0` | `PassQrCode.tsx`, `QrScannerModal.tsx` |
| Icons | `lucide-react` | `^0.546.0` | Imported across components |
| Rules Linting | `@firebase/eslint-plugin-security-rules` | `^0.0.2` | `eslint.config.js` |
| Unit Tests | Node built-in `node:test` + `node:assert/strict` | N/A (runtime built-in) | `src/lib/domain.test.ts` (run via `npm test`) |
| Hosting / CI | GitHub Pages + GitHub Actions | N/A | `.github/workflows/deploy-pages.yml` |
| Runtime (local VM) | Node.js `v22.23.5`, npm `12.2.2`, Bun `1.2.14` | N/A | Verified in dev environment |

> **Lockfile Note:** `bun.lock` uses `lockfileVersion: 2` (incompatible with Bun `1.2.14`) and still lists removed legacy dependencies (`@google/genai`, `dotenv`, `express`). CI uses `npm install --legacy-peer-deps --no-audit --no-fund`.

## Repository Layout

```text
.
├── .github/workflows/deploy-pages.yml   # GitHub Pages CI/CD build & deploy
├── .gmp_cache/                          # Cached Google Maps Platform skill docs
├── .env.example                         # Optional Maps & Payment plugin env var template
├── .gitignore                           # Ignores node_modules, dist, dev-dist, .env*
├── bun.lock                             # Committed Bun lockfile (v2; out of sync with package.json)
├── eslint.config.js                     # ESLint config for Firebase security rules
├── firebase.json                        # Firebase Firestore database/rules/indexes config
├── firebase-applet-config.json          # Committed Firebase client config (see SECURITY.md)
├── firebase-blueprint.json              # JSON schema blueprint for Firestore collections
├── firestore.indexes.json               # Composite Firestore indexes for bookings queries
├── firestore.rules                      # Hardened Firestore security rules
├── index.html                           # SPA HTML entry point, fonts, meta tags, JSON-LD
├── metadata.json                        # App metadata ("JASHNIKA EVENTS")
├── package.json                         # Dependencies and npm scripts
├── public/                              # PWA icons, logo, favicon, robots.txt, sitemap.xml
├── security_spec.md                     # Firestore security specification (aligned with firestore.rules)
├── src/
│   ├── App.tsx                          # Root state machine, data loading, hash routing
│   ├── main.tsx                         # SW registration, Maps quota listener, root mount
│   ├── index.css                        # Tailwind v4 theme tokens, print & animation styles
│   ├── types.ts                         # Domain TypeScript interfaces & union types
│   ├── assets/images/                   # 36 WebP images (~4.7 MB total)
│   ├── components/                      # 21 UI components (views, modals, map, QR, PWA, legal, partners)
│   ├── contexts/                        # AuthContext (with isStaff claim check), ToastContext
│   ├── hooks/                           # useOnlineStatus, usePWAInstall
│   └── lib/                             # domain, domain.test, router, firebase, firestoreService,
│                                        # firestoreError, artwork, seedData, payments/
├── tsconfig.json                        # TypeScript compiler config (noEmit: true)
└── vite.config.ts                       # Vite + Tailwind v4 + VitePWA config
```

## Installation & Development Setup

Full instructions and caveats are in [`docs/ENVIRONMENT_SETUP.md`](docs/ENVIRONMENT_SETUP.md).

### Prerequisites

- Node.js 22 (matches `.github/workflows/deploy-pages.yml`)
- npm or Bun (note: committed `bun.lock` requires a Bun version supporting `lockfileVersion: 2`)
- Optional for live map SDK: `VITE_GOOGLE_MAPS_API_KEY` (falls back to iframe embed when unset)
- Optional for live payments: `VITE_PAYMENT_PROVIDER`, `VITE_RAZORPAY_KEY_ID`, `VITE_PAYMENT_API_BASE_URL` (falls back safely to `manual_preview` when unset)

### Install Dependencies

Using npm (matches `.github/workflows/deploy-pages.yml`):

```bash
npm install --legacy-peer-deps
```

### Run Locally

```bash
npm run dev
```

Starts Vite dev server on `http://0.0.0.0:3000` (defined in `package.json`).

### Available Scripts (`package.json`)

| Script | Command | Notes |
| --- | --- | --- |
| `dev` | `vite --port=3000 --host=0.0.0.0` | Local dev server with PWA `devOptions.enabled: true` |
| `build` | `vite build` | Production build to `dist/` with relative `./` base path |
| `preview` | `vite preview` | Preview built `dist/` bundle |
| `clean` | `rm -rf dist` | Removes build output |
| `lint` | `tsc --noEmit` | Runs TypeScript check only (run `npx eslint firestore.rules` separately for rules) |
| `test` | `bun test src/lib/domain.test.ts` | Runs domain, routing, TBA, and payment plugin unit tests |

### Run Existing Unit Tests & Rules Lint

```bash
npm test
npx eslint firestore.rules
```

## Detailed Documentation Index

### Root Documents

- [`TODO.md`](TODO.md) — Prioritized (`P0`–`P4`) structured backlog mapped to code & PRD gaps
- [`CHANGELOG.md`](CHANGELOG.md) — Chronological history derived from Git commits (`1af069b` → `898fc67`)
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — Branching, coding standards, PR checklist, documentation drift rules
- [`SECURITY.md`](SECURITY.md) — Security posture, audited checklist, vulnerability disclosure, secret rules
- [`security_spec.md`](security_spec.md) — Pre-existing Phase 0 Vespera spec (preserved unmodified; see drift notes in `SECURITY.md`)

### `docs/` Handover System

- [`docs/DEVELOPER_HANDOVER.md`](docs/DEVELOPER_HANDOVER.md) — End-to-end onboarding & handover guide (start here for new developers)
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Component hierarchy, state routing, data flows, PWA/Maps design
- [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md) — Cloud Firestore collections, fields, invariants, blueprint vs rules drift
- [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md) — Why no REST/GraphQL API exists + full `firestoreService.ts` SDK contract
- [`docs/AUTHENTICATION_AUTHORIZATION.md`](docs/AUTHENTICATION_AUTHORIZATION.md) — Firebase Auth flow, ownership model, missing RBAC, `/queries` gap
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — GitHub Pages CI/CD pipeline, Firebase rules gaps, rollback & backup notes
- [`docs/TESTING_GUIDE.md`](docs/TESTING_GUIDE.md) — Current test suite, verified run results, PRD AC01–AC12 coverage matrix
- [`docs/ENVIRONMENT_SETUP.md`](docs/ENVIRONMENT_SETUP.md) — Env vars by name only, local setup, Firebase/Maps prerequisites
- [`docs/DEPENDENCY_INVENTORY.md`](docs/DEPENDENCY_INVENTORY.md) — All 26 declared dependencies, versions, usage, and unused packages
- [`docs/KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md) — Verified bugs, rule mismatches, and PRD compliance conflicts
- [`docs/TECHNICAL_DEBT.md`](docs/TECHNICAL_DEBT.md) — Architectural, bundle/asset, lockfile, and maintainability debt
