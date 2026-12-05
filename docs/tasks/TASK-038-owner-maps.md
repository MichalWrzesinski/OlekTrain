# TASK-038 The owner's three ready maps

Status: IN REVIEW · Priority: high · Iteration: 3 · Depends on: TASK-037

## Goal and scope

Owner request (2026-12-05): remove the ready maps set so far and replace them with the three maps in the owner's pictures.

## Acceptance

- **Losuj** (and Start without a saved board) offers exactly three maps, in this order: „Serpentyny”, „Dwie pętle”, „Mijanki z łącznikami”.
- „Serpentyny”: the existing single winding line and side stations, with the pictured scenery: pines along the edges and in the lobes, houses at (2–3, 2), (9–10, 1) and (16–17, 2), oaks at (9–10, 0), (9–10, 8) and the bottom corners.
- „Dwie pętle”: the existing two loops and link, stations at (15, 0) and (2, 9) only, the two groves, and the pictured houses and trees above, between and below the loops.
- „Mijanki z łącznikami”: the outer ring with the top and bottom passing loops; on rows 3 and 6 the inner runs carry a turnout pair at columns 7 and 11 whose branches meet, forming two C-shaped links; stations at (5, 1) and (12, 8); the pictured pines, oaks and houses.
- „Dwie mijanki”, „Węzeł z przejazdami” and „Wielki węzeł” are removed.

## Verification

- Unit tests: every map is a fully connected network with a closed route; the three names and order; Serpentyny and Dwie pętle counts; Mijanki z łącznikami has eight turnouts and its four link branches meet in pairs.
- E2E Losuj and restore tests unchanged and passing; manual top-down screenshots in Chromium compared with the owner's pictures.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent: the third map's name, „Mijanki z łącznikami”; tracks and cells were read from the pictures (the first two match the existing track plans).
