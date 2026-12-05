# TASK-014 Season chosen in Buduj

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-012

## Goal and scope

Owner request (2026-12-05): in Buduj the player chooses the season instead of getting a random one. The control works like the locomotive choice, a button with options that open, and it comes before the locomotive.

## Acceptance

- The **Pora roku** slot is the first slot in the lower-left bar in Buduj, before **Lokomotywa**. It offers **Lato** (a sun) and **Zima** (a snowflake), and its opener shows the current choice.
- Choosing a season recolours the island, the trees and the build grid at once in Buduj. The season holds on every entry into Jedź and back.
- Jedź no longer picks a season at random; the random events follow the chosen season.
- Every Start begins in summer, like the consist; the season is not stored.
- The lower-left bar is announced as „Pora roku i skład pociągu”.

## Verification

- E2E `e2e/critical-paths.spec.ts`:
  - the slot comes first and starts at Lato;
  - choosing Zima turns the scene to winter in Buduj and keeps it across Jedź and back;
  - Home and Start return to summer.
- Manual check: Buduj screenshots in Chromium of winter, with the slot open and closed.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent:
  - the season shows in Buduj as well as in Jedź;
  - the build grid gets a snowy tint in winter;
  - the default is summer, and the choice is not stored, like the consist.
- Fixes after the independent review:
  - Start resets the season to summer;
  - the winter grid lines are bluish grey, so they show on snow;
  - the bar's label now names the season;
  - the E2E test finds the first slot by role.
