# Technical Debt Register — JASHNIKA EVENTS

> **Historical Snapshot Notice:** This document was originally audited against baseline commit `898fc67`. Since then, PRs #1–#3 and subsequent fixes resolved several cited items (public pricing, TBA mode, hash routing, legal & partner views, payment gateway plugin in `manual_preview` mode, WebP image compression, `firebase.json` + `firestore.indexes.json`, hardened `firestore.rules` with `isStaff()` claims and `highlights[0..7]` validation, removal of `DRAFT_firestore.rules` and `ensureCuratedEventPublished`, formula-safe CSV export, PII-free `handleFirestoreError`, and removal of unused legacy packages). See [`../README.md`](../README.md) and [`../SECURITY.md`](../SECURITY.md) for current state.

Tracks verified architectural, maintainability, tooling, and process debt at commit `898fc67`. Corresponding actionable items live in [`TODO.md`](../TODO.md).

## Debt Summary

| ID | Area | Impact | Verified Evidence | Linked TODO |
| --- | --- | --- | --- | --- |
| TD-01 | No backend / API layer | Cannot safely handle payments, holds, webhooks, OTP, notifications, or RBAC | Client-only SPA + Firebase SDK (`src/lib/firestoreService.ts`) | `TODO-FEAT-02` |
| TD-02 | Lockfile & CI install mismatch | Non-reproducible installs, hidden peer-dep conflicts | `bun.lock` committed, no `package-lock.json`; CI runs `npm install --legacy-peer-deps --no-audit --no-fund` | `TODO-DEBT-03` |
| TD-03 | Unused & misplaced dependencies | Bloated supply chain, confusing onboarding | Unused: `express`, `@google/genai`, `dotenv`, `tsx`, `@types/express`, `autoprefixer`; build/lint deps placed in `dependencies` | `TODO-DEBT-02` |
| TD-04 | Uncompressed 35 MB image assets + duplicate copy | Slow mobile LCP, inflated Git repo & Pages deploy artifact | 36 JPEGs (~683 KB–1.2 MB each) in `src/assets/images/`; `copy-unbundled-src-assets` copies all into `dist/src/assets/` | `TODO-PERF-01`, `TODO-PERF-02` |
| TD-05 | Stale Vespera artifacts | Misleading specs/metadata, accidental wrong-rule deployment risk | `metadata.json` (`"Vespera"`), `DRAFT_firestore.rules`, `security_spec.md`, `VSP-` code prefix, 6 legacy artwork keys | `TODO-DEBT-01`, `TODO-DEBT-04` |
| TD-06 | State-based routing (no URL router) | No shareable URLs, broken browser back/forward, poor SEO | `activeView` React state in `src/App.tsx:102` | `TODO-FEAT-07` |
| TD-07 | Whole-INR currency fields | Incompatible with gateway paise precision & multi-tax accounting | `calculatePricing`, `firestore.rules:202-207`, `firebase-blueprint.json` | `TODO-DB-02` |
| TD-08 | Hard-delete patterns instead of immutable audit logs | Destroys financial/support history | `deleteBookingRecord`, `bulkDeleteCancelledBookings`, `deleteQueryRecord`, `bulkDeleteResolvedQueries` | `TODO-DB-03` |
| TD-09 | Oversized monolithic components | Harder review, higher regression risk | `OrganizerConsoleView.tsx` (1,239 LOC), `ProgramView.tsx` (1,002 LOC), `App.tsx` (897 LOC), `firestoreService.ts` (866 LOC) | `TODO-DEBT-05` |
| TD-10 | Missing CI quality gates & automated tests | Regressions ship straight to `main` / GitHub Pages | No `test` script; CI skips `tsc --noEmit`, ESLint, `domain.test.ts`; zero rules/E2E tests | `TODO-TEST-01`, `TODO-TEST-02` |
| TD-11 | Missing `firebase.json` & `firestore.indexes.json` | Rule/index drift between Git and live database | Root directory lacks Firebase CLI configuration | `TODO-DB-01` |
| TD-12 | Single-environment setup & AI Studio coupling | Risky deploys; non-company-owned project ID | Single `firebase-applet-config.json` (`ai-studio-...` DB ID); GitHub Pages on personal repo | `TODO-INFRA-01`, `TODO-INFRA-04` |
| TD-13 | `console.error` monkey-patch in `src/main.tsx` | Fragile runtime detection of Maps quota errors | `src/main.tsx:36-47` wraps global `console.error` | Track with Maps cleanup |
| TD-14 | Brand palette / logo divergence from PRD | Rework needed before client sign-off | Obsidian/champagne (`#0B0B0D`/`#D4AF6A`) + custom kite SVG vs PRD deep plum/magenta/gold + uploaded logo | `TODO-UI-01` |
| TD-15 | Committed `.gmp_cache/` reference files | Clutters repo root | `.gmp_cache/` (3 reference files unused at runtime) | `TODO-DEBT-06` |
| TD-16 | Flat `Event` model (no Property/Edition split) | Limits recurring festival editions & policy versioning | `/events/{eventId}` in `firebase-blueprint.json` | `TODO-DB-04` |
| TD-17 | SW enabled in dev (`devOptions.enabled: true`) | Can serve stale cached assets during local dev | `vite.config.ts:128-132` | `TODO-INFRA-03` |
| TD-18 | Inline `onload` handler in `index.html` | Blocks strict CSP without `'unsafe-inline'` | `index.html:34` | `TODO-SEC-10` |
| TD-19 | `build` script vs `clean` script drift | `clean` removes nonexistent `server.js` | `package.json:10` | `TODO-DEBT-02` |
| TD-20 | `src/lib/domain.ts` test gap | Key helpers (`buildGuestCsv` injection, formatters) untested | `src/lib/domain.test.ts` (9 tests only) | `TODO-TEST-03` |

## Why This Matters Before January 2027
The PRD notes that as of **27 December 2026**, the tentative Kite Festival window (16–17 January 2027) is only **20–21 days away**. Attempting to patch payment processing directly onto this client-only prototype without addressing `TD-01`, `TD-07`, `TD-08`, `TD-10`, `TD-11`, and the `P0` security issues in `docs/KNOWN_ISSUES.md` carries severe financial and PII risk.
