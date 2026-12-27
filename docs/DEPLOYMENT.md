# Deployment & Operations — JASHNIKA EVENTS

> **Historical Snapshot Notice:** This document was originally audited against baseline commit `898fc67`. Since then, PRs #1–#3 and subsequent fixes resolved several cited items (public pricing, TBA mode, hash routing, legal & partner views, payment gateway plugin in `manual_preview` mode, WebP image compression, `firebase.json` + `firestore.indexes.json`, hardened `firestore.rules` with `isStaff()` claims and `highlights[0..7]` validation, removal of `DRAFT_firestore.rules` and `ensureCuratedEventPublished`, formula-safe CSV export, PII-free `handleFirestoreError`, and removal of unused legacy packages). See [`../README.md`](../README.md) and [`../SECURITY.md`](../SECURITY.md) for current state.

## Current Deployment Pipeline (Verified)

The repository configures **static frontend deployment to GitHub Pages** via [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml).

### Trigger & Jobs
- **Triggers:** Every push to `main`, plus manual `workflow_dispatch`.
- **Concurrency:** `group: pages`, `cancel-in-progress: false`.
- **Permissions:** `contents: read`, `pages: write`, `id-token: write`.
- **`build` job (`ubuntu-latest`):**
  1. `actions/checkout@v4`
  2. `actions/setup-node@v4` (`node-version: 22`)
  3. `actions/configure-pages@v5` (outputs `base_path`)
  4. `npm install --legacy-peer-deps --no-audit --no-fund` *(note: ignores `bun.lock` — `TODO-DEBT-03`)*
  5. `GITHUB_PAGES_BASE=<base_path> npx vite build`
  6. `cp dist/index.html dist/404.html` and `touch dist/.nojekyll`
  7. `actions/upload-pages-artifact@v3` (`path: dist`)
- **`deploy` job:** `actions/deploy-pages@v4` into the `github-pages` environment.

### Verified Recent GitHub Actions Runs (via `gh run list`, 27 December 2026)
- `52100376669` — `Deploy JASHNIKA EVENTS to GitHub Pages` (`898fc67`, `push` `main`) — **completed / success** (1m 8s)
- `52100375408` — `pages-build-deployment` (`main`) — **completed / success** (55s)
- `52054606657` — `Deploy JASHNIKA EVENTS to GitHub Pages` (`cc5a188`, `push` `main`) — **completed / success** (1m 26s)

### What the CI Pipeline Does **Not** Do
- Does **not** run `tsc --noEmit` (`npm run lint`), ESLint, or `bun test src/lib/domain.test.ts` (`TODO-TEST-02`).
- Does **not** run security/dependency audits (`--no-audit`).
- Does **not** deploy `firestore.rules` or Firestore indexes (no `firebase.json` or `firestore.indexes.json` exists — `TODO-DB-01`).
- Does **not** inject `VITE_GOOGLE_MAPS_API_KEY` (so production Pages builds fall back to Google Maps iframe embed).
- Does **not** configure CSP, HSTS, or custom HTTP security headers (unsupported directly by GitHub Pages — `TODO-SEC-10`).
- Does **not** separate dev, staging, and production environments (`TODO-INFRA-01`).

## Build Configuration Notes (`vite.config.ts`)

- Base path resolution priority:
  1. CLI `--base=...` flag
  2. `GITHUB_PAGES_BASE` environment variable
  3. `'./'` during `vite build`, `'/'` during `vite dev`
- `manifestStartUrl`, `manifestScope`, and `id` are fixed to `'./'` for subpath compatibility.
- **Duplicate asset copy warning (`TODO-PERF-02`):** Custom plugin `copy-unbundled-src-assets` copies all 35 MB of `src/assets/` into `dist/src/assets/` on every build even though `src/lib/artwork.ts` ES-imports every image into Vite's hashed bundle.

## Firebase Deployment Status (Unverified)

- The repository contains `firebase-applet-config.json` (project `halogen-return-14flp`, named database `ai-studio-7aa7c35a-80d2-4cc0-a678-6b19f040cd05`) and `firestore.rules`.
- **Not verified from repo:** Whether the live deployed Firestore rules match `firestore.rules` in this repository, whether Google Sign-In authorized domains include the GitHub Pages hostname, and whether composite indexes exist in the live database.
- Because `firebase.json` is absent, deploying rules currently must happen manually outside this repository's CI.

## Rollback Procedure (Current Capability)

### Frontend (GitHub Pages)
No automated rollback button/script exists in repo. Manual rollback options:
1. Re-run a previous successful `Deploy JASHNIKA EVENTS to GitHub Pages` workflow run in GitHub Actions (note: artifacts expire according to GitHub retention policy), **or**
2. Create a revert commit (`git revert <bad-commit>`) on a branch, review, and merge to `main` to trigger a fresh Pages build. Do **not** force-push `main`.

### Firestore Rules & Data
- Not versioned/automated via CI (`TODO-DB-01`, `TODO-INFRA-02`). Rollback of rules currently depends on Firebase Console rules history.
- **No automated database backup or restore procedure is documented or configured in this repository.**

## Monitoring, Alerts & Backups
- **Not configured in repository:** Error tracking (Sentry/etc.), uptime alerts, checkout/webhook monitoring, log redaction, Firestore PITR/export schedules, RPO/RTO drills (`TODO-INFRA-02`).
- PRD Section 22 proposes starting targets of **RPO ≤ 1 hour** and **RTO ≤ 4 hours** (must be validated by stakeholders before launch).

## Recommended Production Release Gates (Per PRD Section 21)
1. **Do not** accept real payments on the current GitHub Pages + client-only Firestore build.
2. Isolate dev, staging, and company-owned production accounts (`TODO-INFRA-01`, `TODO-INFRA-04`).
3. Deploy behind CDN/WAF with TLS, HSTS, and CSP headers (`TODO-SEC-10`).
4. Add CI checks (lint, typecheck, unit tests, rules emulator tests, dependency audit) before deploy.
