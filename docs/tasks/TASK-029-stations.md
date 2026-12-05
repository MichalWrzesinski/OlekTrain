# TASK-029 Nicer stations; platform safety lines removed

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-028

## Goal and scope

Owner request (2026-12-05): make the railway stations as attractive as the houses, and remove the white platform line that adapted to where the track runs.

## Acceptance

- The station (`station()` in `src/render/scenery.ts`, both orientations) keeps its 3 × 1 sandstone platform and gains: a cream hall on a brown plinth with framed, lit windows and a door on both long sides, a terracotta gable roof with cream gable ends, a clock tower with a pyramid roof and a clock on both faces, green canopies on iron posts over both ends of the platform, two benches under each canopy, and a lamp at each end.
- The station's roofs and canopies turn white in winter, like the house roof.
- The safety lines and their logic are gone: `src/game/platforms.ts` and its tests are removed and scenery no longer depends on the tracks.
- Scenery stays instanced (one draw call per material per kind).

## Verification

- `npm run check`; screenshots in Chromium (Buduj, Jedź overview and a close-up while driving past).

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent: the station style follows the house (cream walls, lit windows, brown trim) plus station details (clock tower, canopies, benches, lamps).
