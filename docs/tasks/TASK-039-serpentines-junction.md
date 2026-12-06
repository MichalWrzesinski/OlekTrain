# TASK-039 Middle junction on Serpentyny

Status: IN REVIEW · Priority: high · Iteration: 3 · Depends on: TASK-038

## Goal and scope

Owner question (2026-12-06): the „Serpentyny” map in the game did not match the owner's picture of 2026-12-05. In the picture the bottom run of each lobe (row 7) carries on straight into the other lobe, and each lobe's inner curve leaves that run at a turnout. The game had the old plan, where the inner curves closed each lobe and row 7 stopped between columns 8 and 11.

## Acceptance

- „Serpentyny” has `turnout-h-fm` at (8, 6) and `turnout-h-rm` at (10, 6) in place of the two inner curves; their straight ends meet, so row 7 runs unbroken between the two outer curves.
- The rest of the map (track, stations, scenery) is unchanged; it still has 35 track pieces.
- Every setting of the two turnouts gives a closed route; every ready map now has turnouts.

## Verification

- Unit tests: the Serpentyny turnouts and their meeting straight ends, the long (35) and short (21) routes, the scenery counts; the every-map check requires turnouts and a closed route for every turnout setting on all three maps.
- Manual top-down screenshot in Chromium compared with the owner's picture.

## Report

- Met locally on 2026-12-06.
