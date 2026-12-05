# TASK-008 Girl figure on a random free cell in Jedź

Status: DONE · Priority: medium · Iteration: 3 · Depends on: TASK-007

## Goal and scope

Owner request (2026-12-05): in **Jedź**, a little girl appears on a random free cell, at a different position on every entry into **Jedź**. A complete 3D model (head, torso, limbs) in the style of the title-screen boy (`public/assets/chlopiec.webp`), based on the owner's reference photo.

## Acceptance

- Entering **Jedź** places her on a free cell (no track, tree or station); the next entry picks a different free cell when one exists; none on a full board; hidden in **Buduj**.
- Full figure: head with hair, eyes, cheeks and smile; torso; two arms; two legs with shoes. Style: toy-like, big head, rosy cheeks, round eyes.
- From the photo: fair hair pulled back with loose wisps, big smile with teeth, blue-grey eyes, black T-shirt with green and gold sequins (no lettering).
- No effect on driving, routes or placement.

## Verification

Unit `src/game/figure.test.ts` (free cells on every map, no repeat, full board). E2E in `e2e/critical-paths.spec.ts` (three entries: free cell, different each time, hidden in Buduj). Manual check of the model from the front, side and back in Chromium, and in the game overview.

## Report

- Met locally on 2026-12-05 (macOS, Chromium): 64 unit tests, 34 E2E.
- Gap filled by the agent: legs and shoes are not in the photo — denim leggings and white trainers with pink soles.
- Review round 1 (approved, fixes applied): she held a mid-wave pose when the Jedź loop stopped — now she returns to the greeting pose; the 30 sequins are merged into one mesh per colour (5 draw calls instead of 30; the figure adds about 45); the E2E asks the game whether her cell is free and whether she is actually shown instead of a hard-coded footprint table.
- Scale: modelled 0.62 units tall (child-sized next to the trains) and drawn at 1.4× (about a spruce's height), because at 0.62 she was a few pixels tall in the overview.
