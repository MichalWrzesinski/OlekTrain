# TASK-037 Track symbols on the turnout buttons

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-036

## Goal and scope

Owner request (2026-12-05): like the direction lamps, the turnout buttons drop their arrows. They show railway track: turnouts with the chosen direction marked, at 45° to the left or right.

## Acceptance

- Each turnout button shows track from above in the lamp's symbol colour: a common track from the bottom splitting into two ways 45° up-left and up-right, the way on the button's side bright with sleepers and the other faint (left bright on **Zwrotnica w lewo**, right on **Zwrotnica w prawo**).
- Colours and states are unchanged: orange when not set, dark on the lit lens when set, faded to 30% when disabled.
- Size, position, names and behaviour are unchanged.

## Verification

- E2E turnout test (CP-003) unchanged and passing.
- Manual screenshots in Chromium at rest and with a way set.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent: "the direction marked in colour" is shown by brightness within the one-colour symbol, since lamp symbols are one colour. The split is drawn symmetric (left and right ways) rather than straight plus branch: each button sets the way to the driver's left or right, which on a real turnout may be the straight way, so a symmetric split never shows a branch that is not there.
