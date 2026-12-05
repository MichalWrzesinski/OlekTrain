# TASK-007 Jedź camera modes: follow and first person

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-006

## Goal and scope

Owner request (2026-12-05): two camera modes in **Jedź** — the current camera that follows the train (zoomed out by 5%) and a first-person view from the front of the locomotive.

## Acceptance

- In **Jedź**, below the **Buduj** button after a gap, „Śledzenie” and „Z lokomotywy” select the camera (pressed state shown); hidden in **Buduj**; the choice persists for the app run.
- Śledzenie: the existing behaviour with the close-up 5% farther (0.189 of the overview distance instead of 0.18).
- Z lokomotywy: eye just in front of the locomotive looking along the line, moving and at rest; follows curves smoothly and faces the new direction at once after a reversal; no clipping of the nearby track.
- Arrows keep the same meaning in both modes; turnout controls appear only for turnouts in view.

## Verification

Unit `src/render/cab-camera.test.ts`; E2E in `e2e/critical-paths.spec.ts` (mode buttons, first-person framing, arrows, return to follow); manual check in Chromium at 1280 × 720.

## Report

- Met locally on 2026-12-05 (macOS, Chromium): 60 unit tests, 30 E2E.
- Decision: arrows are resolved against a fixed copy of the overview camera instead of the camera on screen. In the first-person view the train always heads into the screen, so a live projection would make left/right depend on the track's angle; the fixed reference keeps „→” meaning the same direction as in the overview (OT-08 updated).
- Tuning after a browser check: heading lag cut from 0.18 s to 0.08 s and the eye raised from 0.24 to 0.3, because on curves the view lagged visibly outside the track.
