# TASK-049 Direction lamps follow the train

Status: DONE · Priority: high · Iteration: 4 · Depends on: TASK-047 · Superseded by TASK-056 (the lamp keeps the sense the train set off in)

## Goal and scope

Owner bug report (2026-12-06): after starting with **GO** the lit direction lamp did not seem to match the train, and pressing the opposite lamp changed nothing.

Cause: the lit lamp was the direction chosen at the start and never changed. Round a loop the train comes back heading the other way on screen while the first lamp stays lit; pressing the other lamp then asked for the way the train was already going. On track at the sides of the perspective view the screen tilt could have the same effect.

## Acceptance

- The lit lamp always shows the way the locomotive heads on screen, also after the train comes round a loop; on track steeper than diagonal on screen it keeps its last way (no flicker).
- While running, the unlit lamp always turns the train round and the lit one keeps its way; at rest either starts the train that way; the next Jedź starts with the lamp last lit.

## Verification

- Unit test round a loop (fails on the old rules); the existing screen-direction tests pass; browser tests pass.

## Report

- Met locally on 2026-12-06.
