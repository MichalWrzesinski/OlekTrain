# TASK-024 Passenger coach painted like the blue electric locomotive

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-023

## Goal and scope

Owner request (2026-12-05): the passenger coach model gets the colours of the blue electric locomotive (the blue, the grey, the stripe on the side and so on).

## Acceptance

- The coach in `src/render/rolling-stock.ts` uses the electric locomotive's palette: body `#287ec3`, underframe `#1c4868`, roof `#c3d8df`, a white stripe `#dceef6` low on the side, windows `#6aadc8` in a dark band `#23475b` (with a light `#c6e6f0` glint near the top of each window, a coach-only detail), and a dark door `#243f54`. The gold stripe is gone.
- Shape, size and the consist icon are unchanged (the icon already uses the electric's blue).

## Verification

- Manual screenshots in Chromium before and after, with the electric locomotive leading the coach.

## Report

- Met locally on 2026-12-05.
