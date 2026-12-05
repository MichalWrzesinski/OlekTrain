# TASK-020 Turnout buttons above the driving lamps

Status: IN REVIEW · Priority: high · Iteration: 3 · Depends on: TASK-019

## Goal and scope

Owner request (2026-12-05): change how turnouts are set while driving.

- The icons next to each turnout go.
- Jedź gets two round buttons instead. They are 70% the size of the arrow and Jedź lamps and sit above the gaps between ← and Jedź, and between Jedź and →.
- When the train approaches a turnout it can choose at (not one it would trail through), the buttons light up. The left button shows an arrow 45° up-left and the right one an arrow 45° up-right.
- A click sends the train onto the track the arrow points to.

## Acceptance

- There are no turnout controls on the map any more: `#turnout-controls` is gone with its positioning code.
- Two `lamp switch` buttons: 70% of a lamp, centred over the two gaps, in the lamp style with a yellow lit lens.
- They are lit and enabled while the next turnout ahead of the locomotive, within 3.5 units in the current direction of travel (also at rest), will be entered from its common port. Otherwise they are dark and disabled.
- Left and right are the driver's: the way whose path turns to the driver's left or right. The way set now has a white ring (`aria-pressed`).
- Pieces already under the train are never offered. Trailing turnouts still align themselves (OT-10).

## Verification

- Unit tests in `src/game/simulation.test.ts`:
  - a facing turnout ahead is offered, with the branch on the correct side going east and going west;
  - setting the right way sends the train down the branch;
  - a turnout under the train is not offered;
  - a trailing turnout is never offered;
  - for each of the eight turnouts, each button sends the train to the side it names.
- E2E `e2e/critical-paths.spec.ts`:
  - size and position against the lamps;
  - lit ahead of a turnout, with the set way pressed;
  - the right button sends the train down the branch;
  - dark once past the turnout;
  - no map controls.
- Manual screenshots in Chromium: buttons lit and dark.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent:
  - left and right are the driver's, as in the first-person view, so they mean the same in every camera mode;
  - a lookahead of 3.5 cells, about 2.6 s at full speed;
  - the buttons are also lit at rest when a facing turnout is ahead;
  - the way set now has a white ring.
