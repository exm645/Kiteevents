# Contributing Guide — JASHNIKA EVENTS

This guide defines the workflow for making safe, auditable, and maintainable changes to `exm645/Kiteevents`.

## Core Principles

1. **Preserve production stability & existing work.** Never overwrite uncommitted changes, force-push `main`, or combine unrelated refactors with feature/fix PRs.
2. **Never commit secrets or PII.** Never add API keys, private credentials, service-account JSONs, `.env` files, or real customer data.
3. **Never ship unverified payment/auth/security changes.** No client-side payment trust, no bypassing `firestore.rules`, no skipping server-side authorization.
4. **Keep documentation synchronized with code.** Update affected documentation in the same PR.

## Git Workflow

1. Inspect the current branch and working tree:
   ```bash
   git status
   git branch -a
   ```
2. Create a focused feature or fix branch from `main`:
   ```bash
   git checkout -b feat/short-description
   # or fix/..., docs/..., sec/..., chore/...
   ```
3. Review the affected modules, [`TODO.md`](TODO.md), and [`docs/KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md) before editing.
4. Implement the change in isolation — avoid touching unrelated files or upgrading dependencies silently.
5. Add or update unit, rules, or E2E tests covering the change.
6. Run available verification checks locally (see below).
7. Review security implications using [`SECURITY.md`](SECURITY.md).
8. Open a Pull Request targeting `main` with evidence (commands run, output, screenshots/staging link where relevant).
9. Require review before merging. Note: merging/pushing to `main` currently triggers automatic GitHub Pages deployment (`.github/workflows/deploy-pages.yml`).

> **Do not** automatically commit, push, merge, or deploy changes without explicit approval.

## Commit Conventions

Follow the Conventional Commits style already used in repository history:

- `feat(<scope>): ...` — new capability (e.g., `feat(bookings): ...`, `feat(pwa): ...`)
- `fix(<scope>): ...` — bug fix (e.g., `fix(auth): ...`, `fix(scanner): ...`)
- `sec(<scope>): ...` — security fix or hardening
- `refactor(<scope>): ...` — internal restructure without behavior change
- `docs(<scope>): ...` — documentation-only updates
- `test(<scope>): ...` — adding or fixing tests
- `ci(<scope>): ...` — GitHub Actions / build pipeline changes

Keep commit subjects concise and imperative.

## Coding Standards (Verified Against Existing Repo)

- **TypeScript:** Functional React components, explicit props interfaces, shared domain types in `src/types.ts`. Keep business logic pure and testable inside `src/lib/domain.ts` (avoid mixing UI and Firestore calls into pure helpers).
- **Formatting & Imports:** Single quotes, 2-space indentation, ES module imports, Tailwind CSS v4 utility classes (`src/index.css` `@theme` tokens).
- **Error Handling:** Never swallow errors before displaying success feedback (`TODO-BUG-01`). Do not log user emails or raw auth provider data (`TODO-SEC-07`).
- **Accessibility:** Label inputs and icon buttons, support `Escape` close on modals, respect `prefers-reduced-motion`, preserve keyboard focus visibility.
- **Asset Hygiene:** Avoid committing raw >1 MB images to `src/assets/images/` (`TODO-PERF-01`).
- **Dependencies:** Do not add or upgrade dependencies without documenting rationale and updating the lockfile cleanly (`TODO-DEBT-03`).

## Testing & Verification Requirements

Before requesting review, run (and paste honest evidence — never claim a check passed if it was not executed):

```bash
# 1. Pure domain unit tests (verified working via Bun 1.2+)
bun test src/lib/domain.test.ts

# 2. TypeScript check (requires node_modules installed)
npm run lint

# 3. Production build check (requires node_modules installed)
npm run build

# 4. Firestore security rules lint (requires node_modules installed)
npx eslint firestore.rules
```

> **Note:** Automated Firestore emulator tests, React component tests, and Playwright E2E tests do not exist yet (`TODO-TEST-01`, `TODO-TEST-03`). Changes touching `firestore.rules`, booking math, refunds, or QR check-in require manual/emulator verification evidence until those suites are added.

## Pull Request Checklist

- [ ] Branch created from up-to-date `main`; working tree contains only intended changes.
- [ ] Pure domain logic covered by tests in `src/lib/domain.test.ts`.
- [ ] Typecheck (`npm run lint`), build (`npm run build`), and `bun test src/lib/domain.test.ts` results attached (or honestly marked not run with reason).
- [ ] Security impact reviewed (auth, RBAC, PII, CSV injection, Firestore rules, client trust).
- [ ] No secrets, tokens, or real user data added to code, logs, or docs.
- [ ] Corresponding documentation updated (see Drift Prevention Rules below).
- [ ] Completed `TODO.md` items reference verifiable commit/test evidence.

## Documentation Drift Prevention Rules

Every change must update its paired document in the same PR:

| Change Type | Required Documentation Update |
| --- | --- |
| Significant feature or workflow | `README.md`, `TODO.md`, `docs/DEVELOPER_HANDOVER.md` |
| Service/API contract (`firestoreService.ts` or future `/api/v1/*`) | `docs/API_DOCUMENTATION.md` |
| Firestore collections, fields, or indexes | `docs/DATABASE_SCHEMA.md`, `firebase-blueprint.json`, `firestore.rules` |
| Authentication, authorization, or security rules | `SECURITY.md`, `docs/AUTHENTICATION_AUTHORIZATION.md`, `security_spec.md` |
| Architecture, routing, build, or deployment | `docs/ARCHITECTURE.md`, `docs/DEPLOYMENT.md` |
| Dependencies or lockfile | `docs/DEPENDENCY_INVENTORY.md` |
| Newly discovered bug or resolved defect | `docs/KNOWN_ISSUES.md`, `TODO.md` |
| Architectural or process debt | `docs/TECHNICAL_DEBT.md` |
| Release / milestone | `CHANGELOG.md` |

Documentation must always describe the **actual verified codebase**, never an aspirational future state.
