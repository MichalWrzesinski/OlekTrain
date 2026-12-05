# TASK-009 Icon controls, camera slot, girl in a dress facing the locomotive

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-008

## Goal and scope

Owner request (2026-12-05) with a second reference photo:

- The girl gets long loose hair and a dress, is 40% smaller and always faces the locomotive.
- The text buttons „Śledzenie” and „Z lokomotywy” become icons chosen like a locomotive: a map view and a car steering wheel.
- The upper left becomes one row of square icons, from the left: home (moved from the upper right), the Buduj/Jedź switch, Losuj (two arrows) and Wyczyść (a bin).

## Acceptance

- Girl: long, loose, wavy fair hair parted in the middle; cream dress with small pink, orange and green flowers, puffed short sleeves and a flared skirt; bare legs and pink shoes. Drawn at 0.84× instead of 1.4×. Her front points at the locomotive on entry and while the train moves.
- Camera: an icon slot at the lower left in Jedź (where the consist slots sit in Buduj). Opening it shows the map (Śledzenie) and steering-wheel (Z lokomotywy) options; the opener shows the current mode and is named „Kamera · …”. Choosing works like the consist slots (closes, returns focus).
- Top row: home, mode switch, Losuj, Wyczyść, left to right on one line; Losuj and Wyczyść only in Buduj. Accessible names stay „Menu główne”, „Buduj”, „Jedź”, „Losuj”, „Wyczyść”, with matching tooltips.
- Turnout controls keep clear of the new buttons.

## Verification

E2E: `e2e/smoke.spec.ts` (icon row order on one line, camera slot visible in Jedź), `e2e/critical-paths.spec.ts` (camera chosen through the slot; the girl faces the locomotive on three entries). Manual check in Chromium at 1280 × 720 and 844 × 390, and of the model from the front, side and back.

## Report

- Met locally on 2026-12-05 (macOS, Chromium): 64 unit tests, 34 E2E. The first-person E2E gets a 60 s budget: with parallel workers on software WebGL it passed 30 s.
- Gaps filled by the agent: Jedź icon is a green start button and Buduj a hammer; the girl's shoes are pink Mary Janes (not in the photo); the camera slot sits at the lower left, which is free in Jedź.
- Review round 1 (changes requested, fixes applied):
  - turnout controls could cover the open camera options; the lower bar now stacks above them, and opening the slot moves controls off the options;
  - driving lamps, arrows and turnout controls close an open camera slot;
  - bodice flowers now sit on the tapered bodice surface;
  - the facing check is listed under CP-001, where its test lives.
