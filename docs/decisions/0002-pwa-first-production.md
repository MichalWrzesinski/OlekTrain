# 0002 Release 1.0.0: PWA first, the staging site becomes production

Status: ACCEPTED (2026-12-06, owner)

## Context

The game is complete for its first release and runs as an installable PWA at https://olektrain.gitpush.app ([0001](0001-staging-hosting.md)). The native Tauri shells are blocked on build tooling (Rust, Xcode, Android SDK) and need store accounts, bundle identifiers and signing, none of which the owner wants to settle before longer testing.

## Decision

- The first release, **1.0.0**, ships the web build and the PWA only.
- The existing site https://olektrain.gitpush.app becomes production. There is no separate staging: every green CI run on `main` deploys there, as before.
- The owner tests the release on devices; the agent does not hold the release for device evidence.
- Native apps (Windows, macOS, Linux, iOS, Android) follow after longer testing, with their own decisions on identifiers, signing and distribution.

## Consequences

- `package.json` carries the release version; a release is the tag `vX.Y.Z` on the `main` commit that CI deployed.
- Without staging, a change reaches players as soon as CI passes on `main`; the safety net is CI (unit and browser tests) and rollback by redeploying an earlier commit ([runbook](../runbook.md)).
- Names in the workflow, secrets, server paths and `infra/staging/` stay `staging`, to avoid server and secret changes; the docs say production.
- The site keeps `X-Robots-Tag: noindex` until the owner decides to let search engines index it (nginx file and smoke test).
