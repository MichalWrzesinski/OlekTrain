# Design

The approved direction is the interactive HTML prototype in [`prototype/`](prototype/) (open `prototype/index.html`), with reference screenshots in `prototype/Zrzuty/` and asset notes in `prototype/Czytaj.txt` (Polish). It is the UX and mechanics reference; the production renderer is Three.js (see [technical profile](../technical-profile.md#rendering-calibration)). The prototype code is reference only and is not shipped.

## Visual language

- Floating island: warm lime-green meadow, golden sandstone cliffs, soft stylised clouds on a blue sky gradient.
- Compact wooden interface (`.wood` buttons with brass rivets), Georgia bold labels, minimum 44 px controls, safe-area insets.
- Driving lamps: round metal-rimmed lenses — green **Jedź**, amber direction lamps (a steam locomotive symbol, formerly arrows), all dark at rest.

## Assets

Shipped title images in `public/assets/` are WebP derivatives (1100 px / 700 px wide) of the PNG originals below; PWA icons in `public/icons/` are rendered from `ikona.svg`.

| File                                                                 | Use                                                 | Origin and rights                                                                |
| -------------------------------------------------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------- |
| `logo.png`, `chlopiec.png`, `parowoz.png`, `chmura.svg`, `ikona.svg` | Title screen, clouds, favicon / app icon            | Created by the owner (full rights confirmed 2026-12-02); MIT with the repository |
| `wyspa-z-gory.svg`                                                   | Island outline used by the 3D island                | Created by the owner; MIT with the repository                                    |
| `wyspa-bez-siatki.png`, `wyspa-z-gory.png`                           | Visual reference for island materials (not shipped) | Created by the owner; MIT with the repository                                    |
