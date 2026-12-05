# TASK-037 Track symbols on the turnout buttons

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-036

## Goal and scope

Owner request (2026-12-05): like the direction lamps, the turnout buttons drop their arrows. They show railway track: a turnout with its way to that side marked, at 45° to the left or right.

## Acceptance

- Each turnout button shows a turnout from above in the lamp's symbol colour: a common track with sleepers from the bottom, the straight way faint and the way 45° to the button's side bright (up-left on **Zwrotnica w lewo**, up-right on **Zwrotnica w prawo**).
- Colours and states are unchanged: orange when not set, dark on the lit lens when set, faded to 30% when disabled.
- Size, position, names and behaviour are unchanged.

## Verification

- E2E turnout test (CP-003) unchanged and passing.
- Manual screenshots in Chromium at rest and with a way set.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent: "the direction marked in colour" is shown by brightness within the one-colour symbol (the chosen way full, the straight way faint), since lamp symbols are one colour.
