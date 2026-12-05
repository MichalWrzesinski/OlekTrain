# TASK-021 House scenery item

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-020

## Goal and scope

Owner request (2026-12-05): a new decorative item, a house, in the palette with the trees and stations.

## Acceptance

- The scenery palette („Drzewa i dworce”) offers **Dom** after the broadleaf tree, with its own icon.
- The house takes one cell and follows the placement and removal rules of the other scenery (OT-03).
- It is built from primitives like the rest of the scenery: cream walls with cream gables, brown trim and door, lit windows, a door, a brick chimney and a red gable roof.
- In winter the roof turns white with the meadow and foliage; no geometry is rebuilt.
- The girl, the snowman and the butterflies never stand on a house cell, since it is not free.

## Verification

- Unit test in `src/game/game-core.test.ts`: the scenery catalogue lists `house` 1 × 1.
- Manual screenshots in Chromium: the palette, four houses beside a line in Buduj, Jedź in summer and in winter.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent: the house is 1 × 1 like a tree; the roof is white in winter.
