# TASK-057 Faster CI: browser tests in parallel shards

Status: IN REVIEW · Priority: high · Iteration: 4 · Depends on: TASK-055

## Goal and scope

Owner request (2026-12-06): CI took about 26 minutes, too long. Nearly all of it was the browser tests (22.5 min of the last green run on `main`): about 33 tests in two Playwright projects render WebGL in software on a two-worker runner and wait in real time for driving, sky events and weather.

## Acceptance

- The browser tests run in four parallel shards; the build, unit tests and audit run once in their own job.
- The required status `check` keeps its name and passes only when the build and every shard passed, so branch protection needs no change.
- The deploy still takes the `olektrain-web-<sha>` artifact from the CI run on `main`.
- CI wall time well under the previous 26 min (target about 10 min).

## Verification

- CI on the pull request: all shards green, `check` green, wall time recorded.
- After the merge, CI on `main` and the deploy succeed.

## Report

-
