# TASK-017 Plane without the banner

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-016

## Goal and scope

Owner request (2026-12-05): remove the banner the plane tows; only the plane stays.

## Acceptance

- The plane event shows only the red plane, with its spinning propeller. There is no banner, towline or banner texture.
- With the banner gone, the plane is shown larger (×2.6) and a little lower, so it is easy to spot from the overview. It enters and leaves beyond the edges of the overview (x −14 → 34) so it never pops in or out, crosses in about 14 s and its wings rock gently.

## Verification

- Manual check in Chromium with a temporary preview page (not committed), from the overview camera and close up.
- The existing E2E event checks and unit tests pass.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent: the new size, height and gentle wing rock.
