# Dependency Inventory — JASHNIKA EVENTS

> **Historical Snapshot Notice:** This document was originally audited against baseline commit `898fc67`. Since then, PRs #1–#3 and subsequent fixes resolved several cited items (public pricing, TBA mode, hash routing, legal & partner views, payment gateway plugin in `manual_preview` mode, WebP image compression, `firebase.json` + `firestore.indexes.json`, hardened `firestore.rules` with `isStaff()` claims and `highlights[0..7]` validation, removal of `DRAFT_firestore.rules` and `ensureCuratedEventPublished`, formula-safe CSV export, PII-free `handleFirestoreError`, and removal of unused legacy packages). See [`../README.md`](../README.md) and [`../SECURITY.md`](../SECURITY.md) for current state.

> Audited directly from `package.json` and `bun.lock` on 27 December 2026. No `package-lock.json` exists. Vulnerability scanning (`npm audit` / `bun audit`) was **not** executed because `node_modules/` is not installed in the workspace and CI passes `--no-audit`.

## Runtime Dependencies (`dependencies` — 16 packages)

| Package | Declared (`package.json`) | Locked (`bun.lock`) | Active Usage Verified In | Status |
| --- | --- | --- | --- | --- |
| `react` | `^19.0.1` | `19.3.1` | Across `src/` | Used |
| `react-dom` | `^19.0.1` | `19.3.1` | `src/main.tsx`, portals in modals/lightboxes | Used |
| `firebase` | `^13.5.1` | `13.5.1` | `src/lib/firebase.ts`, `AuthContext.tsx`, `firestoreService.ts` | Used |
| `@vis.gl/react-google-maps` | `^1.10.2` | `1.10.2` | `src/components/JaipurVenueMap.tsx` | Used |
| `jsqr` | `^1.4.0` | `1.4.0` | `src/components/QrScannerModal.tsx` | Used |
| `qrcode` | `^1.5.4` | `1.5.4` | `src/components/PassQrCode.tsx` | Used |
| `lucide-react` | `^0.546.0` | `0.546.0` | Across `src/components/` & `src/contexts/` | Used |
| `@tailwindcss/vite` | `^4.3.3` | `4.3.5` | `vite.config.ts` | Used (build-time; misplaced in `dependencies`) |
| `@vitejs/plugin-react` | `^6.1.1` | `6.4.0` | `vite.config.ts` | Used (build-time; misplaced in `dependencies`) |
| `vite` | `^8.3.0` | `8.4.6` | `package.json` scripts, `vite.config.ts` | Used (build-time; misplaced in `dependencies`) |
| `eslint` | `^10.17.0` | `10.17.0` | `eslint.config.js` (not invoked by `npm run lint` or CI) | Dev-only / misplaced in `dependencies` |
| `@firebase/eslint-plugin-security-rules` | `^0.0.2` | `0.0.2` | `eslint.config.js` | Dev-only / misplaced in `dependencies` |
| `@types/qrcode` | `^1.5.6` | `1.5.6` | TypeScript types for `qrcode` | Dev-only / misplaced in `dependencies` |
| `@google/genai` | `^2.4.0` | `2.32.0` | **Zero imports in `src/` or `vite.config.ts`** | **Unused (`TODO-DEBT-02`)** |
| `express` | `^4.21.2` | `4.22.3` | **Zero imports in `src/` or `vite.config.ts`** | **Unused (`TODO-DEBT-02`)** |
| `dotenv` | `^17.2.3` | `17.4.2` | **Zero imports in `src/` or `vite.config.ts`** | **Unused (`TODO-DEBT-02`)** |

## Development Dependencies (`devDependencies` — 10 packages)

| Package | Declared (`package.json`) | Locked (`bun.lock`) | Active Usage Verified In | Status |
| --- | --- | --- | --- | --- |
| `tailwindcss` | `^4.3.3` | `4.3.5` | `src/index.css` (`@import "tailwindcss"`) | Used |
| `typescript` | `^7.0.2` | `7.1.2` | `npm run lint` (`tsc --noEmit`), `tsconfig.json` | Used |
| `vite-plugin-pwa` | `^2.0.0` | `2.0.0` | `vite.config.ts`, `src/main.tsx` (`virtual:pwa-register`) | Used |
| `@types/node` | `^22.14.0` | `22.20.8` | `vite.config.ts`, `domain.test.ts` | Used |
| `@types/react` | `^19.3.0` | `19.3.4` | React TypeScript definitions | Used |
| `@types/react-dom` | `^19.3.0` | `19.3.0` | ReactDOM TypeScript definitions | Used |
| `esbuild` | `^0.25.0` | `0.25.12` | Not directly imported; typically transitive with Vite | Review (`TODO-DEBT-02`) |
| `autoprefixer` | `^10.4.21` | `10.7.1` | Not referenced (Tailwind v4 uses Lightning CSS via `@tailwindcss/vite`) | **Likely unused (`TODO-DEBT-02`)** |
| `tsx` | `^4.21.0` | `4.23.16` | Zero references in `package.json` scripts or `src/` | **Unused (`TODO-DEBT-02`)** |
| `@types/express` | `^4.17.21` | `4.17.25` | Zero imports (pairs with unused `express`) | **Unused (`TODO-DEBT-02`)** |

## Key Observations
1. **Misplaced dev tooling:** Build/lint/type packages (`vite`, `@vitejs/plugin-react`, `@tailwindcss/vite`, `eslint`, `@firebase/eslint-plugin-security-rules`, `@types/qrcode`) are listed under `dependencies` instead of `devDependencies` (inherited from AI Studio template).
2. **Version drift & peer deps:** `typescript` (`7.1.2`), `vite` (`8.4.6`), `eslint` (`10.17.0`), and `firebase` (`13.5.1`) are bleeding-edge majors in this template; `.github/workflows/deploy-pages.yml` passes `--legacy-peer-deps` with `npm install`, bypassing `bun.lock` (`TODO-DEBT-03`).
3. **Security audit status:** **Not audited** — no automated vulnerability scan or Dependabot config exists in the repository.
