# TASK-052 Cała mapa fits the tracks

Status: IN REVIEW · Priority: high · Iteration: 4 · Depends on: TASK-050

## Goal and scope

Owner report (2026-12-06): on a computer the Cała mapa zoom was visible but too small; on an iPhone there was no visible difference from the overview. Target: all tracks in view, without spare ground round the trackbed.

Cause: at the overview angle and wide lens the near edge of the board spans the screen width long before the board fills its height, so moving the camera 10% closer changed little, and on the wide iPhone screen almost nothing.

## Acceptance

- Cała mapa fits the bounds of the laid tracks (plus a train's height) to the screen with a small margin, on desktop, iPhone and iPad aspects; a short line is shown at least 8 × 4 cells.
- It uses a steeper view (45°) through a longer lens (30° vertical, widened on narrow screens) so the tracks fill the screen rather than the near edge.
- The view is refitted after layout changes and resizes and stays still while the train runs; arrows still resolve against the reference camera.

## Verification

- Unit tests for `fitOverview` (desktop, iPhone and iPad aspects, centring, partial layouts).
- Browser test: the cell grows over 1.5× the overview, both ends of the line stay on screen and span most of its width; preview checked at 1024×768, 844×390 and 1440×810.

## Report

- Met locally on 2026-12-06.
