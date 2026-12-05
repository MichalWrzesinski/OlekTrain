# TASK-035 Horn button in Jedź

Status: IN REVIEW · Priority: low · Iteration: 3 · Depends on: TASK-034

## Goal and scope

Owner request (2026-12-05): in Jedź, at the top right, add a horn icon in the style of the train controls: a button to sound the train's horn. Sound effects come in later iterations.

## Acceptance

- In **Jedź** only, a round lamp button **Klakson** (Polish accessible name and tooltip) sits at the top right, the size of the direction arrows, with an orange horn symbol like the idle arrows.
- Pressing it lights the lamp for about half a second; it plays no sound yet and does not affect driving.
- Hidden in **Buduj**.

## Verification

- E2E „the horn sits at the top right in Jedź only and lights up when pressed (TASK-035)” on both projects.
- Manual screenshot in Chromium.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent: the brief light-up gives feedback until the sound exists; the horn symbol was drawn for the lamp.
