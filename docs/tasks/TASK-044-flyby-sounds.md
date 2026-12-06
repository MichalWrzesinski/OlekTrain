# TASK-044 Fly-by sounds and a new train sound

Status: IN REVIEW · Priority: high · Iteration: 4 · Depends on: TASK-043

## Goal and scope

Owner request (2026-12-06): replace the running-train recording and add a sound to the plane, Santa's sleigh and the flock of birds, played once per pass and timed to fit the length of the recording.

## Acceptance

- `train.wav` is the owner's `train2.wav` (9.9 s), still a seamless loop while the train runs.
- `plane.wav`, `sleigh.wav` and `birds.wav` (5 s each, the owner's recordings) play once per pass of their event.
- Each starts half its length before the flier passes the middle of the board (plane 4.5 s, sleigh 5.8 s, birds 2.2 s into the event), never before the event begins, so the sound peaks over the board and ends before the flier leaves the view.
- The sound button silences them; leaving Jedź or hiding the game cuts one still playing; a fly-by never overlaps its own sound.

## Verification

- Unit tests: the three kinds with a sound; the start offset; each flier is over the board's middle at its crossing time and still showing when its sound ends.
- E2E: the new recordings are served and decode.
- Not verified by ear by the agent: the owner listens on production.

## Report

- Met locally on 2026-12-06.
- Gaps filled by the agent: centring each sound on the pass over the middle of the board, the fly-by volume (0.8), file names `plane`/`sleigh`/`birds`.
