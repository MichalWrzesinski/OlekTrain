# TASK-006 Single mode button, Losuj maps, one-cell straights, closer follow camera

Status: DONE · Priority: high · Iteration: 3 · Depends on: TASK-005

## Goal and scope

Owner request (2026-12-03):

- The follow-camera close-up must be closer.
- Replace the turnout-shaped mode selector: in **Jedź** only **Buduj** is shown, in **Buduj** only **Jedź**; below it, after a gap, **Wyczyść** and **Losuj**.
- **Losuj** loads one of several ready maps, medium and very advanced, with many tracks, turnouts, stations and trees.
- One-cell straights (1 × 1), because two-cell straights and 2 × 2 curves cannot always close a gap.

## Acceptance

- Mode button shows only the other mode; focus stays on the mode button after switching.
- **Wyczyść** and **Losuj** are visible only in **Buduj**; **Losuj** never repeats the previous map.
- Four maps (two medium with 4 turnouts, two very advanced with 8 and 12 turnouts); every map places validly, has no open track ends and a closed route; each has at least two stations and ten trees.
- Horizontal and vertical 1 × 1 straights in the straights palette, joining both two-cell straights and curves.
- Close-up at 0.18 of the overview distance (5.5× closer).

## Verification

Unit: catalogue footprints, one-cell joins, map validity and connectivity, map choice. E2E: smoke (single mode button and focus), Losuj loads a different drivable map, open-end lock without reselecting Jedź. Manual check in Chromium at 16:9.

## Report

- Met locally on 2026-12-03 (macOS, Chromium): 55 unit tests, 28 E2E.
- Maps: „Dwie mijanki” (passing loops top and bottom), „Boczne objazdy” (vertical-turnout bypasses on both sides), „Węzeł z przejazdami” (passing loops plus two crossovers, uses 1 × 1 straights), „Wielki węzeł” (side bypasses, inner passing loops and a double crossover, 12 turnouts).
- Start still opens one of the three simple loops (OT-01); Losuj is the way to the larger maps.
- Review round 1 (approved, fixes applied): turnout controls keep clear of the game's own buttons (mode, Wyczyść/Losuj, home, driving lamps) and wait hidden when no free spot remains, so on dense maps in the close-up they no longer cover **Buduj**; Losuj resets the keyboard board cursor and the field highlight. Checked at 844 × 390. `lastMap` deliberately survives a new Start, so Losuj still avoids the last map of the run.
