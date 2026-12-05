# TASK-016 Hare removed, winter snowman

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-014

## Goal and scope

Owner request (2026-12-05): remove the hares and add a snowman. In the owner's list of random effects, the snowman appears on a random free cell in winter.

## Acceptance

- The hare is gone from the random events, with its placement rules and tests.
- In a winter Jedź a snowman stands on a random free cell other than the girl's, chosen anew on every entry. It is hidden in summer, in Buduj, and when there is no free cell.
- The snowman is a toy model built from primitives:
  - three snowballs, with coal eyes, smile and buttons;
  - a carrot nose and twig arms;
  - a red scarf and a black top hat with a red band.

## Verification

- Unit tests in `src/game/ambient.test.ts`:
  - no hare is ever scheduled;
  - the snowman cell is free and never the girl's;
  - a full board gives no snowman cell.
- E2E `e2e/critical-paths.spec.ts`: in winter the snowman stands on a free cell that is not the girl's; there is no snowman in summer.
- Manual check of the model in Chromium (front, side and three-quarter, next to the winter girl), using a temporary preview page that is not committed.

## Report

- Met locally on 2026-12-05.
- Gap filled by the agent: the snowman stays for the whole Jedź visit like the girl, rather than coming and going like a timed event. A snowman that appears and vanishes would look odd.
