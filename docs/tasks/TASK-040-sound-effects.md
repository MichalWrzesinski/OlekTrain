# TASK-040 Sound effects

Status: IN REVIEW · Priority: high · Iteration: 3 · Depends on: TASK-039

## Goal and scope

Owner request (2026-12-06): add the first sound effects to Jedź from the owner's recordings and make the sound button work.

## Acceptance

- While the train runs, `train.wav` plays in a seamless loop; it stops when the train stops, at the end of track, on leaving Jedź and while the game is hidden or paused.
- As the moving locomotive comes within 2.5 board units of the girl, `hej-oli.wav` plays once; it is then blocked for 4 seconds, and an approach during the block is skipped, so a slow pass or a train circling near her never loops the call.
- The girl now stands on a free cell beside the track (sideways or diagonally), so every pass comes within range; any free cell when none is beside the track.
- The **Klakson** lamp plays `klakson.wav` (pressed again, it restarts) and still lights up briefly.
- The sound button turns every effect on or off; off stops the loop and any one-shot at once, and nothing plays while it is off. Leaving Jedź or hiding the game also cuts a horn or greeting still playing.
- The recordings ship with the game in `public/assets/sounds/` and are precached for offline play; audio starts only after the first user gesture (press, release, click or key), as browsers require; it resumes after WebKit's „interrupted” state, and a failed load is retried on the next gesture.

## Verification

- Unit tests for the greeting gate: one call per approach, the 4-second block, silence while standing or without the girl, reset; the girl stands beside the track on every ready map.
- E2E: the recordings are served and decode as audio; the audio context runs and the loop node plays; the loop follows the train and the sound button; the horn is counted with sound on and silent with it off.
- Not verified by ear by the agent: the owner listens on staging.

## Report

- Met locally on 2026-12-06.
- Gaps filled by the agent: the approach distance (2.5 cells), the 4-second block (the owner suggested 3–5), the loop volume under the one-shots, the horn restarting on a repeated press, and placing the girl beside the track so her greeting can always play.
- Not handled: the iPhone ring/silent switch mutes Web Audio, as for other web games.
