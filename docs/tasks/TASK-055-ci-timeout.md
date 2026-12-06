# TASK-055 CI time limit

Status: IN REVIEW · Priority: high · Iteration: 4 · Depends on: TASK-054

## Goal and scope

Owner report (2026-12-06): the last deploy did not happen. CI on `main` for the TASK-054 follow-up was cancelled twice at the 20 min job limit while the browser tests were still passing (66 tests, software WebGL, 12 min on the pull request, over 18 min on `main`), so the deploy that follows a green CI was skipped.

## Acceptance

- The CI job has room for the browser tests on a slow runner (35 min); the deploy runs again after CI on `main`.

## Verification

- CI green on the pull request and on `main`; the deploy workflow succeeds.

## Report

- Met on 2026-12-06.
