# TASK-042 App icon: the locomotive button

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-041

## Goal and scope

Owner request (2026-12-06): a nicer app icon for the favicon, the Apple touch icon and installed apps. After two rejected drawings (a side-on locomotive on the floating island, then three other concepts) the owner chose: the look of the Buduj locomotive button with the red steam locomotive icon.

## Acceptance

- One generator, `npm run icons` (`scripts/build-icons.mjs`), draws every icon from the wood button of `.wood` (cream gradient, brown border, darker edge below, brass rivets) and the palette's steam locomotive (`vehicleIcon("steam")`).
- `public/assets/ikona.svg` (SVG favicon) and `public/favicon.ico` (16, 32, 48 px) show the button with transparent corners; `index.html` links both and the Apple touch icon.
- `icons/apple-touch-icon.png` (180 px) and `docs/design/app-icon-1024.png` are full bleed (no frame line for masks to cut), rivets clear of the corners the platform rounds off; `docs/design/app-icon-1024-rounded.png` is the button with transparent corners for desktop shells, which do not mask icons; `icons/maskable-512.png` keeps the locomotive inside the safe circle; `icons/icon-192.png` and `icons/icon-512.png` show the button.
- The favicon ICO is precached with the rest of the build.

## Verification

- E2E: the manifest icons are served as PNG; the page links the ICO, SVG and Apple icons; the ICO holds three images, 16, 32 and 48 px; the SVG shows the red locomotive; both favicons are in the service worker precache.
- Manual: preview of all variants compared with the button in the game (Chromium).

## Report

- Met locally on 2026-12-06.
- Gaps filled by the agent: the full-bleed and maskable layouts (the game has only the rounded button), the 1024 px source kept in `docs/design/` rather than shipped, the ICO sizes. No native shell exists in the repository yet, so no Tauri icon set is generated; when the shell is added, `tauri icon` makes it from `app-icon-1024.png` for iOS/Android and from `app-icon-1024-rounded.png` for desktop.
