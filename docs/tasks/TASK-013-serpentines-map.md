# TASK-013 Serpentyny map replaces Boczne objazdy

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-010

## Goal and scope

Owner request (2026-12-05): remove the ready map shown in the owner's screenshot („Boczne objazdy”: a ring with a bypass on each side) and add the map from the owner's picture in its place.

## Acceptance

- „Boczne objazdy” is no longer offered by Losuj or by Start. „Wielki węzeł” keeps its side bypasses.
- „Serpentyny” matches the owner's picture:
  - one closed winding line of 35 pieces with no turnouts;
  - two lobes on a long bottom straight, and two hairpins rising to the top edge;
  - a vertical station at each side;
  - 42 pines along the edges and in two groves of four.
- The map is fully connected, has a closed route and can be driven (OT-03).

## Verification

- Unit tests in `src/game/game-core.test.ts`:
  - the existing checks for every Losuj map (connected, closed route, stations, trees);
  - a new check of the „Serpentyny” shape and counts.
- E2E `e2e/critical-paths.spec.ts`: Losuj loads a different map that can be driven. The test no longer requires turnouts.
- Manual check: a build-mode screenshot in Chromium, compared with the owner's picture.

## Report

- Met locally on 2026-12-05.
- Gap filled by the agent: the map is named „Serpentyny” and keeps the slot of the removed map in the Losuj order.
- The picture has no turnouts, so the rule that every map has turnouts no longer applies to this one map.
