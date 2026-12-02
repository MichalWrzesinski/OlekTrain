# TASK-002 Vertical slice: edit and drive

Status: READY · Priority: high · Iteration: 1 · Depends on: TASK-001

## Goal and scope

From Start through the editor into a moving train: expandable palettes (straights, curves, turnouts, scenery) with model-based icons, ground-plane picking for placement and removal with field feedback, keyboard cell navigation, Escape behaviour; deterministic drive simulation (injectable clock, frame-rate independent) with screen-relative direction, the three lamps, closed-loop continuity, open-end overrun of one locomotive length and the lock reset through Buduj; placeholder train meshes.

## Acceptance

OT-03, OT-08, OT-09 and the turnout traversal rules of OT-10 at simulation level, with unit tests (seeded layouts, injected time) and browser tests for CP-001 and CP-002.

## Verification

Vitest for simulation and editing; Playwright CP-001/CP-002 on desktop and phone landscape; visual check against `docs/design/prototype/Zrzuty/`.
