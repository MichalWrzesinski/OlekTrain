# Technical profile

Versions live in `package.json` / `package-lock.json`; Node in `.nvmrc`.

## Stack and departures from AppStandards defaults

- **Game client:** TypeScript (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), Three.js, Vite. Departure from the React default: prescribed by the brief; a real-time 3D game does not benefit from a component framework, and the DOM controls are few.
- **Native shells:** Tauri 2 for Windows, macOS, Linux, iOS and Android, wrapping the same static web build. Departure: prescribed by the brief (store distribution, native orientation).
- **Local-first, no backend:** no server, database, accounts, telemetry or cloud saves in the first release (brief). Departure from the FastAPI/PostgreSQL default; there is no API contract.
- **Package manager:** npm with a committed lockfile (`npm ci` in CI). TypeScript is pinned to 6.0 because typescript-eslint 8 does not support TypeScript 7 yet.

## Constraints carried from the brief

- Use **TypeScript with strict checking, Three.js and Vite** for the game. Use **Tauri 2** for the five native targets. Share the game build, rules, renderer, assets and HTML controls. Keep the Tauri shell focused on native packaging and lifecycle needs. Record the prescribed stack and the local-first choice in the technical profile as project-specific departures from AppStandards defaults. [Tauri Vite integration](https://v2.tauri.app/start/frontend/vite/)
- Keep one typed game state, a catalogue describing footprints and ports, a track graph with explicit turnout state, and a deterministic simulation that can be tested without Three.js. Use a frame-rate-independent clock and inject time and randomness in tests. Keep simulation, renderer, DOM controls and platform adapters separate enough to test and replace. The editor uses ray or plane picking against the same board coordinates that the Drive renderer uses.
- Use an orthographic overhead camera for **Buduj** and a perspective camera for **Jedź**. Calibrate both to the owner's design composition (see [Rendering calibration](#rendering-calibration)). Keep the layout smooth on the selected phone, tablet and desktop reference devices. Establish and record numerical performance budgets from an early rendering spike. Verify a populated 20 × 10 board, multiple turnout controls and steam without prolonged input lag or recurring frame stalls.
- Use semantic focusable HTML controls and accessible names for game actions. Support mouse, touch and keyboard, visible focus, Escape behavior and predictable tab order. Preserve mobile safe areas and ensure every control and cell remains reachable in supported landscape sizes. Check keyboard, touch and screen-reader status announcements. Show a recoverable Polish state if the required graphics capability is unavailable.
- Use local bundled assets. Define a deployment-safe content security policy, narrowly scoped native capabilities and repeatable dependency installs. Keep secrets in the approved secret store and out of repository files, builds and logs. Review asset rights and applicable child-audience/store disclosures before public release.

## Module boundaries

See [architecture](architecture.md). `src/game/` must not import Three.js or the DOM; tests run in Node.

## Rendering calibration

- Board units: 1 unit = 1 cell; world X = board x, world Z = board y, ground at Y = 0.
- **Buduj:** orthographic top-down camera showing 1000/35.5 ≈ 28.17 units across the 16:9 reference frame, centred on (10, 5) — the prototype's 35.5 px cells at left 145, top 103.9 in a 1000 × 562.8 frame.
- **Jedź:** perspective camera fitted numerically to the prototype trapezoid (far edge 510 px at y 130, near edge 876 px at y 282): vertical FOV 59.7°, pitch 36.54° down, position (10, 6.673, 18.989). Narrower viewports widen the FOV to keep the board width ("contain").
- **Jedź Cała mapa camera** (TASK-050, TASK-052, `src/render/stage.ts`, `src/render/overview-fit.ts`): its own pitch `OVERVIEW_PITCH_DEG` (45°) and vertical fov `OVERVIEW_FOV` (30°, widened on screens narrower than the reference composition); `fitOverview` aims at the middle of the track bounds across the board and searches the aim along it for the closest distance that keeps every bound corner (rails and a train's height, inset by `RAIL_INSET`, at least `OVERVIEW_SMALLEST` 8 × 4) inside the screen less `FIT_MARGIN`, with the tracks' vertical middle near `CENTRE`; refitted on layout change and resize, never moving while driving; `cameraEngaged` is true in this mode, since screen positions differ from the reference camera that resolves the arrows.
- **Jedź follow camera** (`src/render/follow-camera.ts`): while the train runs the aim point (the middle of the screen) moves from the overview aim (10, 9.98) to the locomotive and the distance shrinks to 0.189 of the overview (11.21 → 2.12 units). Pitch, yaw and FOV stay unchanged. Zoom in takes 0.9 s (smoothstep); when the train stops the camera holds its view, finishing a zoom under way (TASK-053), and only `reset()` (camera change, Buduj, reduced motion) brings back the overview; the aim follows with a 0.3 s time constant and leads by the locomotive's velocity × 0.3 s (velocity smoothed over 0.15 s), so at steady speed it sits on the locomotive; it never strays more than 0.35 units from it. `prefers-reduced-motion: reduce` keeps the overview. Turnout controls follow the camera every frame and hide while their turnout is off-screen.
- **Jedź first-person camera** (`src/render/cab-camera.ts`): eye 0.3 ahead of the locomotive centre at height 0.3, aimed at a ground point 2.6 ahead along the heading; the heading follows the track tangent with a 0.08 s time constant and snaps on reversal. Near plane 0.03 in this mode (0.2 otherwise). Off-screen and behind-camera turnouts have no control.
- **Arrows:** the `DriveSession` projector uses a fixed copy of the overview camera (`Stage.toReferenceClient`), never the moving camera, so arrows mean the same in every camera mode.
- **Smoke** (`src/render/train.ts`, styles in `src/render/rolling-stock.ts` `SMOKE`): camera-facing sprites using four canvas textures, drawn once from a fixed seed. Each texture is a round, uneven puff (`puffLumps`): a central body and 6–8 bulges inside the inscribed circle, painted in the sky clouds' gradient with a rim and highlights. A puff picks a texture at random, is tinted per locomotive and is anchored by its bottom on the emitter. Each puff is fully opaque for the first 30% of its life and then fades out with a smoothstep (`cloudOpacity`). Steam emits 3.2 puffs/s over a 1.15 s life (about 3.7 in view), and at most 16 puffs exist at once.
- **Random events** (`src/game/ambient.ts`, `src/render/ambient.ts`):
  - `AmbientDirector` (pure) decides when each event starts and which one, drawing only from the events of the season (`AMBIENT_SEASONS`), and `butterflyCell` chooses where the butterflies gather.
  - `AmbientView` builds each event from primitives, animates it and disposes of it when it ends.
  - The events run on real elapsed time capped at 0.5 s per frame, not the train's 0.1 s cap, so they keep their pace on slow devices.
  - The Jedź loop renders only while an event is showing (or the train, camera or smoke needs it). Between events it stops and a timer restarts it when the next one is due, so a still scene costs no frames.
  - Butterflies without a broadleaf tree avoid the girl's cell. Turning reduced motion on mid-session stops events at once.
- **Seasons**: the player picks the season in Buduj (`state.season`, slot `#seasons`). `Stage.setSeason` recolours the shared meadow, foliage and build-grid materials (`setIslandWinter`, `setSceneryWinter`, `tintGrid`) and switches the girl's winter outfit on or off. No geometry is rebuilt. In a winter Jedź the snowman (`src/render/snowman.ts`, primitives, about 0.51 units tall) stands on `chooseSnowmanCell`, a random free cell other than the girl's.
- **Scenery and grid draw calls** (TASK-022, `src/render/scenery.ts`): each kind of scenery (pine, broadleaf, house, horizontal and vertical station) is built once from primitives, then merged per material in its own frame. `createSceneryMeshes` draws a board as one `InstancedMesh` per merged part, so the cost is about one draw call per material per kind, whatever the number of trees. Winter keeps recolouring the shared materials. `Stage.setLayout` rebuilds the instances and `disposeScenery` frees only their per-board buffers; the template geometries live for the app's lifetime. The Buduj checkerboard is two instanced meshes (light and dark cells).
- **Girl figure** (`src/render/girl.ts`, placement `src/game/figure.ts`): built from Three.js primitives (no texture or model file), modelled 0.62 units tall and drawn at 0.84× (`GIRL_SCALE`); she waves both hands, mirrored, from an elbow joint (`WAVE`, `poseArm`) while the Jedź loop runs and turns each frame to face the locomotive (`Stage.faceFigureTowards`, yaw = atan2(dx, dz) since the model faces +Z). Long hair is an open, rippled half-cylinder (double-sided material) plus tube locks; the dress print is merged into one mesh per colour.
- **Icon controls** (`index.html`, `src/ui/icons.ts`): the top-left row and the Jedź camera slot use square wood buttons with inline SVG; the camera selector reuses `createSlot` (`src/ui/slots.ts`) like the consist slots. The driving controls are sized from `--lamp-size` (GO 1.15×, arrows and turnout buttons 0.8×); the turnout buttons (`#driving [data-side]`) sit on an arc 60° up either side of GO at the arrows' centre distance (`--reach`); `DriveSession.upcomingTurnout` finds the facing turnout ahead (`TURNOUT_LOOKAHEAD` 3.5 units, a bounded walk along the network beyond the train) and which setting leads left or right (the sign of the cross product of the entry heading and the branch's end tangent, board y down).
- The island outline comes from `docs/design/assets/wyspa-z-gory.svg` mapped into board units, so both cameras show one shape.

## Frame time

`DriveSession.advance` in `src/game/simulation.ts` caps each call at `MAX_FRAME` (0.1 s) and integrates in `MAX_STEP` (0.04 s) sub-steps; the UI loop in `src/ui/app.ts` applies the same 0.1 s cap to the smoke. Below 10 fps the train therefore moves slower than real time, as in the prototype (which caps at 40 ms); this keeps stalls, shader compiles and resumes from jumping the train.

## PWA

- `vite-plugin-pwa` (`generateSW`, Workbox) precaches the whole build; config in `vite.config.ts`, registration in `src/platform/pwa.ts`.
- Sound effects (TASK-040) play through Web Audio (`src/platform/sound.ts`): 16-bit PCM WAV recordings in `public/assets/sounds/` (about 4.5 MB, precached; the fly-bys are stereo), loaded and decoded after the first user gesture; the running-train loop uses a looping buffer source so the seam has no gap. Safari suspends the audio context of a page left in the background, and resuming it could leave the game silent (owner report 2026-12-06, TASK-051), so a context that ran and then stopped is closed and replaced by a fresh one on the next gesture; the decoded recordings are reused and the loop starts again on the new context.
- Update policy: no automatic skip-waiting. A new worker waits until all windows of the old version close or the player accepts on the title screen; then the page reloads on `controllerchange`. `clientsClaim` makes the first worker control the page that installed it. Accepting in one window moves every open window to the new version, so other windows reload too and return to the title screen; their last board is kept in local storage (accepted: no version mixing, and only the title screen offers the update).
- The build version (package version plus short commit on CI) is stamped into `index.html` (`<meta name="olektrain-version">`) and compiled into the bundle (`document.documentElement.dataset.build`), so every version has its own precache revision and hashed JS.
- Only Vite's content-hashed files skip revisioning (`dontCacheBustURLsMatching`); stable-named files from `public/` are revisioned by content. Do not name a public file `name-xxxxxxxx.ext` (eight characters after a dash): it would look hashed and lose its revision.
- The worker is not registered in Tauri (`__TAURI_INTERNALS__`) or on insecure origins other than localhost.
- `npm run verify:pwa-update` checks the update flow against two builds that differ in the bundle and in a public image (not in CI; run before releases).

## Performance budgets

Budgets (set 2026-12-02, TASK-003): main JS chunk ≤ 800 kB minified; 60 fps target with p95 frame ≤ 20 ms and no recurring frame > 50 ms on a populated board with steam; first-frame shader compile ≤ 500 ms.

Measured 2026-12-02, commit on `feat/TASK-003-catalogue-visuals`, headless Chromium 159 on the owner's Mac, 1440 × 810: 657 kB JS; p50 16.7 ms, p95 16.7 ms, max 16.8 ms over 5 s of driving with smoke after warm-up; first frame ~270 ms. Reference phone and tablet measurements are pending device access.

Scenery draw calls, measured 2026-12-05 for TASK-022 with `main` at 1b793dd as the baseline. Board: 20 × 10 loop, two stations, 59 pines, 60 broadleaf trees and 15 houses, with every free cell planted. Setup: headless Chromium (Playwright 1.65) on the owner's M1 Pro with GPU (ANGLE Metal), 1440 × 810. GL draw calls were counted per frame; main-thread busy time comes from CDP `TaskDuration` over 5 s of driving. Each number below is the range over two or three runs.

| Measure                                  | Before                     | After                      |
| ---------------------------------------- | -------------------------- | -------------------------- |
| Draw calls per frame, Buduj              | 1116                       | 42                         |
| Draw calls per frame, Jedź follow camera | 485–514                    | 40–47                      |
| Main thread busy, no throttle            | 15–16%                     | 9–11%                      |
| Main thread busy, CPU throttled 6×       | 39%                        | 7–18%                      |
| Frame time p50 / p95 / max (GPU)         | 16.7 / 16.7–16.8 / 16.8 ms | 16.7 / 16.7–16.8 / 16.8 ms |

Frame time is capped by vsync on this Mac, so the gain shows as idle main-thread time, which a weaker phone needs to hold 60 fps. On software WebGL (SwiftShader, as on CI) both builds take about 117 ms per frame, because fill rate limits them, not draw calls. `e2e/performance.spec.ts` keeps a 200-item board under 150 draw calls in both modes.

Smoothness on large Retina screens (TASK-047, 2026-12-06): Safari on an M1 MacBook Pro stuttered slightly while iPhones and iPads ran smoothly. The scene was already light: about 100 draw calls and no shadow maps. The cost that grows with a Mac's screen is fill rate, because the canvas drew every pixel at 2× with MSAA. A full-screen 16" window at 2× is about 7.7 million pixels, against about 3 million on a 2048 × 1536 canvas. Changes:

- **Pixel budget** (`src/render/resolution.ts`): the canvas draws at the device ratio, at most 2×, and at most 4.2 million device pixels. A 1728 × 1000 window at 2× therefore draws at about 1.56×. It never goes below 1× unless the screen itself does. The budget applies to computers (fine pointer) only; touch phones and tablets, which ran smoothly, keep their full ratio up to 2×. The DOM interface is not affected and stays sharp.
- **Frame governor** (`FrameGovernor`): while the Jedź loop runs, if more than 30% of 1.5 s of frames miss the device's steady interval (longer than 1.5× the fastest quarter and over 20 ms), the ratio steps down by 15%. It goes no lower than 0.6 of the start and never below 1×, and never steps back up during the app run, so the picture does not pump. Stalls over 0.25 s are ignored, and a steadily throttled device (Low Power Mode at 30 fps, a 30 Hz display) is left alone. A change of screen pixel ratio (moving the window between displays) resizes the canvas. `window.__olektrain.pixelRatio()` reports the ratio in use. A local check with uneven frames forced at 1728 × 1000 and 2× brought it from 1.56× to 1.13×.
- **Less garbage and DOM work per frame**: smoke puffs reuse the materials of finished puffs instead of creating and disposing one per puff. The driving lamps write to the DOM only when their state changes, as the turnout buttons already did.

Not measured on the MacBook itself: Playwright here has no WebKit. The owner checks it on the device.

## Quality checks

`npm run check` = Prettier check, ESLint (typescript-eslint strict type-checked), `tsc --noEmit`, Vitest, production build. `npm run test:e2e` runs Playwright against the production build (desktop 1440 × 810 and Pixel 7 landscape). CI job `check` runs both and archives `dist/`. GitHub runners have no GPU (software WebGL), so Playwright allows 90 s per test on CI; local runs keep 30 s. Browser tests read state through `window.__olektrain`, a frozen read-only probe that exists only when the URL contains `?e2e`.

## Known conditions

- Native toolchain on the owner's Mac (2026-12-02): only Xcode Command Line Tools; no Rust, full Xcode, JDK or Android SDK. Tauri always needs Rust; iOS needs full Xcode on macOS; Android needs Android Studio (SDK, NDK) and a JDK. Windows and Linux packages are built on their own OS — planned in GitHub Actions runners.
- Production (since 1.0.0, the former staging): owner's VPS at https://olektrain.gitpush.app ([ADR 0001](decisions/0001-staging-hosting.md), [ADR 0002](decisions/0002-pwa-first-production.md), [runbook](runbook.md)), deployed by `.github/workflows/deploy-staging.yml` from the CI artifact. There is no separate staging. Bundle identifiers, signing, store accounts and OS baselines for the native apps are owner decisions when needed; provisional identifier `pl.webhome.olektrain` may be used for developer builds only.
