# TASK-003 Catalogue visuals, smoke and platforms

Status: DONE · Priority: high · Iteration: 2 · Depends on: TASK-002

## Goal and scope

Replace placeholders with the agreed visuals: the six rolling-stock models, smoke per locomotive, layered trees, stations with sandstone platforms, terracotta roofs and safety lines, and a deeper hanging island; record first performance numbers.

## Acceptance

- OT-11: real 3D models of all six choices oriented to the route; the diesel's long hood leads; steam emits abundant white smoke from the chimney, diesel a little black smoke from its exhaust, electric none; smoke is created at the emitter and drifts in world space without affecting the simulation.
- OT-05: white safety line on each long platform edge with a track running alongside (north/south, east/west, both), none for perpendicular or one-row-away track, updated immediately on edits; rail geometry is the evidence.
- Trees with layered foliage and stations visible in both cameras; the island reads as the same place in both views.
- Frame timing measured on a populated board with steam and recorded in the technical profile.

## Out of scope

Pixel-exact match with the PNG mock-ups, audio, PWA and native shells (TASK-004+).

## Verification

Unit tests `src/game/platforms.test.ts`; existing CP-001/CP-002 E2E; close-up captures of each locomotive and both views compared with `docs/design/prototype/Zrzuty/` (26–29, 20–22).

## Report

- Met locally on 2026-12-02 (macOS, Chromium 159 headless): 40 unit tests, 16 E2E pass; build 657 kB JS (174 kB gzip).
- Models are a one-to-one port of `train-models.js` primitives into vertex-coloured geometry (one draw call per car); the diesel is rotated 180° as in the prototype.
- Smoke: pooled sprites (max 96), prototype emission rates, lifetimes and drift; the view only reads car poses.
- Platform adjacency lives in `src/game/platforms.ts` (pure, tested), rendered as white strips on the platform.
- Island: seven strata from the prototype outline, lower ones roughened; still a stylised approximation of `wyspa-bez-siatki.png`.
- Frame timing (populated 14 × 8 loop, two stations, nine trees, steam and diesel, 1440 × 810, 5 s): p50 16.7 ms, p95 16.7 ms, no frame over 50 ms after warm-up; one ~270 ms first-frame shader compile.
- Limitations: reference phones/tablets not measured yet (no device access in this environment).
- Independent review: approved; non-blocking notes addressed (vertical-station both-edges and perpendicular tests; frame cap documented in the technical profile).
