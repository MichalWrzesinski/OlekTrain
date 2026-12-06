# TASK-041 Y-arrow symbols on the turnout buttons

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-040

## Goal and scope

Owner request (2026-12-06): the track drawings on the turnout buttons (TASK-037) are replaced by plain split arrows in the shape of a Y, with the button's route picked out in colour, so they read at a glance.

## Acceptance

- Each turnout button shows a Y: a stem from the bottom forking into two arrows, up-left and up-right at 45°.
- The button's own way (left on „Zwrotnica w lewo”, right on „Zwrotnica w prawo”) and the stem use the symbol colour (orange at rest, dark on the lit lens); the other way uses a muted colour.
- Size, position, lit and disabled states are unchanged (the symbol still fades to 30% when disabled).

## Verification

- E2E: each button's own arm is in the symbol colour and the other in the muted colour, at rest and lit.
- Manual close-up of both buttons at rest, lit and disabled in Chromium.

## Report

- Met locally on 2026-12-06.
- Gaps filled by the agent: the muted colours (#8c7b64 on the dark lens, #8a5a22 on the lit one) and the arrow proportions.
