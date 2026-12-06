# TASK-051 Sound after returning to the game

Status: IN REVIEW · Priority: high · Iteration: 4 · Depends on: TASK-050

## Goal and scope

Owner report (2026-12-06), Safari on a MacBook: the train was stopped, the owner used other apps for a while, came back to the tab and pressed GO. The train started but there was no sound.

Cause: Safari suspends the audio context of a page left in the background. The game asked the old context to resume on the next press, which in Safari can leave it silent.

## Acceptance

- After the audio was suspended or interrupted, the next press (GO, a direction lamp, any button or key) brings sound back: the running loop plays when the train runs, one-shots play again.
- Loaded recordings are not fetched or decoded again; a horn pressed as the first gesture back plays at once.

## Verification

- Browser test: drive, stop, suspend the audio as Safari does, press GO; a new context was made, it runs and the loop plays. Playwright here has no WebKit, so the owner checks Safari on the MacBook.

## Report

- Met locally on 2026-12-06.
