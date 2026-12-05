# TASK-019 Random effects follow the owner's seasonal list

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-018

## Goal and scope

Owner's list of random effects (2026-12-05):

1. summer girl on a random free cell (summer);
2. winter girl on a random free cell (winter);
3. snowman on a random free cell (winter);
4. balloon (summer only);
5. Santa's sleigh with reindeer (winter);
6. birds, unchanged (both seasons).

## Acceptance

- The girl wears her dress in summer and her coat in winter, on a random free cell (TASK-012, TASK-015).
- The snowman stands on a random free cell in winter (TASK-016).
- The balloon comes only in summer; the sleigh only in winter (TASK-018); the birds in both.
- The seasons of all timed events are kept in one table, `AMBIENT_SEASONS` in `src/game/ambient.ts`; the girl's outfit and the snowman follow `state.season` directly.

## Verification

- Unit tests in `src/game/ambient.test.ts`:
  - each season shows exactly its own events;
  - the balloon comes in summer only, the birds in both, the sleigh in winter only.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent:
  - The plane and the butterflies are not on the owner's list. They stay as they were: the plane in both seasons, the butterflies in summer. The owner may remove them or limit them to one season.
  - The girl stays on every visit, as before, rather than becoming a timed event.
