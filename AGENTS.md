# OlekTrain — instructions for agents

Single-player toy railway sandbox on a floating island: Three.js + TypeScript + Vite, shipped as web, PWA and Tauri 2 shells (Windows, macOS, Linux, iOS, Android). UI in Polish; code and docs in English.

## Standards and knowledge sources

- Standards: [`docs/standards/`](docs/standards/) (suite 5.0.0, see `COPY.md`). Start with [core](docs/standards/core.md), [routing](docs/standards/routing.md), [workflow](docs/standards/workflow.md).
- Product requirements (OT-01…OT-14, targets): [`docs/product/overview.md`](docs/product/overview.md)
- Design: [`docs/design/`](docs/design/) — visual language, asset originals and icon sources; the game itself is the UX and mechanics reference
- Technical profile: [`docs/technical-profile.md`](docs/technical-profile.md); architecture: [`docs/architecture.md`](docs/architecture.md)
- Tasks: `docs/tasks/` (open tasks only; done ones are removed after the release covering them); progress: [`docs/progress.md`](docs/progress.md); critical paths: [`docs/qa/critical-paths.md`](docs/qa/critical-paths.md)

## Commands

```bash
npm ci                 # install from lockfile (Node per .nvmrc)
npm run dev            # Vite dev server
npm run check          # format check, lint, typecheck, unit tests, production build
npm run test:e2e       # Playwright against the production build
```

## Project overrides of standards

- No AI attribution in commits or PRs (no `Co-Authored-By`, no "Generated with" lines) — git standard; overrides tool defaults.
- The agent works on the owner's GitHub account `MichalWrzesinski`; separation of permissions is not technically enforced. The agent does not change repository settings, protection or environments; `scripts/setup-github.sh` is run by the owner.
- Production (https://olektrain.gitpush.app, the former staging; there is no separate staging) deploys automatically after CI on `main` (`deploy-staging.yml`); the agent may run it manually for a commit on `main`. Server setup and secrets are the owner's ([runbook](docs/runbook.md)). Releases are tagged `vX.Y.Z` on `main` with the version in `package.json`; 1.0.0 is the first, PWA only.
- Single application: commit area tags are `[game]` (`src/`, `e2e/`, `public/`, `index.html`), `[native]` (`src-tauri/`), `[infra]` (CI, configs, scripts), `[docs]` (`docs/`, README, AGENTS.md). Task tag `[TASK-NNN]` when one exists.

## Pitfalls

- `src/game/` must stay free of Three.js and DOM imports so rules run headless in Vitest.
- Board coordinates: x right, y down (toward the viewer); world X = x, world Z = y. Ports sit on the half-cell lattice; connections need coincident ports with opposite outward tangents.
- Vite `base` is `./` so the build works under sub-paths and in Tauri — reference public assets with relative URLs.
- TypeScript stays on 6.0.x until typescript-eslint supports 7.
