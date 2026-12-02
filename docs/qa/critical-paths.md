# Critical paths

Plan per [critical paths standard](../standards/development/critical-paths.md). Results of runs go to `docs/qa/runs/` tied to commit, build, platform and environment.

| Path                              | Observable end-to-end result                                                                                                                                                                                                                                                                                                                        |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CP-001 Start, edit and drive      | Start selects a playable preset. Build shows a 20 × 10 grid. Invalid placements leave the board intact, clicking an occupied cell removes the whole item, and clearing retains the consist. After using new tracks or scenery, Drive shows the same layout in perspective.                                                                          |
| CP-002 Route and controls         | A left or right arrow on a stationary train starts it in the chosen screen direction on a horizontal track. Reverse placement order and repeat. Validate the lights, closed-loop continuity and the open-end lock, including the exact overrun and reset through **Buduj** without edits.                                                           |
| CP-003 Turnouts and consist       | Set a turnout from **Jedź**. Approach from common, straight and branch with both settings. Observe automatic alignment when needed and confirm that all three wagons follow the locomotive's chosen traversal. Switch during traversal and verify the current consist still follows its path. Compare all six models and the three smoke behaviors. |
| CP-004 Installation and lifecycle | Launch the web build, install and relaunch the PWA offline, and install developer or candidate packages on supported native targets. Verify landscape behavior and return from background or portrait without losing the board or advancing the train in the background.                                                                            |

Release readiness requires versioned web, PWA and native artifacts from the same source revision, reproducible build instructions, supported-target evidence, asset attribution, an operational handoff and a human-approved production candidate. A build artifact proves packaging. Record the separate install, run, interaction and release checks. Record unverified targets with the missing device, access or credential.

## Readiness

| Path   | Automated coverage                                                                                                      | Status                                                  |
| ------ | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| CP-001 | Unit: `src/game/game-core.test.ts` (occupancy, presets); E2E smoke: `e2e/smoke.spec.ts` (Start → Build → Drive → clear) | Partial — editor palette and Drive layout not built yet |
| CP-002 | Unit: route selection                                                                                                   | Not ready — driving simulation pending (TASK-002)       |
| CP-003 | Unit: turnout ports and links                                                                                           | Not ready — turnout controls and rolling stock pending  |
| CP-004 | —                                                                                                                       | Not ready — PWA and native shells pending               |
