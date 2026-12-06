# OlekTrain

A single-player toy railway sandbox on a floating island, in Polish. Press **Start**, drive a train round the island, then rebuild the line, choose the locomotive and wagons, switch between summer and winter, and decorate the island with trees, houses and stations. Made for Olek by Agata and Michał Wrzesińscy.

- **Play:** https://olektrain.gitpush.app (release 1.0.0)
- **Install:** as a PWA from the browser (Add to Home Screen on iPhone and iPad, Install app in Chrome and Edge); it then works offline.
- **Platforms:** computers with mouse and keyboard, phones and tablets with touch, always in landscape. Native apps for Windows, macOS, Linux, iOS and Android (Tauri 2) will follow after longer testing of the PWA ([ADR 0002](docs/decisions/0002-pwa-first-production.md)).

No accounts, no server, no ads, no tracking and no data collection. The last board is kept in the browser's local storage on the device.

## How to play

**Start** opens **Buduj** (build) with the last board, or a random ready-made map the first time. The question-mark button on the title screen opens **O grze**, the dedication.

### Buduj — building

| Control                              | What it does                                                                                          |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Straights, curves, turnouts, scenery | Pick a piece from the palette at the top, then click or tap the board to place it.                    |
| Click on a placed piece              | Removes the whole piece.                                                                              |
| **Losuj** (crossing arrows)          | Loads one of three ready-made maps: „Serpentyny”, „Dwie pętle”, „Mijanki z łącznikami”.               |
| **Wyczyść** (bin)                    | Clears the board.                                                                                     |
| **Pora roku**                        | Summer or winter: snow on the meadow and trees, a snowman, Santa's sleigh.                            |
| Locomotive and three wagon slots     | Red steam, blue electric or green diesel locomotive; passenger coach, tanker or coal wagon.           |
| Keyboard                             | Arrow keys move the board cursor, Enter or Space places or removes, Escape closes a list or the tool. |

The board has 20 × 10 cells. Pieces need free cells inside the board; a preview over a red area does not fit.

### Jedź — driving

| Control                          | What it does                                                                                    |
| -------------------------------- | ----------------------------------------------------------------------------------------------- |
| Direction lamps (left and right) | Start the train in that screen direction, or reverse it while running.                          |
| **GO**                           | Starts and stops the train.                                                                     |
| Turnout buttons (above **GO**)   | Light up before a turnout ahead and set it to the left or right way.                            |
| **Klakson** (top right)          | Sounds the horn.                                                                                |
| Camera slot (lower left)         | **Śledzenie** follows the train; **Z lokomotywy** is the view from the front of the locomotive. |
| Speaker                          | All sounds on or off.                                                                           |

The train follows any connected line: a closed loop runs for ever, an open line ends one locomotive length past the last rail and locks the controls until you go back to **Buduj**. A girl waves by the track and calls „Hej, Oli!” as the train comes near; a balloon, a flock of birds, a plane, butterflies or Santa's sleigh pass by now and then. The full rules are in the [product overview](docs/product/overview.md).

## Technology

TypeScript and [Three.js](https://threejs.org/) built with [Vite](https://vite.dev/); a service worker for the PWA; Web Audio for the sounds. Game rules (`src/game/`) are free of Three.js and the DOM and are unit-tested with Vitest; the browser is tested with Playwright.

```text
src/game/       rules: catalogue, board, track network, routes, maps, drive simulation, events
src/render/     Three.js stage: island, tracks, scenery, rolling stock, smoke, figures, cameras
src/ui/         screens, controls, icons and the app loop
src/platform/   sound, saved board, orientation, PWA registration
public/         title art, icons and sounds (shipped as they are)
e2e/            Playwright tests (critical paths, PWA, performance, smoke)
scripts/        icon generator, PWA update check, GitHub setup
docs/           product, design, architecture, decisions, QA, runbook, standards
```

More in the [architecture](docs/architecture.md) and the [technical profile](docs/technical-profile.md).

## Development

Requirements: Node.js 22.12+ (version in `.nvmrc`) and npm. For the browser tests, once: `npx playwright install chromium`.

```bash
npm ci
npm run dev
```

Open the printed local URL; `?e2e` adds the test probe used by the browser tests.

| Command                     | Purpose                                                                             |
| --------------------------- | ----------------------------------------------------------------------------------- |
| `npm run dev`               | Vite dev server                                                                     |
| `npm run check`             | Format check, lint, typecheck, unit tests and production build (what CI runs first) |
| `npm run test:e2e`          | Playwright against the production build, desktop Chromium and phone landscape       |
| `npm run build` / `preview` | Production build into `dist/` and a local server for it (service worker active)     |
| `npm run verify:pwa-update` | Checks that an installed PWA picks up a new build                                   |
| `npm run icons`             | Regenerates every app icon from `scripts/build-icons.mjs`                           |
| `npm run format`            | Formats the repository with Prettier                                                |

## Release and deployment

Every push to `main` runs CI (checks and browser tests); a green run on `main` deploys to production at https://olektrain.gitpush.app. Releases are tagged `vX.Y.Z` on `main` with the version in `package.json`, which the page shows in its `olektrain-version` meta tag. Server setup, secrets and rollback are in the [runbook](docs/runbook.md).

## Documentation

- [Product overview](docs/product/overview.md) — the rules of the game (OT-01…OT-15) and targets
- [Design](docs/design/README.md) — visual language, artwork originals and icons
- [Technical profile](docs/technical-profile.md) · [Architecture](docs/architecture.md) · [Decisions](docs/decisions/)
- [Progress](docs/progress.md) · [Critical paths](docs/qa/critical-paths.md) · [Runbook](docs/runbook.md)
- Work is done by AI agents following [AGENTS.md](AGENTS.md) and the [standards](docs/standards/); open tasks live in [docs/tasks/](docs/tasks/).

## License

[MIT](LICENSE), including the game artwork in `public/` and `docs/design/`. Copyright (c) 2026 Michał Wrzesiński. The standards copy in `docs/standards/` keeps its own MIT license.
