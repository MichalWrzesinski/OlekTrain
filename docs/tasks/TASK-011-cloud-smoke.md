# TASK-011 Smoke as solid cloud puffs

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-010

## Goal and scope

Owner request (2026-12-05): smoke should be three or four visible cloud puffs that look like the background clouds. The old smoke was sparse and see-through. A puff appears fully opaque and disappears shortly after.

## Acceptance

- Each puff is drawn like the sky clouds (`src/assets/chmura.svg`): the same outline, a cream-to-pale-blue gradient and white highlights.
- A puff appears at opacity 1.0, stays opaque briefly, then fades to nothing within about a second.
- The steam locomotive keeps three to four clouds in view while running, and fewer at rest.
- The diesel gives a small dark puff now and then; the electric locomotive has no smoke.
- Smoke still never affects the simulation (OT-11).

## Verification

- Unit test `src/render/smoke.test.ts`:
  - the opacity curve starts at 1, never rises and ends at 0;
  - the steam puff count in view while running is 3–4.
- Manual check in Chromium at 1280 × 720 with the steam locomotive running in the follow camera.

## Report

- Met locally on 2026-12-05 (macOS, Chromium): 70 unit tests, 36 E2E.
- Puffs are fully opaque for the first 30% of their life, then fade with a smoothstep.
- The maximum number of puffs at once dropped from 96 to 16, so there are fewer sprites to draw.
- Gaps filled by the agent:
  - the diesel's puffs are the same cloud shape tinted dark grey;
  - puffs tilt slightly at random so consecutive ones do not look identical.
- Review round 1 (approved, visual fixes applied):
  - the cloud is anchored by the bottom of its outline on the chimney, so it rises out of the stack instead of covering it;
  - the rim gradient and the bottom shading now match `chmura.svg`;
  - no dark edge fringe was visible in the follow camera.
