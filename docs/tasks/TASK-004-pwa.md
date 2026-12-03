# TASK-004 Installable PWA with offline play and safe updates

Status: DONE · Priority: high · Iteration: 2 · Depends on: TASK-003

## Goal and scope

The web build installs as a standalone landscape app, runs a full session offline after the first successful load, and updates without mixing asset versions. Native shells are out of scope (planned separately).

## Acceptance

- Manifest: `standalone`, `landscape`, icons 192, 512 and a maskable 512; Apple touch icon and metadata.
- Versioned service worker precaching the whole build; after the first load and cache completion, an offline relaunch can Start, edit and drive.
- Updates: an open game and newly opened windows stay on the installed version until the player accepts „Nowa wersja — uruchom ponownie” on the title screen (or every window closes); afterwards only the new version's assets load.
- Landscape is requested where the platform allows it (installed/fullscreen); the portrait notice remains the fallback; no service worker in Tauri or insecure origins.
- Shipped images fit the precache (no file over 2 MB).

## Verification

E2E `e2e/pwa.spec.ts` (manifest, icons, offline relaunch and drive); `npm run verify:pwa-update` (two builds, update flow); installation and orientation on real Android/iOS devices are pending device access.

## Report

- Met locally on 2026-12-02 (macOS, Chromium 159): 41 unit tests, 20 E2E, `verify:pwa-update` 10/10.
- vite-plugin-pwa 2.0.0 (Workbox 7.4, `generateSW`, prompt mode, `clientsClaim`, no automatic skip-waiting); 14 precached files, 1.5 MB. Build version stamped in `index.html` (`olektrain-version`: package version + commit on CI).
- Found and fixed while verifying: without `clientsClaim` the first page stayed uncontrolled, so an update activated immediately; and a page that installed the first worker never reloaded after accepting, because workbox-window treats it as a first install — the app now reloads on `controllerchange` after the player accepts.
- Title images converted from PNG (5.8 MB) to WebP (350 kB) from the owner's originals in `docs/design/prototype/assets/`.
- `npm audit`: runtime dependencies clean; four moderate advisories in build-only `workbox-build` dependencies (glob, minimatch).
- Review round 1 fixes: public files (`logo.webp`, `ikona.svg`…) were precached without a revision and would have stayed stale across releases — now revisioned by content; the update check was vacuous (identical bundles) — v2 now differs in the bundle and in a public image, and the script was shown to fail without the fix; multi-window reload on accept documented.
- Independent review: approved in round 2.
