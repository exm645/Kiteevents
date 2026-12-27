# Environment Setup — JASHNIKA EVENTS

> **Historical Snapshot Notice:** This document was originally audited against baseline commit `898fc67`. Since then, PRs #1–#3 and subsequent fixes resolved several cited items (public pricing, TBA mode, hash routing, legal & partner views, payment gateway plugin in `manual_preview` mode, WebP image compression, `firebase.json` + `firestore.indexes.json`, hardened `firestore.rules` with `isStaff()` claims and `highlights[0..7]` validation, removal of `DRAFT_firestore.rules` and `ensureCuratedEventPublished`, formula-safe CSV export, PII-free `handleFirestoreError`, and removal of unused legacy packages). See [`../README.md`](../README.md) and [`../SECURITY.md`](../SECURITY.md) for current state.

## Verified Runtime Versions (Audit Environment)

| Tool | Version in Audit VM | CI Requirement (`.github/workflows/deploy-pages.yml`) |
| --- | --- | --- |
| Node.js | `v22.23.5` | `22` |
| npm | `12.2.2` | Bundled with Node 22 |
| Bun | `1.2.14` | Not currently used in CI (lockfile `bun.lock` is committed) |

## Environment Variables (Names Only — Never Commit Values)

| Variable Name | Declared / Referenced In | Used At Runtime? | Purpose |
| --- | --- | --- | --- |
| `VITE_GOOGLE_MAPS_API_KEY` | `src/components/JaipurVenueMap.tsx:226` | Yes (optional) | Enables Google Maps JS SDK + Places API (New). **Missing from `.env.example`.** If unset, app falls back to Google Maps embed iframe. |
| `GITHUB_PAGES_BASE` | `vite.config.ts:11`, `.github/workflows/deploy-pages.yml:38` | Build-time only | Sets Vite `base` URL for subpath deployment (defaults to `'./'` on `build`, `'/'` on `dev`). |
| `DISABLE_HMR` | `vite.config.ts:185, 187` | Dev-time only | Disables Vite HMR and file watching when `'true'` (AI Studio compatibility). |
| `GEMINI_API_KEY` | `.env.example:4` | **No** | Leftover AI Studio template variable. Zero imports/usages in `src/` or `vite.config.ts`. |
| `APP_URL` | `.env.example:9` | **No** | Leftover AI Studio template variable. Zero imports/usages in `src/` or `vite.config.ts`. |

## Firebase Client Configuration File

`src/lib/firebase.ts` imports `firebase-applet-config.json` directly from the repository root (not via `.env`). Key names inside that JSON file (values intentionally omitted):

- `apiKey`
- `appId`
- `authDomain`
- `firestoreDatabaseId` *(targets a non-default named Firestore database)*
- `measurementId`
- `messagingSenderId`
- `oAuthClientId`
- `projectId`
- `recaptchaSiteKey`
- `storageBucket`

> **Security Note:** See [`SECURITY.md`](../SECURITY.md) and `TODO-SEC-08` regarding HTTP referrer restrictions, App Check, and separating dev/staging/prod configs.

## Local Development Steps

1. **Install dependencies** (choose one; note `bun.lock` is committed, `package-lock.json` is not):
   ```bash
   bun install
   # OR matching GitHub Actions:
   npm install --legacy-peer-deps
   ```
2. **Optional `.env.local`:** If you need the live Google Maps JS SDK instead of the iframe fallback, create `.env.local` (gitignored by `.env*`) and add `VITE_GOOGLE_MAPS_API_KEY` with your restricted browser API key.
3. **Start dev server:**
   ```bash
   npm run dev
   ```
   Opens on `http://0.0.0.0:3000`. Note: `vite-plugin-pwa` has `devOptions.enabled: true` (`TODO-INFRA-03`), which creates a gitignored `dev-dist/` folder and registers a service worker locally.
4. **Firebase Console prerequisites (for live Auth/Firestore):**
   - Enable Google Sign-In provider under Authentication → Sign-in method.
   - Add `localhost` (and your staging/Pages domain) under Authentication → Settings → Authorized domains.
   - Verify Firestore database matches `firestoreDatabaseId` and rules match `firestore.rules` (noting the active P0 rule gaps in `TODO-SEC-01` and `TODO-SEC-02` — use an isolated test project or emulator for development!).
   - Verify composite index exists for `bookings` (`organizerId` ASC, `eventId` ASC) used by `fetchBookingsForEvent`.
5. **Run unit tests:**
   ```bash
   bun test src/lib/domain.test.ts
   ```
6. **Typecheck & build:**
   ```bash
   npm run lint
   npm run build
   ```

## Not Present in This Repository
- No Docker / `docker-compose.yml`.
- No `.nvmrc` / `.tool-versions`.
- No `firebase.json` / `firestore.indexes.json` / emulator config.
- No database seed CLI script (seeding currently runs in-browser via `seedCuratedProgramOnce` in `OrganizerConsoleView`).
