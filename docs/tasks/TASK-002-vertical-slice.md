# TASK-002 Vertical slice: edit and drive

Status: DONE · Priority: high · Iteration: 1 · Depends on: TASK-001

## Goal and scope

From Start through the editor into a moving train: expandable palettes (straights, curves, turnouts, scenery) with model-based icons, ground-plane picking for placement and removal with field feedback, keyboard cell navigation, Escape behaviour; deterministic drive simulation (injectable clock, frame-rate independent) with screen-relative direction, the three lamps, closed-loop continuity, open-end overrun of one locomotive length and the lock reset through Buduj; placeholder train meshes.

## Acceptance

OT-03, OT-08, OT-09 and the turnout traversal rules of OT-10 at simulation level, with unit tests (seeded layouts, injected time) and browser tests for CP-001 and CP-002.

## Verification

Vitest for simulation and editing; Playwright CP-001/CP-002 on desktop and phone landscape; visual check against `docs/design/prototype/Zrzuty/`.

## Report

- Met locally on 2026-12-02 (macOS, Node 22.20, Chromium): 35 unit tests (17 for the simulation) and 16 Playwright runs (CP-001, CP-002, smoke; desktop 1440 × 810 and Pixel 7 landscape) pass.
- Simulation (`src/game/simulation.ts`): injected time, 0.04 s sub-steps, frames capped at 0.1 s so stalls and resumes do not jump; speed, car spacing, locomotive length and start placement follow the prototype. Reversal moves the locomotive to the other end of the consist, as in the prototype.
- Editor: four palettes with prototype icons, canvas picking on the ground plane, placement/removal flash, keyboard board cursor (arrows + Enter), Escape closes a palette, cancels the tool or stops the train.
- Drive: three lamps, turnout buttons with straight/branch indication and automatic alignment announcements; paused while hidden or in portrait.
- Browser tests read state through a frozen read-only probe enabled only by `?e2e`.
- Fixed: the Drive camera's world matrix was stale before its first render, which flipped screen directions.
- Placeholder rolling stock and simple scenery meshes; detailed models, smoke and platform safety lines are TASK-003.
- Review notes from TASK-001 addressed: turnout pairing in a layout is tested; the tangent-check comment no longer claims coverage.
- Review round 1 fixes: reselecting Jedź no longer recreates the session (lock bypass and train reset); touch pointerleave no longer cancels the placement flash; vehicle meshes are disposed on consist change; Escape tool cancellation and the Jedź-reselect lock are now covered by E2E. Touch feedback itself is verified by code reading only (Playwright projects use mouse events).
- Independent review: approved in round 2 after the fixes above.
