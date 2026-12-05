# TASK-015 Winter girl: black tights, brown boots; two-hand wave

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-012

## Goal and scope

Owner request (2026-12-05):

- the winter girl gets black legs and brown shoes;
- the girl waves with both hands, not one;
- the wave is improved for both the summer and the winter look.

## Acceptance

- Winter: black tights and brown ankle boots with a darker cuff. Summer keeps bare legs and pink shoes.
- Both arms are raised. Each arm has an elbow joint, and both forearms wave together, mirrored, with a slight sway at the shoulder.
- The rest pose, when the loop stops, keeps both hands raised.
- The coat sleeves follow both joints in winter.

## Verification

- Manual check in Chromium with a temporary preview page (not committed): summer and winter, front, mid-wave and side.
- E2E: the girl tests in `e2e/critical-paths.spec.ts` still pass. They check placement and facing.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent:
  - ankle boots rather than tall boots;
  - the hands wave in sync (mirrored) at about 1.4 waves per second.
