# TASK-036 Locomotive symbols on the direction lamps

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-035

## Goal and scope

Owner request (2026-12-05): the driving controls have too many arrows and it is unclear what does what. The left and right direction buttons show the steam locomotive icon of the Buduj locomotive choice, one-colour white/orange: facing left on the left button, facing right on the right one.

## Acceptance

- The direction lamps show the steam locomotive silhouette from the Buduj palette (boiler, chimney, cab with a window, cowcatcher, three wheels) in the lamp's symbol colour: orange when unlit, dark on the lit orange lens.
- **Kierunek w lewo** faces left (chimney first), **Kierunek w prawo** is the mirror image facing right.
- Size, position, names and behaviour are unchanged.

## Verification

- E2E driving and turnout tests unchanged and passing (names, colours).
- Manual screenshot in Chromium.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent: the palette icon was redrawn as a one-colour silhouette (the window cut out, wheels apart from the body) so it reads in a single colour, and a third, smaller middle wheel was added (the palette icon has two).
