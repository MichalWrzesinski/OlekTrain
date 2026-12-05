# TASK-022 Scenery drawn with instancing

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-021

## Goal and scope

Owner question (2026-12-05): can many models on the board hurt smoothness? Tracks were already merged into two draw calls. Each tree, house and station was still several separate meshes, so a board full of trees needed hundreds of draw calls per frame and could stutter on weak phones. This task changes rendering only; game rules are unchanged.

## Acceptance

- Each kind of scenery is built from primitives once. Its meshes are merged per material, and a board draws them as one `InstancedMesh` per merged part, rebuilt in `Stage.setLayout`.
- The number of draw calls no longer grows with the number of trees, houses or stations.
- Platform safety lines still show only on edges with an adjoining track (OT-05).
- Winter still recolours foliage and house roofs through the shared materials (`setSceneryWinter`), with no rebuild.
- The look matches the previous build in Buduj and in both Jedź cameras, in summer and in winter.
- Per-board instance buffers are freed on every layout change (`disposeScenery`).
- The Buduj checkerboard is drawn as two instanced meshes instead of 200 cell meshes.

## Verification

- `e2e/performance.spec.ts` checks that a board with all 200 cells planted renders in under 150 draw calls in Buduj and in Jedź. Before this task, that board took about 1300. The test reads `drawCalls()`, which this task adds to the `?e2e` probe.
- Screenshots in headless Chromium with the GPU, of a dense board, compared pixel by pixel with `main` at 1b793dd. Views: Buduj summer, Buduj winter, Jedź follow, Jedź first person and Jedź winter. At most 8 pixels per 1440 × 810 view differ, all on anti-aliased edges.
- Draw calls and frame times recorded in `docs/technical-profile.md` (Performance budgets).

## Report

- Met locally on 2026-12-05. Draw calls per frame on the dense benchmark board: Buduj 1116 → 42, Jedź about 490 → about 42.
- Gaps filled by the agent:
  - The scenery has no random variation per tree; each pine and broadleaf tree has a fixed shape. The deterministic shapes are kept as they were.
  - The build grid used the same one-mesh-per-cell pattern, so it was instanced in this task too.
- Limitation: frame time on the owner's Mac is capped by vsync, both before and after the change. The gain shows as main-thread time (15–16% → 9–11%; 39% → 7–18% with the CPU throttled 6×). It has not been measured on a real phone.
