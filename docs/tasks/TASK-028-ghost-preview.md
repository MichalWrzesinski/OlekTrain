# TASK-028 Place by clicking anywhere in the preview; see-through item preview

Status: IN REVIEW · Priority: high · Iteration: 3 · Depends on: TASK-027

## Goal and scope

Owner request (2026-12-05): in **Buduj** the player had to click the top-left cell of the area where an item goes, which is awkward for 2 × 2 and 2 × 1 items. Allow a click anywhere in the highlighted area. Instead of the highlighted area, show the item itself, see-through.

## Acceptance

- `placementAnchor` (`src/game/board.ts`): the footprint covers the cell under the pointer, centred on it for odd sizes (the 3 × 1 station) and extending right and down for even ones, clamped onto the board. It changes only when the pointer crosses a cell edge.
- `editAt`: an item under the pointer is removed (as before, even with a tool selected); otherwise the selected item is placed at that anchor, or rejected if it overlaps.
- While hovering (or with the keyboard cursor) the selected item shows as a see-through model (`Stage.setGhost`, opacity 0.55) where a click would put it; over a red area when it does not fit. Hovering an item still marks it red for removal; with no tool the cell highlight stays.
- Clicking at the board edge places the item slid back onto the board instead of rejecting it.

## Verification

- Unit tests in `src/game/game-core.test.ts`: anchors for 1-, 2- and 3-cell items, stability within a cell, edges, the pointer always inside the footprint; `editAt` places, rejects overlap and removes.
- E2E `e2e/critical-paths.spec.ts`: the preview at the last column, placing there, the centred station rejected over a tree, removal and placement (probe `ghost()`).
- Manual screenshots in Chromium.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent: even-sized items extend right and down from the cell under the pointer (centring them on the pointer made the preview flip at every cell centre); a click at the edge now places instead of being rejected.
