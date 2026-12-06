import { readFileSync } from "node:fs";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

// Build version shown in index.html (and therefore in the precache revision): package version
// plus the commit when CI provides it.
const { version } = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
process.env.VITE_APP_VERSION ??= process.env.GITHUB_SHA
  ? `${version}+${process.env.GITHUB_SHA.slice(0, 7)}`
  : version;

export default defineConfig({
  define: {
    // Also compiled into the bundle, so each version has its own hashed JS.
    __APP_VERSION__: JSON.stringify(process.env.VITE_APP_VERSION),
  },
  // Relative base so the same build works from a web root, a sub-path and the Tauri shell.
  base: "./",
  build: {
    target: "es2022",
    sourcemap: true,
    // Three.js alone is ~600 kB minified; the budget is tracked in docs/technical-profile.md.
    chunkSizeWarningLimit: 800,
  },
  plugins: [
    VitePWA({
      // The app registers the worker itself (src/platform/pwa.ts) and never skips waiting:
      // a new version activates only after every window of the old one is closed, or when the
      // player accepts the update on the title screen, so versions never mix.
      injectRegister: false,
      registerType: "prompt",
      // Icons are already matched by globPatterns.
      includeManifestIcons: false,
      manifest: {
        name: "OlekTrain",
        short_name: "OlekTrain",
        description: "Kolejka na latającej wyspie: buduj tory i jedź pociągiem.",
        lang: "pl",
        dir: "ltr",
        start_url: "./",
        scope: "./",
        display: "standalone",
        orientation: "landscape",
        background_color: "#238fcc",
        theme_color: "#167bbc",
        categories: ["games", "kids"],
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          {
            src: "icons/maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,ico,webp,wav,webmanifest}"],
        globIgnores: ["**/*.map"],
        // Only Vite's content-hashed files skip revisioning; public/assets keeps stable names
        // (logo.webp, ikona.svg…) and must be revisioned by content.
        dontCacheBustURLsMatching: /-[A-Za-z0-9_-]{8}\.\w+$/,
        cleanupOutdatedCaches: true,
        // The first worker takes over the page that installed it, so a later update waits
        // behind a controlled client instead of activating under an uncontrolled one.
        clientsClaim: true,
        navigateFallback: "index.html",
        sourcemap: false,
      },
    }),
  ],
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
