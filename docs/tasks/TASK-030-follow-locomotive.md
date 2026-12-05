# TASK-030 Follow camera keeps the locomotive in the middle

Status: IN REVIEW · Priority: high · Iteration: 3 · Depends on: TASK-029

## Goal and scope

Owner request (2026-12-05): improve following the train in the distant (Śledzenie) view. When the train runs down the map the locomotive is not visible. Make the locomotive the followed subject: it must always be visible, and the screen ahead of it must be 50% of the game screen.

## Acceptance

- `FollowCamera` follows the locomotive (`poses()[0]`), not the consist centre.
- The aim point is the middle of the screen. The smoothing lag (0.3 s) is compensated by leading along the locomotive's velocity (smoothed over 0.15 s), so at steady speed the locomotive sits in the middle and half the screen lies ahead of it in every direction of travel, including down the board towards the viewer.
- The aim never strays more than 0.35 units from the locomotive (reversals, sharp turns), so it stays well inside the close-up.
- Zooming, reduced motion and the return to the overview at rest are unchanged.

## Verification

- Unit tests in `src/render/follow-camera.test.ts`: steady runs east, west, south, north and diagonally end with the aim on the locomotive and never further than the limit; a reversal stays within the limit.
- E2E camera tests unchanged and passing; manual screenshots in Chromium of a train running down the board.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent: „50% of the screen ahead” is met by keeping the locomotive in the middle of the screen; `consistCentre` was removed as unused.
