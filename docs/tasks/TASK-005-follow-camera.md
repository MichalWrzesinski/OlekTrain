# TASK-005 Jedź follow camera

Status: DONE · Priority: medium · Iteration: 3 · Depends on: TASK-003

## Goal and scope

Owner request (2026-12-03): while the train runs, the **Jedź** camera zooms in on the train and follows it; when the train stands, the camera returns to the whole board. Buduj and the driving rules are unchanged.

## Acceptance

- At rest (entering Jedź, after stopping, after the open-end lock) the camera shows the prototype composition of the whole board.
- While running, the camera smoothly zooms in on the consist centre and follows it without jerks, at the same viewing angle, so the arrows keep their screen-relative meaning (OT-08).
- Stopping returns smoothly to the whole board; switching modes resets to the overview immediately.
- Turnout controls track their turnouts during camera motion and hide while their turnout is outside the view.
- `prefers-reduced-motion: reduce` keeps the overview.
- No animation frames once the train stands, the camera has settled and no smoke is emitted.

## Verification

Unit `src/render/follow-camera.test.ts`; E2E in `e2e/critical-paths.spec.ts` (zoom in while running and back at rest, reduced motion keeps the overview); manual check in Chromium at 16:9 and 4:3.

## Report

- Met locally on 2026-12-03 (macOS, Chromium): 48 unit tests, 26 E2E.
- Close-up distance tuned in the browser from 0.42 to 0.3 of the overview distance after a visual check: at 0.42 the consist stayed small on the preset loop.
- Review round 1 (approved, fixes applied): a focused turnout control is never hidden (keyboard focus kept); reduced motion turned on mid-drive jumps back to the overview; turnout positioning reads layout once per frame; the reduced-motion E2E waits for the train to travel instead of a fixed timeout. Open question for the owner: turnout controls move with the close-up, which makes them harder to tap while the train runs.
