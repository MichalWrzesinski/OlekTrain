# TASK-043 Release 1.0.0 and the pre-release cleanup

Status: IN REVIEW · Priority: high · Iteration: 3 · Depends on: TASK-042

## Goal and scope

Owner decision (2026-12-06): release the game as a PWA first; the current staging site becomes production; mark the version 1.0.0; the owner tests on devices. Clean up the documentation so the repository holds no files without a current reader (documentation standard, artifact lifecycle, full cleanup before the first production release).

## Acceptance

- `package.json` and the lockfile say 1.0.0; after merge, `main` is tagged `v1.0.0`.
- ADR 0002 records PWA first and the staging site as production; ADR 0001 points to it; runbook, technical profile, AGENTS.md, README and the product overview say production, not staging, and no longer promise a separate production.
- Removed: the done task files TASK-001…TASK-042; the HTML prototype (code, notes, 29 screenshots, its icon and two island reference images). Kept and moved to `docs/design/assets/`: the owner's originals of shipped assets (logo, boy, locomotive, cloud, island outline).
- `docs/progress.md` reduced to the next increments; living docs and code comments no longer link to removed files.

## Verification

- `npm run check`; no link in docs or code points to a removed path.

## Report

- Met locally on 2026-12-06.
