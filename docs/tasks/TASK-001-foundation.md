# TASK-001 Runnable foundation

Status: DONE · Priority: high · Iteration: 1

## Goal and scope

Runnable web foundation with pinned tools, locked dependencies, baseline CI and an archived web build; headless game core and a first Three.js stage proving both cameras on shared board coordinates.

## Acceptance

- `npm ci && npm run check` passes; CI job `check` runs format, lint, strict types, unit tests, build, audit and Playwright smoke, and archives `dist/`.
- Game core without Three.js: catalogue (2 straights, 4 curves, 8 turnouts, 4 scenery items), occupancy rules of OT-03, port pairing of OT-07, route selection of OT-09, three presets of OT-01 with seeded choice.
- Start opens Buduj with a preset in an orthographic top view of the 20 × 10 grid; Jedź shows the same island and tracks in the calibrated perspective; Wyczyść clears; home returns to the title.
- Missing WebGL shows a recoverable Polish message; portrait shows „Obróć ekran do poziomu”.

## Out of scope

Palette, picking-based editing, driving, rolling stock, PWA, native shells (TASK-002+).

## Verification

Unit tests `src/game/game-core.test.ts`; E2E `e2e/smoke.spec.ts` (CP-001 smoke, desktop and phone landscape); manual check in Chromium at 1440 × 810.

## Report

- All acceptance items met locally on 2026-12-02 (Node 22.20, macOS): 18 unit tests and 2 E2E runs pass; build 613 kB JS (159 kB gzip).
- Decisions: TypeScript 6.0 (typescript-eslint limit); Drive camera fitted numerically to the prototype trapezoid; island extruded from the prototype SVG outline.
- Limitations: island underside and materials are a first approximation; performance budgets provisional; native toolchain (Rust) missing on the owner's Mac.
- Independent review: approved without blocking findings; two test-adequacy notes (tangent check not exercised, no turnout-in-layout pairing test) moved to TASK-002.
