# Architecture

Static single-page game; the same `dist/` build is served on the web, cached by the PWA service worker and bundled into Tauri shells.

## Modules

| Path            | Responsibility                                                                                                                                                                                                                    | May depend on               |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `src/game/`     | Typed game rules: catalogue (footprints, ports, links), board occupancy and edits, platform adjacency, track network (port pairing), route selection, presets, seeded randomness, deterministic drive simulation (`DriveSession`) | nothing outside `src/game/` |
| `src/render/`   | Three.js stage: island, grid, track meshes, scenery, rolling-stock models, smoke, cameras, ground-plane picking                                                                                                                   | `src/game/`, `three`        |
| `src/ui/`       | DOM screens and controls, app state wiring, announcements                                                                                                                                                                         | `src/game/`, `src/render/`  |
| `src/platform/` | Orientation, lifecycle, PWA/Tauri adapters (planned)                                                                                                                                                                              | browser / Tauri APIs        |

## Track model

- Every piece has ports on the half-cell lattice of its footprint and links between ports (straight or quarter circle with a tangent corner). Turnouts have `common`, `straight`, `branch` ports and two links.
- Two ports connect when their world positions coincide and their outward tangents are opposite; a point shared by more than two ports connects nothing.
- Turnout settings are explicit state keyed by placed item uid (`TurnoutState`), not stored on the layout.
- Route for Drive: first closed loop in placement order, otherwise the longest open route from a free end (ties: placement order).

## Drive simulation

`DriveSession` owns the trail of spans already traversed by the consist, the locomotive position along it, the direction and the explicit turnout settings. Arrows are screen-relative through an injected projector (the Drive camera). Wagons sample the trail, so a later turnout change only affects the next approach. Time comes from `advance(seconds)`; the UI loop pauses when the page is hidden, in portrait or off the game screen.

## Data

No personal data and no network calls in the first release. Board state lives in memory; the last board is also written to `localStorage` (`src/platform/saved-layout.ts`, key `olektrain.layout`) and rebuilt on Start through the normal placement rules (`src/game/saved-layout.ts`), so an invalid entry is ignored.
