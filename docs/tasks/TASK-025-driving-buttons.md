# TASK-025 GO button, smaller arrows, turnout buttons styled like the arrows

Status: IN REVIEW · Priority: high · Iteration: 3 · Depends on: TASK-024

## Goal and scope

Owner request (2026-12-05):

- The start/stop button labelled „Jedź” grows by 15% and reads „GO”.
- The left and right arrows shrink by 20%.
- The turnout buttons take the arrows' new size and their style: always fully opaque, the active way lit orange, the other black. While no turnout can be set, only their white arrows are at 50% opacity.
- All buttons are the same distance from GO.

## Acceptance

- `#driving` sizes come from `--lamp-size`: GO 1.15×, arrows and turnout buttons 0.8×.
- GO shows „GO”; its accessible name starts with „GO —” (start, stop, end of track).
- The turnout buttons sit 60° up to the left and right of GO, with the same edge-to-edge gap to GO as the arrows.
- Turnout buttons: opacity 1 always; `is-lit` (orange) only on the way that is set; disabled buttons fade only their SVG arrow to 0.5.

## Verification

- E2E `e2e/critical-paths.spec.ts` (turnout buttons): sizes, equal gaps to GO for all four buttons, the set way lit and the other dark, the opacities when disabled.
- Manual screenshots in Chromium, desktop and phone landscape, lit and dark.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent: the turnout buttons sit on an arc 60° above the horizontal, so they keep the gap to GO without touching the arrows; the accessible name of GO now starts with „GO” to match its visible label.
