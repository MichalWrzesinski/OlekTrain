# OlekTrain

A single-player toy railway sandbox in Polish: press **Start**, drive a train around a floating island, then rebuild the tracks, pick the locomotive and wagons, and decorate the island. Play it at https://olektrain.gitpush.app and install it as a PWA (release 1.0.0). The same codebase is planned to ship as Tauri apps for Windows, macOS, Linux, iOS and Android after longer testing.

## Requirements

- Node.js 22.12+ (version in `.nvmrc`) and npm
- For native builds (later): Rust toolchain and the platform prerequisites from [Tauri](https://v2.tauri.app/start/prerequisites/)

## Quick start

```bash
npm ci
npm run dev
```

Open the printed local URL. The service worker is active only in production builds (`npm run build && npm run preview`); `npm run verify:pwa-update` checks the update flow. Run all checks with `npm run check`; browser tests with `npm run test:e2e` (first run: `npx playwright install chromium`).

## Documentation

- [Product overview](docs/product/overview.md) · [Design](docs/design/README.md)
- [Technical profile](docs/technical-profile.md) · [Architecture](docs/architecture.md)
- [Progress](docs/progress.md) · [Critical paths](docs/qa/critical-paths.md)
- Agent instructions: [AGENTS.md](AGENTS.md); standards: [docs/standards/](docs/standards/)

## License

[MIT](LICENSE), including the game artwork in `public/` and `docs/design/`. Copyright (c) 2026 Michał Wrzesiński. The standards copy in `docs/standards/` keeps its own MIT license.
