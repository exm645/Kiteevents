# JASHNIKA EVENTS (`exm645/Kiteevents`)

> **Branch Status (`fix/audit-bugs-and-security` — 27 December 2026):** In addition to the initial baseline audit against commit `898fc67`, this working branch includes security/bug fixes, the **PRD Deep Plum / Magenta / Violet / Gold theme**, **honest TBA placeholders** for Kite Festival 2027, **public pricing** (login only at booking), **hash routing + SEO** (`robots.txt`, `sitemap.xml`, `Organization` JSON-LD), **Legal & Policy pages**, **Partner/Sponsor/Stall/Artist enquiry hub**, a **pluggable Payment Gateway slot** ([`docs/PAYMENT_GATEWAY_PLUGIN.md`](docs/PAYMENT_GATEWAY_PLUGIN.md)), removal of 6 unused packages (`express`, `@google/genai`, `dotenv`, `tsx`, `@types/express`, `autoprefixer`), and deletion of the stale `DRAFT_firestore.rules`. Latest verified checks: `tsc --noEmit` (0 errors), `npx eslint firestore.rules` (0 errors), `npm test` (19/19 pass), `vite build` (0 errors, 917 ms).

## Project Overview

JASHNIKA EVENTS is a client-side React + TypeScript Single Page Application (SPA) and Progressive Web App (PWA) backed directly by Google Cloud Firebase Authentication (Google Sign-In) and Cloud Firestore. It provides:

- **Public event discovery (`ProgramView`)** showcasing 6 curated Jaipur (Lalkothi) preview/seed events, led by *Kite Festival 2027*, with category filtering, search, venue map, gallery strips, and a public customer inquiry form.
- **Event detail & reservation (`EventDetailView`)** with per-event photo carousels, pricing hidden until sign-in, live Firestore tier subscriptions, atomic reservation transactions (4% fee + 18% GST), and instant QR pass issuance **without real payment processing**.
- **Attendee Pass Wallet (`MyTicketsView` & `DigitalPassModal`)** for viewing confirmed/past passes, displaying printable QR passes (`JSK-XXXX-XXXX` / legacy `VSP-XXXX-XXXX`), and submitting cancellations with refund requests.
- **Organizer Console (`OrganizerConsoleView`, `EventEditorModal`, `QrScannerModal`)** for creating/editing/duplicating/deleting events, inspecting bookings, scanning QR passes via camera/image/manual input, checking guests in/out, marking refunds complete, exporting guest CSV, and replying to customer inquiries.

> **Important Pre-Launch Caveat:** The current codebase publishes specific event details (e.g., *16 January 2027*, *Lalkothi Heritage Ground, Near Vidhan Sabha*, *₹500*, *200 passes*) and confirms bookings without collecting payment. Per the PRD v1.0 (Section 07 & Section 21), those event details remain provisional/unconfirmed and this repository is **not yet production-ready for paid ticketing**. See [`docs/KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md) and [`TODO.md`](TODO.md).

## Verified Technology Stack

| Layer | Technology | Declared (`package.json`) | Locked (`bun.lock`) | Verification |
| --- | --- | --- | --- | --- |
| UI Framework | React / React DOM | `^19.0.1` | `19.3.1` | Imported across `src/` |
| Language | TypeScript | `^7.0.2` | `7.1.2` | `tsconfig.json`, `.ts`/`.tsx` files |
| Build Tool | Vite | `^8.3.0` | `8.4.6` | `vite.config.ts` |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) | `^4.3.3` | `4.3.5` | `src/index.css`, `vite.config.ts` |
| PWA / Offline | `vite-plugin-pwa` (Workbox) | `^2.0.0` | `2.0.0` | `vite.config.ts`, `src/main.tsx` |
| Auth & Database | Firebase JS SDK (Auth + Firestore) | `^13.5.1` | `13.5.1` | `src/lib/firebase.ts`, `src/lib/firestoreService.ts` |
| Maps | `@vis.gl/react-google-maps` | `^1.10.2` | `1.10.2` | `src/components/JaipurVenueMap.tsx` |
| QR Generation / Scan | `qrcode` / `jsqr` | `^1.5.4` / `^1.4.0` | `1.5.4` / `1.4.0` | `PassQrCode.tsx`, `QrScannerModal.tsx` |
| Icons | `lucide-react` | `^0.546.0` | `0.546.0` | Imported across components |
| Rules Linting | `@firebase/eslint-plugin-security-rules` | `^0.0.2` | `0.0.2` | `eslint.config.js` |
| Unit Tests | Node built-in `node:test` + `node:assert/strict` | N/A (runtime built-in) | N/A | `src/lib/domain.test.ts` (9 passing under `bun test`) |
| Hosting / CI | GitHub Pages + GitHub Actions | N/A | N/A | `.github/workflows/deploy-pages.yml` |
| Runtime (local VM) | Node.js `v22.23.5`, npm `12.2.2`, Bun `1.2.14` | N/A | N/A | Verified in dev environment |

> **Declared but unused in `src/`:** `express`, `@google/genai`, `dotenv`, `tsx`, `@types/express`, and `autoprefixer` appear in `package.json` but are not imported anywhere in `src/` or `vite.config.ts`. See [`docs/DEPENDENCY_INVENTORY.md`](docs/DEPENDENCY_INVENTORY.md).

## Repository Layout

```text
.
├── .github/workflows/deploy-pages.yml   # GitHub Pages CI/CD build & deploy
├── .gmp_cache/                          # Cached Google Maps Platform skill docs
├── .env.example                         # Template env vars (GEMINI_API_KEY, APP_URL)
├── .gitignore                           # Ignores node_modules, dist, dev-dist, .env*
├── DRAFT_firestore.rules                # Earlier/out-of-sync draft rules (Vespera era)
├── bun.lock                             # Bun lockfile (no package-lock.json present)
├── eslint.config.js                     # ESLint config for Firebase security rules
├── firebase-applet-config.json          # Committed Firebase client config (see SECURITY.md)
├── firebase-blueprint.json              # JSON schema blueprint for Firestore collections
├── firestore.rules                      # Primary Firestore security rules file
├── index.html                           # SPA HTML entry point, fonts, meta tags
├── metadata.json                        # AI Studio metadata (still titled "Vespera")
├── package.json                         # Dependencies and npm scripts
├── public/                              # PWA icons, favicon, apple-touch-icon, SVG
├── security_spec.md                     # Pre-existing Vespera Phase 0 security spec (stale)
├── src/
│   ├── App.tsx                          # Root state machine, data loading, view routing
│   ├── main.tsx                         # SW registration, Maps quota listener, root mount
│   ├── index.css                        # Tailwind v4 theme tokens & keyframe animations
│   ├── types.ts                         # Domain TypeScript interfaces & union types
│   ├── assets/images/                   # 36 JPEG images (~35 MB total)
│   ├── components/                      # 19 UI components (views, modals, map, QR, PWA)
│   ├── contexts/                        # AuthContext, ToastContext
│   ├── hooks/                           # useOnlineStatus, usePWAInstall
│   └── lib/                             # domain, domain.test, firebase, firestoreService,
│                                        # firestoreError, artwork, seedData
├── tsconfig.json                        # TypeScript compiler config (noEmit: true)
└── vite.config.ts                       # Vite + Tailwind v4 + VitePWA + asset copy plugin
```

## Installation & Development Setup

Full instructions and caveats are in [`docs/ENVIRONMENT_SETUP.md`](docs/ENVIRONMENT_SETUP.md).

### Prerequisites

- Node.js 22 (matches `.github/workflows/deploy-pages.yml`)
- npm or Bun 1.2+ (the repository commits `bun.lock` and has no `package-lock.json`)
- Optional for live map SDK: a Google Maps API key exposed as `VITE_GOOGLE_MAPS_API_KEY` (not listed in `.env.example`; falls back to iframe embed when unset)

### Install Dependencies

Using Bun (matches committed `bun.lock`):

```bash
bun install
```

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
| `clean` | `rm -rf dist server.js` | Removes build output (`server.js` does not exist) |
| `lint` | `tsc --noEmit` | Runs TypeScript check only (does **not** run ESLint) |

### Run Existing Unit Tests

There is no `test` script in `package.json`. Run the pure domain unit tests directly with Bun:

```bash
bun test src/lib/domain.test.ts
```

> Verified on 27 December 2026: **9 pass, 0 fail** (111 ms). `npm run lint` and `npm run build` were **not** executed during the documentation-only audit because `node_modules/` is not installed in the workspace.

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
