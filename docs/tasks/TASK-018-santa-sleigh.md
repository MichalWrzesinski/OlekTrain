# TASK-018 Santa's sleigh with reindeer in winter

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-017

## Goal and scope

Owner request (2026-12-05): a new flying object, Santa's sleigh pulled by reindeer. It comes in winter only and flies across like the plane.

## Acceptance

- New random event `sleigh`, winter only, chosen with the other events of the season.
- The model is built from primitives:
  - a red sleigh with a curled front and gold runners;
  - Santa in a red coat and hat, with a white beard and trim, and a sack;
  - four reindeer in two pairs on reins, with antlers; the lead pair have red noses.
- It crosses the sky like the plane, entering and leaving beyond the edges of the view (x −16 → 34 in about 16 s), dipping gently, while the reindeer gallop.
- The seasons of all events are kept in one table, `AMBIENT_SEASONS`.

## Verification

- Unit tests in `src/game/ambient.test.ts`:
  - each season shows every one of its events and only those;
  - the sleigh comes only in winter and the butterflies only in summer.
- Manual check in Chromium with a temporary preview page (not committed), close up and from the overview camera.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent: four reindeer in two pairs, red noses on the lead pair.
