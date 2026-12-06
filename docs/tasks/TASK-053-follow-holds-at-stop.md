# TASK-053 Śledzenie holds its view when the train stops

Status: IN REVIEW · Priority: medium · Iteration: 4 · Depends on: TASK-052

## Goal and scope

Owner report (2026-12-06): stopping the train with GO left Cała mapa and Z lokomotywy as they were, but Śledzenie zoomed back out to the whole board. All three cameras should behave alike: the view stays as it was at the stop.

## Acceptance

- In Śledzenie, when the train stops (GO, the open-end lock), the close-up stays where it was; a zoom under way finishes. Starting again follows on from there.
- The whole board comes back only after a camera change, a return from Buduj or reduced motion turned on; with reduced motion Śledzenie keeps the whole board as before.

## Verification

- Unit tests for `FollowCamera` (holds at the stop, finishes a zoom, follows on).
- Browser test: after GO stops the train the close-up stays.

## Report

- Met locally on 2026-12-06.
