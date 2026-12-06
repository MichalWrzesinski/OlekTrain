// Builds every app icon from one drawing (TASK-042, owner choice 2026-12-06): the locomotive
// button of Buduj — a wood button with brass rivets in the corners — showing the red steam
// locomotive from the palette (src/ui/icons.ts, vehicleIcon("steam")).
//
//   node scripts/build-icons.mjs            writes into public/
//   node scripts/build-icons.mjs <dir>      writes into <dir> (for previews)
//
// Outputs:
//   assets/ikona.svg            favicon for modern browsers (the button, transparent corners)
//   favicon.ico                 16, 32 and 48 px PNGs for browsers without SVG favicons
//   icons/apple-touch-icon.png  180 px, full bleed (iOS rounds the corners itself)
//   icons/icon-192.png          PWA "any", the button
//   icons/icon-512.png          PWA "any", the button
//   icons/maskable-512.png      PWA "maskable", full bleed, the locomotive inside the safe circle
//   app-icon-1024.png           full bleed, the source for stores and mobile shells, which mask it
//   app-icon-1024-rounded.png   the button with transparent corners, for desktop shells (macOS,
//                               Windows, Linux) that show the icon as drawn
//                               Both are kept in docs/design/ (not shipped) when writing into public/.
//
// PNGs are rendered by Playwright's Chromium, already a dev dependency for the browser tests.

import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = fileURLToPath(new URL("..", import.meta.url));
const publicDir = join(root, "public");
const out = resolve(process.argv[2] ?? publicDir);

// The steam locomotive of the palette, drawn in a 40 × 40 box (keep in step with icons.ts).
const LOCOMOTIVE = `
  <path d="M5 18h5v-6h5v6h6V9h12v22H5z" fill="#d93623" stroke="#512812" stroke-width="2"/>
  <path d="M24 13h6v7h-6z" fill="#b9ebff"/>
  <path d="M8 12h9M19 9h16" stroke="#572d17" stroke-width="3"/>
  <path d="M4 27h6" stroke="#ffdf86" stroke-width="3"/>
  <path d="M4 30h32" stroke="#352d25" stroke-width="1.7"/>
  <g fill="#28241f" stroke="#bca683" stroke-width="1.2">
    <circle cx="11" cy="31" r="3"/><circle cx="29" cy="31" r="3"/>
  </g>`;

// The wood face and brass rivets of `.wood` in src/styles/main.css.
const DEFS = `
  <linearGradient id="wood" x2="0" y2="1"><stop stop-color="#ffebbc"/><stop offset="1" stop-color="#f9c17b"/></linearGradient>
  <radialGradient id="rivet">
    <stop offset=".3" stop-color="#fff0a5"/><stop offset=".45" stop-color="#a85c25"/><stop offset="1" stop-color="#7a3d14"/>
  </radialGradient>`;

/** Four rivets `inset` in from the corners of the box from `top` to `bottom` (full width). */
const rivets = (inset, r, top = 0, bottom = 512) =>
  [
    [inset, top + inset],
    [512 - inset, top + inset],
    [inset, bottom - inset],
    [512 - inset, bottom - inset],
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#rivet)"/>`)
    .join("");

/** The locomotive centred in the tile, `size` px wide (its 40 box), moved down by `y`. */
const locomotive = (size, y = 0) => {
  const scale = size / 40;
  // The drawing's centre is about (20, 21.5) in its box.
  return `<g transform="translate(${256 - 20 * scale} ${256 + y - 21.5 * scale}) scale(${scale})">${LOCOMOTIVE}</g>`;
};

/** The button as it stands in the game: rounded, with its darker edge below. */
const BUTTON = `
  <rect x="8" y="30" width="496" height="476" rx="96" fill="#793c20"/>
  <rect x="8" y="8" width="496" height="476" rx="96" fill="url(#wood)" stroke="#783910" stroke-width="8"/>
  <rect x="19" y="19" width="474" height="454" rx="86" fill="none" stroke="#ffd887" stroke-width="10"/>
  <path d="M60 456h392" stroke="#ad5b30" stroke-opacity=".22" stroke-width="16" stroke-linecap="round"/>
  ${rivets(74, 14, 8, 484)}
  ${locomotive(350, -10)}`;

/** Full bleed for platforms that cut their own shape: wood to the edges, rivets clear of corners. */
const fullBleed = (size, rivetInset) => `
  <rect width="512" height="512" fill="url(#wood)"/>
  <path d="M0 500h512" stroke="#ad5b30" stroke-opacity=".25" stroke-width="24"/>
  ${rivetInset ? rivets(rivetInset, 16) : ""}
  ${locomotive(size)}`;

const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512" role="img" aria-label="OlekTrain — czerwony parowóz">
<defs>${DEFS}</defs>${body}
</svg>
`;

/** An ICO file holding the given PNGs (each with its pixel size). */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, i) => {
    const entry = 6 + 16 * i;
    header.writeUInt8(size % 256, entry);
    header.writeUInt8(size % 256, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(({ png }) => png)]);
}

const browser = await chromium.launch();
const page = await browser.newPage();

/** Render `markup` to a square PNG of `size` pixels with a transparent background. */
async function png(markup, size) {
  await page.setViewportSize({ width: size, height: size });
  const sized = markup.replace(
    'width="512" height="512" viewBox',
    `width="${size}" height="${size}" viewBox`,
  );
  await page.setContent(`<style>html,body{margin:0;background:transparent}</style>${sized}`);
  return page.locator("svg").first().screenshot({ omitBackground: true });
}

const button = svg(BUTTON);
const full = svg(fullBleed(380, 96));
// Maskable: everything that matters inside the central 80% circle; masks cut the corners.
const maskable = svg(fullBleed(300, 0));

await mkdir(join(out, "icons"), { recursive: true });
await mkdir(join(out, "assets"), { recursive: true });
await writeFile(join(out, "assets/ikona.svg"), button);
await writeFile(join(out, "icons/apple-touch-icon.png"), await png(full, 180));
await writeFile(join(out, "icons/icon-192.png"), await png(button, 192));
await writeFile(join(out, "icons/icon-512.png"), await png(button, 512));
await writeFile(join(out, "icons/maskable-512.png"), await png(maskable, 512));
const sourceDir = out === resolve(publicDir) ? join(root, "docs/design") : out;
await writeFile(join(sourceDir, "app-icon-1024.png"), await png(full, 1024));
await writeFile(join(sourceDir, "app-icon-1024-rounded.png"), await png(button, 1024));
const small = [];
for (const size of [16, 32, 48]) small.push({ size, png: await png(button, size) });
await writeFile(join(out, "favicon.ico"), ico(small));
await browser.close();
console.log(`Icons written to ${out}/`);
