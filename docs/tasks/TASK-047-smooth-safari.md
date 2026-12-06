# TASK-047 Smoother frames on large Retina screens (Safari, M1 MacBook)

Status: IN REVIEW · Priority: high · Iteration: 4 · Depends on: TASK-046

## Goal and scope

Owner report (2026-12-06): in Safari on a MacBook Pro M1 the game stutters slightly; iPhone and iPad are fine. Analyse the code and effects and make them run more smoothly without changing how the game looks or plays.

## Acceptance

- The 3D canvas draws no more than a fixed pixel budget on computers with large screens, at no less than 1×; touch phones and tablets keep their full ratio up to 2×.
- When the Jedź loop keeps missing frames (not when it is evenly throttled, as in Low Power Mode), the resolution steps down a little and stays stable; a smooth device never changes.
- Smoke and the driving lamps add no per-frame garbage or redundant DOM writes; the scene, timings and controls are unchanged.

## Verification

- Unit tests for the budget and the governor (`src/render/resolution.test.ts`); local browser check with forced slow frames (1.56× → 1.13×); full check and browser tests pass. On-device check in Safari by the owner.

## Report

- Met locally on 2026-12-06; analysis and numbers in the [technical profile](../technical-profile.md#performance-budgets).
