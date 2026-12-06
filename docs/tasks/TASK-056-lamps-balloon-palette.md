# TASK-056 Direction lamps keep the sense, balloon above ground, scenery in two columns

Status: IN REVIEW · Priority: high · Iteration: 4 · Depends on: TASK-054

## Goal and scope

Owner report (2026-12-06):

1. After Buduj → Jedź (the farthest camera view) a balloon flew so low that its basket disappeared under the map.
2. The direction lamps changed with the way the locomotive headed on screen. The train sets off in one sense and keeps it round loops: set off to the left it runs clockwise, to the right anticlockwise.
3. The scenery options in Buduj should open in two columns, like the turnouts.

## Acceptance

- Śledzenie at rest (the overview framing) shows sky events on their usual route; the lowering over the locomotive's row grows only as the camera closes in. In every carried view a sky event's underside stays at least `SKY_CLEARANCE` (0.35) above the island top.
- The lit direction lamp is the one the train set off with and stays lit round loops; the other lamp reverses the train and becomes the lit one. Supersedes the heading-following lamp of TASK-049.
- The scenery list opens in two columns of three (two rows of three on very low landscape screens), as the turnout list opens in two columns.

## Verification

- Unit tests: the lamp keeps its sense round a loop and swaps only when pressed; the balloon keeps its overview route at rest and stays above ground at rest and in the close-up.
- Browser tests: on a closed loop the lamp the train set off with stays lit; existing direction and sky tests pass. Going round the loop in the browser was too slow on software WebGL in CI, so the unit test covers it.
- Manual check in the dev build: scenery list in two columns, the balloon high over the island after Buduj → Jedź.

## Report

- Met locally on 2026-12-06.
