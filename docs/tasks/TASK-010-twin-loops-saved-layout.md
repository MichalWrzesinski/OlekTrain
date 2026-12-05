# TASK-010 Dwie pętle map, last board saved locally, even icon spacing

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-009

## Goal and scope

Owner request (2026-12-05) with a sketch of the board:

- Add a ready map like the sketch to **Losuj**.
- Keep the last board the player used or built in local storage; with nothing stored, Start loads one of the **Losuj** maps.
- Space the top-left icons evenly.

## Acceptance

- „Dwie pętle”:
  - two 8 × 8 loops at the ends of the board (columns 0–7 and 12–19, rows 1–8);
  - a link between their inner sides, from a vertical turnout on each loop to a straight between them;
  - a station above and below each loop;
  - a grove of four pines ringed by eight broadleaf trees inside each loop.
- It is offered by **Losuj** alongside the existing four maps.
- Every board change is saved:
  - placing, removing, **Wyczyść** and **Losuj**;
  - the board loaded on Start.
- Start restores the saved board, with the status „Twoja ostatnia trasa…”.
- With no saved board, an empty one or an invalid one, Start loads a **Losuj** map. It never repeats the previous map within a run.
- Storage errors (private mode, full, blocked) never break the game.
- The top-left icons are equally spaced.

## Verification

- Unit tests:
  - `src/game/saved-layout.test.ts`: every map round-trips; nothing, empty, wrong version, unknown pieces, out-of-bounds, fractional or overlapping entries are all rejected.
  - `src/game/game-core.test.ts`: the new map is valid and fully connected; its link runs from branch to branch.
- E2E:
  - board restored after a reload, for both a built board and a Losuj map;
  - a cleared board gives a ready map;
  - even spacing of the icon row.
- Manual check in Chromium at 1280 × 720 against the sketch.

## Report

- Met locally on 2026-12-05 (macOS, Chromium): 68 unit tests, 36 E2E.
- The owner asked for a "fourth" random map. Losuj already had four, so „Dwie pętle” is the fifth.
- Start no longer uses the prototype's three ready loops (OT-01 updated). `loopEntries`/`loopLayout` stay as building blocks.
- The link between the loops is a transfer, as in the sketch: with both turnouts thrown, a train crosses to the other loop and keeps circling there. Coming back needs the reverse direction.
- Gap filled by the agent: an empty board is not stored, so the next Start offers a ready map instead of an empty island.
- Review round 1 (approved): a restored ready map now counts as the last map drawn, so the first Losuj after Start never redraws it. Start's map in E2E stays unseeded; the reviewer simulated all five maps in both directions for 120 s with no open end.
